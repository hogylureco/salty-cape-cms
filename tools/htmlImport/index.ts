import type {Tool} from 'sanity'
import {CodeIcon} from '@sanity/icons/Code'
import {HtmlImport} from './HtmlImport'
import {HtmlPageImport} from './HtmlPageImport'

/** Production: one spot per file, with its "Field | Value" Meta Block table. */
export const htmlImportTool: Tool = {
  name: 'html-import',
  title: 'Import HTML',
  icon: CodeIcon,
  component: HtmlImport,
}

/** v2: the import pages (spec v1.4), every page type, many files at once. Bodies only. */
export const htmlPageImportTool: Tool = {
  name: 'html-import',
  title: 'Import HTML',
  icon: CodeIcon,
  component: HtmlPageImport,
}
