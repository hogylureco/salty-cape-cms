import {useState, useCallback, useMemo, useEffect, useRef} from 'react'
import {useClient, type Tool} from 'sanity'
import {Card, Stack, Text, Button, Select, Box, Flex, Heading, Grid, Label, Badge, Checkbox} from '@sanity/ui'
import Papa from 'papaparse'

type Row = Record<string, string>
type DedupeAction = 'skip' | 'update' | 'create'
// How the raw cell of a reference / reference-array column is shaped.
type RefFormat = 'coded' | 'plain' | 'sku'

// type | reference targets | array inner type | array-of-reference targets | enum list
// Reference fields can allow several target types (e.g. v2 approach.hostPost -> structure |
// systemArticle), so targets are kept as a list and every one is searched when resolving.
type EnumItem = {title?: string; value?: string} | string
type FieldInfo = {type: string; to?: string[]; ofType?: string; ofTo?: string[]; list?: EnumItem[]}

function refTargets(entry: any): string[] | undefined {
  const ts = (entry?.to ?? []).map((t: any) => t?.type).filter(Boolean)
  return ts.length ? ts : undefined
}

// The raw schema type definitions for the workspace this tool is mounted in, passed via the
// tool's options so each workspace (production, v2) imports against its own schema.
type SchemaDefs = any[]

function getSchema(types: SchemaDefs, typeName: string): any {
  return types.find((t) => t?.name === typeName)
}

/* ===========================================================================
 * ID + token helpers
 * ======================================================================== */

// Sanity _ids allow only [A-Za-z0-9_-]. Codes like "BB.WE.fs" or "EPO.P"
// contain dots, which collide with the reserved `drafts.` / `versions.` id
// prefixes. Sanitize once, consistently, anywhere we MINT an id.
//   "BB.WE.fs" -> "BB-WE-fs" , "EPO.P" -> "EPO-P" , "B500a" -> "B500a"
function toDocId(code: string): string {
  return String(code).trim().replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
}

// Lowercased slug form, for matching against / minting slug fields.
function slugify(s: string): string {
  return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

// Pull the bare code out of a "CODE - Label" value, e.g.
// "BB.WE.fx.B.C1 - Chasing Spring Birds" -> "BB.WE.fx.B.C1".
// Splits on the FIRST " - " (space-hyphen-space), so hyphens inside a code
// (LGC-210) or em-dashes inside a label (— 1.0 mi) are left alone.
function stripCode(value: string, enabled: boolean): string {
  const v = (value || '').trim()
  if (!enabled) return v
  const idx = v.indexOf(' - ')
  return idx === -1 ? v : v.slice(0, idx).trim()
}

// A code: starts alphanumeric, then letters / digits / dots / hyphens.
const CODE_RE = String.raw`[A-Za-z0-9][A-Za-z0-9.\-]*`
// Split a multi-value cell ONLY at a "," or ";" that is immediately followed
// by a "CODE - " token. This is the crux fix: it splits both comma- and
// semicolon-delimited arrays while leaving commas INSIDE a label untouched,
// e.g. the comma in "...[June, S. Side rips]" does not trigger a split.
const SPLIT_AT_CODE = new RegExp(String.raw`\s*[;,|]\s*(?=${CODE_RE}\s-\s)`)
// Bracketed SKU, e.g. "[PT51P-OL]" — the only reliable id in the mangled
// Lure Catalog column, whose human text was broken by an upstream comma export.
const SKU_RE = /\[([A-Za-z0-9._\-]+)\]/g

// Turn one array cell into a list of raw tokens, per the chosen format.
//  coded  -> code-anchored split, tokens look like "CODE - Label"
//  plain  -> simple split, tokens are bare names ("Spring", "Summer")
//  sku    -> every [SKU] bracket becomes a token
function splitArrayCell(value: string, format: RefFormat): string[] {
  const v = (value || '').trim()
  if (!v) return []
  if (format === 'sku') return [...v.matchAll(SKU_RE)].map((m) => m[1])
  if (format === 'plain') return v.split(/[;,|]/).map((s) => s.trim()).filter(Boolean)
  // coded (default): protects commas inside labels; falls back to the whole
  // string as a single token when no "CODE - " pattern is present.
  return v.split(SPLIT_AT_CODE).map((s) => s.trim()).filter(Boolean)
}

// Map a CSV cell to an allowed enum value, e.g. "fs - featured spot" ->
// "fs-featured-spot", "Spot" -> "spot", "Boat" -> "boat". Matches the value
// or title (raw or slugified). Falls back to the slug so data is never lost.
function enumValue(value: string, list?: EnumItem[]): string {
  const v = (value || '').trim()
  if (!list?.length) return v
  const want = slugify(v)
  for (const item of list) {
    const iv = typeof item === 'string' ? item : item.value ?? ''
    const it = typeof item === 'string' ? item : item.title ?? ''
    if (iv === v) return iv
    if (slugify(iv) === want || slugify(it) === want) return iv
  }
  return slugify(v)
}

// Guess the value-format of an array column from its sampled cells.
function sniffFormat(values: string[]): RefFormat {
  const sample = values.filter(Boolean).slice(0, 10)
  if (!sample.length) return 'coded'
  if (sample.some((v) => /\[[A-Za-z0-9._-]+\]/.test(v))) return 'sku'
  if (sample.some((v) => / - /.test(v))) return 'coded'
  return 'plain'
}

function transformValue(value: string, fieldType: string): unknown {
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  switch (fieldType) {
    case 'slug':
      return {_type: 'slug', current: trimmed}
    case 'number': {
      const num = Number(trimmed)
      return isNaN(num) ? trimmed : num
    }
    case 'boolean':
      return ['true', 'yes', '1'].includes(trimmed.toLowerCase())
    case 'reference':
      // Fallback only — resolved references are built in buildDoc.
      return {_type: 'reference', _ref: trimmed}
    case 'geopoint': {
      const [lat, lng] = trimmed.split(',').map((s) => parseFloat(s.trim()))
      if (!isNaN(lat) && !isNaN(lng)) return {_type: 'geopoint', lat, lng}
      return trimmed
    }
    case 'array':
      // Plain string array. Reference arrays are handled in buildDoc.
      return trimmed.split(/[;|]/).map((s) => s.trim()).filter(Boolean)
    default:
      return trimmed
  }
}

function autoMapColumns(csvHeaders: string[], fieldNames: string[]): Record<string, string> {
  const mapping: Record<string, string> = {}
  const normalize = (s: string) => s.toLowerCase().trim().replace(/[\s_-]/g, '')
  // Also compare with a trailing plural "s" removed, so a "Parent Lure" column
  // matches a `parentLures` field, "Mode" matches `modes`, etc.
  const singular = (s: string) => normalize(s).replace(/s$/, '')
  for (const header of csvHeaders) {
    if (fieldNames.includes(header)) {
      mapping[header] = header
      continue
    }
    const exact = fieldNames.find((f) => normalize(f) === normalize(header))
    const loose = exact || fieldNames.find((f) => singular(f) === singular(header))
    // Last resort: a single field whose normalized name is contained in the
    // header (or vice versa), e.g. "Lure Catalog Field" -> `lureCatalog`.
    let contained = loose
    if (!contained) {
      const h = normalize(header)
      const hits = fieldNames.filter((f) => {
        const n = normalize(f)
        return n.length >= 4 && (h.includes(n) || n.includes(h))
      })
      if (hits.length === 1) contained = hits[0]
    }
    mapping[header] = contained || ''
  }
  return mapping
}

// Candidate fields on the target type(s) that we can match a reference against.
// With several targets, only fields present on every target are offered.
// '_id' means "the CSV value is already the document _id" (old behavior).
function refMatchOptions(types: SchemaDefs, targets?: string[]): string[] {
  const opts = ['_id']
  const lists = (targets ?? []).map((t) =>
    (getSchema(types, t)?.fields ?? [])
      .filter((f: any) => ['string', 'slug', 'number'].includes(f.type))
      .map((f: any) => f.name as string),
  )
  if (lists.length) {
    for (const name of lists[0]) {
      if (lists.every((l: string[]) => l.includes(name))) opts.push(name)
    }
  }
  return opts
}

function defaultRefMatch(types: SchemaDefs, targets?: string[]): string {
  const opts = refMatchOptions(types, targets)
  // v2 types carry `code` (the bare join key, e.g. "S200") alongside `id` (the full
  // "S200 - Name" string). CSV cells hold bare codes, so `code` is the right match.
  if (opts.includes('code')) return 'code'
  if (opts.includes('id')) return 'id'
  if (opts.includes('slug')) return 'slug'
  if (opts.includes('title')) return 'title'
  return '_id'
}

function targetFieldType(types: SchemaDefs, targetType: string, fieldName: string): string {
  if (fieldName === '_id') return 'string'
  const s = getSchema(types, targetType)
  const f = s?.fields?.find((x: any) => x.name === fieldName)
  return f?.type || 'string'
}

// Detect the value-format of every CSV column mapped to a reference-array field.
function detectFormats(
  map: Record<string, string>,
  data: Row[],
  fieldMap: Record<string, FieldInfo>,
): Record<string, RefFormat> {
  const out: Record<string, RefFormat> = {}
  for (const [col, sf] of Object.entries(map)) {
    if (sf && fieldMap[sf]?.ofTo) out[sf] = sniffFormat(data.map((r) => r[col] || ''))
  }
  return out
}

type Pending = {_id: string; _type: string; field: string; fieldType: string; value: string}

export function BulkImportTool({tool}: {tool: Tool<{schemaTypes: SchemaDefs}>}) {
  const types = tool.options?.schemaTypes ?? []
  const client = useClient({apiVersion: '2024-01-01'})

  const importableTypes = useMemo(() => {
    return types
      .filter((t) => t && t.type === 'document')
      .map((t) => ({value: t.name, label: t.title || t.name}))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [types])

  const [docType, setDocType] = useState(importableTypes[0]?.value || '')
  const [rows, setRows] = useState<Row[]>([])
  const [csvHeaders, setCsvHeaders] = useState<string[]>([])
  const [fileName, setFileName] = useState<string>('')
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [refMatch, setRefMatch] = useState<Record<string, string>>({})
  const [refFormat, setRefFormat] = useState<Record<string, RefFormat>>({})
  const [stripPrefix, setStripPrefix] = useState(true)
  const [createStubs, setCreateStubs] = useState(false)
  const [replaceExisting, setReplaceExisting] = useState(true)
  const [strengthen, setStrengthen] = useState(false)
  const [dedupeField, setDedupeField] = useState<string>('')
  const [dedupeAction, setDedupeAction] = useState<DedupeAction>('skip')
  const [status, setStatus] = useState<string>('')
  const [importing, setImporting] = useState(false)

  // value -> resolved _id (or null), keyed by target|matchField|value. Cleared per import.
  const refCache = useRef<Map<string, string | null>>(new Map())
  // Placeholder docs to create when "create stubs" is on. Keyed by _id.
  const pendingStubs = useRef<Map<string, Pending>>(new Map())
  // Refs whose target wasn't found (written as weak, awaiting their target).
  const provisional = useRef<Set<string>>(new Set())

  const fieldMap = useMemo(() => {
    const schema = getSchema(types, docType)
    const map: Record<string, FieldInfo> = {}
    if (schema?.fields) {
      for (const f of schema.fields) {
        const entry: FieldInfo = {type: f.type}
        if (f.type === 'reference') {
          entry.to = refTargets(f)
        }
        if (f.type === 'array') {
          const inner = f.of?.[0]
          entry.ofType = inner?.type
          if (inner?.type === 'reference') entry.ofTo = refTargets(inner)
        }
        // String enums (spotType, postType) and string-array enums (platform).
        if (f.options?.list) entry.list = f.options.list
        map[f.name] = entry
      }
    }
    return map
  }, [docType, types])

  const schemaFieldNames = useMemo(() => Object.keys(fieldMap), [fieldMap])

  // Reference and reference-array fields that need resolution config.
  const referenceFields = useMemo(
    () => schemaFieldNames.filter((n) => fieldMap[n].type === 'reference' || fieldMap[n].ofTo),
    [schemaFieldNames, fieldMap],
  )

  // When the doc type changes: default the match field + value format for each
  // reference field, and if a CSV is already loaded, re-map its columns and
  // re-detect each reference column's format from the data. (Previously the
  // format was only sniffed on upload, so switching type afterwards reset bare
  // "S200; S103" cells to 'coded' and they imported as one broken token.)
  useEffect(() => {
    const match: Record<string, string> = {}
    let fmt: Record<string, RefFormat> = {}
    for (const name of referenceFields) {
      const targets = fieldMap[name].to || fieldMap[name].ofTo
      match[name] = defaultRefMatch(types, targets)
      fmt[name] = 'coded'
    }
    if (csvHeaders.length > 0) {
      const map = autoMapColumns(csvHeaders, schemaFieldNames)
      setMapping(map)
      setDedupeField('')
      fmt = {...fmt, ...detectFormats(map, rows, fieldMap)}
    }
    setRefMatch(match)
    setRefFormat(fmt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docType])

  const handleFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return
      setFileName(file.name)
      setStatus('')
      Papa.parse<Row>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const headers = results.meta.fields || []
          const data = results.data
          const map = autoMapColumns(headers, schemaFieldNames)
          setCsvHeaders(headers)
          setRows(data)
          setMapping(map)
          // Auto-detect the value-format of each reference-array column from
          // its data: bracketed [SKU] -> sku, "CODE - Label" -> coded, else plain.
          setRefFormat((prev) => ({...prev, ...detectFormats(map, data, fieldMap)}))
          setStatus(`Parsed ${data.length} rows. Map columns and import.`)
        },
        error: (err) => setStatus(`Parse error: ${err.message}`),
      })
    },
    [schemaFieldNames, fieldMap],
  )

  const updateMapping = useCallback(
    (csvCol: string, schemaField: string) => {
      setMapping((prev) => ({...prev, [csvCol]: schemaField}))
      // A column hand-mapped to a reference array gets its format sniffed too.
      if (schemaField && fieldMap[schemaField]?.ofTo) {
        setRefFormat((prev) => ({
          ...prev,
          [schemaField]: sniffFormat(rows.map((r) => r[csvCol] || '')),
        }))
      }
    },
    [fieldMap, rows],
  )

  const updateRefMatch = useCallback((field: string, matchField: string) => {
    setRefMatch((prev) => ({...prev, [field]: matchField}))
  }, [])

  const updateRefFormat = useCallback((field: string, format: RefFormat) => {
    setRefFormat((prev) => ({...prev, [field]: format}))
  }, [])

  // Resolve a raw CSV token to a real document _id.
  //  1. Strip the "CODE - Label" suffix to a bare code.
  //  2. Mint a dot-safe id from it. If that id belongs to a row in THIS
  //     import (and this doc type is a valid target), use it directly
  //     (handles cross-references regardless of order).
  //  3. Otherwise look the code up in the Content Lake by the chosen field,
  //     across every allowed target type.
  //  4. If unresolved and "create stubs" is on, register a placeholder and
  //     return its id so the reference still points somewhere real.
  const resolveRef = useCallback(
    async (
      rawValue: string,
      targets: string[] | undefined,
      matchField: string | undefined,
      importIds: Set<string>,
    ): Promise<string | null> => {
      const code = stripCode(rawValue, stripPrefix) // human code, e.g. "BB.WE.fs"
      if (!code || !targets?.length) return null
      const id = toDocId(code) // dot-safe minted id, e.g. "BB-WE-fs"

      // Cross-reference to another row in this import. Only when this import's
      // type is an allowed target, so e.g. a region code "BB" in a spot sheet
      // never resolves to a spot row that happens to mint the same id.
      if (targets.includes(docType) && importIds.has(id)) return id

      const mf = matchField || '_id'
      const cacheKey = `${targets.join('|')}|${mf}|${code}`
      if (refCache.current.has(cacheKey)) return refCache.current.get(cacheKey) || null

      let resolved: string | null = null
      if (mf === '_id') {
        // Value is already the document id — use the dot-safe form.
        resolved = id
      } else {
        // The match field exists on every target (refMatchOptions), so the
        // first target's definition gives its type.
        const ft = targetFieldType(types, targets[0], mf)
        const lookupVal = ft === 'slug' ? slugify(code) : code
        const path = ft === 'slug' ? `${mf}.current` : mf
        const query = `*[_type in $ts && ${path} == $v && !(_id in path("versions.**"))][0]._id`
        const found: string | null = await client.fetch(query, {ts: targets, v: lookupVal})
        // A doc that exists only as a draft comes back as "drafts.X". References
        // must point at the published id, never at the draft.
        resolved = found ? found.replace(/^drafts\./, '') : null

        // Not found in the dataset. Do NOT drop the reference — write a weak
        // ref to the minted id so the field still imports. It resolves the
        // moment a doc with this id exists (importing the taxonomy later, or
        // the placeholder below). Weak refs to non-existent docs are legal.
        if (!resolved) {
          provisional.current.add(`${targets.join('|')}:${id}`)
          // Only stub single-target fields: with several targets we can't know
          // which type the doc should be, and a stub of the wrong type would
          // clash when the real doc is imported under the same id.
          if (createStubs && targets.length === 1) {
            pendingStubs.current.set(id, {
              _id: id,
              _type: targets[0],
              field: mf,
              fieldType: ft,
              value: ft === 'slug' ? slugify(code) : code,
            })
          }
          resolved = id
        }
      }

      refCache.current.set(cacheKey, resolved || null)
      return resolved || null
    },
    [client, stripPrefix, createStubs, types, docType],
  )

  const buildDoc = useCallback(
    async (
      row: Row,
      importIds: Set<string>,
    ): Promise<{doc: Record<string, unknown>; unresolved: string[]}> => {
      const doc: Record<string, unknown> = {_type: docType}
      const unresolved: string[] = []

      for (const [csvCol, schemaField] of Object.entries(mapping)) {
        if (!schemaField) continue
        const value = row[csvCol]
        if (value === '' || value == null) continue
        const field = fieldMap[schemaField]
        if (!field) continue

        // Single reference — resolve to a real _id.
        if (field.type === 'reference') {
          const id = await resolveRef(value, field.to, refMatch[schemaField], importIds)
          if (id) {
            // Weak ref: Sanity requires the PUBLISHED target to exist for a
            // strong ref. We import as drafts and targets may not exist yet,
            // so weak avoids "references non-existent document" failures.
            doc[schemaField] = {_type: 'reference', _ref: id, _weak: true}
          } else {
            unresolved.push(`${schemaField}="${value.trim()}"`)
          }
          continue
        }

        // Array of references — split per the column's format, resolve each,
        // wrap with a deterministic _key (stable across re-imports).
        if (field.ofTo) {
          const parts = splitArrayCell(value, refFormat[schemaField] || 'coded')
          const refs: any[] = []
          for (let i = 0; i < parts.length; i++) {
            const part = parts[i]
            const id = await resolveRef(part, field.ofTo, refMatch[schemaField], importIds)
            if (id) {
              refs.push({_type: 'reference', _ref: id, _key: `${id}-${i}`, _weak: true})
            } else {
              unresolved.push(`${schemaField}="${part}"`)
            }
          }
          if (refs.length) doc[schemaField] = refs
          continue
        }

        // Array of plain strings (e.g. platform). Split, then snap each token
        // to its allowed enum value if the field has an options list.
        if (field.type === 'array' && field.ofType === 'string') {
          const parts = value.split(/[;,|]/).map((s) => s.trim()).filter(Boolean)
          const vals = parts.map((p) => enumValue(p, field.list))
          if (vals.length) doc[schemaField] = vals
          continue
        }

        // Unsupported array content (block / image / table) — can't come from
        // a CSV cell, so skip rather than write an invalid value.
        if (field.type === 'array') continue

        // Single string with an options list (spotType, postType): snap the
        // raw value to the matching enum value, else the Studio shows it blank.
        if (field.type === 'string' && field.list) {
          doc[schemaField] = enumValue(value, field.list)
          continue
        }

        // Image / file fields need an uploaded asset, not a string — skip.
        if (field.type === 'image' || field.type === 'file') continue

        // Everything else. The `id` field keeps its full "CODE - Label"
        // value; only the document _id is derived from the bare code.
        const transformed = transformValue(value, field.type)
        if (transformed !== undefined) doc[schemaField] = transformed
      }

      return {doc, unresolved}
    },
    [docType, mapping, fieldMap, refMatch, refFormat, stripPrefix, resolveRef],
  )

  const findExisting = useCallback(
    async (dedupeValue: string) => {
      if (!dedupeField || !dedupeValue) return null
      const field = fieldMap[dedupeField]
      if (!field) return null
      const fieldPath = field.type === 'slug' ? `${dedupeField}.current` : dedupeField
      const query = `*[_type == $type && ${fieldPath} == $value]`
      const results: any[] = await client.fetch(query, {type: docType, value: dedupeValue})
      if (!results.length) return null
      const draft = results.find((r) => r._id.startsWith('drafts.'))
      return draft || results[0]
    },
    [client, docType, dedupeField, fieldMap],
  )

  const handleImport = useCallback(async () => {
    if (!rows.length || !docType) return
    setImporting(true)
    setStatus(`Importing ${rows.length} documents...`)
    refCache.current.clear()
    pendingStubs.current.clear()
    provisional.current.clear()

    const dedupeCsvCol = Object.entries(mapping).find(([, sf]) => sf === dedupeField)?.[0]

    // First pass: collect the dot-safe id of every row's code column. Created
    // docs are keyed by this id, so cross-references inside the file resolve
    // directly (independent of row order).
    const idCol = Object.entries(mapping).find(([, sf]) => sf === 'id')?.[0]
    const idFor = (row: Row) => (idCol ? toDocId(stripCode(row[idCol] ?? '', stripPrefix)) : '')
    const importIds = new Set<string>(rows.map(idFor).filter(Boolean))

    let created = 0
    let updated = 0
    let skipped = 0
    const errors: string[] = []
    const unresolvedAll = new Set<string>()
    // Docs we wrote this run, kept so a later strengthen pass can patch them.
    const builtDocs: Record<string, unknown>[] = []

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const {doc, unresolved} = await buildDoc(row, importIds)
      unresolved.forEach((u) => unresolvedAll.add(u))

      try {
        if (dedupeField && dedupeCsvCol) {
          const dedupeValue = row[dedupeCsvCol]?.trim()
          if (dedupeValue) {
            const existing = await findExisting(dedupeValue)
            if (existing) {
              if (dedupeAction === 'skip') {
                skipped++
                continue
              }
              if (dedupeAction === 'update') {
                const baseId = existing._id.replace(/^drafts\./, '')
                doc._id = `drafts.${baseId}`
                await client.createOrReplace(doc as any)
                builtDocs.push(doc)
                updated++
                continue
              }
              // 'create' falls through
            }
          }
        }

        const id = idFor(row)
        doc._id = `drafts.${id || crypto.randomUUID()}`
        // Idempotent by default: createOrReplace overwrites a prior import of
        // the same id (and replaces any stale references). Uncheck "Replace
        // existing" to hard-create and surface an error if the id already exists.
        if (replaceExisting) {
          await client.createOrReplace(doc as any)
        } else {
          await client.create(doc as any)
        }
        builtDocs.push(doc)
        created++
      } catch (err) {
        errors.push(`Row ${i + 1}: ${(err as Error).message}`)
      }
    }

    // Create any placeholder docs collected for unresolved references. These
    // are PUBLISHED minimal docs so the spot references resolve immediately;
    // enrich them later. createIfNotExists never clobbers a real doc.
    let stubs = 0
    if (createStubs && pendingStubs.current.size) {
      for (const s of pendingStubs.current.values()) {
        try {
          const stub: Record<string, unknown> = {_id: s._id, _type: s._type, _stub: true}
          stub[s.field === '_id' ? 'code' : s.field] =
            s.fieldType === 'slug' ? {_type: 'slug', current: s.value} : s.value
          await client.createIfNotExists(stub as any)
          stubs++
        } catch (err) {
          errors.push(`Stub ${s._id}: ${(err as Error).message}`)
        }
      }
    }

    // Optional strengthen pass: remove `_weak` from references whose target now
    // exists AS A PUBLISHED document. Strong refs require a published target, so
    // we deliberately leave refs to draft-only docs (e.g. sibling spots from
    // this same import) weak — strengthening those would fail validation.
    let strengthened = 0
    if (strengthen && builtDocs.length) {
      const refArrayFields = schemaFieldNames.filter((n) => fieldMap[n].ofTo)
      // Single references (postType, parentCode, parentSpot, hostPost, ...).
      const singleRefFields = schemaFieldNames.filter((n) => fieldMap[n].type === 'reference')
      const allRefIds = new Set<string>()
      for (const d of builtDocs) {
        for (const f of refArrayFields) {
          for (const r of (d[f] as any[]) || []) if (r?._ref) allRefIds.add(r._ref)
        }
        for (const f of singleRefFields) {
          const r = d[f] as any
          if (r?._ref) allRefIds.add(r._ref)
        }
      }
      // Which of those exist as PUBLISHED docs (ids without a drafts. prefix)?
      const publishedIds: string[] = await client.fetch(`*[_id in $ids]._id`, {
        ids: [...allRefIds],
      })
      const published = new Set(publishedIds)
      for (const d of builtDocs) {
        const patch: Record<string, unknown> = {}
        for (const f of refArrayFields) {
          const arr = d[f] as any[] | undefined
          if (!Array.isArray(arr)) continue
          let touched = false
          const next = arr.map((r) => {
            if (r?._weak && r._ref && published.has(r._ref)) {
              const {_weak, ...rest} = r
              touched = true
              return rest
            }
            return r
          })
          if (touched) patch[f] = next
        }
        for (const f of singleRefFields) {
          const r = d[f] as any
          if (r?._weak && r._ref && published.has(r._ref)) {
            const {_weak, ...rest} = r
            patch[f] = rest
          }
        }
        if (Object.keys(patch).length) {
          try {
            await client.patch(d._id as string).set(patch).commit({autoGenerateArrayKeys: false})
            strengthened++
          } catch (err) {
            errors.push(`Strengthen ${d._id}: ${(err as Error).message}`)
          }
        }
      }
    }

    setImporting(false)

    const prov = provisional.current.size
    const parts: string[] = []
    if (created) parts.push(`Created ${created}`)
    if (updated) parts.push(`Updated ${updated}`)
    if (skipped) parts.push(`Skipped ${skipped}`)
    if (stubs) parts.push(`${stubs} placeholder${stubs === 1 ? '' : 's'}`)
    if (strengthened) parts.push(`Strengthened ${strengthened}`)
    if (prov) parts.push(`${prov} weak ref${prov === 1 ? '' : 's'} pending`)
    if (unresolvedAll.size) parts.push(`${unresolvedAll.size} unresolved ref${unresolvedAll.size === 1 ? '' : 's'}`)
    if (errors.length) parts.push(`${errors.length} error${errors.length === 1 ? '' : 's'}`)

    // Provisional weak refs are expected (fields still imported), not a failure.
    const hasProblems = errors.length || unresolvedAll.size
    const prefix = hasProblems ? '⚠️' : '✅'
    const detail: string[] = []
    if (prov && !createStubs) {
      detail.push(
        `${prov} ref${prov === 1 ? '' : 's'} written weak — target docs not in dataset. ` +
          `Enable "Create placeholder docs" or import those types to resolve them.`,
      )
    }
    if (unresolvedAll.size) {
      detail.push('Unresolved (left empty): ' + Array.from(unresolvedAll).slice(0, 5).join(', '))
    }
    if (errors.length) detail.push('First error: ' + errors[0])
    setStatus(`${prefix} ${parts.join(', ')}.${detail.length ? ' ' + detail.join(' | ') : ''}`)

    if (!hasProblems) {
      setRows([])
      setCsvHeaders([])
      setFileName('')
      setMapping({})
    }
  }, [
    rows,
    docType,
    mapping,
    dedupeField,
    dedupeAction,
    stripPrefix,
    createStubs,
    replaceExisting,
    strengthen,
    schemaFieldNames,
    fieldMap,
    buildDoc,
    findExisting,
    client,
  ])

  return (
    <Box padding={4}>
      <Stack gap={5}>
        <Heading size={2}>Bulk Import</Heading>

        <Card padding={4} radius={2} tone="primary" border>
          <Stack gap={3}>
            <Text size={1} weight="semibold">1. Choose document type</Text>
            <Select value={docType} onChange={(e) => setDocType(e.currentTarget.value)}>
              {importableTypes.length === 0 ? (
                <option value="">No document types found</option>
              ) : (
                importableTypes.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))
              )}
            </Select>
          </Stack>
        </Card>

        <Card padding={4} radius={2} tone="primary" border>
          <Stack gap={3}>
            <Text size={1} weight="semibold">2. Upload CSV</Text>
            <input type="file" accept=".csv" onChange={handleFile} />
            {fileName && <Text size={1} muted>Selected: {fileName} ({rows.length} rows)</Text>}
          </Stack>
        </Card>

        {csvHeaders.length > 0 && (
          <Card padding={4} radius={2} tone="primary" border>
            <Stack gap={4}>
              <Text size={1} weight="semibold">3. Map CSV columns to schema fields</Text>
              <Text size={0} muted>
                Auto-matched where names are similar. Pick "— Skip —" to ignore a column.
              </Text>
              <Stack gap={2}>
                {csvHeaders.map((header) => (
                  <Grid key={header} gridTemplateColumns={2} gap={3}>
                    <Box>
                      <Text size={1} style={{fontFamily: 'monospace'}}>{header}</Text>
                    </Box>
                    <Select
                      value={mapping[header] || ''}
                      onChange={(e) => updateMapping(header, e.currentTarget.value)}
                    >
                      <option value="">— Skip —</option>
                      {schemaFieldNames.map((f) => (
                        <option key={f} value={f}>
                          {f} (
                          {fieldMap[f].ofTo
                            ? `array<ref→${fieldMap[f].ofTo!.join(' | ')}>`
                            : fieldMap[f].to
                              ? `ref→${fieldMap[f].to!.join(' | ')}`
                              : fieldMap[f].type}
                          )
                        </option>
                      ))}
                    </Select>
                  </Grid>
                ))}
              </Stack>
            </Stack>
          </Card>
        )}

        {csvHeaders.length > 0 && referenceFields.length > 0 && (
          <Card padding={4} radius={2} tone="primary" border>
            <Stack gap={4}>
              <Text size={1} weight="semibold">4. Resolve references</Text>
              <Text size={0} muted>
                For each reference field, pick which field on the <em>target</em> document to match
                against, and how the CSV cell is shaped. The match is looked up and the real{' '}
                <code>_id</code> is written. Unresolved values are left empty unless "create
                placeholders" is on.
              </Text>

              <Flex align="center" gap={2} paddingY={1}>
                <Checkbox
                  id="strip-prefix"
                  checked={stripPrefix}
                  onChange={(e) => setStripPrefix(e.currentTarget.checked)}
                />
                <Box>
                  <Text size={1} as="label" htmlFor="strip-prefix">
                    Strip <code>CODE - Label</code> prefix before matching
                  </Text>
                  <Text size={0} muted>
                    Matches the bare code (e.g. <code>BB.WE.fx.B.C1 - Chasing Spring Birds</code> →{' '}
                    <code>BB.WE.fx.B.C1</code>). Cross-references to other rows in this file resolve
                    automatically. Dots in codes are made id-safe (<code>BB.WE.fs</code> →{' '}
                    <code>BB-WE-fs</code>).
                  </Text>
                </Box>
              </Flex>

              <Flex align="center" gap={2} paddingY={1}>
                <Checkbox
                  id="create-stubs"
                  checked={createStubs}
                  onChange={(e) => setCreateStubs(e.currentTarget.checked)}
                />
                <Box>
                  <Text size={1} as="label" htmlFor="create-stubs">
                    Create placeholder docs for unresolved references
                  </Text>
                  <Text size={0} muted>
                    Mints a minimal published document for any reference target that doesn't exist
                    yet, so every reference points somewhere real. Enrich them later; safe to re-run.
                  </Text>
                </Box>
              </Flex>

              <Flex align="center" gap={2} paddingY={1}>
                <Checkbox
                  id="strengthen"
                  checked={strengthen}
                  onChange={(e) => setStrengthen(e.currentTarget.checked)}
                />
                <Box>
                  <Text size={1} as="label" htmlFor="strengthen">
                    Strengthen references after import
                  </Text>
                  <Text size={0} muted>
                    After writing, removes the <code>weak</code> flag from references whose target
                    now exists as a <em>published</em> doc (e.g. placeholders created above). Refs to
                    draft-only docs — like sibling spots from this same import — stay weak, since a
                    strong ref needs a published target.
                  </Text>
                </Box>
              </Flex>

              <Stack gap={3}>
                {referenceFields.map((field) => {
                  const target = fieldMap[field].to || fieldMap[field].ofTo
                  const isArray = Boolean(fieldMap[field].ofTo)
                  const mapped = Object.values(mapping).includes(field)
                  return (
                    <Grid key={field} gridTemplateColumns={2} gap={3}>
                      <Box>
                        <Flex align="center" gap={2}>
                          <Text size={1} style={{fontFamily: 'monospace'}}>{field}</Text>
                          {isArray && <Badge tone="primary" fontSize={0}>array</Badge>}
                          {!mapped && <Badge tone="caution" fontSize={0}>not mapped</Badge>}
                        </Flex>
                        <Text size={0} muted>→ {target?.join(' | ')}</Text>
                      </Box>
                      <Stack gap={2}>
                        <Select
                          value={refMatch[field] || '_id'}
                          onChange={(e) => updateRefMatch(field, e.currentTarget.value)}
                        >
                          {refMatchOptions(types, target).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt === '_id' ? '_id (value is already the ID)' : `match on ${opt}`}
                            </option>
                          ))}
                        </Select>
                        {isArray && (
                          <Select
                            value={refFormat[field] || 'coded'}
                            onChange={(e) => updateRefFormat(field, e.currentTarget.value as RefFormat)}
                          >
                            <option value="coded">format: CODE - Label (comma/semicolon)</option>
                            <option value="plain">format: plain names (Spring, Summer)</option>
                            <option value="sku">format: bracketed [SKU]</option>
                          </Select>
                        )}
                      </Stack>
                    </Grid>
                  )
                })}
              </Stack>
            </Stack>
          </Card>
        )}

        {csvHeaders.length > 0 && (
          <Card padding={4} radius={2} tone="primary" border>
            <Stack gap={4}>
              <Text size={1} weight="semibold">5. Write behavior</Text>

              <Flex align="center" gap={2} paddingY={1}>
                <Checkbox
                  id="replace-existing"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.currentTarget.checked)}
                />
                <Box>
                  <Text size={1} as="label" htmlFor="replace-existing">
                    Replace existing documents (re-import safe)
                  </Text>
                  <Text size={0} muted>
                    Writes each row with <code>createOrReplace</code> keyed on its derived{' '}
                    <code>_id</code>, so re-running overwrites a previous import and clears stale
                    references instead of erroring with "document already exists". Note: this
                    replaces all fields, so Studio-only edits (e.g. Capt Mike notes) are overwritten.
                    Uncheck to hard-create.
                  </Text>
                </Box>
              </Flex>

              <Text size={0} muted>
                Deduplication (advanced): instead of keying on the derived id, match a field against
                existing documents and choose what to do.
              </Text>
              <Grid gridTemplateColumns={2} gap={3}>
                <Stack gap={2}>
                  <Label size={1}>Dedupe field</Label>
                  <Select value={dedupeField} onChange={(e) => setDedupeField(e.currentTarget.value)}>
                    <option value="">— None (key on derived id) —</option>
                    {schemaFieldNames
                      .filter((f) => ['string', 'slug', 'number'].includes(fieldMap[f].type))
                      .map((f) => (
                        <option key={f} value={f}>{f} ({fieldMap[f].type})</option>
                      ))}
                  </Select>
                </Stack>
                <Stack gap={2}>
                  <Label size={1}>When duplicate found</Label>
                  <Select
                    value={dedupeAction}
                    onChange={(e) => setDedupeAction(e.currentTarget.value as DedupeAction)}
                    disabled={!dedupeField}
                  >
                    <option value="skip">Skip — leave existing alone</option>
                    <option value="update">Update — overwrite existing</option>
                    <option value="create">Create anyway (allows duplicates)</option>
                  </Select>
                </Stack>
              </Grid>
            </Stack>
          </Card>
        )}

        {status && (
          <Card
            padding={3}
            radius={2}
            tone={status.startsWith('⚠️') ? 'caution' : status.startsWith('✅') ? 'positive' : 'primary'}
          >
            <Text size={1}>{status}</Text>
          </Card>
        )}

        {rows.length > 0 && (
          <Stack gap={3}>
            <Text size={1} weight="semibold">Preview (first 5 rows)</Text>
            <Card padding={3} radius={2} border overflow="auto">
              <table style={{width: '100%', borderCollapse: 'collapse', fontSize: 13}}>
                <thead>
                  <tr>
                    {csvHeaders.map((h) => (
                      <th key={h} style={{textAlign: 'left', padding: 4, borderBottom: '1px solid #ddd'}}>
                        {h}
                        {mapping[h] ? (
                          <div style={{fontSize: 11, color: '#999', fontWeight: 400}}>→ {mapping[h]}</div>
                        ) : (
                          <div style={{fontSize: 11, color: '#c00', fontWeight: 400}}>(skipped)</div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 5).map((row, i) => (
                    <tr key={i}>
                      {csvHeaders.map((h) => (
                        <td key={h} style={{padding: 4, borderBottom: '1px solid #eee'}}>{row[h]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Flex>
              <Button
                text={importing ? 'Importing...' : `Import ${rows.length} rows`}
                tone="primary"
                disabled={importing || !docType}
                onClick={handleImport}
              />
            </Flex>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}
