jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import type { RequestInput } from '../src/domain/lifecycle';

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

function validInput(overrides: Partial<RequestInput> = {}): RequestInput {
  return {
    patientCode: 'Patient A',
    bloodGroup: 'B+',
    unitsNeeded: 2,
    hospital: 'Demo Medical Complex',
    city: 'Lahore',
    area: 'Johar Town',
    urgency: 'critical',
    requiredBy: new Date(Date.now() + 6 * 3600000).toISOString(),
    contactPerson: 'Family attendant',
    notes: '',
    ...overrides,
  };
}

describe('RB-015 validation and scoring inside the API', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('createRequest refuses invalid input even when the caller skips form validation', async () => {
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
    await flushUntilHydrated(() => api);
    await act(async () => {
      api!.signInDemo();
    });
    const before = api!.state.requests.length;
    for (const bad of [
      validInput({ unitsNeeded: 99 }),
      validInput({ unitsNeeded: 0 }),
      validInput({ hospital: '  ' }),
      validInput({ patientCode: '' }),
      validInput({
        requiredBy: new Date(Date.now() - 3600000).toISOString(),
      }),
      validInput({ notes: 'x'.repeat(301) }),
    ]) {
      let refused: ReturnType<AppApi['createRequest']> | undefined;
      await act(async () => {
        refused = api!.createRequest(bad);
      });
      expect(refused?.ok).toBe(false);
      if (refused && !refused.ok) {
        expect(refused.reason).toBe('invalid_input');
      }
    }
    expect(api!.state.requests).toHaveLength(before);

    let requestId = '';
    await act(async () => {
      const created = api!.createRequest(validInput());
      expect(created.ok).toBe(true);
      if (created.ok) {
        requestId = created.value;
      }
    });
    expect(requestId).not.toBe('');
    expect(api!.state.requests).toHaveLength(before + 1);

    // Scoring through the API/selector, not domain calls in screens.
    const { matches, excluded } = api!.rankMatches(requestId, 100);
    expect(matches.length).toBeGreaterThan(0);
    const totals = matches.map(m => m.total);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    expect(excluded.every(e => typeof e.reason === 'string')).toBe(true);
    expect(api!.rankMatches('missing', 100)).toEqual({
      matches: [],
      excluded: [],
    });

    const top = matches[0];
    expect(api!.scoreDonorFor(top.donor.id, 'B+')?.total).toBe(top.total);
    expect(api!.scoreDonorFor('missing-donor', 'B+')).toBeNull();
    expect(api!.donorEligibility(top.donor.id)?.eligible).toBe(true);
    expect(api!.donorEligibility('missing-donor')).toBeNull();

    // Cooldown validation is inside the API too (RB-009/RB-015).
    await act(async () => {
      expect(api!.setCooldown(0).ok).toBe(false);
      expect(api!.setCooldown(365)).toEqual({ ok: true, value: undefined });
    });
    act(() => root!.unmount());
  });
});
