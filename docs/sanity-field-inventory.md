# Sanity field inventory (front-end)

Every Sanity field the Next.js front end reads, grouped by document type. Use it as a checklist for the new dataset: a field listed here that is missing or renamed in the new data will break or blank part of the site.

- **Source of truth:** all GROQ is in `lib/sanity/queries.ts`. No other file runs GROQ.
- **Generated:** 2026-11-17, from the working tree on `main`.
- **Not used:** `spotsIndexQuery` is defined but nothing calls it, so it is left out below.

Legend:

- `→ type` is a reference field and the document type it points to. `[]` means an array.
- **PT** is a Portable Text (rich text) field. See "Portable Text block types" at the end.
- *(search)* means the field is only read by the build-time search index (`/search-index.json`).

---

## `spot`

Used on `/spots`, `/spots/[slug]`, `/regions`, the homepage, the header mega menu, Builder.io blocks, the sitemap and search.

| Field | Type | Used for |
|---|---|---|
| `_id`, `_type`, `_createdAt`, `_updatedAt` | system | identity, sitemap `lastModified` |
| `id` | string | Human code such as `BB.WE.fs…`. **The region is derived from this prefix** (`lib/taxonomy.ts`); the Builder region grid matches `code.` or `code_`; reports join on it |
| `name` | string | title |
| `slug.current` | slug | route `/spots/[slug]`. Spots without a slug get no page |
| `spotId`, `postType`, `version`, `publishDate` | scalar | detail page |
| `spotType` | string | **Filter values:** `fs-featured-spot` (featured), `br-boat-ramp` / `boat-ramp` / `BR - Boat Ramp` (ramps), `fx-spot-playbook-approach` (excluded) |
| `depthRange`, `hazards` | scalar | detail sidebar |
| `approachCodePrefix`, `approachCount` | scalar | detail page |
| `microSeasons` | raw field | detail page. Distinct from the `microSeason` ref below |
| `latitude`, `longitude` | number | map pins and nearby markers. Scalars, not a geopoint |
| `zoomLevel` | number | map |
| `macroRegion`, `platform` | raw field | detail page |
| `tideStationId`, `currentStationId`, `tideVariance` | string/number | NOAA tide and current widgets, homepage Peak Fishing Times |
| `gpxFile` | raw field | GPX download |
| `featuredImage` | image | `alt`, `caption`, `hotspot`, `crop`, `asset->url`, `asset->metadata.dimensions` |
| `spotCard` | PT | card summary and meta-description fallback (first choice) |
| `captMikeNotes` | PT | narrative section and summary fallback |
| `historicalAnalysis`, `environmentalFactors` | PT | narrative sections and meta fallback |
| `observationalFactors`, `structureApproach`, `gearTechnique`, `QAcaptMike` | PT | narrative sections |
| `approaches` | `[]→ approach` | Approaches section: name, slug, `featuredDiagramUrl`, `description` |
| `baitfish` | `[]→ baitfish` | chips |
| `lureCatalog` | `[]→ lureCatalog` | gear rail: name, slug, `imageURL`, `websiteLink` |
| `lureGearCategory` | `[]→ lureGearCategory` | chips |
| `microSeason` | `[]→ microSeason` | chips |
| `mode` | `[]→ mode` | chips |
| `parentLure` | `[]→ parentLure` | chips |
| `region` | `[]→ region` | chips, related videos (raw `region[0]._ref`) |
| `seasons` | `[]→ season` | chips |
| `structureTypes` / `structure` | `[]→ structure`/`structureType` | **Same relationship under two names** (published vs drafts), merged with coalesce. Also drives the `/spots` structure filter |
| `targetSpecies` | `[]→ targetSpecies` | chips, `/spots` species filter, related videos (raw `_ref`s) |
| `techniqueRetrieve` | `[]→ techniqueRetrieve` | chips |
| `zone` | `[]→ zone` | chips |
| `relatedVideos` | `[]→ video` | read, but effectively unused (videos link to spots instead) |
| `boatRamps` | `[]→ spot` | nearby ramps |
| `nearbySpots` | `[]→ spot` | nearby list and markers: `name`, `id`, slug, `latitude`, `longitude`, `spotCard`/`captMikeNotes` |
| `subSpotsFXApproaches` | `[]→ spot` | sub-spots |

Reverse lookup: taxonomy and species pages find spots with `references(<taxonomy _id>)`, so **any** reference field on a spot pointing at a taxonomy doc counts.

## `video`

Used on `/videos`, `/videos/[slug]`, the homepage hero and rails, the header species menu, spot related videos and search.

| Field | Type | Used for |
|---|---|---|
| `_id`, `_type` | system | |
| `id` | string | *(search)* |
| `name` | string | title (preferred) |
| `youtubeTitle` | string | title fallback when `name` is empty |
| `slug.current` | slug | route `/videos/[slug]`. Videos without a slug are excluded everywhere |
| `videoID` | string | YouTube embed and thumbnail |
| `watchURL` | url | outbound link fallback |
| `videoFilmDate` | date | sort order (newest first) |
| `videoCategory` | string | index filter, detail |
| `boat`, `hosts` | raw field | detail page |
| `description` | PT | detail body and meta description |
| `region` | **single** `→ region` | label and link, related-video tier 2 |
| `targetspecies` | `[]→ targetSpecies` | **lowercase field name.** Filters, species rails, related-video tier 3 |
| `structure` | `[]→ structure` | index filter |
| `techniqueretrieve` | `[]→ techniqueRetrieve` | **lowercase field name.** Index filter |
| `lureGearCategory` | `[]→ lureGearCategory` | index filter |
| `season` | `[]→ season` | **singular field name.** Index filter |
| `spot` | `[]→ spot` | featured spots. Related-video tier 1 uses `references(spotId)` |
| `lureCatalog` | `[]→ lureCatalog` | gear slider under the player |

## `microSeason`

Used on `/seasons`, `/micro-seasons`, `/micro-seasons/[...slug]`, the header menu, the footer and search. Many of these fields are **not declared in the schema** today; they exist only in the data.

| Field | Type | Used for |
|---|---|---|
| `_id`, `_type` | system | |
| `id` | string | display code; reports join on it |
| `name`, `subtitle` | string | |
| `slug.current` | slug | **Hierarchical:** `parent` for a hub, `parent/region` for a regional variant. The app derives parent, children and siblings by splitting on `/` |
| `microseasonpostType` | string | `"hub"` or `"region"` |
| `startDate`, `endDate`, `peakStartDate`, `peakEndDate` | date | `/seasons` grouping, badges, sort order |
| `triggerType`, `triggerDetail` | string | |
| `imageURL` | url | plain URL, not a Sanity asset |
| `description` | PT | *(search)* |
| `targetSpecies` | `[]→ targetSpecies` | name and slug (filter pills) |
| `region` | `[]→ region` | name and slug, `region[0]` labels child runs |
| `zone`, `platform`, `method`, `mode`, `baitfish`, `seasons`, `structure`, `techniqueRetrieve` | `[]→` matching type | names only |
| `approaches` | `[]→ approach` | name, slug, `featuredDiagramUrl`, `description` (first 12 blocks) |
| `lureCatalog`, `parentLure`, `lureGearCategory` | `[]→` matching type | name and slug |
| `relatedVideos` | `[]→ video` | title, slug, `videoID`, `videoFilmDate` |
| `relatedFSSpots`, `relatedFXSpots` | `[]→ spot` | name and slug |

The mega menu and `/micro-seasons` also use hardcoded calendar windows in `lib/microSeasons.ts`, which join to these docs **by slug**.

## `report`

Used on `/reports`, `/reports/[slug]` and the header Reports menu.

| Field | Type | Used for |
|---|---|---|
| `_id`, `_updatedAt` | system | |
| `id` | string | Format `"CODE - …"`. The display code is the part before ` - ` |
| `name`, `displayName` | string | `displayName` is the headline and falls back to `name` |
| `slug.current` | slug | route |
| `imageURL` | url | hero image, plain URL |
| `reportDate`, `forecastEndDate` | date | sort order, banner |
| `description` | PT | body. The first `normal` block is the teaser and meta description. Includes `image` blocks (`asset->url`, `metadata.dimensions`, `alt`, `caption`) |
| `region` | `[]→ region` | labels, plus "More reports" matching on raw `_ref` |
| `platform`, `zone`, `seasons`, `targetSpecies`, `microSeasons`, `structure`, `approaches`, `techniqueRetrieve`, `parentLure` | `[]→` matching type | `_id`, name, slug, code |
| `relatedFSSpots`, `relatedFXSpots` | `[]→ spot` | spot cards (`id`, `spotCard`/`captMikeNotes`) |
| `relatedVideos` | `[]→ video` | video cards |

**Migration note:** imported report refs store the target's **code** in `_ref` (e.g. `BON`, `NS-WQ-fs`) instead of its `_id`, and the queries carry a workaround that joins on code. If the new dataset uses real `_id` refs, that workaround can be deleted.

## `speciesPost`

Used on `/species`, `/species/posts/[slug]`, `/species/[slug]` and the homepage how-to rail.

| Field | Type | Used for |
|---|---|---|
| `_id`, `_type`, `id`, `name` | | |
| `slug.current` | slug | route |
| `description` | PT | article body and the 45-word excerpt |
| `targetSpecies` | `[]→ targetSpecies` | facets, species-page matching, homepage rail |
| `baitfish` | `[]→ baitfish` | facets |

## Taxonomy types

The generic index and detail templates read the same small set of fields from each of these types. Routes come from `lib/taxonomy.ts`.

| Type | Route | Fields read |
|---|---|---|
| `targetSpecies` | `/species/[slug]` | `_id`, `_type`, `id`, `name`, `slug`, `description` (PT) |
| `structure` **and** `structureType` | `/structures/[slug]` | same, plus `zone[]` |
| `approach` | `/approaches/[slug]` | same, plus `featuredDiagramUrl` (ImageKit URL) and `zone[]` |
| `techniqueRetrieve` | `/techniques/[slug]` | same, plus `featuredDiagramUrl` and `zone[]` |
| `lureCatalog` | `/lures/[slug]` | same, plus `imageURL` and `websiteLink` |
| `gearPost` **and** `lureGearCategory` | `/gear/[slug]` | same |
| `parentLure` | `/parent-lures/[slug]` | same, plus `imageURL` and `zone[]` |
| `baitfish` | `/baitfish/[slug]` | same. The nav excludes slug `x` |
| `microSeason` | see above | |
| `region` | `/regions/[slug]` | same |
| `season` | `/seasons/[slug]` | same |
| `zone` | `/zones/[slug]` | same |
| `platform`, `method`, `mode` | no route | `name`, `slug`, `id`; only read through references |

### `observational` and `environmental`

Used on `/observational/[slug]`, `/environmental/[slug]` and `/system/[zone]`.

`_id`, `_type`, `id`, `name`, `slug`, `description` (PT), `zone[]` (raw `_ref`s mapped to system pages).

`/system/[zone]` gathers `approach`, `structure`, `parentLure`, `techniqueRetrieve`, `observational` and `environmental` docs by their `zone[]` ref. **`zone` must exist on all six types**, even though the current schema declares it on only three.

## Portable Text block types

The PT renderers (`components/portable-text/SpotPortableText.tsx`, `RichTable.tsx`, `components/report/ReportPortableText.tsx`) handle:

- **Styles:** `normal`, `h1`–`h4`, `blockquote`
- **Lists:** `bullet`, `number`
- **Marks:** `strong`, `em`, `code`, `underline`, `strike-through`, `link` (`href`; links starting with `/` or `#` are internal)
- **`richTableBlock`:** `hasColumnTitles`, `hasRowTitles`, `columnHeaders[]` (`title`, `cellIndex`, `width`), `rows[]` (`title`, `cells[].content` as PT)
- **`image`:** reports only (`asset`, `alt`, `caption`)

Any other block type is skipped and logs an "Unknown block type" warning.

## Hardcoded values tied to the current dataset

These values live in code, not in the queries. **Re-check them against the new dataset.**

| File | What | Keyed on |
|---|---|---|
| `lib/system-zones.ts` | Boat Inshore, Boat Offshore and Shore zones | zone **`_id` UUIDs** |
| `lib/nav.ts` | header species menu (14 species) | targetSpecies **`_id` UUIDs** and slugs |
| `lib/homepage-season.ts` | homepage Albie/Bonito/Striper rails | targetSpecies **`_id` UUIDs** and slugs |
| `app/(site)/page.tsx` | hero video (`HERO_VIDEO_SLUG`), Peak Fishing spots (`HOME_PEAK_SPOT_SLUGS`) | video and spot **slugs** |
| `lib/microSeasons.ts` | calendar windows | microSeason **slugs** |
| `lib/system.ts` | system-page videos | YouTube IDs (not Sanity) |

If the new dataset keeps the same `_id`s and slugs, nothing changes here. Otherwise, update these files.

The `drafts.`-prefix and code-join workarounds in `queries.ts` exist only to cope with the current dataset's weak refs. With clean refs (`_ref` set to the published `_id`) in the new dataset, they can be replaced with plain `->` derefs.

## Cache revalidation

`app/api/revalidate/route.ts` reads `_type` and `slug` from the Sanity webhook payload to decide which cached pages to refresh. Make sure the new dataset's webhook sends both fields.
