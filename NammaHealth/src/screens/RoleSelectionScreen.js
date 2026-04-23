import React, { useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  StatusBar,
  SafeAreaView,
} from 'react-native';

// ─── Role card data — matches the approved HTML design ───────────────────────
const ROLES = [
  {
    key: 'Doctor',
    label: 'Doctor',
    icon: '🩺',
    color: '#3B82F6',      // blue-500
    shadow: 'rgba(59, 130, 246, 0.35)',
    screen: 'DoctorTabs',
  },
  {
    key: 'Pharmacist',
    label: 'Pharmacist',
    icon: '💊',
    color: '#10B981',      // emerald-500
    shadow: 'rgba(16, 185, 129, 0.35)',
    screen: 'PharmacistTabs',
  },
  {
    key: 'Admin',
    label: 'Admin',
    icon: '🛡️',
    color: '#4F46E5',      // indigo-600
    shadow: 'rgba(79, 70, 229, 0.35)',
    screen: 'AdminTabs',
  },
];

// ─── Single animated role button ─────────────────────────────────────────────
function RoleButton({ role, onPress }) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 8,
    }).start();
  };

  return (
    <View style={styles.roleWrapper}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onPress(role)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[
            styles.roleCircle,
            {
              backgroundColor: role.color,
              shadowColor: role.shadow,
            },
          ]}
          accessibilityLabel={`Select ${role.label} workspace`}
          accessibilityRole="button"
        >
          <Text style={styles.roleIcon}>{role.icon}</Text>
        </TouchableOpacity>
      </Animated.View>
      <Text style={styles.roleLabel}>{role.label}</Text>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function RoleSelectionScreen({ navigation }) {
  const handleRolePress = (role) => {
    // Navigate to the selected role's tab navigator
    // Each role navigator will be registered in App.js as we build them
    navigation.navigate(role.screen);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* ── Logo section ── */}
      <View style={styles.logoSection}>
        <View style={styles.logoBox}>
          <Text style={styles.logoBoxIcon}>🏥</Text>
        </View>
        <View style={styles.titleRow}>
          <Text style={styles.titleNamma}>Namma</Text>
          <Text style={styles.titleHealth}> Health</Text>
        </View>
        <Text style={styles.subtitle}>Healthcare Operations System</Text>
      </View>

      {/* ── Welcome heading ── */}
      <View style={styles.welcomeSection}>
        <Text style={styles.welcomeTitle}>Welcome back</Text>
        <Text style={styles.welcomeSubtitle}>Select your workspace to continue</Text>
      </View>

      {/* ── Role cards ── */}
      <View style={styles.rolesContainer}>
        {ROLES.map((role) => (
          <RoleButton
            key={role.key}
            role={role}
            onPress={handleRolePress}
          />
        ))}
      </View>

      {/* ── Footer ── */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Need help accessing your account?</Text>
        <TouchableOpacity>
          <Text style={styles.footerLink}>Contact IT Support</Text>
        </TouchableOpacity>
      </View>

      {/* ── Bottom accent bar (matches HTML design) ── */}
      <View style={styles.bottomAccent} />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },

  // Logo
  logoSection: {
    alignItems: 'center',
    paddingTop: 48,
    paddingBottom: 32,
  },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',   // blue-50 — matches bg-primary/10
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logoBoxIcon: {
    fontSize: 36,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  titleNamma: {
    fontSize: 34,
    fontWeight: '800',
    color: '#1E293B',             // slate-900
    letterSpacing: -0.5,
  },
  titleHealth: {
    fontSize: 34,
    fontWeight: '700',
    color: '#2B8CEE',             // brand primary
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',             // slate-500
    fontWeight: '500',
    marginTop: 6,
    letterSpacing: 0.1,
  },

  // Welcome
  welcomeSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#0F172A',             // slate-900
    marginBottom: 6,
  },
  welcomeSubtitle: {
    fontSize: 15,
    color: '#64748B',             // slate-500
  },

  // Role circles — vertically stacked (matches the mobile screen.png)
  rolesContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 32,
    paddingHorizontal: 24,
  },
  roleWrapper: {
    alignItems: 'center',
    gap: 14,
  },
  roleCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    // Elevation / shadow (matches shadow-lg)
    elevation: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  roleIcon: {
    fontSize: 38,
  },
  roleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155',             // slate-700
    letterSpacing: 0.3,
  },

  // Footer
  footer: {
    alignItems: 'center',
    marginTop: 'auto',
    paddingBottom: 24,
    paddingTop: 32,
    gap: 4,
  },
  footerText: {
    fontSize: 13,
    color: '#94A3B8',             // slate-400
  },
  footerLink: {
    fontSize: 13,
    color: '#2B8CEE',
    fontWeight: '500',
  },

  // Bottom gradient accent bar (matches the HTML design)
  bottomAccent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#2B8CEE',
    opacity: 0.4,
  },
});
