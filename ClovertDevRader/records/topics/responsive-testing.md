---
type: topic
name: Responsive and cross-browser testing
domain: D4
stage: intermediate
cycle: 4
sequence: 4
prerequisites:
  - responsive-design
level_current: null
level_target: 3
resources:
  - mdn-cross-browser-testing
  - chrome-device-mode
concepts:
  - test strategy
  - device emulation vs real devices
  - browser engines
  - feature detection
  - zoom and text size
exercise: Test the flagship in Chrome, Firefox and a real phone browser at 3 widths and at 200% zoom. Log every difference as a gap.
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
next_action: Write the test matrix (browsers × widths)
status: not-started
---
# Responsive and cross-browser testing

**Level 2 evidence:** Tests across browsers and widths and fixes differences.
**Level 3 evidence:** Explains which differences come from engines and how to detect features.

**Gaps to watch:** Testing in Chrome only; trusting device emulation for touch and performance.
