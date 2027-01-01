jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/config', () => ({
  DEMO_MODE: false,
  DEMO_MODE_LABEL: 'Demo mode',
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import { serializeState } from '../src/state/persistence';
import { buildSeed } from '../src/domain/seed';
import { clearLogEntries, getLogEntries } from '../src/observability/logger';

const getItem = AsyncStorage.getItem as jest.Mock;

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

// RB-004: poll for hydration instead of a fixed sleep.
async function waitFor(
  condition: () => boolean,
  label: string,
  timeoutMs = 5000,
): Promise<void> {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`waitFor timed out: ${label}`);
    }
    await act(async () => {
      await sleep(10);
    });
  }
}

describe('BB-017 demo auth is fail-closed when DEMO_MODE is off', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('signInDemo/signIn/signUp refuse instead of failing open', async () => {
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <AppProvider>
          <Capture />
        </AppProvider>,
      );
    });
    await waitFor(() => api!.hydrated, 'hydration complete');
    await act(async () => {
      api!.signInDemo();
      api!.signIn('someone@example.com');
      api!.signUp({
        name: 'Someone',
        email: 'someone@example.com',
        phone: '0300-1234567',
        role: 'both',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
        lastDonationDate: null,
      });
    });
    expect(api!.state.user).toBeNull();
    expect(
      getLogEntries().filter(e => e.event === 'auth_blocked_non_demo'),
    ).toHaveLength(3);
    act(() => {
      root!.unmount();
    });
  });

  it('RB-001: pre-seeded signed-in storage does not resurrect a session', async () => {
    const seed = buildSeed(new Date());
    getItem.mockResolvedValue(
      serializeState({
        user: {
          id: 'demo-user',
          name: 'Stored Person',
          email: 'stored@example.com',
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
            name: 'Stored Person',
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
      }),
    );
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <AppProvider>
          <Capture />
        </AppProvider>,
      );
    });
    await waitFor(() => api!.hydrated, 'hydration complete');
    expect(api!.hydrated).toBe(true);
    // The persisted user is dropped, not silently resumed.
    expect(api!.state.user).toBeNull();
    expect(api!.state.donors.some(d => d.isCurrentUser)).toBe(false);
    act(() => {
      root!.unmount();
    });
    getItem.mockResolvedValue(null);
  });

  it('RC-001: non-demo hydrate purges personal collections, not just the user', async () => {
    const seed = buildSeed(new Date());
    getItem.mockResolvedValue(
      serializeState({
        user: {
          id: 'demo-user',
          name: 'Stored Person',
          email: 'stored@example.com',
          phone: '0300-1234567',
          role: 'both',
          bloodGroup: 'B+',
          city: 'Lahore',
          area: 'Johar Town',
          availability: 'now',
        },
        donors: seed.donors,
        requests: [
          {
            id: 'req-private',
            requesterId: 'demo-user',
            patientCode: 'Private Patient',
            bloodGroup: 'B+',
            unitsNeeded: 1,
            hospital: 'Private Hospital',
            city: 'Lahore',
            area: 'Johar Town',
            urgency: 'critical',
            requiredBy: new Date(Date.now() + 3600000).toISOString(),
            contactPerson: 'Private Attendant',
            notes: 'private note',
            status: 'searching',
            createdAt: new Date().toISOString(),
          },
        ],
        responses: [],
        donations: [
          {
            id: 'don-private',
            donorId: 'demo-user',
            requestId: 'req-private',
            date: '2026-12-01',
            hospital: 'Private Hospital',
            bloodGroup: 'B+',
            units: 1,
          },
        ],
        notifications: [
          {
            id: 'not-private',
            title: 'Private notification',
            body: 'private body',
            createdAt: new Date().toISOString(),
            read: false,
            requestId: 'req-private',
          },
        ],
        settings: { cooldownDays: 120 },
        ownLastDonationDate: '2026-12-01',
      }),
    );
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <AppProvider>
          <Capture />
        </AppProvider>,
      );
    });
    await waitFor(() => api!.hydrated, 'hydration complete');
    expect(api!.state.user).toBeNull();
    const serialized = JSON.stringify(api!.state);
    for (const secret of [
      'Stored Person',
      'stored@example.com',
      'Private Patient',
      'Private Hospital',
      'Private Attendant',
      'private note',
      'Private notification',
      'req-private',
    ]) {
      expect(serialized).not.toContain(secret);
    }
    expect(api!.state.donors.some(d => d.isCurrentUser)).toBe(false);
    // Non-personal preference survives, as on sign-out.
    expect(api!.state.settings.cooldownDays).toBe(120);
    act(() => {
      root!.unmount();
    });
    getItem.mockResolvedValue(null);
  });

  it('RB-001: mutating API calls refuse while signed out (no demo-user default)', async () => {
    getItem.mockResolvedValue(null);
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <AppProvider>
          <Capture />
        </AppProvider>,
      );
    });
    await waitFor(() => api!.hydrated, 'hydration complete');
    const before = api!.state;
    let created: ReturnType<AppApi['createRequest']> | undefined;
    let responded: ReturnType<AppApi['respond']> | undefined;
    await act(async () => {
      created = api!.createRequest({
        patientCode: 'Patient X',
        bloodGroup: 'B+',
        unitsNeeded: 1,
        hospital: 'Demo Hospital',
        city: 'Lahore',
        area: 'Johar Town',
        urgency: 'urgent',
        requiredBy: new Date(Date.now() + 3600000).toISOString(),
        contactPerson: 'Attendant',
        notes: '',
      });
      responded = api!.respond('req-seed-one', 'donor-fatima', true);
      api!.updateUser({ name: 'Nope' });
      api!.setCooldown(30);
      api!.resetDemo();
      api!.markNotificationsRead();
    });
    expect(created).toEqual({ ok: false, reason: 'signed_out' });
    expect(responded).toEqual({ ok: false, reason: 'signed_out' });
    expect(api!.state).toBe(before);
    expect(api!.state.requests.some(r => r.patientCode === 'Patient X')).toBe(
      false,
    );
    expect(
      getLogEntries().some(e => e.event === 'mutation_blocked_signed_out'),
    ).toBe(true);
    act(() => {
      root!.unmount();
    });
  });
});
