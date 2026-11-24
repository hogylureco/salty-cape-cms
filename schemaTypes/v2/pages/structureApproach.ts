// Part 4: structure, approach. Part 5 lookup pages: techniqueRetrieve. Plan 4.3.
import {defineField} from 'sanity'

import {partGraphicsField, refArrayField, refField, urlField} from '../shared/fields'
import {pageType, str, text} from '../shared/page'
import {ptField} from '../shared/portableText'

const TAG_ONLY = 'Tag only (no page)'

const diagramFields = () => [
  urlField('featuredDiagramUrl', 'Featured Diagram URL'),
  str('featuredDiagramCaption', 'Featured Diagram Caption'),
]

export const structureType = pageType({
  name: 'structure',
  title: 'Structure',
  pageTypes: ['structure', TAG_ONLY],
  fields: [
    refField('parentCode', 'Parent', ['structure']),
    text('p4Post', 'P4 Post', 'sheet'),
    ...diagramFields(),
    urlField('progressBarUrl', 'Progress Bar URL'),
    partGraphicsField(),
  ],
  body: [
    ptField('description', 'Description'),
    defineField({
      name: 'sections',
      title: 'Sections',
      type: 'array',
      description: "The long structure post's approaches, each with its anchor.",
      of: [{type: 'articleSection'}],
    }),
  ],
})

export const approachType = pageType({
  name: 'approach',
  title: 'Approach',
  pageTypes: ['approach', TAG_ONLY],
  fields: [
    refField('parentCode', 'Parent', ['approach']),
    text('p4Post', 'P4 Post', 'sheet'),
    refField('hostPost', 'Host Post', ['structure', 'systemArticle']),
    str('hostAnchor', 'Host Anchor'),
    refArrayField('approachRod', 'Approach Rods', ['rod']),
    ...diagramFields(),
    urlField('progressBarUrl', 'Progress Bar URL'),
    partGraphicsField(),
  ],
  body: [ptField('description', 'Description')],
})

export const techniqueRetrieveType = pageType({
  name: 'techniqueRetrieve',
  title: 'Technique / Retrieve',
  pageTypes: ['techniqueRetrieve'],
  fields: [refField('parentCode', 'Parent', ['techniqueRetrieve']), ...diagramFields()],
  body: [ptField('description', 'Description')],
})
