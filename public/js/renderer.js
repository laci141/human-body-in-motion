// WebGL 2 renderer. Vertices are skinned, swollen and slid on the GPU.
import { add, cross, invert44, len, look, mul44, orbit, perspective, scale, sub, unit } from './math.js';
import { BINS } from './body.js';
import { STRIDE } from './model.js';
import * as S from './shaders.js';

const KIND = { muscle: 0, bone: 1, cartilage: 2, tendon: 3, tooth: 4, eye: 5 };
const SOLID = .97, GONE = .004;

export class Renderer {
  constructor(canvas, model) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.canvas = canvas;
    this.float = gl.getExtension('EXT_color_buffer_float') ? 2 : gl.getExtension('EXT_color_buffer_half_float') ? 1 : 0;
    gl.getExtension('OES_texture_float_linear');
    this.meta = model.meta;
    this.index = model.index;
    this.ao = this.shadow = true;
    this.programs = Object.fromEntries(Object.entries({
      mesh: [S.MESH_VS(false), S.MESH_FS(false)], ghost: [S.MESH_VS(true), S.MESH_FS(true)],
      shadow: [S.SHADOW_VS, S.SHADOW_FS], pick: [S.PICK_VS, S.PICK_FS],
      ao: [S.QUAD_VS, S.AO_FS], blur: [S.QUAD_VS, S.BLUR_FS], glow: [S.QUAD_VS, S.GLOW_FS], final: [S.QUAD_VS, S.FINAL_FS],
    }).map(([k, v]) => [k, this.program(...v)]));

    this.vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bufferData(gl.ARRAY_BUFFER, model.vertex, gl.STATIC_DRAW);
    this.lists = { solid: this.list(), ghost: this.list() };
    this.blank = gl.createVertexArray();

    const n = this.meta.parts.length, joints = this.meta.joints.length + 2;
    this.state = new Float32Array(n * 8);
    this.meta.parts.forEach((p, i) => { this.state[i * 4 + 2] = 1; this.state[i * 4 + 3] = KIND[p.kind]; });
    this.jointData = new Float32Array(joints * 12);
    this.slideData = new Float32Array(BINS * n * 4);
    this.meta.parts.forEach((p, i) => { if (p.belly) p.belly.forEach((b, k) => { this.slideData[(i * BINS + k) * 4 + 3] = b; }); });
    this.tex = { state: this.data(n, 2), joint: this.data(joints * 3, 1), slide: this.data(BINS, n) };

    this.shadowSize = 2048;
    this.shadowMap = this.depth(this.shadowSize, this.shadowSize, true);
    this.shadowBuffer = this.target([], this.shadowMap);
    const id = this.color(1, 1, 'byte');
    this.pickBuffer = this.target([id], this.depth(1, 1));
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(p, i);
      u[name] = { at: gl.getUniformLocation(p, name), type };
    }
    return { p, u };
  }

  list() {
    const gl = this.gl, vao = gl.createVertexArray(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    const f = (i, n, type, norm, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, STRIDE, off); };
    f(0, 3, gl.FLOAT, false, 0); f(1, 4, gl.BYTE, true, 12); f(3, 4, gl.UNSIGNED_BYTE, true, 20); f(4, 4, gl.SHORT, true, 24); f(5, 1, gl.UNSIGNED_SHORT, true, 32);
    gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, STRIDE, 16);
    gl.enableVertexAttribArray(6); gl.vertexAttribIPointer(6, 1, gl.UNSIGNED_SHORT, STRIDE, 34);
    gl.bindVertexArray(null);
    return { vao, ibo, key: '', count: 0 };
  }

  /** Keeps an index buffer with only the parts that this pass draws. */
  fill(list, ids) {
    const key = ids.join();
    if (key === list.key) return;
    const gl = this.gl, parts = this.meta.parts, out = new Uint32Array(ids.reduce((a, i) => a + parts[i].in, 0));
    let at = 0;
    for (const i of ids) { out.set(this.index.subarray(parts[i].i0, parts[i].i0 + parts[i].in), at); at += parts[i].in; }
    gl.bindVertexArray(list.vao);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    list.key = key; list.count = out.length;
  }

  data(w, h) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
    this.sampling(gl.NEAREST);
    return { t, w, h };
  }
  upload(d, values) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, d.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, d.w, d.h, gl.RGBA, gl.FLOAT, values);
  }
  sampling(filter) {
    const gl = this.gl;
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  color(w, h, kind) {
    const gl = this.gl, t = gl.createTexture();
    const format = kind === 'byte' || !this.float ? gl.RGBA8 : kind === 'packed' && this.float === 2 ? gl.R11F_G11F_B10F : gl.RGBA16F;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    this.sampling(gl.LINEAR);
    return { t, w, h };
  }
  depth(w, h, compare = false) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    this.sampling(compare ? gl.LINEAR : gl.NEAREST);
    if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    return { t, w, h };
  }
  target(colors, depth) {
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0));
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0);
    gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    const { w, h } = colors[0] || depth;
    return { f, w, h, colors, depth };
  }
  use(t, clear = true) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
    gl.viewport(0, 0, t.w, t.h);
    if (clear) { gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
  }

  resize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h) return;
    const gl = this.gl;
    for (const t of Object.values(this.view || {})) { for (const c of [...t.colors, t.depth]) if (c) gl.deleteTexture(c.t); gl.deleteFramebuffer(t.f); }
    this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    const one = (a, b, kind) => this.target([this.color(Math.max(1, a), Math.max(1, b), kind)]);
    this.view = {
      solid: this.target([this.color(w, h, 'packed'), this.color(w, h, 'packed'), this.color(w, h, 'byte')], this.depth(w, h)),
      ghost: this.target([this.color(w, h, 'half')], this.depth(w, h)),
      ao1: one(w >> 1, h >> 1, 'byte'), ao2: one(w >> 1, h >> 1, 'byte'), glow1: one(w >> 3, h >> 3, 'packed'), glow2: one(w >> 3, h >> 3, 'packed'),
    };
  }

  set({ p, u }, values, textures = {}) {
    const gl = this.gl;
    gl.useProgram(p);
    let unit = 0;
    for (const k in textures) {
      if (!u[k]) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[k].t);
      gl.uniform1i(u[k].at, unit++);
    }
    gl.activeTexture(gl.TEXTURE0);
    for (const k in values) {
      if (!u[k]) continue;
      const v = values[k], at = u[k].at;
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if (v.length === 16) gl.uniformMatrix4fv(at, false, Float32Array.from(v));
      else if (v.length === 3) gl.uniform3fv(at, v);
      else gl.uniform2fv(at, v);
    }
  }

  /** State of one part: colour value, activity, alpha, selected, tendon highlight. */
  setPart(i, value, activity, alpha, selected, tendon) {
    const s = this.state, o = i * 4, r = (this.meta.parts.length + i) * 4;
    s[o] = value; s[o + 1] = activity; s[o + 2] = alpha; s[r] = selected; s[r + 1] = tendon;
  }
  setPose(pose) {
    pose.skin.forEach((m, i) => this.jointData.set(m, i * 12));
    const n = this.meta.parts.length;
    for (const [id, m] of pose.muscles) {
      this.state[(n + id) * 4 + 2] = m.swell;
      for (let k = 0; k < BINS; k++) for (let d = 0; d < 3; d++) this.slideData[(id * BINS + k) * 4 + d] = m.slide ? m.slide[k * 3 + d] : 0;
    }
  }

  camera({ at, az, el, dist, fov, cx = 0, cy = 0 }) {
    const eye = orbit(at, az, el, dist), aspect = this.w / this.h;
    const VP = mul44(perspective(fov, aspect, Math.max(dist * .1, .02), dist * 4 + 4, cx, cy), look(eye, at));
    return { eye, at, VP, iVP: invert44(VP) };
  }

  draw(view, { floor = 0, shift = 0, ao = .03, cart = 0, cartUp = 0, extent = 1.1, center = view.at, bloom = .45 } = {}) {
    const gl = this.gl, P = this.programs, V = this.view, T = this.tex, { eye, at, VP, iVP } = view;
    this.upload(T.state, this.state); this.upload(T.joint, this.jointData); this.upload(T.slide, this.slideData);
    const solid = [], ghost = [];
    this.meta.parts.forEach((_, i) => { const a = this.state[i * 4 + 2]; if (a >= SOLID) solid.push(i); else if (a > GONE) ghost.push(i); });
    this.fill(this.lists.solid, solid); this.fill(this.lists.ghost, ghost);

    // the key light follows the camera, so the lit side is always seen
    let f = sub(at, eye); f[1] = 0; f = len(f) > 1e-3 ? unit(f) : [0, 0, -1];
    const r = unit(cross(f, [0, 1, 0])), Lk = unit(add(add(scale(f, -.65), scale(r, .45)), [0, .75, 0]));
    const lv = look(add(center, scale(Lk, 2.5)), center), e = 1 / extent;
    const SM = mul44([e, 0, 0, 0, 0, e, 0, 0, 0, 0, -1 / 2.4, 0, 0, 0, -2.5 / 2.4, 1], lv);
    const shadowOn = +this.shadow, common = { cartUp, cartOn: cart, eye, Lk, SM, shadowOn, fibScale: this.meta.fib, alongScale: this.meta.along };
    const skin = { ST: T.state, JT: T.joint, SL: T.slide };
    const meshes = (list, prog, values, tex) => { this.set(prog, values, tex); gl.bindVertexArray(list.vao); gl.drawElements(gl.TRIANGLES, list.count, gl.UNSIGNED_INT, 0); };
    const quad = (target, prog, values, tex) => { this.use(target, false); this.set(prog, values, tex); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if (this.shadow) { this.use(this.shadowBuffer); if (solid.length) meshes(this.lists.solid, P.shadow, { ...common, VP: SM }, skin); }
    this.use(V.solid);
    if (solid.length) meshes(this.lists.solid, P.mesh, { ...common, VP }, { ...skin, SH: this.shadowMap });
    this.use(V.ghost);
    if (ghost.length) meshes(this.lists.ghost, P.ghost, { ...common, VP }, { ...skin, OD: V.solid.depth });

    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.blank);
    const blur = (a, b, k) => { quad(b, P.blur, { d: [k / a.w, 0] }, { T: a.colors[0] }); quad(a, P.blur, { d: [0, k / a.h] }, { T: b.colors[0] }); };
    if (this.ao) { quad(V.ao1, P.ao, { VP, iVP, rad: ao }, { D: V.solid.depth, Nn: V.solid.colors[2] }); blur(V.ao1, V.ao2, .7); }
    else { this.gl.bindFramebuffer(gl.FRAMEBUFFER, V.ao1.f); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    quad(V.glow1, P.glow, {}, { T: V.solid.colors[0] }); blur(V.glow1, V.glow2, 1.5);
    const k = Math.max(this.w, this.h);
    quad({ f: null, w: this.w, h: this.h }, P.final, { iVP, SM, eye, aspect: [this.w / k * 2, this.h / k * 2], floorOn: floor, shift, bloom, shadowOn },
      { C: V.solid.colors[0], A: V.solid.colors[1], D: V.solid.depth, O: V.ao1.colors[0], G: V.ghost.colors[0], B: V.glow1.colors[0], SH: this.shadowMap });
    gl.bindVertexArray(null);
    this.last = { VP, common };
  }

  /** Part under a point given in 0..1 from the top left, or -1. */
  pick(x, y) {
    if (!this.last || !this.lists.solid.count) return -1;
    const gl = this.gl, px = new Uint8Array(4), nx = x * 2 - 1, ny = 1 - y * 2;
    // zoom so that the one pixel fills the whole target
    const Z = new Float64Array([this.w, 0, 0, 0, 0, this.h, 0, 0, 0, 0, 1, 0, -nx * this.w, -ny * this.h, 0, 1]);
    this.use(this.pickBuffer);
    gl.enable(gl.DEPTH_TEST);
    this.set(this.programs.pick, { ...this.last.common, VP: mul44(Z, this.last.VP) }, { ST: this.tex.state, JT: this.tex.joint, SL: this.tex.slide });
    gl.bindVertexArray(this.lists.solid.vao);
    gl.drawElements(gl.TRIANGLES, this.lists.solid.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px[2] ? px[0] + px[1] * 256 : -1;
  }

  /** World point to screen, 0..1 from the top left. */
  project(p) {
    const m = this.last.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5, .5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5];
  }
}
