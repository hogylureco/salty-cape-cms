# Central Sheet → Sanity v2: cleaning the sheet for the CSV importer

**For:** Capt. Mike
**Sheet:** `SC_Sanity_Central_Sheet_v1_45_FINAL_2026-11-16.xlsx` (v1.45). The counts and problem rows below are for v1.45; re-check them on later versions.
**Destination:** the **Salty Cape (v2)** workspace in the Studio (dataset `v2`), never the production workspace.
**Background:** `docs/v2-schema-change-plan.md` describes the v2 data model. You don't need it to follow this guide.

This guide turns the Central Sheet into one clean CSV file per Sanity document type, then walks through loading those files with the Studio's **Bulk Import** tool. It also covers the fields a CSV can't carry, and how to check the result.

---

## Contents

1. [What you end up with](#1-what-you-end-up-with)
2. [Before you start](#2-before-you-start)
3. [How the import works, and five rules](#3-how-the-import-works-and-five-rules)
4. [Step 1: Make a working copy and one sheet per type](#step-1-make-a-working-copy-and-one-sheet-per-type)
5. [Step 2: Remove the rows that don't load](#step-2-remove-the-rows-that-dont-load)
6. [Step 3: Fix `id` and `name` on the tag tabs](#step-3-fix-id-and-name-on-the-tag-tabs)
7. [Step 4: Add the `code` column](#step-4-add-the-code-column)
8. [Step 5: Add the `launch` column](#step-5-add-the-launch-column)
9. [Step 6: Turn reference cells into bare codes](#step-6-turn-reference-cells-into-bare-codes)
10. [Step 7: Rename and delete columns](#step-7-rename-and-delete-columns)
11. [Step 8: Type-by-type details](#step-8-type-by-type-details)
12. [Step 9: Fix the known problems in v1.45](#step-9-fix-the-known-problems-in-v145)
13. [Step 10: Save the CSV files](#step-10-save-the-csv-files)
14. [Step 11: Run the imports](#step-11-run-the-imports)
15. [Step 12: Publish, then strengthen the references](#step-12-publish-then-strengthen-the-references)
16. [Step 13: Load the fields a CSV can't carry](#step-13-load-the-fields-a-csv-cant-carry)
17. [Step 14: Check the result](#step-14-check-the-result)
18. [Re-running for a new sheet version](#re-running-for-a-new-sheet-version)
19. [Appendix A: Header row of every CSV file](#appendix-a-header-row-of-every-csv-file)
20. [Appendix B: Reference columns and what they point to](#appendix-b-reference-columns-and-what-they-point-to)
21. [Appendix C: One-page checklist](#appendix-c-one-page-checklist)

---

## 1. What you end up with

- **30 CSV files**, one per Sanity document type: 14 tag types and 16 page types.
- In each file:
  - Row 1 holds the Sanity field names.
  - Each loadable sheet row becomes one data row.
  - The meta, crosswalk and audit columns are gone.
  - Every reference cell holds bare codes only.
- About **2,700 documents** in the v2 dataset: 626 tags and 2,077 pages.
  - Published, except held rows, which stay unpublished drafts with a `launch` value.
  - References point at real documents.

| # | CSV file | Sanity type | Built from tab(s) | Rows (v1.45) |
|---|---|---|---|---|
| 1 | `01-zone.csv` | `zone` | TAG zone | 4 |
| 2 | `02-platform.csv` | `platform` | TAG platform | 3 |
| 3 | `03-method.csv` | `method` | TAG method | 5 |
| 4 | `04-season.csv` | `season` | TAG season | 8 |
| 5 | `05-postType.csv` | `postType` | TAG postType | 25 |
| 6 | `06-state.csv` | `state` | TAG state NEW | 21 |
| 7 | `07-macroRegion.csv` | `macroRegion` | TAG macroRegion NEW | 34 |
| 8 | `08-region.csv` | `region` | TAG region | 105 |
| 9 | `09-microRegion.csv` | `microRegion` | TAG microRegion NEW | 22 |
| 10 | `10-targetSpecies.csv` | `targetSpecies` | TAG targetSpecies | 84 |
| 11 | `11-baitfish.csv` | `baitfish` | TAG baitfish | 23 |
| 12 | `12-mode.csv` | `mode` | TAG mode | 187 |
| 13 | `13-conservation.csv` | `conservation` | TAG conservation NEW | 89 |
| 14 | `14-rod.csv` | `rod` | TAG rod NEW | 16 |
| 15 | `15-systemArticle.csv` | `systemArticle` | SYS P1 historicalFactors + SYS P2 + SYS P3 + the 2 library rows from SYS P4 approach | 10 |
| 16 | `16-structure.csv` | `structure` | SYS P4 structure | 112 |
| 17 | `17-approach.csv` | `approach` | SYS P4 approach (without the 2 library rows) | 180 |
| 18 | `18-techniqueRetrieve.csv` | `techniqueRetrieve` | SYS P5 techniqueRetrieve | 48 |
| 19 | `19-lureGearCategory.csv` | `lureGearCategory` | SYS P5 lureGearCategory | 28 |
| 20 | `20-parentLure.csv` | `parentLure` | SYS P5 parentLure | 72 |
| 21 | `21-lureCatalog.csv` | `lureCatalog` | SYS P5 lureCatalog | 503 |
| 22 | `22-gearPost.csv` | `gearPost` | SYS P5 gearPost + LOC P5 gearPost | 97 |
| 23 | `23-microSeason.csv` | `microSeason` | SYS P1 microSeason + LOC P1 microSeason | 247 |
| 24 | `24-spot.csv` | `spot` | LOC 01 spot | 488 |
| 25 | `25-subSpot.csv` | `subSpot` | LOC 01 subSpot NEW | 21 |
| 26 | `26-speciesPost.csv` | `speciesPost` | SYS SPECIES speciesPost + LOC SPECIES speciesPost | 89 |
| 27 | `27-ecPost.csv` | `ecPost` | SYS EC conservation NEW | 3 |
| 28 | `28-blogPost.csv` | `blogPost` | SYS BLG blogPost + LOC BLG blogPost | 37 |
| 29 | `29-video.csv` | `video` | SYS MEDIA SCTV.videos + LOC MEDIA SCTV.videos | 141 |
| 30 | `30-report.csv` | `report` | LOC W-LOG report | 1 |

The numbers in the file names are the **import order** (Step 11). If a row count doesn't match, find out why before importing.

The README, SWAP OR REBOOT, OPEN ITEMS and COLUMNS tabs aren't imported.

---

## 2. Before you start

**Tools.** Use **Google Sheets** or **Excel for Microsoft 365**. The formulas below use `REGEXREPLACE`, which both have; older Excel versions don't. If you use Excel, only open the finished CSV files in a text editor (Step 10 explains why).

**Work on a copy.** Never edit the FINAL sheet itself. Save a copy, for example `SC_Central_v1_45_IMPORT_WORKING.xlsx`, and do everything there.

**Use the v2 workspace.** In the Studio, the workspace switcher (top left) must read **Salty Cape (v2)**. The production workspace has a different schema and holds the live data.

**Check with Ian that the importer is set up for v2.** Every document's `_id` must include its type, for example `zone-IB` and `spot-BB-WE-fs`. This matters because the same code is used by different types in 81 places in v1.45:
- `ME` is both a state and a macro region.
- `BLF` is both a post type and Bluefish.
- `HLTI7M` is both a rod and a lure catalog item.
- `AST.P` is both a parent lure and a lure catalog row.

If the `_id` is only the code, the second import overwrites the first.

To check: import `01-zone.csv` (Step 11), open a zone, choose **⋯ → Inspect**, and look at `_id`. It must start with `zone-`. If it's only `IB`, stop and tell Ian before importing anything else.

**Questions to settle first.** Step 9 lists the rows that need a decision, such as missing codes and a duplicate code. Settling them before Step 1 saves a second pass.

---

## 3. How the import works, and five rules

The load happens in four passes, in this order:

1. **CSV import** (this guide, Steps 1–11). Creates every document with its scalar fields and its references. Everything lands as an unpublished draft.
2. **Publish** (Step 12). Publishes everything except held rows. A second CSV pass then turns the references into strong ones.
3. **JSON import** (Step 13). Adds the fields a CSV cell can't hold: micro season dates, boat ramps, sections and anchors, E and O factor tags, part graphics.
4. **Bodies** (separately, with the existing CSV, JSON, Word and HTML body importers). The Portable Text: spot Parts 1–5, post bodies, descriptions.

### The five rules

1. **One CSV per Sanity type, and the header row is the Sanity field names.** The importer matches columns to fields by name. Use the names in Appendix A exactly, with the same capitals.
2. **Reference cells hold bare codes, separated by `; `.** For example `STB; BON; ALB`, not `STB - Striped Bass; BON - Atlantic Bonito`. Step 6 explains why.
3. **Never re-import a CSV after Steps 13 or 14 for that type without redoing them.** The CSV importer *replaces* each document. Anything it doesn't carry (dates, sections, bodies, Studio edits) is wiped for every row in the file.
4. **Delete every column that isn't in Appendix A.** A stray column such as `oldSlug` or `oldName` can be auto-matched to `slug` or `name` and overwrite the right value.
5. **Save as CSV UTF-8, and don't reopen the CSV in Excel.** Excel turns `Apr 20` into a date, `-rsYFP-db4M` into a formula error, and curly quotes and em dashes into garbage.

---

## Step 1: Make a working copy and one sheet per type

1. Open the working copy.
2. For each row of the table in section 1, add a new sheet named after the CSV file (`01-zone`, `02-platform`, …).
3. Copy the source tab into it: **select all → copy → Paste special → Values only** on the new sheet. Values only means you work on plain text, not formulas or links.
4. Where a type comes from two tabs (gearPost, microSeason, speciesPost, blogPost, video), paste the second tab's rows **under** the first, **without its header row**. The SYS and LOC tabs of each type have the same columns in the same order in v1.45. Check the header rows match before stacking.
5. For `15-systemArticle`, stack SYS P1 historicalFactors, SYS P2 and SYS P3 first. Then add the 2 library rows from SYS P4 approach (Step 8 covers their columns).

Keep the original tabs untouched. The new sheets are what you clean.

---

## Step 2: Remove the rows that don't load

Delete these rows from each new sheet. Filtering on the column, then deleting the visible rows, is the quickest way.

| Where | Delete rows where | Why |
|---|---|---|
| Every page sheet (15–30) | `action` = `RETIRE` | The site was never live; retired pages are not loaded (decision D9) |
| Every tag sheet (1–14) | `check` = `RETIRE` or `PLACEHOLDER` | Not real tags (`X`, `CN - CC Canal`, the blank-id region) |
| `03-method` | `check` = `NOT IN MASTER` (the `Value` row) | Not in the master. Keep it only if you want a `Value` method |
| `08-region` | `check` = `MOVE` (BI - Block Island) | BI moves to micro region; it is already on the microRegion tab |
| `17-approach` | `pageType` = `System article (library page)` (P4-OF-LIB, P4-WC-LIB) | They load as system articles. Move them to `15-systemArticle` (Step 8) |

Everything else loads, including:

- **ADD (future)** tag rows (Future Build geography).
- **Tag only (no page)** rows (32 structures, 37 approaches, 14 micro season parents).
- **Held** rows. Step 5 marks them so they stay unpublished.

After this step the row counts must match section 1.

---

## Step 3: Fix `id` and `name` on the tag tabs

On tag sheets 1–14, rows with `check` = **ADD**, **ADD (future)** or **FIX** don't have the right value in `id`:

- **ADD / ADD (future):** `id` is blank, and so is `name` on most of them. The value is in `masterValue`. This covers every row on state, macroRegion, conservation and rod, plus 90 region rows, 21 microRegion rows, 38 species, 24 modes, 2 post types and the `Fall` season.
- **FIX:** `id` holds your old value, and `masterValue` holds the corrected one (for example region `OS-CYN` → `OS-CAN`, plus the 15 baitfish fixes). The README rule is "change Ian's value to masterValue".

Do this on each tag sheet:

1. Insert two helper columns to the right of `masterValue`: `newId` and `newName`.
2. In `newId`, row 2, with `A` = `id`, `E` = `check` and `F` = `masterValue` (adjust the letters to your sheet):

   ```
   =IF(OR(E2="ADD",E2="ADD (future)",E2="FIX"),F2,A2)
   ```

3. In `newName`, with `B` = `name` and `G` = `newId`:

   ```
   =IF(AND(B2<>"",E2<>"FIX"),B2,IFERROR(MID(G2,FIND(" - ",G2)+3,999),G2))
   ```

   This keeps your name where one exists. Otherwise it takes the text after ` - `, or the whole value when there's no ` - ` (platform, season and method values are bare names such as `Fall`).
4. Fill both formulas down. Copy the two columns, then **Paste special → Values only** over `id` and `name`. Delete the helper columns.
5. Leave `slug` alone. The sheet's slugs are the master's.

Page sheets (15–30) don't need this step: their `id` is already right. The exceptions are in Step 9.

---

## Step 4: Add the `code` column

Every document needs a `code`: the text before ` - ` in `id`. It's the key that references join on, and it must be unique within the type.

1. Insert a column right after `id`, headed `code`.
2. With `A` = `id`:

   ```
   =IFERROR(TRIM(LEFT(A2,FIND(" - ",A2)-1)),TRIM(A2))
   ```

3. Fill down, then paste as values.

What to expect:

| `id` | `code` |
|---|---|
| `STB - Striped Bass` | `STB` |
| `BB.WE.fx.B.C1 - Chasing Spring Birds` | `BB.WE.fx.B.C1` |
| `701.BB.ms - Spring Tog: Buzzards Bay` | `701.BB.ms` |
| `Late Fall` (season) | `Late Fall` |
| `0-lzCcaZN80` (video: the YouTube id) | `0-lzCcaZN80` |
| `Shore Rod 3 - 9' Heavy Surf Spinning Rod` | `Shore Rod 3` |

Leave the dots in codes. The importer makes them safe for `_id`s.

**Check for duplicates.** On each sheet, sort by `code`, or use this formula in a spare column:

```
=COUNTIF(B:B,B2)>1
```

Every row must be FALSE. In v1.45 the only duplicate is spot `VS.NB.fs` (Step 9).

---

## Step 5: Add the `launch` column

Page sheets (15–30) need a `launch` column. **Add it before you delete `flags`** (Step 7), because it's worked out from `flags`.

| Value | Meaning | Rows in v1.45 |
|---|---|---|
| *(blank)* | Launch 1, live now. Gets published | almost everything |
| `2` | Held for launch 2. Stays unpublished | 20 albie spots ("held for launch 2") and 10 micro seasons ("held for Ian bundle 2": 3 SYS, 7 LOC) |
| `South` | Held for the Southern launch. Stays unpublished | 32 structures and 37 approaches ("held for the South launch") |
| `1` | Launch 1 content that isn't ready: DRAFT HOLD. Stays unpublished | approach `B2200` and approach `OA650b` only |

1. Insert a column after `pageType`, headed `launch`.
2. With `F` = `flags`:

   ```
   =IF(ISNUMBER(SEARCH("held for the South launch",F2)),"South",IF(OR(ISNUMBER(SEARCH("held for launch 2",F2)),ISNUMBER(SEARCH("held for Ian bundle 2",F2))),"2",""))
   ```

3. Fill down and paste as values.
4. In `17-approach`, type `1` by hand in the `launch` cell of **B2200** and **OA650b**.

   The words "DRAFT HOLD" also appear in the flags of OS1300, S600 and P4-OF-LIB. There they're a note about skipping a *line inside* the post, not a hold on the row, so those rows stay blank. "held for Capt. Mike" in the OA910 and OA920 flags is about some values, not the row; also blank.
5. Check the counts: `2` = 30, `South` = 69, `1` = 2.

Tag sheets don't need a `launch` column.

---

## Step 6: Turn reference cells into bare codes

### Why

A reference cell such as `STB - Striped Bass; BON - Atlantic Bonito` holds two codes and two labels. The importer can split that, but only when every code looks like `ABC123` or `BB.WE.fs`. In v1.45 that breaks in three places:

- **Codes with spaces** don't split: `Shore Rod 3`, `Late Fall`, `Fly Fishing`.
- **Codes with underscores** don't split: all 97 gear post codes (`SC_IB_P1_01a`) and 18 video ids (`9_JCtOFU4k4`).
- **Labels with ` | `** in video titles confuse the splitter.

With bare codes, `STB; BON`, the importer splits on `;` and nothing can go wrong. The labels add nothing: the target documents already carry their names.

### The formula

For each reference column (listed below), add a helper column next to it, with `X` = the reference column:

```
=IF(X2="","",REGEXREPLACE(X2," - [^;]*",""))
```

This removes everything from ` - ` up to the next `;`, so `STB - Striped Bass; BON - Atlantic Bonito` becomes `STB; BON`. I tested it on every reference cell in v1.45, and it gives the right result on all of them.

Fill down, paste as values over the original column, and delete the helper.

**Cells that are already bare** (`Boat`, `Spring; Summer`, `701.ms`, `S500`) are unchanged by the formula. You can run it on every reference column without checking first.

### Which columns

**Do** convert these columns: they are references.

- The tag block on every page sheet: `postType`, `zone`, `platform`, `macroRegion`, `region`, `relatedFSSpots`, `relatedFXSpots`, `season`, `microSeason`, `mode`, `structure`, `approach`, `method`, `techniqueRetrieve`, `lureGearCategory`, `parentLure`, `lureCatalog`, `targetSpecies`, `baitfish`, `relatedVideos`
- Type-specific references:

| Sheet | Columns |
|---|---|
| `08-region` | `zones`, `macro_region_codes`, `microSeason` |
| `09-microRegion` | `zones`, `macro_region_codes`, `region_code` |
| `14-rod` | `targetSpecies`, `rodPost` |
| `16-structure` | `parentCode` |
| `17-approach` | `parentCode`, `hostPost` (see below), `approachRod` |
| `18-techniqueRetrieve` | `parentCode` |
| `21-lureCatalog` | `pairedRod` |
| `22-gearPost` | `parentPost`, `pairedRods` |
| `23-microSeason` | `parentMicroSeason`, `relatedLoops` |
| `25-subSpot` | `parentSpot`, `targetSpecies`, `structure`, `approach`, `region`, `zone`, `platform` |
| `26-speciesPost` | `rods`, `conservation` |

**Don't** convert these columns. They are plain text and keep their labels:

- spot `nearbySpots`, `gearTechnique` (CSV header `gearTechniqueText`), `lureCatalogField`, `hazards`
- microSeason `relatedSubSpots` (plain text for now: its codes are pins with no documents yet)
- video `lureCatalogPrimary` (plain text for now)
- rod `methods`

### Micro season references need `.ms`

Every `microSeason` reference in v1.45 uses the bare number (`701 - Spring Tog`), but the micro season documents' codes end in `.ms` (`701.ms`). Without a fix, none of the about 3,000 micro season tags on spots, posts, videos and seasons would resolve.

On every sheet with a `microSeason` column (all page sheets and `08-region`), use this formula **instead of** the one above:

```
=IF(X2="","",REGEXREPLACE(REGEXREPLACE(X2," - [^;]*",""),"(\d+)","$1.ms"))
```

`701 - Spring Tog; 702 - Spring Holdovers` becomes `701.ms; 702.ms`.

Don't apply it to `parentMicroSeason`. That column already holds `701.ms`.

Seven of these numbers have no micro season row at all. See Step 9.

### `hostPost` → `hostPost` + `hostAnchor`

On `17-approach`, all 133 `hostPost` cells hold the host *and* the anchor, for example `S200 - Open Water #b1000-open-water-side-scan-search-and-cast`. Split them:

1. Insert a column right after `hostPost`, headed `hostAnchor`. With `X` = `hostPost`:

   ```
   =IFERROR(MID(X2,FIND("#",X2)+1,999),"")
   ```

   Result: `b1000-open-water-side-scan-search-and-cast` (no `#`).
2. Replace `hostPost` with the code only:

   ```
   =IF(X2="","",TRIM(REGEXREPLACE(X2," - .*","")))
   ```

   Result: `S200`, `P4-OF-LIB`, `P4-WC-LIB`.
3. Paste both as values.

### Region and micro region `state`

`state` on `08-region` and `09-microRegion` uses ` / ` between states, and sometimes says `federal`. Values: `MA`, `MA / federal`, `NY / RI`, `RI / MA`, `federal`, `NH / ME`, `NY / CT`.

1. Find & replace ` / ` with `; ` in that column only.
2. Remove `federal`. It isn't a state, so the region simply has no state for that part. `MA; federal` becomes `MA`, and a cell that was just `federal` becomes blank.

There are 27 cells to fix (25 on region, 2 on micro region).

---

## Step 7: Rename and delete columns

### Rename

| Sheet | Old header | New header |
|---|---|---|
| `08-region`, `09-microRegion` | `zones` | `zone` |
| `08-region`, `09-microRegion` | `macro_region_codes` | `macroRegion` |
| `09-microRegion` | `region_code` | `region` |
| `19-lureGearCategory`, `20-parentLure` | `websitelink` | `websiteLink` |

### Delete

Delete every column **not** in that sheet's row of Appendix A. In practice:

- **Crosswalk:** `action` (on page sheets; see the rod note below), `oldId`, `oldName`, `oldSlug`, `oldTab`, `redirectTo`
- **Audit:** `check`, `masterValue`, `masterDetail`, `issue`, `sourceDB`, `built`, `docCheck`, `tagsAdded`, `flags` (after Step 5), `tagCheck`
- **Columns empty in v1.45:** `description` on every sheet (bodies come later), spot `subSpotsFXApproaches`
- **Replaced in v2:** spot `spotType` (same values as `pageType`), spot `oldUrls`, lureCatalog `parentLureReference` (same values as `parentLure`)
- **Loaded by JSON in Step 13, not by CSV:** `environmentalFactors`, `observationalFactors` (JSON keys `environmentalFactorCodes`, `observationalFactorCodes`), `sections`, `partGraphics`, `boatRamps`, `startDate`, `endDate`, `peakStartDate`, `peakEndDate`. Before deleting them, copy these columns, with `code`, onto a separate sheet named `JSON fields`. Step 13 needs them.
- **Images:** spot `featuredImage` and species `image` (empty; images can't come from a CSV)
- **`ecPost` only:** `contentCheck`, `liveCoverage`, `onSiteCoverage`, `masterWords`, `liveWords`, `missingSections`, `contentNote`
- **Tag sheets only:**
  - `08-region`: `region_code` (2 alias values)
  - `06-state`: `macro_region_codes`, `region_code`, `code_status`, `type`, `zones` (all empty)
  - `07-macroRegion`, `09-microRegion`: `type` (empty)
  - `01-zone`: `_id`, `_status`, `_createdAt`, `_updatedAt`

**Rod exception:** on `14-rod`, `action` is the rod's action (`Moderate-Fast`). **Keep it.**

### Then

Compare each sheet's header row with Appendix A. The order doesn't matter to the importer, but the names must match exactly.

---

## Step 8: Type-by-type details

### `15-systemArticle` (10 rows)

- **Add a `part` column:** `P1` for the 2 historicalFactors rows, `P2` for the 3 environmental rows, `P3` for the 3 observational rows, and `P4` for the 2 library rows.
- **The 2 library rows** (P4-OF-LIB, P4-WC-LIB) come from the approach tab, which has extra columns (`parentCode`, `p4Post`, `hostPost`, `featuredDiagramUrl`, `approachRod`). Leave those cells out: paste only the columns that `15-systemArticle` has. Their `pageType` stays `System article (library page)`.
- **`pageType` values:** `The Foundation`, `The Report Tool`, `System article (long form)`, `System article (library page)`.
- **The 2 P1 rows have no code** (their `id` is a slug). Give them codes first (Step 9).
- `sections` and `partGraphics` go to the `JSON fields` sheet (Step 13).

### `16-structure` (112 rows) and `17-approach` (180 rows)

- `pageType` is `structure` / `approach` for real pages, or `Tag only (no page)`.
- `parentCode` holds a bare code (`S500`, `B1035`). It's a reference to another structure or approach in the same file.
- `p4Post` is plain text ("TAG ONLY: its body lives in the host post …"). Keep it as is.
- approach `approachRod` → rod codes. After Step 6 they look like `HLTI7MH; HLTI7M` or `Shore Rod 3`.
- structure `sections` goes to the `JSON fields` sheet.

### `21-lureCatalog` (503 rows)

- `pageType` is `Primary`, `Parent` or `Repurposed`.
- `pairedRod` can name up to 5 rods.
- `weight`, `minDepth` and `maxDepth` must be plain numbers (`1.5`, not `1.5 oz`). They are in v1.45.

### `22-gearPost` (97 rows)

- `parentPost` and `pairedRods` are references.
- Seven micro season numbers used here have no micro season row (Step 9).

### `23-microSeason` (247 rows)

- **Slugs** keep the `parent/region` form (`spring-tog/buzzards-bay`). The `/` is allowed on this type only.
- `pageType`: `Hub`, `Hub (no children)`, `Region`, `Single`, `Tag only (no page)`.
- `skillScore` must be a whole number.
- `relatedSubSpots` stays as text, labels and all. Don't run the Step 6 formula on it.
- `relatedLoops` is a reference to loop spots (`NS.GS.fl`).
- **The four date columns** (`startDate`, `endDate`, `peakStartDate`, `peakEndDate`) go to the `JSON fields` sheet. In v2 they are `{month, day}` with no year, which a CSV cell can't carry (Step 13).

### `24-spot` (488 rows)

- `pageType` (not `spotType`): `Parent FS`, `fs - Featured Spot`, `fx Approach`, `Loop`, `Region`, `Boat Ramp`.
- `platform` and `macroRegion` are references now: `Boat`, `MA-CAPE`.
- The sheet's `gearTechnique` column is plain text. Rename its header to `gearTechniqueText`: in v2, `gearTechnique` is the Part 5 rich text that the body importers fill.
- `nearbySpots` is plain text. Keep it as is.
- `boatRamps` goes to the `JSON fields` sheet. In v2 each ramp is `{ramp, distance, unit}`.
- `parkingLatitude` and `parkingLongitude` must be numbers.
- `version`, `publishDate`, `zoomLevel`, `approachCodePrefix`, `approachCount`, `tideVariance` and `gpxFile` are empty in v1.45. Keep the columns: they are v2 fields.

### `25-subSpot` (21 rows)

- `pageType` is `Sub-spot (map point; no page of its own)`.
- `verified`: `yes` becomes true.
- `parentSpot` is a spot code, and it must point to a spot.
- It has no tag block, only the six tag columns in Appendix A.

### `26-speciesPost` (89 rows)

- `rods` → rod codes, and `conservation` → CN codes (`CN700; CN153`).
- 20 `pageType` values, from `Landing` to `Recon`. They're listed in the plan, section 5.2.

### `29-video` (141 rows)

- `id` and `code` are the YouTube id. Two of them start with a symbol (`-rsYFP-db4M`, `_LJn5Mlsk1A`): this is why the CSV must not be opened in Excel.
- `videoFilmDate` is `YYYY-MM-DD`.
- `lureCatalogPrimary` stays as text.

### `30-report` (1 row)

Its `microSeason`, `structure` and `approach` cells hold free text instead of codes (Step 9).

---

## Step 9: Fix the known problems in v1.45

These rows import wrong, or not at all, until they're fixed. Each one is a decision for you.

| # | Where | Problem | What to do |
|---|---|---|---|
| 1 | `15-systemArticle` | The 2 P1 rows have no code: `id` is `the-foundation-patterns-within-patterns` and `questions-to-ask-when-you-get-a-report` | Give each a `CODE - Name` id, for example `P1-FOUNDATION - The Foundation: Patterns Within Patterns` and `P1-REPORT - Questions to Ask When You Get a Report` |
| 2 | `28-blogPost` | The 4 "Structure family essay" rows have only a title as `id` ("Why I Like Fishing Flow Structure", …) | Give each a code, in the style of the other blog codes (`FN01`, …) |
| 3 | `24-spot` | `VS.NB.fs` is the code of 2 rows: "Nobska Point" (UPDATE) and "Nobska Point (Shore Edition)" (NEW) | Give the Shore Edition a new code, and update any cell that refers to it |
| 4 | `23-microSeason` | `765.CC.ms` and `765.CCB.ms` name `765.ms` as their parent, and there is no `765.ms` row | Add a `765.ms` hub row, or clear `parentMicroSeason` on those 2 rows |
| 5 | `22-gearPost` | 7 micro season numbers used only on gear posts have no micro season row: 712 Spring Mode Topwater Blues (6 posts), 719 First Bluefin Jigging (5), 720 First Bluefin Trolling (4), 731 First Bonito Casting (12), 747 Fall Mode Bluefin South of MV (6), 751 Summer Mode Yellowfin (5), 752 Fall Mode Yellowfin (3) | Add the micro season rows, or remove those values from the gear posts. As they are, each becomes a reference to nothing |
| 6 | `30-report` | `microSeason` holds names, not codes ("Estuary Bass — The Fall Program: Nantucket Sound", "Fall Tog in Nantucket Sound", …); `structure` holds `Jetty`; `approach` holds `Rips - Stem the Tide` | Replace them with the right codes, or clear them |
| 7 | `01-zone` | The IB zone's slug is `/inshore-boat` (leading slash) | Make it `inshore-boat`. v2 rejects `/` in a zone slug |
| 8 | `04-season` | The ALL season's slug is `ALL` (capitals) | Optional: `all` |
| 9 | `23-microSeason` | Two slugs contain brackets: `early-offshore-fluke/nantucket-(island-and-shoals)` and `inshore-fluke/nantucket-(island-and-shoals)` | Optional: drop the brackets. They are legal but unusual in a URL |
| 10 | `06-state`, `07-macroRegion` | 18 states share a code with a macro region (`ME`, `RI`, …), and `SC` and `FL` also exist as post types | Nothing to change in the sheet, as long as the importer is set up for v2 (section 2) |

---

## Step 10: Save the CSV files

For each of the 30 sheets:

- **Google Sheets:** File → Download → **Comma-separated values (.csv)**. Sheets saves the current sheet only, in UTF-8.
- **Excel 365:** File → Save a Copy → **CSV UTF-8 (Comma delimited) (\*.csv)**. Excel saves the active sheet only, so repeat for each sheet. Click "Keep current format" if asked.

Name the files as in section 1 (`01-zone.csv` …) and keep them in one folder.

**Check one file in a text editor** (TextEdit in plain-text mode, Notepad, or VS Code):

- Line 1 is the header, for example `id,code,name,slug`.
- Em dashes (—), curly quotes (’) and `×` look right, not `â€”`.
- Cells with commas are wrapped in double quotes (`"Casting, Jigging"`). The export does this for you.
- No line holds only commas (an empty row). Delete such rows in the sheet and export again.

**Don't open the CSV in Excel again.** It silently changes values on open: `Apr 20` → a date, `-rsYFP-db4M` → `#NAME?`, `0.875` → `0.88` in some locales. To fix something, fix the sheet and export again.

---

## Step 11: Run the imports

Open the Studio, switch to **Salty Cape (v2)**, and open the **Bulk Import** tool (top bar).

### Order

Import in file-number order: **01 → 30**. Tags come first so pages can find them.

Some references point "forward" to a type imported later (structure → approach, rod → gear post). That's fine: the importer writes them as weak references that start working once the target exists. Step 12 strengthens them.

### Settings, screen by screen

**1. Choose document type.** Pick the type that matches the file, for example **Zone** for `01-zone.csv`. A wrong type puts the rows in the wrong place.

**2. Upload CSV.** Pick the file. The status line says `Parsed N rows`. N must match the row count in section 1.

**3. Map CSV columns to schema fields.** Every column should map to the field with the same name. Check each dropdown; nothing should say "— Skip —". If a column won't map, its header is misspelled. Fix the sheet and export again.

**4. Resolve references.** Set these:

| Setting | Value |
|---|---|
| Strip `CODE - Label` prefix before matching | **On** |
| Create placeholder docs for unresolved references | **Off.** Placeholders are blank published documents that get in the way of the real ones |
| Strengthen references after import | **Off** on this first pass (Step 12) |
| For **every** reference field: match | **match on code** |
| For **every** array reference field: format | **plain names (Spring, Summer)**. With bare codes separated by `;`, this is the right setting even though the label says "names" |

The tool guesses the format for each column. Check every array field and set it to **plain names** by hand. The "match on" dropdown defaults to `id`, so change it to **code** on every field.

**5. Write behavior.**

| Setting | Value |
|---|---|
| Replace existing documents | **On** (lets you re-run a file safely in pass 1) |
| Dedupe field | **— None (key on derived id) —** |

**6. Preview and import.** Look at the five preview rows, then click **Import N rows**.

### Reading the result line

| Message | Meaning | Action |
|---|---|---|
| `✅ Created N` | All rows written | Next file |
| `N weak refs pending` | References to documents that don't exist **yet** | Normal for forward references; they resolve as later files load. Recheck in Step 14 |
| `⚠️ N unresolved refs` | A cell couldn't be read as a reference at all | Read the listed values; fix the sheet; re-import that file |
| `⚠️ N errors` / `First error: …` | Some rows failed (usually a bad value in a number, URL or list field) | Fix those rows; re-import the file. It's safe in pass 1 |

---

## Step 12: Publish, then strengthen the references

Everything is now an unpublished draft, and all references are weak. A weak reference still works on the site, but Sanity can't stop someone from deleting its target. The v2 design is that references are strong, except where they point at a held document.

### 12a. Publish everything except held rows

Open the **Bulk Editor** tool. For each type, in the same 01 → 30 order:

1. Pick the type.
2. Set the status toggle to **Drafts**.
3. On page types, add a **Launch** filter and pick **(empty)**. Held rows (`1`, `2`, `South`) drop out of the list.
4. Select all → **Publish**.

Held rows stay drafts. Check them: filter **Launch** = `South` and confirm 69 drafts across structure and approach.

### 12b. Strengthen (second CSV pass)

Run every CSV again (01 → 30) with the same settings as Step 11, **except** turn on **Strengthen references after import**. This rewrites each document as a new draft and makes every reference whose target is now published a strong one. References to held drafts stay weak, which is what we want.

Then publish again as in 12a.

**One limit:** the Strengthen option only covers fields that hold a *list* of references (zone, region, targetSpecies, and so on). The single-reference fields stay weak: `postType`, `parentCode`, `hostPost`, `parentMicroSeason`, `parentSpot`, `rodPost`, `parentPost`, and `state` on macroRegion. They still work on the site. Ian can strengthen them later with a one-off script if wanted.

**Do 12b before Step 13.** The second CSV pass replaces each document, which would erase anything Step 13 adds.

---

## Step 13: Load the fields a CSV can't carry

These fields have structure (objects or lists of objects), so they go in through the **Bulk JSON Field Import** tool. That tool *patches* only the fields you give it and leaves the rest of the document alone.

Use the `JSON fields` sheet you saved in Step 7. The JSON file for each type is an array of records:

```json
[
  {
    "match": "701.BB.ms - Spring Tog: Buzzards Bay",
    "fields": { "startDate": {"_type": "monthDay", "month": 4, "day": 20} }
  }
]
```

- `match` is the document's full `id` (`CODE - Name`), exactly as in the CSV.
- In the tool: pick the type, match on `id`, then choose **Write to Drafts** and publish afterwards, or **Write to Published**.
- **A reference *inside* an object** must be written as `{"_type": "reference", "_ref": "<_id>"}`.
  - The `_id` is `<type>-<code>`, with every character other than letters, digits, `_` and `-` replaced by `-`. For example, spot `BR.OC.CHA.RC` → `spot-BR-OC-CHA-RC`, and system article `P2-BOAT` → `systemArticle-P2-BOAT`.
  - Confirm the format against one real document with **⋯ → Inspect** before writing the file.

Ask Ian (or Claude) to turn the `JSON fields` sheet into these files. The conversion is mechanical, and a script is less error-prone than hand-written JSON. The shapes are:

### Micro season dates (`microSeason`: 247 docs)

The sheet says `Apr 20`. In v2 it's month and day as numbers, with no year:

```json
"startDate":     {"_type": "monthDay", "month": 4, "day": 20},
"endDate":       {"_type": "monthDay", "month": 5, "day": 31},
"peakStartDate": {"_type": "monthDay", "month": 5, "day": 1},
"peakEndDate":   {"_type": "monthDay", "month": 5, "day": 20}
```

### Boat ramps (`spot`: 302 spots have them)

The sheet says `(reference) BR.OC.CHA.RC - Ryders Cove Town Ramp — 18.8 mi; BR.NS.HAR.SQ - Saquatucket Harbor — 19.1 mi`. The `(reference)` prefix is optional: 17 ramp codes appear without it. Each ramp becomes:

```json
"boatRamps": [
  {"_type": "boatRampLink", "ramp": {"_type": "reference", "_ref": "spot-BR-OC-CHA-RC"}, "distance": 18.8, "unit": "mi"},
  {"_type": "boatRampLink", "ramp": {"_type": "reference", "_ref": "spot-BR-NS-HAR-SQ"}, "distance": 19.1, "unit": "mi"}
]
```

### Sections (`systemArticle`: 6 long pages; `structure`: 49 posts)

Each line of the `sections` cell, for example `1. Wind: Where It Sends the Bait [#s1-wind] (13 codes)` or `OA100 - Classic Approach Breaking Fish [#oa100-classic-approach-breaking-fish]`, becomes one section. Store the anchor **without** the `#`. `body` stays empty here; the body importers fill it later.

```json
"sections": [
  {"_type": "articleSection", "title": "Wind: Where It Sends the Bait", "anchor": "s1-wind", "codes": []},
  {"_type": "articleSection", "title": "Tide & Current: When the Spot Fires", "anchor": "s2-tide-current", "codes": []}
]
```

`codes` stays empty until the sheet says which codes belong to which section (see the E and O factors below).

### E and O factor tags (every page type)

The sheet's `environmentalFactors` and `observationalFactors` load into `environmentalFactorCodes` and `observationalFactorCodes` (on spot, the plain names are the Part 2 and Part 3 rich text). They are not references to tag documents. Each code is an object pointing at the long page that explains it. The code prefix tells you the page:

| Code prefix | Page (`_ref`) |
|---|---|
| `EF…` | `systemArticle-P2-BOAT` |
| `SH.EF…` | `systemArticle-P2-SHORE` |
| `OS.EF…` | `systemArticle-P2-OFFSHORE` |
| `OF…` | `systemArticle-P3-BOAT` |
| `SH.OF…` | `systemArticle-P3-SHORE` |
| `OS.OF…` | `systemArticle-P3-OFFSHORE` |

```json
"environmentalFactorCodes": [
  {"_type": "factorRef", "code": "EF100", "name": "Onshore Wind 5-15kt — Bait Loading",
   "page": {"_type": "reference", "_ref": "systemArticle-P2-BOAT"}, "anchor": ""}
]
```

`anchor` is empty for now. v1.45 gives a code count per section but not which codes, so a code can't be linked to its section yet. **A question for you:** can the sheet add a code-to-anchor column, or list the codes in each `sections` entry? Then the anchors and each section's `codes` can be filled in.

### Part graphics (`systemArticle`, `structure`, `approach`, `gearPost`)

The sheet's `"; "` list of URLs becomes a JSON list:

```json
"partGraphics": ["https://ik.imagekit.io/hogylures/SC_P2_Tide_Strip.png", "https://ik.imagekit.io/hogylures/SC_P2_Wind_Rose.png"]
```

### Then

Publish again (Step 12a) if you wrote to drafts. After this the bodies (Portable Text) can be loaded with the existing importers.

---

## Step 14: Check the result

### Counts

In the Studio, open **Vision** (top bar). Set the dataset to `v2`, then run:

```groq
{
  "zone": count(*[_type == "zone"]), "platform": count(*[_type == "platform"]),
  "method": count(*[_type == "method"]), "season": count(*[_type == "season"]),
  "postType": count(*[_type == "postType"]), "state": count(*[_type == "state"]),
  "macroRegion": count(*[_type == "macroRegion"]), "region": count(*[_type == "region"]),
  "microRegion": count(*[_type == "microRegion"]), "targetSpecies": count(*[_type == "targetSpecies"]),
  "baitfish": count(*[_type == "baitfish"]), "mode": count(*[_type == "mode"]),
  "conservation": count(*[_type == "conservation"]), "rod": count(*[_type == "rod"]),
  "systemArticle": count(*[_type == "systemArticle"]), "structure": count(*[_type == "structure"]),
  "approach": count(*[_type == "approach"]), "techniqueRetrieve": count(*[_type == "techniqueRetrieve"]),
  "lureGearCategory": count(*[_type == "lureGearCategory"]), "parentLure": count(*[_type == "parentLure"]),
  "lureCatalog": count(*[_type == "lureCatalog"]), "gearPost": count(*[_type == "gearPost"]),
  "microSeason": count(*[_type == "microSeason"]), "spot": count(*[_type == "spot"]),
  "subSpot": count(*[_type == "subSpot"]), "speciesPost": count(*[_type == "speciesPost"]),
  "ecPost": count(*[_type == "ecPost"]), "blogPost": count(*[_type == "blogPost"]),
  "video": count(*[_type == "video"]), "report": count(*[_type == "report"])
}
```

With the perspective set to **Drafts**, each number should match section 1. Published counts are lower by the held rows (30 at launch 2, 69 South, 2 at launch 1).

### Held rows are still drafts

```groq
*[defined(launch) && launch != ""]{_type, code, launch, "published": !(_id in path("drafts.**"))}
```

Every row should say `"published": false`.

### References that point at nothing

Check one field at a time, for example micro seasons on spots:

```groq
*[_type == "spot" && count(microSeason[]) != count(microSeason[]->_id)]{code, "missing": microSeason[!defined(@->_id)]._ref}
```

Swap `spot` and `microSeason` for other type and field pairs. The ones most worth checking are:
- `targetSpecies`, `region`, `structure` and `approach` on spot, microSeason, video and gearPost
- approach `hostPost`
- subSpot `parentSpot`

The only expected misses are the Step 9 items you chose to leave.

### Spot checks in the Studio

Open a few documents of each type and look at all four field groups (Main, Tags, Body, Sheet & launch). A red validation marker usually means one of these:
- a missing `pageType`
- a duplicate `code` or `slug`
- a URL without `https://`

---

## Re-running for a new sheet version

When v1.46 or later arrives:

1. Repeat Steps 1–10 on the new sheet. The formulas are the same. If the sheet gains a `launch` column (offered for v1.46), skip Step 5.
2. **Pass 1 doesn't apply any more.** The documents exist and have dates, sections and bodies, and a CSV re-import would wipe those (rule 3). Choose one of these:
   - **Small changes:** edit the documents in the Studio, or use the **Bulk Editor**.
   - **Changed tag or scalar fields across many rows:** use the **Bulk JSON Field Import** tool with only the changed fields. It patches, so nothing else is lost.
   - **A full reload of one type:** re-import its CSV, then redo Steps 12 and 13 for that type, then reload its bodies.
3. **New rows** can go in through the CSV importer safely: a new `_id` doesn't touch existing documents. Put only the new rows in the file.

---

## Appendix A: Header row of every CSV file

`[tag block]` stands for these 20 columns, in any order:

```
postType, zone, platform, macroRegion, region, relatedFSSpots, relatedFXSpots, season, microSeason, mode, structure, approach, method, techniqueRetrieve, lureGearCategory, parentLure, lureCatalog, targetSpecies, baitfish, relatedVideos
```

| File | Header row |
|---|---|
| `01-zone` | `id, code, name, slug` |
| `02-platform` | `id, code, name, slug` |
| `03-method` | `id, code, name, slug` |
| `04-season` | `id, code, name, slug` |
| `05-postType` | `id, code, name, slug` |
| `06-state` | `id, code, name, slug, level, state, status, sort` |
| `07-macroRegion` | `id, code, name, slug, level, state, status, code_status, sort` |
| `08-region` | `id, code, name, slug, zone, macroRegion, microSeason, level, state, status, code_status, type, sort` |
| `09-microRegion` | `id, code, name, slug, zone, macroRegion, region, level, state, status, code_status, sort` |
| `10-targetSpecies` | `id, code, name, slug, scientificName` |
| `11-baitfish` | `id, code, name, slug, scientificName` |
| `12-mode` | `id, code, name, slug` |
| `13-conservation` | `id, code, name, slug` |
| `14-rod` | `id, code, name, slug, targetSpecies, mpn, moniker, rodZone, rodPlatform, powerInshore, powerOffshore, action, length, lureRange, sweetSpot, methods, productUrl, status, image1, image2, image3, image4, rodPost` |
| `15-systemArticle` | `id, code, name, slug, pageType, stack, launch, part, [tag block], progressBarUrl, sourceDoc, sourcePath, postNumber, sourceSections, sectionCount` |
| `16-structure` | `id, code, name, slug, pageType, stack, launch, [tag block], progressBarUrl, sourceDoc, sourcePath, parentCode, p4Post, featuredDiagramUrl` |
| `17-approach` | `id, code, name, slug, pageType, stack, launch, [tag block], progressBarUrl, sourceDoc, sourcePath, parentCode, p4Post, hostPost, hostAnchor, featuredDiagramUrl, approachRod` |
| `18-techniqueRetrieve` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, parentCode, featuredDiagramUrl` |
| `19-lureGearCategory` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, imageURL, websiteLink` |
| `20-parentLure` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, lParentURL, imageURL, websiteLink` |
| `21-lureCatalog` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, mpn, upc, variantid, weight, minDepth, maxDepth, pairedRod, imageURL, websiteLink, catalogField, catalogFieldAlso, catalogStatus` |
| `22-gearPost` | `id, code, name, slug, pageType, stack, launch, [tag block], progressBarUrl, sourceDoc, sourcePath, family, parentPost, pairedRods, metaTitle, metaDescription, masterSlug` |
| `23-microSeason` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, parentMicroSeason, subtitle, triggerType, triggerDetail, skillScore, buildTier, relatedSubSpots, relatedLoops, imageURL, masterSlug` |
| `24-spot` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, spotId, latitude, longitude, parkingLatitude, parkingLongitude, parkingMapLink, depthRange, hazards, nearbySpots, tideStationId, currentStationId, onshoreWind, offshoreWind, structureNotes, approachNotes, gearTechniqueText, lureCatalogField, version, publishDate, zoomLevel, approachCodePrefix, approachCount, tideVariance, gpxFile, spotChartUrl` |
| `25-subSpot` | `id, code, name, slug, pageType, stack, launch, zone, platform, region, structure, approach, targetSpecies, parentSpot, latitude, longitude, depthRange, tideStationLink, mapLink, verified, docSource, coordConfidence` |
| `26-speciesPost` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, speciesStack, rods, challenges, conservation, masterSlug` |
| `27-ecPost` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath` |
| `28-blogPost` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath` |
| `29-video` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, watchURL, videoCategory, videoFilmDate, videoID, sctvEpisode, youtubeTitle, hosts, boat, lureCatalogPrimary` |
| `30-report` | `id, code, name, slug, pageType, stack, launch, [tag block], sourceDoc, sourcePath, imageURL, reportDate, forecastEndDate` |

Allowed values in list fields (anything else shows as invalid):

| Field | Values |
|---|---|
| `launch` | blank, `1`, `2`, `South` |
| `stack` | `SYSTEM`, `LOCAL` |
| `part` (systemArticle) | `P1`, `P2`, `P3`, `P4` |
| `status` (state, macroRegion, region, microRegion) | `In system now`, `Future Build` |
| `pageType` | per type, exactly as in the sheet (plan section 5.2) |

---

## Appendix B: Reference columns and what they point to

After Step 6 these columns hold bare codes. "Many" means several codes separated by `; `.

| Column | Points to | One or many |
|---|---|---|
| `postType` | postType | one |
| `zone` | zone | many |
| `platform` | platform | many |
| `macroRegion` | macroRegion | many |
| `region` | region (on microRegion too) | many |
| `state` (region, microRegion) | state | many |
| `state` (macroRegion) | state | one |
| `relatedFSSpots`, `relatedFXSpots`, `relatedLoops` | spot | many |
| `season` | season | many |
| `microSeason` | microSeason (codes end in `.ms`) | many |
| `mode` | mode | many |
| `structure` | structure | many |
| `approach` | approach | many |
| `method` | method | many |
| `techniqueRetrieve` | techniqueRetrieve | many |
| `lureGearCategory` | lureGearCategory | many |
| `parentLure` | parentLure | many |
| `lureCatalog` | lureCatalog | many |
| `targetSpecies` | targetSpecies | many |
| `baitfish` | baitfish | many |
| `relatedVideos` | video (YouTube id) | many |
| `parentCode` | the same type (structure, approach, techniqueRetrieve) | one |
| `hostPost` | structure or systemArticle | one |
| `approachRod`, `pairedRod`, `pairedRods`, `rods` | rod | many |
| `rodPost` | gearPost | one |
| `parentPost` | gearPost | one |
| `parentMicroSeason` | microSeason | one |
| `parentSpot` | spot | one |
| `conservation` (speciesPost) | conservation | many |

Plain text, **not** references: `nearbySpots`, `gearTechniqueText`, `lureCatalogField`, `hazards`, `relatedSubSpots`, `lureCatalogPrimary`, `methods`, `p4Post`.

---

## Appendix C: One-page checklist

- [ ] Working copy made; FINAL sheet untouched
- [ ] Importer `_id`s confirmed type-prefixed (`zone-IB`)
- [ ] Step 9 decisions made (P1 and essay codes, `VS.NB.fs`, `765.ms`, 7 missing micro seasons, report cells, zone slug)
- [ ] 30 sheets created; SYS and LOC tabs stacked; library rows moved to systemArticle
- [ ] RETIRE, PLACEHOLDER, MOVE and NOT IN MASTER rows removed; row counts match section 1
- [ ] Tag `id` and `name` taken from `masterValue` on ADD, ADD (future) and FIX rows
- [ ] `code` column added; no duplicate codes
- [ ] `launch` column added from `flags` (`2` = 30, `South` = 69, `1` = 2)
- [ ] Reference columns reduced to bare codes; micro season references end in `.ms`
- [ ] `hostPost` split into `hostPost` and `hostAnchor`
- [ ] Region and micro region `state` converted (`; `, no `federal`)
- [ ] `part` column on systemArticle
- [ ] JSON-only columns copied to the `JSON fields` sheet, then deleted
- [ ] Every header row matches Appendix A
- [ ] Exported as CSV UTF-8; one file checked in a text editor
- [ ] Pass 1 imported 01 → 30 (match on **code**, format **plain**, placeholders **off**)
- [ ] Non-held drafts published
- [ ] Pass 2 imported with **Strengthen** on; published again
- [ ] JSON fields loaded (dates, boat ramps, sections, E and O factors, part graphics); published
- [ ] Counts, held rows and missing references checked in Vision
