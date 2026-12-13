---
type: topic
name: State architecture and data flow
domain: D6
stage: intermediate
cycle: 7
sequence: 3
prerequisites:
  - react-state
  - data-fetching
level_current: null
level_target: 3
resources:
  - react-reducer-context
  - react-choosing-state-structure
concepts:
  - server state vs client state
  - one-way data flow
  - URL state
  - global vs local
  - derived data
exercise: Classify every piece of state in the flagship (server, URL, UI, form) and redesign where each lives. Diagram the data flow.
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
next_action: List every useState and fetch in the flagship
status: not-started
---
# State architecture and data flow

**Level 2 evidence:** Designs where state lives in an app.
**Level 3 evidence:** Compares state approaches for this app with trade-offs.

**Gaps to watch:** One global store for everything; server data copied into UI state.
