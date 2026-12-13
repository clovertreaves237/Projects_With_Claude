---
type: topic
name: Fetch API and working with JSON
domain: D1
stage: intermediate
cycle: 3
sequence: 3
prerequisites:
  - async-javascript
level_current: null
level_target: 3
resources:
  - mdn-using-fetch
concepts:
  - fetch
  - response.ok
  - JSON parsing
  - AbortController
  - error vs HTTP error
  - CORS basics
exercise: 'Replace data.js with a fetch of a local JSON file, then a public API. Handle: loading, HTTP error (404), network failure and empty data, each with its own UI state.'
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
next_action: Read MDN Using the Fetch API, especially "Checking that the fetch was successful"
status: not-started
---
# Fetch API and working with JSON

**Level 2 evidence:** Fetches and renders data with all four states handled.
**Level 3 evidence:** Explains why fetch does not reject on 404, and cancels stale requests with AbortController.

**Gaps to watch:** Assuming fetch throws on 404; no timeout; trusting API data shapes.
