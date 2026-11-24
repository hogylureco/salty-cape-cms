// Tag types that carry only the taxonomy fields: id, code, name, slug, description (PT).
import {defineType} from 'sanity'

import {coreFields, descriptionField, launchField, tagPreview} from '../shared/fields'

function simpleTag(name: string, title: string, description?: string) {
  return defineType({
    name,
    title,
    type: 'document',
    description,
    fields: [...coreFields(), descriptionField(), launchField()],
    preview: tagPreview,
  })
}

export const zoneType = simpleTag('zone', 'Zone')
export const platformType = simpleTag('platform', 'Platform')
export const methodType = simpleTag('method', 'Method')
export const seasonType = simpleTag('season', 'Season')
/** D4: renamed from `post-type`. */
export const postTypeType = simpleTag('postType', 'Post Type')
export const modeType = simpleTag('mode', 'Mode')
export const conservationType = simpleTag(
  'conservation',
  'Conservation',
  'Conservation (CN) codes. Referenced by speciesPost `conservation`.',
)
