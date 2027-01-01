jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppProvider,
  useApp,
  type AppApi,
  type AppState,
} from '../src/state/AppContext';
import { reducer } from '../src/state/reducer';
import { STORAGE_KEY } from '../src/state/persistence';
import {
  clearLogEntries,
  getLogEntries,
  logger,
} from '../src/observability/logger';
import type { User } from '../src/domain/types';

const getItem = AsyncStorage.getItem as jest.Mock;
const setItem = AsyncStorage.setItem as jest.Mock;
const removeItem = AsyncStorage.removeItem as jest.Mock;
const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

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

/**
 * RC-003: absence assertions use fake timers (advance 1000 ms, 4x the
 * 250 ms debounce, then flush) instead of fixed sleep(400) races.
 */
async function flushMicrotasks(): Promise<void> {
  await act(async () => {});
}

async function advancePastDebounce(): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000);
  });
}

const user: User = {
  id: 'demo-user',
  name: 'Private Person',
  email: 'private@example.com',
  phone: '0300-1234567',
  role: 'both',
  bloodGroup: 'B+',
  city: 'Lahore',
  area: 'Johar Town',
  availability: 'now',
};

function personalState(): AppState {
  return {
    user,
    donors: [
      {
        id: 'demo-user',
        name: 'Private Person',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        distanceKm: 2,
        phone: '0300-1234567',
        availability: 'now',
        lastDonationDate: null,
        totalDonations: 3,
        responseSuccess: 1,
        responseTotal: 1,
        verified: false,
        isCurrentUser: true,
      },
    ],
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
        requiredBy: '2099-01-02T10:00:00.000Z',
        contactPerson: 'Private Attendant',
        notes: 'private note',
        status: 'searching',
        createdAt: '2027-01-01T09:00:00.000Z',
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
        createdAt: '2027-01-01T09:00:00.000Z',
        read: false,
        requestId: 'req-private',
      },
    ],
    settings: { cooldownDays: 120 },
    ownLastDonationDate: '2026-12-01',
  };
}

describe('BB-015 sign-out isolation (reducer)', () => {
  it('SIGN_OUT clears personal data and restores only the fictional seed', () => {
    const out = reducer(personalState(), {
      type: 'SIGN_OUT',
      now: new Date().toISOString(),
    });
    const serialized = JSON.stringify(out);
    expect(out.user).toBeNull();
    expect(out.donors.some(d => d.isCurrentUser)).toBe(false);
    expect(out.donors.length).toBeGreaterThan(0); // seeded fictional pool
    for (const secret of [
      'Private Person',
      'private@example.com',
      '0300-1234567',
      'Private Patient',
      'Private Hospital',
      'private note',
      'Private notification',
    ]) {
      expect(serialized).not.toContain(secret);
    }
    // Non-personal preference survives sign-out.
    expect(out.settings.cooldownDays).toBe(120);
  });

  it('DELETE_MY_DATA also resets settings to defaults', () => {
    const out = reducer(personalState(), {
      type: 'DELETE_MY_DATA',
      now: new Date().toISOString(),
    });
    expect(out.user).toBeNull();
    expect(out.settings.cooldownDays).toBe(90);
    expect(JSON.stringify(out)).not.toContain('Private Patient');
  });
});

describe('BB-015 delete-my-data (provider)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearLogEntries();
    getItem.mockResolvedValue(null);
    setItem.mockResolvedValue(undefined);
    removeItem.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('removes the storage key, signs out, and does not re-save personal data', async () => {
    jest.useFakeTimers();
    try {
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
      await flushMicrotasks();
      expect(api!.hydrated).toBe(true);
      await act(async () => {
        api!.signInDemo();
      });
      await act(async () => {
        api!.createRequest({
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
        });
      });
      expect(JSON.stringify(api!.state)).toContain('Private Patient');

      // RC-004: delete-my-data also clears the log buffer.
      logger.info('pre_delete_marker');
      jest.clearAllMocks();
      await act(async () => {
        await api!.deleteMyData();
      });
      expect(getLogEntries().some(e => e.event === 'pre_delete_marker')).toBe(
        false,
      );
      expect(removeItem).toHaveBeenCalledTimes(1);
      expect(removeItem).toHaveBeenCalledWith(STORAGE_KEY);
      expect(api!.state.user).toBeNull();
      expect(JSON.stringify(api!.state)).not.toContain('Private Patient');
      expect(getLogEntries().some(e => e.event === 'data_deleted')).toBe(true);
      expect(JSON.stringify(getLogEntries())).not.toContain('Private');

      // Autosave must not immediately resurrect a stored payload after
      // delete: advance 4x the debounce window on the fake clock.
      await advancePastDebounce();
      expect(setItem).not.toHaveBeenCalled();

      act(() => {
        root!.unmount();
      });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('RB-006 sign-out/delete purge cannot be resurrected by a pending save', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearLogEntries();
    getItem.mockResolvedValue(null);
    setItem.mockResolvedValue(undefined);
    removeItem.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function mountSignedInWithPrivateRequest() {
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
    // Hydration resolves on microtasks (mocked storage); flush until
    // it lands instead of sleeping a fixed duration (RC-003).
    for (let i = 0; i < 50 && !api!.hydrated; i++) {
      await flushMicrotasks();
    }
    expect(api!.hydrated).toBe(true);
    await act(async () => {
      api!.signInDemo();
    });
    await act(async () => {
      api!.createRequest({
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
      });
    });
    return { getApi: () => api!, root: root! };
  }

  it('sign-out flushes the purge immediately, not after the debounce', async () => {
    const { getApi, root } = await mountSignedInWithPrivateRequest();
    // Let the personal state autosave land first.
    await waitFor(
      () =>
        setItem.mock.calls.some((c: any[]) =>
          String(c[1]).includes('Private Patient'),
        ),
      'personal autosave landed',
    );
    jest.clearAllMocks();
    setItem.mockResolvedValue(undefined);
    await act(async () => {
      getApi().signOut();
    });
    // No 250 ms debounce wait: the purge write must already be issued.
    await waitFor(() => setItem.mock.calls.length > 0, 'purge flushed', 200);
    const payload = String(
      setItem.mock.calls[setItem.mock.calls.length - 1][1],
    );
    expect(payload).not.toContain('Private Patient');
    expect(JSON.parse(payload).state.user).toBeNull();
    act(() => {
      root.unmount();
    });
  });

  it('an in-flight personal save cannot land after the sign-out purge', async () => {
    jest.useFakeTimers();
    try {
      const { getApi, root } = await mountSignedInWithPrivateRequest();
      // Track landing order, not call order: a hanging setItem writes
      // its payload only when released, like real AsyncStorage.
      const landed: string[] = [];
      setItem.mockImplementation(async (_key: string, value: string) => {
        landed.push(String(value));
      });
      let releaseSave: () => void = () => {};
      let hangingStarted = false;
      setItem.mockImplementationOnce(
        (_key: string, value: string) =>
          new Promise<void>(resolve => {
            hangingStarted = true;
            releaseSave = () => {
              landed.push(String(value));
              resolve();
            };
          }),
      );
      await act(async () => {
        getApi().setCooldown(60);
      });
      // Fire the 250 ms debounce deterministically; the save hangs.
      await advancePastDebounce();
      expect(hangingStarted).toBe(true);
      const callsBeforeSignOut = setItem.mock.calls.length;
      await act(async () => {
        getApi().signOut();
      });
      // Advance well past any debounce: the purge is queued behind the
      // hanging write and cannot land yet; releasing the personal write
      // must still not let it overwrite the purge afterwards.
      await advancePastDebounce();
      await act(async () => {
        releaseSave();
      });
      await flushMicrotasks();
      await advancePastDebounce();
      expect(setItem.mock.calls.length).toBeGreaterThan(callsBeforeSignOut);
      const lastPayload = landed[landed.length - 1];
      expect(lastPayload).not.toContain('Private Patient');
      expect(JSON.parse(lastPayload).state.user).toBeNull();
      act(() => {
        root.unmount();
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('delete-my-data removes the key after any in-flight save lands', async () => {
    jest.useFakeTimers();
    try {
      const { getApi, root } = await mountSignedInWithPrivateRequest();
      let releaseSave: () => void = () => {};
      let hangingStarted = false;
      setItem.mockImplementationOnce(
        () =>
          new Promise<void>(resolve => {
            hangingStarted = true;
            releaseSave = resolve;
          }),
      );
      await act(async () => {
        getApi().setCooldown(60);
      });
      await advancePastDebounce();
      expect(hangingStarted).toBe(true);
      let deleteDone = false;
      let deletePromise: Promise<void> = Promise.resolve();
      await act(async () => {
        deletePromise = getApi()
          .deleteMyData()
          .then(() => {
            deleteDone = true;
          });
      });
      await flushMicrotasks();
      await advancePastDebounce();
      // Removal must wait for the in-flight write, not race ahead of it.
      expect(removeItem).not.toHaveBeenCalled();
      await act(async () => {
        releaseSave();
        await deletePromise;
      });
      expect(deleteDone).toBe(true);
      expect(removeItem).toHaveBeenCalledTimes(1);
      expect(removeItem).toHaveBeenCalledWith(STORAGE_KEY);
      // And no later autosave resurrects a payload.
      jest.clearAllMocks();
      await advancePastDebounce();
      expect(setItem).not.toHaveBeenCalled();
      act(() => {
        root.unmount();
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
