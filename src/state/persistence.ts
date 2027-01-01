/**
 * Persisted-state public surface (BB-008; split RD-010).
 *
 * Implementation lives in cohesive modules — persistenceTypes
 * (key/versions/caps/shape), fieldValidation (req* field helpers),
 * stateValidation (whole-state shape+semantic checks),
 * persistedEnvelope (serialize/migrate/hydrate-parse), and
 * exportFormat (buildExport/parseExport). This barrel re-exports
 * exactly the names this module exported before the split, so every
 * existing consumer (AppContext, reducer, App.tsx, tests) is
 * unchanged. New code inside src/state may import the cohesive
 * modules directly; screens/components still reach state only via
 * AppContext (layering lint).
 */
export {
  COLLECTION_CAPS,
  EXPORT_VERSION,
  MAX_DATETIME_LENGTH,
  MAX_DISTANCE_KM,
  MAX_PAYLOAD_CHARS,
  MAX_STRING_LENGTH,
  MAX_TOTAL_DONATIONS,
  REDACTED_SEEDED_PHONE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  type ParsePersistedResult,
  type PersistedState,
} from './persistenceTypes';
export {
  migratePersistedState,
  parsePersistedState,
  serializeState,
  type MigratePersistedResult,
} from './persistedEnvelope';
export {
  buildExport,
  parseExport,
  type ParseExportResult,
} from './exportFormat';
