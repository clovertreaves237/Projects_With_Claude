---
type: domain
code: D6
name: Software Architecture and Product Thinking
subdomains:
  - Requirements analysis
  - User needs
  - Problem definition
  - Component boundaries
  - Separation of concerns
  - Software architecture
  - Frontend architecture
  - State architecture
  - Data flow
  - API design principles
  - Design decisions
  - Technical trade offs
  - Scalability
  - Maintainability
  - Product thinking
  - User centred development
  - Feature prioritisation
  - Software quality
topics:
  - problem-definition
  - design-decisions-tradeoffs
  - separation-of-concerns
  - state-architecture
  - api-design
  - product-thinking
  - frontend-architecture
  - software-quality
prerequisites:
  - D3 React and state at Level 2
  - Practice with real decisions in the flagship
duration: About 4 weeks over cycles 4–8; grows out of D3/D4 practice (ARCHITECTURE §5.2).
competencies:
  - Turns a vague request into user needs and acceptance criteria
  - Records decisions with options and trade-offs (ADRs)
  - Draws clear component and data boundaries
  - Decides where each kind of state lives
  - Prioritises with an explicit method
assessment_criteria:
  - A product brief with user needs for the flagship (Level 2)
  - Three ADRs for real decisions (Level 3)
  - An architecture document evaluated against quality attributes (Level 4)
exercises:
  - Flagship product brief
  - ADRs for flagship decisions
  - State classification and data-flow diagram
  - Mock API spec for the flagship
projects:
  - Architecture document for the React flagship
  - Technical-debt review after the port
video_ideas:
  - 'Why I chose Grid for the dashboard shell: an ADR (FRONTEND ENGINEERING)'
  - Where should this state live? (FRONTEND ENGINEERING)
gaps_to_watch:
  - Solutions disguised as requirements
  - '"Best practice" as the only reason'
  - Big-company architecture in small apps
official_docs:
  - govuk-user-research
  - adr-github
  - azure-api-design
books:
  - philosophy-software-design
  - shape-up
  - inspired-book
courses: []
creators:
  - dan-abramov
  - kent-c-dodds
publish_qualification:
  L1: Can name the concept and the problem it addresses → learning logs
  L2: Has applied it to the flagship with written artefacts (brief, ADR) → walkthroughs of decisions
  L3: Can compare architectural options with trade-offs and evidence → architecture analyses
  L4: Can evaluate architectures against quality attributes for others' systems → case studies
---
# D6 Software Architecture and Product Thinking

Topics in learning order, by stage:

- **Beginner:** [[problem-definition]]
- **Intermediate:** [[design-decisions-tradeoffs]] → [[separation-of-concerns]] → [[state-architecture]] → [[api-design]] → [[product-thinking]]
- **Advanced:** [[frontend-architecture]] → [[software-quality]]

Each topic record carries its prerequisites, resources, exercise, evidence criteria and gaps to watch. When it is studied is set by `cycle` (see docs/roadmap.md).
