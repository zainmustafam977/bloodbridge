# BloodBridge — Observability: Diagnostic Questions and Production Requirements (RD-022)

Recorded 2027-01-01 (round 4). This document states which diagnostic
questions the existing instrumentation can and cannot answer, and
what alerting/durable-sink capability production would require. It
adds no telemetry and claims none: there is **no alerting, no crash
backend, no analytics and no durable sink** in this demo.

## What exists today (exact)

`src/observability/logger.ts` is the only console site and the only
logging entry point:

- A capped **100-entry in-memory ring buffer**
  (`LOG_BUFFER_CAPACITY`), error-first eviction (a flood of
  debug/info cannot evict errors), each entry stamped with a random
  per-session id and a monotonic per-session sequence number.
- **Local counters/metrics** (`getLogMetrics()`, logger.ts:133):
  `totalEvents`, `byLevel` (debug/info/warn/error), `byEvent`
  (distinct event names capped at 64, overflow folds into
  `other_events`), `bufferedEntries`, `bufferCapacity`,
  `evictedEntries`. Counts only — never field values.
- Fields are scrubbed at write time (limits in
  `docs/THREAT-MODEL.md` / `docs/SECURITY-CONTEXT.md` I-6: defence
  in depth, not PII-safe).
- The only consumers are Settings → Diagnostics (counters + top
  events) and the user-initiated diagnostics share sheet
  (`formatDiagnostics()`, logger.ts:271). Dev builds also mirror to
  the console; release builds are console-silent.
- **Volatile by decision (RC-028):** buffer and counters are never
  written to AsyncStorage/disk, and `clearLogEntries()` (sign-out,
  Delete my data, error-boundary reset) empties them, rotates the
  session id and resets the sequence (RD-005). Process death loses
  them; logcat/Metro output is the durable evidence (RUNBOOK §5).
  Reasons: sign-out isolation on a shared device, plaintext-storage
  exposure, demo scope. This is a deliberate trade, recorded here so
  nobody mistakes absence of history for absence of failures.

## Diagnostic questions — answerable today, and how

Each question maps to existing events/metrics; if the data is not
there, the answer is "not answerable", not an estimate.

| # | Question | Answered from | Limit |
|---|---|---|---|
| Q1 | Did the app hydrate cleanly, migrate, start empty, or refuse stored state? | `hydration_started` / `hydration_succeeded` / `hydration_migrated` / `hydration_empty` / `hydration_refused` / `hydration_failed` events + refusal issue paths in the banner | Current session only; a refusal in a previous (cleared/dead) session leaves no trace. |
| Q2 | Are saves failing, and since when in this session? | `storage_save_failed` (error, with `errorName`) vs `storage_saved` (debug); `byLevel.error` count; persistence banner + Retry save | No rate over time, no cross-session trend; counts reset on clear. |
| Q3 | Did export/import/undo/delete actually happen, or refuse — and why? | `data_exported` / `data_export_rejected`, `data_imported` / `data_import_rejected` / `data_import_failed`, `data_import_undone`, `data_deleted` / `data_delete_failed` (counts/reasons only, never contents) | Cannot reconstruct *what* was exported/imported — by design. |
| Q4 | Is someone hitting signed-out or non-demo guards? | `mutation_blocked_signed_out`, `auth_blocked_non_demo`, `request_rejected_invalid`, `signup_blocked_missing_blood_group` warnings | Counts per session only; no identity (by design). |
| Q5 | Did matching/lifecycle move: requests created/cancelled/expired, responses, arrivals, donations, radius widened? | `request_created`, `request_cancelled`, `requests_expired`, `donor_response_recorded`, `donor_arrived`, `donation_recorded`, `search_widened` | Activity pattern only; no donor/request identifiers are logged, so no per-request trace exists. |
| Q6 | Did the UI crash, and did reset recover? | `render_error` (error name only) + `error_boundary_retry`; RUNBOOK §4 | Error message/stack are deliberately never logged (may embed user data); root cause needs logcat/Metro + reproduction. |
| Q7 | How noisy is this session — are entries being evicted before anyone can read them? | `totalEvents` vs `bufferedEntries`/`bufferCapacity`, `evictedEntries`, top-10 events in the diagnostics dump | Evicted entries are gone; only their count survives. |
| Q8 | Which session does this dump belong to, and in what order did retained entries occur? | Session id + per-entry `seq` in `formatDiagnostics()` | Session id is random and rotates on clear; it identifies a session, never a person, and cannot be correlated across clears. |

**Not answerable today (stated, not worked around):** anything about
previous sessions or other devices; crash rate / affected-user
counts; performance timings (no duration fields are logged);
whether a phone number was ever displayed to the wrong person
(reveal is a display gate with no audit event — production needs a
server-side reveal audit log); notification delivery (simulated
in-app); any alert on any of the above (nobody is paged; a human
must open Settings → Diagnostics or receive a shared dump).

## Production requirements (gates, none built or claimed)

Before real users/data, observability must provide:

1. **Durable sink:** crash reporting + structured log/metric
   ingestion to a backend with authenticated, TLS-only transport;
   an encrypted, retention-bound on-device buffer for offline
   capture (keys in Keystore/Keychain), flushed on reconnect —
   replacing the volatile-only decision with an explicit retention
   policy consistent with RD-021.
2. **Alerting:** threshold/rate alerts on the production equivalents
   of Q1–Q6 (hydration/refusal rate, save-failure rate, import
   rejection rate, guard-refusal spikes, crash-free-session rate),
   routed to a named owner with a severity mapping (RUNBOOK SEV
   levels as the starting point) and a tested alert path — an alert
   that has never fired in a drill is not evidence.
3. **PII controls on telemetry:** the current scrubber discipline
   (event names/counts/statuses/error names) carried server-side,
   plus a pre-launch PII review of every event/field, data-minimisation
   and retention limits, and user consent/opt-out as applicable.
   The single-token residual (I-6) must be closed by schema
   allow-listing fields per event, not by pattern hope.
4. **Audit events:** server-side, append-only audit log for
   contact reveal, auth events, export/import/delete and admin
   actions — the repudiation gap the demo accepts (THREAT-MODEL)
   must not ship.
5. **Correlation without identity leakage:** session/request
   correlation ids that cannot be reversed to a person, with the
   mapping (if any) held server-side under access control.
6. **Verification:** synthetic-event and alert-fire drills recorded
   like RUNBOOK drills; dashboard/alert definitions reviewed when
   events change, so a renamed event cannot silently blind an alert.

Until then, the honest demo position stands: local counters and a
volatile scrubbed buffer for viva/debug sessions, logcat as durable
evidence, and no claim of monitoring, alerting or crash visibility
across devices.
