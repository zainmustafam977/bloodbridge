import { buildSeed } from '../src/domain/seed';
import type { AppState } from '../src/state/reducer';
import {
  selectDonorById,
  selectOpenRequests,
  selectRequestById,
  selectResponse,
  selectResponsesForRequest,
  selectUnreadCount,
} from '../src/state/selectors';

function state(): AppState {
  const seed = buildSeed(new Date('2027-01-01T00:00:00Z'));
  return {
    user: null,
    ...seed,
    settings: { cooldownDays: 90 },
    ownLastDonationDate: null,
  };
}

describe('RB-008 selectors', () => {
  it('looks up requests, donors and responses by id', () => {
    const s = state();
    const request = s.requests[0];
    const response = s.responses.find(r => r.requestId === request.id);
    expect(selectRequestById(s, request.id)).toBe(request);
    expect(selectRequestById(s, 'missing')).toBeUndefined();
    expect(selectDonorById(s, s.donors[0].id)).toBe(s.donors[0]);
    if (response) {
      expect(selectResponse(s, request.id, response.donorId)).toBe(response);
      expect(selectResponsesForRequest(s, request.id)).toContain(response);
    }
    expect(selectResponsesForRequest(s, 'missing')).toEqual([]);
  });

  it('open requests and unread count match manual filtering', () => {
    const s = state();
    expect(selectOpenRequests(s)).toEqual(
      s.requests.filter(
        r => r.status === 'searching' || r.status === 'accepted',
      ),
    );
    expect(selectUnreadCount(s)).toBe(
      s.notifications.filter(n => !n.read).length,
    );
  });
});
