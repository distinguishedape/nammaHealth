/**
 * PatientDetailScreen.js — Full patient profile + prescription history
 *
 * Receives: route.params.patientId (e.g. "PAT-DEMO0001")
 * Calls:    GET /api/patients/:id → { data: { ...patient, prescriptions: [...] } }
 *
 * Displays:
 *   - Patient header card (name, ID, age, gender)
 *   - Prescription history, newest first
 *   - Each prescription expanded to show medicines list
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getPatient } from '../../services/api';

// Generate initials from name
function initials(name = '') {
  return name
    .trim()
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

// Format ISO date string to readable format
function formatDate(iso = '') {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Parse medicines JSON from prescription (stored as JSON string or array)
function parseMedicines(raw) {
  if (!raw) return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Confidence badge colour per SPEC.md §6.1
function confidenceColor(score) {
  if (!score) return '#94a3b8';
  if (score >= 0.8) return '#16a34a';
  if (score >= 0.6) return '#d97706';
  return '#dc2626';
}

// ── Prescription card ─────────────────────────────────────────────────────────
function PrescriptionCard({ rx }) {
  const [expanded, setExpanded] = useState(true);
  const medicines = parseMedicines(rx.medicines);

  return (
    <View style={styles.rxCard}>
      {/* Card header */}
      <TouchableOpacity
        style={styles.rxHeader}
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.7}
      >
        <View style={styles.rxMeta}>
          <Text style={styles.rxId}>{rx.id}</Text>
          <Text style={styles.rxDate}>{formatDate(rx.created_at)}</Text>
        </View>
        <View style={styles.rxRight}>
          {/* Confidence badge */}
          {rx.confidence != null && (
            <View style={[styles.confBadge, { borderColor: confidenceColor(rx.confidence) }]}>
              <Text style={[styles.confText, { color: confidenceColor(rx.confidence) }]}>
                {Math.round(rx.confidence * 100)}%
              </Text>
            </View>
          )}
          <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {/* Doctor / clinic row */}
      <View style={styles.rxDocRow}>
        <Text style={styles.rxDocText}>
          {rx.doctor_name || 'Unknown Doctor'}
          {rx.clinic ? `  •  ${rx.clinic}` : ''}
        </Text>
      </View>

      {/* Medicines list */}
      {expanded && (
        <View style={styles.medList}>
          {medicines.length === 0 ? (
            <Text style={styles.medEmpty}>No medicines recorded.</Text>
          ) : (
            medicines.map((m, i) => (
              <View key={i} style={styles.medRow}>
                <View style={styles.medDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.medName}>{m.name || '—'}</Text>
                  <Text style={styles.medSub}>
                    {[m.dosage, m.timing].filter(Boolean).join('  •  ') || 'No details'}
                  </Text>
                </View>
              </View>
            ))
          )}

          {/* Notes */}
          {rx.notes ? (
            <View style={styles.notesBox}>
              <Text style={styles.notesLabel}>NOTES</Text>
              <Text style={styles.notesText}>{rx.notes}</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function PatientDetailScreen({ route, navigation }) {
  const { patientId } = route.params;

  const [patient, setPatient]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPatient = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await getPatient(patientId);
      // Support both { data: {...} } and direct object
      setPatient(res?.data ?? res);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [patientId]);

  useEffect(() => { fetchPatient(); }, [fetchPatient]);

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!patient) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Text style={styles.emptyText}>Patient not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const prescriptions = (patient.prescriptions ?? []).slice().reverse(); // newest first

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchPatient(true)}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* ── Patient header card ── */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrap}>
            <Text style={styles.avatarText}>{initials(patient.name)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.patientName}>{patient.name}</Text>
            <Text style={styles.patientId}>{patient.patient_id}</Text>
          </View>
        </View>

        {/* ── Info chips ── */}
        <View style={styles.chipRow}>
          {patient.age ? (
            <View style={styles.chip}>
              <Text style={styles.chipLabel}>AGE</Text>
              <Text style={styles.chipValue}>{patient.age} yrs</Text>
            </View>
          ) : null}
          {patient.gender ? (
            <View style={styles.chip}>
              <Text style={styles.chipLabel}>GENDER</Text>
              <Text style={styles.chipValue}>{patient.gender}</Text>
            </View>
          ) : null}
          <View style={styles.chip}>
            <Text style={styles.chipLabel}>SINCE</Text>
            <Text style={styles.chipValue}>{formatDate(patient.created_at)}</Text>
          </View>
        </View>

        {/* ── Prescription history ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Prescription History</Text>
          <View style={styles.rxCountBadge}>
            <Text style={styles.rxCountText}>{prescriptions.length}</Text>
          </View>
        </View>

        {prescriptions.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyText}>No prescriptions yet.</Text>
          </View>
        ) : (
          prescriptions.map((rx) => (
            <PrescriptionCard key={rx.id} rx={rx} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Design tokens ─────────────────────────────────────────────────────────────
const COLORS = {
  primary:  '#0056b2',
  bg:       '#f5f7f8',
  card:     '#ffffff',
  border:   'rgba(0,86,178,0.1)',
  label:    '#64748b',
};

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Profile header card
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 3,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    gap: 14,
  },
  avatarWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(0,86,178,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText:  { fontSize: 22, fontWeight: '800', color: COLORS.primary },
  patientName: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  patientId:   { fontSize: 13, color: COLORS.label, marginTop: 2 },

  // Info chips
  chipRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  chip: {
    flex: 1,
    minWidth: 90,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  chipLabel: { fontSize: 9, fontWeight: '700', color: COLORS.label, letterSpacing: 1, marginBottom: 2 },
  chipValue: { fontSize: 14, fontWeight: '700', color: '#0f172a' },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  rxCountBadge: {
    backgroundColor: COLORS.primary,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rxCountText: { fontSize: 11, fontWeight: '700', color: '#fff' },

  // Prescription card
  rxCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  rxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,86,178,0.06)',
  },
  rxMeta:  { gap: 2 },
  rxId:    { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  rxDate:  { fontSize: 11, color: COLORS.label },
  rxRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  confBadge: {
    borderWidth: 1.5,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  confText: { fontSize: 11, fontWeight: '700' },
  chevron:  { fontSize: 12, color: COLORS.label },

  rxDocRow: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,86,178,0.06)',
  },
  rxDocText: { fontSize: 12, color: COLORS.label },

  // Medicines list
  medList: { padding: 14, gap: 10 },
  medEmpty: { fontSize: 13, color: '#94a3b8', textAlign: 'center', paddingVertical: 8 },
  medRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  medDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginTop: 5,
  },
  medName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  medSub:  { fontSize: 12, color: COLORS.label, marginTop: 1 },

  // Notes
  notesBox: {
    backgroundColor: '#f0f6ff',
    borderRadius: 8,
    padding: 10,
    marginTop: 4,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
    gap: 3,
  },
  notesLabel: { fontSize: 9, fontWeight: '700', color: COLORS.primary, letterSpacing: 1 },
  notesText:  { fontSize: 13, color: '#334155' },

  // Empty state
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyIcon: { fontSize: 40 },
  emptyText: { color: '#94a3b8', fontSize: 14 },
});
