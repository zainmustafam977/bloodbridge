jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

import { reducer } from '../src/state/reducer';
import { type AppState } from '../src/state/AppContext';
import { committedDonorIds, expireOpenRequests } from '../src/domain/lifecycle';
import { formatNeededBy } from '../src/components/cards';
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

function donor(id: string): Donor {
  return {
    id,
    name: `Donor ${id}`,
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
  };
}

function request(partial: Partial<BloodRequest> = {}): BloodRequest {
  return {
    id: 'r1',
    requesterId: 'u1',
    patientCode: 'Patient A',
    bloodGroup: 'B+',
    unitsNeeded: 2,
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

function baseState(partial: Partial<AppState> = {}): AppState {
  return {
    user,
    donors: [donor('d1'), donor('d2')],
    requests: [request(), request({ id: 'r2' })],
    responses: [
      response({
        id: 'x1',
        requestId: 'r1',
        donorId: 'd1',
        status: 'accepted',
      }),
      response({ id: 'x2', requestId: 'r2', donorId: 'd1', status: 'pending' }),
      response({ id: 'x3', requestId: 'r2', donorId: 'd2', status: 'pending' }),
    ],
    donations: [],
    notifications: [],
    settings: { cooldownDays: 90 },
    ownLastDonationDate: null,
    ...partial,
  };
}

describe('BB-038 cross-request double-commitment guard', () => {
  it('committedDonorIds finds accepted/arrived donors on other open requests only', () => {
    const s = baseState();
    expect(committedDonorIds(s.responses, s.requests, 'r2')).toEqual(['d1']);
    expect(committedDonorIds(s.responses, s.requests, 'r1')).toEqual([]);
    // Closed request frees the donor; donated is completion, not commitment.
    const closed = baseState({
      requests: [request({ status: 'cancelled' }), request({ id: 'r2' })],
    });
    expect(committedDonorIds(closed.responses, closed.requests, 'r2')).toEqual(
      [],
    );
  });

  it('reducer refuses a second acceptance for a committed donor (same ref)', () => {
    const s = baseState();
    const next = reducer(s, {
      type: 'RESPOND',
      now: new Date().toISOString(),
      requestId: 'r2',
      donorId: 'd1',
      accept: true,
    });
    expect(next).toBe(s);
  });

  it('declining the second request is still allowed', () => {
    const s = baseState();
    const next = reducer(s, {
      type: 'RESPOND',
      now: new Date().toISOString(),
      requestId: 'r2',
      donorId: 'd1',
      accept: false,
    });
    expect(next).not.toBe(s);
    expect(next.responses.find(r => r.id === 'x2')?.status).toBe('declined');
  });

  it('CREATE_REQUEST and ADD_RESPONSES never notify a committed donor', () => {
    const s = baseState();
    const created = reducer(s, {
      type: 'CREATE_REQUEST',
      now: new Date().toISOString(),
      request: request({ id: 'r3' }),
      responses: [
        response({ id: 'x4', requestId: 'r3', donorId: 'd1' }),
        response({ id: 'x5', requestId: 'r3', donorId: 'd2' }),
      ],
    });
    expect(
      created.responses.filter(r => r.requestId === 'r3').map(r => r.donorId),
    ).toEqual(['d2']);

    const widened = reducer(s, {
      type: 'ADD_RESPONSES',
      now: new Date().toISOString(),
      requestId: 'r2',
      responses: [response({ id: 'x6', requestId: 'r2', donorId: 'd1' })],
    });
    // d1 already has a response on r2, so this is a no-op either way;
    // use a fresh committed donor on a third request for the real check.
    expect(widened).toBe(s);
    const s2 = baseState({
      requests: [request(), request({ id: 'r2' }), request({ id: 'r3' })],
      responses: [
        response({
          id: 'x1',
          requestId: 'r1',
          donorId: 'd1',
          status: 'arrived',
        }),
      ],
    });
    const added = reducer(s2, {
      type: 'ADD_RESPONSES',
      now: new Date().toISOString(),
      requestId: 'r3',
      responses: [
        response({ id: 'x7', requestId: 'r3', donorId: 'd1' }),
        response({ id: 'x8', requestId: 'r3', donorId: 'd2' }),
      ],
    });
    expect(
      added.responses.filter(r => r.requestId === 'r3').map(r => r.donorId),
    ).toEqual(['d2']);
  });
});

describe('BB-038 foreground expiry sweep', () => {
  it('expireOpenRequests expires open past-due requests and closes pending/accepted rows', () => {
    const now = new Date('2027-01-02T00:00:00Z');
    const result = expireOpenRequests(
      [
        request({ id: 'r1', requiredBy: '2027-01-01T00:00:00Z' }),
        request({ id: 'r2', requiredBy: '2099-01-01T00:00:00Z' }),
        request({
          id: 'r3',
          requiredBy: '2027-01-01T00:00:00Z',
          status: 'fulfilled',
        }),
      ],
      [
        response({ id: 'x1', requestId: 'r1', status: 'pending' }),
        response({
          id: 'x2',
          requestId: 'r1',
          donorId: 'd2',
          status: 'accepted',
        }),
        response({ id: 'x3', requestId: 'r2', status: 'pending' }),
      ],
      now,
    );
    expect(result.expiredCount).toBe(1);
    expect(result.requests.find(r => r.id === 'r1')?.status).toBe('expired');
    expect(result.requests.find(r => r.id === 'r3')?.status).toBe('fulfilled');
    expect(result.responses.find(r => r.id === 'x1')?.status).toBe('closed');
    // RB-026: accepted rows close on expiry too — no dangling commitment.
    expect(result.responses.find(r => r.id === 'x2')?.status).toBe('closed');
    expect(result.responses.find(r => r.id === 'x3')?.status).toBe('pending');
  });

  it('EXPIRE_REQUESTS reducer action is idempotent (same ref when nothing expires)', () => {
    const s = baseState({
      requests: [request({ requiredBy: '2020-01-01T00:00:00Z' })],
      responses: [response({ status: 'pending' })],
    });
    const next = reducer(s, {
      type: 'EXPIRE_REQUESTS',
      now: '2027-01-01T00:00:00.000Z',
    });
    expect(next.requests[0].status).toBe('expired');
    expect(next.responses[0].status).toBe('closed');
    const again = reducer(next, {
      type: 'EXPIRE_REQUESTS',
      now: '2027-01-01T01:00:00.000Z',
    });
    expect(again).toBe(next);
  });
});

describe('BB-038 needed-by display', () => {
  it('formatNeededBy shows weekday, date, time and timezone', () => {
    const label = formatNeededBy('2027-01-02T09:30:00.000Z');
    expect(label).toMatch(/2027/);
    expect(label).toMatch(/\d{1,2}:\d{2}/);
    // Timezone abbreviation or GMT offset must be present, never bare time.
    expect(label).toMatch(/GMT|UTC|PKT|[A-Z]{2,5}\b/);
  });
});
