/**
 * Layering direction (RC-008), enforced by no-restricted-imports:
 *
 *   App.tsx (composition root, unrestricted)
 *     -> screens / components / navigation
 *     -> state (public surface: state/AppContext only for screens
 *        and components; internals stay inside src/state)
 *     -> domain / observability / config / theme (leaves)
 *
 * domain and observability are leaves: no app-layer imports, and
 * domain additionally has no React/React Native/storage imports.
 * state never imports screens/components/navigation.
 * RD-011: every layer glob covers both *.ts and *.tsx — a plain
 * .ts helper in screens/components must not escape the boundary.
 */
const stateInternals = [
  '../state/apiTypes',
  '../state/authActions',
  '../state/checksum',
  '../state/dispatch',
  '../state/guards',
  '../state/ids',
  '../state/persistence',
  '../state/persistenceTypes',
  '../state/fieldValidation',
  '../state/stateValidation',
  '../state/persistedEnvelope',
  '../state/exportFormat',
  '../state/profileActions',
  '../state/reducer',
  '../state/requestActions',
  '../state/selectors',
];

function restrict(groups) {
  return [
    'error',
    {
      patterns: groups.map(([group, message]) => ({ group, message })),
    },
  ];
}

module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      files: ['src/domain/**/*.ts', 'src/domain/**/*.tsx'],
      rules: {
        'no-restricted-imports': restrict([
          [
            [
              '../state/**',
              '../screens/**',
              '../components/**',
              '../navigation/**',
              '../observability/**',
              '../theme',
              '../config',
            ],
            'domain is a leaf layer: it must not import state/screens/components/navigation/observability/theme/config.',
          ],
          [
            ['react', 'react-native', '@react-native-async-storage/async-storage'],
            'domain is pure: no React, React Native, or storage imports.',
          ],
        ]),
      },
    },
    {
      files: ['src/observability/**/*.ts', 'src/observability/**/*.tsx'],
      rules: {
        'no-restricted-imports': restrict([
          [
            [
              '../domain/**',
              '../state/**',
              '../screens/**',
              '../components/**',
              '../navigation/**',
            ],
            'observability is a leaf layer: it must not import domain/state/screens/components/navigation.',
          ],
        ]),
      },
    },
    {
      files: ['src/state/**/*.ts', 'src/state/**/*.tsx'],
      rules: {
        'no-restricted-imports': restrict([
          [
            ['../screens/**', '../components/**', '../navigation/**'],
            'state must not import screens/components/navigation (dependency direction is screens -> state -> domain).',
          ],
        ]),
      },
    },
    {
      files: ['src/state/reducer.ts'],
      rules: {
        'no-restricted-imports': restrict([
          [
            ['../screens/**', '../components/**', '../navigation/**'],
            'state must not import screens/components/navigation.',
          ],
          [
            ['react', 'react-native', '@react-native-async-storage/async-storage'],
            'the reducer is pure: no React, React Native, or storage imports.',
          ],
        ]),
      },
    },
    {
      files: [
        'src/screens/**/*.ts',
        'src/screens/**/*.tsx',
        'src/components/**/*.ts',
        'src/components/**/*.tsx',
      ],
      rules: {
        'no-restricted-imports': restrict([
          [
            stateInternals,
            'screens/components use the public state surface (../state/AppContext) only, not state internals.',
          ],
        ]),
      },
    },
    {
      files: ['src/components/**/*.ts', 'src/components/**/*.tsx'],
      rules: {
        'no-restricted-imports': restrict([
          [
            [...stateInternals, '../screens/**', '../navigation/**'],
            'components must not import screens/navigation or state internals (public surface: ../state/AppContext).',
          ],
        ]),
      },
    },
    {
      files: ['src/navigation/**/*.ts', 'src/navigation/**/*.tsx'],
      rules: {
        'no-restricted-imports': restrict([
          [
            ['../screens/**', '../state/**', '../components/**', '../domain/**'],
            'navigation types must not import screens/state/components/domain.',
          ],
        ]),
      },
    },
    {
      files: ['src/theme.ts', 'src/config.ts'],
      rules: {
        'no-restricted-imports': restrict([
          [
            ['./domain/**', './state/**', './screens/**', './components/**', './navigation/**', './observability/**'],
            'theme/config are leaves: no app-layer imports.',
          ],
        ]),
      },
    },
  ],
};
