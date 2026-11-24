// Schema entry point for the v2 workspace (dataset: v2).
// Built from docs/v2-schema-change-plan.md. The production schema (schemaTypes/*.ts) is untouched.
import {objectTypes} from './shared/objects'

import {conservationType, methodType, modeType, platformType, postTypeType, seasonType, zoneType} from './tags/simpleTags'
import {macroRegionType, microRegionType, regionType, stateType} from './tags/geography'
import {baitfishType, targetSpeciesType} from './tags/species'
import {rodType} from './tags/rod'

import {spotType} from './pages/spot'
import {subSpotType} from './pages/subSpot'
import {microSeasonType} from './pages/microSeason'
import {systemArticleType} from './pages/systemArticle'
import {approachType, structureType, techniqueRetrieveType} from './pages/structureApproach'
import {gearPostType, lureCatalogType, lureGearCategoryType, parentLureType} from './pages/gear'
import {blogPostType, ecPostType, reportType, speciesPostType, videoType} from './pages/posts'

export const schemaTypes = [
  // Page types
  spotType,
  subSpotType,
  microSeasonType,
  systemArticleType,
  structureType,
  approachType,
  techniqueRetrieveType,
  lureGearCategoryType,
  parentLureType,
  lureCatalogType,
  gearPostType,
  speciesPostType,
  ecPostType,
  blogPostType,
  videoType,
  reportType,

  // Tag types
  zoneType,
  platformType,
  methodType,
  seasonType,
  postTypeType,
  stateType,
  macroRegionType,
  regionType,
  microRegionType,
  targetSpeciesType,
  baitfishType,
  modeType,
  conservationType,
  rodType,

  // Objects
  ...objectTypes,
]
