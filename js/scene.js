// The sticky scene: building SVG generated from content.json, rooms,
// sun, moon, the email star and the star field.
import { objectDefs, symbolId, hasObject } from './objects.js';
import { clamp, lerp, ramp, keyframesAt, mix, paletteAt } from './scroll.js';

const NS = 'http://www.w3.org/2000/svg';

export const LIGHT = { warm: '#FFD38A', dim: '#F2B86E', screen: '#A9CBFF' };

// Building proportions in design units (from the V1 Figma frames).
const U = {
  P: 48, w: 30, h: 36, R: 50,          // column pitch, window w/h, floor pitch
  padX: 24, padTop: 26, padBottom: 22, gapToShade: 14, shade: 34,
  crownInset: 28, crownH: 26,
  tankX: 58, tankW: 56, tankH: 38,
  antW: 3, antH: 72,
  ledgeOver: 66, ledgeH: 8,
  baseOver: 56, baseH: 150, baseShade: 40,
};

// Sun path, relative to the tower's left edge and the ground, in design units.
const SUN = [
  { m: 360, dx: -115, dy: -175, r: 85, o: 0.78, c: '#F2C27B' },
  { m: 780, dx: -175, dy: -700, r: 66, o: 0.85, c: '#F2C27B' },
  { m: 1080, dx: -140, dy: -150, r: 112, o: 0.95, c: '#FFB36B' },
  { m: 1150, dx: -150, dy: 30, r: 120, o: 0, c: '#FFB36B' },
];

function svgEl(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) e.setAttribute(k, v);
  }
  if (parent) parent.appendChild(e);
  return e;
}

function htmlEl(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}

/** Deterministic PRNG so the star field is the same on every visit. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createScene({ root, content, sectionIds, duskT, onActivate, onHover }) {
  const C = Math.max(1, Math.round(content.building?.columns || 6));
  const F = Math.max(1, Math.round(content.building?.floors || 12));
  const secIdx = new Map(sectionIds.map((id, i) => [id, i]));

  // ---------- geometry (design units, origin = tower left at ground level) ----------
  const towerBodyW = U.padX + (C - 1) * U.P + U.w + U.gapToShade;
  const towerW = towerBodyW + U.shade;
  const towerH = U.padTop + (F - 1) * U.R + U.h + U.padBottom;
  const towerTop = -(U.baseH + U.ledgeH + towerH);
  const roofY = towerTop - U.crownH;
  const topY = roofY - U.antH;
  const totalH = -topY;
  const totalW = towerW + 2 * U.ledgeOver;
  const winX = (c) => U.padX + (c - 1) * U.P;
  const winY = (f) => towerTop + U.padTop + (F - f) * U.R;

  // ---------- rooms: validate, then work out when each opens and lights ----------
  const taken = new Set();
  const rooms = [];
  for (const r of content.rooms || []) {
    const span = Math.max(1, Math.round(r.span || 1));
    const ok = r && r.id && secIdx.has(r.section) &&
      r.floor >= 1 && r.floor <= F && r.col >= 1 && r.col + span - 1 <= C;
    if (!ok) { console.warn('[scene] skipping room with bad position or section:', r); continue; }
    const cells = [];
    for (let k = 0; k < span; k++) cells.push(r.floor + ':' + (r.col + k));
    if (cells.some((c) => taken.has(c))) { console.warn('[scene] skipping overlapping room:', r.id); continue; }
    cells.forEach((c) => taken.add(c));
    rooms.push({
      ...r,
      span,
      light: LIGHT[r.light] ? r.light : 'warm',
      sec: secIdx.get(r.section),
      x: winX(r.col),
      y: winY(r.floor),
      ww: (span - 1) * U.P + U.w,
      hh: U.h,
    });
  }

  // Opening: rooms open as their section arrives. A section with many rooms
  // spreads them across its scroll; others open almost together.
  const bySec = new Map();
  rooms.forEach((r) => { if (!bySec.has(r.sec)) bySec.set(r.sec, []); bySec.get(r.sec).push(r); });
  for (const [sec, list] of bySec) {
    const n = list.length;
    const spread = n > 3 ? 0.85 : 0.1 * (n - 1);
    const step = n > 1 ? spread / (n - 1) : 0;
    list.forEach((r, k) => { r.openAt = sec - 0.45 + k * step; });
  }
  // Lighting: rooms opened before dusk light up one by one once dusk passes;
  // rooms opened after dusk light up as they open. The mystery room never does.
  const sorted = rooms.slice().sort((a, b) => a.openAt - b.openAt);
  let rank = 0;
  for (const r of sorted) {
    if (r.mystery) { r.litAt = Infinity; continue; }
    r.litAt = r.openAt < duskT ? duskT + 0.02 + rank++ * 0.07 : r.openAt + 0.02;
  }

  // Floor labels (e.g. the hack floor): a section's floorLabel goes beside the
  // floor its screen-lit rooms share.
  const floorLabels = [];
  for (const s of content.sections || []) {
    if (!s.floorLabel || !secIdx.has(s.id)) continue;
    const lit = rooms.filter((r) => r.section === s.id && r.light === 'screen');
    const pool = lit.length ? lit : rooms.filter((r) => r.section === s.id);
    if (!pool.length) continue;
    floorLabels.push({ text: s.floorLabel, floor: pool[0].floor, rooms: pool });
  }

  // ---------- DOM ----------
  root.textContent = '';

  // Sky objects (sun, moon) sit behind the building and do not tilt with it.
  const cel = svgEl('svg', { class: 'celestial', 'aria-hidden': 'true', focusable: 'false' }, root);
  const celDefs = svgEl('defs', {}, cel);
  const sunGrad = svgEl('radialGradient', { id: 'sun-grad' }, celDefs);
  svgEl('stop', { offset: '0', class: 'sun-stop', 'stop-opacity': '1' }, sunGrad);
  svgEl('stop', { offset: '0.82', class: 'sun-stop', 'stop-opacity': '1' }, sunGrad);
  svgEl('stop', { offset: '1', class: 'sun-stop', 'stop-opacity': '0' }, sunGrad);
  const clip = svgEl('clipPath', { id: 'above-ground' }, celDefs);
  // Only clips at the ground line, so glows can spread past the scene's edges.
  const clipRect = svgEl('rect', { x: -4000, y: -4000, width: 1, height: 1 }, clip);
  const celG = svgEl('g', { 'clip-path': 'url(#above-ground)' }, cel);
  const sun = svgEl('circle', { class: 'sun', r: 0, fill: 'url(#sun-grad)' }, celG);
  // Moon, drawn on a unit disc and scaled to the sun's apparent size (the two
  // look the same size from Earth). A soft halo hugs the lit crescent, the rest
  // of the disc stays dark against it, and the seas (maria) show on the lit part.
  const MOON_LIT = 'M0 -1A1 1 0 1 0 0 1A.36 1 0 1 1 0 -1Z';
  const glowStops = (id, color, stops) => {
    const gr = svgEl('radialGradient', { id }, celDefs);
    stops.forEach(([o, a]) => svgEl('stop', { offset: o, 'stop-color': color, 'stop-opacity': a }, gr));
  };
  glowStops('moon-halo', '#C9D6EE', [[0, 0.2], [0.18, 0.15], [0.4, 0.065], [0.65, 0.02], [1, 0]]);
  glowStops('moon-glow', '#EEF1F6', [[0, 0.62], [0.42, 0.46], [0.56, 0.24], [0.74, 0.07], [1, 0]]);
  const moonBlur = svgEl('filter', { id: 'moon-blur', x: '-60%', y: '-60%', width: '220%', height: '220%' }, celDefs);
  svgEl('feGaussianBlur', { stdDeviation: 0.07 }, moonBlur);
  const litClip = svgEl('clipPath', { id: 'moon-lit-clip' }, celDefs);
  svgEl('path', { d: MOON_LIT }, litClip);
  const discClip = svgEl('clipPath', { id: 'moon-disc-clip' }, celDefs);
  svgEl('circle', { r: 0.985 }, discClip);
  // Seas on an upright unit disc, roughly where they sit on the real near side:
  // Oceanus Procellarum and Imbrium on the left, Serenitatis, Tranquillitatis
  // and Crisium on the right. Flat shapes in one tone; overlaps merge.
  const MARIA = [
    [-0.57, 0.04, 0.23, 0.41, 8], [-0.3, -0.43, 0.22, 0.17, -12], [-0.17, 0.39, 0.15, 0.1, 15],
    [-0.55, 0.47, 0.085, 0.075, 0], [-0.87, 0.08, 0.04, 0.065, 0],
    [0.19, -0.42, 0.14, 0.13, 10], [0.36, -0.12, 0.19, 0.14, -25], [0.71, -0.31, 0.09, 0.11, 0],
    [0.57, 0.15, 0.1, 0.15, 20],
  ];
  const mariaShapes = (parent) => {
    const g = svgEl('g', { transform: 'rotate(24)' }, parent);
    MARIA.forEach(([cx, cy, rx, ry, a]) =>
      svgEl('ellipse', { cx, cy, rx, ry, transform: `rotate(${a} ${cx} ${cy})` }, g));
    return g;
  };
  const moonG = svgEl('g', { class: 'moon' }, celG);
  const moonTilt = svgEl('g', { transform: 'rotate(-24)' }, moonG);
  const moonHalo = svgEl('circle', { cx: -0.25, r: 5.6, fill: 'url(#moon-halo)' }, moonTilt);
  const moonGlow = svgEl('circle', { cx: -0.55, r: 1.85, fill: 'url(#moon-glow)' }, moonTilt);
  const moonDark = svgEl('circle', { class: 'moon-dark', r: 1 }, moonTilt);
  mariaShapes(svgEl('g', { class: 'moon-maria moon-maria--dark', 'clip-path': 'url(#moon-disc-clip)' }, moonTilt));
  const moonBloom = svgEl('path', { class: 'moon-bloom', d: MOON_LIT, filter: 'url(#moon-blur)' }, moonTilt);
  const moonLit = svgEl('path', { class: 'moon-lit', d: MOON_LIT }, moonTilt);
  mariaShapes(svgEl('g', { class: 'moon-maria', 'clip-path': 'url(#moon-lit-clip)' }, moonTilt));

  // The rig carries the building and its room buttons; it drifts, tilts and
  // (on mobile) climbs as one piece.
  const rig = htmlEl('div', 'rig', root);
  const bsvg = svgEl('svg', { class: 'building', 'aria-hidden': 'true', focusable: 'false' }, rig);
  const defs = svgEl('defs', {}, bsvg);
  defs.innerHTML = objectDefs() + Object.entries(LIGHT).map(([k, c]) =>
    `<radialGradient id="glow-${k}"><stop offset="0" stop-color="${c}" stop-opacity=".55"/>` +
    `<stop offset=".38" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
  ).join('');

  const g = svgEl('g', { class: 'bldg' }, bsvg);
  const groundRect = svgEl('rect', { class: 'scene-ground', x: -2000, y: 0, width: 4000, height: 2000 }, g);

  // Base block
  const baseX = -U.baseOver;
  const baseW = towerW + 2 * U.baseOver;
  svgEl('rect', { class: 'b-base', x: baseX, y: -U.baseH, width: baseW, height: U.baseH }, g);
  svgEl('rect', { class: 'b-shade', x: baseX + baseW - U.baseShade, y: -U.baseH, width: U.baseShade, height: U.baseH }, g);
  const shopW = Math.round(baseW * 0.31);
  svgEl('rect', { class: 'b-win', x: baseX + 24, y: -U.baseH + 28, width: shopW, height: 34 }, g);
  svgEl('rect', { class: 'b-win', x: baseX + baseW - U.baseShade - 10 - shopW, y: -U.baseH + 28, width: shopW, height: 34 }, g);
  const doorW = 46;
  const leftShopEnd = baseX + 24 + shopW;
  const rightShopStart = baseX + baseW - U.baseShade - 10 - shopW;
  const doorX = (leftShopEnd + rightShopStart) / 2 - doorW / 2;
  svgEl('rect', { class: 'b-shade', x: doorX, y: -78, width: doorW, height: 78 }, g);
  // Ledge
  svgEl('rect', { class: 'b-shade', x: -U.ledgeOver, y: -U.baseH - U.ledgeH, width: towerW + 2 * U.ledgeOver, height: U.ledgeH }, g);
  // Tower, crown, tank, antenna
  svgEl('rect', { class: 'b-base', x: 0, y: towerTop, width: towerW, height: towerH }, g);
  svgEl('rect', { class: 'b-shade', x: towerBodyW, y: towerTop, width: U.shade, height: towerH }, g);
  svgEl('rect', { class: 'b-base', x: U.crownInset, y: roofY, width: towerW - 2 * U.crownInset, height: U.crownH }, g);
  svgEl('rect', { class: 'b-shade', x: towerW - U.crownInset - U.shade * 0.6, y: roofY, width: U.shade * 0.6, height: U.crownH }, g);
  svgEl('rect', { class: 'b-base', x: U.tankX, y: roofY - U.tankH, width: U.tankW, height: U.tankH }, g);
  svgEl('rect', { class: 'b-shade', x: towerW * 0.52, y: topY, width: U.antW, height: U.antH }, g);

  // Moon rim light on the left edges
  const rims = svgEl('g', { class: 'rim' }, g);
  svgEl('rect', { x: 0, y: towerTop, width: 2.5, height: towerH }, rims);
  svgEl('rect', { x: U.crownInset, y: roofY, width: 2, height: U.crownH }, rims);
  svgEl('rect', { x: U.tankX, y: roofY - U.tankH, width: 2, height: U.tankH }, rims);
  svgEl('rect', { x: baseX, y: -U.baseH, width: 2.5, height: U.baseH }, rims);

  const glowLayer = svgEl('g', { class: 'glows' }, g);
  const winLayer = svgEl('g', { class: 'windows' }, g);
  const roomLayer = svgEl('g', { class: 'rooms' }, g);

  // Plain windows: every cell not taken by a room.
  for (let f = 1; f <= F; f++) {
    for (let c = 1; c <= C; c++) {
      if (taken.has(f + ':' + c)) continue;
      svgEl('rect', { class: 'b-win', x: winX(c), y: winY(f), width: U.w, height: U.h }, winLayer);
    }
  }

  // Rooms
  const layer = htmlEl('div', 'room-layer', rig);
  for (const r of rooms) {
    const pad = Math.max(r.ww, r.hh) * 0.9;
    r.glow = svgEl('rect', {
      class: 'room-glow', fill: `url(#glow-${r.light})`,
      x: r.x - pad, y: r.y - pad * 0.75, width: r.ww + pad * 2, height: r.hh + pad * 1.5,
    }, glowLayer);
    r.g = svgEl('g', { class: 'room' + (r.mystery ? ' is-mystery' : ''), 'data-light': r.light, 'data-room': r.id }, roomLayer);
    const sg = svgEl('g', { class: 'room-scale' }, r.g);
    svgEl('rect', { class: 'room-glass', x: r.x, y: r.y, width: r.ww, height: r.hh }, sg);
    svgEl('rect', { class: 'room-interior', x: r.x, y: r.y, width: r.ww, height: r.hh }, sg);
    if (hasObject(r.object)) {
      svgEl('use', {
        class: 'room-obj', href: '#' + symbolId(r.object),
        x: r.x + 1, y: r.y + 1.5, width: r.ww - 2, height: r.hh - 1.5,
      }, sg);
    } else if (r.object) {
      console.warn('[scene] unknown room object:', r.object);
    }

    const btn = htmlEl('button', 'room-btn', layer);
    btn.type = 'button';
    btn.dataset.room = r.id;
    btn.setAttribute('aria-label', r.label || r.id);
    btn.tabIndex = -1;
    btn.setAttribute('aria-hidden', 'true');
    btn.addEventListener('click', () => onActivate?.(r.id, btn));
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') onHover?.(r.id, true, btn, 'hover'); });
    btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') onHover?.(r.id, false, btn, 'hover'); });
    btn.addEventListener('focus', () => onHover?.(r.id, true, btn, 'focus'));
    btn.addEventListener('blur', () => onHover?.(r.id, false, btn, 'focus'));
    r.btn = btn;
    r.state = { open: false, lit: false, dim: false };
  }

  for (const fl of floorLabels) {
    fl.el = htmlEl('div', 'floor-label', rig);
    fl.el.setAttribute('aria-hidden', 'true');
    fl.el.textContent = fl.text;
  }

  const star = htmlEl('button', 'email-star', root);
  star.type = 'button';
  star.tabIndex = -1;
  star.setAttribute('aria-hidden', 'true');
  star.innerHTML =
    '<svg viewBox="-24 -24 48 48" aria-hidden="true" focusable="false">' +
    '<defs><radialGradient id="star-glow"><stop offset="0" stop-color="#FFD38A" stop-opacity=".75"/>' +
    '<stop offset=".3" stop-color="#FFD38A" stop-opacity=".28"/><stop offset="1" stop-color="#FFD38A" stop-opacity="0"/></radialGradient></defs>' +
    '<circle r="24" fill="url(#star-glow)"/><circle class="email-star-core" r="3.4" fill="#FFF4D8"/></svg>';

  const tip = htmlEl('div', 'tip', root);
  tip.setAttribute('role', 'tooltip');
  tip.id = 'scene-tip';
  tip.hidden = true;

  // ---------- layout ----------
  const L = { W: 1, H: 1, s: 1, tx: 0, groundY: 1, mobile: false, tiltPx: 0, cams: [] };

  function layout({ mobile, W, H, groundH }) {
    Object.assign(L, { W, H, mobile });
    for (const s of [cel, bsvg]) {
      s.setAttribute('viewBox', `0 0 ${W} ${H}`);
      s.setAttribute('width', W);
      s.setAttribute('height', H);
    }
    if (mobile) {
      L.groundY = H - groundH;
      L.s = Math.min((W * 0.86) / towerW, 1.4);
    } else {
      const topM = W < 560 ? Math.max(96, H * 0.11) : Math.max(70, H * 0.085);
      L.groundY = H - groundH;
      L.s = Math.min((L.groundY - topM) / totalH, (W * 0.84) / totalW, 1.3);
    }
    const s = L.s;
    L.tx = W / 2 - (towerW / 2) * s;
    g.setAttribute('transform', `translate(${L.tx.toFixed(2)} ${L.groundY.toFixed(2)}) scale(${s.toFixed(4)})`);
    clipRect.setAttribute('width', W + 8000);
    clipRect.setAttribute('height', 4000 + (mobile ? H : L.groundY));
    groundRect.setAttribute('x', (-L.tx / s - 20).toFixed(1));
    groundRect.setAttribute('width', (W / s + 40).toFixed(1));

    const px = (ux) => L.tx + ux * s;
    const py = (uy) => L.groundY + uy * s;
    for (const r of rooms) {
      Object.assign(r.btn.style, {
        left: px(r.x) + 'px', top: py(r.y) + 'px',
        width: r.ww * s + 'px', height: r.hh * s + 'px',
      });
    }

    for (const fl of floorLabels) {
      const towerRight = px(towerW);
      const cy = py(winY(fl.floor) + U.h / 2);
      fl.el.classList.remove('is-left', 'is-right', 'is-above');
      if (mobile || (W - towerRight <= 170 && px(0) <= 170)) {
        fl.el.classList.add('is-above');
        Object.assign(fl.el.style, { left: W / 2 + 'px', top: py(winY(fl.floor)) - 2 + 'px', right: '' });
      } else if (W - towerRight > 170) {
        fl.el.classList.add('is-right');
        Object.assign(fl.el.style, { left: towerRight + 26 + 'px', top: cy + 'px', right: '' });
      } else {
        fl.el.classList.add('is-left');
        Object.assign(fl.el.style, { left: '', right: W - px(0) + 26 + 'px', top: cy + 'px' });
      }
    }

    // Desktop midnight: slide down until only the top few floors and roof show.
    const showFrom = Math.max(1, F - 3);
    L.tiltPx = Math.max(0, H - 10 - py(winY(showFrom) + U.h));

    // Mobile camera: each section frames the average floor of its rooms; the
    // last section rises past the roof into the sky.
    const n = sectionIds.length;
    const raw = sectionIds.map((_, i) => {
      const list = rooms.filter((r) => r.sec === i);
      return list.length ? list.reduce((a, r) => a + r.floor, 0) / list.length : null;
    });
    for (let i = 0; i < n; i++) {
      if (raw[i] !== null) continue;
      let a = i - 1; while (a >= 0 && raw[a] === null) a--;
      let b = i + 1; while (b < n && raw[b] === null) b++;
      const va = a >= 0 ? raw[a] : null;
      const vb = b < n ? raw[b] : null;
      raw[i] = va !== null && vb !== null ? lerp(va, vb, (i - a) / (b - a)) : (va ?? vb ?? 1);
    }
    const camFor = (floor) => {
      const y = py(winY(floor) + U.h / 2);
      return Math.max(0, H * 0.48 - y);
    };
    L.cams = raw.map((f) => camFor(f));
    L.cams[n - 1] = H - L.groundY + totalH * s + 24;

    L.starX = mobile ? W * 0.76 : W * 0.7;
    L.starY = mobile ? H * 0.22 : H * 0.2;
    star.style.left = L.starX + 'px';
    star.style.top = L.starY + 'px';
  }

  // ---------- per-frame update ----------
  let hotId = null;

  function setRoomState(r, open, lit, dim) {
    if (dim !== r.state.dim) {
      r.state.dim = dim;
      r.g.classList.toggle('is-dim', dim);
      r.glow.classList.toggle('is-dim', dim);
    }
    if (open !== r.state.open) {
      r.state.open = open;
      r.g.classList.toggle('is-open', open);
      r.glow.classList.toggle('is-open', open);
      r.btn.tabIndex = open ? 0 : -1;
      if (open) r.btn.removeAttribute('aria-hidden');
      else r.btn.setAttribute('aria-hidden', 'true');
      r.btn.classList.toggle('is-open', open);
      if (!open && hotId === r.id) setHot(r.id, false);
    }
    if (lit !== r.state.lit) {
      r.state.lit = lit;
      r.g.classList.toggle('is-lit', lit);
      r.glow.classList.toggle('is-lit', lit);
    }
  }

  function update({ T, m, reduced, tilt, driftX = 0, driftY = 0 }) {
    // Rooms. Lit rooms from earlier sections dim so the current chapter stands
    // out; at midnight every light is back at full and the building is the map.
    const nSec = sectionIds.length;
    const cur = Math.max(0, Math.min(nSec - 1, reduced ? Math.round(T) : Math.floor(T + 0.12)));
    // The latest chapter with lit rooms stays at full, so a section without
    // rooms of its own (the toolbox, the night beat) keeps the last one bright.
    let focus = -1;
    for (const r of rooms) if (!r.mystery && r.sec <= cur && r.sec > focus) focus = r.sec;
    for (const r of rooms) {
      let open;
      let lit;
      if (reduced) {
        open = r.sec <= Math.round(T);
        lit = open && !r.mystery && Math.round(T) >= Math.ceil(duskT - 1e-6);
      } else {
        open = T >= r.openAt;
        lit = open && T >= r.litAt;
      }
      setRoomState(r, open, lit, lit && r.sec < focus && cur < nSec - 1);
    }
    for (const fl of floorLabels) {
      fl.el.classList.toggle('is-on', fl.rooms.some((r) => r.state.lit));
    }

    // Rig: drift + tilt (desktop) or camera climb (mobile)
    let camY;
    if (L.mobile) {
      const n = L.cams.length;
      const t = clamp(T, 0, n - 1);
      const i = Math.min(n - 2, Math.floor(t));
      // Linger on the lit roof through the night beat, then rise into the sky.
      const f = i === n - 2 ? ramp(t - i, 0.35, 1) : t - i;
      camY = lerp(L.cams[i], L.cams[i + 1], f);
    } else {
      camY = L.tiltPx * tilt;
    }
    rig.style.transform = `translate3d(${driftX.toFixed(2)}px, ${(camY + driftY).toFixed(2)}px, 0)`;

    // Sun
    const sk = keyframesAt(SUN, m);
    const s = L.s;
    if (L.mobile) {
      sun.setAttribute('cx', (L.W * 0.08).toFixed(1));
      sun.setAttribute('cy', (L.groundY + sk.dy * 0.55 * s + camY * 0.15).toFixed(1));
      sun.setAttribute('r', (sk.r * 0.6 * s).toFixed(1));
    } else {
      // Keep the whole disc inside the scene so it never sits behind the text column.
      const sr = sk.r * s;
      sun.setAttribute('cx', Math.max(sr + 12, L.tx + sk.dx * s).toFixed(1));
      sun.setAttribute('cy', (L.groundY + sk.dy * s).toFixed(1));
      sun.setAttribute('r', sr.toFixed(1));
    }
    sun.style.opacity = sk.o.toFixed(3);
    cel.style.setProperty('--sun', sk.c);

    // Moon: rises out of the horizon on the left a little before 21:00 and
    // climbs to the upper left by 23:59. Same radius as the morning sun. The
    // ground clip hides it until it clears the horizon; its halo comes first.
    const rise = ramp(m, 1235, 1439);
    const climb = 1 - Math.pow(1 - rise, 1.7); // quick off the horizon, slowing near the top
    const moonO = ramp(m, 1180, 1230);
    const mr = (L.mobile ? 0.6 : 1) * SUN[0].r * s;
    const mx = L.mobile
      ? Math.max(mr + 10, L.W * 0.2) + climb * 8
      : Math.max(mr + 14, L.tx - 20 * s - mr) + climb * 22;
    const horizon = (L.mobile ? L.H : L.groundY) + mr * 1.15;
    const my = lerp(horizon, L.H * 0.2, climb);
    moonG.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)}) scale(${mr.toFixed(2)})`);
    moonG.style.opacity = moonO.toFixed(3);
    // Warmer near the horizon, whiter as it climbs; the halo grows as the sky darkens.
    const litC = mix('#F3E3C4', '#F1EEE4', rise);
    moonLit.style.fill = litC;
    moonBloom.style.fill = litC;
    moonGlow.style.opacity = (0.8 + 0.2 * rise).toFixed(3);
    moonHalo.style.opacity = (0.75 + 0.25 * rise).toFixed(3);
    // The unlit disc is the sky with a breath of earthshine: dark against the
    // halo, so the crescent carries all the light.
    const pal = paletteAt(m);
    const skyHere = mix(pal.skyTop, pal.skyBottom, clamp(my / (L.mobile ? innerHeight : L.H)));
    moonDark.style.fill = mix(skyHere, '#AEB9D0', 0.07);
    rims.style.opacity = (ramp(climb, 0.08, 0.4) * 0.3).toFixed(3);

    // Email star: the brightest point in the sky, near midnight.
    const so = ramp(m, 1380, 1428);
    star.style.opacity = so.toFixed(3);
    const live = so > 0.5;
    if (live !== star.classList.contains('is-live')) {
      star.classList.toggle('is-live', live);
      star.tabIndex = live ? 0 : -1;
      if (live) star.removeAttribute('aria-hidden');
      else { star.setAttribute('aria-hidden', 'true'); if (tip.dataset.for === 'star') hideTip(); }
    }
    return camY;
  }

  // ---------- hover / tooltip ----------
  function setHot(id, on) {
    const r = rooms.find((x) => x.id === id);
    if (!r) return;
    if (on) {
      if (hotId && hotId !== id) setHot(hotId, false);
      if (!r.state.open) return;
      hotId = id;
      roomLayer.appendChild(r.g); // draw above its neighbours while enlarged
      r.g.classList.add('is-hot');
    } else {
      r.g.classList.remove('is-hot');
      if (hotId === id) hotId = null;
    }
  }

  function showTip(text, anchor, key, sub) {
    tip.textContent = '';
    const main = document.createElement('span');
    main.className = 'tip-main';
    main.textContent = text;
    tip.appendChild(main);
    if (sub) {
      const s2 = document.createElement('span');
      s2.className = 'tip-sub';
      s2.textContent = sub;
      tip.appendChild(s2);
    }
    tip.dataset.for = key || '';
    tip.hidden = false;
    const rr = root.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = a.left - rr.left + a.width / 2 - tw / 2;
    let top = a.top - rr.top - th - 12;
    if (key === 'star') {
      left = a.right - rr.left + 6;
      top = a.top - rr.top + a.height / 2 - th / 2;
      if (left + tw > rr.width - 8) left = a.left - rr.left - tw - 6;
    }
    if (top < 8) top = a.bottom - rr.top + 12;
    left = clamp(left, 8, Math.max(8, rr.width - tw - 8));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideTip(key) {
    if (key && tip.dataset.for !== key) return;
    tip.hidden = true;
    tip.dataset.for = '';
  }

  return {
    rooms,
    layout,
    update,
    setHot,
    showTip,
    hideTip,
    star,
    tip,
    get isMobile() { return L.mobile; },
    roomById: (id) => rooms.find((r) => r.id === id),
  };
}

/** Star field across the viewport. Stars never sit on the building: they are drawn behind it. */
export function renderStars(svg, W, H, avoid) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  const rand = mulberry32(2359);
  const count = Math.round(clamp((W * H) / 7200, 60, 240));
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.94;
    const big = rand() < 0.12;
    const r = big ? 0.9 + rand() * 0.5 : 0.45 + rand() * 0.45;
    const o = big ? 0.55 + rand() * 0.25 : 0.25 + rand() * 0.4;
    if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < 46) continue;
    const tw = rand() < 0.22 ? ` class="tw" style="animation-delay:${(-rand() * 6).toFixed(2)}s"` : '';
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${o.toFixed(2)}"${tw}/>`;
  }
  svg.innerHTML = out;
}
