/**
 * DoctorDetailScreen.js — Full-page detail for a doctor in Admin view
 *
 * Receives `doctor` param (from AdminDoctorsScreen navigation).
 * Displays:
 *   - Doctor header card (avatar, name, clinic, stats)
 *   - Full list of assigned patients with avatars, age/gender, last-rx-date
 */
import React from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// ── Helpers ────────────────────────────────────────────────────────────────────
function initials(name = '') {
  return name.trim().split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

function formatDate(iso = '') {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

// Colour palette for patient avatars — cycle by index
const AVATAR_COLORS      = ['#dbeafe', '#dcfce7', '#fce7f3', '#fef9c3', '#ede9fe', '#ffedd5'];
const AVATAR_TEXT_COLORS = ['#1d4ed8', '#15803d', '#be185d', '#854d0e', '#6d28d9', '#9a3412'];

// ── Patient row ────────────────────────────────────────────────────────────────
function PatientItem({ patient, index }) {
  const ci = index % AVATAR_COLORS.length;
  const metaParts = [
    patient.patient_id,
    patient.age  ? `${patient.age} yrs`  : null,
    patient.gender,
  ].filter(Boolean);

  return (
    <View style={styles.patientCard}>
      {/* Avatar */}
      <View style={[styles.avatar, { backgroundColor: AVATAR_COLORS[ci] }]}>
        <Text style={[styles.avatarText, { color: AVATAR_TEXT_COLORS[ci] }]}>
          {initials(patient.name)}
        </Text>
      </View>

      {/* Name + meta */}
      <View style={{ flex: 1 }}>
        <Text style={styles.patientName}>{patient.name}</Text>
        <Text style={styles.patientMeta} numberOfLines={1}>
          {metaParts.join('  ·  ')}
        </Text>
      </View>

      {/* Last visit */}
      <View style={styles.dateCol}>
        <Text style={styles.dateLabel}>Last visit</Text>
        <Text style={styles.dateValue}>{formatDate(patient.last_rx_date)}</Text>
      </View>
    </View>
  );
}

// ── Main screen ────────────────────────────────────────────────────────────────
export default function DoctorDetailScreen({ route }) {
  const { doctor } = route.params;
  const patients   = doctor.patients ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <FlatList
        data={patients}
        keyExtractor={(item) => item.patient_id}
        renderItem={({ item, index }) => <PatientItem patient={item} index={index} />}
        contentContainerStyle={styles.listContent}
        // ── Doctor header card ────────────────────────────────────────────────
        ListHeaderComponent={() => (
          <>
            {/* Doctor summary card */}
            <View style={styles.docCard}>
              <View style={styles.docAvatarWrap}>
                <View style={styles.docAvatar}>
                  <Text style={styles.docAvatarText}>{initials(doctor.name)}</Text>
                </View>
              </View>

              <Text style={styles.docName}>{doctor.name}</Text>
              {doctor.clinic ? (
                <Text style={styles.docClinic}>🏥  {doctor.clinic}</Text>
              ) : null}

              {/* Stat chips */}
              <View style={styles.statsRow}>
                <View style={styles.statChip}>
                  <Text style={styles.statNum}>{doctor.patient_count}</Text>
                  <Text style={styles.statLabel}>Patients</Text>
                </View>
                <View style={[styles.statChip, styles.statChipAlt]}>
                  <Text style={[styles.statNum, styles.statNumAlt]}>{doctor.rx_count}</Text>
                  <Text style={[styles.statLabel, styles.statLabelAlt]}>Prescriptions</Text>
                </View>
                <View style={[styles.statChip, styles.statChipGreen]}>
                  <Text style={[styles.statNum, styles.statNumGreen]}>
                    {formatDate(doctor.last_seen)}
                  </Text>
                  <Text style={[styles.statLabel, styles.statLabelGreen]}>Last Active</Text>
                </View>
              </View>
            </View>

            {/* Section header */}
            <Text style={styles.sectionHeader}>
              ASSIGNED PATIENTS ({patients.length})
            </Text>
          </>
        )}
        ListEmptyComponent={() => (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyIcon}>🧑‍⚕️</Text>
            <Text style={styles.emptyText}>No patients assigned yet.</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const PRIMARY = '#0056b2';
const BG      = '#f5f7f8';
const BORDER  = 'rgba(0,86,178,0.1)';

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: BG },

  listContent: { paddingBottom: 40 },

  // Doctor header card
  docCard: {
    margin: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1, borderColor: BORDER,
    elevation: 3,
    shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  docAvatarWrap: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: 'rgba(0,86,178,0.08)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2, borderColor: 'rgba(0,86,178,0.2)',
  },
  docAvatar: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: 'rgba(0,86,178,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  docAvatarText: { fontSize: 24, fontWeight: '800', color: PRIMARY },
  docName: { fontSize: 20, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  docClinic: { fontSize: 13, color: '#64748b', marginTop: 4, textAlign: 'center' },

  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    width: '100%',
  },
  statChip: {
    flex: 1,
    backgroundColor: 'rgba(0,86,178,0.08)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1, borderColor: BORDER,
  },
  statChipAlt:   { backgroundColor: 'rgba(0,86,178,0.04)' },
  statChipGreen: { backgroundColor: 'rgba(22,163,74,0.07)', borderColor: 'rgba(22,163,74,0.2)' },
  statNum:      { fontSize: 18, fontWeight: '800', color: PRIMARY },
  statNumAlt:   { fontSize: 18, fontWeight: '800', color: '#334155' },
  statNumGreen: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  statLabel:     { fontSize: 9, fontWeight: '700', color: PRIMARY,   textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  statLabelAlt:  { fontSize: 9, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  statLabelGreen:{ fontSize: 9, fontWeight: '700', color: '#15803d', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },

  sectionHeader: {
    fontSize: 10, fontWeight: '800', color: PRIMARY,
    letterSpacing: 1.5, textTransform: 'uppercase',
    paddingHorizontal: 20, marginBottom: 8,
  },

  // Patient rows
  patientCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16, marginBottom: 8,
    borderRadius: 12, padding: 12, gap: 12,
    borderWidth: 1, borderColor: BORDER,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800' },
  patientName: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  patientMeta: { fontSize: 11, color: '#64748b', marginTop: 2 },

  dateCol: { alignItems: 'flex-end' },
  dateLabel: { fontSize: 9,  color: '#94a3b8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  dateValue: { fontSize: 11, color: '#475569', fontWeight: '600', marginTop: 2 },

  emptyWrap: { alignItems: 'center', paddingTop: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { fontSize: 14, color: '#94a3b8' },
});
