# BloodBridge — Smart Emergency Blood Matching

Android-first React Native CLI (TypeScript) semester MVP for Mobile
Application Development, University of Management and Technology (UMT).
Student: Muhammad Zain (F2023266257). Based on the polished BloodBridge
project proposal (instructor named in the proposal: M. Shahbaz Ali, marked
subject to confirmation there).

BloodBridge ranks compatible, eligible and nearby blood donors for an
emergency request instead of leaving families to search a static donor list.
The semester build is **local-first with seeded fictional donors and
simulated notifications**, so the complete flow can be demonstrated live
without a backend or real users.

> **Medical disclaimer.** BloodBridge is a matching and communication aid.
> It does not medically verify donors, does not guarantee blood supply, and
> never replaces hospital or blood-bank screening, blood typing and
> cross-matching, which remain the final medical authority.

## Features

- **Smart Matching Engine** (pure TypeScript, `src/domain/matching.ts`)
  - Stage 1 hard filters: incompatible group, unavailable, inside donation
    cooldown, already declined, already committed, outside search radius —
    with an on-screen summary of why donors were hidden.
  - Stage 2 weighted score out of 100, exactly as the proposal:
    compatibility **35** (exact 35 / compatible 22 / universal O- for a
    non-O patient 14, preserving scarce O- supply), distance **30**
    (full marks 0–2 km, linear to 0 at 25 km), availability **15**
    (now 15 / today 9 / recently active 5), response record **12**
    (new donors start at a neutral 6), eligibility margin **8**.
  - Every match shows a plain-language explanation; the top match shows
    the full score breakdown.
  - Radius escalation: nearby area (5 km) → across the city (15 km) →
    nearby cities (40 km) → all seeded donors (100 km), with a
    "Widen search" action that notifies more donors.
- **Request lifecycle**: create (blood group, units, hospital, city/area,
  urgency, required time, contact person, patient code, notes) with
  validation; statuses searching → accepted → fulfilled, plus cancelled
  and expired; units needed vs accepted vs donated counter.
- **Privacy-controlled contact reveal (demo scope)**: donor phone numbers
  are not displayed in search, profiles or matches, and the UI shows a
  number only after that donor accepts that specific request (and hides
  it again when the request closes), gated by `canRevealContact` in the
  domain layer. Honest limit: in this local-first demo every seeded
  donor's (fictional) number is client-resident in the app bundle/state,
  so the gate is enforced in app logic, **not** a data boundary — anyone
  with the app could extract the numbers. Production must withhold phone
  numbers server-side and return a number only to the requester after
  that donor's acceptance.
- **Donor simulation for the viva**: accept/decline as the notified donor
  from Smart Matches, Request Details, or Incoming Requests (donor mode);
  mark arrived, then donated — donor history, total donations,
  last-donation date and next-eligible date update.
- **Eligibility**: next-eligible date = last donation + configurable
  cooldown (default **90 days**, editable in Settings), boundary-safe.
- **Screens**: Splash, Welcome, Sign In, Sign Up (role Donor / Requester /
  Both), bottom tabs Home · Requests · Donors · History · Profile, plus
  Create Request, Smart Matches, Donor Details, Request Details, Incoming
  Requests, Notifications, Compatibility Chart, About & Safety, Settings.
- **Appearance**: system light/dark theme (RD-013) — dark palette
  follows the device colour scheme with computed contrast asserted
  in tests; on-device dark render proof is owner acceptance
  (RD-033), not claimed here. Form screens are keyboard-safe
  (KeyboardAvoidingView).
- **Donors tab**: search by name/area/city; filter by blood group,
  availability and eligibility. 19 seeded fictional Lahore-area donors
  covering all 8 blood groups; phone numbers are clearly fictional
  (`0300-00000xx`).
- **Home**: emergency CTA, availability toggle, quick stats, my active
  requests, urgent nearby needs, unread-notification badge.
- **Persistence**: AsyncStorage local-first state with
  **Reset Demo Data** and **Delete my data** actions (Settings), and
  sign-out isolation: signing out clears entered profile/request/
  patient/notification data from the device and restores the fictional
  seed, so the next sign-in on a shared device cannot see it. Seed
  dates are relative to seed/reset time, so the demo never goes stale.
  Storage is **not encrypted** in this demo (app sandbox +
  `allowBackup=false` only) — use demo details, not real patient data.
- **Demo authentication (explicit `DEMO_MODE`, `src/config.ts`)**:
  validated forms, no server check, and **passwords are never stored**
  (plaintext or otherwise). A persistent "Demo mode · Simulated
  account · Fictional donors" strip labels every screen. The simulated
  sign-in/sign-up entry points are fail-closed: with `DEMO_MODE=false`
  they refuse to create a session instead of failing open, a persisted
  session is not restored, personal collections are purged on hydrate,
  and mutating API calls require a signed-in user (refusals are
  typed `ApiResult` values, never silent no-ops) — except `signOut`
  and `deleteMyData`, which deliberately work signed-out so erasure
  is always possible. Exact invariants: `docs/SECURITY-CONTEXT.md`.

## Viva demo walkthrough (proposal scenario, ~2 minutes)

1. Launch → splash → **Continue as demo requester**.
2. Home → **I need blood**. Nothing consequential is pre-filled
   (RD-014): enter the proposal demo yourself — **B+, 2 units,
   critical**, patient code, hospital, needed-by — then tap
   **Find smart matches**.
3. Smart Matches ranks the exact B+ donor first at **98**
   (35 + 30 + 15 + 10 + 8, breakdown shown), then O+ at 75, then the new
   O- donor at 72 — O- deliberately preserved. The hidden-donor summary
   shows the A+ donor filtered as incompatible and the recently donated
   B+ donor excluded by cooldown. No phone numbers visible.
4. **Simulate accept** on the top donor → **Request tracking**: 1 of 2
   accepted, and that donor's (demo) phone number is now revealed.
5. Accept a second donor; **Mark donor arrived** → **Mark donated** for
   both. Request becomes **Fulfilled** (2/2 donated).
6. Donor profile / History: donation recorded, next-eligible date moved
   forward by the 90-day cooldown.
7. Optional: **Widen search** (Bahria Town/Kasur donors appear) and the
   Compatibility Chart.

Messy demo data before the viva? Profile → Settings → **Reset demo data**.

- **Data export / restore (Settings)**: user-initiated JSON export with
  seeded donor phones redacted and a SHA-256 integrity checksum
  (integrity only — not encryption, see
  `docs/DATA-SCHEMA-AND-BACKUP.md`); paste-import validates the whole
  payload (size/collection/string caps, checksum verified, legacy
  no-checksum exports labelled) and a pre-restore snapshot allows
  **Undo last restore**. Export/import require a signed-in user.
- **Diagnostics (Settings)**: local logger counters (session totals,
  errors/warnings, top events) over a volatile, PII-scrubbed ring
  buffer that is cleared on sign-out/delete — no telemetry backend.
  Diagnostic questions + production alerting requirements:
  `docs/OBSERVABILITY.md`.

## Run on Windows (final acceptance on your laptop)

Prerequisites:

- Node.js 22.11+ (LTS) and npm (pinned `npm@10.9.4` via
  `packageManager` in `package.json`; the npm bundled with Node 22
  LTS is the same 10.9.x line)
- Dependency install scripts are gated off by `.npmrc`
  (`ignore-scripts=true`, RD-016): `npm install`/`npm ci` will not
  run dependency lifecycle scripts. This app needs none (only
  optional macOS `fsevents` declares one). If a future dependency
  truly needs its script, follow the allowlist procedure in
  `.npmrc` / `docs/MANIFEST-AND-DEPENDENCIES.md` — do not delete
  the gate.
- JDK 17 (e.g. Microsoft OpenJDK 17), `JAVA_HOME` set
- Android Studio with Android SDK platform 37 + build-tools 37.0.0
  (compile/target SDK 37, min SDK 24 — `android/build.gradle`),
  `ANDROID_HOME` set, platform-tools on PATH
- Android emulator (AVD) running, or a physical phone with USB debugging

```powershell
cd bloodbridge-app
npm install
npm test            # Jest test suite
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm start           # Metro bundler (keep this terminal open)
```

Second terminal, emulator running:

```powershell
cd bloodbridge-app
npm run android
```

Optional debug APK after it runs:

```powershell
cd bloodbridge-app\android
.\gradlew.bat assembleDebug
# APK: android\app\build\outputs\apk\debug\app-debug.apk
```

## Realtime logs and debugging (Windows)

Three live sources together give the complete picture:

1. **Metro terminal** (`npm start`) — JS bundling errors, `console.log/warn/error`
   output and Fast Refresh messages. Keys: `r` reload, `d` Dev Menu,
   `j` open React Native DevTools (console, sources, breakpoints, network).
2. **Device logcat** — native crashes and JS logs from the emulator. Use the
   bundled watcher (streams live and saves a timestamped file under `logs\`):

   ```powershell
   cd D:\Projects\bloodbridge-app
   powershell -ExecutionPolicy Bypass -File .\scripts\watch-logs.ps1        # filtered: RN JS + native + crashes
   powershell -ExecutionPolicy Bypass -File .\scripts\watch-logs.ps1 -All   # complete unfiltered logcat
   ```

   Equivalent manual command:
   `adb logcat -v threadtime ReactNativeJS:V ReactNative:V AndroidRuntime:E System.err:W *:S`
   (clear the old buffer first with `adb logcat -c`).
3. **Android Studio Logcat** — View > Tool Windows > Logcat, filter by the
   `com.bloodbridge` process for a searchable, colour-coded view.

Build-time warnings (Gradle deprecations etc.) appear in the
`npm run android` terminal; for every warning in full, run
`cd android; .\gradlew.bat assembleDebug --warning-mode all`.

## Release build gate (not distributable yet)

ProGuard/R8 minification is enabled for release builds
(`enableProguardInReleaseBuilds = true` in `android/app/build.gradle`,
with real app-level keep rules in `android/app/proguard-rules.pro`;
the minified build has not been smoke-tested — no Android SDK in the
build VM). The same gate is documented in `android/app/build.gradle`
above `signingConfigs`.
This gate is now **enforced in `android/app/build.gradle`** (RD-018),
not just documented: a release packaging task
(`assembleRelease`/`bundleRelease`/…) **fails** unless real release
signing is injected from outside the repo, or the explicit
acknowledgement `-PbloodbridgeAllowDebugSignedRelease=true` is
passed for a local smoke test only (that artifact is debug-signed
with public template credentials and must **never be distributed** —
anyone could sign a malicious "update" with the same key). Debug
builds are unaffected. Before any distribution:

1. Generate a real release keystore **outside this repository**
   (`keytool -genkeypair -v -keystore <path-outside-repo> -alias
   bloodbridge -keyalg RSA -keysize 2048 -validity 10000`) and back it
   up securely; losing it means losing the ability to update the app.
2. Inject it via `~/.gradle/gradle.properties` properties
   `bloodbridgeReleaseStoreFile`, `bloodbridgeReleaseStorePassword`,
   `bloodbridgeReleaseKeyAlias`, `bloodbridgeReleaseKeyPassword`
   (or the `BLOODBRIDGE_RELEASE_*` environment variables) — never
   commit the keystore (`.gitignore` ignores `*.keystore`/`*.jks`
   except the public debug keystore) or its passwords to this repo.
   A partial configuration also fails the release build, naming the
   missing properties (never their values).
3. Smoke-test the minified, real-signed release build on a
   device/emulator. (The gate is source-verified only in the build
   VM — no Java/Android SDK there; first Gradle proof is the
   owner's Windows build / CI.)

## Browser demo on Appetize.io (standalone demo APK)

A plain debug APK expects Metro and will not run standalone. For a
shareable browser demo (viva/presentation), build the opt-in
standalone debug APK, which embeds the JS bundle:

```powershell
cd android
.\gradlew.bat assembleDebug -PbloodbridgeStandaloneDebug=true
```

CI also builds this APK and uploads it as the
`bloodbridge-standalone-demo-apk` artifact (14-day retention) once
the workflow is pushed. Upload the APK to Appetize.io to run the
real app in a browser with live Debug Logs, network monitor, and
UI hierarchy. It is debug-signed: demo only, never distributed as
a release. Full owner steps and limits:
[docs/APPETIZE-DEMO.md](docs/APPETIZE-DEMO.md).

## Verification status (round-4 freeze, 2027-01-01, RD-029)

Build VM (Node, no Java/Android SDK) — verified by running:
- `npm test` — Jest, **348 tests passing, 34 suites** at this freeze
  (compatibility chart, matching weights 35/30/15/12/8 with 98/75/72
  demo, lifecycle, pure guarded reducer, persistence/hydration/
  migration, API semantics/validation, logger/PII/metrics, error
  boundary, demo-mode gate, sign-out isolation, seed invariants,
  accessibility, memoised rows, slice selectors, screen rendering,
  data export/import/checksum, double-commitment/expiry, form
  branching/defaults, design tokens, dark theme, disabled/error
  association). RD-001 proof at this freeze: 5 consecutive full
  green runs incl. one cold-cache run (exact times/exits in
  `docs/FIX-TRACKING-4-2027-01-01.md`). Live counts after any later
  change live in that tracking doc (packet verification log), not
  here. See `docs/TEST-COVERAGE.md` for composition and coverage
  caveats.
- `npm run typecheck` — TypeScript clean.
- `npm run lint` — ESLint, 0 errors / 0 warnings, enforced with
  `--max-warnings 0` (BB-032 fixed the former 32 warnings: 31 inline
  styles moved to StyleSheet/shared layout styles and the nested
  tab-icon component hoisted to module level; an earlier
  "inline-style warnings only" summary was incomplete).
- `npm run bundle:android` — Metro production Android JS bundle
  builds, 3,060,103 bytes (2.918 MiB) re-measured 2027-01-01 at this
  freeze, within the ≤3.2 MiB budget — the same ceiling CI asserts
  (RD-015; see `docs/PERFORMANCE.md` for
  budgets, gzip and asset figures; Linux `/tmp` output path; on
  Windows use
  `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output bundle.android.js`).

Student's Windows 11 laptop (owner-reported, 2027-01-01):
- Gradle **BUILD SUCCESSFUL twice**; debug APK installed and launched
  on the `Medium_Phone_API_37` emulator (`emulator-5554`).
- First launch showed the red screen "Unable to load script" —
  Metro port confusion (8081 vs 8082); after restarting Metro with
  reset cache, "Dev server ready" on port **8081** (debugging record
  below).
- **Still pending:** confirming the app reloads to the Home screen on
  the emulator, plus screenshots — owner acceptance, tracked as
  RD-033 (carried BLOCKED). Until then, on-device rendering is not
  claimed as verified.

### Debugging record: Metro "Unable to load script" (2027-01-01)
Symptom: APK installed/launched, red screen "Unable to load script"
— the app could not fetch the JS bundle from Metro. Root cause:
Metro was not serving on the port the app expected (8081/8082
confusion between terminals/runs). Fix that worked: stop Metro,
restart with cache reset (`npm start -- --reset-cache`) so it serves
on 8081, then reload the app. Lesson recorded: exactly one Metro
terminal, on 8081, before `npm run android`; use
`scripts/watch-logs.ps1` + Metro terminal together (see "Realtime
logs and debugging" above) instead of guessing from the red screen.
Home-screen confirmation after this fix is still pending (RD-033),
so this record closes the port issue, not device acceptance.

## Project structure

```
App.tsx                     Navigation (tabs + stack), splash, providers
src/
  domain/
    types.ts                Shared domain types
    matching.ts             Compatibility, eligibility, smart score, ranking
    lifecycle.ts            Contact reveal, unit counting, status, validation
    seed.ts                 Seeded fictional donors/requests (relative dates)
  state/                    AppContext provider + public surface, pure
                            reducer, auth/request/profile actions,
                            selectors, persistence, checksum, guards
  observability/logger.ts   Only console site; scrubbed ring buffer + counters
  config.ts                 DEMO_MODE flag + persistent demo label
  components/               ui, cards, layout, ErrorBoundary, PersistenceBanner
  screens/                  Auth, Home, request flow, requests, donors,
                            profile, Settings
  theme.ts                  Design tokens (light + dark palettes, RD-013)
  useThemeColors.ts         System colour-scheme theme hooks
  navigation/types.ts       Route param types
__tests__/                  Jest suites (see docs/TEST-COVERAGE.md)
docs/ARCHITECTURE.md        Decisions, layers, options/tradeoffs, views
docs/adr/                   Architecture decision records (ADR-0000..0007)
docs/RISKS.md, THREAT-MODEL.md, QUALITY-ATTRIBUTE-SCENARIOS.md
docs/PLAN-LEDGER.md, CODE-REVIEW-2027-01-01.md, TEST-COVERAGE.md
docs/REFERENCES-AND-SUCCESS-CRITERIA.md, UTILIZATION-RECORD-2027-01-01.md
docs/ACCESSIBILITY.md, DESIGN-SYSTEM.md, PERFORMANCE.md, RUNBOOK.md
docs/DATA-SCHEMA-AND-BACKUP.md, MANIFEST-AND-DEPENDENCIES.md
docs/SECURITY-CONTEXT.md    Audit-context dossier: invariants (RD-020)
docs/OBSERVABILITY.md       Diagnostic questions, alerting gates (RD-022)
docs/proposal/ADDENDUM-2027-01-01.md  Proposal citations addendum (RD-024)
docs/ROUND-4-PROCESS-RECORD-2027-01-01.md  Round-4 process record (RD-026)
docs/FIX-TRACKING-2027-01-01.md    Round-1 audit-fix ledger (BB-001..BB-042)
docs/FIX-TRACKING-2-2027-01-01.md  Round-2 ledger (RB-001..RB-034)
docs/FIX-TRACKING-3-2027-01-01.md  Round-3 ledger (RC-001..RC-034)
docs/FIX-TRACKING-4-2027-01-01.md  Round-4 ledger (RD-001..RD-033, live counts)
scripts/watch-logs.ps1      Windows logcat watcher (see debugging above)
.npmrc                      Install-script gate ignore-scripts=true (RD-016)
.github/workflows/ci.yml    CI (ubuntu-24.04 pinned RD-019, SHA-pinned
                            actions, audit + bundle-budget gates RD-015;
                            inert until approved push RD-031)
android/ ios/               Native projects from the React Native CLI template
```

## Limitations (stated openly, as in the proposal)

- Demo donors are fictional; real response rates cannot be measured.
- Distances are seeded, not live GPS. Notifications are simulated in-app.
  Donor groups/eligibility are self-reported.
- Authentication is simulated; no backend, OTP or verification.
  Production auth requirement: real server-verified authentication
  (OTP/OAuth, server-side sessions, verified donor identity) — flipping
  `DEMO_MODE` off alone does not make this build production-ready.
- Contact privacy is a UI/app-logic gate only in this demo (see above):
  donor numbers are client-resident, so real deployment needs
  server-side withholding before any real number is stored.
- Real deployment needs verified users, hospital/blood-bank partnerships,
  a secure backend, push notifications, legal review, medical governance.
- Production storage requirement: encrypted, Android
  Keystore/Keychain-backed storage (or server-side storage with access
  control) before any real personal/health data; this demo deliberately
  does not fake encryption around plaintext AsyncStorage.

## Future scope

Verified donors/hospitals, cloud backend (Node.js + PostgreSQL or
Firebase), push notifications with SMS fallback, live location, blood-bank
inventory, admin moderation, Urdu/English interface, demand analytics.

## Contribution and review rule (from 2027-01-01, BB-027)

The MVP was initially pushed directly to `main` with no pre-merge
review; the first fresh-context review was the 2027-01-01 audit
(`docs/CODE-REVIEW-2027-01-01.md`). From now on:

1. Work on a branch; open a pull request into `main` — no direct
   pushes to `main` for features/fixes.
2. PR description states: what changed and why, linked tracking ID
   (`docs/FIX-TRACKING-2027-01-01.md`) if any, and exact verification
   results (`npm test`, `npm run typecheck`, `npm run lint`).
3. Review checklist before merge: lifecycle transitions guarded +
   tested; no PII in logs; privacy gate not weakened; canonical
   weights/demo unchanged unless a new ADR says so; demo labelling
   intact; docs/tracking updated.
4. CI (`.github/workflows/ci.yml`, runner pinned `ubuntu-24.04`,
   actions SHA-pinned, explicit JDK 17 / Android SDK 37 setup,
   `npm audit --audit-level=high` gate and bundle-size budget
   assertion) must pass once it is active on
   GitHub; it has never run there yet. Note: any push to GitHub still
   requires the user's explicit approval — this rule governs process,
   not permission.
