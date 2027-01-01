# BloodBridge — Design system record (BB-036)

Impeccable-design two-pass record, updated 2027-01-01. Identity is
unchanged: deep blood-red (`primaryDark` masthead/splash, `primary`
actions), warm paper, semantic colour only (critical red, urgent amber,
planned slate, success green, warm neutrals). No gradients, no emoji
icons, no rainbow status colours.

## Tokens (`src/theme.ts` — the only place values live)

- `lightColors`/`darkColors` — light identity unchanged (`colors` is
  the light alias); dark palette added RD-013, system-respecting via
  `useColorScheme` (`src/useThemeColors.ts`, no in-app toggle, live
  scheme flips re-render). `primaryText`/`successText` split
  foreground from background red/green (equal in light, lightened in
  dark). Dark contrast computed + asserted in
  `__tests__/dark-theme.test.tsx` (ink/paper 16.18, muted/paper 9.53,
  primaryText/surface 7.51, white/primary 5.80, borderStrong/sand
  4.98). Components consume `useThemeColors()`/`useThemedStyles(
  makeStyles)` (per-palette cached); navigation theme follows too.
  **No hex literals outside `theme.ts`** (grep-verified BB-036).
  Device render proof of dark mode remains RD-033 — not claimed.
- Form scrollers are keyboard-safe (RD-013): `FormScroller`
  (KeyboardAvoidingView: iOS padding / Android height + ScrollView)
  on auth/create-request/settings; Donors search FlatList wrapped in
  `KeyboardAvoider`.
- `spacing` — the exact 8-step scale (RC-009): hairline 2 / xxs 4 /
  xs 8 / sm 12 / md 16 / lg 24 / xl 32 / xxl 44 (page bottom
  padding), pinned by `__tests__/design-tokens.test.ts`. The earlier
  18 named literals are gone; do not reintroduce per-component values.
- `radius` — sm 10 / badge 14 / md 16 / lg 22 / masthead 28 / pill.
- `type` — named text styles (display/title/heading/body/small/caption/
  eyebrow); `fontSize` — numeric scale for component text. **No numeric
  `fontSize` literals outside `theme.ts`** except the BrandMark `+`,
  which scales with its `size` prop.
- Shared layout primitives in `src/components/layout.ts` (flex, paper,
  action stack, spacers, margins) instead of inline style objects;
  lint `--max-warnings 0` keeps inline styles from returning (BB-032).
- Numbers that must align (KPI values, unit stats, score, unit counter)
  use `fontVariant: ['tabular-nums']`.

## Font decision: system typeface, deliberately

No bundled font. Reasons, in order:

1. **Script coverage ahead**: Urdu/English interface is planned future
   scope; the platform font stack already renders Urdu/Arabic script
   correctly, a bundled Latin display face would not and would force a
   second font + RTL audit.
2. **Size and build risk**: a bundled font adds APK weight and native
   linking steps to a semester build that must stay clone-and-run.
3. **Legibility under stress**: this is an emergency surface; the
   platform UI font at strong weights/sizes is the most legible choice
   on low-end Android devices.

Personality is carried instead by the masthead, blood badge, score pill,
weight/size hierarchy and letter-spaced eyebrows. Revisit only if a
licensed family with Latin + Urdu coverage is chosen and subsetting is
measured against the bundle budget (`docs/PERFORMANCE.md`).

## Card treatments (varied by job, one identity)

| Surface | Treatment | Why |
|---|---|---|
| Donor row | Ledger: white, `radius.sm`, 4dp blood-red left rule | Scanning a pool; rows read as entries, not tiles |
| Request card | Rail panel: white, `radius.md`, urgency-coloured left rail, unit progress track | Status at a glance |
| Incoming card | Amber-tinted (`amberSoft`, amber border), `radius.md` | Needs an answer now |
| Notification | White; unread = `primarySoft` tint + red left rule + "Unread" text | New vs seen without colour-only signalling |
| History row | Sand tint, no border | Past records, quieter than live cards |
| KPI strip | `primarySoft` tint, no border, tabular numerals | Summary, not an action |
| Eligibility / availability | `successSoft` panel | Positive state |
| Unit panel (request detail) | `primaryDark` panel, on-dark text, tabular numerals | The one dark data surface |
| Empty state | Dashed border | Absence, not content |
| Info banner | `primarySoft` + 4dp red left rule | Guidance |

Eyebrows are reserved for screens where they carry context or honesty
labels (demo pool, simulated notifications, donor-mode simulation,
emergency/smart-matches/request tracking, urgency + patient code on
detail). Decorative eyebrows on Profile/Settings/History/Compatibility/
About were removed in BB-036.

## Verification limits

Source-level only in this environment: no rendered screenshots at
multiple widths/font scales exist yet. Owner check (RD-033):
Home, Donors, Smart matches, Request details at default and largest
font scale; confirm ledger/rail/tint treatments read as one family and
nothing clips.
