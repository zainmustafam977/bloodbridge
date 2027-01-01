# ADR-0007 — Explicit DEMO_MODE gate, fail-closed simulated auth

Status: Accepted · Recorded: 2027-01-01

## Context
Simulated auth (any well-formed email/password, passwords never
stored), seeded donors and simulated responses are demo-only
behaviour. Audit finding BB-017: fail-open simulated auth was not
build-gated.

## Decision
`src/config.ts` exports `DEMO_MODE=true` + label; a persistent demo
strip labels every screen. With `DEMO_MODE=false`, simulated
sign-in/sign-up/demo entry **refuse** to create a session
(fail-closed, logged as `auth_blocked_non_demo`).

## Alternatives considered
- Implicit demo (no flag) — rejected: the BB-017 finding.
- Build-variant-only gating — rejected for MVP: flag + visible label
  is simpler to demonstrate and test; release signing gate is
  separately documented in README (BB-016).

## Consequences
### Positive
- Simulated behaviour is visibly labelled on every screen and its
  entry points refuse when the flag is off (logged).
### Negative / accepted costs
- Flipping the flag is **not** production: production requires
  server-verified auth (OTP/OAuth + sessions + verified identity),
  server-side contact withholding (ADR-0005) and encrypted storage
  (ADR-0003).
- Release packaging now fails without real signing injected from
  outside the repo or an explicit debug-signed acknowledgement
  (RD-018 enforced gate); a debug-signed artifact remains
  non-distributable. (Consequence updated at RD-029 freeze; the
  decision above is unchanged.)

## Wording correction (RB-012, 2027-01-01)

"Fail-closed" in this ADR's title/decision means the simulated-auth
**entry points** refuse when `DEMO_MODE=false`. It is not a whole-app
production guarantee: hydration session-restore/purge and signed-out
mutator guards are evidenced in the round-3 tracking doc
(RC-001/RC-002) and must not be claimed beyond that evidence.
See THREAT-MODEL exact-guarantee wording.

## Decision drivers (RC-018, recorded 2027-01-01)
- Simulated auth/seeded donors/simulated responses must never fail
  open into a build presented as real (audit finding BB-017).
- The demo must be visibly labelled on every screen (persistent strip),
  not only documented.
- Flag + label is simpler to demonstrate and test than build-variant
  gating at MVP scale; release signing is gated separately.

## Open questions
- Real auth mechanism (OTP vs OAuth + verified identity) is undecided
  production scope.
- Build-variant gating (separate demo/production flavours) remains an
  option if distribution is ever approved; not designed.
- Exact guarantee boundary: entry points refuse with the flag off;
  hydration/mutator guards are evidenced in the round-3 tracking doc,
  not claimed beyond it.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Trigger: any distribution] Real signing (gate now enforced,
  RD-018) + build-variant gating design; debug-signed release must
  never be distributed.
- [Trigger: production scope] Real auth mechanism decision
  (OTP vs OAuth + verified identity) in a superseding ADR.
