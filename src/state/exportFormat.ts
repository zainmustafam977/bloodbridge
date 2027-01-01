import { stateChecksum } from './checksum';
import { isRecord, type Issues } from './fieldValidation';
import {
  EXPORT_VERSION,
  MAX_PAYLOAD_CHARS,
  REDACTED_SEEDED_PHONE,
  SCHEMA_VERSION,
  type PersistedState,
} from './persistenceTypes';
import { validateState } from './stateValidation';

/**
 * User-initiated data export/import format (split from
 * persistence.ts, RD-010). See buildExport/parseExport below.
 */

/**
 * User-initiated data export (BB-037, minimised RB-029): a labelled JSON
 * copy of the user's own local data, shared only when the user explicitly
 * confirms in Settings. Seeded fictional donors keep their profile/history
 * shape but their phone numbers are redacted to REDACTED_SEEDED_PHONE —
 * an export never dumps the whole seeded directory's numbers. The
 * signed-in user's own profile/phone and entered requests are included
 * (that is the point of the export; the warning travels inside the file).
 * The embedded `state` is exactly the PersistedState shape, so import
 * validates it through the same path as hydration. Passwords are never
 * in state, so they can never be in an export.
 *
 * RC-006: `checksum` is SHA-256 over the canonical form of `state`.
 * It detects corruption/casual tampering on restore; it is not
 * encryption and not authenticity (see docs/DATA-SCHEMA-AND-BACKUP.md
 * for the deliberate unencrypted-export decision). Exports made
 * before RC-006 have no checksum and still restore, labelled legacy.
 */
export function buildExport(state: PersistedState, exportedAt: Date): string {
  const minimised: PersistedState = {
    ...state,
    donors: state.donors.map(donor =>
      donor.isCurrentUser || donor.id === state.user?.id
        ? donor
        : { ...donor, phone: REDACTED_SEEDED_PHONE },
    ),
  };
  const envelope = {
    app: 'BloodBridge',
    exportVersion: EXPORT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: exportedAt.toISOString(),
    demo: true,
    redacted: ['seeded donor phone numbers'],
    warning:
      'Demo export: your entered details on this device, including ' +
      'your phone number and patient codes. Seeded demo donor phone ' +
      'numbers are redacted. Store and share it accordingly.',
    checksum: stateChecksum(minimised),
    state: minimised,
  };
  // RD-006: pretty-printing must not push an export past the import
  // cap and break round-trip. Fall back to compact JSON when the
  // pretty form would exceed it; if even compact exceeds the cap,
  // exportData refuses explicitly rather than handing out a file
  // this app would reject on restore.
  const pretty = JSON.stringify(envelope, null, 2);
  return pretty.length <= MAX_PAYLOAD_CHARS
    ? pretty
    : JSON.stringify(envelope);
}

/* ---------------- validation helpers ---------------- */

export type ParseExportResult =
  | {
      ok: true;
      state: PersistedState;
      /** RC-006: 'verified', or 'legacy_absent' for pre-checksum exports. */
      checksum: 'verified' | 'legacy_absent';
    }
  | {
      ok: false;
      reason:
        | 'corrupt_json'
        | 'invalid_shape'
        | 'unsupported_schema'
        | 'too_large'
        | 'checksum_mismatch';
      issues: string[];
    };

/**
 * Backup import (RB-022): parse a buildExport payload and validate it
 * through exactly the same shape + semantic validation as hydration
 * (validateState) before anything touches live state. A corrupt or
 * tampered import is rejected whole — never partially applied.
 */
export function parseExport(raw: string): ParseExportResult {
  if (raw.length > MAX_PAYLOAD_CHARS) {
    return {
      ok: false,
      reason: 'too_large',
      issues: [`payload (too large: max ${MAX_PAYLOAD_CHARS} chars)`],
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'corrupt_json', issues: ['unparseable JSON'] };
  }
  if (!isRecord(parsed) || parsed.app !== 'BloodBridge') {
    return { ok: false, reason: 'invalid_shape', issues: ['app'] };
  }
  if (parsed.exportVersion !== EXPORT_VERSION) {
    return {
      ok: false,
      reason: 'unsupported_schema',
      issues: [`exportVersion ${String(parsed.exportVersion)} unsupported`],
    };
  }
  if (parsed.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      reason: 'unsupported_schema',
      issues: [`schemaVersion ${String(parsed.schemaVersion)} unsupported`],
    };
  }
  // RC-006: verify integrity before shape validation, so a corrupted
  // or casually tampered file is refused for the honest reason. A
  // missing checksum is a legacy (pre-RC-006) export: still restorable
  // — refusing it could destroy the user's only copy — but labelled.
  let checksum: 'verified' | 'legacy_absent' = 'legacy_absent';
  if (parsed.checksum !== undefined) {
    let computed: string;
    try {
      computed = stateChecksum(parsed.state);
    } catch (error) {
      // RD-003: deeply nested unvalidated state must be refused,
      // never crash the import with an uncaught RangeError.
      if (error instanceof RangeError) {
        return {
          ok: false,
          reason: 'invalid_shape',
          issues: ['state (too deeply nested)'],
        };
      }
      throw error;
    }
    if (typeof parsed.checksum !== 'string' || parsed.checksum !== computed) {
      return {
        ok: false,
        reason: 'checksum_mismatch',
        issues: ['checksum (mismatch)'],
      };
    }
    checksum = 'verified';
  }
  const issues: Issues = [];
  const state = validateState(parsed.state, issues);
  if (!state) {
    return { ok: false, reason: 'invalid_shape', issues: issues.slice(0, 20) };
  }
  return { ok: true, state, checksum };
}
