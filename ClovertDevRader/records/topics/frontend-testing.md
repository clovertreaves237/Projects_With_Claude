---
type: topic
name: 'Testing frontend code: Vitest, Testing Library, Playwright'
domain: D3
stage: intermediate
cycle: 9
sequence: 3
prerequisites:
  - testing-fundamentals
  - react-state
level_current: null
level_target: 3
resources:
  - vitest-guide
  - testing-library-react
  - playwright-intro
concepts:
  - unit tests
  - component tests
  - end-to-end tests
  - queries by role
  - test doubles
  - what not to test
exercise: Write unit tests for the formatters, component tests for the table (sorting, filtering, empty state) and one Playwright test for the main flow.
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
next_action: Read the Vitest guide and write the first formatter test
status: not-started
---
# Testing frontend code: Vitest, Testing Library, Playwright

**Level 2 evidence:** Tests the flagship at three levels.
**Level 3 evidence:** Explains which level catches which bug and keeps tests from testing implementation details.

**Gaps to watch:** Snapshot everything; testing implementation details; no tests for failure states.
