import { DEMO_MODE, DEMO_MODE_LABEL } from '../src/config';

describe('BB-017 explicit DEMO_MODE flag', () => {
  it('semester build is explicitly in demo mode with a visible label', () => {
    expect(DEMO_MODE).toBe(true);
    expect(DEMO_MODE_LABEL).toMatch(/demo mode/i);
    expect(DEMO_MODE_LABEL).toMatch(/simulated|fictional/i);
  });
});
