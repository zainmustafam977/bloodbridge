jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import { PersistenceBanner } from '../src/components/PersistenceBanner';
import { clearLogEntries, getLogEntries } from '../src/observability/logger';

const getItem = AsyncStorage.getItem as jest.Mock;
const setItem = AsyncStorage.setItem as jest.Mock;
const removeItem = AsyncStorage.removeItem as jest.Mock;

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * RB-004: poll for the condition instead of sleeping a fixed duration.
 * The old sleep(400) raced hydration + the 250 ms debounce: under
 * parallel load hydration processing can start the debounce late
 * enough that 400 ms elapses before the save fires (206/207 flake).
 */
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
 * RC-003: absence assertions ("autosave must NOT write") cannot poll for
 * a condition that must never happen, and a fixed sleep(400) races the
 * 250 ms debounce under load. Fake timers make them deterministic:
 * advance the clock well past the debounce window and flush microtasks;
 * if a save were scheduled, it would have fired by construction.
 */
async function flushMicrotasks(): Promise<void> {
  await act(async () => {});
}

async function advancePastDebounce(): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000);
  });
}

const mountedRoots: TestRenderer.ReactTestRenderer[] = [];
function unmountAll() {
  act(() => {
    mountedRoots.splice(0).forEach(r => r.unmount());
  });
}

describe('BB-007 AsyncStorage save failure is surfaced, not swallowed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearLogEntries();
    getItem.mockResolvedValue(null);
    setItem.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    unmountAll();
    jest.restoreAllMocks();
  });

  it('sets a persistence error flag on save failure and retry clears it', async () => {
    setItem.mockRejectedValueOnce(new Error('storage full'));
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    await act(async () => {
      mountedRoots.push(
        TestRenderer.create(
          <AppProvider>
            <Capture />
          </AppProvider>,
        ),
      );
    });
    // Hydration completes, then the debounced save (250 ms) fails.
    await waitFor(
      () => api!.hydrated && api!.persistenceError !== null,
      'save failure surfaced',
    );
    expect(api!.hydrated).toBe(true);
    expect(api!.persistenceError).not.toBeNull();
    expect(api!.persistenceError!.kind).toBe('save');
    expect(api!.persistenceError!.message).toMatch(/could not be saved/i);
    expect(getLogEntries().some(e => e.event === 'storage_save_failed')).toBe(
      true,
    );

    // Retry succeeds (mock now resolves) and clears the flag.
    await act(async () => {
      await api!.retryPersistence();
    });
    expect(setItem.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(api!.persistenceError).toBeNull();
  });

  it('banner shows the error with a working retry action, hidden when null', async () => {
    const onRetry = jest.fn();
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <PersistenceBanner
          error={{
            kind: 'save',
            message: 'Your latest changes could not be saved on this device.',
            actionLabel: 'Retry save',
          }}
          onRetry={onRetry}
        />,
      );
      mountedRoots.push(root);
    });
    const texts = root!.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children as string);
    expect(texts.join(' ')).toMatch(/could not be saved/i);
    const retry = root!.root.findAll(
      n => n.props?.accessibilityLabel === 'Retry save',
    )[0];
    expect(retry).toBeDefined();
    await act(async () => {
      retry.props.onPress();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    await act(async () => {
      root!.update(<PersistenceBanner error={null} onRetry={onRetry} />);
    });
    expect(
      root!.root.findAll(n => n.props?.accessibilityLabel === 'Retry save'),
    ).toHaveLength(0);
  });
});

describe('BB-008 provider hydration: refuse safely, migrate legacy', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearLogEntries();
    setItem.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    unmountAll();
    jest.restoreAllMocks();
  });

  async function renderProvider() {
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    await act(async () => {
      mountedRoots.push(
        TestRenderer.create(
          <AppProvider>
            <Capture />
          </AppProvider>,
        ),
      );
    });
    await waitFor(() => api!.hydrated, 'hydration complete');
    return () => api!;
  }

  it('future schema: shows load error, does not overwrite, explicit action saves fresh demo', async () => {
    jest.useFakeTimers();
    try {
      getItem.mockResolvedValue(
        JSON.stringify({ schemaVersion: 999, state: {} }),
      );
      let api: AppApi | null = null;
      function Capture() {
        api = useApp();
        return null;
      }
      await act(async () => {
        mountedRoots.push(
          TestRenderer.create(
            <AppProvider>
              <Capture />
            </AppProvider>,
          ),
        );
      });
      await flushMicrotasks();
      const getApi = () => api!;
      expect(getApi().hydrated).toBe(true);
      expect(getApi().persistenceError?.kind).toBe('load');
      // Autosave must not destroy the newer payload: advance the fake
      // clock 1000 ms (4x the 250 ms debounce) — any scheduled save
      // would have fired deterministically by now.
      await advancePastDebounce();
      expect(setItem).not.toHaveBeenCalled();
      expect(getLogEntries().some(e => e.event === 'hydration_refused')).toBe(
        true,
      );

      await act(async () => {
        await getApi().retryPersistence();
      });
      expect(setItem).toHaveBeenCalledTimes(1);
      const saved = JSON.parse(setItem.mock.calls[0][1]);
      expect(saved.schemaVersion).toBe(1);
      expect(getApi().persistenceError).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('storage read failure: load error surfaced, no silent overwrite', async () => {
    jest.useFakeTimers();
    try {
      getItem.mockRejectedValue(new Error('read failed'));
      let api: AppApi | null = null;
      function Capture() {
        api = useApp();
        return null;
      }
      await act(async () => {
        mountedRoots.push(
          TestRenderer.create(
            <AppProvider>
              <Capture />
            </AppProvider>,
          ),
        );
      });
      await flushMicrotasks();
      expect(api!.hydrated).toBe(true);
      expect(api!.persistenceError?.kind).toBe('load');
      await advancePastDebounce();
      expect(setItem).not.toHaveBeenCalled();
      expect(getLogEntries().some(e => e.event === 'hydration_failed')).toBe(
        true,
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('legacy bare payload hydrates and is re-saved as a versioned envelope', async () => {
    const { buildSeed } = require('../src/domain/seed');
    const legacy = {
      user: null,
      ...buildSeed(new Date()),
      settings: { cooldownDays: 90 },
      ownLastDonationDate: null,
    };
    getItem.mockResolvedValue(JSON.stringify(legacy));
    const getApi = await renderProvider();
    expect(getApi().persistenceError).toBeNull();
    expect(getApi().state.donors.length).toBe(legacy.donors.length);
    await waitFor(() => setItem.mock.calls.length > 0, 'legacy re-save');
    expect(setItem).toHaveBeenCalled();
    const saved = JSON.parse(setItem.mock.calls[0][1]);
    expect(saved.schemaVersion).toBe(1);
    expect(getLogEntries().some(e => e.event === 'hydration_migrated')).toBe(
      true,
    );
  });
});

describe('RD-004 error-boundary reset through the write queue', () => {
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
    unmountAll();
    jest.restoreAllMocks();
  });

  it('queued save cannot resurrect payload after reset; logger cleared', async () => {
    const { logger } = require('../src/observability/logger');
    let releaseSave: () => void = () => {};
    setItem.mockImplementation(
      () =>
        new Promise<void>(resolve => {
          releaseSave = resolve;
        }),
    );
    const resetHandlerRef: { current: (() => Promise<void>) | null } = {
      current: null,
    };
    let api: AppApi | null = null;
    function Capture() {
      api = useApp();
      return null;
    }
    await act(async () => {
      mountedRoots.push(
        TestRenderer.create(
          <AppProvider resetHandlerRef={resetHandlerRef as never}>
            <Capture />
          </AppProvider>,
        ),
      );
    });
    await waitFor(() => api!.hydrated, 'hydration complete');
    expect(resetHandlerRef.current).toEqual(expect.any(Function));
    logger.info('pre_reset_marker');
    expect(getLogEntries().length).toBeGreaterThan(0);

    // Start a save that stays in flight, then request reset: the
    // removal must queue behind the save, not race it.
    let savePromise: Promise<unknown> | undefined;
    await act(async () => {
      savePromise = api!.retryPersistence();
    });
    await flushMicrotasks();
    expect(setItem).toHaveBeenCalled();
    let resetPromise: Promise<void> | undefined;
    await act(async () => {
      resetPromise = resetHandlerRef.current!();
    });
    await flushMicrotasks();
    expect(removeItem).not.toHaveBeenCalled();

    await act(async () => {
      releaseSave();
      await savePromise;
      await resetPromise;
    });
    expect(removeItem).toHaveBeenCalledTimes(1);
    expect(setItem.mock.invocationCallOrder[0]).toBeLessThan(
      removeItem.mock.invocationCallOrder[0],
    );
    // Buffer cleared by reset (incl. the save-success entry).
    expect(getLogEntries()).toEqual([]);
    // Autosave/retry after reset must not recreate the erased key.
    const setCalls = setItem.mock.calls.length;
    await act(async () => {
      await api!.retryPersistence();
    });
    expect(setItem.mock.calls.length).toBe(setCalls);
  });
});
