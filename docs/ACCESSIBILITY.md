# BloodBridge — Accessibility record (BB-034)

Source-level pass done 2027-01-01 against the audit findings
(`docs/AUDIT-ALL-SKILLS-2027-01-01.md` §5). Automated checks live in
`__tests__/a11y.test.tsx`. **No TalkBack or device pass has been
performed yet** — that is an owner acceptance step (below), and this
document does not claim otherwise.

## Contrast (computed, WCAG relative luminance)

| Pair | Ratio | Requirement | Status |
|---|---|---|---|
| Placeholder `#6F5D61` (`colors.placeholder`) on white input | 6.15:1 | ≥ 4.5:1 | Pass (was `#A08B90`, 3.19:1) |
| Input/chip border `#9C7B82` (`colors.borderStrong`) on white | 3.77:1 | ≥ 3:1 (SC 1.4.11) | Pass (was `#E4D5CE`, 1.43:1) |
| Ink on paper, muted on paper/white, primary on white | 15.91 / 5.77 / 6.15 / 9.45 :1 | ≥ 4.5:1 | Pass (audit-computed) |
| Amber badge text `#8A5805` (`colors.amber`) on `amberSoft` / white / paper | 5.34 / 6.04 / 5.66 :1 | ≥ 4.5:1 | Pass with margin (RB-028; was `#9A6206` at 4.51:1 on `amberSoft`) — do not lighten |
| Success badge text on soft fill | 4.61 :1 | ≥ 4.5:1 | Pass, narrow margin — do not lighten |
| Dark palette (RD-013): ink/paper, muted/paper, primaryText/surface, white/primary, borderStrong/sand | 16.18 / 9.53 / 7.51 / 5.80 / 4.98 :1 | ≥ 4.5:1 text, ≥ 3:1 non-text | Pass (computed + asserted in `__tests__/dark-theme.test.tsx`; device render RD-033) |
| Switch off-track (`borderStrong`) on white / paper; on-track (`success`) | 3.77 / 3.54 :1; 5.33 / 5.00 :1 | ≥ 3:1 non-text (SC 1.4.11) | Pass (RC-010; was `colors.border` at 1.43:1 on white) |

Decorative card borders keep the softer `colors.border`; only boundaries
that identify a control (inputs, chips) use `borderStrong`.

## Touch targets (≥ 48dp)

Primary 54, secondary 52, chips 48, inputs 54, bell 52×52, switch rows
≥ 48 (whole row, label included), persistence-banner action 48 (was 44),
tap-to-call 48 (was 32dp pressable text; now a real `Pressable`,
`PressablePhone` in `src/components/cards.tsx`). Tab bar uses
`minHeight: 68` so large font scales can grow it instead of clipping.

## Labels / semantics audit

- Every `Pressable` has a role + label: buttons, chips (`radio` with
  the group name carried in each chip label — no inert `radiogroup`
  container label, RC-010), bell (with unread count), need-blood, donor and
  request cards, tap-to-call, banner action, switch rows (`switch` role,
  checked/disabled state, visual Switch hidden so there is one stop).
- Donor/request cards are single accessible buttons whose labels carry
  the visible facts (group, area/city, distance, availability, eligibility,
  score / units, hospital, needed-by, status, donated/accepted counts).
  Card footers (call/accept/decline) sit **outside** the card button so
  nested actions stay reachable as their own stops.
- Score-breakdown bars are `progressbar`s with min/max/now values.
- Unread notifications say "Unread" in text, not colour alone.
- Form errors are polite live regions, associated with their field
  via `accessibilityHint` (RN has no aria-describedby; RD-012);
  field labels are visible text and the input's accessibility label.
  SecondaryButton disabled state is a solid treatment with computed
  contrast (RD-012), not an opacity wash.
- Headings carry the `header` role (screen titles, section titles,
  masthead greeting, auth/donor titles). Font scaling is never disabled.

## Owner acceptance — TalkBack + large-font check (not yet done)

On the emulator/device (owner-side, alongside RD-033):
Dark mode (RD-013) is source/test-verified only; include a dark-scheme pass below.

1. Settings → Accessibility → TalkBack on. Swipe through: Welcome →
   Sign in → Home. Confirm order is logical, the availability switch is
   one stop announcing checked/unchecked, and the bell announces the
   unread count.
2. Donors tab: each donor card is one stop announcing group, area,
   distance, availability, eligibility. Open one; score bars announce
   "Compatibility: 35 of 35" etc.
3. Create request → Smart matches → open a donor → accept in Incoming →
   Request details: the call button is its own stop, easy to hit, and
   announces "Call <name> on <number>".
4. Notifications: unread items announce "Unread".
5. Turn TalkBack off; set system font size to Largest and re-check Home,
   Donors, Request details and the tab bar for clipped/overlapping text.
6. Record date, device/emulator and result here; only then is BB-034's
   manual half verified.
