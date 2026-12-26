// The moving body: joints, muscle lengths, bulge and belly sliding.
// A pose is a pure function of its joint rotations; nothing is kept between frames.
import { QI, add, clamp, cross, dir34, dot, interp, len, lerp, mul34, point34, qangle, qaxis, qmul, qpow, rigid, scale, sub, unit } from './math.js';

export const BINS = 32;
const BLEND = .1, SIDES = ['_r', '_l'];

// Muscles whose straight path does not cross the joint cleanly. Their length comes
// from flexion moment arms, r(angle) in metres (elbow: after Murray et al. 1995).
const elbowFlexor = [[0, 45, 90, 130], [.018, .034, .044, .034]], triceps = [[0, 45, 90, 130], [-.021, -.022, -.019, -.016]];
const quadriceps = [[0, 30, 60, 120], [-.044, -.042, -.034, -.025]], calf = [[0, 60, 120], [.018, .022, .018]];
const ARM = {
  forearm: {
    biceps_brachii_long: elbowFlexor, biceps_brachii_short: elbowFlexor,
    brachialis: [[0, 45, 90, 130], [.011, .017, .023, .020]], brachioradialis: [[0, 45, 90, 130], [.018, .045, .068, .070]],
    triceps_long: triceps, triceps_lateral: triceps, triceps_medial: triceps,
  },
  shin: {
    vastus_lateralis: quadriceps, vastus_medialis: quadriceps, vastus_intermedius: quadriceps, rectus_femoris: quadriceps,
    biceps_femoris_short: [[0, 60, 120], [.022, .031, .024]], gastrocnemius_medial: calf, gastrocnemius_lateral: calf,
  },
};
const MIN_LENGTH = { biceps_brachii_short: .35, brachioradialis: .33, biceps_femoris_short: .27 };

/** Shortest way from p to q that stays outside a ball of radius r around c, on the given side. */
export function wrapped(p, q, c, r, side) {
  const a = len(sub(p, c)), b = len(sub(q, c));
  if (Math.min(a, b) < 1e-9) return len(sub(q, p));
  r = Math.min(r, a, b);
  const u = scale(sub(p, c), 1 / a), v = scale(sub(q, c), 1 / b), angle = (x, y) => Math.atan2(len(cross(x, y)), dot(x, y));
  const short = angle(u, v), via = angle(u, side) + angle(side, v), m = add(u, v), mid = len(m);
  const toward = mid < 1e-12 ? 0 : dot(m, side) / mid, an = short + clamp((BLEND - toward) / (2 * BLEND)) * (via - short);
  const touch = Math.acos(Math.min(r / a, 1)) + Math.acos(Math.min(r / b, 1));
  if (an <= touch) return Math.sqrt(Math.max(a * a + b * b - 2 * a * b * Math.cos(an), 0));
  return Math.sqrt(Math.max(a * a - r * r, 0)) + Math.sqrt(Math.max(b * b - r * r, 0)) + r * (an - touch);
}

const GAUSS = (() => { const g = []; for (let i = -4; i <= 4; i++) g.push(Math.exp(-i * i / 2)); const s = g.reduce((a, b) => a + b); return g.map(v => v / s); })();
export class Body {
  constructor({ meta, coarse }) {
    this.meta = meta;
    this.parts = meta.parts;
    this.joint = Object.fromEntries(meta.joints.map(j => [j.n, j]));
    this.names = meta.joints.map(j => j.n).concat('patella_r', 'patella_l');
    this.index = Object.fromEntries(this.parts.map((p, i) => [p.name, i]));
    this.kneeCap = Object.fromEntries(SIDES.map(d => [d, unit([0, ...sub([0, .392, .127], this.joint['shin' + d].x).slice(1)])]));
    this.muscles = this.parts.filter(p => p.path);
    this.rest = this.lengths({});
    this.parts.forEach((p, i) => { if (p.kind === 'muscle' && p.path) this.prepareSlide(p, coarse[i]); });
    this.feet = this.pickFeet(coarse);
  }

  /** Mean of the skinned vertices of every length bin, as a linear function of the joints. */
  prepareSlide(p, mesh) {
    const bins = Array.from({ length: BINS }, () => new Map()), count = new Float32Array(BINS);
    for (let i = 0; i < mesh.count; i++) {
      const b = Math.min(Math.floor(mesh.attr[i * 10 + 7] * BINS), BINS - 1);
      count[b]++;
      for (let k = 0; k < 4; k++) {
        const w = mesh.weight[i * 4 + k], j = mesh.joint[i * 4 + k];
        if (!w) continue;
        if (!bins[b].has(j)) bins[b].set(j, [0, 0, 0, 0]);
        const m = bins[b].get(j);
        for (let d = 0; d < 3; d++) m[d] += w * mesh.attr[i * 10 + d];
        m[3] += w;
      }
    }
    // means, gaps filled from the neighbours and smoothed along the muscle: all linear, so done once
    const joints = [...new Set(bins.flatMap(m => [...m.keys()]))], known = [...count.keys()].filter(b => count[b]);
    const filled = Array.from({ length: BINS }, (_, b) => joints.map(j => [0, 1, 2, 3].map(d => interp(b, known, known.map(k => (bins[k].get(j)?.[d] ?? 0) / count[k])))));
    p.moments = filled.map((_, b) => joints.map((j, n) => [j, [0, 1, 2, 3].map(d => GAUSS.reduce((a, g, k) => a + g * filled[clamp(b + k - 4, 0, BINS - 1)][n][d], 0))]).filter(([, v]) => v[3] > 1e-4));
    p.mean = p.belly.reduce((a, b) => a + b) / BINS;
    p.seg = []; p.soft = [];
    for (let i = 0; i < BINS - 1; i++) { p.seg.push(len(sub(p.cc[i + 1], p.cc[i]))); p.soft.push((p.belly[i] + p.belly[i + 1]) / 2); }
  }

  pickFeet(coarse) {
    const out = [];
    this.parts.forEach((p, i) => {
      if (!/calcaneus|phalanx.*toe|metatarsal|cuboid|flexor_digitorum_brevis|abductor_hall|little_toe_muscles/.test(p.name)) return;
      const m = coarse[i];
      for (let v = 0; v < m.count; v += 5) out.push([m.attr.subarray(v * 10, v * 10 + 3), m.joint.subarray(v * 4, v * 4 + 4), m.weight.subarray(v * 4, v * 4 + 4)]);
    });
    return out;
  }

  /** World transform of every joint. */
  world(q, root = [0, 0, 0]) {
    const W = {};
    for (const j of this.meta.joints) {
      const r = j.ease ? qpow(q[j.ease[0]] || QI, j.ease[1]) : q[j.n] || QI;
      const m = rigid(r, j.p ? sub(j.x, this.joint[j.p].x) : add(j.x, root));
      W[j.n] = j.p ? mul34(W[j.p], m) : m;
    }
    for (const d of SIDES) W['patella' + d] = mul34(W['thigh' + d], this.patella(q['shin' + d] || QI, d));
    return W;
  }

  /** The kneecap slides over the thigh bone on a path solved beforehand from the bone surfaces. */
  patella(r, d) {
    const shin = this.joint['shin' + d], axis = shin.dof.flexion, th = qangle(r, axis), T = this.meta.patella, xs = T.map(v => v[0]);
    const rot = qaxis(axis, interp(th, xs, T.map(v => v[1]))), out = interp(th, xs, T.map(v => v[2]));
    const base = sub(shin.x, this.joint['thigh' + d].x), m = rigid(rot, [0, 0, 0]);
    return rigid(rot, add(base, dir34(m, scale(this.kneeCap[d], out))));
  }

  lengths(q, W = this.world(q), arms = true, only = this.muscles) {
    const out = {}, turned = {};
    const turn = n => (turned[n] ||= (() => {
      const j = this.joint[n], r = j.ease ? qpow(q[j.ease[0]] || QI, j.ease[1]) : q[n] || QI;
      return mul34(W[j.p], rigid(qpow(r, .5), [0, 0, 0]));
    })());
    for (const p of only) {
      let total = 0, last = null;
      for (const a of p.path) {
        const here = point34(W[a.j], a.o);
        if (last) {
          const straight = len(sub(here, last));
          total += straight;
          for (const w of a.w || []) total += wrapped(last, here, [W[w.j][3], W[w.j][7], W[w.j][11]], w.r, dir34(turn(w.j), w.s)) - straight;
        }
        last = here;
      }
      out[p.name] = total;
    }
    if (arms) this.momentArms(q, out);
    return out;
  }

  momentArms(q, out) {
    for (const base in ARM) {
      for (const d of SIDES) {
        const n = base + d, r = q[n];
        if (!r) continue;
        const th = qangle(r, this.joint[n].dof.flexion), other = { ...q };
        delete other[n];
        const crossing = Object.keys(ARM[base]).map(m => this.parts[this.index[m + d]]);
        const o = this.lengths(other, undefined, false, crossing);
        for (const m in ARM[base]) {
          const [xs, ys] = ARM[base][m], step = th * Math.PI / 180 / 39;
          let area = 0;
          for (let i = 0; i < 40; i++) area += interp(th * i / 39, xs, ys) * (i % 39 ? 1 : .5);
          out[m + d] = o[m + d] - area * step;
        }
      }
    }
  }

  /** Joint matrices, belly length ratios, swelling and sliding for one instant. */
  pose(q, root) {
    const W = this.world(q, root), L = this.lengths(q, W);
    const skin = this.names.map(n => { const p = n.startsWith('patella') ? this.joint['shin' + n.slice(7)].x : this.joint[n].x; const m = W[n].slice(), o = dir34(m, p); m[3] -= o[0]; m[7] -= o[1]; m[11] -= o[2]; return m; });
    const muscles = new Map();
    for (const p of this.muscles) {
      if (!p.moments) continue;
      const base = p.name.slice(0, -2), r = 1 + (L[p.name] - this.rest[p.name]) / Math.max(this.rest[p.name], MIN_LENGTH[base] || 0);
      const belly = clamp(1 + (r - 1) / Math.max(p.mean, .35), .45, 1.7); // the tendon does not stretch: the belly takes it all
      const swell = clamp(belly ** -.5, .78, 1.45) - 1;                    // constant volume: shorter is thicker
      muscles.set(p.id, { belly, swell: swell * p.bulge, slide: !p.fan && Math.abs(r - 1) > .01 ? this.slide(p, skin) : null });
    }
    return { W, skin, muscles };
  }

  /** Moves the belly along the muscle so that only the belly changes length, not the tendon.
      Returns one offset (x, y, z) per bin. Runs for every muscle in every frame, hence the flat arrays. */
  slide(p, skin) {
    const c = new Float64Array(BINS * 3), cum = new Float64Array(BINS), out = new Float32Array(BINS * 3);
    p.moments.forEach((m, i) => {
      for (const [j, v] of m) { const T = skin[j]; for (let d = 0; d < 3; d++) c[i * 3 + d] += T[d * 4] * v[0] + T[d * 4 + 1] * v[1] + T[d * 4 + 2] * v[2] + T[d * 4 + 3] * v[3]; }
      if (i) cum[i] = cum[i - 1] + Math.hypot(c[i * 3] - c[i * 3 - 3], c[i * 3 + 1] - c[i * 3 - 2], c[i * 3 + 2] - c[i * 3 - 1]);
    });
    const total = cum[BINS - 1];
    let tendon = 0, belly = 0, sum = 0, at = 0, want = 0;
    for (let i = 0; i < BINS - 1; i++) { tendon += p.seg[i] * (1 - p.soft[i]); belly += p.seg[i] * p.soft[i]; }
    const k = Math.max((total - tendon) / Math.max(belly, 1e-6), .3);
    for (let i = 0; i < BINS - 1; i++) sum += p.seg[i] * (1 - p.soft[i] + p.soft[i] * k);
    for (let i = 0; i < BINS; i++) {
      const goal = want / sum * total;
      while (at < BINS - 2 && cum[at + 1] < goal) at++;
      const f = clamp((goal - cum[at]) / (cum[at + 1] - cum[at] || 1));
      for (let d = 0; d < 3; d++) out[i * 3 + d] = lerp(c[at * 3 + d], c[at * 3 + 3 + d], f) - c[i * 3 + d];
      if (i < BINS - 1) want += p.seg[i] * (1 - p.soft[i] + p.soft[i] * k);
    }
    return out;
  }

  /** Height of the root that puts the lowest point of the feet on the floor. */
  ground(q) {
    const W = this.world(q), skin = this.names.map(n => { const p = n.startsWith('patella') ? this.joint['shin' + n.slice(7)].x : this.joint[n].x, m = W[n]; return [m[4], m[5], m[6], m[7] - m[4] * p[0] - m[5] * p[1] - m[6] * p[2]]; });
    let low = Infinity;
    for (const [x, j, w] of this.feet) {
      let y = 0;
      for (let k = 0; k < 4; k++) if (w[k]) { const m = skin[j[k]]; y += w[k] * (m[0] * x[0] + m[1] * x[1] + m[2] * x[2] + m[3]); }
      if (y < low) low = y;
    }
    return .002 - low;
  }

  /** {joint: {movement: degrees}} as rotations. */
  dof(angles) {
    const q = {};
    for (const j in angles) q[j] = Object.entries(angles[j]).reduce((r, [k, v]) => qmul(r, qaxis(this.joint[j].dof[k], v)), QI);
    return q;
  }
}

/** Position of one vertex of the coarse mesh in a pose (the same steps as the vertex shader). */
export function deform(part, mesh, i, pose) {
  const x = mesh.attr.subarray(i * 10, i * 10 + 3), o = [0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const w = mesh.weight[i * 4 + k];
    if (w) { const p = point34(pose.skin[mesh.joint[i * 4 + k]], x); for (let d = 0; d < 3; d++) o[d] += p[d] * w; }
  }
  const m = pose.muscles.get(part.id), s = mesh.attr[i * 10 + 7];
  if (m?.slide) {
    const f = clamp(s * BINS - .5, 0, BINS - 1), b = Math.min(Math.floor(f), BINS - 2), k = clamp(Math.min(s, 1 - s) / .06);
    for (let d = 0; d < 3; d++) o[d] += lerp(m.slide[b * 3 + d], m.slide[b * 3 + 3 + d], f - b) * k;
  }
  return o;
}
