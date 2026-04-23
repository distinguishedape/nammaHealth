/**
 * SubstitutesScreen.js — Generic Medicine Substitutes
 *
 * Receives route.params: { medicine, prescription, patient }
 * 1. POST /api/medicines/substitutes with { name, strength, dosage_form }
 * 2. Show list of in-stock generics
 * 3. Select → Confirm → POST /api/dispense (is_substitute: true)
 * 4. If empty → "No substitutes available — contact doctor"
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getSubstitutes, dispenseMedicine } from '../../services/api';

export default function SubstitutesScreen({ route, navigation }) {
  const { medicine, prescription, patient } = route.params;

  const [substitutes, setSubstitutes] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [dispensing, setDispensing]   = useState(null); // id of med being dispensed

  const fetchSubstitutes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getSubstitutes({
        name:         medicine.name,
        strength:     medicine.dosage   ?? medicine.strength   ?? '',
        dosage_form:  medicine.dosage_form ?? medicine.form ?? '',
      });
      setSubstitutes(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  }, [medicine]);

  useEffect(() => { fetchSubstitutes(); }, [fetchSubstitutes]);

  async function confirmDispense(sub) {
    setDispensing(sub.id);
    try {
      await dispenseMedicine({
        prescription_id:      prescription.id,
        patient_id:           patient.patient_id,
        prescribed_medicine:  medicine.name,
        dispensed_medicine_id: sub.id,
        is_substitute:        true,
        quantity_dispensed:   1,
        pharmacist_note:      `${sub.name} dispensed as substitute for ${medicine.name}`,
      });
      Alert.alert(
        'Dispensed ✅',
        `${sub.name} dispensed as substitute for ${medicine.name}.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (err) {
      Alert.alert('Cannot Dispense', err.message);
    } finally {
      setDispensing(null);
    }
  }

  function renderSub({ item }) {
    const isLoading = dispensing === item.id;
    return (
      <View style={styles.card}>
        <View style={styles.cardBody}>
          <Text style={styles.subName}>{item.name}</Text>
          <Text style={styles.subGeneric}>{item.generic_composition}</Text>
          <View style={styles.metaRow}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>{item.strength}</Text>
            </View>
            <View style={styles.tag}>
              <Text style={styles.tagText}>{item.dosage_form}</Text>
            </View>
            <View style={[styles.tag, styles.stockTag]}>
              <Text style={[styles.tagText, styles.stockTagText]}>{item.stock_quantity} in stock</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.confirmBtn, isLoading && { opacity: 0.6 }]}
          onPress={() => confirmDispense(item)}
          disabled={isLoading}
        >
          {isLoading
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.confirmBtnText}>Dispense</Text>
          }
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Original medicine banner */}
      <View style={styles.originalBanner}>
        <Text style={styles.originalLabel}>PRESCRIBED</Text>
        <Text style={styles.originalName}>{medicine.name}</Text>
        {medicine.dosage ? <Text style={styles.originalDetail}>{medicine.dosage}</Text> : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Finding generics…</Text>
        </View>
      ) : substitutes.length === 0 ? (
        /* No substitutes edge case from SPEC.md §7 */
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>💊</Text>
          <Text style={styles.emptyTitle}>No Substitutes Available</Text>
          <Text style={styles.emptyDesc}>
            No in-stock generic matches were found.{'\n'}Please contact the prescribing doctor.
          </Text>
        </View>
      ) : (
        <FlatList
          data={substitutes}
          keyExtractor={(item) => item.id?.toString()}
          renderItem={renderSub}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const COLORS = {
  primary: '#0056b2',
  bg:      '#f5f7f8',
  border:  'rgba(0,86,178,0.1)',
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  originalBanner: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: '#dc2626',
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.15)',
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  originalLabel:  { fontSize: 10, fontWeight: '700', color: '#dc2626', letterSpacing: 1, marginBottom: 4 },
  originalName:   { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  originalDetail: { fontSize: 12, color: '#64748b', marginTop: 2 },

  list: { padding: 16, paddingBottom: 40, gap: 10 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  cardBody:    { flex: 1 },
  subName:     { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  subGeneric:  { fontSize: 12, color: '#64748b', marginTop: 2, marginBottom: 8 },

  metaRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tag: {
    backgroundColor: '#f1f5f9',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText:      { fontSize: 11, fontWeight: '600', color: '#475569' },
  stockTag:     { backgroundColor: '#dcfce7' },
  stockTagText: { color: '#15803d' },

  confirmBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginLeft: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
    elevation: 3,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  confirmBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  loadingText: { color: COLORS.primary, fontWeight: '600', marginTop: 12 },
  emptyIcon:   { fontSize: 48, marginBottom: 16 },
  emptyTitle:  { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 8, textAlign: 'center' },
  emptyDesc:   { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 22 },
});
