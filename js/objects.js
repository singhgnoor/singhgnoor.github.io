// Room objects: one or two flat shapes in a single dark colour (currentColor),
// drawn against the window light. Each is an SVG <symbol> keyed by name.
// Single-bay rooms use a 30 x 36 box, two-bay rooms a 78 x 36 box.
// To add an object: add an entry here and reference its key in content.json.

const STEAM = (d) =>
  `<path class="o-steam" d="${d}" fill="none" stroke="currentColor" stroke-width="0.95" stroke-linecap="round" opacity=".55"/>`;

// A seated, hunched figure facing right with an open laptop. Local box 0..30.
const LAPTOP_UNIT = `
  <circle cx="10" cy="15.5" r="3.2"/>
  <path d="M2 36c0-8 2.4-14 8.5-14.6 3.4-.3 5.2 2 4.6 4.6L13 30v6z"/>
  <rect x="16" y="28.6" width="11" height="1.4"/>
  <path d="M26 28.6l2.2-9.2h1.4l-2.2 9.2z"/>
  <ellipse class="o-glow" cx="23" cy="24" rx="5.5" ry="4.5" fill="#fff" opacity=".28"/>`;

export const OBJECTS = {
  'desk-mug': {
    vb: '0 0 30 36',
    body: `
      <rect x="2" y="24" width="26" height="2"/>
      <rect x="4" y="26" width="2" height="10"/><rect x="24" y="26" width="2" height="10"/>
      <path d="M14 16.5h7v6.2a1.3 1.3 0 0 1-1.3 1.3h-4.4a1.3 1.3 0 0 1-1.3-1.3z"/>
      <path d="M21 17.6h1.2a2.3 2.3 0 0 1 0 4.6H21v-1.3h1.2a1 1 0 0 0 0-2H21z"/>
      ${STEAM('M16.3 14.6c-1.2-1.2 1.2-2.2 0-3.6M18.8 14.6c-1.2-1.2 1.2-2.2 0-3.6')}`,
  },
  podium: {
    vb: '0 0 30 36',
    body: `
      <path d="M10.2 19.6h9.6L18.4 36h-6.8z"/>
      <path d="M8.5 17.2 21.5 16l.4 3.6H8.1z"/>
      <rect x="14.4" y="10" width="1.2" height="6.4" transform="rotate(-12 15 16)"/>
      <circle cx="13.7" cy="9.6" r="1.4"/>`,
  },
  'two-chairs': {
    vb: '0 0 30 36',
    body: `
      <rect x="3.5" y="13" width="2" height="23"/><rect x="3.5" y="24" width="8.5" height="2"/><rect x="10.4" y="26" width="1.6" height="10"/>
      <rect x="24.5" y="13" width="2" height="23"/><rect x="18" y="24" width="8.5" height="2"/><rect x="18" y="26" width="1.6" height="10"/>`,
  },
  projector: {
    vb: '0 0 30 36',
    body: `
      <rect x="14.6" y="2" width=".8" height="3"/>
      <rect x="5" y="5" width="20" height="12.5"/>
      <path d="M15 30 7.5 17.5h15z" opacity=".3"/>
      <rect x="12.5" y="29.3" width="5" height="3.2" rx=".6"/>
      <rect x="10.5" y="32.5" width="9" height="1.2"/><rect x="14.4" y="33.7" width="1.2" height="2.3"/>`,
  },
  'logic-gates': {
    vb: '0 0 30 36',
    body: `
      <path d="M5 13h5.5a5 5 0 0 1 0 10H5z"/>
      <rect x="1" y="15" width="4" height="1.2"/><rect x="1" y="19.8" width="4" height="1.2"/>
      <rect x="15.4" y="17.4" width="3.2" height="1.2"/>
      <path d="M18.5 14v8l6.5-4z"/>
      <circle cx="26.3" cy="18" r="1.3"/>
      <rect x="27.5" y="17.4" width="2.5" height="1.2"/>`,
  },
  'bowl-cat': {
    vb: '0 0 30 36',
    body: `
      <path d="M2.5 31.5h11l-1.6 4.5H4.1z"/>
      <path d="M16.5 36c0-7 1.6-11.5 5.5-11.5s5.5 4.5 5.5 11.5z"/>
      <circle cx="22" cy="21" r="3.6"/>
      <path d="M18.7 19.6 19 15.2l2.8 2.6zM25.3 19.6 25 15.2l-2.8 2.6z"/>
      <path d="M27 35.2c2.6.2 3-2.8 1.2-4.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`,
  },
  'string-lights': {
    vb: '0 0 30 36',
    body: `
      <path d="M0 4q15 10 30 0" fill="none" stroke="currentColor" stroke-width=".8"/>
      <circle cx="3" cy="7.2" r="1.15"/><circle cx="7.5" cy="9.2" r="1.15"/><circle cx="12" cy="10.2" r="1.15"/>
      <circle cx="16.5" cy="10.4" r="1.15"/><circle cx="21" cy="9.6" r="1.15"/><circle cx="25.5" cy="7.9" r="1.15"/>
      <path d="M0 12q15 8 30 0" fill="none" stroke="currentColor" stroke-width=".7" opacity=".55"/>`,
  },
  browser: {
    vb: '0 0 30 36',
    body: `
      <path fill-rule="evenodd" d="M3 8h24v20H3zM4.2 12.2h21.6v14.6H4.2zM5.3 10.1a.85.85 0 1 0 1.7 0a.85.85 0 1 0-1.7 0zM7.9 10.1a.85.85 0 1 0 1.7 0a.85.85 0 1 0-1.7 0zM10.5 10.1a.85.85 0 1 0 1.7 0a.85.85 0 1 0-1.7 0z"/>
      <rect x="6.5" y="15" width="12" height="1.4"/><rect x="6.5" y="18.6" width="16" height="1.4"/><rect x="6.5" y="22.2" width="9" height="1.4"/>`,
  },
  'chart-screen': {
    vb: '0 0 30 36',
    body: `
      <path fill-rule="evenodd" d="M4 7h22v15H4zM5.4 8.4h19.2v12.2H5.4z"/>
      <path d="M7.6 18 11.5 14.5 14.5 16.2 18.5 11.6 22.4 10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/>
      <rect x="14" y="22" width="2" height="4"/><rect x="10" y="26" width="10" height="1.4"/>
      <rect x="1" y="27.4" width="28" height="1.2"/>`,
  },
  phone: {
    vb: '0 0 30 36',
    body: `
      <path fill-rule="evenodd" d="M7 24h16v12H7zM9.5 27.5h11v1H9.5z"/>
      <path fill-rule="evenodd" d="M12.6 14.5h4.8a.8.8 0 0 1 .8.8V24h-6.4v-8.7a.8.8 0 0 1 .8-.8zM13.3 15.8h3.4v6.8h-3.4z"/>`,
  },
  figures: {
    vb: '0 0 30 36',
    body: `
      <g class="o-fig o-fig-1"><circle cx="8" cy="15" r="2.4"/><rect x="5.4" y="18.2" width="5.2" height="17.8" rx="2.4"/></g>
      <g class="o-fig o-fig-2"><circle cx="15" cy="13.6" r="2.4"/><rect x="12.4" y="16.8" width="5.2" height="19.2" rx="2.4"/></g>
      <g class="o-fig o-fig-3"><circle cx="22" cy="15.6" r="2.4"/><rect x="19.4" y="18.8" width="5.2" height="17.2" rx="2.4"/></g>`,
  },
  laptops: {
    vb: '0 0 78 36',
    body: `
      <rect x="1" y="30" width="76" height="1.4"/>
      <g transform="translate(4 0)">${LAPTOP_UNIT}</g>
      <g transform="translate(74 0) scale(-1 1)">${LAPTOP_UNIT}</g>`,
  },
  'laptops-pizza': {
    vb: '0 0 78 36',
    body: `
      <rect x="1" y="30" width="76" height="1.4"/>
      <g>${LAPTOP_UNIT}</g>
      <g transform="translate(78 0) scale(-1 1)">${LAPTOP_UNIT}</g>
      <path d="M32.5 30v-2.2h4.6l1.9 1.3 1.9-1.3h4.6V30z"/>
      <path d="M32.5 27.8l-2.1-7h1.3l2.1 7z"/>`,
  },
  'pot-steam': {
    vb: '0 0 30 36',
    body: `
      <rect x="4" y="28" width="22" height="8"/>
      <path d="M8.5 19.5h13v6.8a1.7 1.7 0 0 1-1.7 1.7h-9.6a1.7 1.7 0 0 1-1.7-1.7z"/>
      <rect x="7.6" y="18.2" width="14.8" height="1.6" rx=".6"/>
      <rect x="14.2" y="16.6" width="1.6" height="1.8" rx=".5"/>
      <rect x="5.6" y="20.6" width="3" height="1.3"/><rect x="21.4" y="20.6" width="3" height="1.3"/>
      ${STEAM('M13 14.2c-1.6-1.6 1.6-3 0-5M17.2 14.2c-1.6-1.6 1.6-3 0-5')}`,
  },
};

export const symbolId = (name) => 'obj-' + name;

export function hasObject(name) {
  return Object.prototype.hasOwnProperty.call(OBJECTS, name);
}

/** All symbols as one <defs> string, for an SVG that the others can reference. */
export function objectDefs() {
  return Object.entries(OBJECTS)
    .map(([name, o]) => `<symbol id="${symbolId(name)}" viewBox="${o.vb}" preserveAspectRatio="xMidYMax meet">${o.body}</symbol>`)
    .join('');
}

/** A standalone inline SVG of one object (used for media placeholders). */
export function objectSVG(name, className = '') {
  if (!hasObject(name)) return '';
  const o = OBJECTS[name];
  return `<svg class="${className}" viewBox="${o.vb}" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">${o.body}</svg>`;
}
