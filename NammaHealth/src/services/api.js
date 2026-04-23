/**
 * api.js — All backend API calls for NammaHealth
 * Base URL points to the local Express server
 */

// Set this to your machine's LAN IP so Expo Go on your phone can reach the backend.
// Run `ipconfig` (Windows) or `ifconfig` (macOS/Linux) to find it.
const BASE_URL = 'http://192.168.x.x:3000';

// ─── Generic Helpers ──────────────────────────────────────────────────────────

async function request(method, path, body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);
  const json = await response.json();

  // Surface server-side errors explicitly
  if (!response.ok) {
    throw new Error(json.error || `Request failed with status ${response.status}`);
  }

  return json;
}

const get  = (path)        => request('GET',    path);
const post = (path, body)  => request('POST',   path, body);
const put  = (path, body)  => request('PUT',    path, body);
const patch = (path, body) => request('PATCH',  path, body);
const del  = (path)        => request('DELETE', path);

// ─── Doctor — Scan ────────────────────────────────────────────────────────────

/**
 * Upload an image for OCR prescription scan.
 * @param {string} imageUri - local URI of the captured image
 */
export async function scanPrescription(imageUri) {
  const formData = new FormData();
  formData.append('image', {
    uri: imageUri,
    name: 'prescription.jpg',
    type: 'image/jpeg',
  });

  const response = await fetch(`${BASE_URL}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/form-data' },
    body: formData,
  });

  const json = await response.json();
  if (!response.ok) throw new Error(json.error || 'Scan failed');
  return json;
}

// ─── Patients ─────────────────────────────────────────────────────────────────

/** Get all patients */
export const getPatients = () => get('/api/patients');

/** Get a single patient and their prescription history */
export const getPatient = (id) => get(`/api/patients/${id}`);

/** Delete a patient */
export const deletePatient = (id) => del(`/api/patients/${id}`);

// ─── Admin ────────────────────────────────────────────────────────────────────

/** Get all doctors aggregated from prescriptions, with patient lists */
export const getDoctors = () => get('/api/admin/doctors');

// ─── Medicines / Inventory ────────────────────────────────────────────────────

/** Get all medicines (with computed alert flags) */
export const getMedicines = () => get('/api/medicines');

/** Get active alerts: expired / low / critical */
export const getMedicineAlerts = () => get('/api/medicines/alerts');

/** Get a single medicine by id */
export const getMedicine = (id) => get(`/api/medicines/${id}`);

/** Add a new medicine */
export const addMedicine = (data) => post('/api/medicines', data);

/** Update a medicine (stock, expiry, any field) */
export const updateMedicine = (id, data) => put(`/api/medicines/${id}`, data);

/** Delete a medicine */
export const deleteMedicine = (id) => del(`/api/medicines/${id}`);

// ─── Substitution ─────────────────────────────────────────────────────────────

/**
 * Find in-stock generic substitutes for a medicine.
 * @param {{ name: string, strength: string, dosage_form: string }} params
 */
export const getSubstitutes = (params) => post('/api/medicines/substitutes', params);

// ─── Pharmacist — Dispensing ──────────────────────────────────────────────────

/**
 * Confirm a dispense; reduces stock_quantity by quantity_dispensed.
 */
export const dispenseMedicine = (data) => post('/api/dispense', data);

/** Get dispense history for a patient */
export const getDispenseHistory = (patientId) => get(`/api/dispense/patient/${patientId}`);

// ─── Pharmacy Stock (legacy endpoints from existing backend) ──────────────────

/** Get pharmacy stock with flags */
export const getPharmacyStock = () => get('/api/pharmacy/stock');

/** Patch stock for a medicine (legacy endpoint) */
export const patchStock = (id, data) => patch(`/api/pharmacy/stock/${id}`, data);
