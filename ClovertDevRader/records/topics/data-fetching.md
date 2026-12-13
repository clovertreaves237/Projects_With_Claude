---
type: topic
name: Data fetching and API integration
domain: D3
stage: intermediate
cycle: 6
sequence: 3
prerequisites:
  - fetch-api
  - react-state
level_current: null
level_target: 3
resources:
  - react-you-might-not-need-effect
  - tanstack-query
concepts:
  - fetching in effects
  - race conditions
  - caching
  - loading and error states
  - server state vs UI state
exercise: 'Fetch dashboard data in React: first with useEffect (handle race conditions), then with TanStack Query. Compare code, states and behaviour.'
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
next_action: Read "You might not need an effect"
status: not-started
---
# Data fetching and API integration

**Level 2 evidence:** Fetches data with all states handled in React.
**Level 3 evidence:** Explains race conditions and caching, and when a library is worth it.

**Gaps to watch:** Fetching in effects without cleanup; no error state; mixing server and UI state.
