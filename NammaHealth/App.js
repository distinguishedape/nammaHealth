/**
 * App.js — Root navigator for NammaHealth
 *
 * Back navigation strategy:
 *   All three workspaces use the SAME pattern:
 *   - Root Stack renders each workspace with headerShown: false
 *   - Each workspace's FIRST screen uses a custom headerLeft that calls
 *     navigation.getParent().goBack() to pop back to RoleSelectionScreen.
 *   This works on both iOS and Android for all three workspaces uniformly.
 */
import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { NavigationContainer }          from '@react-navigation/native';
import { createNativeStackNavigator }   from '@react-navigation/native-stack';
import { createBottomTabNavigator }     from '@react-navigation/bottom-tabs';

// Screens
import RoleSelectionScreen from './src/screens/RoleSelectionScreen';
import ScannerScreen       from './src/screens/doctor/ScannerScreen';
import PatientsScreen      from './src/screens/doctor/PatientsScreen';
import PatientDetailScreen from './src/screens/doctor/PatientDetailScreen';
import DispenseScreen      from './src/screens/pharmacist/DispenseScreen';
import SubstitutesScreen   from './src/screens/pharmacist/SubstitutesScreen';
import DashboardScreen     from './src/screens/admin/DashboardScreen';
import InventoryScreen     from './src/screens/admin/InventoryScreen';
import AddMedicineScreen   from './src/screens/admin/AddMedicineScreen';
import AdminDoctorsScreen  from './src/screens/admin/AdminDoctorsScreen';
import AdminPatientsScreen from './src/screens/admin/AdminPatientsScreen';
import DoctorDetailScreen  from './src/screens/admin/DoctorDetailScreen';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

const PRIMARY = '#0056b2';

// ── Shared "‹ Roles" back button ──────────────────────────────────────────────
// Used as headerLeft on the first screen of each inner workspace stack.
// Calls navigation.getParent().goBack() to pop back to RoleSelectionScreen
// at the root Stack level, not within the inner navigator.
function BackToRoles({ navigation }) {
  return (
    <TouchableOpacity
      onPress={() => navigation.getParent()?.goBack()}
      style={navStyles.backBtn}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Text style={navStyles.backText}>‹ Roles</Text>
    </TouchableOpacity>
  );
}

// Shared inner-stack header options for the root tab screen of each workspace
const workspaceTabHeader = (title) => ({ navigation }) => ({
  headerShown: true,
  title,
  headerTintColor: PRIMARY,
  headerStyle: { backgroundColor: '#ffffff' },
  headerTitleStyle: { fontWeight: '700', color: '#0f172a', fontSize: 17 },
  // Custom left button — navigates to the PARENT (root) stack's previous screen
  headerLeft: () => <BackToRoles navigation={navigation} />,
});

// Shared tab bar options
const tabScreenOptions = ({ route }) => ({
  headerShown: false,
  tabBarActiveTintColor:   PRIMARY,
  tabBarInactiveTintColor: '#94a3b8',
  tabBarStyle: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,86,178,0.1)',
    paddingBottom: 6,
    paddingTop: 6,
    height: 60,
  },
  tabBarLabelStyle: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tabBarIcon: ({ color }) => {
    const icons = {
      Scanner:   '🔬',
      Patients:  '👥',
      Dispense:  '💊',
      Dashboard: '📊',
      Inventory: '📦',
      Doctors:   '👨‍⚕️',
      Pts:       '🧑‍🤝‍🧑',
    };
    return <Text style={{ fontSize: 18, color }}>{icons[route.name] ?? '•'}</Text>;
  },
});

// Shared push-screen header (used for PatientDetail, Substitutes, AddMedicine)
const pushHeader = (title, backTitle = 'Back') => ({
  headerShown: true,
  title,
  headerTintColor: PRIMARY,
  headerBackTitle: backTitle,
  headerStyle: { backgroundColor: '#ffffff' },
  headerTitleStyle: { fontWeight: '700', color: '#0f172a', fontSize: 17 },
});

// ── Doctor workspace ──────────────────────────────────────────────────────────
function DoctorTabBar() {
  return (
    <Tab.Navigator screenOptions={tabScreenOptions}>
      <Tab.Screen name="Scanner"  component={ScannerScreen} />
      <Tab.Screen name="Patients" component={PatientsScreen} />
    </Tab.Navigator>
  );
}

// Outer stack lets PatientDetailScreen be pushed above the tab bar
function DoctorStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="DoctorTabBar"
        component={DoctorTabBar}
        options={workspaceTabHeader('Doctor')}
      />
      <Stack.Screen
        name="PatientDetail"
        component={PatientDetailScreen}
        options={pushHeader('Patient Profile', 'Patients')}
      />
    </Stack.Navigator>
  );
}

// ── Pharmacist workspace ──────────────────────────────────────────────────────
function PharmacistStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="Dispense"
        component={DispenseScreen}
        options={workspaceTabHeader('Pharmacist')}
      />
      <Stack.Screen
        name="Substitutes"
        component={SubstitutesScreen}
        options={pushHeader('Substitutes', 'Dispense')}
      />
    </Stack.Navigator>
  );
}

// ── Admin workspace ───────────────────────────────────────────────────────────
function AdminDashboardStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="DashboardHome"
        component={DashboardScreen}
        options={workspaceTabHeader('Admin')}
      />
      <Stack.Screen
        name="AddMedicine"
        component={AddMedicineScreen}
        options={pushHeader('Add Medicine')}
      />
    </Stack.Navigator>
  );
}

function AdminInventoryStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="InventoryList"
        component={InventoryScreen}
        options={workspaceTabHeader('Admin')}
      />
      <Stack.Screen
        name="AddMedicine"
        component={AddMedicineScreen}
        options={pushHeader('Edit Medicine')}
      />
    </Stack.Navigator>
  );
}

function AdminDoctorsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="DoctorsList"
        component={AdminDoctorsScreen}
        options={workspaceTabHeader('Admin')}
      />
      <Stack.Screen
        name="DoctorDetail"
        component={DoctorDetailScreen}
        options={({ route }) => pushHeader(route.params?.doctor?.name ?? 'Doctor Detail', 'Doctors')}
      />
    </Stack.Navigator>
  );
}

function AdminPatientsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="PatientsList"
        component={AdminPatientsScreen}
        options={workspaceTabHeader('Admin')}
      />
    </Stack.Navigator>
  );
}

function AdminTabs() {
  return (
    <Tab.Navigator screenOptions={tabScreenOptions}>
      <Tab.Screen name="Dashboard" component={AdminDashboardStack} />
      <Tab.Screen name="Inventory" component={AdminInventoryStack} />
      <Tab.Screen name="Doctors"   component={AdminDoctorsStack} />
      <Tab.Screen name="Pts"       component={AdminPatientsStack} options={{ tabBarLabel: 'Patients' }} />
    </Tab.Navigator>
  );
}

// ── Root navigator ────────────────────────────────────────────────────────────
export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="RoleSelection"
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="RoleSelection"   component={RoleSelectionScreen} />
        <Stack.Screen name="DoctorTabs"      component={DoctorStack} />
        <Stack.Screen name="PharmacistTabs"  component={PharmacistStack} />
        <Stack.Screen name="AdminTabs"       component={AdminTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const navStyles = StyleSheet.create({
  backBtn:  { paddingLeft: 4, paddingRight: 8 },
  backText: { color: PRIMARY, fontSize: 16, fontWeight: '600' },
});
