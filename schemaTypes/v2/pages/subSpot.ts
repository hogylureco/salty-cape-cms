// subSpot (LOC 01 subSpot NEW): a map point with no page. The parent spot renders it.
import {defineField} from 'sanity'

import {refArrayField, refField, urlField} from '../shared/fields'
import {num, pageType, str, text} from '../shared/page'

export const subSpotType = pageType({
  name: 'subSpot',
  title: 'Sub-spot',
  description: 'A map point on its parent spot. No page of its own.',
  pageTypes: ['Sub-spot (map point; no page of its own)'],
  noTagBlock: true,
  fields: [
    defineField({
      ...refField('parentSpot', 'Parent Spot', ['spot']),
      validation: (Rule) => Rule.required(),
    }),
    num('latitude', 'Latitude'),
    num('longitude', 'Longitude'),
    str('depthRange', 'Depth Range'),
    refArrayField('targetSpecies', 'Target Species', ['targetSpecies'], 'tags'),
    refArrayField('structure', 'Structure', ['structure'], 'tags'),
    refArrayField('approach', 'Approach', ['approach'], 'tags'),
    refArrayField('region', 'Region', ['region'], 'tags'),
    refArrayField('zone', 'Zone', ['zone'], 'tags'),
    refArrayField('platform', 'Platform', ['platform'], 'tags'),
    urlField('tideStationLink', 'Tide Station Link'),
    urlField('mapLink', 'Map Link'),
    defineField({name: 'verified', title: 'Verified', type: 'boolean'}),
    str('docSource', 'Doc Source', 'sheet'),
    text('coordConfidence', 'Coordinate Confidence', 'sheet'),
  ],
})
