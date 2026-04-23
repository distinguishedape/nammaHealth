/**
 * AdminPatientsScreen.js — Admin view of all patients
 *
 * Fetches GET /api/patients → shows searchable card list.
 * Tap a card → detail via GET /api/patients/:id (inline expanded view).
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { getPatients, getPatient } from '../../services/api';

function initials(name = '') {
  return name.trim().split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

function formatDate(iso = '') {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Avatar colour palette — cycle by index for variety
const AVATAR_COLORS = [
  '#dbeafe', '#dcfce7', '#fce7f3', '#fef9c3', '#ede9fe', '#ffedd5',
];
const AVATAR_TEXT_COLORS = [
  '#1d4ed8', '#15803d', '#be185d', '#854d0e', '#6d28d9', '#9a3412',
];

// ── Patient card ──────────────────────────────────────────────────────────────
function PatientCard({ patient, idx }) {
  const [expanded,  setExpanded]  = useState(false);
  const [detail,    setDetail]    = useState(null);
  const [loading,   setLoading]   = useState(false);
  const colorIdx = idx % AVATAR_COLORS.length;

  async function toggle() {
    if (expanded) { setExpanded(false); return; }
    setExpanded(true);
    if (detail) return; // already loaded
    setLoading(true);
    try {
      const res = await getPatient(patient.patient_id);
      setDetail(res?.data ?? res);
    } catch (err) {
      Alert.alert('Error', err.message);
      setExpanded(false);
    } finally {
      setLoading(false);
    }
  }

  const prescriptions = detail?.prescriptions ?? [];

  return (
    <View style={styles.card}>
      {/* Card header — always visible */}
      <TouchableOpacity style={styles.cardHeader} onPress={toggle} activeOpacity={0.75}>
        <View style={[styles.avatar, { backgroundColor: AVATAR_COLORS[colorIdx] }]}>
          <Text style={[styles.avatarText, { color: AVATAR_TEXT_COLORS[colorIdx] }]}>
            {initials(patient.name)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.patientName}>{patient.name}</Text>
          <Text style={styles.patientMeta}>
            {[patient.patient_id, patient.age ? `${patient.age} yrs` : null, patient.gender]
              .filter(Boolean).join('  ·  ')}
          </Text>
        </View>
        <View style={styles.rightCol}>
          <Text style={styles.sinceDate}>{formatDate(patient.created_at)}</Text>
          <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {/* Expanded prescription summary */}
      {expanded && (
        <View style={styles.expandBody}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={COLORS.primary} size="small" />
              <Text style={styles.loadingText}>Loading prescriptions…</Text>
            </View>
          ) : prescriptions.length === 0 ? (
            <Text style={styles.noPrescriptions}>No prescriptions on record.</Text>
          ) : (
            <>
              <Text style={styles.rxSectionLabel}>PRESCRIPTION HISTORY ({prescriptions.length})</Text>
              {[...prescriptions]
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                .map((rx) => (
                  <View key={rx.id} style={styles.rxRow}>
                    <View style={styles.rxRowLeft}>
                      <Text style={styles.rxId}>{rx.id}</Text>
                      <Text style={styles.rxMeta}>
                        {rx.doctor_name || 'Unknown Dr'}
                        {rx.clinic ? `  ·  ${rx.clinic}` : ''}
                      </Text>
                    </View>
                    <Text style={styles.rxDate}>{formatDate(rx.created_at)}</Text>
                  </View>
                ))}
            </>
          )}
        </View>
      )}
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function AdminPatientsScreen() {
  const [patients,   setPatients]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search,     setSearch]     = useState('');

  const fetchPatients = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await getPatients();
      const list = Array.isArray(data) ? data : data.data ?? [];
      // Sort newest first
      setPatients(list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchPatients(); }, [fetchPatients]));

  const q = search.trim().toLowerCase();
  const displayed = patients.filter(
    (p) =>
      !q ||
      p.name?.toLowerCase().includes(q) ||
      p.patient_id?.toLowerCase().includes(q),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or PAT-ID…"
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>

      {/* Patient count chip */}
      {!loading && (
        <View style={styles.countRow}>
          <View style={styles.countChip}>
            <Text style={styles.countNum}>{patients.length} patients registered</Text>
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
          keyExtractor={(item) => item.patient_id}
          renderItem={({ item, index }) => <PatientCard patient={item} idx={index} />}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchPatients(true)} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>🧑‍🤝‍🧑</Text>
              <Text style={styles.empty}>{search ? 'No patients match your search.' : 'No patients registered yet.'}</Text>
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

  countRow: { paddingHorizontal: 16, marginBottom: 8 },
  countChip: {
    backgroundColor: 'rgba(0,86,178,0.08)', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8, alignSelf: 'flex-start',
    borderWidth: 1, borderColor: COLORS.border,
  },
  countNum: { fontSize: 12, fontWeight: '700', color: COLORS.primary },

  list: { padding: 16, paddingBottom: 40, gap: 10 },

  card: {
    backgroundColor: '#fff', borderRadius: 14,
    borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden',
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12,
  },
  avatar: {
    width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
  },
  avatarText:   { fontSize: 17, fontWeight: '800' },
  patientName:  { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  patientMeta:  { fontSize: 12, color: '#64748b', marginTop: 2 },
  rightCol:     { alignItems: 'flex-end', gap: 4 },
  sinceDate:    { fontSize: 11, color: '#94a3b8' },
  chevron:      { fontSize: 12, color: '#94a3b8' },

  expandBody: {
    borderTopWidth: 1, borderTopColor: 'rgba(0,86,178,0.06)',
    padding: 14,
  },
  loadingRow:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  loadingText:       { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  noPrescriptions:   { color: '#94a3b8', fontSize: 13, textAlign: 'center', paddingVertical: 8 },
  rxSectionLabel:    { fontSize: 9, fontWeight: '800', color: COLORS.primary, letterSpacing: 1.2, marginBottom: 8 },

  rxRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  rxRowLeft: { flex: 1 },
  rxId:      { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  rxMeta:    { fontSize: 11, color: '#64748b', marginTop: 2 },
  rxDate:    { fontSize: 11, color: '#94a3b8', marginLeft: 8 },

  center:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  empty:     { fontSize: 14, color: '#94a3b8', textAlign: 'center' },
});
