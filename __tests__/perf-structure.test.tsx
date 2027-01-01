import { DonorRow, RequestCard } from '../src/components/cards';

/**
 * BB-035: list rows must be memoised so whole-state context updates do not
 * re-render every row. React.memo components carry the react.memo type tag.
 */
describe('BB-035 memoised list rows', () => {
  it('DonorRow is a React.memo component', () => {
    expect((DonorRow as unknown as { $$typeof: symbol }).$$typeof).toBe(
      Symbol.for('react.memo'),
    );
  });

  it('RequestCard is a React.memo component', () => {
    expect((RequestCard as unknown as { $$typeof: symbol }).$$typeof).toBe(
      Symbol.for('react.memo'),
    );
  });
});
