/**
 * seed.js — Populate rxscan-db.json with demo data for testing
 * Run once: node seed.js
 */
const fs   = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, 'rxscan-db.json');

const today = new Date();
const daysFromNow = (n) => {
  const d = new Date(today);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const medicines = [
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Augmentin 625',
    brand_name: 'Augmentin',
    generic_composition: 'Amoxicillin + Clavulanate',
    strength: '625mg',
    dosage_form: 'tablet',
    category: 'Antibiotic',
    stock_quantity: 48,
    low_stock_threshold: 10,
    expiry_date: daysFromNow(180),
    is_critical: false,
    critical_stock_threshold: 5,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Amoxyclav 625',
    brand_name: 'Amoxyclav',
    generic_composition: 'Amoxicillin + Clavulanate',  // same composition → substitute for Augmentin
    strength: '625mg',
    dosage_form: 'tablet',
    category: 'Antibiotic',
    stock_quantity: 30,
    low_stock_threshold: 10,
    expiry_date: daysFromNow(200),
    is_critical: false,
    critical_stock_threshold: 5,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Metformin 500mg',
    brand_name: 'Glucomet',
    generic_composition: 'Metformin Hydrochloride',
    strength: '500mg',
    dosage_form: 'tablet',
    category: 'Antidiabetic',
    stock_quantity: 8,                // LOW STOCK (threshold 10)
    low_stock_threshold: 10,
    expiry_date: daysFromNow(90),
    is_critical: true,
    critical_stock_threshold: 5,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Lisinopril 10mg',
    brand_name: 'Lisinopril',
    generic_composition: 'Lisinopril',
    strength: '10mg',
    dosage_form: 'tablet',
    category: 'Antihypertensive',
    stock_quantity: 3,                // CRITICAL STOCK
    low_stock_threshold: 10,
    expiry_date: daysFromNow(-30),    // EXPIRED
    is_critical: true,
    critical_stock_threshold: 5,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Atorvastatin 20mg',
    brand_name: 'Lipitor',
    generic_composition: 'Atorvastatin Calcium',
    strength: '20mg',
    dosage_form: 'tablet',
    category: 'Statin',
    stock_quantity: 25,
    low_stock_threshold: 10,
    expiry_date: daysFromNow(15),     // EXPIRING SOON (within 30 days)
    is_critical: false,
    critical_stock_threshold: 5,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Paracetamol 500mg',
    brand_name: 'Calpol',
    generic_composition: 'Paracetamol',
    strength: '500mg',
    dosage_form: 'tablet',
    category: 'Analgesic',
    stock_quantity: 120,
    low_stock_threshold: 20,
    expiry_date: daysFromNow(365),
    is_critical: false,
    critical_stock_threshold: 10,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
  {
    id: 'MED-' + uuidv4().split('-')[0].toUpperCase(),
    name: 'Azithromycin 500mg',
    brand_name: 'Azee',
    generic_composition: 'Azithromycin',
    strength: '500mg',
    dosage_form: 'tablet',
    category: 'Antibiotic',
    stock_quantity: 0,                // OUT OF STOCK (tests substitute flow)
    low_stock_threshold: 10,
    expiry_date: daysFromNow(150),
    is_critical: false,
    critical_stock_threshold: 5,
    created_at: new Date().toISOString(),
    updated_at: null,
  },
];

const patients = [
  {
    patient_id: 'PAT-DEMO0001',
    name: 'Rahul Sharma',
    age: 42,
    gender: 'Male',
    created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
  {
    patient_id: 'PAT-DEMO0002',
    name: 'Priya Nair',
    age: 35,
    gender: 'Female',
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
  },
  {
    patient_id: 'PAT-DEMO0003',
    name: 'Arjun Mehta',
    age: 58,
    gender: 'Male',
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
  },
];

const prescriptions = [
  {
    id: 'RX-DEMO0001',
    patient_id: 'PAT-DEMO0001',
    doctor_name: 'Dr. Julian Vance',
    clinic: 'City Health Clinic',
    medicines: JSON.stringify([
      { name: 'Augmentin 625', dosage: '625mg', timing: 'Twice daily after meals' },
      { name: 'Paracetamol 500mg', dosage: '500mg', timing: 'As needed for fever' },
    ]),
    notes: 'Complete 7-day antibiotic course. Avoid alcohol.',
    confidence: 0.92,
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'RX-DEMO0002',
    patient_id: 'PAT-DEMO0002',
    doctor_name: 'Dr. Sarah Jenkins',
    clinic: 'NammaHealth Center',
    medicines: JSON.stringify([
      { name: 'Azithromycin 500mg', dosage: '500mg', timing: 'Once daily' }, // OUT OF STOCK → tests substitutes
      { name: 'Paracetamol 500mg', dosage: '500mg', timing: 'Twice daily' },
    ]),
    notes: 'Rest advised for 3 days.',
    confidence: 0.88,
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
];

const db = {
  patients,
  prescriptions,
  medicines,
  dispense_records: [],
};

fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
console.log('✅ Seed complete!');
console.log(`   ${patients.length} patients`);
console.log(`   ${prescriptions.length} prescriptions`);
console.log(`   ${medicines.length} medicines`);
console.log('   Alerts: 1 expired, 1 expiring soon, 1 low stock, 1 critical, 1 out of stock');
console.log(`\n📦 Written to: ${DB_PATH}`);
