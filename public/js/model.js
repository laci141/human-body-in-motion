// Loads and unpacks assets/model.bin, then refines the mesh once (Loop
// subdivision) so that the download stays small and the surfaces stay round.

const JOINT_LIMIT = 80;

async function download(url, total, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (!res.body) return res.arrayBuffer();
  const reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(1, got / total));
  }
  return new Blob(chunks).arrayBuffer();
}

export async function inflate(buffer) {
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Reads the byte planes written by tools/export_web.py, in the same order. */
export function unpack(meta, bytes) {
  const n = meta.vertices, m = meta.soft, t = meta.triangles;
  let at = 0;
  const plain = (count, two) => {
    const a = two ? new Uint16Array(count) : new Uint8Array(count);
    for (let i = 0; i < count; i++) a[i] = bytes[at + i];
    at += count;
    if (two) { for (let i = 0; i < count; i++) a[i] |= bytes[at + i] << 8; at += count; }
    return a;
  };
  const delta = (count, two) => {
    const a = plain(count, two), mask = two ? 65535 : 255;
    let v = 0;
    for (let i = 0; i < count; i++) { const z = a[i]; v = (v + ((z >> 1) ^ -(z & 1))) & mask; a[i] = v; }
    return a;
  };
  const signed = (a, k) => Float32Array.from(a, v => (v > 32767 ? v - 65536 : v) / 32767 * k);

  const pos = new Float32Array(n * 3);
  for (let k = 0; k < 3; k++) {
    const q = delta(n, true), lo = meta.lo[k], s = (meta.hi[k] - lo) / 65535;
    for (let i = 0; i < n; i++) pos[i * 3 + k] = lo + q[i] * s;
  }
  const joint = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
  for (let k = 0; k < 4; k++) { const q = delta(n, false); for (let i = 0; i < n; i++) joint[i * 4 + k] = q[i]; }
  for (let i = 0; i < n; i++) weight[i * 4] = 255;
  for (let k = 1; k < 4; k++) { const q = delta(n, false); for (let i = 0; i < n; i++) { weight[i * 4 + k] = q[i]; weight[i * 4] -= q[i]; } }
  const cart = Float32Array.from(delta(n, false), v => v / 255);
  const s = Float32Array.from(delta(m, true), v => v / 65535);
  const ten = Float32Array.from(delta(m, false), v => v / 255);
  const fib = [0, 1, 2].map(() => signed(delta(m, true), meta.fib));
  const along = signed(delta(m, true), meta.along);
  const code = plain(t * 3, true);
  if (at !== bytes.length) throw new Error('model.bin does not match model.json');

  let v0 = 0, s0 = 0, i0 = 0;
  return meta.parts.map(part => {
    const soft = part.kind === 'muscle' || part.kind === 'tendon', c = part.v;
    const index = new Uint32Array(part.t * 3);
    let top = -1;
    for (let i = 0; i < index.length; i++) { const v = top + 1 - code[i0 + i]; index[i] = v; if (v > top) top = v; }
    const attr = new Float32Array(c * 10); // x y z, fibre x y z, along, s, tendon, cartilage
    for (let i = 0; i < c; i++) {
      const o = i * 10;
      for (let k = 0; k < 3; k++) attr[o + k] = pos[(v0 + i) * 3 + k];
      if (soft) {
        for (let k = 0; k < 3; k++) attr[o + 3 + k] = fib[k][s0 + i];
        attr[o + 6] = along[s0 + i]; attr[o + 7] = s[s0 + i]; attr[o + 8] = ten[s0 + i];
      }
      attr[o + 9] = cart[v0 + i];
    }
    const mesh = { index, attr, joint: joint.slice(v0 * 4, (v0 + c) * 4), weight: Float32Array.from(weight.subarray(v0 * 4, (v0 + c) * 4), v => v / 255), count: c };
    v0 += c; i0 += index.length; if (soft) s0 += c;
    return mesh;
  });
}

const dense = { a: new Float32Array(0) };

/** One step of Loop subdivision; positions, attributes and skin weights share the same stencil. */
export function subdivide(mesh) {
  const { index, attr, joint, weight, count: n } = mesh, tris = index.length / 3;
  // edges: hash of the two ends
  let size = 1; while (size < index.length * 2) size *= 2;
  const slot = new Int32Array(size).fill(-1), ea = [], eb = [], uses = [], corner = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    const f = i - i % 3, a = index[i], b = index[f + (i + 1) % 3], lo = Math.min(a, b), hi = Math.max(a, b);
    let h = (Math.imul(lo, 73856093) ^ Math.imul(hi, 19349663)) & (size - 1);
    while (slot[h] >= 0 && (ea[slot[h]] !== lo || eb[slot[h]] !== hi)) h = (h + 1) & (size - 1);
    if (slot[h] < 0) { slot[h] = ea.length; ea.push(lo); eb.push(hi); uses.push(0); }
    corner[i] = slot[h]; uses[slot[h]]++;
  }
  const ne = ea.length, N = n + ne, J = JOINT_LIMIT;
  const out = new Float32Array(N * 10), total = new Float32Array(N);
  if (dense.a.length < N * J) dense.a = new Float32Array(N * J);
  const W = dense.a; W.fill(0, 0, N * J);
  const put = (to, from, k) => {
    for (let c = 0; c < 10; c++) out[to * 10 + c] += attr[from * 10 + c] * k;
    for (let c = 0; c < 4; c++) W[to * J + joint[from * 4 + c]] += weight[from * 4 + c] * k;
    total[to] += k;
  };
  const valence = new Uint16Array(n), rim = new Uint8Array(n);
  for (let e = 0; e < ne; e++) { valence[ea[e]]++; valence[eb[e]]++; if (uses[e] !== 2) rim[ea[e]] = rim[eb[e]] = 1; }
  const beta = v => (v === 3 ? 3 / 16 : 3 / (8 * Math.max(v, 1)));
  for (let v = 0; v < n; v++) put(v, v, rim[v] ? .75 : 1 - valence[v] * beta(valence[v]));
  for (let e = 0; e < ne; e++) {
    const a = ea[e], b = eb[e], inner = uses[e] === 2, k = inner ? .375 : .5;
    put(n + e, a, k); put(n + e, b, k);
    if (!rim[a]) put(a, b, beta(valence[a])); else if (!inner) put(a, b, .125);
    if (!rim[b]) put(b, a, beta(valence[b])); else if (!inner) put(b, a, .125);
  }
  for (let i = 0; i < index.length; i++) if (uses[corner[i]] === 2) put(n + corner[i], index[i - i % 3 + (i + 2) % 3], .125);
  const j2 = new Uint8Array(N * 4), w2 = new Float32Array(N * 4);
  for (let v = 0; v < N; v++) {
    for (let c = 0; c < 10; c++) out[v * 10 + c] /= total[v];
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      let best = 0, bw = 0;
      for (let j = 0; j < J; j++) if (W[v * J + j] > bw) { bw = W[v * J + j]; best = j; }
      if (!bw) break;
      j2[v * 4 + k] = best; w2[v * 4 + k] = bw; sum += bw; W[v * J + best] = 0;
    }
    for (let k = 0; k < 4; k++) w2[v * 4 + k] /= sum;
  }
  const idx = new Uint32Array(tris * 12);
  for (let f = 0; f < tris; f++) {
    const [a, b, c] = [index[f * 3], index[f * 3 + 1], index[f * 3 + 2]], ab = n + corner[f * 3], bc = n + corner[f * 3 + 1], ca = n + corner[f * 3 + 2];
    idx.set([a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca], f * 12);
  }
  return { index: idx, attr: out, joint: j2, weight: w2, count: N };
}

export function normals({ index, attr, count }) {
  const n = new Float32Array(count * 3);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 10, b = index[i + 1] * 10, c = index[i + 2] * 10;
    const ux = attr[b] - attr[a], uy = attr[b + 1] - attr[a + 1], uz = attr[b + 2] - attr[a + 2];
    const vx = attr[c] - attr[a], vy = attr[c + 1] - attr[a + 1], vz = attr[c + 2] - attr[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const o = index[i + k] * 3; n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

export const STRIDE = 36;
const pause = () => new Promise(r => setTimeout(r));

/** Everything the page needs: metadata, coarse meshes and packed GPU buffers. */
export async function loadModel(base, { fine = true, onProgress = () => {} } = {}) {
  const meta = await (await fetch(`${base}model.json`)).json();
  const bytes = await inflate(await download(`${base}model.bin`, meta.packed, k => onProgress(k * .8)));
  const coarse = unpack(meta, bytes), meshes = [];
  for (let i = 0; i < coarse.length; i++) {
    const p = meta.parts[i], soft = p.kind === 'muscle' || p.kind === 'tendon' || p.name.startsWith('meniscus');
    meshes.push(p.level && (fine || soft) ? subdivide(coarse[i]) : coarse[i]);
    if (i % 24 === 23) { onProgress(.8 + .2 * i / coarse.length); await pause(); }
  }
  const nv = meshes.reduce((a, m) => a + m.count, 0), ni = meshes.reduce((a, m) => a + m.index.length, 0);
  const vertex = new ArrayBuffer(nv * STRIDE), index = new Uint32Array(ni);
  const f32 = new Float32Array(vertex), i8 = new Int8Array(vertex), u8 = new Uint8Array(vertex), i16 = new Int16Array(vertex), u16 = new Uint16Array(vertex);
  let v = 0, at = 0;
  meshes.forEach((m, id) => {
    const p = meta.parts[id], nor = normals(m);
    p.id = id; p.v0 = v; p.vn = m.count; p.i0 = at; p.in = m.index.length;
    for (let i = 0; i < m.index.length; i++) index[at++] = m.index[i] + v;
    for (let i = 0; i < m.count; i++, v++) {
      const b = v * STRIDE, a = i * 10, s = m.attr[a + 7];
      for (let k = 0; k < 3; k++) {
        f32[b / 4 + k] = m.attr[a + k];
        i8[b + 12 + k] = Math.round(nor[i * 3 + k] * 127);
        i16[b / 2 + 12 + k] = Math.round(m.attr[a + 3 + k] / meta.fib * 32767);
      }
      let sum = 0;
      for (let k = 3; k >= 0; k--) {
        u8[b + 16 + k] = m.joint[i * 4 + k];
        const w = k ? Math.round(m.weight[i * 4 + k] * 255) : 255 - sum;
        u8[b + 20 + k] = w; sum += w;
      }
      i16[b / 2 + 15] = Math.round(Math.max(-1, Math.min(1, m.attr[a + 6] / meta.along)) * 32767);
      u16[b / 2 + 16] = Math.round(s * 65535);
      u16[b / 2 + 17] = id;
      // two small values share the spare byte of the normal: tendon for soft parts, cartilage for the rest
      const x = p.kind === 'muscle' || p.kind === 'tendon' ? m.attr[a + 8] : m.attr[a + 9];
      i8[b + 15] = Math.round(Math.max(-1, Math.min(1, x)) * 127);
    }
  });
  onProgress(1);
  return { meta, coarse, vertex, index, count: nv };
}
