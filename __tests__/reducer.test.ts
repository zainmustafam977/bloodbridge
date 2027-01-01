jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

import { reducer } from '../src/state/reducer';
import { type AppState } from '../src/state/AppContext';
import type {
  BloodRequest,
  Donor,
  RequestResponse,
  User,
} from '../src/domain/types';

const user: User = {
  id: 'u1',
  name: 'Test User',
  email: 'test@example.com',
  phone: '0300-1234567',
  role: 'both',
  bloodGroup: 'B+',
  city: 'Lahore',
  area: 'Johar Town',
  availability: 'now',
};

function donor(partial: Partial<Donor> = {}): Donor {
  return {
    id: 'd1',
    name: 'Donor One',
    bloodGroup: 'B+',
    city: 'Lahore',
    area: 'Johar Town',
    distanceKm: 2,
    phone: '0300-0000001',
    availability: 'now',
    lastDonationDate: null,
    totalDonations: 0,
    responseSuccess: 0,
    responseTotal: 0,
    verified: false,
    ...partial,
  };
}

function request(partial: Partial<BloodRequest> = {}): BloodRequest {
  return {
    id: 'r1',
    requesterId: 'u1',
    patientCode: 'Patient A',
    bloodGroup: 'B+',
    unitsNeeded: 1,
    hospital: 'Demo Hospital',
    city: 'Lahore',
    area: 'Johar Town',
    urgency: 'critical',
    requiredBy: '2099-01-02T10:00:00.000Z',
    contactPerson: 'Attendant',
    notes: '',
    status: 'searching',
    createdAt: '2027-01-01T09:00:00.000Z',
    ...partial,
  };
}

function response(partial: Partial<RequestResponse> = {}): RequestResponse {
  return {
    id: 'x1',
    requestId: 'r1',
    donorId: 'd1',
    matchScore: 98,
    status: 'pending',
    respondedAt: null,
    ...partial,
  };
}

function state(partial: Partial<AppState> = {}): AppState {
  return {
    user,
    donors: [donor(), donor({ id: 'd2', name: 'Donor Two' })],
    requests: [request()],
    responses: [response()],
    donations: [],
    notifications: [],
    settings: { cooldownDays: 90 },
    ownLastDonationDate: null,
    ...partial,
  };
}

describe('BB-001 reducer state-machine guards', () => {
  it('double-donate is an idempotent no-op (no double count)', () => {
    const arrived = state({
      requests: [request({ status: 'accepted' })],
      responses: [response({ status: 'arrived' })],
    });
    const once = reducer(arrived, {
      type: 'MARK_DONATED',
      now: new Date().toISOString(),
      requestId: 'r1',
      donorId: 'd1',
    });
    expect(once.responses[0].status).toBe('donated');
    expect(once.requests[0].status).toBe('fulfilled');
    expect(once.donors[0].totalDonations).toBe(1);
    expect(once.donations).toHaveLength(1);

    const twice = reducer(once, {
      type: 'MARK_DONATED',
      now: new Date().toISOString(),
      requestId: 'r1',
      donorId: 'd1',
    });
    expect(twice).toBe(once);
    expect(twice.donors[0].totalDonations).toBe(1);
    expect(twice.donors[0].responseTotal).toBe(1);
    expect(twice.donations).toHaveLength(1);
  });

  it('cancel of a fulfilled request is a no-op', () => {
    const fulfilled = state({
      requests: [request({ status: 'fulfilled' })],
      responses: [response({ status: 'donated' })],
    });
    expect(
      reducer(fulfilled, {
        type: 'CANCEL_REQUEST',
        now: new Date().toISOString(),
        requestId: 'r1',
      }),
    ).toBe(fulfilled);
  });

  it('decline after donate does not resurrect a fulfilled request', () => {
    const fulfilled = state({
      requests: [request({ status: 'fulfilled' })],
      responses: [response({ status: 'donated' })],
    });
    const next = reducer(fulfilled, {
      type: 'RESPOND',
      now: new Date().toISOString(),
      requestId: 'r1',
      donorId: 'd1',
      accept: false,
    });
    expect(next).toBe(fulfilled);
    expect(next.requests[0].status).toBe('fulfilled');
    expect(next.responses[0].status).toBe('donated');
  });

  it("another user's request cannot be cancelled", () => {
    const others = state({
      requests: [request({ requesterId: 'someone-else' })],
    });
    expect(
      reducer(others, {
        type: 'CANCEL_REQUEST',
        now: new Date().toISOString(),
        requestId: 'r1',
      }),
    ).toBe(others);
  });

  it('owner can cancel an open request exactly once', () => {
    const open = state();
    const cancelled = reducer(open, {
      type: 'CANCEL_REQUEST',
      now: new Date().toISOString(),
      requestId: 'r1',
    });
    expect(cancelled.requests[0].status).toBe('cancelled');
    expect(
      reducer(cancelled, {
        type: 'CANCEL_REQUEST',
        now: new Date().toISOString(),
        requestId: 'r1',
      }),
    ).toBe(cancelled);
  });

  it('only pending responses can be accepted or declined', () => {
    for (const status of [
      'accepted',
      'declined',
      'arrived',
      'donated',
    ] as const) {
      const s = state({
        requests: [request({ status: 'accepted', unitsNeeded: 2 })],
        responses: [response({ status })],
      });
      expect(
        reducer(s, {
          type: 'RESPOND',
          now: new Date().toISOString(),
          requestId: 'r1',
          donorId: 'd1',
          accept: true,
        }),
      ).toBe(s);
      expect(
        reducer(s, {
          type: 'RESPOND',
          now: new Date().toISOString(),
          requestId: 'r1',
          donorId: 'd1',
          accept: false,
        }),
      ).toBe(s);
    }
  });

  it('respond is a no-op on cancelled, expired and fulfilled requests', () => {
    for (const status of ['cancelled', 'expired', 'fulfilled'] as const) {
      const s = state({ requests: [request({ status })] });
      expect(
        reducer(s, {
          type: 'RESPOND',
          now: new Date().toISOString(),
          requestId: 'r1',
          donorId: 'd1',
          accept: true,
        }),
      ).toBe(s);
    }
  });

  it('arrived requires accepted; donated requires arrived', () => {
    const pending = state();
    expect(
      reducer(pending, {
        type: 'MARK_ARRIVED',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'd1',
      }),
    ).toBe(pending);
    expect(
      reducer(pending, {
        type: 'MARK_DONATED',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'd1',
      }),
    ).toBe(pending);

    const accepted = state({
      requests: [request({ status: 'accepted' })],
      responses: [response({ status: 'accepted' })],
    });
    expect(
      reducer(accepted, {
        type: 'MARK_DONATED',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'd1',
      }),
    ).toBe(accepted);
    const arrived = reducer(accepted, {
      type: 'MARK_ARRIVED',
      now: new Date().toISOString(),
      requestId: 'r1',
      donorId: 'd1',
    });
    expect(arrived.responses[0].status).toBe('arrived');
    expect(
      reducer(arrived, {
        type: 'MARK_ARRIVED',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'd1',
      }),
    ).toBe(arrived);
  });

  it('accept beyond units needed is a no-op in the reducer itself', () => {
    const s = state({
      requests: [request({ status: 'accepted', unitsNeeded: 1 })],
      responses: [
        response({ id: 'x1', donorId: 'd1', status: 'accepted' }),
        response({ id: 'x2', donorId: 'd2', status: 'pending' }),
      ],
    });
    expect(
      reducer(s, {
        type: 'RESPOND',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'd2',
        accept: true,
      }),
    ).toBe(s);
  });

  it('unknown request/donor transitions are no-ops', () => {
    const s = state();
    expect(
      reducer(s, {
        type: 'RESPOND',
        now: new Date().toISOString(),
        requestId: 'nope',
        donorId: 'd1',
        accept: true,
      }),
    ).toBe(s);
    expect(
      reducer(s, {
        type: 'MARK_ARRIVED',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'nope',
      }),
    ).toBe(s);
    expect(
      reducer(s, {
        type: 'CANCEL_REQUEST',
        now: new Date().toISOString(),
        requestId: 'nope',
      }),
    ).toBe(s);
  });

  it('duplicate create and responses for a closed request are no-ops', () => {
    const s = state();
    expect(
      reducer(s, {
        type: 'CREATE_REQUEST',
        now: new Date().toISOString(),
        request: request(),
        responses: [],
      }),
    ).toBe(s);

    const closed = state({ requests: [request({ status: 'cancelled' })] });
    expect(
      reducer(closed, {
        type: 'ADD_RESPONSES',
        now: new Date().toISOString(),
        requestId: 'r1',
        responses: [response({ id: 'x2', donorId: 'd2' })],
      }),
    ).toBe(closed);
  });
});

describe('BB-003/RB-026 closing responses on request closure', () => {
  it('cancelling closes pending, accepted and arrived rows (no dangling commitment)', () => {
    const s = state({
      donors: [donor(), donor({ id: 'd2' }), donor({ id: 'd3' })],
      requests: [request({ status: 'accepted', unitsNeeded: 3 })],
      responses: [
        response({ id: 'x1', donorId: 'd1', status: 'accepted' }),
        response({ id: 'x2', donorId: 'd2', status: 'pending' }),
        response({ id: 'x3', donorId: 'd3', status: 'arrived' }),
      ],
    });
    const next = reducer(s, {
      type: 'CANCEL_REQUEST',
      now: new Date().toISOString(),
      requestId: 'r1',
    });
    expect(next.requests[0].status).toBe('cancelled');
    expect(next.responses.every(r => r.status === 'closed')).toBe(true);
  });

  it('hydration expiry closes pending responses of expired requests', () => {
    const s = state({
      requests: [request({ requiredBy: '2020-01-01T00:00:00.000Z' })],
      responses: [response({ status: 'pending' })],
    });
    const next = reducer(state(), {
      type: 'HYDRATE',
      now: new Date().toISOString(),
      state: s,
    });
    expect(next.requests[0].status).toBe('expired');
    expect(next.responses[0].status).toBe('closed');
  });

  it('hydration closes legacy pendings on already-cancelled requests', () => {
    const s = state({
      requests: [request({ status: 'cancelled' })],
      responses: [response({ status: 'pending' })],
    });
    const next = reducer(state(), {
      type: 'HYDRATE',
      now: new Date().toISOString(),
      state: s,
    });
    expect(next.responses[0].status).toBe('closed');
  });

  it('RB-026: hydration closes accepted/arrived rows dangling on terminal requests, keeps donated', () => {
    const s = state({
      donors: [donor(), donor({ id: 'd2' }), donor({ id: 'd3' })],
      requests: [request({ status: 'expired' })],
      responses: [
        response({ id: 'x1', donorId: 'd1', status: 'accepted' }),
        response({ id: 'x2', donorId: 'd2', status: 'arrived' }),
        response({ id: 'x3', donorId: 'd3', status: 'donated' }),
      ],
    });
    const next = reducer(state(), {
      type: 'HYDRATE',
      now: new Date().toISOString(),
      state: s,
    });
    expect(next.responses.find(r => r.id === 'x1')?.status).toBe('closed');
    expect(next.responses.find(r => r.id === 'x2')?.status).toBe('closed');
    expect(next.responses.find(r => r.id === 'x3')?.status).toBe('donated');
  });

  it('fulfilling a request closes remaining pending/accepted/arrived, keeps donated', () => {
    const s = state({
      donors: [
        donor(),
        donor({ id: 'd2' }),
        donor({ id: 'd3' }),
        donor({ id: 'd4' }),
      ],
      requests: [request({ status: 'accepted', unitsNeeded: 1 })],
      responses: [
        response({ id: 'x1', donorId: 'd1', status: 'arrived' }),
        response({ id: 'x2', donorId: 'd2', status: 'pending' }),
        response({ id: 'x3', donorId: 'd3', status: 'accepted' }),
        response({ id: 'x4', donorId: 'd4', status: 'arrived' }),
      ],
    });
    const next = reducer(s, {
      type: 'MARK_DONATED',
      now: new Date().toISOString(),
      requestId: 'r1',
      donorId: 'd1',
    });
    expect(next.requests[0].status).toBe('fulfilled');
    expect(next.responses.find(r => r.id === 'x1')?.status).toBe('donated');
    expect(next.responses.find(r => r.id === 'x2')?.status).toBe('closed');
    expect(next.responses.find(r => r.id === 'x3')?.status).toBe('closed');
    expect(next.responses.find(r => r.id === 'x4')?.status).toBe('closed');
  });
});

import { rankDonors } from '../src/domain/matching';

describe('BB-005 signed-in user enters the donor pool', () => {
  const poolIds = (s: AppState) =>
    rankDonors(s.donors, 'B+', {
      now: new Date(),
      cooldownDays: 90,
      radiusKm: 100,
    }).matches.map(m => m.donor.id);

  it('donor/both user is added with isCurrentUser and matched', () => {
    const signedIn = reducer(state({ user: null }), {
      type: 'SET_USER',
      user,
    });
    const me = signedIn.donors.find(d => d.isCurrentUser);
    expect(me).toBeDefined();
    expect(me?.id).toBe(user.id);
    expect(me?.name).toBe(user.name);
    expect(me?.bloodGroup).toBe(user.bloodGroup);
    expect(me?.phone).toBe(user.phone);
    expect(me?.availability).toBe('now');
    expect(poolIds(signedIn)).toContain(user.id);
  });

  it('requester-only user does not enter the pool', () => {
    const signedIn = reducer(state({ user: null }), {
      type: 'SET_USER',
      user: { ...user, role: 'requester' },
    });
    expect(signedIn.donors.some(d => d.isCurrentUser)).toBe(false);
    expect(poolIds(signedIn)).not.toContain(user.id);
  });

  it('availability toggle moves the user in and out of the pool', () => {
    const signedIn = reducer(state({ user: null }), {
      type: 'SET_USER',
      user,
    });
    const off = reducer(signedIn, {
      type: 'UPDATE_USER',
      patch: { availability: 'unavailable' },
    });
    expect(off.donors.find(d => d.isCurrentUser)?.availability).toBe(
      'unavailable',
    );
    expect(poolIds(off)).not.toContain(user.id);

    const on = reducer(off, {
      type: 'UPDATE_USER',
      patch: { availability: 'now', bloodGroup: 'O-' },
    });
    expect(on.donors.find(d => d.isCurrentUser)?.bloodGroup).toBe('O-');
    expect(poolIds(on)).toContain(user.id);
  });

  it('role change to requester leaves pool; sign-out leaves pool', () => {
    const signedIn = reducer(state({ user: null }), {
      type: 'SET_USER',
      user,
    });
    const asRequester = reducer(signedIn, {
      type: 'UPDATE_USER',
      patch: { role: 'requester' },
    });
    expect(asRequester.donors.some(d => d.isCurrentUser)).toBe(false);
    expect(poolIds(asRequester)).not.toContain(user.id);

    const signedOut = reducer(signedIn, { type: 'SET_USER', user: null });
    expect(signedOut.donors.some(d => d.isCurrentUser)).toBe(false);
    expect(poolIds(signedOut)).not.toContain(user.id);
  });

  it('re-sync preserves donation stats and never duplicates the record', () => {
    const signedIn = reducer(state({ user: null }), {
      type: 'SET_USER',
      user,
    });
    const again = reducer(signedIn, { type: 'SET_USER', user });
    expect(again.donors.filter(d => d.isCurrentUser)).toHaveLength(1);

    const withRequest: AppState = {
      ...again,
      requests: [request({ requesterId: 'someone-else', status: 'accepted' })],
      responses: [response({ donorId: user.id, status: 'arrived' })],
    };
    const donated = reducer(withRequest, {
      type: 'MARK_DONATED',
      now: new Date().toISOString(),
      requestId: 'r1',
      donorId: user.id,
    });
    const before = donated.donors.find(d => d.isCurrentUser);
    expect(before?.totalDonations).toBeGreaterThan(0);
    expect(donated.ownLastDonationDate).toBe(
      new Date().toISOString().slice(0, 10),
    );

    const renamed = reducer(donated, {
      type: 'UPDATE_USER',
      patch: { name: 'Renamed User' },
    });
    const after = renamed.donors.find(d => d.isCurrentUser);
    expect(after?.name).toBe('Renamed User');
    expect(after?.totalDonations).toBe(before?.totalDonations);
    expect(after?.responseTotal).toBe(before?.responseTotal);
  });

  it('hydrated legacy user and demo reset both restore pool membership', () => {
    const legacy = state({ user, donors: [donor()] });
    const hydrated = reducer(state({ user: null }), {
      type: 'HYDRATE',
      now: new Date().toISOString(),
      state: legacy,
    });
    expect(hydrated.donors.some(d => d.isCurrentUser)).toBe(true);

    const reset = reducer(hydrated, {
      type: 'RESET_DEMO',
      now: new Date().toISOString(),
    });
    expect(reset.user?.id).toBe(user.id);
    expect(reset.donors.filter(d => d.isCurrentUser)).toHaveLength(1);
    expect(poolIds(reset)).toContain(user.id);
  });
});

describe('BB-006 reducer refuses an invalid donor phone', () => {
  it('UPDATE_USER with blank/invalid phone for a donor is a no-op', () => {
    const signedIn = reducer(state({ user: null }), {
      type: 'SET_USER',
      user,
    });
    expect(
      reducer(signedIn, { type: 'UPDATE_USER', patch: { phone: '' } }),
    ).toBe(signedIn);
    expect(
      reducer(signedIn, { type: 'UPDATE_USER', patch: { phone: '123' } }),
    ).toBe(signedIn);
    const ok = reducer(signedIn, {
      type: 'UPDATE_USER',
      patch: { phone: '0321-7654321' },
    });
    expect(ok.user?.phone).toBe('0321-7654321');
    expect(ok.donors.find(d => d.isCurrentUser)?.phone).toBe('0321-7654321');
  });
});

describe('RB-007 reducer trust gaps', () => {
  it('CREATE_REQUEST dedupes batch, drops self/orphan/wrong-request rows, normalises status', () => {
    const s = state({ requests: [], responses: [] });
    const next = reducer(s, {
      type: 'CREATE_REQUEST',
      now: new Date().toISOString(),
      request: request({ id: 'r9', status: 'fulfilled' }),
      responses: [
        response({
          id: 'a1',
          requestId: 'r9',
          donorId: 'd1',
          status: 'donated',
        }),
        response({ id: 'a2', requestId: 'r9', donorId: 'd1' }),
        response({ id: 'a3', requestId: 'r9', donorId: 'u1' }),
        response({ id: 'a4', requestId: 'r9', donorId: 'ghost' }),
        response({ id: 'a5', requestId: 'other', donorId: 'd2' }),
        response({
          id: 'a6',
          requestId: 'r9',
          donorId: 'd2',
          status: 'accepted',
        }),
      ],
    });
    expect(next.requests[0].status).toBe('searching');
    const rows = next.responses.filter(r => r.requestId === 'r9');
    expect(rows.map(r => r.donorId).sort()).toEqual(['d1', 'd2']);
    expect(rows.every(r => r.status === 'pending')).toBe(true);
    expect(rows.every(r => r.respondedAt === null)).toBe(true);
  });

  it('ADD_RESPONSES dedupes batch, drops self/orphan rows, normalises status', () => {
    const s = state({ responses: [] });
    const next = reducer(s, {
      type: 'ADD_RESPONSES',
      now: new Date().toISOString(),
      requestId: 'r1',
      responses: [
        response({ id: 'b1', donorId: 'd1', status: 'accepted' }),
        response({ id: 'b2', donorId: 'd1' }),
        response({ id: 'b3', donorId: 'u1' }),
        response({ id: 'b4', donorId: 'ghost' }),
        response({ id: 'b5', donorId: 'd2' }),
      ],
    });
    expect(next.responses.map(r => r.donorId).sort()).toEqual(['d1', 'd2']);
    expect(next.responses.every(r => r.status === 'pending')).toBe(true);
  });

  it('no self-response: requester cannot accept or decline own request', () => {
    const s = state({
      donors: [donor(), donor({ id: 'u1', name: 'Self', isCurrentUser: true })],
      responses: [response({ donorId: 'u1' })],
    });
    expect(
      reducer(s, {
        type: 'RESPOND',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'u1',
        accept: true,
      }),
    ).toBe(s);
    expect(
      reducer(s, {
        type: 'RESPOND',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'u1',
        accept: false,
      }),
    ).toBe(s);
  });

  it('accept after the needed-by deadline is rejected even before the sweep', () => {
    const s = state({
      requests: [request({ requiredBy: '2020-01-01T00:00:00.000Z' })],
    });
    expect(
      reducer(s, {
        type: 'RESPOND',
        now: new Date().toISOString(),
        requestId: 'r1',
        donorId: 'd1',
        accept: true,
      }),
    ).toBe(s);
    // Widening an overdue request is likewise refused.
    expect(
      reducer(state({ requests: s.requests, responses: [] }), {
        type: 'ADD_RESPONSES',
        now: new Date().toISOString(),
        requestId: 'r1',
        responses: [response({ id: 'c1', donorId: 'd2' })],
      }).responses,
    ).toHaveLength(0);
  });

  it('SET_COOLDOWN is bounded to integer 1..365', () => {
    const s = state();
    for (const bad of [0, -5, 366, 9999, 1.5, NaN, Infinity]) {
      expect(reducer(s, { type: 'SET_COOLDOWN', days: bad })).toBe(s);
    }
    expect(
      reducer(s, { type: 'SET_COOLDOWN', days: 1 }).settings.cooldownDays,
    ).toBe(1);
    expect(
      reducer(s, { type: 'SET_COOLDOWN', days: 365 }).settings.cooldownDays,
    ).toBe(365);
  });

  it('UPDATE_USER cannot patch id or email identity fields', () => {
    const s = state();
    const next = reducer(s, {
      type: 'UPDATE_USER',
      patch: {
        id: 'hacked',
        email: 'hacked@example.com',
        name: 'New Name',
      } as any,
    });
    expect(next.user?.id).toBe('u1');
    expect(next.user?.email).toBe('test@example.com');
    expect(next.user?.name).toBe('New Name');
  });
});

describe('RC-007 reducer purity', () => {
  it('same state + same action (with injected now) gives deep-equal results', () => {
    const s = state();
    const action = {
      type: 'RESPOND' as const,
      requestId: 'r1',
      donorId: 'd1',
      accept: true,
      now: '2027-01-01T10:00:00.000Z',
    };
    const a = reducer(s, action);
    const b = reducer(s, action);
    expect(a).toEqual(b);
    expect(a.notifications[0].createdAt).toBe('2027-01-01T10:00:00.000Z');
    expect(a.responses[0].respondedAt).toBe('2027-01-01T10:00:00.000Z');
  });

  it('MARK_DONATED derives donation/notification ids deterministically', () => {
    const s = state({
      requests: [request({ status: 'accepted' })],
      responses: [response({ status: 'arrived' })],
    });
    const action = {
      type: 'MARK_DONATED' as const,
      requestId: 'r1',
      donorId: 'd1',
      now: '2027-01-01T10:00:00.000Z',
    };
    const a = reducer(s, action);
    const b = reducer(s, action);
    expect(a).toEqual(b);
    expect(a.donations[0].date).toBe('2027-01-01');
  });
});
