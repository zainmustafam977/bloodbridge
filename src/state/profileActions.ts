/**
 * Profile/settings actions (RC-007, extracted from AppContext.tsx).
 * Factory form with stable dispatch and a state getter (RB-014).
 */
import {
  validateDonorPhone,
  validateLastDonationDate,
} from '../domain/lifecycle';
import { logger } from '../observability/logger';
import type { Availability } from '../domain/types';
import { ok, refuse, type ApiResult, type AppApi } from './apiTypes';
import type { ActionInput } from './dispatch';
import { requireSignedIn } from './guards';
import type { AppState, UserPatch } from './reducer';

export function createProfileActions(deps: {
  dispatch: (action: ActionInput) => void;
  getState: () => AppState;
}): Pick<
  AppApi,
  | 'updateUser'
  | 'setOwnLastDonationDate'
  | 'setAvailability'
  | 'setCooldown'
  | 'resetDemo'
  | 'markNotificationsRead'
> {
  const { dispatch, getState } = deps;
  const updateUser = (patch: UserPatch): ApiResult => {
    const snapshot = getState();
    if (!requireSignedIn(getState(), 'updateUser') || !snapshot.user) {
      return refuse('signed_out');
    }
    const merged = { ...snapshot.user, ...patch };
    if (validateDonorPhone(merged.phone, merged.role)) {
      return refuse('invalid_input', ['phone']);
    }
    dispatch({ type: 'UPDATE_USER', patch });
    return ok(undefined);
  };
  const setOwnLastDonationDate = (date: string | null): ApiResult => {
    if (!requireSignedIn(getState(), 'setOwnLastDonationDate')) {
      return refuse('signed_out');
    }
    if (
      date !== null &&
      validateLastDonationDate(date, new Date()) !== undefined
    ) {
      return refuse('invalid_input', ['lastDonationDate']);
    }
    dispatch({ type: 'SET_OWN_LAST_DONATION', date });
    return ok(undefined);
  };
  const setAvailability = (availability: Availability): ApiResult => {
    if (!requireSignedIn(getState(), 'setAvailability')) {
      return refuse('signed_out');
    }
    dispatch({ type: 'UPDATE_USER', patch: { availability } });
    return ok(undefined);
  };
  const setCooldown = (days: number): ApiResult => {
    if (!requireSignedIn(getState(), 'setCooldown')) {
      return refuse('signed_out');
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return refuse('invalid_input', ['cooldownDays']);
    }
    logger.info('settings_updated', { cooldownDays: days });
    dispatch({ type: 'SET_COOLDOWN', days });
    return ok(undefined);
  };
  const resetDemo = (): ApiResult => {
    if (!requireSignedIn(getState(), 'resetDemo')) {
      return refuse('signed_out');
    }
    logger.info('demo_reset', { source: 'app' });
    dispatch({ type: 'RESET_DEMO' });
    return ok(undefined);
  };
  const markNotificationsRead = (): ApiResult => {
    if (!requireSignedIn(getState(), 'markNotificationsRead')) {
      return refuse('signed_out');
    }
    dispatch({ type: 'MARK_NOTIFICATIONS_READ' });
    return ok(undefined);
  };
  return {
    updateUser,
    setOwnLastDonationDate,
    setAvailability,
    setCooldown,
    resetDemo,
    markNotificationsRead,
  };
}
