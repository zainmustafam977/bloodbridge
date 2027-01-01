import type {
  BloodGroup,
  BloodRequest,
  RequestResponse,
  RequestStatus,
  Urgency,
} from './types';

/** Contact details are revealed only after a donor accepts a request. */
export function canRevealContact(
  response: RequestResponse | undefined | null,
): boolean {
  if (!response) {
    return false;
  }
  return (
    response.status === 'accepted' ||
    response.status === 'arrived' ||
    response.status === 'donated'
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

export function validateAuthInput(input: {
  email: string;
  password: string;
  name?: string;
  phone?: string;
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
  if (
    input.phone !== undefined &&
    input.phone.trim() &&
    !/^03\d{2}-?\d{7}$/.test(input.phone.trim())
  ) {
    errors.phone = 'Enter a Pakistani mobile number like 0300-0000000.';
  }
  return errors;
}
