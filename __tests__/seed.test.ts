/**
 * BB-028: seed invariants. The demo's safety story depends on the seed
 * staying fictional (0300-00000xx phones), complete (all 8 groups,
 * 19 donors as documented) and fresh (dates relative to seed time).
 */
import {buildSeed} from '../src/domain/seed';
import {BLOOD_GROUPS} from '../src/domain/matching';

describe('seed invariants (BB-028)', () => {
  const now = new Date('2027-01-01T09:00:00.000Z');
  const seed = buildSeed(now);

  it('seeds exactly 19 donors covering all 8 blood groups', () => {
    expect(seed.donors).toHaveLength(19);
    const groups = new Set(seed.donors.map(d => d.bloodGroup));
    expect([...groups].sort()).toEqual([...BLOOD_GROUPS].sort());
  });

  it('every seeded phone is clearly fictional and unique', () => {
    const phones = seed.donors.map(d => d.phone);
    for (const phone of phones) {
      expect(phone).toMatch(/^0300-00000\d{2}$/);
    }
    expect(new Set(phones).size).toBe(phones.length);
  });

  it('donor ids are unique and no seeded donor is the current user', () => {
    const ids = seed.donors.map(d => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(seed.donors.some(d => d.isCurrentUser)).toBe(false);
  });

  it('seed dates are relative to seed time, so the demo never goes stale', () => {
    const later = buildSeed(new Date('2027-06-01T09:00:00.000Z'));
    const first = seed.donors[0].lastDonationDate;
    const firstLater = later.donors[0].lastDonationDate;
    expect(first).toBeDefined();
    expect(firstLater).toBeDefined();
    expect(firstLater).not.toBe(first);
  });
});
