import type { BloodGroup, Donor } from './types';

export const BLOOD_GROUPS: BloodGroup[] = [
  'O-',
  'O+',
  'A-',
  'A+',
  'B-',
  'B+',
  'AB-',
  'AB+',
];

/** Red-blood-cell compatibility: patient group -> donor groups that may give. */
const COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function compatibleDonorGroups(patient: BloodGroup): BloodGroup[] {
  return [...COMPATIBILITY[patient]];
}

export function canDonateTo(donor: BloodGroup, patient: BloodGroup): boolean {
  return COMPATIBILITY[patient].includes(donor);
}

/* ---------------- Eligibility (date-only, UTC, boundary safe) ---------------- */

function parseDateOnly(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const date = parseDateOnly(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateOnly(date);
}

export function daysBetween(fromIsoDate: string, to: Date): number {
  const from = parseDateOnly(fromIsoDate).getTime();
  const toDay = Date.UTC(
    to.getUTCFullYear(),
    to.getUTCMonth(),
    to.getUTCDate(),
  );
  return Math.round((toDay - from) / 86400000);
}

export function nextEligibleDate(
  lastDonationDate: string | null,
  cooldownDays: number,
): string | null {
  if (!lastDonationDate) {
    return null;
  }
  return addDays(lastDonationDate, cooldownDays);
}

export function isEligible(
  lastDonationDate: string | null,
  cooldownDays: number,
  now: Date,
): boolean {
  if (!lastDonationDate) {
    return true;
  }
  return daysBetween(lastDonationDate, now) >= cooldownDays;
}

/* ---------------- Smart Matching Score (proposal weights 35/30/15/12/8) ---------------- */

export interface ScoreBreakdown {
  compatibility: number;
  distance: number;
  availability: number;
  response: number;
  eligibility: number;
}

export interface ScoredDonor {
  donor: Donor;
  total: number;
  breakdown: ScoreBreakdown;
  explanation: string;
}

export interface MatchingOptions {
  now: Date;
  cooldownDays: number;
}

function compatibilityScore(donor: BloodGroup, patient: BloodGroup): number {
  if (donor === patient) {
    return 35;
  }
  // Preserve scarce universal O- donors for O patients where possible.
  if (donor === 'O-' && !patient.startsWith('O')) {
    return 14;
  }
  return 22;
}

function distanceScore(distanceKm: number): number {
  if (distanceKm <= 2) {
    return 30;
  }
  if (distanceKm >= 25) {
    return 0;
  }
  return Math.round((30 * (25 - distanceKm)) / 23);
}

function availabilityScore(donor: Donor): number {
  switch (donor.availability) {
    case 'now':
      return 15;
    case 'today':
      return 9;
    case 'recent':
      return 5;
    default:
      return 0;
  }
}

function responseScore(donor: Donor): number {
  if (donor.responseTotal <= 0) {
    return 6; // neutral start for new donors
  }
  return Math.round((12 * donor.responseSuccess) / donor.responseTotal);
}

function eligibilityScore(donor: Donor, opts: MatchingOptions): number {
  if (!donor.lastDonationDate) {
    return 8;
  }
  const days = daysBetween(donor.lastDonationDate, opts.now);
  const fullAt = Math.max(opts.cooldownDays * 2, 1);
  return Math.min(8, Math.round((8 * days) / fullAt));
}

export function scoreDonor(
  donor: Donor,
  patient: BloodGroup,
  opts: MatchingOptions,
): ScoredDonor {
  const breakdown: ScoreBreakdown = {
    compatibility: compatibilityScore(donor.bloodGroup, patient),
    distance: distanceScore(donor.distanceKm),
    availability: availabilityScore(donor),
    response: responseScore(donor),
    eligibility: eligibilityScore(donor, opts),
  };
  const total = Math.min(
    100,
    breakdown.compatibility +
      breakdown.distance +
      breakdown.availability +
      breakdown.response +
      breakdown.eligibility,
  );

  const parts: string[] = [];
  if (donor.bloodGroup === patient) {
    parts.push(`Exact ${patient} match`);
  } else if (donor.bloodGroup === 'O-' && !patient.startsWith('O')) {
    parts.push('Universal O- donor (kept in reserve where possible)');
  } else {
    parts.push(`Compatible ${donor.bloodGroup} donor`);
  }
  parts.push(`${donor.distanceKm} km away`);
  parts.push(
    donor.availability === 'now'
      ? 'available now'
      : donor.availability === 'today'
      ? 'available today'
      : 'recently active',
  );
  parts.push(
    isEligible(donor.lastDonationDate, opts.cooldownDays, opts.now)
      ? 'eligible to donate'
      : 'in cooldown',
  );
  if (donor.responseTotal > 0) {
    parts.push(
      `responded ${donor.responseSuccess}/${donor.responseTotal} times`,
    );
  } else {
    parts.push('new donor');
  }

  return { donor, total, breakdown, explanation: parts.join(' · ') };
}

/* ---------------- Hard filters + ranking + radius escalation ---------------- */

export type ExclusionReason =
  | 'incompatible'
  | 'unavailable'
  | 'cooldown'
  | 'declined'
  | 'committed'
  | 'outside-radius';

export interface ExcludedDonor {
  donor: Donor;
  reason: ExclusionReason;
}

export interface RankOptions extends MatchingOptions {
  radiusKm: number;
  declinedDonorIds?: string[];
  committedDonorIds?: string[];
  excludeDonorIds?: string[];
}

export function rankDonors(
  donors: Donor[],
  patient: BloodGroup,
  opts: RankOptions,
): { matches: ScoredDonor[]; excluded: ExcludedDonor[] } {
  const declined = new Set(opts.declinedDonorIds ?? []);
  const committed = new Set(opts.committedDonorIds ?? []);
  const excludedIds = new Set(opts.excludeDonorIds ?? []);
  const matches: ScoredDonor[] = [];
  const excluded: ExcludedDonor[] = [];

  for (const donor of donors) {
    if (excludedIds.has(donor.id)) {
      continue;
    }
    let reason: ExclusionReason | null = null;
    if (!canDonateTo(donor.bloodGroup, patient)) {
      reason = 'incompatible';
    } else if (donor.availability === 'unavailable') {
      reason = 'unavailable';
    } else if (
      !isEligible(donor.lastDonationDate, opts.cooldownDays, opts.now)
    ) {
      reason = 'cooldown';
    } else if (declined.has(donor.id)) {
      reason = 'declined';
    } else if (committed.has(donor.id)) {
      reason = 'committed';
    } else if (donor.distanceKm > opts.radiusKm) {
      reason = 'outside-radius';
    }

    if (reason) {
      excluded.push({ donor, reason });
    } else {
      matches.push(scoreDonor(donor, patient, opts));
    }
  }

  matches.sort(
    (a, b) =>
      b.total - a.total ||
      a.donor.distanceKm - b.donor.distanceKm ||
      b.breakdown.response - a.breakdown.response ||
      a.donor.name.localeCompare(b.donor.name) ||
      a.donor.id.localeCompare(b.donor.id),
  );

  return { matches, excluded };
}

export interface RadiusLevel {
  label: string;
  radiusKm: number;
}

export const RADIUS_LEVELS: RadiusLevel[] = [
  { label: 'Nearby area', radiusKm: 5 },
  { label: 'Across the city', radiusKm: 15 },
  { label: 'Nearby cities', radiusKm: 40 },
  { label: 'All seeded donors', radiusKm: 100 },
];

export function nextRadiusLevel(currentIndex: number): RadiusLevel | null {
  return RADIUS_LEVELS[currentIndex + 1] ?? null;
}
