---
type: video
title: 'DESIGN EVOLUTION: fixing an AI dashboard''s colour palette'
series: DESIGN EVOLUTION
format: long-form
visibility: public
topic: colour-theory-contrast
level_required: 3
framing: analysis
hook: >-
  This AI-generated palette looks polished. Let's measure whether people can
  actually read it.
shoot:
  setup: >-
    Screen at 1920×1080, browser zoom 100%, DevTools docked right; OBS scene
    "Screen + cam"; face cam bottom-right for intro, verdict and limitations
  length: 10–14 min
  shots:
    - 'Cold open: AI dashboard full screen, slow zoom onto the faintest label'
    - 'DevTools colour picker on that label: contrast ratio read out live'
    - >-
      WebAIM Contrast Checker: every text/background pair from the dashboard,
      ratios in a table
    - >-
      Define colour roles (text, muted, surface, accent, danger) as custom
      properties in tokens.css
    - Rebuild from the brand colours; re-measure each pair on screen
    - Before/after side by side at the same zoom
    - 'On camera: what this does not prove (one screen, one tool, one date)'
  b_roll: Close-ups of swatches and the ratio badge changing from fail to pass
thumbnail_idea:
  layout: split
  text: FIX THE PALETTE
  sub: 'Measured, not guessed'
  left_label: AI
  right_label: ENGINEERED
  visual: >-
    Left: the AI dashboard greyed out with a red cross on a low-contrast label.
    Right: the rebuilt palette with a ratio badge that passes.
  face: 'Optional: right edge, looking at the right panel'
  generate:
    - Screenshot the same region of both versions at 1440 px
    - >-
      Save them as app/public/thumbs/design-evolution-01-colour.png (or keep the
      wireframe)
    - 'Check the preview here, then run npm run thumbs'
    - 'Check it at 168 px wide: the words must still read'
readiness_checks:
  problem: false
  concepts: false
  demo: false
  verified: false
  limits: true
status: scripting
script: ''
recording: ''
editing: ''
thumbnail: ''
publish_date: ''
link: ''
gaps_found: []
---
Measured contrast failures, colour roles and a rebuilt palette from the brand colours.
