# BloodBridge — Security Audit Context Dossier (RD-020)

Recorded 2027-01-01 (round 4). Purpose: one orientation page for a
security auditor — trust boundaries, invariants with the code that
enforces each (or an explicit "nothing found"), accepted demo risks,
and open questions. It complements, and does not replace,
`docs/THREAT-MODEL.md` (STRIDE-lite, exact-guarantee wording, DFD,
risk scores) and `docs/RISKS.md`. Scope is the local-first semester
demo: fictional seeded donors, simulated auth/responses, no backend,
no network code in the release build. Nothing here claims production
security. Test counts are not quoted; they live in
`docs/FIX-TRACKING-4-2027-01-01.md`.

## Trust boundaries

| # | Boundary | What crosses it | Enforcement / honest limit |
|---|---|---|---|
| B1 | UI ↔ app logic | Display of donor phone numbers | `canRevealContact(response, request)` (`src/domain/lifecycle.ts:16`) gates **display only**. All numbers are client-resident in seed/state, so this is not a data boundary (ADR-0005); a modified client can read every number. |
| B2 | App ↔ device storage | Whole state as one JSON payload, key `bloodbridge-state-v1` (`src/state/persistenceTypes.ts:18`) | AsyncStorage app sandbox + `android:allowBackup="false"`. **Plaintext, unencrypted** (ADR-0003); rooted/forensic/unlocked-device access reads everything. |
| B3 | App ↔ network | Nothing in release builds (INTERNET only in the debug overlay for Metro) | User-initiated egress only: `tel:` dialer intent, data-export share sheet, diagnostics share sheet (THREAT-MODEL DFD). No analytics/crash backend. |
| B4 | Untrusted input → app | Pasted import JSON; stored payload on hydrate | Size caps before parse (`MAX_PAYLOAD_CHARS`, `src/state/persistenceTypes.ts:29`), SHA-256 checksum verified before validation (`src/state/exportFormat.ts:95` `parseExport`), whole-state shape+semantic validation (`src/state/stateValidation.ts:214` `validateState`), reject-whole on any issue, field-path issues only (never values). |
| B5 | Repo ↔ public | Source and docs are public | Debug keystore is a public template key; real keystores/passwords must never enter the repo (`.gitignore` rules incl. `*.p8`/`*.key`/`*.mobileprovision`, RD-017). Release packaging now **fails** without real signing config or an explicit debug-signed acknowledgement (RD-018, source-verified; no Gradle run in the build VM). |
| B6 | Demo ↔ production | `DEMO_MODE` flag (`src/config.ts:18`, currently `true`, hardcoded) + persistent demo strip | Entry-point gate only — see invariant I-2. Crossing to production requires real auth, server-side phone withholding and encrypted storage, not a flag flip (ADR-0007). |

## Invariants — statement, enforcement, evidence

Each invariant is worded as strongly as the code supports, no
stronger. "Nothing found" means no enforcing mechanism exists and the
property must not be claimed.

| ID | Invariant (exact) | Enforced by | Not guaranteed |
|---|---|---|---|
| I-1 | A donor phone is **displayed** only after that donor accepts that request, and hidden again when the request closes (fulfilled/cancelled/expired). | `canRevealContact` (`src/domain/lifecycle.ts:16-31`): request must be `searching`/`accepted` and response `accepted`/`arrived`/`donated`; both display sites call it (`src/screens/DonorScreens.tsx:192`, `src/screens/RequestScreens.tsx:284`). | Confidentiality of the number itself: **nothing found** withholds `donor.phone` from presentation code or the bundle/state (B1). Safe only because seeded numbers are fictional. |
| I-2 | With `DEMO_MODE=false`, simulated sign-in/sign-up/demo entry refuse to create a session; a persisted session is not restored and personal collections are purged on hydrate; signed-out mutators refuse with typed reasons. | Entry gate `src/state/authActions.ts:20`; hydrate/SET_USER refusal `src/state/reducer.ts:255,300`; `requireSignedIn` (`src/state/guards.ts:12`) called by request/profile actions and export/import/undo (`src/state/AppContext.tsx:438,461,522`). | Whole-app "fail-closed": storage stays plaintext and numbers client-resident even with the flag off. `signOut` and `deleteMyData` are deliberately **not** signed-in-guarded (erasure must work signed-out; `src/state/AppContext.tsx:340,418`) — so "every mutating API requires sign-in" is false without that exception. |
| I-3 | Passwords are never stored or exported. | Password exists only in form state; `PersistedState` has no password field (`src/state/persistenceTypes.ts:45-54`), so storage/export cannot contain one. | Nothing about password quality/verification — auth is simulated (any well-formed email/password signs in while `DEMO_MODE=true`). |
| I-4 | Corrupt, oversized, newer-schema or semantically invalid stored/imported state is refused whole; a refused stored payload is not overwritten until the user chooses. | Caps (`persistenceTypes.ts:29-43`), depth-capped canonicalisation (`src/state/checksum.ts:152,158`, RD-003), `validateState` semantic checks, safe-refuse hydration + PersistenceBanner. | Tamper evidence on the stored payload: a well-formed edit passes validation (no MAC/signature at rest). Export checksum is integrity against corruption/casual tampering, **not authenticity** (anyone can recompute it) and not encryption. |
| I-5 | Sign-out clears entered personal data and restores the fictional seed; Delete my data additionally removes the storage key; the log buffer and pre-restore undo snapshot do not survive either. | `signOut`/`deleteMyData` (`AppContext.tsx:340,418`) clear buffer+snapshot, ordered write queue prevents a queued save resurrecting erased data; undo snapshot is bound to the importing user and discarded on mismatch/sign-out/delete (RD-002). | Erasure from device backups/forensic remnants: `allowBackup=false` covers cloud backup/device-transfer only; flash-level remnants are out of scope. |
| I-6 | Log entries carry event names, counts, statuses and error names only — scrubbed at write time. | `src/observability/logger.ts`: non-identifier keys dropped whole, PII-pattern keys dropped (`errorName` excepted), non-token string values redacted whole, integers ≥ 1,000,000 redacted, event must be a snake_case token; clear rotates session id and resets sequence (RD-005). | "PII-safe": a single-word name under an innocuous key is indistinguishable from an enum token and survives. Safety rests on caller discipline with the scrubber as defence-in-depth (THREAT-MODEL exact wording). |
| I-7 | Matching never ranks an incompatible, unavailable, in-cooldown, declined, committed or out-of-radius donor; weights are 35/30/15/12/8 and the B+ demo ranks 98/75/72. | Pure domain filters+scoring (`src/domain/matching.ts:26,154,229`), exhaustive 64-combination compatibility tests, canonical demo pinned in tests. | Medical correctness: compatibility chart is uncited externally (see `docs/proposal/ADDENDUM-2027-01-01.md`, RD-024); eligibility is a configurable 90-day cooldown only — no age/weight/haemoglobin/health screening. Hospital screening remains final. |
| I-8 | Reducer transitions are guarded and idempotent: illegal/duplicate transitions do not double-count donations or resurrect closed requests. | Pure guarded reducer (`src/state/reducer.ts:251`), time/ids injected, transition tests. | Multi-device consistency: single-device local state only; no server authority, no audit trail of who accepted/donated. |

## Accepted demo risks (labelled, production-gated)

Accepted **only while** seeded data stays fictional, only demo
details are entered, and the build is not distributed as a real
service. Each becomes blocking the moment real users, real numbers,
public distribution or a backend enter (THREAT-MODEL invalidation
conditions; `docs/RISKS.md` R-01/R-04/R-05/R-06):

1. **Simulated auth** — any well-formed email/password signs in;
   `DEMO_MODE=true` is hardcoded in `src/config.ts:18`.
2. **Client-resident donor phones** — display gate only (I-1).
3. **Plaintext AsyncStorage** — no at-rest encryption (B2).
4. **Unencrypted export** — deliberate decision, no fake encryption;
   checksum is integrity only (I-4; policy in
   `docs/DATA-SCHEMA-AND-BACKUP.md`, RD-021).
5. **Debug-signed release** — gated so release packaging fails
   without real signing config or explicit acknowledgement (RD-018),
   but the debug key itself is public; never distribute.
6. **Volatile diagnostics** — 100-entry in-memory ring buffer, no
   alerting/durable sink (RD-022); process death loses it.
7. **No device/render proof yet** — owner acceptance remains blocked
   (RD-033); no on-device security claim is made.

## Open questions for an auditor

- Merged Android manifest cleartext-traffic value in the release
  build: not verified in this VM (no Android SDK); verify on the
  owner machine/CI before any distribution claim.
- Dependency advisories: `npm audit` is registry-blocked (403) in
  the build VM; the CI audit gate (RD-015) gives the first real
  result after the approved push (RD-031). No "audited clean" claim
  exists until then.
- Whether the diagnostics share path needs a confirmation step like
  data export (currently none; risk scored L1×I2 in THREAT-MODEL).
- Instructor name and editable proposal source remain unconfirmed
  (RD-032) — documentation risk, not a code risk.
