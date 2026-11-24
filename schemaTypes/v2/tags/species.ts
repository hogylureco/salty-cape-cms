// targetSpecies and baitfish tags.
import {defineField, defineType} from 'sanity'

import {coreFields, descriptionField, launchField, tagPreview} from '../shared/fields'

function speciesTag(name: string, title: string) {
  return defineType({
    name,
    title,
    type: 'document',
    fields: [
      ...coreFields(),
      defineField({name: 'scientificName', title: 'Scientific Name', type: 'string'}),
      descriptionField(),
      defineField({
        name: 'image',
        title: 'Image',
        type: 'image',
        options: {hotspot: true},
        fields: [defineField({name: 'alt', title: 'Alt Text', type: 'string'})],
      }),
      launchField(),
    ],
    preview: {...tagPreview, select: {...tagPreview.select, media: 'image'}},
  })
}

export const targetSpeciesType = speciesTag('targetSpecies', 'Target Species')
export const baitfishType = speciesTag('baitfish', 'Baitfish')
