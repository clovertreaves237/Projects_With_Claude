---
type: topic
name: Spacing systems
domain: D2
stage: beginner
cycle: 1
sequence: 5            # order within the learning cycle (optional)
prerequisites: [visual-hierarchy]
level_current: null
level_target: 2
resources: [webdev-learn-css-spacing, m3-grids-spacing, nngroup-gestalt-proximity]
concepts: [base unit (4 or 8 px), spacing scale tokens, proximity and grouping, internal ≤ external rule, gap vs margin, consistency]
exercise: Measure every gap in the AI dashboard with DevTools, list the distinct values, then define a spacing scale (e.g. 4/8/12/16/24/32/48) and map each element onto it.
experiment: flagship-ai-dashboard
evidence: []
video_ideas: [public-ai-to-reality-01-hierarchy-review]
readiness: {problem: false, concepts: false, demo: false, verified: false, limits: false}
gaps: []
next_action: Count the distinct spacing values in the AI dashboard
status: not-started
---
# Spacing systems

**Level 2 evidence:** the recreation uses only scale tokens, and you can explain the grouping with proximity.
**Gaps to watch:** a spacing scale on paper that isn't applied in the CSS; confusing padding with margin; margin collapse surprises (see [[box-model]]).

**Recommended first (not required):** [[box-model]] basics help when measuring gaps, but week 1 only needs DevTools measurements.
