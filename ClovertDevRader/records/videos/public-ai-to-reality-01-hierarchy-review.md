---
type: video
title: >-
  I asked AI to design a SaaS dashboard. Here's what its visual hierarchy gets
  right and wrong
series: AI TO REALITY
format: long-form
visibility: public
topic: interface-analysis
level_required: 2
framing: investigation (learning in public)
hook: >-
  I asked AI to design a SaaS dashboard. It looks finished. Let me show you
  where your eye actually goes.
shoot:
  setup: >-
    Screen at 1920×1080, browser zoom 100%, DevTools docked right; OBS scene
    "Screen + cam"; face cam bottom-right; a measurement on screen for every
    criticism
  length: 8–12 min
  shots:
    - >-
      Cold open: the dashboard appears, then a 3-second "where did you look?"
      pause
    - >-
      The prompt and the tool, shown exactly as used (date and version on
      screen)
    - 'What the AI did well, credited first'
    - >-
      Hierarchy problems, each with a measurement (size ratio, contrast ratio)
      or a source (NN/g, WCAG)
    - 'Framed as an investigation: what I am still learning'
    - 'Next video teaser: making it work on a phone'
  b_roll: Blur-and-reveal of regions to show reading order
thumbnail_idea:
  layout: split
  text: RIGHT & WRONG
  sub: 'AI dashboard, measured'
  left_label: AI DESIGN
  right_label: MEASURED
  visual: >-
    The AI dashboard twice: left with yellow ticks on what works, right with
    numbered markers on the hierarchy problems.
  face: 'Recommended: curious expression on the right third'
  generate:
    - Screenshot the AI dashboard at 1440 px
    - Save as app/public/thumbs/public-ai-to-reality-01-hierarchy-review.png
    - >-
      Add the face photo in your editor on top of the exported PNG if you use
      one
    - 'Check the preview here, then run npm run thumbs'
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
First public video candidate. Framed as an investigation (BR-03). Every criticism needs a measurement or source on screen (contrast ratio, size ratio, NN/g/WCAG reference). It must also credit what the AI did well (ID-04: no automatic superiority or inferiority).
