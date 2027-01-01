/**
 * Central logger (BB-010): the only logging entry point in the app.
 *
 * - Dev builds mirror entries to the console; release builds stay silent
 *   on the console (no crash-reporting backend exists in this demo).
 * - Every entry also lands in a capped in-memory ring buffer so recent
 *   lifecycle/persistence events can be inspected during a viva/debug
 *   session via getLogEntries().
 * - Buffer persistence decision (RC-028): the buffer and the local
 *   counters below are deliberately VOLATILE (in-memory only, never
 *   written to AsyncStorage/disk). Reasons: sign-out/delete isolation
 *   (a persisted buffer would carry one user's activity into the next
 *   session on a shared device), plaintext-storage exposure (persisted
 *   diagnostics would sit in the same unencrypted sandbox), and demo
 *   scope (no crash/alerting backend exists to receive them). Cost,
 *   stated honestly: process death loses the buffer; logcat/Metro
 *   output is the durable evidence (RUNBOOK §4/§5). Production
 *   requirement: crash reporting + metrics with PII controls and an
 *   encrypted, retention-bound on-device buffer if offline capture is
 *   needed — none of that is claimed here. There is no alerting:
 *   the Diagnostics surface in Settings is the only metrics consumer.
 * - PII scrubbing is defence-in-depth, NOT a PII-safe guarantee
 *   (RB-012/RB-005/RC-004): fields whose key looks personal (phone,
 *   email, name, patient, contact, notes, password, token, donor,
 *   cnic, city, otp, ...) are dropped, and so is any field whose KEY
 *   itself is data (a phone/email/name used as a key is not an
 *   identifier-shaped token); string values survive only as enum-like
 *   single tokens (free text, names with spaces, emails and phone
 *   formats incl. dotted/parenthesised are redacted whole); numeric
 *   values of phone length are redacted; the event string must be a
 *   snake_case token or it is replaced. Residual: a single-word name
 *   under an innocuous key is indistinguishable from an enum token,
 *   so callers must still only pass event names, counts, statuses
 *   and error names — never user-entered text.
 */

declare const __DEV__: boolean | undefined;

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogFields = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  event: string;
  fields: Record<string, string | number | boolean | null>;
  /** Correlation ID for this app session (RB-010): same on every entry. */
  sessionId: string;
  /** Monotonic per-session sequence, so ordering survives eviction. */
  seq: number;
}

/**
 * One correlation ID per logging session (RB-010, rotated RD-005).
 * It identifies a session in a diagnostics dump, never a person:
 * random, not derived from user data, and not persisted across
 * launches. clearLogEntries() (sign-out/delete/error-boundary
 * reset) rotates it and resets the sequence, so post-clear entries
 * cannot be correlated with, or ordered against, the previous
 * user's session on a shared device. The generation counter keeps
 * rotation unique even within the same millisecond.
 */
let sessionGeneration = 0;
function newSessionId(): string {
  sessionGeneration += 1;
  return `s-${Date.now().toString(36)}-${Math.floor(
    Math.random() * 0xffffffff,
  ).toString(36)}-${sessionGeneration.toString(36)}`;
}
let sessionId = newSessionId();
let seqCounter = 0;

export function getSessionId(): string {
  return sessionId;
}

export const LOG_BUFFER_CAPACITY = 100;

const PII_KEY_PATTERN =
  /(phone|mobile|email|name|patient|contact|note|password|passwd|token|secret|address|hospital|blood|donor|requester|person|user|owner|attendant|cnic|passport|iban|account|card|cvv|otp|pin|city|area|location|geo|lat|lng|longitude|latitude|dob|birth)/i;
const EMAIL_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
// Long digit runs (optional +, spaces, dashes, dots, parens) = phone-like.
const PHONE_PATTERN = /\+?\d[\d\s.\-()]{6,}\d/g;
// String field values the app legitimately logs are enum-like tokens
// (method, urgency, action, reason, errorName). Anything else — free
// text, names, emails, phone numbers — is redacted whole (RB-005).
const SAFE_TOKEN_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const SAFE_EVENT_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;
// RC-004: legitimate field keys are code identifiers (action, method,
// notifiedCount, errorName). Anything else — digits, spaces, '@', '+',
// dashes — means the key itself is data (phone/email/name/CNIC used
// as a key) and the whole field is dropped, key included.
const SAFE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

const buffer: LogEntry[] = [];

/**
 * Local counters/metrics (RC-028): counts only — event names and
 * levels, never field values — so the Diagnostics surface can show
 * "how much happened" even after ring-buffer eviction. Distinct event
 * names are capped so a buggy caller cannot grow this map unbounded;
 * overflow folds into `other_events`. Counters reset together with
 * the buffer in clearLogEntries() (sign-out/delete isolation: activity
 * counts are session data too).
 */
export const MAX_TRACKED_EVENT_NAMES = 64;

export interface LogMetrics {
  sessionId: string;
  /** Events written since the last clear (buffer eviction does not reduce this). */
  totalEvents: number;
  byLevel: Record<LogLevel, number>;
  byEvent: Record<string, number>;
  bufferedEntries: number;
  bufferCapacity: number;
  evictedEntries: number;
}

let totalEvents = 0;
let evictedEntries = 0;
const byLevel: Record<LogLevel, number> = {
  debug: 0,
  info: 0,
  warn: 0,
  error: 0,
};
const byEvent = new Map<string, number>();

export function getLogMetrics(): LogMetrics {
  return {
    sessionId,
    totalEvents,
    byLevel: { ...byLevel },
    byEvent: Object.fromEntries(byEvent),
    bufferedEntries: buffer.length,
    bufferCapacity: LOG_BUFFER_CAPACITY,
    evictedEntries,
  };
}

function sanitizeValue(
  value: string | number | boolean | null | undefined,
): string | number | boolean | null | undefined {
  if (typeof value === 'number') {
    // Phone-length integers (RB-005); counts/versions stay far below.
    return Number.isInteger(value) && Math.abs(value) >= 1000000
      ? '[redacted]'
      : value;
  }
  if (typeof value !== 'string') {
    return value;
  }
  if (!SAFE_TOKEN_PATTERN.test(value)) {
    return '[redacted]';
  }
  return value
    .replace(EMAIL_PATTERN, '[redacted]')
    .replace(PHONE_PATTERN, '[redacted]')
    .slice(0, 120);
}

/** Event names are snake_case tokens; anything else may embed PII. */
function sanitizeEvent(event: string): string {
  return SAFE_EVENT_PATTERN.test(event) ? event : 'invalid_event';
}

function sanitizeFields(fields: LogFields | undefined): LogEntry['fields'] {
  const clean: LogEntry['fields'] = {};
  if (!fields) {
    return clean;
  }
  for (const [key, value] of Object.entries(fields)) {
    // errorName is an exception name (e.g. "TypeError"), not personal data.
    if (
      !SAFE_KEY_PATTERN.test(key) ||
      (key !== 'errorName' && PII_KEY_PATTERN.test(key)) ||
      value === undefined
    ) {
      continue;
    }
    const sanitized = sanitizeValue(value);
    if (sanitized !== undefined) {
      clean[key] = sanitized;
    }
  }
  return clean;
}

function isDev(): boolean {
  return typeof __DEV__ !== 'undefined' && !!__DEV__;
}

function write(level: LogLevel, event: string, fields?: LogFields): void {
  seqCounter += 1;
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    event: sanitizeEvent(event),
    fields: sanitizeFields(fields),
    sessionId,
    seq: seqCounter,
  };
  buffer.push(entry);
  totalEvents += 1;
  byLevel[level] += 1;
  const eventKey =
    byEvent.has(entry.event) || byEvent.size < MAX_TRACKED_EVENT_NAMES
      ? entry.event
      : 'other_events';
  byEvent.set(eventKey, (byEvent.get(eventKey) ?? 0) + 1);
  // Retention (RB-010): errors are the entries a diagnosis needs, so a
  // flood of debug/info must not evict them. Evict oldest non-error
  // first; only when the buffer is all errors does the oldest error go.
  while (buffer.length > LOG_BUFFER_CAPACITY) {
    const evictIndex = buffer.findIndex(e => e.level !== 'error');
    buffer.splice(evictIndex === -1 ? 0 : evictIndex, 1);
    evictedEntries += 1;
  }
  if (isDev()) {
    const line = `[BloodBridge] ${entry.event}`;
    if (level === 'error') {
      console.error(line, entry.fields);
    } else if (level === 'warn') {
      console.warn(line, entry.fields);
    } else {
      console.info(line, entry.fields);
    }
  }
}

/** Error name only — messages/stacks can embed user data, so never log them. */
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}

export const logger = {
  debug: (event: string, fields?: LogFields) => write('debug', event, fields),
  info: (event: string, fields?: LogFields) => write('info', event, fields),
  warn: (event: string, fields?: LogFields) => write('warn', event, fields),
  error: (event: string, fields?: LogFields) => write('error', event, fields),
};

/** Snapshot of the ring buffer, oldest first. */
export function getLogEntries(): LogEntry[] {
  return [...buffer];
}

export function clearLogEntries(): void {
  buffer.length = 0;
  // RD-005: a clear is a session boundary (sign-out/delete/reset).
  sessionId = newSessionId();
  seqCounter = 0;
  totalEvents = 0;
  evictedEntries = 0;
  byLevel.debug = 0;
  byLevel.info = 0;
  byLevel.warn = 0;
  byLevel.error = 0;
  byEvent.clear();
}

/**
 * Plain-text diagnostics dump for the Settings share sheet (RB-010):
 * session correlation ID plus the retained buffer. Fields were already
 * scrubbed at write time; this adds no new data.
 */
export function formatDiagnostics(): string {
  const metrics = getLogMetrics();
  const topEvents = Object.entries(metrics.byEvent)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([event, count]) => `${event}=${count}`)
    .join(' ');
  const lines = [
    'BloodBridge diagnostics (demo)',
    `session: ${sessionId}`,
    `entries: ${buffer.length}/${LOG_BUFFER_CAPACITY}`,
    `metrics: total=${metrics.totalEvents} ` +
      `debug=${metrics.byLevel.debug} info=${metrics.byLevel.info} ` +
      `warn=${metrics.byLevel.warn} errors=${metrics.byLevel.error} ` +
      `evicted=${metrics.evictedEntries}`,
    `top events: ${topEvents || 'none'}`,
    '',
    ...buffer.map(
      e =>
        `#${e.seq} ${e.timestamp} ${e.level.toUpperCase()} ${e.event} ` +
        JSON.stringify(e.fields),
    ),
  ];
  return lines.join('\n');
}
