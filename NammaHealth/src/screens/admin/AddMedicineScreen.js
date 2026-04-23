/**
 * AddMedicineScreen.js — Add or Edit a Medicine
 *
 * route.params.medicine:
 *   null  → create mode (POST /api/medicines)
 *   {...} → edit mode   (PUT  /api/medicines/:id)
 *
 * Also has a delete button in edit mode (DELETE /api/medicines/:id).
 */
import React, { useState, useLayoutEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMedicine, updateMedicine, deleteMedicine } from '../../services/api';

// Field schema
const FIELDS = [
  { key: 'name',                    label: 'Medicine Name',         required: true },
  { key: 'brand_name',              label: 'Brand Name',            required: false },
  { key: 'generic_composition',     label: 'Generic Composition',   required: true },
  { key: 'strength',                label: 'Strength (e.g. 500mg)', required: true },
  { key: 'dosage_form',             label: 'Dosage Form (tablet…)', required: true },
  { key: 'category',                label: 'Category',              required: false },
  { key: 'stock_quantity',          label: 'Stock Quantity',        required: true, numeric: true },
  { key: 'low_stock_threshold',     label: 'Low Stock Threshold',   required: false, numeric: true },
  { key: 'expiry_date',             label: 'Expiry Date (YYYY-MM-DD)', required: true },
  { key: 'critical_stock_threshold',label: 'Critical Stock Threshold', required: false, numeric: true },
];

export default function AddMedicineScreen({ route, navigation }) {
  const existing = route?.params?.medicine ?? null;
  const isEdit   = !!existing;

  const [form, setForm] = useState({
    name:                     existing?.name                     ?? '',
    brand_name:               existing?.brand_name               ?? '',
    generic_composition:      existing?.generic_composition      ?? '',
    strength:                 existing?.strength                 ?? '',
    dosage_form:              existing?.dosage_form              ?? '',
    category:                 existing?.category                 ?? '',
    stock_quantity:           existing?.stock_quantity?.toString() ?? '0',
    low_stock_threshold:      existing?.low_stock_threshold?.toString() ?? '10',
    expiry_date:              existing?.expiry_date?.slice(0, 10) ?? '',
    critical_stock_threshold: existing?.critical_stock_threshold?.toString() ?? '5',
    is_critical:              !!existing?.is_critical,
  });

  const [saving,   setSaving]   = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Set the native header title dynamically (Add vs Edit)
  useLayoutEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Edit Medicine' : 'Add Medicine' });
  }, [navigation, isEdit]);

  function set(key, value) { setForm((f) => ({ ...f, [key]: value })); }

  // ── Validate required fields ───────────────────────────────────────────────
  function validate() {
    const missing = FIELDS.filter((f) => f.required && !form[f.key]?.trim());
    if (missing.length) {
      Alert.alert('Missing Fields', `Please fill in: ${missing.map((f) => f.label).join(', ')}`);
      return false;
    }
    // Basic date format check
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.expiry_date)) {
      Alert.alert('Invalid Date', 'Expiry date must be in YYYY-MM-DD format.');
      return false;
    }
    return true;
  }

  async function save() {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        stock_quantity:           parseInt(form.stock_quantity,           10) || 0,
        low_stock_threshold:      parseInt(form.low_stock_threshold,      10) || 10,
        critical_stock_threshold: parseInt(form.critical_stock_threshold, 10) || 5,
      };

      if (isEdit) {
        await updateMedicine(existing.id, payload);
        Alert.alert('Updated', `${form.name} updated successfully.`, [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        await addMedicine(payload);
        Alert.alert('Added', `${form.name} added to inventory.`, [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (err) {
      Alert.alert('Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    Alert.alert(
      'Delete Medicine',
      `Are you sure you want to remove ${existing?.name} from inventory?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteMedicine(existing.id);
              navigation.goBack();
            } catch (err) {
              Alert.alert('Delete Failed', err.message);
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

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

        {/* Text fields */}
        {FIELDS.map(({ key, label, required, numeric }) => (
          <View key={key} style={styles.field}>
            <Text style={styles.label}>
              {label.toUpperCase()}{required ? ' *' : ''}
            </Text>
            <TextInput
              style={styles.input}
              value={form[key]}
              onChangeText={(v) => set(key, v)}
              placeholder={label}
              placeholderTextColor="#94a3b8"
              keyboardType={numeric ? 'numeric' : 'default'}
              autoCorrect={false}
            />
          </View>
        ))}

        {/* is_critical toggle */}
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>IS CRITICAL MEDICINE</Text>
            <Text style={styles.switchHint}>Orange banner alert when critically low</Text>
          </View>
          <Switch
            value={form.is_critical}
            onValueChange={(v) => set('is_critical', v)}
            trackColor={{ true: COLORS.primary, false: '#e2e8f0' }}
            thumbColor={form.is_critical ? '#fff' : '#94a3b8'}
          />
        </View>

        {/* Save button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={save}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveBtnText}>{isEdit ? 'Save Changes' : 'Add Medicine'}</Text>
          }
        </TouchableOpacity>

        {/* Delete button (edit mode only) */}
        {isEdit && (
          <TouchableOpacity
            style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
            onPress={handleDelete}
            disabled={deleting}
          >
            {deleting
              ? <ActivityIndicator color="#dc2626" />
              : <Text style={styles.deleteBtnText}>🗑  Remove from Inventory</Text>
            }
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const COLORS = { primary: '#0056b2', bg: '#f5f7f8', border: 'rgba(0,86,178,0.12)' };

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16 },

  field:  { marginBottom: 14 },
  label:  { fontSize: 10, fontWeight: '700', color: '#64748b', letterSpacing: 1, marginBottom: 5 },
  input:  {
    backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#0f172a',
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 2, shadowOffset: { width: 0, height: 1 },
  },

  switchRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border,
  },
  switchHint: { fontSize: 11, color: '#94a3b8', marginTop: 2 },

  saveBtn: {
    backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginBottom: 12, elevation: 4,
    shadowColor: COLORS.primary, shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  deleteBtn: {
    borderWidth: 1.5, borderColor: '#dc2626', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center',
  },
  deleteBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 14 },
});
