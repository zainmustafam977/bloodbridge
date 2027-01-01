# ADR-0002 — Context + reducer store

Status: Accepted · Recorded: 2027-01-01

## Context
One app-wide state (user, donors, requests, responses, notifications,
donations, settings) with auditable lifecycle transitions for the viva.

## Decision
Single React Context + `useReducer` store in
`src/state/AppContext.tsx`; pure domain logic stays in `src/domain/`.
Transitions are guarded and idempotent in the reducer itself (BB-001).

## Alternatives considered
- Redux Toolkit — rejected: extra dependency and boilerplate for one
  store; no devtools/middleware need in MVP.
- Zustand — rejected: same dependency argument; reducer transitions
  are more directly auditable/testable for coursework.
- Component-local state — rejected: cross-screen lifecycle state.

## Consequences
### Positive
- One auditable store; guarded, idempotent reducer transitions are
  directly unit-testable for the viva; no extra state dependency.
### Negative / accepted costs
- Whole-state updates originally re-rendered consumers and
  `AppContext.tsx` grew into the largest module — both consequences
  were later corrected (RC-007 extraction, RC-011 slice selectors);
  see the dated Refresh below, which is the current position. Line
  counts are deliberately not quoted in this ADR.
- If state grows (backend sync), this decision must be revisited.

## Decision drivers (RC-018, recorded 2027-01-01)
- One store, zero extra state dependency for a one-semester MVP.
- Reducer transitions must be directly auditable and unit-testable for
  the viva (guarded, idempotent, illegal action = no-op).
- Cross-screen lifecycle state rules out component-local state.

## Open questions
- Backend sync (production) would need server-state caching/conflict
  rules; whether Context+reducer survives that is undecided and needs a
  superseding ADR before any sync work.
- Selector granularity is per-slice today (RC-011); finer selectors are
  only justified by a measured render problem, none recorded yet.

## Refresh (RC-018, 2027-01-01) — consequences updated, decision unchanged
The original consequences above are stale in two respects and are
corrected here rather than silently rewritten:
- `AppContext.tsx` is no longer the largest module: RC-007 extracted
  `apiTypes.ts`, `authActions.ts`, `requestActions.ts`,
  `profileActions.ts`, `guards.ts`, `dispatch.ts` and `ids.ts` from it
  (provider keeps hydration/persistence/expiry/data actions + assembly;
  public imports re-exported unchanged). Current line counts live in
  the tree, not in this ADR, so they cannot drift again.
- Whole-state re-renders are no longer the accepted cost: RC-011 added
  `useAppSelector` over a `useSyncExternalStore` store, and screens
  subscribe to the slices they read. The reducer was also purified in
  RC-007 (time/id generation injected, no `Date.now`/`newId` inside
  `reducer.ts`), and mutating API results are a discriminated
  `ApiResult<T>` since RC-002.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Trigger: backend sync or measured render problem] Superseding ADR
  for server-state/selector strategy before implementing either.
- [Owner: implementer] Keep new state logic in extracted modules
  behind the `AppContext` public surface, not back into the provider.
