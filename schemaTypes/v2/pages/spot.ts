// spot (LOC 01 spot). Plan 4.3.
import {defineField, defineType} from 'sanity'

import {JsonImportField} from '../../components/JsonImportField'
import {
  coreFields,
  pageGroups,
  pagePreview,
  sheetFields,
  tagBlock,
  urlField,
} from '../shared/fields'
import {ptField} from '../shared/portableText'

/** Replaces `spotType` (the sheet's values, verbatim). */
export const SPOT_PAGE_TYPES = [
  'Parent FS',
  'fs - Featured Spot',
  'fx Approach',
  'Loop',
  'Region',
  'Boat Ramp',
]

const m = 'main'
const str = (name: string, title: string, group = m) => defineField({name, title, type: 'string', group})
const num = (name: string, title: string, group = m) => defineField({name, title, type: 'number', group})
const text = (name: string, title: string, group = m) =>
  defineField({name, title, type: 'text', rows: 3, group})

export const spotType = defineType({
  name: 'spot',
  title: 'Spot',
  type: 'document',
  groups: pageGroups,
  components: {input: JsonImportField},
  fields: [
    ...coreFields({group: m}),
    ...sheetFields(SPOT_PAGE_TYPES),
    str('spotId', 'Spot ID'),
    str('version', 'Version'),
    defineField({name: 'publishDate', title: 'Publish Date', type: 'datetime', group: m}),

    // Location
    num('latitude', 'Latitude'),
    num('longitude', 'Longitude'),
    defineField({
      name: 'zoomLevel',
      title: 'Zoom Level',
      type: 'number',
      group: m,
      validation: (Rule) => Rule.min(0).max(22),
    }),
    num('parkingLatitude', 'Parking Latitude'),
    num('parkingLongitude', 'Parking Longitude'),
    urlField('parkingMapLink', 'Parking Map Link', m),
    str('depthRange', 'Depth Range'),
    text('hazards', 'Hazards'),

    // Nearby (D6)
    defineField({
      name: 'boatRamps',
      title: 'Boat Ramps',
      type: 'array',
      group: m,
      of: [{type: 'boatRampLink'}],
    }),
    defineField({
      name: 'nearbySpots',
      title: 'Nearby Spots',
      type: 'text',
      rows: 4,
      group: m,
      description:
        'Display text for now. Becomes references once the Boat MEGA carries codes; until then the front end computes nearby spots from latitude and longitude.',
    }),

    // Tides and conditions
    str('tideStationId', 'Tide Station ID'),
    str('currentStationId', 'Current Station ID'),
    num('tideVariance', 'Tide Variance'),
    text('onshoreWind', 'Onshore Wind'),
    text('offshoreWind', 'Offshore Wind'),
    text('structureNotes', 'Structure Notes'),
    text('approachNotes', 'Approach Notes'),
    defineField({
      name: 'gearTechniqueText',
      title: 'Gear & Technique (sheet text)',
      type: 'text',
      rows: 4,
      group: m,
      description: 'Plain text from the sheet (D5). The Part 5 rich text is `gearTechnique`.',
    }),
    text('lureCatalogField', 'Lure Catalog Field'),
    str('approachCodePrefix', 'Approach Code Prefix'),
    defineField({
      name: 'approachCount',
      title: 'Approach Count',
      type: 'number',
      group: m,
      validation: (Rule) => Rule.integer().min(0),
    }),

    // Media
    urlField('gpxFile', 'GPX File', m),
    urlField('spotChartUrl', 'Spot Chart URL', m),
    defineField({
      name: 'featuredImage',
      title: 'Featured Image',
      type: 'image',
      group: m,
      options: {hotspot: true},
      fields: [
        defineField({name: 'alt', title: 'Alt Text', type: 'string'}),
        defineField({name: 'caption', title: 'Caption', type: 'string'}),
      ],
    }),

    // Tags (plan 5.1). Sub-spots are the reverse of subSpot.parentSpot, so no field here.
    ...tagBlock(),

    // Body
    ptField('spotCard', 'Spot Card', {group: 'body'}),
    defineField({
      ...ptField('intro', 'Intro', {group: 'body'}),
      description: 'What the page shows before its first section: the hero image, the map or a video.',
    }),
    // The seven narrative sections. Names match production and NARRATIVE_FIELDS in
    // tools/docxImport/splitSections.ts, which the Word and HTML importers fill by H2 heading.
    ptField('captMikeNotes', "Capt. Mike's Notes", {group: 'body'}),
    ptField('historicalAnalysis', 'Part 1 - Historical Analysis', {group: 'body'}),
    ptField('environmentalFactors', 'Part 2 - Environmental Factors', {group: 'body'}),
    ptField('observationalFactors', 'Part 3 - Observational Factors', {group: 'body'}),
    ptField('structureApproach', 'Part 4 - Structure & Approach', {group: 'body'}),
    ptField('gearTechnique', 'Part 5 - Gear & Technique', {group: 'body'}),
    ptField('QAcaptMike', 'Q&A with Capt. Mike', {group: 'body'}),
    defineField({
      name: 'sections',
      title: 'Other Sections',
      type: 'array',
      group: 'body',
      description:
        'Sections that are not one of the seven parts, in page order, each with its anchor: Safety & Access, and the sections of Loop pages.',
      of: [{type: 'articleSection'}],
    }),
  ],
  preview: {...pagePreview, select: {...pagePreview.select, media: 'featuredImage'}},
})
