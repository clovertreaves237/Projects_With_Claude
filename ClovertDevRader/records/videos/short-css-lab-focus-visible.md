---
type: video
title: 'CSS LAB: :focus-visible, and why you must not remove the outline'
series: CSS LAB
format: short
visibility: public
topic: keyboard-navigation
level_required: 2
framing: demonstration
hook: Press Tab on this dashboard. Where are you?
shoot:
  setup: >-
    Vertical 1080×1920: phone-sized browser window (DevTools device toolbar, 390
    px) recorded with OBS vertical canvas; face cam top third; key-press overlay
    on
  length: 30–45 s
  shots:
    - '0–3 s: Tab, Tab, Tab, nothing visible'
    - '3–15 s: find outline: none in the CSS'
    - '15–30 s: replace it with :focus-visible and a 3:1 contrast ring'
    - '30–45 s: Tab again, the ring follows; mouse clicks stay clean'
  b_roll: None
thumbnail_idea:
  layout: code
  text: KEEP THE OUTLINE
  sub: Tab through your UI
  code: |-
    :focus-visible {
      outline: 3px solid #FBBF24;
    }
  visual: >-
    Cover frame: a button with a thick yellow focus ring, and "outline: none"
    struck through behind it.
  face: 'No'
  generate:
    - 'Shorts use a 9:16 cover frame: export it with npm run thumbs'
    - Pick it as the cover in the YouTube app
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
Tab through the AI dashboard (focus invisible), then fix it with :focus-visible and 3:1 contrast.
