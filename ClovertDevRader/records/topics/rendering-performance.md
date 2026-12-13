---
type: topic
name: Rendering performance
domain: D4
stage: advanced
cycle: 5
sequence: 8
prerequisites:
  - browser-rendering
  - web-performance
level_current: null
level_target: 3
resources:
  - webdev-rendering-performance
  - devtools-performance
concepts:
  - layout thrashing
  - long tasks
  - INP
  - compositor-only animation
  - content-visibility
exercise: Make the flagship table sort 1,000 rows. Profile it, find the long task, and make it fast enough that INP stays good.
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
next_action: Read web.dev Rendering performance
status: not-started
---
# Rendering performance

**Level 2 evidence:** Finds and fixes a long task.
**Level 3 evidence:** Explains the pixel pipeline cost of a change with a trace.

**Gaps to watch:** Animating layout properties; reading layout in loops.
