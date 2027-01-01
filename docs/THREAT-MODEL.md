# BloodBridge — Threat Model (STRIDE-lite)

Recorded 2027-01-01 (BB-024); refreshed at the round-3 freeze
(RC-017) and again in round 4 (RD-004/RD-005/RD-007) so the logger,
error-boundary reset, and diagnostics-share wording below matches the
code exactly. Scope: local-first semester demo,
fictional seeded data, simulated auth/responses, no backend, no
network code in release build. This model exists so demo-accepted
risks are explicit and their invalidation conditions are named —
not to claim production security.

## Assets
- Donor phone numbers (fictional in seed; real only if a user types
  one into sign-up/Settings).
- Entered profile/request/patient-contact details (demo details
  expected; plaintext AsyncStorage, ADR-0003).
- Request/donation history and response records.
- Integrity of matching/eligibility results (safety-adjacent).
- The release signing identity (public debug key exists in repo;
  release packaging fails without real signing injected from
  outside the repo or an explicit debug-signed acknowledgement,
  RD-018 enforced gate).

## Actors
Requester; donor (same person may hold both roles); next user of a
shared device; person with physical/rooted/forensic device access;
reader of the public GitHub repo; malicious app/APK signer (debug
key); future backend attacker (production only, out of current
scope but named so gates are not forgotten).

## Trust boundaries
1. UI ↔ app logic: display gate `canRevealContact` (not a data
   boundary — all numbers client-resident, ADR-0005).
2. App ↔ device storage: AsyncStorage sandbox, `allowBackup=false`;
   no encryption at rest.
3. App ↔ network: none in release (INTERNET only in debug overlay
   for Metro, BB-018). External actions are user-initiated only:
   `tel:` dialer intent, the data-export share sheet, and the
   diagnostics share sheet (Settings; see data-flow diagram).
4. Repo ↔ public: source public; debug keystore is a public template
   key; real keystores/passwords must never enter the repo (BB-019).
5. Demo ↔ production: `DEMO_MODE` flag + persistent label (ADR-0007);
   crossing requires real auth + server withholding + encrypted
   storage, not a flag flip.

## STRIDE-lite per boundary
| Threat | Where | Demo exposure | Mitigation in place | Production requirement |
|---|---|---|---|---|
| Spoofing | Simulated auth: any well-formed email/password signs in | Accepted: no real identity claimed; passwords never stored | DEMO_MODE label + entry-point gate when off (BB-017; sign-in/sign-up/demo entry refuse — not a whole-app fail-closed guarantee, hydration purge + signed-in mutator guards, RC-001/002) | Server-verified OTP/OAuth, sessions, verified donor identity |
| Tampering | Modified client reads/edits local state incl. all phones; fake accept via simulation | Accepted: fictional data, simulation labelled | Guarded idempotent reducer (BB-001); validated hydration (BB-008) | Server-authoritative state, signed requests, audit log |
| Repudiation | No server log of who accepted/donated | Accepted: demo history only | In-app history + local logger ring buffer (BB-010; scrubber limits below) | Server audit trail with consent records |
| Information disclosure | Client-resident phones; plaintext storage; shared-device retention; logs | Main demo risk if real data entered | Fictional seed; reveal gate + hide on closure (BB-004); sign-out isolation + Delete my data (BB-015); logger drops PII-looking/non-identifier keys and redacts non-token string values whole (BB-010; defence-in-depth, not PII-safe — see exact limits below) | Server-side phone withholding; encrypted Keystore/Keychain storage; data-retention policy |
| Denial of service | Corrupt payload white-screens app; double-submit corrupts counts; unbounded inputs/arrays | Low | Error boundary + reset; safe-refuse hydration; disabled buttons; maxLength caps; payload/collection/string caps on hydrate+import (RC-005) | Rate limits, fake-request controls (proposal §16), moderation |
| Elevation of privilege | Debug-signed release APK; committing a real keystore to public repo | Medium if distributed/committed | README release gate, never distribute (BB-016); `.gitignore` scoped exception (BB-019) | Real keystore outside repo, build fails without it, signed releases only |

## Explicit demo risk acceptance
Accepted **only while all of these hold**: fictional seeded donors,
demo details only, no distribution as a real service, no real phone
numbers stored, simulated auth/responses labelled. If any condition
breaks (real users, real numbers, Play Store/public distribution,
backend added), R-01/R-04/R-05/R-06 in `docs/RISKS.md` become
blocking and this model must be redone before release.

## Out of scope / not claimed
No penetration test, no medical-device assessment, no privacy-law
review has been performed. Hospital/blood-bank screening remains
the medical authority; the app guarantees no supply.

## Exact-guarantee wording (RB-012, 2027-01-01)

Overstated shorthand from round 1 is corrected to what the code
actually guarantees; anything stronger must cite tracking evidence:

- **Not "fail-closed" as a whole app.** `DEMO_MODE=false` makes the
  simulated sign-in/sign-up/demo entry points refuse to create a
  session (logged); a persisted session is not restored and personal
  collections are purged on hydrate, and mutators refuse signed-out
  calls with typed reasons (RC-001/RC-002). Even so, do not claim
  the flag alone makes a device with stored state production-safe:
  storage is plaintext and numbers are client-resident.
- **Not "FK enforcement" / database integrity.** There is no database
  engine. What exists: reducer transition guards, plus hydration/
  import validation (`validateState`) enforcing shape, enums, ranges,
  duplicate ids, duplicate (request, donor) response pairs, orphan
  response/donation/notification references (seeded `demo-user`
  donation history excepted), at most one current-user donor matching
  the signed-in user, units 1–10, response counters ordered, donor
  phone format, no future donation dates. `requesterId` is not
  referentially checked (seeded requesters are not entities).
- **Not "PII-safe" logging.** Exact scrubber behaviour
  (`src/observability/logger.ts`): a field is dropped whole when its
  key is not identifier-shaped (`^[A-Za-z][A-Za-z0-9_]{0,63}$`, so a
  phone/email/name used as a key is dropped, RC-004) or its key
  matches the PII-key pattern (phone/email/name/patient/contact/
  token/cnic/city/…; `errorName` excepted). A string value survives
  only if it is an enum-like single token
  (`^[A-Za-z][A-Za-z0-9_.-]{0,63}$`); anything else — free text,
  names with spaces, emails, and phone formats including dotted and
  parenthesised — is redacted whole as `[redacted]`. Integer values
  with absolute value ≥ 1,000,000 (phone length) are redacted;
  smaller numbers, booleans, and null pass through. The event string
  must be a snake_case token or it is replaced with `invalid_event`,
  so PII cannot ride in the event name. Residual it does **not**
  catch: a single-word name (or other single token) under an
  innocuous key is indistinguishable from an enum token and survives.
  Safety therefore still rests on caller discipline (event names,
  counts, statuses, error names only) with the scrubber as
  defence-in-depth. Current callers follow that discipline; a future
  caller might not.
- **Logger clear is a session boundary (RD-005).**
  `clearLogEntries()` empties the 100-entry ring buffer, zeroes the
  metrics counters, rotates the session id (generation counter keeps
  same-millisecond rotation unique), and resets the per-session
  sequence to 0, so post-clear entries cannot be correlated with or
  ordered against the previous session. It runs on sign-out, on
  Delete my data, and on error-boundary reset (RD-004: the provider's
  queued reset handler clears it after the ordered storage removal
  succeeds; App.tsx's no-provider fallback clears it after its direct
  removal). The session id is random, not derived from user data, and
  is never persisted; buffer and counters are volatile in-memory only.
- **Diagnostics share is a second egress path.** Settings →
  "Share diagnostics" sends `formatDiagnostics()` through the OS
  share sheet with no confirmation step (unlike data export, which
  confirms first). The dump contains exactly: the current session id,
  buffered-entry count/capacity, metrics totals by level, evicted
  count, top-10 event names with counts, and each retained entry's
  seq, timestamp, level, event name, and already-scrubbed fields. It
  adds no data beyond the buffer, so its disclosure risk is bounded
  by the scrubber limits above (a surviving single-token value would
  be shared), plus session-id/activity-pattern disclosure to whoever
  receives it. Treat a diagnostics dump as share-with-care, not as
  guaranteed PII-free.

## Data-flow diagram (text, RB-020)

```text
 [User] --forms--> [Screens] --useAppActions/useAppSelector--> [State layer:
                                                       provider + pure reducer]
                                                       |        |
                                          rank/validate|        |debounced save
                                                       v        v
                                              [Domain pure fns] [AsyncStorage
                                               matching/lifecycle  plaintext JSON,
                                               canRevealContact]   allowBackup=false]
 [Screens] --tel: intent--> [OS dialer]        (no permission)
 [Settings] --Share sheet--> [Other apps/people]  EXPORT (signed-in only):
                                                    entered details incl. own
                                                    phone/patient codes;
                                                    seeded phones redacted;
                                                    SHA-256 checksum (warned)
 [Settings] <--paste JSON-- [User]              IMPORT: caps + checksum +
                                                    validated whole, rejected
                                                    if corrupt; undo snapshot
 [App code] --logger--> [100-entry ring buffer + dev console only]
 [Settings] --Share sheet--> [Other apps/people]  DIAGNOSTICS (no confirm):
                                                    session id, metrics,
                                                    top events, retained
                                                    entries w/ scrubbed
                                                    fields (see limits)
 [Metro dev server] --debug INTERNET--> [App]   (debug builds only;
                                                    release: no network)
 [GitHub public repo] <--source/docs-- [Student] (binaries pending RD-031 push)
```
Trust boundaries are the numbered list above. Entered data leaves
the device in release builds only via the two user-initiated share
paths: data export (confirmation warning first) and diagnostics share
(no confirmation; scrubbed-buffer contents only, limits above).

## Risk scoring and owners (RB-020)

Likelihood × impact, qualitative judgement for the demo scope
(1=low, 2=medium, 3=high; score = product). Owner = who can act.

| Threat (STRIDE row) | L | I | Score | Owner | Residual action |
|---|---|---|---|---|---|
| Spoofing (simulated auth mistaken for real) | 2 | 2 | 4 | Student | Keep demo label; entry-point + hydrate/mutator guards (RC-001/002); real auth before any real use |
| Tampering (modified client / edited local state) | 1 | 2 | 2 | Student | Validation + guarded reducer; server authority in production |
| Repudiation (no audit trail) | 2 | 1 | 2 | Student | In-app history; server audit in production |
| Information disclosure (client-resident phones, plaintext, shared device) | 2 | 3 | 6 | Student | Fictional data only; sign-out/delete; server withholding + encryption in production |
| **Data export disclosure** (export JSON shared to wrong place; entered phone/patient details) | 2 | 3 | 6 | User (shares) / Student (warnings) | Confirmation + in-file warning; seeded phones redacted, signed-in only, checksum (integrity, not encryption); treat exports as sensitive files |
| **Diagnostics disclosure** (dump shared to wrong place; session id + activity pattern + any scrubber-surviving token) | 1 | 2 | 2 | User (shares) / Student (scrubber) | Scrubbed-at-write fields, volatile buffer, clear rotates session/seq (RD-005); no confirmation step — share-with-care wording in Settings is the residual action if a future caller logs tokens |
| **Malicious/corrupt import** (tampered JSON pasted into restore) | 1 | 2 | 2 | Student | Caps + checksum + same validation as hydration, reject-whole, undo snapshot; no code execution path from import |
| Denial of service (corrupt payload, double-submit, unbounded input/arrays) | 1 | 2 | 2 | Student | Safe refuse, error boundary, input caps, payload/collection/string caps (RC-005) |
| Elevation of privilege (debug-signed release, real keystore committed) | 1 | 3 | 3 | Student / User (push approval) | RD-018 enforced signing gate (release packaging fails by default); never distribute debug-signed build; `.gitignore` keystore/`.env*`/`*.p8`/`*.key`/`*.mobileprovision` rules (RD-017); real keystore outside repo |
