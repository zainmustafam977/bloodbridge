# BloodBridge — Incident Runbook (RB-023)

Recorded 2027-01-01 (round-2 packet 3). Scope: local-first semester
demo, one Android device/emulator, no backend. Every procedure below
uses only mechanisms that exist in this repo today; owner-side steps
(Windows/emulator) are marked as such — they cannot be run from the
build VM, which has no Java/Android SDK.

## Severity levels (RC-027, recorded 2027-01-01)

Severity is judged for this demo's real stakes — grading/demo
integrity and entered-data privacy — not production uptime. There is
no on-call rota and no response-time SLA; the "response" column is
the expected action by whoever is holding the device, stated so a
viva-day failure is triaged the same way every time.

| Severity | Definition (examples) | Response | Runbook section |
|---|---|---|---|
| SEV-1 — stop the demo | Privacy/matching integrity failure: phone visible before acceptance or after closure, incompatible donor ranked, deleted data resurrects, simulation presented as real | Stop demonstrating with entered data immediately; capture logs; do not "demo around it"; fix + regression test before any further demonstration | §3, §5, §7 |
| SEV-2 — demo blocked | App will not start/reach Home: Metro "Unable to load script", crash loop, corrupt-state banner with no recovery path taken yet | Work the procedure in order; fall back to pre-built debug APK / fresh demo data; capture logs before changing anything | §1, §2, §4, §5 |
| SEV-3 — degraded | Save failures with retry available, widen-search refusal copy, diagnostics/share failure, CI red on a known-blocked item (missing binaries) | Continue demo if integrity intact; record exact banner/error text; fix after the session via tracking doc | §2, §6 |
| SEV-4 — cosmetic | Layout/label/polish defects with no integrity or flow impact | Note it, continue; batch into next fix packet | — (tracking doc) |

Escalation rule: when in doubt between SEV-1 and SEV-2, treat as
SEV-1. A privacy or matching-correctness failure is never downgraded
to keep a demonstration running (§7).


## 1. Metro / port confusion — "Unable to load script"

Symptom (recorded 2027-01-01, README debugging record): red screen
`Unable to load script`, app installed but no JS bundle. Root cause
then: Metro not serving on the port the app expected (8081 vs 8082
confusion between terminals/runs).

Procedure:
1. Stop every Metro terminal (Ctrl+C). Exactly **one** Metro, on
   **8081**, before launching the app.
2. Restart clean: `npm start -- --reset-cache` and wait for
   "Dev server ready" on 8081.
3. Reload the app (press `r` in the Metro terminal, or RELOAD on the
   red screen). If the app was built against another port, reinstall
   the debug build rather than debugging the mismatch.
4. If still failing, capture logs (§5) before changing anything else;
   check the Metro terminal first — JS bundling errors appear there,
   not in logcat.

Prevention: one Metro terminal, started before `npm run android`;
never leave a second Metro from an earlier session running.

## 2. Corrupt / refused saved state

Symptom: banner "Saved demo data could not be loaded…" with action
"Use fresh demo data"; fresh seeded demo shown instead.

What happened: hydration validation (`parsePersistedState`,
shape + semantic checks) refused the stored payload — corrupt JSON,
invalid shape, or a newer `schemaVersion`. By design the stored
payload is **not** overwritten and autosave stays blocked until the
user chooses (safe refuse, BB-008).

Procedure:
1. If the data matters, do **not** tap "Use fresh demo data" yet —
   that replaces the refused payload. There is no in-app export of a
   refused payload; recovery of its contents is not supported in the
   MVP (demo data is disposable by design).
2. To continue the demo: tap "Use fresh demo data", sign in again,
   re-enter demo details. Optionally restore a previous export via
   Settings → paste JSON → Import/restore (RB-022) — a corrupt import
   is rejected whole and changes nothing.
3. Save-failure variant ("could not be saved… Retry save"): tap
   Retry save; if it keeps failing, export the data (Settings →
   Export my data) before closing the app, since unsaved changes are
   lost on close.

## 3. Sign-out / data deletion not taking effect

Expected behaviour: sign-out clears entered personal data and
restores the fictional seed (cooldown preference kept); Delete my
data additionally removes the AsyncStorage key and resets settings,
and autosave stays suppressed until the next sign-in (BB-015).

If old data reappears after sign-out/delete:
1. Confirm you actually signed out (demo strip still shows; profile
   should be gone / sign-in screen shown).
2. Use Settings → Delete my data and wait for it to finish; if the
   banner says the saved copy could not be erased, sign in and repeat
   Delete my data as the banner instructs.
3. Last resort (owner-side): Android Settings → Apps → BloodBridge →
   Storage → Clear storage, or uninstall/reinstall. This destroys
   all local demo data; export first if a copy is wanted.
4. Record what happened (steps, banner text, logs §5) — a genuine
   resurrection after delete is a privacy defect, not a cosmetic bug;
   do not enter real details on that build until it is understood.

## 4. App crash / error boundary

Symptom: error-boundary fallback screen instead of a white screen.
Procedure: use its reset/recovery action to return to a usable
signed-out demo; if it loops, clear storage (§3 step 3). Capture
logs (§5) — the in-memory logger ring buffer (100 entries, counts/
statuses/error-names only) is volatile and gone after process death,
so logcat/Metro output is the durable evidence.

## 5. Log capture

Owner-side (Windows, device/emulator connected):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\watch-logs.ps1        # filtered: RN JS + native + crashes
powershell -ExecutionPolicy Bypass -File .\scripts\watch-logs.ps1 -All   # complete unfiltered logcat
```
Logs land in `.\logs\bloodbridge-logcat-<timestamp>.log` (gitignored).
Keep the Metro terminal output alongside — bundling errors live
there. Before sharing a log file, remember the logger is designed to
carry counts/statuses/error-names only, but `-All` logcat is
unfiltered device output: review it before sending it anywhere.

## 6. CI failure triage

CI (`.github/workflows/ci.yml`) has two jobs and, until the approved
push (RD-031), has never run on GitHub — a first-run failure is
information, not a surprise. Triage in order:
1. **quality job** (install-script-gate assert, audit report+gate,
   typecheck/test/lint, bundle-budget assertion): reproduce locally
   with the exact commands `npm ci`, `npm run typecheck`,
   `npm test`, `npm run lint`, `npm run bundle:android`. Note CI
   uses Node 22 + `npm ci` on the pinned `ubuntu-24.04` runner
   (RD-019); a red `npm audit --audit-level=high` gate (RD-015) is
   triaged per `docs/MANIFEST-AND-DEPENDENCIES.md` (reviewed
   lockfile fix, never blind `npm audit fix --force`), and a bundle
   over 3,355,443 B is a defect to fix or a deliberate documented
   budget change, never a silent ceiling edit;
   a failure that does not reproduce locally is likely environment
   (Node version, lockfile) or test flakiness under parallel load —
   rerun once, and if a single test flakes, record it as a defect
   rather than ignoring it (the old fixed-sleep flake class was
   removed in RC-003; a new flake is a new defect).
2. **android job** (`./gradlew assembleDebug`, JDK 17): if it fails
   with missing wrapper jar/keystore/launcher-icon errors, that is
   the known RD-031 binaries gap — the job is honestly red until the
   12 binaries are pushed; do not "fix" it by deleting the job.
   Other Gradle failures: reproduce on the Windows machine
   (`cd android; .\gradlew.bat assembleDebug --warning-mode all`)
   and compare JDK (17) and SDK levels.
3. Never merge on a red CI by weakening a gate (`--max-warnings 0`,
   test deletion) without a tracked decision in the fix-tracking doc.

## 7. Escalation / honest limits

No on-call, no crash-reporting backend, no remote diagnostics exist
for this demo. The escalation path is: capture logs (§5), note exact
steps + banner/error text, check this runbook and
`docs/FIX-TRACKING-4-2027-01-01.md` for a known item, and treat any
privacy (phone exposure, data resurrection) or matching-correctness
failure as stop-and-fix before any demonstration with entered data.

## 8. Drills — schedule and record (RC-027)

Purpose: the procedures above only help if they have been rehearsed
before demo day. Drills are deliberately small (one procedure, timed,
on the owner's Windows/emulator setup — they cannot run in the build
VM, which has no Java/Android SDK).

### Drill catalogue

| Drill | Procedure rehearsed | Pass criteria |
|---|---|---|
| D-1 Metro recovery | §1: kill Metro, start exactly one on 8081 with `--reset-cache`, reload to Home | Home reached; time recorded; no second Metro left running |
| D-2 Corrupt-state recovery | §2: with a throwaway export saved first, replace stored state with a corrupt payload (owner-side), relaunch | Banner shown, stored payload not silently overwritten, "Use fresh demo data" returns to usable demo; export restore works |
| D-3 Sign-out/delete verification | §3: enter recognisable demo details, sign out, check absence; repeat with Delete my data + relaunch | 0 entered details visible after sign-out/delete; diagnostics buffer cleared |
| D-4 Crash recovery | §4: trigger error boundary if a safe trigger exists, else walk the reset path verbally + capture logs (§5) | Reset returns to usable signed-out demo; log file captured and reviewed before sharing |
| D-5 Offline full flow | QA-3: airplane mode, create → match → accept → arrive → donate → fulfilled, restart app | 6/6 steps offline; state intact after restart; B+ demo still ranks 98/75/72 |
| D-6 CI first-run readiness | §6: dry-read the workflow + triage order before the approved push | Operator can state quality vs android job triage and the known missing-binaries red without prompting |

### Schedule (proposed, owner-executed)

- Before submission/viva: D-1, D-5 and D-3 once each, in that order
  (they cover the top demo risk R-08 and the privacy path).
- D-2/D-4: once before submission if time allows; otherwise
  explicitly accepted as unrehearsed in the record below.
- D-6: immediately before the approved push (RD-031), not before —
  CI cannot run until then.
- After any SEV-1/SEV-2 incident: re-run the matching drill once the
  fix lands, and record it.

### Drill checklists (RD-023 — prepared locally, not yet run)

Prepared 2027-01-01 so the owner session is execution, not
improvisation. **Preparing these checklists is not running the
drills:** every drill below remains unrun until the owner executes
it on the Windows/emulator setup and fills the evidence template —
that execution is RD-033 (BLOCKED, owner-side) and is not claimed
here. General rules for every drill: use demo details only; record
start/end time; capture logs (§5) before changing anything when a
step fails; a failed step stops the drill and is recorded as a
failure with exact banner/error text, never retried silently into a
pass.

**D-1 Metro recovery (§1)** — Preconditions: app installed, one
terminal available. Steps: (1) stop all Metro terminals; (2) start
exactly one: `npm start -- --reset-cache`, wait for "Dev server
ready" on 8081; (3) launch/reload the app; (4) confirm Home renders
with the demo strip. Pass: Home reached, duration recorded, exactly
one Metro left running. Evidence: Metro terminal tail + screenshot
of Home.

**D-2 Corrupt-state recovery (§2)** — Preconditions: a throwaway
export saved first (Settings → Export), recognisable demo data
entered. Steps: (1) owner-side, replace stored state with a corrupt
payload (e.g. clear-and-corrupt via the method available on that
device; if no safe method exists, record that and stop — do not
improvise with real data); (2) relaunch; (3) confirm the refusal
banner appears and fresh seed is shown without the stored payload
being silently overwritten; (4) tap "Use fresh demo data", sign in,
restore the saved export via Settings → Import; (5) confirm restored
data matches the export. Pass: banner + no silent overwrite +
restore verified. Evidence: banner screenshot, before/after data
notes, log file name.

**D-3 Sign-out/delete verification (§3)** — Preconditions:
recognisable demo profile/request entered. Steps: (1) sign out;
(2) confirm profile/request/patient details are absent and only the
fictional seed remains; (3) check Settings → Diagnostics shows a
fresh session (buffer cleared); (4) sign back in, re-enter a marker
detail, Delete my data; (5) relaunch and confirm the marker is
absent and sign-in is required. Pass: zero entered details visible
after either action. Evidence: screenshots at each check, diagnostics
session note (never share a dump containing entered details).

**D-4 Crash recovery (§4)** — Preconditions: log watcher ready (§5).
Steps: (1) if a safe error-boundary trigger exists in the build, use
it; otherwise walk the reset path verbally against the fallback
screen design and record that no live trigger was available (a
verbal walkthrough is recorded as such, not as a crash pass);
(2) use the reset/recovery action; (3) confirm a usable signed-out
demo; (4) capture and review the log file before sharing it
anywhere. Pass (live trigger only): reset returns to usable demo,
log captured+reviewed. Evidence: fallback + recovered screenshots,
log file name.

**D-5 Offline full flow (QA-3)** — Preconditions: airplane mode on,
fresh demo data. Steps: (1) create the B+ demo request by entering
values explicitly (nothing consequential is pre-filled, RD-014);
(2) confirm ranking 98/75/72 and no phone numbers visible;
(3) simulate accept → phone revealed; (4) mark arrived → donated
for the accepted donors until fulfilled → phone hidden again;
(5) restart the app offline; (6) confirm state intact. Pass: 6/6
steps offline, canonical ranking unchanged. Evidence: screenshots
of ranking, reveal, fulfilled/hidden states.

**D-6 CI first-run readiness (§6)** — Preconditions: immediately
before the approved push only (RD-031). Steps: (1) read
`.github/workflows/ci.yml` end to end; (2) state aloud/record the
quality-job vs android-job triage order, the audit gate (RD-015),
the bundle-budget assertion, and the known missing-binaries red on
a fresh clone; (3) confirm who watches the first run and where the
result will be recorded. Pass: operator states all of it without
prompting. Evidence: dated note in the drill record.

### Evidence template (copy per drill run)

```text
Drill: D-<n> <name>
Date/time (with timezone): 
Operator: 
Environment: device/emulator model + Android version; app build
  (debug/release, commit or zip SHA if known); Metro port (D-1/D-5)
Preconditions met (export saved / airplane mode / marker data): yes/no
Start time:            End time:            Duration:
Steps completed (n of m): 
Result: PASS / FAIL / ABORTED (reason)
Exact banner/error text seen (verbatim, or "none"):
Evidence files: screenshots (names), log file (name), export used (name)
Deviations from checklist:
Follow-up tracking ID if failed:
```

### Drill record

No drill has been run yet as of this record (2027-01-01) — the table
is intentionally empty rather than backfilled. The checklists and
evidence template above (RD-023) are preparation only; owner
acceptance (RD-033, carried BLOCKED) is where the first entries
come from, and no drill is claimed run until a completed evidence
template exists for it.

| Date | Drill | Environment (device/emulator) | Duration | Result (pass/fail) | Evidence / notes |
|---|---|---|---|---|---|
| — | — | — | — | not yet run | First drills pending owner acceptance (RD-033) |

