---
type: topic
name: AI-assisted debugging, code review and refactoring
domain: D5
stage: intermediate
cycle: 5
sequence: 10
prerequisites:
  - debugging
  - code-quality
level_current: null
level_target: 3
resources:
  - claude-code-best-practices
concepts:
  - reproduce first
  - AI as reviewer
  - refactoring with tests
  - accepting vs rejecting suggestions
exercise: Use an AI tool to review one flagship pull request and to refactor one component with tests in place. Log which suggestions you accepted, rejected and why.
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
next_action: Read the Claude Code best practices page
status: not-started
---
# AI-assisted debugging, code review and refactoring

**Level 2 evidence:** Uses AI for review and refactoring without losing control.
**Level 3 evidence:** Shows a wrong AI fix, why it was wrong, and the verified fix.

**Gaps to watch:** Accepting fixes without reproducing the bug; refactoring without tests.
