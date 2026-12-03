// Scroll driver, clock and colour interpolation.
// Everything visual is a function of one number: the time of day in minutes,
// derived from how far the page has been scrolled through its sections.

// Palette keyframes from the brief (section 4). Design constants, not copy.
export const PALETTE = [
  { m: toMinutes('06:00'), skyTop: '#F4ECDF', skyBottom: '#FBF3DF', base: '#E3D8C6', shade: '#D2C5B0', win: '#CDBFA9' },
  { m: toMinutes('13:00'), skyTop: '#FAE6B8', skyBottom: '#F6C88A', base: '#E7C597', shade: '#D4AE7E', win: '#CFAB78' },
  { m: toMinutes('18:00'), skyTop: '#F0B070', skyBottom: '#C2706A', base: '#6E4636', shade: '#5A382C', win: '#4A2F28' },
  { m: toMinutes('19:30'), skyTop: '#8E5A6A', skyBottom: '#3A3560', base: '#3A2E3E', shade: '#2E2433', win: '#33293A' },
  { m: toMinutes('21:00'), skyTop: '#3A3560', skyBottom: '#1E1D33', base: '#1E1C2C', shade: '#171624', win: '#26243A' },
  { m: toMinutes('22:30'), skyTop: '#14141C', skyBottom: '#0E0E14', base: '#0F0F16', shade: '#0B0B10', win: '#17171F' },
  { m: toMinutes('23:59'), skyTop: '#0F0F15', skyBottom: '#07070A', base: '#0C0C12', shade: '#09090D', win: '#15151D' },
];

export const INK = { dark: '#1F1B16', accent: '#8A5A2B', cream: '#F3EEE4', muted: '#D9D3C7' };

export function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatClock(min) {
  const total = Math.max(0, Math.min(23 * 60 + 59, Math.floor(min + 1e-6)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (x) => (1 - Math.cos(Math.PI * clamp(x))) / 2;
/** 0 before a, 1 after b, linear between. */
export const ramp = (v, a, b) => clamp((v - a) / (b - a));

// ---------- colour ----------
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]);
}
export function rgbList(hex) {
  return hexToRgb(hex).join(',');
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Interpolates any list of {m, ...hexKeys} keyframes at minute m. */
export function keyframesAt(frames, m) {
  if (m <= frames[0].m) return { ...frames[0] };
  const last = frames[frames.length - 1];
  if (m >= last.m) return { ...last };
  let i = 0;
  while (i < frames.length - 2 && m > frames[i + 1].m) i++;
  const a = frames[i];
  const b = frames[i + 1];
  const t = (m - a.m) / (b.m - a.m);
  const out = { m };
  for (const k of Object.keys(a)) {
    if (k === 'm') continue;
    out[k] = typeof a[k] === 'number' ? lerp(a[k], b[k], t) : mix(a[k], b[k], t);
  }
  return out;
}

export const paletteAt = (m) => keyframesAt(PALETTE, m);

// ---------- scroll driver ----------
/**
 * Maps scroll position to a section-float T (0 = first section, n-1 = last)
 * and to clock minutes. Section i is "reached" when its top crosses a line
 * at anchorRatio of the viewport height. Each step between two sections is
 * eased, so the day lingers on each section and moves between them.
 */
export function createScrollDriver(times) {
  const mins = times.map(toMinutes);
  let anchors = mins.map((_, i) => i);

  function measure(sectionEls, anchorRatio) {
    const vh = window.innerHeight;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const sy = window.scrollY;
    anchors = sectionEls.map((el, i) => {
      if (i === 0) return 0;
      const top = el.getBoundingClientRect().top + sy;
      return Math.min(maxScroll, top - vh * anchorRatio);
    });
    // The last section's time is always reached at the very bottom.
    anchors[anchors.length - 1] = Math.min(anchors[anchors.length - 1], maxScroll);
    for (let i = 1; i < anchors.length; i++) {
      anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
    }
  }

  function tAt(y) {
    const n = anchors.length;
    if (y <= anchors[0]) return 0;
    if (y >= anchors[n - 1]) return n - 1;
    let i = 0;
    while (i < n - 2 && y >= anchors[i + 1]) i++;
    return i + ease((y - anchors[i]) / (anchors[i + 1] - anchors[i]));
  }

  function minutesAt(T) {
    const n = mins.length;
    const t = clamp(T, 0, n - 1);
    const i = Math.min(n - 2, Math.floor(t));
    return lerp(mins[i], mins[i + 1], t - i);
  }

  /** Inverse of minutesAt: the T at which the clock shows m. */
  function tForMinutes(m) {
    if (m <= mins[0]) return 0;
    for (let i = 0; i < mins.length - 1; i++) {
      if (m <= mins[i + 1]) return i + (m - mins[i]) / (mins[i + 1] - mins[i]);
    }
    return mins.length - 1;
  }

  return { measure, tAt, minutesAt, tForMinutes, get anchors() { return anchors.slice(); } };
}
