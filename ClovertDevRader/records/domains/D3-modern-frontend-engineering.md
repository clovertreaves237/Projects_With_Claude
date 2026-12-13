---
type: domain
code: D3
name: Modern Frontend Engineering
subdomains:
  - Component architecture
  - Reusable components
  - State management
  - React
  - TypeScript
  - Routing
  - Forms
  - Data fetching
  - API integration
  - Component composition
  - Server and client rendering concepts
  - Next.js
  - Vite
  - Tailwind CSS
  - CSS Modules
  - Design system implementation
  - Storybook
  - Testing
  - Application structure
  - Maintainability
  - Build systems
  - Package management
  - Frontend deployment
topics:
  - package-build-tools
  - react-fundamentals
  - component-composition
  - react-state
  - forms
  - data-fetching
  - routing
  - typescript
  - application-structure
  - tailwind-css
  - css-modules
  - design-system-implementation
  - storybook
  - frontend-testing
  - rendering-strategies
  - nextjs
  - frontend-deployment
prerequisites:
  - 'D1 JavaScript fundamentals, DOM and events at Level 2 (BR-09: fundamentals before frameworks)'
  - D1 Git and GitHub at Level 2
  - 'One framework at a time: React → TypeScript → Tailwind → Next.js'
duration: About 16 weeks over cycles 4–9, one technology at a time.
competencies:
  - Breaks a UI into well-bounded, reusable components
  - Keeps one source of truth for state and derives the rest
  - Fetches data with loading, error and race-condition handling
  - Types an app strictly, including API data
  - Styles with Tailwind and explains when CSS Modules or plain CSS fit better
  - Tests at unit, component and end-to-end levels
  - Chooses a rendering strategy with evidence
  - Deploys and explains the build output
assessment_criteria:
  - React port of the flagship built independently (Level 2)
  - A state or data-fetching bug explained and fixed (Level 3)
  - Tailwind vs CSS Modules vs plain CSS compared on the same components (Level 3)
  - Rendering strategies measured on a real page (Level 4)
exercises:
  - react.dev challenges for every Learn chapter
  - Thinking in React applied to the flagship
  - useEffect fetching with race-condition handling, then TanStack Query
  - Strict TypeScript conversion with no any
  - Same components in Tailwind and CSS Modules
projects:
  - Flagship React + Tailwind port (separate video, per ARCHITECTURE D4)
  - Typed component library documented in Storybook
  - One flagship page in Next.js, measured against the Vite version
video_ideas:
  - 'Vanilla JS vs React: the same dashboard (FRONTEND ENGINEERING)'
  - AI-generated React overuses useEffect (AI TO REALITY)
  - Tailwind vs CSS Modules on one component (CSS LAB)
  - Client vs server rendering, measured (FRONTEND ENGINEERING)
gaps_to_watch:
  - Learning React before the DOM
  - Duplicated or derived state stored
  - Fetching in effects without cleanup
  - any in TypeScript
  - Tailwind without CSS understanding
  - Next.js before React
official_docs:
  - react-learn
  - typescript-handbook
  - vite-guide
  - tailwind-docs
  - nextjs-learn
  - vitest-guide
books:
  - atomic-design
courses:
  - react-learn
  - nextjs-learn
  - joy-of-react
  - epic-react
  - total-typescript
  - master-dev
creators:
  - josh-comeau
  - kent-c-dodds
  - dan-abramov
  - matt-pocock
  - web-dev-simplified
  - theo
publish_qualification:
  L1: Can say what the tool is for and which problem it solves → "I'm learning React" logs
  L2: Has built the flagship feature with it independently → build-along tutorials
  L3: Can compare it with alternatives, debug it and test it → comparisons, AI-code evaluations
  L4: Can explain its internals (rendering, reconciliation, compiler output) with sources → deep dives
---
# D3 Modern Frontend Engineering

Topics in learning order, by stage:

- **Beginner:** [[package-build-tools]] → [[react-fundamentals]] → [[frontend-deployment]]
- **Intermediate:** [[component-composition]] → [[react-state]] → [[forms]] → [[data-fetching]] → [[routing]] → [[typescript]] → [[application-structure]] → [[tailwind-css]] → [[css-modules]] → [[storybook]] → [[frontend-testing]]
- **Advanced:** [[design-system-implementation]] → [[rendering-strategies]] → [[nextjs]]

Each topic record carries its prerequisites, resources, exercise, evidence criteria and gaps to watch. When it is studied is set by `cycle` (see docs/roadmap.md).
