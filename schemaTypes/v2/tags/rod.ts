// rod (TAG rod NEW). The sheet's `action` column on this tab is the rod's action, not a crosswalk action.
import {defineField, defineType} from 'sanity'

import {
  coreFields,
  descriptionField,
  launchField,
  refArrayField,
  refField,
  tagPreview,
  urlField,
} from '../shared/fields'

const str = (name: string, title: string) => defineField({name, title, type: 'string'})

export const rodType = defineType({
  name: 'rod',
  title: 'Rod',
  type: 'document',
  fields: [
    ...coreFields(),
    str('mpn', 'MPN'),
    str('moniker', 'Moniker'),
    str('rodZone', 'Rod Zone'),
    str('rodPlatform', 'Rod Platform'),
    str('powerInshore', 'Power (Inshore)'),
    str('powerOffshore', 'Power (Offshore)'),
    str('action', 'Action'),
    str('length', 'Length'),
    str('lureRange', 'Lure Range'),
    str('sweetSpot', 'Sweet Spot'),
    str('methods', 'Methods'),
    refArrayField('targetSpecies', 'Target Species', ['targetSpecies']),
    urlField('productUrl', 'Product URL'),
    str('status', 'Status'),
    urlField('image1', 'Image 1'),
    urlField('image2', 'Image 2'),
    urlField('image3', 'Image 3'),
    urlField('image4', 'Image 4'),
    refField('rodPost', 'Rod Post', ['gearPost']),
    descriptionField(),
    launchField(),
  ],
  preview: tagPreview,
})
