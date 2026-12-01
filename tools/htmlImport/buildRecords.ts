// Step 4 of the page import: a parsed page + the document it fills -> the fields to write.
// Kept free of React so the tests run the exact same code as the tool.
import {randKey} from '../shared/importDocuments.ts'
import {mergeResults, validateBlocks, type ValidationResult} from '../docxImport/validate.ts'
import type {PageJson} from './parsePage.ts'
import {hasSections, planBody, type BodyPlan, type PlannedSection} from './planBody.ts'
import {calloutKindsOf, convertHtml, hasSectionsField, ptTypesFor, sectionBodyTypes, type ParseHtml} from './toPortableText.ts'

/** What the dataset has for a page's code (the draft's values when there is a draft). */
export interface TargetDoc {
  baseId: string // _id without "drafts."
  type: string
  id?: string // the sheet's `CODE - Name`
  pageType?: string
  hasDraft: boolean
  hasPublished: boolean
  sections?: any[]
}

export interface PageRecord {
  fileName: string
  pageId: string // sc-id
  code: string
  type: string // '' when unknown
  target: TargetDoc | null
  plan: BodyPlan
  /** Field -> value to write: Portable Text arrays, and `sections` when the page sets them. */
  fields: Record<string, any>
  /** Per field: how many top-level blocks, for the review screen. */
  summary: {field: string; label: string}[]
  warnings: string[]
  validation: ValidationResult
}

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

/**
 * The document's sections with this page's bodies: matched by anchor, keeping the sheet's title,
 * codes and _key. Sections the page adds go in page order; sections only the document has stay,
 * after them, untouched.
 */
export function mergeSections(
  planned: {anchor: string; title: string; body: any[]}[],
  existing: any[] | undefined,
): {sections: any[]; added: string[]; keptOnly: string[]} {
  const byAnchor = new Map<string, any>()
  for (const s of existing ?? []) if (s?.anchor && !byAnchor.has(s.anchor)) byAnchor.set(s.anchor, s)
  const used = new Set<string>()
  const added: string[] = []
  const sections = planned.map((p) => {
    const old = byAnchor.get(p.anchor)
    used.add(p.anchor)
    if (old) return {...old, body: p.body}
    added.push(p.anchor)
    return {_type: 'articleSection', _key: randKey(), title: p.title, anchor: p.anchor, codes: [], body: p.body}
  })
  const keptOnly: string[] = []
  for (const s of existing ?? []) {
    if (s?.anchor && used.has(s.anchor)) continue
    keptOnly.push(s?.anchor || s?.title || '(no anchor)')
    sections.push(s)
  }
  return {sections, added, keptOnly}
}

export function buildPageRecord(
  page: PageJson,
  type: string,
  target: TargetDoc | null,
  schema: {get: (name: string) => any},
  parse: ParseHtml,
): PageRecord {
  const plan = planBody(page, type, target?.pageType)
  const warnings: string[] = [...plan.notes]
  const fields: Record<string, any> = {}
  const summary: PageRecord['summary'] = []
  const results: ValidationResult[] = []
  const calloutKinds = calloutKindsOf(schema)

  for (const [field, html] of Object.entries(plan.fields)) {
    const types = ptTypesFor(schema, type, field)
    if (!types) {
      warnings.push(`The ${type} schema has no Portable Text field “${field}”: that part of the page was left out.`)
      continue
    }
    const fieldWarnings: string[] = []
    const blocks = convertHtml(html, types, (m) => fieldWarnings.push(m), parse, {calloutKinds})
    warnings.push(...[...new Set(fieldWarnings)].map((m) => `${field}: ${m}`))
    fields[field] = blocks
    summary.push({field, label: `${field} · ${count(blocks.length, 'block')}`})
    results.push(validateBlocks(field, blocks))
  }

  if (plan.sections) {
    const bodyTypes = sectionBodyTypes(schema)
    if (!hasSections(type) || !hasSectionsField(schema, type) || !bodyTypes) {
      warnings.push(`The ${type} schema has no sections field: ${count(plan.sections.length, 'section')} were left out.`)
    } else {
      const converted = plan.sections.map((s: PlannedSection) => {
        const w: string[] = []
        const body = convertHtml(s.html, bodyTypes, (m) => w.push(m), parse, {calloutKinds})
        warnings.push(...[...new Set(w)].map((m) => `sections › #${s.anchor}: ${m}`))
        return {anchor: s.anchor, title: s.title, body}
      })
      const {sections, added, keptOnly} = mergeSections(converted, target?.sections)
      fields.sections = sections
      // Only worth saying when the sheet loaded sections: a document with none takes them all.
      if (target?.sections?.length && added.length) {
        warnings.push(`${count(added.length, 'section')} not on the document yet, added from the page: ${added.map((a) => `#${a}`).join(', ')}.`)
      }
      if (keptOnly.length) {
        warnings.push(`${count(keptOnly.length, 'section')} on the document but not in this page, kept as they are: ${keptOnly.map((a) => `#${a}`).join(', ')}.`)
      }
      const matched = converted.length - added.length
      summary.push({
        field: 'sections',
        label: `sections · ${count(converted.length, 'section')}${target?.sections?.length ? ` (${matched} matched, ${added.length} new)` : ''}`,
      })
      results.push(validateBlocks('sections', sections))
    }
  }

  return {
    fileName: page.fileName,
    pageId: page.id,
    code: page.code,
    type,
    target,
    plan,
    fields,
    summary,
    warnings,
    validation: mergeResults(...results),
  }
}

/** Plain text of a Portable Text value (spans, captions, titles, alt text), for checks and previews. */
export function ptText(value: unknown): string {
  const out: string[] = []
  const walk = (v: any) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      if (v._type === 'span') out.push(String(v.text ?? ''))
      for (const k of ['title', 'caption', 'alt']) if (typeof v[k] === 'string') out.push(v[k])
      for (const [k, x] of Object.entries(v)) if (typeof x === 'object' && k !== 'markDefs') walk(x)
    }
  }
  walk(value)
  return out.join(' ')
}
