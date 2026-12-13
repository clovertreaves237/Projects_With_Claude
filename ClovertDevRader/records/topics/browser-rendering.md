---
type: topic
name: How browsers render
domain: D1
stage: advanced
cycle: 4
sequence: 3
prerequisites:
  - http-fundamentals
  - devtools
level_current: null
level_target: 3
resources:
  - webdev-critical-rendering-path
  - chrome-inside-browser
  - mdn-how-browsers-work
concepts:
  - parsing
  - DOM and CSSOM
  - render tree
  - layout
  - paint
  - compositing
  - render-blocking resources
exercise: Record a Performance trace of the flagship loading. Label parse, style, layout, paint and composite in the trace and explain one render-blocking resource.
experiment: ''
evidence: []
video_ideas: []
readiness:
  problem: false
  concepts: false
  demo: false
  verified: false
  limits: false
gaps: []
next_action: Read the web.dev critical rendering path article
status: not-started
---
# How browsers render

**Level 2 evidence:** Explains the rendering pipeline with a diagram.
**Level 3 evidence:** Uses a trace to explain a real slowdown and fixes it.

**Gaps to watch:** Thinking the browser renders top to bottom like a document; not knowing what blocks the first paint.
