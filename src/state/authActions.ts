/**
 * Simulated-auth actions (RC-007, extracted from AppContext.tsx).
 * Factory form: the provider passes its stable dispatch and the
 * save-suppression reset; the returned callbacks are created once
 * and keep stable identity for the provider's lifetime (RB-014).
 */
import { DEMO_MODE } from '../config';
import { logger } from '../observability/logger';
import { ok, refuse, type ApiResult, type AppApi } from './apiTypes';
import type { ActionInput } from './dispatch';

export function createAuthActions(deps: {
  dispatch: (action: ActionInput) => void;
  /** Clear delete-my-data save suppression on sign-in. */
  onSignIn: () => void;
}): Pick<AppApi, 'signInDemo' | 'signIn' | 'signUp'> {
  const { dispatch, onSignIn } = deps;
  // BB-017 fail-closed: simulated auth exists only in DEMO_MODE.
  const demoAuthAllowed = (): boolean => {
    if (!DEMO_MODE) {
      logger.warn('auth_blocked_non_demo');
      return false;
    }
    return true;
  };

  const signInDemo = (): ApiResult => {
    if (!demoAuthAllowed()) {
      return refuse('non_demo');
    }
    onSignIn();
    logger.info('auth_signed_in', { method: 'demo' });
    dispatch({
      type: 'SET_USER',
      user: {
        id: 'demo-user',
        name: 'Demo Requester',
        email: 'demo@bloodbridge.local',
        phone: '0300-0000000',
        role: 'both',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
      },
    });
    return ok(undefined);
  };

  const signIn = (email: string): ApiResult => {
    if (!demoAuthAllowed()) {
      return refuse('non_demo');
    }
    onSignIn();
    // Method only — the email address itself is never logged.
    logger.info('auth_signed_in', { method: 'email' });
    const namePart = email
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .trim();
    dispatch({
      type: 'SET_USER',
      user: {
        id: 'demo-user',
        name: namePart
          ? namePart.replace(/\b\w/g, c => c.toUpperCase())
          : 'Demo User',
        email: email.trim(),
        phone: '0300-0000000',
        role: 'both',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
      },
    });
    return ok(undefined);
  };

  const signUp: AppApi['signUp'] = input => {
    if (!demoAuthAllowed()) {
      return refuse('non_demo');
    }
    // Fail closed: a donor without an explicit blood group must never
    // enter the pool with a guessed group (BB-039).
    if (input.role !== 'requester' && !input.bloodGroup) {
      logger.warn('signup_blocked_missing_blood_group');
      return refuse('invalid_input', ['bloodGroup']);
    }
    onSignIn();
    logger.info('auth_signed_in', { method: 'signup' });
    const { lastDonationDate, ...profile } = input;
    dispatch({
      type: 'SET_USER',
      ownLastDonationDate: lastDonationDate,
      user: {
        id: 'demo-user',
        ...profile,
        // Requester-only: blood group was not asked. The stored value
        // is an internal placeholder only — requesters are not in the
        // donor pool and it is not displayed as their group.
        bloodGroup: input.bloodGroup ?? 'O+',
      },
    });
    return ok(undefined);
  };
  return { signInDemo, signIn, signUp };
}
