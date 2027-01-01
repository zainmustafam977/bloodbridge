/**
 * Public API surface types for the app state (RC-007, extracted from
 * AppContext.tsx): the discriminated result type, the AppApi contract
 * screens consume, and the state/actions slice types. No runtime
 * behaviour beyond the ok/refuse constructors.
 */
import type { ExcludedDonor, ScoredDonor } from '../domain/matching';
import type { RequestInput } from '../domain/lifecycle';
import type { Availability, BloodGroup, Role } from '../domain/types';
import type { AppState, UserPatch } from './reducer';

/**
 * RC-002: one discriminated result type for the whole mutating API.
 * Refusal is always `{ ok: false, reason }` — never a bare boolean,
 * empty string, zero or silent void that a caller can mistake for a
 * legitimate empty/zero outcome. `issues` carries field paths only
 * (import validation), never values. Read-only queries
 * (rankMatches/scoreDonorFor/donorEligibility) keep their nullable
 * shapes: they cannot refuse, only find nothing.
 */
export type ApiRefusalReason =
  | 'signed_out'
  | 'non_demo'
  | 'invalid_input'
  | 'not_found'
  | 'invalid_state'
  | 'not_owner'
  | 'already_committed'
  | 'units_fulfilled'
  | 'storage_failed';

export type ApiResult<T = void> =
  | { ok: true; value: T }
  | { ok: false; reason: ApiRefusalReason; issues?: string[] };

export function ok<T>(value: T): ApiResult<T> {
  return { ok: true, value };
}

export function refuse(
  reason: ApiRefusalReason,
  issues?: string[],
): ApiResult<never> {
  return issues ? { ok: false, reason, issues } : { ok: false, reason };
}

export interface PersistenceError {
  kind: 'save' | 'load';
  message: string;
  actionLabel: string;
}

export interface AppApi {
  state: AppState;
  hydrated: boolean;
  /** Non-null when saving/loading local demo data failed (BB-007/BB-008). */
  persistenceError: PersistenceError | null;
  /** Retry the failed save, or explicitly save fresh demo data after a refused load. */
  retryPersistence: () => Promise<ApiResult>;
  /** Refused (e.g. non-demo build) as a result — never silent (RB-009/RC-002). */
  signInDemo: () => ApiResult;
  signIn: (email: string) => ApiResult;
  signUp: (input: {
    name: string;
    email: string;
    phone: string;
    role: Role;
    /** Explicit choice for donor/both; null only for requester (BB-039). */
    bloodGroup: BloodGroup | null;
    city: string;
    area: string;
    availability: Availability;
    lastDonationDate: string | null;
  }) => ApiResult;
  setOwnLastDonationDate: (date: string | null) => ApiResult;
  signOut: () => ApiResult;
  /** Erase all personal data on this device and sign out (BB-015). */
  deleteMyData: () => Promise<ApiResult>;
  /**
   * Labelled JSON export of local state (BB-037); caller confirms
   * first. RC-001: signed-in only — a signed-out export would dump
   * whatever personal data is still on the device.
   */
  exportData: () => ApiResult<string>;
  /**
   * Backup import/restore (RB-022): validate an export payload through
   * the same path as hydration; on success replace state whole, on
   * failure leave live state untouched and return issue paths only.
   * RC-001: signed-in only — a signed-out import must not restore a
   * session (or anyone's personal data) onto a shared device.
   */
  importData: (json: string) => ApiResult<{
    checksumVerified: boolean;
    /**
     * RD-006: false when no pre-restore snapshot could be kept
     * (over cap/invalid) or it was discarded on an identity switch
     * (RD-002) — callers must not promise undo then.
     */
    undoAvailable: boolean;
  }>;
  /**
   * RC-006 rollback: restore the in-memory snapshot taken immediately
   * before the last successful import. Single-use; discarded on
   * sign-out/delete. RD-002: bound to the importing user — an import
   * landing signed-out or as a different user discards it at once,
   * and only the owner can claim it. Refused `not_found` when no
   * (claimable) snapshot exists.
   */
  undoImport: () => ApiResult;
  /** Narrow patch (no id/email); refused as a result (RB-009/RC-002). */
  updateUser: (patch: UserPatch) => ApiResult;
  setAvailability: (availability: Availability) => ApiResult;
  /** Refused unless an integer in 1..365 (validated here, RB-009/RB-015). */
  setCooldown: (days: number) => ApiResult;
  resetDemo: () => ApiResult;
  /**
   * Validated inside the API (RB-015): creates nothing and refuses
   * with a reason when signed out or the input fails
   * validateRequestInput (issues = failing field names only).
   */
  createRequest: (input: RequestInput) => ApiResult<string>;
  /**
   * Smart-match ranking for a request (RB-015): screens ask the API
   * instead of calling domain scoring directly, so cooldown/committed/
   * declined rules are applied in exactly one place.
   */
  rankMatches: (
    requestId: string,
    radiusKm: number,
  ) => { matches: ScoredDonor[]; excluded: ExcludedDonor[] };
  /** Score one donor for a blood group, or null if the donor is gone. */
  scoreDonorFor: (
    donorId: string,
    bloodGroup: BloodGroup,
  ) => ScoredDonor | null;
  /** Eligibility under the configured cooldown, or null if donor is gone. */
  donorEligibility: (
    donorId: string,
  ) => { eligible: boolean; nextEligibleDate: string | null } | null;
  /**
   * RC-002: `{ ok: true, value: 0 }` means genuinely no additional
   * donors; a refusal (signed out / unknown / closed request) is
   * `{ ok: false, reason }` and must never be shown as "none found".
   */
  notifyMoreDonors: (requestId: string, radiusKm: number) => ApiResult<number>;
  respond: (requestId: string, donorId: string, accept: boolean) => ApiResult;
  markArrived: (requestId: string, donorId: string) => ApiResult;
  markDonated: (requestId: string, donorId: string) => ApiResult;
  cancelRequest: (requestId: string) => ApiResult;
  markNotificationsRead: () => ApiResult;
}

/** Read slice (RB-014): changes whenever state does. */
export interface AppStateSlice {
  state: AppState;
  hydrated: boolean;
  persistenceError: PersistenceError | null;
}

/** Action slice (RB-014): stable identity for the provider's lifetime. */
export type AppActions = Omit<AppApi, keyof AppStateSlice>;
