// Portable Text definitions for v2 body fields.
//
// Built for the import pages (SC Heading System Spec v1.4): content-only HTML whose blocks map
// one-to-one onto what is defined here. The HTML importer (tools/htmlImport) writes exactly these
// shapes:
//
//   HTML                                         Portable Text
//   <h2|h3|h4 id="…">                            block, style h2-h4, plus `anchor` (the id, no "#")
//   <p data-kind="code-line">                    block, style `codeLine`
//   <table>                                      richTableBlock (sanity-plugin-rich-table)
//   <figure><img …><figcaption>                  figure {url, alt, caption, role, match}
//   <iframe src="youtube.com/embed/ID">          youtube {videoId, url, title, caption, match}
//   <figure data-kind="video"><iframe>…          youtube, with the figcaption as caption
//   <iframe src="maps.google.com/…">             mapEmbed {url, title}
//   <aside data-kind="…">                        callout {kind, image, body}
//
// `anchor` on heading blocks: Sanity's block type cannot declare extra fields, so the anchor is a
// plain property on the block. The editor keeps it, but Studio has no input for it. Anchors never
// change when a heading's text does (spec v1.4), so they are set by the import only.
//
// Images stay on their ImageKit / Shopify CDN URLs (figure.url), like every other v2 image field
// (imageURL, partGraphics, featuredDiagramUrl). Reports also accept uploaded image assets.
//
// Keep this file free of imports other than 'sanity': the importer's tests load it directly.
import {defineArrayMember, defineField, defineType} from 'sanity'

/** Figure roles from the page's `data-kind`. A figure with no role is a plain image (plates, diagrams). */
export const FIGURE_ROLES = ['hero', 'hero-lure', 'fish', 'action', 'bait']

/**
 * Callout kinds from `<aside data-kind>`. Spec v1.4 section 1.1 lists 11; these are the 8 the
 * sample pages use. Values are not restricted, so a kind missing here still imports.
 */
export const CALLOUT_KINDS = [
  {title: 'Note', value: 'note'},
  {title: 'Takeaway', value: 'takeaway'},
  {title: 'Output', value: 'output'},
  {title: "Capt. Mike", value: 'capt-mike'},
  {title: 'Challenge', value: 'challenge'},
  {title: 'Local', value: 'local'},
  {title: 'Conservation', value: 'conservation'},
  {title: 'Sources', value: 'sources'},
]

const httpUrl = (name: string, title: string, required = false) =>
  defineField({
    name,
    title,
    type: 'url',
    validation: (Rule) => {
      const r = Rule.uri({scheme: ['http', 'https']})
      return required ? r.required() : r
    },
  })

const block = defineArrayMember({
  type: 'block',
  styles: [
    {title: 'Normal', value: 'normal'},
    {title: 'H1', value: 'h1'},
    {title: 'H2', value: 'h2'},
    {title: 'H3', value: 'h3'},
    {title: 'H4', value: 'h4'},
    {title: 'Quote', value: 'blockquote'},
    {title: 'Code line', value: 'codeLine'},
  ],
  lists: [
    {title: 'Bullet', value: 'bullet'},
    {title: 'Numbered', value: 'number'},
  ],
  marks: {
    decorators: [
      {title: 'Strong', value: 'strong'},
      {title: 'Emphasis', value: 'em'},
      {title: 'Code', value: 'code'},
      {title: 'Underline', value: 'underline'},
      {title: 'Strike', value: 'strike-through'},
    ],
    annotations: [
      {
        name: 'link',
        type: 'object',
        title: 'Link',
        fields: [
          defineField({
            name: 'href',
            type: 'url',
            title: 'URL',
            // Links starting with / or # are internal on the front end.
            validation: (Rule) =>
              Rule.uri({allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel']}),
          }),
        ],
      },
    ],
  },
})

/** An image on its CDN URL, with its role on the page. */
export const figureType = defineType({
  name: 'figure',
  title: 'Figure',
  type: 'object',
  fields: [
    httpUrl('url', 'Image URL', true),
    defineField({name: 'alt', title: 'Alt Text', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
    defineField({
      name: 'role',
      title: 'Role',
      type: 'string',
      description: 'From the page’s data-kind. Empty for a plain image (plates, diagrams).',
      options: {list: FIGURE_ROLES},
    }),
    defineField({name: 'match', title: 'Match', type: 'string', description: 'From the page’s data-match.'}),
  ],
  preview: {
    select: {title: 'caption', alt: 'alt', role: 'role', url: 'url'},
    prepare: ({title, alt, role, url}) => ({
      title: title || alt || url,
      subtitle: ['Figure', role].filter(Boolean).join(' · '),
    }),
  },
})

/** A YouTube video. */
export const youtubeType = defineType({
  name: 'youtube',
  title: 'YouTube Video',
  type: 'object',
  fields: [
    defineField({name: 'videoId', title: 'Video ID', type: 'string', validation: (Rule) => Rule.required()}),
    httpUrl('url', 'Embed URL'),
    defineField({name: 'title', title: 'Title', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
    defineField({name: 'match', title: 'Match', type: 'string', description: 'From the page’s data-match.'}),
  ],
  preview: {
    select: {title: 'title', videoId: 'videoId', caption: 'caption'},
    prepare: ({title, videoId, caption}) => ({title: title || videoId, subtitle: caption || `YouTube · ${videoId}`}),
  },
})

/** A map embed (the Google Maps satellite view on shore spot pages). */
export const mapEmbedType = defineType({
  name: 'mapEmbed',
  title: 'Map Embed',
  type: 'object',
  fields: [httpUrl('url', 'Embed URL', true), defineField({name: 'title', title: 'Title', type: 'string'})],
  preview: {select: {title: 'title', subtitle: 'url'}},
})

/** A callout box. Its body is text only: paragraphs, lists, code lines. */
export const calloutType = defineType({
  name: 'callout',
  title: 'Callout',
  type: 'object',
  fields: [
    defineField({
      name: 'kind',
      title: 'Kind',
      type: 'string',
      options: {list: CALLOUT_KINDS},
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'image',
      title: 'Opening Image',
      type: 'figure',
      description: 'A logo the callout opens with, such as the Hogy #hookone inset.',
    }),
    defineField({name: 'body', title: 'Body', type: 'array', of: [block]}),
  ],
  preview: {
    select: {kind: 'kind', body: 'body'},
    prepare: ({kind, body}) => {
      const first = (body ?? []).find((b: any) => b?._type === 'block')
      const text = (first?.children ?? []).map((c: any) => c?.text ?? '').join('')
      return {title: text.slice(0, 80) || 'Callout', subtitle: `Callout · ${kind ?? '?'}`}
    },
  },
})

/** Object types the body fields use; registered in the v2 schema (see shared/objects.ts). */
export const portableTextObjectTypes = [figureType, youtubeType, mapEmbedType, calloutType]

const richTable = defineArrayMember({type: 'richTableBlock'})

const reportImage = defineArrayMember({
  type: 'image',
  options: {hotspot: true},
  fields: [
    defineField({name: 'alt', title: 'Alt Text', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
  ],
})

const bodyObjects = [
  defineArrayMember({type: 'figure'}),
  defineArrayMember({type: 'youtube'}),
  defineArrayMember({type: 'mapEmbed'}),
  defineArrayMember({type: 'callout'}),
]

/** Body content for every type except report. */
export const bodyMembers = [block, richTable, ...bodyObjects]

/** Report bodies may also carry uploaded images. */
export const reportBodyMembers = [block, richTable, ...bodyObjects, reportImage]

/** A Portable Text field. */
export function ptField(name: string, title: string, opts: {group?: string; report?: boolean} = {}) {
  return defineField({
    name,
    title,
    type: 'array',
    group: opts.group,
    of: opts.report ? reportBodyMembers : bodyMembers,
  })
}
