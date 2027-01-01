import type {
  AppNotification,
  BloodRequest,
  DonationRecord,
  Donor,
  RequestResponse,
  Settings,
  User,
} from '../domain/types';
import {
  AVAILABILITIES,
  BLOOD_GROUPS,
  REQUEST_STATUSES,
  RESPONSE_STATUSES,
  ROLES,
  URGENCIES,
  checkUniqueIds,
  isRecord,
  reqArray,
  reqBool,
  reqDateOnlyOrNull,
  reqDateTime,
  reqDateTimeOrNull,
  reqEnum,
  reqNumber,
  reqString,
  type Issues,
} from './fieldValidation';
import {
  MAX_DISTANCE_KM,
  MAX_TOTAL_DONATIONS,
  type PersistedState,
} from './persistenceTypes';

/**
 * Whole-state shape + semantic validation for hydration/import
 * (split from persistence.ts, RD-010): reconstructs only known
 * fields, enforces enums/ranges/caps, duplicate ids/pairs, and
 * orphan-reference checks. Returns null with field-path issues on
 * any problem — the payload is refused whole, never partially used.
 */

function validateUser(raw: unknown, issues: Issues): User | null {
  if (raw === null) {
    return null;
  }
  if (!isRecord(raw)) {
    issues.push('user');
    return null;
  }
  return {
    id: reqString(raw, 'id', 'user', issues, true),
    name: reqString(raw, 'name', 'user', issues, true),
    email: reqString(raw, 'email', 'user', issues),
    phone: reqString(raw, 'phone', 'user', issues),
    role: reqEnum(raw, 'role', 'user', issues, ROLES),
    bloodGroup: reqEnum(raw, 'bloodGroup', 'user', issues, BLOOD_GROUPS),
    city: reqString(raw, 'city', 'user', issues),
    area: reqString(raw, 'area', 'user', issues),
    availability: reqEnum(raw, 'availability', 'user', issues, AVAILABILITIES),
  };
}

function validateDonor(raw: unknown, path: string, issues: Issues): Donor {
  if (!isRecord(raw)) {
    issues.push(path);
    raw = {};
  }
  const obj = raw as Record<string, unknown>;
  const donor: Donor = {
    id: reqString(obj, 'id', path, issues, true),
    name: reqString(obj, 'name', path, issues, true),
    bloodGroup: reqEnum(obj, 'bloodGroup', path, issues, BLOOD_GROUPS),
    city: reqString(obj, 'city', path, issues),
    area: reqString(obj, 'area', path, issues),
    distanceKm: reqNumber(obj, 'distanceKm', path, issues, {
      min: 0,
      max: MAX_DISTANCE_KM,
    }),
    phone: reqString(obj, 'phone', path, issues),
    availability: reqEnum(obj, 'availability', path, issues, AVAILABILITIES),
    lastDonationDate: reqDateOnlyOrNull(obj, 'lastDonationDate', path, issues),
    totalDonations: reqNumber(obj, 'totalDonations', path, issues, {
      min: 0,
      max: MAX_TOTAL_DONATIONS,
      integer: true,
    }),
    responseSuccess: reqNumber(obj, 'responseSuccess', path, issues, {
      min: 0,
      integer: true,
    }),
    responseTotal: reqNumber(obj, 'responseTotal', path, issues, {
      min: 0,
      integer: true,
    }),
    verified: reqBool(obj, 'verified', path, issues),
  };
  if (obj.isCurrentUser !== undefined) {
    donor.isCurrentUser = reqBool(obj, 'isCurrentUser', path, issues);
  }
  return donor;
}

function validateRequest(
  raw: unknown,
  path: string,
  issues: Issues,
): BloodRequest {
  if (!isRecord(raw)) {
    issues.push(path);
    raw = {};
  }
  const obj = raw as Record<string, unknown>;
  return {
    id: reqString(obj, 'id', path, issues, true),
    requesterId: reqString(obj, 'requesterId', path, issues, true),
    patientCode: reqString(obj, 'patientCode', path, issues),
    bloodGroup: reqEnum(obj, 'bloodGroup', path, issues, BLOOD_GROUPS),
    unitsNeeded: reqNumber(obj, 'unitsNeeded', path, issues, {
      min: 1,
      max: 10,
      integer: true,
    }),
    hospital: reqString(obj, 'hospital', path, issues),
    city: reqString(obj, 'city', path, issues),
    area: reqString(obj, 'area', path, issues),
    urgency: reqEnum(obj, 'urgency', path, issues, URGENCIES),
    requiredBy: reqDateTime(obj, 'requiredBy', path, issues),
    contactPerson: reqString(obj, 'contactPerson', path, issues),
    notes: reqString(obj, 'notes', path, issues),
    status: reqEnum(obj, 'status', path, issues, REQUEST_STATUSES),
    createdAt: reqDateTime(obj, 'createdAt', path, issues),
  };
}

function validateResponse(
  raw: unknown,
  path: string,
  issues: Issues,
): RequestResponse {
  if (!isRecord(raw)) {
    issues.push(path);
    raw = {};
  }
  const obj = raw as Record<string, unknown>;
  return {
    id: reqString(obj, 'id', path, issues, true),
    requestId: reqString(obj, 'requestId', path, issues, true),
    donorId: reqString(obj, 'donorId', path, issues, true),
    matchScore: reqNumber(obj, 'matchScore', path, issues, {
      min: 0,
      max: 100,
    }),
    status: reqEnum(obj, 'status', path, issues, RESPONSE_STATUSES),
    respondedAt: reqDateTimeOrNull(obj, 'respondedAt', path, issues),
  };
}

function validateDonation(
  raw: unknown,
  path: string,
  issues: Issues,
): DonationRecord {
  if (!isRecord(raw)) {
    issues.push(path);
    raw = {};
  }
  const obj = raw as Record<string, unknown>;
  const date = reqDateOnlyOrNull(obj, 'date', path, issues);
  if (date === null && obj.date === null) {
    issues.push(`${path}.date`);
  }
  return {
    id: reqString(obj, 'id', path, issues, true),
    donorId: reqString(obj, 'donorId', path, issues, true),
    requestId:
      obj.requestId === null
        ? null
        : reqString(obj, 'requestId', path, issues, true),
    date: date ?? '',
    hospital: reqString(obj, 'hospital', path, issues),
    bloodGroup: reqEnum(obj, 'bloodGroup', path, issues, BLOOD_GROUPS),
    units: reqNumber(obj, 'units', path, issues, {
      min: 1,
      max: 10,
      integer: true,
    }),
  };
}

function validateNotification(
  raw: unknown,
  path: string,
  issues: Issues,
): AppNotification {
  if (!isRecord(raw)) {
    issues.push(path);
    raw = {};
  }
  const obj = raw as Record<string, unknown>;
  return {
    id: reqString(obj, 'id', path, issues, true),
    title: reqString(obj, 'title', path, issues),
    body: reqString(obj, 'body', path, issues),
    createdAt: reqDateTime(obj, 'createdAt', path, issues),
    read: reqBool(obj, 'read', path, issues),
    requestId:
      obj.requestId === null
        ? null
        : reqString(obj, 'requestId', path, issues, true),
  };
}

export function validateState(raw: unknown, issues: Issues): PersistedState | null {
  if (!isRecord(raw)) {
    issues.push('state');
    return null;
  }
  const donors = reqArray(raw, 'donors', issues).map((d, i) =>
    validateDonor(d, `donors[${i}]`, issues),
  );
  const requests = reqArray(raw, 'requests', issues).map((r, i) =>
    validateRequest(r, `requests[${i}]`, issues),
  );
  const responses = reqArray(raw, 'responses', issues).map((r, i) =>
    validateResponse(r, `responses[${i}]`, issues),
  );
  const donations = reqArray(raw, 'donations', issues).map((d, i) =>
    validateDonation(d, `donations[${i}]`, issues),
  );
  const notifications = reqArray(raw, 'notifications', issues).map((n, i) =>
    validateNotification(n, `notifications[${i}]`, issues),
  );
  checkUniqueIds(donors, 'donors', issues);
  checkUniqueIds(requests, 'requests', issues);
  checkUniqueIds(responses, 'responses', issues);
  checkUniqueIds(donations, 'donations', issues);
  checkUniqueIds(notifications, 'notifications', issues);

  // Semantic (cross-entity) validation (RB-022; same checks hydration
  // and backup import share, since both funnel through validateState):
  // shape alone is not enough — duplicate (request, donor) rows would
  // double-count units, orphans would dangle, two current users break
  // the donor-pool invariant. Issues carry field paths only.
  const PHONE = /^03\d{2}-?\d{7}$/;
  const today = new Date().toISOString().slice(0, 10);
  const donorIds = new Set(donors.map(d => d.id));
  const requestIds = new Set(requests.map(r => r.id));
  donors.forEach((d, i) => {
    if (!PHONE.test(d.phone)) {
      issues.push(`donors[${i}].phone (invalid)`);
    }
    if (d.responseSuccess > d.responseTotal) {
      issues.push(`donors[${i}].responseSuccess (exceeds responseTotal)`);
    }
    if (d.lastDonationDate && d.lastDonationDate > today) {
      issues.push(`donors[${i}].lastDonationDate (future)`);
    }
  });
  const currentUsers = donors.filter(d => d.isCurrentUser);
  if (currentUsers.length > 1) {
    issues.push('donors (multiple isCurrentUser)');
  }
  const seenPairs = new Set<string>();
  responses.forEach((r, i) => {
    const pair = `${r.requestId}\u0000${r.donorId}`;
    if (seenPairs.has(pair)) {
      issues.push(`responses[${i}] (duplicate request/donor pair)`);
    }
    seenPairs.add(pair);
    if (!requestIds.has(r.requestId)) {
      issues.push(`responses[${i}].requestId (orphan)`);
    }
    if (!donorIds.has(r.donorId)) {
      issues.push(`responses[${i}].donorId (orphan)`);
    }
  });
  donations.forEach((d, i) => {
    // Seeded own-history uses the demo identity id, which joins the
    // donor pool only while signed in as a donor (see seed/AppContext).
    if (!donorIds.has(d.donorId) && d.donorId !== 'demo-user') {
      issues.push(`donations[${i}].donorId (orphan)`);
    }
    if (d.requestId !== null && !requestIds.has(d.requestId)) {
      issues.push(`donations[${i}].requestId (orphan)`);
    }
    if (d.date > today) {
      issues.push(`donations[${i}].date (future)`);
    }
  });
  notifications.forEach((n, i) => {
    if (n.requestId !== null && !requestIds.has(n.requestId)) {
      issues.push(`notifications[${i}].requestId (orphan)`);
    }
  });
  // RB-002: timestamps of things that already happened cannot be in
  // the future (24-hour tolerance so a device clock change cannot lock
  // the user out of their own saved state; gross corruption such as a
  // year-2099 timestamp is still refused). requiredBy is a deadline,
  // so it may be future — but never before creation.
  const futureLimit = Date.now() + 24 * 60 * 60 * 1000;
  requests.forEach((r, i) => {
    if (Date.parse(r.createdAt) > futureLimit) {
      issues.push(`requests[${i}].createdAt (future)`);
    }
    if (Date.parse(r.requiredBy) <= Date.parse(r.createdAt)) {
      issues.push(`requests[${i}].requiredBy (not after createdAt)`);
    }
  });
  responses.forEach((r, i) => {
    if (r.respondedAt && Date.parse(r.respondedAt) > futureLimit) {
      issues.push(`responses[${i}].respondedAt (future)`);
    }
  });
  notifications.forEach((n, i) => {
    if (Date.parse(n.createdAt) > futureLimit) {
      issues.push(`notifications[${i}].createdAt (future)`);
    }
  });

  let settings: Settings = { cooldownDays: 90 };
  if (!isRecord(raw.settings)) {
    issues.push('settings');
  } else {
    settings = {
      cooldownDays: reqNumber(
        raw.settings,
        'cooldownDays',
        'settings',
        issues,
        {
          min: 1,
          max: 365,
          integer: true,
        },
      ),
    };
  }

  if (!('user' in raw)) {
    issues.push('user');
  }
  const user = validateUser(raw.user ?? null, issues);
  const ownLastDonationDate = reqDateOnlyOrNull(
    raw,
    'ownLastDonationDate',
    'state',
    issues,
  );

  if (user && user.phone && !/^03\d{2}-?\d{7}$/.test(user.phone)) {
    issues.push('user.phone (invalid)');
  }
  // RB-002: same rule as sign-up/Settings (BB-006) — a donor/both user
  // without a mobile breaks contact-after-accept; requesters may omit.
  if (user && user.role !== 'requester' && !user.phone.trim()) {
    issues.push('user.phone (required for donor)');
  }
  if (currentUsers.length === 1 && (!user || currentUsers[0].id !== user.id)) {
    issues.push('donors (isCurrentUser does not match user)');
  }
  if (ownLastDonationDate && ownLastDonationDate > today) {
    issues.push('state.ownLastDonationDate (future)');
  }

  if (issues.length > 0) {
    return null;
  }
  return {
    user,
    donors,
    requests,
    responses,
    donations,
    notifications,
    settings,
    ownLastDonationDate,
  };
}
