// Step 1 of the page import: one import page (SC Heading System Spec v1.4) -> plain JSON.
// Nothing here knows about the schema; planBody.ts decides which field each part goes to.
//
// A page is content-only HTML. The head carries `sc-id` (the sheet id, the join key),
// `sc-version` and `sc-source`. The body has no H1 (it comes from the sheet's `name`): it opens
// with its lead (hero image, map, video, intro paragraphs), then H2 sections whose H3 and H4
// headings each have an id.
import {codeOf} from '../shared/importDocuments.ts'

export const PAGE_JSON_FORMAT = 'salty-cape-page-html/1'

export interface PagePart {
  anchor: string // the heading's id; '' when it has none
  heading: string // the heading's text
  headingHtml: string // the heading element itself, for fields that keep it
  html: string // everything after the heading, up to the next heading of the same or a higher level
}

export interface PageSection extends PagePart {
  lead: string // the part of `html` before the first H3
  subsections: PagePart[] // `html` split at each H3
}

export interface PageJson {
  format: typeof PAGE_JSON_FORMAT
  fileName: string
  meta: Record<string, string> // <meta name="sc-…">
  id: string // sc-id, dashes normalised: "BB.WE.fs - West End of the Canal"
  code: string // the part of `id` before " - "; a YouTube video id has no " - "
  title: string // <title>
  lead: string // HTML before the first H2
  sections: PageSection[]
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

/** "AA.B.fs – Thing" -> "AA.B.fs - Thing" (the sheet always uses a plain hyphen). */
export function normaliseId(id: string): string {
  return clean(id).replace(/\s+[–—]\s+/, ' - ')
}

function splitAt(elements: Element[], tag: string): {lead: Element[]; parts: {heading: Element; body: Element[]}[]} {
  const lead: Element[] = []
  const parts: {heading: Element; body: Element[]}[] = []
  for (const el of elements) {
    if (el.tagName === tag) parts.push({heading: el, body: []})
    else if (parts.length) parts[parts.length - 1].body.push(el)
    else lead.push(el)
  }
  return {lead, parts}
}

const outer = (els: Element[]) => els.map((e) => e.outerHTML).join('')

function toPart(heading: Element, body: Element[]): PagePart {
  return {anchor: heading.getAttribute('id') ?? '', heading: clean(heading.textContent), headingHtml: heading.outerHTML, html: outer(body)}
}

export function parsePage(html: string, fileName: string, parse: (h: string) => Document): PageJson {
  const dom = parse(html)
  const meta: Record<string, string> = {}
  for (const m of Array.from(dom.querySelectorAll('meta[name]'))) {
    const name = m.getAttribute('name') ?? ''
    if (name.startsWith('sc-')) meta[name] = clean(m.getAttribute('content'))
  }
  const id = normaliseId(meta['sc-id'] ?? '')
  const body = Array.from(dom.body?.children ?? []).filter((el) => !['SCRIPT', 'STYLE', 'H1'].includes(el.tagName))
  const {lead, parts} = splitAt(body, 'H2')
  return {
    format: PAGE_JSON_FORMAT,
    fileName,
    meta,
    id,
    code: codeOf(id),
    title: clean(dom.querySelector('title')?.textContent),
    lead: outer(lead),
    sections: parts.map(({heading, body: els}) => {
      const sub = splitAt(els, 'H3')
      return {
        ...toPart(heading, els),
        lead: outer(sub.lead),
        subsections: sub.parts.map((p) => toPart(p.heading, p.body)),
      }
    }),
  }
}
