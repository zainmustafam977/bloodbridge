import {
  buildExport,
  COLLECTION_CAPS,
  MAX_PAYLOAD_CHARS,
  MAX_STRING_LENGTH,
  parseExport,
  REDACTED_SEEDED_PHONE,
  parsePersistedState,
  serializeState,
  type PersistedState,
} from '../src/state/persistence';
import { buildSeed } from '../src/domain/seed';

function demoState(): PersistedState {
  const seed = buildSeed(new Date());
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

function tampered(mutate: (s: PersistedState) => void): string {
  const state = demoState();
  mutate(state);
  return buildExport(state, new Date());
}

describe('RB-022 backup import/restore', () => {
  it('round-trips export -> import -> state equal except redacted seeded phones (RB-029)', () => {
    const state = demoState();
    const result = parseExport(buildExport(state, new Date()));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state).toEqual({
        ...state,
        donors: state.donors.map(d => ({
          ...d,
          phone: REDACTED_SEEDED_PHONE,
        })),
      });
    }
  });

  it('rejects non-JSON and wrong-app/wrong-version payloads', () => {
    expect(parseExport('not json').ok).toBe(false);
    expect(parseExport('{"app":"Other","state":{}}').ok).toBe(false);
    const parsed = JSON.parse(buildExport(demoState(), new Date()));
    parsed.exportVersion = 99;
    expect(parseExport(JSON.stringify(parsed)).ok).toBe(false);
    parsed.exportVersion = 1;
    parsed.schemaVersion = 99;
    expect(parseExport(JSON.stringify(parsed)).ok).toBe(false);
  });

  it('rejects semantically corrupt imports (same checks as hydration)', () => {
    // duplicate (request, donor) response rows
    expect(
      parseExport(
        tampered(s => {
          s.responses.push({ ...s.responses[0], id: 'res-dup' });
        }),
      ).ok,
    ).toBe(false);
    // orphan response references
    expect(
      parseExport(
        tampered(s => {
          s.responses[0] = { ...s.responses[0], donorId: 'donor-ghost' };
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseExport(
        tampered(s => {
          s.responses[0] = { ...s.responses[0], requestId: 'req-ghost' };
        }),
      ).ok,
    ).toBe(false);
    // two current users
    expect(
      parseExport(
        tampered(s => {
          s.donors[0] = { ...s.donors[0], isCurrentUser: true };
          s.donors[1] = { ...s.donors[1], isCurrentUser: true };
        }),
      ).ok,
    ).toBe(false);
    // absurd units, response counters, invalid phone, future donation
    expect(
      parseExport(
        tampered(s => {
          s.requests[0] = { ...s.requests[0], unitsNeeded: 999 };
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseExport(
        tampered(s => {
          s.donors[0] = { ...s.donors[0], responseSuccess: 9, responseTotal: 1 };
        }),
      ).ok,
    ).toBe(false);
    // Invalid phone: tamper after export, since buildExport redacts
    // seeded phones (RB-029) and would otherwise mask the corruption.
    // Checksum stripped (legacy path) so this proves phone validation
    // itself, not RC-006 checksum refusal.
    const phoneTampered = JSON.parse(buildExport(demoState(), new Date()));
    delete phoneTampered.checksum;
    phoneTampered.state.donors[0].phone = 'not-a-phone';
    expect(parseExport(JSON.stringify(phoneTampered)).ok).toBe(false);
    expect(
      parseExport(
        tampered(s => {
          s.donors[0] = { ...s.donors[0], lastDonationDate: '2999-01-01' };
        }),
      ).ok,
    ).toBe(false);
  });

  it('hydration applies the same semantic checks (shared validator)', () => {
    const state = demoState();
    state.responses.push({ ...state.responses[0], id: 'res-dup' });
    expect(parsePersistedState(serializeState(state)).ok).toBe(false);
    expect(parsePersistedState(serializeState(demoState())).ok).toBe(true);
  });
});


describe('RC-005 import/persistence size caps', () => {
  it('refuses oversized payloads before parsing (import and hydration)', () => {
    const huge = 'x'.repeat(MAX_PAYLOAD_CHARS + 1);
    const imported = parseExport(huge);
    expect(imported.ok).toBe(false);
    if (!imported.ok) {
      expect(imported.reason).toBe('too_large');
    }
    const hydrated = parsePersistedState(huge);
    expect(hydrated.ok).toBe(false);
    if (!hydrated.ok) {
      expect(hydrated.reason).toBe('too_large');
    }
  });

  it('refuses collections over the cap, accepts exactly at the cap', () => {
    const over = tampered(s => {
      const extra = Array.from(
        { length: COLLECTION_CAPS.donors + 1 - s.donors.length },
        (_, i) => ({ ...s.donors[0], id: `donor-extra-${i}` }),
      );
      s.donors = [...s.donors, ...extra];
    });
    const refused = parseExport(over);
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.issues.some(i => i.startsWith('donors'))).toBe(true);
    }

    const atCap = tampered(s => {
      const extra = Array.from(
        { length: COLLECTION_CAPS.donors - s.donors.length },
        (_, i) => ({ ...s.donors[0], id: `donor-extra-${i}` }),
      );
      s.donors = [...s.donors, ...extra];
    });
    expect(parseExport(atCap).ok).toBe(true);
  });

  it('refuses over-long strings, accepts exactly at the cap', () => {
    const over = tampered(s => {
      s.requests[0] = {
        ...s.requests[0],
        notes: 'x'.repeat(MAX_STRING_LENGTH + 1),
      };
    });
    const refused = parseExport(over);
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.issues.some(i => i.includes('notes'))).toBe(true);
    }

    const atCap = tampered(s => {
      s.requests[0] = {
        ...s.requests[0],
        notes: 'x'.repeat(MAX_STRING_LENGTH),
      };
    });
    expect(parseExport(atCap).ok).toBe(true);
  });
});

describe('RC-006 export checksum', () => {
  it('export carries a sha256 checksum that verifies on import', () => {
    const parsed = JSON.parse(buildExport(demoState(), new Date()));
    expect(parsed.checksum).toMatch(/^sha256:[0-9a-f]{64}$/);
    const result = parseExport(JSON.stringify(parsed));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.checksum).toBe('verified');
    }
  });

  it('tampering with the state after export is refused by checksum', () => {
    const parsed = JSON.parse(buildExport(demoState(), new Date()));
    parsed.state.settings.cooldownDays = 30;
    const result = parseExport(JSON.stringify(parsed));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('checksum_mismatch');
    }
  });

  it('legacy exports without a checksum still restore, labelled legacy', () => {
    const parsed = JSON.parse(buildExport(demoState(), new Date()));
    delete parsed.checksum;
    const result = parseExport(JSON.stringify(parsed));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.checksum).toBe('legacy_absent');
    }
  });

  it('key reordering does not break the checksum (canonical form)', () => {
    const parsed = JSON.parse(buildExport(demoState(), new Date()));
    const reorderedState = Object.fromEntries(
      Object.entries(parsed.state).reverse(),
    );
    const result = parseExport(
      JSON.stringify({ ...parsed, state: reorderedState }),
    );
    expect(result.ok).toBe(true);
  });
});

describe('RD-003 deeply nested import refuses instead of crashing', () => {
  it('parseExport returns a refusal for ~50k-deep state, never throws', () => {
    const depth = 50000;
    const nested = '{"x":'.repeat(depth) + '1' + '}'.repeat(depth);
    const raw =
      '{"app":"BloodBridge","exportVersion":1,"schemaVersion":1,' +
      '"checksum":"sha256:deadbeef","state":' +
      nested +
      '}';
    expect(raw.length).toBeLessThan(MAX_PAYLOAD_CHARS);
    let result: ReturnType<typeof parseExport> | undefined;
    expect(() => {
      result = parseExport(raw);
    }).not.toThrow();
    expect(result?.ok).toBe(false);
    if (result && !result.ok) {
      expect(result.issues.join(' ')).toMatch(/nest|depth/i);
    }
  });
});

describe('RD-006 caps and export/import round-trip', () => {
  it('datetime fields have a length cap (boundary accepted, over refused)', () => {
    const atCap = tampered(s => {
      // 64-char ISO datetime (long fractional seconds).
      s.requests[0] = {
        ...s.requests[0],
        createdAt: '2026-01-01T00:00:00.' + '0'.repeat(43) + 'Z',
      };
      expect(s.requests[0].createdAt).toHaveLength(64);
    });
    expect(parseExport(atCap).ok).toBe(true);
    const over = tampered(s => {
      s.requests[0] = {
        ...s.requests[0],
        createdAt: '2026-01-01T00:00:00.' + '0'.repeat(200) + 'Z',
      };
    });
    const refused = parseExport(over);
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.issues.some(i => i.includes('createdAt'))).toBe(true);
    }
  });

  it('distanceKm and totalDonations are bounded (boundary accepted)', () => {
    expect(
      parseExport(
        tampered(s => {
          s.donors[0] = { ...s.donors[0], distanceKm: 1000, totalDonations: 10000 };
        }),
      ).ok,
    ).toBe(true);
    expect(
      parseExport(
        tampered(s => {
          s.donors[0] = { ...s.donors[0], distanceKm: 1000.1 };
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseExport(
        tampered(s => {
          s.donors[0] = { ...s.donors[0], totalDonations: 10001 };
        }),
      ).ok,
    ).toBe(false);
  });

  it('export never exceeds import cap when compact form fits (round-trip)', () => {
    const state = demoState();
    const baseDonor = { ...state.donors[0] };
    delete baseDonor.isCurrentUser;
    state.donors = Array.from({ length: 100 }, (_, i) => ({
      ...baseDonor,
      id: `donor-bulk-${i}`,
    }));
    const baseRequest = state.requests[0];
    state.requests = Array.from({ length: 50 }, (_, i) => ({
      ...baseRequest,
      id: `req-bulk-${i}`,
    }));
    state.responses = state.donors.flatMap(donor =>
      state.requests.map(request => ({
        id: `res-${donor.id}-${request.id}`,
        requestId: request.id,
        donorId: donor.id,
        matchScore: 50,
        status: 'pending' as const,
        respondedAt: null,
      })),
    );
    const baseDonation = state.donations[0];
    state.donations = Array.from({ length: 5000 }, (_, i) => ({
      ...baseDonation,
      id: `don-bulk-${i}`,
      donorId: state.donors[0].id,
      requestId: null,
    }));
    const baseNotification = state.notifications[0];
    state.notifications = Array.from({ length: 1000 }, (_, i) => ({
      ...baseNotification,
      id: `notif-bulk-${i}`,
      requestId: null,
    }));
    const exported = buildExport(state, new Date());
    expect(exported.length).toBeLessThanOrEqual(MAX_PAYLOAD_CHARS);
    const result = parseExport(exported);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.checksum).toBe('verified');
      expect(result.state.responses).toHaveLength(5000);
    }
  });
});
