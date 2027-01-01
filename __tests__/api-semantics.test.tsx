jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import { reducer, type AppState } from '../src/state/reducer';
import { buildSeed } from '../src/domain/seed';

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

async function mountApi(): Promise<{
  api: () => AppApi;
  unmount: () => void;
}> {
  let captured: AppApi | null = null;
  function Capture() {
    captured = useApp();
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
  await flushUntilHydrated(() => captured);
  return {
    api: () => captured!,
    unmount: () => act(() => root!.unmount()),
  };
}

describe('RB-009 API failure semantics', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('updateUser/setCooldown report refusal instead of failing silently', async () => {
    const { api, unmount } = await mountApi();
    // Signed out: no user to update.
    let result: ReturnType<AppApi['updateUser']> | undefined;
    await act(async () => {
      result = api().updateUser({ name: 'Nope' });
    });
    expect(result).toEqual({ ok: false, reason: 'signed_out' });

    await act(async () => {
      expect(api().signInDemo()).toEqual({ ok: true, value: undefined });
    });
    const before = api().state.user;
    await act(async () => {
      result = api().updateUser({ phone: 'not-a-phone' });
    });
    expect(result).toEqual({
      ok: false,
      reason: 'invalid_input',
      issues: ['phone'],
    });
    expect(api().state.user).toBe(before);

    await act(async () => {
      result = api().updateUser({ name: 'Renamed Demo' });
    });
    expect(result).toEqual({ ok: true, value: undefined });
    expect(api().state.user?.name).toBe('Renamed Demo');

    for (const bad of [0, 366, 1.5, Number.NaN]) {
      let cooldownResult: ReturnType<AppApi['setCooldown']> | undefined;
      await act(async () => {
        cooldownResult = api().setCooldown(bad);
      });
      expect(cooldownResult).toEqual({
        ok: false,
        reason: 'invalid_input',
        issues: ['cooldownDays'],
      });
      expect(api().state.settings.cooldownDays).toBe(90);
    }
    let cooldownOk: ReturnType<AppApi['setCooldown']> | undefined;
    await act(async () => {
      cooldownOk = api().setCooldown(30);
    });
    expect(cooldownOk).toEqual({ ok: true, value: undefined });
    expect(api().state.settings.cooldownDays).toBe(30);
    unmount();
  });

  it('signUp/markArrived/markDonated/cancelRequest report refusal', async () => {
    const { api, unmount } = await mountApi();
    let result: ReturnType<AppApi['signUp']> | undefined;
    await act(async () => {
      result = api().signUp({
        name: 'No Group',
        email: 'nogroup@example.com',
        phone: '0300-1234567',
        role: 'donor',
        bloodGroup: null,
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
        lastDonationDate: null,
      });
    });
    expect(result).toEqual({
      ok: false,
      reason: 'invalid_input',
      issues: ['bloodGroup'],
    });
    expect(api().state.user).toBeNull();

    await act(async () => {
      api().signInDemo();
    });
    let arrived: ReturnType<AppApi['markArrived']> | undefined;
    await act(async () => {
      arrived = api().markArrived('missing-request', 'missing-donor');
    });
    expect(arrived).toEqual({ ok: false, reason: 'not_found' });
    let donated: ReturnType<AppApi['markDonated']> | undefined;
    await act(async () => {
      donated = api().markDonated('missing-request', 'missing-donor');
    });
    expect(donated).toEqual({ ok: false, reason: 'not_found' });
    let cancelled: ReturnType<AppApi['cancelRequest']> | undefined;
    await act(async () => {
      cancelled = api().cancelRequest('missing-request');
    });
    expect(cancelled).toEqual({ ok: false, reason: 'not_found' });
    unmount();
  });

  it('reducer ignores id/email in an UPDATE_USER patch (runtime defence)', () => {
    const seed = buildSeed(new Date('2027-01-01T00:00:00Z'));
    const state: AppState = {
      user: {
        id: 'demo-user',
        name: 'Demo',
        email: 'demo@bloodbridge.local',
        phone: '0300-0000000',
        role: 'both',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Johar Town',
        availability: 'now',
      },
      ...seed,
      settings: { cooldownDays: 90 },
      ownLastDonationDate: null,
    };
    const next = reducer(state, {
      type: 'UPDATE_USER',
      // Deliberately over-wide patch, as an untyped JS caller could send.
      patch: { id: 'hijacked', email: 'x@example.com', name: 'New' } as never,
    });
    expect(next.user?.id).toBe('demo-user');
    expect(next.user?.email).toBe('demo@bloodbridge.local');
    expect(next.user?.name).toBe('New');
    // Out-of-range cooldown is refused by the reducer too.
    expect(reducer(state, { type: 'SET_COOLDOWN', days: 9999 })).toBe(state);
    expect(
      reducer(state, { type: 'SET_COOLDOWN', days: 30 }).settings.cooldownDays,
    ).toBe(30);
  });
});

describe('RC-002 one discriminated result type across the mutating API', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const validInput = {
    patientCode: 'Patient A',
    bloodGroup: 'B+' as const,
    unitsNeeded: 2,
    hospital: 'Demo Medical Complex',
    city: 'Lahore',
    area: 'Johar Town',
    urgency: 'urgent' as const,
    requiredBy: new Date(Date.now() + 6 * 3600000).toISOString(),
    contactPerson: 'Family attendant',
    notes: '',
  };

  it('notifyMoreDonors refusal is distinguishable from a genuine zero', async () => {
    const { api, unmount } = await mountApi();
    // Signed out: refusal, not "no additional donors".
    let result: ReturnType<AppApi['notifyMoreDonors']> | undefined;
    await act(async () => {
      result = api().notifyMoreDonors('req-seed-one', 100);
    });
    expect(result).toEqual({ ok: false, reason: 'signed_out' });

    await act(async () => {
      api().signInDemo();
    });
    // Unknown request: refusal with its own reason.
    await act(async () => {
      result = api().notifyMoreDonors('missing-request', 100);
    });
    expect(result).toEqual({ ok: false, reason: 'not_found' });

    // Genuine zero: open request, radius so small nobody new matches.
    let requestId = '';
    await act(async () => {
      const created = api().createRequest(validInput);
      expect(created.ok).toBe(true);
      if (created.ok) {
        requestId = created.value;
      }
    });
    await act(async () => {
      result = api().notifyMoreDonors(requestId, 0);
    });
    expect(result).toEqual({ ok: true, value: 0 });

    // Closed request: refusal, not zero.
    await act(async () => {
      expect(api().cancelRequest(requestId)).toEqual({
        ok: true,
        value: undefined,
      });
    });
    await act(async () => {
      result = api().notifyMoreDonors(requestId, 100);
    });
    expect(result).toEqual({ ok: false, reason: 'invalid_state' });
    unmount();
  });

  it('createRequest distinguishes signed_out from invalid_input (field paths only)', async () => {
    const { api, unmount } = await mountApi();
    let result: ReturnType<AppApi['createRequest']> | undefined;
    await act(async () => {
      result = api().createRequest(validInput);
    });
    expect(result).toEqual({ ok: false, reason: 'signed_out' });

    await act(async () => {
      api().signInDemo();
    });
    await act(async () => {
      result = api().createRequest({ ...validInput, unitsNeeded: 99 });
    });
    expect(result?.ok).toBe(false);
    if (result && !result.ok) {
      expect(result.reason).toBe('invalid_input');
      expect(result.issues).toContain('unitsNeeded');
    }
    unmount();
  });

  it('respond/markArrived/cancelRequest refusals carry reasons, not bare false', async () => {
    const { api, unmount } = await mountApi();
    await act(async () => {
      api().signInDemo();
    });
    let respondResult: ReturnType<AppApi['respond']> | undefined;
    let arrivedResult: ReturnType<AppApi['markArrived']> | undefined;
    let cancelResult: ReturnType<AppApi['cancelRequest']> | undefined;
    await act(async () => {
      respondResult = api().respond('missing', 'missing-donor', true);
      arrivedResult = api().markArrived('missing', 'missing-donor');
      cancelResult = api().cancelRequest('missing');
    });
    expect(respondResult).toEqual({ ok: false, reason: 'not_found' });
    expect(arrivedResult).toEqual({ ok: false, reason: 'not_found' });
    expect(cancelResult).toEqual({ ok: false, reason: 'not_found' });
    unmount();
  });
});
