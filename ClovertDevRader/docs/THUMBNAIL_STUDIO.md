# Thumbnail Studio

Brief: "Clover Dev Radar: Professional AI Thumbnail Studio" (2026-12-18). Written 2026-12-18.
Route: `#/studio` (sidebar → Publish → Thumbnail Studio). Code: `app/src/views/Studio.jsx`, `app/src/studio/`,
`scripts/lib/studio-api.mjs`, `schema/platforms.json`.

**Decisions approved 2026-12-18:** no API keys for now; (1) image generation **option A**: rendered locally from the
brand template, not AI; (2) concepts **rule-based**; (3) storage in `studio/<project>/` approved; (4) ML dependencies
investigated (§10), then **MediaPipe approved and added** the same day (face detection, person cutout, on the device);
(5) build everything that needs no key now.

What it is **not**: it does not generate AI images, does not call any AI or paid service, and its scores do not
predict click-through. The interface says this where it matters (Generate, Evaluate, the library).

---

## 1. Thumbnail functionality before this work

| Part | What it did |
|---|---|
| `components/Thumbnail.jsx` | One brand template in React (4 layouts: big-text, split, number, code), sized in container units. |
| `thumbnail_idea` in `records/videos/*.md` | Hand-written text, layout, labels, visual and "how to make it" steps per video. |
| Idea bank | Live preview of that template per idea. Also used in the Publish dialog and the archive. |
| `npm run thumbs` | Puppeteer screenshots of `#/thumb/<slug>` → `media/thumbnails/<slug>.png` (1280×720, shorts 1080×1920). Needs the dev server; public ideas only. |
| AI | None. No API, no keys, no prompts, no image processing, no in-browser export. |

All of this is unchanged. The Idea bank detail now also links to **Design it in Thumbnail Studio →**, which starts a
project pre-filled from the video (title, topic, hook, series; vertical formats get Instagram and TikTok outputs) and
offers the video's own `thumbnail_idea` as the first concept ("From the idea bank").

## 2. Architecture

```
Studio.jsx  (library · workspace with 6 stages)
 ├─ studio/concepts.js   rule-based concepts + the 4 variation styles
 ├─ studio/render.js     layer document → Canvas 2D (build from a concept, draw, resize, fit)
 ├─ studio/Editor.jsx    canvas with selection/move/resize + tools, properties, layers, adjustments
 ├─ studio/evaluate.js   technical, visual, content and platform checks; scores; one-click fixes
 ├─ studio/exporter.js   PNG/JPG/WebP encoding, file-size fitting, verification, zip writer
 ├─ studio/store.js      dev server files, or IndexedDB in the static build
 ├─ studio/vision.js     MediaPipe, on the device: face detection, person cutout (loaded on first use)
 ├─ studio/upscale.js    UpscalerJS ESRGAN-slim ×2/×4, on the device (loaded on first use)
 ├─ studio/fonts.js      the Studio-only typefaces (Fontsource, OFL)
 └─ studio/controls.jsx  form controls (brand-palette swatches, sliders, tabs)
schema/platforms.json    platform specs (configurable, with source and status)
scripts/lib/studio-api.mjs  /api/studio routes in the existing dev-server plugin
```

**One document drives everything.** A design is JSON: `{ w, h, bg, dots, adjust, layers[] }`. Layer kinds: `text`,
`image`, `shape` (rect, ellipse, ring, arrow), `gradient`, `code`, `screen` (before/after panel), `mark` (radar mark).
The editor changes the document, the canvas draws it, the evaluator measures it and the exporter encodes it. So
**the exported file is always the edited image**. The untouched render is kept as `original` and is a separate
download.

Dependencies (all approved 2026-12-18, all free licences, all lazy-loaded so the rest of the site never downloads them):
`@mediapipe/tasks-vision` (Apache-2.0: faces, cutout), `upscaler` + `@upscalerjs/esrgan-slim` + `@tensorflow/tfjs` (MIT / Apache-2.0:
AI upscaling), and ten Fontsource font packages (SIL OFL). Models and runtimes are served from the app (`app/public/mediapipe/`,
`app/public/upscaler/`), so photos never leave the device and nothing is fetched from a CDN. The browser does the drawing (Canvas 2D), filters (`ctx.filter`, with a pixel fallback),
encoding (`canvas.toBlob`) and fonts (the site's own self-hosted fonts).

## 3. Workflow

| Stage | What happens |
|---|---|
| 1 Brief | Video title (required), topic (from the curriculum), what it teaches, audience, industry/series, visual direction, platform outputs, adaptive or unified (when several outputs), optional creator photo, screenshot and reference image. "See concepts" names and saves the project. |
| 2 Concepts | 5–6 concepts from the brief: Before and after, Visual breakdown, Code reveal (when a known code term is found), Curiosity, Educational, Presenter (when a photo was added), plus "From the idea bank" when the project started from a video. Each shows a live preview, an editable headline and supporting text, composition, subject, background, colour, appeal and a per-platform fit. **More concepts** gives alternatives. |
| 3 Generate | Pick styles (Minimalist educational, High-contrast cinematic, Bold editorial, Curiosity-driven). One design per style per output, rendered locally (labelled "not AI-generated"). Per design: Edit, Evaluate, Export, re-render (edits lost, after a confirm), delete. "+ Blank canvas" per output. |
| 4 Edit | The editor (§6). |
| 5 Evaluate | Run the checks on one design or **Compare all** side by side (§7). |
| 6 Export | Export panel and history (§8). |

Top bar on every stage: Undo, Redo, Preview (in a generic feed, at small sizes, full size), Evaluate, Export.
**Saving:** automatic, 1.2 s after each change, once the project has a name. The bar says where ("Saved in
studio/<slug>/", "Saved in this browser", "Unsaved changes…").

**Several platforms.**
- *Platform-adaptive* (default): each output gets the composition built for its shape. Vertical outputs stack the
  parts inside the profile-grid crop with a larger headline. A code panel longer than three lines becomes a big
  headline on a vertical cover.
- *Unified*: the first output's composition, scaled uniformly and centred into every other size, so the design is
  identical everywhere. Landscape into 9:16 leaves the design small in the middle, which is the trade-off; the
  evaluator's small-size check shows it.

**Phones.** The stages scroll sideways; the editor stacks canvas, toolbar and one panel at a time (Add, Properties,
Layers, Adjust) instead of squeezing three columns. The three-column editor starts at 1280 px.

## 4. Platforms and specifications

All values are in `schema/platforms.json`. Each platform has `status` (`official` or `unverified`), `source` and a
`note`. Every check that uses an unverified value says so, and **an unverified platform cannot score 100**
("Platform spec verified" is *Needs improvement* until someone confirms the values on the platform's own page).

| Output | Size | Ratio | Formats | Max size | Crop / overlays | Status |
|---|---|---|---|---|---|---|
| YouTube · Video thumbnail | 1280×720 (min width 640) | 16:9 | JPG, PNG | 2 MB | Studio convention: keep text off the bottom-right duration badge | **Official** ([YouTube Help](https://support.google.com/youtube/answer/72431); size from the current page; formats and 2 MB from the same page as archived 2022-06-30) |
| Facebook · Landscape video | 1280×720 | 16:9 | JPG, PNG | 10 MB | – | Unverified ([Ayrshare guide](https://www.ayrshare.com/docs/media-guidelines/facebook-pages)) |
| Facebook · Reel | 1080×1920 | 9:16 | JPG, PNG | 10 MB | – | Unverified |
| Instagram · Reel cover | 1080×1920 | 9:16 | JPG | – | Profile grid 3:4 centre (guides disagree: 1:1, 3:4, 4:5) | Unverified ([Hootsuite](https://blog.hootsuite.com/instagram-reels-cover/)) |
| TikTok · Video cover | 1080×1920 | 9:16 | JPG, PNG | – | Profile grid 3:4 centre | Unverified ([Buffer](https://buffer.com/free-tools/image-resizer/tiktok)); sources disagree on whether a custom image can be uploaded |
| Twitch · Video / highlight | 1280×720 (min 1280) | 16:9 | JPG, PNG | – | – | Unverified ([Recraft, quoting Twitch's Channel Page Guide](https://www.recraft.ai/blog/twitch-banner-size)) |

YouTube Shorts cannot take a custom thumbnail like long-form videos (official page), so there is no Shorts output.
**To update a spec:** edit the JSON. Only change `status` to `official` after reading the platform's own page, and
put that page in `source`.

## 5. Image generation

**Today (option A):** "Generate" builds a layer document from the chosen concept, a style and the output size, using
the brand template's layouts, and draws it in the browser. Real photos and screenshots from the brief are placed into
it (Presenter, the "after" screen). This is design rendering, not AI image generation, and the UI says so on the
Generate stage and in the library.

**Adding an AI provider later** needs your approval first (key, cost, terms). It slots in at the same point: a
provider returns an image, which becomes an `image` layer (role `subject` or a full-bleed background) inside the same
document. So editing, evaluation, export and the library work unchanged. The key would stay on the dev server
(`.env`), never in the static build. Nothing of this exists yet.

## 6. Editing

| Area | Built (all edit the real document; undo/redo per design, up to 100 steps) |
|---|---|
| Composition | Click / Shift+click (or Shift+click in Layers) to select one or several; drag to move with **smart guides** that snap to the canvas edges and centre, the margin and every other layer's edges and centre; 8 handles to resize (Shift keeps the shape); a **rotation handle** (Shift snaps to 15°); **align** (left, centre, right, top, middle, bottom: to the canvas for one layer, to the selection for several) and **distribute** (three or more); layers panel with **drag to reorder**, show/hide, lock; copy / cut / paste (also across designs), duplicate, delete; **zoom** Fit to 400 % (buttons, Ctrl+wheel, Ctrl+/−/0) with scrolling; full keyboard control and a **shortcut sheet** (?). |
| Typography | **13 fonts** (the site's three + Anton, Bebas Neue, Archivo Black, Oswald, Montserrat, Poppins, Inter, Space Grotesk, Playfair Display, Roboto Slab), chosen in a picker that shows each in its own face, grouped Brand / Impact / Condensed / Sans / Serif; weights limited to what each font really has (no fake bold) and letter spacing reset for condensed faces; **type on the canvas** (double-click); size, **Fit to box**, weight, letter spacing, line height, alignment, upper case; colour or **gradient fill**; **accent any words** (pick them); **highlighter** behind each line; background pill; outline or **hollow** (outline-only) text; shadow. Corner handles scale the type; side handles change the wrapping width. |
| Image | Add from your computer, **drag and drop** onto the canvas or **paste** from the clipboard (downscaled to 2560 px, kept local); replace, fill or fit, crop, focus point; **looks** (Natural, Vivid, Punchy, Cinematic, Mono, Warm, Cool, Faded) plus brightness/contrast/saturation/blur; **drop shadow** (follows a cutout's outline), **sticker outline**, border, corner radius, mirror and **vertical flip**; **AI upscaling ×2/×4** (§6.1); "main subject" role. Any layer: opacity and **blend mode** (multiply, screen, overlay, soft light, luminosity). |
| Whole image | Brightness, contrast, saturation, exposure (EV, pixel operation), sharpness (unsharp kernel), blur, **Auto contrast** (measures the tonal spread and stretches it), reset. |
| Creative | Tool groups: text presets (headline, impact headline, subtitle, label, marker text), shapes (rectangle, circle, arrow, ring, gradient overlay, **spotlight**), elements (code panel, before/after screens, radar mark, brand corner); background solid / linear / radial with dot grid, **background photo** (blur, dim, look, focus: background replacement), **vignette**; glow. |
| Brand kit | Colour choices are limited to the site palette (plus the two signal colours the existing template uses), the site's fonts, the brand corner. |
| Guides and feedback | Safe-area overlay (margin, platform crop, YouTube badge zone, detected faces); small view at 160 / 110 px **with a squint test** (blurred, grey); a **live score** in the toolbar while you edit (the evaluator, debounced; file size is measured in Evaluate); **focus mode** (the editor fills the window). |

**Workspace layout.** A context toolbar on top shows the actions for what is selected (font, size, case, alignment,
Fit to box for text; remove background, upscale, frame the face for photos; align and distribute for several), then
zoom, guides, small view, focus mode and shortcuts. Below it: tools (left), the canvas on a pasteboard (centre),
properties / layers / adjust (right) with collapsible sections. On phones the toolbar is one row that scrolls sideways,
and the panels sit under the canvas as tabs (Add, properties, Layers, Adjust).

**6.1 AI upscaling.** UpscalerJS 1.0 with the ESRGAN-slim models, on the device (TensorFlow.js, WebGL when available).
It picks ×4 when the result stays within 2560 px, otherwise ×2, and refuses when the image is already large. A cutout
keeps its transparency (the model works on RGB; the original alpha is scaled up and re-applied). The result is a new
image next to the original (`<id>-x4`), with faces and cutout data carried over. The evaluator's **Image quality**
check offers "Upscale ×2/×4 on this device" as its one-click fix when an image is drawn larger than its pixels.

**On-device vision (MediaPipe):**

| Tool | What it does |
|---|---|
| Face detection | Runs as soon as a photo is added (brief or editor). Faces are stored with the image (fractions of the image, so they survive resizing). The brief says "1 face found"; the editor outlines faces in green when Safe areas is on. |
| Face-aware composition | Presenter layouts frame the photo on the face (eyes kept in view); **Frame the face** re-centres a photo layer on it. |
| Smart positioning | **Move text off faces** moves any text that covers a face to the side with more room (also a one-click fix in Evaluate). |
| Person cutout / background removal | **Cut out the person** (brief) or **Remove background** (editor) makes a transparent PNG with a softened edge, kept next to the original; **Restore background** switches back. |
| Background replacement | A cut-out person stands on the brand background (Presenter concept), or on any background you set. |

Built without models: automatic text placement
(every layout sizes its headline to fit, at most 3 lines, no broken words), auto contrast, multiple variations,
reusable layouts (the concept layouts). Saving your own templates is a next step (§14).

## 7. Evaluation and scoring

Every check has a **basis**: *measured* (from the document or its pixels), *rule-based* (written rules, an estimate,
not a judgement of taste), or *spec* (compared with `schema/platforms.json`, marked official or unverified).
Statuses: **Pass**, **Needs improvement**, **Fail**, Not applicable. Click a check for what was found and what to
do; many have a one-click **Fix**, and "Show on canvas" selects the layer in the editor.

| Category | Checks |
|---|---|
| Technical | Dimensions, aspect ratio, file format (the export format you chose), file size (the actual encoded file), resolution, nothing cut off at the edges. |
| Visual | Text contrast per text element (rendered without the text, the pixels under the glyphs sampled; 10th-percentile ratio, target 4.5:1; an outline counts), visual hierarchy (headline ≥ 1.6× the next text), spacing from the edges (4.5 % margin, Studio convention), clutter (≤ 8 elements, ≤ 12 words), text overlap, alignment (≤ 2 left edges), image quality (upscaling > 1.5× softens, > 2.5× fails), subject size (≥ 12 % of the frame). |
| Content (rule-based) | Headline names the topic (shares a key term with the title, topic or what it teaches), headline length (≤ 4 words, from the video template), not misleading (no clickbait wording, no number the brief doesn't mention), series/category shown. |
| Platform | Orientation, crops and overlays (profile-grid crop, YouTube badge zone; faces included), readable at 160 px (landscape) / 110 px (vertical) wide (headline ≥ 8 px there), face size at a glance (largest face ≥ 20 % of the height, when a face is present), platform spec verified. |
| Attention, colour vision, title (2026-12-18) | **Attention lands on the message** (estimate: share of the strongest 10 % of spectral-residual saliency on the headline, faces, subject or number; aim ≥ 40 %); **Accent visible to colour-blind viewers** (accent and text colours simulated for protanopia, deuteranopia and tritanopia must stay apart); **Thumbnail adds to the title** (rule-based: warns when ≥ 75 % of the headline's words are already in the title); **Title length** (≤ 70 characters shown in feeds; YouTube allows 100). |
| Faces (when detected) | Faces clear of text (fix: move text off the face), faces fully in frame (fix: frame the face). Basis: measured with on-device face detection. |

**Scores.** Per category: pass = 1, needs improvement = 0.5, fail = 0, averaged over the checks that ran, × 100.
Overall = the mean of the categories. **Overall is capped at 99 unless every check that ran passed**, so 100 means
every defined, verifiable check passed, and it is impossible on an unverified platform. Results are stored with the
design's revision; after an edit they show "out of date" until run again. **Compare all** evaluates every design and
shows readability, composition (visual score), hierarchy, platform score and overall side by side, labelled
"design-quality estimates, not audience performance". There are no click-through predictions and no analytics.

**Fixes available:** resize to the output, switch format / quality, set text colour + outline for contrast,
enlarge the headline (hierarchy or small-size readability), keep the first four words, move inside the margin or
canvas. Not fixable automatically: image upscaling (needs a larger source), overlap, alignment, clutter (choices).

## 8. Export

Export panel per design: platform, output, dimensions, aspect ratio, measured file size (encoded live), spec status,
format (PNG, JPG, WebP; formats not in the platform spec are labelled), quality (lossy formats), transparent
background (PNG), custom dimensions (aspect locked, 160–7680 px), file name, "also save a copy in the project
folder" (dev server).

| Export | Result |
|---|---|
| Download | The edited design at the chosen size and format. If the platform has a size limit, lossy quality steps down until it fits (reported). The file is decoded again after encoding and checked for its pixel size before it is offered (also for the two zips below and the original; not for the layer PNGs). |
| All designs · zip | Every design of the project, each at its own output size and format. |
| This design on every platform · zip | The same style and concept for all outputs. |
| Layers as PNGs · zip | Background plus each visible layer as a full-size transparent PNG (for a video editor). |
| Original render | The design as generated, before any edits. |
| Project file (.json) | Layers, settings, evaluations, brief; images added in this session inline, saved ones by file name. Re-importing it is a next step (§14). |

The zip is written by `exporter.js` (store method, CRC-32, no dependency). Every export is logged in the project
(time, file, output, size, where it was saved).

## 9. Storage

| Where | When | Layout |
|---|---|---|
| `studio/<slug>/project.json` | `npm run dev` | Project title, brief, concepts, chosen concept, styles, variations (with `doc`, `original`, `rev`), evaluations (without the fix functions), export settings and history, created, modified, linked video. **No image data**: the API refuses it. |
| `studio/<slug>/assets/` | dev | Photos, screenshots, references (`<id>.png/jpg`), cutouts (`<id>-cutout.png`, transparent), `cover.jpg` (480 px, for the library card). Each image's entry in project.json keeps its size, detected `faces` and, for a cutout, the person's `box` and `cutoutOf`. |
| `studio/<slug>/exports/` | dev | Copies of exported files. **Git-ignored** (`.gitignore`): they can be re-exported. |
| IndexedDB `clovert-studio` | static build | The same project with images inline (store `projects`), and series kits (store `kits`). Per browser only; the library says so. |
| `studio/_kits/<id>.json` | dev | Series kits (S-2): settings only, no images; never listed as a project. |
| `media/thumbnails/<video>-<output>.<ext>` | dev | Export packs saved for a video (S-8); the video record's `thumbnail:` field points to the main one. |

Project fields added on 2026-12-18 (all optional): per design `versions` (S-7, up to 20 snapshots) and `alt` (S-12, edited alt text); per project `kit` (S-2), `publishLog` and `results` (S-11, typed in by hand), `linkedThumbnail` (S-8), `batch` (S-10). The video record gains one written field, `thumbnail` (S-8), validated to a file in `media/thumbnails/`.

API (dev only, `scripts/lib/studio-api.mjs`, wired into the existing records API): `GET /api/studio`,
`GET|PUT|DELETE /api/studio/<slug>`, `POST /api/studio/<slug>/duplicate`, `POST|GET /api/studio/<slug>/assets[/<file>]`,
`POST /api/studio/<slug>/exports`, `POST /api/studio/<slug>/media` (S-8), `GET|PUT|DELETE /api/studio-kits[/<id>]` (S-2), and `thumbnail` on `PATCH /api/videos/<slug>`. Same rules as the records API: JSON only, same-origin writes, slugs `[a-z0-9-]`,
safe file names, images must be base64 PNG/JPEG/WebP, 15 MB per image, 2 MB per project file.

Library: open, duplicate (copies images, not exports), delete (two-step), start from a video idea or blank.
**Editing history:** undo/redo within a session, plus `rev` per design; the full undo stack is not saved.
**Demo data:** none ships. The automated test creates its own project and deletes it afterwards.

## 10. Dependencies and APIs

**Installed: `@mediapipe/tasks-vision` 1.4.0** (Apache-2.0, confirmed in its LICENSE), approved 2026-12-18. Models (committed,
`app/public/mediapipe/models/`, fetched once with `npm run models`): BlazeFace short range (224 KB) and selfie segmenter
(244 KB). The WASM runtime (15 MB) is copied from `node_modules` before every `dev` and `build` (`scripts/studio-assets.mjs`)
and git-ignored; it is downloaded by the browser only the first time a vision tool runs. The options weighed:

| Feature | Option | License | Size and data | Notes |
|---|---|---|---|---|
| Background removal / subject cutout | `@imgly/background-removal` (+ `onnxruntime-web` peer) | **AGPL** (commercial licence from IMG.LY) | Library ~1 MB; models ~44 / 88 / 176 MB (small/medium/large), fetched from IMG.LY's CDN by default, can be self-hosted | Runs locally (image stays on the device). AGPL on a published site may oblige you to publish the app's source under AGPL: a licensing decision. |
| Person segmentation + face detection | `@mediapipe/tasks-vision` (Google) | Apache-2.0 | 15 MB WASM + 0.5 MB models | **Installed.** One package covers face-aware placement and the person cutout. |
| Face detection, no package | Browser Shape Detection API (`FaceDetector`) | – | – | Not reliably available (behind a flag in desktop Chrome); not suitable. |
| Upscaling | `upscaler` 1.0.0 (UpscalerJS) + `@upscalerjs/esrgan-slim` 1.0.0 + `@tensorflow/tfjs` 4.11 | MIT / MIT / Apache-2.0 | TensorFlow.js ~1.1 MB script (its own lazy chunk); models 0.9 MB (×2) and 0.95 MB (×4), copied from node_modules into `app/public/upscaler/` (git-ignored) | **Installed 2026-12-18.** 1.0.0 is a stable release (the earlier betas are superseded). |
| Fonts | 10 `@fontsource` / `@fontsource-variable` packages | SIL OFL 1.1 | Latin subsets, woff2, fetched only when a design uses the font | **Installed 2026-12-18.** Imported by the Studio page only. |
| AI images / AI concepts | Any hosted provider | – | – | Needs a key and has per-image cost: your decision (§5). |

Sources: [npm @imgly/background-removal](https://npmjs.com/package/@imgly/background-removal),
[its README](https://unpkg.com/@imgly/background-removal@1.5.8/README.md),
[MediaPipe Face Detector](https://developers.google.com/edge/mediapipe/solutions/vision/face_detector/index),
[npm @mediapipe/tasks-vision](https://www.npmjs.com/package/@mediapipe/tasks-vision),
[npm upscaler](https://npmjs.com/package/upscaler).

## 11. Free versus paid

| Works locally, free, now | Needs an existing API | Needs a new API or dependency | Needs paid infrastructure |
|---|---|---|---|
| Brief, rule-based concepts, rendered designs, all editing in §6, face detection, person cutout, AI upscaling, 13 fonts, frame grabber, kits, attention map, colour-vision previews, title pairing, smart reframe, versions, packs, command bar, batch, publish log, alt text, evaluation, every export, the library (files or browser) | None exists in the project | Nothing pending; `@imgly` background removal is not needed (AGPL) | AI image or text generation (hosted providers charge per use); hosting projects for several people (would need a backend) |

## 12. Known limitations

- Designs are **not AI-generated**; concepts are rule-based. Wording can be generic when the brief is vague; edit the headline on the concept card.
- Only YouTube's spec is from an official page; the others are third-party and marked unverified.
- Contrast uses the WCAG ratio as a readability proxy; "not misleading" is a word list and a number check, not understanding.
- Upscaling is ESRGAN-slim: good for screenshots and small photos, not a miracle on tiny or very blurry sources; the first run loads ~2 MB (script + model). The cutout model is trained on people: it will not cut out objects or screenshots. The face model is the short-range one: small faces in wide shots may be missed. Cutouts of small photos look soft (the image-quality check says so).
- The first face or cutout action downloads the 15 MB runtime once (from your own server or the static build).
- Undo history is not kept between sessions; only the latest document and its revision are saved.
- Static build: projects stay in that browser and cannot be saved as files.
- The project file (.json) exports but cannot be imported yet.
- Unified mode letterboxes landscape designs into vertical outputs (small on 9:16).
- WebP depends on the browser's encoder (Chrome and Edge: yes); the Studio reports it if a format cannot be encoded.
- Text rotation rotates around the text box; very long words in narrow boxes are not hyphenated.

## 13. Testing results (2026-12-18)

| Check | Result |
|---|---|
| `npm run test:studio` (`scripts/studio-e2e.mjs`, real Chrome, real workflow, no fixtures) | **76/76** in adaptive mode and passed in unified mode after P-18 (template saved and used, project file round trip, undo after reload). Before: **71/71** in adaptive mode and passed in unified mode after S-1…S-12 (frame grabber on the real screen recording, kit saved, attention map, Ctrl+K command bar, versions and compare, title pairing, colour vision, reframe to square, alt text, YouTube pack zip with alt files, publish log and CTR beside the scores, a batch for DESIGN EVOLUTION, cleaned up afterwards). Earlier: **54/54** in adaptive mode, and passed in unified mode (2026-12-18, after the editor upgrade): adds the font picker (Anton), typing on the canvas, live score, Shift+click selection and align left (saved), copy/paste/undo, zoom, shortcut sheet, focus mode, AI upscaling ×4 of the cutout (640×640, alpha kept) and a photo look. |
| `npm test` | **25/25** after P-18 and P-01…P-15 (templates, sessions, step times, experiment fields, custom ideas, record formatting, backup). Before: **19/19** (adds series kits, and S-8: media/thumbnails writes and the video `thumbnail` field). Before: **17/17** (new: studio storage, image-as-file rule, safe names, duplicate, delete, cross-origin refusal). |
| `npm run audit:ui` | 90/90 page-width checks (all pages + `studio`, `studio/new`, `studio/new/<video>`), 90/90 with `--dark` and 90/90 with `--touch` (re-run after the shared dialog change). |
| axe on every Studio stage (Concepts, Generate, Edit, Evaluate, Export, Preview) at 1440 and 390 px | No violations, no overflow (after making the two scrolling tables focusable regions). |
| axe on the upgraded editor (canvas, font picker open, text properties, shortcut sheet, focus mode) at 1440 and 390 px, light and dark | 20/20 states clean (after enlarging the zoom buttons to the 24 px target size, and making long dialog bodies keyboard-scrollable). |
| axe on the S-1…S-12 interface (library with batch, series grid, export with alt text / pack / publish log, preview title and colour vision, versions, compare, command bar, kits) at 1440 and 390 px, light and dark | 36/36 clean, no overflow (after positioning the scrolling tables so hidden labels cannot widen the page). |
| `npm run validate`, `npm run build` | 0 errors; builds (Studio is its own lazy chunk, ~42 KB gzip). |

What `test:studio` verifies, mapped to the brief's list: (1) a brief is entered, with a photo; (2) 6 concepts whose
headlines name the topic; (3–4) 8 designs rendered with real pixels; (5) dragging, editing text and brightness change
the actual image and create undo steps; (6–7) checks run, a failed check is explained and fixed in one click, then
re-run; (8) exports are 1280×720 JPG under 2 MB (decoded from the downloaded file); (9–10) a zip of 8 files, a layers
zip and the original render download and open; (11) `project.json` holds the 8 designs, evaluations and 11 logged
exports, no image data, the photo and cover as files, the edits; (12) the reopened project shows 8 designs;
(13) Instagram outputs are generated alongside YouTube; (14–15) library, project, editor, evaluate and export at
390 px with no horizontal overflow; no page errors or failed requests.

## 14. Future improvements

1. Done: MediaPipe face-aware placement and person cutout; AI upscaling; 13 fonts; the editor upgrade (§6).
2. An AI image provider behind the existing workflow: **kept out for now** (decision 2026-12-18).
3. Done: templates (§16). Next: a brand kit editor (colours limited to the palette, logo variants).
4. Done: project file import (§16). Next: move projects between browser storage and `studio/` in one click.
5. Done: undo history kept between sessions (§16). Next: a visual edit timeline.
6. Done for Instagram, Twitch (official) and Facebook (partly); TikTok still has no official page.
7. Link an exported file back to the video record (`thumbnail:` field) when it is published: a record change, so it needs approval.
8. Real audience results (CTR from YouTube Studio) entered by hand next to the design scores, clearly separated.

## 15. Upgrades S-1 to S-12 (approved and built 2026-12-18)

All twelve were approved ("proceed in order") and built in order, with no new dependencies. What each does and where:

| # | Upgrade | What it gives you | Built as |
|---|---|---|---|
| S-1 | **Frame grabber** | Open your recorded video (local file), scrub, and use any frame as a background or subject; the Studio suggests frames with a clear, large face and sharp focus (MediaPipe + a sharpness score). | Done: `studio/FrameGrabber.jsx`. Editor tools "Frame from a video…" (image or background) and the brief's image slots "From a video…". 24 frames sampled, ranked by sharpness (variance of the Laplacian) and face size. Frames up to 2560 px; the video is never uploaded. |
| S-2 | **Series kits** | Save a series' look (tag colour, layout, font, brand corner, accent rules) once and start every episode from it; a grid shows all thumbnails of a series side by side to check they belong together. | Done: `studio/kits.js`, `/api/studio-kits`. Canvas panel → Series kit (save, apply); Generate → Series kit; library → By series grid. |
| S-3 | **Attention heatmap** | A saliency map computed on the device (spectral-residual method) shows where eyes land first; a new check confirms the headline and face are in the hottest areas. | Done: `studio/saliency.js` (FFT, 64×64). Editor toolbar "Attention", Evaluate preview toggle, new check. |
| S-4 | **Colour-vision previews** | See the design as people with deuteranopia, protanopia or tritanopia and in greyscale; a check warns when the accent colour is the only thing that separates two elements. | Done: `studio/cvd.js`. Preview → Colour vision (5 views), new check on accent words. |
| S-5 | **Title and thumbnail pairing** | Generic feed mock-ups (light and dark, phone and desktop, with the title under the image, duration badge) to judge the pair together; rule-based checks that title and headline don't repeat the same words. | Done: Preview → With the title (phone and desktop, light and dark, editable title), two rule-based checks. |
| S-6 | **Smart reframe** | Turn a landscape design into vertical or square by re-placing elements around the detected face and subject, instead of letterboxing (a third multi-platform mode). | Done: `studio/reframe.js`. Brief → Several platforms → Smart reframe; Generate → "Reframe for…" on every design; used by export packs. Side-by-side panels stack on tall canvases. |
| S-7 | **Versions and compare slider** | Named snapshots per design ("before client feedback"), and a before/after slider between any two. | Done: Editor → Versions tab (save, restore, compare slider, delete). |
| S-8 | **Export packs and video link** | One click for a platform pack (e.g. YouTube thumbnail + square community post + Shorts-style cover), saved straight to `media/thumbnails/` and linked from the video record's `thumbnail:` field. | Done: packs in `schema/platforms.json` (YouTube, Social, Every output) plus General square 1:1 and portrait 4:5 outputs (marked convention). Export → Export a pack; with a linked video under `npm run dev`, files go to `media/thumbnails/` and the video's `thumbnail:` is set. |
| S-9 | **Studio command bar** | Ctrl+K inside the editor: type "remove background", "anton", "align left" and run it, without hunting through panels. | Done: Ctrl+K or / inside the editor (the site search keeps Ctrl+K elsewhere). Commands follow the selection. |
| S-10 | **Batch for a series** | Generate first designs for every idea in a series in one go, using its kit (S-2), ready to refine. | Done: `studio/batch.js`. Library → Batch: one project per public idea without one, idea-bank text first, style or kit, outputs by format. |
| S-11 | **Publish log and real results** | Record which design went live and when it was swapped, and type the CTR from YouTube Studio by hand; shown next to the design scores, clearly marked as audience data. | Done: Export → Publish log and audience results; Evaluate → "Audience CTR*" column, labelled as your own data. |
| S-12 | **Alt text** | A rule-based description of each design (headline, subject, layout) to paste where platforms accept alt text or for accessible posts. | Done: `studio/alttext.js`. Export → Alt text (edit, copy); `.alt.txt` files in packs. |

## 16. P-18 extras (2026-12-18)

- **Templates.** Canvas panel → Template → "Save this design as a template": every layer and style, photos and
  screenshots as placeholders, a 320 px preview. Generate → "Or start from a template", for any output (resized with
  smart reframe). Stored in `studio/_templates/<id>.json` (dev) or this browser.
- **Project file import.** Export → Project file now carries every image as data; Library → "Import a project file…"
  makes it a new project (a new name when one exists). Tested: export, import, 12 designs and 4 images back.
- **Undo history between sessions.** Kept in this browser (IndexedDB, 30 steps each way per design), saved with
  every save, loaded when the project opens. Tested: edit, reload the page, Undo is available.
- **Platform specs re-checked.** Instagram (help centre: cover shown at 1:1.55; Meta developer docs: JPEG, 8 MB,
  9:16) and Twitch (help centre: 16:9, at least 1280×720) are now **official**; Facebook is **partly official**
  (Meta Graph API: 10 MB, same aspect ratio as the video; no pixel size published); TikTok stays **unverified** (no
  official page found). The Instagram and Twitch pages render in the browser, so their wording was read from
  search-engine excerpts of the official pages; the notes in `schema/platforms.json` say so. The Instagram crop
  check now uses the official 1:1.55 cover area.
