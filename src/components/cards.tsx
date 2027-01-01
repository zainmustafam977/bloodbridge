import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import { BloodBadge, Icon, ScorePill, StatusBadge, UrgencyBadge } from './ui';
import { countUnits } from '../domain/lifecycle';
import {
  isEligible,
  nextEligibleDate,
  type ScoredDonor,
} from '../domain/matching';
import type { BloodRequest, Donor, RequestResponse } from '../domain/types';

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

export const AVAILABILITY_LABEL: Record<Donor['availability'], string> = {
  now: 'Available now',
  today: 'Available today',
  recent: 'Recently active',
  unavailable: 'Unavailable',
};

export function DonorRow({
  donor,
  scored,
  cooldownDays,
  onPress,
  footer,
}: {
  donor: Donor;
  scored?: ScoredDonor;
  cooldownDays: number;
  onPress?: () => void;
  footer?: React.ReactNode;
}) {
  const eligible = isEligible(donor.lastDonationDate, cooldownDays, new Date());
  const next = nextEligibleDate(donor.lastDonationDate, cooldownDays);
  const content = (
    <>
      <View style={styles.rowMain}>
        <BloodBadge group={donor.bloodGroup} />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>
            {donor.name}
            {donor.verified ? '  ·  Verified (demo)' : ''}
          </Text>
          <Text style={styles.rowMeta}>
            {donor.area}, {donor.city} · {donor.distanceKm} km ·{' '}
            {AVAILABILITY_LABEL[donor.availability]}
          </Text>
          <Text
            style={[
              styles.rowMeta,
              {
                color: eligible ? colors.success : colors.amber,
                fontWeight: '700',
              },
            ]}
          >
            {eligible
              ? donor.lastDonationDate
                ? `Eligible · last donated ${formatDate(
                    donor.lastDonationDate,
                  )}`
                : 'Eligible · first-time donor'
              : `In cooldown · eligible again ${formatDate(next)}`}
          </Text>
          {scored ? (
            <Text style={styles.explanation}>{scored.explanation}</Text>
          ) : null}
        </View>
        {scored ? <ScorePill score={scored.total} /> : null}
      </View>
      {footer}
    </>
  );
  if (!onPress) {
    return <View style={styles.donorCard}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View donor ${donor.name}, ${donor.bloodGroup}${
        scored ? `, match score ${scored.total}` : ''
      }`}
      onPress={onPress}
      style={({ pressed }) => [styles.donorCard, pressed && { opacity: 0.8 }]}
    >
      {content}
    </Pressable>
  );
}

export function ScoreBreakdown({ scored }: { scored: ScoredDonor }) {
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
  return (
    <View accessibilityLabel={`Score breakdown, total ${scored.total} of 100`}>
      {rows.map(row => (
        <View key={row.label} style={styles.breakdownRow}>
          <Text style={styles.breakdownLabel}>{row.label}</Text>
          <View style={styles.barTrack}>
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

export function RequestCard({
  request,
  responses,
  onPress,
}: {
  request: BloodRequest;
  responses: RequestResponse[];
  onPress: () => void;
}) {
  const units = countUnits(responses);
  const rail =
    request.urgency === 'critical'
      ? colors.primary
      : request.urgency === 'urgent'
      ? colors.amber
      : colors.slate;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${request.bloodGroup} request, ${request.unitsNeeded} units, ${request.hospital}, status ${request.status}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.requestCard,
        pressed && { opacity: 0.82 },
      ]}
    >
      <View style={[styles.urgencyRail, { backgroundColor: rail }]} />
      <View style={{ flex: 1, padding: spacing.md }}>
        <View style={styles.cardTopRow}>
          <BloodBadge group={request.bloodGroup} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>
              {request.unitsNeeded} unit{request.unitsNeeded > 1 ? 's' : ''} ·{' '}
              {request.patientCode}
            </Text>
            <Text style={styles.rowMeta}>
              {request.hospital} · {request.area}, {request.city}
            </Text>
            <Text style={styles.rowMeta}>
              Needed by {formatDateTime(request.requiredBy)}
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

export function ScreenHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={styles.screenTitle}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function PrivacyNote() {
  return (
    <View style={styles.privacyNote}>
      <Icon name="shield" size={20} color={colors.muted} />
      <Text style={styles.privacyText}>
        Phone numbers stay hidden until a donor accepts the request.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  donorCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowMain: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  rowText: { flex: 1 },
  rowName: { fontSize: 16.5, fontWeight: '800', color: colors.ink },
  rowMeta: { ...type.small, color: colors.muted, marginTop: 2 },
  explanation: {
    ...type.small,
    color: colors.primaryDark,
    marginTop: 6,
    fontWeight: '600',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  breakdownLabel: {
    width: 132,
    fontSize: 14,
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
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
  },
  requestCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  urgencyRail: { width: 6 },
  cardTopRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  cardBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  unitCounter: { fontSize: 13.5, fontWeight: '700', color: colors.muted },
  unitTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.sand,
    overflow: 'hidden',
    marginTop: 10,
  },
  unitFill: { height: '100%', backgroundColor: colors.success },
  eyebrow: { ...type.eyebrow, color: colors.primary, marginBottom: 4 },
  screenTitle: { ...type.title, color: colors.ink },
  screenSubtitle: { ...type.body, color: colors.muted, marginTop: 5 },
  privacyNote: {
    flexDirection: 'row',
    gap: 8,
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
