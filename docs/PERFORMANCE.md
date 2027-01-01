# BloodBridge — Performance budgets and measured values

Baseline recorded 2027-01-01 (BB-035); budgets written RC-029 and
bundle re-measured fresh 2027-01-01 at the round-4 freeze (RD-029)
on the build VM (Node/Metro; no Java/Android SDK, no device).
Numbers below are exactly what was measured; anything not measured
is labelled a target — no invented timings. Current test counts
live in `docs/FIX-TRACKING-4-2027-01-01.md`, not here.

## Budgets (RC-029)

A budget is a ceiling/target with a stated measurement method and a
current status. Exceeding a measured budget is a defect to record in
the tracking doc, not a number to quietly edit upward.

| # | Budget | Ceiling / target | How measured | Current value (2027-01-01) | Status |
|---|---|---|---|---|---|
| P-1 | Production Android JS bundle | **≤ 3.2 MiB** (3,355,443 B) | `npm run bundle:android` (`react-native bundle --platform android --dev false`, Metro v0.88.2), file size of bundle output | **3,060,103 B (2.918 MiB)** | **Within budget** (91.2% of ceiling; +102,252 B vs the earlier 2,957,851 B baseline after rounds 2–4 code growth; ceiling asserted in CI, RD-015) |
| P-2 | Same bundle, gzip | ≤ 600,000 B | `gzip -c` on the bundle file | **541,526 B** | Within budget |
| P-3 | Bundled assets | ≤ 100,000 B total | Sum of files under Metro assets output | **18 files, 6,756 B** (Metro logs "Copying 19 asset files"; 18 files land on disk incl. `raw/keep.xml`) | Within budget |
| P-4 | Cold start to interactive (mid-range Android, release build) | **< 2 s** | Owner-side: `adb shell am start -W` × 5, median, release APK on device/emulator | Not measured (no device/SDK in build VM) | **Target, unmeasured** (RD-033) |
| P-5 | Donor list scroll at scale | No dropped frames at **500 synthetic donors** before any real-data milestone | Owner-side device profiling with synthetic data; frame-time capture | Not run; demo scale is 19 donors, lists virtualised + rows memoised (test-asserted structure, not frame proof) | **Target, unmeasured** |
| P-6 | Request creation (usability, QA-6) | Matches shown **< 60 s** for a first-time user | Timed owner run of canonical B+ flow | Not timed | **Target, unmeasured** (RD-033) |
| P-7 | Release APK/AAB size | Record first real number, then hold **±10%** | Owner-side release build (`assembleRelease`/`bundleRelease`) on Windows; minified build smoke test first (RD-018 enforced signing gate) | No release build exists; JS bundle (P-1) is **not** APK size — Hermes bytecode, native libraries and R8 change shipped size | **No baseline yet** |
| P-8 | State payload / save cost | Persisted payload **≤ 2,000,000 chars** (hard cap, RC-005); save debounced **250 ms** | Cap enforced in `src/state/persistenceTypes.ts` (`MAX_PAYLOAD_CHARS`) + refusal tests; debounce in provider | Cap enforced and tested; save latency on device unmeasured | Cap **verified**; latency unmeasured |

Budget rationale: P-1's 3.2 MiB ceiling sits ~10% above the current
measured bundle — tight enough that a heavy dependency addition trips
it, loose enough for normal feature growth within the semester scope.
It is a guardrail chosen 2027-01-01, not an industry benchmark claim.

## Measured (fresh, RD-029 round-4 freeze)

| Metric | Value | How |
|---|---|---|
| Production Android JS bundle | 3,060,103 bytes (2.918 MiB) | `npm run bundle:android`, Metro v0.88.2, build VM, 2027-01-01 |
| Same bundle, gzip | 541,526 bytes | `gzip -c` on the bundle file |
| Bundled assets | 18 files, 6,756 bytes | Sum of Metro assets output files |

The JS bundle is **not** the APK/AAB size: Hermes bytecode compilation,
native libraries and R8 minification change the shipped size, and none
of that is measurable in this environment. Re-measure on the Windows
machine after a release build and record APK/AAB size against P-7.

## Not measured (honestly)

- **Cold start to interactive** (P-4) — needs a device/emulator run
  with timing. Owner-side, RD-033. Splash shows only until hydration
  completes (the old artificial 1.1 s splash timer was removed in
  BB-035), so no artificial delay is baked into the target.
- **List render/scroll at scale** (P-5) — demo scale is 19 donors; no
  synthetic 500-donor render test has been run.
- **Memory / frame rate** — no profiling done; no budget set until a
  first device measurement exists to budget against.

## Structural performance work in place

- Main lists are virtualised: Donors (`FlatList`), Smart matches
  (`FlatList`), Requests (`SectionList`), Incoming (`FlatList`),
  Notifications (`FlatList`). Headers/footers/empty states preserved as
  list components. Remaining `ScrollView`s are form/detail/about screens
  with bounded content, plus Home/History section pages.
- Rows are memoised (`React.memo`, test-asserted in
  `__tests__/perf-structure.test.tsx`): `DonorRow`, `RequestCard`,
  `MatchRow`, `IncomingRow`, `NotificationRow`, with stable
  `useCallback` id-based press handlers and unit counts passed as
  numbers instead of freshly filtered arrays.
- Slice selectors (RC-011): screens subscribe via `useAppSelector` to
  the state slices they read, so an unrelated slice change does not
  re-render them (test-asserted). The former whole-state re-render
  cost is closed.
- Donor search uses `useDeferredValue` so typing is not blocked by list
  filtering.
- Splash until hydrated only (timer removed).

## Known remaining costs (by design at demo scale)

- Whole-state JSON serialisation to AsyncStorage on each change
  (debounced 250 ms, payload capped at 2,000,000 chars). Ranked
  hotspot #1 in ARCHITECTURE § Scalability (RC-024): first wall at
  real donor counts, with client-side synchronous ranking over the
  donor set (capped at 1,000 donors).
- Collections are capped (RC-005) but never pruned below cap; at cap,
  imports refuse rather than evict (ARCHITECTURE hotspot #5).
