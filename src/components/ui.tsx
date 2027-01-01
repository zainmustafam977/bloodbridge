import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, radius, spacing, type } from '../theme';
import type { BloodGroup, RequestStatus, Urgency } from '../domain/types';

/* ---------- Icons (simple stroke SVG, no emoji) ---------- */

export type IconName =
  | 'home'
  | 'requests'
  | 'droplet'
  | 'history'
  | 'profile'
  | 'bell'
  | 'plus'
  | 'check'
  | 'x'
  | 'phone'
  | 'pin'
  | 'shield';

const PATHS: Record<IconName, string> = {
  home: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  requests: 'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4',
  droplet: 'M12 3c3.5 4.2 6 7.6 6 11a6 6 0 1 1-12 0c0-3.4 2.5-6.8 6-11z',
  history: 'M4 12a8 8 0 1 1 2.3 5.6 M4 20v-5h5 M12 8v4l3 2',
  profile:
    'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6',
  bell: 'M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15z M10 21a2 2 0 0 0 4 0',
  plus: 'M12 5v14 M5 12h14',
  check: 'M4 12.5l5 5L20 6.5',
  x: 'M6 6l12 12 M18 6L6 18',
  phone:
    'M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  pin: 'M12 21s-7-6-7-11a7 7 0 1 1 14 0c0 5-7 11-7 11z',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M9 12l2 2 4-4',
};

export function Icon({
  name,
  size = 24,
  color = colors.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
    >
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={1.9}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {name === 'pin' ? (
        <Circle
          cx={12}
          cy={10}
          r={2.6}
          stroke={color}
          strokeWidth={1.9}
          fill="none"
        />
      ) : null}
    </Svg>
  );
}

export function BrandMark({ size = 56 }: { size?: number }) {
  return (
    <View
      accessibilityLabel="BloodBridge logo"
      style={[
        styles.brandMark,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text style={[styles.brandPlus, { fontSize: size * 0.52 }]}>+</Text>
    </View>
  );
}

/* ---------- Buttons & fields (min 52dp touch target) ---------- */

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'primary' | 'dark' | 'success';
}) {
  const bg =
    tone === 'success'
      ? colors.success
      : tone === 'dark'
      ? colors.ink
      : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryBtn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.white} />
      ) : (
        <Text style={styles.primaryBtnText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryBtn,
        danger && styles.secondaryBtnDanger,
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text
        style={[styles.secondaryBtnText, danger && { color: colors.danger }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#A08B90"
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.errorText}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function ChipRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map(opt => {
          const selected = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityLabel={`${label}: ${opt.label}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(opt.value)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text
                style={[styles.chipText, selected && styles.chipTextSelected]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ---------- Badges, cards, states ---------- */

export function BloodBadge({
  group,
  large,
}: {
  group: BloodGroup;
  large?: boolean;
}) {
  return (
    <View
      accessibilityLabel={`Blood group ${group}`}
      style={[styles.bloodBadge, large && styles.bloodBadgeLarge]}
    >
      <Text style={[styles.bloodBadgeText, large && { fontSize: 20 }]}>
        {group}
      </Text>
    </View>
  );
}

const URGENCY_STYLE: Record<
  Urgency,
  { bg: string; fg: string; label: string }
> = {
  critical: { bg: colors.primarySoft, fg: colors.primary, label: 'Critical' },
  urgent: { bg: colors.amberSoft, fg: colors.amber, label: 'Urgent' },
  planned: { bg: colors.slateSoft, fg: colors.slate, label: 'Planned' },
};

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const s = URGENCY_STYLE[urgency];
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Text style={[styles.badgeText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

const STATUS_LABEL: Record<RequestStatus, string> = {
  searching: 'Searching',
  accepted: 'Donor accepted',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const done = status === 'fulfilled';
  const dead = status === 'cancelled' || status === 'expired';
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: done
            ? colors.successSoft
            : dead
            ? colors.sand
            : colors.amberSoft,
        },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: done ? colors.success : dead ? colors.muted : colors.amber },
        ]}
      >
        {STATUS_LABEL[status]}
      </Text>
    </View>
  );
}

export function ScorePill({ score }: { score: number }) {
  return (
    <View
      accessibilityLabel={`Match score ${score} out of 100`}
      style={styles.scorePill}
    >
      <Text style={styles.scoreValue}>{score}</Text>
      <Text style={styles.scoreCaption}>match</Text>
    </View>
  );
}

export function SectionTitle({
  children,
  action,
}: {
  children: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {children}
      </Text>
      {action}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Icon name="droplet" size={34} color={colors.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.md, alignSelf: 'stretch' }}>
          <SecondaryButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

export function InfoBanner({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.infoBanner}>
      <Icon name="shield" size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brandMark: {
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandPlus: {
    color: colors.primary,
    fontWeight: '800',
    lineHeight: undefined,
  },
  primaryBtn: {
    minHeight: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  primaryBtnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  secondaryBtn: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    backgroundColor: colors.surface,
  },
  secondaryBtnDanger: { borderColor: colors.danger },
  secondaryBtnText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  fieldWrap: { marginBottom: spacing.md },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 7,
  },
  input: {
    minHeight: 54,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.ink,
  },
  inputError: { borderColor: colors.danger },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    marginTop: 6,
    fontWeight: '600',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  chipTextSelected: { color: colors.white },
  bloodBadge: {
    minWidth: 52,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  bloodBadgeLarge: { minWidth: 72, minHeight: 72, borderRadius: 20 },
  bloodBadgeText: { color: colors.white, fontSize: 17, fontWeight: '800' },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 13, fontWeight: '800' },
  scorePill: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minWidth: 64,
  },
  scoreValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
    lineHeight: 24,
  },
  scoreCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: { ...type.heading, color: colors.ink },
  empty: {
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    marginVertical: spacing.sm,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 10,
    textAlign: 'center',
  },
  emptyBody: {
    ...type.small,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 5,
  },
  infoBanner: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.primarySoft,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginVertical: spacing.sm,
  },
  infoTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  infoBody: { ...type.small, color: colors.ink, marginTop: 3 },
});
