# CLAUDE.md — RBA Material List (Cut List Pro)

iPad PWA for tech measurers: window/door material cut lists, board optimizer,
PDFs, and the Truck Report. Used daily by the field and the warehouse.

## Where things live
- The whole app is `pwa-app/index.html` (React via Babel-in-browser, one file)
  plus `pwa-app/sw.js`. The repo root holds notes only. The drag-and-drop deploy
  steps in the READMEs are historical — deploys come from GitHub now.
- **Data lives ONLY in Netlify Blobs on the `rba-material-list` site**: stores
  `jobs` (every saved and submitted job), `catalog` (Available Material),
  `offsets`. Served by `pwa-app/netlify/functions/*.mts` as `/api/jobs`,
  `/api/catalog`, `/api/offsets`; `push-to-joblist` sends the PDF + linear-feet
  data to rba-joblist; `truck-report` reads arrivals from it; `packages`
  (`/api/packages?q=`) searches the installer / TechMapp packages the joblist
  has filed from email (its `package-search` function) so "Find Package" in
  the editor loads one without a manual upload. Upload File is the fallback
  (offline, or a package not filed yet). `?job=<joblist job id>` returns one
  job's package: the Truck Report's "Start from package" on a job with no
  list. Results flag jobs that already have a material list on file. Never
  delete a store or "reset" the site — there is no other copy. To inspect:
  `NETLIFY_SITE_ID=f979f1d5-307f-412d-a7ca-fd97486444dc netlify blobs:list jobs --json`.
- The Truck Report's "Printed" tick is the joblist's own (`jobs.ml_printed_at`,
  the same one its Material Lists board shows): the truck-report feed returns
  it as `printedAt` and `truck-printed` (`POST /api/truck-printed`) sets or
  clears it through the joblist's `material-printed` function. Nothing about
  printed is stored on the device any more.
- Combination units ("101A" + "101B") import as one opening when the layout
  is unambiguous: equal heights add widths, equal widths add heights, plus a
  mull allowance per joint: 1/2" between windows, 3/4" when any part is a door
  (doors vary up to 3/4"; Matt 2026-11-19). Custom shop-built mulls are rare
  and corrected by hand. The review screen has a checkbox to keep them
  separate. Anything else stays as separate units.
- Custom Trim Overrides per unit (Matt 2026-12-30): "All Jambs" changes the
  board on every jamb piece at once (not the stool; counts and cut lengths
  stay), and an override for one jamb piece wins over it. "Other" is just
  extra material, never casing: typed text + qty, read through `unitExtras`
  together with the unit's typed extras, so it is not cut from boards, not in
  the board footage sent to the joblist, and not in the MTTM file. Each unit
  has `notes`, printed under its header on the summary and the detailed list;
  Duplicate does not copy them.
- Editing in the Boards / Material box (Matt 2026-12-30, "Yes, build it"): tap a
  line on a unit to change species, board, length or qty, remove it, or add a
  board. Saved as `unit.materialEdits = { swaps, held }`. A new species or board
  is a `swap` on the pieces (`calcMaterials`, which wraps `calcBaseMaterials`),
  so cut lengths, labels and the MTTM file follow and it keeps recalculating
  with the size. It changes every length of that board on the unit; jambs and
  stool are separate. A typed length or qty is `held` (`heldUnitBoards`, called
  from `optimizeBoards`) and stays put. If the calculated boards change after
  that, the box, the unit's header and the checklist (a CHECK note) say so,
  with Keep mine / Use calculated. A unit with held boards does not share
  boards with other units in whole-job mode. A cut with no board left is marked
  `noBoard`, never dropped. Custom Trim Overrides still work and apply first;
  they are the way to change only the side or only the head piece.
- Outside precutter (started 2026-12-08, not final): a vendor may cut our
  jambs and trim to length. Job options has "Who precuts the trim?": MTTM (all
  jambs + trim) / MTTM, part of it (tick Jambs, Casing, Aprons, Stops) / Us.
  New jobs default to MTTM (Matt 2026-12-08: "we won't be precutting. just
  them"); jobs made before that have no value and count as Us. Each piece's
  label is first initial + last name, the unit's stain when it is being
  finished, then the unit number and room ("M Strop - Colonial Maple (Minwax) - 101
  Living"). No rip width: MTTM cuts to length only for now, we rip jambs. Stools and
  "Other" always stay in-house. When anything is marked, the report bar shows
  "Precutter File": an Excel workbook (he asked for Excel), one sheet per
  material, each in the layout of the vendor's "Importer" tab (per
  material: N job, M material, K 0.125 kerf, LT/RT 1, S stock-length rows,
  P length / qty / label rows; `buildPrecutSheets` + `buildPrecutXlsx`, which
  uses the JSZip already on the page). A last sheet, "Labels Extended",
  copies the layout of MTTM's own bundle-label sheet (their sample
  2026-12-09: Row Labels / Sum of Window QTY / List Numbers / Label Text),
  one row per unit with the same label text, always "1 of 1"; sent as a
  trial, waiting to hear if it suits them. Casing and aprons use his SKU
  names from "RBA Order form 11-17-26" (RBA-<profile>-<width>-<species>, e.g.
  RBA-C118-2.5-OA; `precutSku`); jamb stock is his S4S named by real
  width (Matt 2026-12-09: "S4S5.5 means 1x6"; 5/8x4 Oak -> RBA-S4S-3.5-OA,
  `precutJambSku`; 3.5 and 5.5 only, MTTM does not do 3/4x8 or wider,
  5/4 stock stays ours); stops, H115 and 2-1/4" Ranch are
  not on that form and keep our names. Waiting on the vendor for: names for
  those, preferred layout. The home screen's "MTTM Ordering" (MTTM is the
  precutter; was "Send Jobs to MTTM") has two tabs. "What to stock" (Matt
  2026-12-09: too much inventory, stock only what the schedule needs) reads
  the joblist's `trim-need` feed through `/api/trim-need`: every open job
  with a need date (install date if scheduled; else its place on the
  Prefinish Queue at the shop's real racking pace, about 16 jobs a week,
  never before its product arrives; else first product arrival; else the
  contract goal, which is rough and ignored once past) AND its own material-list footage (`lf`, the joblist's
  `jobs.material_lf` board lines). The screen must not depend on the lists
  this device has loaded: the first version did, a failed `/api/jobs` load
  left the device with its 50-job cache, and 134 of 137 jobs showed "no
  list". A saved list is only the fallback when the joblist has no footage.
  `mttmItem` turns a footage line into the MTTM item (`MTTM_ITEMS`: plain
  name first, e.g. "Oak 1x6", their code small; 1x4/1x6 casing and jamb
  stock are one item); 1x4 stops are the 1x4 board and colonial stops are
  `TRB3-4`, not the colonial casing; RBA White on basswood orders their
  white-painted `-BW-WP` item; stools, thresholds, jamb stock wider than
  1x6, knotty pine, other stops and hand-typed names with no code are left
  out. `MTTM-NAMES.md` in the repo root is the name-for-name table (Matt's
  "rosetta stone"): keep it and the code in step. Shown in
  linear feet of board stock (Matt 2026-12-09: "have all the columns just
  show linear feet"; boards only in the tap-through), three running columns
  ("Feet on jobs in next 2 / 4 / 6 weeks", each includes the one before), grouped by the four stains MTTM does for us (RBA White,
  Premium Teak, Fruitwood, Honey Maple; `MTTM_STAINS`), then bare wood; tap
  a row for the jobs behind it, each with an "already stocked" checkbox
  (Matt 2026-12-09). A tick is one job's share of one item; ticked feet come
  out of every number on the screen. Ticks are shared by all devices: blob
  store `mttm-stocked`, one blob per tick, `/api/mttm-stocked`
  (`mttm-stocked.mts`). Nothing clears a tick when a list changes; "Copy order list" copies the plan as text.
  "Count sheet (PDF)" (`countSheet`, Matt 2026-12-10, for the end-of-year
  order: "don't want to spend too much money right now") is a two-page
  letter sheet: each item's feet needed in the next 4 weeks (ticked-as-
  stocked feet already taken out), a blank box for what is on hand and one
  for the order, filled in by hand.
  The "Inventory" tab (Matt 2026-12-14: "whole point is to not order stuff
  we have in inventory") keeps stock per item and finish, shared by all
  devices in blob store `mttm-inventory` (`/api/mttm-inventory`,
  `mttm-inventory.mts`; one blob per count and per order, never reset it).
  On hand = the last count typed in + orders marked arrived since - trim
  jobs have used since. "Used" is the joblist feed's `used` list
  (`/api/trim-need?usedSince=<oldest count day>`): a job's footage comes off
  on the first of rack, PF room, prefinish done, green to go, completed.
  That automatic figure runs beside a manual one (Matt 2026-12-14: "the
  super automatic feature freaks me out... run that in parallel with a
  manual process... see how close they match"): a switch at the top,
  Manual counts (the default; on hand is the last count and nothing moves,
  arrived orders are not added) or Automatic, remembered per device
  (`localStorage.mttmInvAuto`). To order uses whichever is showing. Every
  recount stores what automatic said just before it (`autoWas` on the
  count), shown under the item and averaged in a "Recount check" line.
  Switch the default to Automatic only when Matt says they agree. To
  order = needed in the next 6 weeks - on hand - on order. An order is
  entered by uploading the order form purchasing (Nina) emails MTTM ("MTTM
  RBA Order form.xlsx": SKU Name, ..., Amt to Order in linear feet, Notes;
  `readXlsxGrid` + `mttmParseOrder`), by pasting rows or email text, or by
  picking items; a stain named in Notes sets the finish, and it is checked
  on screen before saving. "It arrived" moves an order into on hand. Not
  built: reading the order email by itself (the app has no mailbox access;
  same server-side email idea as package filing).
  MTTM takes about a month, so the next 2 weeks is a shelf check (orange; "next up on the
  prefinish queue", not a deadline: jobs installing soon are already racked
  or staged and left out, and On Rack is the "stock picked" signal, Matt
  2026-12-14)
  and weeks 3 to 6 are the plan (green). Not counted at all (Matt 2026-12-09): jobs on the rack, in the PF room,
  prefinish done, or green to go. A job still past its date gets its own
  fold-out line outside the columns (rare now that the queue sets dates). Jobs with no list get an orange fold-out bar saying why (not
  measured / measured, not written up / list on file but footage not
  linked); a job with no list anywhere has a "Start list" button that opens
  its installer package in the editor (`startFromPackage`, the same thing
  the Truck Report does). Nobody ticks "trim here" on the joblist (0 of 167). Not built:
  spare-piece levels, reading old "Materials Checklist" PDFs (3
  open jobs). Under it is a queue: To send, Sent (`mttmSentAt` on the saved job; saving
  or resubmitting the job clears it), and every other submitted job with
  "+ Add to send" (sets the job to MTTM and tells the joblist with a no-PDF
  push). "Email all" hands every To-send workbook to the share sheet, the
  same way Email works on a material list (fallback: download them and open
  a blank email), then offers to mark them sent. Sent from our own email by
  hand for now; Matt expects to automate it later.
  The status is sent with
  the joblist push as `precut` ("none" | "all" | "some") + `precutParts`;
  the joblist stores it in `jobs.trim_precut` / `trim_precut_parts` (its
  migration 0190) and shows a chip on the Prefinish Queue.
- Netlify site `rba-material-list` → https://rbamateriallist.com, deploys every
  push to `main`. The root `netlify.toml` sets `base = "pwa-app"` so Netlify
  reads `pwa-app/netlify.toml` (publish `.`, functions). **Keep it.** On
  2026-10-28 a site reconnect dropped the base dir, the build shipped zero
  functions, `/api/jobs` 404'd, and every iPad showed only its cached jobs. The
  app now shows an orange "Server unreachable" status in that case instead of
  "Connected"; check the deploy summary for "No functions deployed" if it
  ever shows up again.
- Repo: github.com/rba-lsr/material-list.

## Open reminders
- **Move package filing off Matt's Mac (asked 2026-11-19).** Packages reach
  the joblist through an Apple Mail rule on Matt's Mac, so nothing is filed
  while that Mac is asleep or Mail is closed, and Find Package can't see it.
  Goal: a server that receives anything sent from tech@northlandrba.com and
  files it instantly through the joblist's existing intake. The work is in
  rba-joblist; there is a matching idea card on the joblist in the Command
  Center. Raise this with Matt when working on imports or Find Package.
- **`/api/packages` has no login (2026-11-19).** Like the app's other
  endpoints, anyone with the address can search packages and get short-lived
  links to PDFs that hold customer addresses and phone numbers. Matt wants to
  build the lock-down on Monday 2026-11-23, when everyone is in, so he can
  tell the team the same day. Still to decide: team code or Microsoft sign-in.

## Run locally
`cd pwa-app && netlify dev` serves the page AND the functions (local blob
sandbox, starts empty). The static server in `.claude/launch.json` (port 3333)
serves the page only — expect the server-unreachable banner there.

## Team sync rules (Matt + Pete)

Automatic at session start: `.claude/hooks/session-sync.sh` checks GitHub when
a session opens here and pulls the other person's finished work when that is
safe. Its report is the first thing in the session. Tell me what it pulled
before doing anything else, and if it says STOP, stop and ask me. This replaces
step 1 and 2 of "Before making any changes" below; the rest still applies.

Where knowledge goes: facts about this app go in this file (or the notes it
points to), in the same commit as the change. Facts that apply to every app go
in `docs/canon/` or `docs/WORKING-TOGETHER.md` in rba-command-center. Nothing
that both Claudes need stays in one person's Claude memory.

We both push directly to main. Every push to main deploys live on
Netlify, and each deploy costs credits, so deploys are batched: commit
locally as each change is finished (commits are free), but do not push
until Matt or Pete says to ("ship it", "push", "deploy") or the work
session is wrapping up. One push per session is the goal. A finished
feature is not by itself a reason to push. The one exception is an
urgent fix for something broken on the live site: push that right away
and say so. If commits are waiting, end your reply by saying how many
are unpushed.

Before making any changes:
1. Run `git fetch` and `git status`.
2. If behind origin, show me what changed (`git log HEAD..@{u} --oneline`)
   and who pushed it, then `git pull` before doing anything else.
3. If there are uncommitted local changes AND new commits on GitHub,
   stop and ask me.

Before pushing:
1. Run `git fetch` again. If someone pushed while I was working, pull
   first and check the app still runs.
2. If the pull causes a merge conflict, stop and explain it in plain
   English before resolving anything.
3. Run the app locally and confirm it works.
4. If the change is docs-only (README, CLAUDE.md, comments), add
   [skip netlify] to the commit message so it doesn't trigger a deploy.

After pushing:
- Confirm the push succeeded. No summary needed unless I ask.
