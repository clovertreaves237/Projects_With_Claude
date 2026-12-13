---
type: topic
name: DOM manipulation
domain: D1
stage: beginner
cycle: 2
sequence: 3
prerequisites:
  - js-fundamentals
  - semantic-html
level_current: null
level_target: 2
resources:
  - mdn-dom-scripting
  - javascript30
concepts:
  - the DOM tree
  - querySelector
  - createElement
  - textContent vs innerHTML
  - classList
  - dataset
  - template element
exercise: 'Flagship step 7 (part 1): render the KPI cards and table rows from data.js with createElement or <template>, never innerHTML with data.'
experiment: flagship-ai-dashboard
evidence: []
video_ideas: []
readiness:
  problem: false
  concepts: false
  demo: false
  verified: false
  limits: false
gaps: []
next_action: Read MDN DOM scripting and render one KPI card from data
status: not-started
---
# DOM manipulation

**Level 2 evidence:** Renders the dashboard from data and explains each DOM method used.
**Level 3 evidence:** Explains why textContent is safer than innerHTML (XSS) and measures the cost of re-rendering the whole table.

**Gaps to watch:** innerHTML with untrusted data; querying the DOM inside loops; mixing data and markup strings.
