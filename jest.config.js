module.exports = {
  preset: '@react-native/jest-preset',
  // RD-001: cold-cache parallel runs flaked at Jest's 5 s default —
  // the first/heaviest screen render in a worker also pays cold
  // Babel transform of the RN/screen graph while sibling workers
  // contend for CPU (reproduced 307/308 cold, screens.test.tsx;
  // the same tests pass warm/alone, so this is transform+contention,
  // not a hung assertion; hydration waits are already
  // condition-based). 15 s stays a hard bound that still fails a
  // genuinely hung test, and capping workers at 2 removes the
  // oversubscription on low-core machines/CI. Warm suite is ~6 s,
  // so the worker cap costs little.
  testTimeout: 15000,
  maxWorkers: 2,
  // RB-025: coverage scope includes screens/components/state/domain —
  // previously the default only counted files tests happened to import,
  // so untested screens were invisible rather than reported at 0%.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'App.tsx',
    '!src/**/*.d.ts',
  ],
};
