/**
 * BloodBridge — Smart Emergency Blood Matching
 * Semester MVP: seeded demo donors, local-first storage, simulated
 * notifications. See README.md for the viva walkthrough and limitations.
 */
import React, { useCallback, useRef, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AppProvider,
  useAppActions,
  useAppSelector,
  type ErrorBoundaryResetRef,
} from './src/state/AppContext';
import {
  darkColors,
  fontSize,
  spacing,
  type,
  type Palette,
} from './src/theme';
import { useThemeColors, useThemedStyles } from './src/useThemeColors';
import { BrandMark, Icon, type IconName } from './src/components/ui';
import { PersistenceBanner } from './src/components/PersistenceBanner';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEY } from './src/state/persistence';
import { DEMO_MODE, DEMO_MODE_LABEL } from './src/config';
import { clearLogEntries } from './src/observability/logger';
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

/**
 * Stable tab-icon components defined once at module level (BB-032).
 * Defining the icon renderer inside MainTabs' screenOptions created a new
 * component type on every render (react/no-unstable-nested-components).
 */
function makeTabIcon(name: IconName) {
  return function TabIcon({ color, size }: { color: string; size: number }) {
    return <Icon name={name} size={size} color={color} />;
  };
}

const HomeTabIcon = makeTabIcon('home');
const RequestsTabIcon = makeTabIcon('requests');
const DonorsTabIcon = makeTabIcon('droplet');
const HistoryTabIcon = makeTabIcon('history');
const ProfileTabIcon = makeTabIcon('profile');

function MainTabs() {
  const colors = useThemeColors();
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          minHeight: 68,
          paddingTop: spacing.xs,
          paddingBottom: spacing.sm,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontSize: fontSize.sm, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarIcon: HomeTabIcon }}
      />
      <Tabs.Screen
        name="Requests"
        component={RequestsScreen}
        options={{ tabBarIcon: RequestsTabIcon }}
      />
      <Tabs.Screen
        name="Donors"
        component={DonorsScreen}
        options={{ tabBarIcon: DonorsTabIcon }}
      />
      <Tabs.Screen
        name="History"
        component={HistoryScreen}
        options={{ tabBarIcon: HistoryTabIcon }}
      />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarIcon: ProfileTabIcon }}
      />
    </Tabs.Navigator>
  );
}

function Splash() {
  const styles = useThemedStyles(makeStyles);
  // RC-010: splash texts are readable as-is; no inert container label.
  return (
    <View style={styles.splash}>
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
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  // RC-011: narrow subscriptions for the root navigator.
  const userSlice = useAppSelector(s => s.state.user);
  const state = { user: userSlice };
  const hydrated = useAppSelector(s => s.hydrated);
  const persistenceError = useAppSelector(s => s.persistenceError);
  const { retryPersistence } = useAppActions();
  // BB-035: splash shows only until hydration completes — no artificial
  // timer delaying an already-ready app.

  const demoStrip = DEMO_MODE ? (
    <View style={styles.demoStrip}>
      <Text style={styles.demoStripText}>{DEMO_MODE_LABEL}</Text>
    </View>
  ) : null;

  const banner = (
    <PersistenceBanner
      error={persistenceError}
      onRetry={() => {
        retryPersistence();
      }}
    />
  );

  if (!hydrated) {
    return (
      <View style={styles.root}>
        {demoStrip}
        {banner}
        <Splash />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {demoStrip}
      {banner}
      <View style={styles.root}>
        <NavigationContainer
          theme={{
            ...(colors === darkColors ? DarkTheme : DefaultTheme),
            colors: {
              ...(colors === darkColors ? DarkTheme : DefaultTheme).colors,
              primary: colors.primaryText,
              background: colors.paper,
              card: colors.surface,
              text: colors.ink,
              border: colors.border,
            },
          }}
        >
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
      </View>
    </View>
  );
}

export default function App() {
  // Bumping the key remounts the whole provider tree with fresh seeded
  // demo state — the error boundary's reset-demo recovery (BB-009).
  const [resetKey, setResetKey] = useState(0);
  // RD-004: provider registers its queued reset handler here so
  // the boundary reset cannot race a queued autosave (see
  // AppContext). Direct removal is only the no-provider-mounted
  // fallback, where no write queue exists.
  const resetHandlerRef = useRef<ErrorBoundaryResetRef['current']>(null);
  const handleResetDemo = useCallback(async (): Promise<void> => {
    if (resetHandlerRef.current) {
      await resetHandlerRef.current();
    } else {
      await AsyncStorage.removeItem(STORAGE_KEY);
      clearLogEntries();
    }
    setResetKey(key => key + 1);
  }, []);

  return (
    <ErrorBoundary onResetDemo={handleResetDemo}>
      <SafeAreaProvider key={resetKey}>
        <StatusBar barStyle="light-content" />
        <AppProvider resetHandlerRef={resetHandlerRef}>
          <RootNavigator />
        </AppProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  root: {
    flex: 1,
  },
  demoStrip: {
    backgroundColor: colors.amberSoft,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  demoStripText: {
    color: colors.amber,
    fontSize: fontSize.xs,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  splash: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  splashEyebrow: {
    ...type.eyebrow,
    color: colors.onDark,
    marginTop: spacing.xl,
    textAlign: 'center',
  },
  splashTitle: {
    fontSize: fontSize.splash,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -1,
    marginTop: spacing.xs,
  },
  splashBody: {
    fontSize: fontSize.xl,
    lineHeight: 25,
    color: colors.onDarkMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  });
}
