---
type: topic
name: Security fundamentals for frontend
domain: D4
stage: intermediate
cycle: 3
sequence: 6
prerequisites:
  - dom-manipulation
  - http-fundamentals
level_current: null
level_target: 3
resources:
  - mdn-web-security
  - owasp-top-ten
  - owasp-xss-cheatsheet
concepts:
  - XSS
  - safe DOM sinks
  - same-origin policy
  - CSP
  - HTTPS
  - secrets in frontend code
  - dependency risk
exercise: Audit the flagship and one AI-generated snippet for XSS sinks (innerHTML, eval, URLs). Demonstrate one exploit locally and fix it.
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
next_action: Read MDN Security on the web, the XSS section
status: not-started
---
# Security fundamentals for frontend

**Level 2 evidence:** Spots and fixes common frontend security issues.
**Level 3 evidence:** Explains an attack and its defence with the relevant OWASP guidance.

**Gaps to watch:** innerHTML with user data; API keys in frontend bundles; trusting npm packages blindly.
