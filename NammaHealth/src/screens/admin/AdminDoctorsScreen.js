/**
 * AdminDoctorsScreen.js — Admin view of all doctors
 *
 * Calls GET /api/admin/doctors → aggregated from prescriptions.
 * Shows doctor cards with patient_count badge, rx_count, clinic.
 * Tap chevron → expands patient list preview.
 * Tap "View All Patients" → navigates to DoctorDetailScreen.
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { getDoctors } from '../../services/api';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function initials(name = '') {
  return name.trim().split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

function formatDate(iso = '') {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Patient row inside a doctor card ─────────────────────────────────────────
function PatientRow({ patient }) {
  return (
    <View style={styles.patientRow}>
      <View style={styles.patientAvatar}>
        <Text style={styles.patientAvatarText}>{initials(patient.name)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.patientName}>{patient.name}</Text>
        <Text style={styles.patientMeta}>
          {[patient.patient_id, patient.age ? `${patient.age} yrs` : null, patient.gender]
            .filter(Boolean).join('  ·  ')}
        </Text>
      </View>
      <Text style={styles.patientDate}>{formatDate(patient.last_rx_date)}</Text>
    </View>
  );
}

// ── Doctor card ───────────────────────────────────────────────────────────────
function DoctorCard({ doctor, onViewDetail }) {
  const [expanded, setExpanded] = useState(false);

  function toggle() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((v) => !v);
  }

  return (
    <View style={styles.card}>
      {/* Header row — always visible */}
      <TouchableOpacity style={styles.cardHeader} onPress={toggle} activeOpacity={0.75}>
        {/* Avatar */}
        <View style={styles.doctorAvatar}>
          <Text style={styles.doctorAvatarText}>{initials(doctor.name)}</Text>
        </View>

        {/* Name + clinic */}
        <View style={{ flex: 1 }}>
          <Text style={styles.doctorName}>{doctor.name}</Text>
          {doctor.clinic ? (
            <Text style={styles.doctorClinic}>{doctor.clinic}</Text>
          ) : null}
        </View>

        {/* Stats */}
        <View style={styles.statsCol}>
          <View style={styles.patientBadge}>
            <Text style={styles.patientBadgeNum}>{doctor.patient_count}</Text>
            <Text style={styles.patientBadgeLabel}>pts</Text>
          </View>
          <Text style={styles.rxCount}>{doctor.rx_count} rx</Text>
        </View>

        <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {/* Last seen row */}
      <View style={styles.cardMeta}>
        <Text style={styles.cardMetaText}>Last prescription: {formatDate(doctor.last_seen)}</Text>
      </View>

      {/* Patient list — shown when expanded (preview: first 3) */}
      {expanded && (
        <View style={styles.patientList}>
          <Text style={styles.patientListHeader}>PATIENTS UNDER THIS DOCTOR</Text>
          {doctor.patients.slice(0, 3).map((p) => (
            <PatientRow key={p.patient_id} patient={p} />
          ))}
          {/* View All button */}
          <TouchableOpacity
            style={styles.viewAllBtn}
            onPress={onViewDetail}
            activeOpacity={0.75}
          >
            <Text style={styles.viewAllText}>
              View All {doctor.patient_count} Patient{doctor.patient_count !== 1 ? 's' : ''} →
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function AdminDoctorsScreen({ navigation }) {
  const [doctors, setDoctors]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]       = useState('');

  const fetchDoctors = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await getDoctors();
      setDoctors(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchDoctors(); }, [fetchDoctors]));

  const q = search.trim().toLowerCase();
  const displayed = doctors.filter(
    (d) =>
      !q ||
      d.name.toLowerCase().includes(q) ||
      (d.clinic || '').toLowerCase().includes(q),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search doctors or clinic…"
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
      </View>

      {/* Summary chip */}
      {!loading && (
        <View style={styles.summaryRow}>
          <View style={styles.summaryChip}>
            <Text style={styles.summaryNum}>{doctors.length}</Text>
            <Text style={styles.summaryLabel}>Doctors</Text>
          </View>
          <View style={styles.summaryChip}>
            <Text style={styles.summaryNum}>
              {doctors.reduce((s, d) => s + d.patient_count, 0)}
            </Text>
            <Text style={styles.summaryLabel}>Patients</Text>
          </View>
          <View style={styles.summaryChip}>
            <Text style={styles.summaryNum}>
              {doctors.reduce((s, d) => s + d.rx_count, 0)}
            </Text>
            <Text style={styles.summaryLabel}>Prescriptions</Text>
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={(item) => item.name}
          renderItem={({ item }) => (
            <DoctorCard
              doctor={item}
              onViewDetail={() => navigation.navigate('DoctorDetail', { doctor: item })}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchDoctors(true)} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>👨‍⚕️</Text>
              <Text style={styles.empty}>No doctors found.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const COLORS = { primary: '#0056b2', bg: '#f5f7f8', border: 'rgba(0,86,178,0.1)' };

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  searchWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, marginHorizontal: 16, marginVertical: 12, paddingHorizontal: 12,
    borderWidth: 1, borderColor: COLORS.border, elevation: 1,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  searchIcon:  { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 12, color: '#0f172a' },

  summaryRow: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 8,
  },
  summaryChip: {
    flex: 1, backgroundColor: 'rgba(0,86,178,0.08)', borderRadius: 12,
    paddingVertical: 10, alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.border,
  },
  summaryNum:   { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  summaryLabel: { fontSize: 9,  fontWeight: '700', color: COLORS.primary, textTransform: 'uppercase', letterSpacing: 0.5 },

  list: { padding: 16, paddingBottom: 40, gap: 12 },

  card: {
    backgroundColor: '#fff', borderRadius: 14,
    borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden',
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12,
  },
  doctorAvatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(0,86,178,0.12)', alignItems: 'center', justifyContent: 'center',
  },
  doctorAvatarText: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
  doctorName:   { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  doctorClinic: { fontSize: 12, color: '#64748b', marginTop: 2 },

  statsCol: { alignItems: 'center', marginRight: 4 },
  patientBadge: {
    backgroundColor: COLORS.primary, borderRadius: 10,
    paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center', minWidth: 44,
  },
  patientBadgeNum:   { fontSize: 16, fontWeight: '800', color: '#fff' },
  patientBadgeLabel: { fontSize: 9,  fontWeight: '700', color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase' },
  rxCount:           { fontSize: 10, color: '#94a3b8', marginTop: 4 },
  chevron:           { fontSize: 12, color: '#94a3b8', marginLeft: 4 },

  cardMeta: {
    paddingHorizontal: 14, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,86,178,0.06)',
  },
  cardMetaText: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic' },

  patientList: { padding: 14, gap: 10 },
  patientListHeader: {
    fontSize: 9, fontWeight: '800', color: COLORS.primary,
    letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 4,
  },

  patientRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  patientAvatar: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center',
  },
  patientAvatarText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  patientName:       { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  patientMeta:       { fontSize: 11, color: '#64748b', marginTop: 1 },
  patientDate:       { fontSize: 11, color: '#94a3b8' },

  viewAllBtn: {
    marginTop: 8, paddingVertical: 10,
    backgroundColor: 'rgba(0,86,178,0.07)',
    borderRadius: 8, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,86,178,0.18)',
  },
  viewAllText: {
    fontSize: 12, fontWeight: '700', color: '#0056b2',
    letterSpacing: 0.3,
  },

  center:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  empty:     { fontSize: 14, color: '#94a3b8' },
});
