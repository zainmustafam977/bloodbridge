import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fontSize, radius, spacing, type, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  BloodBadge,
  ChipRow,
  EmptyState,
  InfoBanner,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
  SwitchRow,
} from '../components/ui';
import { ScreenHeader, formatDate, formatDateTime } from '../components/cards';
import { useAppActions, useAppSelector } from '../state/AppContext';
import {
  BLOOD_GROUPS,
  compatibleDonorGroups,
  isEligible,
  nextEligibleDate,
} from '../domain/matching';
import type { AppNotification, BloodGroup } from '../domain/types';

import type { RootScreenProps, TabScreenProps } from '../navigation/types';

export { SettingsScreen } from './SettingsScreen';

export function HistoryScreen() {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const userSlice = useAppSelector(s => s.state.user);
  const donationsSlice = useAppSelector(s => s.state.donations);
  const ownLastDonationDateSlice = useAppSelector(
    s => s.state.ownLastDonationDate,
  );
  const settingsSlice = useAppSelector(s => s.state.settings);
  const requestsSlice = useAppSelector(s => s.state.requests);
  const state = {
    user: userSlice,
    donations: donationsSlice,
    ownLastDonationDate: ownLastDonationDateSlice,
    settings: settingsSlice,
    requests: requestsSlice,
  };
  const userId = state.user?.id ?? 'demo-user';
  const mine = state.donations.filter(d => d.donorId === userId);
  const eligible = isEligible(
    state.ownLastDonationDate,
    state.settings.cooldownDays,
    new Date(),
  );
  const next = nextEligibleDate(
    state.ownLastDonationDate,
    state.settings.cooldownDays,
  );
  const completedRequests = state.requests.filter(
    r => r.requesterId === userId && r.status === 'fulfilled',
  );

  return (
    <ScrollView style={layout.paper} contentContainerStyle={styles.page}>
      <ScreenHeader
        title="History"
        subtitle="Your donations, eligibility and completed requests in this demo."
      />
      <View style={styles.eligibilityPanel}>
        <Text style={styles.eligibilityTitle}>
          {eligible ? 'You are eligible to donate' : 'You are in cooldown'}
        </Text>
        <Text style={styles.eligibilityBody}>
          Last donation: {formatDate(state.ownLastDonationDate)} · Cooldown:{' '}
          {state.settings.cooldownDays} days
          {next ? ` · Next eligible: ${formatDate(next)}` : ''}
        </Text>
        <Text style={styles.eligibilityBody}>
          Final eligibility is always decided by hospital screening.
        </Text>
      </View>

      <SectionTitle>My donations</SectionTitle>
      {mine.length === 0 ? (
        <EmptyState
          title="No donations recorded yet"
          body="When a donation is marked complete in this demo, it will appear here with the next-eligible date."
        />
      ) : (
        mine.map(record => (
          <View key={record.id} style={styles.historyRow}>
            <BloodBadge group={record.bloodGroup} />
            <View style={layout.flex1}>
              <Text style={styles.historyDate}>{formatDate(record.date)}</Text>
              <Text style={styles.muted}>
                {record.units} unit · {record.hospital}
              </Text>
            </View>
          </View>
        ))
      )}

      <SectionTitle>Completed requests</SectionTitle>
      {completedRequests.length === 0 ? (
        <Text style={styles.muted}>
          No fulfilled request yet in this demo session.
        </Text>
      ) : (
        completedRequests.map(req => (
          <View key={req.id} style={styles.historyRow}>
            <BloodBadge group={req.bloodGroup} />
            <View style={layout.flex1}>
              <Text style={styles.historyDate}>
                {req.unitsNeeded} unit(s) for {req.patientCode}
              </Text>
              <Text style={styles.muted}>
                {req.hospital} · created {formatDateTime(req.createdAt)}
              </Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

export function ProfileScreen({ navigation }: TabScreenProps<'Profile'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const userSlice = useAppSelector(s => s.state.user);
  const state = { user: userSlice };
  const { signOut } = useAppActions();
  const [signingOut, setSigningOut] = useState(false);
  const user = state.user;
  if (!user) {
    return null;
  }
  return (
    <ScrollView style={layout.paper} contentContainerStyle={styles.page}>
      <ScreenHeader
        title={user.name}
        subtitle={`${user.email} · ${user.area}, ${user.city}`}
      />
      <View style={styles.profileCard}>
        {user.role !== 'requester' ? (
          <BloodBadge group={user.bloodGroup} large />
        ) : null}
        <View style={layout.flex1}>
          <Text style={styles.profileLine}>
            Role: {user.role === 'both' ? 'Donor & requester' : user.role}
          </Text>
          {user.role !== 'requester' ? (
            <Text style={styles.profileLine}>
              Availability: {user.availability}
            </Text>
          ) : null}
          <Text style={styles.profileLine}>
            Phone: {user.phone} (demo, never public)
          </Text>
        </View>
      </View>
      <View style={layout.actionStack}>
        <PrimaryButton
          label="Settings & cooldown"
          onPress={() => navigation.navigate('Settings')}
        />
        <SecondaryButton
          label="Notifications"
          onPress={() => navigation.navigate('Notifications')}
        />
        <SecondaryButton
          label="Compatibility chart"
          onPress={() => navigation.navigate('CompatibilityChart')}
        />
        <SecondaryButton
          label="About & safety"
          onPress={() => navigation.navigate('AboutSafety')}
        />
        <SecondaryButton
          label="Sign out"
          danger
          disabled={signingOut}
          onPress={() => {
            if (signingOut) {
              return;
            }
            Alert.alert(
              'Sign out?',
              'Your profile, requests, patient details and notifications ' +
                'entered on this device will be cleared, and fresh demo ' +
                'data restored, so the next person signing in cannot see ' +
                'them. This cannot be undone.',
              [
                { text: 'Stay signed in', style: 'cancel' },
                {
                  text: 'Sign out',
                  style: 'destructive',
                  onPress: () => {
                    setSigningOut(true);
                    signOut();
                  },
                },
              ],
            );
          }}
        />
      </View>
      <Text style={styles.footnote}>
        BloodBridge semester MVP · React Native CLI with TypeScript · seeded
        demo data, local-first storage.
      </Text>
    </ScrollView>
  );
}

function NotificationRowBase({
  item,
  onOpenRequest,
}: {
  item: AppNotification;
  onOpenRequest: (requestId: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  return (
    <View
      style={[styles.notificationRow, !item.read && styles.notificationUnread]}
    >
      <Text style={styles.notificationTitle}>
        {item.title}
        {!item.read ? '  ·  Unread' : ''}
      </Text>
      <Text style={styles.muted}>{item.body}</Text>
      <Text style={styles.notificationTime}>
        {formatDateTime(item.createdAt)}
      </Text>
      {item.requestId ? (
        <View style={layout.marginTopSm}>
          <SecondaryButton
            label="Open request"
            onPress={() => {
              if (item.requestId) {
                onOpenRequest(item.requestId);
              }
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const NotificationRow = React.memo(NotificationRowBase);

export function NotificationsScreen({
  navigation,
}: RootScreenProps<'Notifications'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const notificationsSlice = useAppSelector(s => s.state.notifications);
  const state = { notifications: notificationsSlice };
  const { markNotificationsRead } = useAppActions();
  useEffect(() => {
    // markNotificationsRead is stable (RB-014), so this runs once.
    const timer = setTimeout(markNotificationsRead, 1200);
    return () => clearTimeout(timer);
  }, [markNotificationsRead]);

  const openRequest = useCallback(
    (requestId: string) => navigation.navigate('RequestDetails', { requestId }),
    [navigation],
  );
  const renderNotification = useCallback(
    ({ item }: { item: AppNotification }) => (
      <NotificationRow item={item} onOpenRequest={openRequest} />
    ),
    [openRequest],
  );

  return (
    <FlatList
      style={layout.paper}
      contentContainerStyle={styles.page}
      data={state.notifications}
      keyExtractor={item => item.id}
      renderItem={renderNotification}
      ListHeaderComponent={
        <ScreenHeader
          eyebrow="Simulated notifications"
          title="Notifications"
          subtitle="In production these arrive as push notifications. Here they are generated in-app by request events."
        />
      }
      ListEmptyComponent={
        <EmptyState
          title="No notifications"
          body="Request events will appear here."
        />
      }
    />
  );
}

export function CompatibilityChartScreen() {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const [patient, setPatient] = useState<BloodGroup>('B+');
  return (
    <ScrollView style={layout.paper} contentContainerStyle={styles.page}>
      <ScreenHeader
        title="Who can donate to whom?"
        subtitle="Pick the patient's group. Exact matches are preferred; universal O- donors are preserved for O patients where possible."
      />
      <ChipRow
        label="Patient blood group"
        value={patient}
        onChange={setPatient}
        options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
      />
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>
          Patient {patient} can receive from
        </Text>
        <View style={styles.chartBadges}>
          {compatibleDonorGroups(patient).map(group => (
            <BloodBadge key={group} group={group} />
          ))}
        </View>
        <Text style={styles.muted}>
          {patient === 'AB+'
            ? 'AB+ is the universal red-cell recipient, but exact AB+ donors still rank first.'
            : patient === 'O-'
            ? 'O- patients can receive only O- blood, which is why O- donors are protected in ranking.'
            : `Exact ${patient} donors score 35 for compatibility; compatible non-exact donors score 22${
                patient.startsWith('O')
                  ? ''
                  : ', and O- scores 14 to preserve universal supply'
              }.`}
        </Text>
      </View>
      {BLOOD_GROUPS.map(group => (
        <View key={group} style={styles.chartRow}>
          <BloodBadge group={group} />
          <Text style={styles.chartRowText}>
            receives from {compatibleDonorGroups(group).join(', ')}
          </Text>
        </View>
      ))}
      <InfoBanner
        title="Safety note"
        body="Compatibility in the app is a pre-filter to save time. It is never a medical clearance — screening, testing and cross-matching at the hospital remain final."
      />
    </ScrollView>
  );
}

export function AboutSafetyScreen() {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const [understood, setUnderstood] = useState(false);
  return (
    <ScrollView style={layout.paper} contentContainerStyle={styles.page}>
      <ScreenHeader
        title="BloodBridge"
        subtitle="Smart Emergency Blood Matching — semester MVP."
      />
      <InfoBanner
        title="Medical disclaimer"
        body="BloodBridge helps people find willing donors. It does not medically verify donors, does not guarantee blood supply, and never replaces hospital or blood-bank screening, blood typing and cross-matching."
      />
      <SectionTitle>How it protects people</SectionTitle>
      <Text style={styles.bodyText}>
        • Donor phone numbers stay hidden until that donor accepts a request,
        and are hidden again when it closes.
        {'\n'}• Donation is voluntary and unpaid. Paid blood is not supported.
        {'\n'}• Patient details are limited to what coordination requires.{'\n'}
        • Donors control availability and can decline any request.{'\n'}• In a
        life-threatening emergency, contact the hospital and official emergency
        services directly — do not wait for an app response.
      </Text>
      <SectionTitle>Demo boundaries</SectionTitle>
      <Text style={styles.bodyText}>
        This semester build uses seeded fictional donors, simulated
        notifications, seeded distances and local-only storage. Authentication
        is simulated and passwords are never stored. Production would require
        verified accounts, a secure backend, hospital partnerships and medical
        governance.
      </Text>
      <View style={styles.switchCard}>
        <SwitchRow
          label="I understand this is a demo matching aid"
          title="I understand this is a demo matching aid"
          value={understood}
          onValueChange={setUnderstood}
        />
      </View>
      {understood ? (
        <Text style={styles.thanks}>
          Thank you. Stay safe, and thank you for donating.
        </Text>
      ) : null}
    </ScrollView>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  bodyText: { ...type.body, color: colors.ink },
  footnote: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  eligibilityPanel: {
    backgroundColor: colors.successSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  eligibilityTitle: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: colors.ink,
  },
  eligibilityBody: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.xxs,
  },
  // Sand ledger tint for past records (BB-036).
  historyRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  historyDate: { fontSize: fontSize.lg, fontWeight: '800', color: colors.ink },
  profileCard: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  profileLine: { ...type.body, color: colors.ink, marginTop: spacing.hairline },
  notificationRow: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  notificationUnread: {
    backgroundColor: colors.primarySoft,
    borderLeftWidth: 5,
    borderLeftColor: colors.primaryText,
  },
  notificationTitle: {
    fontSize: fontSize.rowTitle,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: spacing.xxs,
  },
  notificationTime: {
    ...type.caption,
    color: colors.muted,
    marginTop: spacing.xs,
    fontWeight: '700',
  },
  chartCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  chartTitle: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  chartBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  chartRowText: { ...type.body, color: colors.ink, flex: 1 },
  switchCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  thanks: {
    ...type.body,
    color: colors.successText,
    fontWeight: '700',
    marginTop: spacing.md,
  },
  });
}
