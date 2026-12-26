// Page logic: clock, camera, panels, labels and picking.
import { add, clamp, cross, lerp, mod, scale, smooth, sub, unit } from './math.js';
import { loadModel } from './model.js';
import { Body, deform } from './body.js';
import { Renderer } from './renderer.js';
import { MOTIONS, SLIDERS, freeStart, target } from './motions.js';
import { describe } from './names.js';
import { details } from './details.js';

const $ = id => document.getElementById(id);
const FOV = 27, SPEEDS = [1, .5, .25], SCALES = [1.5, 1.25, 1, .8, .65];
const ICON = { play: 'M8 5.500v13l10.500-6.500z', pause: 'M8 6v12M16 6v12' };
const phone = matchMedia('(max-width:820px)');
const params = new URLSearchParams(location.search);
const small = params.has('lite') || (matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820);

const ui = {
  motion: MOTIONS[0], clock: 0, playing: true, speed: 1,
  layer: 'focus', names: true, selected: -1, only: false, hidden: new Set(), free: { ...freeStart },
  cam: { az: 0, el: 0, zoom: 1, pan: [0, 0, 0] }, from: null, dirty: true,
};
let model, body, renderer, alpha, pose, anchors = [], view, scaleStep = small ? 2 : 0, coarse;

// ---------- panels ----------
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
const percent = v => { const n = Math.round(v * 100); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`; };

function buildTabs() {
  $('tabs').replaceChildren(...MOTIONS.map(m => el('button', { textContent: m.tab, onclick: () => choose(m) })));
  $('sliders').replaceChildren(...SLIDERS.map(([k, name, , , lo, hi]) => {
    const out = el('output'), input = el('input', { type: 'range', min: lo, max: hi, step: 1, id: `s-${k}`, value: ui.free[k] });
    const show = () => { out.textContent = `${input.value}°`; };
    input.oninput = () => { ui.free[k] = +input.value; show(); ui.dirty = true; };
    show();
    return el('label', {}, name, out, input);
  }));
}

function choose(m, first = false) {
  const same = m === ui.motion && !first;
  ui.motion = m;
  if (same) return resetView();
  ui.clock = 0;
  ui.playing = true; // only the pause button stops it
  ui.speed = m.rate || 1;
  ui.layer = 'focus';
  ui.selected = -1; ui.only = false; ui.hidden.clear();
  if (!first) history.replaceState(null, '', `#${m.id}`);
  [...$('tabs').children].forEach((b, i) => b.setAttribute('aria-current', MOTIONS[i] === m));
  const tab = $('tabs').children[MOTIONS.indexOf(m)];
  $('tabs').scrollTo({ left: tab.offsetLeft - 60, behavior: 'smooth' });
  document.querySelector('h1').textContent = m.name;
  $('sliders').hidden = !m.free;
  $('time').hidden = !!m.free;
  $('segs').replaceChildren(...m.phases.map(([a, b, name]) => el('div', { style: `flex:${b - a}` }, el('span', { textContent: name }))));
  $('segs').className = m.phases.length > 2 ? 'many' : '';
  $('seek').max = m.T || 1;
  const legend = m.colour === 'act' ? [['var(--short)', 'dolgozik'], ['#8d1f18', 'pihen']] : [['var(--short)', 'rövidül'], ['var(--long)', 'megnyúlik'], ['var(--tendon)', 'ín']];
  if (m.cart) legend.push(['#6fbfd8', 'porc']);
  $('legend').replaceChildren(...legend.map(([c, t]) => el('span', { textContent: t, style: `--c:${c}` })));
  buildRows(m.gauges);
  buildLabels(m);
  shown.phase = null;
  syncButtons();
  resetView(first);
}

function buildRows(list) {
  $('rows').replaceChildren(...list.map(([name, title]) => {
    const row = el('div', { className: ui.motion.colour === 'act' ? 'row act' : 'row' }, el('div', {}, el('span', { textContent: title }), el('b')), el('i', {}, el('u')));
    row.muscle = body.index[name];
    return row;
  }));
}

function syncButtons() {
  $('play').querySelector('path').setAttribute('d', ui.playing ? ICON.pause : ICON.play);
  $('play').setAttribute('aria-label', ui.playing ? 'Megállítás' : 'Lejátszás');
  $('speed').textContent = { 1: '1×', .5: '½×', .25: '¼×' }[ui.speed];
  for (const b of $('layers').children) b.setAttribute('aria-pressed', b.dataset.layer === ui.layer);
  $('names').setAttribute('aria-pressed', ui.names);
  $('only').setAttribute('aria-pressed', ui.only);
  $('show').hidden = !ui.hidden.size;
  $('card').hidden = ui.selected < 0;
  document.body.classList.toggle('free', !!ui.motion.free);
  document.body.classList.toggle('has-card', ui.selected >= 0);
  ui.dirty = true;
}

function select(id) {
  ui.selected = id;
  if (id < 0) ui.only = false;
  else {
    const d = describe(model.meta.parts[id]), card = $('card');
    card.querySelector('h2').textContent = d.hu;
    card.querySelector('.latin').textContent = d.la + (d.side ? ` · ${d.side} oldal` : '');
    card.querySelector('.use').textContent = d.what;
    const more = details(model.meta.parts[id]);
    card.querySelector('dl').replaceChildren(...more.rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
    card.querySelector('.note').textContent = more.note;
    card.scrollTop = 0;
  }
  syncButtons();
}

const shown = {};
function updateText(t) {
  const m = ui.motion, phase = m.phases.findIndex(([a, b]) => t >= a && t < b), i = phase < 0 ? m.phases.length - 1 : phase;
  if (shown.phase !== i) {
    shown.phase = i;
    $('phase').textContent = m.side ? `${m.side}: ${m.phases[i][2].toLowerCase()}` : m.phases[i][2];
    $('what').textContent = m.phases[i][3];
    [...$('segs').children].forEach((e, k) => e.classList.toggle('on', k === i));
  }
  if (!m.free) $('seek').value = t;
  const title = document.querySelector('#gauges h2'), text = m.angle(t, pose.q);
  if (title.textContent !== text) title.textContent = text;
  if (m.free) {
    const top = [...pose.muscles].map(([id, v]) => [model.meta.parts[id], Math.abs(v.belly - 1)]).filter(([p]) => m.candidates[p.name]).sort((a, b) => b[1] - a[1]).slice(0, phone.matches ? 2 : 4);
    const key = top.map(([p]) => p.id).sort().join();
    if (key !== shown.top) { shown.top = key; buildRows(top.map(([p]) => [p.name, m.candidates[p.name]])); }
  } else shown.top = null;
  for (const row of $('rows').children) gauge(row, row.muscle, t);
  if (ui.selected >= 0) {
    const live = document.querySelector('.live'), p = model.meta.parts[ui.selected];
    if (pose.muscles.has(p.id)) {
      if (!live.firstChild) live.append(el('div', { className: 'row' }, el('div', {}, el('span', { textContent: 'Izomhas hossza' }), el('b')), el('i', {}, el('u'))));
      gauge(live.firstChild, p.id, t, true);
    } else live.replaceChildren();
  }
}

function gauge(row, id, t, forceLength = false) {
  const [text, bar] = [row.querySelector('b'), row.querySelector('u')];
  if (ui.motion.activity && !forceLength) {
    const v = ui.motion.activity(model.meta.parts[id].name, t);
    text.textContent = v > .5 ? 'dolgozik' : v > .08 ? 'kapcsol' : 'pihen';
    bar.style.cssText = `left:0;width:${v * 100}%;background:var(--short)`;
    return;
  }
  const v = pose.muscles.get(id).belly - 1, w = clamp(Math.abs(v) / .5) * 50, tone = v < 0 ? 'var(--short)' : 'var(--long)';
  text.textContent = percent(v);
  text.style.color = Math.abs(v) < .005 ? '' : tone;
  bar.style.cssText = `left:${v < 0 ? 50 - w : 50}%;width:${w}%;background:${tone}`;
}

// ---------- labels ----------
const shortLatin = s => s.replace('Musculus', 'm.').replace('Ligamentum', 'lig.').replace(/, (caput|pars) .*/, '');
function buildLabels(m) {
  const a = m.view.az * Math.PI / 180, facing = [Math.sin(a), 0, Math.cos(a)];
  $('labels').replaceChildren();
  $('lines').replaceChildren();
  anchors = m.labels.map(name => {
    const part = model.meta.parts[body.index[name]], mesh = coarse[part.id], rule = m.anchor?.[name], d = describe(part);
    let c = [0, 0, 0], n = 0, best = 0, score = -Infinity;
    const ok = i => { const x = mesh.attr.subarray(i * 10, i * 10 + 3); return rule ? rule(x) : true; };
    for (let i = 0; i < mesh.count; i++) if (ok(i)) { c = add(c, mesh.attr.subarray(i * 10, i * 10 + 3)); n++; }
    c = scale(c, 1 / n);
    for (let i = 0; i < mesh.count; i++) {
      if (!ok(i)) continue;
      const v = sub(mesh.attr.subarray(i * 10, i * 10 + 3), c), out = v[0] * facing[0] + v[2] * facing[2];
      const s = out - 1.6 * Math.hypot(v[0] - facing[0] * out, v[1], v[2] - facing[2] * out);
      if (s > score) { score = s; best = i; }
    }
    const box = el('div', {}, el('b', { textContent: m.short?.[name] || d.hu }), el('span', { textContent: shortLatin(d.la) }));
    $('labels').append(box);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'), spot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    spot.setAttribute('r', 4);
    $('lines').append(line, spot);
    return { part, mesh, vertex: best, box, line, spot };
  });
}

function placeLabels() {
  const r = view.free, on = ui.names && ui.layer !== 'all' && r.right - r.left > 330, W = innerWidth, H = innerHeight;
  const list = anchors.filter(a => {
    const visible = on && alpha[a.part.id] > .5;
    a.box.style.display = visible ? '' : 'none';
    a.line.style.display = a.spot.style.display = visible ? '' : 'none';
    return visible;
  });
  if (!list.length) return;
  for (const a of list) {
    const [x, y] = renderer.project(deform(a.part, a.mesh, a.vertex, pose));
    a.x = x * W; a.y = y * H; a.w = a.box.offsetWidth; a.h = a.box.offsetHeight;
  }
  const widest = g => Math.max(...g.map(a => a.w)), gap = phone.matches ? 26 : 64;
  // both sides get about the same number of labels; the outermost points decide
  const order = [...list].sort((a, b) => a.x - b.x), half = Math.ceil(order.length / 2);
  const xs = order.map(a => a.x);
  for (const [side, group] of [['left', order.slice(0, half)], ['right', order.slice(half)]]) {
    group.sort((a, b) => a.y - b.y);
    let y = r.top;
    group.forEach((a, i) => {
      const rest = group.slice(i).reduce((s, b) => s + b.h + 12, 0);
      a.ty = Math.max(y, Math.min(a.y - a.h / 2, r.bottom - rest));
      y = a.ty + a.h + 12;
    });
    for (const a of group) {
      const left = side === 'left';
      // the inner edge of the text column stays clear of the outermost point
      const edge = left ? Math.max(r.left + widest(group), Math.min(...xs) - gap) : Math.min(r.right - widest(group), Math.max(...xs) + gap);
      a.box.className = left ? 'right' : '';
      a.box.style.transform = `translate(${left ? edge - a.w : edge}px,${a.ty}px)`;
      const ex = left ? edge + 7 : edge - 7, ey = a.ty + Math.min(a.h / 2, 12);
      a.line.setAttribute('d', `M${ex} ${ey}H${left ? Math.min(ex + 14, a.x) : Math.max(ex - 14, a.x)}L${a.x} ${a.y}`);
      a.spot.setAttribute('cx', a.x); a.spot.setAttribute('cy', a.y);
    }
  }
}

// ---------- camera ----------
function resetView(jump = false) {
  const v = ui.motion.view;
  ui.from = jump || !view ? null : { ...ui.cam, at: view.at, dist: view.dist, start: performance.now() };
  ui.cam = { az: v.az, el: v.el, zoom: 1, pan: [0, 0, 0] };
  if (ui.from) ui.from.az = v.az + mod(ui.from.az - v.az + 180, 360) - 180;
  ui.dirty = true;
}

/** Part of the window that no panel covers. */
function freeArea() {
  const W = innerWidth, H = innerHeight, head = $('head').getBoundingClientRect(), side = (phone.matches && ui.selected >= 0 ? $('card') : $('side')).getBoundingClientRect(), bar = $('bar').getBoundingClientRect();
  if (phone.matches && H > 520) return { left: 8, right: W - 8, top: head.bottom + 6, bottom: Math.min(side.top, bar.top) - 6 };
  return { left: head.right + 14, right: side.left - 14, top: 16, bottom: bar.top - 14 };
}

function camera(now) {
  const m = ui.motion, W = innerWidth, H = innerHeight, r = freeArea(), v = m.view;
  const w = Math.max(80, r.right - r.left), h = Math.max(80, r.bottom - r.top), t = Math.tan(FOV * Math.PI / 360);
  let at = add(target(m, body, pose), ui.cam.pan), dist = Math.max(v.h * H / h, v.w * H / w) / (2 * t) * ui.cam.zoom, { az, el: tilt } = ui.cam;
  if (ui.from) {
    const k = smooth(0, 700, now - ui.from.start), f = ui.from;
    if (k >= 1) ui.from = null;
    else { at = at.map((x, i) => lerp(f.at[i], x, k)); dist = lerp(f.dist, dist, k); az = lerp(f.az, az, k); tilt = lerp(f.el, tilt, k); }
  }
  return { at, az, el: tilt, dist, fov: FOV, cx: (r.left + r.right) / W - 1, cy: 1 - (r.top + r.bottom) / H, free: r };
}

function setupPointer() {
  const c = $('stage'), touch = new Map();
  let moved = 0, gap = 0;
  const pan = (dx, dy) => {
    const s = 2 * view.dist * Math.tan(FOV * Math.PI / 360) / innerHeight, eye = view.eye, f = unit(sub(view.at, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
    ui.cam.pan = add(ui.cam.pan, add(scale(r, -dx * s), scale(u, dy * s))).map(x => clamp(x, -1.2, 1.2));
  };
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId);
    touch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touch.size === 1) moved = 0; else moved = 99;
    gap = 0; ui.from = null;
    c.classList.add('drag');
  });
  c.addEventListener('pointermove', e => {
    const p = touch.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (touch.size > 1) {
      const [a, b] = [...touch.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap) ui.cam.zoom = clamp(ui.cam.zoom * gap / d, .12, 2.5);
      gap = d;
      pan(dx / 2, dy / 2);
    } else if (e.buttons & 2 || e.shiftKey) pan(dx, dy);
    else if (moved > 4) { ui.cam.az -= dx * .35; ui.cam.el = clamp(ui.cam.el + dy * .3, -35, 85); }
    ui.dirty = true;
  });
  const end = e => {
    if (!touch.delete(e.pointerId)) return;
    gap = 0;
    if (!touch.size) c.classList.remove('drag');
    if (e.type === 'pointerup' && moved <= 4 && e.button === 0) {
      select(renderer.pick(e.clientX / innerWidth, e.clientY / innerHeight));
    }
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
  c.addEventListener('wheel', e => { e.preventDefault(); ui.from = null; ui.cam.zoom = clamp(ui.cam.zoom * Math.exp(e.deltaY * (e.deltaMode ? .03 : .0012)), .12, 2.5); ui.dirty = true; }, { passive: false });
}

function setupControls() {
  const step = d => { ui.clock = mod(ui.clock + d * ui.motion.T / 40, ui.motion.T); syncButtons(); };
  const toggle = () => { ui.playing = !ui.playing; syncButtons(); };
  $('play').onclick = toggle;
  $('seek').oninput = e => { ui.held = true; ui.clock = Math.min(+e.target.value, ui.motion.T - 1e-4); ui.dirty = true; };
  $('seek').onchange = () => { ui.held = false; ui.dirty = true; }; // goes on after a jump, unless paused
  $('speed').onclick = () => { ui.speed = SPEEDS[(SPEEDS.indexOf(ui.speed) + 1) % SPEEDS.length]; syncButtons(); };
  $('layers').onclick = e => { const l = e.target.dataset.layer; if (l) { ui.layer = l; ui.only = false; syncButtons(); } };
  $('names').onclick = () => { ui.names = !ui.names; syncButtons(); };
  $('back').onclick = () => resetView();
  $('close').onclick = () => select(-1);
  $('only').onclick = () => { ui.only = !ui.only; syncButtons(); };
  $('hide').onclick = () => { ui.hidden.add(ui.selected); select(-1); };
  $('show').onclick = () => { ui.hidden.clear(); syncButtons(); };
  $('about').onclick = () => $('info').showModal();
  addEventListener('keydown', e => {
    if ($('info').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!ui.motion.free) toggle(); }
    else if (e.key === 'Escape') select(-1);
    else if (e.key === '0') resetView();
    else if (/^Arrow(Left|Right)$/.test(e.key) && e.target.type !== 'range' && !ui.motion.free) step(e.key === 'ArrowRight' ? 1 : -1);
  });
  addEventListener('resize', layout);
  addEventListener('hashchange', () => { const m = MOTIONS.find(x => `#${x.id}` === location.hash); if (m && m !== ui.motion) choose(m); });
  new ResizeObserver(layout).observe($('bar'));
}
function layout() {
  document.documentElement.style.setProperty('--bar', `${$('bar').offsetHeight}px`);
  ui.dirty = true;
}

// ---------- frame ----------
const face = { name: 'h:left_frontalis', kind: 'muscle' };
function wanted(p) {
  if (ui.hidden.has(p.id)) return 0;
  if (p.id === ui.selected) return 1;
  const flesh = p.kind === 'muscle' || p.kind === 'tendon';
  if (ui.only) return flesh ? 0 : model.meta.parts[ui.selected].kind === 'muscle' ? 1 : .12;
  if (p.kind === 'eye') return ui.layer === 'all' || (ui.layer === 'focus' && ui.motion.focus(face) === 1) ? 1 : 0; // no eyes in a bare skull
  if (ui.layer === 'all') return 1;
  if (ui.layer === 'bones') return flesh ? 0 : 1;
  return ui.motion.focus(p);
}

export function frame(now, dt) {
  const m = ui.motion, t = m.T ? mod(ui.clock, m.T) : 0, { q, root, shift = 0 } = m.pose(body, m.T ? ui.clock : 0, ui.free);
  pose = body.pose(q, root);
  pose.q = q;
  let fading = false;
  for (const p of model.meta.parts) {
    const goal = wanted(p), step = dt / .35, a = alpha[p.id] += clamp(goal - alpha[p.id], -step, step);
    if (a !== goal) fading = true;
    const act = m.activity ? m.activity(p.name, t) : 0, mus = pose.muscles.get(p.id);
    renderer.setPart(p.id, m.activity ? -act * .95 : mus ? clamp((mus.belly - 1) / m.div, -1, 1) : 0, act, a, p.id === ui.selected ? 1 : 0, m.tendon?.test(p.name) ? .8 : 0);
  }
  renderer.setPose(pose);
  const ratio = Math.min(devicePixelRatio || 1, 2), k = SCALES[scaleStep] * (ratio > 1 ? Math.min(ratio / 1.5, 1.2) : 1);
  renderer.resize(innerWidth * k, innerHeight * k);
  view = camera(now);
  Object.assign(view, renderer.camera(view));
  renderer.draw(view, { floor: m.floor ?? 1, shift, ao: m.ao ?? .03, extent: m.extent, cart: m.cart || (ui.layer === 'bones' ? 1 : 0), cartUp: m.cart ? .0008 : 0, center: m.view.follow ? view.at : m.view.at });
  updateText(t);
  placeLabels();
  return fading || !!ui.from;
}

let last = 0, slow = 0, count = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, .1), gapMs = now - last;
  last = now;
  const running = ui.playing && !ui.held && ui.motion.T > 0;
  if (!running && !ui.dirty) { count = slow = 0; return; }
  if (running) ui.clock += dt * ui.speed;
  ui.dirty = false;
  ui.dirty = frame(now, dt);
  // give up sharpness, then soft shading, when the device cannot keep up
  if (running && gapMs < 400) { count++; slow += gapMs; }
  if (count >= 40) {
    if (slow / count > 30 && !params.has('fixed')) {
      if (scaleStep < SCALES.length - 1) scaleStep++; else if (renderer.ao) renderer.ao = false; else renderer.shadow = false;
    }
    count = slow = 0;
  }
}

function fail(text) {
  $('load').classList.remove('done');
  $('note').textContent = text;
  document.querySelector('#load i').hidden = true;
}

async function start() {
  if (!window.DecompressionStream) return fail('Ehhez újabb böngésző kell. Frissítsd a böngészőt, és próbáld újra.');
  try {
    model = await loadModel('assets/', { fine: !small, onProgress: k => { document.querySelector('#load u').style.transform = `scaleX(${k})`; } });
  } catch (e) { console.error(e); return fail('A 3D modell nem töltődött be. Ellenőrizd a netet, és töltsd újra az oldalt.'); }
  coarse = model.coarse;
  body = new Body(model);
  try { renderer = new Renderer($('stage'), model); } catch (e) { console.error(e); return fail('A böngésző nem tud 3D-t rajzolni (WebGL 2). Próbáld másik böngészőben.'); }
  $('stage').addEventListener('webglcontextlost', e => { e.preventDefault(); fail('A 3D kép leállt. Töltsd újra az oldalt.'); });
  alpha = new Float32Array(model.meta.parts.length);
  buildTabs(); setupControls(); setupPointer(); layout();
  choose(MOTIONS.find(x => `#${x.id}` === location.hash) || MOTIONS[0], true);
  model.meta.parts.forEach(p => { alpha[p.id] = wanted(p); });
  if (params.has('fixed')) { // for tests: one frame at a given time, no loop
    window.app = { ui, renderer, select, choose, syncButtons, still(t) { ui.clock = t; ui.from = null; model.meta.parts.forEach(p => { alpha[p.id] = wanted(p); }); frame(0, 0); }, get pose() { return pose; }, get view() { return view; } };
    scaleStep = 2;
  } else requestAnimationFrame(loop);
  $('load').classList.add('done');
}
start();
