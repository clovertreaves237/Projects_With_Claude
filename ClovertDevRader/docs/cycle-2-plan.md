---
title: "Cycle 2 Plan: Responsive Design, JavaScript Interactions, Accessibility, Testing, Performance (30-day weeks 3–4)"
version: 1.0 (draft for owner review)
date: 2026-12-10
based_on: docs/ARCHITECTURE.md v1.1, docs/cycle-1-plan.md
time_budget: 4 h/day. Mon–Sat full days, Sunday light (1–1.5 h).
pace: Level 2 on every cycle-2 topic; Level 3 on events, keyboard navigation and the engineering evaluation
---

# Cycle 2 Plan

**Goal:** finish flagship steps 6–11, publish the first public video by the end of week 3, record private video #3 in week 4, and reach evidence-backed Level 2 on the 16 cycle-2 topics (brief Part 15: week 3 = responsive design, JavaScript interactions and functional interfaces; week 4 = accessibility, testing, performance and engineering evaluation).

Same daily shape as cycle 1: **2.5 h study/build · 1 h produce · 0.5 h records/Radar**, Sunday light. Every link below was checked on 2026-12-10.

## Prioritisation (PL-05)

| | Items |
|---|---|
| **Study first** | Responsive design → JavaScript fundamentals → DOM → events → interface states (week 3) |
| **Study next** | Accessibility → keyboard → testing → performance → engineering evaluation (week 4) |
| **Alongside (Produce block)** | Technical explanation, video structure, recording setup, thumbnails and titles (D7); AI verification (D5); the Radar routine (D8) |
| **Can wait** | Async/fetch, HTTP, debugging, security (cycle 3); React (cycle 5) |
| **Publish now** | Public #1 hierarchy review (end of week 3), type scale Short, clamp() Short |
| **Publish after Level 2** | AI TO REALITY 02 (responsive), :focus-visible Short |
| **Needs Level 3** | Event delegation analysis, AI concept vs engineered finale (cycle 3) |

---

## Week 3: Responsive design, JavaScript interactions, functional interfaces (D1, D4 · flagship steps 6–7)

| Day | Study / build (2.5 h) | Produce (1 h) | Deliverable | Level target |
|---|---|---|---|---|
| **Mon** | [[responsive-design]]: [web.dev Learn Responsive Design](https://web.dev/learn/design), media queries and macro layouts chapters. **Flagship step 6:** rework `01-recreation/` mobile-first from 320 px. | [[technical-explanation]]: write the 8-part explanation of responsive design (under 300 words) | Mobile-first layout, notes per breakpoint | Responsive L1→L2 |
| **Tue** | Fluid type: replace fixed sizes with `clamp()` on your scale. Read [MDN Responsive design](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design). Test widths and 200% zoom in [DevTools device mode](https://developer.chrome.com/docs/devtools/device-mode). | [[video-structure-scripting]]: final outline for public #1 (hook, problem, 3 beats, demo, limits) | Screenshots at 390 / 768 / 1440 px | Responsive L2 |
| **Wed** | [[js-fundamentals]]: [javascript.info Part 1](https://javascript.info/) chapters 2.1–2.15 with tasks; [MDN JavaScript Guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide) as reference. Write `formatNumber`, `formatPercentChange`, `sortRows` in `data.js`. | [[recording-setup]]: set up [OBS](https://obsproject.com/), 3 mic positions, keep the best. **Record public #1.** | Pure functions + sample data module | JS fundamentals L2 |
| **Thu** | [[dom-manipulation]]: [MDN DOM scripting](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/DOM_scripting). **Flagship step 7 (part 1):** render KPI cards and rows from data with `createElement` or `<template>`, no `innerHTML` with data. | Edit public #1 (cut pauses, zoom on code, normalise audio) | Dashboard rendered from data | DOM L2 |
| **Fri** | [[events]]: [MDN Introduction to events](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Events) + [javascript.info events](https://javascript.info/events). **Step 7 (part 2):** sidebar toggle, sortable headers with one delegated listener, search filter. All keyboard-operable. | [[thumbnails-titles]]: 3 thumbnail/title options, checked at 160 px ([YouTube thumbnail rules](https://support.google.com/youtube/answer/72431)) | Interactions working by mouse and keyboard | Events L2→L3 |
| **Sat** | [[interface-states]]: [NN/g empty states](https://www.nngroup.com/articles/empty-state-interface-design/), [progress indicators](https://www.nngroup.com/articles/progress-indicators/), [error messages](https://www.nngroup.com/articles/error-message-guidelines/). Add loading, empty, error and success states (switch with `?state=`). | **Publish public #1** (`public-ai-to-reality-01-hierarchy-review`). This is the private-phase exit rule. | Functional dashboard v1 + first public video | States L2 |
| **Sun** | Weekly review; assessments for responsive, JS, DOM, events; log gaps from public #1. [[radar-routine]]: `npm run feeds` → `npm run triage`, keep at most 5. | — | Review + assessments + Radar | — |

**Creators this week:** [Kevin Powell](https://www.youtube.com/@KevinPowell) (responsive), [Wes Bos](https://wesbos.com/) and [JavaScript30](https://javascript30.com/) (DOM practice), [Web Dev Simplified](https://www.youtube.com/@WebDevSimplified) (single-concept JS explanations).

**Possible video titles:** "AI TO REALITY 02: making the AI dashboard work on a phone" · "CSS LAB: fluid type with clamp() in 60 seconds" · "Event delegation: one listener for a whole table" (needs Level 3).

**Readiness gate (AI TO REALITY 02):** ☐ the problem (fixed widths in AI output) ☐ media queries vs intrinsic layout explained accurately ☐ demo at 3 widths ☐ verified at 200% zoom and on a real phone ☐ limits named (no container queries yet; one device tested).

**Gaps to investigate:** breakpoints chosen by device not content; `innerHTML` with data; listeners added in loops; click-only interactions; blank screens while loading.

---

## Week 4: Accessibility, testing, performance, engineering evaluation (D4, D5 · flagship steps 8–11)

| Day | Study / build (2.5 h) | Produce (1 h) | Deliverable | Level target |
|---|---|---|---|---|
| **Mon** | [[accessibility-fundamentals]]: [web.dev Learn Accessibility](https://web.dev/learn/accessibility) (first chapters), [W3C introduction](https://www.w3.org/WAI/fundamentals/accessibility-intro/). **Flagship step 8:** run [W3C Easy Checks](https://www.w3.org/WAI/test-evaluate/preliminary/) on the AI original and the recreation; map failures to the [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/). | Outline private #3 | Accessibility failure log (both versions) | A11y L1→L2 |
| **Tue** | [[keyboard-navigation]]: [WebAIM keyboard](https://webaim.org/techniques/keyboard/), [APG disclosure pattern](https://www.w3.org/WAI/ARIA/apg/). Unplug the mouse; fix focus order, add a skip link and `:focus-visible`. | Script the `:focus-visible` Short (5 bullets) | Keyboard-complete flagship | Keyboard L2→L3 |
| **Wed** | [[testing-fundamentals]]: [web.dev Learn Testing](https://web.dev/learn/testing). Write a 10-case manual test plan (incl. keyboard and mobile) and 5 unit tests for the formatters with [node:test](https://nodejs.org/api/test.html). | **Record private #3**, part 1 (accessibility and keyboard findings) | Test plan + passing unit tests | Testing L2 |
| **Thu** | [[web-performance]]: [web.dev Learn Performance](https://web.dev/learn/performance) + [Web Vitals](https://web.dev/articles/vitals). **Step 9:** [Lighthouse](https://developer.chrome.com/docs/lighthouse/overview) mobile ×3 on both versions; record medians of LCP, CLS and TBT; fix the top opportunity. | **Record private #3**, part 2 (performance and tests) | Performance table, before/after | Performance L2 |
| **Fri** | **Step 10: refine.** Fix every critical gap from steps 6–9, or log why not. [[ai-verification]]: check 10 claims the AI made (support, accessibility, "best practice") against official sources. | Record and edit the `:focus-visible` Short | Gap list closed or justified; claim-verification table | AI verification L2 |
| **Sat** | [[engineering-evaluation]] — **Step 11:** one evidence table, AI concept vs engineered (accessibility failures, Lighthouse medians, widths tested, states covered, distinct style values, code issues), with limitations. | Outline the AI TO REALITY finale (publish in cycle 3, Level 3) | Comparison table + screenshots | Evaluation L2→L3 |
| **Sun** | **First monthly review** (`period: monthly`) + weekly review: assessments for all cycle-2 topics, Radar routine, decide cycle 3 focus (docs/roadmap.md). | — | Monthly review + cycle 3 decision | — |

**Creators this week:** [Sara Soueidan](https://www.sarasoueidan.com/) and [Adrian Roselli](https://adrianroselli.com/) (accessibility), [Harry Roberts](https://csswizardry.com/) and [Addy Osmani](https://addyosmani.com/) (performance), [Simon Willison](https://simonwillison.net/) (commentator; testing AI claims).

**Possible video titles:** "Is it engineered or just attractive?" (private #3) · "CSS LAB: :focus-visible, and why you must not remove the outline" · "AI TO REALITY: the AI concept vs the engineered dashboard, measured" (cycle 3).

**Readiness gate (finale, Level 3):** ☐ problem (attractive ≠ engineered) ☐ each criterion explained with its source (WCAG, Web Vitals) ☐ demo of the worst failures ☐ every number measured (medians, dates, tool versions) ☐ limitations: one prompt, one tool, one date.

**Gaps to investigate:** trusting automated scores alone; `outline: none`; one Lighthouse run; testing only the happy path; generalising "AI is bad" from one sample.

---

## After week 4

Cycle 3 starts the following Monday. Its focus comes from docs/roadmap.md and the monthly review; it gets its own day-by-day plan (`docs/cycle-3-plan.md`) only after that review, so it can respond to the gaps you actually found.
