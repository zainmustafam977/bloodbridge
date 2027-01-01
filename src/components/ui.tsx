import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fontSize, radius, spacing, type, type Palette } from '../theme';
import { useThemeColors, useThemedStyles } from '../useThemeColors';
import { useLayout } from './layout';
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
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const colors = useThemeColors();
  const stroke = color ?? colors.ink;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
    >
      <Path
        d={PATHS[name]}
        stroke={stroke}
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
          stroke={stroke}
          strokeWidth={1.9}
          fill="none"
        />
      ) : null}
    </Svg>
  );
}

export function BrandMark({ size = 56 }: { size?: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      accessible
      accessibilityRole="image"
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

/* ---------- Keyboard-safe form scrolling (RD-013) ---------- */

/**
 * KeyboardAvoidingView wrapper for form surfaces: iOS pads, Android
 * resizes height. Without it the software keyboard covers the
 * focused field and the submit button on small screens.
 */
export function KeyboardAvoider({ children }: { children: React.ReactNode }) {
  const layout = useLayout();
  return (
    <KeyboardAvoidingView
      style={layout.flex1}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

/** ScrollView for screens with text fields (auth/request/settings). */
export function FormScroller(props: ScrollViewProps) {
  return (
    <KeyboardAvoider>
      <ScrollView keyboardShouldPersistTaps="handled" {...props} />
    </KeyboardAvoider>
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
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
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
      accessibilityState={{ disabled: !!(disabled || loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryBtn,
        disabled && !loading
          ? // RC-034: solid sand + muted label (5.05:1) instead of
            // 45%-opacity wash that made the label hard to read.
            styles.primaryBtnDisabled
          : {
              backgroundColor: bg,
              opacity: loading ? 0.7 : pressed ? 0.85 : 1,
            },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.white} />
      ) : (
        <Text
          style={[
            styles.primaryBtnText,
            disabled && !loading && styles.primaryBtnTextDisabled,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryBtn,
        danger && styles.secondaryBtnDanger,
        // RD-012: solid disabled treatment (like PrimaryButton
        // RC-034), not a 45%-opacity wash. Computed contrast:
        // muted label on sand 5.05:1 (text floor 4.5:1),
        // borderStrong boundary on sand 3.09:1 (SC 1.4.11 floor 3:1).
        // Danger identity is dropped while disabled so a disabled
        // destructive action does not still read as live-red.
        disabled && styles.secondaryBtnDisabled,
        pressed && !disabled && { opacity: 0.75 },
      ]}
    >
      <Text
        style={[
          styles.secondaryBtnText,
          danger && !disabled && { color: colors.danger },
          disabled && styles.secondaryBtnTextDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  error,
  hint,
  maxLength = 500,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...props}
        // BB-018: no unbounded text input; call sites pass tighter caps.
        maxLength={maxLength}
        accessibilityLabel={label}
        // RD-012: RN has no aria-describedby/aria-invalid; the
        // programmatic association available is accessibilityHint
        // (read with the label on focus) + the polite live region
        // below announcing the error when it appears. Error wins
        // over hint, matching the visible hint/error swap.
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.placeholder}
        // RC-034: multiline fields (notes, JSON paste) need room and
        // top alignment, not a 54dp vertically-centred box.
        textAlignVertical={props.multiline ? 'top' : undefined}
        style={[
          styles.input,
          props.multiline ? styles.inputMultiline : null,
          error ? styles.inputError : null,
        ]}
      />
      {hint && !error ? <Text style={styles.hintText}>{hint}</Text> : null}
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
  error,
  hint,
}: {
  label: string;
  options: { value: T; label: string }[];
  /** Null = nothing chosen yet; no silent default (BB-039). */
  value: T | null;
  onChange: (v: T) => void;
  error?: string;
  hint?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {/* RC-010: no radiogroup role/label on this container — without
          `accessible` it is inert, and with it the radio children
          would be swallowed into one stop. Each chip label carries
          the group name ("Role: Donor") instead. */}
      <View style={styles.chipRow}>
        {options.map(opt => {
          const selected = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityLabel={`${label}: ${opt.label}`}
              // RD-012: same association as Field (hint + live region).
              accessibilityHint={error ?? hint}
              accessibilityState={{ selected }}
              onPress={() => onChange(opt.value)}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                // RC-034: pressed feedback on every tappable surface.
                pressed && styles.chipPressed,
              ]}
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
      {hint && !error ? <Text style={styles.hintText}>{hint}</Text> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.errorText}>
          {error}
        </Text>
      ) : null}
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
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Blood group ${group}`}
      style={[styles.bloodBadge, large && styles.bloodBadgeLarge]}
    >
      <Text
        style={[styles.bloodBadgeText, large && styles.bloodBadgeTextLarge]}
      >
        {group}
      </Text>
    </View>
  );
}

function urgencyStyle(
  colors: Palette,
): Record<Urgency, { bg: string; fg: string; label: string }> {
  return {
    critical: { bg: colors.primarySoft, fg: colors.primaryText, label: 'Critical' },
    urgent: { bg: colors.amberSoft, fg: colors.amber, label: 'Urgent' },
    planned: { bg: colors.slateSoft, fg: colors.slate, label: 'Planned' },
  };
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const s = urgencyStyle(colors)[urgency];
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
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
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
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      accessible
      accessibilityRole="text"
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
  const styles = useThemedStyles(makeStyles);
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
  actionDisabled,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
}) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.empty}>
      <Icon name="droplet" size={34} color={colors.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {actionLabel && onAction ? (
        <View style={styles.emptyAction}>
          <SecondaryButton
            label={actionLabel}
            onPress={onAction}
            disabled={actionDisabled}
          />
        </View>
      ) : null}
    </View>
  );
}

export function InfoBanner({ title, body }: { title: string; body: string }) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  return (
    <View style={styles.infoBanner}>
      <Icon name="shield" size={22} color={colors.primaryText} />
      <View style={layout.flex1}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoBody}>{body}</Text>
      </View>
    </View>
  );
}

/**
 * One switch target including its label (BB-034): the whole row is a
 * >=48dp pressable with switch semantics; the visual Switch is hidden
 * from accessibility so TalkBack gets a single stop.
 */
export function SwitchRow({
  label,
  title,
  body,
  value,
  disabled,
  onValueChange,
}: {
  label: string;
  title: string;
  body?: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [
        styles.switchRow,
        pressed && !disabled && styles.switchRowPressed,
        disabled && styles.switchRowDisabled,
      ]}
    >
      <View style={layout.flex1}>
        <Text style={styles.switchTitle}>{title}</Text>
        {body ? <Text style={styles.switchBody}>{body}</Text> : null}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Switch
          value={value}
          disabled={disabled}
          onValueChange={onValueChange}
          trackColor={{
            // RC-010: off-track was colors.border at 1.43:1 on white
            // (SC 1.4.11 needs 3:1); borderStrong is 3.77:1 on white,
            // 3.54:1 on paper; success is 5.33:1 / 5.00:1.
            false: colors.borderStrong,
            true: colors.success,
          }}
          thumbColor={colors.white}
        />
      </View>
    </Pressable>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  brandMark: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandPlus: {
    color: colors.primaryText,
    fontWeight: '800',
    lineHeight: undefined,
  },
  primaryBtn: {
    minHeight: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  primaryBtnDisabled: { backgroundColor: colors.sand },
  primaryBtnTextDisabled: { color: colors.muted },
  secondaryBtn: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primaryText,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  secondaryBtnDanger: { borderColor: colors.danger },
  secondaryBtnDisabled: {
    backgroundColor: colors.sand,
    borderColor: colors.borderStrong,
  },
  secondaryBtnTextDisabled: { color: colors.muted },
  secondaryBtnText: {
    color: colors.primaryText,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  fieldWrap: { marginBottom: spacing.md },
  fieldLabel: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  input: {
    minHeight: 54,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.lg,
    color: colors.ink,
  },
  inputError: { borderColor: colors.danger },
  inputMultiline: { minHeight: 96, paddingTop: spacing.sm },
  hintText: {
    color: colors.muted,
    fontSize: fontSize.md,
    marginTop: spacing.xs,
  },
  errorText: {
    color: colors.danger,
    fontSize: fontSize.md,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryText,
  },
  chipPressed: { opacity: 0.75 },
  chipText: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  chipTextSelected: { color: colors.white },
  bloodBadge: {
    minWidth: 52,
    minHeight: 52,
    borderRadius: radius.badge,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  bloodBadgeLarge: { minWidth: 72, minHeight: 72, borderRadius: radius.lg },
  bloodBadgeText: {
    color: colors.white,
    fontSize: fontSize.xl,
    fontWeight: '800',
  },
  bloodBadgeTextLarge: { fontSize: fontSize.displaySm },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: fontSize.sm, fontWeight: '800' },
  scorePill: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.badge,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    minWidth: 64,
  },
  scoreValue: {
    fontVariant: ['tabular-nums'],
    fontSize: fontSize.score,
    fontWeight: '800',
    color: colors.primaryText,
    lineHeight: 24,
  },
  scoreCaption: {
    fontSize: fontSize.xs,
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
  emptyAction: { marginTop: spacing.md, alignSelf: 'stretch' },
  emptyTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.ink,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  emptyBody: {
    ...type.small,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.xxs,
  },
  infoBanner: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderLeftWidth: 4,
    borderLeftColor: colors.primaryText,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginVertical: spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
  switchRowPressed: { opacity: 0.75 },
  switchRowDisabled: { opacity: 0.55 },
  switchTitle: {
    fontSize: fontSize.rowTitle,
    fontWeight: '800',
    color: colors.ink,
  },
  switchBody: { ...type.small, color: colors.muted, marginTop: spacing.xxs },
  infoTitle: { fontSize: fontSize.base, fontWeight: '800', color: colors.ink },
  infoBody: { ...type.small, color: colors.ink, marginTop: spacing.xxs },
  });
}
