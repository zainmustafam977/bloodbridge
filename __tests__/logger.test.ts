import {
  LOG_BUFFER_CAPACITY,
  clearLogEntries,
  getLogEntries,
  logger,
} from '../src/observability/logger';

describe('BB-010 central logger', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    (globalThis as any).__DEV__ = true;
  });

  it('records structured entries in the ring buffer', () => {
    logger.info('hydration_succeeded', { schemaVersion: 1 });
    const entries = getLogEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].level).toBe('info');
    expect(entries[0].event).toBe('hydration_succeeded');
    expect(entries[0].fields).toEqual({ schemaVersion: 1 });
    expect(Number.isNaN(Date.parse(entries[0].timestamp))).toBe(false);
  });

  it('caps the ring buffer and evicts oldest first', () => {
    for (let i = 0; i < LOG_BUFFER_CAPACITY + 25; i += 1) {
      logger.debug('tick', { seq: i });
    }
    const entries = getLogEntries();
    expect(entries).toHaveLength(LOG_BUFFER_CAPACITY);
    expect(entries[0].fields.seq).toBe(25);
    expect(entries[entries.length - 1].fields.seq).toBe(
      LOG_BUFFER_CAPACITY + 24,
    );
  });

  it('mirrors to console in dev, stays off console when not dev', () => {
    (globalThis as any).__DEV__ = true;
    logger.warn('storage_save_failed', { errorName: 'Error' });
    expect(console.warn).toHaveBeenCalled();
    expect((console.warn as jest.Mock).mock.calls[0][0]).toContain(
      'storage_save_failed',
    );

    (console.warn as jest.Mock).mockClear();
    (globalThis as any).__DEV__ = false;
    logger.warn('storage_save_failed', { errorName: 'Error' });
    expect(console.warn).not.toHaveBeenCalled();
    // Ring buffer still records in release.
    expect(getLogEntries()).toHaveLength(2);
  });

  it('drops PII fields by key and keeps safe fields', () => {
    logger.info('request_created', {
      urgency: 'critical',
      notifiedCount: 5,
      errorName: 'TypeError',
      phone: '0300-1234567',
      email: 'someone@example.com',
      name: 'Real Person',
      patientCode: 'Patient Z',
      contactPerson: 'Attendant',
      notes: 'private note',
      password: 'hunter2',
      bloodGroup: 'B+',
    } as any);
    const [entry] = getLogEntries();
    expect(entry.fields).toEqual({
      urgency: 'critical',
      notifiedCount: 5,
      errorName: 'TypeError',
    });
    expect(JSON.stringify(entry)).not.toContain('0300-1234567');
    expect(JSON.stringify(entry)).not.toContain('someone@example.com');
  });

  it('scrubs phone/email patterns inside string values', () => {
    logger.error('tel_link_failed', {
      detail: 'call 0300-1234567 or mail someone@example.com',
    });
    const [entry] = getLogEntries();
    expect(JSON.stringify(entry)).not.toContain('0300-1234567');
    expect(JSON.stringify(entry)).not.toContain('someone@example.com');
    expect(entry.fields.detail).toContain('[redacted]');
  });

  it('RB-005: dotted/parenthesised phone formats are scrubbed', () => {
    logger.info('probe', {
      detail: '0300.123.4567',
      other: '(0300) 1234567',
      intl: '+92.300.1234567',
    } as any);
    const [entry] = getLogEntries();
    const serialized = JSON.stringify(entry);
    expect(serialized).not.toContain('0300');
    expect(serialized).not.toContain('1234567');
    expect(serialized).not.toContain('123.4567');
  });

  it('RB-005: free-text names under innocuous keys are redacted', () => {
    logger.info('probe', {
      detail: 'Amina Tariq',
      context: 'Patient Secret at Secret Hospital',
      method: 'demo',
      urgency: 'critical',
    } as any);
    const [entry] = getLogEntries();
    const serialized = JSON.stringify(entry);
    expect(serialized).not.toContain('Amina');
    expect(serialized).not.toContain('Secret');
    // Enum-like single tokens the app actually logs survive.
    expect(entry.fields.method).toBe('demo');
    expect(entry.fields.urgency).toBe('critical');
  });

  it('RB-005: numeric phone-sized values are redacted, counts survive', () => {
    logger.info('probe', {
      detail: 3001234567,
      notifiedCount: 5,
      cooldownDays: 90,
      schemaVersion: 1,
    } as any);
    const [entry] = getLogEntries();
    expect(JSON.stringify(entry)).not.toContain('3001234567');
    expect(entry.fields.notifiedCount).toBe(5);
    expect(entry.fields.cooldownDays).toBe(90);
    expect(entry.fields.schemaVersion).toBe(1);
  });

  it('RB-005: PII in the event string itself never lands', () => {
    logger.info('call 0300-1234567 for Amina Tariq');
    logger.info('someone@example.com');
    const entries = getLogEntries();
    const serialized = JSON.stringify(entries);
    expect(serialized).not.toContain('0300');
    expect(serialized).not.toContain('Amina');
    expect(serialized).not.toContain('someone@example.com');
    expect(entries.every(e => /^[a-z][a-z0-9_]*$/.test(e.event))).toBe(true);
  });

  it('RB-005: personal keys beyond the original list are dropped', () => {
    logger.info('probe', {
      donor: 'x',
      cnic: '35202-1234567-1',
      city: 'Lahore',
      otp: '123456',
      action: 'createRequest',
    } as any);
    const [entry] = getLogEntries();
    expect(entry.fields).toEqual({ action: 'createRequest' });
  });
});

describe('RC-004 PII-as-key scrubbing', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('drops fields whose KEY is personal data, keeps safe keys', () => {
    logger.info('probe', {
      '0300-1234567': 1,
      'someone@example.com': 2,
      'Amina Tariq': 3,
      '35202-1234567-1': 4,
      '+923001234567': 5,
      safeCount: 6,
      errorName: 'TypeError',
    } as any);
    const [entry] = getLogEntries();
    expect(entry.fields).toEqual({ safeCount: 6, errorName: 'TypeError' });
    const serialized = JSON.stringify(entry);
    for (const secret of [
      '0300-1234567',
      'someone@example.com',
      'Amina',
      '35202',
      '923001234567',
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });
});
