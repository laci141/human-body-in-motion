// Small vector, quaternion and matrix helpers. Quaternions are [x, y, z, w];
// rigid transforms are row-major 3 x 4 arrays of 12 numbers.

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const mod = (v, n) => ((v % n) + n) % n;
export const RAD = Math.PI / 180;

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => scale(a, 1 / (len(a) || 1));

/** Piecewise linear interpolation; xs ascending, ends are held. */
export function interp(x, xs, ys) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (x > xs[i + 1]) i++;
  return lerp(ys[i], ys[i + 1], (x - xs[i]) / (xs[i + 1] - xs[i]));
}

/** Eased path through [time, value] keys: every key is a resting point. */
export function keys(list, t) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    if (t <= list[i][0]) return lerp(list[i - 1][1], list[i][1], smooth(list[i - 1][0], list[i][0], t));
  }
  return list[list.length - 1][1];
}

export const QI = [0, 0, 0, 1];
export function qaxis(axis, deg) {
  const h = deg * RAD / 2, k = Math.sin(h) / len(axis);
  return [axis[0] * k, axis[1] * k, axis[2] * k, Math.cos(h)];
}
export function qmul(a, b) {
  return [
    a[3] * b[0] + b[3] * a[0] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] + b[3] * a[1] + a[2] * b[0] - a[0] * b[2],
    a[3] * b[2] + b[3] * a[2] + a[0] * b[1] - a[1] * b[0],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
export function qpow(q, t) {
  if (q[3] < 0) q = q.map(v => -v);
  const an = Math.acos(clamp(q[3], -1, 1)), s = Math.sin(an);
  if (s < 1e-8) return QI;
  const k = Math.sin(an * t) / s;
  return [q[0] * k, q[1] * k, q[2] * k, Math.cos(an * t)];
}
/** Shortest normalised blend. */
export function qlerp(a, b, k) {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const q = a.map((v, i) => v * (1 - k) + b[i] * s * k), l = Math.hypot(...q);
  return q.map(v => v / l);
}
/** Angle of a rotation about a known axis, in degrees from -180 to 180. */
export function qangle(q, axis) {
  return mod(2 * Math.atan2(dot(q, axis), q[3]) / RAD + 180, 360) - 180;
}

/** Rotation q followed by the translation p. */
export function rigid(q, p) {
  const [x, y, z, w] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), p[0],
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), p[1],
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), p[2],
  ];
}
export function mul34(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 12; r += 4) {
    for (let c = 0; c < 4; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c] + (c === 3 ? a[r + 3] : 0);
  }
  return o;
}
export const point34 = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
];
export const dir34 = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2],
];

// ---- 4 x 4, column-major, for WebGL
export function mul44(a, b) {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
export function look(eye, at) {
  const f = unit(sub(at, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
  return new Float64Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
}
/** Perspective with the image centre moved to (cx, cy) in clip units. */
export function perspective(fov, aspect, n, f, cx = 0, cy = 0) {
  const t = 1 / Math.tan(fov * RAD / 2);
  return new Float64Array([t / aspect, 0, 0, 0, 0, t, 0, 0, -cx, -cy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
}
export function invert44(m) {
  const a = Array.from({ length: 4 }, (_, r) => [0, 1, 2, 3].map(c => m[c * 4 + r]).concat([0, 1, 2, 3].map(c => +(c === r))));
  for (let i = 0; i < 4; i++) {
    let p = i;
    for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i];
    for (let c = 0; c < 8; c++) a[i][c] /= d;
    for (let r = 0; r < 4; r++) if (r !== i) { const k = a[r][i]; for (let c = 0; c < 8; c++) a[r][c] -= k * a[i][c]; }
  }
  const o = new Float64Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
  return o;
}
export function orbit(at, az, el, d) {
  const a = az * RAD, e = el * RAD;
  return [at[0] + d * Math.sin(a) * Math.cos(e), at[1] + d * Math.sin(e), at[2] + d * Math.cos(a) * Math.cos(e)];
}
