import { isRecord, type Issues } from './fieldValidation';
import {
  MAX_PAYLOAD_CHARS,
  SCHEMA_VERSION,
  type ParsePersistedResult,
  type PersistedState,
} from './persistenceTypes';
import { validateState } from './stateValidation';

/**
 * Versioned storage envelope (split from persistence.ts, RD-010):
 * serialize, stepwise migration (RC-030), and hydration parsing with
 * safe-refuse semantics. Storage key is unchanged so installs with
 * the old bare-state payload are found and migrated; anything
 * malformed, corrupt, or from a newer schema is refused without
 * overwriting the stored payload.
 */

export function serializeState(state: PersistedState): string {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, state });
}

/* ---------------- versioned migration (RC-030) ---------------- */

/**
 * One step of the migration chain: transforms a raw (unvalidated)
 * state at version N into the raw state shape of version N+1.
 * Migrations run BEFORE validateState, and the migrated result must
 * still pass full validation — a migration is a shape transform,
 * never a validation bypass. Each step must be total and pure: no
 * I/O, no Date.now(), no inventing user data (fill only structural
 * defaults the new schema requires, and document each one here).
 */
type MigrationStep = (rawState: unknown) => unknown;

const MIGRATIONS: Record<number, MigrationStep> = {
  // 0 -> 1: schema 1 introduced the { schemaVersion, state } envelope;
  // the state shape itself did not change, so the step is the
  // identity transform. (Bare schema-0 payloads reach here as the
  // state itself; envelope schema-0 payloads as their `state`.)
  0: rawState => rawState,
};

export type MigratePersistedResult =
  | {
      ok: true;
      /** Raw state at SCHEMA_VERSION; still needs validateState. */
      state: unknown;
      fromVersion: number;
      toVersion: number;
      /** Steps applied, e.g. ['0->1']; empty when already current. */
      steps: string[];
    }
  | { ok: false; issues: string[] };

/**
 * Migrate a raw persisted state from `fromVersion` to the current
 * SCHEMA_VERSION, one registered step at a time. Refuses (never
 * guesses) when: the version is negative/non-integer, newer than
 * this build supports, or a step in the chain is missing. Adding a
 * future schema version means: bump SCHEMA_VERSION, add the
 * N -> N+1 step above, and add a migration test from the old
 * version — old payloads then keep loading instead of being refused.
 */
export function migratePersistedState(
  fromVersion: number,
  rawState: unknown,
): MigratePersistedResult {
  if (!Number.isInteger(fromVersion) || fromVersion < 0) {
    return {
      ok: false,
      issues: [`schemaVersion ${String(fromVersion)} unsupported`],
    };
  }
  if (fromVersion > SCHEMA_VERSION) {
    return {
      ok: false,
      issues: [
        `schemaVersion ${fromVersion} > supported ${SCHEMA_VERSION} (newer than this build)`,
      ],
    };
  }
  let state = rawState;
  const steps: string[] = [];
  for (let v = fromVersion; v < SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) {
      return {
        ok: false,
        issues: [`schemaVersion ${v} has no migration path to ${v + 1}`],
      };
    }
    state = step(state);
    steps.push(`${v}->${v + 1}`);
  }
  return {
    ok: true,
    state,
    fromVersion,
    toVersion: SCHEMA_VERSION,
    steps,
  };
}

/* ---------------- entry point ---------------- */

export function parsePersistedState(raw: string): ParsePersistedResult {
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

  if (!isRecord(parsed)) {
    return { ok: false, reason: 'invalid_shape', issues: ['state'] };
  }

  // Envelope form: { schemaVersion, state }
  if ('schemaVersion' in parsed || 'state' in parsed) {
    const version = parsed.schemaVersion;
    if (typeof version !== 'number' || !Number.isInteger(version)) {
      return {
        ok: false,
        reason: 'invalid_shape',
        issues: ['schemaVersion'],
      };
    }
    const migration = migratePersistedState(version, parsed.state);
    if (!migration.ok) {
      return {
        ok: false,
        reason: 'unsupported_schema',
        issues: migration.issues,
      };
    }
    const issues: Issues = [];
    const state = validateState(migration.state, issues);
    if (!state) {
      return {
        ok: false,
        reason: 'invalid_shape',
        issues: issues.slice(0, 20),
      };
    }
    return {
      ok: true,
      state,
      migrated: migration.steps.length > 0,
      schemaVersion: version,
    };
  }

  // Legacy bare state (schema 0): run the migration chain, then
  // accept only if the migrated result is fully valid.
  const migration = migratePersistedState(0, parsed);
  if (!migration.ok) {
    return {
      ok: false,
      reason: 'unsupported_schema',
      issues: migration.issues,
    };
  }
  const issues: Issues = [];
  const state = validateState(migration.state, issues);
  if (!state) {
    return { ok: false, reason: 'invalid_shape', issues: issues.slice(0, 20) };
  }
  return { ok: true, state, migrated: true, schemaVersion: 0 };
}
