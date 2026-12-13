---
type: topic
name: Keyboard navigation and focus
domain: D4
stage: beginner
cycle: 2
sequence: 7
prerequisites:
  - accessibility-fundamentals
  - events
level_current: null
level_target: 3
resources:
  - webaim-keyboard
  - wai-aria-apg
concepts:
  - tab order
  - visible focus
  - :focus-visible
  - skip links
  - focus management
  - roving tabindex
exercise: Unplug the mouse and use the whole flagship with the keyboard. Fix focus order, add a skip link and visible focus, and make the sidebar toggle follow the APG disclosure pattern.
experiment: flagship-ai-dashboard
evidence: []
video_ideas:
  - short-css-lab-focus-visible
readiness:
  problem: false
  concepts: false
  demo: false
  verified: false
  limits: false
gaps: []
next_action: Read WebAIM keyboard accessibility, then try the flagship without a mouse
status: not-started
---
# Keyboard navigation and focus

**Level 2 evidence:** Makes every flagship control keyboard-operable with visible focus.
**Level 3 evidence:** Implements a custom widget's keyboard pattern from the APG and tests it.

**Gaps to watch:** outline: none; positive tabindex; focus lost after an action.
