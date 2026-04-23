/**
 * DispenseScreen.js — Pharmacist's Dispense Workflow
 *
 * Flow per SPEC.md §6.3:
 *   1. Search patient by name or PAT-ID
 *   2. Load most recent prescription
 *   3. For each medicine:
 *      - In stock → green row, tap Dispense
 *      - Out of stock → red row, tap Find Substitutes
 *   4. Dispense → POST /api/dispense → stock decrements
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getPatients, getPatient, getMedicines, dispenseMedicine } from '../../services/api';

export default function DispenseScreen({ navigation }) {
  const [search, setSearch]             = useState('');
  const [searching, setSearching]       = useState(false);
  const [results, setResults]           = useState([]);
  const [patient, setPatient]           = useState(null);
  const [prescription, setPrescription] = useState(null);
  const [inventory, setInventory]       = useState([]); // full medicine inventory for stock lookup
  const [dispensed, setDispensed]       = useState({}); // medicineIndex → true
  const [loading, setLoading]           = useState(false);

  // ── Search patients ───────────────────────────────────────────────────────
  async function searchPatients() {
    const q = search.trim().toLowerCase();
    if (!q) return;
    setSearching(true);
    try {
      const data = await getPatients();
      const list = Array.isArray(data) ? data : data.data ?? [];
      const matched = list.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.patient_id?.toLowerCase().includes(q),
      );
      setResults(matched);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSearching(false);
    }
  }

  // ── Select patient, load prescription + live inventory ───────────────────
  async function selectPatient(p) {
    setResults([]);
    setSearch(p.name);
    setLoading(true);
    try {
      // Load patient detail and all medicines in parallel
      const [detail, medData] = await Promise.all([
        getPatient(p.patient_id ?? p.id),
        getMedicines(),
      ]);

      setPatient(detail.data ?? detail);
      setInventory(Array.isArray(medData) ? medData : medData.data ?? []);

      const rxList = (detail.data ?? detail).prescriptions ?? [];
      const latest = rxList.sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      )[0];
      setPrescription(latest ?? null);
      setDispensed({});
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Resolve a prescription medicine against the live inventory ───────────
  // Returns the matching inventory entry (or null if not found / out of stock).
  function resolveInventory(med) {
    if (!med?.name) return null;
    const name = med.name.trim().toLowerCase();
    return (
      inventory.find((inv) => inv.name.trim().toLowerCase() === name) ?? null
    );
  }

  // ── Dispense a single medicine ────────────────────────────────────────────
  async function handleDispense(med, idx) {
    const inv = resolveInventory(med);

    if (!inv) {
      Alert.alert('Not in Inventory', `${med.name} is not listed in the current inventory.`);
      return;
    }

    try {
      await dispenseMedicine({
        prescription_id:       prescription.id,
        patient_id:            patient.patient_id,
        prescribed_medicine:   med.name,
        dispensed_medicine_id: inv.id,
        is_substitute:         false,
        quantity_dispensed:    1,
        pharmacist_note:       '',
      });
      setDispensed((prev) => ({ ...prev, [idx]: true }));
    } catch (err) {
      Alert.alert('Cannot Dispense', err.message);
    }
  }

  function reset() {
    setSearch('');
    setResults([]);
    setPatient(null);
    setPrescription(null);
    setInventory([]);
    setDispensed({});
  }

  // ── Parse medicines list from prescription ────────────────────────────────
  function getMedicineList() {
    if (!prescription) return [];
    try {
      const raw = prescription.medicines;
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw ?? [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  const medicines = getMedicineList();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <Text style={styles.title}>Dispense</Text>

          {/* Search bar */}
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search patient by name or PAT-ID…"
              placeholderTextColor="#94a3b8"
              value={search}
              onChangeText={setSearch}
              onSubmitEditing={searchPatients}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.searchBtn} onPress={searchPatients}>
              {searching
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.searchBtnText}>Search</Text>
              }
            </TouchableOpacity>
          </View>

          {/* Search results dropdown */}
          {results.length > 0 && (
            <View style={styles.dropdown}>
              {results.map((p) => (
                <TouchableOpacity
                  key={p.patient_id ?? p.id}
                  style={styles.dropdownItem}
                  onPress={() => selectPatient(p)}
                >
                  <Text style={styles.dropdownName}>{p.name}</Text>
                  <Text style={styles.dropdownId}>{p.patient_id}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {results.length === 0 && search.trim() && !searching && !patient && !loading && (
            <Text style={styles.noResults}>No patients found.</Text>
          )}

          {/* Loading indicator */}
          {loading && (
            <View style={styles.centerRow}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.loadingText}>Loading prescription…</Text>
            </View>
          )}

          {/* Patient selected — show prescription */}
          {patient && !loading && (
            <>
              {/* Patient banner */}
              <View style={styles.patientBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientName}>{patient.name}</Text>
                  <Text style={styles.patientMeta}>
                    {patient.patient_id}
                    {patient.age ? ` · ${patient.age} yrs` : ''}
                    {patient.gender ? ` · ${patient.gender}` : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={reset} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>✕</Text>
                </TouchableOpacity>
              </View>

              {prescription ? (
                <>
                  {/* Prescription header */}
                  <View style={styles.rxHeader}>
                    <Text style={styles.rxTitle}>Latest Prescription</Text>
                    <Text style={styles.rxDate}>
                      {new Date(prescription.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric',
                      })}
                    </Text>
                  </View>

                  {/* Doctor / clinic sub-line */}
                  {(prescription.doctor_name || prescription.clinic) ? (
                    <Text style={styles.rxDoctor}>
                      {[prescription.doctor_name, prescription.clinic].filter(Boolean).join('  •  ')}
                    </Text>
                  ) : null}

                  {/* Medicine rows */}
                  {medicines.length === 0 ? (
                    <Text style={styles.empty}>No medicines in this prescription.</Text>
                  ) : (
                    medicines.map((med, idx) => {
                      const inv         = resolveInventory(med);
                      const inStock     = (inv?.stock_quantity ?? 0) > 0;
                      const notFound    = !inv;
                      const isDispensed = dispensed[idx];

                      return (
                        <View
                          key={idx}
                          style={[
                            styles.medRow,
                            notFound
                              ? styles.medRowGrey
                              : inStock
                                ? styles.medRowGreen
                                : styles.medRowRed,
                            isDispensed && styles.medRowDispensed,
                          ]}
                        >
                          <View style={styles.medInfo}>
                            <Text style={styles.medName}>{med.name}</Text>
                            <Text style={styles.medDetail}>
                              {[med.dosage, med.timing].filter(Boolean).join('  •  ')}
                            </Text>

                            {/* Stock badge */}
                            <View style={[
                              styles.stockBadge,
                              notFound   ? styles.badgeGrey  :
                              isDispensed ? styles.badgeGreen :
                              inStock    ? styles.badgeGreen : styles.badgeRed,
                            ]}>
                              <Text style={[
                                styles.stockBadgeText,
                                notFound   ? styles.badgeGreyText  :
                                isDispensed ? styles.badgeGreenText :
                                inStock    ? styles.badgeGreenText : styles.badgeRedText,
                              ]}>
                                {isDispensed
                                  ? 'Dispensed ✓'
                                  : notFound
                                    ? 'Not in inventory'
                                    : inStock
                                      ? `In Stock (${inv.stock_quantity})`
                                      : 'Out of Stock'}
                              </Text>
                            </View>
                          </View>

                          {/* Action buttons */}
                          {!isDispensed && inStock && !notFound && (
                            <TouchableOpacity
                              style={styles.dispenseBtn}
                              onPress={() => handleDispense(med, idx)}
                            >
                              <Text style={styles.dispenseBtnText}>Dispense</Text>
                            </TouchableOpacity>
                          )}
                          {!isDispensed && !inStock && !notFound && (
                            <TouchableOpacity
                              style={styles.subBtn}
                              onPress={() =>
                                navigation.navigate('Substitutes', {
                                  medicine: { ...med, ...inv },
                                  prescription,
                                  patient,
                                })
                              }
                            >
                              <Text style={styles.subBtnText}>Substitutes</Text>
                            </TouchableOpacity>
                          )}
                          {isDispensed && (
                            <View style={styles.doneIcon}>
                              <Text style={{ fontSize: 22 }}>✅</Text>
                            </View>
                          )}
                        </View>
                      );
                    })
                  )}

                  {/* Notes */}
                  {prescription.notes ? (
                    <View style={styles.notesBox}>
                      <Text style={styles.notesLabel}>PHARMACIST INSTRUCTIONS</Text>
                      <Text style={styles.notesText}>{prescription.notes}</Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyIcon}>📋</Text>
                  <Text style={styles.empty}>No prescriptions found for this patient.</Text>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const COLORS = {
  primary: '#0056b2',
  bg:      '#f5f7f8',
  card:    '#ffffff',
  border:  'rgba(0,86,178,0.1)',
};

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 40 },

  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 16 },

  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0f172a',
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  searchBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  dropdown: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    overflow: 'hidden',
  },
  dropdownItem:  { padding: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  dropdownName:  { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  dropdownId:    { fontSize: 12, color: '#64748b', marginTop: 2 },
  noResults:     { color: '#94a3b8', fontSize: 13, marginBottom: 8 },

  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: { color: COLORS.primary, fontWeight: '600' },

  patientBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,86,178,0.08)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  patientName: { fontSize: 16, fontWeight: '700', color: COLORS.primary },
  patientMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  clearBtn:    { padding: 6 },
  clearBtnText:{ fontSize: 18, color: '#94a3b8' },

  rxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  rxTitle:  { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  rxDate:   { fontSize: 12, color: '#64748b' },
  rxDoctor: { fontSize: 12, color: '#64748b', marginBottom: 12, fontStyle: 'italic' },

  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderLeftWidth: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  medRowGreen:     { borderLeftColor: '#16a34a', borderColor: 'rgba(22,163,74,0.15)' },
  medRowRed:       { borderLeftColor: '#dc2626', borderColor: 'rgba(220,38,38,0.15)' },
  medRowGrey:      { borderLeftColor: '#94a3b8', borderColor: 'rgba(148,163,184,0.2)' },
  medRowDispensed: { opacity: 0.65 },

  medInfo:   { flex: 1 },
  medName:   { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  medDetail: { fontSize: 12, color: '#64748b', marginTop: 2, marginBottom: 6 },

  stockBadge: {
    alignSelf: 'flex-start',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeGreen:     { backgroundColor: '#dcfce7' },
  badgeRed:       { backgroundColor: '#fee2e2' },
  badgeGrey:      { backgroundColor: '#f1f5f9' },
  badgeGreenText: { fontSize: 10, fontWeight: '700', color: '#15803d' },
  badgeRedText:   { fontSize: 10, fontWeight: '700', color: '#b91c1c' },
  badgeGreyText:  { fontSize: 10, fontWeight: '700', color: '#64748b' },
  stockBadgeText: { fontSize: 10, fontWeight: '700' },

  dispenseBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    elevation: 2,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  dispenseBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  subBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  subBtnText: { color: '#b91c1c', fontWeight: '700', fontSize: 13 },

  doneIcon: { marginLeft: 8 },

  notesBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    marginTop: 4,
  },
  notesLabel: { fontSize: 10, fontWeight: '700', color: COLORS.primary, letterSpacing: 1, marginBottom: 4 },
  notesText:  { fontSize: 13, color: '#334155', lineHeight: 20 },

  emptyBox: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyIcon: { fontSize: 40 },
  empty:     { color: '#94a3b8', fontSize: 14, textAlign: 'center' },
});
