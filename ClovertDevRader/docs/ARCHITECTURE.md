---
title: CLOVERT REAVES — System Architecture
version: 1.0 (approved by owner 2026-12-10)
date: 2026-12-10
sources: SRS v1.0 (8 Dec 2026), Master Blueprint Task Brief (35 pp)
status: APPROVED 2026-12-10. Changes after this go through a new version and owner agreement.
---

# CLOVERT REAVES — System Architecture

> **Understand the technology. Challenge the output. Engineer the experience.**
> Channel: **CLOVERT REAVES** · Identity: **The AI-Empowered Frontend Engineer** · Workspace: **Clovert Dev Radar**

This document is the agreed starting point for building the system. It is a **design for the solution**, covering SRS deliverables 1, 3, 7 and 10 at the structural level. It is not yet the curriculum content.

**Decisions already agreed (10 Dec 2026)**

| # | Decision |
|---|---|
| D1 | Records are **Markdown files with YAML frontmatter** in a git repo. They are the single source of truth and open directly in Obsidian. |
| D2 | The **React + Tailwind CSS** dashboard is a read-mostly view over those files. Studying never waits for it. |
| D3 | Industry news comes from **RSS/Atom feeds of official sources**. A Node script fetches them ahead of time (not in the browser). Each item gets a maturity label by hand before it becomes a record. |
| D4 | Flagship dashboard: **plain HTML/CSS/JS first** (cycle 1). The React + Tailwind port comes later as its own piece of content. |
| D5 | Lists that are fixed by the brief (16 areas, 18 sources, 11 steps, 12 deliverables) are taken **verbatim** from the brief. |

---

## 1. Reconciliation: Brief vs SRS

The brief was checked against the SRS. Everything the SRS referred to is now accounted for.

| Item | Brief | SRS | Resolution |
|---|---|---|---|
| 16 monitoring areas | Listed (§5, Domain 8) | Referenced only (CU-16) | Use brief list (§5.3 below) |
| 18 Radar sources | Listed with URLs (§8) | Referenced only (IR-03) | Use brief list; feeds verified (§6.2) |
| 11 flagship steps | Listed (§11) | Referenced only (FP-03) | Use brief list (§8) |
| 12 deliverables | Listed (§18) | Referenced only (Acceptance 1) | Mapped in §10 |
| Private phase | "Three private **videos**" | PV-01 says "exercises"; Acceptance 11 says "videos" | **Videos.** The brief is authoritative. |
| Traceability | — | Cites "CU-01 to CU-17" | Only CU-01 to CU-16 exist. Treat as a typo. |
| Cycle wording | Part 2: 8 stages. Part 18 adds **VERIFY** | 8 stages | **Assess Understanding = Verify.** One cycle, no extra stage. |
| Maturity labels | "Available behind a flag", "Available in a stable release" | Shortened forms | Store short codes and display the full brief wording (§4.3) |
| Accuracy rules | 17 rules | AC-01…10 + CO-01…03 | All 17 enforced via data rules (§4.4) |

**Conclusion:** the SRS is consistent with the brief, apart from the four minor wording issues above. No requirement is missing.

---

## 2. System overview

```
                 ┌─────────────── Clovert Dev Radar (industry intelligence) ───────────────┐
                 │ 18 official sources → RSS inbox → triage (category A–J + maturity label)│
                 └───────────────┬─────────────────────────────────────────────────────────┘
                                 │ feeds Study & Investigate (CY-05)
                                 ▼
 ┌────────┐   ┌─────────────┐   ┌───────────────┐   ┌───────────────────┐   ┌──────────────────┐
 │ STUDY  │ → │ INVESTIGATE │ → │ BUILD &       │ → │ ASSESS / VERIFY   │ → │ PRODUCE &        │
 │        │   │             │   │ EXPERIMENT    │   │ (evidence rubric) │   │ PUBLISH          │
 └────────┘   └─────────────┘   └───────────────┘   └─────────┬─────────┘   └────────┬─────────┘
      ▲                                                       │ level unlocks         │
      │                                                       ▼ content type          ▼
 ┌────┴───────────────┐      ┌──────────────────────┐   ┌──────────────────────────────────┐
 │ REFINE & ADVANCE   │  ←   │ REVIEW & IDENTIFY    │ ← │ Video record: published / private │
 │ (next level target)│      │ GAPS (6 types)       │   └──────────────────────────────────┘
 └────────────────────┘      └──────────────────────┘
```

### 2.1 The three axes every piece of work sits on

| Axis | Values | Purpose |
|---|---|---|
| **Domain** (where) | D1 Frontend Foundations · D2 UI/UX & Visual Design · D3 Modern Frontend Engineering · D4 Engineering Quality · D5 AI Assisted Development · D6 Architecture & Product Thinking · D7 Technical Communication & Content Production · D8 Industry Intelligence | Organises the curriculum |
| **Level** (how deep) | L1 Awareness · L2 Practical · L3 Engineering · L4 Advanced | Granted only by evidence. Decides what you may publish. |
| **Status** (where in the pipeline) | Not started → Studying → Investigating → Practising → Testing → Ready to teach → Producing → Published → Reviewing → Needs refinement | Tracks progress |

### 2.2 Level → publishing unlock (CY-06, KA-10, BR-03)

| Level | You can show it by… | Content it unlocks | Required framing |
|---|---|---|---|
| L1 Awareness | Defining it, explaining its purpose and the problem it solves, spotting it in real UIs | Introductions, discoveries, learning experiments | "I'm investigating…" (learning in public) |
| L2 Practical | Building it independently, explaining the steps, naming common mistakes and basic limits | Tutorials, demos, interface recreations | "How to…" / demonstration |
| L3 Engineering | Comparing alternatives, discussing trade-offs, debugging, testing accessibility, responsiveness and performance, citing evidence | Breakdowns, comparisons, AI-code evaluations, case studies | Technical analysis |
| L4 Advanced | Analysing browser or framework behaviour and specs, defending design with evidence, evaluating emerging tech | Investigations, original experiments, architecture analysis | Advanced / research |

**Rubric rule:** each level claim needs ≥ 1 evidence item from: *explained without a script · implemented independently · modified an example · debugged · compared alternatives · explained trade-offs · verified result · recognised limitations*. Confidence alone never counts, and neither does a score (KA-08, KA-09).

**Universal readiness gate (TP-03)** before technical publication: ☐ explain the problem ☐ explain the concepts accurately ☐ demonstrate it ☐ verify the result ☐ name the limitations. Learning-in-public videos skip the "verify" box only if the video is framed as an investigation.

---

## 3. Repository layout

```
ClovertDevAcademy/
├─ docs/                     ARCHITECTURE.md, decisions (ADRs), SRS + brief
├─ records/                  ← SOURCE OF TRUTH (Obsidian vault root)
│  ├─ domains/               D1…D8 overview notes
│  ├─ topics/                one file per topic           (TP-01)
│  ├─ assessments/           competency evidence          (KA)
│  ├─ resources/             one file per resource        (RL-06)
│  ├─ creators/              one file per creator         (CD-04)
│  ├─ radar/                 triaged industry updates     (IR)
│  ├─ experiments/           projects + AI experiments
│  ├─ videos/                ideas → production → archive (CS-06)
│  ├─ gaps/                  gap register                 (KG-03)
│  ├─ reviews/               weekly / monthly / quarterly (SC-04)
│  └─ _templates/            one template per record type (WS-03)
├─ radar/
│  ├─ sources.yaml           registry of official sources + feed URLs + category
│  └─ inbox.json             generated: untriaged feed items
├─ schema/                   controlled values + per-record schemas (validation)
├─ scripts/
│  ├─ fetch-feeds.mjs        RSS/Atom → inbox.json (dedupe, keep 60 days)
│  ├─ triage.mjs             inbox item → records/radar/*.md (asks category + maturity)
│  └─ validate.mjs           checks every record against schema/ (data rules §4.4)
├─ app/                      Vite + React + Tailwind dashboard (reads records/ at build)
└─ projects/
   └─ flagship-dashboard/    plain HTML/CSS/JS (cycle 1), React port later
```

File names use kebab-case slugs (`visual-hierarchy.md`). Records link to each other with Obsidian `[[wikilinks]]` **and** a slug in frontmatter, so the React app can resolve links without parsing the body.

---

## 4. Information model

### 4.1 Record types and required fields

| Record | Folder | Frontmatter fields (minimum) | SRS |
|---|---|---|---|
| **Topic** | topics/ | `name, domain, stage (beginner\|intermediate\|advanced), cycle (planned cycle), sequence (order within the cycle), prerequisites[], level_current, level_target, resources[], concepts[], exercise, experiment, evidence[], video_ideas[], readiness{problem,concepts,demo,verified,limits}, gaps[], next_action, status` (15 fields + stage, cycle) | TP-01 |
| **Assessment** | assessments/ | `topic, level_claimed, evidence[{rubric_item, proof_link, note}], assessor_note, date` | KA, §5.2 |
| **Resource** | resources/ | `name, url, kind (docs\|course\|book\|article\|reference\|tool\|video), subject, level, cost, why, official, study_what, has_exercises, verified` (9 fields + verification) | RL-06 |
| **Creator** | creators/ | `name, expertise, learn_what, best_material, link, level, follow_frequency, role(primary\|commentator)` | CD-04, CD-06 |
| **Industry update** | radar/ | `title, source_url, category, date, maturity, relevance, experiment, content_opportunity` | IR, §5.2 |
| **Experiment** | experiments/ | `question, method, result, evidence, limitation, video_idea, kind(project\|ai-experiment), topic, update` | §5.2 |
| **Gap** | gaps/ | `missing, why_it_matters, resource, corrective_exercise, closing_evidence, blocks_publishing, next_level, type, severity, source(topic\|video), status(open\|closed)` | KG-03 |
| **Video** | videos/ | `title, series, topic, level_required, readiness_checks, status, format, script, recording, editing, thumbnail, publish_date, link, visibility(private\|public)` | §5.2 |
| **Review** | reviews/ | `period(weekly\|monthly\|quarterly\|content), date, wins, gaps_found[], level_changes[], metrics, next_actions[]` | SC-04 |
| **Domain** | domains/ | `code, name, subdomains[], topics[] (learning order), prerequisites[], duration, competencies[], assessment_criteria[], exercises[], projects[], video_ideas[], gaps_to_watch[], official_docs[], books[], courses[], creators[], publish_qualification{L1..L4}` (all 17 CU-02 elements) | CU-02 |

Video ideas, production items and the published archive are **one record type moving through statuses**, not three separate lists (CS-06). This removes duplicate data.

### 4.2 Link rules (traceability, SRS §3)

- **Topic** → resources, exercises/experiments, level (via latest assessment), videos, gaps, status.
- **Industry update** → source URL, category, date, maturity, relevance, experiment, content opportunity.
- **Gap** → the topic *or* video that exposed it. A gap can only be `closed` once `closing_evidence` is filled in (KG-05).
- **Video** → topic, plus the level that topic held when the video was published, so the progression stays visible (CY-04).

### 4.3 Controlled values (`schema/values.yaml`)

| Field | Values |
|---|---|
| level | `1 Awareness · 2 Practical · 3 Engineering · 4 Advanced` |
| status | `not-started · studying · investigating · practising · testing · ready-to-teach · producing · published · reviewing · needs-refinement` |
| maturity | `announced · experimental · proposed · in-development · behind-flag` ("Available behind a flag") `· stable` ("Available in a stable release") `· production-ready · widely-supported` |
| gap type | `conceptual · implementation · engineering · verification · communication · production` |
| gap severity | `critical` (blocks publishing of that topic only, BR-04) `· improvement` |
| cost | `free · paid · freemium` |
| verified | `YYYY-MM-DD` or `unverified` |
| series | `CSS LAB · AI TO REALITY · UI RECONSTRUCTION · FRONTEND ENGINEERING · DESIGN EVOLUTION · DEVELOPER INSIGHTS` |
| radar category | `A Browser & web platform · B CSS · C JavaScript · D Frameworks · E Tooling · F Design · G Accessibility · H Performance & security · I AI development · J Industry & ecosystem` |
| creator role | `primary · commentator` |

### 4.4 Data rules enforced by `validate.mjs`

| Rule | Enforces |
|---|---|
| A level claim with zero evidence items fails validation | BR-02, KA-08 |
| A topic cannot be `published` unless all readiness boxes are ticked or the video is framed as learning in public | TP-03, TP-04, BR-03 |
| An open `critical` gap blocks `published` on its linked topic only | BR-04 |
| An update without exactly one maturity label and a source URL is rejected | IR-04, BR-05 |
| A resource without `verified` is rejected; unverified ones show a badge | RL-08, AC-04 |
| A resource whose cost is `paid` must say why it adds value | CO-03 |
| Any name matching `/\bclover\b/i` without the T is flagged | BR-08 |
| A gap moved to `closed` without `closing_evidence` is rejected | KG-05 |

The validator warns rather than blocks while you're typing in Obsidian. It **fails** on build, so the dashboard never shows invalid data.

---

## 5. Curriculum structure (deliverable 2, structure only)

### 5.1 Per-domain template (CU-02, all 17 elements)

Every `domains/Dn.md` contains: subdomains · topics in learning order · beginner / intermediate / advanced split · prerequisites · resources (1 primary + ≤ 2 supplementary per subject) · official docs · books · video courses · educators · exercises · project ideas · assessment criteria · expected competencies · potential videos · suggested duration · gaps to watch · publish qualification per level.

### 5.2 Domain priority (PL-05)

| Priority | Domains | Why |
|---|---|---|
| **Now** (cycle 1–2) | D2 UI/UX & Visual Design, D1 Frontend Foundations (CSS layout) | They drive the flagship and feed the 40% CSS + 25% UI share |
| **Alongside, lightly** | D7 Technical Communication | Needed for the three private videos |
| **Next** (weeks 3–6) | D4 Engineering Quality, D1 JavaScript/DOM | Weeks 3–4 of the 30-day plan |
| **After fundamentals** | D3 Modern Frontend Engineering (React → TypeScript → Tailwind → Next.js, **one at a time**, BR-09), D5 AI Assisted Development | The React port of the flagship |
| **Continuous, small** | D8 Industry Intelligence | Weekly Radar routine only |
| **Later** | D6 Architecture & Product Thinking | Grows out of D3/D4 practice |

### 5.3 The 16 Domain 8 monitoring areas (from the brief) → Radar categories

| # | Area | Cat. | # | Area | Cat. |
|---|---|---|---|---|---|
| 1 | Web platform & browser developments | A | 9 | Web performance | H |
| 2 | CSS developments | B | 10 | Web security | H |
| 3 | JavaScript & ECMAScript developments | C | 11 | AI assisted development | I |
| 4 | Frontend frameworks | D | 12 | Coding agents & developer tools | I / E |
| 5 | TypeScript | E | 13 | Open source projects | J |
| 6 | Development tools & build systems | E | 14 | Developer ecosystem changes | J |
| 7 | UI/UX & design systems | F | 15 | Industry research & surveys | J |
| 8 | Accessibility & web standards | G | 16 | Significant conferences & discussions | J |

---

## 6. Clovert Dev Radar (deliverable 6, architecture)

### 6.1 Pipeline

```
sources.yaml ──► fetch-feeds.mjs ──► radar/inbox.json ──► triage (you, ~20 min/week)
  (18 + extras)   (Node, run locally      (untriaged,        │  keep? → category A–J
                   once a week; a GitHub   deduped by URL)    │         maturity label
                   Action can come later)                     │         relevance 1–3
                                                              ▼         experiment / content idea
                                                  records/radar/<slug>.md ──► Topic / Experiment / Video
```

- **Why not fetch in the browser:** most feeds block browser requests from other sites (CORS). Fetching ahead of time also means the dashboard loads one small JSON file, which suits low bandwidth (CO-04).
- **Nothing is auto-published from feeds.** An update becomes content only after triage gives it a maturity label (BR-05, IR-05).

### 6.2 Source registry: the 18 brief sources (feeds checked 2026-12-10)

| # | Source (brief) | Cat. | Machine feed | Feed status |
|---|---|---|---|---|
| 1 | MDN | A/B/C | `https://developer.mozilla.org/en-US/blog/rss.xml` (MDN Blog) | Verified 2026-12-10 |
| 2 | Chrome for Developers blog | A | `https://developer.chrome.com/static/blog/feed.xml` | Verified 2026-12-10 |
| 3 | web.dev blog | A/H | `https://web.dev/static/blog/feed.xml` | Verified 2026-12-10 |
| 4 | WebKit blog | A | `https://webkit.org/feed/` | Verified 2026-12-10 |
| 5 | CSS Working Group drafts | B | none (drafts site has no feed) | **Manual**, monthly check |
| 6 | TC39 proposals | C | `https://github.com/tc39/proposals/commits/main.atom` | Verified 2026-12-10 |
| 7 | React blog | D | `https://react.dev/rss.xml` | Verified 2026-12-10 |
| 8 | TypeScript blog | E | `https://devblogs.microsoft.com/typescript/feed/` | Verified 2026-12-10 |
| 9 | Vite blog | E | `https://vite.dev/blog.rss` | Verified 2026-12-10 |
| 10 | Tailwind CSS blog | D/B | `https://tailwindcss.com/feeds/feed.xml` | Verified 2026-12-10 |
| 11 | W3C WAI news | G | `https://www.w3.org/WAI/feed.xml` | Verified 2026-12-10 |
| 12 | Frontend Focus (newsletter) | A/B/G | `https://frontendfoc.us/rss` | Verified 2026-12-10 |
| 13 | JavaScript Weekly (newsletter) | C/D | `https://javascriptweekly.com/rss` | Verified 2026-12-10 |
| 14 | CSS Weekly (newsletter) | B | `https://css-weekly.com/feed/` | Verified 2026-12-10 |
| 15 | This Week in React (newsletter) | D | `https://thisweekinreact.com/newsletter/rss.xml` | Verified 2026-12-10 |
| 16 | GitHub Trending | J | none | **Manual**, weekly glance |
| 17 | State of JS | J | none (annual survey) | **Manual**, on release |
| 18 | State of CSS | J | none (annual survey) | **Manual**, on release |

**Approved extras** (official, feeds verified 2026-12-10; included by owner decision O2, 2026-12-10):
Mozilla Hacks `https://hacks.mozilla.org/feed/` (A, Firefox side) · Node.js blog `https://nodejs.org/en/feed/blog.xml` (C/E) · Next.js blog `https://nextjs.org/feed.xml` (D) · GitHub Changelog `https://github.blog/changelog/feed/` (E/I) · W3C news `https://www.w3.org/blog/news/feed/` (G/A).
Categories **F Design** and **I AI development** have no official feed in the brief. Their sources (e.g. Anthropic/OpenAI changelogs, Figma, Nielsen Norman Group) are chosen and verified in the Radar deliverable, not invented here.

Per category, the full Radar deliverable will add (IR-02): secondary sources · newsletters · creators · frequency · how to verify claims · importance test · update → experiment/content path.

### 6.3 Weekly routine (IR-06, ≤ 45 min, Sunday "reflect & plan" slot)

1. Run `fetch-feeds` (or let the weekly Action do it), then open the Radar inbox. Expect it to be pre-filtered by category.
2. Skim titles only. Keep at most 5 items using the **importance test**: *Does it change how I build something in my current domains? Is it stable or close to stable? Would my audience act on it this year?* Two "yes" answers → keep.
3. For each kept item: open the original source and set its maturity label. If it's experimental or proposed, say so (IR-05, AC-06).
4. Link it to a topic, OR create an experiment, OR add a DEVELOPER INSIGHTS video idea.
5. Archive the rest without guilt. Volume is not the goal (IR-07).

---

## 7. Dashboard app (deliverable 10, custom-dashboard part)

### 7.1 Stack

| Layer | Choice | Reason |
|---|---|---|
| Build | **Vite** | Fast, static output, can be hosted on GitHub Pages for free |
| UI | **React** | Your stated choice. It's also Domain 3 practice material. |
| Styling | **Tailwind CSS** with brand tokens: `navy #1E3A8A`, `electric #FBBF24`, `paper #F9FAFB` | Your stated choice. Keeps the palette unchanged (ID-05). |
| Data | Build step parses `records/**/*.md` (frontmatter) → `records.json` | No backend. Works offline after first load. |
| Language | JavaScript first. Switch to TypeScript when Domain 3 reaches TypeScript. | Fundamentals before frameworks (BR-09). Avoids adding friction. |

Exact package versions will be checked against the official React, Vite and Tailwind docs when the project is scaffolded (AC-03). No version is assumed here.

### 7.2 The 17 workspace sections, phased

| # | Section (WS-01) | Obsidian (day 1) | React MVP | React later |
|---|---|---|---|---|
| 1 | Main dashboard: priorities, pipeline, critical gaps, this week (WS-06) | Home note | ✅ | |
| 2 | Learning curriculum | domains/ | ✅ | |
| 3 | Subject & topic tracker | topics/ | ✅ (board by status) | |
| 4 | Four-level competency assessment | assessments/ | | ✅ |
| 5 | Study resource library | resources/ | | ✅ |
| 6 | Creator & educator directory | creators/ | | ✅ |
| 7 | Practical project tracker | experiments/ | | ✅ |
| 8 | AI experiment tracker | experiments/ (kind=ai) | | ✅ |
| 9 | Knowledge gap register | gaps/ | ✅ | |
| 10 | Industry intelligence feed | inbox.json | ✅ | |
| 11 | Technology update evaluation | radar/ | | ✅ |
| 12 | Video idea bank | videos/ (status=idea) | | ✅ |
| 13 | Production pipeline | videos/ | ✅ | |
| 14 | Published content archive | videos/ (published) | | ✅ |
| 15 | Weekly planner | reviews/weekly | ✅ (within section 1) | |
| 16 | Monthly review | reviews/ | | ✅ |
| 17 | Quarterly development review | reviews/ | | ✅ |

All 17 sections exist from **day 1** as Obsidian folders and templates. The React app adds views step by step. Nothing is blocked on code (MT-04).

---

## 8. Workspace tool comparison and recommendation (WS-04, WS-05)

| | **Obsidian** | **Notion** | **Custom React dashboard** |
|---|---|---|---|
| Data ownership / portability | Plain Markdown on disk ✅ | Stored on Notion's servers; export is lossy | Your own files ✅ |
| Offline / low bandwidth | Fully offline ✅ | Needs internet ⚠️ | Offline after build ✅ |
| Cost | Free for personal use (to verify on obsidian.md) | Free tier (to verify) | Free (GitHub Pages) |
| Setup time | Minutes ✅ | Minutes ✅ | Days ⚠️ |
| Linking / traceability | Wikilinks + backlinks ✅ | Relations ✅ | Whatever we build |
| Dashboards / boards | Plugins (e.g. Dataview) | Strong built-in views ✅ | Exactly what you want ✅ |
| Brand fit / video-ready visuals | Limited | Limited | Full control ✅. It's also content (AI TO REALITY, CSS LAB). |
| Risk | Plugin sprawl | Lock-in, online-only | Over-engineering delays studying |

**Recommendation:** start with **Obsidian over `records/`** on day 1, build the **React dashboard on the same files** as a side project, and skip Notion. This is the only option where switching tools later costs nothing, because the files never move.

---

## 9. Flagship project and first learning cycle (what the next deliverable contains)

**Workflow from the brief (11 steps):** 1 Generate an interface concept with AI → 2 Analyse its visual hierarchy → 3 Identify design decisions → 4 Evaluate the output → 5 Recreate in HTML/CSS/JS → 6 Responsive behaviour → 7 Realistic interactions → 8 Test accessibility → 9 Evaluate performance → 10 Refine → 11 Compare concept vs engineered result.

**Cycle 1 = 30-day weeks 1–2 = flagship steps 1–5**

| Week | Topics (domain) | Flagship steps | Target level | Earliest video it can produce |
|---|---|---|---|---|
| 1 | Visual hierarchy, typography, type scale, spacing, interface analysis (D2) | 1–4 | L1 → L2 | **Private #1**: explaining visual hierarchy. Public: an L1 learning-in-public "What I noticed analysing an AI dashboard" |
| 2 | Box model, Flexbox, Grid, layout recreation (D1) | 5 | L2 | **Private #2**: recreating the AI dashboard. Public: CSS LAB / AI TO REALITY part 1 |

**Private phase exit (PV-03, BR-07):** after private video #2, **or** no later than the end of week 3, review it against the readiness gate. Then publish the first public video. Production gaps (lighting, editing) are marked `improvement` and do not block.

The cycle 1 deliverable will contain: 15-field topic records for each topic, **verified** primary and supplementary resources, interface analysis exercises (CU-06), assessment evidence checklists, video ideas with readiness gates, and gaps to watch.

---

## 10. Delivery plan: your five steps × the 12 deliverables

| Step | What gets made | Brief deliverables | Exit condition |
|---|---|---|---|
| **1. Establish architecture** | This document | 1, 3, 7, 10 (structure) | **Owner sign-off** |
| **2. Extract first cycle** | `records/` filled for cycle 1 + flagship plan + Week 1–2 of the 30-day plan | 2 (D1, D2 parts), 4, 5 (cycle-1 subset), 11 (weeks 1–2) | Owner sign-off |
| **3. Set up workspace** | Repo scaffold, templates, schema, validator, feed script, Obsidian vault. Then the React MVP. | 6, 10 | Obsidian usable the same day. MVP within the following weeks, never blocking study. |
| **4. Study & produce** | Your work. The system records it. | 8 (series, formats, distribution) | First public video |
| **5. Review & refine** | Review templates, gap register in use, quarterly update | 9, 11 (weeks 3–4), 12 | Monthly review → next cycle |

All 12 deliverables are scheduled, and none are dropped (Acceptance 1). The remaining parts of deliverables 2, 4, 5 and 6 are added cycle by cycle, so you never face a list of hundreds of resources at once (US-02).

---

## 11. Sign-off record

| # | Item | Decision (2026-12-10) |
|---|---|---|
| O1 | Architecture | **Approved** as v1.0 |
| O2 | 5 extra feeds (§6.2) | **Included** |
| O3 | Time budget | **4 free hours daily** (owner). This replaces the SRS/brief assumption of 8–10 h/week, so SC-01 and US-01 are re-baselined to it. Daily tasks stay small (US-04), and each week keeps a light day so the load stays sustainable alongside school (SC-02). |
| O4 | Recording / editing equipment | Not answered yet. Default: laptop, basic mic, free software. |
| O5 | First-phase publishing frequency | Not answered yet. Default: 1 long-form every 2 weeks + 1–2 Shorts/week. |
| O6 | Feed script | **Run locally.** The owner pushes to GitHub themselves; no GitHub Action for now. |
| v1.1 | Curriculum completeness (owner request, 2026-12-10) | Additive only: topic `stage` and `cycle`, resource `kind`, full CU-02 fields on domains, `docs/roadmap.md` (cycles 1–10) and `docs/cycle-2-plan.md` (weeks 3–4). The validator also warns when a prerequisite is planned for a later cycle. No existing rule changed. |

| Role | Name | Decision | Date |
|---|---|---|---|
| Owner | Clovert Reaves | Approved | 2026-12-10 |
