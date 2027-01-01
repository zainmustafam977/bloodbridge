/**
 * Dispatch contract (RC-007): actions as callers write them.
 * Time-dependent variants omit `now`; the provider stamps it at
 * dispatch time so the reducer stays pure.
 */
import type { Action } from './reducer';

export type ActionInput = Action extends infer A
  ? A extends unknown
    ? Omit<A, 'now'>
    : never
  : never;
