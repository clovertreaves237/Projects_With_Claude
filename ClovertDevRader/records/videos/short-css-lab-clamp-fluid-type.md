---
type: video
title: 'CSS LAB: fluid type with clamp() in 60 seconds'
series: CSS LAB
format: short
visibility: public
topic: responsive-design
level_required: 2
framing: demonstration
hook: Three media queries. Or one line.
shoot:
  setup: >-
    Vertical 1080×1920: phone-sized browser window (DevTools device toolbar, 390
    px) recorded with OBS vertical canvas; face cam top third
  length: 30–45 s
  shots:
    - '0–3 s: three media queries on screen, struck through'
    - '3–15 s: type it: font-size: clamp(1rem, 2.5vw + 0.5rem, 2rem)'
    - '15–35 s: drag the viewport, the heading scales smoothly'
    - '35–45 s: one-line rule, and check zoom to 200%'
  b_roll: None
thumbnail_idea:
  layout: code
  text: NO MEDIA QUERIES
  sub: Fluid type in one line
  code: 'font-size: clamp(1rem, 2.5vw + .5rem, 2rem);'
  visual: 'Cover frame: the clamp() line large, with a heading growing beside it.'
  face: 'No'
  generate:
    - 'Shorts use a 9:16 cover frame: export it with npm run thumbs'
    - 'In the YouTube app, pick it as the cover or choose the matching frame'
readiness_checks:
  problem: false
  concepts: false
  demo: false
  verified: false
  limits: false
status: idea
script: ''
recording: ''
editing: ''
thumbnail: ''
publish_date: ''
link: ''
gaps_found: []
---
One idea: replace three media queries with one clamp() on the type scale.
