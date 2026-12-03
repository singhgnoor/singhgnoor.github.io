# Gurnoor Singh: portfolio v2 ("Day to Night")

One scroll through one day, 06:00 to 23:59. A flat building stays in place while the sky turns from morning to midnight, and its rooms open and light up, one for each thing I've done.

Plain HTML, CSS and JavaScript modules. No framework, no npm, no build step. What is committed is what GitHub Pages serves.

## Preview locally

The page loads `content.json` with `fetch`, which doesn't work over `file://`. Serve the folder instead:

```bash
python -m http.server
```

Then open http://localhost:8000.

## Publishing

`.github/workflows/pages.yml` publishes the repo root to GitHub Pages on every push to `main` (Settings → Pages → Source: GitHub Actions). There is no build: the files go up exactly as committed, and the site is live a minute or two after the push.

## Editing content

All text, links, projects and room positions live in **`content.json`**. Edit it, commit and push, and the site updates. No front-end changes needed.

- **`person`**: name, short name, email, links (GitHub, LinkedIn, resume).
- **`sections[]`**: the seven beats of the day, in order. Each has a `time` (drives the clock and the sky), a `label` and a `clockNote`. The section `id` picks its layout: `morning`, `noon`, `evening`, `dusk`, `hacks`, `night`, `midnight`.
- **`rooms[]`**: one lit window per item. `section` is when it opens, `floor` (1 = lowest tower floor) and `col` (1 = leftmost) place it, `span` makes it wider, `object` picks the drawing inside, and `light` is `warm`, `dim` or `screen`. A room whose `id` matches a role, project, smaller build or hack is linked to it: clicking the room jumps to that item, and the item shows its floor number. `mystery: true` keeps a room dark with a faint flicker.
- **`building`**: `floors` and `columns` of the tower's window grid.
- **`ui`** (optional): small interface words, such as `{ "floorPrefix": "fl.", "copied": "copied", "close": "close" }`.

Optional fields can be left out (a project with no `links`, no `media` or no `result`, for example). The page leaves those parts out cleanly.

Writing rule for site copy: no em dashes.

## Assets to add

- `assets/resume.pdf`: the one-page resume.
- `assets/media/valhalla.webm`, `finagent.webm`, `conclave.webm`, `divider.webm`: short muted screen recordings (5 to 10 s, under about 2 MB each). Images (`.webp`, `.png`, `.jpg`) work too. Until a file exists, the project shows a calm placeholder with its room's drawing.

## Adding a room object

Room drawings live in `js/objects.js`, one entry per name. Each is one or two flat shapes in `currentColor`, in a 30 × 36 box (or 78 × 36 for two-bay rooms). Add an entry, then use its name as `object` in `content.json`.

## Files

```
index.html        shell, fonts, noscript fallback
content.json      all copy and room data
css/style.css     layout, type, scene styling, mobile, reduced motion
js/main.js        loads content, renders sections, wires everything per frame
js/scroll.js      scroll progress, clock, palette and colour maths
js/scene.js       building SVG, rooms, sun, moon, email star, star field
js/objects.js     room object drawings
```
