// Step 2 of the page import: a parsed page -> the HTML for each Portable Text field of its document.
//
// The sheet has already created the document and filled its fields; the page only fills the body.
// Where each part of the page goes depends on the document type:
//
//   spot            lead -> intro; H2 #notes, #p1-#p5, #qa (or a heading naming the part) -> the
//                   seven narrative fields, heading dropped; any other H2 (#safety, a Loop page's
//                   sections) -> sections[], in page order, with its anchor.
//   structure       everything -> description, headings kept, except the approaches: each H3
//                   under H2 #approaches -> one section (its id is the approach's hostAnchor).
//   systemArticle   P1 pages (The Foundation, The Report Tool) -> description, all of it.
//                   Long-form and library pages: lead and an intro H2 (#s0-…) -> description;
//                   every other H2 -> one section.
//   anything else   everything -> description, headings kept.
//
// Sections already on the document (the sheet loads title, anchor and codes) are matched by anchor
// and keep their title and codes; see mergeSections in buildRecords.ts.
import {buildFieldMap, matchHeading} from '../docxImport/splitSections.ts'
import type {PageJson, PagePart} from './parsePage.ts'

/** The v2 page types, in the order the tool lists them. */
export const PAGE_TYPES = [
  'spot',
  'microSeason',
  'systemArticle',
  'structure',
  'approach',
  'techniqueRetrieve',
  'lureGearCategory',
  'parentLure',
  'lureCatalog',
  'gearPost',
  'speciesPost',
  'ecPost',
  'blogPost',
  'video',
  'report',
] as const

export type PageTypeName = (typeof PAGE_TYPES)[number]

/**
 * The type a page's code looks like. Only a fallback: the tool looks the code up in the dataset,
 * and the document found there decides. The patterns cover the codes on sheet v1.50.
 */
export function guessType(code: string): PageTypeName | '' {
  const c = code.trim()
  if (!c) return ''
  if (/^P[1-4]-/i.test(c)) return 'systemArticle'
  if (/^O?S\d+[A-Za-z]*$/.test(c)) return 'structure'
  if (/\.ms$/i.test(c)) return 'microSeason'
  if (/^(BA|BF|SS)-/.test(c)) return 'speciesPost'
  if (/^EC\d/.test(c)) return 'ecPost'
  if (/^(FN|RT|WL)\d/.test(c)) return 'blogPost'
  if (/^(SC_|X_Loadout)/.test(c)) return 'gearPost'
  if (/^[A-Za-z0-9]+(\.[A-Za-z0-9-]+)+$/.test(c)) return 'spot'
  if (/^[A-Za-z0-9_-]{11}$/.test(c)) return 'video'
  return ''
}

/** H2 ids the spot pages use for the seven parts. */
const SPOT_ANCHORS: Record<string, string> = {
  notes: 'captMikeNotes',
  p1: 'historicalAnalysis',
  p2: 'environmentalFactors',
  p3: 'observationalFactors',
  p4: 'structureApproach',
  p5: 'gearTechnique',
  qa: 'QAcaptMike',
}

const SPOT_FIELD_MAP = buildFieldMap({
  captMikeNotes: "Capt. Mike's Notes",
  historicalAnalysis: 'Part 1 - Historical Analysis',
  environmentalFactors: 'Part 2 - Environmental Factors',
  observationalFactors: 'Part 3 - Observational Factors',
  structureApproach: 'Part 4 - Structure & Approach',
  gearTechnique: 'Part 5 - Gear & Technique',
  QAcaptMike: 'Q&A with Capt. Mike',
})

/** systemArticle page types whose whole page is the description. */
export const P1_PAGE_TYPES = ['The Foundation', 'The Report Tool']

export interface PlannedSection {
  anchor: string
  title: string
  html: string
}

export interface BodyPlan {
  /** Portable Text field -> its HTML. */
  fields: Record<string, string>
  /** For types with `sections[]`: the page's sections in order. Undefined: the page sets none. */
  sections?: PlannedSection[]
  /** Which part of the page went where, for the review screen. */
  routes: {from: string; to: string}[]
  notes: string[]
}

const label = (p: PagePart) => (p.anchor ? `#${p.anchor} ${p.heading}` : p.heading)
const isBlank = (html: string) => !html.replace(/<[^>]*>/g, '').trim() && !/<(img|table|iframe|figure)\b/i.test(html)

function slugAnchor(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

function asSection(p: PagePart, notes: string[]): PlannedSection {
  let anchor = p.anchor
  if (!/^[A-Za-z0-9_-]+$/.test(anchor)) {
    const made = slugAnchor(p.heading) || 'section'
    notes.push(`“${p.heading}” has ${anchor ? `an anchor with characters sections cannot use (#${anchor})` : 'no id'}; its section anchor is “${made}”.`)
    anchor = made
  }
  return {anchor, title: p.heading, html: p.html}
}

function planSpot(page: PageJson): BodyPlan {
  const plan: BodyPlan = {fields: {}, sections: [], routes: [], notes: []}
  const add = (field: string, html: string) => {
    plan.fields[field] = (plan.fields[field] ?? '') + html
  }
  if (!isBlank(page.lead)) {
    add('intro', page.lead)
    plan.routes.push({from: '(lead, before the first H2)', to: 'intro'})
  }
  for (const s of page.sections) {
    const field = SPOT_ANCHORS[s.anchor] ?? matchHeading(s.heading, SPOT_FIELD_MAP)
    if (field) {
      if (plan.fields[field] !== undefined) plan.notes.push(`Two sections go to ${field}; the second (“${s.heading}”) is added after the first.`)
      add(field, s.html)
      plan.routes.push({from: label(s), to: field})
    } else {
      const sec = asSection(s, plan.notes)
      plan.sections!.push(sec)
      plan.routes.push({from: label(s), to: `sections › #${sec.anchor}`})
    }
  }
  if (!plan.sections!.length) delete plan.sections
  return plan
}

function planDescription(page: PageJson): BodyPlan {
  const html = page.lead + page.sections.map((s) => s.headingHtml + s.html).join('')
  return {fields: isBlank(html) ? {} : {description: html}, routes: [{from: '(whole page)', to: 'description'}], notes: []}
}

function planStructure(page: PageJson): BodyPlan {
  const approaches = page.sections.find((s) => s.anchor === 'approaches')
  if (!approaches) {
    const plan = planDescription(page)
    plan.notes.push('No H2 #approaches: the whole page is the description and no sections are set.')
    return plan
  }
  const plan: BodyPlan = {fields: {}, sections: [], routes: [], notes: []}
  let description = page.lead
  for (const s of page.sections) {
    if (s !== approaches) {
      description += s.headingHtml + s.html
      continue
    }
    // The Approaches heading and any text before the first approach stay in the description.
    description += s.headingHtml + s.lead
    for (const sub of s.subsections) {
      const sec = asSection(sub, plan.notes)
      plan.sections!.push(sec)
      plan.routes.push({from: label(sub), to: `sections › #${sec.anchor}`})
    }
  }
  plan.fields.description = description
  plan.routes.unshift({from: '(lead and every H2 but the approaches)', to: 'description'})
  if (!plan.sections!.length) plan.notes.push('H2 #approaches has no H3 approaches under it.')
  return plan
}

const isIntro = (s: PagePart) => /^s0(-|$)/.test(s.anchor) || s.anchor === 'intro'

function planSystemArticle(page: PageJson, pageType: string | undefined): BodyPlan {
  const p1 = pageType ? P1_PAGE_TYPES.includes(pageType) : /^P1-/i.test(page.code)
  if (p1) return planDescription(page)
  const plan: BodyPlan = {fields: {}, sections: [], routes: [], notes: []}
  let description = page.lead
  if (!isBlank(page.lead)) plan.routes.push({from: '(lead, before the first H2)', to: 'description'})
  for (const s of page.sections) {
    if (isIntro(s)) {
      description += s.headingHtml + s.html
      plan.routes.push({from: label(s), to: 'description'})
      continue
    }
    const sec = asSection(s, plan.notes)
    plan.sections!.push(sec)
    plan.routes.push({from: label(s), to: `sections › #${sec.anchor}`})
  }
  if (!isBlank(description)) plan.fields.description = description
  return plan
}

/** Where each part of the page goes. `pageType` is the document's, when it is known. */
export function planBody(page: PageJson, type: string, pageType?: string): BodyPlan {
  switch (type) {
    case 'spot':
      return planSpot(page)
    case 'structure':
      return planStructure(page)
    case 'systemArticle':
      return planSystemArticle(page, pageType)
    default:
      return planDescription(page)
  }
}

/** Every Portable Text field planBody can fill, per type: the tool checks them against the schema. */
export const BODY_FIELDS: Record<string, string[]> = {
  spot: ['intro', ...Object.values(SPOT_ANCHORS)],
  structure: ['description'],
  systemArticle: ['description'],
}
export const bodyFieldsOf = (type: string) => BODY_FIELDS[type] ?? ['description']
export const hasSections = (type: string) => ['spot', 'structure', 'systemArticle'].includes(type)
