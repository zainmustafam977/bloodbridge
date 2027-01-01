import {
  BLOOD_GROUPS,
  canDonateTo,
  compatibleDonorGroups,
  isEligible,
  nextEligibleDate,
  rankDonors,
  scoreDonor,
  nextRadiusLevel,
  RADIUS_LEVELS,
} from '../src/domain/matching';
import type { BloodGroup, Donor } from '../src/domain/types';

const NOW = new Date('2027-01-01T10:00:00.000Z');

function donor(partial: Partial<Donor>): Donor {
  return {
    id: 'd1',
    name: 'Test Donor',
    bloodGroup: 'B+',
    city: 'Lahore',
    area: 'Johar Town',
    distanceKm: 2,
    phone: '0300-0000001',
    availability: 'now',
    lastDonationDate: '2026-06-15',
    totalDonations: 5,
    responseSuccess: 5,
    responseTotal: 6,
    verified: true,
    ...partial,
  };
}

describe('red-cell compatibility (all 64 combinations)', () => {
  const expected: Record<BloodGroup, BloodGroup[]> = {
    'O-': ['O-'],
    'O+': ['O-', 'O+'],
    'A-': ['O-', 'A-'],
    'A+': ['O-', 'O+', 'A-', 'A+'],
    'B-': ['O-', 'B-'],
    'B+': ['O-', 'O+', 'B-', 'B+'],
    'AB-': ['O-', 'A-', 'B-', 'AB-'],
    'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  };
  for (const patient of BLOOD_GROUPS) {
    for (const donorGroup of BLOOD_GROUPS) {
      it(`${donorGroup} -> ${patient} = ${expected[patient].includes(
        donorGroup,
      )}`, () => {
        expect(canDonateTo(donorGroup, patient)).toBe(
          expected[patient].includes(donorGroup),
        );
      });
    }
    it(`compatibleDonorGroups(${patient}) matches chart`, () => {
      expect(compatibleDonorGroups(patient)).toEqual(expected[patient]);
    });
  }
});

describe('eligibility cooldown', () => {
  it('computes next eligible date across month boundary', () => {
    expect(nextEligibleDate('2027-01-15', 90)).toBe('2027-04-15');
  });
  it('computes next eligible date across year boundary', () => {
    expect(nextEligibleDate('2026-12-20', 90)).toBe('2027-03-20');
  });
  it('handles leap-year February', () => {
    expect(nextEligibleDate('2028-01-30', 30)).toBe('2028-02-29');
  });
  it('never-donated donor is eligible with no next date', () => {
    expect(nextEligibleDate(null, 90)).toBeNull();
    expect(isEligible(null, 90, NOW)).toBe(true);
  });
  it('donor inside cooldown is ineligible, on the day is eligible', () => {
    expect(isEligible('2026-12-12', 90, NOW)).toBe(false); // 20 days ago
    expect(isEligible('2026-10-03', 90, NOW)).toBe(true); // exactly 90 days
  });
  it('respects a custom cooldown setting', () => {
    expect(isEligible('2026-12-12', 14, NOW)).toBe(true);
    expect(isEligible('2026-12-12', 120, NOW)).toBe(false);
  });
});

describe('PDF worked example (B+ request)', () => {
  const a = donor({
    id: 'a',
    name: 'Donor A',
    bloodGroup: 'B+',
    distanceKm: 2,
    responseSuccess: 5,
    responseTotal: 6,
    lastDonationDate: '2026-06-15',
  });
  const b = donor({
    id: 'b',
    name: 'Donor B',
    bloodGroup: 'O+',
    distanceKm: 6,
    responseSuccess: 3,
    responseTotal: 5,
    lastDonationDate: '2026-08-19',
  });
  const c = donor({
    id: 'c',
    name: 'Donor C',
    bloodGroup: 'O-',
    distanceKm: 3,
    responseSuccess: 0,
    responseTotal: 0,
    lastDonationDate: null,
    totalDonations: 0,
  });

  it('Donor A scores exactly 98 (35+30+15+10+8)', () => {
    const s = scoreDonor(a, 'B+', { now: NOW, cooldownDays: 90 });
    expect(s.breakdown).toEqual({
      compatibility: 35,
      distance: 30,
      availability: 15,
      response: 10,
      eligibility: 8,
    });
    expect(s.total).toBe(98);
  });
  it('Donor B scores 75 and Donor C scores 72', () => {
    expect(scoreDonor(b, 'B+', { now: NOW, cooldownDays: 90 }).total).toBe(75);
    expect(scoreDonor(c, 'B+', { now: NOW, cooldownDays: 90 }).total).toBe(72);
  });
  it('ranks A > B > C, preserving O- below O+', () => {
    const { matches } = rankDonors([c, b, a], 'B+', {
      now: NOW,
      cooldownDays: 90,
      radiusKm: 25,
    });
    expect(matches.map(m => m.donor.id)).toEqual(['a', 'b', 'c']);
  });
  it('explanation mentions exact match, distance and eligibility', () => {
    const s = scoreDonor(a, 'B+', { now: NOW, cooldownDays: 90 });
    expect(s.explanation).toMatch(/Exact B\+ match/);
    expect(s.explanation).toMatch(/2 km/);
    expect(s.explanation).toMatch(/eligible/i);
  });
});

describe('hard filters', () => {
  it('excludes incompatible, unavailable, cooldown, declined and committed donors with reasons', () => {
    const donors = [
      donor({ id: 'ok' }),
      donor({ id: 'incompatible', bloodGroup: 'A+' }),
      donor({ id: 'unavailable', availability: 'unavailable' }),
      donor({ id: 'cooldown', lastDonationDate: '2026-12-12' }),
      donor({ id: 'declined' }),
      donor({ id: 'committed' }),
      donor({ id: 'far', distanceKm: 40 }),
    ];
    const { matches, excluded } = rankDonors(donors, 'B+', {
      now: NOW,
      cooldownDays: 90,
      radiusKm: 25,
      declinedDonorIds: ['declined'],
      committedDonorIds: ['committed'],
    });
    expect(matches.map(m => m.donor.id)).toEqual(['ok']);
    const reasons = Object.fromEntries(
      excluded.map(e => [e.donor.id, e.reason]),
    );
    expect(reasons.incompatible).toBe('incompatible');
    expect(reasons.unavailable).toBe('unavailable');
    expect(reasons.cooldown).toBe('cooldown');
    expect(reasons.declined).toBe('declined');
    expect(reasons.committed).toBe('committed');
    expect(reasons.far).toBe('outside-radius');
  });
});

describe('scoring rules', () => {
  it('new donor gets neutral response score of 6', () => {
    const s = scoreDonor(
      donor({ responseSuccess: 0, responseTotal: 0 }),
      'B+',
      { now: NOW, cooldownDays: 90 },
    );
    expect(s.breakdown.response).toBe(6);
  });
  it('O- for an O+ patient is compatible non-exact (22), not preservation-penalised', () => {
    const s = scoreDonor(donor({ bloodGroup: 'O-' }), 'O+', {
      now: NOW,
      cooldownDays: 90,
    });
    expect(s.breakdown.compatibility).toBe(22);
  });
  it('O- for a non-O patient scores 14 (preservation)', () => {
    const s = scoreDonor(donor({ bloodGroup: 'O-' }), 'AB+', {
      now: NOW,
      cooldownDays: 90,
    });
    expect(s.breakdown.compatibility).toBe(14);
  });
  it('availability tiers score 15 / 9 / 5', () => {
    expect(
      scoreDonor(donor({ availability: 'now' }), 'B+', {
        now: NOW,
        cooldownDays: 90,
      }).breakdown.availability,
    ).toBe(15);
    expect(
      scoreDonor(donor({ availability: 'today' }), 'B+', {
        now: NOW,
        cooldownDays: 90,
      }).breakdown.availability,
    ).toBe(9);
    expect(
      scoreDonor(donor({ availability: 'recent' }), 'B+', {
        now: NOW,
        cooldownDays: 90,
      }).breakdown.availability,
    ).toBe(5);
  });
  it('distance is full marks to 2 km and zero at 25 km', () => {
    expect(
      scoreDonor(donor({ distanceKm: 0 }), 'B+', { now: NOW, cooldownDays: 90 })
        .breakdown.distance,
    ).toBe(30);
    expect(
      scoreDonor(donor({ distanceKm: 2 }), 'B+', { now: NOW, cooldownDays: 90 })
        .breakdown.distance,
    ).toBe(30);
    expect(
      scoreDonor(donor({ distanceKm: 25 }), 'B+', {
        now: NOW,
        cooldownDays: 90,
      }).breakdown.distance,
    ).toBe(0);
    expect(
      scoreDonor(donor({ distanceKm: 40 }), 'B+', {
        now: NOW,
        cooldownDays: 90,
      }).breakdown.distance,
    ).toBe(0);
  });
  it('total never exceeds 100', () => {
    const perfect = donor({
      distanceKm: 0,
      responseSuccess: 10,
      responseTotal: 10,
      lastDonationDate: null,
    });
    const s = scoreDonor(perfect, 'B+', { now: NOW, cooldownDays: 90 });
    expect(s.total).toBeLessThanOrEqual(100);
    expect(s.total).toBe(100);
  });
  it('tie-breaking is deterministic: distance, then response, then name', () => {
    const d1 = donor({
      id: 'z',
      name: 'Zara',
      distanceKm: 5,
      responseSuccess: 1,
      responseTotal: 2,
      lastDonationDate: null,
    });
    const d2 = donor({
      id: 'a',
      name: 'Ali',
      distanceKm: 5,
      responseSuccess: 1,
      responseTotal: 2,
      lastDonationDate: null,
    });
    const { matches } = rankDonors([d1, d2], 'B+', {
      now: NOW,
      cooldownDays: 90,
      radiusKm: 25,
    });
    expect(matches[0].total).toBe(matches[1].total);
    expect(matches.map(m => m.donor.name)).toEqual(['Ali', 'Zara']);
  });
});

describe('radius escalation', () => {
  it('widens area -> city -> nearby cities -> all', () => {
    expect(RADIUS_LEVELS.map(l => l.radiusKm)).toEqual([5, 15, 40, 100]);
    expect(nextRadiusLevel(0)?.label).toMatch(/city/i);
    expect(nextRadiusLevel(RADIUS_LEVELS.length - 1)).toBeNull();
  });
  it('a far donor appears only after widening', () => {
    const far = donor({ id: 'far', distanceKm: 32, city: 'Kasur' });
    expect(
      rankDonors([far], 'B+', { now: NOW, cooldownDays: 90, radiusKm: 5 })
        .matches,
    ).toHaveLength(0);
    expect(
      rankDonors([far], 'B+', { now: NOW, cooldownDays: 90, radiusKm: 40 })
        .matches,
    ).toHaveLength(1);
  });
});
