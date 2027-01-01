# ADR-0000 — Canonical proposal source

Status: Accepted · Recorded: 2027-01-01

## Context
Two proposal versions existed with conflicting numbers: the polished
16-page PDF (`bloodbridge-complete-project-proposal.pdf`) and a pasted
text version. Building against both would make the matching engine,
demo scenario and viva answers inconsistent.

## Decision
The polished PDF is canonical. Canonical values: match-score weights
compatibility **35** / distance **30** / availability **15** /
response record **12** / eligibility margin **8** (total 100);
demo scenario **B+, 2 units, critical** ranking 98 / 75 / 72;
O- preservation; 90-day configurable cooldown; medical disclaimer.

## Alternatives considered
- Pasted-text version (weights 30/25/15/15/10/5 across six factors,
  A+ demo) — **rejected**: superseded by the polished PDF; its weights
  and demo must not be reintroduced.
- Merging/averaging the two — rejected: no source would match the code.

## Consequences
### Positive
- Code, README and ARCHITECTURE use only the canonical values; tests
  pin 98/75/72, so drift fails the suite.
### Negative / accepted costs
- Any future weight change is a new decision (new ADR + test update),
  not an edit to this record.
- The instructor name on the proposal title page remains
  **unconfirmed** — blocked item RD-032 (carried from RC-032) in
  `docs/FIX-TRACKING-4-2027-01-01.md`; this ADR does not confirm it. Repo-side citations addendum: `docs/proposal/ADDENDUM-2027-01-01.md` (RD-024); PDF not updated.

## Decision drivers (RC-018, recorded 2027-01-01)
- One source of truth for weights/demo so code, tests, README and viva
  answers cannot diverge.
- The polished PDF was the later, complete, formatted artefact; the
  pasted text was an earlier draft with different numbers.
- Testability: canonical values are pinned exactly (98/75/72), so any
  drift fails the suite instead of passing silently.

## Open questions
- Instructor name on the proposal title page remains unconfirmed
  (blocked item in the round-3 tracking doc); this ADR does not settle it.
- Whether the instructor will accept the PDF's weights if their copy
  differs — unknowable until submission; no second version is maintained.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Owner: Baba] Confirm the MAD instructor name and supply an editable
  proposal source — blocked (RD-032); nothing is invented meanwhile.
- [Trigger: any weight/demo change] Write a superseding ADR and update
  the pinned tests in the same change; never edit this record's values.
