# v2 Schema Reference

Every document type, object type and field in the **v2** Sanity workspace (`/v2`, dataset `v2`, project `y83nf1qy`).

Source of truth: [`schemaTypes/v2/`](../schemaTypes/v2/). This file describes the schema on `feature/v2-schema` after commit `cd6bd5f`, plus the HTML page import changes (spot `intro` and `sections`, and the Portable Text objects). If the code and this file disagree, the code wins.

- [Part A: How the types are put together](#part-a-how-the-types-are-put-together)
- [Part B: Page types](#part-b-page-types)
- [Part C: Tag types](#part-c-tag-types)
- [Part D: Object types](#part-d-object-types)
- [Part E: Portable Text fields](#part-e-portable-text-fields)

---

## Part A: How the types are put together

The v2 schema has **16 page types**, **14 tag types** and **8 object types** (4 used by fields, 4 used inside Portable Text).

Most page types are built by one helper, `pageType()` in [`shared/page.ts`](../schemaTypes/v2/shared/page.ts). It assembles each document's fields in this order:

1. **Core fields** (`id`, `code`, `name`, `slug`)
2. **Sheet fields** (`pageType`, `stack`, `launch`, `sourceDoc`, `sourcePath`)
3. The type's **own fields**
4. The **shared tag block** (23 reference fields, same on every page type)
5. The type's **body fields** (Portable Text)

`spot` is defined by hand but follows the same order. `subSpot` uses `pageType()` but skips the tag block.

The fields in steps 1, 2 and 4 are described once below and are not repeated for each type. Each type's section in Part B lists only its own fields and body fields.

### Field groups (studio tabs)

Every page type uses these groups. Tag types have no groups.

| Group | Title | What goes there |
|---|---|---|
| `main` | Main | Core fields, `pageType`, and most type-specific fields (default tab) |
| `tags` | Tags | The shared tag block |
| `body` | Body | Portable Text body fields |
| `sheet` | Sheet & launch | Sheet bookkeeping: `stack`, `launch`, `sourceDoc`, `sourcePath`, `masterSlug` and similar |

### A1. Core fields (all page types and all tag types)

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | The sheet's full `CODE - Name` string. |
| `code` | string | yes | Text before ` - ` in `id`. The join key. Must be unique **per document type** (validated against the dataset, ignoring drafts of itself and version docs). |
| `name` | string | yes | Display name. |
| `slug` | slug | yes | Generated from `name`, max 128 chars. Unique **per type** (not site-wide). May not contain `/`, except on `microSeason`, where `parent/region` form is allowed. |

### A2. Sheet fields (all page types)

| Field | Type | Group | Notes |
|---|---|---|---|
| `pageType` | string (dropdown) | main | Required. The allowed values differ per type (listed in Part B). Only documents whose page type is a real page get a front-end route. |
| `stack` | string (radio) | sheet | `SYSTEM` or `LOCAL`. |
| `launch` | string (radio) | sheet | `1`, `2` or `South`. Held rows load unpublished with the launch they belong to. Blank means launch 1, live now. |
| `sourceDoc` | string | sheet | The master doc this page is built from. |
| `sourcePath` | string | sheet | |

Tag types carry `launch` (same options) but none of the other sheet fields.

### A3. The shared tag block (all page types except `subSpot`)

Same names, targets and order on every page type. All are in the `tags` group. All references are strong in the schema; the loader marks references to held (unpublished) documents as weak with `_strengthenOnPublish`.

| Field | Type | Points to |
|---|---|---|
| `postType` | reference (single) | `postType` |
| `zone` | array of references | `zone` |
| `platform` | array of references | `platform` |
| `macroRegion` | array of references | `macroRegion` |
| `region` | array of references | `region` |
| `microRegion` | array of references | `microRegion` (optional; state is derived from region) |
| `relatedFSSpots` | array of references | `spot` |
| `relatedFXSpots` | array of references | `spot` |
| `season` | array of references | `season` |
| `microSeason` | array of references | `microSeason` |
| `environmentalFactorCodes` | array of `factorRef` | E codes, each linking to a `systemArticle` section |
| `observationalFactorCodes` | array of `factorRef` | O codes, each linking to a `systemArticle` section |
| `mode` | array of references | `mode` |
| `structure` | array of references | `structure` |
| `approach` | array of references | `approach` |
| `method` | array of references | `method` |
| `techniqueRetrieve` | array of references | `techniqueRetrieve` |
| `lureGearCategory` | array of references | `lureGearCategory` |
| `parentLure` | array of references | `parentLure` |
| `lureCatalog` | array of references | `lureCatalog` |
| `targetSpecies` | array of references | `targetSpecies` |
| `baitfish` | array of references | `baitfish` |
| `relatedVideos` | array of references | `video` |

> `environmentalFactorCodes` and `observationalFactorCodes` carry the `Codes` suffix so that `spot` can keep `environmentalFactors` and `observationalFactors` as its Part 2 and Part 3 Portable Text fields.

---

## Part B: Page types

Each section lists the allowed `pageType` values, then the type's own fields and body fields. Core fields, sheet fields and the tag block (Part A) are present on every type unless noted. Fields are in the `main` group unless noted.

### `spot` (Spot)

File: [`pages/spot.ts`](../schemaTypes/v2/pages/spot.ts). Uses a custom input component (`JsonImportField`) on the document form.

**Page types:** `Parent FS`, `fs - Featured Spot`, `fx Approach`, `Loop`, `Region`, `Boat Ramp`

**Own fields**

| Field | Type | Notes |
|---|---|---|
| `spotId` | string | |
| `version` | string | |
| `publishDate` | datetime | |
| `latitude` | number | |
| `longitude` | number | |
| `zoomLevel` | number | 0 to 22 |
| `parkingLatitude` | number | |
| `parkingLongitude` | number | |
| `parkingMapLink` | url | http/https |
| `depthRange` | string | |
| `hazards` | text | |
| `boatRamps` | array of `boatRampLink` | Each item: ramp (a `spot` with page type `Boat Ramp`), distance, unit |
| `nearbySpots` | text | Display text for now. Becomes references once the Boat MEGA carries codes. Until then the front end computes nearby spots from lat/long. |
| `tideStationId` | string | |
| `currentStationId` | string | |
| `tideVariance` | number | |
| `onshoreWind` | text | |
| `offshoreWind` | text | |
| `structureNotes` | text | |
| `approachNotes` | text | |
| `gearTechniqueText` | text | Plain text from the sheet. The Part 5 rich text is `gearTechnique`. |
| `lureCatalogField` | text | |
| `approachCodePrefix` | string | |
| `approachCount` | number | Integer, 0 or more |
| `gpxFile` | url | |
| `spotChartUrl` | url | |
| `featuredImage` | image | Hotspot on; sub-fields `alt`, `caption` |

Sub-spots are not stored on the spot. They are found through `subSpot.parentSpot`.

**Body fields** (`body` group)

| Field | Title |
|---|---|
| `spotCard` | Spot Card |
| `intro` | Intro: what the page shows before its first section (hero image, map, video) |
| `captMikeNotes` | Capt. Mike's Notes |
| `historicalAnalysis` | Part 1 - Historical Analysis |
| `environmentalFactors` | Part 2 - Environmental Factors |
| `observationalFactors` | Part 3 - Observational Factors |
| `structureApproach` | Part 4 - Structure & Approach |
| `gearTechnique` | Part 5 - Gear & Technique |
| `QAcaptMike` | Q&A with Capt. Mike |
| `sections` | Other Sections: array of `articleSection`. H2s that are not one of the seven parts, in page order, each with its anchor (Safety & Access; a Loop page's sections) |

All are Portable Text except `sections`. The seven parts match the production field names and `NARRATIVE_FIELDS` in `tools/docxImport/splitSections.ts`, which the Word and HTML importers fill by H2 heading.

### `subSpot` (Sub-spot)

File: [`pages/subSpot.ts`](../schemaTypes/v2/pages/subSpot.ts). A map point shown on its parent spot. No page of its own. **No shared tag block**; it has its own smaller set of tag references instead.

**Page types:** `Sub-spot (map point; no page of its own)`

| Field | Type | Group | Notes |
|---|---|---|---|
| `parentSpot` | reference → `spot` | main | Required |
| `latitude` | number | main | |
| `longitude` | number | main | |
| `depthRange` | string | main | |
| `targetSpecies` | array of references → `targetSpecies` | tags | |
| `structure` | array of references → `structure` | tags | |
| `approach` | array of references → `approach` | tags | |
| `region` | array of references → `region` | tags | |
| `zone` | array of references → `zone` | tags | |
| `platform` | array of references → `platform` | tags | |
| `tideStationLink` | url | main | |
| `mapLink` | url | main | |
| `verified` | boolean | main | |
| `docSource` | string | sheet | |
| `coordConfidence` | text | sheet | |

**Body fields:** none.

### `microSeason` (Micro Season)

File: [`pages/microSeason.ts`](../schemaTypes/v2/pages/microSeason.ts). Slugs may use `parent/region` form; the front end splits on `/` to find parent, children and siblings.

**Page types:** `Hub`, `Hub (no children)`, `Region`, `Single`, `Tag only (no page)`

| Field | Type | Group | Notes |
|---|---|---|---|
| `subtitle` | string | main | |
| `parentMicroSeason` | reference → `microSeason` | main | |
| `startDate` | `monthDay` | main | Month and day, no year |
| `endDate` | `monthDay` | main | |
| `peakStartDate` | `monthDay` | main | |
| `peakEndDate` | `monthDay` | main | |
| `triggerType` | string | main | |
| `triggerDetail` | text | main | |
| `skillScore` | number | main | Integer |
| `buildTier` | string | sheet | |
| `imageURL` | url | main | |
| `masterSlug` | string | sheet | |
| `relatedSubSpots` | text | main | Plain text for now: the codes are Boat MEGA pins with no `subSpot` docs yet. |
| `relatedLoops` | array of references → `spot` | main | |

**Body fields:** `description` (Portable Text)

### `systemArticle` (System Article)

File: [`pages/systemArticle.ts`](../schemaTypes/v2/pages/systemArticle.ts). Replaces the production `historical`, `environmental` and `observational` types and holds the two Part 4 library pages (P4-OF-LIB, P4-WC-LIB). Long pages keep their sections as data.

**Page types:** `The Foundation`, `The Report Tool`, `System article (long form)`, `System article (library page)`

| Field | Type | Group | Notes |
|---|---|---|---|
| `part` | string (radio) | main | Required. `P1` Historical, `P2` Environmental Factors, `P3` Observational Factors, `P4` Structure & Approach |
| `postNumber` | number | main | |
| `sectionCount` | number | main | |
| `sourceSections` | text | sheet | |
| `progressBarUrl` | url | main | |
| `partGraphics` | array of url | main | Ordered ImageKit graphic URLs |

**Body fields**

| Field | Type | Title |
|---|---|---|
| `description` | Portable Text | Body / Intro |
| `sections` | array of `articleSection` | Sections (each has its own Portable Text `body`) |

### `structure` (Structure)

File: [`pages/structureApproach.ts`](../schemaTypes/v2/pages/structureApproach.ts)

**Page types:** `structure`, `Tag only (no page)`

| Field | Type | Group | Notes |
|---|---|---|---|
| `parentCode` | reference → `structure` | main | |
| `p4Post` | text | sheet | |
| `featuredDiagramUrl` | url | main | |
| `featuredDiagramCaption` | string | main | |
| `progressBarUrl` | url | main | |
| `partGraphics` | array of url | main | |

**Body fields**

| Field | Type | Notes |
|---|---|---|
| `description` | Portable Text | |
| `sections` | array of `articleSection` | The long structure post's approaches, each with its anchor |

### `approach` (Approach)

File: [`pages/structureApproach.ts`](../schemaTypes/v2/pages/structureApproach.ts)

**Page types:** `approach`, `Tag only (no page)`

| Field | Type | Group | Notes |
|---|---|---|---|
| `parentCode` | reference → `approach` | main | |
| `p4Post` | text | sheet | |
| `hostPost` | reference → `structure` or `systemArticle` | main | The long page that hosts this approach |
| `hostAnchor` | string | main | Section anchor on the host post |
| `approachRod` | array of references → `rod` | main | |
| `featuredDiagramUrl` | url | main | |
| `featuredDiagramCaption` | string | main | |
| `progressBarUrl` | url | main | |
| `partGraphics` | array of url | main | |

**Body fields:** `description` (Portable Text)

### `techniqueRetrieve` (Technique / Retrieve)

File: [`pages/structureApproach.ts`](../schemaTypes/v2/pages/structureApproach.ts)

**Page types:** `techniqueRetrieve`

| Field | Type | Notes |
|---|---|---|
| `parentCode` | reference → `techniqueRetrieve` | |
| `featuredDiagramUrl` | url | |
| `featuredDiagramCaption` | string | |

**Body fields:** `description` (Portable Text)

### `lureGearCategory` (Lure / Gear Category)

File: [`pages/gear.ts`](../schemaTypes/v2/pages/gear.ts)

**Page types:** `lureGearCategory`

| Field | Type |
|---|---|
| `imageURL` | url |
| `websiteLink` | url |

**Body fields:** `description` (Portable Text)

### `parentLure` (Parent Lure)

File: [`pages/gear.ts`](../schemaTypes/v2/pages/gear.ts)

**Page types:** `parentLure`

| Field | Type |
|---|---|
| `lParentURL` | url |
| `imageURL` | url |
| `websiteLink` | url |

**Body fields:** `description` (Portable Text)

### `lureCatalog` (Lure Catalog)

File: [`pages/gear.ts`](../schemaTypes/v2/pages/gear.ts)

**Page types:** `Primary`, `Parent`, `Repurposed`

| Field | Type | Notes |
|---|---|---|
| `mpn` | string | |
| `upc` | string | |
| `variantid` | string | |
| `weight` | number | Ounces |
| `minDepth` | number | |
| `maxDepth` | number | |
| `pairedRod` | array of references → `rod` | |
| `imageURL` | url | |
| `websiteLink` | url | |
| `catalogField` | string | |
| `catalogFieldAlso` | string | |
| `catalogStatus` | string | |

**Body fields:** `description` (Portable Text)

### `gearPost` (Gear Post)

File: [`pages/gear.ts`](../schemaTypes/v2/pages/gear.ts)

**Page types:** `Hub`, `Lure Deep Dive`, `Application`, `Rod`, `HowTo`, `System`, `Loadout`, `Region Gear Guide`

| Field | Type | Group |
|---|---|---|
| `family` | string | main |
| `parentPost` | reference → `gearPost` | main |
| `pairedRods` | array of references → `rod` | main |
| `metaTitle` | string | main |
| `metaDescription` | text | main |
| `masterSlug` | string | sheet |
| `progressBarUrl` | url | main |
| `partGraphics` | array of url | main |

**Body fields:** `description` (Portable Text)

### `speciesPost` (Species Post)

File: [`pages/posts.ts`](../schemaTypes/v2/pages/posts.ts)

**Page types:** `Landing`, `1 Guide`, `2 By Month`, `5 E&O`, `6 Pre-Trip`, `7 S&A`, `8 On-Scene`, `X Loadout`, `10 Rods & Rigging`, `11 Etiquette`, `12 Conservation`, `Lure Selection Guide`, `Troubleshooting`, `Bait Guide`, `Calendar`, `Color Guide`, `Match the Hatch`, `Whale Guide`, `Framework`, `Recon`

| Field | Type | Group | Notes |
|---|---|---|---|
| `speciesStack` | string | main | |
| `image` | image | main | Hotspot on; sub-field `alt` |
| `rods` | array of references → `rod` | main | |
| `challenges` | text | main | |
| `conservation` | array of references → `conservation` | main | |
| `masterSlug` | string | sheet | |

**Body fields:** `description` (Portable Text, titled "Body")

### `ecPost` (Etiquette & Conservation Post)

File: [`pages/posts.ts`](../schemaTypes/v2/pages/posts.ts)

**Page types:** `Etiquette`

**Own fields:** none.

**Body fields:** `description` (Portable Text, titled "Body")

### `blogPost` (Blog Post)

File: [`pages/posts.ts`](../schemaTypes/v2/pages/posts.ts)

**Page types:** `Capt. Mike's Field Notes`, `Capt. Mike's Rules of Thumb`, `Structure family essay`

**Own fields:** none.

**Body fields:** `description` (Portable Text, titled "Body")

### `video` (Video)

File: [`pages/posts.ts`](../schemaTypes/v2/pages/posts.ts)

**Page types:** `Video Blog`, `FS`, `FX`

| Field | Type | Notes |
|---|---|---|
| `watchURL` | url | |
| `videoID` | string | YouTube video ID |
| `youtubeTitle` | string | |
| `videoFilmDate` | date | |
| `videoCategory` | string | |
| `sctvEpisode` | string | |
| `hosts` | string | |
| `boat` | string | |
| `lureCatalogPrimary` | string | Plain text for now: the sheet values do not match `lureCatalog` codes |

**Body fields:** `description` (Portable Text)

### `report` (Report)

File: [`pages/posts.ts`](../schemaTypes/v2/pages/posts.ts)

**Page types:** `report`

| Field | Type | Notes |
|---|---|---|
| `displayName` | string | Headline. Falls back to `name`. |
| `imageURL` | url | |
| `reportDate` | date | |
| `forecastEndDate` | date | |

**Body fields:** `description` (Portable Text, titled "Body"). This is the only Portable Text field that also allows inline images.

---

## Part C: Tag types

Tag types are taxonomy documents referenced from page types. They have the core fields (A1), a Portable Text `description`, and `launch`. They have no field groups, no `pageType` and no tag block. Studio preview shows `name` with `code` as the subtitle.

### Simple tags

File: [`tags/simpleTags.ts`](../schemaTypes/v2/tags/simpleTags.ts). Fields: `id`, `code`, `name`, `slug`, `description` (Portable Text), `launch`. Nothing else.

| Type | Title | Notes |
|---|---|---|
| `zone` | Zone | |
| `platform` | Platform | |
| `method` | Method | |
| `season` | Season | |
| `postType` | Post Type | Renamed from production `post-type` |
| `mode` | Mode | |
| `conservation` | Conservation | Conservation (CN) codes, referenced by `speciesPost.conservation` |

### Geography tags

File: [`tags/geography.ts`](../schemaTypes/v2/tags/geography.ts). All four share the core fields plus:

| Field | Type | Notes |
|---|---|---|
| `level` | string | |
| `status` | string (radio) | `In system now` or `Future Build` |
| `sort` | number | |
| `description` | Portable Text | |
| `launch` | string (radio) | |

Type-specific fields:

| Type | Extra fields |
|---|---|
| `state` | `state` (string, the state code) |
| `macroRegion` | `code_status` (string), `state` (reference → `state`) |
| `region` | `code_status` (string), `type` (string: inshore, offshore, federal and so on), `state` (array → `state`; a region can span states, and `federal` is left out), `macroRegion` (array → `macroRegion`), `zone` (array → `zone`), `microSeason` (array → `microSeason`) |
| `microRegion` | `code_status` (string), `state` (array → `state`; some straddle a border), `region` (array → `region`), `macroRegion` (array → `macroRegion`), `zone` (array → `zone`) |

### Species tags

File: [`tags/species.ts`](../schemaTypes/v2/tags/species.ts). `targetSpecies` and `baitfish` have identical fields:

| Field | Type | Notes |
|---|---|---|
| core fields | | `id`, `code`, `name`, `slug` |
| `scientificName` | string | |
| `description` | Portable Text | |
| `image` | image | Hotspot on; sub-field `alt`. Used as the studio preview thumbnail. |
| `launch` | string (radio) | |

### `rod` (Rod)

File: [`tags/rod.ts`](../schemaTypes/v2/tags/rod.ts). The sheet's `action` column on this tab is the rod's action, not a crosswalk action.

| Field | Type |
|---|---|
| core fields | `id`, `code`, `name`, `slug` |
| `mpn` | string |
| `moniker` | string |
| `rodZone` | string |
| `rodPlatform` | string |
| `powerInshore` | string |
| `powerOffshore` | string |
| `action` | string |
| `length` | string |
| `lureRange` | string |
| `sweetSpot` | string |
| `methods` | string |
| `targetSpecies` | array of references → `targetSpecies` |
| `productUrl` | url |
| `status` | string |
| `image1` to `image4` | url (four fields) |
| `rodPost` | reference → `gearPost` |
| `description` | Portable Text |
| `launch` | string (radio) |

---

## Part D: Object types

Files: [`shared/objects.ts`](../schemaTypes/v2/shared/objects.ts) and, for the four Portable Text objects, [`shared/portableText.ts`](../schemaTypes/v2/shared/portableText.ts). These are embedded inside documents, not stored on their own.

### `factorRef` (Factor)

An E or O factor code that points at its section of a long system article. Used by `environmentalFactorCodes` and `observationalFactorCodes`.

| Field | Type | Notes |
|---|---|---|
| `code` | string | Required |
| `name` | string | |
| `page` | reference → `systemArticle` | The Part 2 or Part 3 long page that explains this code |
| `anchor` | string | Section anchor on that page, without `#`. Empty until the sheet maps codes to sections. |

### `articleSection` (Section)

A section of a long page, with its anchor stored as data. Used by `systemArticle.sections`, `structure.sections` and `spot.sections`.

| Field | Type | Notes |
|---|---|---|
| `title` | string | Required |
| `anchor` | string | Required. Without `#`, letters, digits, `-` and `_` only (for example `s1-wind`) |
| `codes` | array of string | Factor or approach codes covered in this section |
| `body` | Portable Text | |

### `monthDay` (Month and day)

A date with no year. Used by the four `microSeason` date fields.

| Field | Type | Notes |
|---|---|---|
| `month` | number | Required, integer 1 to 12 |
| `day` | number | Required, integer 1 to 31 |

### `boatRampLink` (Boat Ramp)

A boat ramp near a spot, with its distance. Used by `spot.boatRamps`.

| Field | Type | Notes |
|---|---|---|
| `ramp` | reference → `spot` | Required. Filtered to spots with `pageType == "Boat Ramp"` |
| `distance` | number | |
| `unit` | string (radio) | `mi` or `nm` |

### `figure` (Figure), inside Portable Text

An image on its CDN URL (ImageKit, or cdn.shopify.com for catalog photos). Not an uploaded asset.

| Field | Type | Notes |
|---|---|---|
| `url` | url | Required |
| `alt` | string | |
| `caption` | string | From `<figcaption>` |
| `role` | string | From `data-kind`: `hero`, `hero-lure`, `fish`, `action`, `bait`. Empty for a plain image (plates, diagrams) |
| `match` | string | From `data-match` |

### `youtube` (YouTube Video), inside Portable Text

| Field | Type | Notes |
|---|---|---|
| `videoId` | string | Required |
| `url` | url | The embed URL |
| `title` | string | The iframe's title |
| `caption` | string | From the `<figcaption>` of a `<figure data-kind="video">` |
| `match` | string | From `data-match` |

### `mapEmbed` (Map Embed), inside Portable Text

The Google Maps satellite view on shore spot pages.

| Field | Type | Notes |
|---|---|---|
| `url` | url | Required |
| `title` | string | |

### `callout` (Callout), inside Portable Text

| Field | Type | Notes |
|---|---|---|
| `kind` | string | Required. From `<aside data-kind>`: `note`, `takeaway`, `output`, `capt-mike`, `challenge`, `local`, `conservation`, `sources`. The spec lists 11 kinds; only these 8 appear in the sample pages. Other values are accepted |
| `image` | `figure` | A logo the callout opens with (the Hogy #hookone inset) |
| `body` | Portable Text, text only | Paragraphs, lists, code lines. No figures, tables or embeds |

---

## Part E: Portable Text fields

All Portable Text in v2 is built by `ptField()` in [`shared/portableText.ts`](../schemaTypes/v2/shared/portableText.ts). There are two variants.

### What a Portable Text field can contain

**Standard** (every Portable Text field except `report.description` and `callout.body`):

| Member | Details |
|---|---|
| Text block | Styles: Normal, H1, H2, H3, H4, Quote (`blockquote`), Code line (`codeLine`). Lists: bullet, numbered. Decorators: strong, em, code, underline, strike-through. Annotation: `link` with `href` (http, https, mailto, tel, or relative; links starting with `/` or `#` are treated as internal by the front end). Heading blocks imported from HTML also carry `anchor` (the heading's id, without `#`); Studio keeps it but has no input for it. |
| `richTableBlock` | Table, from `sanity-plugin-rich-table` |
| `figure` | Image on its CDN URL, with alt, caption, role and match |
| `youtube` | YouTube video |
| `mapEmbed` | Map embed |
| `callout` | Callout box with a kind, an optional opening image and a text-only body |

How the import pages map onto these:

| HTML (spec v1.4) | Portable Text |
|---|---|
| `<h2 id>`, `<h3 id>`, `<h4 id>` | Text block, style `h2` to `h4`, with `anchor` |
| `<p data-kind="code-line">` | Text block, style `codeLine` |
| `<table>` | `richTableBlock`. A `<thead>` or a first row of `<th>` is the header row; `<th>` down the first column means row labels and no header row. `<br>` in a cell is a line break |
| `<figure><img><figcaption>` | `figure` |
| `<iframe>` (YouTube), `<figure data-kind="video">` | `youtube` |
| `<iframe>` (Google Maps) | `mapEmbed` |
| `<aside data-kind>` | `callout` |

**Report** (`report.description` only): everything in Standard, plus

| Member | Details |
|---|---|
| `image` | Hotspot on; sub-fields `alt`, `caption` |

The front end needs a renderer for `figure`, `youtube`, `mapEmbed`, `callout` and the `codeLine` style, and should set `id={anchor}` on headings.

### Which types have Portable Text, and in which fields

**Page types**

| Type | Portable Text fields | Variant |
|---|---|---|
| `spot` | `spotCard`, `intro`, `captMikeNotes`, `historicalAnalysis`, `environmentalFactors`, `observationalFactors`, `structureApproach`, `gearTechnique`, `QAcaptMike` (9 fields), plus `sections[].body` | Standard |
| `subSpot` | none | |
| `microSeason` | `description` | Standard |
| `systemArticle` | `description` (titled "Body / Intro"), plus `sections[].body` in each `articleSection` | Standard |
| `structure` | `description`, plus `sections[].body` in each `articleSection` | Standard |
| `approach` | `description` | Standard |
| `techniqueRetrieve` | `description` | Standard |
| `lureGearCategory` | `description` | Standard |
| `parentLure` | `description` | Standard |
| `lureCatalog` | `description` | Standard |
| `gearPost` | `description` | Standard |
| `speciesPost` | `description` (titled "Body") | Standard |
| `ecPost` | `description` (titled "Body") | Standard |
| `blogPost` | `description` (titled "Body") | Standard |
| `video` | `description` | Standard |
| `report` | `description` (titled "Body") | **Report (allows images)** |

**Tag types:** every tag type has exactly one Portable Text field, `description`, in the Standard variant:
`zone`, `platform`, `method`, `season`, `postType`, `mode`, `conservation`, `state`, `macroRegion`, `region`, `microRegion`, `targetSpecies`, `baitfish`, `rod`.

**Object types**

| Object | Portable Text fields |
|---|---|
| `articleSection` | `body` (Standard) |
| `callout` | `body` (text only: text blocks, no objects) |
| `factorRef` | none |
| `monthDay` | none |
| `boatRampLink` | none |
| `figure`, `youtube`, `mapEmbed` | none |

### Things that look like rich text but are not

These are plain `text` or `string` fields. Import plain strings into them, not Portable Text arrays.

| Type | Field | Note |
|---|---|---|
| `spot` | `gearTechniqueText` | The sheet's plain-text gear column. The Portable Text version is `gearTechnique`. |
| `spot` | `hazards`, `nearbySpots`, `onshoreWind`, `offshoreWind`, `structureNotes`, `approachNotes`, `lureCatalogField` | Multi-line plain text |
| `spot` | `environmentalFactorCodes`, `observationalFactorCodes` | Arrays of `factorRef` objects (tags), not narrative. The narrative is `environmentalFactors` / `observationalFactors`. |
| `microSeason` | `triggerDetail`, `relatedSubSpots` | Plain text |
| `speciesPost` | `challenges` | Plain text |
| `gearPost` | `metaDescription` | Plain text |
| `structure`, `approach` | `p4Post` | Plain text (sheet group) |
| `systemArticle` | `sourceSections` | Plain text (sheet group) |
| `subSpot` | `coordConfidence` | Plain text (sheet group) |

Note that on posts, the body field is named `description` even where the studio titles it "Body". Queries and importers must use `description`.
