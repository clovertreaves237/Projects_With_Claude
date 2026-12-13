---
type: domain
code: D4
name: Engineering Quality
subdomains:
  - Accessibility
  - Semantic implementation
  - WCAG
  - Keyboard navigation
  - Screen reader considerations
  - Responsive testing
  - Cross browser compatibility
  - Web performance
  - Core Web Vitals
  - Lighthouse
  - Rendering performance
  - Image optimisation
  - Code quality
  - Debugging
  - Testing
  - Security fundamentals
  - Maintainability
  - Error handling
  - Loading states
  - Empty states
  - Failure states
topics:
  - accessibility-fundamentals
  - keyboard-navigation
  - interface-states
  - testing-fundamentals
  - web-performance
  - engineering-evaluation
  - debugging
  - error-handling
  - security-fundamentals
  - code-quality
  - image-optimisation
  - responsive-testing
  - screen-readers
  - rendering-performance
prerequisites:
  - D1 semantic HTML and CSS layout at Level 2
  - D1 JavaScript, DOM and events at Level 1–2
duration: About 8 weeks over cycles 2–4, then applied to every project.
competencies:
  - Tells whether an interface is merely attractive or engineered well, with evidence (brief Domain 4)
  - Finds and fixes WCAG A/AA failures, including keyboard and screen-reader issues
  - Measures LCP, INP and CLS and connects them to causes
  - Designs loading, empty and failure states
  - Debugs with breakpoints and profiles
  - Spots XSS and other common frontend security issues
  - Writes tests and keeps code lint-clean
assessment_criteria:
  - Easy Checks and keyboard test passed on the flagship (Level 2)
  - Lighthouse before/after with median of 3 runs (Level 2)
  - A failure explained with its WCAG criterion and user impact (Level 3)
  - Engineering evaluation table comparing AI vs engineered (Level 3)
  - A performance problem traced to its cause in a profile (Level 4)
exercises:
  - W3C Easy Checks on the AI original and the recreation
  - Full keyboard-only run of the flagship
  - NVDA run of the flagship
  - Lighthouse ×3 median, before and after
  - Debugging log with breakpoints only
  - XSS demo and fix
projects:
  - Engineering evaluation of the flagship (steps 8–11)
  - An accessibility and performance audit of a public site, with a fix list
video_ideas:
  - 'Is it engineered or just attractive? (FRONTEND ENGINEERING / private #3)'
  - ':focus-visible: do not remove the outline (CSS LAB Short)'
  - I tested this AI dashboard with a screen reader (AI TO REALITY)
  - Lighthouse score vs real users (FRONTEND ENGINEERING)
gaps_to_watch:
  - Trusting automated accessibility scores alone
  - 'outline: none'
  - Chasing the Lighthouse score instead of metrics
  - Only the happy path designed
  - innerHTML with data
  - Errors swallowed silently
official_docs:
  - webdev-learn-a11y
  - wcag22-quickref
  - wai-aria-apg
  - webdev-learn-performance
  - webdev-vitals
  - mdn-web-security
  - webdev-learn-testing
books:
  - inclusive-components
courses:
  - webdev-learn-a11y
  - webdev-learn-performance
  - webdev-learn-images
  - webdev-learn-testing
creators:
  - sara-soueidan
  - adrian-roselli
  - harry-roberts
  - addy-osmani
publish_qualification:
  L1: Can explain what the quality attribute is and why it matters → awareness videos framed as learning
  L2: Has tested and fixed it in the flagship with tools → "how I tested" walkthroughs
  L3: Can show user impact, cite WCAG or metric definitions and compare approaches → audits, AI-code evaluations
  L4: Can explain browser and assistive-technology behaviour behind the issue → investigations
---
# D4 Engineering Quality

Topics in learning order, by stage:

- **Beginner:** [[accessibility-fundamentals]] → [[keyboard-navigation]] → [[interface-states]] → [[testing-fundamentals]]
- **Intermediate:** [[web-performance]] → [[engineering-evaluation]] → [[debugging]] → [[error-handling]] → [[security-fundamentals]] → [[code-quality]] → [[image-optimisation]] → [[responsive-testing]] → [[screen-readers]]
- **Advanced:** [[rendering-performance]]

Each topic record carries its prerequisites, resources, exercise, evidence criteria and gaps to watch. When it is studied is set by `cycle` (see docs/roadmap.md).
