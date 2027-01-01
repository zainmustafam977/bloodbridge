import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSeed, daysAgoISO } from '../domain/seed';
import { rankDonors, RADIUS_LEVELS } from '../domain/matching';
import {
  countUnits,
  deriveRequestStatus,
  isExpired,
  type RequestInput,
} from '../domain/lifecycle';
import type {
  AppNotification,
  Availability,
  BloodGroup,
  BloodRequest,
  DonationRecord,
  Donor,
  RequestResponse,
  Role,
  Settings,
  User,
} from '../domain/types';

const STORAGE_KEY = 'bloodbridge-state-v1';

export interface AppState {
  user: User | null;
  donors: Donor[];
  requests: BloodRequest[];
  responses: RequestResponse[];
  donations: DonationRecord[];
  notifications: AppNotification[];
  settings: Settings;
  ownLastDonationDate: string | null;
}

function freshState(now: Date): AppState {
  const seed = buildSeed(now);
  return {
    user: null,
    ...seed,
    settings: { cooldownDays: 90 },
    ownLastDonationDate: daysAgoISO(now, 200),
  };
}

let idSeq = 0;
function newId(prefix: string): string {
  idSeq += 1;
  return `${prefix}-${Date.now()}-${idSeq}`;
}

function notify(
  state: AppState,
  title: string,
  body: string,
  requestId: string | null = null,
): AppNotification[] {
  return [
    {
      id: newId('not'),
      title,
      body,
      createdAt: new Date().toISOString(),
      read: false,
      requestId,
    },
    ...state.notifications,
  ];
}

/** Re-derive one request's stored status from its responses. */
function syncRequest(state: AppState, requestId: string): BloodRequest[] {
  return state.requests.map(req => {
    if (req.id !== requestId) {
      return req;
    }
    const responses = state.responses.filter(r => r.requestId === requestId);
    return { ...req, status: deriveRequestStatus(req, responses) };
  });
}

type Action =
  | { type: 'HYDRATE'; state: AppState }
  | { type: 'SET_USER'; user: User | null }
  | { type: 'UPDATE_USER'; patch: Partial<User> }
  | { type: 'SET_COOLDOWN'; days: number }
  | { type: 'RESET_DEMO' }
  | {
      type: 'CREATE_REQUEST';
      request: BloodRequest;
      responses: RequestResponse[];
    }
  | { type: 'ADD_RESPONSES'; requestId: string; responses: RequestResponse[] }
  | { type: 'RESPOND'; requestId: string; donorId: string; accept: boolean }
  | { type: 'MARK_ARRIVED'; requestId: string; donorId: string }
  | { type: 'MARK_DONATED'; requestId: string; donorId: string }
  | { type: 'CANCEL_REQUEST'; requestId: string }
  | { type: 'MARK_NOTIFICATIONS_READ' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE': {
      const now = new Date();
      return {
        ...action.state,
        requests: action.state.requests.map(req =>
          isExpired(req, now) ? { ...req, status: 'expired' as const } : req,
        ),
      };
    }
    case 'SET_USER':
      return { ...state, user: action.user };
    case 'UPDATE_USER':
      return state.user
        ? { ...state, user: { ...state.user, ...action.patch } }
        : state;
    case 'SET_COOLDOWN':
      return { ...state, settings: { cooldownDays: action.days } };
    case 'RESET_DEMO': {
      const fresh = freshState(new Date());
      return { ...fresh, user: state.user };
    }
    case 'CREATE_REQUEST': {
      const next: AppState = {
        ...state,
        requests: [action.request, ...state.requests],
        responses: [...action.responses, ...state.responses],
      };
      next.notifications = notify(
        next,
        `Request created: ${action.request.unitsNeeded} unit(s) of ${action.request.bloodGroup}`,
        `${action.responses.length} best-matching donor(s) notified (simulated). Contact details stay private until a donor accepts.`,
        action.request.id,
      );
      return next;
    }
    case 'ADD_RESPONSES': {
      const existing = new Set(
        state.responses
          .filter(r => r.requestId === action.requestId)
          .map(r => r.donorId),
      );
      const fresh = action.responses.filter(r => !existing.has(r.donorId));
      if (fresh.length === 0) {
        return state;
      }
      const next: AppState = {
        ...state,
        responses: [...fresh, ...state.responses],
      };
      next.notifications = notify(
        next,
        'Search widened',
        `${fresh.length} more donor(s) notified (simulated).`,
        action.requestId,
      );
      return next;
    }
    case 'RESPOND': {
      const responses = state.responses.map(r =>
        r.requestId === action.requestId && r.donorId === action.donorId
          ? {
              ...r,
              status: action.accept
                ? ('accepted' as const)
                : ('declined' as const),
              respondedAt: new Date().toISOString(),
            }
          : r,
      );
      const donors = action.accept
        ? state.donors
        : state.donors.map(d =>
            d.id === action.donorId
              ? { ...d, responseTotal: d.responseTotal + 1 }
              : d,
          );
      const donor = state.donors.find(d => d.id === action.donorId);
      let next: AppState = { ...state, responses, donors };
      next = { ...next, requests: syncRequest(next, action.requestId) };
      next.notifications = notify(
        next,
        action.accept ? 'Donor accepted' : 'Donor declined',
        action.accept
          ? `${
              donor?.name ?? 'A donor'
            } accepted. Their phone number is now visible on the request.`
          : `${
              donor?.name ?? 'A donor'
            } declined. The next ranked donors remain available.`,
        action.requestId,
      );
      return next;
    }
    case 'MARK_ARRIVED': {
      const responses = state.responses.map(r =>
        r.requestId === action.requestId && r.donorId === action.donorId
          ? { ...r, status: 'arrived' as const }
          : r,
      );
      let next: AppState = { ...state, responses };
      next = { ...next, requests: syncRequest(next, action.requestId) };
      next.notifications = notify(
        next,
        'Donor arrived',
        'A donor has arrived at the hospital (demo).',
        action.requestId,
      );
      return next;
    }
    case 'MARK_DONATED': {
      const today = new Date().toISOString().slice(0, 10);
      const donor = state.donors.find(d => d.id === action.donorId);
      const request = state.requests.find(r => r.id === action.requestId);
      const responses = state.responses.map(r =>
        r.requestId === action.requestId && r.donorId === action.donorId
          ? { ...r, status: 'donated' as const }
          : r,
      );
      const donors = state.donors.map(d =>
        d.id === action.donorId
          ? {
              ...d,
              totalDonations: d.totalDonations + 1,
              lastDonationDate: today,
              responseSuccess: d.responseSuccess + 1,
              responseTotal: d.responseTotal + 1,
            }
          : d,
      );
      const donations: DonationRecord[] = donor
        ? [
            {
              id: newId('don'),
              donorId: donor.id,
              requestId: action.requestId,
              date: today,
              hospital: request?.hospital ?? 'Demo hospital',
              bloodGroup: donor.bloodGroup,
              units: 1,
            },
            ...state.donations,
          ]
        : state.donations;
      let next: AppState = { ...state, responses, donors, donations };
      next = { ...next, requests: syncRequest(next, action.requestId) };
      const updated = next.requests.find(r => r.id === action.requestId);
      next.notifications = notify(
        next,
        updated?.status === 'fulfilled'
          ? 'Request fulfilled'
          : 'Donation recorded',
        `${
          donor?.name ?? 'Donor'
        } donated. Their next-eligible date moved forward by the ${
          state.settings.cooldownDays
        }-day cooldown.`,
        action.requestId,
      );
      return next;
    }
    case 'CANCEL_REQUEST': {
      const next: AppState = {
        ...state,
        requests: state.requests.map(r =>
          r.id === action.requestId
            ? { ...r, status: 'cancelled' as const }
            : r,
        ),
      };
      next.notifications = notify(
        next,
        'Request cancelled',
        'The request was closed by the requester.',
        action.requestId,
      );
      return next;
    }
    case 'MARK_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map(n => ({ ...n, read: true })),
      };
    default:
      return state;
  }
}

export interface AppApi {
  state: AppState;
  hydrated: boolean;
  signInDemo: () => void;
  signIn: (email: string) => void;
  signUp: (input: {
    name: string;
    email: string;
    phone: string;
    role: Role;
    bloodGroup: BloodGroup;
    city: string;
    area: string;
  }) => void;
  signOut: () => void;
  updateUser: (patch: Partial<User>) => void;
  setAvailability: (availability: Availability) => void;
  setCooldown: (days: number) => void;
  resetDemo: () => void;
  createRequest: (input: RequestInput) => string;
  notifyMoreDonors: (requestId: string, radiusKm: number) => number;
  respond: (requestId: string, donorId: string, accept: boolean) => boolean;
  markArrived: (requestId: string, donorId: string) => void;
  markDonated: (requestId: string, donorId: string) => void;
  cancelRequest: (requestId: string) => void;
  markNotificationsRead: () => void;
}

const AppContext = createContext<AppApi | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    freshState(new Date()),
  );
  const [hydrated, setHydrated] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        if (cancelled) {
          return;
        }
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as AppState;
            if (parsed && Array.isArray(parsed.donors)) {
              dispatch({ type: 'HYDRATE', state: parsed });
            }
          } catch {
            // Corrupt local data: fall back to fresh seeded demo state.
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHydrated(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
    }
    // Persist demo state only. Passwords are never stored anywhere.
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
    }, 250);
  }, [state, hydrated]);

  const signInDemo = useCallback(() => {
    dispatch({
      type: 'SET_USER',
      user: {
        id: 'demo-user',
        name: 'Demo Requester',
        email: 'demo@bloodbridge.local',
        phone: '0300-0000000',
        role: 'both',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
      },
    });
  }, []);

  const signIn = useCallback((email: string) => {
    const namePart = email
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .trim();
    dispatch({
      type: 'SET_USER',
      user: {
        id: 'demo-user',
        name: namePart
          ? namePart.replace(/\b\w/g, c => c.toUpperCase())
          : 'Demo User',
        email: email.trim(),
        phone: '0300-0000000',
        role: 'both',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
      },
    });
  }, []);

  const signUp: AppApi['signUp'] = useCallback(input => {
    dispatch({
      type: 'SET_USER',
      user: { id: 'demo-user', availability: 'now', ...input },
    });
  }, []);

  const createRequest = useCallback(
    (input: RequestInput): string => {
      const now = new Date();
      const request: BloodRequest = {
        id: newId('req'),
        requesterId: state.user?.id ?? 'demo-user',
        ...input,
        status: 'searching',
        createdAt: now.toISOString(),
      };
      const radiusKm =
        input.urgency === 'planned'
          ? RADIUS_LEVELS[0].radiusKm
          : RADIUS_LEVELS[1].radiusKm;
      const { matches } = rankDonors(state.donors, input.bloodGroup, {
        now,
        cooldownDays: state.settings.cooldownDays,
        radiusKm,
      });
      const notifyCount = input.urgency === 'critical' ? 10 : 5;
      const responses: RequestResponse[] = matches
        .slice(0, notifyCount)
        .map(m => ({
          id: newId('res'),
          requestId: request.id,
          donorId: m.donor.id,
          matchScore: m.total,
          status: 'pending' as const,
          respondedAt: null,
        }));
      dispatch({ type: 'CREATE_REQUEST', request, responses });
      return request.id;
    },
    [state.donors, state.settings.cooldownDays, state.user],
  );

  const notifyMoreDonors = useCallback(
    (requestId: string, radiusKm: number): number => {
      const request = state.requests.find(r => r.id === requestId);
      if (!request) {
        return 0;
      }
      const existing = state.responses.filter(r => r.requestId === requestId);
      const { matches } = rankDonors(state.donors, request.bloodGroup, {
        now: new Date(),
        cooldownDays: state.settings.cooldownDays,
        radiusKm,
        declinedDonorIds: existing
          .filter(r => r.status === 'declined')
          .map(r => r.donorId),
        committedDonorIds: existing
          .filter(r => r.status !== 'declined' && r.status !== 'pending')
          .map(r => r.donorId),
      });
      const already = new Set(existing.map(r => r.donorId));
      const fresh = matches.filter(m => !already.has(m.donor.id));
      dispatch({
        type: 'ADD_RESPONSES',
        requestId,
        responses: fresh.map(m => ({
          id: newId('res'),
          requestId,
          donorId: m.donor.id,
          matchScore: m.total,
          status: 'pending' as const,
          respondedAt: null,
        })),
      });
      return fresh.length;
    },
    [
      state.donors,
      state.requests,
      state.responses,
      state.settings.cooldownDays,
    ],
  );

  const respond = useCallback(
    (requestId: string, donorId: string, accept: boolean): boolean => {
      if (accept) {
        const request = state.requests.find(r => r.id === requestId);
        const existing = state.responses.filter(r => r.requestId === requestId);
        if (request && countUnits(existing).accepted >= request.unitsNeeded) {
          return false;
        }
      }
      dispatch({ type: 'RESPOND', requestId, donorId, accept });
      return true;
    },
    [state.requests, state.responses],
  );

  const api = useMemo<AppApi>(
    () => ({
      state,
      hydrated,
      signInDemo,
      signIn,
      signUp,
      signOut: () => dispatch({ type: 'SET_USER', user: null }),
      updateUser: patch => dispatch({ type: 'UPDATE_USER', patch }),
      setAvailability: availability =>
        dispatch({ type: 'UPDATE_USER', patch: { availability } }),
      setCooldown: days => dispatch({ type: 'SET_COOLDOWN', days }),
      resetDemo: () => dispatch({ type: 'RESET_DEMO' }),
      createRequest,
      notifyMoreDonors,
      respond,
      markArrived: (requestId, donorId) =>
        dispatch({ type: 'MARK_ARRIVED', requestId, donorId }),
      markDonated: (requestId, donorId) =>
        dispatch({ type: 'MARK_DONATED', requestId, donorId }),
      cancelRequest: requestId =>
        dispatch({ type: 'CANCEL_REQUEST', requestId }),
      markNotificationsRead: () =>
        dispatch({ type: 'MARK_NOTIFICATIONS_READ' }),
    }),
    [
      state,
      hydrated,
      signInDemo,
      signIn,
      signUp,
      createRequest,
      notifyMoreDonors,
      respond,
    ],
  );

  return <AppContext.Provider value={api}>{children}</AppContext.Provider>;
}

export function useApp(): AppApi {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
