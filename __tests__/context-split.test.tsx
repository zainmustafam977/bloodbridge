jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import {
  AppProvider,
  useAppActions,
  useAppSelector,
  useAppState,
  type AppActions,
} from '../src/state/AppContext';

// RC-003: hydration resolves on microtasks (mocked storage); flush
// until it lands instead of sleeping a fixed duration.
async function flushUntilHydrated(
  get: () => { hydrated: boolean } | null,
): Promise<void> {
  for (let i = 0; i < 50 && !get()?.hydrated; i++) {
    await act(async () => {});
  }
  if (!get()?.hydrated) {
    throw new Error('hydration did not complete');
  }
}

describe('RB-014 split contexts', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('actions identity is stable and action-only consumers do not re-render on state change', async () => {
    const seenActions: AppActions[] = [];
    let actionRenders = 0;
    let stateRenders = 0;
    function ActionsCapture() {
      actionRenders += 1;
      seenActions.push(useAppActions());
      return null;
    }
    let stateSlice: { hydrated: boolean } | null = null;
    function StateCapture() {
      stateRenders += 1;
      stateSlice = useAppState();
      return null;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <AppProvider>
          <ActionsCapture />
          <StateCapture />
        </AppProvider>,
      );
    });
    await flushUntilHydrated(() => stateSlice);
    const actionsBefore = seenActions[seenActions.length - 1];
    const actionRendersBefore = actionRenders;
    const stateRendersBefore = stateRenders;
    await act(async () => {
      actionsBefore.signInDemo();
    });
    await act(async () => {
      actionsBefore.setCooldown(30);
    });
    // State consumers re-rendered; action consumers did not, and every
    // actions object they ever saw is the same reference.
    expect(stateRenders).toBeGreaterThan(stateRendersBefore);
    expect(actionRenders).toBe(actionRendersBefore);
    expect(new Set(seenActions).size).toBe(1);
    act(() => root!.unmount());
  });

  it('RC-011 selector subscribers re-render only when their slice changes', async () => {
    let userRenders = 0;
    let settingsRenders = 0;
    let actions: AppActions | null = null;
    function UserCapture() {
      userRenders += 1;
      useAppSelector(s => s.state.user);
      return null;
    }
    function SettingsCapture() {
      settingsRenders += 1;
      useAppSelector(s => s.state.settings);
      return null;
    }
    function ActionsCapture() {
      actions = useAppActions();
      return null;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <AppProvider>
          <UserCapture />
          <SettingsCapture />
          <ActionsCapture />
        </AppProvider>,
      );
    });
    // Let hydration settle (microtask flush) before measuring renders.
    await act(async () => {});
    await act(async () => {
      actions!.signInDemo();
    });
    const userBefore = userRenders;
    const settingsBefore = settingsRenders;
    // Cooldown change touches settings only: user subscriber must not
    // re-render, settings subscriber must.
    await act(async () => {
      actions!.setCooldown(30);
    });
    expect(settingsRenders).toBeGreaterThan(settingsBefore);
    expect(userRenders).toBe(userBefore);
    act(() => root!.unmount());
  });
});
