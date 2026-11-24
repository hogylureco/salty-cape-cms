// Posts: speciesPost, ecPost, blogPost, video, report. Plan 4.3.
import {defineField} from 'sanity'

import {refArrayField, urlField} from '../shared/fields'
import {pageType, str, text} from '../shared/page'
import {ptField} from '../shared/portableText'

export const speciesPostType = pageType({
  name: 'speciesPost',
  title: 'Species Post',
  pageTypes: [
    'Landing',
    '1 Guide',
    '2 By Month',
    '5 E&O',
    '6 Pre-Trip',
    '7 S&A',
    '8 On-Scene',
    'X Loadout',
    '10 Rods & Rigging',
    '11 Etiquette',
    '12 Conservation',
    'Lure Selection Guide',
    'Troubleshooting',
    'Bait Guide',
    'Calendar',
    'Color Guide',
    'Match the Hatch',
    'Whale Guide',
    'Framework',
    'Recon',
  ],
  fields: [
    str('speciesStack', 'Species Stack'),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'image',
      options: {hotspot: true},
      fields: [defineField({name: 'alt', title: 'Alt Text', type: 'string'})],
    }),
    refArrayField('rods', 'Rods', ['rod']),
    text('challenges', 'Challenges'),
    refArrayField('conservation', 'Conservation', ['conservation']),
    str('masterSlug', 'Master Slug', 'sheet'),
  ],
  body: [ptField('description', 'Body')],
})

export const ecPostType = pageType({
  name: 'ecPost',
  title: 'Etiquette & Conservation Post',
  pageTypes: ['Etiquette'],
  body: [ptField('description', 'Body')],
})

export const blogPostType = pageType({
  name: 'blogPost',
  title: 'Blog Post',
  pageTypes: ["Capt. Mike's Field Notes", "Capt. Mike's Rules of Thumb", 'Structure family essay'],
  body: [ptField('description', 'Body')],
})

export const videoType = pageType({
  name: 'video',
  title: 'Video',
  pageTypes: ['Video Blog', 'FS', 'FX'],
  fields: [
    urlField('watchURL', 'Watch URL'),
    str('videoID', 'YouTube Video ID'),
    str('youtubeTitle', 'YouTube Title'),
    defineField({name: 'videoFilmDate', title: 'Film Date', type: 'date'}),
    str('videoCategory', 'Video Category'),
    str('sctvEpisode', 'SCTV Episode'),
    str('hosts', 'Hosts'),
    str('boat', 'Boat'),
    defineField({
      ...str('lureCatalogPrimary', 'Primary Lure'),
      description: 'Plain text for now: the sheet values do not match lureCatalog codes.',
    }),
  ],
  body: [ptField('description', 'Description')],
})

export const reportType = pageType({
  name: 'report',
  title: 'Report',
  pageTypes: ['report'],
  fields: [
    defineField({
      ...str('displayName', 'Display Name'),
      description: 'Headline. Falls back to Name.',
    }),
    urlField('imageURL', 'Image URL'),
    defineField({name: 'reportDate', title: 'Report Date', type: 'date'}),
    defineField({name: 'forecastEndDate', title: 'Forecast End Date', type: 'date'}),
  ],
  body: [ptField('description', 'Body', {report: true})],
})
