/**
 * ScannerScreen.js — Doctor's AI Prescription Scanner
 *
 * Flow:
 *   1. Pick image from gallery (expo-image-picker)
 *   2. POST /api/scan with the image → extract prescription fields
 *   3. Show fields as editable inputs with confidence badge
 *   4. Save → POST /api/dispense / patient creation on backend
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { scanPrescription } from '../../services/api';

// Confidence badge colour thresholds per SPEC.md §6.1
function confidenceColor(score) {
  if (score >= 0.8) return '#16a34a'; // green
  if (score >= 0.6) return '#d97706'; // yellow
  return '#dc2626';                   // red
}

// ── Single editable field with focus highlight ────────────────────────────────
// Uses a ref + TouchableOpacity wrapper so tapping anywhere in the row
// programmatically calls .focus() — prevents the Android keyboard from
// dismissing immediately when the outer View intercepts the touch first.
function FocusableField({ label, value, onChange, multiline = false }) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={fieldStyles.row}>
      <Text style={fieldStyles.label}>{label.toUpperCase()}</Text>
      <View style={[fieldStyles.wrap, focused && fieldStyles.wrapFocused]}>
        <TextInput
          style={[fieldStyles.input, multiline && fieldStyles.inputMulti]}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={`Enter ${label.toLowerCase()}…`}
          placeholderTextColor="#94a3b8"
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          blurOnSubmit={!multiline}
          returnKeyType={multiline ? 'default' : 'next'}
        />
        <Text style={[fieldStyles.pencil, focused && { opacity: 1 }]}>✏️</Text>
      </View>
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  row:   { marginBottom: 10 },
  label: { fontSize: 10, fontWeight: '700', color: '#64748b', letterSpacing: 1, marginBottom: 4 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(0,86,178,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  wrapFocused: {
    borderColor: '#0056b2',
    backgroundColor: '#f0f6ff',
    // shadow to emphasise focus
    shadowColor: '#0056b2',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  input:      { flex: 1, fontSize: 14, fontWeight: '500', color: '#0f172a', minHeight: 22 },
  inputMulti: { minHeight: 72 },
  pencil:     { fontSize: 13, marginLeft: 6, opacity: 0.3 },
});



export default function ScannerScreen() {
  const [imageUri, setImageUri]     = useState(null);
  const [scanning, setScanning]     = useState(false);
  const [fields, setFields]         = useState(null);   // extracted prescription fields
  const [confidence, setConfidence] = useState(null);
  const [saving, setSaving]         = useState(false);

  // ── Pick image from gallery ──────────────────────────────────────────────
  async function pickImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });

    if (result.canceled) return;

    const uri = result.assets[0].uri;
    setImageUri(uri);
    setFields(null);
    setConfidence(null);
    await runScan(uri);
  }

  // ── Send to OCR endpoint ─────────────────────────────────────────────────
  async function runScan(uri) {
    setScanning(true);
    try {
      const res    = await scanPrescription(uri);
      // Server returns { data: { patient_name, confidence, ... } }
      const parsed = res.data ?? res;
      const score  = parsed.confidence ?? 0;
      setConfidence(score);

      // Guard against low-confidence retake (SPEC.md §7)
      if (score < 0.3) {
        Alert.alert('Low Confidence', 'OCR confidence too low — please retake the photo.');
        setImageUri(null);
        return;
      }

      setFields({
        patientName: parsed.patient_name ?? '',
        condition:   parsed.condition    ?? '',
        medicine:    parsed.medicine     ?? '',
        dosage:      parsed.dosage       ?? '',
        timing:      parsed.timing       ?? '',
        doctorName:  parsed.doctor_name  ?? '',
        clinic:      parsed.clinic       ?? '',
        notes:       parsed.notes        ?? '',
      });
    } catch (err) {
      Alert.alert('Scan Failed', err.message);
      setImageUri(null);
    } finally {
      setScanning(false);
    }
  }

  // ── Save prescription ────────────────────────────────────────────────────
  async function savePrescription() {
    if (!fields) return;
    setSaving(true);
    try {
      // Backend handles patient match-or-create + prescription storage
      const response = await fetch('http://192.168.1.3:3000/api/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, confidence }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || 'Failed to save');

      Alert.alert('Saved!', 'Prescription saved successfully.');
      discard();
    } catch (err) {
      Alert.alert('Save Failed', err.message);
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setImageUri(null);
    setFields(null);
    setConfidence(null);
  }

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* KeyboardAvoidingView prevents the keyboard from repositioning the
          layout and knocking the focused TextInput out of view, which was
          causing the keyboard to flash and immediately dismiss. */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        showsVerticalScrollIndicator={false}
      >

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Prescription Scanner</Text>
          <View style={styles.aiBadge}>
            <Text style={styles.aiBadgeText}>AI Powered</Text>
          </View>
        </View>

        {/* Viewfinder / Image preview */}
        <TouchableOpacity style={styles.viewfinder} onPress={pickImage} activeOpacity={0.8}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="contain" />
          ) : (
            <View style={styles.viewfinderPlaceholder}>
              <Text style={styles.viewfinderIcon}>📷</Text>
              <Text style={styles.viewfinderHint}>Tap to pick prescription from gallery</Text>
            </View>
          )}
          {/* Corner brackets */}
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </TouchableOpacity>

        {/* Loading indicator while scanning */}
        {scanning && (
          <View style={styles.scanningRow}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.scanningText}>Scanning with AI…</Text>
          </View>
        )}

        {/* Confidence badge */}
        {confidence !== null && !scanning && (
          <View style={[styles.confidenceBadge, { borderColor: confidenceColor(confidence) }]}>
            <Text style={[styles.confidenceText, { color: confidenceColor(confidence) }]}>
              Confidence: {Math.round(confidence * 100)}%
            </Text>
          </View>
        )}

        {/* Extracted fields — all editable */}
        {fields && !scanning && (
          <View style={styles.fieldsCard}>
            <Text style={styles.fieldsHint}>✏️  Tap any field to edit before saving</Text>
            <FocusableField
              label="Patient Name"
              value={fields.patientName}
              onChange={(v) => setFields((f) => ({ ...f, patientName: v }))}
            />
            <FocusableField
              label="Condition"
              value={fields.condition}
              onChange={(v) => setFields((f) => ({ ...f, condition: v }))}
            />
            <FocusableField
              label="Medicine"
              value={fields.medicine}
              onChange={(v) => setFields((f) => ({ ...f, medicine: v }))}
            />
            <FocusableField
              label="Dosage"
              value={fields.dosage}
              onChange={(v) => setFields((f) => ({ ...f, dosage: v }))}
            />
            <FocusableField
              label="Timing"
              value={fields.timing}
              onChange={(v) => setFields((f) => ({ ...f, timing: v }))}
            />
            <FocusableField
              label="Doctor"
              value={fields.doctorName}
              onChange={(v) => setFields((f) => ({ ...f, doctorName: v }))}
            />
            <FocusableField
              label="Clinic"
              value={fields.clinic}
              onChange={(v) => setFields((f) => ({ ...f, clinic: v }))}
            />
            <FocusableField
              label="Notes"
              value={fields.notes}
              onChange={(v) => setFields((f) => ({ ...f, notes: v }))}
              multiline
            />
          </View>
        )}

        {/* Action buttons */}
        {fields && !scanning && (
          <View style={styles.actions}>
            <TouchableOpacity style={styles.btnDiscard} onPress={discard}>
              <Text style={styles.btnDiscardText}>✕  Discard</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnSave, saving && { opacity: 0.6 }]}
              onPress={savePrescription}
              disabled={saving}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.btnSaveText}>✓  Save Prescription</Text>
              }
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Design tokens (match doctor_dashboard/code.html) ────────────────────────
const COLORS = {
  primary:    '#0056b2',
  bg:         '#f5f7f8',
  card:       '#ffffff',
  label:      '#64748b',
  border:     'rgba(0, 86, 178, 0.12)',
};

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 40 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title:  { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  aiBadge: {
    backgroundColor: 'rgba(0,86,178,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  aiBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },

  viewfinder: {
    aspectRatio: 4 / 3,
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(0,86,178,0.25)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  previewImage: { width: '100%', height: '100%' },
  viewfinderPlaceholder: { alignItems: 'center', gap: 8 },
  viewfinderIcon: { fontSize: 48 },
  viewfinderHint: { fontSize: 13, color: '#94a3b8', textAlign: 'center', paddingHorizontal: 24 },

  // Corner bracket decorations
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: COLORS.primary,
    borderWidth: 2.5,
  },
  tl: { top: 10, left: 10,  borderRightWidth: 0, borderBottomWidth: 0 },
  tr: { top: 10, right: 10, borderLeftWidth: 0,  borderBottomWidth: 0 },
  bl: { bottom: 10, left: 10,  borderRightWidth: 0, borderTopWidth: 0 },
  br: { bottom: 10, right: 10, borderLeftWidth: 0,  borderTopWidth: 0 },

  scanningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    justifyContent: 'center',
    marginVertical: 10,
  },
  scanningText: { color: COLORS.primary, fontWeight: '600' },

  confidenceBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 12,
  },
  confidenceText: { fontSize: 12, fontWeight: '700' },

  fieldsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    gap: 2,
  },
  fieldsHint: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 10,
    fontWeight: '500',
  },

  actions: { flexDirection: 'row', gap: 12 },
  btnDiscard: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnDiscardText: { fontWeight: '700', color: '#475569' },
  btnSave: {
    flex: 2,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  btnSaveText: { fontWeight: '700', color: '#fff', fontSize: 15 },
});
