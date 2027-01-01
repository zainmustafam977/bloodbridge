import type {
  AppNotification,
  BloodRequest,
  Donor,
  RequestResponse,
} from '../domain/types';
import { committedDonorIds } from '../domain/lifecycle';
import {
  rankDonors,
  type ExcludedDonor,
  type ScoredDonor,
} from '../domain/matching';
import type { AppState } from './reducer';

/**
 * Pure selectors over app state (RB-008/RB-014): one tested place for the
 * lookups screens and the provider used to inline, so derived data is
 * computed the same way everywhere. All functions are referentially
 * transparent — memoise at the call site (useMemo) where identity matters.
 */

export function selectRequestById(
  state: Pick<AppState, 'requests'>,
  requestId: string,
): BloodRequest | undefined {
  return state.requests.find(r => r.id === requestId);
}

export function selectDonorById(
  state: AppState,
  donorId: string,
): Donor | undefined {
  return state.donors.find(d => d.id === donorId);
}

export function selectResponsesForRequest(
  state: Pick<AppState, 'responses'>,
  requestId: string,
): RequestResponse[] {
  return state.responses.filter(r => r.requestId === requestId);
}

export function selectResponse(
  state: AppState,
  requestId: string,
  donorId: string,
): RequestResponse | undefined {
  return state.responses.find(
    r => r.requestId === requestId && r.donorId === donorId,
  );
}

export function selectOpenRequests(state: AppState): BloodRequest[] {
  return state.requests.filter(
    r => r.status === 'searching' || r.status === 'accepted',
  );
}

export function selectUnreadNotifications(state: AppState): AppNotification[] {
  return state.notifications.filter(n => !n.read);
}

export function selectUnreadCount(state: AppState): number {
  return selectUnreadNotifications(state).length;
}

/**
 * Smart-match ranking for one request (RB-015): the single place the
 * cooldown / declined / committed-elsewhere / self-exclusion rules are
 * applied for display. Screens memoise on state; the API's rankMatches
 * delegates here with the latest snapshot.
 */
export function selectRankedMatches(
  // Narrow input (RC-011): callers subscribing to slices pass only
  // the slices ranking actually reads.
  state: Pick<
    AppState,
    'user' | 'donors' | 'requests' | 'responses' | 'settings'
  >,
  requestId: string,
  radiusKm: number,
  now: Date = new Date(),
): { matches: ScoredDonor[]; excluded: ExcludedDonor[] } {
  const request = selectRequestById(state, requestId);
  if (!request) {
    return { matches: [], excluded: [] };
  }
  const responses = selectResponsesForRequest(state, requestId);
  return rankDonors(state.donors, request.bloodGroup, {
    now,
    cooldownDays: state.settings.cooldownDays,
    radiusKm,
    declinedDonorIds: responses
      .filter(r => r.status === 'declined')
      .map(r => r.donorId),
    committedDonorIds: [
      ...responses
        .filter(r => r.status !== 'pending' && r.status !== 'declined')
        .map(r => r.donorId),
      // BB-038: committed to any other open request.
      ...committedDonorIds(state.responses, state.requests, requestId),
    ],
    excludeDonorIds:
      state.user && request.requesterId === state.user.id
        ? [state.user.id]
        : [],
  });
}
