# BloodBridge on Appetize.io — browser demo guide

Set up locally 2027-01-02. Nothing here has been pushed, uploaded, or
published: the GitHub push and the Appetize account are owner steps
(see "Exact owner steps" below).

## Why a special build is needed

A plain `assembleDebug` APK is a **debuggable variant**: React
Native skips bundling the JS into it, so it only runs while Metro
serves the bundle. Uploaded to Appetize it would show
"Unable to load script".

`android/app/build.gradle` therefore has an opt-in property:

```powershell
cd android
.\gradlew.bat assembleDebug -PbloodbridgeStandaloneDebug=true
```

With `-PbloodbridgeStandaloneDebug=true`, `react.debuggableVariants`
is emptied **for that invocation only**, so the debug APK embeds the
JS bundle and runs standalone — on Appetize, or installed directly
on a phone with no Metro. Without the property, nothing changes:
the normal Metro dev flow (`npm start`, `npm run android`) is
untouched.

The standalone APK is still **debug-signed** with the public debug
keystore. Demo/Appetize/local testing only — never Play Store,
never distributed as a release (see the RD-018 signing gate in
`android/app/build.gradle` and the README release section).

APK output path:
`android\app\build\outputs\apk\debug\app-debug.apk`

## Two ways to get the standalone APK

### A. Local build on the Windows machine (available now)

```powershell
cd "D:\Downloads\bloodbridge-app (1)\android"
.\gradlew.bat assembleDebug -PbloodbridgeStandaloneDebug=true
```

Then upload
`android\app\build\outputs\apk\debug\app-debug.apk` to Appetize
(step 3 below). No GitHub push needed for this route.

### B. CI artifact (after the approved push)

`.github/workflows/ci.yml` android job now runs, in order:

1. Plain `./gradlew assembleDebug` — fresh-clone proof, unchanged.
2. `./gradlew assembleDebug -PbloodbridgeStandaloneDebug=true` —
   standalone demo APK (overwrites the proof APK).
3. `actions/upload-artifact` (SHA-pinned v4.6.2) uploads
   `android/app/build/outputs/apk/debug/*.apk` as artifact
   **bloodbridge-standalone-demo-apk**, kept 14 days,
   `if-no-files-found: error`.

## Exact owner steps (Appetize)

1. **Approve the GitHub push** (whole current tree, branch + PR) —
   or skip to route A above and build locally.
2. Wait for CI green on the PR/run, open the run in the repo's
   **Actions** tab, download artifact
   **bloodbridge-standalone-demo-apk**, unzip it to get the `.apk`.
3. Create a free account at appetize.io (owner action; no card for
   the free tier) and choose **Upload**; drop in the `.apk`.
   Platform is detected as Android automatically.
4. Open the app page, start a session, pick a device/Android
   version, and copy the share link
   (`https://appetize.io/app/<publicKey>` shape) for the viva/demo.

## Debugging inside Appetize

During a live session the sidebar offers:

- **Debug Logs** — Android logcat streaming live, including native
  crashes and stack traces.
- **Network monitor** — HTTP/HTTPS requests made by the app,
  downloadable as a HAR file.
- **UI hierarchy** — element tree of the current screen.

## Honest limits

- **No Metro, no Fast Refresh, no breakpoints.** Appetize runs a
  finished APK. Every code fix means a new standalone build and a
  new upload (the public link/key stays the same when you upload
  over the existing app).
- **Sessions are ephemeral** and time-limited on the free tier;
  each session starts clean, nothing persists between viewers.
- **Debug-signed demo only.** The link is for demonstration and
  testing, not distribution.
- Real development debugging stays on the phone/emulator with
  Metro + `scripts/watch-logs.ps1` (README, "Realtime logs and
  debugging"), which is strictly more capable.
