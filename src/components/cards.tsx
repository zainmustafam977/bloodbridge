import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fontSize, radius, spacing, type, type Palette } from '../theme';
import { useThemeColors, useThemedStyles } from '../useThemeColors';
import { useLayout } from './layout';
import { BloodBadge, Icon, ScorePill, StatusBadge, UrgencyBadge } from './ui';
import {
  isEligible,
  nextEligibleDate,
  type ScoredDonor,
} from '../domain/matching';
import type { BloodRequest, Donor } from '../domain/types';
import { errorName, logger } from '../observability/logger';

export function formatDate(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Exact needed-by for confirmation/display (BB-038): weekday, date, time
 * and timezone — never a bare relative bucket or timezone-less time.
 */
export function formatNeededBy(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export const AVAILABILITY_LABEL: Record<Donor['availability'], string> = {
  now: 'Available now',
  today: 'Available today',
  recent: 'Recently active',
  unavailable: 'Unavailable',
};

function DonorRowBase({
  donor,
  scored,
  cooldownDays,
  onPress,
  onPressDonor,
  footer,
}: {
  donor: Donor;
  scored?: ScoredDonor;
  cooldownDays: number;
  onPress?: () => void;
  /** Stable list callback (BB-035): pass a useCallback, not a per-row closure. */
  onPressDonor?: (donorId: string) => void;
  footer?: React.ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  const handlePress =
    onPress ?? (onPressDonor ? () => onPressDonor(donor.id) : undefined);
  const eligible = isEligible(donor.lastDonationDate, cooldownDays, new Date());
  const next = nextEligibleDate(donor.lastDonationDate, cooldownDays);
  const main = (
    <View style={styles.rowMain}>
      <BloodBadge group={donor.bloodGroup} />
      <View style={styles.rowText}>
        <Text style={styles.rowName}>
          {donor.name}
          {donor.isCurrentUser ? '  (You)' : ''}
          {donor.verified ? '  ·  Verified (demo)' : ''}
        </Text>
        <Text style={styles.rowMeta}>
          {donor.area}, {donor.city} · {donor.distanceKm} km ·{' '}
          {AVAILABILITY_LABEL[donor.availability]}
        </Text>
        <Text
          style={[
            styles.rowMeta,
            eligible ? styles.eligibleText : styles.cooldownText,
          ]}
        >
          {eligible
            ? donor.lastDonationDate
              ? `Eligible · last donated ${formatDate(donor.lastDonationDate)}`
              : 'Eligible · first-time donor'
            : `In cooldown · eligible again ${formatDate(next)}`}
        </Text>
        {scored ? (
          <Text style={styles.explanation}>{scored.explanation}</Text>
        ) : null}
      </View>
      {scored ? <ScorePill score={scored.total} /> : null}
    </View>
  );
  const content = (
    <>
      {main}
      {footer}
    </>
  );
  if (!handlePress) {
    return <View style={styles.donorCard}>{content}</View>;
  }
  // BB-034: one accessible button for the card facts; the footer (call /
  // accept actions) stays outside it so nested actions remain reachable
  // as their own TalkBack stops instead of being swallowed by the card.
  const label =
    `View donor ${donor.name}, ${donor.bloodGroup}, ${donor.area}, ` +
    `${donor.city}, ${donor.distanceKm} km, ` +
    `${AVAILABILITY_LABEL[donor.availability]}, ` +
    `${eligible ? 'Eligible' : 'In cooldown'}` +
    (scored ? `, match score ${scored.total} of 100` : '');
  return (
    <View style={styles.donorCard}>
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={handlePress}
        style={({ pressed }) => pressed && styles.cardPressed}
      >
        {main}
      </Pressable>
      {footer}
    </View>
  );
}

/** Memoised row (BB-035): re-renders only when its own props change. */
export const DonorRow = React.memo(DonorRowBase);

export function ScoreBreakdown({ scored }: { scored: ScoredDonor }) {
  const styles = useThemedStyles(makeStyles);
  const rows: { label: string; value: number; max: number }[] = [
    { label: 'Compatibility', value: scored.breakdown.compatibility, max: 35 },
    { label: 'Distance', value: scored.breakdown.distance, max: 30 },
    { label: 'Availability', value: scored.breakdown.availability, max: 15 },
    { label: 'Response record', value: scored.breakdown.response, max: 12 },
    {
      label: 'Eligibility margin',
      value: scored.breakdown.eligibility,
      max: 8,
    },
  ];
  // RC-010: no container label here — inert without `accessible`,
  // and grouping would swallow the per-row progressbars.
  return (
    <View>
      {rows.map(row => (
        <View key={row.label} style={styles.breakdownRow}>
          <Text style={styles.breakdownLabel}>{row.label}</Text>
          <View
            style={styles.barTrack}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`${row.label}: ${row.value} of ${row.max}`}
            accessibilityValue={{ min: 0, max: row.max, now: row.value }}
          >
            <View
              style={[
                styles.barFill,
                { width: `${Math.round((row.value / row.max) * 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.breakdownValue}>
            {row.value}/{row.max}
          </Text>
        </View>
      ))}
    </View>
  );
}

function RequestCardBase({
  request,
  fulfilled,
  accepted,
  onPressRequest,
}: {
  request: BloodRequest;
  /** Unit counts as numbers (BB-035): a freshly filtered responses array
   *  would defeat memoisation on every parent render. */
  fulfilled: number;
  accepted: number;
  /** Stable list callback (BB-035). */
  onPressRequest: (requestId: string) => void;
}) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const units = { fulfilled, accepted };
  const rail =
    request.urgency === 'critical'
      ? colors.primary
      : request.urgency === 'urgent'
      ? colors.amber
      : colors.slate;
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${request.bloodGroup} request, ${
        request.unitsNeeded
      } units, ${request.hospital}, ${request.area}, ${
        request.city
      }, needed by ${formatNeededBy(request.requiredBy)}, status ${
        request.status
      }, ${units.fulfilled} of ${request.unitsNeeded} donated, ${
        units.accepted
      } accepted`}
      onPress={() => onPressRequest(request.id)}
      style={({ pressed }) => [
        styles.requestCard,
        pressed && { opacity: 0.82 },
      ]}
    >
      <View style={[styles.urgencyRail, { backgroundColor: rail }]} />
      <View style={layout.railCardBody}>
        <View style={styles.cardTopRow}>
          <BloodBadge group={request.bloodGroup} />
          <View style={layout.flex1}>
            <Text style={styles.rowName}>
              {request.unitsNeeded} unit{request.unitsNeeded > 1 ? 's' : ''} ·{' '}
              {request.patientCode}
            </Text>
            <Text style={styles.rowMeta}>
              {request.hospital} · {request.area}, {request.city}
            </Text>
            <Text style={styles.rowMeta}>
              Needed by {formatNeededBy(request.requiredBy)}
            </Text>
          </View>
        </View>
        <View style={styles.cardBadgeRow}>
          <UrgencyBadge urgency={request.urgency} />
          <StatusBadge status={request.status} />
          <Text style={styles.unitCounter}>
            {units.fulfilled}/{request.unitsNeeded} donated · {units.accepted}{' '}
            accepted
          </Text>
        </View>
        <View style={styles.unitTrack}>
          <View
            style={[
              styles.unitFill,
              {
                width: `${Math.min(
                  100,
                  Math.round((units.fulfilled / request.unitsNeeded) * 100),
                )}%`,
              },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

/** Memoised row (BB-035). */
export const RequestCard = React.memo(RequestCardBase);

export function ScreenHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  return (
    <View style={layout.marginBottomMd}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={styles.screenTitle}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function PrivacyNote() {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.privacyNote}>
      <Icon name="shield" size={20} color={colors.muted} />
      <Text style={styles.privacyText}>
        Phone numbers stay hidden until a donor accepts the request, and are
        hidden again when it closes.
      </Text>
    </View>
  );
}

/**
 * Tap-to-call for a revealed donor number (BB-034): a real Pressable with
 * a >=48dp target, not pressable text. The number is never logged.
 */
export function PressablePhone({
  phone,
  name,
}: {
  phone: string;
  name: string;
}) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Call ${name} on ${phone}`}
      onPress={() => {
        Linking.openURL(`tel:${phone.replace(/-/g, '')}`).catch(
          (error: unknown) => {
            logger.warn('tel_link_failed', { errorName: errorName(error) });
            Alert.alert(
              'Could not open the dialer',
              'Please dial the demo number shown on screen manually.',
            );
          },
        );
      }}
      style={({ pressed }) => [
        styles.phoneButton,
        pressed && styles.cardPressed,
      ]}
    >
      <Icon name="phone" size={18} color={colors.successText} />
      <Text style={styles.phoneText}>{phone} (demo number)</Text>
    </Pressable>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  cardPressed: { opacity: 0.8 },
  phoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
    paddingVertical: spacing.xs,
  },
  phoneText: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.successText,
  },
  // Ledger row: flat, square-ish, blood-red left rule (BB-036).
  donorCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.primaryText,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowMain: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  rowText: { flex: 1 },
  rowName: {
    fontSize: fontSize.rowTitle,
    fontWeight: '800',
    color: colors.ink,
  },
  rowMeta: { ...type.small, color: colors.muted, marginTop: spacing.hairline },
  eligibleText: { color: colors.successText, fontWeight: '700' },
  cooldownText: { color: colors.amber, fontWeight: '700' },
  explanation: {
    ...type.small,
    color: colors.primaryDark,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.xxs,
  },
  breakdownLabel: {
    width: 132,
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.ink,
  },
  barTrack: {
    flex: 1,
    height: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.sand,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
  },
  breakdownValue: {
    width: 46,
    textAlign: 'right',
    fontSize: fontSize.md,
    fontWeight: '800',
    color: colors.ink,
  },
  // Rail panel: urgency rail + medium radius, distinct from donor ledger.
  requestCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  urgencyRail: { width: 6 },
  cardTopRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  cardBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  unitCounter: {
    fontSize: fontSize.counter,
    fontWeight: '700',
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  unitTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.sand,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  unitFill: { height: '100%', backgroundColor: colors.success },
  eyebrow: {
    ...type.eyebrow,
    color: colors.primaryText,
    marginBottom: spacing.xxs,
  },
  screenTitle: { ...type.title, color: colors.ink },
  screenSubtitle: { ...type.body, color: colors.muted, marginTop: spacing.xxs },
  privacyNote: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    marginVertical: spacing.sm,
  },
  privacyText: {
    ...type.small,
    color: colors.muted,
    flex: 1,
    fontWeight: '600',
  },
  });
}
