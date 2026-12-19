# Clovert Dev Radar: UI restructure and logic upgrade

Status of the December 2026 brief ("UI Restructure and Logic Upgrade"). Written 2026-12-17.
Reference for structure and proportions: the *Software Modeling with UML* seminar site (Kissinger's Laboratory),
measured at 1366 px. Colours, tokens, gradients and icons are unchanged throughout.

Status on 2026-12-18: every item P-01 to P-19 is **Done**; only P-16 (commit) waits for you.

Status words: **Done** (built and checked), **Partial** (part built, the rest listed), **Needs approval**
(designed or investigated, waiting for a decision in §8), **⏸ Pending** (not started; on hold until approved).

## ⏸ Pending improvements (all on hold, 2026-12-18)

Every improvement that is still to be made, in one list. **Nothing here has been started.** Each waits for a
go-ahead; the detail is in the section named in *Source*.

| ID | Improvement | Source | Waiting on | Status |
|---|---|---|---|---|
| P-01 | Planner session tracking, nav chip ("Week 1 · Thu · 2 of 3 blocks · 1 h 30 left") and **Resume** | §3 2.11, §8 Q1 | Built 2026-12-18. Start / Pause / Continue timer on every planner block (stops on tick, on another block, or after 10 min idle at the last activity); time per block, day ("work started", intervals) and week; top-bar chip "Week 1 · Fri · 0 of 3 blocks · 4 h left today" with Resume (opens #/planner/today and starts the next block) or the running timer with Pause, from 1280 px. Stored in `progress/plan.json → sessions`. | **Done** |
| P-02 | Step timestamps on projects (`steps_log`), shown on the step and in the planner | §3 2.10, §8 Q2 | Built: the server stamps `steps_log` (local time to the minute) when a step is marked done and removes it when unmarked; shown on the step and, in the planner, on that day ("Step 3 of … at 10:20"). Steps done before this keep no time. | **Done** |
| P-03 | Questions: tags, search across experiments, links to gaps | §3 2.12, §8 Q3 | Built: search across every question, method, result and tag; tags on each question (chips, Enter to add); a tag filter; gaps can cite the experiment (`question`) that exposed them, shown on the gap and on the experiment, with "Log a gap from it". | **Done** |
| P-04 | AI-experiment `outcome` and `failure_types` fields, patterns by hallucination type | §3 2.13, §8 Q4 | Built: optional `outcome` (confirmed / partly / refuted) and `failure_types` (8 kinds, in schema/values.yaml); "What the records say" shows outcomes and failure patterns. | **Done** |
| P-05 | "New idea" form in the Idea bank (`origin: custom`), built-in vs custom | §3 2.17, §8 Q5 | Built: New idea form in the Idea bank (title, series, format, topic, level, hook, thumbnail words), saved to records/videos/ with `origin: custom`; Origin filter (Built-in / Your own) and a "Your own" count. | **Done** |
| P-06 | Confirm gap closing targets (7 days critical, 14 others) | §8 Q6 | Decided: 7 / 14 days kept, now a setting (`gap_target_days` in schema/values.yaml) read by the Gap register. | **Done** |
| P-07 | True `.xlsx` export (SheetJS, ~400 KB, lazy) or keep CSV | §8 Q7 | Decided: no SheetJS. "Excel" now writes a real .xlsx (lib/xlsx.js: bold frozen header, numbers as numbers, fitted columns) with no dependency; verified by opening it in Excel. Reviews and the Published archive offer it. | **Done** |
| P-08 | Saves keep record formatting and YAML comments | §2, §6, §7 #2 | Built: saves patch only the changed front-matter keys (scripts/lib/frontmatter.mjs), keep comments, inline comments and layout, and verify the result parses to the intended data (full rewrite only as a fallback). The three records reformatted earlier were restored to their committed formatting with their real changes kept. | **Done** |
| P-09 | Backup and restore ("Download my data" + restore) | §6, §7 #3 | Built: Review → Backup & restore (#/data). One zip with records, progress, radar inbox, Studio projects (images, kits, templates) and browser settings; restore shows "would change / new / same" first and writes only after confirming, only inside those folders. | **Done** |
| P-10 | Offline static build (service worker) | §6, §7 #7 | The service worker already existed (this item was mis-stated). Improved: precache.json lists every built file and the worker caches them on install, with a version per build; verified offline, including pages never visited. | **Done** |
| P-11 | Keyboard shortcuts for the planner and a `?` shortcut list | §6 | Built: ← → days, [ ] weeks, T today, 1 2 3 tick blocks, S start/pause, ? the list. | **Done** |
| P-12 | Three-step first-run guide | §6 | Built: a "Getting started" card on the Dashboard (start date, first tick, first assessment) that ticks itself off and hides when done or dismissed. | **Done** |
| P-13 | Empty-state pattern on every remaining empty view | §6 | Built: Production, Idea bank, Creators and Topics empty states now say what the view is, give the first action (or "show all"), and where the data lives; the others already did. | **Done** |
| P-14 | Compact menu for long count selectors below 400 px | §6 | Built: below 400 px a count selector with more than four options becomes a menu ("D1 · Frontend Foundations · 12"). | **Done** |
| P-15 | Update `docs/DESIGN_SYSTEM.md` to the new type tokens and components | §6, §7 #6 | Done: docs/DESIGN_SYSTEM.md has the type tokens, `Card`, `CountTabs`, the side panel, the top-bar chip and the new checks. | **Done** |
| P-16 | Commit this work (one commit, or one per page) | — | Decision | ⏸ Pending |
| P-17 | **Thumbnail Studio** (brief of 2026-12-18): brief → concepts → generate → edit → evaluate → export, project library | `docs/THUMBNAIL_STUDIO.md` | **Built 2026-12-18** without keys (local rendering, rule-based concepts, `studio/` storage). Still pending: ML features and an AI provider (approval, §10 and §14 there) | **Done** (core) · ⏸ extras |
| P-18 | Thumbnail Studio extras: MediaPipe, upscaling, fonts and editor (earlier); **templates, project file import (images included), undo history kept between sessions, and platform specs re-checked** (Instagram and Twitch now official, Facebook partly official, TikTok still unverified) on 2026-12-18. AI image generation stays out. | `docs/THUMBNAIL_STUDIO.md` | Built 2026-12-18 | **Done** |
| P-19 | Thumbnail Studio proposals S-1 to S-12 (frame grabber, series kits, attention heatmap, colour-vision previews, title pairing, smart reframe, versions, export packs + video link, command bar, batch, publish log, alt text) | `docs/THUMBNAIL_STUDIO.md` §15 | Approved and built 2026-12-18 | **Done** |

Checks run after the work: `npm test` 16/16, `npm run validate` 0 errors, `npm run build` OK,
`npm run audit:ui` 81/81 page-width checks (390, 768, 1440 px; axe WCAG 2.2 A/AA, overflow, console errors),
also 81/81 with `--dark` and with `--touch`.

---

## 1. What the site does, page by page

| Page | What it does |
|---|---|
| Dashboard | Command deck: topics on the radar scope, today's plan, progress, domain telemetry, pipeline, latest intelligence. |
| Weekly planner | The cycle plan day by day (from `docs/cycle-N-plan.md`); tick study, produce and deliverable blocks; streak; activity calendar; weekly review. |
| Why Clovert | The method (Understand, Challenge, Engineer), what is inside, the comparison, the loop, the roadmap, level unlocks. |
| Curriculum | Roadmap of 10 two-week cycles, the prerequisite map (hover a topic to see its chain), 8 domain cards, the level ladder; a page per domain. |
| Topic tracker | Every topic by cycle and domain, grid or board by status; a page per topic with exercise, readiness, resources, assessments, gaps. |
| Competency | Evidence matrix (topic × rubric item), level history per domain, the assessment log. |
| Resource library | 184 checked links with search and filters. |
| Creators | 21 educators and commentators with their links. |
| Projects / AI experiments | Experiment records with the six-stage loop (question, method, result, evidence, limitation, video) and, for projects, an 11-step plan. |
| Gap register | Gaps by type and severity; log, edit, close with evidence. |
| Intelligence feed | Items from official feeds (`npm run feeds`); keep (with one maturity label) or dismiss. |
| Update evaluations | Kept updates on the 8-step maturity ladder. |
| Idea bank | Video briefs: hook, shot list, thumbnail (live preview). |
| Production | Videos by pipeline stage. |
| Published archive | Release desk (publish now or schedule), release calendar, the record of published videos. |
| Monthly / Quarterly review | Facts from the records for the window, prompts, the review form, past reviews. |

Storage (unchanged in principle): records are Markdown files in `records/`, built into `app/public/data/records.json`
by `npm run data`. Under `npm run dev` the app writes records through `scripts/lib/records-api.mjs`; the static
build cannot write and offers a file to download or lines to paste instead. Planner progress is `progress/plan.json`.

## 2. What works and what did not (investigation)

| Item | Finding | Outcome |
|---|---|---|
| Boxes next to "Git and GitHub" / D1 rows | They are **level meters** (four stepped bars: filled = level reached through assessments, outlined = target), not checkboxes. They were never interactive. | Made clearly read-only: default cursor, no selection, and a tooltip that says what they show and that an assessment fills them. Topic cards no longer show them (difficulty instead, §3). |
| "Assignment" button on Competency | **There was no Assignment button**; the only action was "Log an assessment". Read as *log an assessment* + *see the assessment log*. | Header now has **Log an assessment** (opens the form) and **Assessment log · N** (scrolls to the log). Assessments are stored in `records/assessments/<topic>-l<level>-<date>.md`, and listed in the log and on the topic page. |
| "Assessments 0" counter | Wired correctly: it counts `records/assessments/`, which is empty. | Verified end to end: an assessment posted through the API moved the count 0 → 1 and appeared in the log; the test record was removed. Side effect to know: saving an assessment also rewrites the topic's file (adds it to `evidence`, raises the level if asked). |
| Gap counters (Conceptual … Production) all 0 | Wired correctly: each counts **open** gaps of that type in `records/gaps/`, which is empty. | Verified with two test gaps (one critical, backdated): counters, critical count, "past target" and the sidebar badge all updated; test gaps removed. |
| Updates counters (Announced, Experimental …) all 0 | Wired correctly: they count `records/radar/`, which fills only when a feed item is **kept**; none has been yet. **Missing:** no way to change an update's maturity after keeping it. | Added the change (detail panel → maturity, relevance) through a new dev-server route `PATCH /api/updates/<slug>` (tested). Verified live: keep → Experimental → moved to Stable → counters moved; test record removed. |
| Publish button | **Not dead.** It opens the release dialog, which writes `status: published`, `publish_date`, `link`, `visibility` and the readiness checks into the video's record; the video then appears in the Published archive. | Kept; it now applies the full Ready rule (§4) and lists unmet conditions. |
| New project persistence | Saved as `records/experiments/<slug>.md` (dev server). Listed on the page; status and all six loop stages (including the question) editable afterwards. Not saved in the static build. **Missing:** export, and where it is stored. | Added **Export: PDF, CSV, Markdown, Text** per project, and "Saved in <file>" in its header. |
| Weekly feed-time chart ("Sunday cap 45 min") | There was **no feed-time chart**: "≤ 45 min" was a guideline panel, and the only chart counts fetched feed items (real data). Nothing logged time. | Added **Log feed time** (minutes per day, saved to `progress/plan.json` → `feed_minutes`), a weekly total against the 45-minute budget, and the last six weeks from logged minutes only. |
| Ideas "13" and "10 public" | No built-in/custom distinction exists: all 13 are files in `records/videos/`, added together; there is no in-app "new idea" form. The other 3 are the **private practice videos #1–#3** (recorded and watched back for gaps, never published). | Header shows Public / Private practice; a note defines both; a Visibility filter. "Custom ideas" is an open question (§8). |
| Ready rule | Only half there: publishing a public video required the five checks (or investigation framing); the topic's level was shown but **not required**. No way to move a video between stages except editing the file. | Rule implemented in one place and enforced in the app, on the dev server and in the validator (§4). Production now moves videos between stages. |
| Steps done | Counted plan steps marked done (`steps_done` in the record). Unexplained in the UI. | Explained in a tooltip, a helper line under the step tracker, and §4. |
| Saving from the app reformats records | Any save rewrites the record's frontmatter through `gray-matter` / `js-yaml`: long strings fold, inline lists become block lists, **comments are dropped** (seen on `records/experiments/flagship-ai-dashboard.md`, saved during the screen recording). Values are unchanged. | Not changed yet: see §7. |

## 3. Every upgrade in the brief, with status

### Global
| # | Upgrade | Status | Notes |
|---|---|---|---|
| 1.1 | One fluid type scale | **Done** | Tokens in `app/src/index.css` (`text-hero`, `text-page`, `text-section`, `text-card`, `text-lead`, `text-body`, `text-small`, `text-caption`, `text-stat`, `text-stat-lg`). Page title 26–34 px, section 20–25 px, card 18 px, body 15.5 px. No one-off heading sizes remain in the pages. |
| 1.1 | Why hero no longer breaks words; oversized numbers | **Done** | Hero on `text-hero` (32–48 px); "An academy you can audit" numbers and the Dashboard heading and figures on the stat scale. |
| 1.1 | Empty right side of text blocks | **Done** | `.measure` (68ch) for running text, plus real side columns where space was empty (Projects, AI experiments, Intelligence feed). |
| 1.2 | Badges, pills, labels never wrap | **Done** | Chips, segmented controls, stat labels and card eyebrows are `nowrap`; long sets scroll sideways in one row. The planner's "Week 2" card label no longer drops a line. |
| 1.3 | Sidebar | **Done** | 272 px, 15 px labels, ~38 px rows, group spacing, a clear active row (tint + yellow bar). Breadcrumb in the top bar never wraps. |
| 1.4 | Cards: title, one line, ≤ 2 tags; detail on click | **Done** | Shared `components/Card.jsx` and a side panel (`Modal side`). Applied to planner days, curriculum weeks, level ladder, topics, resources, creators, ideas (lighter), production, updates. Dashboard and Domains cards kept as they were. |
| 1.4 | L1, L2 … spelled out | **Done** | In the level detail view, resource details ("Level 2 · Practical") and tooltips. |
| 1.5 | Animated radar logo on every page header (not the Dashboard) | **Done** | Shared `components/RadarMark.jsx` inside `PageHeader`; on Competency it sits on the blue band. Hidden below 640 px (the small mark stays by the eyebrow). |
| 1.6 | Intelligence feed layout and meta row | **Done** | Main column plus a sticky side column (feed time, routine, manual checks, sources); meta row "Source · 7 d ago" on the left, labels on the right. |
| 1.7 | Top bar solid; week chip never wraps (from a screenshot, 2026-12-18) | **Done** | The bar was 95 % opaque, so page text showed through it while scrolling; now fully opaque in the same colours (light `#F9FAFB`, dark `rgb(6 13 41)`, class `.topbar`). "WK 1/20" is `nowrap`. Studio library cards: no repeated title, meta line wraps only between items. |

### Pages
| # | Page | Status | Notes |
|---|---|---|---|
| 2.1 | Dashboard | **Done** | Only the heading and big numbers changed. |
| 2.2 | Weekly planner | **Done** | Radar; 7 compact day cards (day, date, summary, status); detail panel with the blocks and "Mark the whole day done"; past days dimmed and marked Done / Partly done / Missed. |
| 2.3 | Why Clovert | **Done** | Sizes reduced; content unchanged. |
| 2.4 | Curriculum | **Done** | Week cards → Card + detail; mapping hover untouched; stage labels never wrap; level ladder shortened with detail view. |
| 2.5 | Topic tracker | **Done** | Cycle and domain filters as compact count selectors; cards = title, cycle, difficulty; difficulty defined (Easy / Moderate / Hard from the topic's stage) with a legend; level-meter finding above. |
| 2.6 | Competency | **Done** | Two header actions; counter verified. |
| 2.7 | Assessment log | **Done** | Empty state with a call to action and where records go; verified that logged assessments appear and feed the counts. |
| 2.8 | Resource library | **Done** | One toolbar (search kept as it was, kind and role selectors, topic, official only, "Showing N of 184", clear filters); two-column cards; detail panel. |
| 2.9 | Creators | **Done** | Real avatars (§5), platform badge kept, every link kept on the card and in the detail panel. |
| 2.10 | Projects | **Done** (timestamps **need approval**) | Steps done explained; exports; layout uses the full width; Mark done documented (§4). |
| 2.11 | Planner tracking and nav indicator | **Done** (P-01) | Block timers, time per day and week, top-bar chip with Resume. |
| 2.12 | Questions ("What do you want to know?") | **Done** (P-03) | Questions already link to topics and feed the AI-experiment insights (§2.13). Tags, search and linking to gaps proposed in §8. |
| 2.13 | AI experiments | **Done** (more fields **need approval**) | Insights panel computed in the browser: loop stages filled, most-trained topics, outcomes. Hallucination type needs a new field (§8). |
| 2.14 | Gap register | **Done** | Radar; counters verified; ageing bar with a closing target (critical 7 days, others 14) and "past target" count. |
| 2.15 | Intelligence feed | **Done** | Radar, layout, meta row, real feed-time logging. |
| 2.16 | Update evaluations | **Done** | Radar; where the data comes from; change maturity in the detail panel. |
| 2.17 | Idea bank | **Done** (custom ideas **need approval**) | Public/private defined; filters as count selectors (series, visibility, format); lighter cards. |
| 2.18 | Production + Publish + archive | **Done** | Pipeline explained per stage; move between stages; Ready rule enforced and unmet conditions shown; Publish defined; archive with CSV export. |
| 2.19 | Monthly review | **Done** | Export PDF (file name you choose), CSV, Excel (CSV that Excel opens); "Save in the app" kept; past reviews export too. |
| 2.20 | Quarterly review | **Done** | Radar; facts for the window from the records: assessments, gaps opened, gaps closed, gaps open now. |

## 4. How the rules work

**Steps done (Projects).** A project's plan is the `| n | Action | Week | Done when |` table in its record.
*Steps done* = the steps marked done ÷ all steps in the plan. It is the `steps_done` list in the record.

**Mark done.** On a step, *Mark done* adds its number to `steps_done` (sorted) through
`PATCH /api/experiments/<slug>`; *Mark not done* removes it. That moves the ring, the header's Steps done and the
Dashboard's flagship tracker. Use it once the step's "done when" is true. It does **not** record a time or tick a
planner block: both proposed in §8.

**Difficulty (topics).** From the topic's existing `stage`: beginner = **Easy** (quick to pick up), intermediate =
**Moderate** (needs practice), advanced = **Hard** (tough but worth it). Three bars and the word, everywhere.

**Gap ageing.** From `date_opened`: target 7 days for a critical gap (it blocks publishing), 14 days (one cycle) for
others. Open gaps show age, target date and days left; past the target they turn red and count as "Past target".
Closed gaps show how long they took. Computed, not stored.

**The Ready rule (videos).** `app/src/lib/ready.js`, mirrored in `scripts/lib/records-api.mjs` and `scripts/validate.mjs`.
A video is **Ready** when (1) its topic's `level_current` ≥ the video's `level_required`, (2) all five readiness
checks pass (explain the problem, explain the concepts, demonstrate, verify, name the limitations), and (3) no open
critical gap blocks its topic or the video. Exception (ARCHITECTURE §2.2, TP-04): a video framed as an
*investigation* may go out before the level is reached and may skip "verify"; it still needs the other four checks.
Enforced when a public video moves to Ready or is published; private videos are exempt. Production shows each
condition with ✓, ! or "waived", and links to log an assessment or open the gaps.

**Pipeline.** Each stage is the video's `status` in `records/videos/<slug>.md`:

| Stage | What you do | Stored |
|---|---|---|
| Idea | Topic, hook, series, thumbnail idea (Idea bank brief) | `status: idea` + brief fields |
| Script | Outline or script; for a Short, the 3-second hook and beats | `status: scripting` |
| Record | Screen and voice, following the shot list | `status: recording` |
| Edit | Cut, captions, thumbnail; work through the readiness checks | `status: editing`, `readiness_checks` |
| Ready | Every condition of the Ready rule is met | `status: ready` (refused until it is) |
| Published | Publish with date and link | `status: published`, `publish_date`, `link` |

Move a video in Production → open it → *Move to …* / *Back to …*.

**Publish.** Opens the release dialog: *Publish now* (date, link, visibility, checks) or *Schedule* (date and time).
Publishing writes `status: published`, `publish_date`, `link` and the checks, clears any schedule, and the video
appears in the Published archive. It is refused while the Ready rule is unmet (public) or a critical gap is open.

**Published archive.** The record of everything published, newest first: date, title (linked), series, format,
topic. **Export CSV** gives date, title, link, series, format, visibility, topic and record path.

## 5. Data model: what is stored, where, how it is exported

| Data | Where | Written by | Export |
|---|---|---|---|
| Topics, domains, resources, creators, videos, experiments, gaps, assessments, reviews, Radar updates | `records/<type>/*.md` (frontmatter) | Dev server API, or by hand | Projects: PDF/CSV/MD/TXT; reviews: PDF/CSV/Excel; archive: CSV |
| Planner start date and ticks | `progress/plan.json` → `start_date`, `ticks` | Planner (dev server), browser copy kept | — |
| **New:** feed minutes | `progress/plan.json` → `feed_minutes` `{ "YYYY-MM-DD": minutes }` | Intelligence feed → Log time | — |
| Feed inbox | `radar/inbox.json` | `npm run feeds`, triage | — |
| **New:** creator avatars | `app/public/creators/<slug>.jpg` + `index.json` (slug → file, source) | `npm run avatars` (once; unavatar.io: YouTube channel avatar, else the GitHub profile the site links to; 160×160 JPEG) | — |
| Site icons | `app/public/icons/` | `npm run icons` | — |

New dev-server route: `PATCH /api/updates/<slug>` (maturity, relevance, content opportunity, experiment).
`PUT /api/progress` accepts `feed_minutes` and keeps the stored value when a client sends only ticks (tested).
PDF exports use the browser's print dialog with a plain black-on-white report and your file name as the title;
CSV files are UTF-8 with a BOM so Excel opens them correctly. No new npm dependencies.

## 6. Further improvements (not in the brief)

- **Records keep their formatting.** Saves rewrite YAML and drop comments (§2). Patch only the changed keys in the
  existing text, or use `yaml`'s document API, which preserves comments.
- **Backup and restore.** One "Download my data" (records + `progress/plan.json` as a zip or JSON) and a restore.
  Today only git keeps history, and browser-only progress can be lost.
- **Offline.** The data and fonts are local; a service worker would make the static build open offline.
- **Keyboard.** Cards, panels and selectors are keyboard-operable and pass axe; add shortcuts for the planner
  (next/previous day, tick a block) and `?` for a shortcut list.
- **Onboarding.** A three-step first-run guide (set the start date, tick today, log the first assessment); the Why
  page partly does this.
- **Empty states.** Done for Assessments, Updates, Gaps; repeat the pattern (what it is, the first action, where the
  data goes) on every remaining empty view.
- **Mobile.** Checked at 390 and 768 px; long count selectors scroll sideways: consider a compact menu below 400 px.
- **Performance.** Lists of 89–184 items use `content-visibility`; avatars are 4–10 KB each.
- **Docs.** `docs/DESIGN_SYSTEM.md` still lists the old type sizes; update it to the new tokens once approved.

## 7. Recommended next steps, in priority order

1. Decide the open questions in §8 (planner tracking first: it changes the nav bar every day).
2. Keep records' formatting and comments on save (§6), before more saving features land.
3. Backup and restore of user data.
4. Planner tracking (§8, Q1) and step timestamps (Q2).
5. Questions as a searchable, tagged set linked to gaps (Q3); AI-experiment outcome fields (Q4).
6. Update `docs/DESIGN_SYSTEM.md` to the new type scale and components.
7. Service worker for offline use of the static build.

## 8. Open questions

1. **Planner tracking and the nav indicator (2.11).** Proposal: replace "WK 1/20" with a compact chip
   *"Week 1 · Thu · 2 of 3 blocks · 1 h 30 left today"* and a **Resume** button that opens today's day panel.
   Track sessions as `progress/plan.json → sessions: [{ day, block, start, end }]` (start when you open a block,
   pause on inactivity, end on tick), giving time spent, active intervals, "work started" and completion per day
   and week. Build it?
2. **Step timestamps (2.10).** Store when each step was marked done (`steps_log: { "3": "2026-12-18T10:20" }` in the
   project record) and show it on the step and on that day in the planner? This adds a field to experiment records.
3. **Questions (2.12).** Use saved questions through tags, a search across all experiments' questions, and links to
   gaps (a gap can cite the question that exposed it). Analytics computed in the browser from the records (no
   backend), as agreed on 2026-12-17. Go ahead?
4. **AI-experiment insights (2.13).** Patterns by hallucination type need two new optional fields on experiments:
   `outcome` (confirmed / partly / refuted) and `failure_types` (e.g. invented API, wrong spec, inaccessible
   markup, outdated syntax). Add them?
5. **Custom ideas (2.17).** Add a "New idea" form in the Idea bank that writes `records/videos/<slug>.md` and marks
   it `origin: custom`, so the bank can show built-in vs custom?
6. **Gap targets.** Are 7 days (critical) and 14 days (others) the right closing targets?
7. **Excel.** "Excel" exports a CSV that Excel opens. A true `.xlsx` needs a library (SheetJS, about 400 KB, loaded
   only when exporting). Keep CSV?
