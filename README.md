<div align="center">

# NammaHealth

### A role-based healthcare operations platform — prescription OCR, inventory, and dispensing, all in one app.

[![React Native](https://img.shields.io/badge/React_Native-0.81-61DAFB?logo=react&logoColor=white)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-54-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Mistral AI](https://img.shields.io/badge/Mistral_AI-OCR-FF7000?logo=mistralai&logoColor=white)](https://mistral.ai/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](#license)

*Scan a handwritten prescription with your phone → AI extracts structured data → pharmacist dispenses from live inventory → admin tracks stock alerts in real time.*

</div>

---

## Why I built this

Small clinics and neighborhood pharmacies in India still run on paper prescriptions and handwritten stock registers. Errors at the dispensing counter — wrong strength, expired stock, missed substitutes — are common and costly. **NammaHealth** prototypes what it would look like to digitise that entire flow in a single cross-platform app, with an AI-powered scanner so pharmacists never have to re-key a prescription.

---

## Highlights

- **End-to-end system** — mobile app + REST API + AI pipeline, not a UI skin over a mock.
- **Two-step OCR pipeline** — Mistral's `mistral-ocr-latest` reads the image, `mistral-small-latest` parses it into structured JSON with a confidence score.
- **Three role-based workspaces** — a single app serves Doctors, Pharmacists, and Admins, each with a tailored tab bar and flows.
- **Live inventory intelligence** — alert flags (`expired`, `expiring_soon`, `critical_stock`, `low_stock`) are computed at read-time so the UI always reflects reality.
- **Generic substitutes engine** — when a medicine is out of stock, the pharmacist screen surfaces same-composition alternatives in one tap.
- **Patient name normalisation** — fuzzy-matches existing patients so prescriptions don't fragment across typos and case differences.

---

## Demo

> Add screenshots / GIFs here after recording.

```
assets/
├── demo-scanner.gif     ← Doctor scans a prescription
├── demo-dispense.gif    ← Pharmacist dispenses with substitute lookup
└── demo-admin.gif       ← Admin dashboard with stock alerts
```

---

## Architecture

```
┌─────────────────────────────────┐        ┌──────────────────────────────┐
│      React Native (Expo)        │        │     Express REST API         │
│                                 │        │                              │
│  ┌─────────────────────────┐    │        │  /api/scan        ──┐        │
│  │  Role Selection         │    │        │  /api/prescriptions │        │
│  └──────────┬──────────────┘    │        │  /api/patients      │        │
│             ▼                   │  HTTP  │  /api/medicines     │        │
│  ┌─────────┬─────────┬───────┐  │ ─────► │  /api/dispense      │        │
│  │ Doctor  │Pharmac. │ Admin │  │        │  /api/admin/*       │        │
│  └─────────┴─────────┴───────┘  │        │                     │        │
│                                 │        └─────────────────────┼────────┘
└─────────────────────────────────┘                              │
                                                                 ▼
                                              ┌──────────────────────────┐
                                              │   Mistral AI Pipeline    │
                                              │  OCR ─► Structured JSON  │
                                              └──────────────────────────┘
                                                         │
                                                         ▼
                                              ┌──────────────────────────┐
                                              │   rxscan-db.json (FS)    │
                                              │  patients · meds · rx    │
                                              │  · dispense_records      │
                                              └──────────────────────────┘
```

---

## Tech Stack

| Layer            | Technology                                           |
|------------------|------------------------------------------------------|
| Mobile App       | React Native 0.81, Expo 54                           |
| Navigation       | React Navigation 7 (native-stack + bottom-tabs)      |
| Backend          | Node.js, Express 5                                   |
| Image Uploads    | Multer 2 (in-memory)                                 |
| Persistence      | JSON flat-file (`rxscan-db.json`)                    |
| AI / OCR         | Mistral `mistral-ocr-latest` + `mistral-small-latest`|
| IDs              | `uuid` v4, prefixed (`PAT-`, `RX-`, `MED-`)          |
| Config           | `dotenv`                                             |

---

## Features by Role

### 👨‍⚕️ Doctor
- Capture prescription from camera or upload from gallery
- AI extracts patient name, doctor, clinic, medicines, dosages, timings
- Review / edit every field before saving — human-in-the-loop by design
- Browse patients and their full prescription history

### 💊 Pharmacist
- Search patients by name or ID
- Load the latest active prescription with a single tap
- Real-time stock validation before dispensing
- Automatic stock decrement on confirmed dispense
- Find in-stock substitutes by composition, strength, and dosage form

### 🛡️ Admin
- Dashboard of stock alerts: expired, expiring soon, critical, low-stock
- Full inventory list with search and filtering
- Add new medicines or update stock / expiry in-place
- Aggregated doctor view with patient and prescription counts
- Browse and manage all patients

---

## Project Structure

```
nammaHealth/
├── server.js                        # Express API (500 lines — routes + OCR pipeline)
├── seed.js                          # Seeds demo data into rxscan-db.json
├── rxscan-db.json                   # Flat-file JSON database
├── package.json                     # Backend dependencies
├── .env.example                     # template — copy to .env and add your key (git-ignored)
│
└── NammaHealth/                     # React Native mobile app
    ├── App.js                       # Root navigator (role-based tab + stack)
    ├── index.js                     # Expo entry point
    ├── app.json                     # Expo app config
    └── src/
        ├── services/api.js          # Centralized API client
        ├── components/
        └── screens/
            ├── RoleSelectionScreen.js
            ├── doctor/        # Scanner · Patients · PatientDetail
            ├── pharmacist/    # Dispense · Substitutes
            └── admin/         # Dashboard · Inventory · AddMedicine · Doctors · Patients
```

---

## Quick Start

### Prerequisites
- Node.js **v18+** and npm
- Expo CLI (`npm i -g expo-cli` or use `npx expo`)
- Expo Go app on your phone *or* an Android/iOS emulator
- A Mistral API key — [console.mistral.ai](https://console.mistral.ai/api-keys/)

### 1. Clone & install

```bash
git clone <your-repo-url>
cd nammaHealth

# Backend
npm install

# Mobile app
cd NammaHealth
npm install
cd ..
```

### 2. Configure environment

Create `.env` in the project root:

```env
MISTRAL_API_KEY=your_mistral_api_key_here
PORT=3000
```

### 3. Point the app at your backend

Edit `NammaHealth/src/services/api.js` and set `BASE_URL` to your machine's LAN IP:

```js
const BASE_URL = 'http://192.168.x.x:3000';
```

> Your phone and laptop must share the same Wi-Fi. Find your IP with `ipconfig` (Windows) or `ifconfig` (macOS/Linux).

### 4. Seed demo data (optional)

```bash
node seed.js
```

### 5. Run both services

```bash
# Terminal 1 — backend
npm start

# Terminal 2 — mobile app
cd NammaHealth
npx expo start
```

Press `a` (Android), `i` (iOS), or scan the QR code with Expo Go.

---

## API Reference

Base URL: `http://localhost:3000`

### OCR & Prescriptions

| Method | Endpoint                 | Description                                                            |
|--------|--------------------------|------------------------------------------------------------------------|
| POST   | `/api/scan`              | Upload prescription image for OCR (`multipart/form-data`, field `image`) |
| POST   | `/api/prescriptions`     | Save a confirmed prescription                                          |

### Patients

| Method | Endpoint                 | Description                                   |
|--------|--------------------------|-----------------------------------------------|
| GET    | `/api/patients`          | List all patients                             |
| GET    | `/api/patients/:id`      | Get patient + their prescriptions             |
| POST   | `/api/patients`          | Create or match patient by normalised name    |
| DELETE | `/api/patients/:id`      | Delete patient                                |

### Medicines & Inventory

| Method | Endpoint                         | Description                                          |
|--------|----------------------------------|------------------------------------------------------|
| GET    | `/api/medicines`                 | All medicines with computed alert flags              |
| GET    | `/api/medicines/alerts`          | Only medicines with active alerts                    |
| GET    | `/api/medicines/:id`             | Single medicine                                      |
| POST   | `/api/medicines`                 | Add medicine                                         |
| PUT    | `/api/medicines/:id`             | Update (stock, expiry, etc.)                         |
| DELETE | `/api/medicines/:id`             | Delete medicine                                      |
| POST   | `/api/medicines/substitutes`     | Find substitutes by composition / strength / form    |

### Dispensing

| Method | Endpoint                         | Description                                          |
|--------|----------------------------------|------------------------------------------------------|
| POST   | `/api/dispense`                  | Confirm dispense (decrements stock)                  |
| GET    | `/api/dispense/patient/:id`      | Dispense history for a patient                       |

### Admin

| Method | Endpoint                 | Description                                             |
|--------|--------------------------|---------------------------------------------------------|
| GET    | `/api/admin/doctors`     | Aggregated doctor list with patient / Rx counts         |

---

## Data Model

Four top-level arrays in `rxscan-db.json`:

<details>
<summary><b>Patient</b></summary>

```json
{
  "patient_id": "PAT-ABC12345",
  "name": "Rahul Sharma",
  "age": 42,
  "gender": "Male",
  "created_at": "2026-03-09T18:42:01.215Z"
}
```
</details>

<details>
<summary><b>Medicine</b></summary>

```json
{
  "id": "MED-ABC12345",
  "name": "Augmentin 625",
  "brand_name": "Augmentin",
  "generic_composition": "Amoxicillin + Clavulanate",
  "strength": "625mg",
  "dosage_form": "tablet",
  "category": "Antibiotic",
  "stock_quantity": 48,
  "low_stock_threshold": 10,
  "critical_stock_threshold": 5,
  "expiry_date": "2026-10-06",
  "created_at": "2026-03-12T00:02:00.000Z"
}
```

Alert flags (`expired`, `expiring_soon`, `critical_stock`, `important_stock`, `days_to_expiry`) are **computed at read-time** and never persisted, so they always reflect the current date.
</details>

<details>
<summary><b>Prescription</b></summary>

```json
{
  "id": "RX-ABC12345",
  "patient_id": "PAT-ABC12345",
  "doctor_name": "Dr. Julian Vance",
  "clinic": "City Health Clinic",
  "medicines": "[{\"name\":\"Augmentin 625\",\"dosage\":\"625mg\",\"timing\":\"Twice daily\"}]",
  "notes": "Complete 7-day course",
  "confidence": 0.92,
  "created_at": "2026-03-11T19:25:09.024Z"
}
```
</details>

<details>
<summary><b>Dispense Record</b></summary>

```json
{
  "id": "uuid-v4",
  "prescription_id": "RX-ABC12345",
  "patient_id": "PAT-ABC12345",
  "prescribed_medicine": "Augmentin 625",
  "dispensed_medicine_id": "MED-ABC12345",
  "is_substitute": false,
  "quantity_dispensed": 1,
  "pharmacist_note": "",
  "dispensed_at": "2026-03-12T00:05:00.000Z"
}
```
</details>

---

## AI Pipeline

The `/api/scan` endpoint runs a two-step pipeline inside `server.js`:

1. **OCR** — the uploaded image hits `mistral-ocr-latest`, which returns raw text / markdown extracted from the prescription.
2. **Structured parsing** — the raw text is passed to `mistral-small-latest` with a schema-constrained prompt that returns:
   ```json
   {
     "patient_name": "...",
     "doctor_name":  "...",
     "clinic":       "...",
     "medicines":    [{ "name": "...", "dosage": "...", "timing": "..." }],
     "notes":        "...",
     "confidence":   0.92
   }
   ```

The mobile app pre-fills every field and **always** shows a review screen before saving — the model is a first draft, never the final word.

---

## Technical Decisions

- **Flat-file JSON instead of Postgres/SQLite.** The app is a portfolio-grade demo; a JSON file keeps setup to `node seed.js` with zero external dependencies. The read/write helpers are isolated in two functions, so swapping in a real DB is a one-afternoon change.
- **Alert flags computed at read-time.** Storing `expired: true` in the DB would rot the moment the server clock moves. Computing flags in `computeFlags()` on every read keeps the UI honest.
- **Name normalisation for patient matching.** Doctors and pharmacists type differently — `"Rahul Sharma"`, `"rahul  sharma"`, `"Rahul Sharma."` all collapse to the same key, so patient records don't fragment.
- **Role switching without re-auth.** A "Back to Roles" button resets the navigator stack. For a demo, this beats a login flow; for production, this is where auth would plug in.
- **In-memory Multer uploads.** Prescription images never touch disk on the server — they're streamed straight to Mistral and discarded.

---

## Roadmap

- [ ] Persistent auth (JWT + role claims)
- [ ] Swap JSON DB for Postgres + Prisma
- [ ] Push notifications for critical stock
- [ ] Export dispense history to PDF
- [ ] Offline-first queue for rural connectivity
- [ ] Unit tests (Jest) + API tests (Supertest)

---

## Troubleshooting

| Problem                                        | Fix                                                                                   |
|------------------------------------------------|---------------------------------------------------------------------------------------|
| Phone can't reach the backend                  | Confirm `BASE_URL` uses your LAN IP (not `localhost`) and both devices share Wi-Fi    |
| `MISTRAL_API_KEY not set`                      | Create `.env` in the **project root** (not the `NammaHealth/` folder) with the key    |
| Camera permission denied on iOS                | Expo Go needs camera permission granted in iOS Settings → Expo Go                     |
| `rxscan-db.json` corrupt after a crash         | Delete it and re-run `node seed.js`                                                   |
| Port 3000 already in use                       | Set `PORT=3001` in `.env` and update `BASE_URL` accordingly                           |

---

## License

MIT — see below.

## Author

Built by **Sandim Kaushik**. Open to feedback, PRs, and collaboration.

- 📧 sandimkaushik359@gmail.com

If this project gave you ideas, a ⭐ on the repo goes a long way.
