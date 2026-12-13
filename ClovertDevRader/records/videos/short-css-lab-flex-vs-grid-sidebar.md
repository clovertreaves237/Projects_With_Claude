---
type: video
title: Flexbox or Grid for a dashboard layout?
series: CSS LAB
format: short
visibility: public
topic: css-grid
level_required: 3
framing: analysis
hook: 'Same dashboard layout, built twice. Only one of them survives a new column.'
shoot:
  setup: >-
    Vertical 1080×1920: phone-sized browser window (DevTools device toolbar, 390
    px) recorded with OBS vertical canvas; face cam top third
  length: 45–60 s
  shots:
    - '0–3 s: two identical layouts side by side'
    - '3–20 s: the Flex version, code on screen'
    - '20–40 s: the Grid version, code on screen'
    - '40–55 s: add a column, one breaks'
    - '55–60 s: the trade-off in one sentence'
  b_roll: Overlays toggling
thumbnail_idea:
  layout: split
  text: WHICH ONE?
  sub: Same layout, built twice
  left_label: FLEX
  right_label: GRID
  visual: >-
    Cover frame: the same sidebar layout twice with the Flex and Grid overlays
    on.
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
script: null
recording: null
editing: null
thumbnail: null
publish_date: null
link: null
gaps_found: []
---
Needs Level 3 on flexbox and css-grid: one shell built both ways, with the trade-off stated in one sentence.
