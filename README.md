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
- **Privacy-controlled contact reveal**: donor phone numbers are hidden in
  search, profiles and matches, and appear only after that donor accepts
  that specific request (enforced by `canRevealContact` in the domain
  layer, not just visually).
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
- **Donors tab**: search by name/area/city; filter by blood group,
  availability and eligibility. 19 seeded fictional Lahore-area donors
  covering all 8 blood groups; phone numbers are clearly fictional
  (`0300-00000xx`).
- **Home**: emergency CTA, availability toggle, quick stats, my active
  requests, urgent nearby needs, unread-notification badge.
- **Persistence**: AsyncStorage local-first state with a
  **Reset Demo Data** action (Settings). Seed dates are relative to
  seed/reset time, so the demo never goes stale.
- **Demo authentication**: validated forms, no server check, and
  **passwords are never stored** (plaintext or otherwise).

## Viva demo walkthrough (proposal scenario, ~2 minutes)

1. Launch → splash → **Continue as demo requester**.
2. Home → **I need blood**. Pre-filled with the proposal demo:
   **B+, 2 units, critical**. Tap **Find smart matches**.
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

## Run on Windows (final acceptance on your laptop)

Prerequisites:

- Node.js 22.11+ (LTS) and npm
- JDK 17 (e.g. Microsoft OpenJDK 17), `JAVA_HOME` set
- Android Studio with Android SDK (platform + build-tools),
  `ANDROID_HOME` set, platform-tools on PATH
- Android emulator (AVD) running, or a physical phone with USB debugging

```powershell
cd bloodbridge-app
npm install
npm test            # Jest domain tests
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

## Verification in the build environment

The build VM has Node 24 / npm 10 but **no Java or Android SDK**, so an
APK/emulator run could not be proven there. Verified instead:

- `npm test` — Jest, 101 tests passing (all 64 compatibility combinations,
  hard filters, cooldown boundaries, O- preservation, proposal 98/75/72
  example, score cap, tie-breaking, radius escalation, contact reveal,
  lifecycle/unit counting, validation).
- `npm run typecheck` — TypeScript clean.
- `npm run lint` — ESLint, 0 errors (inline-style warnings only).
- `npm run bundle:android` — Metro production Android JS bundle builds
  (Linux `/tmp` output path; on Windows use
  `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output bundle.android.js`).

Emulator run and screenshots are the final acceptance step on Windows.

## Project structure

```
App.tsx                     Navigation (tabs + stack), splash, providers
src/
  domain/
    types.ts                Shared domain types
    matching.ts             Compatibility, eligibility, smart score, ranking
    lifecycle.ts            Contact reveal, unit counting, status, validation
    seed.ts                 Seeded fictional donors/requests (relative dates)
  state/AppContext.tsx      Context + reducer, AsyncStorage persistence
  components/ui.tsx         Buttons, fields, chips, badges, SVG icons
  components/cards.tsx      Donor rows, request cards, score breakdown
  screens/                  Auth, Home, request flow, requests, donors, profile
  theme.ts                  Design tokens (deep-red identity, warm neutrals)
  navigation/types.ts       Route param types
__tests__/                  Jest domain tests (matching + lifecycle)
docs/ARCHITECTURE.md        Decisions, layers, skill-utilization record
android/ ios/               Native projects from the React Native CLI template
```

## Limitations (stated openly, as in the proposal)

- Demo donors are fictional; real response rates cannot be measured.
- Distances are seeded, not live GPS. Notifications are simulated in-app.
  Donor groups/eligibility are self-reported.
- Authentication is simulated; no backend, OTP or verification.
- Real deployment needs verified users, hospital/blood-bank partnerships,
  a secure backend, push notifications, legal review, medical governance.

## Future scope

Verified donors/hospitals, cloud backend (Node.js + PostgreSQL or
Firebase), push notifications with SMS fallback, live location, blood-bank
inventory, admin moderation, Urdu/English interface, demand analytics.
