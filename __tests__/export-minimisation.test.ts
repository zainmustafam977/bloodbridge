import {
  buildExport,
  parseExport,
  REDACTED_SEEDED_PHONE,
  type PersistedState,
} from '../src/state/persistence';
import { buildSeed } from '../src/domain/seed';

function stateWithUser(): PersistedState {
  const seed = buildSeed(new Date('2027-01-01T00:00:00Z'));
  return {
    user: {
      id: 'demo-user',
      name: 'Demo Requester',
      email: 'demo@bloodbridge.local',
      phone: '0300-1234567',
      role: 'both',
      bloodGroup: 'B+',
      city: 'Lahore',
      area: 'Johar Town',
      availability: 'now',
    },
    ...seed,
    donors: [
      {
        id: 'demo-user',
        name: 'Demo Requester',
        bloodGroup: 'B+' as const,
        city: 'Lahore',
        area: 'Johar Town',
        distanceKm: 2,
        phone: '0300-1234567',
        availability: 'now' as const,
        lastDonationDate: null,
        totalDonations: 0,
        responseSuccess: 0,
        responseTotal: 0,
        verified: false,
        isCurrentUser: true,
      },
      ...seed.donors,
    ],
    settings: { cooldownDays: 90 },
    ownLastDonationDate: null,
  };
}

describe('RB-029 export minimisation', () => {
  it('redacts every seeded donor phone, keeps the user own data', () => {
    const state = stateWithUser();
    const seededPhones = state.donors
      .filter(d => !d.isCurrentUser)
      .map(d => d.phone);
    expect(seededPhones.length).toBeGreaterThan(0);

    const json = buildExport(state, new Date('2027-01-01T10:00:00Z'));
    for (const phone of seededPhones) {
      if (phone !== REDACTED_SEEDED_PHONE) {
        expect(json).not.toContain(phone);
      }
    }
    const parsed = JSON.parse(json);
    expect(parsed.redacted).toEqual(['seeded donor phone numbers']);
    expect(parsed.warning).toMatch(/redacted/i);
    // User's own profile/phone and requests survive — export stays useful.
    expect(parsed.state.user.phone).toBe('0300-1234567');
    expect(
      parsed.state.donors.find(
        (d: { id: string }) => d.id === 'demo-user',
      ).phone,
    ).toBe('0300-1234567');
    expect(parsed.state.requests).toHaveLength(state.requests.length);
    expect(
      parsed.state.donors
        .filter((d: { isCurrentUser?: boolean }) => !d.isCurrentUser)
        .every(
          (d: { phone: string }) => d.phone === REDACTED_SEEDED_PHONE,
        ),
    ).toBe(true);
    // Live state is not mutated by exporting.
    expect(state.donors[1].phone).toBe(seededPhones[0]);
  });

  it('redacted export still passes import validation (round-trip)', () => {
    const json = buildExport(stateWithUser(), new Date());
    const result = parseExport(json);
    expect(result.ok).toBe(true);
  });
});
