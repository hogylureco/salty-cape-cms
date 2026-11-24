// Portable Text definitions for v2 body fields.
// Only the block types the front end renders (mds/sanity-field-inventory.md, "Portable Text block types"):
// styles normal, h1-h4, blockquote; bullet and number lists; the listed marks; richTableBlock;
// and image on reports only. Anything else would be skipped by the renderers.
import {defineArrayMember, defineField} from 'sanity'

const block = defineArrayMember({
  type: 'block',
  styles: [
    {title: 'Normal', value: 'normal'},
    {title: 'H1', value: 'h1'},
    {title: 'H2', value: 'h2'},
    {title: 'H3', value: 'h3'},
    {title: 'H4', value: 'h4'},
    {title: 'Quote', value: 'blockquote'},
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

const richTable = defineArrayMember({type: 'richTableBlock'})

const reportImage = defineArrayMember({
  type: 'image',
  options: {hotspot: true},
  fields: [
    defineField({name: 'alt', title: 'Alt Text', type: 'string'}),
    defineField({name: 'caption', title: 'Caption', type: 'string'}),
  ],
})

/** Body content for every type except report. */
export const bodyMembers = [block, richTable]

/** Report bodies may also carry images. */
export const reportBodyMembers = [block, richTable, reportImage]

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
