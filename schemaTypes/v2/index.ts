// Schema entry point for the v2 workspace (dataset: v2).
// For now this re-exports the production types unchanged. During the schema overhaul, replace
// entries here with v2-specific types so v2 can diverge without touching production's schema.
import {schemaTypes as productionSchemaTypes} from '..'

export const schemaTypes = [...productionSchemaTypes]
