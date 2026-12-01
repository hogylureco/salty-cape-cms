// Shared field builders for the v2 schema (docs/v2-schema-change-plan.md, sections 5.1 to 5.5).
import {defineField, type SlugValidationContext, type ValidationContext} from 'sanity'

import {ptField} from './portableText'

export const API_VERSION = '2025-01-01'

/** Field groups on every page type. */
export const pageGroups = [
  {name: 'main', title: 'Main', default: true},
  {name: 'tags', title: 'Tags'},
  {name: 'body', title: 'Body'},
  {name: 'sheet', title: 'Sheet & launch'},
]

/** D10: held rows load as drafts with one of these launch values. */
export const LAUNCH_VALUES = ['1', '2', 'South']

const STACK_VALUES = ['SYSTEM', 'LOCAL']

// ---------------------------------------------------------------------------
// References
// ---------------------------------------------------------------------------
// All references are strong in the schema. The loader writes `_weak: true` plus
// `_strengthenOnPublish` only where the target is a held (unpublished) document (D10).

export function refField(name: string, title: string, to: string[], group?: string) {
  return defineField({
    name,
    title,
    type: 'reference',
    group,
    to: to.map((type) => ({type})),
  })
}

export function refArrayField(name: string, title: string, to: string[], group?: string) {
  return defineField({
    name,
    title,
    type: 'array',
    group,
    of: [{type: 'reference', to: to.map((type) => ({type}))}],
  })
}

// ---------------------------------------------------------------------------
// id / code / name / slug (D1)
// ---------------------------------------------------------------------------

async function uniqueCodePerType(value: unknown, context: ValidationContext) {
  if (typeof value !== 'string' || !value) return true
  const doc = context.document
  if (!doc) return true
  const id = doc._id.replace(/^drafts\./, '')
  const client = context.getClient({apiVersion: API_VERSION})
  const count = await client.fetch<number>(
    `count(*[_type == $type && code == $code && !(_id in [$id, $draftId]) && !(_id in path("versions.**"))])`,
    {type: doc._type, code: value, id, draftId: `drafts.${id}`},
  )
  return count === 0 ? true : `Another ${doc._type} already uses the code "${value}"`
}

/** Slug unique per type (not site-wide: 37 slugs repeat across types). */
async function slugUniquePerType(slug: string, context: SlugValidationContext) {
  const doc = context.document
  if (!doc) return true
  const id = doc._id.replace(/^drafts\./, '')
  const client = context.getClient({apiVersion: API_VERSION})
  const count = await client.fetch<number>(
    `count(*[_type == $type && slug.current == $slug && !(_id in [$id, $draftId]) && !(_id in path("versions.**"))])`,
    {type: doc._type, slug, id, draftId: `drafts.${id}`},
  )
  return count === 0
}

/**
 * id, code, name and slug, in that order.
 * - `id` is the sheet's full `CODE - Name` string.
 * - `code` is the text before ` - `: the join key, required and unique per type.
 * - `allowSlash` lets the slug take the `parent/region` form (micro seasons).
 */
export function coreFields(opts: {group?: string; allowSlash?: boolean} = {}) {
  const {group, allowSlash} = opts
  return [
    defineField({
      name: 'id',
      title: 'ID',
      type: 'string',
      group,
      description: "The sheet's full `CODE - Name` string.",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'code',
      title: 'Code',
      type: 'string',
      group,
      description: 'The text before " - " in the ID. Join key; unique per type.',
      validation: (Rule) => Rule.required().custom(uniqueCodePerType),
    }),
    defineField({
      name: 'name',
      title: 'Name',
      type: 'string',
      group,
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      group,
      description: allowSlash ? 'Hub: `parent`. Regional variant: `parent/region`.' : undefined,
      options: {source: 'name', maxLength: 128, isUnique: slugUniquePerType},
      validation: (Rule) =>
        Rule.required().custom((value) => {
          const current = (value as {current?: string} | undefined)?.current
          if (!current) return true
          if (!allowSlash && current.includes('/')) return 'Slugs on this type cannot contain "/"'
          if (allowSlash && (current.startsWith('/') || current.endsWith('/') || current.includes('//')))
            return 'Use `parent` or `parent/region`, with no leading, trailing or double "/"'
          return true
        }),
    }),
  ]
}

// ---------------------------------------------------------------------------
// Sheet and launch fields
// ---------------------------------------------------------------------------

export function launchField(group?: string) {
  return defineField({
    name: 'launch',
    title: 'Launch',
    type: 'string',
    group,
    description: 'Held rows load unpublished with the launch they belong to (D10). Blank = launch 1, live now.',
    options: {list: LAUNCH_VALUES, layout: 'radio', direction: 'horizontal'},
  })
}

/** stack, pageType, launch, sourceDoc and sourcePath. `pageTypes` is the sheet's value list, verbatim. */
export function sheetFields(pageTypes: string[]) {
  return [
    defineField({
      name: 'pageType',
      title: 'Page Type',
      type: 'string',
      group: 'main',
      description: 'Only documents whose page type is a real page get a route.',
      options: {list: pageTypes, layout: 'dropdown'},
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'stack',
      title: 'Stack',
      type: 'string',
      group: 'sheet',
      options: {list: STACK_VALUES, layout: 'radio', direction: 'horizontal'},
    }),
    launchField('sheet'),
    defineField({
      name: 'sourceDoc',
      title: 'Source Doc',
      type: 'string',
      group: 'sheet',
      description: 'The master doc this page is built from.',
    }),
    defineField({name: 'sourcePath', title: 'Source Path', type: 'string', group: 'sheet'}),
  ]
}

// ---------------------------------------------------------------------------
// The shared tag block (plan 5.1)
// ---------------------------------------------------------------------------

/** E and O factor tags: `{code, name, page → systemArticle, anchor}` (D2). */
function factorField(name: string, title: string) {
  return defineField({
    name,
    title,
    type: 'array',
    group: 'tags',
    of: [{type: 'factorRef'}],
  })
}

const TAG_BLOCK_NAMES = [
  'postType',
  'zone',
  'platform',
  'macroRegion',
  'region',
  'microRegion',
  'relatedFSSpots',
  'relatedFXSpots',
  'season',
  'microSeason',
  'environmentalFactorCodes',
  'observationalFactorCodes',
  'mode',
  'structure',
  'approach',
  'method',
  'techniqueRetrieve',
  'lureGearCategory',
  'parentLure',
  'lureCatalog',
  'targetSpecies',
  'baitfish',
  'relatedVideos',
] as const

export type TagBlockName = (typeof TAG_BLOCK_NAMES)[number]

function tagBlockField(name: TagBlockName) {
  const g = 'tags'
  switch (name) {
    case 'postType':
      return refField('postType', 'Post Type', ['postType'], g)
    case 'zone':
      return refArrayField('zone', 'Zone', ['zone'], g)
    case 'platform':
      return refArrayField('platform', 'Platform', ['platform'], g)
    case 'macroRegion':
      return refArrayField('macroRegion', 'Macro Region', ['macroRegion'], g)
    case 'region':
      return refArrayField('region', 'Region', ['region'], g)
    case 'microRegion':
      return defineField({
        ...refArrayField('microRegion', 'Micro Region (optional)', ['microRegion'], g),
        description: 'Optional. State is derived from region.',
      })
    case 'relatedFSSpots':
      return refArrayField('relatedFSSpots', 'Related FS Spots', ['spot'], g)
    case 'relatedFXSpots':
      return refArrayField('relatedFXSpots', 'Related FX Spots', ['spot'], g)
    case 'season':
      return refArrayField('season', 'Season', ['season'], g)
    case 'microSeason':
      return refArrayField('microSeason', 'Micro Season', ['microSeason'], g)
    // Suffixed `Codes` so the spot keeps `environmentalFactors` / `observationalFactors` as its
    // Part 2 / Part 3 Portable Text, the names the front end and the body importers use.
    case 'environmentalFactorCodes':
      return factorField('environmentalFactorCodes', 'Environmental Factors (E codes)')
    case 'observationalFactorCodes':
      return factorField('observationalFactorCodes', 'Observational Factors (O codes)')
    case 'mode':
      return refArrayField('mode', 'Mode', ['mode'], g)
    case 'structure':
      return refArrayField('structure', 'Structure', ['structure'], g)
    case 'approach':
      return refArrayField('approach', 'Approach', ['approach'], g)
    case 'method':
      return refArrayField('method', 'Method', ['method'], g)
    case 'techniqueRetrieve':
      return refArrayField('techniqueRetrieve', 'Technique / Retrieve', ['techniqueRetrieve'], g)
    case 'lureGearCategory':
      return refArrayField('lureGearCategory', 'Lure / Gear Category', ['lureGearCategory'], g)
    case 'parentLure':
      return refArrayField('parentLure', 'Parent Lure', ['parentLure'], g)
    case 'lureCatalog':
      return refArrayField('lureCatalog', 'Lure Catalog', ['lureCatalog'], g)
    case 'targetSpecies':
      return refArrayField('targetSpecies', 'Target Species', ['targetSpecies'], g)
    case 'baitfish':
      return refArrayField('baitfish', 'Baitfish', ['baitfish'], g)
    case 'relatedVideos':
      return refArrayField('relatedVideos', 'Related Videos', ['video'], g)
  }
}

/** The shared tag block, identical in name, target and order on every page type. */
export function tagBlock() {
  return TAG_BLOCK_NAMES.map(tagBlockField)
}

// ---------------------------------------------------------------------------
// Common scalars
// ---------------------------------------------------------------------------

export function urlField(name: string, title: string, group?: string) {
  return defineField({
    name,
    title,
    type: 'url',
    group,
    validation: (Rule) => Rule.uri({scheme: ['http', 'https']}),
  })
}

/** ImageKit graphics for a part: an ordered list of URLs. */
export function partGraphicsField(group = 'main') {
  return defineField({
    name: 'partGraphics',
    title: 'Part Graphics',
    type: 'array',
    group,
    of: [{type: 'url', validation: (Rule) => Rule.uri({scheme: ['http', 'https']})}],
  })
}

/** Taxonomy description (Portable Text). */
export function descriptionField(group?: string) {
  return ptField('description', 'Description', {group})
}

export const pagePreview = {
  select: {title: 'name', code: 'code', pageType: 'pageType', launch: 'launch'},
  prepare({title, code, pageType, launch, media}: Record<string, any>) {
    const bits = [code, pageType, launch ? `launch ${launch}` : undefined].filter(Boolean)
    return {title, subtitle: bits.join(' · '), media}
  },
}

export const tagPreview = {
  select: {title: 'name', subtitle: 'code'},
}
