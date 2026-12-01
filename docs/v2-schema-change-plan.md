# v2 Schema Change Plan: Central Sheet v1.45 vs. current Sanity schema

**Revised:** 2026-11-17, with Ian's decisions and the front-end field inventory. This version supersedes the earlier plan of the same date.
**Updated:** 2026-11-17 (build), with the Step 0 findings from the sheet and Ian's answers. The schema in `schemaTypes/v2/` implements this version. See section 10 for the build notes.
**Compared:** `mds/SC_Sanity_Central_Sheet_v1_45_FINAL_2026-11-16.xlsx` (41 tabs) against `schemaTypes/*.ts` (25 types) and `docs/sanity-field-inventory.md` (every field the Next.js front end reads).
**Status of v2:** the dataset is empty, so nothing below needs a migration. The schema is designed for the sheet and loaded fresh.

---

## 1. What changed since the first version

1. **The site has never been live.** There are no redirects to build. The `redirect` type, the redirect table, spot `oldUrls` and the old-slug columns are all out. RETIRE rows are not loaded at all.
2. **All twelve decisions are settled** (section 7).
3. **The front-end inventory is in.** Section 5 lists what the front end reads that changes name or shape.
4. **The open items from the first build pass are settled** (spot body names, the launch values, plain text for two unresolvable columns, verbatim `pageType` values). What is left is in section 8.
5. **Body content is out of scope.** This plan covers the schema and the sheet load only. Portable Text bodies are loaded separately with the existing CSV, JSON and HTML importers.

## 2. The short version

1. **Eight new document types:** `state`, `macroRegion`, `microRegion`, `conservation` (tag), `rod`, `subSpot`, `ecPost`, and `systemArticle`. The last one replaces `historical`, `environmental` and `observational`.
2. **A shared tag block on every page type**, so field names, reference targets and order are identical everywhere.
3. **Tag-only documents.** Some approach, structure and micro season rows are tags with no page, or tags whose page is a section of another post. They are marked with `pageType` and `hostPost`. The front end gives them no route.
4. **Long-form pages with sections.** Parts 2 and 3 become 3 long pages each. Part 4 structure posts hold their approaches as sections. Sections are stored as data, with their anchors.
5. **Field names are normalized** (`seasons` to `season`, `targetspecies` to `targetSpecies`, and so on). The front end's GROQ has to change with them.
6. **Held rows load unpublished** with a `launch` field.
7. **Ids:** existing production docs keep their UUID, new docs get a deterministic id, and every doc carries a `code` field as the join key.

About 2,700 documents load: 2,077 page rows and 626 tag rows. RETIRE (524) and PLACEHOLDER (6) rows are skipped.

---

## 3. How the sheet is organized

- **TAG tabs** (14): filter vocabularies. Each row is a tag document. The `check` column says MATCH / FIX / ADD / RETIRE / MOVE / PLACEHOLDER.
- **SYS and LOC tabs:** page types. `microSeason`, `speciesPost`, `gearPost`, `blogPost` and `video` are each split across a SYS and a LOC tab. The stack is a field on the row, not a separate type.
- **Every page row** has crosswalk columns (`action`, `oldId`, `oldName`, `oldSlug`, `oldTab`, `redirectTo`), meta (`stack`, `pageType`, `built`), the tag block, tab-specific columns, then stamps (`sourceDoc`, `sourcePath`, `docCheck`, `sourceDB`, `tagsAdded`, `flags`, `tagCheck`).
- **Value format:** `CODE - Name`, with `"; "` between values. Split on `"; "` outside parentheses only. The stable key is the code before ` - `.
- **Body text is not in the sheet.** `sourceDoc` and `sourcePath` name the master doc each page is built from. Bodies are loaded separately with the existing CSV, JSON and HTML importers.
- **Tab-aware loading:** `TAG rod NEW` has its own `action` column (the rod's action), unrelated to the crosswalk `action` on page tabs.

**Row counts by action (page tabs).** RETIRE rows are not loaded.

| Tab | Rows | NEW | UPDATE (+RETITLE) | RETIRE | Notes |
|---|---|---|---|---|---|
| SYS P1 historicalFactors | 2 | 0 | 2 | 0 | becomes `systemArticle` |
| SYS P1 microSeason | 61 | 38 | 23 | 0 | 14 are tag-only parents |
| LOC P1 microSeason | 194 | 37 | 149 | 8 | slugs are `parent/region` |
| SYS P2 environmentalFactors | 44 | 3 | 0 | 41 | 3 long pages; becomes `systemArticle` |
| SYS P3 observationalFactors | 32 | 0 | 3 | 29 | 3 long pages; becomes `systemArticle` |
| SYS P4 structure | 113 | 44 | 68 | 1 | 32 tag-only (Southern, launch "South") |
| SYS P4 approach | 254 | 70 | 112 | 72 | 37 tag-only; 133 have `hostPost`; 2 library pages become `systemArticle` |
| SYS P5 lureGearCategory | 29 | 5 | 23 | 1 | |
| SYS P5 parentLure | 72 | 18 | 54 | 0 | |
| SYS P5 lureCatalog | 709 | 89 | 414 | 206 | |
| SYS P5 techniqueRetrieve | 48 | 10 | 38 | 0 | |
| SYS P5 gearPost | 93 | 5 | 82 | 6 | |
| LOC P5 gearPost | 10 | 10 | 0 | 0 | regional gear guides (HTML source) |
| SYS SPECIES speciesPost | 166 | 26 | 47 | 93 | |
| LOC SPECIES speciesPost | 40 | 12 | 4 | 24 | |
| SYS EC conservation NEW | 3 | 3 | 0 | 0 | new type `ecPost` |
| SYS BLG blogPost | 65 | 11 | 21 | 33 | |
| LOC BLG blogPost | 8 | 0 | 5 | 3 | |
| SYS MEDIA SCTV.videos | 48 | 23 | 25 | 0 | |
| LOC MEDIA SCTV.videos | 93 | 2 | 91 | 0 | |
| LOC 01 spot | 492 | 252 | 236 | 4 | 20 albie pages held for launch 2 |
| LOC 01 subSpot NEW | 21 | 21 | 0 | 0 | new type; map points with no page |
| LOC W-LOG report | 3 | 0 | 1 | 2 | |

**TAG tabs:** zone 6, platform 4, method 7, season 8, postType 25, state 21 (new), macroRegion 34 (new), region 107, microRegion 22 (new), targetSpecies 85, baitfish 24, mode 187, conservation 89 (new), rod 16 (new).

---

## 4. Changes by type

Legend: **+** add field · **~** change field · **−** remove or rename · → reference

### 4.1 New types

| New type | Sheet tab | Fields |
|---|---|---|
| `state` | TAG state NEW | id, code, name, slug, level, state (the state code), status (In system now / Future Build), sort |
| `macroRegion` | TAG macroRegion NEW | same + `code_status`, → state |
| `microRegion` | TAG microRegion NEW | same + → region[] (`region_code`), → state[], → macroRegion[], → zone[]. Arrays, because a micro region can straddle a border (`NH / ME`, `NH-SC; ME-S`). BI - Block Island moves here from `region` and keeps slug `block-island` |
| `conservation` (tag) | TAG conservation NEW | id, code, name, slug, description. Referenced by speciesPost `conservation` |
| `rod` | TAG rod NEW | mpn, moniker, rodZone, rodPlatform, powerInshore, powerOffshore, action, length, lureRange, sweetSpot, methods (text), → targetSpecies[], productUrl, status, image1 to image4 (urls), → rodPost (gearPost) |
| `subSpot` | LOC 01 subSpot NEW | → parentSpot (spot, required), latitude, longitude, depthRange, tag refs (species, structure, approach, region, zone, platform), tideStationLink, mapLink, verified (boolean; the sheet writes `yes`), docSource, coordConfidence. `pageType` is `Sub-spot (map point; no page of its own)`. No page: the spot page renders these as map points |
| `ecPost` | SYS EC conservation NEW | the standard post shape (tag block + body). 3 posts now |
| `systemArticle` | SYS P1 historicalFactors, SYS P2, SYS P3, and the two library rows on SYS P4 approach | `part` (P1 to P4), `pageType`, `sections[]`, `sectionCount`, `postNumber`, `sourceSections`, `progressBarUrl`, `partGraphics`, `description` (PT: the body of the P1 pages and each long page's intro), tag block. Replaces `historical`, `environmental` and `observational` |

There are **no** tag types for E-factor and O-factor codes (D2). See 5.1.

### 4.2 Changes to existing tag types

| Type | Changes |
|---|---|
| `region` | **+** level, → state[] (an array: the sheet has `NY / RI` and `MA / federal`; `federal` is not a state and is left out), → macroRegion[] (`macro_region_codes`), status, code_status, type (free text: the sheet writes `inshore`, `offshore`, `inshore, folded`, `hub value` and so on, so it is not a fixed list), → zone[], sort. Keeps `microSeason[]`. 5 FIX rows (for example `OS-CYN` → `OS-CAN`), 1 MOVE (BI) |
| `zone`, `platform`, `method`, `season`, `mode`, `baitfish`, `targetSpecies` | Fields already match. Data only: skip PLACEHOLDER `X` rows, skip `CN - CC Canal` (zone), add Bait Rig (method), add 38 species and 24 modes, apply 15 baitfish code fixes |
| `post-type` | Rename the type to `postType` (D4) |
| all tag types | **+** `code` (D1), **+** `launch`. `description` is Portable Text on every taxonomy type (it was plain text on most) |

### 4.3 Changes to existing page types

Every page type also gets the shared tag block (5.1), plus `code`, `stack`, `pageType`, `launch`, `sourceDoc` and `sourcePath`.

**`spot`** (492 rows)

- **~** `platform`: `[string]` → reference to `platform`
- **~** `macroRegion`: `[string]` → reference to `macroRegion`
- **~** `postType`: string → reference to `postType` (D4)
- **−** `seasons` → `season`; `approaches` → `approach`
- **−** `microSeasons` (text): removed. `microSeason` (refs) stays
- **−** `spotType` → `pageType`, with the sheet's values verbatim: `Parent FS`, `fs - Featured Spot`, `fx Approach`, `Loop`, `Region`, `Boat Ramp`. These are not the production values: production's `fs-featured-spot` splits into `Parent FS` (143) and `fs - Featured Spot` (80)
- **−** `structureTypes`: removed. `structure` is the one field
- **−** `subSpotsFXApproaches` → `relatedFXSpots`
- **=** The seven body sections keep their production names and stay Portable Text: `captMikeNotes`, `historicalAnalysis`, `environmentalFactors`, `observationalFactors`, `structureApproach`, `gearTechnique`, `QAcaptMike`. The Word and HTML importers fill them by H2 heading (D3, revised 2026-12-01)
- **+** `gearTechniqueText`: the sheet's plain-text `gearTechnique` column (D5)
- **+** `environmentalFactorCodes` and `observationalFactorCodes`: the E and O tag fields (5.1)
- **~** `boatRamps`: array of objects `{ramp → spot, distance (number), unit}` (D6). Object type `boatRampLink`; `unit` is `mi` or `nm` (the sheet uses `mi`)
- **~** `platform` and `macroRegion` are arrays of references, like every tag field (the sheet allows up to 3 platforms and 2 macro regions on a row)
- **~** `nearbySpots`: plain text for now (D6). References come later, once the Boat MEGA carries codes
- **+** `relatedFSSpots`, `relatedFXSpots` (→ spot), `method` (→ method)
- **+** `onshoreWind`, `offshoreWind`, `structureNotes`, `approachNotes` (text)
- **+** `lureCatalogField` (text)
- **+** `parkingLatitude`, `parkingLongitude`, `parkingMapLink`, `spotChartUrl`
- **Keep, although the sheet has no column:** `spotCard` (Portable Text), `featuredImage`, `gpxFile`. The front end reads all three
- **Keep** the scalars the sheet still carries and the front end reads: `spotId`, `version`, `publishDate`, `zoomLevel`, `depthRange`, `hazards`, `tideStationId`, `currentStationId`, `tideVariance`, `approachCodePrefix`, `approachCount`
- Unchanged body sections: `captMikeNotes`, `historicalAnalysis`, `structureApproach`, `QAcaptMike`
- Sub-spots are the reverse of `subSpot.parentSpot`. No field is needed on spot

**`microSeason`** (61 SYS + 194 LOC)

- **−** `seasons` → `season`; `approaches` → `approach`; `microseasonpostType` → `pageType` (Hub / Hub (no children) / Region / Single / Tag only)
- **+** `parentMicroSeason` (→ microSeason). Region pages name their hub
- **+** `skillScore` (number), `buildTier` (string), `macroRegion` (→), `relatedLoops` (→ spot[]), `masterSlug`
- **+** `relatedSubSpots`: **plain text for now** (Ian, 2026-11-17). Its 251 distinct codes are Boat MEGA pin ids (for example `OS_SMV_TC_The_Claw_SE_Point`) that match neither the 21 subSpot rows nor any spot
- **Keep** `subtitle`, `triggerType`, `triggerDetail`, `imageURL`, `description` (PT)
- **~** `startDate`, `endDate`, `peakStartDate`, `peakEndDate`: objects `{month, day}`, both numbers (D7)
- Slugs keep the `parent/region` form. The front end splits on `/`, so slug validation must allow it
- Declare every field the front end reads. Many exist only in the data today
- 14 SYS parents are tag-only: the document exists so pages can reference it, and it has no route

**`structure`** (113)

- **+** `platform`, `structure` (self tag and children), `approach`, `techniqueRetrieve`, `parentLure`, `progressBarUrl`, `partGraphics`, `parentCode` (→ structure), `p4Post` (text), `featuredDiagramUrl`, `featuredDiagramCaption`
- **+** `sections[]` (5.4). The long structure post's body lives in its sections
- 32 Southern rows are tag-only, launch "South"

**`approach`** (254)

- **~** `targetspecies` → `targetSpecies`
- **Bug fix:** `baitfish` references `parentLure` today. It must reference `baitfish`
- **+** `structure`, `approach` (self and parent), `techniqueRetrieve`, `lureGearCategory`, `parentCode` (→ approach), `p4Post`, `hostPost` (→ structure or systemArticle) + `hostAnchor`, `approachRod` (→ rod[]), `progressBarUrl`, `partGraphics`, `featuredDiagramCaption`
- The two library rows (`P4-OF-LIB`, `P4-WC-LIB`) load as `systemArticle` with `part: P4` (D8)

**`techniqueRetrieve`** (48)

- **~** `targetspecies` → `targetSpecies`, `parentlure` → `parentLure`
- **+** `parentCode` (→ techniqueRetrieve), `featuredDiagramCaption`

**`lureGearCategory`** (29)

- **~** `targetspecies` → `targetSpecies`
- **+** `platform`, `structure`, `approach`, `techniqueRetrieve`

**`parentLure`** (72)

- **~** `targetspecies` → `targetSpecies`, `techniqueretrieve` → `techniqueRetrieve`, `luregearcategory` → `lureGearCategory`
- **+** `platform`, `mode`, `structure`, `approach`
- **~** `websitelink` → `websiteLink` (also on `lureGearCategory`), matching `lureCatalog`

**`lureCatalog`** (709; 206 RETIRE not loaded)

- **~** `lureCategory` → `lureGearCategory`
- **−** `parentLureReference`: removed. `parentLure` is the one field
- **~** `pairedRod`: string → array of references to `rod` (a row names up to 5 rods)
- **~** `weight`, `minDepth`, `maxDepth`: numbers (the sheet writes them as numeric strings)
- **−** `parentURL`: the sheet doesn't carry it
- **~** `description`: text → Portable Text, like every taxonomy type
- **+** `platform`, `structure`, `approach`, `pageType` (Primary / Parent / Repurposed), `catalogField`, `catalogFieldAlso`, `catalogStatus`

**`gearPost`** (93 SYS + 10 LOC)

- **+** `structure`, `approach`, `techniqueRetrieve`, `region`, `macroRegion`, `pageType` (Hub / Lure Deep Dive / Application / Rod / HowTo / System / Loadout / Region Gear Guide), `postType`, `family`, `parentPost` (→ gearPost), `pairedRods` (→ rod[]), `metaTitle`, `metaDescription`, `masterSlug`, `progressBarUrl`, `partGraphics`
- LOC gear guides take their body from an HTML source

**`speciesPost`** (166 SYS + 40 LOC; 117 RETIRE not loaded)

- **+** the full tag block
- **+** `speciesStack` (string), `pageType` (Landing / 1 Guide / 5 E&O / … / 2 By Month), `postType`, `rods` (→ rod[]), `challenges`, `conservation` (→ conservation[]), `masterSlug`

**`blogPost`** (65 SYS + 8 LOC)

- **−** `spot` → `relatedFSSpots` / `relatedFXSpots`
- **+** the full tag block, `pageType` (`Capt. Mike's Field Notes` / `Capt. Mike's Rules of Thumb` / `Structure family essay`), `postType`

**`video`** (48 SYS + 93 LOC). The type name stays `video`.

- **~** `targetspecies` → `targetSpecies`, `techniqueretrieve` → `techniqueRetrieve`
- **~** `region`: single reference → array. `mode`: single reference → array
- **−** `spot` → `relatedFSSpots` / `relatedFXSpots`
- **+** `sctvEpisode` (string, for example `S2024, E5`), `pageType` (Video Blog / FS / FX), `postType`, `macroRegion`
- **+** `lureCatalogPrimary`: **plain text for now** (Ian, 2026-11-17). Only 1 of its 116 values matches a lureCatalog code; the rest are short lure codes such as `SE` and `MACRO`
- **Keep** `watchURL`, `videoID`, `youtubeTitle`, `videoFilmDate`, `videoCategory`, `hosts`, `boat`. `video.id` is the bare YouTube id, so `code` is the whole id

**`report`** (3; 2 RETIRE not loaded)

- **−** `seasons` → `season`, `microSeasons` → `microSeason`, `approaches` → `approach`
- **+** the rest of the tag block
- **Keep** `displayName`. The front end reads it and the sheet has no column
- References use real `_id`s. The code-in-`_ref` workaround in the current data goes away

---

## 5. Cross-cutting architecture

### 5.1 The shared tag block

Define the tag fields once (for example `schemaTypes/v2/shared/tagFields.ts`) and spread them into every page type:

`postType, zone, platform, macroRegion, region, relatedFSSpots, relatedFXSpots, season, microSeason, environmentalFactorCodes, observationalFactorCodes, mode, structure, approach, method, techniqueRetrieve, lureGearCategory, parentLure, lureCatalog, targetSpecies, baitfish, relatedVideos`

- Put them in a "Tags" field group so the editing form stays usable.
- `zone` must be in the block on every type. `/system/[zone]` gathers six types by their zone reference.
- `environmentalFactorCodes` and `observationalFactorCodes` are arrays of objects `{code, name, page → systemArticle, anchor}` (D2). They are not references to tag documents. They load from the sheet's `environmentalFactors` and `observationalFactors` columns; the `Codes` suffix keeps those names free for the spot's Part 2 and Part 3 Portable Text.
- `microRegion` is an optional field on page types. State is derived from region (question J).
- `postType` is a single reference. Every other tag field is an array of references.
- Implemented in `schemaTypes/v2/shared/fields.ts` (`tagBlock()`), in the order above, with `microRegion` after `region`.

### 5.2 Pages vs. tags

Some documents are tags with no page of their own:

- `pageType: Tag only (no page)`: 32 structures, 37 approaches, 14 micro season parents.
- Approaches whose page is a section of a structure post or a library page (`hostPost`).

Two fields handle both cases:

- `pageType`, with a fixed value list per type. The front end only routes documents whose `pageType` is a real page.
- `hostPost` (→ document) + `hostAnchor` (string). The front end links a hosted tag to `/<host-route>#<anchor>`.

There are no redirects. A tag-only document has no route.

**`pageType` values per type.** The sheet's strings, stored verbatim (Ian, 2026-11-17):

| Type | Values |
|---|---|
| spot | `Parent FS` · `fs - Featured Spot` · `fx Approach` · `Loop` · `Region` · `Boat Ramp` |
| subSpot | `Sub-spot (map point; no page of its own)` |
| microSeason | `Hub` · `Hub (no children)` · `Region` · `Single` · `Tag only (no page)` |
| systemArticle | `The Foundation` · `The Report Tool` · `System article (long form)` · `System article (library page)` |
| structure | `structure` · `Tag only (no page)` |
| approach | `approach` · `Tag only (no page)` |
| techniqueRetrieve | `techniqueRetrieve` |
| lureGearCategory | `lureGearCategory` |
| parentLure | `parentLure` |
| lureCatalog | `Primary` · `Parent` · `Repurposed` |
| gearPost | `Hub` · `Lure Deep Dive` · `Application` · `Rod` · `HowTo` · `System` · `Loadout` · `Region Gear Guide` |
| speciesPost | `Landing` · `1 Guide` · `2 By Month` · `5 E&O` · `6 Pre-Trip` · `7 S&A` · `8 On-Scene` · `X Loadout` · `10 Rods & Rigging` · `11 Etiquette` · `12 Conservation` · `Lure Selection Guide` · `Troubleshooting` · `Bait Guide` · `Calendar` · `Color Guide` · `Match the Hatch` · `Whale Guide` · `Framework` · `Recon` |
| ecPost | `Etiquette` |
| blogPost | `Capt. Mike's Field Notes` · `Capt. Mike's Rules of Thumb` · `Structure family essay` |
| video | `Video Blog` · `FS` · `FX` |
| report | `report` |

`pageType` is required on every page type. A new value in a later sheet version needs a schema change.

### 5.3 Held rows

- Held rows load unpublished (drafts) and carry `launch`: `"1"`, `"2"` or `"South"` (D10).
- The 10 micro season rows flagged "held for Ian bundle 2" (3 SYS, 7 LOC) take `launch: "2"` (Ian, 2026-11-17).
- Today's flags: 20 albie spots "held for launch 2", 32 structures and 37 approaches "held for the South launch", OA650b and B2200 on DRAFT HOLD (launch `"1"`).
- Every loadable type has a `launch` field.
- OA650b and B2200 are launch 1 content on DRAFT HOLD. They load as unpublished tags.
- A published document cannot hold a strong reference to an unpublished one. Any reference whose target is held is weak with `_strengthenOnPublish`. All other references are strong.
- The schema declares every reference strong. Weakness is per value: the loader writes `_weak: true` and `_strengthenOnPublish` on the references to held targets.
- The front end must null-guard the weak references.

### 5.4 Sections and anchors

The sheet's `sections` column is an ordered list such as `1. Wind: Where It Sends the Bait [#s1-wind] (13 codes)` (Part 2) or `OA100 - Classic Approach Breaking Fish [#oa100-...]` (Part 4).

- `sections[]` is an array of objects `{title, anchor, codes, body (Portable Text)}`, on `systemArticle` and `structure`.
- Anchors are stored as data. The front end renders each section with its anchor, and `hostAnchor` and the E and O tag objects point at them.
- The loader fills `title`, `anchor` and `codes` from the sheet. Each section's `body` is filled later by the importers.
- Anchors are stored **without** the `#` (`s1-wind`, `oa100-classic-approach-breaking-fish`). The same goes for `hostAnchor` and the E and O `anchor`.
- Object types: `articleSection` (sections) and `factorRef` (E and O tags), in `schemaTypes/v2/shared/objects.ts`.

**E and O anchors (D2): not derivable from v1.45.** All 125 E and O codes used on other tabs resolve to one of the 6 long pages: the code prefix gives the page (`EF` → P2-BOAT, `SH.EF` → P2-SHORE, `OS.EF` → P2-OFFSHORE, and likewise for `OF`). The section does not resolve:

| Page | Codes on the row | Sum of section counts | Code order matches sections? |
|---|---|---|---|
| P2-BOAT | 45 | 45 | No: the hundreds digit doesn't follow section boundaries (EF1xx is 16 codes; Wind is 13) |
| P2-SHORE | 38 | 38 | No, same problem |
| P2-OFFSHORE | 32 | 34 | No |
| P3-BOAT | 67 | 83 | No: Echo Pattern Library (16) repeats codes from Echoes & Electronics |
| P3-OFFSHORE | 48 | 48 | Off by one (whales 6 vs OS.OF7xx 7) |
| P3-SHORE | 38 | 38 | Yes (13/9/11/3/2) |

The loader sets `page` and leaves `anchor` empty. **Question for Mike:** add a code-to-anchor column (or list the codes in each `sections` entry).

### 5.5 Ids and references (D1)

- A document that already exists in production keeps its production `_id`: the UUID, without a `drafts.` prefix.
- A new document gets a deterministic `_id`: `<type>-<code>`, with every character outside `[A-Za-z0-9_-]` replaced by `-`. No dots, because Sanity treats a dotted `_id` as a private path.
- Every document has a required `code` string (the text before ` - `), unique per type. `code` is the join key.
- `id` stays as the sheet's full `CODE - Name` string.
- Slugs are unique per type, not site-wide. 37 slugs repeat across types (for example `maine` is a state and a macro region), which is fine with per-type routes.
- The Studio enforces both: `code` is required and unique per type, and `slug` is unique per type. Only micro season slugs may contain `/`.

Code edge cases in v1.45:

- **New tag rows (check ADD / ADD (future)) have a blank `id`.** The value is in `masterValue`. The loader takes `id` from `masterValue` when `id` is blank. This applies to every row on the state, macroRegion, conservation and rod tabs, 90 region rows, 21 microRegion rows, 38 species, 24 modes and 2 post types.
- **Platform, season and method have no separate code.** Their values are plain names (`Boat`, `Spring`, `Casting`), so `code` = `name`.
- **Videos:** `id` is the bare YouTube id, so `code` = `id`. The deterministic `_id` is `video-<youtubeId>`.
- **No code at all:** the 2 P1 rows (`id` is a slug, `the-foundation-patterns-within-patterns`) and the 4 new blog "Structure family essay" rows (`id` is the title). See section 8.
- **Duplicate:** spot code `VS.NB.fs` is on two rows ("Nobska Point", UPDATE, and "Nobska Point (Shore Edition)", NEW). One must change before the load. See section 8.

The id crosswalk:

- Build `data/master/id-map.json` by querying production (published and drafts) for `{_id, _type, id}`.
- Match page rows with action UPDATE or UPDATE + RETITLE on type + `oldId`.
- Match TAG rows with check MATCH, FIX or MOVE on type + the tab's `id`.
- On no match, or more than one, report it and fall back to the deterministic id.
- Commit the map so re-runs are stable.

### 5.6 Media fields

All plain URL fields (ImageKit), no Sanity asset uploads: `featuredDiagramUrl` and `featuredDiagramCaption` (structure, approach, retrieve), `progressBarUrl`, `partGraphics` (array of url), `spotChartUrl`, `imageURL`, rod `image1` to `image4`. Spot `featuredImage` stays a Sanity image and stays empty until a source has photos.

### 5.7 Dataset visibility (D11)

Both `production` and `v2` are public today, and both become private. A private dataset means the front end needs a server-side read token for every query. Switch `v2` first. Switch `production` only after the front end fetches with a token, or the current build breaks.

Commands for Ian (run from this repo; nothing in this build changes visibility):

```bash
npx sanity dataset list                          # shows each dataset and its visibility
npx sanity dataset visibility set v2 private     # now
# only after the front end reads production with a token:
npx sanity dataset visibility set production private
```

The front end then needs a read token (sanity.io/manage → API → Tokens, "Viewer"), used server-side only, never with a `NEXT_PUBLIC_` prefix.

### 5.8 The loader

A dedicated script (`scripts/load-v2-from-sheet.ts`), not the Bulk Import tool. It:

1. Reads the workbook one tab at a time and is tab-aware (see the rod `action` column in section 3).
2. Skips RETIRE and PLACEHOLDER rows.
3. Skips meta columns (`check`, `masterValue`, `issue`, `tagCheck`, `flags`, the crosswalk columns) but keeps `sourceDoc` and `sourcePath` on the document, as the record of its master doc.
4. Resolves each row's `_id` from the id map (5.5).
5. Runs in two passes: documents and scalar fields first, references second. Load order and circular links then stop mattering.
6. Splits `"; "` lists and resolves `CODE - Name` to `_id` by code. It reports anything unresolved and never creates stubs.
7. Loads held rows as drafts with `launch` set, and writes weak references to them (5.3).
8. Converts the sheet's formats:
   - Micro season dates `Apr 20` → `{month: 4, day: 20}`.
   - `boatRamps` entries `(reference) BR.OC.CHA.RC - Ryders Cove Town Ramp — 18.8 mi` → `{ramp, distance: 18.8, unit: "mi"}`. The `(reference)` prefix is optional: 17 ramp codes appear without it and still resolve to spots.
   - Numeric strings (`skillScore`, `weight`, `minDepth`, `maxDepth`, `postNumber`, `parkingLatitude` and so on) → numbers.
   - subSpot `verified` `yes` → `true`.
   - `sections` lines `1. Wind: Where It Sends the Bait [#s1-wind] (13 codes)` → `{title, anchor: "s1-wind"}`, with the `#` stripped.
   - `partGraphics` `"; "` lists → arrays of URLs.
   - `parentCode`, `parentMicroSeason`, `hostPost`, `rodPost`, `parentPost`, `parentSpot` hold bare codes or `CODE - Name`; resolve both.
9. Is safe to re-run on every new sheet version. It patches only the fields the sheet owns (`createIfNotExists`, then `set`). It must **not** use `createOrReplace`, which would erase bodies and any field edited in the Studio.

Body content is not part of this loader. It is loaded afterwards with the existing CSV, JSON and HTML importers, whose field maps must use the v2 field names.

---

## 6. Front-end impact

From `docs/sanity-field-inventory.md`. The full field-by-field map belongs in `docs/v2-frontend-field-map.md`.

| Area | What changes |
|---|---|
| Types | `environmental`, `observational` and `historical` → `systemArticle`. `structureType` → `structure`. `/observational/[slug]`, `/environmental/[slug]` and `/system/[zone]` need new queries |
| Field renames | `seasons` → `season`, `approaches` → `approach`, `microSeasons` → `microSeason`, `targetspecies` → `targetSpecies`, `techniqueretrieve` → `techniqueRetrieve`, `structureTypes` → `structure`, `subSpotsFXApproaches` → `relatedFXSpots`, video and blog `spot` → `relatedFSSpots` / `relatedFXSpots` |
| Spot filters | `spotType` → `pageType`. The filter values `fs-featured-spot`, `br-boat-ramp` and `fx-spot-playbook-approach` change to the new list |
| Spot sheet columns | `environmentalFactors` → `environmentalFactorCodes`, `observationalFactors` → `observationalFactorCodes`, `gearTechnique` (plain text) → `gearTechniqueText`. The body fields keep the production names |
| Spot scalars | `platform`, `macroRegion` and `postType` become references |
| Nearby | `boatRamps` becomes `boatRamps[].ramp->`. `nearbySpots` no longer returns references, so the nearby list and map markers must be computed from latitude and longitude |
| Micro seasons | `microseasonpostType` → `pageType`. Dates become `{month, day}`, which affects `/seasons` grouping, badges and sort |
| Video | `region` becomes an array |
| Joins | Join on `code`. The region-from-`id`-prefix logic in `lib/taxonomy.ts` can read `code` |
| Workarounds | The `drafts.`-prefix and code-in-`_ref` workarounds in `queries.ts` can be deleted. Weak references remain only where a target is held, so keep null-guards there |
| Hardcoded ids | Zone and species `_id`s in `lib/system-zones.ts`, `lib/nav.ts` and `lib/homepage-season.ts` keep working under D1 for docs that exist in production. Re-check slugs in `app/(site)/page.tsx` and `lib/microSeasons.ts` |
| Access | Private datasets need a server-side read token |
| Revalidation | The v2 webhook must send `_type` and `slug`, and the handler needs the new types |

---

## 7. Decisions (settled 2026-11-17)

| # | Decision | Answer |
|---|---|---|
| D1 | Document `_id`s | Existing production docs keep their UUID. New docs get a deterministic id from the code. Every doc carries `code` as the join key |
| D2 | E and O factor codes | References to sections of the long pages (page + anchor). No new tag types |
| D3 | Spot body name clash | Revised 2026-12-01 (Ian): the body sections keep their production names. The tag fields are renamed `environmentalFactorCodes` and `observationalFactorCodes` |
| D4 | `postType` | A reference everywhere. The type is renamed `postType` |
| D5 | Spot `gearTechnique` | The sheet's plain text goes in `gearTechniqueText`. `gearTechnique` stays the Part 5 Portable Text (revised 2026-12-01) |
| D6 | `nearbySpots` / `boatRamps` | `boatRamps` parsed into references with a distance. `nearbySpots` stays display text for now |
| D7 | Micro season dates | `{month, day}` object |
| D8 | System articles | One `systemArticle` type with a `part` field (P1 to P4) |
| D9 | RETIRE rows | Not loaded. The site was never live, so there are no redirects |
| D10 | Held rows | Unpublished, with a `launch` field (1, 2 or South) |
| D11 | Dataset visibility | Both private |
| D12 | Front-end field names | Answered by `docs/sanity-field-inventory.md` |

Sheet questions: A and H no longer apply (no redirects). B is D11. F is included (`sctvEpisode`). G and I are covered by 5.2. E is fine with per-type routes. J is in 5.1. D is handled by the loader. C and L concern body import, which is out of scope for this plan.

---

## 8. Still open

Settled 2026-11-17, revised 2026-12-01: the spot body keeps the seven production field names (Ian); "bundle 2" rows take `launch: "2"`; `relatedSubSpots` and `lureCatalogPrimary` are plain text for now; `pageType` values are the sheet's strings, verbatim.

Questions for Mike (sheet, before the load):

1. **E and O anchors:** the anchors can't be derived from v1.45 (table in 5.4). Can the sheet add a code-to-anchor column, or list the codes in each `sections` entry?
2. **Missing codes:** the 2 P1 rows (`the-foundation-patterns-within-patterns`, `questions-to-ask-when-you-get-a-report`) and the 4 "Structure family essay" blog rows have no `CODE - Name` id. Can they get codes?
3. **Duplicate spot code `VS.NB.fs`:** "Nobska Point" and "Nobska Point (Shore Edition)" share it. One needs a new code.
4. **Missing micro season parent:** `765.CC.ms` and `765.CCB.ms` name `765.ms` as their parent, and SYS P1 has no `765.ms` row.
5. **`launch` in the sheet:** there is no launch column yet, so the loader derives it from `flags`. Mike offered to add the column at v1.46.
6. **`relatedSubSpots` and `lureCatalogPrimary`:** when will they carry codes that resolve (subSpot rows for the Boat MEGA pins, full lureCatalog codes)? Both become references then.

`spotCard` and report `displayName` have no source in the sheet, so they stay empty until one is named.

---

## 9. Order of work

1. ~~Build `schemaTypes/v2/` as its own files, with the shared tag block. Production files stay untouched. Wire only the v2 workspace to it.~~ Done 2026-11-17.
2. ~~Write `docs/v2-frontend-field-map.md` for the front-end Codespace.~~ Done 2026-11-17.
3. Deploy the Studio and spot-check the forms.
4. Build the id map, then the loader. Load the TAG tabs and check the counts against section 3.
5. Load the SYS and LOC tabs.
6. Front end: update GROQ per the field map, add routing for the new types, tag-only and hosted docs, and the read token.
7. Make `v2` private, then `production`.

Body content follows separately, through the existing CSV, JSON and HTML importers.

---

## 10. Build notes (schemaTypes/v2/)

Layout:

| Path | Holds |
|---|---|
| `schemaTypes/v2/index.ts` | the v2 type list; only the `v2` workspace in `sanity.config.ts` imports it |
| `shared/fields.ts` | `coreFields` (id, code, name, slug, with per-type uniqueness), `sheetFields` (pageType, stack, launch, sourceDoc, sourcePath), `tagBlock()`, field groups, previews |
| `shared/portableText.ts` | the body block definition: only the styles, lists, marks and block types the front end renders. `image` blocks on report only |
| `shared/objects.ts` | `factorRef`, `articleSection`, `monthDay`, `boatRampLink` |
| `shared/page.ts` | `pageType()`, which assembles a page type: core, sheet fields, own fields, tag block, body |
| `tags/*.ts` | 14 tag types |
| `pages/*.ts` | 16 page types |

Every page type has four field groups: Main, Tags, Body, and Sheet & launch.

Types dropped from v2: `historical`, `environmental`, `observational` (→ `systemArticle`), `post-type` (→ `postType`).

Body fields on types other than report no longer accept `image` blocks, because the front end renders images on reports only. The JSON, DOCX and HTML importers must not emit image blocks for those types.
