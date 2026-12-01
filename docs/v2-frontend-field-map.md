# v2 front-end field map

**For:** the front-end Codespace (Next.js, `lib/sanity/queries.ts`).
**Date:** 2026-11-17.
**From:** `docs/sanity-field-inventory.md` (every field the front end reads today) against the v2 schema in `schemaTypes/v2/` (the CMS repo, branch `feature/v2-schema`). Background is in `docs/v2-schema-change-plan.md`.

Each table lists every field the inventory names, with its v2 name, its v2 shape, a status, and the GROQ change.

Status:

- **same:** same name and shape. No change.
- **renamed:** same data under a new name.
- **reshaped:** same name, different shape.
- **removed:** no longer in v2.
- **new:** v2 field worth reading. Optional.

---

## 0. Changes that cut across every query

| Change | What to do |
|---|---|
| **Type renames** | `environmental`, `observational` and `historical` → `systemArticle` (filter on `part`: `"P1"` to `"P4"`). `structureType` → `structure` (v2 has only `structure`). `post-type` → `postType` |
| **New types** | `systemArticle`, `subSpot` (no page), `ecPost`, `rod`, `state`, `macroRegion`, `microRegion`, `conservation`. Add routes only for the ones you render |
| **`code` on every doc** | Every doc has `code` (the text before ` - ` in `id`), unique per type. Join and parse on `code`, not on the `id` prefix. `lib/taxonomy.ts` can read `code` instead of splitting `id` |
| **`pageType` on every page type** | Only route docs whose `pageType` is a real page. Exclude `"Tag only (no page)"` (structure, approach, microSeason) and all `subSpot` docs. Values are the sheet's strings, verbatim (plan section 5.2) |
| **Hosted approaches** | An approach with `hostPost` has no page of its own. Link it to `/<host route>#<hostAnchor>`. `hostPost` points at a `structure` or a `systemArticle` |
| **References are real `_id`s** | Every `_ref` is a published `_id`. Delete the code-in-`_ref` join and the `drafts.`-prefix workarounds in `queries.ts`. Use plain `->` |
| **Weak references to held docs** | Docs held for a later launch are unpublished, and references to them are weak. In a published-perspective query they deref to `null`. Keep null-guards (`[]->[defined(_id)]` or `[defined(@)]`) on reference arrays |
| **Field renames everywhere** | `seasons` → `season`, `approaches` → `approach`, `microSeasons` → `microSeason`, `targetspecies` → `targetSpecies`, `techniqueretrieve` → `techniqueRetrieve`, `structureTypes` → `structure` |
| **Tag fields are references on every page type** | Every page type has the same tag block: `postType` (single ref) plus `zone[]`, `platform[]`, `macroRegion[]`, `region[]`, `microRegion[]`, `relatedFSSpots[]`, `relatedFXSpots[]`, `season[]`, `microSeason[]`, `environmentalFactorCodes[]`, `observationalFactorCodes[]`, `mode[]`, `structure[]`, `approach[]`, `method[]`, `techniqueRetrieve[]`, `lureGearCategory[]`, `parentLure[]`, `lureCatalog[]`, `targetSpecies[]`, `baitfish[]`, `relatedVideos[]` |
| **E and O factor tags** | `environmentalFactorCodes[]` and `observationalFactorCodes[]` are objects `{code, name, page -> systemArticle, anchor}`, not references. Link to `/<systemArticle route>#<anchor>`. `anchor` is empty until the sheet maps codes to sections, so fall back to the page link |
| **Anchors** | Stored without `#` (`s1-wind`). Add the `#` when you build the link |
| **Portable Text** | Unchanged block set: `normal`, `h1` to `h4`, `blockquote`, bullet and number lists, the same marks, `richTableBlock`; `image` blocks on reports only |
| **Taxonomy `description`** | Portable Text on every taxonomy type (zone, platform, method, season, region, targetSpecies, baitfish, mode, lureCatalog, parentLure, lureGearCategory). It was plain text on several. Render it with the PT renderer, or `pt::text(description)` for plain text |
| **Private dataset** | v2 becomes private. Every query needs a server-side read token |
| **Revalidation** | The v2 webhook must send `_type` and `slug`. Add the new types to `app/api/revalidate/route.ts` |

---

## 1. `spot`

| Today | v2 field | v2 shape | Status | GROQ change |
|---|---|---|---|---|
| `_id`, `_type`, `_createdAt`, `_updatedAt` | same | system | same | none |
| `id` | `id` | string `CODE - Name` | same | Read `code` for the region prefix and Builder region grid (`code.` / `code_` match) |
| — | `code` | string | new | join key |
| `name` | `name` | string | same | none |
| `slug.current` | `slug.current` | slug | same | Also filter out docs with no page (none today: every spot `pageType` is a page) |
| `spotId` | `spotId` | string | same | none |
| `postType` | `postType` | **`-> postType`** (was a string) | reshaped | `postType->name` (or `->code`) |
| `version`, `publishDate` | same | string, datetime | same | none |
| `spotType` | **`pageType`** | string | renamed | See the filter table below |
| `depthRange`, `hazards` | same | string, text | same | none |
| `approachCodePrefix`, `approachCount` | same | string, number | same | none |
| `microSeasons` (raw text) | — | — | removed | Drop it. Use `microSeason[]->` |
| `latitude`, `longitude` | same | number | same | none |
| `zoomLevel` | same | number | same | none |
| `macroRegion` | `macroRegion` | **`[]-> macroRegion`** (was `[]string`) | reshaped | `macroRegion[]->{name, code, slug}` |
| `platform` | `platform` | **`[]-> platform`** (was `[]string`) | reshaped | `platform[]->{name, code}` |
| `tideStationId`, `currentStationId`, `tideVariance` | same | string, string, number | same | none |
| `gpxFile` | same | url | same | none (empty until a source is named) |
| `featuredImage` | same | image with `alt`, `caption` | same | none (empty until a source has photos) |
| `spotCard` | same | PT | same | none (empty until a source is named; keep the fallback chain) |
| `captMikeNotes` | same | PT | same | none |
| `historicalAnalysis` | same | PT | same | none |
| `environmentalFactors` (PT body) | `environmentalFactors` | PT | same | None. The E tag list is `environmentalFactorCodes` (section 0) |
| `observationalFactors` (PT body) | `observationalFactors` | PT | same | None. The O tag list is `observationalFactorCodes` |
| `structureApproach` | same | PT | same | none |
| `gearTechnique` (PT body) | `gearTechnique` | PT | same | None. The sheet's plain text is a new field, `gearTechniqueText` |
| `QAcaptMike` | same | PT | same | none |
| `approaches` | **`approach`** | `[]-> approach` | renamed | `approach[]->{name, slug, featuredDiagramUrl, description, pageType, hostPost->{_type, slug}, hostAnchor}`. Route hosted and tag-only approaches as in section 0 |
| `baitfish` | same | `[]-> baitfish` | same | none |
| `lureCatalog` | same | `[]-> lureCatalog` | same | none (`imageURL`, `websiteLink` unchanged) |
| `lureGearCategory` | same | `[]-> lureGearCategory` | same | none |
| `microSeason` | same | `[]-> microSeason` | same | none |
| `mode` | same | `[]-> mode` | same | none |
| `parentLure` | same | `[]-> parentLure` | same | none |
| `region` | same | `[]-> region` | same | Raw `region[0]._ref` is now a real `_id` |
| `seasons` | **`season`** | `[]-> season` | renamed | `season[]->` |
| `structureTypes` / `structure` | **`structure`** | `[]-> structure` | renamed (one field) | Drop the `coalesce(structureTypes, structure)` merge. `/spots` structure filter reads `structure[]._ref` |
| `targetSpecies` | same | `[]-> targetSpecies` | same | none |
| `techniqueRetrieve` | same | `[]-> techniqueRetrieve` | same | none |
| `zone` | same | `[]-> zone` | same | none |
| `relatedVideos` | same | `[]-> video` | same | none |
| `boatRamps` | `boatRamps` | **`[]{ramp -> spot, distance, unit}`** (was `[]-> spot`) | reshaped | `boatRamps[]{distance, unit, "ramp": ramp->{name, id, slug, latitude, longitude}}` |
| `nearbySpots` | `nearbySpots` | **text** (was `[]-> spot`) | reshaped | No references any more. Compute the nearby list and map markers from `latitude` / `longitude` (for example, fetch published spots in the same `region` and sort by distance in code). The text is display copy only |
| `subSpotsFXApproaches` | **`relatedFXSpots`** | `[]-> spot` | renamed | `relatedFXSpots[]->` |
| — | `relatedFSSpots` | `[]-> spot` | new | |
| — | sub-spots | `subSpot` docs with `parentSpot` = this spot | new | `*[_type == "subSpot" && parentSpot._ref == ^._id]{name, code, latitude, longitude, depthRange}` for map points |
| — | `onshoreWind`, `offshoreWind`, `structureNotes`, `approachNotes`, `lureCatalogField` | text | new | |
| — | `parkingLatitude`, `parkingLongitude`, `parkingMapLink`, `spotChartUrl` | number, number, url, url | new | |
| — | `method`, `microRegion`, `mode`, E and O tags | tag block | new | |

**`spotType` filter values → `pageType`:**

| Today (`spotType`) | v2 (`pageType`) | Query |
|---|---|---|
| `fs-featured-spot` (featured) | `Parent FS` **and** `fs - Featured Spot` | `pageType in ["Parent FS", "fs - Featured Spot"]`. Production's one value is now two: 143 parent spots and 80 featured spots. Decide whether "featured" means both |
| `br-boat-ramp` / `boat-ramp` / `BR - Boat Ramp` (ramps) | `Boat Ramp` | `pageType == "Boat Ramp"` |
| `fx-spot-playbook-approach` (excluded) | `fx Approach` | `pageType != "fx Approach"` |
| `fl-featured-loop` | `Loop` | `pageType == "Loop"` |
| — | `Region` | new: 9 region guide spots |

Reverse lookup (`references(<taxonomy _id>)`) still works: every tag field on a spot is a reference. E and O tags are **not** references, so `references()` does not find spots by factor code. Filter on `environmentalFactorCodes[].code` instead.

## 2. `video`

| Today | v2 field | v2 shape | Status | GROQ change |
|---|---|---|---|---|
| `_id`, `_type` | same | system | same | none |
| `id` | `id` | string (bare YouTube id) | same | none; `code` equals `id` |
| `name`, `youtubeTitle` | same | string | same | none |
| `slug.current` | same | slug | same | none |
| `videoID` | same | string | same | none |
| `watchURL` | same | **url** (was string) | same data | none |
| `videoFilmDate` | same | date | same | none |
| `videoCategory` | same | string | same | none |
| `boat`, `hosts` | same | string | same | none |
| `description` | same | PT | same | none |
| `region` | `region` | **`[]-> region`** (was a single ref) | reshaped | `region[0]->` for the label; tier 2 matches on `region[]._ref` |
| `targetspecies` | **`targetSpecies`** | `[]-> targetSpecies` | renamed | camelCase everywhere |
| `structure` | same | `[]-> structure` | same | none |
| `techniqueretrieve` | **`techniqueRetrieve`** | `[]-> techniqueRetrieve` | renamed | |
| `lureGearCategory` | same | `[]-> lureGearCategory` | same | none |
| `season` | same | `[]-> season` | same | none |
| `spot` | **`relatedFSSpots`** + **`relatedFXSpots`** | `[]-> spot` each | renamed (split) | Featured spots: `[...coalesce(relatedFSSpots, []), ...coalesce(relatedFXSpots, [])]->`. Tier 1 `references(spotId)` still works |
| `lureCatalog` | same | `[]-> lureCatalog` | same | none |
| — | `mode` | **`[]-> mode`** (was a single ref) | reshaped | not read today |
| — | `sctvEpisode` | string (`S2024, E5`) | new | |
| — | `lureCatalogPrimary` | string | new | plain text for now |
| — | `pageType` | `Video Blog` / `FS` / `FX` | new | |

## 3. `microSeason`

| Today | v2 field | v2 shape | Status | GROQ change |
|---|---|---|---|---|
| `_id`, `_type` | same | system | same | none |
| `id` | `id` | string | same | reports join on `code` |
| `name`, `subtitle` | same | string | same | none |
| `slug.current` | same | slug, `parent` or `parent/region` | same | none; `/` is still allowed |
| `microseasonpostType` | **`pageType`** | string | renamed | `"hub"` → `"Hub"` or `"Hub (no children)"`; `"region"` → `"Region"`. New: `"Single"` (single-region season, no hub) and `"Tag only (no page)"` (no route) |
| `startDate`, `endDate`, `peakStartDate`, `peakEndDate` | same | **`{month, day}`** (was a `YYYY-MM-DD` date) | reshaped | No year. Build a date in code for the current or next season year. Sort by `startDate.month`, then `startDate.day`. A window can wrap the new year (`endDate.month < startDate.month`) |
| `triggerType`, `triggerDetail` | same | string, text | same | none |
| `imageURL` | same | url | same | none |
| `description` | same | PT | same | none |
| `targetSpecies` | same | `[]-> targetSpecies` | same | none |
| `region` | same | `[]-> region` | same | none |
| `zone`, `platform`, `method`, `mode`, `baitfish`, `structure`, `techniqueRetrieve` | same | `[]->` | same | none |
| `seasons` | **`season`** | `[]-> season` | renamed | |
| `approaches` | **`approach`** | `[]-> approach` | renamed | Route hosted approaches as in section 0 |
| `lureCatalog`, `parentLure`, `lureGearCategory` | same | `[]->` | same | none |
| `relatedVideos` | same | `[]-> video` | same | none |
| `relatedFSSpots`, `relatedFXSpots` | same | `[]-> spot` | same | none |
| — | `parentMicroSeason` | `-> microSeason` | new | Region pages name their hub. Use it instead of splitting the slug if you like |
| — | `skillScore`, `buildTier`, `masterSlug` | number, string, string | new | |
| — | `relatedSubSpots` | text | new | plain text for now |
| — | `relatedLoops` | `[]-> spot` | new | |

## 4. `report`

| Today | v2 field | v2 shape | Status | GROQ change |
|---|---|---|---|---|
| `_id`, `_updatedAt` | same | system | same | none |
| `id` | same | `CODE - …` | same | Use `code` for the display code |
| `name`, `displayName` | same | string | same | none (`displayName` stays empty until a source is named; keep the fallback) |
| `slug.current` | same | slug | same | none |
| `imageURL` | same | url | same | none |
| `reportDate`, `forecastEndDate` | same | date | same | none |
| `description` | same | PT, with `image` blocks | same | none |
| `region` | same | `[]-> region` | same | "More reports" can still match raw `_ref`s; they are real `_id`s now |
| `platform`, `zone`, `targetSpecies`, `structure`, `techniqueRetrieve`, `parentLure` | same | `[]->` | same | Drop the code-join workaround |
| `seasons` | **`season`** | `[]-> season` | renamed | |
| `microSeasons` | **`microSeason`** | `[]-> microSeason` | renamed | |
| `approaches` | **`approach`** | `[]-> approach` | renamed | |
| `relatedFSSpots`, `relatedFXSpots` | same | `[]-> spot` | same | none |
| `relatedVideos` | same | `[]-> video` | same | none |

## 5. `speciesPost`

| Today | v2 field | v2 shape | Status | GROQ change |
|---|---|---|---|---|
| `_id`, `_type`, `id`, `name` | same | | same | none |
| `slug.current` | same | slug | same | none |
| `description` | same | PT | same | none |
| `targetSpecies` | same | `[]-> targetSpecies` | same | none |
| `baitfish` | same | `[]-> baitfish` | same | none |
| — | `pageType`, `speciesStack`, `rods[]-> rod`, `conservation[]-> conservation`, `challenges`, full tag block | | new | |

117 species posts are RETIRE in the sheet and are not loaded. Their slugs no longer exist.

## 6. Taxonomy types

| Type | Route | Fields read today | v2 |
|---|---|---|---|
| `targetSpecies` | `/species/[slug]` | `_id`, `_type`, `id`, `name`, `slug`, `description` | same names. `description` is PT |
| `structure` **and** `structureType` | `/structures/[slug]` | same + `zone[]` | **`structure` only.** Query `_type == "structure" && pageType == "structure"`. `zone[]` is in the tag block. Long posts carry `sections[]{title, anchor, codes, body}` |
| `approach` | `/approaches/[slug]` | same + `featuredDiagramUrl`, `zone[]` | same names. Route only `pageType == "approach" && !defined(hostPost)`; hosted ones link to `host#hostAnchor` |
| `techniqueRetrieve` | `/techniques/[slug]` | same + `featuredDiagramUrl`, `zone[]` | same |
| `lureCatalog` | `/lures/[slug]` | same + `imageURL`, `websiteLink` | same. `description` is PT (was text) |
| `gearPost` **and** `lureGearCategory` | `/gear/[slug]` | same | same. `lureGearCategory.websitelink` → `websiteLink` (not read today) |
| `parentLure` | `/parent-lures/[slug]` | same + `imageURL`, `zone[]` | same. `description` is PT (was text); `websitelink` → `websiteLink` |
| `baitfish` | `/baitfish/[slug]` | same | same. The `x` placeholder is not loaded, so the nav exclusion is harmless |
| `region` | `/regions/[slug]` | same | same. BI - Block Island moves to `microRegion` (slug `block-island`) |
| `season` | `/seasons/[slug]` | same | same |
| `zone` | `/zones/[slug]` | same | same. `CN - CC Canal` and the `X` placeholder are not loaded |
| `platform`, `method`, `mode` | no route | `name`, `slug`, `id` | same. Platform, season and method `code` equals `name` |

### `observational` and `environmental` → `systemArticle`

| Today | v2 |
|---|---|
| `_type == "observational"` | `_type == "systemArticle" && part == "P3"` (3 long pages: Boat, Offshore, Shore) |
| `_type == "environmental"` | `_type == "systemArticle" && part == "P2"` (3 long pages) |
| `historical` | `part == "P1"` (2 pages) |
| — | `part == "P4"`, `pageType == "System article (library page)"`: P4-OF-LIB and P4-WC-LIB, which host approaches |
| `_id`, `_type`, `id`, `name`, `slug` | same |
| `description` (PT) | same: P1 body, or the long page's intro |
| — | `sections[]{title, anchor, codes, body}`: render each with `id={anchor}`, plus a table of contents |
| `zone[]` | same (tag block) |

The old per-factor pages (41 environmental, 29 observational) are RETIRE and not loaded. `/observational/[slug]` and `/environmental/[slug]` now serve 3 long pages each.

`/system/[zone]` gathers six types by `zone[]`: `approach`, `structure`, `parentLure`, `techniqueRetrieve`, and now `systemArticle` (instead of `observational` and `environmental`). `zone` is in the tag block on all of them.

---

## 7. Hardcoded values (inventory's last table) under D1

D1: a doc that already exists in production keeps its production `_id` (the UUID). New docs get `<type>-<code>`.

| File | Keyed on | Holds under D1? |
|---|---|---|
| `lib/system-zones.ts` | zone `_id` UUIDs | **Yes.** The 4 live zones (KY, SH, OB, IB) are MATCH rows and keep their UUIDs. `CN - CC Canal` is not loaded |
| `lib/nav.ts` | targetSpecies `_id` UUIDs and slugs | **Yes** for the 46 species that exist in production (45 MATCH, 1 FIX). The 38 new species get `targetSpecies-<code>`. Check that all 14 menu species are among the 46 |
| `lib/homepage-season.ts` | targetSpecies `_id` UUIDs and slugs | **Yes** (albie, bonito and striper are MATCH rows) |
| `app/(site)/page.tsx` | video slug (`HERO_VIDEO_SLUG`), spot slugs (`HOME_PEAK_SPOT_SLUGS`) | **Probably.** Only one spot slug and one video slug change (below). Check whether any of these slugs is in a RETIRE row (4 spots) |
| `lib/microSeasons.ts` | microSeason slugs | **Mostly.** One slug changes (below), and 8 LOC micro seasons are RETIRE |
| `lib/system.ts` | YouTube ids | **Yes** (not Sanity) |

Slugs that change on updated docs (`oldSlug` → `slug`):

| Type | Old slug | New slug |
|---|---|---|
| spot | `nantucket-sound-tom-s-shoal-wire-and-lead-core-rip-troll` | `nantucket-sound-tom-s-shoal-striper-lead-core-trolling-the-crown` |
| video | `jigging-biki-teasers-for-fluke-at-south-of-nantucket` | `jig-biki-teasers-for-fluke-and-sea-bass-at-great-point` |
| microSeason | `first-bonito-trolling/nantucket-sound` | `mid-summer-bonito-trolling/nantucket-sound` |

The UUIDs hold only if the loader's id crosswalk (plan 5.5) matches the production doc. Any row it can't match falls back to `<type>-<code>`, and the loader reports it. Check that report for zones and species before shipping.
