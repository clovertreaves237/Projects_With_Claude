---
title: "Curriculum roadmap: cycles 1–10"
date: 2026-12-10
cycle_weeks: 2
cycles:
  1: { weeks: "1–2", theme: "Visual design and CSS layout", flagship: "Steps 1–5: generate, analyse, recreate in HTML/CSS", milestone: "Private videos #1 and #2" }
  2: { weeks: "3–4", theme: "Responsive design, JavaScript interactions, accessibility, testing, performance", flagship: "Steps 6–11: responsive, interactive, tested, measured, compared", milestone: "First public video (end of week 3); private #3; first monthly review" }
  3: { weeks: "5–6", theme: "JavaScript depth, debugging, security and colour", flagship: "Live data with fetch; every failure handled; deployed to GitHub Pages", milestone: "AI TO REALITY finale (Level 3)" }
  4: { weeks: "7–8", theme: "Modern CSS, rendering, screen readers and AI evaluation", flagship: "Container queries; screen-reader pass; second AI tool compared", milestone: "First long-form CSS LAB tutorial" }
  5: { weeks: "9–10", theme: "Tooling and React fundamentals", flagship: "Start 02-react: components and composition", milestone: "Vanilla vs React video" }
  6: { weeks: "11–12", theme: "React state, forms, data and routing", flagship: "React port feature-complete", milestone: "Quarterly review (end of week 12)" }
  7: { weeks: "13–14", theme: "TypeScript, state architecture and design systems", flagship: "Strict TypeScript; documented tokens and components", milestone: "Architecture decision records published" }
  8: { weeks: "15–16", theme: "Tailwind CSS, CSS Modules and frontend architecture", flagship: "Tailwind port; architecture document", milestone: "Tailwind vs CSS Modules comparison" }
  9: { weeks: "17–18", theme: "Design system implementation, Storybook and testing", flagship: "Typed component library in Storybook; tests at three levels", milestone: "Component library walkthrough" }
  10: { weeks: "19–20", theme: "Rendering strategies and Next.js", flagship: "One page in Next.js, measured against Vite", milestone: "Rendering strategies, measured" }
---

# Curriculum roadmap

Each topic record has a `cycle` (when it is studied) and a `stage` (beginner / intermediate / advanced). This file names the cycles. The dashboard groups topics by cycle and shows this roadmap on the Curriculum page.

**Rules this roadmap follows**

- Fundamentals before frameworks, one framework at a time: React (cycle 5) → TypeScript (7) → Tailwind (8) → Next.js (10) (BR-09, ARCHITECTURE §5.2).
- D7 (communication) runs in the daily Produce hour; D8 (Radar) runs every Sunday. Their topics are light.
- A prerequisite is never planned for a later cycle than the topic that needs it (the validator warns if this happens).
- Only the current and next cycle get a day-by-day plan (`docs/cycle-N-plan.md`). Later cycles are adjusted at each monthly review, based on the gaps actually found.
- The roadmap is a plan, not a contract. Moving a topic means changing its `cycle`.
