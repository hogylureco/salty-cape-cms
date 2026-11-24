// Geography tags: state, macroRegion, region, microRegion (TAG state / macroRegion / region / microRegion tabs).
import {defineField, defineType} from 'sanity'

import {
  coreFields,
  descriptionField,
  launchField,
  refArrayField,
  refField,
  tagPreview,
} from '../shared/fields'

const STATUS_VALUES = ['In system now', 'Future Build']

function geoFields() {
  return [
    defineField({name: 'level', title: 'Level', type: 'string'}),
    defineField({
      name: 'status',
      title: 'Status',
      type: 'string',
      options: {list: STATUS_VALUES, layout: 'radio', direction: 'horizontal'},
    }),
    defineField({name: 'sort', title: 'Sort', type: 'number'}),
  ]
}

const codeStatusField = defineField({name: 'code_status', title: 'Code Status', type: 'string'})

export const stateType = defineType({
  name: 'state',
  title: 'State',
  type: 'document',
  fields: [
    ...coreFields(),
    ...geoFields(),
    defineField({name: 'state', title: 'State Code', type: 'string'}),
    descriptionField(),
    launchField(),
  ],
  preview: tagPreview,
})

export const macroRegionType = defineType({
  name: 'macroRegion',
  title: 'Macro Region',
  type: 'document',
  fields: [
    ...coreFields(),
    ...geoFields(),
    codeStatusField,
    refField('state', 'State', ['state']),
    descriptionField(),
    launchField(),
  ],
  preview: tagPreview,
})

export const regionType = defineType({
  name: 'region',
  title: 'Region',
  type: 'document',
  fields: [
    ...coreFields(),
    ...geoFields(),
    codeStatusField,
    defineField({
      name: 'type',
      title: 'Type',
      type: 'string',
      description: 'Inshore, offshore, federal and so on, as the sheet writes it.',
    }),
    // A region can span states (`NY / RI`, `MA / federal`). `federal` is not a state and is left out.
    refArrayField('state', 'States', ['state']),
    refArrayField('macroRegion', 'Macro Regions', ['macroRegion']),
    refArrayField('zone', 'Zones', ['zone']),
    refArrayField('microSeason', 'Micro Seasons', ['microSeason']),
    descriptionField(),
    launchField(),
  ],
  preview: tagPreview,
})

export const microRegionType = defineType({
  name: 'microRegion',
  title: 'Micro Region',
  type: 'document',
  fields: [
    ...coreFields(),
    ...geoFields(),
    codeStatusField,
    // Some micro regions straddle a border: state `NH / ME`, region_code `NH-SC; ME-S`.
    refArrayField('state', 'States', ['state']),
    refArrayField('region', 'Regions', ['region']),
    refArrayField('macroRegion', 'Macro Regions', ['macroRegion']),
    refArrayField('zone', 'Zones', ['zone']),
    descriptionField(),
    launchField(),
  ],
  preview: tagPreview,
})
