# ADR-0006 — Configurable donation cooldown (default 90 days)

Status: Accepted · Recorded: 2027-01-01

## Context
Donation-interval guidance varies by authority (proposal references
WHO FAQ and Punjab Blood Transfusion Authority guidance; see
`docs/REFERENCES-AND-SUCCESS-CRITERIA.md` for sourcing status). The
app must not hard-code a medical rule or replace hospital screening.

## Decision
Cooldown is a setting, default **90 days**, editable in Settings;
next-eligible date = last donation + cooldown, boundary-tested.
Medical disclaimer shown in app/README/proposal.

## Alternatives considered
- Hard-coded fixed interval — rejected: presents a design constant as
  medical authority.
- No eligibility check — rejected: eligibility is a hard filter and
  8-point score factor in the canonical proposal (ADR-0000).

## Consequences
### Positive
- No design constant is presented as medical authority; the interval
  is explicit, editable, and boundary-tested.
### Negative / accepted costs
- A wrong user-set cooldown can mis-rank eligibility; hospital/blood-
  bank screening remains final.
- Production needs medically governed, non-user-editable rules.

## Decision drivers (RC-018, recorded 2027-01-01)
- Donation-interval guidance varies by authority; hard-coding one
  interval would present a design constant as medical authority
  (sources fetched and date-stamped under RC-016).
- Eligibility is a hard filter + 8-point score factor in the canonical
  proposal, so some interval must exist.
- Default 90 days is a chosen constant, more conservative than every
  interval cited in docs/REFERENCES-AND-SUCCESS-CRITERIA.md — it is not
  sourced from WHO/PBTA and must not be claimed as such.

## Open questions
- Production rules must be medically governed and non-user-editable;
  the governing authority/process is undecided.
- Age/weight/haemoglobin/health screening is not implemented; whether
  a production version self-screens or defers entirely to the blood
  service is undecided.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Trigger: production scope] Medically governed, non-user-editable
  eligibility rules with a named governing authority/process.
- [Owner: implementer] Keep the medical disclaimer and the
  "90 days is a chosen constant, not WHO/PBTA-sourced" wording exact.
