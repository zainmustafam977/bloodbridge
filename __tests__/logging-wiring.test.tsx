jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Alert, Linking } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import { PressablePhone } from '../src/components/cards';
import {
  clearLogEntries,
  getLogEntries,
  logger,
} from '../src/observability/logger';

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

// RB-004: poll for the condition; fixed sleeps race the 250 ms
// autosave debounce under parallel load.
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

describe('BB-010 lifecycle/persistence logging wiring (no PII)', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs auth/request/response/cancel/reset events without user data', async () => {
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

    await act(async () => {
      api!.signInDemo();
    });
    let requestId = '';
    await act(async () => {
      const created = api!.createRequest({
        patientCode: 'Patient Secret',
        bloodGroup: 'B+',
        unitsNeeded: 1,
        hospital: 'Secret Hospital',
        city: 'Lahore',
        area: 'Johar Town',
        urgency: 'critical',
        requiredBy: new Date(Date.now() + 3600000).toISOString(),
        contactPerson: 'Secret Attendant',
        notes: 'secret note',
      });
      if (created.ok) {
        requestId = created.value;
      }
    });
    const pending = api!.state.responses.find(
      r => r.requestId === requestId && r.status === 'pending',
    );
    expect(pending).toBeDefined();
    await act(async () => {
      api!.respond(requestId, pending!.donorId, true);
    });
    await act(async () => {
      api!.cancelRequest(requestId);
    });
    await act(async () => {
      api!.resetDemo();
    });
    const eventsBeforeSignOut = getLogEntries().map(e => e.event);
    for (const expected of [
      'hydration_started',
      'auth_signed_in',
      'request_created',
      'donor_response_recorded',
      'request_cancelled',
      'demo_reset',
    ]) {
      expect(eventsBeforeSignOut).toContain(expected);
    }
    // RC-004: sign-out clears the buffer so the next person on a
    // shared device cannot read the previous session's diagnostics.
    logger.info('pre_signout_marker');
    await act(async () => {
      api!.signOut();
    });
    await waitFor(
      () => getLogEntries().some(e => e.event === 'storage_saved'),
      'autosave logged',
    );
    const events = getLogEntries().map(e => e.event);
    expect(events).toContain('auth_signed_out');
    expect(events).toContain('storage_saved');
    for (const gone of [
      'pre_signout_marker',
      'hydration_started',
      'auth_signed_in',
      'request_created',
      'donor_response_recorded',
      'request_cancelled',
      'demo_reset',
    ]) {
      expect(events).not.toContain(gone);
    }
    const serialized = JSON.stringify(getLogEntries());
    for (const secret of [
      'Patient Secret',
      'Secret Hospital',
      'Secret Attendant',
      'secret note',
      '0300-',
      'demo@bloodbridge.local',
    ]) {
      expect(serialized).not.toContain(secret);
    }
    act(() => {
      root!.unmount();
    });
  });

  it('tel: failure is logged and shown to the user, phone never logged', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no dialer'));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <PressablePhone phone="0300-1234567" name="Demo Donor" />,
      );
    });
    const node = root!.root.findAll(
      n => n.props?.accessibilityRole === 'button',
    )[0];
    await act(async () => {
      node.props.onPress();
    });
    // RC-003: flush microtasks until the async dial handler lands
    // instead of sleeping a fixed duration.
    for (
      let i = 0;
      i < 50 && !(Linking.openURL as jest.Mock).mock.calls.length;
      i++
    ) {
      await act(async () => {});
    }
    expect(Linking.openURL).toHaveBeenCalledWith('tel:03001234567');
    expect(alertSpy).toHaveBeenCalled();
    const entries = getLogEntries();
    expect(entries.some(e => e.event === 'tel_link_failed')).toBe(true);
    expect(JSON.stringify(entries)).not.toContain('0300');
    act(() => {
      root!.unmount();
    });
  });
});
