import type {
  Availability,
  BloodGroup,
  BloodRequest,
  RequestResponse,
  RequestStatus,
  Role,
  Urgency,
} from './types';

/**
 * Contact details are revealed only after a donor accepts a request, and
 * only while that request is still open. Once the request is fulfilled,
 * cancelled or expired the number is hidden again (BB-004).
 */
export function canRevealContact(
  response: RequestResponse | undefined | null,
  request: BloodRequest | undefined | null,
): boolean {
  if (!response || !request) {
    return false;
  }
  if (request.status !== 'searching' && request.status !== 'accepted') {
    return false;
  }
  return (
    response.status === 'accepted' ||
    response.status === 'arrived' ||
    response.status === 'donated'
  );
}

/**
 * Pending responses a donor can still act on: only while their request is
 * open (searching/accepted). Cancelled, expired, fulfilled or missing
 * requests are never actionable in Incoming Requests (BB-003 / FR-12).
 */
export function actionablePendingResponses(
  responses: RequestResponse[],
  requests: BloodRequest[],
): RequestResponse[] {
  const openIds = new Set(
    requests
      .filter(r => r.status === 'searching' || r.status === 'accepted')
      .map(r => r.id),
  );
  return responses.filter(
    r => r.status === 'pending' && openIds.has(r.requestId),
  );
}

export function countUnits(responses: RequestResponse[]): {
  accepted: number;
  fulfilled: number;
} {
  let accepted = 0;
  let fulfilled = 0;
  for (const r of responses) {
    if (
      r.status === 'accepted' ||
      r.status === 'arrived' ||
      r.status === 'donated'
    ) {
      accepted += 1;
    }
    if (r.status === 'donated') {
      fulfilled += 1;
    }
  }
  return { accepted, fulfilled };
}

export function deriveRequestStatus(
  request: BloodRequest,
  responses: RequestResponse[],
): RequestStatus {
  if (request.status === 'cancelled' || request.status === 'expired') {
    return request.status;
  }
  const { accepted, fulfilled } = countUnits(responses);
  if (fulfilled >= request.unitsNeeded) {
    return 'fulfilled';
  }
  if (accepted > 0) {
    return 'accepted';
  }
  return 'searching';
}

/**
 * Donors already committed to another open request (BB-038): an
 * accepted/arrived response on a searching/accepted request other than
 * `exceptRequestId`. Pending is not a commitment; donated is completion
 * (cooldown then governs eligibility); closed requests free the donor.
 * Such donors must not be ranked, notified, or allowed to accept again.
 */
export function committedDonorIds(
  responses: RequestResponse[],
  requests: BloodRequest[],
  exceptRequestId?: string,
): string[] {
  const openIds = new Set(
    requests
      .filter(r => r.status === 'searching' || r.status === 'accepted')
      .map(r => r.id),
  );
  const committed = new Set<string>();
  for (const r of responses) {
    if (
      (r.status === 'accepted' || r.status === 'arrived') &&
      openIds.has(r.requestId) &&
      r.requestId !== exceptRequestId
    ) {
      committed.add(r.donorId);
    }
  }
  return [...committed];
}

export function isDonorCommittedElsewhere(
  responses: RequestResponse[],
  requests: BloodRequest[],
  donorId: string,
  exceptRequestId?: string,
): boolean {
  return committedDonorIds(responses, requests, exceptRequestId).includes(
    donorId,
  );
}

/**
 * Closure semantics (RB-026): when a request reaches a terminal state
 * (fulfilled, cancelled, expired), every still-open response row —
 * pending, accepted, or arrived — becomes 'closed', so no donor stays
 * dangling-committed to a dead request. 'donated' and 'declined' are
 * final history and never rewritten; respondedAt is preserved.
 */
export function isClosableResponseStatus(
  status: RequestResponse['status'],
): boolean {
  return status === 'pending' || status === 'accepted' || status === 'arrived';
}

/**
 * Expiry sweep (BB-038): expire open requests whose needed-by has passed
 * and close their still-open responses (RB-026 semantics above).
 * Pure and idempotent — used on hydrate, on app foreground, and on a
 * minute tick while the app stays open.
 */
export function expireOpenRequests(
  requests: BloodRequest[],
  responses: RequestResponse[],
  now: Date,
): {
  requests: BloodRequest[];
  responses: RequestResponse[];
  expiredCount: number;
} {
  const newlyExpired = new Set(
    requests.filter(r => isExpired(r, now)).map(r => r.id),
  );
  if (newlyExpired.size === 0) {
    return { requests, responses, expiredCount: 0 };
  }
  return {
    requests: requests.map(r =>
      newlyExpired.has(r.id) ? { ...r, status: 'expired' as const } : r,
    ),
    responses: responses.map(r =>
      isClosableResponseStatus(r.status) && newlyExpired.has(r.requestId)
        ? { ...r, status: 'closed' as const }
        : r,
    ),
    expiredCount: newlyExpired.size,
  };
}

export function isExpired(request: BloodRequest, now: Date): boolean {
  if (
    request.status === 'fulfilled' ||
    request.status === 'cancelled' ||
    request.status === 'expired'
  ) {
    return false;
  }
  return new Date(request.requiredBy).getTime() < now.getTime();
}

/* ---------------- Validation ---------------- */

export interface RequestInput {
  patientCode: string;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  hospital: string;
  city: string;
  area: string;
  urgency: Urgency;
  requiredBy: string;
  contactPerson: string;
  notes: string;
}

export function validateRequestInput(
  input: RequestInput,
  now: Date,
): Partial<Record<keyof RequestInput, string>> {
  const errors: Partial<Record<keyof RequestInput, string>> = {};
  if (!input.patientCode.trim()) {
    errors.patientCode = 'Patient name or code is required.';
  }
  if (
    !Number.isInteger(input.unitsNeeded) ||
    input.unitsNeeded < 1 ||
    input.unitsNeeded > 10
  ) {
    errors.unitsNeeded = 'Units must be between 1 and 10.';
  }
  if (!input.hospital.trim()) {
    errors.hospital = 'Hospital name is required.';
  }
  if (!input.city.trim()) {
    errors.city = 'City is required.';
  }
  if (!input.area.trim()) {
    errors.area = 'Area is required.';
  }
  if (!input.contactPerson.trim()) {
    errors.contactPerson = 'Contact person is required.';
  }
  const requiredBy = new Date(input.requiredBy);
  if (
    Number.isNaN(requiredBy.getTime()) ||
    requiredBy.getTime() <= now.getTime()
  ) {
    errors.requiredBy = 'Required time must be in the future.';
  }
  if (input.notes.length > 300) {
    errors.notes = 'Notes must be 300 characters or fewer.';
  }
  return errors;
}

/**
 * A donor's mobile is the contact-after-accept promise, so it is required
 * and format-validated for donor/both roles (BB-006). Requesters may omit
 * it, but a supplied number must still be a valid Pakistani mobile.
 * Shared by sign-up and Settings so the rule cannot drift.
 */
export function validateDonorPhone(
  phone: string | undefined,
  role: Role | undefined,
): string | undefined {
  const value = (phone ?? '').trim();
  if (!value) {
    return role === 'donor' || role === 'both'
      ? 'Mobile number is required for donors — it is shared only after you accept a request.'
      : undefined;
  }
  return /^03\d{2}-?\d{7}$/.test(value)
    ? undefined
    : 'Enter a Pakistani mobile number like 0300-0000000.';
}

export function validateAuthInput(input: {
  email: string;
  password: string;
  name?: string;
  phone?: string;
  role?: Role;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  if (input.name !== undefined && !input.name.trim()) {
    errors.name = 'Full name is required.';
  }
  if (input.phone !== undefined || input.role !== undefined) {
    const phoneError = validateDonorPhone(input.phone, input.role);
    if (phoneError) {
      errors.phone = phoneError;
    }
  }
  return errors;
}

/**
 * Last-donation date (BB-039 / FR-02): a real calendar date, not in the
 * future. Eligibility itself is derived from the configured cooldown —
 * this only validates the input.
 */
export function validateLastDonationDate(
  value: string,
  now: Date,
): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) {
    return 'Enter your last donation date as YYYY-MM-DD, or choose Never donated.';
  }
  const parsed = new Date(
    Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])),
  );
  if (
    parsed.getUTCFullYear() !== Number(m[1]) ||
    parsed.getUTCMonth() !== Number(m[2]) - 1 ||
    parsed.getUTCDate() !== Number(m[3])
  ) {
    return 'That is not a real calendar date.';
  }
  if (parsed.getTime() > now.getTime()) {
    return 'Last donation date cannot be in the future.';
  }
  return undefined;
}

export type LastDonationMode = 'never' | 'date';

/**
 * Role branching + explicit choices (BB-039): role is never pre-selected;
 * donor/both must explicitly choose blood group (no silent B+ default),
 * availability, and last-donation status; requester-only users are not
 * asked donor questions at all.
 */
export function validateSignUpChoices(
  input: {
    role: Role | null;
    bloodGroup: BloodGroup | null;
    availability: Availability | null;
    lastDonationMode: LastDonationMode | null;
    lastDonationDate: string;
  },
  now: Date,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.role) {
    errors.role = 'Choose how you are joining BloodBridge.';
    return errors;
  }
  if (input.role === 'requester') {
    return errors;
  }
  if (!input.bloodGroup) {
    errors.bloodGroup =
      'Choose your blood group explicitly — it is never guessed.';
  }
  if (!input.availability) {
    errors.availability = 'Choose your availability.';
  }
  if (!input.lastDonationMode) {
    errors.lastDonation =
      'Tell us if you have donated before, so eligibility is honest.';
  } else if (input.lastDonationMode === 'date') {
    const dateError = validateLastDonationDate(input.lastDonationDate, now);
    if (dateError) {
      errors.lastDonation = dateError;
    }
  }
  return errors;
}
