/**
 * DashboardScreen.js — Admin Alert Overview
 *
 * Fetches GET /api/medicines/alerts and shows three card types:
 *   - Expired (red, left border)
 *   - Low Stock (yellow)
 *   - Critical Stock (orange)
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { getMedicineAlerts } from '../../services/api';

// Alert type config  (matches SPEC.md §6.4)
const ALERT_CONFIG = {
  expired:        { label: 'Expired',       bg: '#fee2e2', border: '#dc2626', text: '#b91c1c', icon: '🔴' },
  expiring_soon:  { label: 'Expires Soon',  bg: '#fef9c3', border: '#ca8a04', text: '#92400e', icon: '🟡' },
  critical_stock: { label: 'Critical Stock',bg: '#ffedd5', border: '#ea580c', text: '#9a3412', icon: '🟠' },
  important_stock:{ label: 'Low Stock',     bg: '#fef3c7', border: '#d97706', text: '#78350f', icon: '🟡' },
};

export default function DashboardScreen({ navigation }) {
  const [alerts, setAlerts]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAlerts = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await getMedicineAlerts();
      setAlerts(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh whenever screen comes into focus (e.g. after editing stock)
  useFocusEffect(useCallback(() => { fetchAlerts(); }, [fetchAlerts]));

  // Counts per alert type
  const counts = alerts.reduce((acc, a) => {
    Object.keys(ALERT_CONFIG).forEach((k) => { if (a[k]) acc[k] = (acc[k] ?? 0) + 1; });
    return acc;
  }, {});

  function renderAlert({ item }) {
    // Determine highest priority flag for colour
    const alertType =
      item.expired        ? 'expired'        :
      item.critical_stock ? 'critical_stock'  :
      item.important_stock? 'important_stock' :
      'expiring_soon';
    const cfg = ALERT_CONFIG[alertType];

    return (
      <TouchableOpacity
        style={[styles.alertCard, { borderLeftColor: cfg.border }]}
        onPress={() => navigation.navigate('AddMedicine', { medicine: item })}
        activeOpacity={0.75}
      >
        <View style={[styles.alertIcon, { backgroundColor: cfg.bg }]}>
          <Text style={{ fontSize: 20 }}>{cfg.icon}</Text>
        </View>
        <View style={styles.alertBody}>
          <Text style={styles.alertName}>{item.name}</Text>
          <Text style={styles.alertDetail}>
            {item.stock_quantity} in stock
            {item.days_to_expiry != null
              ? `  ·  ${item.days_to_expiry < 0 ? 'Expired' : `Exp. in ${item.days_to_expiry}d`}`
              : ''}
          </Text>
        </View>
        <View style={[styles.alertBadge, { backgroundColor: cfg.bg }]}>
          <Text style={[styles.alertBadgeText, { color: cfg.text }]}>{cfg.label}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Summary stat cards */}
      <View style={styles.statsRow}>
        {[
          { key: 'expired',         label: 'Expired',   color: '#dc2626', bg: '#fee2e2' },
          { key: 'expiring_soon',   label: 'Exp. Soon', color: '#ca8a04', bg: '#fef9c3' },
          { key: 'important_stock', label: 'Low Stock', color: '#d97706', bg: '#fef3c7' },
          { key: 'critical_stock',  label: 'Critical',  color: '#ea580c', bg: '#ffedd5' },
        ].map(({ key, label, color, bg }) => (
          <View key={key} style={[styles.statCard, { backgroundColor: bg }]}>
            <Text style={[styles.statNum, { color }]}>{counts[key] ?? 0}</Text>
            <Text style={[styles.statLabel, { color }]}>{label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Active Alerts</Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={alerts}
          keyExtractor={(item) => item.id?.toString()}
          renderItem={renderAlert}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchAlerts(true)} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyText}>All clear — no active alerts!</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const COLORS = { primary: '#0056b2', bg: '#f5f7f8', border: 'rgba(0,86,178,0.1)' };

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 16, gap: 8, marginBottom: 16 },
  statCard: {
    flex: 1, borderRadius: 10, padding: 10, alignItems: 'center',
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 },
  },
  statNum:   { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },

  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginHorizontal: 16, marginBottom: 8 },

  list: { padding: 16, paddingBottom: 40, gap: 10 },

  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderLeftWidth: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  alertIcon:   { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  alertBody:   { flex: 1 },
  alertName:   { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  alertDetail: { fontSize: 11, color: '#64748b', marginTop: 2 },
  alertBadge: { borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4 },
  alertBadgeText: { fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },

  center:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { fontSize: 14, color: '#64748b' },
});
