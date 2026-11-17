import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {schemaTypes as productionSchemaTypes} from './schemaTypes'
import {schemaTypes as v2SchemaTypes} from './schemaTypes/v2'
import {BulkImportTool} from './tools/BulkImportTool'
import {richTablePlugin} from 'sanity-plugin-rich-table'
import {media} from 'sanity-plugin-media'
import {bulkJsonFieldImportTool} from './tools/bulkJsonFieldImportTool'
import {bulkEditorTool} from './tools/bulkEditor'
import {docxImportTool} from './tools/docxImport'
import {htmlImportTool} from './tools/htmlImport'

const projectId = 'y83nf1qy'

// Same plugins and tools on every workspace. The custom tools use the workspace's own client
// and schema, so in the v2 workspace they read from and write to the v2 dataset.
function workspace(opts: {name: string; title: string; dataset: string; types: any[]}) {
  return defineConfig({
    name: opts.name,
    title: opts.title,
    basePath: `/${opts.name}`,

    projectId,
    dataset: opts.dataset,

    plugins: [structureTool(), visionTool(), richTablePlugin({}), media()],

    schema: {
      types: opts.types,
    },

    tools: [
      {
        name: 'bulk-import',
        title: 'Bulk Import',
        component: BulkImportTool,
        options: {schemaTypes: opts.types},
      },
      bulkJsonFieldImportTool,
      bulkEditorTool,
      docxImportTool,
      htmlImportTool,
    ],
  })
}

export default [
  workspace({
    name: 'production',
    title: 'Salty Cape',
    dataset: 'production',
    types: productionSchemaTypes,
  }),
  workspace({name: 'v2', title: 'Salty Cape (v2)', dataset: 'v2', types: v2SchemaTypes}),
]
