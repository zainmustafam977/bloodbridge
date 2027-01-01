/**
 * BloodBridge design system (impeccable_design two-pass record).
 * Pass 1 plan: emergency-operate surface. Deep-red masthead (proposal cover
 * identity), warm paper background, one primary action per screen, donor rows
 * as ledger entries with blood badge + score, request cards with an urgency
 * rail, KPI strip on Home. Anti-slop critique removed: identical rounded
 * cards everywhere, gradients, emoji icons, rainbow status colours.
 * Semantic colour only: critical red, urgent amber, planned slate,
 * success green, muted warm neutrals elsewhere.
 */
/**
 * Light palette — the recorded identity, unchanged (RD-013).
 * `primaryText`/`successText` split foreground from background use:
 * in light they equal primary/success; in dark the background reds/
 * greens that carry white text are too dark to read as text on a
 * dark surface, so foreground tokens lighten independently.
 */
export const lightColors = {
  primaryText: '#8C1220',
  successText: '#1E7A4C',
  primary: '#8C1220',
  primaryDark: '#5E0A15',
  primarySoft: '#F9E8EA',
  ink: '#26191C',
  muted: '#6F5D61',
  paper: '#FBF7F3',
  surface: '#FFFFFF',
  sand: '#F1E7DE',
  border: '#E4D5CE',
  /** Input/chip boundary: 3.77:1 on white (WCAG SC 1.4.11 needs 3:1). */
  borderStrong: '#9C7B82',
  /** Placeholder text: 6.15:1 on white (needs 4.5:1); same value as muted. */
  placeholder: '#6F5D61',
  /** Text on primaryDark masthead/splash. */
  onDark: '#F3C6CC',
  onDarkMuted: '#F7E3E6',
  onDarkFaint: '#E9B9C0',
  success: '#1E7A4C',
  successSoft: '#E4F2EA',
  /** Urgent amber text: 5.34:1 on amberSoft, 6.04:1 on white (RB-028; was #9A6206 at 4.51:1). */
  amber: '#8A5805',
  amberSoft: '#FBF0DA',
  slate: '#47536B',
  slateSoft: '#E8EBF1',
  danger: '#B3261E',
  white: '#FFFFFF',
};

/** Back-compat alias: the light palette (static importers/tests). */
export const colors = lightColors;

export type Palette = typeof lightColors;

/**
 * Dark palette (RD-013): same warm identity inverted — deep-red
 * masthead retained, warm near-black paper, raised warm surface.
 * Contrast computed (asserted in __tests__/dark-theme.test.tsx):
 * ink/paper 16.18, muted/paper 9.53, muted/sand 7.41 (disabled
 * label), primaryText/surface 7.51, primaryText/primarySoft 6.71,
 * white/primary 5.80, successText/successSoft 7.52,
 * amber/amberSoft 5.91, slate/slateSoft 7.10, danger/surface 7.41,
 * borderStrong/surface 5.77, borderStrong/sand 4.98.
 * Render proof on a device remains RD-033 — not claimed here.
 */
export const darkColors: Palette = {
  primary: '#C1273B',
  primaryText: '#FF8A96',
  primaryDark: '#5E0A15',
  primarySoft: '#3A1E24',
  ink: '#F5ECEE',
  muted: '#CDB2B9',
  paper: '#171012',
  surface: '#241A1E',
  sand: '#33252A',
  border: '#4A363D',
  borderStrong: '#B08E97',
  placeholder: '#CDB2B9',
  onDark: '#F3C6CC',
  onDarkMuted: '#F7E3E6',
  onDarkFaint: '#E9B9C0',
  success: '#1E7A4C',
  successText: '#5FD69A',
  successSoft: '#173327',
  amber: '#D9A441',
  amberSoft: '#3A2E14',
  slate: '#A9B8D4',
  slateSoft: '#232B3A',
  danger: '#FF8A80',
  white: '#FFFFFF',
};

/** System scheme -> palette; unknown/null defaults to light identity. */
export function resolvePalette(
  scheme: 'light' | 'dark' | null | undefined,
): Palette {
  return scheme === 'dark' ? darkColors : lightColors;
}

/**
 * Spacing scale (RB-013; RC-009 consolidated): every padding/margin/
 * gap in the app comes from here — no per-component literals. Eight
 * steps on a 2/4/8/12/16/24/32/44 rhythm replaced the previous 18
 * named literals (micro/inset/snug/tight/chip/gutter/control/hero/
 * section/page folded into their nearest step, max shift 2dp).
 */
export const spacing = {
  hairline: 2,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 44,
};
export const radius = {
  sm: 10,
  badge: 14,
  md: 16,
  lg: 22,
  masthead: 28,
  pill: 999,
};

export const type = {
  display: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 24, fontWeight: '800' as const, letterSpacing: -0.3 },
  heading: { fontSize: 18, fontWeight: '700' as const },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12.5, lineHeight: 17 },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700' as const,
    letterSpacing: 1.6,
    textTransform: 'uppercase' as const,
  },
};

/**
 * Numeric type scale (BB-036): every fontSize in the app comes from here
 * or from the named `type` styles above — no per-component literals.
 * Font decision: system typeface, deliberately (see docs/DESIGN-SYSTEM.md).
 */
export const fontSize = {
  xs: 12,
  sm: 13,
  counter: 13.5,
  md: 14,
  base: 15,
  lg: 16,
  rowTitle: 16.5,
  xl: 17,
  xxl: 18,
  phone: 19,
  displaySm: 20,
  needTitle: 21,
  score: 22,
  masthead: 23,
  kpi: 26,
  stat: 30,
  splash: 44,
  welcome: 46,
};
