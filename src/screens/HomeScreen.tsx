import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontSize, radius, spacing, type, type Palette } from '../theme';
import { useThemeColors, useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  BrandMark,
  Icon,
  PrimaryButton,
  SectionTitle,
  SwitchRow,
} from '../components/ui';
import { RequestCard } from '../components/cards';
import { useAppActions, useAppSelector } from '../state/AppContext';
import { isEligible } from '../domain/matching';
import { countUnits } from '../domain/lifecycle';

import type { TabScreenProps } from '../navigation/types';

export function HomeScreen({ navigation }: TabScreenProps<'Home'>) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const userSlice = useAppSelector(s => s.state.user);
  const donorsSlice = useAppSelector(s => s.state.donors);
  const settingsSlice = useAppSelector(s => s.state.settings);
  const notificationsSlice = useAppSelector(s => s.state.notifications);
  const requestsSlice = useAppSelector(s => s.state.requests);
  const responsesSlice = useAppSelector(s => s.state.responses);
  const state = {
    user: userSlice,
    donors: donorsSlice,
    settings: settingsSlice,
    notifications: notificationsSlice,
    requests: requestsSlice,
    responses: responsesSlice,
  };
  const { setAvailability } = useAppActions();
  const user = state.user;
  const now = new Date();

  const myActive = state.requests.filter(
    r =>
      r.requesterId === user?.id &&
      (r.status === 'searching' || r.status === 'accepted'),
  );
  const urgentNearby = state.requests.filter(
    r =>
      r.requesterId !== user?.id &&
      (r.status === 'searching' || r.status === 'accepted'),
  );
  const eligibleDonors = state.donors.filter(
    d =>
      d.availability !== 'unavailable' &&
      isEligible(d.lastDonationDate, state.settings.cooldownDays, now),
  ).length;
  const unread = state.notifications.filter(n => !n.read).length;
  const availableNow = user?.availability === 'now';
  const openRequest = useCallback(
    (requestId: string) => navigation.navigate('RequestDetails', { requestId }),
    [navigation],
  );
  const cardFor = (req: (typeof state.requests)[number]) => {
    const units = countUnits(
      state.responses.filter(r => r.requestId === req.id),
    );
    return (
      <RequestCard
        key={req.id}
        request={req}
        fulfilled={units.fulfilled}
        accepted={units.accepted}
        onPressRequest={openRequest}
      />
    );
  };

  return (
    <ScrollView
      style={layout.paper}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={[styles.masthead, { paddingTop: insets.top + 18 }]}>
        <View style={styles.mastheadTop}>
          <BrandMark size={48} />
          <View style={layout.flex1}>
            <Text style={styles.mastheadEyebrow}>BloodBridge</Text>
            <Text accessibilityRole="header" style={styles.mastheadTitle}>
              Assalam-o-Alaikum, {user?.name.split(' ')[0] ?? 'there'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Notifications, ${unread} unread`}
            onPress={() => navigation.navigate('Notifications')}
            style={({ pressed }) => [
              styles.bellButton,
              pressed && styles.bellPressed,
            ]}
          >
            <Icon name="bell" size={25} color={colors.white} />
            {unread > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unread > 99 ? '99+' : unread}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
        <Text style={styles.mastheadBody}>
          Compatible, eligible, nearby donors — ranked for the emergency, not
          left to chance.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="I need blood. Create an emergency request"
          onPress={() => navigation.navigate('CreateRequest')}
          style={({ pressed }) => [
            styles.emergencyCta,
            pressed && { opacity: 0.88 },
          ]}
        >
          <Icon name="plus" size={26} color={colors.primaryText} />
          <View>
            <Text style={styles.emergencyCtaTitle}>I need blood</Text>
            <Text style={styles.emergencyCtaSub}>
              Create an emergency request
            </Text>
          </View>
        </Pressable>
      </View>

      <View style={layout.paddingHorizontalLg}>
        <View style={styles.kpiStrip}>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{eligibleDonors}</Text>
            <Text style={styles.kpiLabel}>Eligible demo donors</Text>
          </View>
          <View style={styles.kpiDivider} />
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{myActive.length}</Text>
            <Text style={styles.kpiLabel}>My active requests</Text>
          </View>
          <View style={styles.kpiDivider} />
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{urgentNearby.length}</Text>
            <Text style={styles.kpiLabel}>Urgent nearby needs</Text>
          </View>
        </View>

        <View style={styles.availabilityCard}>
          <SwitchRow
            label="Available to donate now"
            title="I am available to donate"
            body={
              user?.role === 'requester'
                ? 'You joined as a requester only. Switch your role to donor in Settings to enter the donor pool.'
                : availableNow
                ? 'You are in the donor pool and can receive matching emergency requests now.'
                : 'Turn this on to enter the donor pool and be contacted.'
            }
            disabled={user?.role === 'requester'}
            value={availableNow && user?.role !== 'requester'}
            onValueChange={v => setAvailability(v ? 'now' : 'unavailable')}
          />
        </View>

        <SectionTitle>My active requests</SectionTitle>
        {myActive.length === 0 ? (
          <Text style={styles.emptyLine}>
            No active request yet. Tap “I need blood” to start the demo flow.
          </Text>
        ) : (
          myActive.map(cardFor)
        )}

        <SectionTitle>Urgent nearby needs (demo)</SectionTitle>
        {urgentNearby.map(cardFor)}

        <View style={layout.actionStack}>
          <PrimaryButton
            label="Incoming requests — donor mode"
            tone="dark"
            onPress={() => navigation.navigate('IncomingRequests')}
          />
          <PrimaryButton
            label="Blood compatibility chart"
            tone="dark"
            onPress={() => navigation.navigate('CompatibilityChart')}
          />
        </View>
        <Text style={styles.demoNote}>
          Seeded demonstration data. Distances and notifications are simulated;
          final medical verification always stays with the hospital.
        </Text>
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  scrollContent: { paddingBottom: spacing.xxl },
  masthead: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: radius.masthead,
    borderBottomRightRadius: radius.masthead,
  },
  mastheadTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mastheadEyebrow: { ...type.eyebrow, color: colors.onDark },
  mastheadTitle: {
    fontSize: fontSize.masthead,
    fontWeight: '800',
    color: colors.white,
    marginTop: spacing.hairline,
  },
  mastheadBody: {
    fontSize: fontSize.lg,
    lineHeight: 24,
    color: colors.onDarkMuted,
    marginTop: spacing.md,
  },
  bellButton: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellPressed: { opacity: 0.75 },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxs,
  },
  bellBadgeText: {
    color: colors.primaryText,
    fontSize: fontSize.xs,
    fontWeight: '800',
  },
  emergencyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.lg,
    minHeight: 76,
  },
  emergencyCtaTitle: {
    fontSize: fontSize.needTitle,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  emergencyCtaSub: { ...type.small, color: colors.muted, fontWeight: '600' },
  // Tinted strip, no border — distinct from white cards (BB-036).
  kpiStrip: {
    flexDirection: 'row',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  kpi: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.xs },
  kpiValue: {
    fontSize: fontSize.kpi,
    fontWeight: '800',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    ...type.caption,
    color: colors.muted,
    textAlign: 'center',
    fontWeight: '700',
    marginTop: spacing.hairline,
  },
  kpiDivider: { width: 1, backgroundColor: colors.border },
  availabilityCard: {
    backgroundColor: colors.successSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  emptyLine: { ...type.body, color: colors.muted },
  demoNote: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  });
}
