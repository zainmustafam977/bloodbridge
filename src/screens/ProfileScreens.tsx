import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import {
  BloodBadge,
  ChipRow,
  EmptyState,
  Field,
  InfoBanner,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
} from '../components/ui';
import { ScreenHeader, formatDate, formatDateTime } from '../components/cards';
import { useApp } from '../state/AppContext';
import {
  BLOOD_GROUPS,
  compatibleDonorGroups,
  isEligible,
  nextEligibleDate,
} from '../domain/matching';
import type { Availability, BloodGroup, Role } from '../domain/types';

type Props = { navigation: any; route: any };

export function HistoryScreen() {
  const { state } = useApp();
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
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="Donation history"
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
            <View style={{ flex: 1 }}>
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
            <View style={{ flex: 1 }}>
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

export function ProfileScreen({ navigation }: Props) {
  const { state, signOut } = useApp();
  const user = state.user;
  const parent = navigation.getParent();
  if (!user) {
    return null;
  }
  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="Profile"
        title={user.name}
        subtitle={`${user.email} · ${user.area}, ${user.city}`}
      />
      <View style={styles.profileCard}>
        <BloodBadge group={user.bloodGroup} large />
        <View style={{ flex: 1 }}>
          <Text style={styles.profileLine}>
            Role: {user.role === 'both' ? 'Donor & requester' : user.role}
          </Text>
          <Text style={styles.profileLine}>
            Availability: {user.availability}
          </Text>
          <Text style={styles.profileLine}>
            Phone: {user.phone} (demo, never public)
          </Text>
        </View>
      </View>
      <View style={{ gap: 12, marginTop: spacing.lg }}>
        <PrimaryButton
          label="Settings & cooldown"
          onPress={() => parent?.navigate('Settings')}
        />
        <SecondaryButton
          label="Notifications"
          onPress={() => parent?.navigate('Notifications')}
        />
        <SecondaryButton
          label="Compatibility chart"
          onPress={() => parent?.navigate('CompatibilityChart')}
        />
        <SecondaryButton
          label="About & safety"
          onPress={() => parent?.navigate('AboutSafety')}
        />
        <SecondaryButton
          label="Sign out"
          danger
          onPress={() =>
            Alert.alert('Sign out?', 'Demo data stays on this device.', [
              { text: 'Stay signed in', style: 'cancel' },
              { text: 'Sign out', style: 'destructive', onPress: signOut },
            ])
          }
        />
      </View>
      <Text style={styles.footnote}>
        BloodBridge semester MVP · React Native CLI with TypeScript · seeded
        demo data, local-first storage.
      </Text>
    </ScrollView>
  );
}

export function SettingsScreen() {
  const { state, updateUser, setCooldown, resetDemo } = useApp();
  const user = state.user;
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [area, setArea] = useState(user?.area ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'both');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(
    user?.bloodGroup ?? 'B+',
  );
  const [availability, setAvailability] = useState<Availability>(
    user?.availability ?? 'now',
  );
  const [cooldown, setCooldownText] = useState(
    String(state.settings.cooldownDays),
  );
  const [error, setError] = useState('');

  useEffect(() => {
    setCooldownText(String(state.settings.cooldownDays));
  }, [state.settings.cooldownDays]);

  const save = () => {
    const days = Number.parseInt(cooldown, 10);
    if (!name.trim() || !city.trim() || !area.trim()) {
      setError('Name, city and area are required.');
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setError('Cooldown must be between 1 and 365 days.');
      return;
    }
    setError('');
    updateUser({
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      area: area.trim(),
      role,
      bloodGroup,
      availability,
    });
    setCooldown(days);
    Alert.alert(
      'Saved',
      'Profile and matching settings updated on this device.',
    );
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        eyebrow="Settings"
        title="Profile & matching"
        subtitle="Stored locally on this device only."
      />
      <Field label="Full name" value={name} onChangeText={setName} />
      <Field
        label="Mobile number (never public)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Field label="City" value={city} onChangeText={setCity} />
      <Field label="Area" value={area} onChangeText={setArea} />
      <ChipRow
        label="Role"
        value={role}
        onChange={setRole}
        options={[
          { value: 'both', label: 'Donor & requester' },
          { value: 'donor', label: 'Donor' },
          { value: 'requester', label: 'Requester' },
        ]}
      />
      <ChipRow
        label="My blood group"
        value={bloodGroup}
        onChange={setBloodGroup}
        options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
      />
      <ChipRow
        label="Availability"
        value={availability}
        onChange={setAvailability}
        options={[
          { value: 'now', label: 'Available now' },
          { value: 'today', label: 'Available today' },
          { value: 'recent', label: 'Recently active' },
          { value: 'unavailable', label: 'Unavailable' },
        ]}
      />
      <Field
        label="Donation cooldown (days)"
        value={cooldown}
        onChangeText={setCooldownText}
        keyboardType="number-pad"
        placeholder="90"
      />
      <Text style={styles.muted}>
        Proposal default is 90 days. Guidance varies by authority, so the MVP
        keeps this configurable instead of hard-coding a medical rule.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={{ marginTop: spacing.md }}>
        <PrimaryButton label="Save settings" onPress={save} />
      </View>

      <SectionTitle>Demo data</SectionTitle>
      <Text style={styles.muted}>
        Reset restores the seeded fictional donors and requests with fresh
        relative dates, so the viva demo never goes stale.
      </Text>
      <View style={{ marginTop: spacing.md }}>
        <SecondaryButton
          label="Reset demo data"
          danger
          onPress={() =>
            Alert.alert(
              'Reset demo data?',
              'Requests and responses created in this demo will be replaced by the original seed.',
              [
                { text: 'Keep my data', style: 'cancel' },
                {
                  text: 'Reset',
                  style: 'destructive',
                  onPress: () => {
                    resetDemo();
                    Alert.alert(
                      'Demo reset',
                      'Seeded donors and requests restored.',
                    );
                  },
                },
              ],
            )
          }
        />
      </View>
    </ScrollView>
  );
}

export function NotificationsScreen({ navigation }: Props) {
  const { state, markNotificationsRead } = useApp();
  useEffect(() => {
    const timer = setTimeout(markNotificationsRead, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="Simulated notifications"
        title="Notifications"
        subtitle="In production these arrive as push notifications. Here they are generated in-app by request events."
      />
      {state.notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          body="Request events will appear here."
        />
      ) : (
        state.notifications.map(item => (
          <View
            key={item.id}
            style={[
              styles.notificationRow,
              !item.read && styles.notificationUnread,
            ]}
          >
            <Text style={styles.notificationTitle}>{item.title}</Text>
            <Text style={styles.muted}>{item.body}</Text>
            <Text style={styles.notificationTime}>
              {formatDateTime(item.createdAt)}
            </Text>
            {item.requestId ? (
              <View style={{ marginTop: 10 }}>
                <SecondaryButton
                  label="Open request"
                  onPress={() =>
                    navigation.navigate('RequestDetails', {
                      requestId: item.requestId,
                    })
                  }
                />
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

export function CompatibilityChartScreen() {
  const [patient, setPatient] = useState<BloodGroup>('B+');
  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="Red-cell compatibility"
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
  const [understood, setUnderstood] = useState(false);
  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="About & safety"
        title="BloodBridge"
        subtitle="Smart Emergency Blood Matching — semester MVP."
      />
      <InfoBanner
        title="Medical disclaimer"
        body="BloodBridge helps people find willing donors. It does not medically verify donors, does not guarantee blood supply, and never replaces hospital or blood-bank screening, blood typing and cross-matching."
      />
      <SectionTitle>How it protects people</SectionTitle>
      <Text style={styles.bodyText}>
        • Donor phone numbers stay hidden until that donor accepts a request.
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
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>
          I understand this is a demo matching aid
        </Text>
        <Switch
          accessibilityLabel="I understand this is a demo matching aid"
          value={understood}
          onValueChange={setUnderstood}
          trackColor={{ false: colors.border, true: colors.success }}
          thumbColor={colors.white}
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

const styles = StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: 44, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  bodyText: { ...type.body, color: colors.ink },
  footnote: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  error: { color: colors.danger, fontWeight: '700', marginTop: spacing.sm },
  eligibilityPanel: {
    backgroundColor: colors.successSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  eligibilityTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  eligibilityBody: { ...type.small, color: colors.muted, marginTop: 4 },
  historyRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  historyDate: { fontSize: 16, fontWeight: '800', color: colors.ink },
  profileCard: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  profileLine: { ...type.body, color: colors.ink, marginTop: 2 },
  notificationRow: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  notificationUnread: { borderLeftWidth: 5, borderLeftColor: colors.primary },
  notificationTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: 4,
  },
  notificationTime: {
    ...type.caption,
    color: colors.muted,
    marginTop: 6,
    fontWeight: '700',
  },
  chartCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  chartTitle: { fontSize: 17, fontWeight: '800', color: colors.primaryDark },
  chartBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: spacing.md,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: spacing.sm,
  },
  chartRowText: { ...type.body, color: colors.ink, flex: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  switchLabel: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  thanks: {
    ...type.body,
    color: colors.success,
    fontWeight: '700',
    marginTop: spacing.md,
  },
});
