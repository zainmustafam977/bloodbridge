/**
 * Shared action guards (RC-007, extracted from AppContext.tsx).
 */
import { logger } from '../observability/logger';
import type { AppState } from './reducer';

/**
 * RB-001: every mutating API call requires a signed-in user. Signed out
 * (or non-demo, where no session can exist) mutations refuse instead of
 * acting as an implicit demo user.
 */
export function requireSignedIn(state: AppState, action: string): boolean {
  if (!state.user) {
    logger.warn('mutation_blocked_signed_out', { action });
    return false;
  }
  return true;
}
