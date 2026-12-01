/**
 * Import HTML pages — Sanity Studio custom tool (v2 workspace)
 *
 * Drop any number of import pages (SC Heading System Spec v1.4: content-only HTML with an sc-id in
 * the head). Each page fills the body of the document the sheet already created:
 *
 *   1. parsePage.ts     — the file becomes plain JSON: sc-id, lead, H2 sections, H3 subsections.
 *   2. importPages.ts   — its code is looked up across every page type (drafts and published).
 *   3. planBody.ts      — the parts of the page are routed to that type's fields.
 *   4. toPortableText.ts / buildRecords.ts — converted to Portable Text against this Studio's
 *                         schema, sections merged with the ones the sheet loaded, validated.
 *   5. importPages.ts   — the ticked pages are written to their documents' drafts. Nothing is
 *                         created and nothing is published.
 */
import {useCallback, useMemo, useState, type ChangeEvent, type DragEvent} from 'react'
import {useClient, useSchema} from 'sanity'
import {IntentLink} from 'sanity/router'
import {PortableText, type PortableTextComponents} from '@portabletext/react'
import {Badge, Box, Button, Card, Checkbox, Flex, Heading, Spinner, Stack, Text} from '@sanity/ui'
import {useToast} from '@sanity/ui/toast'
import {DownloadIcon} from '@sanity/icons/Download'
import {PlayIcon} from '@sanity/icons/Play'
import {UploadIcon} from '@sanity/icons/Upload'
import {API_VERSION} from '../shared/importDocuments'
import {parsePage, type PageJson} from './parsePage'
import {buildPageRecord, type PageRecord} from './buildRecords'
import {findTargets, importPages, type Lookup, type PageOutcome} from './importPages'

const CLIENT_OPTIONS = {apiVersion: API_VERSION}
const browserParse = (h: string) => new DOMParser().parseFromString(h, 'text/html')

interface Row {
  page: PageJson
  lookup: Lookup
  record: PageRecord | null
  duplicateOf?: string // another file with the same sc-id code
}

const writable = (r: Row) => Boolean(r.record?.target && !r.lookup.problem && !r.duplicateOf && !r.record.validation.errors.length)

/* ------------------------------------------------------------------ */
/* preview                                                             */
/* ------------------------------------------------------------------ */

const cellStyle = {border: '1px solid var(--card-border-color, #ccc)', padding: '4px 8px', verticalAlign: 'top'}

const preview: PortableTextComponents = {
  types: {
    figure: ({value}: any) => (
      <figure style={{margin: '8px 0'}}>
        <img src={value.url} alt={value.alt ?? ''} style={{maxWidth: 320, maxHeight: 200, display: 'block'}} />
        <figcaption style={{fontSize: 12, opacity: 0.7}}>
          {[value.role && `[${value.role}]`, value.caption].filter(Boolean).join(' ')}
        </figcaption>
      </figure>
    ),
    youtube: ({value}: any) => (
      <Card padding={2} radius={2} tone="primary" border style={{margin: '8px 0'}}>
        <Flex gap={3} align="center">
          <img src={`https://i.ytimg.com/vi/${value.videoId}/mqdefault.jpg`} alt="" style={{width: 160}} />
          <Text size={1}>
            ▶ {value.title || value.videoId}
            {value.caption ? ` — ${value.caption}` : ''}
          </Text>
        </Flex>
      </Card>
    ),
    mapEmbed: ({value}: any) => (
      <Card padding={2} radius={2} tone="positive" border style={{margin: '8px 0'}}>
        <Text size={1}>🗺 Map: {value.title || value.url}</Text>
      </Card>
    ),
    callout: ({value}: any) => (
      <Card padding={3} radius={2} tone="caution" border style={{margin: '8px 0'}}>
        <Stack gap={2}>
          <Text size={0} weight="semibold">
            CALLOUT · {value.kind}
          </Text>
          {value.image?.url && <img src={value.image.url} alt={value.image.alt ?? ''} style={{maxWidth: 120}} />}
          <div style={{fontSize: 13}}>
            <PortableText value={value.body ?? []} components={preview} />
          </div>
        </Stack>
      </Card>
    ),
    richTableBlock: ({value}: any) => (
      <table style={{borderCollapse: 'collapse', margin: '8px 0', fontSize: 12}}>
        {value?.hasColumnTitles && (
          <thead>
            <tr>
              {(value.columnHeaders ?? []).map((h: any) => (
                <th key={h._key} style={{...cellStyle, textAlign: 'left'}}>
                  {h.title}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {(value?.rows ?? []).map((r: any) => (
            <tr key={r._key}>
              {(r.cells ?? []).map((c: any) => (
                <td key={c._key} style={cellStyle}>
                  <PortableText value={c.content ?? []} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    ),
  },
  block: {
    codeLine: ({children}) => <p style={{fontFamily: 'monospace', fontSize: 12}}>{children}</p>,
  },
}

/** Headings show their anchor, so a reviewer can see it survived. */
function withAnchors(blocks: any[]): any[] {
  return blocks.map((b) =>
    b?._type === 'block' && b.anchor
      ? {...b, children: [...(b.children ?? []), {_type: 'span', _key: `${b._key}-a`, text: `  #${b.anchor}`, marks: ['code']}]}
      : b,
  )
}

function FieldPreview({record}: {record: PageRecord}) {
  const fields = Object.entries(record.fields).filter(([f]) => f !== 'sections')
  return (
    <Stack gap={4}>
      {fields.map(([field, blocks]) => (
        <Card key={field} padding={3} radius={2} border>
          <Stack gap={3}>
            <Text size={1} weight="semibold">
              {field}
            </Text>
            <div style={{fontSize: 14, lineHeight: 1.5}}>
              <PortableText value={withAnchors(blocks)} components={preview} />
            </div>
          </Stack>
        </Card>
      ))}
      {(record.fields.sections ?? []).map((s: any) => (
        <Card key={s._key} padding={3} radius={2} border tone={s.body?.length ? 'default' : 'transparent'}>
          <Stack gap={3}>
            <Text size={1} weight="semibold">
              sections › {s.title} <code>#{s.anchor}</code>
              {s.codes?.length ? ` · ${s.codes.join(', ')}` : ''}
            </Text>
            <div style={{fontSize: 14, lineHeight: 1.5}}>
              {s.body?.length ? <PortableText value={withAnchors(s.body)} components={preview} /> : <Text size={1} muted>(no body in this page: kept as it is)</Text>}
            </div>
          </Stack>
        </Card>
      ))}
    </Stack>
  )
}

/* ------------------------------------------------------------------ */
/* tool                                                                */
/* ------------------------------------------------------------------ */

function saveJson(data: unknown, name: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'})
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function statusOf(row: Row): {tone: 'positive' | 'caution' | 'critical' | 'default'; text: string} {
  if (row.duplicateOf) return {tone: 'critical', text: `same code as ${row.duplicateOf}`}
  if (row.lookup.problem) return {tone: 'critical', text: row.lookup.problem}
  if (!row.record) return {tone: 'critical', text: 'not converted'}
  if (row.record.validation.errors.length) return {tone: 'critical', text: `${row.record.validation.errors.length} errors`}
  const t = row.record.target!
  const where = t.hasDraft ? 'updates the draft' : 'new draft from published'
  return {tone: row.record.warnings.length ? 'caution' : 'positive', text: where}
}

export function HtmlPageImport() {
  const client = useClient(CLIENT_OPTIONS)
  const schema = useSchema()
  const toast = useToast()

  const [rows, setRows] = useState<Row[]>([])
  const [skip, setSkip] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [outcomes, setOutcomes] = useState<PageOutcome[] | null>(null)

  const loadFiles = useCallback(
    async (list: FileList | File[]) => {
      const files = Array.from(list).filter((f) => /\.html?$/i.test(f.name))
      if (!files.length) {
        toast.push({status: 'error', title: 'Choose .html files'})
        return
      }
      setBusy(`Reading ${files.length} file${files.length === 1 ? '' : 's'}…`)
      setOutcomes(null)
      setOpen(null)
      try {
        const pages = await Promise.all(files.map(async (f) => parsePage(await f.text(), f.name, browserParse)))
        pages.sort((a, b) => a.fileName.localeCompare(b.fileName))
        setBusy('Finding the documents…')
        const lookups = await findTargets(client, [...new Set(pages.map((p) => p.code).filter(Boolean))])
        setBusy('Converting…')
        const firstFile = new Map<string, string>()
        const next: Row[] = pages.map((page) => {
          const lookup: Lookup = page.code
            ? (lookups.get(page.code) ?? {target: null, type: ''})
            : {target: null, type: '', problem: 'No sc-id in the head.'}
          const duplicateOf = page.code && firstFile.has(page.code) ? firstFile.get(page.code) : undefined
          if (page.code && !duplicateOf) firstFile.set(page.code, page.fileName)
          // Convert even without a document, so the page can be checked before the sheet is loaded.
          const record = lookup.type ? buildPageRecord(page, lookup.type, lookup.target, schema, browserParse) : null
          return {page, lookup, record, duplicateOf}
        })
        setRows(next)
        setSkip(new Set())
      } catch (e: any) {
        toast.push({status: 'error', title: 'Could not read the files', description: e?.message ?? String(e)})
      } finally {
        setBusy(null)
      }
    },
    [client, schema, toast],
  )

  const onPick = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files
      if (files?.length) loadFiles(Array.from(files))
      e.target.value = ''
    },
    [loadFiles],
  )
  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault()
      setDragging(false)
      if (e.dataTransfer.files?.length) loadFiles(e.dataTransfer.files)
    },
    [loadFiles],
  )

  const chosen = useMemo(() => rows.filter((r) => writable(r) && !skip.has(r.page.fileName)), [rows, skip])
  const counts = useMemo(
    () => ({
      ready: rows.filter(writable).length,
      blocked: rows.filter((r) => !writable(r)).length,
      warned: rows.filter((r) => writable(r) && r.record!.warnings.length).length,
    }),
    [rows],
  )

  const runImport = useCallback(async () => {
    if (!chosen.length) return
    setBusy('Importing…')
    try {
      const out = await importPages(client, schema, chosen.map((r) => r.record!), setBusy)
      setOutcomes(out)
      const done = out.filter((o) => o.decision.action !== 'hold').length
      toast.push({status: done === chosen.length ? 'success' : 'warning', title: `Wrote ${done} of ${chosen.length} pages to drafts`})
    } catch (e: any) {
      toast.push({status: 'error', title: 'Import failed', description: e?.message ?? String(e)})
    } finally {
      setBusy(null)
    }
  }, [chosen, client, schema, toast])

  const download = useCallback(() => {
    const data = rows
      .filter((r) => r.record)
      .map((r) => ({_type: r.record!.type, match: r.record!.target?.id ?? r.page.id, fields: r.record!.fields}))
    saveJson(data, `html-pages-${new Date().toISOString().slice(0, 10)}.json`)
  }, [rows])

  const outcomeOf = (fileName: string) => outcomes?.find((o) => o.fileName === fileName)

  return (
    <Box padding={4} style={{maxWidth: 1200, margin: '0 auto'}}>
      <Stack gap={4}>
        <Stack gap={3}>
          <Heading size={3}>Import HTML pages</Heading>
          <Text size={1} muted>
            Drop the import pages: any number, any page type. Each page fills the body of the document whose code matches its
            sc-id, so load the sheet first. Spots: the lead goes to Intro, the seven parts to their fields by H2 id, and any
            other H2 (Safety &amp; Access, a Loop page’s sections) to Other Sections. Structure posts: each approach under
            “Approaches” fills its section; the rest is the Description. Long system articles: each H2 fills its section;
            the lead and intro are the Description. Every other page is its Description. Only the fields a page fills are
            replaced, in the draft. Nothing is created or published.
          </Text>
        </Stack>

        <Card
          padding={5}
          radius={3}
          border
          tone={dragging ? 'primary' : 'default'}
          style={{borderStyle: 'dashed'}}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <Flex direction="column" align="center" gap={3}>
            <UploadIcon style={{fontSize: 32}} />
            <Text size={2}>{busy ?? 'Drop .html pages here'}</Text>
            {busy ? (
              <Spinner />
            ) : (
              <Button as="label" text="Choose .html files" mode="ghost" tone="primary" style={{cursor: 'pointer'}}>
                <input type="file" accept=".html,.htm,text/html" multiple hidden onChange={onPick} />
              </Button>
            )}
          </Flex>
        </Card>

        {rows.length > 0 && (
          <>
            <Flex gap={3} align="center" wrap="wrap">
              <Text size={1}>
                {rows.length} pages · <strong>{counts.ready}</strong> ready{counts.warned ? ` (${counts.warned} with notes)` : ''}
                {counts.blocked ? ` · ${counts.blocked} cannot be written` : ''}
              </Text>
              <Box flex={1} />
              <Button icon={DownloadIcon} text="Download JSON" mode="ghost" onClick={download} disabled={Boolean(busy)} />
              <Button
                icon={PlayIcon}
                text={`Import ${chosen.length} page${chosen.length === 1 ? '' : 's'} to drafts`}
                tone="primary"
                onClick={runImport}
                disabled={!chosen.length || Boolean(busy)}
              />
            </Flex>

            <Card radius={2} border>
              <table style={{width: '100%', borderCollapse: 'collapse', fontSize: 13}}>
                <thead>
                  <tr style={{textAlign: 'left'}}>
                    <th style={{padding: 8}}>
                      <Checkbox
                        checked={chosen.length === counts.ready && counts.ready > 0}
                        indeterminate={chosen.length > 0 && chosen.length < counts.ready}
                        onChange={() => setSkip(chosen.length ? new Set(rows.map((r) => r.page.fileName)) : new Set())}
                      />
                    </th>
                    <th style={{padding: 8}}>Page</th>
                    <th style={{padding: 8}}>Document</th>
                    <th style={{padding: 8}}>Fields</th>
                    <th style={{padding: 8}}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const name = row.page.fileName
                    const status = statusOf(row)
                    const outcome = outcomeOf(name)
                    const t = row.record?.target ?? row.lookup.target
                    return (
                      <tr key={name} style={{borderTop: '1px solid var(--card-border-color, #ddd)', verticalAlign: 'top'}}>
                        <td style={{padding: 8}}>
                          <Checkbox
                            checked={writable(row) && !skip.has(name)}
                            disabled={!writable(row)}
                            onChange={() =>
                              setSkip((prev) => {
                                const s = new Set(prev)
                                if (s.has(name)) s.delete(name)
                                else s.add(name)
                                return s
                              })
                            }
                          />
                        </td>
                        <td style={{padding: 8, maxWidth: 320}}>
                          <Stack gap={2}>
                            <Text size={1} weight="semibold">
                              {row.page.id || '(no sc-id)'}
                            </Text>
                            <Text size={0} muted>
                              {name}
                              {row.page.meta['sc-version'] ? ` · ${row.page.meta['sc-version']}` : ''}
                            </Text>
                          </Stack>
                        </td>
                        <td style={{padding: 8}}>
                          <Stack gap={2}>
                            <Text size={1}>
                              {row.lookup.type || '?'}
                              {t?.pageType ? ` · ${t.pageType}` : ''}
                            </Text>
                            {t && (
                              <Text size={0}>
                                <IntentLink intent="edit" params={{id: t.baseId, type: t.type}}>
                                  {t.baseId}
                                </IntentLink>
                              </Text>
                            )}
                          </Stack>
                        </td>
                        <td style={{padding: 8}}>
                          <Stack gap={2}>
                            {(row.record?.summary ?? []).map((s) => (
                              <Text key={s.field} size={0}>
                                {s.label}
                              </Text>
                            ))}
                          </Stack>
                        </td>
                        <td style={{padding: 8, maxWidth: 260}}>
                          <Stack gap={2}>
                            <Badge tone={status.tone} style={{whiteSpace: 'normal'}}>
                              {status.text}
                            </Badge>
                            {outcome && (
                              <Badge tone={outcome.decision.action === 'hold' ? 'critical' : 'positive'} style={{whiteSpace: 'normal'}}>
                                {outcome.decision.action === 'hold' ? `not written: ${outcome.decision.label}` : 'written'}
                              </Badge>
                            )}
                            {row.record && (
                              <Button
                                fontSize={1}
                                padding={2}
                                mode="bleed"
                                text={open === name ? 'Hide' : `Review${row.record.warnings.length ? ` (${row.record.warnings.length} notes)` : ''}`}
                                onClick={() => setOpen(open === name ? null : name)}
                              />
                            )}
                          </Stack>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Card>

            {open &&
              (() => {
                const row = rows.find((r) => r.page.fileName === open)
                if (!row?.record) return null
                const rec = row.record
                return (
                  <Card padding={4} radius={2} border>
                    <Stack gap={4}>
                      <Heading size={1}>{row.page.id}</Heading>
                      {[...rec.validation.errors, ...rec.warnings].length > 0 && (
                        <Card padding={3} radius={2} tone={rec.validation.errors.length ? 'critical' : 'caution'} border>
                          <Stack gap={2}>
                            {[...rec.validation.errors, ...rec.warnings, ...rec.validation.warnings].map((m, i) => (
                              <Text key={i} size={1}>
                                {m}
                              </Text>
                            ))}
                          </Stack>
                        </Card>
                      )}
                      <Stack gap={2}>
                        <Text size={1} weight="semibold">
                          Where each part of the page goes
                        </Text>
                        {rec.plan.routes.map((r, i) => (
                          <Text key={i} size={1}>
                            {r.from} → <code>{r.to}</code>
                          </Text>
                        ))}
                      </Stack>
                      <FieldPreview record={rec} />
                    </Stack>
                  </Card>
                )
              })()}
          </>
        )}
      </Stack>
    </Box>
  )
}
