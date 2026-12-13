---
type: topic
name: Component boundaries and separation of concerns
domain: D6
stage: intermediate
cycle: 6
sequence: 5
prerequisites:
  - component-composition
level_current: null
level_target: 3
resources:
  - philosophy-software-design
concepts:
  - cohesion and coupling
  - deep modules
  - data vs presentation
  - boundaries
  - information hiding
exercise: Refactor the React flagship so data access, state and presentation live in separate layers. Show the dependency direction in a diagram.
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
next_action: Draw the current dependencies in the flagship
status: not-started
---
# Component boundaries and separation of concerns

**Level 2 evidence:** Separates concerns in a small app.
**Level 3 evidence:** Explains a boundary choice with complexity arguments.

**Gaps to watch:** Fetching inside presentational components; shallow wrappers everywhere.
