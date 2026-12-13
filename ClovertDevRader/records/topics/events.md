---
type: topic
name: Events and event delegation
domain: D1
stage: beginner
cycle: 2
sequence: 4
prerequisites:
  - dom-manipulation
level_current: null
level_target: 3
resources:
  - mdn-events
  - javascript-info-events
concepts:
  - addEventListener
  - the event object
  - bubbling and capturing
  - event delegation
  - preventDefault
  - keyboard events
exercise: 'Flagship step 7 (part 2): add a sidebar toggle, sortable table headers using one delegated listener, and a search filter. Each must work with the keyboard.'
experiment: flagship-ai-dashboard
evidence: []
video_ideas:
  - public-frontend-engineering-event-delegation
readiness:
  problem: false
  concepts: false
  demo: false
  verified: false
  limits: false
gaps: []
next_action: Read MDN Introduction to events, including bubbling
status: not-started
---
# Events and event delegation

**Level 2 evidence:** Builds the interactions and explains bubbling with a demo.
**Level 3 evidence:** Compares one listener per row vs delegation, with evidence (listener count, behaviour with added rows).

**Gaps to watch:** Adding listeners in loops; using click-only handlers on divs; forgetting keyboard users.
