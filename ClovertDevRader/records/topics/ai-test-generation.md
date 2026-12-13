---
type: topic
name: AI test generation
domain: D5
stage: intermediate
cycle: 9
sequence: 4
prerequisites:
  - frontend-testing
level_current: null
level_target: 3
resources:
  - vitest-guide
concepts:
  - generated tests
  - tests that test nothing
  - mutation checks
  - edge cases
exercise: Generate tests for the component library with AI, then break the code on purpose to see which tests catch it.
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
next_action: List the components without tests
status: not-started
---
# AI test generation

**Level 2 evidence:** Uses AI-generated tests after checking they catch bugs.
**Level 3 evidence:** Shows generated tests that pass but test nothing, and fixes them.

**Gaps to watch:** Counting tests instead of checking what they catch.
