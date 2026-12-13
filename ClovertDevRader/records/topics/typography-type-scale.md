---
type: topic
name: Typography and type scale
domain: D2
stage: beginner
cycle: 1
sequence: 4            # order within the learning cycle (optional)
prerequisites: [visual-hierarchy]
level_current: null
level_target: 2
resources: [webdev-learn-design-typography, practical-typography-ten-minutes, typescale-tool]
concepts: [font size and line height, line length, font weight for hierarchy, modular scale ratios, limiting font sizes, readable contrast, CSS custom properties for a scale]
exercise: Audit every font size in the AI dashboard, then replace them with one modular scale (try 1.2 / 1.25 / 1.333) defined as CSS custom properties. Record which ratio suits data-dense UIs and why.
experiment: flagship-ai-dashboard
evidence: []
video_ideas: [short-css-lab-one-type-scale]
readiness: {problem: false, concepts: false, demo: false, verified: false, limits: false}
gaps: []
next_action: Read Typography in Ten Minutes and list every font size used in the AI dashboard
status: not-started
---
# Typography and type scale

**Level 2 evidence:** the dashboard uses at most about 6 sizes from one scale; you can explain why you chose that ratio.
**Gaps to watch:** choosing a ratio without testing it on real data tables; using px everywhere with no reason; contrast failures in muted text (check with [[webaim-contrast-checker]]).
**Can wait:** fluid type (clamp) moves to week 3 (responsive).
