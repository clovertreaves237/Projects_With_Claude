---
type: experiment
kind: project
question: How does an AI-generated SaaS analytics dashboard compare, in visual hierarchy, layout and engineering quality, with one I engineer myself?
method: The 11-step flagship workflow (brief Part 10). Cycle 1 covers steps 1–5; steps 6–11 come in weeks 3–4.
result:
evidence:
limitation:
video_idea: public-ai-to-reality-01-hierarchy-review
topic: [visual-hierarchy, typography-type-scale, spacing-systems, interface-analysis, box-model, flexbox, css-grid, layout-recreation, responsive-design, js-fundamentals, dom-manipulation, events, interface-states, accessibility-fundamentals, keyboard-navigation, testing-fundamentals, web-performance, engineering-evaluation]
update:
status: planned
steps_done: []        # flagship steps finished, e.g. [1, 2, 3]
---
# Flagship: AI-generated SaaS analytics dashboard

Code lives in `projects/flagship-dashboard/`:
- `00-ai-original/`: the AI output, committed **unchanged**, with the prompt and tool name/version in a `PROMPT.md`
- `01-recreation/`: plain HTML/CSS/JS (cycle 1 = HTML/CSS only)
- later: `02-react/`: the React + Tailwind port (separate content piece)

| Step | Action | Week | Done when |
|---|---|---|---|
| 1 | Generate an interface concept with AI | 1 (Mon) | Prompt, tool and output committed unchanged; screenshots at 1440 px and 390 px |
| 2 | Analyse its visual hierarchy | 1 | Interface analysis worksheet completed |
| 3 | Identify design decisions | 1 | List of the type sizes, spacing values and colours it used, with intent guessed and marked as a guess |
| 4 | Evaluate the generated output | 1 | Contrast measured, scale and spacing consistency measured, code read and notes taken. Every claim backed by a measurement or a source. |
| 5 | Recreate in HTML/CSS | 2 | `01-recreation/` built with your own scales, Defensive CSS checks run |
| 6 | Responsive behaviour | 3 | Works from 320 px to 1440 px with no horizontal scroll; type on clamp(); screenshots at 390/768/1440 px |
| 7 | Realistic interactions (JS) | 3 | Cards and table rendered from data; sort, filter and sidebar toggle work by mouse and keyboard; loading, empty and error states |
| 8 | Test accessibility | 4 | W3C Easy Checks and a keyboard-only run done on both versions; every failure logged with its WCAG criterion |
| 9 | Evaluate performance | 4 | Lighthouse mobile ×3 on both versions; medians of LCP, CLS and TBT recorded; top opportunity fixed |
| 10 | Refine | 4 | Every critical gap from steps 6–9 fixed or logged with a reason |
| 11 | Compare AI concept vs engineered result | 4 | One evidence table (accessibility, performance, widths, states, style consistency, code issues) with stated limitations |

**Prompt guidance for step 1:** ask for a complete single-page SaaS analytics dashboard (sidebar navigation, top bar, KPI cards, one line chart, one data table) in HTML/CSS. Don't ask it to be good, accessible or responsive. You are evaluating its *defaults*. Record the exact prompt.

**Content opportunities (FP-05):** step 2 → private #1 / public hierarchy review · step 5 → private #2 · step 3 → type-scale Short · step 5 → Flex vs Grid Short · step 11 → AI TO REALITY finale (week 4+).
