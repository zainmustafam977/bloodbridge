import {
  LOG_BUFFER_CAPACITY,
  clearLogEntries,
  formatDiagnostics,
  getLogEntries,
  getLogMetrics,
  getSessionId,
  logger,
} from '../src/observability/logger';

describe('RB-010 observability buffer', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('stamps every entry with the session correlation ID and a sequence', () => {
    logger.info('hydration_started');
    logger.warn('hydration_refused', { reason: 'invalid_shape' });
    const entries = getLogEntries();
    expect(getSessionId()).toMatch(/^s-/);
    expect(entries.map(e => e.sessionId)).toEqual([
      getSessionId(),
      getSessionId(),
    ]);
    expect(entries[1].seq).toBe(entries[0].seq + 1);
  });

  it('errors survive a debug flood; oldest non-errors evict first', () => {
    logger.error('storage_save_failed', { errorName: 'Error' });
    for (let i = 0; i < LOG_BUFFER_CAPACITY + 50; i += 1) {
      logger.debug('tick', { seq: i });
    }
    const entries = getLogEntries();
    expect(entries).toHaveLength(LOG_BUFFER_CAPACITY);
    expect(entries.some(e => e.event === 'storage_save_failed')).toBe(true);
    // The retained debug entries are the most recent ones.
    const ticks = entries.filter(e => e.event === 'tick');
    expect(ticks[ticks.length - 1].fields.seq).toBe(LOG_BUFFER_CAPACITY + 49);
  });

  it('all-error buffer still caps at capacity, evicting oldest errors', () => {
    for (let i = 0; i < LOG_BUFFER_CAPACITY + 10; i += 1) {
      logger.error('boom', { seq: i });
    }
    const entries = getLogEntries();
    expect(entries).toHaveLength(LOG_BUFFER_CAPACITY);
    expect(entries[0].fields.seq).toBe(10);
  });

  it('formatDiagnostics carries session ID and retained events', () => {
    logger.info('hydration_succeeded', { schemaVersion: 1 });
    logger.error('storage_save_failed', { errorName: 'Error' });
    const text = formatDiagnostics();
    expect(text).toContain(`session: ${getSessionId()}`);
    expect(text).toContain('hydration_succeeded');
    expect(text).toContain('storage_save_failed');
  });
  it('RC-028 metrics count events by level and name, surviving eviction', () => {
    logger.info('hydration_succeeded');
    logger.info('request_created');
    logger.info('request_created');
    logger.warn('hydration_refused', { reason: 'invalid_shape' });
    logger.error('storage_save_failed', { errorName: 'Error' });
    // Flood past capacity: buffer evicts, counters must not.
    for (let i = 0; i < LOG_BUFFER_CAPACITY + 20; i += 1) {
      logger.debug('tick', { seq: i });
    }
    const metrics = getLogMetrics();
    expect(metrics.sessionId).toBe(getSessionId());
    expect(metrics.totalEvents).toBe(LOG_BUFFER_CAPACITY + 25);
    expect(metrics.byLevel).toEqual({
      debug: LOG_BUFFER_CAPACITY + 20,
      info: 3,
      warn: 1,
      error: 1,
    });
    expect(metrics.byEvent.request_created).toBe(2);
    expect(metrics.byEvent.storage_save_failed).toBe(1);
    expect(metrics.bufferedEntries).toBe(LOG_BUFFER_CAPACITY);
    expect(metrics.bufferCapacity).toBe(LOG_BUFFER_CAPACITY);
    expect(metrics.evictedEntries).toBe(25);
  });

  it('RC-028 metrics carry counts only and reset with the buffer', () => {
    logger.info('request_created', { notifiedCount: 10 });
    logger.error('storage_save_failed', { errorName: 'Error' });
    const text = formatDiagnostics();
    expect(text).toContain('metrics:');
    expect(text).toContain('total=2');
    expect(text).toContain('errors=1');
    expect(text).toContain('request_created=1');
    // Sign-out/delete isolation: counters clear with the buffer, so a
    // shared device cannot read the previous session's activity counts.
    clearLogEntries();
    const metrics = getLogMetrics();
    expect(metrics.totalEvents).toBe(0);
    expect(metrics.byEvent).toEqual({});
    expect(metrics.evictedEntries).toBe(0);
  });
});

describe('RD-005 clear rotates session and resets sequence', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('post-clear entries start a new session at seq 1', () => {
    logger.info('before_clear');
    logger.info('before_clear_again');
    const oldSession = getSessionId();
    expect(getLogEntries()[1].seq).toBe(2);

    clearLogEntries();
    expect(getSessionId()).not.toBe(oldSession);
    expect(getLogMetrics().sessionId).toBe(getSessionId());

    logger.info('after_clear');
    const [entry] = getLogEntries();
    expect(entry.seq).toBe(1);
    expect(entry.sessionId).toBe(getSessionId());
    expect(formatDiagnostics()).toContain(`session: ${getSessionId()}`);
    expect(formatDiagnostics()).not.toContain(oldSession);

    // Repeated clears keep rotating, even within the same millisecond.
    const second = getSessionId();
    clearLogEntries();
    expect(getSessionId()).not.toBe(second);
    logger.info('third_session');
    expect(getLogEntries()[0].seq).toBe(1);
  });
});
