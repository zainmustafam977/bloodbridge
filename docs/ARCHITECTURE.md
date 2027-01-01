# BloodBridge Architecture

## Classification

Single-codebase Android-first mobile MVP, local-first, no backend.
Canonical source: polished proposal PDF (weights 35/30/15/12/8, B+ demo,
O- preservation, 90-day configurable cooldown, medical disclaimer).

## Layers (dependency direction: screens → state → domain)

| Layer | Files | Responsibility |
|---|---|---|
| Domain (pure, no React) | `src/domain/types.ts`, `matching.ts`, `lifecycle.ts`, `seed.ts` | Compatibility chart, eligibility/cooldown, weighted score + ranking + radius escalation, contact-reveal rule, unit counting/status derivation, input validation, seeded demo data |
| State | `src/state/AppContext.tsx` | Context + reducer store, AsyncStorage persistence/hydration, expiry sweep on load, simulated notifications, all mutations (create/respond/arrive/donate/cancel/reset) |
| Presentation | `App.tsx`, `src/screens/*`, `src/components/*`, `src/theme.ts` | Navigation (bottom tabs + native stack), screens, reusable components, design tokens |
| Native | `android/`, `ios/` | React Native CLI template projects (Android-first; iOS kept from template, not a deliverable) |

Rules kept: domain never imports React or storage; screens never compute
scores themselves; phone numbers are gated by the domain predicate
`canRevealContact(response)`, so a UI change cannot accidentally leak them
pre-acceptance; passwords exist only in form state and are never persisted.

## Key decisions

1. **React Native CLI + TypeScript** (proposal requirement), not Expo —
   native `android/` project included for the course deliverable.
2. **Context + reducer** instead of Zustand/Redux: one store, no extra
   dependency, reducer transitions are auditable for the viva.
3. **AsyncStorage** local-first persistence; state is versioned by key
   (`bloodbridge-state-v1`) and corrupt data falls back to a fresh seed.
4. **Seeded distances** instead of GPS/maps (proposal MVP scope); the
   matching engine takes `distanceKm` as data, so GPS can replace the seed
   without touching scoring.
5. **Simulated donor responses** in-app (accept/decline/arrive/donate) so a
   single phone can demonstrate both roles; labelled as simulation in UI.
6. **Configurable cooldown** (default 90 days): guidance varies by
   authority, so the app does not hard-code a medical rule; hospital
   screening remains final.
7. **No icon font dependency**: small inline SVG stroke icons
   (`react-native-svg`) avoid native font-linking risk on the student's
   Windows setup.

Rejected: backend/Firebase (out of semester scope, would make the demo
depend on network/accounts); microservices/Kubernetes (absurd at this
scale); storing any credential (demo auth must not teach bad practice).

## Design record (impeccable_design two-pass)

Pass 1 plan: emergency-operate surface — deep-red masthead from the
proposal cover, one dominant "I need blood" action, KPI strip, donor
ledger rows (blood badge + score pill + explanation), request cards with
an urgency rail and unit progress, score-breakdown bars for the top match.
Anti-slop critique removed: identical rounded cards everywhere, gradients,
emoji icons, rainbow status colours, centred-everything layout.
Tokens in `src/theme.ts`: primary `#8C1220`, primaryDark `#5E0A15`, warm
paper `#FBF7F3`, semantic-only amber/green/slate, ≥52dp touch targets,
accessibility roles/labels on interactive elements, radio semantics on
chip groups, live-region form errors.

## Skill-utilization record

Task classification: substantial mobile application (architecture +
frontend + domain logic + security/privacy + testing).

Skills actually read and applied:

- `enterprise_engineering_orchestration` — routing, staged delivery,
  quality gates, this record.
- `architecture_layered_architecture_designer` — layer boundaries above.
- `superpowers_test_driven_development` — domain tests written first,
  watched fail (module-not-found RED), then implemented to green.
- `impeccable_design` + `frontend_design` — two-pass design, anti-slop
  critique, recorded tokens.
- `accessibility_engineering` — labels/roles, touch targets, contrast,
  error announcement (native equivalents of the web checklist).
- `security_and_hardening` — input validation at boundaries, no secrets,
  no stored passwords, privacy gating in the domain layer, fictional data.

Skipped with reasons: React best-practices skill (Next.js-oriented; only
generic component discipline used, no Next.js patterns claimed); DevOps/
AWS/database skills (no backend or deployment in MVP scope); API design
(no network API in the local-first MVP).

## Verification

- Jest: 101 domain tests (see README).
- TypeScript `--noEmit`: clean. ESLint: 0 errors.
- Metro Android production bundle: builds.
- Not verifiable in the build VM (no Java/Android SDK): Gradle build,
  APK, emulator rendering. Windows commands are in the README; emulator
  acceptance remains with the student.
