---
type: topic
name: Security concerns with AI-generated code
domain: D5
stage: intermediate
cycle: 5
sequence: 11
prerequisites:
  - security-fundamentals
level_current: null
level_target: 3
resources:
  - owasp-llm-top-10
concepts:
  - insecure output
  - invented packages
  - secrets in prompts
  - prompt injection
  - excessive agency
  - reviewing permissions
exercise: Audit 3 AI-generated snippets for security issues (XSS sinks, invented or outdated packages, secrets). Write one gap or lesson per issue.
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
next_action: Read the OWASP LLM Top 10 summaries
status: not-started
---
# Security concerns with AI-generated code

**Level 2 evidence:** Spots security problems in AI output.
**Level 3 evidence:** Explains a risk like prompt injection with a safe local demo.

**Gaps to watch:** Installing packages the AI names without checking they exist; pasting secrets into tools.
