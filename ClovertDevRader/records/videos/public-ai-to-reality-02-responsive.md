---
type: video
title: 'AI TO REALITY 02: making the AI dashboard work on a phone'
series: AI TO REALITY
format: long-form
visibility: public
topic: responsive-design
level_required: 2
framing: demonstration
hook: 'The AI dashboard looks great on a laptop. On a phone, this happens.'
shoot:
  setup: >-
    Screen at 1920×1080, browser zoom 100%, DevTools docked right; OBS scene
    "Screen + cam"; DevTools device toolbar at 390 px; a real phone recording
    for the cold open if possible
  length: 8–12 min
  shots:
    - 'Cold open: the AI original on a 390 px screen, horizontal scroll visible'
    - 'Find the cause: fixed widths, a rigid grid, unscaled type'
    - 'Mobile-first rewrite: intrinsic Grid (auto-fit, minmax)'
    - 'Type on clamp(), with the formula explained once'
    - '320 → 1440 px drag, no horizontal scroll'
    - 'Limits: what was not tested (real devices, zoom 200%)'
  b_roll: Viewport dragged slowly from narrow to wide
thumbnail_idea:
  layout: split
  text: BROKEN ON MOBILE
  sub: Fixed with Grid + clamp()
  left_label: AI · 390 PX
  right_label: FIXED
  device: phone
  visual: >-
    Two phone frames: left with content spilling off the edge, right with a
    clean single-column layout.
  face: Optional
  generate:
    - Screenshot both versions in the device toolbar at 390 px
    - >-
      Save the fixed one as
      app/public/thumbs/public-ai-to-reality-02-responsive.png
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
Flagship step 6. Show the AI original at 390 px, then the mobile-first fix with clamp() and intrinsic Grid.
