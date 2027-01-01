/**
 * Id generation for action creators (RC-007): impure by nature
 * (wall clock + counter), so it lives outside the pure reducer.
 * Only the provider's action creators mint request/response ids;
 * notification/donation ids are derived deterministically inside
 * the reducer from state + injected `now`.
 */
let idSeq = 0;
export function newId(prefix: string): string {
  idSeq += 1;
  return `${prefix}-${Date.now()}-${idSeq}`;
}
