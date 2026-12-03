// Loads content.json, renders every section as semantic HTML, then wires the
// scroll driver to the scene. All copy comes from content.json.
import {
  createScrollDriver, paletteAt, mix, contrast, formatClock, clamp, lerp, ramp, ease,
  toMinutes, INK, rgbList,
} from './scroll.js';
import { createScene, renderStars } from './scene.js';
import { objectSVG } from './objects.js';

// Small interface words. Override any of them with a "ui" object in content.json.
const DEFAULT_UI = { floorPrefix: 'fl.', copied: 'copied', close: 'close' };

const mqMobile = matchMedia('(max-width: 767px)');
const mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
const mqFine = matchMedia('(hover: hover) and (pointer: fine)');

// ---------- helpers ----------
const str = (v) => (typeof v === 'string' && v.trim() ? v : null);
const arr = (v) => (Array.isArray(v) ? v : []);
const pad2 = (n) => String(n).padStart(2, '0');
const isExternal = (url) => /^https?:\/\//i.test(url);

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false || k === '') continue;
    e.append(k instanceof Node ? k : String(k));
  }
  return e;
}

function linkList(list, cls = 'links') {
  const valid = arr(list).filter((l) => l && str(l.label) && str(l.url));
  if (!valid.length) return null;
  return h('ul', { class: cls },
    valid.map((l) => h('li', null, h('a', {
      href: l.url,
      class: 'ext',
      target: isExternal(l.url) ? '_blank' : null,
      rel: isExternal(l.url) ? 'noopener' : null,
    }, l.label))));
}

function stackList(list) {
  const valid = arr(list).filter(str);
  if (!valid.length) return null;
  return h('ul', { class: 'stack' }, valid.map((s) => h('li', null, s)));
}

async function loadContent() {
  const res = await fetch('content.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('content.json: HTTP ' + res.status);
  return res.json();
}

function applyMeta(c) {
  const title = str(c.meta?.title) || str(c.person?.name);
  const desc = str(c.meta?.description);
  if (title) {
    document.title = title;
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
  }
  if (desc) {
    document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', desc);
  }
  if (str(c.meta?.url)) {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) { link = h('link', { rel: 'canonical' }); document.head.append(link); }
    link.href = c.meta.url;
  }
}

// ---------- rendering ----------
function renderStory(c, ui) {
  const person = c.person || {};
  const sections = arr(c.sections).filter((s) => s && str(s.id));
  const roomsById = new Map(arr(c.rooms).filter((r) => r && r.id).map((r) => [r.id, r]));
  const items = new Map(); // id -> { type, data, section }
  const story = document.getElementById('main');
  story.textContent = '';

  const roomTag = (id, name) => {
    const r = roomsById.get(id);
    if (!r || !r.floor) return null;
    const label = str(r.label);
    const showLabel = label && !(name || '').toLowerCase().includes(label.toLowerCase());
    return h('span', { class: 'room-tag' }, `${ui.floorPrefix} ${pad2(r.floor)}`, showLabel ? ` · ${label}` : null);
  };

  const eyebrow = (s) => {
    const parts = [str(s.time), str(s.label)].filter(Boolean);
    return parts.length ? h('p', { class: 'eyebrow' }, parts.join(' · ')) : null;
  };

  const title = (s, cls = 'title') =>
    str(s.title) ? h('h2', { class: cls, id: 'h-' + s.id }, s.title) : null;

  // Captions for rooms that belong to the section itself rather than an item.
  const captions = (s) => {
    const list = arr(c.rooms).filter((r) => r && r.section === s.id && !items.has(r.id) && str(r.label));
    if (!list.length) return null;
    return h('ul', { class: 'room-caps' }, list.map((r) =>
      h('li', { 'data-item': r.id }, h('span', { class: 'room-tag' }, `${ui.floorPrefix} ${pad2(r.floor)} · ${r.label}`))));
  };

  const section = (s, cls, ...kids) => h('section', {
    class: `sec sec--${s.id} ${cls || ''}`.trim(),
    id: s.id,
    'data-section': s.id,
    'aria-labelledby': str(s.title) || s.id === sections[0]?.id ? 'h-' + s.id : null,
  }, kids);

  // ----- 06:00 hero -----
  function morning(s) {
    const name = str(person.name) || '';
    const words = name.split(/\s+/).filter(Boolean);
    const nameVis = h('span', { class: 'name-vis', 'aria-hidden': 'true' },
      words.map((w) => h('span', { class: 'word' }, [...w].map((ch) => h('span', { class: 'ch' }, ch)))));
    const plaque = arr(s.plaque).filter(str);
    return section(s, '',
      str(person.shortName) ? h('p', { class: 'shortname' }, person.shortName) : null,
      h('div', { class: 'hero' },
        name ? h('h1', { class: 'name', id: 'h-' + s.id }, h('span', { class: 'sr-only' }, name), nameVis) : null,
        str(s.headline) ? h('p', { class: 'headline' }, s.headline) : null,
        str(s.intro) ? h('p', { class: 'intro' }, s.intro) : null,
        plaque.length ? h('ul', { class: 'plaque' }, plaque.map((p) => h('li', null, p))) : null,
      ),
      captions(s),
      str(s.scrollCue) ? h('p', { class: 'scroll-cue' }, h('span', { class: 'cue-arrow', 'aria-hidden': 'true' }, '↓'), s.scrollCue) : null,
    );
  }

  // ----- 13:00 roles and path -----
  function noon(s) {
    const roles = arr(s.roles).filter((r) => r && str(r.title));
    roles.forEach((r) => r.id && items.set(r.id, { type: 'role', data: r, section: s.id }));
    const path = arr(s.path).filter((p) => p && str(p.title));
    return section(s, '',
      eyebrow(s), title(s),
      roles.length ? h('ol', { class: 'roles' }, roles.map((r) =>
        h('li', { class: 'role', 'data-item': r.id || null, id: r.id ? 'item-' + r.id : null },
          h('h3', { class: 'role-title' }, r.title),
          h('p', { class: 'role-meta' },
            str(r.org) ? h('span', null, r.org) : null,
            str(r.dates) ? h('span', { class: 'mono' }, r.dates) : null),
          str(r.line) ? h('p', { class: 'role-line' }, r.line) : null,
          roomTag(r.id, `${r.title} ${r.org || ''}`)))) : null,
      path.length ? h('ol', { class: 'path' }, path.map((p) =>
        h('li', null,
          h('span', { class: 'path-title' }, p.title),
          str(p.sub) ? h('span', { class: 'path-sub' }, p.sub) : null))) : null,
      captions(s),
    );
  }

  // ----- 18:00 projects -----
  const projectApi = { open: () => {}, toggle: () => {} };
  function evening(s) {
    const projects = arr(s.projects).filter((p) => p && str(p.name));
    projects.forEach((p, i) => { p.id = p.id || 'project-' + i; items.set(p.id, { type: 'project', data: p, section: s.id }); });
    const smaller = arr(s.smallerBuilds).filter((b) => b && str(b.name));
    smaller.forEach((b) => b.id && items.set(b.id, { type: 'build', data: b, section: s.id }));

    const rows = projects.map((p, i) => {
      const btnId = 'pbtn-' + p.id;
      const panelId = 'ppanel-' + p.id;
      const btn = h('button', {
        class: 'project-btn', id: btnId, type: 'button',
        'aria-expanded': 'true', 'aria-controls': panelId,
        onclick: () => projectApi.toggle(p.id),
      },
        h('span', { class: 'p-idx' }, str(p.index) || pad2(i + 1)),
        h('span', { class: 'p-name' }, p.name),
        str(p.tags) ? h('span', { class: 'p-tags' }, p.tags) : null,
        roomTag(p.id, p.name),
        h('span', { class: 'p-toggle', 'aria-hidden': 'true' }));
      const side = [stackList(p.stack), linkList(p.links)].filter(Boolean);
      const panel = h('div', { class: 'project-panel', id: panelId, role: 'region', 'aria-labelledby': btnId },
        str(p.problem) ? h('p', { class: 'p-problem' }, p.problem) : null,
        str(p.built) ? h('p', { class: 'p-built' }, p.built) : null,
        str(p.result) ? h('p', { class: 'p-result' }, p.result) : null,
        h('div', { class: 'p-meta' },
          mediaFigure(p, roomsById.get(p.id)),
          side.length ? h('div', { class: 'p-side' }, side) : null));
      return h('li', { class: 'project is-open', 'data-item': p.id, id: 'item-' + p.id },
        h('h3', { class: 'project-head' }, btn), panel);
    });

    // Every project starts open so a skimmer reads them all by scrolling. Each
    // row folds on its own; a room click makes sure its project is open.
    const setOpen = (row, on) => {
      row.classList.toggle('is-open', on);
      row.querySelector('.project-btn').setAttribute('aria-expanded', on ? 'true' : 'false');
      row.querySelector('.project-panel').hidden = !on;
    };
    projectApi.toggle = (id) => {
      const row = rows.find((r) => r.dataset.item === id);
      if (row) setOpen(row, !row.classList.contains('is-open'));
    };
    projectApi.open = (id, { scroll = false } = {}) => {
      const row0 = rows.find((r) => r.dataset.item === id);
      if (row0) setOpen(row0, true);
      if (scroll) {
        const row = rows.find((r) => r.dataset.item === id);
        row?.scrollIntoView({ behavior: mqReduced.matches ? 'auto' : 'smooth', block: 'start' });
        row?.querySelector('.project-btn')?.focus({ preventScroll: true });
      }
    };

    return section(s, '',
      eyebrow(s), title(s),
      rows.length ? h('ol', { class: 'projects' }, rows) : null,
      smaller.length ? h('div', { class: 'smaller' },
        str(s.smallerBuildsTitle) ? h('h3', { class: 'smaller-title' }, s.smallerBuildsTitle) : null,
        h('ul', { class: 'smaller-list' }, smaller.map((b) =>
          h('li', { class: 'build', 'data-item': b.id || null, id: b.id ? 'item-' + b.id : null },
            h('div', { class: 'build-head' },
              h('h4', { class: 'build-name' }, b.name),
              roomTag(b.id, b.name)),
            str(b.line) ? h('p', { class: 'build-line' }, b.line) : null,
            h('div', { class: 'build-foot' }, stackList(b.stack), linkList(b.links)))))) : null,
      captions(s),
    );
  }

  // ----- 19:30 toolbox -----
  function dusk(s) {
    const cert = s.certificate && str(s.certificate.line) ? s.certificate : null;
    return section(s, '',
      eyebrow(s), title(s),
      str(s.prose) ? h('p', { class: 'prose' }, s.prose) : null,
      cert ? h('p', { class: 'cert' }, str(cert.url)
        ? h('a', { href: cert.url, class: 'ext', target: isExternal(cert.url) ? '_blank' : null, rel: 'noopener' }, cert.line)
        : cert.line) : null,
      captions(s),
    );
  }

  // ----- 21:00 hacks -----
  function hacks(s) {
    const list = arr(s.hacks).filter((x) => x && str(x.name));
    list.forEach((x) => x.id && items.set(x.id, { type: 'hack', data: x, section: s.id }));
    return section(s, '',
      eyebrow(s), title(s),
      list.length ? h('ul', { class: 'hacks' }, list.map((x) =>
        h('li', { class: 'hack', 'data-item': x.id || null, id: x.id ? 'item-' + x.id : null },
          h('div', { class: 'hack-head' },
            h('h3', { class: 'hack-name' }, x.name),
            str(x.status) ? h('span', { class: 'status' }, x.status) : null),
          str(x.line) ? h('p', { class: 'hack-line' }, x.line) : null,
          roomTag(x.id, x.name)))) : null,
      captions(s),
    );
  }

  // ----- 22:30 night -----
  function night(s) {
    return section(s, '',
      eyebrow(s), title(s),
      str(s.line) ? h('p', { class: 'line' }, s.line) : null,
      captions(s),
    );
  }

  // ----- 23:59 contact -----
  function midnight(s) {
    const email = str(person.email);
    return section(s, '',
      h('div', { class: 'contact' },
        eyebrow(s), title(s, 'title title-xl'),
        str(s.line) ? h('p', { class: 'line' }, s.line) : null,
        email ? h('p', { class: 'email' }, h('a', { href: 'mailto:' + email }, email)) : null,
        linkList(person.links, 'links links-contact'),
        captions(s)),
      (str(s.footerLeft) || str(s.footerRight)) ? h('footer', { class: 'site-foot' },
        str(s.footerLeft) ? h('p', null, s.footerLeft) : null,
        str(s.footerRight) ? h('p', null, s.footerRight) : null) : null,
    );
  }

  // Unknown section ids still render their common fields.
  function generic(s) {
    return section(s, '',
      eyebrow(s), title(s),
      str(s.line) ? h('p', { class: 'line' }, s.line) : null,
      str(s.prose) ? h('p', { class: 'prose' }, s.prose) : null,
      captions(s));
  }

  const renderers = { morning, noon, evening, dusk, hacks, night, midnight };
  const els = sections.map((s, i) => {
    const fn = i === 0 ? morning : renderers[s.id] || generic;
    const el = fn(s);
    story.append(el);
    return el;
  });

  return { sections, sectionEls: els, items, openProject: (id, o) => projectApi.open(id, o) };
}

// ---------- project media (lazy) ----------
const mediaIO = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  for (const e of entries) {
    const fig = e.target;
    if (e.isIntersecting && fig.dataset.src && !fig.dataset.loaded) loadMedia(fig);
    const v = fig.querySelector('video');
    if (v && fig.classList.contains('has-media')) {
      if (e.isIntersecting && !mqReduced.matches) v.play().catch(() => {});
      else v.pause();
    }
  }
}, { rootMargin: '300px 0px' }) : null;

function mediaFigure(p, room) {
  const fig = h('figure', { class: 'media', 'aria-hidden': 'true', html: objectSVG(room?.object, 'media-obj') });
  if (str(p.media)) {
    fig.dataset.src = p.media;
    if (mediaIO) mediaIO.observe(fig);
  }
  return fig;
}

function loadMedia(fig) {
  fig.dataset.loaded = '1';
  const src = fig.dataset.src;
  if (/\.(png|jpe?g|webp|avif|gif)$/i.test(src)) {
    const img = h('img', { src, alt: '', decoding: 'async', loading: 'lazy' });
    img.addEventListener('load', () => fig.classList.add('has-media'), { once: true });
    img.addEventListener('error', () => img.remove(), { once: true });
    fig.append(img);
    return;
  }
  const v = document.createElement('video');
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('muted', '');
  v.preload = 'metadata';
  v.addEventListener('loadeddata', () => {
    fig.classList.add('has-media');
    if (!mqReduced.matches) v.play().catch(() => {});
  }, { once: true });
  v.addEventListener('error', () => v.remove(), { once: true });
  v.src = src;
  fig.append(v);
}

// ---------- clipboard ----------
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  const ta = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0;top:0;left:0' });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

// ---------- main ----------
async function main() {
  let c;
  try {
    c = await loadContent();
  } catch (err) {
    console.error('[portfolio] could not load content.json. Serve the folder over http (see README).', err);
    const ns = document.querySelector('noscript');
    const story = document.getElementById('main');
    if (ns && story) story.innerHTML = ns.textContent;
    document.documentElement.classList.add('is-fallback');
    return;
  }

  const ui = { ...DEFAULT_UI, ...(c.ui || {}) };
  applyMeta(c);
  const story = renderStory(c, ui);
  const { sections, sectionEls, items } = story;
  if (!sections.length) return;
  const sectionById = new Map(sections.map((s) => [s.id, s]));
  const person = c.person || {};
  const email = str(person.email);
  const contactSec = sections[sections.length - 1];

  const driver = createScrollDriver(sections.map((s) => s.time || '00:00'));
  const duskT = driver.tForMinutes(toMinutes('18:00'));

  const root = document.documentElement;
  const sceneRoot = document.getElementById('scene');
  const groundEl = document.querySelector('.ground');
  const starsSvg = document.querySelector('.stars');
  const clockTime = document.querySelector('.clock-time');
  const clockNote = document.querySelector('.clock-note');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  // ----- sheet (mobile room details) -----
  const sheet = document.getElementById('sheet');
  const sheetBody = sheet.querySelector('.sheet-body');
  const sheetPanel = sheet.querySelector('.sheet-panel');
  sheet.querySelector('.sheet-close').setAttribute('aria-label', ui.close);
  let sheetReturn = null;

  function detailsFor(id) {
    const room = scene.roomById(id);
    const it = items.get(id);
    const out = [];
    if (room?.floor) out.push(h('p', { class: 'room-tag' }, `${ui.floorPrefix} ${pad2(room.floor)}`));
    if (it?.type === 'project') {
      const p = it.data;
      out.push(h('h2', { id: 'sheet-title', class: 'sheet-title' }, p.name),
        str(p.tags) ? h('p', { class: 'mono' }, p.tags) : null,
        str(p.problem) ? h('p', { class: 'p-problem' }, p.problem) : null,
        str(p.built) ? h('p', null, p.built) : null,
        str(p.result) ? h('p', { class: 'p-result' }, p.result) : null,
        stackList(p.stack), linkList(p.links));
    } else if (it?.type === 'role') {
      const r = it.data;
      out.push(h('h2', { id: 'sheet-title', class: 'sheet-title' }, r.title),
        h('p', { class: 'mono' }, [str(r.org), str(r.dates)].filter(Boolean).join(' · ')),
        str(r.line) ? h('p', null, r.line) : null);
    } else if (it?.type === 'build') {
      const b = it.data;
      out.push(h('h2', { id: 'sheet-title', class: 'sheet-title' }, b.name),
        str(b.line) ? h('p', null, b.line) : null, stackList(b.stack), linkList(b.links));
    } else if (it?.type === 'hack') {
      const x = it.data;
      out.push(h('h2', { id: 'sheet-title', class: 'sheet-title' }, x.name),
        str(x.status) ? h('p', { class: 'mono' }, x.status) : null,
        str(x.line) ? h('p', null, x.line) : null);
    } else if (room) {
      const s = sectionById.get(room.section) || {};
      out.push(h('h2', { id: 'sheet-title', class: 'sheet-title' }, room.label || room.id),
        room.mystery && str(s.mysteryHover) ? h('p', null, s.mysteryHover)
          : str(s.headline) ? h('p', { class: 'p-problem' }, s.headline)
            : str(s.title) ? h('p', null, s.title) : null,
        !room.mystery && str(s.intro) ? h('p', null, s.intro) : null);
    }
    return out.filter(Boolean);
  }

  function openSheet(id, from) {
    sheetBody.textContent = '';
    sheetBody.append(...detailsFor(id));
    sheetReturn = from || document.activeElement;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('is-open'));
    sheet.querySelector('.sheet-close').focus({ preventScroll: true });
    document.addEventListener('keydown', sheetKeys);
  }
  function closeSheet() {
    if (sheet.hidden) return;
    sheet.classList.remove('is-open');
    document.removeEventListener('keydown', sheetKeys);
    const done = () => { sheet.hidden = true; };
    if (mqReduced.matches) done(); else setTimeout(done, 260);
    sheetReturn?.focus?.({ preventScroll: true });
  }
  function sheetKeys(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Tab') {
      const f = [...sheetPanel.querySelectorAll('a[href], button')];
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  sheet.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });

  // ----- scene -----
  const mysteryText = (room) => str(sectionById.get(room.section)?.mysteryHover) || room.label;

  function scrollToItem(id) {
    const room = scene.roomById(id);
    const target = document.getElementById('item-' + id) ||
      document.querySelector(`[data-item="${CSS.escape(id)}"]`) ||
      (room && document.getElementById(room.section));
    target?.scrollIntoView({ behavior: mqReduced.matches ? 'auto' : 'smooth', block: 'center' });
  }

  const scene = createScene({
    root: sceneRoot,
    content: c,
    sectionIds: sections.map((s) => s.id),
    duskT,
    onActivate(id, btn) {
      const room = scene.roomById(id);
      if (!room) return;
      if (room.mystery) {
        if (scene.tip.dataset.for === 'room:' + id && !scene.tip.hidden) scene.hideTip();
        else scene.showTip(mysteryText(room), btn, 'room:' + id);
        return;
      }
      if (mqMobile.matches) { openSheet(id, btn); return; }
      const it = items.get(id);
      if (it?.type === 'project') story.openProject(id, { scroll: true });
      else scrollToItem(id);
    },
    onHover(id, on, btn, kind) {
      const room = scene.roomById(id);
      if (!room) return;
      if (on) {
        scene.setHot(id, true);
        // Mouse hover, or keyboard focus. A tap also focuses, but shows no tip.
        if ((kind === 'hover' && mqFine.matches) || (kind === 'focus' && btn.matches(':focus-visible'))) {
          scene.showTip(room.mystery ? mysteryText(room) : room.label || id, btn, 'room:' + id);
        }
      } else {
        scene.setHot(id, false);
        scene.hideTip('room:' + id);
      }
    },
  });

  // Text items light up their room on hover (desktop).
  document.getElementById('main').addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const item = e.target.closest('[data-item]');
    if (item) scene.setHot(item.dataset.item, true);
  });
  document.getElementById('main').addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const item = e.target.closest('[data-item]');
    if (item && !item.contains(e.relatedTarget)) scene.setHot(item.dataset.item, false);
  });

  // ----- email star -----
  const starHint = str(contactSec.starHint) || '';
  const star = scene.star;
  if (email) {
    star.setAttribute('aria-label', starHint ? `${email}, ${starHint}` : email);
    let copiedUntil = 0;
    const showStarTip = (sub) => scene.showTip(email, star, 'star', sub);
    star.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showStarTip(starHint); });
    star.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && Date.now() > copiedUntil) scene.hideTip('star');
    });
    star.addEventListener('focus', () => showStarTip(starHint));
    star.addEventListener('blur', () => scene.hideTip('star'));
    star.addEventListener('click', async () => {
      const ok = await copyText(email);
      if (ok) {
        copiedUntil = Date.now() + 1600;
        showStarTip(ui.copied);
        setTimeout(() => { if (Date.now() >= copiedUntil) scene.hideTip('star'); }, 1700);
      } else {
        window.location.href = 'mailto:' + email;
      }
    });
  } else {
    star.remove();
  }

  // ----- layout -----
  let mobile = mqMobile.matches;
  let starsKey = '';
  function measure() {
    mobile = mqMobile.matches;
    root.classList.toggle('is-mobile', mobile);
    const W = sceneRoot.clientWidth;
    const H = sceneRoot.clientHeight;
    const groundH = mobile ? 30 : groundEl.offsetHeight;
    scene.layout({ mobile, W, H, groundH });
    driver.measure(sectionEls, mobile ? 0.8 : 0.55);
    const key = innerWidth + 'x' + innerHeight + (mobile ? 'm' : 'd');
    if (key !== starsKey) {
      starsKey = key;
      const sr = star.getBoundingClientRect();
      renderStars(starsSvg, innerWidth, innerHeight, { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 });
    }
    root.style.setProperty('--scene-h-px', H + 'px');
    snapNext = true;
    dirty = true;
    tick();
  }

  // ----- per-frame -----
  let dirty = true;
  let raf = 0;
  let textMode = null;
  let pointer = null;
  let lettersDirty = false;
  let drift = { x: 0, tx: 0 };
  const varCache = {};
  const setVar = (k, v) => { if (varCache[k] !== v) { varCache[k] = v; root.style.setProperty(k, v); } };
  const letters = [...document.querySelectorAll('.name .ch')];
  const n = sections.length;

  function solveScrim(texts, bgs, scrimHex, target) {
    const ok = (a) => texts.every((t) => bgs.every((b) => contrast(t, mix(b, scrimHex, a)) >= target));
    if (ok(0)) return 0;
    let lo = 0;
    let hi = 0.92;
    if (!ok(hi)) return hi;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (ok(mid)) hi = mid; else lo = mid;
    }
    return hi;
  }

  // The page itself scrolls natively. The scene follows the scroll position
  // through a short critically damped ease, so a wheel notch glides instead of
  // jumping, and colour changes are spread over time rather than one frame.
  let smoothY = window.scrollY;
  let inkK = null; // 0 = dark ink, 1 = cream; eased toward the chosen mode
  let lastTs = 0;

  function frame(ts) {
    raf = 0;
    const reduced = mqReduced.matches;
    const now = ts || performance.now();
    const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60;
    lastTs = now;
    const targetY = window.scrollY;
    if (reduced || snapNext) { smoothY = targetY; snapNext = false; }
    else smoothY += (targetY - smoothY) * (1 - Math.exp(-dt / 0.11));
    let animating = false;
    if (Math.abs(targetY - smoothY) > 0.25) animating = true; else smoothY = targetY;
    const Traw = driver.tAt(smoothY);
    const T = reduced ? Math.round(Traw) : Traw;
    const m = driver.minutesAt(T);
    const p = paletteAt(m);

    // Colours
    const ground = mix(p.skyBottom, '#000000', 0.07);
    const sceneRatio = mobile ? clamp(sceneRoot.clientHeight / innerHeight, 0, 1) : 0.6;
    const skyMid = mix(p.skyTop, p.skyBottom, sceneRatio);
    setVar('--sky-top', p.skyTop);
    setVar('--sky-bottom', p.skyBottom);
    setVar('--sky-mid', skyMid);
    setVar('--ground', ground);
    setVar('--b-base', p.base);
    setVar('--b-shade', p.shade);
    setVar('--b-win', p.win);
    setVar('--room-day', mix(p.win, p.skyTop, 0.42));
    setVar('--obj-day', mix(p.shade, INK.dark, 0.62));

    // Text: dark ink by day, cream after dusk. Pick whichever reads better
    // against the sky behind the text, then add just enough backdrop for AA.
    const bgs = mobile ? [mix(p.skyTop, p.skyBottom, Math.min(0.98, sceneRatio + 0.02)), p.skyBottom] : [p.skyTop, p.skyBottom, ground];
    const worst = (texts) => Math.min(...texts.flatMap((t) => bgs.map((b) => contrast(t, b))));
    const inkW = worst([INK.dark]);
    const creamW = worst([INK.cream, INK.muted]);
    if (reduced || textMode === null) textMode = inkW >= creamW ? 'ink' : 'cream';
    else if (textMode === 'ink' && creamW > inkW + 0.25) textMode = 'cream';
    else if (textMode === 'cream' && inkW > creamW + 0.25) textMode = 'ink';
    // Cross-fade between the two text modes over ~0.9s instead of switching in
    // one frame. Each mode keeps its own AA backdrop; the two are blended too.
    const kTarget = textMode === 'ink' ? 0 : 1;
    if (inkK === null || reduced) inkK = kTarget;
    else if (inkK !== kTarget) {
      const step = dt / 0.9;
      inkK = Math.abs(kTarget - inkK) <= step ? kTarget : inkK + Math.sign(kTarget - inkK) * step;
      animating = true;
    }
    const k = ease(inkK);
    const scrimInk = solveScrim([INK.dark], bgs, '#FBF3DF', 4.6);
    const scrimCream = solveScrim([INK.cream, INK.muted], bgs, '#0B0B10', 4.6);
    const textHex = mix(INK.dark, INK.cream, k);
    root.dataset.ink = k < 0.5 ? 'ink' : 'cream';
    setVar('--text', textHex);
    setVar('--muted', mix(INK.dark, INK.muted, k));
    setVar('--accent', mix(INK.accent, INK.muted, k));
    setVar('--text-rgb', rgbList(textHex));
    setVar('--scrim-rgb', rgbList(mix('#FBF3DF', '#0B0B10', k)));
    setVar('--scrim-a', lerp(scrimInk, scrimCream, k).toFixed(3));
    setVar('--pill-bg', mix(mix(p.skyTop, '#FFFFFF', 0.45), mix(p.skyTop, '#000000', 0.35), k));
    setVar('--stars-a', (ramp(m, 1110, 1260) * 0.75 + ramp(m, 1260, 1439) * 0.25).toFixed(3));
    if (themeMeta && varCache.theme !== p.skyTop) { varCache.theme = p.skyTop; themeMeta.setAttribute('content', p.skyTop); }

    // Clock
    const time = formatClock(m);
    if (clockTime.textContent !== time) clockTime.textContent = time;
    // The note belongs to the section on screen: it changes as the next one arrives.
    const cur = sections[clamp(Math.floor(Traw + 0.12), 0, n - 1)];
    const note = str(cur.clockNote) || '';
    if (clockNote.textContent !== note) clockNote.textContent = note;

    // Drift (desktop, motion allowed): a few px with scroll and pointer.
    let driftY = 0;
    if (!reduced && !mobile) {
      driftY = -5 * (Traw / (n - 1));
      drift.x += (drift.tx - drift.x) * 0.08;
      if (Math.abs(drift.tx - drift.x) > 0.02) animating = true;
    } else {
      drift.x = 0;
    }

    const tilt = clamp(T - (n - 2), 0, 1);
    const camY = scene.update({ T, m, reduced, tilt, driftX: drift.x, driftY });
    setVar('--tilt', (mobile ? 0 : camY).toFixed(1) + 'px');

    // Hero letters lean toward the cursor.
    if (lettersDirty && letters.length) {
      lettersDirty = false;
      const active = !reduced && mqFine.matches && !mobile && pointer && window.scrollY < innerHeight * 1.2;
      for (const ch of letters) {
        if (!active) { ch.style.transform = ''; continue; }
        const r = ch.getBoundingClientRect();
        const dx = pointer.x - (r.left + r.width / 2);
        const dy = pointer.y - (r.top + r.height / 2);
        const fall = 1 / (1 + Math.hypot(dx, dy) / 700);
        ch.style.transform = `rotate(${(clamp(dx / 80, -1, 1) * 5 * fall).toFixed(2)}deg)`;
      }
    }

    dirty = false;
    if (animating) tick();
  }

  function tick() { if (!raf) raf = requestAnimationFrame(frame); }
  let snapNext = true;

  window.addEventListener('scroll', () => {
    dirty = true;
    lettersDirty = true;
    // Room tips are anchored to a building that moves with scroll.
    if (scene.tip.dataset.for?.startsWith('room:')) scene.hideTip();
    tick();
  }, { passive: true });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer = { x: e.clientX, y: e.clientY };
    drift.tx = ((e.clientX / innerWidth) - 0.5) * -6;
    lettersDirty = true;
    tick();
  }, { passive: true });

  let resizeRaf = 0;
  const onResize = () => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(measure); };
  window.addEventListener('resize', onResize);
  mqMobile.addEventListener?.('change', () => { closeSheet(); onResize(); });
  mqReduced.addEventListener?.('change', () => { lettersDirty = true; onResize(); });
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(document.getElementById('main'));
  document.fonts?.ready.then(onResize);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') scene.hideTip(); });

  measure();
  frame();
  root.classList.add('is-ready');
}

main();
