---
type: topic
name: Error handling
domain: D4
stage: intermediate
cycle: 3
sequence: 4
prerequisites:
  - async-javascript
level_current: null
level_target: 3
resources:
  - mdn-js-error-handling
  - javascript-info-try-catch
  - react-error-boundaries
concepts:
  - try/catch/finally
  - Error objects
  - async errors
  - global handlers
  - user-facing vs logged errors
  - error boundaries
exercise: Make every failure in the flagship fetch code produce a clear UI state and a logged error. Test with network offline and a broken JSON file.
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
next_action: Read MDN Control flow and error handling
status: not-started
---
# Error handling

**Level 2 evidence:** Handles errors so the UI never breaks silently.
**Level 3 evidence:** Designs an error strategy (what to show, what to log, what to retry) and explains it.

**Gaps to watch:** Swallowing errors; showing stack traces to users; catch without handling.
