# Gurnoor Singh — portfolio v2 ("Day to Night")

This file is the full brief for building this site. Read it and `content.json` completely before doing anything.

## 0. Ground rules (read first)

1. **This branch is a fresh build and starts empty on purpose.** This repo used to hold an older version of the site. It is irrelevant. Do not open other branches, do not run `git log`, `git show`, `git diff` or `git checkout` against anything except this branch's own commits, and do not look for, read, or reuse any previous version of the site. Nothing from it carries over: no code, no copy, no styling, no structure.
2. **Plan before building.** Propose the plan (files, structure, approach) and wait for Gurnoor's approval before creating or changing files. For every later step that adds new files or changes direction, describe it first.
3. **No new dependencies without asking.** The target is plain HTML, CSS and JavaScript (ES modules). No framework, no npm, no bundler, no build step. A small library from a CDN is allowed only if Gurnoor approves it.
4. **All copy lives in `content.json`.** Never hardcode site text, links, projects or room positions in HTML/JS. Changing `content.json` and pushing must be enough to update the site.
5. **Writing rule for any site copy:** no em dashes.
6. **This must not look AI-generated or templated.** No gradient blobs, no glassmorphism cards, no icon grids, no skill progress bars, no stat counters, no emoji, no generic hero with a profile photo circle. Every visual choice below is deliberate; don't "improve" it with stock patterns.

## 1. What the site is

A personal portfolio for Gurnoor, a CSE undergrad at IIT Ropar in "builder mode": hand me a problem and I solve it. The audience is recruiters and people who might hire him to build things. They skim, so every key fact must be readable just by scrolling, with no hovering or clicking required.

**The concept: one day, one building.** The whole page is one scroll through a single day, 06:00 to 23:59. A flat, geometric building stays in place as a sticky scene. Behind it the sky moves from morning to midnight as you scroll. Rooms in the building open one by one, each with a single object inside that stands for something Gurnoor did, and after dusk those rooms glow. By midnight the lit building is a map of his work. Text scrolls past beside the building at normal speed.

Visual reference: Figma file "Portfolio: Day to Night", https://www.figma.com/design/eSX386RYcRyPNwUuzh7FWH — the frames named `V1 · ...` (six keyframes). **This document overrides Figma wherever they differ.** Changes since Figma: there is no flashlight or torch anymore; the crescent moon replaces it; DevLens and Campus Digital Twin are no longer night items; rooms now have objects inside and are scattered as defined in `content.json`; there is a dusk "toolbox" beat and a short night beat. The `Desktop · 1440 · full scroll` and `Mobile · 390` frames are an older direction; ignore them except for typography and colour.

## 2. Tech constraints

- Hosted on GitHub Pages straight from this branch's root. No build step: what is committed is what is served.
- `index.html` + CSS + JS modules + `content.json` + `assets/`.
- Content is loaded with `fetch('content.json')` and rendered into semantic HTML (headings, lists, links) at load. Include a `<noscript>` block with name, one-line intro, email and links so the page is not blank without JS. Set `<title>` and meta description from `content.json` at render time, and also hardcode sensible defaults in `index.html`.
- Local preview needs a server (fetch fails over `file://`): `python3 -m http.server` from the repo root. Mention this in a short README.
- Fonts from Google Fonts: **Fraunces** (Light, Light Italic, Regular), **DM Sans** (Regular, Medium), **JetBrains Mono** (Regular, Medium). Use `font-display: swap`.
- Performance: the first load should be fonts + HTML/CSS/JS + JSON only. Project media (`assets/media/*.webm`, images) is lazy-loaded when near the viewport and must degrade to a calm placeholder block if the file is missing. The scene is SVG/CSS, not images.
- Missing optional fields in `content.json` (e.g. a project with no links, no media) must render cleanly, never as "undefined" or empty buttons.

## 3. Scroll model

- One scroll driver computes progress `t` from 0 to 1 over the whole page, and per-section progress. Use `requestAnimationFrame`; no scroll-jacking, no smooth-scroll libraries, native scroll speed always.
- `t` drives: sky colours, building colours, the clock, sun/moon position, room states.
- **The clock**: small pill, sticky top-right on desktop. Monospace time plus the section's `clockNote`. Time interpolates between section times as you scroll (06:00 → 13:00 → 18:00 → 19:30 → 21:00 → 22:30 → 23:59), shown to the minute.
- Section order and times come from `content.json` `sections[]`.

## 4. Palette and type

Sky (top → bottom of viewport), interpolated smoothly between these keyframes:

| time | sky top | sky bottom | building base | building shade side | unlit window |
|---|---|---|---|---|---|
| 06:00 | #F4ECDF | #FBF3DF | #E3D8C6 | #D2C5B0 | #CDBFA9 |
| 13:00 | #FAE6B8 | #F6C88A | #E7C597 | #D4AE7E | #CFAB78 |
| 18:00 | #F0B070 | #C2706A | #6E4636 | #5A382C | #4A2F28 |
| 19:30 | #8E5A6A | #3A3560 | #3A2E3E | #2E2433 | #33293A |
| 21:00 | #3A3560 | #1E1D33 | #1E1C2C | #171624 | #26243A |
| 22:30 | #14141C | #0E0E14 | #0F0F16 | #0B0B10 | #17171F |
| 23:59 | #0F0F15 | #07070A | #0C0C12 | #09090D | #15151D |

- Ground strip under the building: a slightly darker tone of the sky bottom.
- Text: dark ink `#1F1B16` (accent `#8A5A2B`) through 18:00; cream `#F3EEE4` (muted `#D9D3C7`) from dusk on. Switch in the dusk section. Check contrast (WCAG AA for body text) at every point of the blend; if a mid-blend moment fails, move the switch point or add a subtle text backdrop.
- Room lights: warm `#FFD38A`, dim `#F2B86E`, screen (hack floor) `#A9CBFF`. Glow is a soft radial falloff around the window, never a hard square.
- Sun: soft disc `#F2C27B` (morning), low and larger `#FFB36B` at golden hour, gone by dusk.
- Moon: thin crescent `#E9E6DA`, appears low on the left around 21:00 and rises to upper left by 23:59. It casts a faint cool rim light `#9FB4D8` (low opacity) on the building's left edge. Keep it dimmer than the email star, which must stay the brightest point in the sky. Stars fade in from dusk.
- Type: display Fraunces Light (large, tight negative tracking around -2% to -3%), italic for the headline line; body DM Sans 17–20px, line height ~1.5; labels/clock/eyebrows JetBrains Mono 11–13px. Two weights in practice: Light/Regular for display, Regular/Medium for body.

## 5. The building (sticky scene)

- Flat and geometric, like an architectural poster. Strong silhouette, no textures, no realism, no perspective tricks. Drawn as SVG generated from `content.json` → `building.floors` and `building.columns`.
- Parts (from Figma V1): a narrow tower with a darker shade strip on its right side for depth; a crown band on top; a small water tank and a thin antenna on the roof; a ledge; a wider base block with two long shopfront windows, a door, and its own shade strip.
- Window grid: `columns` × `floors` on the tower, evenly spaced, windows taller than wide. Floor 1 is the lowest tower floor; column 1 is leftmost.
- The building barely moves: a very slight drift or parallax (a few px) so it feels alive. The sky moves behind it.
- Desktop: building on the right half, text column on the left (~560–620px wide). The building must never overlap text.

## 6. Rooms (the core mechanic)

Defined in `content.json` → `rooms[]`. Each room: `section`, `floor`, `col`, `span` (columns wide), `object`, `light`, `label`, optional `mystery`.

- **Opening**: when its section is reached, a room "opens": its interior becomes visible through the window (the object appears, softly). In daylight there is no glow, just the room visible through the glass.
- **Lighting**: a room's light comes on once the sky passes dusk (around 18:00). Rooms opened before dusk light up at that point, staggered one by one, not all at once. Rooms opened after dusk light up as soon as they open. Lights stay on for the rest of the page.
- **Hack floor**: the `screen`-light rooms on floor 10 together make a full floor glowing blue, with a small mono label `floorLabel` beside the building.
- **Mystery room** (`mystery: true`): stays dark with only a faint flicker of light; on hover/tap it shows `mysteryHover`. Its object is barely visible.
- **Unlisted windows** stay plain and dark. Never add decorative random lights: every lit window means something.
- **Captions without interaction**: when a room opens, its `label` (and, for projects, the project name + tags) is visible in the text column as part of the normal scroll content, so skimmers get it without hovering.
- **Interaction**: hovering a room on desktop enlarges the window slightly to show the room better, with a small tooltip of its label; clicking a project room scrolls to or expands that project's details. Keyboard: rooms are focusable buttons with the same behaviour. Touch: tap opens it.

### Room objects

A small library of room-interior drawings, each **one or two flat shapes in a single dark colour against the window light**, readable in a second at ~30px. No detail, no outlines, no gradients inside. Each is an SVG symbol keyed by name:

| object | drawing |
|---|---|
| `desk-mug` | a desk line with a mug (and a hint of steam) |
| `podium` | a small speaker's podium |
| `two-chairs` | two chairs facing each other |
| `projector` | a screen with a small projector beam |
| `logic-gates` | an AND gate shape and a NOT gate wired together |
| `bowl-cat` | a pet bowl with a sitting cat silhouette |
| `string-lights` | a swag of string lights across the top of the room |
| `browser` | a browser window (top bar with three dots) |
| `chart-screen` | a monitor with a rising chart line |
| `phone` | a phone on a nightstand |
| `figures` | three small standing figures (may shuffle very slightly) |
| `laptops` | two hunched figures with laptop glow |
| `laptops-pizza` | hunched figures with laptops and a pizza box |
| `pot-steam` | a pot on a stove with a curl of steam |

New objects can be added later by adding a symbol and referencing it in `content.json`.

## 7. Sections (content from `content.json`)

1. **06:00 morning — hero.** `shortName` small top-left. Name very large (Fraunces Light; each letter rotates a few degrees toward the cursor on desktop, subtle). `headline` in Fraunces Light Italic in the accent colour. `intro` in DM Sans. `plaque[]` as one quiet line of facts in mono separated by generous spacing, like a building's name plaque. No badges. `scrollCue` at the bottom. Sun low behind the building. The `desk` room opens.
2. **13:00 noon — roles and path.** `title`; three roles (title in Fraunces, org and dates small). Roles with `pending: true` still render their `line` normally; `pending` is only a note for Gurnoor and must not show on the site. `path[]` as a compact row or vertical line of steps. The three role rooms open.
3. **18:00 golden hour — projects.** `title`. The four `projects` as a compact **index list**: index number (mono), name (Fraunces), tags (mono). One project is open at a time, showing `problem`, `built`, `result`, `stack`, `links` and its media; the first is open by default. Clicking another name opens it and closes the current one. Clicking a project's room in the building does the same. Then `smallerBuilds` as a light, short list (name, line, stack, links). This whole section should take about one viewport of height, not four. Project rooms open as this section is scrolled, lights come on.
4. **19:30 dusk — toolbox.** `title`, then `prose` set large in Fraunces Light (no icon grid, no bars), then the `certificate` line as a small link. Text switches to cream here. Stars begin to appear.
5. **21:00 hacks.** `title` and the `hacks[]` list (name, status in mono, line). The hack floor lights blue with its label. The moon appears low on the left.
6. **22:30 night.** Short beat: `title` and `line`. The mystery room flickers faintly. The building is lit, the moon higher.
7. **23:59 midnight — contact.** The view tilts up: the building slides down so only its lit upper floors and roof show at the bottom. Stars across the sky; one star is brighter and slightly larger. Hovering it shows the email in a small tooltip with `starHint`; clicking copies the email (and shows "copied"). A plain visible `mailto` link must also exist for accessibility. `title` very large, `line`, the `person.links`, and the footer lines.

## 8. Mobile (< 768px)

- Do not shrink the whole building; windows would be too small. Instead the **camera climbs the building**: the scene fills the top ~60% of the screen and shows 2–3 floors at a time; as you scroll, the view rises up the tower like an elevator, and each room opens and lights as it comes into frame.
- Text sits in the lower ~40% as the scrolling content, showing the caption for what just lit.
- Tapping a room opens its details in a bottom sheet.
- The roof is the ending: you pass the crown, water tank and antenna, the building leaves the frame, and you are in the stars with the moon and contact.
- The clock stays sticky at the top, time only (hide `clockNote`).
- No hover-dependent information on touch devices.

## 9. Accessibility and motion

- All content is real, semantic HTML text in the document, in reading order. The scene is decorative (`aria-hidden`), except room buttons, which have accessible names from `label`.
- `prefers-reduced-motion`: no letter rotation, no drift, no flicker; sky and colours change in steps per section instead of blending; all rooms of reached sections show as already open and lit.
- Visible focus states. Colour is never the only carrier of meaning.

## 10. Repo layout (suggested; confirm in the plan)

```
index.html
content.json
css/style.css
js/main.js        // load content, render sections
js/scroll.js      // progress, clock, interpolation
js/scene.js       // building SVG, rooms, sky, sun, moon, stars
js/objects.js     // room object SVG symbols
assets/resume.pdf // Gurnoor adds this
assets/media/     // Gurnoor adds project media
README.md         // how to edit content.json and preview locally
```

## 11. Working order

1. Plan and file structure → wait for approval.
2. Skeleton: content loading and rendering of all sections as plain readable HTML (no scene yet). Check every field in `content.json` renders.
3. Scene: sky + building + clock driven by scroll.
4. Rooms: opening, lighting, objects, hack floor, mystery room.
5. Sun, moon, stars, midnight tilt, email star.
6. Mobile camera climb and bottom sheet.
7. Polish: reduced motion, contrast pass, performance, Lighthouse.

After each step, say what to look at in the browser. Gurnoor reviews before the next step.
