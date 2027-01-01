import type {
  Availability,
  BloodGroup,
  RequestStatus,
  ResponseStatus,
  Role,
  Urgency,
} from '../domain/types';
import {
  COLLECTION_CAPS,
  MAX_DATETIME_LENGTH,
  MAX_STRING_LENGTH,
} from './persistenceTypes';

/**
 * Field-level validators for untrusted persisted/imported payloads
 * (split from persistence.ts, RD-010). Each req* helper records a
 * field-path issue (never a value) and returns a safe fallback, so
 * validateState can collect every problem in one pass.
 */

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
export const AVAILABILITIES: Availability[] = [
  'now',
  'today',
  'recent',
  'unavailable',
];
export const ROLES: Role[] = ['donor', 'requester', 'both'];
export const URGENCIES: Urgency[] = ['critical', 'urgent', 'planned'];
export const REQUEST_STATUSES: RequestStatus[] = [
  'searching',
  'accepted',
  'fulfilled',
  'cancelled',
  'expired',
];
export const RESPONSE_STATUSES: ResponseStatus[] = [
  'pending',
  'accepted',
  'declined',
  'arrived',
  'donated',
  'closed',
];

export type Issues = string[];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function reqString(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
  nonEmpty = false,
): string {
  const value = obj[key];
  if (typeof value !== 'string' || (nonEmpty && value.trim() === '')) {
    issues.push(`${path}.${key}`);
    return '';
  }
  if (value.length > MAX_STRING_LENGTH) {
    issues.push(`${path}.${key} (too long)`);
    return '';
  }
  return value;
}

export function reqBool(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
): boolean {
  const value = obj[key];
  if (typeof value !== 'boolean') {
    issues.push(`${path}.${key}`);
    return false;
  }
  return value;
}

export function reqNumber(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
  opts: { min?: number; max?: number; integer?: boolean } = {},
): number {
  const value = obj[key];
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    (opts.integer && !Number.isInteger(value)) ||
    (opts.min !== undefined && value < opts.min) ||
    (opts.max !== undefined && value > opts.max)
  ) {
    issues.push(`${path}.${key}`);
    return 0;
  }
  return value;
}

export function reqEnum<T extends string>(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
  allowed: readonly T[],
): T {
  const value = obj[key];
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    issues.push(`${path}.${key}`);
    return allowed[0];
  }
  return value as T;
}

export function isValidDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

export function reqDateOnlyOrNull(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
): string | null {
  const value = obj[key];
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string' || !isValidDateOnly(value)) {
    issues.push(`${path}.${key}`);
    return null;
  }
  return value;
}

export function reqDateTime(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
): string {
  const value = obj[key];
  if (typeof value === 'string' && value.length > MAX_DATETIME_LENGTH) {
    issues.push(`${path}.${key} (too long)`);
    return '';
  }
  if (
    typeof value !== 'string' ||
    !value.includes('T') ||
    Number.isNaN(Date.parse(value))
  ) {
    issues.push(`${path}.${key}`);
    return '';
  }
  return value;
}

export function reqDateTimeOrNull(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  issues: Issues,
): string | null {
  if (obj[key] === null) {
    return null;
  }
  const value = reqDateTime(obj, key, path, issues);
  return value === '' ? null : value;
}

export function reqArray(
  obj: Record<string, unknown>,
  key: keyof typeof COLLECTION_CAPS,
  issues: Issues,
): unknown[] {
  const value = obj[key];
  if (!Array.isArray(value)) {
    issues.push(key);
    return [];
  }
  // RC-005: refuse over-cap collections before validating entries, so
  // validation work itself is bounded. The issue refuses the whole
  // payload; returning [] keeps later cross-checks safe.
  if (value.length > COLLECTION_CAPS[key]) {
    issues.push(`${key} (too many: max ${COLLECTION_CAPS[key]})`);
    return [];
  }
  return value;
}

export function checkUniqueIds(
  items: { id: string }[],
  path: string,
  issues: Issues,
): void {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      issues.push(`${path}[${index}].id (duplicate)`);
    }
    seen.add(item.id);
  });
}

/* ---------------- entity validators (reconstruct known fields) ---------------- */
