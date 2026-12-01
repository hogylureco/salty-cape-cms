// Named object types used by several v2 document types.
import {defineField, defineType} from 'sanity'

import {portableTextObjectTypes, ptField} from './portableText.ts'

/** An E or O factor code, pointing at its section of a long system article (D2). */
export const factorRefType = defineType({
  name: 'factorRef',
  title: 'Factor',
  type: 'object',
  fields: [
    defineField({name: 'code', title: 'Code', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'name', title: 'Name', type: 'string'}),
    defineField({
      name: 'page',
      title: 'Page',
      type: 'reference',
      to: [{type: 'systemArticle'}],
      description: 'The Part 2 or Part 3 long page that explains this code.',
    }),
    defineField({
      name: 'anchor',
      title: 'Anchor',
      type: 'string',
      description: 'Section anchor on that page, without "#". Empty until the sheet maps codes to sections.',
    }),
  ],
  preview: {
    select: {code: 'code', name: 'name', anchor: 'anchor'},
    prepare: ({code, name, anchor}) => ({
      title: [code, name].filter(Boolean).join(' - '),
      subtitle: anchor ? `#${anchor}` : 'no anchor',
    }),
  },
})

/** A section of a long page, with its anchor stored as data (plan 5.4). */
export const articleSectionType = defineType({
  name: 'articleSection',
  title: 'Section',
  type: 'object',
  fields: [
    defineField({name: 'title', title: 'Title', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({
      name: 'anchor',
      title: 'Anchor',
      type: 'string',
      description: 'Without "#", for example `s1-wind`.',
      validation: (Rule) =>
        Rule.required().regex(/^[A-Za-z0-9_-]+$/, {name: 'anchor (letters, digits, - and _)'}),
    }),
    defineField({
      name: 'codes',
      title: 'Codes',
      type: 'array',
      of: [{type: 'string'}],
      description: 'Factor or approach codes covered in this section.',
    }),
    ptField('body', 'Body'),
  ],
  preview: {
    select: {title: 'title', anchor: 'anchor'},
    prepare: ({title, anchor}) => ({title, subtitle: anchor ? `#${anchor}` : undefined}),
  },
})

/** Micro season dates: no year (D7). */
export const monthDayType = defineType({
  name: 'monthDay',
  title: 'Month and day',
  type: 'object',
  options: {columns: 2},
  fields: [
    defineField({
      name: 'month',
      title: 'Month',
      type: 'number',
      validation: (Rule) => Rule.required().integer().min(1).max(12),
    }),
    defineField({
      name: 'day',
      title: 'Day',
      type: 'number',
      validation: (Rule) => Rule.required().integer().min(1).max(31),
    }),
  ],
})

/** A boat ramp near a spot, with its distance (D6). */
export const boatRampLinkType = defineType({
  name: 'boatRampLink',
  title: 'Boat Ramp',
  type: 'object',
  fields: [
    defineField({
      name: 'ramp',
      title: 'Ramp',
      type: 'reference',
      to: [{type: 'spot'}],
      options: {filter: 'pageType == "Boat Ramp"'},
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'distance', title: 'Distance', type: 'number'}),
    defineField({
      name: 'unit',
      title: 'Unit',
      type: 'string',
      options: {list: ['mi', 'nm'], layout: 'radio', direction: 'horizontal'},
    }),
  ],
  preview: {
    select: {title: 'ramp.name', distance: 'distance', unit: 'unit'},
    prepare: ({title, distance, unit}) => ({
      title,
      subtitle: distance != null ? `${distance} ${unit ?? ''}`.trim() : undefined,
    }),
  },
})

export const objectTypes = [
  factorRefType,
  articleSectionType,
  monthDayType,
  boatRampLinkType,
  ...portableTextObjectTypes,
]
