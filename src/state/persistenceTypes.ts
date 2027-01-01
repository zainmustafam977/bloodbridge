import type {
  AppNotification,
  BloodRequest,
  DonationRecord,
  Donor,
  RequestResponse,
  Settings,
  User,
} from '../domain/types';

/**
 * Persisted-state contract (BB-008), split out of persistence.ts in
 * RD-010: storage key, schema/export versions, size caps, and the
 * persisted shape + parse-result types. `persistence.ts` remains the
 * stable public surface (barrel) for all of these names.
 */

export const STORAGE_KEY = 'bloodbridge-state-v1';
export const SCHEMA_VERSION = 1;

/**
 * RC-005 size caps: a stored/imported payload is untrusted input, so
 * its size is bounded before and during validation — an oversized
 * payload is refused whole (never parsed into memory unbounded,
 * never partially applied). Caps sit far above the seeded demo scale
 * (19 donors) and the UI field limits (notes 300 chars), so no
 * legitimate demo state can reach them.
 */
export const MAX_PAYLOAD_CHARS = 2_000_000;
export const MAX_STRING_LENGTH = 2_000;
/** RD-006: ISO datetimes are ~24-35 chars; 64 leaves generous room. */
export const MAX_DATETIME_LENGTH = 64;
/** RD-006: matching radius is tens of km (seed max 38); 1000 is generous. */
export const MAX_DISTANCE_KM = 1_000;
/** RD-006: lifetime donations at 90-day cooldowns stay far below this. */
export const MAX_TOTAL_DONATIONS = 10_000;
export const COLLECTION_CAPS = {
  donors: 1_000,
  requests: 1_000,
  responses: 5_000,
  donations: 5_000,
  notifications: 1_000,
} as const;

export interface PersistedState {
  user: User | null;
  donors: Donor[];
  requests: BloodRequest[];
  responses: RequestResponse[];
  donations: DonationRecord[];
  notifications: AppNotification[];
  settings: Settings;
  ownLastDonationDate: string | null;
}

export type ParsePersistedResult =
  | {
      ok: true;
      state: PersistedState;
      /** True when a legacy bare state was migrated to the envelope. */
      migrated: boolean;
      schemaVersion: number;
    }
  | {
      ok: false;
      reason:
        | 'corrupt_json'
        | 'invalid_shape'
        | 'unsupported_schema'
        | 'too_large';
      /** Field paths only — never values, so issues are safe to log. */
      issues: string[];
    };

export const EXPORT_VERSION = 1;

/**
 * Placeholder written over seeded donor phones in an export (RB-029).
 * It is a valid-format, clearly fictional number, so a redacted export
 * still passes import validation and referential integrity is kept.
 */
export const REDACTED_SEEDED_PHONE = '0300-0000000';
