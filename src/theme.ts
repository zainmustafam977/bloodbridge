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
export const colors = {
  primary: '#8C1220',
  primaryDark: '#5E0A15',
  primarySoft: '#F9E8EA',
  ink: '#26191C',
  muted: '#6F5D61',
  paper: '#FBF7F3',
  surface: '#FFFFFF',
  sand: '#F1E7DE',
  border: '#E4D5CE',
  success: '#1E7A4C',
  successSoft: '#E4F2EA',
  amber: '#9A6206',
  amberSoft: '#FBF0DA',
  slate: '#47536B',
  slateSoft: '#E8EBF1',
  danger: '#B3261E',
  white: '#FFFFFF',
};

export const spacing = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };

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
