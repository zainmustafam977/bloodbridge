import {
  canRevealContact,
  countUnits,
  deriveRequestStatus,
  isExpired,
  validateRequestInput,
  validateAuthInput,
} from '../src/domain/lifecycle';
import type { BloodRequest, RequestResponse } from '../src/domain/types';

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
    requiredBy: '2027-01-02T10:00:00.000Z',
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

describe('contact reveal privacy', () => {
  it('phone stays hidden while pending or declined', () => {
    expect(canRevealContact(response({ status: 'pending' }))).toBe(false);
    expect(canRevealContact(response({ status: 'declined' }))).toBe(false);
    expect(canRevealContact(undefined)).toBe(false);
  });
  it('phone is revealed after accept, arrival and donation', () => {
    expect(canRevealContact(response({ status: 'accepted' }))).toBe(true);
    expect(canRevealContact(response({ status: 'arrived' }))).toBe(true);
    expect(canRevealContact(response({ status: 'donated' }))).toBe(true);
  });
});

describe('unit counting and status derivation', () => {
  it('counts accepted and fulfilled units separately', () => {
    const units = countUnits([
      response({ id: '1', status: 'donated' }),
      response({ id: '2', status: 'accepted' }),
      response({ id: '3', status: 'pending' }),
      response({ id: '4', status: 'declined' }),
    ]);
    expect(units).toEqual({ accepted: 2, fulfilled: 1 });
  });
  it('searching -> accepted -> fulfilled', () => {
    expect(deriveRequestStatus(request(), [])).toBe('searching');
    expect(
      deriveRequestStatus(request(), [response({ status: 'accepted' })]),
    ).toBe('accepted');
    expect(
      deriveRequestStatus(request(), [
        response({ id: '1', status: 'donated' }),
        response({ id: '2', status: 'donated' }),
      ]),
    ).toBe('fulfilled');
  });
  it('cancelled and expired are terminal', () => {
    expect(
      deriveRequestStatus(request({ status: 'cancelled' }), [
        response({ status: 'donated' }),
      ]),
    ).toBe('cancelled');
    expect(deriveRequestStatus(request({ status: 'expired' }), [])).toBe(
      'expired',
    );
  });
  it('expiry only applies to open requests past required-by', () => {
    const now = new Date('2027-01-03T00:00:00.000Z');
    expect(isExpired(request(), now)).toBe(true);
    expect(isExpired(request({ status: 'fulfilled' }), now)).toBe(false);
    expect(
      isExpired(request({ requiredBy: '2027-01-05T00:00:00.000Z' }), now),
    ).toBe(false);
  });
});

describe('input validation', () => {
  const valid = {
    patientCode: 'Patient A',
    bloodGroup: 'B+' as const,
    unitsNeeded: 2,
    hospital: 'Demo Hospital',
    city: 'Lahore',
    area: 'Johar Town',
    urgency: 'critical' as const,
    requiredBy: '2027-01-02T10:00:00.000Z',
    contactPerson: 'Attendant',
    notes: '',
  };
  it('accepts a valid request', () => {
    expect(
      validateRequestInput(valid, new Date('2027-01-01T00:00:00Z')),
    ).toEqual({});
  });
  it('rejects bad units, missing hospital and past required-by', () => {
    const errors = validateRequestInput(
      {
        ...valid,
        unitsNeeded: 0,
        hospital: ' ',
        requiredBy: '2026-01-01T00:00:00.000Z',
      },
      new Date('2027-01-01T00:00:00Z'),
    );
    expect(errors.unitsNeeded).toBeTruthy();
    expect(errors.hospital).toBeTruthy();
    expect(errors.requiredBy).toBeTruthy();
  });
  it('rejects invalid email and short password', () => {
    const errors = validateAuthInput({
      email: 'not-an-email',
      password: '123',
    });
    expect(errors.email).toBeTruthy();
    expect(errors.password).toBeTruthy();
    expect(
      validateAuthInput({ email: 'a@b.com', password: 'secret1' }),
    ).toEqual({});
  });
});
