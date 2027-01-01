import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';
import type { PersistenceError } from '../state/AppContext';

/**
 * Visible persistence-failure banner (BB-007): a failed AsyncStorage save
 * or a refused saved payload must never be silent. Rendered above the
 * navigator in App.tsx whenever AppApi.persistenceError is set; the
 * action retries the save (or, after a refused load, explicitly saves
 * the fresh demo state the user is looking at).
 */
export function PersistenceBanner({
  error,
  onRetry,
}: {
  error: PersistenceError | null;
  onRetry: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  if (!error) {
    return null;
  }
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={styles.banner}
    >
      <Text style={styles.message}>{error.message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={error.actionLabel}
        onPress={onRetry}
        style={({ pressed }) => [
          styles.action,
          pressed && styles.actionPressed,
        ]}
      >
        <Text style={styles.actionText}>{error.actionLabel}</Text>
      </Pressable>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  banner: {
    backgroundColor: colors.amberSoft,
    borderBottomColor: colors.amber,
    borderBottomWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  message: {
    flex: 1,
    color: colors.ink,
    fontSize: fontSize.md,
    lineHeight: 20,
    fontWeight: '600',
  },
  action: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.amber,
    backgroundColor: colors.surface,
  },
  actionPressed: {
    opacity: 0.75,
  },
  actionText: {
    color: colors.amber,
    fontSize: fontSize.md,
    fontWeight: '800',
  },
  });
}
