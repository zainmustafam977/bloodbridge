/**
 * App state provider (RC-007): owns hydration, persistence wiring
 * (debounced autosave, write queue, load-block/save-suppression),
 * the expiry sweep, and assembly of the stable actions object from
 * the cohesive action factories (authActions, requestActions,
 * profileActions) plus the data actions that need provider refs
 * (signOut/deleteMyData/export/import/undo). Types live in
 * apiTypes.ts, transitions in reducer.ts (pure), guards in
 * guards.ts. Public imports from this module are unchanged.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState as RNAppState } from 'react-native';
import { isExpired } from '../domain/lifecycle';
import { clearLogEntries, errorName, logger } from '../observability/logger';
import {
  MAX_PAYLOAD_CHARS,
  SCHEMA_VERSION,
  STORAGE_KEY,
  buildExport,
  parseExport,
  parsePersistedState,
  serializeState,
} from './persistence';
import {
  ok,
  refuse,
  type ApiResult,
  type AppActions,
  type AppApi,
  type AppStateSlice,
  type PersistenceError,
} from './apiTypes';
import { createAuthActions } from './authActions';
import type { ActionInput } from './dispatch';
import { requireSignedIn } from './guards';
import { createProfileActions } from './profileActions';
import { freshState, reducer, type Action, type AppState } from './reducer';
import { createRequestActions } from './requestActions';

// RD-010: the reducer function itself is no longer re-exported — no
// app code consumed it through this surface (screens use actions/
// selectors); tests import it from './reducer' directly. Types stay
// public because selector/action typing references them.
export { type Action, type AppState, type UserPatch } from './reducer';
// Public read-model/constants screens may use without reaching into
// state internals (RC-008 layering: screens -> AppContext only).
export { selectRankedMatches } from './selectors';
export { MAX_PAYLOAD_CHARS } from './persistence';
export type {
  ApiRefusalReason,
  ApiResult,
  AppActions,
  AppApi,
  AppStateSlice,
  PersistenceError,
} from './apiTypes';

const StateContext = createContext<AppStateSlice | null>(null);
const ActionsContext = createContext<AppActions | null>(null);

/**
 * Narrow-subscription store (RC-011): selector subscribers are
 * notified on slice change but re-render only when their selected
 * value changes (Object.is), instead of on every whole-state change.
 */
interface AppStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => AppStateSlice;
}
const StoreContext = createContext<AppStore | null>(null);

/**
 * RD-004: the error boundary lives outside the provider (App.tsx),
 * but its reset must not bypass the provider's ordered write queue
 * — a queued/in-flight save landing after a direct removeItem
 * would resurrect the personal payload into the fresh demo. The
 * provider registers its queued reset handler here; App calls it
 * when present and only falls back to a direct removal when no
 * provider ever mounted (so no queue exists to race).
 */
export type ErrorBoundaryResetHandler = () => Promise<void>;
export interface ErrorBoundaryResetRef {
  current: ErrorBoundaryResetHandler | null;
}

export function AppProvider({
  children,
  resetHandlerRef,
}: {
  children: React.ReactNode;
  resetHandlerRef?: ErrorBoundaryResetRef;
}) {
  const [state, rawDispatch] = useReducer(reducer, undefined, () =>
    freshState(new Date()),
  );
  const dispatch = useCallback((action: ActionInput) => {
    rawDispatch({ ...action, now: new Date().toISOString() } as Action);
  }, []);
  const [hydrated, setHydrated] = useState(false);
  const [persistenceError, setPersistenceError] =
    useState<PersistenceError | null>(null);
  // Latest state for stable action callbacks (RB-014): assigned during
  // render so an action called after a commit never sees a stale slice.
  const stateRef = useRef(state);
  stateRef.current = state;
  // RB-004 teardown: an in-flight save/delete finishing after unmount
  // must not set state or log into a torn-down tree (worker leak /
  // "cannot log after tests are done" in Jest).
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // BB-007: a failed save is surfaced (banner + log + retry), never
  // swallowed. Only the error name is logged — no user data.
  // True after a refused/failed load: autosave stays blocked so the
  // stored payload is not destroyed until the user explicitly replaces
  // it via the banner action (BB-008 safe refuse).
  const [loadBlocked, setLoadBlocked] = useState(false);
  const loadBlockedRef = useRef(loadBlocked);
  loadBlockedRef.current = loadBlocked;
  // True after delete-my-data: autosave stays off until the next
  // sign-in so the erased storage key is not immediately recreated.
  const [saveSuppressed, setSaveSuppressed] = useState(false);
  const saveSuppressedRef = useRef(saveSuppressed);
  saveSuppressedRef.current = saveSuppressed;
  // RB-006: all storage writes (autosave, sign-out purge, delete
  // removal) run through one queue so they land in issue order — an
  // in-flight personal save can never overwrite the purge/removal
  // that was issued after it.
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const enqueueWrite = useCallback(<T,>(op: () => Promise<T>): Promise<T> => {
    const run = writeQueueRef.current.then(op, op);
    writeQueueRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);
  // Set by signOut: the next autosave flushes immediately instead of
  // waiting out the debounce, so killing the app right after sign-out
  // cannot leave the personal payload on disk (RB-006).
  const purgePendingRef = useRef(false);
  // RC-006: pre-restore snapshot (in-memory only — a persisted second
  // plaintext copy would double exposure; see backup doc). Taken
  // before every successful import so the restore can be rolled back.
  // RD-002: bound to the importing user. If the import itself lands
  // signed-out or as a different user, the snapshot is discarded
  // immediately — otherwise the next sign-in on a shared device
  // could resurrect the importer's full pre-restore state via undo.
  const preRestoreSnapshotRef = useRef<{
    ownerId: string;
    state: AppState;
  } | null>(null);

  const saveNow = useCallback(
    (explicitRecovery = false): Promise<boolean> =>
      enqueueWrite(async (): Promise<boolean> => {
        // A save queued before delete-my-data must not resurrect the
        // erased key; explicit recovery (banner action) still may.
        if (saveSuppressedRef.current && !explicitRecovery) {
          return true;
        }
        try {
          // Persist demo state only. Passwords are never stored anywhere.
          // Serialized at execution time, so a queued save always
          // writes the latest state, never a stale personal snapshot.
          await AsyncStorage.setItem(
            STORAGE_KEY,
            serializeState(stateRef.current),
          );
          if (!mountedRef.current) {
            return true;
          }
          setPersistenceError(prev =>
            prev?.kind === 'save' || explicitRecovery ? null : prev,
          );
          logger.debug('storage_saved');
          return true;
        } catch (error) {
          if (!mountedRef.current) {
            return false;
          }
          logger.error('storage_save_failed', {
            errorName: errorName(error),
          });
          setPersistenceError({
            kind: 'save',
            message:
              'Your latest changes could not be saved on this device. ' +
              'They will be lost if the app closes.',
            actionLabel: 'Retry save',
          });
          return false;
        }
      }),
    [enqueueWrite],
  );

  const retryPersistence = useCallback(async (): Promise<ApiResult> => {
    if (loadBlockedRef.current) {
      // User explicitly chose to replace the refused/unreadable payload
      // with the fresh demo state currently on screen.
      setLoadBlocked(false);
      return (await saveNow(true)) ? ok(undefined) : refuse('storage_failed');
    }
    return (await saveNow()) ? ok(undefined) : refuse('storage_failed');
  }, [saveNow]);

  useEffect(() => {
    let cancelled = false;
    logger.info('hydration_started');
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        if (cancelled) {
          return;
        }
        if (!raw) {
          logger.info('hydration_empty');
          return;
        }
        const result = parsePersistedState(raw);
        if (result.ok) {
          dispatch({ type: 'HYDRATE', state: result.state });
          if (result.migrated) {
            logger.info('hydration_migrated', {
              fromVersion: result.schemaVersion,
              toVersion: SCHEMA_VERSION,
            });
          } else {
            logger.info('hydration_succeeded', {
              schemaVersion: result.schemaVersion,
            });
          }
          return;
        }
        // Safe refuse (BB-008): fresh demo state stays on screen, the
        // stored payload is left untouched, and the banner explains.
        logger.warn('hydration_refused', {
          reason: result.reason,
          issueCount: result.issues.length,
        });
        setLoadBlocked(true);
        setPersistenceError({
          kind: 'load',
          message:
            'Saved demo data could not be loaded, so fresh demo data is ' +
            'shown instead. Nothing new will be saved until you choose ' +
            'to replace the saved copy.',
          actionLabel: 'Use fresh demo data',
        });
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        logger.error('hydration_failed', { errorName: errorName(error) });
        setLoadBlocked(true);
        setPersistenceError({
          kind: 'load',
          message:
            'Saved demo data could not be read, so fresh demo data is ' +
            'shown instead. Nothing new will be saved until you choose ' +
            'to replace the saved copy.',
          actionLabel: 'Use fresh demo data',
        });
      })
      .finally(() => {
        if (!cancelled) {
          setHydrated(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    if (!hydrated || loadBlocked || saveSuppressed) {
      return;
    }
    if (purgePendingRef.current) {
      // RB-006: sign-out purge flushes now, cancelling the debounce.
      purgePendingRef.current = false;
      saveNow();
      return;
    }
    const timer = setTimeout(() => {
      // saveNow handles its own errors (banner + log); never rejects.
      saveNow();
    }, 250);
    return () => clearTimeout(timer);
  }, [state, hydrated, loadBlocked, saveSuppressed, saveNow]);

  // BB-038: expiry is not hydrate-only. Sweep when the app returns to
  // the foreground and once a minute while it stays open, so a request
  // whose needed-by passes mid-session closes (pendings closed, phone
  // hidden) instead of staying acceptable indefinitely.
  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const sweep = () => {
      const now = new Date();
      const expiredCount = stateRef.current.requests.filter(r =>
        isExpired(r, now),
      ).length;
      if (expiredCount > 0) {
        logger.info('requests_expired', { expiredCount });
        dispatch({ type: 'EXPIRE_REQUESTS' }); // wrapper stamps now (RC-007)
      }
    };
    sweep();
    const subscription = RNAppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        sweep();
      }
    });
    const timer = setInterval(sweep, 60000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [hydrated, dispatch]);

  const deleteMyData = useCallback(async (): Promise<ApiResult> => {
    // RC-004: the diagnostics buffer is personal-session data too —
    // clear it as part of erasure (the outcome is logged after).
    clearLogEntries();
    preRestoreSnapshotRef.current = null;
    // Suppress autosave first, then erase: the debounced save must not
    // recreate the key we are about to remove (BB-015).
    setSaveSuppressed(true);
    saveSuppressedRef.current = true;
    setLoadBlocked(false);
    setPersistenceError(null);
    dispatch({ type: 'DELETE_MY_DATA' });
    try {
      // RB-006: removal queues behind any in-flight save so the save
      // cannot land afterwards and resurrect the erased payload.
      await enqueueWrite(() => AsyncStorage.removeItem(STORAGE_KEY));
      if (!mountedRef.current) {
        return ok(undefined);
      }
      logger.info('data_deleted');
      return ok(undefined);
    } catch (error) {
      if (!mountedRef.current) {
        return refuse('storage_failed');
      }
      logger.error('data_delete_failed', { errorName: errorName(error) });
      setPersistenceError({
        kind: 'save',
        message:
          'Your data was cleared from the app, but the saved copy on ' +
          'this device could not be erased. Please try Delete my data ' +
          'again from Settings after signing in.',
        actionLabel: 'Retry save',
      });
      setSaveSuppressed(false);
      saveSuppressedRef.current = false;
      return refuse('storage_failed');
    }
  }, [enqueueWrite, dispatch]);

  // RD-004: error-boundary reset, routed through the same ordered
  // write queue as autosave/delete. Suppress saves first (a queued
  // save then no-ops at execution; an in-flight save finishes
  // before the queued removal lands), discard the undo snapshot,
  // erase via the queue, and clear the logger buffer so the fresh
  // demo starts with no previous-session diagnostics. On removal
  // failure the previous suppression state is restored and the
  // error propagates so the boundary keeps its recovery screen.
  const resetForErrorBoundary = useCallback(async (): Promise<void> => {
    const wasSuppressed = saveSuppressedRef.current;
    preRestoreSnapshotRef.current = null;
    setSaveSuppressed(true);
    saveSuppressedRef.current = true;
    try {
      await enqueueWrite(() => AsyncStorage.removeItem(STORAGE_KEY));
    } catch (error) {
      setSaveSuppressed(wasSuppressed);
      saveSuppressedRef.current = wasSuppressed;
      throw error;
    }
    clearLogEntries();
  }, [enqueueWrite]);

  useEffect(() => {
    if (!resetHandlerRef) {
      return;
    }
    resetHandlerRef.current = resetForErrorBoundary;
    return () => {
      if (resetHandlerRef.current === resetForErrorBoundary) {
        resetHandlerRef.current = null;
      }
    };
  }, [resetHandlerRef, resetForErrorBoundary]);

  // Stable actions (RB-014): every callback reads stateRef, so the
  // actions object identity never changes and action-only consumers
  // (auth screens, notification timer) do not re-render on state change.
  const signOut = useCallback((): ApiResult => {
    // RC-004: clear the previous session's log buffer before logging
    // the sign-out itself, so diagnostics never carry across users
    // on a shared device. RC-006: the pre-restore snapshot is
    // personal data too and is discarded with the session.
    clearLogEntries();
    preRestoreSnapshotRef.current = null;
    logger.info('auth_signed_out');
    // RB-006: flush the purge immediately (see autosave effect). A
    // load-blocked refused payload is also purged on explicit
    // sign-out; after delete-my-data there is nothing to purge.
    if (!saveSuppressedRef.current) {
      purgePendingRef.current = true;
      setLoadBlocked(false);
      setPersistenceError(prev => (prev?.kind === 'load' ? null : prev));
    }
    dispatch({ type: 'SIGN_OUT' });
    return ok(undefined);
  }, [dispatch]);
  const exportData = useCallback((): ApiResult<string> => {
    if (!requireSignedIn(stateRef.current, 'exportData')) {
      return refuse('signed_out');
    }
    const snapshot = stateRef.current;
    const exported = buildExport(snapshot, new Date());
    if (exported.length > MAX_PAYLOAD_CHARS) {
      // RD-006: never hand out an export this app would refuse to
      // restore; refuse explicitly instead.
      logger.warn('data_export_rejected', { reason: 'too_large' });
      return refuse('invalid_state', ['export (too large to restore)']);
    }
    logger.info('data_exported', {
      donors: snapshot.donors.length,
      requests: snapshot.requests.length,
      responses: snapshot.responses.length,
    });
    return ok(exported);
  }, []);
  const importData = useCallback(
    (json: string): ApiResult<{
      checksumVerified: boolean;
      undoAvailable: boolean;
    }> => {
      if (!requireSignedIn(stateRef.current, 'importData')) {
        return refuse('signed_out');
      }
      const result = parseExport(json);
      if (!result.ok) {
        logger.warn('data_import_rejected', {
          reason: result.reason,
          issueCount: result.issues.length,
        });
        return refuse('invalid_input', result.issues);
      }
      // RC-006: snapshot current state (deep copy via the persisted
      // form) before replacing it, so the restore can be rolled back
      // with undoImport — or automatically if applying it throws.
      // RD-002: the retained snapshot is bound to the importer and
      // kept only when the imported state is that same user; a
      // null/different-user import discards it at once. The local
      // rollback copy still covers an apply-throw within this call.
      const importerId = stateRef.current.user?.id;
      const snapshot = parsePersistedState(serializeState(stateRef.current));
      const rollbackState = snapshot.ok ? snapshot.state : null;
      preRestoreSnapshotRef.current =
        rollbackState && importerId && result.state.user?.id === importerId
          ? { ownerId: importerId, state: rollbackState }
          : null;
      try {
        // Explicit user restore: replace whole state via HYDRATE (which
        // re-runs expiry sweep + current-user donor sync), and clear any
        // load-block/save suppression so the restored state persists.
        setLoadBlocked(false);
        setSaveSuppressed(false);
        setPersistenceError(null);
        dispatch({ type: 'HYDRATE', state: result.state });
      } catch (error) {
        logger.error('data_import_failed', {
          errorName: errorName(error),
        });
        if (rollbackState) {
          dispatch({ type: 'HYDRATE', state: rollbackState });
          preRestoreSnapshotRef.current = null;
        }
        return refuse('invalid_state', ['restore (rolled back)']);
      }
      logger.info('data_imported', {
        donors: result.state.donors.length,
        requests: result.state.requests.length,
        responses: result.state.responses.length,
        checksum: result.checksum,
      });
      // RD-006: undo availability is explicit — false when no
      // snapshot could be kept (over cap / invalid current state)
      // or it was discarded for an identity-switching import
      // (RD-002), so the UI never promises an undo that cannot run.
      return ok({
        checksumVerified: result.checksum === 'verified',
        undoAvailable: preRestoreSnapshotRef.current !== null,
      });
    },
    [dispatch],
  );
  const undoImport = useCallback((): ApiResult => {
    if (!requireSignedIn(stateRef.current, 'undoImport')) {
      return refuse('signed_out');
    }
    const snapshot = preRestoreSnapshotRef.current;
    // RD-002 defence in depth: even if a snapshot somehow survives
    // an identity change, only its owner may claim it; a mismatch
    // discards it and refuses exactly as if none existed.
    if (!snapshot || snapshot.ownerId !== stateRef.current.user?.id) {
      preRestoreSnapshotRef.current = null;
      return refuse('not_found');
    }
    preRestoreSnapshotRef.current = null;
    dispatch({ type: 'HYDRATE', state: snapshot.state });
    logger.info('data_import_undone');
    return ok(undefined);
  }, [dispatch]);

  // Stable actions (RB-014): factories receive the stable dispatch
  // and a state getter, so the assembled object identity never
  // changes and action-only consumers do not re-render on state
  // change. Created once; dispatch/getState are stable by ref.
  const factoryActions = useMemo(
    () => ({
      ...createAuthActions({
        dispatch,
        onSignIn: () => setSaveSuppressed(false),
      }),
      ...createRequestActions({
        dispatch,
        getState: () => stateRef.current,
      }),
      ...createProfileActions({
        dispatch,
        getState: () => stateRef.current,
      }),
    }),
    [dispatch],
  );

  const actions = useMemo<AppActions>(
    () => ({
      retryPersistence,
      signOut,
      deleteMyData,
      exportData,
      importData,
      undoImport,
      ...factoryActions,
    }),
    [
      retryPersistence,
      signOut,
      deleteMyData,
      exportData,
      importData,
      undoImport,
      factoryActions,
    ],
  );
  const stateSlice = useMemo<AppStateSlice>(
    () => ({ state, hydrated, persistenceError }),
    [state, hydrated, persistenceError],
  );

  // RC-011 store: snapshot ref mirrors the latest slice; listeners
  // are notified after commit, and useAppSelector's cached
  // Object.is check decides whether a subscriber actually re-renders.
  const snapshotRef = useRef(stateSlice);
  snapshotRef.current = stateSlice;
  const listenersRef = useRef(new Set<() => void>());
  useEffect(() => {
    listenersRef.current.forEach(listener => listener());
  }, [stateSlice]);
  const store = useMemo<AppStore>(
    () => ({
      subscribe: listener => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
      getSnapshot: () => snapshotRef.current,
    }),
    [],
  );

  return (
    <ActionsContext.Provider value={actions}>
      <StateContext.Provider value={stateSlice}>
        <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
      </StateContext.Provider>
    </ActionsContext.Provider>
  );
}

/** State slice only — re-renders when state changes (RB-014). */
export function useAppState(): AppStateSlice {
  const ctx = useContext(StateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppProvider');
  }
  return ctx;
}

/** Stable actions only — does not re-render on state change (RB-014). */
export function useAppActions(): AppActions {
  const ctx = useContext(ActionsContext);
  if (!ctx) {
    throw new Error('useAppActions must be used inside AppProvider');
  }
  return ctx;
}

export function useApp(): AppApi {
  const stateSlice = useAppState();
  const actions = useAppActions();
  return useMemo(() => ({ ...stateSlice, ...actions }), [stateSlice, actions]);
}

/**
 * Narrow subscription (RC-011): re-renders only when the selected
 * value changes (Object.is). Select a state slice or primitive
 * (e.g. `s => s.state.user`, `s => s.state.notifications`); the
 * reducer preserves untouched slice identity, so unrelated updates
 * do not re-render the subscriber. Derived arrays/objects should be
 * memoised by the caller or selected as their source slices.
 */
export function useAppSelector<T>(selector: (slice: AppStateSlice) => T): T {
  const store = useContext(StoreContext);
  if (!store) {
    throw new Error('useAppSelector must be used inside AppProvider');
  }
  const cacheRef = useRef<{
    slice: AppStateSlice;
    selector: (slice: AppStateSlice) => T;
    value: T;
  } | null>(null);
  const getSnapshot = useCallback((): T => {
    const slice = store.getSnapshot();
    const cache = cacheRef.current;
    if (cache && cache.slice === slice && cache.selector === selector) {
      return cache.value;
    }
    const value = selector(slice);
    if (cache && Object.is(cache.value, value)) {
      cacheRef.current = { slice, selector, value: cache.value };
      return cache.value;
    }
    cacheRef.current = { slice, selector, value };
    return value;
  }, [store, selector]);
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}
