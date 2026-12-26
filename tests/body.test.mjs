import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { normals, subdivide, unpack } from '../public/js/model.js';
import { Body } from '../public/js/body.js';
import { MOTIONS, SLIDERS, freeStart, gaitActivity } from '../public/js/motions.js';
import { describe } from '../public/js/names.js';
import { details } from '../public/js/details.js';

const file = p => new URL(`../public/${p}`, import.meta.url);
const meta = JSON.parse(readFileSync(file('assets/model.json'), 'utf8'));
const coarse = unpack(meta, new Uint8Array(inflateRawSync(readFileSync(file('assets/model.bin')))));
meta.parts.forEach((p, i) => { p.id = i; });
const body = new Body({ meta, coarse });
const at = (m, t) => { const { q, root } = m.pose(body, t, freeStart); return { q, root, pose: body.pose(q, root) }; };
const belly = (m, t, name) => at(m, t).pose.muscles.get(body.index[name]).belly;
const motion = id => MOTIONS.find(m => m.id === id);

test('the packed model is whole', () => {
  assert.equal(coarse.reduce((a, m) => a + m.count, 0), meta.vertices);
  for (const m of coarse) assert.ok(m.index.every(i => i < m.count));
});

test('subdivision keeps the weights and the surface', () => {
  const m = coarse[body.index.biceps_brachii_long_r], f = subdivide(m);
  assert.equal(f.index.length, m.index.length * 4);
  for (let i = 0; i < f.count; i++) assert.ok(Math.abs(f.weight[i * 4] + f.weight[i * 4 + 1] + f.weight[i * 4 + 2] + f.weight[i * 4 + 3] - 1) < 1e-5);
  assert.ok(normals(f).every(Number.isFinite));
});

test('every structure has a Hungarian and a Latin name', () => {
  for (const p of meta.parts) { const d = describe(p); assert.ok(d.hu && d.la && d.what, p.name); }
});

test('every structure has a description for the left panel', () => {
  const face = p => p.name.startsWith('h:');
  for (const p of meta.parts) {
    const d = details(p);
    assert.ok(d.note && d.rows.every(r => r[0] && r[1]), p.name);
    if (p.kind === 'muscle' && !face(p)) assert.doesNotMatch(d.note, /^Mimikai/, p.name);
  }
});

test('movements name real structures, cover their whole time and loop without a jump', () => {
  for (const m of MOTIONS) {
    for (const n of [...m.gauges.map(g => g[0]), ...m.labels, ...Object.keys(m.candidates || {})]) assert.ok(n in body.index, n);
    if (!m.T) continue;
    m.phases.forEach((p, i) => assert.equal(p[0], i ? m.phases[i - 1][1] : 0));
    assert.equal(m.phases.at(-1)[1], m.T);
    const a = at(m, 0), b = at(m, m.T - 1e-6);
    a.pose.skin.forEach((s, j) => s.forEach((v, k) => assert.ok(Math.abs(v - b.pose.skin[j][k]) < .02, `${m.id} joint ${body.names[j]}`)));
  }
});

test('every round moves like the first one', () => {
  for (const m of MOTIONS.filter(m => m.T)) for (const t of [.2, .45, .7].map(k => k * m.T)) {
    const a = at(m, t).pose, moved = Math.max(...a.skin.flatMap((s, j) => s.map((v, k) => Math.abs(v - at(m, 0).pose.skin[j][k]))));
    assert.ok(moved > .02, `${m.id} moves`);
    for (const round of [1, 2, 60]) at(m, t + round * m.T).pose.skin.forEach((s, j) => s.forEach((v, k) => assert.ok(Math.abs(v - a.skin[j][k]) < 1e-6, `${m.id} round ${round}`)));
  }
});

test('poses stay finite over the full range of the sliders', () => {
  for (const side of [4, 5]) {
    const free = Object.fromEntries(SLIDERS.map(s => [s[0], s[side]]));
    const { q, root } = motion('szabad').pose(body, 0, free), p = body.pose(q, root);
    for (const m of p.muscles.values()) assert.ok(Number.isFinite(m.belly) && (!m.slide || m.slide.every(Number.isFinite)));
  }
});

test('the sentences on the page agree with the model', () => {
  const longer = (id, name, t0, t1) => belly(motion(id), t1, name) - belly(motion(id), t0, name);
  assert.ok(longer('konyok', 'biceps_brachii_long_r', 0, 3.2) < -.2);
  assert.ok(longer('konyok', 'triceps_lateral_r', 0, 3.2) > .1);
  assert.ok(longer('terd', 'vastus_lateralis_r', 0, 3.2) > .1);
  assert.ok(longer('guggolas', 'vastus_lateralis_r', 0, 2.7) > .1 && longer('guggolas', 'gluteus_maximus_r', 0, 2.7) > .1);
  assert.ok(longer('labujjhegy', 'gastrocnemius_medial_r', 0, 2.9) < -.04 && longer('labujjhegy', 'soleus_r', 0, 2.9) < -.04);
  assert.ok(longer('fekvotamasz', 'triceps_lateral_r', 0, 1.9) > .1 && longer('fekvotamasz', 'pectoralis_major_clavicular_r', 0, 1.9) > .08);
  assert.ok(gaitActivity('gastrocnemius_medial_r', .45) > .9 && gaitActivity('gastrocnemius_medial_r', .8) < .1);
  assert.ok(gaitActivity('tibialis_anterior_r', .8) > .9 && gaitActivity('vastus_lateralis_r', .04) > .9);
});

test('the page loads only its own files, and the credits are there', () => {
  const html = readFileSync(file('index.html'), 'utf8');
  for (const [, url] of html.matchAll(/<(?:script|link)[^>]*(?:src|href)="([^"]+)"/g)) assert.doesNotThrow(() => readFileSync(file(url)), url);
  for (const f of readdirSync(file('js'))) for (const [, dep] of readFileSync(file(`js/${f}`), 'utf8').matchAll(/from '([^']+)'/g)) assert.match(dep, /^\.\//);
  for (const credit of ['Robin Neubauer', 'The Database Center for Life Science', 'Z-Anatomy', 'CC BY-SA 4.0']) assert.ok(html.includes(credit), credit);
});
