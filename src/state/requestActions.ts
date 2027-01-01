/**
 * Request lifecycle + matching-query actions (RC-007, extracted from
 * AppContext.tsx). Factory form with stable dispatch and a state
 * getter, so callback identity is stable (RB-014) and every rule
 * (signed-in, validation, commitment, expiry) is enforced in exactly
 * one place.
 */
import {
  RADIUS_LEVELS,
  rankDonors,
  scoreDonor,
  isEligible,
  nextEligibleDate,
  type ExcludedDonor,
  type ScoredDonor,
} from '../domain/matching';
import {
  committedDonorIds,
  countUnits,
  isDonorCommittedElsewhere,
  isExpired,
  validateRequestInput,
  type RequestInput,
} from '../domain/lifecycle';
import { logger } from '../observability/logger';
import type {
  BloodGroup,
  BloodRequest,
  RequestResponse,
} from '../domain/types';
import { ok, refuse, type ApiResult, type AppApi } from './apiTypes';
import type { ActionInput } from './dispatch';
import { requireSignedIn } from './guards';
import { newId } from './ids';
import { isOpenRequest, type AppState } from './reducer';
import { selectRankedMatches } from './selectors';

export function createRequestActions(deps: {
  dispatch: (action: ActionInput) => void;
  getState: () => AppState;
}): Pick<
  AppApi,
  | 'createRequest'
  | 'rankMatches'
  | 'scoreDonorFor'
  | 'donorEligibility'
  | 'notifyMoreDonors'
  | 'respond'
  | 'markArrived'
  | 'markDonated'
  | 'cancelRequest'
> {
  const { dispatch, getState } = deps;
  const createRequest = (input: RequestInput): ApiResult<string> => {
    const snapshot = getState();
    if (!requireSignedIn(getState(), 'createRequest') || !snapshot.user) {
      return refuse('signed_out');
    }
    const now = new Date();
    // Validation inside the API (RB-015), not caller-dependent: the
    // form validates for UX, this is the enforcement.
    const errors = validateRequestInput(input, now);
    if (Object.keys(errors).length > 0) {
      logger.warn('request_rejected_invalid', {
        errorFields: Object.keys(errors).join(','),
      });
      return refuse('invalid_input', Object.keys(errors));
    }
    const request: BloodRequest = {
      id: newId('req'),
      requesterId: snapshot.user.id,
      ...input,
      status: 'searching',
      createdAt: now.toISOString(),
    };
    const radiusKm =
      input.urgency === 'planned'
        ? RADIUS_LEVELS[0].radiusKm
        : RADIUS_LEVELS[1].radiusKm;
    const { matches } = rankDonors(snapshot.donors, input.bloodGroup, {
      now,
      cooldownDays: snapshot.settings.cooldownDays,
      radiusKm,
      // You cannot be matched to your own request.
      excludeDonorIds: snapshot.user ? [snapshot.user.id] : [],
      // BB-038: donors committed to another open request are not ranked.
      committedDonorIds: committedDonorIds(
        snapshot.responses,
        snapshot.requests,
      ),
    });
    const notifyCount = input.urgency === 'critical' ? 10 : 5;
    const responses: RequestResponse[] = matches
      .slice(0, notifyCount)
      .map(m => ({
        id: newId('res'),
        requestId: request.id,
        donorId: m.donor.id,
        matchScore: m.total,
        status: 'pending' as const,
        respondedAt: null,
      }));
    dispatch({ type: 'CREATE_REQUEST', request, responses });
    // Counts/urgency only — patient, hospital and contact stay unlogged.
    logger.info('request_created', {
      urgency: input.urgency,
      unitsNeeded: input.unitsNeeded,
      notifiedCount: responses.length,
    });
    return ok(request.id);
  };

  const rankMatches = (
    requestId: string,
    radiusKm: number,
  ): { matches: ScoredDonor[]; excluded: ExcludedDonor[] } =>
    selectRankedMatches(getState(), requestId, radiusKm);
  const scoreDonorFor = (
    donorId: string,
    bloodGroup: BloodGroup,
  ): ScoredDonor | null => {
    const snapshot = getState();
    const donor = snapshot.donors.find(d => d.id === donorId);
    if (!donor) {
      return null;
    }
    return scoreDonor(donor, bloodGroup, {
      now: new Date(),
      cooldownDays: snapshot.settings.cooldownDays,
    });
  };
  const donorEligibility = (
    donorId: string,
  ): { eligible: boolean; nextEligibleDate: string | null } | null => {
    const snapshot = getState();
    const donor = snapshot.donors.find(d => d.id === donorId);
    if (!donor) {
      return null;
    }
    return {
      eligible: isEligible(
        donor.lastDonationDate,
        snapshot.settings.cooldownDays,
        new Date(),
      ),
      nextEligibleDate: nextEligibleDate(
        donor.lastDonationDate,
        snapshot.settings.cooldownDays,
      ),
    };
  };

  const notifyMoreDonors = (
    requestId: string,
    radiusKm: number,
  ): ApiResult<number> => {
    if (!requireSignedIn(getState(), 'notifyMoreDonors')) {
      return refuse('signed_out');
    }
    const snapshot = getState();
    const request = snapshot.requests.find(r => r.id === requestId);
    if (!request) {
      return refuse('not_found');
    }
    if (!isOpenRequest(request) || isExpired(request, new Date())) {
      return refuse('invalid_state');
    }
    const existing = snapshot.responses.filter(r => r.requestId === requestId);
    const { matches } = rankDonors(snapshot.donors, request.bloodGroup, {
      now: new Date(),
      cooldownDays: snapshot.settings.cooldownDays,
      radiusKm,
      declinedDonorIds: existing
        .filter(r => r.status === 'declined')
        .map(r => r.donorId),
      committedDonorIds: [
        ...existing
          .filter(r => r.status !== 'declined' && r.status !== 'pending')
          .map(r => r.donorId),
        // BB-038: committed to any other open request.
        ...committedDonorIds(snapshot.responses, snapshot.requests, requestId),
      ],
      excludeDonorIds:
        snapshot.user && request.requesterId === snapshot.user.id
          ? [snapshot.user.id]
          : [],
    });
    const already = new Set(existing.map(r => r.donorId));
    const fresh = matches.filter(m => !already.has(m.donor.id));
    dispatch({
      type: 'ADD_RESPONSES',
      requestId,
      responses: fresh.map(m => ({
        id: newId('res'),
        requestId,
        donorId: m.donor.id,
        matchScore: m.total,
        status: 'pending' as const,
        respondedAt: null,
      })),
    });
    logger.info('search_widened', { addedCount: fresh.length });
    return ok(fresh.length);
  };

  const respond = (
    requestId: string,
    donorId: string,
    accept: boolean,
  ): ApiResult => {
    if (!requireSignedIn(getState(), 'respond')) {
      return refuse('signed_out');
    }
    const snapshot = getState();
    const request = snapshot.requests.find(r => r.id === requestId);
    const current = snapshot.responses.find(
      r => r.requestId === requestId && r.donorId === donorId,
    );
    if (!request || !current) {
      return refuse('not_found');
    }
    if (
      !isOpenRequest(request) ||
      current.status !== 'pending' ||
      donorId === request.requesterId ||
      (accept && isExpired(request, new Date()))
    ) {
      return refuse('invalid_state');
    }
    if (
      accept &&
      isDonorCommittedElsewhere(
        snapshot.responses,
        snapshot.requests,
        donorId,
        requestId,
      )
    ) {
      return refuse('already_committed');
    }
    if (accept) {
      const existing = snapshot.responses.filter(
        r => r.requestId === requestId,
      );
      if (countUnits(existing).accepted >= request.unitsNeeded) {
        return refuse('units_fulfilled');
      }
    }
    dispatch({ type: 'RESPOND', requestId, donorId, accept });
    logger.info('donor_response_recorded', { accepted: accept });
    return ok(undefined);
  };

  const markArrived = (requestId: string, donorId: string): ApiResult => {
    if (!requireSignedIn(getState(), 'markArrived')) {
      return refuse('signed_out');
    }
    const snapshot = getState();
    const target = snapshot.requests.find(r => r.id === requestId);
    const current = snapshot.responses.find(
      r => r.requestId === requestId && r.donorId === donorId,
    );
    if (!target || !current) {
      return refuse('not_found');
    }
    if (!isOpenRequest(target) || current.status !== 'accepted') {
      return refuse('invalid_state');
    }
    logger.info('donor_arrived');
    dispatch({ type: 'MARK_ARRIVED', requestId, donorId });
    return ok(undefined);
  };
  const markDonated = (requestId: string, donorId: string): ApiResult => {
    if (!requireSignedIn(getState(), 'markDonated')) {
      return refuse('signed_out');
    }
    const snapshot = getState();
    const target = snapshot.requests.find(r => r.id === requestId);
    const current = snapshot.responses.find(
      r => r.requestId === requestId && r.donorId === donorId,
    );
    if (!target || !current) {
      return refuse('not_found');
    }
    if (!isOpenRequest(target) || current.status !== 'arrived') {
      return refuse('invalid_state');
    }
    logger.info('donation_recorded');
    dispatch({ type: 'MARK_DONATED', requestId, donorId });
    return ok(undefined);
  };
  const cancelRequest = (requestId: string): ApiResult => {
    if (!requireSignedIn(getState(), 'cancelRequest')) {
      return refuse('signed_out');
    }
    const snapshot = getState();
    const target = snapshot.requests.find(r => r.id === requestId);
    if (!target) {
      return refuse('not_found');
    }
    if (target.requesterId !== snapshot.user?.id) {
      return refuse('not_owner');
    }
    if (!isOpenRequest(target)) {
      return refuse('invalid_state');
    }
    logger.info('request_cancelled');
    dispatch({ type: 'CANCEL_REQUEST', requestId });
    return ok(undefined);
  };
  return {
    createRequest,
    rankMatches,
    scoreDonorFor,
    donorEligibility,
    notifyMoreDonors,
    respond,
    markArrived,
    markDonated,
    cancelRequest,
  };
}
