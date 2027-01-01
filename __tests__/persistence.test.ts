import {
  SCHEMA_VERSION,
  parsePersistedState,
  serializeState,
  type PersistedState,
} from '../src/state/persistence';
import { buildSeed } from '../src/domain/seed';

function validState(): PersistedState {
  // Relative to real now: semantic validation refuses future timestamps.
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

describe('BB-008 hydration validation + schemaVersion', () => {
  it('serializes an envelope with schemaVersion and round-trips', () => {
    const state = validState();
    const raw = serializeState(state);
    const envelope = JSON.parse(raw);
    expect(envelope.schemaVersion).toBe(SCHEMA_VERSION);
    const result = parsePersistedState(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.migrated).toBe(false);
      expect(result.state).toEqual(state);
    }
  });

  it('migrates a legacy bare state (no envelope) after full validation', () => {
    const state = validState();
    const result = parsePersistedState(JSON.stringify(state));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.migrated).toBe(true);
      expect(result.state).toEqual(state);
    }
  });

  it('refuses corrupt JSON', () => {
    const result = parsePersistedState('{not json');
    expect(result).toMatchObject({ ok: false, reason: 'corrupt_json' });
  });

  it('refuses the old shallow-check payload (donors array only)', () => {
    const result = parsePersistedState(JSON.stringify({ donors: [] }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid_shape');
      expect(result.issues.join(' ')).toMatch(/requests/);
      expect(result.issues.join(' ')).toMatch(/settings/);
    }
  });

  it.each([
    [
      'donor blood group',
      (s: any) => {
        s.donors[0].bloodGroup = 'X+';
      },
    ],
    [
      'donor distance negative',
      (s: any) => {
        s.donors[0].distanceKm = -3;
      },
    ],
    [
      'donor counts fractional',
      (s: any) => {
        s.donors[0].totalDonations = 1.5;
      },
    ],
    [
      'request units zero',
      (s: any) => {
        s.requests[0].unitsNeeded = 0;
      },
    ],
    [
      'request status bogus',
      (s: any) => {
        s.requests[0].status = 'pending';
      },
    ],
    [
      'request requiredBy garbage',
      (s: any) => {
        s.requests[0].requiredBy = 'soon';
      },
    ],
    [
      'response status bogus',
      (s: any) => {
        s.responses[0].status = 'maybe';
      },
    ],
    [
      'response score over 100',
      (s: any) => {
        s.responses[0].matchScore = 140;
      },
    ],
    [
      'donation date invalid',
      (s: any) => {
        s.donations[0].date = '2027-02-30';
      },
    ],
    [
      'notification read not boolean',
      (s: any) => {
        s.notifications[0].read = 'yes';
      },
    ],
    [
      'settings cooldown zero',
      (s: any) => {
        s.settings.cooldownDays = 0;
      },
    ],
    [
      'user role bogus',
      (s: any) => {
        s.user.role = 'admin';
      },
    ],
    [
      'ownLastDonationDate garbage',
      (s: any) => {
        s.ownLastDonationDate = 'yesterday';
      },
    ],
    [
      'donors not array',
      (s: any) => {
        s.donors = {};
      },
    ],
    [
      'duplicate donor ids',
      (s: any) => {
        s.donors[1].id = s.donors[0].id;
      },
    ],
  ])('refuses malformed shape: %s', (_label, mutate) => {
    const state: any = validState();
    mutate(state);
    const result = parsePersistedState(
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, state }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid_shape');
      expect(result.issues.length).toBeGreaterThan(0);
    }
  });

  it('refuses a future schemaVersion instead of guessing', () => {
    const result = parsePersistedState(
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION + 1,
        state: validState(),
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'unsupported_schema' });
  });

  it('refuses envelope without a valid schemaVersion/state pair', () => {
    expect(
      parsePersistedState(
        JSON.stringify({ schemaVersion: '1', state: validState() }),
      ).ok,
    ).toBe(false);
    expect(
      parsePersistedState(JSON.stringify({ schemaVersion: SCHEMA_VERSION })).ok,
    ).toBe(false);
    expect(parsePersistedState(JSON.stringify(null)).ok).toBe(false);
    expect(parsePersistedState(JSON.stringify([1, 2])).ok).toBe(false);
  });

  it('strips unknown fields instead of trusting them', () => {
    const state: any = validState();
    state.evil = 'x';
    state.donors[0].evil = 'x';
    state.user.password = 'should-not-survive';
    const result = parsePersistedState(JSON.stringify(state));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect((result.state as any).evil).toBeUndefined();
      expect((result.state.donors[0] as any).evil).toBeUndefined();
      expect((result.state.user as any).password).toBeUndefined();
    }
  });

  it('accepts null user and null ownLastDonationDate', () => {
    const state = { ...validState(), user: null, ownLastDonationDate: null };
    expect(parsePersistedState(serializeState(state)).ok).toBe(true);
  });
});

describe('RB-002 hydration semantic (cross-entity) validation', () => {
  const FUTURE = '2099-01-01T00:00:00.000Z';
  it.each([
    [
      'duplicate donated (request, donor) pair double-counts units',
      (s: any) => {
        const donated = s.responses.find((r: any) => r.status === 'donated');
        s.responses.push({ ...donated, id: 'res-dup' });
      },
    ],
    [
      'duplicate accepted (request, donor) pair',
      (s: any) => {
        s.responses[0].status = 'accepted';
        s.responses.push({ ...s.responses[0], id: 'res-dup2' });
      },
    ],
    [
      'orphan response requestId',
      (s: any) => {
        s.responses[0].requestId = 'req-ghost';
      },
    ],
    [
      'orphan response donorId',
      (s: any) => {
        s.responses[0].donorId = 'donor-ghost';
      },
    ],
    [
      'orphan donation donorId',
      (s: any) => {
        s.donations[2].donorId = 'donor-ghost';
      },
    ],
    [
      'orphan donation requestId',
      (s: any) => {
        s.donations[2].requestId = 'req-ghost';
      },
    ],
    [
      'orphan notification requestId',
      (s: any) => {
        s.notifications[1].requestId = 'req-ghost';
      },
    ],
    [
      'two isCurrentUser donors',
      (s: any) => {
        s.donors[0].isCurrentUser = true;
        s.donors[1].isCurrentUser = true;
      },
    ],
    [
      'isCurrentUser donor that is not the signed-in user',
      (s: any) => {
        s.donors[0].isCurrentUser = true;
      },
    ],
    [
      'unitsNeeded 999',
      (s: any) => {
        s.requests[0].unitsNeeded = 999;
      },
    ],
    [
      'responseSuccess exceeds responseTotal',
      (s: any) => {
        s.donors[0].responseSuccess = 9;
        s.donors[0].responseTotal = 1;
      },
    ],
    [
      'invalid donor phone',
      (s: any) => {
        s.donors[0].phone = 'not-a-phone';
      },
    ],
    [
      'invalid user phone',
      (s: any) => {
        s.user.phone = '123';
      },
    ],
    [
      'donor/both user with empty phone',
      (s: any) => {
        s.user.phone = '';
      },
    ],
    [
      'future donor lastDonationDate',
      (s: any) => {
        s.donors[0].lastDonationDate = '2099-01-01';
      },
    ],
    [
      'future donation date',
      (s: any) => {
        s.donations[0].date = '2099-01-01';
      },
    ],
    [
      'future ownLastDonationDate',
      (s: any) => {
        s.ownLastDonationDate = '2099-01-01';
      },
    ],
    [
      'future request createdAt',
      (s: any) => {
        s.requests[0].createdAt = FUTURE;
      },
    ],
    [
      'future response respondedAt',
      (s: any) => {
        s.responses[3].respondedAt = FUTURE;
      },
    ],
    [
      'future notification createdAt',
      (s: any) => {
        s.notifications[0].createdAt = FUTURE;
      },
    ],
    [
      'requiredBy before createdAt',
      (s: any) => {
        s.requests[0].requiredBy = '2020-01-01T00:00:00.000Z';
        s.requests[0].createdAt = '2020-01-02T00:00:00.000Z';
      },
    ],
    [
      'donation units absurd',
      (s: any) => {
        s.donations[0].units = 999;
      },
    ],
  ])('refuses semantically corrupt state: %s', (_label, mutate) => {
    const state: any = validState();
    mutate(state);
    const result = parsePersistedState(serializeState(state));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid_shape');
      expect(result.issues.length).toBeGreaterThan(0);
      // Issues are field paths only, never values.
      expect(result.issues.join(' ')).not.toContain('ghost');
    }
  });

  it('valid seed/demo state still hydrates (signed in and signed out)', () => {
    expect(parsePersistedState(serializeState(validState())).ok).toBe(true);
    const signedOut = { ...validState(), user: null };
    expect(parsePersistedState(serializeState(signedOut)).ok).toBe(true);
  });
});
