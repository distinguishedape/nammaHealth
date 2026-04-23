/**
 * InventoryScreen.js — Admin Medicine Inventory
 *
 * Fetches GET /api/medicines and renders a searchable, filterable list.
 * Alert badges computed from flags returned by the backend.
 * Tap a row to edit via AddMedicineScreen.
 */
import React, { useState, useCallback, useLayoutEffect } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { getMedicines } from '../../services/api';

const FILTERS = ['All', 'Expired', 'Low Stock', 'Critical'];

function alertBadge(med) {
  if (med.expired)         return { label: 'Expired',   bg: '#fee2e2', text: '#b91c1c' };
  if (med.critical_stock)  return { label: 'Critical',  bg: '#ffedd5', text: '#9a3412' };
  if (med.important_stock) return { label: 'Low Stock', bg: '#fef3c7', text: '#78350f' };
  if (med.expiring_soon)   return { label: 'Exp. Soon', bg: '#fef9c3', text: '#92400e' };
  return null;
}

export default function InventoryScreen({ navigation }) {
  const [medicines, setMedicines]  = useState([]);
  const [loading, setLoading]      = useState(true);
  const [refreshing, setRefreshing]= useState(false);
  const [search, setSearch]        = useState('');
  const [filter, setFilter]        = useState('All');

  const fetchMedicines = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await getMedicines();
      setMedicines(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchMedicines(); }, [fetchMedicines]));

  // Put the '+ Add' button in the native header (right side)
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => navigation.navigate('AddMedicine', { medicine: null })}
          style={{ paddingHorizontal: 4 }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={{ color: '#0056b2', fontWeight: '700', fontSize: 15 }}>+ Add</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  const q = search.trim().toLowerCase();
  const displayed = medicines.filter((m) => {
    const matchSearch = !q || m.name?.toLowerCase().includes(q) ||
      m.generic_composition?.toLowerCase().includes(q) ||
      m.brand_name?.toLowerCase().includes(q);

    if (filter === 'Expired')    return matchSearch && m.expired;
    if (filter === 'Low Stock')  return matchSearch && m.important_stock;
    if (filter === 'Critical')   return matchSearch && m.critical_stock;
    return matchSearch;
  });

  function renderMedicine({ item }) {
    const badge = alertBadge(item);
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => navigation.navigate('AddMedicine', { medicine: item })}
        activeOpacity={0.75}
      >
        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <Text style={styles.medName} numberOfLines={1}>{item.name}</Text>
            {badge && (
              <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
              </View>
            )}
          </View>
          <Text style={styles.medSub}>
            {item.generic_composition}  ·  {item.strength}  ·  {item.dosage_form}
          </Text>
          <View style={styles.stockRow}>
            <Text style={styles.stockText}>Stock: <Text style={styles.stockNum}>{item.stock_quantity}</Text></Text>
            {item.expiry_date
              ? <Text style={styles.expiryText}>Exp: {item.expiry_date.slice(0, 10)}</Text>
              : null}
          </View>
        </View>
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search medicines…"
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

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={(item) => item.id?.toString()}
          renderItem={renderMedicine}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchMedicines(true)} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.empty}>{search ? 'No medicines match your search.' : 'No medicines yet.'}</Text>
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
    borderRadius: 12, marginHorizontal: 16, marginVertical: 10, paddingHorizontal: 12,
    borderWidth: 1, borderColor: COLORS.border, elevation: 1,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  searchIcon:  { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 12, color: '#0f172a' },

  tabs: {
    flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
    marginHorizontal: 16, marginBottom: 4, gap: 16,
  },
  tab:          { paddingBottom: 10, paddingTop: 2, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive:    { borderBottomColor: COLORS.primary },
  tabText:      { fontSize: 12, fontWeight: '500', color: '#64748b' },
  tabTextActive:{ fontSize: 12, fontWeight: '700', color: COLORS.primary },

  list: { padding: 12, paddingBottom: 40 },

  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  rowBody: { flex: 1 },
  rowTop:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  medName: { fontSize: 14, fontWeight: '700', color: '#0f172a', flex: 1, marginRight: 8 },
  medSub:  { fontSize: 11, color: '#64748b', marginBottom: 6 },

  stockRow:  { flexDirection: 'row', justifyContent: 'space-between' },
  stockText: { fontSize: 11, color: '#64748b' },
  stockNum:  { fontWeight: '700', color: '#0f172a' },
  expiryText:{ fontSize: 11, color: '#64748b' },

  badge:     { borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3 },
  badgeText: { fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },

  chevron: { fontSize: 22, color: '#94a3b8', lineHeight: 26 },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  empty:   { color: '#94a3b8', fontSize: 14 },
});
