// The page import against all 68 sample pages (bundle 1, sheet v1.50 r2).
// Run with: npm run test:html-import
import assert from 'node:assert/strict'
import {readdirSync, readFileSync} from 'node:fs'
import {test} from 'node:test'
import {JSDOM} from 'jsdom'
import Papa from 'papaparse'
import {createSchema, defineField} from 'sanity'
import {richTablePlugin} from 'sanity-plugin-rich-table'
import {objectTypes} from '../../schemaTypes/v2/shared/objects.ts'
import {ptField} from '../../schemaTypes/v2/shared/portableText.ts'
import {parsePage, type PageJson} from './parsePage.ts'
import {bodyFieldsOf, guessType, PAGE_TYPES} from './planBody.ts'
import {buildPageRecord, mergeSections, ptText, type PageRecord, type TargetDoc} from './buildRecords.ts'
import {convertHtml} from './toPortableText.ts'

// One window for every parse: a new JSDOM per table cell runs out of memory on 68 pages.
const {window} = new JSDOM('')
const parse = (h: string) => new window.DOMParser().parseFromString(h, 'text/html')
const PAGES = new URL('../../fixtures/html-templates/', import.meta.url)
const CSV = new URL('../../docs/csv/', import.meta.url)

// The v2 body fields, built with the schema's own ptField and object types.
const docType = (name: string) => {
  const fields: any[] = [defineField({name: 'id', type: 'string'}), defineField({name: 'code', type: 'string'})]
  for (const f of bodyFieldsOf(name)) fields.push(ptField(f, f, {report: name === 'report'}))
  if (['spot', 'structure', 'systemArticle'].includes(name)) {
    fields.push(defineField({name: 'sections', type: 'array', of: [{type: 'articleSection'}]}))
  }
  return {name, type: 'document', fields}
}
const schema = createSchema({
  name: 'v2-test',
  types: [...(richTablePlugin({}) as any).schema.types, ...objectTypes, ...PAGE_TYPES.map(docType)],
})

// The sheet: code -> {type, row}
const sheet = new Map<string, {type: string; row: Record<string, string>}>()
const approachRows: Record<string, string>[] = []
for (const f of readdirSync(CSV)) {
  const type = f.replace(/^\d+-|\.csv$/g, '')
  const rows = Papa.parse<Record<string, string>>(readFileSync(new URL(f, CSV), 'utf8'), {header: true, skipEmptyLines: true}).data
  for (const row of rows) if (row.code) sheet.set(row.code, {type, row})
  if (type === 'approach') approachRows.push(...rows)
}

const files = readdirSync(PAGES).filter((f) => f.endsWith('.html')).sort()
const pages: PageJson[] = files.map((f) => parsePage(readFileSync(new URL(f, PAGES), 'utf8'), f, parse))

function target(page: PageJson, sections?: any[]): TargetDoc {
  const s = sheet.get(page.code)!
  return {baseId: `${s.type}-${page.code}`, type: s.type, id: s.row.id, pageType: s.row.pageType, hasDraft: false, hasPublished: true, sections}
}
const convertHtmlForTest = (html: string, types: any) => convertHtml(html, types, () => undefined, parse)[0]

const records: PageRecord[] = pages.map((p) => buildPageRecord(p, sheet.get(p.code)!.type, target(p), schema, parse))
const rec = (code: string) => records.find((r) => r.code === code)!

test('68 pages, each with an sc-id that is one sheet row', () => {
  assert.equal(pages.length, 68)
  for (const p of pages) {
    const hit = sheet.get(p.code)
    assert.ok(hit, `${p.fileName}: ${p.code} is not in the sheet`)
    assert.equal(hit.row.id, p.id, p.fileName)
  }
  // every page type of the 68-page table is covered
  const types = new Set(pages.map((p) => sheet.get(p.code)!.type))
  assert.deepEqual([...types].sort(), ['blogPost', 'ecPost', 'gearPost', 'microSeason', 'speciesPost', 'spot', 'structure', 'systemArticle', 'video'])
})

test('guessType agrees with the sheet for every page', () => {
  for (const p of pages) assert.equal(guessType(p.code), sheet.get(p.code)!.type, `${p.fileName} (${p.code})`)
})

test('every page converts to valid Portable Text with no warnings', () => {
  for (const r of records) {
    assert.deepEqual(r.validation.errors, [], r.fileName)
    assert.deepEqual(r.warnings, [], r.fileName)
    assert.ok(Object.keys(r.fields).length > 0, r.fileName)
  }
})

test('no text is lost: every word of every page body is in its Portable Text', () => {
  const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  for (const [i, p] of pages.entries()) {
    const dom = parse(readFileSync(new URL(p.fileName, PAGES), 'utf8'))
    // spot part headings are the field titles, so their text is not stored
    if (records[i].type === 'spot') {
      for (const h of Array.from(dom.querySelectorAll('h2'))) {
        if (records[i].plan.routes.some((r) => r.from.startsWith(`#${h.id} `) && !r.to.startsWith('sections'))) h.remove()
      }
    }
    for (const f of Array.from(dom.querySelectorAll('iframe'))) f.setAttribute('data-title', f.getAttribute('title') ?? '')
    const have = new Map<string, number>()
    for (const w of words(ptText(records[i].fields))) have.set(w, (have.get(w) ?? 0) + 1)
    const need = new Map<string, number>()
    // text node by text node: textContent would glue neighbouring table cells into one word
    const nodes: string[] = []
    const walker = dom.createTreeWalker(dom.body, 4 /* NodeFilter.SHOW_TEXT */)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n.textContent ?? '')
    const text = nodes.join(' ') + ' ' + Array.from(dom.querySelectorAll('img')).map((x) => x.getAttribute('alt')).join(' ')
    for (const w of words(text)) need.set(w, (need.get(w) ?? 0) + 1)
    const missing = [...need].filter(([w, n]) => (have.get(w) ?? 0) < n).map(([w, n]) => `${w} ×${n - (have.get(w) ?? 0)}`)
    assert.deepEqual(missing, [], p.fileName)
  }
})

test('every block of the spec lands as its Portable Text type', () => {
  const tally: Record<string, number> = {}
  const walk = (v: any) => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!v || typeof v !== 'object') return
    if (v._type === 'block' && v.style === 'codeLine') tally.codeLine = (tally.codeLine ?? 0) + 1
    if (v._type === 'block' && v.anchor) tally.anchor = (tally.anchor ?? 0) + 1
    if (['figure', 'youtube', 'mapEmbed', 'callout', 'richTableBlock'].includes(v._type)) tally[v._type] = (tally[v._type] ?? 0) + 1
    if (v._type === 'articleSection') tally.section = (tally.section ?? 0) + 1
    Object.values(v).forEach(walk)
  }
  records.forEach((r) => walk(r.fields))
  // from the pages: 172 asides, 70 code lines, 924 tables, 45 iframes (44 YouTube, 1 map),
  // 413 figures (7 of them videos; 2 open a callout and are its `image`, still a figure)
  assert.equal(tally.callout, 172)
  assert.equal(tally.codeLine, 70)
  assert.equal(tally.richTableBlock, 924)
  assert.equal(tally.youtube, 44)
  assert.equal(tally.mapEmbed, 1)
  assert.equal(tally.figure, 413 - 7)
  // 747 H2 + 1024 H3 + 296 H4 headings; the spot part H2s and every section's heading become
  // field titles and section titles instead
  const spotParts = records.flatMap((r) => r.plan.routes).filter((x) => /^#/.test(x.from) && !x.to.startsWith('sections') && x.to !== 'description').length
  assert.equal(tally.anchor + spotParts + tally.section, 747 + 1024 + 296)
})

test('spot: lead -> intro, #notes and #p1-#p5 and #qa -> the seven parts, #safety -> sections', () => {
  const r = rec('MO.MF.fs')
  assert.deepEqual(Object.keys(r.fields), [
    'intro',
    'captMikeNotes',
    'historicalAnalysis',
    'environmentalFactors',
    'observationalFactors',
    'structureApproach',
    'gearTechnique',
    'QAcaptMike',
    'sections',
  ])
  assert.equal(r.fields.intro[0]._type, 'figure')
  assert.equal(r.fields.intro[0].role, 'hero')
  assert.deepEqual(r.fields.sections.map((s: any) => [s.anchor, s.title]), [['safety', 'Safety & Access']])
  // a shore spot leads with its map; a boat spot with a video
  assert.ok(rec('CC.EE.fs').fields.intro.length >= 1)
  assert.ok(rec('BB.WE.fs').fields.intro.some((b: any) => b._type === 'youtube'))
  // a Loop page has none of the seven parts: its H2s are sections
  const loop = rec('AR1.fl')
  assert.deepEqual(loop.fields.sections.map((s: any) => s.anchor), ['gate', 'coldstart', 'stops', 's1', 'float'])
  assert.ok(!('captMikeNotes' in loop.fields))
  // the boat ramp has only some of the parts
  assert.deepEqual(Object.keys(rec('BR.VS.FAL.IH').fields), ['intro', 'captMikeNotes', 'historicalAnalysis', 'environmentalFactors', 'QAcaptMike'])
})

test('structure: each H3 under #approaches is a section whose anchor is the approach hostAnchor', () => {
  for (const code of ['S100', 'S200', 'S2001', 'OS100']) {
    const r = rec(code)
    const anchors = r.fields.sections.map((s: any) => s.anchor)
    const hosted = approachRows.filter((a) => a.hostPost === code && a.hostAnchor).map((a) => a.hostAnchor)
    for (const a of hosted) assert.ok(anchors.includes(a), `${code}: hostAnchor ${a} has no section`)
    // the rest of the post is the description, headings and anchors kept
    const desc = r.fields.description
    assert.ok(desc.some((b: any) => b.style === 'h2' && b.anchor === 'overview'), code)
    assert.ok(desc.some((b: any) => b.style === 'h2' && b.anchor === 'approaches'), code)
    assert.ok(!desc.some((b: any) => anchors.includes(b.anchor)), code)
  }
  assert.equal(rec('S100').fields.sections[0].title, 'B1100 - Rips - Stem the Tide')
})

test('systemArticle: P1 pages are all description; long pages split into sections', () => {
  for (const code of ['P1-FOUNDATION', 'P1-REPORT']) {
    assert.deepEqual(Object.keys(rec(code).fields), ['description'], code)
  }
  const p2 = rec('P2-BOAT')
  assert.equal(p2.fields.sections[0].anchor, 's1-wind')
  assert.ok(p2.fields.description.some((b: any) => b.anchor === 's0-part-2-intro'))
  assert.ok(!p2.fields.sections.some((s: any) => s.anchor.startsWith('s0-')))
  const lib = rec('P4-OF-LIB')
  assert.equal(lib.fields.sections[0].anchor, 'oa100-classic-approach-breaking-fish')
})

test('every other type: the whole page is the description, H2 anchors kept', () => {
  for (const code of ['BA-00', '703.ms', 'SC_IB_P1_01a', 'EC01', 'FN01', '0-lzCcaZN80']) {
    const r = rec(code)
    assert.deepEqual(Object.keys(r.fields), ['description'], code)
    assert.equal(r.fields.description[0]._type, 'figure', code)
  }
  const blocks = rec('703.ms').fields.description
  assert.ok(blocks.some((b: any) => b.style === 'h2' && b.anchor === 'land'))
})

test('callouts keep their kind, and a #hookone callout opens with its logo', () => {
  const r = rec('UhEWkWL4zz0')
  const callouts: any[] = []
  const walk = (v: any) => (Array.isArray(v) ? v.forEach(walk) : v && typeof v === 'object' && (v._type === 'callout' ? callouts.push(v) : Object.values(v).forEach(walk)))
  walk(r.fields)
  const logo = callouts.find((c) => c.image)
  assert.ok(logo, 'no callout with an image')
  assert.equal(logo.kind, 'conservation')
  assert.match(logo.image.url, /^https:\/\//)
  assert.ok(logo.body.length > 0)
})

test('figures keep role, caption and match; video figures become YouTube blocks with their caption', () => {
  const all = records.flatMap((r) => JSON.stringify(r.fields).match(/\{[^{}]*"_type":"youtube"[^{}]*\}/g) ?? []).map((s) => JSON.parse(s))
  const similar = all.find((v) => v.match === 'similar')
  assert.ok(similar)
  assert.ok(similar.caption)
  assert.match(similar.videoId, /^[A-Za-z0-9_-]{11}$/)
  const lure = rec('SC_HowTo_TW').fields.description.find((b: any) => b.role === 'hero-lure')
  assert.ok(lure?.caption)
})

test('tables: <thead> or a <th> first row is the header; <th> down the first column is row labels', () => {
  const tables = records.flatMap((r) => JSON.stringify(r.fields).match(/"_type":"richTableBlock"/g) ?? [])
  assert.equal(tables.length, 924)
  const types = {field: (schema.get('blogPost').fields.find((f: any) => f.name === 'description')).type, cell: schema.get('richTableCell').fields.find((f: any) => f.name === 'content').type}
  const one = (html: string) => convertHtmlForTest(html, types)
  const labels = one('<table><tbody><tr><th>Peak</th><td>Aug 1</td></tr><tr><th>Forage</th><td>Squid</td></tr></tbody></table>')
  assert.equal(labels.hasColumnTitles, false)
  assert.equal(labels.rows.length, 2)
  const head = one('<table><thead><tr><th>Spot</th><th><strong>707.SMV.ms</strong><br>Mackerel</th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table>')
  assert.equal(head.hasColumnTitles, true)
  assert.deepEqual(head.columnHeaders.map((h: any) => h.title), ['Spot', '707.SMV.ms Mackerel'])
})

test('mergeSections keeps the sheet title, codes and _key; adds new sections; keeps the rest', () => {
  const existing = [
    {_type: 'articleSection', _key: 'a', title: 'Wind (sheet)', anchor: 's1-wind', codes: ['EF100']},
    {_type: 'articleSection', _key: 'z', title: 'Not on the page', anchor: 's99-x', codes: []},
  ]
  const {sections, added, keptOnly} = mergeSections(
    [
      {anchor: 's1-wind', title: 'Wind: Where It Sends the Bait', body: [{_type: 'block', _key: 'b1'}]},
      {anchor: 's2-tide', title: 'Tide', body: []},
    ],
    existing,
  )
  assert.deepEqual(sections.map((s) => [s._key === 'a' || s._key === 'z' ? s._key : 'new', s.title, s.anchor]), [
    ['a', 'Wind (sheet)', 's1-wind'],
    ['new', 'Tide', 's2-tide'],
    ['z', 'Not on the page', 's99-x'],
  ])
  assert.deepEqual(sections[0].codes, ['EF100'])
  assert.equal(sections[0].body.length, 1)
  assert.deepEqual(added, ['s2-tide'])
  assert.deepEqual(keptOnly, ['s99-x'])

  const p = pages.find((x) => x.code === 'P2-BOAT')!
  const r = buildPageRecord(p, 'systemArticle', target(p, existing), schema, parse)
  assert.equal(r.fields.sections[0].title, 'Wind (sheet)')
  assert.ok(r.warnings.some((w) => /not on the document yet/.test(w)))
  assert.ok(r.warnings.some((w) => /kept as they are: #s99-x/.test(w)))
})

test('a field the schema does not allow a member in falls back with a warning', () => {
  const plain = createSchema({
    name: 'plain',
    types: [
      ...(richTablePlugin({}) as any).schema.types,
      {name: 'blogPost', type: 'document', fields: [{name: 'description', type: 'array', of: [{type: 'block'}, {type: 'image'}]}]},
    ],
  })
  const p = pages.find((x) => x.code === '0-lzCcaZN80')!
  const r = buildPageRecord(p, 'blogPost', null, plain, parse)
  const types = new Set(r.fields.description.map((b: any) => b._type))
  assert.deepEqual([...types].sort(), ['block', 'image'])
  assert.ok(r.warnings.some((w) => /no videos/.test(w)))
  assert.ok(r.warnings.some((w) => /no tables/.test(w)))
})

test('resolveTargets: the draft’s values win; missing, duplicate and cross-type codes are held', async () => {
  const {resolveTargets} = await import('./importPages.ts')
  const m = resolveTargets(
    ['S100', 'BA-00', 'X1', 'DUP', 'P2-BOAT'],
    [
      {_id: 'structure-S100', _type: 'structure', code: 'S100', pageType: 'structure', sections: [{anchor: 'old'}]},
      {_id: 'drafts.structure-S100', _type: 'structure', code: 'S100', pageType: 'structure', sections: [{anchor: 'draft'}]},
      {_id: 'speciesPost-BA-00', _type: 'speciesPost', code: 'BA-00'},
      {_id: 'gearPost-DUP-1', _type: 'gearPost', code: 'DUP'},
      {_id: 'gearPost-DUP-2', _type: 'gearPost', code: 'DUP'},
      // the same code on two types: the one the code looks like is chosen
      {_id: 'systemArticle-P2-BOAT', _type: 'systemArticle', code: 'P2-BOAT'},
      {_id: 'blogPost-P2-BOAT', _type: 'blogPost', code: 'P2-BOAT'},
    ],
  )
  const s100 = m.get('S100')!
  assert.equal(s100.target?.baseId, 'structure-S100')
  assert.ok(s100.target?.hasDraft && s100.target?.hasPublished)
  assert.deepEqual(s100.target?.sections, [{anchor: 'draft'}])
  assert.equal(m.get('BA-00')!.target?.type, 'speciesPost')
  assert.match(m.get('X1')!.problem!, /load the sheet row first/)
  assert.match(m.get('DUP')!.problem!, /2 gearPost documents/)
  assert.equal(m.get('P2-BOAT')!.target?.type, 'systemArticle')
})
