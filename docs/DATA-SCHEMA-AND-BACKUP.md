# BloodBridge — Data schema, export and backup stance (BB-037)

Local-first semester MVP: one device, one AsyncStorage key, fictional
seed data plus whatever the user types in demo forms. This document is
the schema contract and the deliberate backup position — including what
is **not** backed up and why.

## Storage contract

- Key: `bloodbridge-state-v1` (AsyncStorage, app sandbox).
- Payload: envelope `{ schemaVersion: 1, state: PersistedState }`
  (`src/state/persistence.ts`). Legacy bare-state payloads (schema 0)
  and older envelopes migrate stepwise (RC-030, below) and are
  accepted only after full validation of the migrated result.
- Validation on load: every entity, field, enum, range, date and
  duplicate id is checked; unknown fields are stripped. Corrupt,
  malformed or newer-schema payloads are **refused**: fresh seeded demo
  data is shown, autosave stays blocked so the stored payload is not
  overwritten, and the user explicitly chooses to replace it
  (PersistenceBanner). Save failures surface the same way — never silent.
- Passwords are never stored (form state only), so they are never in
  storage or exports.
- Storage is **unencrypted plaintext** JSON. Mitigations are only the
  app sandbox and `android:allowBackup="false"`. Use demo details.

## Schema migration (RC-030)

`migratePersistedState(fromVersion, rawState)` in
`src/state/persistence.ts` is a stepwise chain: a registry maps each
version N to a pure transform producing the raw shape of N+1, applied
in order until the current `SCHEMA_VERSION`, after which the result
must still pass full `validateState` — migration is a shape
transform, never a validation bypass. Today the chain has one step,
0 -> 1 (schema 1 introduced the envelope; the state shape did not
change, so the step is the identity). Refused, never guessed:
negative/non-integer versions, versions newer than this build, and
any missing step in the chain. Adding a future schema version means
bumping `SCHEMA_VERSION`, adding the N -> N+1 step (structural
defaults only, documented at the step; never invent user data), and
adding a migration test from the old version
(`__tests__/persistence-migration.test.ts` is the pattern). Exports
still require the current `schemaVersion` on import — an old export
is refused whole rather than silently transformed, because its
checksum was computed over the old shape.

## Plaintext-storage risk (RC-030)

The on-device payload is **unencrypted plaintext JSON** in
AsyncStorage (an app-private SQLite/file store). Exact exposure:

- Other apps on a non-rooted device cannot read it (Android app
  sandbox), and `android:allowBackup="false"` keeps it out of cloud
  backup and device-transfer.
- Anyone with the unlocked device, root/jailbreak access, a forensic
  image, or `run-as`/debug access to a debuggable build **can read
  everything**: entered names, phone numbers, patient codes,
  hospitals, donation dates. There is no at-rest encryption, no
  per-field protection, and no tamper evidence on the stored payload
  (validation catches malformed data, not a well-formed edit).
- This is acceptable only because the MVP is a seeded demo and the
  UI says to use demo details. It is **not** acceptable for real
  donor/patient data.

Production requirement (gate, not a suggestion): before any real
personal data is stored, move persistence to encrypted storage with
keys in the Android Keystore / iOS Keychain (e.g. SQLCipher or an
encrypted MMKV/Keychain-backed store from a vetted library), or to
server-side storage with authentication and field-level access
control; add tamper evidence; and re-run the threat model. A
home-grown cipher or hard-coded key does not satisfy this gate.

## Schema (`PersistedState`, from `src/domain/types.ts`)

| Collection | Fields (key ones) | Notes |
|---|---|---|
| `user` | id, name, email, phone, role, bloodGroup, city, area, availability | Single signed-in demo user or null |
| `donors` | id, name, bloodGroup, city, area, distanceKm, phone, availability, lastDonationDate, totalDonations, responseSuccess/Total, verified, isCurrentUser? | Seeded fictional + signed-in user mirrored in for donor/both roles |
| `requests` | id, requesterId, patientCode, bloodGroup, unitsNeeded, hospital, city, area, urgency, requiredBy (ISO), contactPerson, notes, status, createdAt | Status: searching/accepted/fulfilled/cancelled/expired |
| `responses` | id, requestId, donorId, matchScore, status, respondedAt | Status: pending/accepted/declined/arrived/donated/closed; duplicate (request, donor) pairs rejected by hydration/import validation (not a database unique constraint) |
| `donations` | id, donorId, requestId?, date, hospital, bloodGroup, units | History records |
| `notifications` | id, title, body, createdAt, read, requestId? | Simulated in-app notifications |
| `settings` | cooldownDays | Configurable eligibility cooldown |
| `ownLastDonationDate` | ISO date or null | Signed-in user's last donation |

Relationships are by id reference (`requestId`, `donorId`,
`requesterId`); there is no database engine and no foreign-key
enforcement in the database sense. What exists is reducer transition
guards plus hydration/import semantic validation (orphan
response/donation/notification references rejected, seeded
`demo-user` donation history excepted; `requesterId` not
referentially checked — see THREAT-MODEL exact-guarantee wording). Deliberate divergences from
the proposal data model: match score breakdown is computed, not stored;
notifications have no `userId` (single-user device); role is a single
value, not `roles[]`; no separate DonorProfile entity.

## Constraint-equivalence map (RD-025)

There is no database engine in this build, so there are no engine
constraints to claim. What exists is application-level validation at
the two untrusted-input boundaries (hydration and import, both
funnelling through `validateState`, `src/state/stateValidation.ts:214`)
plus guarded reducer transitions for in-app writes
(`src/state/reducer.ts:251`). The map below states, per engine
constraint class, the closest equivalent that actually exists and
where the equivalence stops. It was checked against the validation
code for this item; no real gap requiring a new test was found
beyond the stated non-equivalences, which are documented limits,
not defects to test around.

| Engine constraint | Equivalent in this build | Where it stops (not equivalent) |
|---|---|---|
| Column types / NOT NULL | Every field type-checked and reconstructed from known fields only (`fieldValidation.ts`: `reqString`/`reqBool`/`reqNumber`/`reqEnum`/`reqDateTime`); missing/wrong-typed fields refuse the whole payload; unknown fields are stripped, not stored | Validation runs at hydrate/import boundaries only. In-app writes are trusted to the reducer/actions; `serializeState` does not re-validate, so a hypothetical in-app bug could persist a state the next hydrate would refuse (safe-refuse + banner is the backstop) |
| CHECK constraints (ranges/enums) | Enums closed (blood group, role, availability, urgency, request/response status); ranges: `unitsNeeded`/donation `units` 1–10 integer, `matchScore` 0–100, `distanceKm` 0–1000, `totalDonations` 0–10000 integer, `cooldownDays` 1–365 integer, counters non-negative integers with `responseSuccess ≤ responseTotal`; string cap 2,000 chars, datetime cap 64 chars; no future donation/last-donation dates; `requiredBy` after `createdAt`; past-event timestamps not future (24 h clock tolerance) | No cross-field status consistency check (e.g. a `fulfilled` request whose donated units do not reach `unitsNeeded` is shape-valid; status is derived/guarded in-app by the reducer, not re-derived on hydrate). No email-format check on `user.email` (string only; donor/user phone format *is* checked, `03xx-xxxxxxx`) |
| PRIMARY KEY / UNIQUE | Duplicate `id` within each collection refused (`checkUniqueIds`); duplicate (request, donor) response pairs refused; at most one `isCurrentUser` donor, matching the signed-in user | No uniqueness on natural keys (email, phone): two donors may share a phone in imported state. Uniqueness is checked at the boundary, not maintained by an index — nothing prevents an in-app path from constructing duplicates except reducer guards |
| FOREIGN KEY | Orphan references refused: response→request/donor, donation→donor (seeded `demo-user` history excepted) and →request when non-null, notification→request when non-null | `requesterId` is **not** referentially checked (seeded requesters are not entities), so a request can name a non-existent requester. No cascade/restrict semantics: deletion is whole-state sign-out/delete, not row-level |
| Transactions / atomicity | Whole-blob write: state serialises to one AsyncStorage value via an ordered write queue (saves, delete and error-boundary reset serialised, RD-004), so readers never see a half-written multi-table state | No multi-writer concurrency control, no isolation levels, no rollback of a partially applied *user* operation beyond the in-memory pre-restore snapshot (import only, owner-bound, RD-002). A failed save surfaces via banner + retry; it is not retried transactionally |
| Indexes / query performance | Collections capped (donors/requests/notifications 1,000; responses/donations 5,000) and payload capped at 2,000,000 chars, so linear scans stay bounded at demo scale; ranking is synchronous over ≤1,000 donors | No indexes, no query planner; caps are a demo-scale bound, not a scaling strategy. A real donor pool needs indexed server-side search (ARCHITECTURE decomposition table) |
| Schema versioning / migrations | `schemaVersion` envelope + stepwise migration chain, migrated result fully re-validated, newer/unknown versions refused (`persistedEnvelope.ts`) | Single-step chain today (0→1 identity); no online migration, no expand/contract — acceptable only because one device holds the only copy |
| Encryption / access control | App sandbox + `allowBackup=false`; signed-in guards on mutators/export/import (sign-out/delete deliberately excepted) | Plaintext at rest, no per-row/per-field access control, client-resident phones. Production gate below; nothing here is equivalent to engine-level encryption or row security |

### Production engine/constraint requirements (gates, not built)

Before real data: a server-side database (or encrypted on-device
engine) providing, at minimum — real primary/foreign keys including
`requesterId`, unique constraints on account identity, CHECK
constraints mirroring the ranges/enums above plus status-consistency
rules, transactional multi-entity writes with concurrency control,
indexes for matching/search, versioned migrations with rollback,
encryption at rest with Keystore/Keychain/KMS-held keys, field-level
access control with server-side phone withholding, and an append-only
audit log. The validation map above is the specification those
constraints must preserve, not a substitute for them.

## Export (user-initiated)

Settings → **Export my data (JSON)** → confirmation warning → system
share sheet. Format (`buildExport` in `src/state/persistence.ts`):

```json
{
  "app": "BloodBridge",
  "exportVersion": 1,
  "schemaVersion": 1,
  "exportedAt": "<ISO datetime>",
  "demo": true,
  "redacted": ["seeded donor phone numbers"],
  "warning": "Demo export: your entered details on this device, including your phone number and patient codes. Seeded demo donor phone numbers are redacted. Store and share it accordingly.",
  "checksum": "sha256:<hex over canonical state>",
  "state": { "…PersistedState…" }
}
```

Field notes (exact shape from `buildExport`,
`src/state/exportFormat.ts:35`, RD-021): `redacted` is an array of
strings naming what was minimised — currently exactly
`["seeded donor phone numbers"]`; the redaction itself replaces each
seeded (non-current-user) donor phone inside `state.donors` with the
placeholder `0300-0000000` (`REDACTED_SEEDED_PHONE`), so a redacted
export still passes import validation. `demo` is always `true` in
this build. `checksum` is `sha256:` + hex over the canonical form of
the minimised `state`. Pretty-printed unless that would exceed the
2,000,000-char import cap, in which case compact JSON is emitted;
if even compact exceeds the cap, export refuses explicitly (RD-006)
rather than handing out a file this app would reject on restore.

The export contains anything entered on the device, including the
signed-in user's own phone number and patient details, plus the
seeded donor records with their phone numbers **redacted** to a
fictional placeholder (`redacted` field in the file) — hence the
confirmation and the warning inside the file. Export requires a
signed-in user and is logged by counts only, never contents.

## Import / restore (RB-022)

Settings → paste export JSON → **Import / restore data** → confirmation.
`parseExport` (`src/state/persistence.ts`) checks the `app`,
`exportVersion` and `schemaVersion` markers, then validates the embedded
state through exactly the same shape + semantic validation as hydration
(`validateState`, shared by `parsePersistedState`): field/enum/range/date
checks, duplicate ids, duplicate (request, donor) response pairs, orphan
request/donor references, at most one `isCurrentUser` matching the
signed-in user, `unitsNeeded` 1–10, `responseSuccess ≤ responseTotal`,
Pakistani mobile format for donor phones, and no future donation dates.
A corrupt or tampered import is **rejected whole** — live state is left
untouched and only field-path issue names are shown/logged, never values.
On success the state is replaced whole via the `HYDRATE` transition
(expiry sweep + current-user donor sync re-run) and autosave persists it.
Restore drill is test-proven: export → import → state equal, plus
negative cases, in `__tests__/data-import.test.ts`. Import is a paste
flow (no file-picker dependency in the MVP); treat an imported file with
the same care as an export — it contains phone numbers/patient details.
Export/import both require a signed-in user (RC-001), and payload,
collection and string sizes are capped (RC-005).

Integrity (RC-006): the export carries a SHA-256 `checksum` over the
canonical form of `state`, verified on import before validation — a
corrupted or casually tampered file is refused whole
(`checksum_mismatch`). Exports made before the checksum existed have
no `checksum` field; they still restore (refusing them could destroy
the user's only copy) and the UI labels them as older exports without
an integrity checksum. Before a restore replaces state, an in-memory
snapshot of the current state is taken; **Undo last restore** in
Settings rolls back to it (single-use, discarded on sign-out/delete,
never persisted — a second plaintext copy on disk would double
exposure).

## Encryption decision (deliberate, RC-006)

Exports are **not encrypted**, and that is a recorded decision, not
an oversight:

- The checksum above is integrity only. It is not authenticity
  (anyone can recompute it) and not confidentiality.
- Real export encryption needs key management this demo does not
  have: a passphrase-derived key (KDF + AEAD) with a recovery story,
  or keystore-backed keys that do not survive device loss. Bolting
  on a home-grown cipher or a hard-coded key would be fake security —
  worse than an honest plaintext warning, because it invites users
  to share the file carelessly.
- The mitigations that do exist: export is user-initiated behind a
  confirmation, the warning travels inside the file, seeded donor
  phones are redacted, `allowBackup="false"` keeps the payload out
  of cloud backup, and the UI says to use demo details, not real
  patient information.
- Production requirement (unchanged): passphrase-encrypted export
  (standard KDF + AEAD from a vetted library) or account-based
  backup over TLS with server-side access control, plus encrypted
  on-device storage. Until then, treat an export file exactly like
  the phone numbers and patient codes it contains.

## Backup stance (deliberate)

- **No cloud/platform backup**: `allowBackup="false"` keeps the
  plaintext payload out of Android cloud backup and device-transfer.
  For fictional demo data, privacy beats recoverability; backing up
  plaintext PII-shaped data to a cloud account would be the worse
  trade.
- **No automatic on-device backup copy**: a second plaintext copy
  doubles exposure for data that is either fictional (re-seedable via
  Reset demo data) or demo-typed. The RC-006 pre-restore snapshot is
  in-memory only for the same reason. The one recovery copy that exists is
  the refused-payload preservation above: a payload the app cannot
  validate is kept untouched until the user decides.
- **Uninstall = data loss**, by design. The export above is the
  portability path if a copy is wanted before uninstalling.
- **Reset / delete / sign-out** are the data lifecycle actions:
  Reset demo data restores the seed; Delete my data erases the stored
  payload and signs out; sign-out clears entered data and restores
  fictional seed only (BB-015).

RTO/RPO consequence of this stance (RC-021): demo RTO for state
failures is one in-app recovery action; demo RPO for entered data is
total loss on uninstall/device loss (or age of the last manual
export), zero for re-seedable fictional data. Full statement and the
real-deployment targets (RTO ≤ 4 h, RPO ≤ 15 min, drilled restores —
targets, not built) are in `docs/ARCHITECTURE.md` § Availability.

## Retention, offsite and encryption policy (RD-021)

### Demo procedure (what exists today — manual, by design)

There is no automatic, scheduled or offsite backup in this build,
and none is simulated. The only copy mechanism is the manual export
above. Demo procedure for whoever holds the device:

1. Before uninstalling, resetting, or handing the device over:
   Settings → Export my data (JSON) → confirm → save the file
   somewhere you control. Treat the file as sensitive: it contains
   entered phone numbers and patient codes in plaintext.
2. Keep at most the copies you need; delete older exports rather
   than accumulating plaintext copies. There is no in-app retention
   timer and no automatic expiry — deletion is manual and is the
   holder's responsibility.
3. To restore: Settings → paste the JSON → Import/restore →
   confirm. A corrupt/tampered file is rejected whole; Undo last
   restore is offered only when a snapshot could be retained for
   the importing user (RD-002/RD-006), and the UI says so honestly.
4. If no export was taken, uninstall/device loss is total loss of
   entered data (re-seedable fictional data excepted). That is the
   recorded demo RPO, not a defect to paper over.

### Production policy (requirements, none of it built or claimed)

Before any real personal data is stored, a production deployment
must define and implement, as gates rather than aspirations:

- **Retention:** a written retention schedule per data class
  (account, request, donation history, logs) with maximum ages,
  automated deletion/anonymisation at expiry, and a user-initiated
  deletion path whose completion is verifiable (including backups
  expiring within a stated window after deletion).
- **Offsite:** automated backups copied off the primary device/
  server to a separate failure domain (different account/region),
  on a stated schedule meeting the recorded targets (RTO ≤ 4 h,
  RPO ≤ 15 min — targets in `docs/ARCHITECTURE.md` § Availability,
  not built), with restore drills on a stated cadence and recorded
  results (see `docs/RUNBOOK.md` drill catalogue; owner drills are
  RD-033 and are not claimed run).
- **Encryption:** backups and exports encrypted with a standard
  KDF + AEAD from a vetted library (passphrase-derived) or
  account-based backup over TLS with server-side access control and
  keys in Android Keystore / iOS Keychain or a managed KMS — with a
  key-recovery/rotation story. A home-grown cipher, hard-coded key,
  or renamed plaintext does **not** satisfy this policy; until it
  is implemented, exports stay honestly labelled unencrypted.
- **Integrity/authenticity:** signed or MAC-authenticated backups
  (the current SHA-256 checksum detects corruption only), plus
  access logging for backup read/restore operations.
- **Verification:** periodic restore-into-clean-environment tests
  proving a backup actually restores, not merely that a file was
  written; failures alert (RD-022 production requirements).

## Production requirements (not MVP)

Encrypted storage (Keystore/Keychain-backed) or server-side storage
with field-level access control; server-side contact withholding;
account-based backup/restore with retention and deletion policy;
account-based import/restore (local paste-import exists, RB-022); audit log. None of
this is claimed for the semester build.
