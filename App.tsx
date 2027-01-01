/**
 * BloodBridge — Smart Emergency Blood Matching
 * Semester MVP: seeded demo donors, local-first storage, simulated
 * notifications. See README.md for the viva walkthrough and limitations.
 */
import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/state/AppContext';
import { colors, type } from './src/theme';
import { BrandMark, Icon, type IconName } from './src/components/ui';
import type { RootStackParamList, TabParamList } from './src/navigation/types';
import {
  SignInScreen,
  SignUpScreen,
  WelcomeScreen,
} from './src/screens/AuthScreens';
import { HomeScreen } from './src/screens/HomeScreen';
import {
  CreateRequestScreen,
  SmartMatchesScreen,
} from './src/screens/RequestFlowScreens';
import {
  IncomingRequestsScreen,
  RequestDetailsScreen,
  RequestsScreen,
} from './src/screens/RequestScreens';
import { DonorDetailsScreen, DonorsScreen } from './src/screens/DonorScreens';
import {
  AboutSafetyScreen,
  CompatibilityChartScreen,
  HistoryScreen,
  NotificationsScreen,
  ProfileScreen,
  SettingsScreen,
} from './src/screens/ProfileScreens';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

const TAB_ICONS: Record<keyof TabParamList, IconName> = {
  Home: 'home',
  Requests: 'requests',
  Donors: 'droplet',
  History: 'history',
  Profile: 'profile',
};

function MainTabs() {
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 68,
          paddingTop: 8,
          paddingBottom: 10,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '700' },
        tabBarIcon: ({ color, size }) => (
          <Icon name={TAB_ICONS[route.name]} size={size} color={color} />
        ),
      })}
    >
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Requests" component={RequestsScreen} />
      <Tabs.Screen name="Donors" component={DonorsScreen} />
      <Tabs.Screen name="History" component={HistoryScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

function Splash() {
  return (
    <View style={styles.splash} accessibilityLabel="BloodBridge loading">
      <BrandMark size={84} />
      <Text style={styles.splashEyebrow}>Smart emergency blood matching</Text>
      <Text style={styles.splashTitle}>BloodBridge</Text>
      <Text style={styles.splashBody}>
        Compatible, eligible, nearby donors — ranked for the emergency.
      </Text>
    </View>
  );
}

function RootNavigator() {
  const { state, hydrated } = useApp();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 1100);
    return () => clearTimeout(timer);
  }, []);

  if (!hydrated || !splashDone) {
    return <Splash />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.primaryDark },
          headerTintColor: colors.white,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        {state.user ? (
          <>
            <Stack.Screen
              name="Main"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CreateRequest"
              component={CreateRequestScreen}
              options={{ title: 'Create request' }}
            />
            <Stack.Screen
              name="SmartMatches"
              component={SmartMatchesScreen}
              options={{ title: 'Smart matches' }}
            />
            <Stack.Screen
              name="DonorDetails"
              component={DonorDetailsScreen}
              options={{ title: 'Donor profile' }}
            />
            <Stack.Screen
              name="RequestDetails"
              component={RequestDetailsScreen}
              options={{ title: 'Request tracking' }}
            />
            <Stack.Screen
              name="IncomingRequests"
              component={IncomingRequestsScreen}
              options={{ title: 'Incoming requests' }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ title: 'Notifications' }}
            />
            <Stack.Screen
              name="CompatibilityChart"
              component={CompatibilityChartScreen}
              options={{ title: 'Compatibility chart' }}
            />
            <Stack.Screen
              name="AboutSafety"
              component={AboutSafetyScreen}
              options={{ title: 'About & safety' }}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{ title: 'Settings' }}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="Welcome"
              component={WelcomeScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SignIn"
              component={SignInScreen}
              options={{ title: 'Sign in' }}
            />
            <Stack.Screen
              name="SignUp"
              component={SignUpScreen}
              options={{ title: 'Create account' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  splashEyebrow: {
    ...type.eyebrow,
    color: '#F3C6CC',
    marginTop: 28,
    textAlign: 'center',
  },
  splashTitle: {
    fontSize: 44,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -1,
    marginTop: 8,
  },
  splashBody: {
    fontSize: 17,
    lineHeight: 25,
    color: '#F7E3E6',
    textAlign: 'center',
    marginTop: 12,
  },
});
