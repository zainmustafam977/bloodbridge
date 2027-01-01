# ADR-0004 — Seeded distances and simulated donor responses

Status: Accepted · Recorded: 2027-01-01

## Context
No real donors, GPS or second device are available for the semester
demo, yet ranking-by-distance and the accept→arrive→donate lifecycle
must be demonstrable end to end on one phone.

## Decision
19 seeded fictional Lahore-area donors with seeded `distanceKm`
values; donor responses/notifications simulated in-app and labelled
as simulation in the UI. The matching engine takes `distanceKm` as
data, so a future GPS source replaces the seed without touching
scoring.

## Alternatives considered
- Real GPS/maps now — rejected: out of proposal MVP scope, permission
  and API-key burden, no real donors to locate.
- Real multi-device flow — rejected: needs the backend excluded by
  ADR-0003.

## Consequences
### Positive
- Ranking and the full accept→arrive→donate lifecycle are demonstrable
  and deterministic (98/75/72) on one phone.
### Negative / accepted costs
- Matching quality against real geography/response behaviour is
  **unvalidatable** in the MVP and must not be claimed.
- Simulation controls must never ship in a production build
  (ADR-0007 gate).

## Decision drivers (RC-018, recorded 2027-01-01)
- Ranking-by-distance and accept→arrive→donate must be demonstrable
  end to end on one phone with no real donors/GPS/second device.
- Deterministic demo: seeded `distanceKm` makes 98/75/72 reproducible
  in tests and viva.
- Engine takes `distanceKm` as data, so a future GPS source replaces
  the seed without touching scoring.

## Open questions
- Real distance source (GPS permission model, accuracy, privacy) is
  undecided production scope.
- Simulated-response controls must be removed/gated before any real
  distribution; the removal mechanism is not designed yet.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Trigger: production scope] Real distance source (GPS permission/
  privacy design) + removal/gating design for simulation controls,
  in a superseding ADR.
- [Owner: implementer] Keep simulation labelled in UI; never present
  seeded distances/responses as real.
