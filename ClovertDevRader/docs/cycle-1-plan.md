---
title: "Cycle 1 Plan: Hierarchy, Typography, Spacing, CSS Layout (30-day weeks 1–2)"
version: 1.0 (draft for owner review)
date: 2026-12-10
based_on: docs/ARCHITECTURE.md v1.0
time_budget: 4 h/day. Mon–Sat full days, Sunday light (1–1.5 h).
pace: same 4-week structure, aiming deeper (Level 2→3)
---

# Cycle 1 Plan

**Goal:** finish flagship steps 1–5, reach evidence-backed Level 2 on all 8 cycle 1 topics (Level 3 on visual hierarchy, interface analysis, Flexbox and Grid), record private videos #1 and #2, and have the first public video ready.

All records live in `records/`. Open that folder as an Obsidian vault on day 1. Every link below was checked on 2026-12-10 (`verified` field in each resource record).

## Daily shape (Mon–Sat, 4 h)

| Block | Time | What |
|---|---|---|
| Study / build | 2.5 h | Primary resource first, then build in the flagship |
| Produce | 1 h | Explain out loud, outline, record or edit. This is practice even on days with no video. |
| Records / Radar | 0.5 h | Update the topic record (status, evidence, next action), log gaps, skim the Radar |
| **Sunday** | 1–1.5 h | Weekly review only. No new study. |

Stop when the block is done. Unused time is a buffer, not a debt (US-04, SC-02).

## Prioritisation (PL-05)

| | Items |
|---|---|
| **Study first** | Visual hierarchy → typography and type scale → spacing → interface analysis (week 1) |
| **Study next** | Box model → Flexbox → Grid → layout recreation (week 2) |
| **Can wait** | Fluid type and responsive design (week 3), JavaScript interactions (week 3), accessibility testing and performance (week 4), React + Tailwind port (after cycle 2), D5/D6 |
| **Publish now** (Level 1–2, investigation framing) | "AI dashboard hierarchy review" (learning in public), type scale Short |
| **Publish after practical understanding** (Level 2) | Recreation walkthrough, CSS LAB layout tutorials |
| **Needs deeper engineering knowledge** (Level 3+) | Flex vs Grid comparison Short, AI-vs-engineered final comparison (flagship step 11) |

---

## Week 1: Visual hierarchy, typography, spacing, design analysis (D2 · flagship steps 1–4)

| Day | Study / build (2.5 h) | Produce (1 h) | Deliverable | Level target |
|---|---|---|---|---|
| **Mon** | [[visual-hierarchy]]: read [NN/g Visual Hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) and [5 Principles of Visual Design](https://www.nngroup.com/articles/principles-visual-design/). **Flagship step 1:** generate the AI dashboard (prompt guidance in `records/experiments/flagship-ai-dashboard.md`) and commit it unchanged. | 2-minute unscripted phone or screen recording: "What is visual hierarchy?" Do not publish. | `00-ai-original/` + `PROMPT.md` + 2 screenshots | Hierarchy L1 |
| **Tue** | Investigate: run the worksheet (Appendix A) on 2 real SaaS dashboards you use. Read [F-Shaped Pattern](https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/) including its caveats. | Bullet outline for private #1 | 2 worksheets | Hierarchy L2 (in progress) |
| **Wed** | [[typography-type-scale]]: [web.dev Typography](https://web.dev/learn/design/typography) + [Typography in Ten Minutes](https://practicaltypography.com/typography-in-ten-minutes.html). **Step 3:** list every font size, weight and line height in the AI output. | Explain one typography rule on camera (practice) | Font audit table | Typography L1→L2 |
| **Thu** | Choose a scale with [Typescale](https://typescale.com/) and write it as CSS custom properties. Check every text colour pair with [WebAIM](https://webaim.org/resources/contrastchecker/) against [WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), including brand navy #1E3A8A and yellow #FBBF24. | Script draft for the type scale Short | `tokens.css` (type), contrast table | Typography L2 |
| **Fri** | [[spacing-systems]]: [web.dev Spacing](https://web.dev/learn/css/spacing), [M3 Grids & spacing](https://m3.material.io/foundations/layout/grids-spacing/spacing), [NN/g Proximity](https://www.nngroup.com/articles/gestalt-proximity/). Measure every gap in the AI output in DevTools and define your spacing scale. | Final outline for private #1 | Spacing audit + `tokens.css` (space) | Spacing L2 |
| **Sat** | [[interface-analysis]]: [NN/g 10 Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [Laws of UX](https://lawsofux.com/). **Steps 2 + 4:** full worksheet on the AI dashboard, with every claim measured or sourced. | **Record private #1** (visual hierarchy, 5–8 min, no script) | Worksheet #3, raw recording | Interface analysis L2 |
| **Sun** | Weekly review (`records/reviews/`): write an assessment record per topic with evidence, log gaps from private #1, and do a first Radar skim (open the Chrome, WebKit and CSS Weekly feeds by hand; the script comes in step 3). | — | Weekly review + gap records | — |

**Creators this week:** [NN/g](https://www.youtube.com/@NNgroup) (primary), [Gary Simon / DesignCourse](https://www.youtube.com/@DesignCourse) (primary, design-to-code), [Mizko](https://www.youtube.com/@Mizko) (commentator). Pick specific videos yourself from these verified channels and add their links to the topic record. I haven't named any individual video, because I couldn't verify their content (AC-02).

**Week 1 readiness gate for publishing the hierarchy review (public):** ☐ can explain the problem (AI defaults vs intent) ☐ can explain hierarchy tools accurately ☐ can demonstrate on the AI screenshot ☐ every claim is measured or sourced ☐ limitations stated (sample of one AI output, one prompt).

**Gaps to investigate:** describing hierarchy without the "why"; colour-only reasoning; contrast fails in muted text; too many font sizes; spacing values that aren't on any scale.

---

## Week 2: HTML, CSS layout, Flexbox, Grid, recreation (D1 · flagship step 5)

| Day | Study / build (2.5 h) | Produce (1 h) | Deliverable | Level target |
|---|---|---|---|---|
| **Mon** | [[box-model]]: [MDN Box model](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Box_model) + skill test, [web.dev Box Model](https://web.dev/learn/css/box-model). Build the stat card with semantic HTML. | Watch private #1 back and log communication and production gaps | Stat card, skill test passed | Box model L2 |
| **Tue** | [[flexbox]]: [Flexbox Froggy](https://flexboxfroggy.com/) warm-up → [MDN Flexbox](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Flexbox) + skill test. Build the top bar and KPI card row. | Record the type scale Short (practice take) | Top bar + card row | Flexbox L2 |
| **Wed** | [Josh Comeau's Flexbox guide](https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/). Break your layout with [Defensive CSS](https://defensivecss.dev/) cases and fix them using the [DevTools flexbox tools](https://developer.chrome.com/docs/devtools/css/flexbox). | Explain one overflow fix on camera | Bug-fix notes (Level 3 evidence) | Flexbox L3 |
| **Thu** | [[css-grid]]: [Grid Garden](https://cssgridgarden.com/) → [MDN Grid](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Grids) + skill test. Build the shell with `grid-template-areas`. | Outline for private #2 | Dashboard shell | Grid L2 |
| **Fri** | [Josh Comeau's Grid guide](https://www.joshwcomeau.com/css/interactive-guide-to-grid/). Cards with `repeat(auto-fit, minmax())`, compared in the [DevTools grid overlay](https://developer.chrome.com/docs/devtools/css/grid). One challenge from [Conquering Responsive Layouts](https://courses.kevinpowell.co/conquering-responsive-layouts) (free). | Finish the private #2 outline | Card grid + comparison notes | Grid L3 |
| **Sat** | [[layout-recreation]]: finish `01-recreation/` using your tokens. Compare with the [MDN layout cookbook](https://developer.mozilla.org/en-US/docs/Web/CSS/How_to/Layout_cookbook) and run all Defensive CSS checks. | **Record private #2** (recreation, 8–12 min) | Recreation committed + difference list | Recreation L2 |
| **Sun** | Weekly review, assessments, gaps. **Private phase exit review** (below). | — | Review + exit decision | — |

**Creators this week:** [Kevin Powell](https://www.youtube.com/@KevinPowell) (primary), [Josh Comeau](https://www.joshwcomeau.com/) (primary), [Ahmad Shadeed](https://ishadeed.com/) (primary), [Una Kravets](https://una.im/) (commentator, for new CSS features).

**Gaps to investigate:** being unable to predict box sizes; min-width overflow in flex; auto-fill vs auto-fit; pixel-copying the AI instead of engineering it; divs instead of semantic elements.

---

## Private phase → public launch (PV-03, PV-04, BR-07)

On **Sunday of week 2**, review private #1 and #2 against this checklist:

| Check | Pass condition |
|---|---|
| Audio understandable | A viewer can follow without captions |
| Explained without reading | No visible reading. Bullet notes are allowed. |
| Every technical claim correct | Checked against the topic's primary resource |
| No **critical** gaps open on the topic | Improvement gaps are allowed |

- **Pass:** produce `public-ai-to-reality-01-hierarchy-review` in week 3 and publish it **by the end of week 3 at the latest**.
- **Fail:** fix only the critical gaps, re-record once, then publish. **There is no private video #4.**
- Private #3 (engineering quality, responsiveness and testing) happens in week 4 alongside public content. It doesn't delay the launch.

Default production setup until you tell me otherwise (O4): laptop screen recording, a basic mic, and free editing software.

---

## Appendix A: Interface analysis worksheet (CU-05, CU-06)

Copy into the analysis note. Every answer needs **evidence**: a measurement (px, ratio, contrast), a principle with its source, or a screenshot annotation.

| # | Question | Answer | Evidence |
|---|---|---|---|
| 1 | What draws attention **first**? | | |
| 2 | What draws attention **second**? | | |
| 3 | What is visually **subordinate**? | | |
| 4 | Why are certain elements **larger**? (size ratios) | | |
| 5 | Why are these **colours** used? (contrast ratios, semantic meaning) | | |
| 6 | How does **spacing** create relationships? (measured gaps) | | |
| 7 | How does **typography** show importance? (sizes, weights) | | |
| 8 | How does the **layout** direct attention? (flow, scanning) | | |
| 9 | Does it **communicate its purpose** in 5 seconds? | | |
| 10 | Is it **consistent**? (distinct font sizes, spacing values, radii counted) | | |
| 11 | Does it create **usability problems**? (name the NN/g heuristic) | | |

**Summary:** the top 3 problems ranked by severity, the top 2 strengths, and one hypothesis to test in the recreation.
