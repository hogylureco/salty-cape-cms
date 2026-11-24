// systemArticle (D8): replaces `historical`, `environmental` and `observational`, and holds the
// two Part 4 library pages (P4-OF-LIB, P4-WC-LIB). Long pages keep their sections as data (plan 5.4).
import {defineField} from 'sanity'

import {partGraphicsField, urlField} from '../shared/fields'
import {num, pageType, text} from '../shared/page'
import {ptField} from '../shared/portableText'

export const SYSTEM_ARTICLE_PAGE_TYPES = [
  'The Foundation',
  'The Report Tool',
  'System article (long form)',
  'System article (library page)',
]

export const systemArticleType = pageType({
  name: 'systemArticle',
  title: 'System Article',
  pageTypes: SYSTEM_ARTICLE_PAGE_TYPES,
  fields: [
    defineField({
      name: 'part',
      title: 'Part',
      type: 'string',
      options: {
        list: [
          {title: 'P1 - Historical', value: 'P1'},
          {title: 'P2 - Environmental Factors', value: 'P2'},
          {title: 'P3 - Observational Factors', value: 'P3'},
          {title: 'P4 - Structure & Approach', value: 'P4'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      validation: (Rule) => Rule.required(),
    }),
    num('postNumber', 'Post Number'),
    num('sectionCount', 'Section Count'),
    text('sourceSections', 'Source Sections', 'sheet'),
    urlField('progressBarUrl', 'Progress Bar URL'),
    partGraphicsField(),
  ],
  body: [
    ptField('description', 'Body / Intro'),
    defineField({name: 'sections', title: 'Sections', type: 'array', of: [{type: 'articleSection'}]}),
  ],
})
