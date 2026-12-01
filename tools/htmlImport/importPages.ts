// The page import's dataset side, kept out of the component: find the document each page fills,
// and write the bodies. Pages only fill documents the sheet created; nothing is created here.
import type {SanityClient} from 'sanity'
import {
  commitImport,
  decideWrite,
  readFieldSpecs,
  resolveImport,
  stripDraft,
  type PlanItem,
  type WriteDecision,
} from '../shared/importDocuments.ts'
import type {TargetDoc} from './buildRecords.ts'
import type {PageRecord} from './buildRecords.ts'
import {guessType, PAGE_TYPES} from './planBody.ts'

interface FoundRow {
  _id: string
  _type: string
  code?: string
  id?: string
  pageType?: string
  sections?: any[]
}

export interface Lookup {
  target: TargetDoc | null
  type: string // the document's type, else the code's guessed type, else ''
  problem?: string // why the page cannot be written
}

/**
 * The documents with these codes, across every page type, drafts and published alike. For a
 * document with a draft, the draft's values are used (that is the version the import writes).
 */
export async function findTargets(client: SanityClient, codes: string[]): Promise<Map<string, Lookup>> {
  const rows: FoundRow[] = codes.length
    ? await client
        .withConfig({perspective: 'raw'})
        .fetch(`*[_type in $types && code in $codes && !(_id in path("versions.**"))]{_id, _type, code, id, pageType, sections}`, {
          types: [...PAGE_TYPES],
          codes,
        })
    : []
  return resolveTargets(codes, rows)
}

/** findTargets without the fetch, for tests: group the rows by code and pick each page's document. */
export function resolveTargets(codes: string[], rows: FoundRow[]): Map<string, Lookup> {
  // code -> type -> base _id -> doc
  const byCode = new Map<string, Map<string, Map<string, TargetDoc>>>()
  for (const r of rows) {
    if (!r.code || r._id.startsWith('drafts.drafts.')) continue
    const base = stripDraft(r._id)
    const isDraft = r._id.startsWith('drafts.')
    const types = byCode.get(r.code) ?? new Map()
    byCode.set(r.code, types)
    const docs = types.get(r._type) ?? new Map()
    types.set(r._type, docs)
    const cur: TargetDoc = docs.get(base) ?? {baseId: base, type: r._type, hasDraft: false, hasPublished: false}
    if (isDraft) cur.hasDraft = true
    else cur.hasPublished = true
    // the draft wins: it is what gets patched
    if (isDraft || !cur.hasDraft) Object.assign(cur, {id: r.id, pageType: r.pageType, sections: r.sections})
    docs.set(base, cur)
  }

  const out = new Map<string, Lookup>()
  for (const code of codes) {
    const guess = guessType(code)
    const types = byCode.get(code)
    if (!types?.size) {
      out.set(code, {target: null, type: guess, problem: 'No document has this code: load the sheet row first.'})
      continue
    }
    // Codes are unique per type, not across types: prefer the type the code looks like.
    const typeName = types.size === 1 ? [...types.keys()][0] : types.has(guess) ? guess : ''
    if (!typeName) {
      out.set(code, {target: null, type: '', problem: `Code is used by several types (${[...types.keys()].join(', ')}).`})
      continue
    }
    const docs = [...types.get(typeName)!.values()]
    if (docs.length > 1) {
      out.set(code, {target: null, type: typeName, problem: `${docs.length} ${typeName} documents have this code (${docs.map((d) => d.baseId).join(', ')}).`})
      continue
    }
    out.set(code, {target: docs[0], type: typeName})
  }
  return out
}

export interface PageOutcome {
  fileName: string
  decision: WriteDecision
  item?: PlanItem
}

/** Write each record's fields into its document's draft. Records without a target are skipped. */
export async function importPages(
  client: SanityClient,
  schema: {get: (name: string) => any},
  records: PageRecord[],
  onStatus?: (status: string) => void,
): Promise<PageOutcome[]> {
  const outcomes: PageOutcome[] = []
  const byType = new Map<string, PageRecord[]>()
  for (const r of records) {
    if (!r.target) {
      outcomes.push({fileName: r.fileName, decision: {action: 'hold', label: 'no document to fill'}})
      continue
    }
    byType.set(r.type, [...(byType.get(r.type) ?? []), r])
  }
  let written = 0
  for (const [type, recs] of byType) {
    const docType = schema.get(type)
    if (!docType) {
      for (const r of recs) outcomes.push({fileName: r.fileName, decision: {action: 'hold', label: `no "${type}" type in this Studio`}})
      continue
    }
    onStatus?.(`Checking ${type} documents…`)
    const plan = await resolveImport(client, {
      records: recs.map((r) => ({match: r.target!.baseId, fields: r.fields})),
      specs: readFieldSpecs(docType),
      type,
      matchField: '_id',
    })
    const decisions = plan.map((item) => decideWrite(item, {target: 'draft', createMissing: false, skipUnresolved: true}))
    const work = plan.map((item, i) => ({item, d: decisions[i]})).filter((w) => w.d.action !== 'hold' && w.d.writeId)
    if (work.length) {
      await commitImport(client, {
        work,
        type,
        matchField: '_id',
        onProgress: (n) => onStatus?.(`Writing… ${written + n} of ${records.length}`),
      })
      written += work.length
    }
    recs.forEach((r, i) => outcomes.push({fileName: r.fileName, decision: decisions[i], item: plan[i]}))
  }
  return outcomes
}
