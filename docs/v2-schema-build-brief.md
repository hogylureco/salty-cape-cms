# v2 schema build brief

**Date:** 2026-11-17
**Branch:** `feature/v2-schema`
**For:** Claude Code in the CMS Codespace

## Task

Build the v2 Sanity schema from `docs/v2-schema-change-plan.md` with the decisions below.

Schema and docs only: no imports, nothing written to any dataset, production schema files untouched.

## Inputs

- `docs/v2-schema-change-plan.md` (the plan)
- `docs/sanity-field-inventory.md` (every field the Next.js front end reads)
- `mds/SC_Sanity_Central_Sheet_v1_45_FINAL_2026-11-16.xlsx`

## Fact that changes the plan

The site has never been live.

- Remove the `redirect` type, section 4.2 of the plan, spot `oldUrls` and all redirect handling.
- RETIRE and PLACEHOLDER rows are not loaded at all (D9).
- Ignore `oldId`, `oldName`, `oldSlug`, `oldTab` and `redirectTo`, except for the id crosswalk in D1.

## Decisions

### D1: ids

- Docs that already exist in production keep their production `_id` (the UUID, without a `drafts.` prefix).
- New docs get a deterministic `_id`: `<type>-<code>`, with every character outside `[A-Za-z0-9_-]` replaced by `-`. No dots.
- Every doc has a required `code` string (the text before ` - `), unique per type. `code` is the join key.
- `id` stays as the sheet's full `CODE - Name` string.

Loader rule to record in the plan:

- Build `data/master/id-map.json` by querying production (published and drafts) for `{_id, _type, id}`.
- Match page rows with action UPDATE or UPDATE + RETITLE on type + `oldId`.
- Match TAG rows with check MATCH, FIX or MOVE on type + the tab's `id`.
- On no match, or more than one, report it and fall back to the deterministic id.
- Commit the map so re-runs are stable.

### D2: E and O factors

- No new tag types.
- `environmentalFactors` and `observationalFactors` on every type are arrays of objects `{code, name, page → systemArticle, anchor}`.
- Check whether the sheet lets you derive each code's section anchor. The `sections` column gives only a code count per section.
- If the anchor cannot be derived, resolve the page, leave `anchor` empty and list it as a question for Mike.

### D3: spot body section names

- `environmentalFactors` (Portable Text) becomes `part2Body`.
- `observationalFactors` (Portable Text) becomes `part3Body`.
- The tag fields keep the sheet's column names.

### D4: postType

- `postType` is a reference to the postType tag type on every page type.
- Rename the `post-type` type to `postType`.

### D5: gearTechnique

- Spot `gearTechnique` is plain text from the sheet.
- The Portable Text narrative the front end renders under that name today becomes `part5Body`. **Confirm that name with Ian.**

### D6: boatRamps and nearbySpots

- `boatRamps` is an array of objects `{ramp → spot, distance (number), unit}`.
- `nearbySpots` is plain text for now. It becomes references once the Boat MEGA adds codes.

### D7: micro season dates

`startDate`, `endDate`, `peakStartDate` and `peakEndDate` are objects `{month, day}`, both numbers.

### D8: systemArticle

- One `systemArticle` type with a `part` field (P1 to P4).
- It replaces `historical`, `environmental` and `observational`, and holds the two Part 4 library pages.
- Long pages and structure posts store `sections[]` as objects `{title, anchor, codes, body (Portable Text)}`, so anchors are data.

### D10: held rows

- Held rows load unpublished (drafts) with a `launch` field: `"1"`, `"2"` or `"South"`.
- Add `launch` to every loadable type.
- A reference whose target is a held doc must be weak with `_strengthenOnPublish`. All other references are strong.

### D11: private datasets

Both datasets become private. Do not change visibility yourself. List the commands for Ian.

## Also settled

- One `pageType` field on every page type, with a fixed value list per type. On spot it replaces `spotType` (the sheet's values are identical). On microSeason it replaces `microseasonpostType`.
- One `structure` type. Drop `structureType` and `structureTypes`.
- lureCatalog uses `parentLure` only. Drop `parentLureReference`.
- Shared tag block on every page type, as in section 4.1 of the plan. `zone` must be in it: `/system/[zone]` gathers six types by zone.
- Type names: `conservation` (tag), `ecPost` (post), and `video` stays `video`.
- subSpot is its own type with `→ parentSpot` and no page.
- Question J: pages carry `region` and `macroRegion`, `microRegion` is optional, and state is derived from region.
- Micro season slugs keep the `parent/region` form, because the front end splits on `/`. Slug validation must allow `/`.

## Front-end constraints (from the inventory)

- Keep these in the schema although the sheet has no column for them: spot `spotCard` (Portable Text), report `displayName`, spot `featuredImage`, spot `gpxFile`.
- Declare every microSeason field the front end reads. Many exist only in the data today.
- Body fields use only the block types the inventory lists: styles `normal`, `h1` to `h4` and `blockquote`; bullet and number lists; the listed marks; `richTableBlock`; `image` on reports only.
- Every taxonomy type keeps `id`, `name`, `slug` and `description` (Portable Text).

## Steps

### Step 0: report before changing anything

- Anything in the decisions that conflicts with the sheet, the current schema or the inventory.
- Whether D2 anchors are derivable.
- The `pageType` value list you propose per type, from the sheet's actual values.

Wait for Ian's go-ahead.

### Step 1: update the plan

Update `docs/v2-schema-change-plan.md` to match everything above.

### Step 2: build the schema

Build `schemaTypes/v2/` as its own files, with the shared tag block and field groups. Wire only the v2 workspace to it.

### Step 3: write the front-end field map

Write `docs/v2-frontend-field-map.md` for the front-end Codespace. For every field in the inventory, type by type: the v2 field name, the v2 shape, the status (same, renamed, reshaped, removed) and the GROQ change needed. Include:

- Type renames: `environmental`, `observational` and `historical` → `systemArticle`; `structureType` → `structure`.
- The `spotType` filter values, old → new.
- The date shape change, and the `boatRamps` and `nearbySpots` shape changes.
- `nearbySpots` no longer returns spot references, so the nearby list and map markers must be computed from latitude and longitude.
- Which of the hardcoded `_id` and slug files in the inventory's last table still hold under D1.

### Step 4: verify, reporting observed results

- Studio builds and both workspaces load.
- The production workspace schema is unchanged.
- `sanity typegen` runs for v2.

Stop after Step 4 with any remaining questions.

## Notes for Ian

- **D1:** in an empty dataset the loader rebuilds every reference from codes, so nothing breaks either way. Keeping the UUIDs does keep the hardcoded zone and species `_id`s in the front end working, at the cost of the production lookup and the committed id map.
- **D11:** making `production` private will break the current front end until it fetches with a read token. Switch `v2` first.
- **Body content:** out of scope for this brief. Portable Text bodies are loaded separately with the existing CSV, JSON and HTML importers.
