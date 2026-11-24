// Part 5 gear types: lureGearCategory, parentLure, lureCatalog, gearPost. Plan 4.3.
import {defineField} from 'sanity'

import {partGraphicsField, refArrayField, refField, urlField} from '../shared/fields'
import {num, pageType, str, text} from '../shared/page'
import {ptField} from '../shared/portableText'

const body = () => [ptField('description', 'Description')]

export const lureGearCategoryType = pageType({
  name: 'lureGearCategory',
  title: 'Lure / Gear Category',
  pageTypes: ['lureGearCategory'],
  fields: [urlField('imageURL', 'Image URL'), urlField('websiteLink', 'Website Link')],
  body: body(),
})

export const parentLureType = pageType({
  name: 'parentLure',
  title: 'Parent Lure',
  pageTypes: ['parentLure'],
  fields: [
    urlField('lParentURL', 'Parent URL'),
    urlField('imageURL', 'Image URL'),
    urlField('websiteLink', 'Website Link'),
  ],
  body: body(),
})

export const lureCatalogType = pageType({
  name: 'lureCatalog',
  title: 'Lure Catalog',
  pageTypes: ['Primary', 'Parent', 'Repurposed'],
  fields: [
    str('mpn', 'MPN'),
    str('upc', 'UPC'),
    str('variantid', 'Variant ID'),
    num('weight', 'Weight (oz)'),
    num('minDepth', 'Min Depth'),
    num('maxDepth', 'Max Depth'),
    refArrayField('pairedRod', 'Paired Rods', ['rod']),
    urlField('imageURL', 'Image URL'),
    urlField('websiteLink', 'Website Link'),
    str('catalogField', 'Catalog Field'),
    str('catalogFieldAlso', 'Catalog Field (also)'),
    str('catalogStatus', 'Catalog Status'),
  ],
  body: body(),
})

export const gearPostType = pageType({
  name: 'gearPost',
  title: 'Gear Post',
  pageTypes: [
    'Hub',
    'Lure Deep Dive',
    'Application',
    'Rod',
    'HowTo',
    'System',
    'Loadout',
    'Region Gear Guide',
  ],
  fields: [
    str('family', 'Family'),
    refField('parentPost', 'Parent Post', ['gearPost']),
    refArrayField('pairedRods', 'Paired Rods', ['rod']),
    str('metaTitle', 'Meta Title'),
    defineField({...text('metaDescription', 'Meta Description')}),
    str('masterSlug', 'Master Slug', 'sheet'),
    urlField('progressBarUrl', 'Progress Bar URL'),
    partGraphicsField(),
  ],
  body: body(),
})
