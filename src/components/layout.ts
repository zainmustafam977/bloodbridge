import { StyleSheet } from 'react-native';
import { spacing, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';

/**
 * Shared layout primitives (BB-032/BB-036): one home for the spacing and
 * background combinations screens used to inline, so the token system in
 * theme.ts is what actually renders. Component-specific styles stay in
 * each component's own StyleSheet. Themed since RD-013: paper/
 * primaryDarkBg follow the system palette via useLayout().
 */
function makeLayout(colors: Palette) {
  return StyleSheet.create({
    flex1: { flex: 1 },
    paper: { backgroundColor: colors.paper },
    primaryDarkBg: { backgroundColor: colors.primaryDark },
    /** Vertical button/action stack under a form or card. */
    actionStack: { gap: spacing.sm, marginTop: spacing.lg },
    spacer12: { height: spacing.sm },
    marginTopSm: { marginTop: spacing.sm },
    marginTopMd: { marginTop: spacing.md },
    marginTopLg: { marginTop: spacing.lg },
    marginBottomMd: { marginBottom: spacing.md },
    paddingHorizontalLg: { paddingHorizontal: spacing.lg },
    /** Padded body of a rail card (request card). */
    railCardBody: { flex: 1, padding: spacing.md },
  });
}

export function useLayout() {
  return useThemedStyles(makeLayout);
}
