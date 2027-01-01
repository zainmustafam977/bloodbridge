import {
  SCHEMA_VERSION,
  migratePersistedState,
  parsePersistedState,
  type PersistedState,
} from '../src/state/persistence';
import { buildSeed } from '../src/domain/seed';

function validState(): PersistedState {
  const seed = buildSeed(new Date());
  return {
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
    ...seed,
    settings: { cooldownDays: 90 },
    ownLastDonationDate: '2026-06-15',
  };
}

describe('RC-030 versioned migration path', () => {
  it('migrates an envelope at an older schemaVersion (0) instead of refusing', () => {
    const state = validState();
    const result = parsePersistedState(
      JSON.stringify({ schemaVersion: 0, state }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.migrated).toBe(true);
      expect(result.schemaVersion).toBe(0);
      expect(result.state).toEqual(state);
    }
  });

  it('migratePersistedState steps 0 -> current and reports the path', () => {
    const state = validState();
    const result = migratePersistedState(0, state);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.fromVersion).toBe(0);
      expect(result.toVersion).toBe(SCHEMA_VERSION);
      expect(result.steps).toEqual(['0->1']);
      expect(result.state).toEqual(state);
    }
  });

  it('migratePersistedState is a no-op at the current version', () => {
    const state = validState();
    const result = migratePersistedState(SCHEMA_VERSION, state);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.steps).toEqual([]);
      expect(result.state).toEqual(state);
    }
  });

  it('refuses a future schemaVersion (no guessing forwards)', () => {
    const result = migratePersistedState(SCHEMA_VERSION + 1, validState());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.join(' ')).toMatch(/newer|unsupported/i);
    }
    const parsed = parsePersistedState(
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION + 1,
        state: validState(),
      }),
    );
    expect(parsed).toMatchObject({ ok: false, reason: 'unsupported_schema' });
  });

  it('refuses a negative schemaVersion', () => {
    const result = parsePersistedState(
      JSON.stringify({ schemaVersion: -1, state: validState() }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'unsupported_schema' });
  });

  it('a migrated payload still faces full validation (no bypass)', () => {
    const broken = { ...validState(), donors: 'not-an-array' };
    const result = parsePersistedState(
      JSON.stringify({ schemaVersion: 0, state: broken }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid_shape');
    }
  });
});
