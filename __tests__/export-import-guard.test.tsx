jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';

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

describe('RC-001 export/import require a signed-in user', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('signed-out exportData refuses and signed-out importData cannot restore a session', async () => {
    const { api, unmount } = await mountApi();
    expect(api().state.user).toBeNull();

    let exported: ReturnType<AppApi['exportData']> | undefined;
    await act(async () => {
      exported = api().exportData();
    });
    expect(exported).toEqual({ ok: false, reason: 'signed_out' });

    // Capture a genuine export while signed in, then sign out: the
    // signed-out import of that very payload must not resurrect it.
    await act(async () => {
      api().signInDemo();
    });
    let payload = '';
    await act(async () => {
      const result = api().exportData();
      expect(result.ok).toBe(true);
      if (result.ok) {
        payload = result.value;
      }
    });
    expect(payload).toContain('"app": "BloodBridge"');

    await act(async () => {
      api().signOut();
    });
    expect(api().state.user).toBeNull();
    const before = api().state;

    let imported: ReturnType<AppApi['importData']> | undefined;
    await act(async () => {
      imported = api().importData(payload);
    });
    expect(imported).toEqual({ ok: false, reason: 'signed_out' });
    expect(api().state).toBe(before);
    expect(api().state.user).toBeNull();
    unmount();
  });

  it('signed-in export then import round-trips through the API', async () => {
    const { api, unmount } = await mountApi();
    await act(async () => {
      api().signInDemo();
    });
    let payload = '';
    await act(async () => {
      const result = api().exportData();
      if (result.ok) {
        payload = result.value;
      }
    });
    let imported: ReturnType<AppApi['importData']> | undefined;
    await act(async () => {
      imported = api().importData(payload);
    });
    expect(imported).toEqual({
      ok: true,
      value: { checksumVerified: true, undoAvailable: true },
    });
    expect(api().state.user?.id).toBe('demo-user');
    unmount();
  });
});

describe('RC-006 pre-restore snapshot and rollback', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('undoImport rolls back to the pre-restore snapshot, once', async () => {
    const { api, unmount } = await mountApi();
    await act(async () => {
      api().signInDemo();
    });
    // No snapshot yet: refusal, not a silent no-op.
    let undo: ReturnType<AppApi['undoImport']> | undefined;
    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: false, reason: 'not_found' });

    await act(async () => {
      api().updateUser({ name: 'Before Restore' });
    });
    let payload = '';
    await act(async () => {
      const result = api().exportData();
      if (result.ok) {
        payload = result.value;
      }
    });
    await act(async () => {
      api().updateUser({ name: 'After Export' });
    });
    expect(api().state.user?.name).toBe('After Export');

    let imported: ReturnType<AppApi['importData']> | undefined;
    await act(async () => {
      imported = api().importData(payload);
    });
    expect(imported).toEqual({
      ok: true,
      value: { checksumVerified: true, undoAvailable: true },
    });
    expect(api().state.user?.name).toBe('Before Restore');

    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: true, value: undefined });
    expect(api().state.user?.name).toBe('After Export');

    // Snapshot is single-use.
    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: false, reason: 'not_found' });
    unmount();
  });

  it('sign-out discards the pre-restore snapshot', async () => {
    const { api, unmount } = await mountApi();
    await act(async () => {
      api().signInDemo();
    });
    let payload = '';
    await act(async () => {
      const result = api().exportData();
      if (result.ok) {
        payload = result.value;
      }
    });
    await act(async () => {
      api().importData(payload);
    });
    await act(async () => {
      api().signOut();
      api().signInDemo();
    });
    let undo: ReturnType<AppApi['undoImport']> | undefined;
    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: false, reason: 'not_found' });
    unmount();
  });
});

describe('RD-002 undo snapshot bound to importing user', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  // Export while signed in as demo-user with a marker name, then
  // rewrite the payload identity (legacy no-checksum path) so the
  // import lands as signed-out / a different user.
  async function importAs(
    api: () => AppApi,
    mutate: (parsed: any) => void,
  ): Promise<void> {
    await act(async () => {
      api().signInDemo();
      api().updateUser({ name: 'Importer Marker' });
    });
    let payload = '';
    await act(async () => {
      const result = api().exportData();
      if (result.ok) {
        payload = result.value;
      }
    });
    const parsed = JSON.parse(payload);
    delete parsed.checksum;
    parsed.state.donors = parsed.state.donors.map((d: any) => {
      const rest = { ...d };
      delete rest.isCurrentUser;
      return rest;
    });
    mutate(parsed);
    let imported: ReturnType<AppApi['importData']> | undefined;
    await act(async () => {
      imported = api().importData(JSON.stringify(parsed));
    });
    expect(imported?.ok).toBe(true);
  }

  it('null-user import discards snapshot; next sign-in cannot resurrect it', async () => {
    const { api, unmount } = await mountApi();
    await importAs(api, parsed => {
      parsed.state.user = null;
    });
    expect(api().state.user).toBeNull();
    await act(async () => {
      api().signInDemo();
    });
    let undo: ReturnType<AppApi['undoImport']> | undefined;
    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: false, reason: 'not_found' });
    expect(api().state.user?.name).not.toBe('Importer Marker');
    unmount();
  });

  it('different-user import discards snapshot for both users', async () => {
    const { api, unmount } = await mountApi();
    await importAs(api, parsed => {
      parsed.state.user = {
        ...parsed.state.user,
        id: 'other-user',
        name: 'Other User',
      };
    });
    expect(api().state.user?.id).toBe('other-user');
    let undo: ReturnType<AppApi['undoImport']> | undefined;
    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: false, reason: 'not_found' });
    expect(api().state.user?.name).toBe('Other User');
    await act(async () => {
      api().signOut();
      api().signInDemo();
    });
    await act(async () => {
      undo = api().undoImport();
    });
    expect(undo).toEqual({ ok: false, reason: 'not_found' });
    expect(api().state.user?.name).not.toBe('Importer Marker');
    unmount();
  });
});
