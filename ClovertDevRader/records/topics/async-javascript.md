---
type: topic
name: 'Asynchronous JavaScript: promises, async/await, event loop'
domain: D1
stage: intermediate
cycle: 3
sequence: 2
prerequisites:
  - js-fundamentals
level_current: null
level_target: 3
resources:
  - javascript-info-async
  - mdn-async-js
concepts:
  - callbacks
  - promises
  - async/await
  - error handling with try/catch
  - Promise.all
  - the event loop
  - microtasks
exercise: Simulate a slow API with a Promise and setTimeout, then load three widgets in parallel with Promise.all and show a loading state for each.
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
next_action: Do the javascript.info promise tasks without looking at the solutions
status: not-started
---
# Asynchronous JavaScript: promises, async/await, event loop

**Level 2 evidence:** Writes async code with correct error handling.
**Level 3 evidence:** Explains the event loop with a diagram and predicts the output order of mixed sync, promise and timer code.

**Gaps to watch:** Forgetting await; unhandled rejections; sequential awaits that should be parallel.
