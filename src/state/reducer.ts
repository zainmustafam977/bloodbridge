/**
 * Pure state transitions for BloodBridge (RB-008; RC-007 purified):
 * the reducer, its action union, and the seed/notification helpers it
 * needs. No React, storage, logging, wall clock, or id generation
 * here — time-dependent actions carry an injected `now` (the provider
 * stamps it at dispatch time) and notification/donation ids are
 * derived deterministically from state + now, so the same
 * (state, action) always yields a deep-equal result. AppContext.tsx
 * owns the provider, persistence wiring, and the public API surface,
 * and re-exports `reducer`/`Action`/`AppState` for existing imports.
 */
import { buildSeed, daysAgoISO } from '../domain/seed';
import {
  committedDonorIds,
  countUnits,
  deriveRequestStatus,
  expireOpenRequests,
  isClosableResponseStatus,
  isDonorCommittedElsewhere,
  validateDonorPhone,
} from '../domain/lifecycle';
import { DEMO_MODE } from '../config';
import type { PersistedState } from './persistence';
import type {
  AppNotification,
  BloodRequest,
  DonationRecord,
  Donor,
  RequestResponse,
  User,
} from '../domain/types';

/** App state is exactly the persisted shape (see persistence.ts). */
export type AppState = PersistedState;

export function freshState(now: Date): AppState {
  const seed = buildSeed(now);
  return {
    user: null,
    ...seed,
    settings: { cooldownDays: 90 },
    ownLastDonationDate: daysAgoISO(now, 200),
  };
}

/**
 * Deterministic unique id derived from existing ids + injected time
 * (RC-007): no counter, no clock. The suffix loop keeps it unique
 * even against imported/crafted ids that collide with the base form.
 */
function derivedId(
  prefix: string,
  now: string,
  existing: { id: string }[],
): string {
  const taken = new Set(existing.map(e => e.id));
  let candidate = `${prefix}-${now}-${existing.length}`;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${prefix}-${now}-${existing.length}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function notify(
  state: AppState,
  now: string,
  title: string,
  body: string,
  requestId: string | null = null,
): AppNotification[] {
  return [
    {
      id: derivedId('not', now, state.notifications),
      title,
      body,
      createdAt: now,
      read: false,
      requestId,
    },
    ...state.notifications,
  ];
}

/** Re-derive one request's stored status from its responses. */
function syncRequest(state: AppState, requestId: string): BloodRequest[] {
  return state.requests.map(req => {
    if (req.id !== requestId) {
      return req;
    }
    const responses = state.responses.filter(r => r.requestId === requestId);
    return { ...req, status: deriveRequestStatus(req, responses) };
  });
}

/** Fields a profile update may change (RB-009): identity (id/email) is not patchable. */
export type UserPatch = Partial<Omit<User, 'id' | 'email'>>;

export type Action =
  | { type: 'HYDRATE'; state: AppState; now: string }
  | { type: 'SET_USER'; user: User | null; ownLastDonationDate?: string | null }
  | { type: 'SET_OWN_LAST_DONATION'; date: string | null }
  | { type: 'UPDATE_USER'; patch: UserPatch }
  | { type: 'SET_COOLDOWN'; days: number }
  | { type: 'RESET_DEMO'; now: string }
  | { type: 'SIGN_OUT'; now: string }
  | { type: 'DELETE_MY_DATA'; now: string }
  | {
      type: 'CREATE_REQUEST';
      request: BloodRequest;
      responses: RequestResponse[];
      now: string;
    }
  | {
      type: 'ADD_RESPONSES';
      requestId: string;
      responses: RequestResponse[];
      now: string;
    }
  | {
      type: 'RESPOND';
      requestId: string;
      donorId: string;
      accept: boolean;
      now: string;
    }
  | { type: 'MARK_ARRIVED'; requestId: string; donorId: string; now: string }
  | { type: 'MARK_DONATED'; requestId: string; donorId: string; now: string }
  | { type: 'CANCEL_REQUEST'; requestId: string; now: string }
  | { type: 'EXPIRE_REQUESTS'; now: string }
  | { type: 'MARK_NOTIFICATIONS_READ' };

/**
 * Keep the signed-in user in the donor pool (BB-005 / FR-02): a donor/both
 * user gets exactly one donor record flagged isCurrentUser, mirrored from
 * their profile (name, blood group, phone, area, availability), so the
 * availability toggle genuinely affects matching. Requester-only users and
 * signed-out state leave the pool. Donation/response stats survive re-sync;
 * a record referenced by past responses/donations is kept unavailable
 * instead of deleted, so history never orphans.
 */
function syncCurrentUserDonor(state: AppState, user: User | null): Donor[] {
  const referenced = new Set([
    ...state.responses.map(r => r.donorId),
    ...state.donations.map(d => d.donorId),
  ]);
  const existingSelf = user
    ? state.donors.find(d => d.id === user.id)
    : undefined;
  const base = state.donors.flatMap(d => {
    const isSelf = !!user && d.id === user.id;
    const staleCurrent =
      d.isCurrentUser &&
      (!user || d.id !== user.id || user.role === 'requester');
    if (isSelf && user.role !== 'requester') {
      return []; // re-added below with preserved stats
    }
    if (staleCurrent || (isSelf && user?.role === 'requester')) {
      return referenced.has(d.id)
        ? [{ ...d, isCurrentUser: false, availability: 'unavailable' as const }]
        : [];
    }
    return [d];
  });
  if (!user || user.role === 'requester') {
    return base;
  }
  const record: Donor = {
    id: user.id,
    name: user.name,
    bloodGroup: user.bloodGroup,
    city: user.city,
    area: user.area,
    // Seeded demo distance, like every other donor (production: GPS).
    distanceKm: existingSelf?.distanceKm ?? 2,
    phone: user.phone,
    availability: user.availability,
    lastDonationDate:
      existingSelf?.lastDonationDate ?? state.ownLastDonationDate,
    totalDonations:
      existingSelf?.totalDonations ??
      state.donations.filter(d => d.donorId === user.id).length,
    responseSuccess: existingSelf?.responseSuccess ?? 0,
    responseTotal: existingSelf?.responseTotal ?? 0,
    verified: existingSelf?.verified ?? false,
    isCurrentUser: true,
  };
  return [record, ...base];
}

export function isOpenRequest(request: BloodRequest | undefined): boolean {
  return (
    !!request &&
    (request.status === 'searching' || request.status === 'accepted')
  );
}

function findResponse(
  state: AppState,
  requestId: string,
  donorId: string,
): RequestResponse | undefined {
  return state.responses.find(
    r => r.requestId === requestId && r.donorId === donorId,
  );
}

/**
 * RB-007 batch trust boundary: caller-supplied response rows are
 * normalised before they enter state — deduped by donor (within the
 * batch and against existing rows), self-responses and orphan donors
 * dropped, wrong-request rows dropped, and status forced to pending
 * so a caller cannot inject accepted/donated history.
 */
function sanitizeResponseBatch(
  state: AppState,
  requestId: string,
  requesterId: string,
  rows: RequestResponse[],
): RequestResponse[] {
  const donorIds = new Set(state.donors.map(d => d.id));
  const seen = new Set(
    state.responses.filter(r => r.requestId === requestId).map(r => r.donorId),
  );
  const seenIds = new Set(state.responses.map(r => r.id));
  const clean: RequestResponse[] = [];
  for (const row of rows) {
    if (
      row.requestId !== requestId ||
      row.donorId === requesterId ||
      !donorIds.has(row.donorId) ||
      seen.has(row.donorId) ||
      seenIds.has(row.id)
    ) {
      continue;
    }
    seen.add(row.donorId);
    seenIds.add(row.id);
    clean.push({ ...row, status: 'pending', respondedAt: null });
  }
  return clean;
}

/**
 * State-machine guards (BB-001): every transition validates the current
 * request/response status (and ownership for cancel) inside the reducer,
 * so illegal or repeated actions are idempotent no-ops returning the same
 * state reference — enforcement does not depend on button visibility.
 */
export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE': {
      const now = new Date(action.now);
      if (!DEMO_MODE) {
        // RC-001 fail-closed: in a non-demo build no simulated session
        // may resume AND no personal collection may be retained —
        // dropping only the user left requests (patient details),
        // donations, notifications and own-donation date on screen
        // and on disk. Purge to the fictional seed exactly as
        // SIGN_OUT does (non-personal cooldown preference kept);
        // autosave then overwrites the stored payload with the seed.
        return { ...freshState(now), settings: action.state.settings };
      }
      const { requests } = expireOpenRequests(
        action.state.requests,
        action.state.responses,
        now,
      );
      const terminalIds = new Set(
        requests
          .filter(
            r =>
              r.status === 'cancelled' ||
              r.status === 'expired' ||
              r.status === 'fulfilled',
          )
          .map(r => r.id),
      );
      const hydrated: AppState = {
        ...action.state,
        // DEMO_MODE only here: the non-demo path returned above with
        // personal collections purged (RC-001).
        user: action.state.user,
        requests,
        responses: action.state.responses.map(r =>
          isClosableResponseStatus(r.status) && terminalIds.has(r.requestId)
            ? { ...r, status: 'closed' as const }
            : r,
        ),
      };
      return {
        ...hydrated,
        donors: syncCurrentUserDonor(hydrated, hydrated.user),
      };
    }
    case 'SET_USER': {
      // RB-001: simulated sessions exist only in DEMO_MODE, even for
      // direct dispatch/import paths that bypass the sign-in entry points.
      if (action.user && !DEMO_MODE) {
        return state;
      }
      const withDate: AppState =
        action.ownLastDonationDate !== undefined
          ? { ...state, ownLastDonationDate: action.ownLastDonationDate }
          : state;
      return {
        ...withDate,
        user: action.user,
        donors: syncCurrentUserDonor(withDate, action.user),
      };
    }
    case 'SET_OWN_LAST_DONATION': {
      const next: AppState = { ...state, ownLastDonationDate: action.date };
      return {
        ...next,
        donors: state.donors.map(d =>
          d.isCurrentUser ? { ...d, lastDonationDate: action.date } : d,
        ),
      };
    }
    case 'UPDATE_USER': {
      if (!state.user) {
        return state;
      }
      // Runtime defence for untyped callers: id/email can never be patched.
      const patch = { ...(action.patch as Partial<User>) };
      delete patch.id;
      delete patch.email;
      const user = { ...state.user, ...patch };
      // A donor without a valid mobile breaks contact-after-accept (BB-006).
      if (validateDonorPhone(user.phone, user.role)) {
        return state;
      }
      return { ...state, user, donors: syncCurrentUserDonor(state, user) };
    }
    case 'SET_COOLDOWN':
      // Validation lives in the API/reducer, not the caller (RB-009/RB-015).
      if (
        !Number.isInteger(action.days) ||
        action.days < 1 ||
        action.days > 365
      ) {
        return state;
      }
      return { ...state, settings: { cooldownDays: action.days } };
    case 'RESET_DEMO': {
      const fresh: AppState = {
        ...freshState(new Date(action.now)),
        user: state.user,
      };
      return { ...fresh, donors: syncCurrentUserDonor(fresh, state.user) };
    }
    case 'SIGN_OUT':
      // BB-015 isolation: signing out clears everything personal entered
      // on this device (profile, own requests/patient details,
      // notifications, donations, own donor record) and restores only
      // the seeded fictional dataset, so the next person to sign in on
      // a shared device cannot see the previous person's data. The
      // non-personal cooldown preference is kept. Autosave then
      // overwrites the stored payload with the seed, purging it on disk.
      return {
        ...freshState(new Date(action.now)),
        settings: state.settings,
      };
    case 'DELETE_MY_DATA':
      // BB-015 erasure: like sign-out, plus settings back to defaults.
      // The provider also removes the AsyncStorage key and suppresses
      // autosave until the next sign-in, so no payload is resurrected.
      return freshState(new Date(action.now));
    case 'CREATE_REQUEST': {
      if (
        state.requests.some(r => r.id === action.request.id) ||
        // RB-001: creating a request requires a signed-in owner; there
        // is no implicit 'demo-user' requester while signed out.
        !state.user ||
        action.request.requesterId !== state.user.id
      ) {
        return state;
      }
      // BB-038: never notify a donor committed to another open request,
      // even if the caller ranked from a stale snapshot.
      const committed = new Set(
        committedDonorIds(state.responses, state.requests, action.request.id),
      );
      const freshResponses = sanitizeResponseBatch(
        state,
        action.request.id,
        action.request.requesterId,
        action.responses,
      ).filter(r => !committed.has(r.donorId));
      const next: AppState = {
        ...state,
        // A new request always starts searching (RB-007).
        requests: [
          { ...action.request, status: 'searching' },
          ...state.requests,
        ],
        responses: [...freshResponses, ...state.responses],
      };
      next.notifications = notify(
        next,
        action.now,
        `Request created: ${action.request.unitsNeeded} unit(s) of ${action.request.bloodGroup}`,
        `${freshResponses.length} best-matching donor(s) notified (simulated). Contact details stay private until a donor accepts.`,
        action.request.id,
      );
      return next;
    }
    case 'ADD_RESPONSES': {
      const target = state.requests.find(r => r.id === action.requestId);
      if (
        !isOpenRequest(target) ||
        !target ||
        // RB-007: no widening after the needed-by deadline, even if
        // the expiry sweep has not run yet.
        new Date(target.requiredBy).getTime() <= new Date(action.now).getTime()
      ) {
        return state;
      }
      const committed = new Set(
        committedDonorIds(state.responses, state.requests, action.requestId),
      );
      const fresh = sanitizeResponseBatch(
        state,
        action.requestId,
        target.requesterId,
        action.responses,
      ).filter(r => !committed.has(r.donorId));
      if (fresh.length === 0) {
        return state;
      }
      const next: AppState = {
        ...state,
        responses: [...fresh, ...state.responses],
      };
      next.notifications = notify(
        next,
        action.now,
        'Search widened',
        `${fresh.length} more donor(s) notified (simulated).`,
        action.requestId,
      );
      return next;
    }
    case 'RESPOND': {
      const target = state.requests.find(r => r.id === action.requestId);
      const current = findResponse(state, action.requestId, action.donorId);
      if (
        !isOpenRequest(target) ||
        !target ||
        !current ||
        current.status !== 'pending' ||
        !state.donors.some(d => d.id === action.donorId) ||
        // RB-007: no self-response on your own request.
        action.donorId === target.requesterId ||
        // RB-007: accept after the needed-by deadline is rejected
        // even if the expiry sweep has not run yet.
        (action.accept &&
          new Date(target.requiredBy).getTime() <=
            new Date(action.now).getTime())
      ) {
        return state;
      }
      if (
        action.accept &&
        isDonorCommittedElsewhere(
          state.responses,
          state.requests,
          action.donorId,
          action.requestId,
        )
      ) {
        return state;
      }
      if (
        action.accept &&
        target &&
        countUnits(
          state.responses.filter(r => r.requestId === action.requestId),
        ).accepted >= target.unitsNeeded
      ) {
        return state;
      }
      const responses = state.responses.map(r =>
        r.requestId === action.requestId && r.donorId === action.donorId
          ? {
              ...r,
              status: action.accept
                ? ('accepted' as const)
                : ('declined' as const),
              respondedAt: action.now,
            }
          : r,
      );
      const donors = action.accept
        ? state.donors
        : state.donors.map(d =>
            d.id === action.donorId
              ? { ...d, responseTotal: d.responseTotal + 1 }
              : d,
          );
      const donor = state.donors.find(d => d.id === action.donorId);
      let next: AppState = { ...state, responses, donors };
      next = { ...next, requests: syncRequest(next, action.requestId) };
      next.notifications = notify(
        next,
        action.now,
        action.accept ? 'Donor accepted' : 'Donor declined',
        action.accept
          ? `${
              donor?.name ?? 'A donor'
            } accepted. Their phone number is now visible on the request.`
          : `${
              donor?.name ?? 'A donor'
            } declined. The next ranked donors remain available.`,
        action.requestId,
      );
      return next;
    }
    case 'MARK_ARRIVED': {
      const target = state.requests.find(r => r.id === action.requestId);
      const current = findResponse(state, action.requestId, action.donorId);
      if (!isOpenRequest(target) || !current || current.status !== 'accepted') {
        return state;
      }
      const responses = state.responses.map(r =>
        r.requestId === action.requestId && r.donorId === action.donorId
          ? { ...r, status: 'arrived' as const }
          : r,
      );
      let next: AppState = { ...state, responses };
      next = { ...next, requests: syncRequest(next, action.requestId) };
      next.notifications = notify(
        next,
        action.now,
        'Donor arrived',
        'A donor has arrived at the hospital (demo).',
        action.requestId,
      );
      return next;
    }
    case 'MARK_DONATED': {
      const target = state.requests.find(r => r.id === action.requestId);
      const current = findResponse(state, action.requestId, action.donorId);
      if (!isOpenRequest(target) || !current || current.status !== 'arrived') {
        return state;
      }
      const today = action.now.slice(0, 10);
      const donor = state.donors.find(d => d.id === action.donorId);
      const request = state.requests.find(r => r.id === action.requestId);
      const responses = state.responses.map(r =>
        r.requestId === action.requestId && r.donorId === action.donorId
          ? { ...r, status: 'donated' as const }
          : r,
      );
      const donors = state.donors.map(d =>
        d.id === action.donorId
          ? {
              ...d,
              totalDonations: d.totalDonations + 1,
              lastDonationDate: today,
              responseSuccess: d.responseSuccess + 1,
              responseTotal: d.responseTotal + 1,
            }
          : d,
      );
      const donations: DonationRecord[] = donor
        ? [
            {
              id: derivedId('don', action.now, state.donations),
              donorId: donor.id,
              requestId: action.requestId,
              date: today,
              hospital: request?.hospital ?? 'Demo hospital',
              bloodGroup: donor.bloodGroup,
              units: 1,
            },
            ...state.donations,
          ]
        : state.donations;
      let next: AppState = {
        ...state,
        responses,
        donors,
        donations,
        ownLastDonationDate:
          action.donorId === state.user?.id ? today : state.ownLastDonationDate,
      };
      next = { ...next, requests: syncRequest(next, action.requestId) };
      const updated = next.requests.find(r => r.id === action.requestId);
      if (updated?.status === 'fulfilled') {
        next = {
          ...next,
          responses: next.responses.map(r =>
            r.requestId === action.requestId &&
            isClosableResponseStatus(r.status)
              ? { ...r, status: 'closed' as const }
              : r,
          ),
        };
      }
      next.notifications = notify(
        next,
        action.now,
        updated?.status === 'fulfilled'
          ? 'Request fulfilled'
          : 'Donation recorded',
        `${
          donor?.name ?? 'Donor'
        } donated. Their next-eligible date moved forward by the ${
          state.settings.cooldownDays
        }-day cooldown.`,
        action.requestId,
      );
      return next;
    }
    case 'CANCEL_REQUEST': {
      const target = state.requests.find(r => r.id === action.requestId);
      if (
        !isOpenRequest(target) ||
        !target ||
        !state.user ||
        target.requesterId !== state.user.id
      ) {
        return state;
      }
      const next: AppState = {
        ...state,
        requests: state.requests.map(r =>
          r.id === action.requestId
            ? { ...r, status: 'cancelled' as const }
            : r,
        ),
        responses: state.responses.map(r =>
          r.requestId === action.requestId && isClosableResponseStatus(r.status)
            ? { ...r, status: 'closed' as const }
            : r,
        ),
      };
      next.notifications = notify(
        next,
        action.now,
        'Request cancelled',
        'The request was closed by the requester.',
        action.requestId,
      );
      return next;
    }
    case 'EXPIRE_REQUESTS': {
      const swept = expireOpenRequests(
        state.requests,
        state.responses,
        new Date(action.now),
      );
      if (swept.expiredCount === 0) {
        return state;
      }
      const next: AppState = {
        ...state,
        requests: swept.requests,
        responses: swept.responses,
      };
      next.notifications = notify(
        next,
        action.now,
        'Request expired',
        'A request passed its needed-by time and was closed.',
        null,
      );
      return next;
    }
    case 'MARK_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map(n => ({ ...n, read: true })),
      };
    default:
      return state;
  }
}
