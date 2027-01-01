# ADR-0003 — Local-first AsyncStorage, no backend in MVP

Status: Accepted · Recorded: 2027-01-01

## Context
Semester MVP must demonstrate the full flow on one phone, offline,
with no accounts, paid services or real users (proposal §13/§18).

## Decision
No backend. State persists as a versioned JSON envelope
(`{schemaVersion: 1, state}` under key `bloodbridge-state-v1`) in
AsyncStorage, fully validated on hydration; corrupt/future-schema
payloads are refused safely without overwriting stored data (BB-008).
Save failures surface in a banner with retry (BB-007).

## Alternatives considered
- Firebase / Node+PostgreSQL backend — rejected for MVP: network/
  account dependency would break the offline viva demo; kept as
  production roadmap only.
- SQLite — rejected: state is one aggregate document; no query need
  justifies schema/migration machinery at this scale.

## Consequences
### Positive
- Full flow demonstrable offline on one phone; no accounts, paid
  services, or network dependency; validated safe-refuse hydration.
### Negative / accepted costs
- Single-device only; payload is **plaintext** JSON in the app sandbox
  (`allowBackup=false`); sign-out isolation + Delete my data mitigate
  shared-device bleed (BB-015).
- Data loss on uninstall/device loss is accepted for the demo
  (see `docs/RISKS.md`).
- Production requires encrypted Keystore/Keychain-backed or
  server-side storage — no fake encryption.

## Decision drivers (RC-018, recorded 2027-01-01)
- Offline viva demo on one phone; no accounts, paid services or network
  dependency (proposal scope).
- State is one aggregate document; no query pattern justifies SQLite
  schema/migration machinery at demo scale.
- Corrupt/future payloads must refuse safely without destroying the
  stored copy (safe-refuse over silent reset).

## Open questions
- Production storage: encrypted Keystore/Keychain-backed local store vs
  server-side storage with auth/field ACL — undecided, blocking for any
  real personal data (see docs/DATA-SCHEMA-AND-BACKUP.md).
- Schema evolution beyond the current version: RC-030 added a stepwise
  migration registry; each future version still needs its own step +
  test, and export compatibility across versions is not promised.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Trigger: any real personal data] Encrypted/server storage design +
  superseding ADR first; plaintext demo storage is then blocking.
- [Trigger: schemaVersion bump] Add a stepwise migration + test per
  version (RC-030 registry); export compatibility is not promised.
