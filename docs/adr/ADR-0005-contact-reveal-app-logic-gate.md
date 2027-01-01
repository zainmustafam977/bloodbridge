# ADR-0005 — Contact reveal gated in app logic (demo only)

Status: Accepted for demo scope · Recorded: 2027-01-01

## Context
Headline privacy feature: a donor phone is shown only after that
donor accepts that specific request, and hidden again when the
request closes (BB-004).

## Decision
Domain predicate `canRevealContact(response, request)` gates display
in app logic. Stated honestly (BB-014): every (fictional) number is
client-resident in seed/state, so this is **not a data boundary** —
a modified client could read all numbers. Safe only because seeded
numbers are fictional (`0300-00000xx`).

## Alternatives considered
- Claiming server-grade privacy — rejected: false for a local-first
  build; overstated wording was removed under BB-014.
- No phone display at all — rejected: the reveal moment is core to
  the proposal flow/viva.

## Consequences
### Positive
- The headline phone-after-acceptance flow is demonstrable, and hides
  again on request closure.
### Negative / accepted costs
- Not a data boundary: all numbers are client-resident; a modified
  client could read them. Safe only with fictional seeded numbers.
- Production is blocked on server-side withholding: server returns a
  number only to the requester after acceptance, and stops when the
  request closes. No real phone number may be stored in this build.

## Decision drivers (RC-018, recorded 2027-01-01)
- Phone-after-acceptance is the proposal's headline privacy flow and
  must be demonstrable in the demo.
- Honesty over appearance: an app-logic gate over client-resident
  numbers must not be worded as a data boundary.
- Safe only because every seeded number is fictional.

## Open questions
- Production withholding design (server returns number only to the
  requester after acceptance, stops on closure; audit trail of reveals)
  is required but not designed.
- Whether reveal should also expire on a timer, not only on closure,
  is undecided.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Trigger: any real phone number] Server-side withholding + reveal
  audit design first (superseding ADR); storing real numbers in this
  build stays prohibited.
- [Open design question] Timer-based reveal expiry vs closure-only —
  decide in the production design, not by editing this ADR.
