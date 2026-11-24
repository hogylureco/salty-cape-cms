// Builds a v2 page type: id/code/name/slug, the sheet fields, its own fields,
// the shared tag block, then its body fields. Field groups keep the form usable.
import {defineField, defineType, type FieldDefinition} from 'sanity'

import {coreFields, pageGroups, pagePreview, sheetFields, tagBlock} from './fields'

export function pageType(opts: {
  name: string
  title: string
  description?: string
  pageTypes: string[]
  /** Type-specific fields. Give each a group ('main' if unset). */
  fields?: FieldDefinition[]
  /** Fields that go after the tag block (body content). */
  body?: FieldDefinition[]
  allowSlash?: boolean
  /** subSpot has no page and no shared tag block. */
  noTagBlock?: boolean
}) {
  const own = (opts.fields ?? []).map((f) => ({group: 'main', ...f}) as FieldDefinition)
  return defineType({
    name: opts.name,
    title: opts.title,
    type: 'document',
    description: opts.description,
    groups: pageGroups,
    fields: [
      ...coreFields({group: 'main', allowSlash: opts.allowSlash}),
      ...sheetFields(opts.pageTypes),
      ...own,
      ...(opts.noTagBlock ? [] : tagBlock()),
      ...(opts.body ?? []).map((f) => ({group: 'body', ...f}) as FieldDefinition),
    ],
    preview: pagePreview,
  })
}

export const str = (name: string, title: string, group?: string) =>
  defineField({name, title, type: 'string', group})
export const num = (name: string, title: string, group?: string) =>
  defineField({name, title, type: 'number', group})
export const text = (name: string, title: string, group?: string) =>
  defineField({name, title, type: 'text', rows: 3, group})
