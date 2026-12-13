---
type: video
title: 'Event delegation: one listener for a whole table'
series: FRONTEND ENGINEERING
format: long-form
visibility: public
topic: events
level_required: 3
framing: analysis
hook: >-
  This table has hundreds of rows and one click listener. Here is why that is
  the better design.
shoot:
  setup: >-
    Screen at 1920×1080, browser zoom 100%, DevTools docked right; OBS scene
    "Screen + cam"; editor and browser split 50/50; DevTools Event Listeners
    panel visible
  length: 8–10 min
  shots:
    - 'Version A: a listener per row; count them in DevTools'
    - 'Add rows dynamically: the new rows do not respond'
    - 'Version B: one listener on the table with event.target.closest()'
    - 'Add rows again: everything works'
    - 'Keyboard support: buttons, not clickable rows'
    - 'Trade-offs: when delegation is the wrong choice'
  b_roll: Listener count dropping from many to one
thumbnail_idea:
  layout: code
  text: ONE LISTENER
  sub: for the whole table
  code: |-
    table.addEventListener('click', (e) => {
      const row = e.target.closest('tr');
    });
  visual: >-
    A code card with the closest() line highlighted in yellow, over a faint
    table.
  face: Optional
  generate:
    - 'No screenshot needed: the template sets the code in JetBrains Mono'
    - 'Check the preview here, then run npm run thumbs'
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
Compare one listener per row with delegation: behaviour with added rows, listener count, keyboard support.
