# BloodBridge Architecture

## Classification

Single-codebase Android-first mobile MVP, local-first, no backend.
Canonical source: polished proposal PDF (weights 35/30/15/12/8, B+ demo,
O- preservation, 90-day configurable cooldown, medical disclaimer).

## Layers (dependency direction: screens → state → domain)

Refreshed 2027-01-01 (RB-003; state row updated RC-019 after the
RC-007 extraction). Line counts are deliberately not quoted — they
drift; the tree is the source.

| Layer | Files | Responsibility |
|---|---|---|
| Domain (pure, no React) | `src/domain/types.ts`, `matching.ts`, `lifecycle.ts`, `seed.ts` | Compatibility chart, eligibility/cooldown, weighted score + ranking + radius escalation, contact-reveal rule, unit counting/status derivation, input validation, seeded demo data |
| State | `src/state/AppContext.tsx` (provider + assembly) with extracted `reducer.ts`, `authActions.ts`, `requestActions.ts`, `profileActions.ts`, `apiTypes.ts`, `guards.ts`, `dispatch.ts`, `ids.ts`, `selectors.ts`, `checksum.ts`, and the persistence modules behind the `persistence.ts` barrel — `persistenceTypes.ts`, `fieldValidation.ts`, `stateValidation.ts`, `persistedEnvelope.ts`, `exportFormat.ts` (RC-007; split RD-010) | Context + reducer store with guarded, pure transitions; slice selectors (`useAppSelector`, RC-011); discriminated `ApiResult<T>` mutators (RC-002); provider effects (hydration, debounced save, expiry sweep), export/import API; persistence envelope + shape/semantic validation + caps + migration + export/import parsing (pure) |
| Config | `src/config.ts` | `DEMO_MODE` flag + persistent demo label (entry-point gate, see decision 8) |
| Observability | `src/observability/logger.ts` | Only console site; capped 100-entry in-memory ring buffer + local counters/metrics (RC-028, volatile by decision); key-drop + pattern-redaction scrubber (limits in THREAT-MODEL) |
| Navigation / composition root | `App.tsx`, `src/navigation/types.ts` | Bottom tabs + native stack wiring, typed route params, demo strip + persistence banner + error boundary shell; owns the `resetHandlerRef` seam to the provider (RD-004/RD-008, see runtime sequence 5 and integration table) — the only place outside `src/state` that touches AsyncStorage, and only in the no-provider fallback |
| Presentation | `src/screens/*`, `src/components/*`, `src/theme.ts` | Screens, reusable components (incl. `ErrorBoundary`, `PersistenceBanner`), design tokens |
| Native | `android/`, `ios/` | React Native CLI template projects (Android-first; iOS kept from template, not a deliverable) |

Dependency rule as actually kept: domain imports no React, storage,
navigation or logger; persistence imports only domain types;
AppContext is the composition point (domain + persistence + config +
logger + AsyncStorage); screens/components subscribe to state slices
via `useAppSelector` and call `useAppActions()` for mutations
(RC-011; layering lint-enforced since RC-008) and may import domain predicates/constants for display
(e.g. `canRevealContact`) — Smart Matches gets its preview ranking
from `selectRankedMatches` in the state layer (re-exported through
the public `AppContext` surface; screens never import state
internals or call `rankDonors` directly — lint-enforced, RC-008),
and the request-creation ranking that notifies donors runs inside
`createRequest` in the state layer. Scoring itself lives only in
the pure domain layer. Phone numbers are
display-gated by the domain predicate
`canRevealContact(response, request)`. Honest limit (BB-014):
that gate is enforced in app logic only — every donor phone is
client-resident in seed/state, so it is **not** a data boundary and a
modified client could read all numbers. It is safe here only because
the seeded numbers are fictional. Production requirement: the server must
withhold phone numbers and return one only to the requester after that
donor accepts that request (and stop returning it when the request
closes). Passwords exist only in form state and are never persisted.

## Key decisions

1. **React Native CLI + TypeScript** (proposal requirement), not Expo —
   native `android/` project included for the course deliverable.
2. **Context + reducer** instead of Zustand/Redux: one store, no extra
   dependency, reducer transitions are auditable for the viva.
3. **AsyncStorage** local-first persistence; state is versioned by key
   (`bloodbridge-state-v1`, schemaVersion envelope inside) and corrupt
   data is refused safely. Consequence, stated honestly (BB-015): the
   payload is **plaintext** JSON in the app sandbox (`allowBackup=false`
   mitigates backup extraction; rooted/forensic/shared-device access
   can still read it), so only demo details should be entered.
   Mitigations in the demo: sign-out isolation and Delete my data erase
   entered data from the device. Production requirement: encrypted,
   Keystore/Keychain-backed storage or server-side storage with access
   control — no home-grown/fake encryption.
4. **Seeded distances** instead of GPS/maps (proposal MVP scope); the
   matching engine takes `distanceKm` as data, so GPS can replace the seed
   without touching scoring.
5. **Simulated donor responses** in-app (accept/decline/arrive/donate) so a
   single phone can demonstrate both roles; labelled as simulation in UI.
   Consequence: the contact-reveal rule can only be demonstrated as an
   app-logic gate, not proven end-to-end (see privacy limit above).
6. **Configurable cooldown** (default 90 days): guidance varies by
   authority, so the app does not hard-code a medical rule; hospital
   screening remains final.
7. **No icon font dependency**: small inline SVG stroke icons
   (`react-native-svg`) avoid native font-linking risk on the student's
   Windows setup.

Rejected: backend/Firebase (out of semester scope, would make the demo
depend on network/accounts); microservices/Kubernetes (absurd at this
scale); storing any credential (demo auth must not teach bad practice).

8. **Explicit `DEMO_MODE` gate** (`src/config.ts`, BB-017): simulated
   auth, seeded fictional donors and simulated responses exist only
   under this flag, labelled by a persistent demo strip on every
   screen. With the flag off, the simulated sign-in/sign-up/demo
   entry points refuse to create a session (logged
   `auth_blocked_non_demo`). Beyond the entry points, the evidenced
   guards are: a persisted session is not restored and personal
   collections are purged on hydrate when the flag is off, and mutating API calls require a signed-in user with typed refusals
   (RC-001/RC-002; `signOut`/`deleteMyData` deliberately excepted so
   erasure works signed-out — `docs/SECURITY-CONTEXT.md` I-2). That is still not a production guarantee.
   Production requires
   real server-verified auth (OTP/OAuth + server sessions + verified
   identity); the flag alone is not a production switch.

## Design record (impeccable_design two-pass)

Pass 1 plan: emergency-operate surface — deep-red masthead from the
proposal cover, one dominant "I need blood" action, KPI strip, donor
ledger rows (blood badge + score pill + explanation), request cards with
an urgency rail and unit progress, score-breakdown bars for the top match.
Anti-slop critique removed: identical rounded cards everywhere, gradients,
emoji icons, rainbow status colours, centred-everything layout.
Tokens in `src/theme.ts`: light palette primary `#8C1220`,
primaryDark `#5E0A15`, warm paper `#FBF7F3` (identity unchanged),
plus a system-respecting dark palette (RD-013, `useColorScheme` via
`src/useThemeColors.ts`, contrast computed/asserted in tests;
device dark-render proof RD-033), semantic-only amber/green/slate,
≥52dp touch targets,
accessibility roles/labels on interactive elements, radio semantics on
chip groups, live-region form errors.

## Skill-utilization record (build-time; rounds 1–3 in UTILIZATION doc)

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

Skipped at build time with reasons: React best-practices skill
(Next.js-oriented; only generic component discipline used, no Next.js
patterns claimed); DevOps/AWS/database skills (no backend or
deployment in MVP scope); API design (no network API in the
local-first MVP). Rounds 1–3 later applied react_best_practices,
api_and_interface_design, devops_github_actions and the architecture/
security/database skills per finding — the evidenced record is
`docs/UTILIZATION-RECORD-2027-01-01.md`, not this build-time list.

## Verification

Current test/typecheck/lint counts are **not quoted here** — they
live in the packet verification log of
`docs/FIX-TRACKING-4-2027-01-01.md` (the single source, so this file
cannot drift). Bundle size and budgets: `docs/PERFORMANCE.md`.
- Owner Windows run 2027-01-01: Gradle BUILD SUCCESSFUL twice, APK
  installed/launched on Medium_Phone_API_37 emulator, Metro ready on
  8081 after port-confusion fix; Home-screen confirmation and
  screenshots still pending (RD-033). Build VM has no
  Java/Android SDK, so Gradle/APK/emulator proof is owner-side.
- CI: quality + Android `assembleDebug` jobs defined locally,
  actions SHA-pinned and SDK setup explicit (RC-013), inert until
  the approved push (blocked item in the round-3 tracking doc).

## Mandated vs free choices (BB-021, recorded 2027-01-01)

Mandated (not free to trade away): React Native CLI + TypeScript,
Android-first (proposal); canonical weights 35/30/15/12/8 and B+ demo
(ADR-0000); local-first seeded MVP with simulated notifications
(proposal scope); medical disclaimer / hospital screening final;
fictional demo data only.

Free choices (traded below): state library, persistence mechanism,
distance source, response simulation, icon approach, cooldown
configurability, demo-auth gating mechanism.

## Options and tradeoffs (BB-021)

Weighted criteria (RC-019, scored 2027-01-01). Weights sum to 100 and
reflect this programme's priorities — an offline-demonstrable viva
artefact first, production migration last because it is explicitly out
of MVP scope. Each option is scored 1 (worst) to 5 (best) per criterion;
weighted total = Σ(weight × score), maximum 500, also shown /5. Scores
are recorded judgement, not measured benchmarks, and mandated
constraints (above) trump totals: an option that violates the proposal
cannot win on points.

| # | Criterion | Weight |
|---|---|---|
| C1 | Viva demonstrability offline (one phone, no network/accounts) | 30 |
| C2 | Low implementation risk on the student's Windows setup | 25 |
| C3 | Auditability / testability of transitions and logic | 20 |
| C4 | Few dependencies | 10 |
| C5 | Production migration path | 15 |
| | **Total** | **100** |

### Option set 1 — overall shape
| Option | Gains | Losses | Verdict |
|---|---|---|---|
| A. Local-first single app, seeded data (chosen) | Offline viva demo; no accounts/cost; full lifecycle on one phone | No real multi-user proof; privacy gate is app-logic only (ADR-0005) | Chosen (ADR-0003/0004) |
| B. Backend (Node+PostgreSQL or Firebase) + real accounts | Real privacy boundary, multi-device | Network/account dependency in viva; scope beyond semester MVP | Rejected for MVP; production roadmap |
| C. Static donor-list app (no scoring) | Simplest build | Loses the proposal's core contribution (ranked, explainable matching) | Rejected |

Scored (C1×30, C2×25, C3×20, C4×10, C5×15):

| Option | C1 | C2 | C3 | C4 | C5 | Weighted /500 | /5 |
|---|---|---|---|---|---|---|---|
| A. Local-first (chosen) | 5 | 5 | 4 | 5 | 2 | 435 | 4.35 |
| B. Backend + real accounts | 2 | 2 | 3 | 2 | 5 | 265 | 2.65 |
| C. Static donor list | 3 | 5 | 2 | 5 | 1 | 320 | 3.20 |

B wins only C5 (production path) and loses the two heaviest criteria;
C is easy but deletes the proposal's core contribution, so it is
mandate-rejected regardless of its mid total.

### Option set 2 — state management
| Option | Gains | Losses | Verdict |
|---|---|---|---|
| A. Context + reducer (chosen) | Zero extra dependency; transitions auditable + unit-testable; slice selectors (RC-011) | Hand-rolled selector/store plumbing to maintain | Chosen (ADR-0002) |
| B. Zustand | Selector re-renders, small API | Extra dependency; less explicit transition audit | Rejected for MVP |
| C. Redux Toolkit | Devtools, middleware ecosystem | Most boilerplate/dependency for one store | Rejected |

Scored:

| Option | C1 | C2 | C3 | C4 | C5 | Weighted /500 | /5 |
|---|---|---|---|---|---|---|---|
| A. Context + reducer (chosen) | 4 | 5 | 5 | 5 | 3 | 440 | 4.40 |
| B. Zustand | 4 | 4 | 3 | 3 | 4 | 370 | 3.70 |
| C. Redux Toolkit | 3 | 3 | 4 | 2 | 4 | 325 | 3.25 |

Tradeoff in one line: A trades selector ergonomics (now mitigated by
RC-011 slice selectors) for zero dependency and the most auditable
transition record (C3=5); B/C buy ecosystem tooling the MVP does not use.

### Option set 3 — persistence
| Option | Gains | Losses | Verdict |
|---|---|---|---|
| A. AsyncStorage versioned JSON envelope (chosen) | Simple; full-shape validation + safe refuse (BB-008) | Plaintext, whole-blob writes, no queries | Chosen (ADR-0003) |
| B. SQLite | Queries, structured migrations | Schema/migration machinery unjustified at this scale; still needs encryption decision | Rejected |
| C. In-memory only | No storage risk | Demo state lost on restart; persistence is a course expectation | Rejected |

Scored:

| Option | C1 | C2 | C3 | C4 | C5 | Weighted /500 | /5 |
|---|---|---|---|---|---|---|---|
| A. AsyncStorage envelope (chosen) | 5 | 5 | 4 | 5 | 2 | 435 | 4.35 |
| B. SQLite | 4 | 3 | 4 | 3 | 4 | 365 | 3.65 |
| C. In-memory only | 2 | 5 | 3 | 5 | 1 | 310 | 3.10 |

A's weak C5 is the plaintext/whole-blob cost, accepted for fictional
demo data only (ADR-0003); B's query/migration strength is unused at
one aggregate document.

### Option set 4 — distance and donor response
| Option | Gains | Losses | Verdict |
|---|---|---|---|
| A. Seeded distanceKm + simulated responses (chosen) | Deterministic demo (98/75/72); engine takes distance as data | Real-world matching quality unvalidatable | Chosen (ADR-0004) |
| B. Live GPS + simulated responses | Real distance input | Permissions/API keys; still no real donors | Deferred to production |
| C. Live GPS + real second device/backend | End-to-end proof | Requires Option 1B; breaks offline demo | Production only |

Scored:

| Option | C1 | C2 | C3 | C4 | C5 | Weighted /500 | /5 |
|---|---|---|---|---|---|---|---|
| A. Seeded + simulated (chosen) | 5 | 5 | 5 | 5 | 3 | 470 | 4.70 |
| B. Live GPS + simulated | 3 | 3 | 3 | 3 | 4 | 315 | 3.15 |
| C. Live GPS + real backend | 1 | 1 | 2 | 1 | 5 | 180 | 1.80 |

A is the only option that keeps the demo deterministic (98/75/72);
C scores 5 on production path and near-zero on everything the viva
actually weights.

Sensitivity: if the instructor requires a real multi-device
demonstration, Option 1B becomes mandatory and ADR-0003/0004/0005
must be superseded (server-side contact withholding, real auth).
If only the demo audience changes (same scope), no decision flips.

## Deployment view (BB-025; environment table RC-022, 2027-01-01)

```text
Student Windows 11 laptop
  Node >=22.11 / npm ── Metro bundler on port 8081 (dev only)
  JDK 17 + Android SDK 37 ── Gradle 9.4.1 ── debug APK (debug-signed)
  Android emulator (Medium_Phone_API_37) / physical phone (USB debug)
        │
        ▼
Single Android app process (com.bloodbridge)
  React Native JS bundle + native template shell
  AsyncStorage (app sandbox, allowBackup=false, plaintext JSON)
  No backend, no cloud, no push service, no analytics/crash backend
GitHub repo (public): source + docs; 12 binaries missing (issue I-01
in docs/RISKS.md), CI workflow present but inert until approved push.
Delivered zip: rebuilt from the local tree incl. binaries at the
round-4 freeze (RD-030); SHA-256/file count/size recorded in
`docs/FIX-TRACKING-4-2027-01-01.md`.
```

Release deployment does not exist yet: release packaging **fails**
in `android/app/build.gradle` unless real signing is injected from
outside the repo or the explicit debug-signed acknowledgement is
passed for a local smoke test (RD-018 enforced gate, source-verified
only — no Gradle run in the build VM; README release gate). A
debug-signed artifact must never be distributed. iOS is
template-only, never built/verified.

### Environment table (RC-022)

| Environment | Runtime / toolchain | SDK levels | Ports / network | Purpose + honest status |
|---|---|---|---|---|
| Student Windows 11 laptop (dev + acceptance) | Node ≥ 22.11 (`package.json` engines), npm, JDK 17, Android SDK, Gradle wrapper 9.4.1 (`distributionSha256Sum` pinned in wrapper properties) | compileSdk 37, targetSdk 37, minSdk 24, buildTools 37.0.0, NDK 28.2.13676358, Kotlin 2.3.21 (`android/build.gradle`) | Metro dev server **8081** (exactly one; 8082 confusion recorded, RUNBOOK §1); debug overlay adds INTERNET for Metro; release manifest has no INTERNET | Only environment that can build/install/run the APK. Gradle BUILD SUCCESSFUL twice + emulator launch recorded; Home/screenshot/TalkBack acceptance still owner-pending (RD-033) |
| Android emulator / phone | Medium_Phone_API_37 emulator recorded; physical phone via USB debug possible | API 37 image recorded; minSdk 24 floor | App itself: no network calls, no listening ports, `tel:` intent only | Demo runtime; airplane-mode full-flow run is owner acceptance, not yet recorded |
| Build VM (this workspace) | Node 24.22.1 observed 2027-01-01, npm; **no Java, no Android SDK** | n/a | No app ports; Metro bundle builds headlessly (`npm run bundle:android`) | JS/TS/tests/lint/bundle verification only. Gradle/APK/emulator proof is impossible here and is never claimed from here |
| GitHub Actions CI (`.github/workflows/ci.yml`, inert until approved push) | `ubuntu-24.04` (runner image pinned deliberately, RD-019 — bump deliberately before image retirement, never drift back to `ubuntu-latest`), Node 22, JDK 17 temurin (android job), explicit `setup-android` + `sdkmanager` packages (RC-013) | `platforms;android-37`, `build-tools;37.0.0`, `ndk;28.2.13676358` — exactly matching `android/build.gradle` | No services/ports; `permissions: contents: read`; triggers push/PR to `main` | Two jobs: quality (install-script-gate assert RD-016, npm ci, non-blocking full `npm audit` report + blocking `npm audit --audit-level=high` gate RD-015, typecheck, test, lint, bundle-size budget assertion ≤3,355,443 B RD-015) and android (`assembleDebug`). Local `npm audit` remains registry-403-blocked, so the CI audit gate is the first real result after push. All actions SHA-pinned, verified 2027-01-01 against official repos (checkout v4.4.0, setup-node v4.4.0, setup-java v4.9.1, setup-android v4.0.4; SHAs in the workflow). Never yet run on GitHub; android job honestly red on a clone missing the 12 binaries |
| Production | — | — | — | Does not exist. No backend, hosting, signing, store listing or SLO; production targets in § Availability are design targets only |

Version-source rule: `android/build.gradle` is the source for SDK/NDK/
Kotlin versions; the CI `sdkmanager` line and this table must change
in the same commit as it (also stated in the workflow header).

## Runtime view (BB-025; refreshed RB-018, error-boundary reset sequence added RD-008, 2027-01-01)

Launch → splash until hydrated → hydrate AsyncStorage (validate
envelope, shape + semantic checks; safe-refuse corrupt/future
payloads) → expiry sweep for stale requests → navigation (tabs +
stack) under ErrorBoundary, demo strip and persistence banner.
Mutations flow screen → `useAppActions()` action → guarded reducer → state
→ debounced (250 ms) AsyncStorage save (failure → banner + retry)
and logger events (counts/statuses/error-names by caller discipline;
scrubber limits in THREAT-MODEL). Expiry also sweeps on foreground
and every 60 s while open. Matching is synchronous pure computation
in `src/domain/`; simulated donor responses are in-app actions, not
network events. Sign-out/delete-my-data clear entered data (below).

### Request/response state transitions (reducer-guarded, idempotent)

| From | Action | Guard | To / effect |
|---|---|---|---|
| — | CREATE_REQUEST | new id; requester matches signed-in user if any; committed donors filtered | request `searching`, responses `pending`, notification |
| searching/accepted | ADD_RESPONSES | request open; no duplicate (request, donor); not committed elsewhere | more `pending` responses |
| pending | RESPOND accept | request open; response pending; donor exists, not committed elsewhere; accepted units < unitsNeeded | `accepted` (phone revealable to requester while open), request re-derived |
| pending | RESPOND decline | request open; response pending | `declined`, donor responseTotal +1 |
| accepted | MARK_ARRIVED | request open; response accepted | `arrived` |
| arrived | MARK_DONATED | request open; response arrived | `donated`; donor totals/cooldown date updated; donation record; if units fulfilled → request `fulfilled`, remaining pendings `closed` (phone hidden again) |
| searching/accepted | CANCEL_REQUEST | request open; caller is requester | request `cancelled`, pendings `closed` |
| searching/accepted past requiredBy | EXPIRE_REQUESTS / hydrate sweep | needed-by passed | request `expired`, pendings `closed` |
| any | illegal/repeated action | guard fails | no-op, same state reference |

Request status is re-derived from responses (`deriveRequestStatus`)
after respond/arrive/donate; accepted/arrived rows on a closed
request remain as history (phone hidden by the reveal predicate,
which requires an open request).

### Key runtime sequences

1. **Request lifecycle:** Create (validate input → rank eligible
   donors, committed excluded → notify top 5, or 10 if critical) →
   donor accept/decline (simulated in Incoming) → phone visible on
   request detail only for accepted donors → arrive → donate →
   fulfilled when donated units reach unitsNeeded, pendings closed,
   phone hidden. Widen search re-ranks at a larger radius excluding
   declined/committed/already-notified donors.
2. **Hydrate:** read key → `parsePersistedState` (envelope, shape +
   semantic validation, legacy bare-state migration) → ok: HYDRATE
   (expiry sweep, pendings on terminal requests closed, current-user
   donor re-synced) → refused/failed: fresh seed shown, autosave
   blocked, banner offers explicit replace; stored payload untouched
   until then.
3. **Sign-out purge:** SIGN_OUT → fresh seed state (cooldown kept) →
   purge flushes immediately (debounce cancelled) through a single
   ordered write queue, so an in-flight save cannot resurrect the
   personal payload (RB-006). Delete-my-data: suppress autosave →
   fresh seed → remove storage key (queued behind any in-flight
   save) → autosave stays suppressed until next sign-in.
4. **Export/import:** Settings export (signed-in only) →
   confirmation → Share sheet JSON (seeded phones redacted, SHA-256
   checksum). Import: paste JSON → `parseExport` (caps, checksum
   verified or legacy-labelled, same validation as hydration) →
   rejected whole with field-path issues, or pre-restore snapshot +
   HYDRATE replace + autosave, with single-use Undo (RC-001/005/006).
5. **Error-boundary reset (RD-004):** render crash → `ErrorBoundary`
   (outside the provider, so it survives provider-tree failure) →
   "Reset demo data" → `App.handleResetDemo`. Normal path: the
   provider has registered `resetForErrorBoundary` into App's
   `resetHandlerRef` (registration effect in `AppContext`, cleared
   on unmount only if still its own handler), so reset runs through
   the provider: discard undo snapshot → suppress autosave → enqueue
   `AsyncStorage.removeItem(STORAGE_KEY)` on the same ordered write
   queue as autosave/delete (an in-flight save lands first, a queued
   save no-ops under suppression — no resurrection) → on success
   clear the logger buffer (session rotates, seq resets, RD-005);
   on removal failure restore the previous suppression state and
   rethrow, so the boundary keeps its recovery screen and App does
   not remount. Only after the handler resolves does App bump
   `resetKey`, remounting `SafeAreaProvider` + `AppProvider` with
   fresh seeded demo state. **No-provider fallback:** if
   `resetHandlerRef.current` is null (provider never mounted or
   already unmounted — no write queue exists to race), App removes
   `STORAGE_KEY` directly via AsyncStorage and clears the logger,
   then remounts the same way. This fallback is the single
   AsyncStorage call site outside `src/state`.

## Integration boundaries (BB-025; refreshed RB-017, App.tsx seam mapped RD-008, 2027-01-01)

| Boundary | Interface | Notes |
|---|---|---|
| Domain ↔ state | Pure functions (`rankDonors`, `canRevealContact`, validators, lifecycle derivations) | Domain imports no React/storage/logger |
| State ↔ storage | AsyncStorage key `bloodbridge-state-v1`, schemaVersion-1 envelope, via `src/state/persistence.ts` serialize/parse | The persistence integration; validated on load and import. All reads/writes go through the provider's ordered write queue in `AppContext`, with one mapped exception: App.tsx's no-provider error-boundary fallback (next row). **Storage-port decision:** no abstract port interface — `AppContext` calls AsyncStorage directly and persistence.ts owns the (pure, tested) format/validation. A port would add indirection for one adapter; the seam that matters (format + validation) is already isolated and unit-tested. Revisit if a second backend (SQLite/server sync) is ever added. |
| App.tsx ↔ provider (error-boundary reset seam, RD-004) | `resetHandlerRef` (`ErrorBoundaryResetRef` = `{ current: (() => Promise<void>) \| null }`, exported from `AppContext`) created in App via `useRef`, passed to `AppProvider` as an optional prop; provider registers `resetForErrorBoundary` in an effect and unregisters on unmount | Composition-root seam, deliberately a ref (not context — the boundary sits outside the provider and must work when the provider tree has crashed). Registered handler = queued, suppression-guarded removal + logger clear (runtime sequence 5). Null handler = no provider mounted, so no write queue exists; App then calls `AsyncStorage.removeItem(STORAGE_KEY)` directly (importing `STORAGE_KEY` from `src/state/persistence`) and `clearLogEntries()`. App.tsx is exempt from the screens/components layering lint as composition root; this is its only storage touch and it must not grow others — any new App-level storage need goes through the provider instead. |
| App ↔ OS share sheet | RN `Share.share` from Settings: (a) export JSON, (b) diagnostics dump (`formatDiagnostics()`) | Two distinct PII boundaries. Export: entered details incl. own phone/patient codes, seeded donor phones redacted, confirmation warning + in-file warning, logged by counts only. Diagnostics: session id + metrics + retained entries with scrubbed fields, **no** confirmation step (limits in THREAT-MODEL). Import is paste-based (no file picker / no new dependency). |
| App ↔ OS dialer | `tel:` intent only | No permission needed; failure logged + alert |
| Navigation | React Navigation bottom-tabs + native-stack, typed params (`src/navigation/types.ts`), shell in `App.tsx` | Screens receive navigation props; no deep links / no external entry points |
| Observability | `src/observability/logger.ts` — only console site, 100-entry volatile ring buffer + local counters (`getLogMetrics`: total/by-level/by-event/evicted, counts only, distinct event names capped at 64) surfaced in Settings → Diagnostics and the shareable diagnostics dump (RC-028) | No crash/analytics/alerting backend; buffer+counters deliberately volatile (sign-out isolation, plaintext-storage exposure, demo scope — decision recorded in logger header); process death loses them, logcat is durable evidence; scrubber is defence-in-depth, not a guarantee (THREAT-MODEL); diagnostic questions + production alerting/durable-sink requirements in `docs/OBSERVABILITY.md` (RD-022) |
| Config | `src/config.ts` `DEMO_MODE` + label | Compile-time flag; entry-point gate only (decision 8) |
| App ↔ network | None in release | INTERNET only in debug overlay for Metro; merged-manifest note in `docs/MANIFEST-AND-DEPENDENCIES.md` |
| Future backend (not built) | Would own auth, phone withholding, notifications | Requires superseding ADR-0003/0005/0007 |

## Monolith vs modular monolith (RB-016, decided 2027-01-01)

**Decision: single-module monolith with internal layering** (one RN
app, one store, folders as boundaries) — explicitly **not** a modular
monolith with enforced module APIs, and not microservices.

| Option | Gains | Losses | Verdict |
|---|---|---|---|
| A. Layered monolith (chosen) | Simplest viva story; one build/deploy unit (the APK); reducer transitions auditable in one place; no module-boundary tooling | Boundaries are convention + lint/review, not compiler-enforced; the state layer still attracts cross-cutting change (mitigated by the RC-007 extraction) | Chosen for semester MVP |
| B. Modular monolith (enforced internal modules, e.g. matching/requests/profile packages with public APIs) | Enforced boundaries, easier team scaling, extraction-ready | Boundary tooling + API design overhead unjustified for one developer / one semester; risks churn in the most safety-critical module before submission | Rejected now; first step if the app grows a backend or a second developer |
| C. Microservices / backend split | Real multi-user privacy boundary | Network/account dependency kills offline viva; absurd operational cost at this scale | Rejected (production roadmap is a backend, not microservices) |

Trade-off accepted knowingly: folder boundaries + pure domain +
guarded reducer give most of the auditability at none of the tooling
cost; layer-direction violations are caught by lint (RC-008
`no-restricted-imports`, violation-tested), not by the compiler, and
finer boundaries remain review/audit territory. Revisit triggers: backend sync, second developer, or
AppContext extraction (RB-008) proving insufficient.


### Service decomposition candidate analysis (RC-025, completed 2027-01-01)

Candidates were assessed as if a backend existed, then judged for
**this** build. Verdict for every candidate today: **do not split**.
The app is one process on one device with no network boundary; any
"service" split now would be a distributed monolith — network failure
modes and deployment cost bought with zero independent scaling,
team, or data-ownership benefit. The anti-split (layered monolith)
decision above stands. What the analysis does fix is the *order* and
*triggers* if production scope is ever approved, so a future split
follows data ownership, not fashion.

| Candidate service | Responsibility / data it would own | Coupling today | Split benefit (production) | Split cost / risk | Verdict + trigger |
|---|---|---|---|---|---|
| Identity & auth | Accounts, sessions, verified identity; owns credentials/tokens | Simulated auth in `authActions.ts`; user record inside the one state blob | Real auth boundary; prerequisite for every other service's authorization | OTP/OAuth provider, session security, account recovery — largest new attack surface | **First split if production approved.** Trigger: any real user. Blocks ADR-0007 supersession |
| Contact-reveal / privacy | Withholds donor phone until acceptance, stops on closure; reveal audit log | `canRevealContact` predicate over client-resident numbers (ADR-0005) | Turns app-logic gate into a real data boundary (RISKS R-01) | Needs identity + request state server-side; latency on reveal path | **Split with identity**, server-side only. Trigger: any real phone number |
| Donor registry & matching | Donor profiles, eligibility, compatibility, ranked search; owns donor pool | Pure `src/domain/matching.ts` over seeded donors; ranking synchronous, ≤1,000 cap (RC-024) | Indexed search over a real pool; eligibility governance | Geo/privacy design, index consistency, medical-rule governance | Split when donor pool ≫ 1,000 or multi-city. Matching *logic* stays a pure shared library, not a service, until then |
| Request lifecycle & notifications | Request/response state machine, expiry, push/SMS fan-out; owns requests/responses | Guarded pure reducer + simulated in-app responses; notify 5/10 per creation | Real multi-device flow; push/SMS delivery; expiry independent of one phone being on | Fan-out rate limits, delivery guarantees, abuse/spam controls | Split with identity for real multi-device use. Reducer transition rules port as the service's state machine spec |
| Persistence & backup | Durable storage, backup/restore, retention/deletion | AsyncStorage envelope + export/import + checksum/migration (RC-005/006/030) | RPO ≤ 15 min / RTO ≤ 4 h targets (RC-021), account-based restore | Encryption, PITR operations, deletion-policy compliance | Follows identity (account-based). Local envelope remains the offline cache format candidate |
| Observability | Crash reporting, metrics, alerting | Local logger ring buffer + Diagnostics counters (RC-028); no backend | Crash visibility across real devices | PII controls on telemetry; vendor/account dependency | Last. Trigger: distribution to real users; PII review before any SDK |

Internal-module candidates (no service split): the RC-007 extraction
already separated reducer/actions/persistence/checksum/selectors
inside the state layer, and RC-008 lint enforces layer direction.
Further internal splitting (e.g. matching/requests/profile packages
with public APIs — modular monolith option B above) remains rejected
until a second developer or backend sync makes boundary tooling pay
for itself. Revisit triggers, unchanged: backend sync approved,
second developer, or real personal data — any one of these reopens
this analysis with a superseding ADR, starting from identity +
contact-reveal.

## Scalability hotspots (BB-025; numeric workload + ranking RC-024, 2027-01-01)

No load claim is made. Below are (a) the numeric workload this build
is actually bounded to, (b) hotspots ranked by which wall is hit
first as data grows, with the bound that caps each one today. Caps are
from RC-005 (`src/state/persistenceTypes.ts`), enforced on hydration
and import — the previous "unbounded arrays" hotspot is addressed
at those boundaries (in-app growth is bounded by the same caps only
at next hydrate/import; see `docs/DATA-SCHEMA-AND-BACKUP.md`
constraint-equivalence map, RD-025).

### Numeric workload envelope

| Dimension | Demo scale (seed) | Hard cap in code | Source |
|---|---|---|---|
| Donors | 19 seeded fictional | 1,000 | `COLLECTION_CAPS.donors` |
| Requests | created in-session | 1,000 | `COLLECTION_CAPS.requests` |
| Responses | ≤ 10 notified per request creation (critical; 5 normal) | 5,000 | `COLLECTION_CAPS.responses` |
| Donations | recorded in-session | 5,000 | `COLLECTION_CAPS.donations` |
| Notifications | in-app simulated | 1,000 | `COLLECTION_CAPS.notifications` |
| Persisted/import payload | one JSON envelope | 2,000,000 chars, refused pre-parse above | `MAX_PAYLOAD_CHARS` |
| Any single string field | notes ≤ 300 chars in UI | 2,000 chars | `MAX_STRING_LENGTH` |
| Units per request | 2 (canonical demo) | 1–10 | input validation |
| Cooldown setting | 90 days default | 1–365 days | Settings validation |
| Radius levels | 5 / 15 / 40 / 100 km | 4 levels, 100 km max | `RADIUS_LEVELS` |
| Log buffer | — | 100 entries, errors retained first | `LOG_BUFFER_CAPACITY` |
| Save frequency | debounced 250 ms after mutation | 1 whole-state write per debounce window | provider effect |
| Expiry sweep | on hydrate, foreground, every 60 s | O(requests), ≤ 1,000 | provider effect |

A payload at the caps is refused, never partially applied, so worst
case in-memory state is bounded by the 2,000,000-char payload ceiling
regardless of collection mix. Anything beyond this envelope is a
backend design problem (search index, notification fan-out, rate
limits, pagination/pruning), explicitly out of MVP scope. No synthetic
large-scale render or timing test has been run (see
`docs/PERFORMANCE.md` budgets); the ranking below is complexity
analysis against the caps, not measured timings.

### Ranked hotspots (first wall first)

| Rank | Hotspot | Growth | Bound today | Wall / trigger to revisit |
|---|---|---|---|---|
| 1 | Whole-state JSON serialisation + AsyncStorage write on every mutation (debounced 250 ms): cost grows with **total** state, not the change | O(payload), ceiling 2,000,000 chars | Payload cap; debounce | First wall at real donor counts. Trigger: state approaching the payload cap in normal use, or save latency felt in UI → move to per-collection storage (SQLite) or server sync (new ADR) |
| 2 | Synchronous ranking over all donors on create/widen/preview, main thread | O(donors log donors) sort after O(donors) hard filters; donors ≤ 1,000 | Donor cap 1,000; radius pre-filter | Fine at seed and cap scale by construction; wall is a real donor pool ≫ 1,000 → server-side indexed search, client receives a page |
| 3 | Hydration/import full validation (shape + semantic checks over every record) | O(payload), ceiling 2,000,000 chars | Pre-parse size refusal; collection caps checked before entry validation | Bounded one-off cost at launch/import; wall only if caps are raised — raise caps only with a measured hydration budget |
| 4 | List rendering (Donors/Smart Matches/Incoming/Notifications `FlatList`, Requests `SectionList`, memoised rows) | O(viewport) rendered rows; data array O(collection) in memory | Virtualisation; collection caps; slice selectors (RC-011) stop unrelated-screen re-renders | 500-synthetic-donor scroll budget in PERFORMANCE.md is unmeasured; wall is frame time on a low-end device, to be measured owner-side before any real-data milestone |
| 5 | Expiry sweep + notification accumulation | Sweep O(requests ≤ 1,000) every 60 s; notifications capped 1,000 but never pruned below cap | Request/notification caps | No pruning policy exists: at cap, new imports refuse rather than evict. Production needs retention/pruning rules; demo accepts refusal |
| 6 | Logger ring buffer | Fixed 100 entries | Error-first eviction | Not a scaling wall; observability limit only (volatile, RC-028 decision) |

Former hotspots addressed, for the record (wording per RD-027:
addressed = substance fixed with evidence; narrowed/blocked items
are named as such elsewhere, not folded into "addressed"):
ScrollView+map main lists (virtualised, BB-035; on-device scroll
proof still RD-033-blocked), whole-state Context re-renders (slice
selectors, RC-011), unbounded collections at hydrate/import
boundaries (caps, RC-005).

## Single points of failure and recovery (BB-025)

| SPOF | Failure | Recovery |
|---|---|---|
| Single device / AsyncStorage blob | Corrupt payload, save failure, uninstall, device loss | Safe-refuse + fresh demo (BB-008); banner retry (BB-007); Reset demo data; no backup exists by design (`allowBackup=false`) — entered demo data is disposable |
| Single store (state layer) | Reducer defect affects all flows | Guarded pure transitions + reducer tests; error boundary reset |
| Debug signing key | Anyone can sign a look-alike APK | Release packaging fails without real signing config or explicit debug-signed acknowledgement (RD-018 enforced gate); never distribute a debug-signed build; real keystore outside repo before distribution |
| GitHub clone incompleteness | Instructor clone cannot build | RD-031 exact unblock on Baba's push approval (whole-tree branch+PR, CI green, fresh-clone `assembleDebug`); zip/local tree build-complete |
| Metro/dev machine (demo day) | Bundler/port confusion (recorded BB-029) | Pre-built debug APK path in README; log watcher script; reset-demo before viva |

## Availability: RTO / RPO statement (RC-021, recorded 2027-01-01)

Definitions: **RTO** = time from failure to a usable app again;
**RPO** = maximum data loss, measured backwards from the failure.
Demo figures below describe mechanisms that exist today; they are not
timed measurements and no availability SLO is claimed for a
single-device offline demo. Production figures are **targets** for a
future real deployment, not properties of this build.

### Demo build (this repo, today)

| Failure | RTO (to usable demo) | RPO (data loss) |
|---|---|---|
| Corrupt / refused stored payload | One explicit user action ("Use fresh demo data") in the same session; no reinstall. Entered demo data must then be re-typed manually — that re-entry time is unbounded and unmeasured | All entered data in the refused payload (it is preserved untouched until the user replaces it, but the app offers no recovery of its contents); seeded fictional data loss = zero (re-seedable) |
| Save failure | Banner + Retry save in-session; export-before-close path exists | Changes since the last successful debounced save (250 ms debounce) if the app is closed before a save lands |
| Render crash | Error-boundary reset to a usable signed-out demo in-session | At most the unsaved debounce window above; persisted state is untouched by a render crash |
| Uninstall / device loss / clear-storage | Reinstall + first launch (owner-side, unmeasured); demo usable immediately after | **Total loss of entered data by design** (`allowBackup=false`, no cloud/on-device backup copy) unless the user previously made a manual export — then RPO = age of that export. Seed data loss = zero |
| Metro/port failure on demo day | RUNBOOK §1 procedure (one Metro on 8081, reset-cache restart, reload); duration unmeasured | Zero — bundler failure does not touch persisted state |

In short, demo RPO is deliberately weak for entered data (privacy over
recoverability for fictional/demo-typed data) and demo RTO is
"one in-app recovery action" for state/render failures. Anyone needing
stronger guarantees must not use this build for real data.

### Real-deployment target (not built, not claimed)

A production deployment with real donors/patients would need, as a
minimum target set to design and drill against:

- **RTO ≤ 4 hours** for full service restore after infrastructure
  loss, with a read-only/degraded mode sooner if the architecture
  allows it.
- **RPO ≤ 15 minutes** via point-in-time-recovery database backups
  (continuous WAL/archive shipping or equivalent), not nightly dumps.
- Backups encrypted, access-controlled, retention- and
  deletion-policy-bound; restore **drilled** on a schedule (see
  RUNBOOK drill structure) — an untested backup is not an RPO.
- Availability SLO, error budget and on-call are production
  decisions that do not exist for this demo and are not invented here.

Meeting those targets requires the backend/encrypted-storage
production requirements in `docs/DATA-SCHEMA-AND-BACKUP.md`; flipping
`DEMO_MODE` achieves none of them.

