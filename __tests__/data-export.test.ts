import {
  buildExport,
  parsePersistedState,
  SCHEMA_VERSION,
  type PersistedState,
} from '../src/state/persistence';
import { buildSeed } from '../src/domain/seed';

function demoState(): PersistedState {
  const seed = buildSeed(new Date('2027-01-01T00:00:00Z'));
  return {
    user: null,
    donors: seed.donors,
    requests: seed.requests,
    responses: seed.responses,
    donations: seed.donations,
    notifications: seed.notifications,
    settings: { cooldownDays: 90 },
    ownLastDonationDate: null,
  };
}

describe('BB-037 data export', () => {
  it('produces a labelled, versioned JSON export', () => {
    const json = buildExport(demoState(), new Date('2027-01-01T10:00:00Z'));
    const parsed = JSON.parse(json);
    expect(parsed.app).toBe('BloodBridge');
    expect(parsed.exportVersion).toBe(1);
    expect(parsed.schemaVersion).toBe(SCHEMA_VERSION);
    expect(parsed.exportedAt).toBe('2027-01-01T10:00:00.000Z');
    expect(parsed.demo).toBe(true);
    expect(parsed.warning).toMatch(/phone/i);
    expect(parsed.state.donors.length).toBeGreaterThan(0);
  });

  it('exported state passes the same validation as stored state (future import path)', () => {
    const json = buildExport(demoState(), new Date('2027-01-01T10:00:00Z'));
    const parsed = JSON.parse(json);
    const result = parsePersistedState(
      JSON.stringify({
        schemaVersion: parsed.schemaVersion,
        state: parsed.state,
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('export contains no password field anywhere', () => {
    const json = buildExport(demoState(), new Date());
    expect(json.toLowerCase()).not.toContain('password');
  });
});
