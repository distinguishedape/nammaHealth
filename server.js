/**
 * server.js — NammaHealth Backend API
 *
 * Stack: Node.js + Express + JSON file DB + Multer (image upload) + Mistral AI
 * Database: rxscan-db.json (read/written via readDb / writeDb helpers only)
 *
 * Start: node server.js   (port 3000)
 * Env:   set MISTRAL_API_KEY in .env (see .env.example)
 */
require('dotenv').config();          // loads .env into process.env

const express  = require('express');
const fs       = require('fs');
const path     = require('path');
const multer   = require('multer');
const { v4: uuidv4 } = require('uuid');
const fetch    = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// ── DB helpers ────────────────────────────────────────────────────────────────
const DB_PATH = path.join(__dirname, 'rxscan-db.json');

function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    // Bootstrap empty DB
    const empty = { patients: [], prescriptions: [], medicines: [], dispense_records: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(empty, null, 2));
    return empty;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// ── ID helpers ────────────────────────────────────────────────────────────────
const newPatientId      = () => 'PAT-' + uuidv4().split('-')[0].toUpperCase();
const newPrescriptionId = () => 'RX-'  + uuidv4().split('-')[0].toUpperCase();
const newMedicineId     = () => 'MED-' + uuidv4().split('-')[0].toUpperCase();

// ── Alert flags helper (SPEC.md §6.4) ─────────────────────────────────────────
function computeFlags(med) {
  const today        = new Date(); today.setHours(0, 0, 0, 0);
  const expiry       = new Date(med.expiry_date);
  const daysToExpiry = Math.ceil((expiry - today) / 86_400_000);
  return {
    expired:         daysToExpiry < 0,
    expiring_soon:   daysToExpiry >= 0 && daysToExpiry <= 30,
    days_to_expiry:  daysToExpiry,
    critical_stock:  !!(med.is_critical && med.stock_quantity <= med.critical_stock_threshold),
    important_stock: med.stock_quantity <= med.low_stock_threshold,
  };
}

// ── Patient name normalisation (SPEC.md §6.2) ─────────────────────────────────
function normalise(name = '') {
  return name.toLowerCase().trim().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ');
}

// ── Multer (in-memory upload for Mistral) ─────────────────────────────────────
const upload = multer({ storage: multer.memoryStorage() });

// ─────────────────────────────────────────────────────────────────────────────
// OCR — POST /api/scan
// Two-step pipeline:
//   1. mistral-ocr-latest   → extracts raw text/markdown from image
//   2. mistral-small-latest → parses structured prescription JSON from the text
// ─────────────────────────────────────────────────────────────────────────────
app.post('/api/scan', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image provided' });

    const apiKey  = process.env.MISTRAL_API_KEY;
    if (!apiKey)  return res.status(500).json({ error: 'MISTRAL_API_KEY not set in .env' });

    const base64   = req.file.buffer.toString('base64');
    const mimeType = req.file.mimetype || 'image/jpeg';

    // ── Step 1: OCR — extract raw text from the prescription image ────────
    const ocrRes = await fetch('https://api.mistral.ai/v1/ocr', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'mistral-ocr-latest',
        document: {
          type:      'image_url',
          image_url: `data:${mimeType};base64,${base64}`,
        },
      }),
    });

    const ocrJson = await ocrRes.json();
    if (!ocrRes.ok) {
      console.error('[OCR Step 1 Error]', JSON.stringify(ocrJson));
      throw new Error(ocrJson.message || ocrJson.error || 'Mistral OCR step failed');
    }

    // OCR returns pages array; join all page text
    const rawText = (ocrJson.pages ?? [])
      .map((p) => p.markdown ?? p.text ?? '')
      .join('\n')
      .trim();

    console.log('[OCR raw text]', rawText.slice(0, 300));

    // ── Step 2: Parse — extract structured JSON from the raw OCR text ─────
    const parseRes = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'mistral-small-latest',
        messages: [
          {
            role: 'system',
            content:
              'You are a prescription data extractor. ' +
              'You will be given raw OCR text from a medical prescription image. ' +
              'Extract the ACTUAL values from the text and return ONLY a valid JSON object. ' +
              'IMPORTANT: Values must be real text found in the OCR — NEVER use the field name as a value. ' +
              'If a field cannot be found in the text, use an empty string "" for that field. ' +
              'Return exactly this structure:\n' +
              '{\n' +
              '  "patient_name": "<actual patient name from text or empty>",\n' +
              '  "doctor_name":  "<actual doctor name from text or empty>",\n' +
              '  "clinic":       "<actual clinic name from text or empty>",\n' +
              '  "condition":    "<actual medical condition from text or empty>",\n' +
              '  "medicine":     "<actual medicine name from text or empty>",\n' +
              '  "dosage":       "<actual dosage e.g. 500mg from text or empty>",\n' +
              '  "timing":       "<actual timing e.g. twice daily from text or empty>",\n' +
              '  "notes":        "<actual notes from text or empty>"\n' +
              '}',
          },
          {
            role: 'user',
            content: rawText || 'No text was extracted from the image.',
          },
        ],
        temperature: 0,
      }),
    });

    const parseJson = await parseRes.json();
    if (!parseRes.ok) {
      console.error('[OCR Step 2 Error]', JSON.stringify(parseJson));
      throw new Error(parseJson.message || 'Mistral parse step failed');
    }

    const content = parseJson.choices?.[0]?.message?.content ?? '{}';
    let parsed;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      console.error('[OCR JSON parse failed]', content);
      parsed = {};
    }

    // Compute real confidence from field completeness:
    // Count how many of the 6 key fields the model actually extracted.
    const KEY_FIELDS = ['patient_name', 'doctor_name', 'clinic', 'medicine', 'dosage', 'timing'];
    const filledCount = KEY_FIELDS.filter((k) => parsed[k] && parsed[k].trim() !== '').length;
    parsed.confidence = parseFloat((filledCount / KEY_FIELDS.length).toFixed(2));

    console.log('[OCR parsed]', parsed);
    console.log(`[OCR confidence] ${parsed.confidence} (${filledCount}/${KEY_FIELDS.length} fields filled)`);
    return res.json({ data: parsed });
  } catch (err) {
    console.error('[OCR Error]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Patients — GET /api/patients
// ─────────────────────────────────────────────────────────────────────────────
app.get('/api/patients', (req, res) => {
  const { patients } = readDb();
  res.json({ data: patients });
});

// GET /api/patients/:id
app.get('/api/patients/:id', (req, res) => {
  const db      = readDb();
  const patient = db.patients.find((p) => p.patient_id === req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const prescriptions = db.prescriptions.filter((rx) => rx.patient_id === patient.patient_id);
  res.json({ data: { ...patient, prescriptions } });
});

// POST /api/patients — match-or-create (SPEC.md §6.2)
app.post('/api/patients', (req, res) => {
  const { name, age, gender } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const db         = readDb();
  const normName   = normalise(name);
  let patient      = db.patients.find((p) => normalise(p.name) === normName);

  if (!patient) {
    patient = {
      patient_id: newPatientId(),
      name,
      age:        age ?? null,
      gender:     gender ?? null,
      created_at: new Date().toISOString(),
    };
    db.patients.push(patient);
    writeDb(db);
  }

  res.json({ data: patient });
});

// ─────────────────────────────────────────────────────────────────────────────
// Prescriptions — POST /api/prescriptions  (save after scan)
// ─────────────────────────────────────────────────────────────────────────────
app.post('/api/prescriptions', (req, res) => {
  const { patientName, doctorName, clinic, condition, medicine, dosage, timing, notes, confidence } = req.body;
  if (!patientName) return res.status(400).json({ error: 'patientName is required' });

  const db       = readDb();
  const normName = normalise(patientName);
  let patient    = db.patients.find((p) => normalise(p.name) === normName);

  if (!patient) {
    patient = {
      patient_id: newPatientId(),
      name:       patientName,
      created_at: new Date().toISOString(),
    };
    db.patients.push(patient);
  }

  const prescription = {
    id:           newPrescriptionId(),
    patient_id:   patient.patient_id,
    doctor_name:  doctorName ?? '',
    clinic:       clinic     ?? '',
    medicines:    JSON.stringify([{ name: medicine, dosage, timing }]),
    notes:        notes      ?? '',
    confidence:   confidence ?? null,
    created_at:   new Date().toISOString(),
  };

  db.prescriptions.push(prescription);
  writeDb(db);

  res.status(201).json({ data: prescription });
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin — GET /api/admin/doctors
// Aggregates unique doctors from prescriptions with:
//   - patient_count  : distinct patients they prescribed to
//   - rx_count       : total prescriptions written
//   - last_seen      : date of most recent prescription
//   - patients       : array of patient_id + name + last rx date
// ─────────────────────────────────────────────────────────────────────────────
app.get('/api/admin/doctors', (req, res) => {
  const db = readDb();
  const patientMap = Object.fromEntries(db.patients.map((p) => [p.patient_id, p]));

  const doctorIndex = {}; // doctorName → aggregated data

  db.prescriptions.forEach((rx) => {
    const name = (rx.doctor_name || '').trim();
    if (!name) return;

    if (!doctorIndex[name]) {
      doctorIndex[name] = {
        name,
        clinic:     rx.clinic || '',
        rx_count:   0,
        last_seen:  null,
        patientIds: new Set(),
      };
    }

    const d = doctorIndex[name];
    d.rx_count++;
    d.patientIds.add(rx.patient_id);

    if (!d.last_seen || new Date(rx.created_at) > new Date(d.last_seen)) {
      d.last_seen = rx.created_at;
      d.clinic    = rx.clinic || d.clinic; // keep most recent clinic
    }
  });

  const result = Object.values(doctorIndex).map((d) => {
    // Build patient list with names
    const patients = [...d.patientIds].map((pid) => {
      const p  = patientMap[pid];
      const rx = db.prescriptions
        .filter((r) => r.patient_id === pid && (r.doctor_name || '').trim() === d.name)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
      return {
        patient_id:  pid,
        name:        p?.name ?? 'Unknown',
        age:         p?.age  ?? null,
        gender:      p?.gender ?? null,
        last_rx_date: rx?.created_at ?? null,
      };
    }).sort((a, b) => new Date(b.last_rx_date) - new Date(a.last_rx_date));

    return {
      name:          d.name,
      clinic:        d.clinic,
      rx_count:      d.rx_count,
      patient_count: patients.length,
      last_seen:     d.last_seen,
      patients,
    };
  }).sort((a, b) => b.patient_count - a.patient_count);

  res.json({ data: result });
});

// ─────────────────────────────────────────────────────────────────────────────

// GET /api/medicines   — with computed flags
app.get('/api/medicines', (req, res) => {
  const { medicines } = readDb();
  const result = medicines.map((m) => ({ ...m, ...computeFlags(m) }));
  res.json({ data: result });
});

// GET /api/medicines/alerts  — only flagged medicines
app.get('/api/medicines/alerts', (req, res) => {
  const { medicines } = readDb();
  const alerts = medicines
    .map((m) => ({ ...m, ...computeFlags(m) }))
    .filter((m) => m.expired || m.expiring_soon || m.critical_stock || m.important_stock);
  res.json({ data: alerts });
});

// GET /api/medicines/:id
app.get('/api/medicines/:id', (req, res) => {
  const { medicines } = readDb();
  const med = medicines.find((m) => m.id === req.params.id);
  if (!med) return res.status(404).json({ error: 'Medicine not found' });
  res.json({ data: { ...med, ...computeFlags(med) } });
});

// POST /api/medicines
app.post('/api/medicines', (req, res) => {
  const required = ['name', 'generic_composition', 'strength', 'dosage_form', 'expiry_date'];
  const missing  = required.filter((k) => !req.body[k]);
  if (missing.length) return res.status(400).json({ error: `Missing: ${missing.join(', ')}` });

  const db  = readDb();
  const med = {
    id:                       newMedicineId(),
    name:                     req.body.name,
    brand_name:               req.body.brand_name               ?? null,
    generic_composition:      req.body.generic_composition,
    strength:                 req.body.strength,
    dosage_form:              req.body.dosage_form,
    category:                 req.body.category                 ?? null,
    stock_quantity:           req.body.stock_quantity           ?? 0,
    low_stock_threshold:      req.body.low_stock_threshold      ?? 10,
    expiry_date:              req.body.expiry_date,
    is_critical:              !!req.body.is_critical,
    critical_stock_threshold: req.body.critical_stock_threshold ?? 5,
    created_at:               new Date().toISOString(),
    updated_at:               null,
  };
  db.medicines.push(med);
  writeDb(db);
  res.status(201).json({ data: med });
});

// PUT /api/medicines/:id
app.put('/api/medicines/:id', (req, res) => {
  const db  = readDb();
  const idx = db.medicines.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medicine not found' });

  db.medicines[idx] = {
    ...db.medicines[idx],
    ...req.body,
    id:         db.medicines[idx].id,
    updated_at: new Date().toISOString(),
  };
  writeDb(db);
  res.json({ data: { ...db.medicines[idx], ...computeFlags(db.medicines[idx]) } });
});

// DELETE /api/medicines/:id
app.delete('/api/medicines/:id', (req, res) => {
  const db  = readDb();
  const idx = db.medicines.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medicine not found' });

  db.medicines.splice(idx, 1);
  writeDb(db);
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// Substitution — POST /api/medicines/substitutes  (SPEC.md §5)
// ─────────────────────────────────────────────────────────────────────────────
app.post('/api/medicines/substitutes', (req, res) => {
  const { name, strength, dosage_form } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const { medicines } = readDb();
  const source = medicines.find((m) => m.name.toLowerCase() === name.toLowerCase());

  if (!source) return res.json({ data: [] });

  const subs = medicines.filter(
    (m) =>
      m.generic_composition === source.generic_composition &&
      m.strength            === strength &&
      m.dosage_form         === dosage_form &&
      m.stock_quantity      >  0 &&
      m.name.toLowerCase()  !== name.toLowerCase()
  ).sort((a, b) => b.stock_quantity - a.stock_quantity);

  res.json({ data: subs });
});

// ─────────────────────────────────────────────────────────────────────────────
// Dispensing — POST /api/dispense  (SPEC.md §5)
// ─────────────────────────────────────────────────────────────────────────────
app.post('/api/dispense', (req, res) => {
  const required = ['prescription_id', 'patient_id', 'prescribed_medicine', 'dispensed_medicine_id'];
  const missing  = required.filter((k) => !req.body[k]);
  if (missing.length) return res.status(400).json({ error: `Missing: ${missing.join(', ')}` });

  const db  = readDb();
  const idx = db.medicines.findIndex((m) => m.id === req.body.dispensed_medicine_id);
  if (idx === -1) return res.status(404).json({ error: 'Dispensed medicine not found' });

  const med = db.medicines[idx];

  // 409 — out of stock
  if (med.stock_quantity <= 0) {
    return res.status(409).json({ error: 'Medicine is out of stock' });
  }

  // 422 — expired
  const flags = computeFlags(med);
  if (flags.expired) {
    return res.status(422).json({ error: 'Medicine has expired and cannot be dispensed' });
  }

  const qty = req.body.quantity_dispensed ?? 1;

  // Decrement stock in a transaction-like mutation
  db.medicines[idx] = {
    ...med,
    stock_quantity: med.stock_quantity - qty,
    updated_at:     new Date().toISOString(),
  };

  const record = {
    id:                   uuidv4(),
    prescription_id:      req.body.prescription_id,
    patient_id:           req.body.patient_id,
    prescribed_medicine:  req.body.prescribed_medicine,
    dispensed_medicine_id:req.body.dispensed_medicine_id,
    is_substitute:        !!req.body.is_substitute,
    quantity_dispensed:   qty,
    pharmacist_note:      req.body.pharmacist_note ?? '',
    dispensed_at:         new Date().toISOString(),
  };

  db.dispense_records.push(record);
  writeDb(db);

  res.status(201).json({ data: record });
});

// GET /api/dispense/patient/:id
app.get('/api/dispense/patient/:id', (req, res) => {
  const { dispense_records } = readDb();
  const records = dispense_records.filter((r) => r.patient_id === req.params.id);
  res.json({ data: records });
});

// ─────────────────────────────────────────────────────────────────────────────
// Start server
// ─────────────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏥  NammaHealth API running on http://localhost:${PORT}`);
  console.log(`📦  DB: ${DB_PATH}\n`);
});
