---
type: domain
code: D1
name: Frontend Foundations
subdomains:
  - Semantic HTML
  - Document structure
  - CSS fundamentals
  - CSS selectors
  - Box model
  - Positioning
  - Flexbox
  - CSS Grid
  - Responsive design
  - Modern CSS features
  - JavaScript fundamentals
  - DOM manipulation
  - Events
  - Asynchronous JavaScript
  - Fetch API
  - HTTP fundamentals
  - Browser rendering
  - Browser developer tools
  - Web standards
  - Git and GitHub
topics:
  - git-github
  - devtools
  - semantic-html
  - css-cascade
  - box-model
  - positioning
  - flexbox
  - css-grid
  - layout-recreation
  - responsive-design
  - modern-css
  - js-fundamentals
  - dom-manipulation
  - events
  - async-javascript
  - fetch-api
  - http-fundamentals
  - browser-rendering
  - web-standards
prerequisites:
  - None. Start here, alongside D2.
  - A code editor, a browser with DevTools, Git installed.
duration: About 12 weeks of focused study spread over cycles 1–4 (4 h/day), then ongoing depth for Level 4.
competencies:
  - Writes semantic, valid HTML with a correct heading outline and landmarks
  - Predicts and debugs the cascade and specificity
  - Builds any common layout with Flexbox and Grid, responsive from 320 px
  - Writes plain JavaScript that renders data to the DOM and handles events, async work and errors
  - Reads HTTP requests and responses in DevTools
  - States browser support for every feature used
  - Works in Git with meaningful commits
assessment_criteria:
  - MDN skill tests passed (Level 2)
  - Flagship features built without a tutorial open (Level 2)
  - A bug found and explained with DevTools on camera (Level 3)
  - Two techniques compared with evidence, e.g. Flexbox vs Grid (Level 3)
  - Browser behaviour explained with the spec section cited (Level 4)
exercises:
  - MDN skill tests for HTML, CSS and JavaScript modules
  - Recreate the AI dashboard layout in plain HTML/CSS (flagship step 5)
  - Render the dashboard from a data array with createElement
  - Sortable, filterable table with one delegated listener
  - Fetch data with loading, empty, HTTP-error and network-error states
projects:
  - Flagship dashboard, plain HTML/CSS/JS (cycles 1–3)
  - A component gallery of 10 UI patterns from the MDN layout cookbook
  - A small fetch-based app on a public API with all states handled
video_ideas:
  - Flexbox vs Grid for a dashboard sidebar (CSS LAB)
  - 'Why your z-index does not work: stacking contexts (CSS LAB)'
  - fetch does not throw on 404 (FRONTEND ENGINEERING)
  - Event delegation explained with one table (FRONTEND ENGINEERING)
  - What Baseline means for the CSS you write (DEVELOPER INSIGHTS)
gaps_to_watch:
  - div-soup instead of semantic elements
  - '!important instead of understanding specificity'
  - px-only, single-width layouts
  - innerHTML with data
  - fetch without error handling
  - features used without checking support
official_docs:
  - mdn-structuring-content
  - mdn-styling-basics
  - mdn-scripting
  - webdev-learn-css
  - webdev-learn-javascript
  - chrome-devtools-docs
books:
  - eloquent-javascript
  - git-pro-book
  - hpbn
courses:
  - the-odin-project
  - freecodecamp
  - javascript30
  - kevinpowell-conquering-responsive-layouts
  - css-for-js-devs
creators:
  - kevin-powell
  - josh-comeau
  - ahmad-shadeed
  - una-kravets
  - wes-bos
  - web-dev-simplified
  - jake-archibald
publish_qualification:
  L1: Can define the property or concept and show where it appears in a real UI → introductions, "what is" Shorts
  L2: Has built it independently in the flagship and passed the MDN skill test → CSS LAB tutorials, recreations
  L3: Can compare alternatives (e.g. Flexbox vs Grid for a sidebar), debug in DevTools, and test edge cases (Defensive CSS) → breakdowns, comparisons
  L4: Can explain the spec or browser behaviour behind it, with sources → deep investigations
---
# D1 Frontend Foundations

Topics in learning order, by stage:

- **Beginner:** [[git-github]] → [[semantic-html]] → [[css-cascade]] → [[box-model]] → [[positioning]] → [[flexbox]] → [[devtools]] → [[js-fundamentals]] → [[dom-manipulation]] → [[events]]
- **Intermediate:** [[css-grid]] → [[layout-recreation]] → [[responsive-design]] → [[async-javascript]] → [[fetch-api]] → [[http-fundamentals]] → [[web-standards]]
- **Advanced:** [[modern-css]] → [[browser-rendering]]

Each topic record carries its prerequisites, resources, exercise, evidence criteria and gaps to watch. When it is studied is set by `cycle` (see docs/roadmap.md).
