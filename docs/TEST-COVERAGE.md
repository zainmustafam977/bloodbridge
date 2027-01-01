# BloodBridge — Test Coverage Note

Recorded 2027-01-01 (BB-028); frozen 2027-01-01 (RD-029, round-4
final packet). Counts below are from actual runs on that date
(incl. the RD-001 5-consecutive-run proof: cold-cache run plus four
warm runs, all 348/348, 34/34 suites, exit 0 — exact times in the
tracking log). After any later change, the live counts are the
packet verification log in `docs/FIX-TRACKING-4-2027-01-01.md` —
rerun before quoting them elsewhere.

## Current state (freeze)
- `npm test`: **348/348 tests pass, 34 suites**, typecheck clean,
  lint clean (`--max-warnings 0`), production Android JS bundle
  builds (size/budgets in `docs/PERFORMANCE.md`).
- Honest composition note: 72 of the tests are generated
  compatibility cases (64 donor→patient combinations + 8 chart
  checks in `__tests__/matching.test.ts`). That is exhaustive chart
  coverage, but the headline count is not that many distinct
  behaviours.

## Suites (all 34)
| Suite | Covers |
|---|---|
| `matching.test.ts` | Compatibility chart, hard filters, weights 35/30/15/12/8, O- preservation, 98/75/72, radius escalation, cooldown |
| `lifecycle.test.ts` | Contact reveal (incl. hide on closure), unit counting, status derivation, validation incl. donor phone |
| `reducer.test.ts` | Guarded/idempotent transitions, ownership, current-user donor sync, sign-out/delete data, reducer purity (injected time/ids) |
| `persistence.test.ts` + `persistence-provider.test.tsx` | Envelope/schemaVersion, full-shape + semantic validation, caps, safe refuse, save-failure banner + retry |
| `persistence-migration.test.ts` | Stepwise schema migration chain (0→1), future/missing-step refusal (RC-030) |
| `logger.test.ts` + `logging-wiring.test.tsx` + `logger-diagnostics.test.ts` | Ring buffer, PII key-drop/value scrubbing, wired events, local counters/metrics, buffer cleared on sign-out/delete, clear rotates session id + resets seq (RD-005) |
| `error-boundary.test.tsx` | Recovery screen, try again, reset demo, failed reset, provider-queued reset ordering vs in-flight save (RD-004) |
| `buttons.test.tsx`, `field-maxlength.test.tsx` | Disabled/loading semantics, input caps |
| `demo-mode.test.ts`, `demo-mode-gate.test.tsx` | DEMO_MODE flag/label, simulated-auth entry-point gate (not whole-app fail-closed — see `docs/SECURITY-CONTEXT.md` I-2), non-demo hydrate purge |
| `sign-out-isolation.test.tsx` | Shared-device data clearing, delete-my-data, in-flight save ordering |
| `seed.test.ts` | 19 donors, all 8 groups, fictional unique phones, relative dates |
| `a11y.test.tsx` | Contrast computed, 48dp tap-to-call, chip radio semantics, card labels, progressbar, switch row + track contrast, no inert labels |
| `perf-structure.test.tsx` | DonorRow/RequestCard/MatchRow etc. are React.memo components; virtualised lists |
| `selectors.test.ts` | Slice-selector re-render isolation (RC-011) |
| `context-split.test.tsx` | Provider/API surface after the RC-007 extraction |
| `screens.test.tsx` | Screen rendering: Welcome/demo labelling, auth forms, Home, Donors (no phones, search filter), Donor details (phone protected), Create-request validation, Smart Matches ranking, Requests/Incoming/History/Profile/Notifications, Settings/About/Compatibility |
| `data-export.test.ts`, `export-minimisation.test.ts` | Labelled/versioned/checksummed export, seeded-phone redaction, validates via parsePersistedState, no password |
| `data-import.test.ts`, `export-import-guard.test.tsx`, `checksum.test.ts` | Import validation/caps/checksum/legacy labelling, signed-out export/import refusal, SHA-256 vectors, undo snapshot bound to importing user (RD-002), deep-nesting refusal (RD-003) |
| `api-semantics.test.tsx`, `api-validation.test.tsx` | Discriminated `ApiResult` refusal semantics, mutator input validation |
| `commitment-expiry.test.ts` | Cross-request double-commitment guard, expiry sweep, needed-by format |
| `form-branching.test.ts` | Role branching, explicit blood group/availability/last-donation |
| `design-tokens.test.ts` | Exact 8-step spacing scale and token counts (RC-009) |
| `dark-theme.test.tsx` | Light identity pinned, dark palette keys/contrast computed, system-scheme resolution, dark render, keyboard-avoidance structure (RD-013; device render proof RD-033) |
| `secondary-disabled-field-error.test.tsx` | Solid disabled treatment + computed contrast, field/chip error associated via accessibility hint (RD-012) |
| `request-form-defaults.test.tsx` | No consequential pre-filled defaults; explicit choices required (RD-014) |

## Coverage percentage — read carefully
No coverage percentage is quoted at this freeze: it was not
re-measured here, and an earlier figure must not be carried forward
as current. `jest.config.js` does set `collectCoverageFrom`
(`src/**/*.{ts,tsx}` + `App.tsx`, excluding `.d.ts`, RB-025), so a
coverage run would count untested files at 0% rather than hiding
them — but no coverage threshold/ratchet is enforced in CI yet;
adding one is future work, not done here.

## Known untested areas
Full navigation-container/device flows (screen rendering is tested;
on-device navigation is not), TalkBack/accessibility behaviour on
device, large-font layout, performance timings (cold start, scroll
at scale — budgets/targets in `docs/PERFORMANCE.md`), native Android
build/emulator rendering in this environment (owner acceptance
RD-033), minified release build smoke test (RD-018 enforced
signing gate, source-verified only), CI itself (never run on
GitHub; inert until the approved push, RD-031), and `npm audit`
advisories (registry policy blocked it locally, 403; the CI
`--audit-level=high` gate RD-015 is the first real result).
