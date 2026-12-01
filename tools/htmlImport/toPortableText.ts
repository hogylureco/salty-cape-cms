// Step 3 of the page import: a field's HTML -> Portable Text, against the field's compiled schema
// type. The block shapes are the ones schemaTypes/v2/shared/portableText.ts defines (see the
// table at the top of that file).
//
// Every rule checks that the field accepts what it makes. When a field does not (a production
// field with no `figure`, say), the rule falls back: a figure becomes an uploaded image if the
// field takes images, a callout becomes its own paragraphs, and anything else is left out with
// a warning.
import {htmlToBlocks, type DeserializerRule} from '@portabletext/block-tools'
import type {ArraySchemaType} from 'sanity'
import {PENDING_UPLOAD} from '../docxImport/htmlToPortableText.ts'
import {tableRule} from '../docxImport/richTable.ts'
import {randKey} from '../shared/importDocuments.ts'

export type ParseHtml = (html: string) => Document

export interface PtTypes {
  /** The field's array type, e.g. structure.description or articleSection.body. */
  field: ArraySchemaType
  /** The rich-table cell's `content` array type. */
  cell?: ArraySchemaType
  /** callout.body, when the schema has a callout type. */
  calloutBody?: ArraySchemaType
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

const memberNames = (t: ArraySchemaType | undefined) => new Set((t?.of ?? []).map((m: any) => m?.name))

function blockStyles(t: ArraySchemaType | undefined): Set<string> {
  const block: any = (t?.of ?? []).find((m: any) => m?.name === 'block')
  const styles = block?.fields?.find((f: any) => f.name === 'style')?.type?.options?.list ?? []
  return new Set(styles.map((s: any) => (typeof s === 'string' ? s : s?.value)))
}

/** "https://www.youtube.com/embed/ID?x" -> "ID" */
export function youtubeId(src: string): string | null {
  const m = src.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{6,})/) ?? src.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/)
  return m ? m[1] : null
}

const isMap = (src: string) => /(^|\.|\/\/)(maps\.google\.|google\.[a-z.]+\/maps)/.test(src)

const optional = (o: Record<string, any>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''))

interface Ctx {
  allowed: Set<string>
  styles: Set<string>
  warn: (message: string) => void
}

function figureFromImg(img: Element, extra: {caption?: string; role?: string; match?: string}, ctx: Ctx): any[] {
  const src = (img.getAttribute('src') ?? '').trim()
  const alt = clean(img.getAttribute('alt'))
  if (!/^https?:\/\//i.test(src)) {
    ctx.warn(`An image with no http(s) address was left out (${src.slice(0, 60) || 'no source'}).`)
    return []
  }
  if (ctx.allowed.has('figure')) {
    return [{_type: 'figure', _key: randKey(), ...optional({url: src, alt, caption: extra.caption, role: extra.role, match: extra.match})}]
  }
  if (ctx.allowed.has('image')) return [{_type: 'image', _key: randKey(), [PENDING_UPLOAD]: src}]
  ctx.warn('This field takes no images: an image was left out.')
  return []
}

function embedFromIframe(frame: Element, extra: {caption?: string; match?: string}, ctx: Ctx): any[] {
  const src = (frame.getAttribute('src') ?? '').trim()
  const title = clean(frame.getAttribute('title'))
  const videoId = youtubeId(src)
  if (videoId) {
    if (ctx.allowed.has('youtube')) {
      return [{_type: 'youtube', _key: randKey(), ...optional({videoId, url: src, title, caption: extra.caption, match: extra.match})}]
    }
    ctx.warn(`This field takes no videos: YouTube ${videoId} was left out.`)
    return []
  }
  if (isMap(src)) {
    if (ctx.allowed.has('mapEmbed')) return [{_type: 'mapEmbed', _key: randKey(), ...optional({url: src, title})}]
    ctx.warn('This field takes no map embeds: a map was left out.')
    return []
  }
  ctx.warn(`An embed that is neither YouTube nor Google Maps was left out (${src.slice(0, 80)}).`)
  return []
}

function figureRule(ctx: Ctx): DeserializerRule {
  return {
    deserialize(node) {
      const el = node as Element
      if (el.tagName === 'IMG') return figureFromImg(el, {}, ctx) as any
      if (el.tagName === 'IFRAME') return embedFromIframe(el, {}, ctx) as any
      if (el.tagName !== 'FIGURE') return undefined
      const caption = clean(el.querySelector('figcaption')?.textContent) || undefined
      const kind = el.getAttribute('data-kind') ?? ''
      const match = el.getAttribute('data-match') ?? undefined
      const frame = el.querySelector('iframe')
      if (frame) return embedFromIframe(frame, {caption, match}, ctx) as any
      const img = el.querySelector('img')
      if (!img) {
        ctx.warn('A <figure> with no image or embed was left out.')
        return []
      }
      // a video figure's role is its embed; anything else keeps data-kind as the role
      return figureFromImg(img, {caption, role: kind && kind !== 'video' ? kind : undefined, match}, ctx) as any
    },
  }
}

/** Headings keep their id as `anchor`; code lines get the codeLine style. */
function blockRule(ctx: Ctx): DeserializerRule {
  return {
    deserialize(node, next, block) {
      const el = node as Element
      const tag = el.tagName
      if (/^H[1-6]$/.test(tag)) {
        const id = el.getAttribute('id')
        const style = tag.toLowerCase()
        if (!id || !ctx.styles.has(style)) return undefined
        return block({_type: 'block', style, anchor: id, markDefs: [], children: next(el.childNodes)} as any) as any
      }
      if (tag === 'P' && el.getAttribute('data-kind') === 'code-line') {
        if (!ctx.styles.has('codeLine')) {
          ctx.warn('This field has no “Code line” style: code lines were imported as normal paragraphs.')
          return undefined
        }
        return block({_type: 'block', style: 'codeLine', markDefs: [], children: next(el.childNodes)} as any) as any
      }
      return undefined
    },
  }
}

function calloutRule(ctx: Ctx, types: PtTypes, parse: ParseHtml, known: Set<string>): DeserializerRule {
  return {
    deserialize(node, next) {
      const el = node as Element
      if (el.tagName !== 'ASIDE') return undefined
      if (!ctx.allowed.has('callout') || !types.calloutBody) return next(el.childNodes) as any
      const kind = el.getAttribute('data-kind') ?? ''
      if (!kind) ctx.warn('A callout with no data-kind was imported as kind “note”.')
      else if (known.size && !known.has(kind)) ctx.warn(`Callout kind “${kind}” is not in the schema's list; it was kept as written.`)
      const children = Array.from(el.children)
      // A callout may open with a logo (the #hookone inset): that is the callout's image.
      let image: any
      const first = children[0]
      if (first && (first.tagName === 'FIGURE' || first.tagName === 'IMG')) {
        const img = first.tagName === 'IMG' ? first : first.querySelector('img')
        const src = (img?.getAttribute('src') ?? '').trim()
        if (img && /^https?:\/\//i.test(src)) {
          image = {_type: 'figure', ...optional({url: src, alt: clean(img.getAttribute('alt')), caption: clean(first.querySelector('figcaption')?.textContent)})}
          children.shift()
        }
      }
      for (const c of children) {
        if (c.tagName === 'FIGURE' || c.querySelector('img, iframe, table')) {
          ctx.warn(`A callout (${kind || 'no kind'}) holds a picture, embed or table after its opening; callouts hold text only, so it was left out.`)
        }
      }
      const bodyCtx: Ctx = {...ctx, allowed: memberNames(types.calloutBody), styles: blockStyles(types.calloutBody)}
      const html = children.filter((c) => c.tagName !== 'FIGURE').map((c) => c.outerHTML).join('')
      const body = html.trim()
        ? (htmlToBlocks(html, types.calloutBody, {parseHtml: parse, rules: [blockRule(bodyCtx)], keyGenerator: () => randKey()}) as any[])
        : []
      return {_type: 'callout', _key: randKey(), kind: kind || 'note', ...(image ? {image} : {}), body} as any
    },
  }
}

/** Convert one field's HTML. `warn` collects what was left out or changed. */
export function convertHtml(
  html: string,
  types: PtTypes,
  warn: (message: string) => void,
  parse: ParseHtml,
  opts: {calloutKinds?: string[]} = {},
): any[] {
  if (!html.trim()) return []
  const ctx: Ctx = {allowed: memberNames(types.field), styles: blockStyles(types.field), warn}
  const rules: DeserializerRule[] = [
    calloutRule(ctx, types, parse, new Set(opts.calloutKinds ?? [])),
    figureRule(ctx),
    blockRule(ctx),
  ]
  if (ctx.allowed.has('richTableBlock') && types.cell) {
    const cell = types.cell
    rules.unshift(
      tableRule({
        // Bare inline content loses the space between two inline elements
        // ("<strong>A</strong> <strong>B</strong>" -> "AB"); inside a <p> it keeps it.
        cellToBlocks: (cellHtml) =>
          htmlToBlocks(/<(p|ul|ol|div|h[1-6]|blockquote)\b/i.test(cellHtml) ? cellHtml : `<p>${cellHtml}</p>`, cell, {
            parseHtml: parse,
            keyGenerator: () => randKey(),
          }) as any[],
        warn,
      }),
    )
  } else {
    rules.unshift({
      deserialize(node) {
        if ((node as Element).tagName !== 'TABLE') return undefined
        warn('This field takes no tables: a table was left out.')
        return []
      },
    })
  }
  return htmlToBlocks(html, types.field, {parseHtml: parse, rules, keyGenerator: () => randKey()}) as any[]
}

/* ------------------------------------------------------------------ */
/* schema lookups                                                      */
/* ------------------------------------------------------------------ */

type SchemaLike = {get: (name: string) => any}

const fieldOf = (t: any, name: string) => t?.fields?.find((f: any) => f.name === name)?.type

function common(schema: SchemaLike): Omit<PtTypes, 'field'> {
  return {
    cell: fieldOf(schema.get('richTableCell'), 'content'),
    calloutBody: fieldOf(schema.get('callout'), 'body'),
  }
}

/** The types to convert `docType.field` with; null when it is not a Portable Text array. */
export function ptTypesFor(schema: SchemaLike, docType: string, field: string): PtTypes | null {
  const t = fieldOf(schema.get(docType), field)
  if (!t || t.jsonType !== 'array' || !(t.of ?? []).some((m: any) => m?.name === 'block')) return null
  return {field: t, ...common(schema)}
}

/** The types for an articleSection's body. */
export function sectionBodyTypes(schema: SchemaLike): PtTypes | null {
  const t = fieldOf(schema.get('articleSection'), 'body')
  return t ? {field: t, ...common(schema)} : null
}

/** Whether `docType.sections` is an array of articleSection. */
export function hasSectionsField(schema: SchemaLike, docType: string): boolean {
  const t = fieldOf(schema.get(docType), 'sections')
  return Boolean(t && t.jsonType === 'array' && (t.of ?? []).some((m: any) => m?.name === 'articleSection'))
}

/** The callout kinds the schema lists. */
export function calloutKindsOf(schema: SchemaLike): string[] {
  const list = fieldOf(schema.get('callout'), 'kind')?.options?.list ?? []
  return list.map((k: any) => (typeof k === 'string' ? k : k?.value)).filter(Boolean)
}
