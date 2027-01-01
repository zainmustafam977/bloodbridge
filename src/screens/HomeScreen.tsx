import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, type } from '../theme';
import { BrandMark, Icon, PrimaryButton, SectionTitle } from '../components/ui';
import { RequestCard } from '../components/cards';
import { useApp } from '../state/AppContext';
import { isEligible } from '../domain/matching';

export function HomeScreen({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const { state, setAvailability } = useApp();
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

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={{ paddingBottom: 36 }}
    >
      <View style={[styles.masthead, { paddingTop: insets.top + 18 }]}>
        <View style={styles.mastheadTop}>
          <BrandMark size={48} />
          <View style={{ flex: 1 }}>
            <Text style={styles.mastheadEyebrow}>BloodBridge</Text>
            <Text style={styles.mastheadTitle}>
              Assalam-o-Alaikum, {user?.name.split(' ')[0] ?? 'there'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Notifications, ${unread} unread`}
            onPress={() => navigation.getParent()?.navigate('Notifications')}
            style={styles.bellButton}
          >
            <Icon name="bell" size={25} color={colors.white} />
            {unread > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unread}</Text>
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
          onPress={() => navigation.getParent()?.navigate('CreateRequest')}
          style={({ pressed }) => [
            styles.emergencyCta,
            pressed && { opacity: 0.88 },
          ]}
        >
          <Icon name="plus" size={26} color={colors.primary} />
          <View>
            <Text style={styles.emergencyCtaTitle}>I need blood</Text>
            <Text style={styles.emergencyCtaSub}>
              Create an emergency request
            </Text>
          </View>
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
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
          <View style={{ flex: 1 }}>
            <Text style={styles.availabilityTitle}>
              I am available to donate
            </Text>
            <Text style={styles.availabilityBody}>
              {availableNow
                ? 'You can receive matching emergency requests now.'
                : 'Turn this on when you are willing to be contacted.'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Available to donate now"
            value={availableNow}
            onValueChange={v => setAvailability(v ? 'now' : 'unavailable')}
            trackColor={{ false: colors.border, true: colors.success }}
            thumbColor={colors.white}
          />
        </View>

        <SectionTitle>My active requests</SectionTitle>
        {myActive.length === 0 ? (
          <Text style={styles.emptyLine}>
            No active request yet. Tap “I need blood” to start the demo flow.
          </Text>
        ) : (
          myActive.map(req => (
            <RequestCard
              key={req.id}
              request={req}
              responses={state.responses.filter(r => r.requestId === req.id)}
              onPress={() =>
                navigation
                  .getParent()
                  ?.navigate('RequestDetails', { requestId: req.id })
              }
            />
          ))
        )}

        <SectionTitle>Urgent nearby needs (demo)</SectionTitle>
        {urgentNearby.map(req => (
          <RequestCard
            key={req.id}
            request={req}
            responses={state.responses.filter(r => r.requestId === req.id)}
            onPress={() =>
              navigation
                .getParent()
                ?.navigate('RequestDetails', { requestId: req.id })
            }
          />
        ))}

        <View style={{ marginTop: spacing.lg, gap: 12 }}>
          <PrimaryButton
            label="Incoming requests — donor mode"
            tone="dark"
            onPress={() => navigation.getParent()?.navigate('IncomingRequests')}
          />
          <PrimaryButton
            label="Blood compatibility chart"
            tone="dark"
            onPress={() =>
              navigation.getParent()?.navigate('CompatibilityChart')
            }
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

const styles = StyleSheet.create({
  masthead: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  mastheadTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  mastheadEyebrow: { ...type.eyebrow, color: '#F3C6CC' },
  mastheadTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.white,
    marginTop: 2,
  },
  mastheadBody: {
    fontSize: 16,
    lineHeight: 24,
    color: '#F7E3E6',
    marginTop: 16,
  },
  bellButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  bellBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  emergencyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.lg,
    minHeight: 76,
  },
  emergencyCtaTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  emergencyCtaSub: { ...type.small, color: colors.muted, fontWeight: '600' },
  kpiStrip: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  kpi: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  kpiValue: { fontSize: 26, fontWeight: '800', color: colors.primaryDark },
  kpiLabel: {
    ...type.caption,
    color: colors.muted,
    textAlign: 'center',
    fontWeight: '700',
    marginTop: 2,
  },
  kpiDivider: { width: 1, backgroundColor: colors.border },
  availabilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.successSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  availabilityTitle: { fontSize: 16.5, fontWeight: '800', color: colors.ink },
  availabilityBody: { ...type.small, color: colors.muted, marginTop: 3 },
  emptyLine: { ...type.body, color: colors.muted },
  demoNote: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
});
