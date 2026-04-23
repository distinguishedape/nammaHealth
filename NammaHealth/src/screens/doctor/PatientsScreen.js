/**
 * PatientsScreen.js — Doctor's Patients List
 *
 * - Fetches all patients from GET /api/patients
 * - Live search filter by name or PAT-ID
 * - Patient cards with initials avatar
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getPatients } from '../../services/api';

// Generate initials from a full name
function initials(name = '') {
  return name
    .trim()
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

// Assign a deterministic pastel background from the name
const AVATAR_COLORS = ['#dbeafe', '#d1fae5', '#fce7f3', '#fef3c7', '#ede9fe'];
function avatarColor(name = '') {
  const sum = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export default function PatientsScreen({ navigation }) {
  const [patients, setPatients]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]       = useState('');
  const [filter, setFilter]       = useState('All'); // All | Recent | Critical

  const fetchPatients = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await getPatients();
      // Support both { data: [...] } and plain array responses
      setPatients(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  // ── Filter logic ─────────────────────────────────────────────────────────
  const query = search.trim().toLowerCase();
  const displayed = patients.filter((p) => {
    const matchSearch =
      !query ||
      p.name?.toLowerCase().includes(query) ||
      p.patient_id?.toLowerCase().includes(query);

    if (filter === 'Recent') {
      // Patients seen in the last 48 hours
      const hoursSince = (Date.now() - new Date(p.created_at)) / 3600000;
      return matchSearch && hoursSince <= 48;
    }
    if (filter === 'This Week') {
      // Patients created in the last 7 days
      const daysSince = (Date.now() - new Date(p.created_at)) / 86400000;
      return matchSearch && daysSince <= 7;
    }
    // 'All' — no date filter
    return matchSearch;
  });

  // ── Render helpers ────────────────────────────────────────────────────────
  function renderPatient({ item }) {
    const bg = avatarColor(item.name);
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('PatientDetail', { patientId: item.patient_id })}
      >
        <View style={[styles.avatar, { backgroundColor: bg }]}>
          <Text style={styles.avatarText}>{initials(item.name)}</Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardName}>{item.name}</Text>
          <Text style={styles.cardSub}>
            {item.patient_id}
            {item.age ? ` • ${item.age} yrs` : ''}
            {item.gender ? ` • ${item.gender}` : ''}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>
    );
  }

  const FILTERS = ['All', 'Recent', 'This Week'];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>My Patients</Text>
        <Text style={styles.count}>{displayed.length}</Text>
      </View>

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
          clearButtonMode="while-editing"
        />
      </View>

      {/* Filter tabs */}
      <View style={styles.tabs}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.tab, filter === f && styles.tabActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.tabText, filter === f && styles.tabTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* List / loading state */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={(item) => item.patient_id ?? item.id?.toString()}
          renderItem={renderPatient}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchPatients(true)}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.empty}>
                {search ? 'No patients match your search.' : 'No patients yet.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

// ── Design tokens ─────────────────────────────────────────────────────────
const COLORS = {
  primary: '#0056b2',
  bg:      '#f5f7f8',
  card:    '#ffffff',
  border:  'rgba(0,86,178,0.08)',
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  count: {
    backgroundColor: COLORS.primary,
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
    overflow: 'hidden',
  },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  searchIcon:  { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 12, color: '#0f172a' },

  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginHorizontal: 16,
    marginBottom: 4,
    gap: 24,
  },
  tab: {
    paddingBottom: 10,
    paddingTop: 2,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: COLORS.primary },
  tabText:   { fontSize: 13, fontWeight: '500', color: '#64748b' },
  tabTextActive: { fontSize: 13, fontWeight: '700', color: COLORS.primary },

  list: { padding: 12, paddingBottom: 40 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { fontSize: 16, fontWeight: '700', color: '#1e3a5f' },
  cardBody:   { flex: 1 },
  cardName:   { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  cardSub:    { fontSize: 12, color: '#64748b', marginTop: 2 },
  chevron:    { fontSize: 22, color: '#94a3b8', lineHeight: 26 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  empty:  { color: '#94a3b8', fontSize: 14 },
});
