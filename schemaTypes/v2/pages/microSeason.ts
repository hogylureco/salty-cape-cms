// microSeason (SYS P1 microSeason + LOC P1 microSeason). Plan 4.3.
// Slugs keep the `parent/region` form: the front end derives parent, children and siblings by splitting on "/".
import {defineField} from 'sanity'

import {refArrayField, refField, urlField} from '../shared/fields'
import {num, pageType, str, text} from '../shared/page'
import {ptField} from '../shared/portableText'

/** Replaces `microseasonpostType`. */
export const MICRO_SEASON_PAGE_TYPES = ['Hub', 'Hub (no children)', 'Region', 'Single', 'Tag only (no page)']

const date = (name: string, title: string) => defineField({name, title, type: 'monthDay'})

export const microSeasonType = pageType({
  name: 'microSeason',
  title: 'Micro Season',
  pageTypes: MICRO_SEASON_PAGE_TYPES,
  allowSlash: true,
  fields: [
    str('subtitle', 'Subtitle'),
    refField('parentMicroSeason', 'Parent Micro Season', ['microSeason']),
    // D7: {month, day}, no year.
    date('startDate', 'Start Date'),
    date('endDate', 'End Date'),
    date('peakStartDate', 'Peak Start Date'),
    date('peakEndDate', 'Peak End Date'),
    str('triggerType', 'Trigger Type'),
    text('triggerDetail', 'Trigger Detail'),
    defineField({
      name: 'skillScore',
      title: 'Skill Score',
      type: 'number',
      validation: (Rule) => Rule.integer(),
    }),
    str('buildTier', 'Build Tier', 'sheet'),
    urlField('imageURL', 'Image URL'),
    str('masterSlug', 'Master Slug', 'sheet'),
    defineField({
      name: 'relatedSubSpots',
      title: 'Related Sub-spots',
      type: 'text',
      rows: 3,
      description: 'Plain text for now: the codes are Boat MEGA pins that have no subSpot docs yet.',
    }),
    refArrayField('relatedLoops', 'Related Loops', ['spot']),
  ],
  body: [ptField('description', 'Description')],
})
