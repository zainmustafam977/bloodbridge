export type BloodGroup =
  | 'O-'
  | 'O+'
  | 'A-'
  | 'A+'
  | 'B-'
  | 'B+'
  | 'AB-'
  | 'AB+';

export type Availability = 'now' | 'today' | 'recent' | 'unavailable';
export type Urgency = 'critical' | 'urgent' | 'planned';
export type Role = 'donor' | 'requester' | 'both';

export type RequestStatus =
  | 'searching'
  | 'accepted'
  | 'fulfilled'
  | 'cancelled'
  | 'expired';

export type ResponseStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'arrived'
  | 'donated'
  /**
   * Closed by the system when its request reached a terminal state
   * (fulfilled/cancelled/expired) while the row was still open —
   * pending, accepted, or arrived (RB-026). Donated/declined rows are
   * final history and are never rewritten to closed.
   */
  | 'closed';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  bloodGroup: BloodGroup;
  city: string;
  area: string;
  availability: Availability;
}

export interface Donor {
  id: string;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  area: string;
  /** Seeded demo distance from central Lahore hospitals (km). Production: GPS. */
  distanceKm: number;
  /** Clearly fictional demo number. Never shown before acceptance. */
  phone: string;
  availability: Availability;
  lastDonationDate: string | null; // ISO date yyyy-mm-dd
  totalDonations: number;
  responseSuccess: number;
  responseTotal: number;
  verified: boolean;
  isCurrentUser?: boolean;
}

export interface BloodRequest {
  id: string;
  requesterId: string;
  patientCode: string;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  hospital: string;
  city: string;
  area: string;
  urgency: Urgency;
  requiredBy: string; // ISO datetime
  contactPerson: string;
  notes: string;
  status: RequestStatus;
  createdAt: string;
}

export interface RequestResponse {
  id: string;
  requestId: string;
  donorId: string;
  matchScore: number;
  status: ResponseStatus;
  respondedAt: string | null;
}

export interface DonationRecord {
  id: string;
  donorId: string;
  requestId: string | null;
  date: string; // ISO date
  hospital: string;
  bloodGroup: BloodGroup;
  units: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  requestId: string | null;
}

export interface Settings {
  cooldownDays: number;
}
