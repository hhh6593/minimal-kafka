// 그리기 방식 WebGL (2026-12-15, 사용자 "원작은 높은 화질에도 렉이 없는데"): the field's canvas drawn through WebGL.
//
// The game keeps drawing on its one 2D context (ctx) as ever: a thousand call sites in game.js, war.js, hunt.js and the
// rest. attach() puts its own functions on that context object, ahead of the game's wrappers (bitmaps, culling, the
// followed transform), so with WebGL on:
//   - drawImage, fillRect / strokeRect / clearRect, a path of one whole ellipse or circle filled or stroked, a linear or
//     a centred radial gradient and a repeated pattern go into a batch of quads (a few draw calls a frame instead of
//     hundreds of canvas calls), with the canvas's globalAlpha, transform, 'lighter' / 'multiply' / 'screen',
//     imageSmoothingEnabled, a rectangular clip, and the canvas's own soft edges of rectangles and ellipses;
//   - everything else (other paths, text, filters, shadows, dashes, a clip of another shape) is drawn by the 2D canvas
//     itself, which in this mode is a see-through scratch layer hidden under the WebGL canvas: before the next quad,
//     the scratch's touched rectangle is copied into a texture and drawn as one quad at its place in the order, and
//     cleared. So the order of everything drawn stays exactly the game's.
// The 2D context's own state (fill style, font, path, clip, transform) stays in it: the reads of the game work as ever.
// What a quad needs of it is followed here in step (S, the matrix), as game.js's xfFollow does for its culling.
//
// A canvas drawn on (a cached tint, a hero's composed layers, a word's picture) is uploaded again when it was changed
// since: every 2D context's drawing calls and a canvas's size bump the canvas's __glv. Textures not drawn for a few
// seconds, or past the budget, are let go.
//
// Fallback: no WebGL, its context lost, or the setting 기본: the 2D canvas is shown and drawn on directly, as before.

const P2 = CanvasRenderingContext2D.prototype;
const OP = { 'source-over': 0, lighter: 1, multiply: 2, screen: 3 };
// A vertex: x, y (device px), u, v, rgba (4 bytes, premultiplied; alpha 0 for 'lighter'), kind (unit + 16 × mode),
// e0..e3 (a shape's own numbers). Modes: 0 a texture, 1 an ellipse filled, 2 an ellipse stroked, 3 a centred radial gradient.
const N_UNITS_MAX = 8, MAX_QUADS = 4096, FLOATS = 10;
const TAU = Math.PI * 2;

let canvas = null, ctx = null, glc = null, gl = null, gl2 = false, want = false, on = false, lost = false, failed = '';
let prog = null, uRes = null, vbo = null, ibo = null, white = null, smp = null, nUnits = 1, maxTex = 4096;
const verts = new Float32Array(MAX_QUADS * 4 * FLOATS), vu32 = new Uint32Array(verts.buffer);
let nq = 0, batchId = 1, blend = 0, scis = null; // (the batch's blend and scissor)
const units = []; // [rec, sampler] pairs: the batch's bound texture units
let frameN = 0, W = 0, H = 0;
const texs = new Map(); // source → { tex, w, h, v, used, bytes, bid, u: [unit by sampler], filt }
let texBytes = 0;
const stats = { quads: 0, flushes: 0, runs: 0, runPx: 0, uploads: 0, upBytes: 0, reup: 0, fb: {} };
let statsOut = null;

// ---- the 2D context's state, followed ----
let ta = 1, tb = 0, tc = 0, td = 1, te = 0, tf = 0;
const S = { a: 1, op: 0, opRaw: 'source-over', fill: null, fillObj: null, stroke: null, filt: false, sm: true, shad: false, shadR: 0, lw: 1, dash: false, clip: 0, cx0: 0, cy0: 0, cx1: 0, cy1: 0 };
const SK = Object.keys(S);
const stack = [];
// The current path: its box in device pixels; how many pieces; whether it is one rectangle, or one whole ellipse.
let px0 = Infinity, py0 = Infinity, px1 = -Infinity, py1 = -Infinity, pRect = 0, pOther = 0, pMove = 0;
const pR = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // the one rectangle: x, y, w, h and the matrix when it was put
let pE = false; // the one ellipse (pEl)
const pEl = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // cx, cy, rx, ry, rot, then the matrix when it was put
// The open run of scratch drawing: its box and its blend.
let runOpen = false, rx0 = 0, ry0 = 0, rx1 = 0, ry1 = 0, runOp = 0;
const runsInBatch = []; // [x0, y0, x1, y1] of scratch already put in the unflushed batch (same scratch texture)
let scratchTex = null, scratchW = 0, scratchH = 0, tmpCv = null;

const colorCache = new Map();
let probe = null;
/** A CSS colour as [r, g, b, a] (0..1), or null when the canvas would not take it (it keeps what it had). */
function parseColor(v) {
  let c = colorCache.get(v);
  if (c !== undefined) return c;
  if (!probe) probe = document.createElement('canvas').getContext('2d');
  probe.fillStyle = '#010203';
  probe.fillStyle = v;
  const n = probe.fillStyle;
  if (n === '#010203' && !/^#010203$/i.test(v.trim())) c = null;
  else if (n[0] === '#') c = [parseInt(n.slice(1, 3), 16) / 255, parseInt(n.slice(3, 5), 16) / 255, parseInt(n.slice(5, 7), 16) / 255, 1];
  else {
    const m = n.match(/[\d.]+/g);
    c = m ? [m[0] / 255, m[1] / 255, m[2] / 255, m[3] !== undefined ? +m[3] : 1] : null;
  }
  if (colorCache.size > 3000) colorCache.clear();
  colorCache.set(v, c);
  return c;
}

// ---- textures ----
function srcSize(im) {
  if (im instanceof HTMLImageElement) return [im.naturalWidth, im.naturalHeight];
  if (typeof HTMLVideoElement !== 'undefined' && im instanceof HTMLVideoElement) return [im.videoWidth, im.videoHeight];
  return [im.width, im.height];
}
function newRec(tex, w, h) { return { tex, w, h, v: 0, used: frameN, bytes: w * h * 4, bid: 0, u: [-1, -1, -1, -1], filt: -1 }; }
function texOf(im, w, h) {
  let r = texs.get(im);
  const v = im.__glv | 0;
  if (r && r.w === w && r.h === h && r.v === v) { r.used = frameN; return r; }
  if (w > maxTex || h > maxTex || !w || !h) return null;
  if (r && r.bid === batchId) { stats.reup++; flush(); } // (redrawn after a draw in this batch: that draw keeps what it showed)
  if (!r) {
    r = newRec(gl.createTexture(), 0, 0);
    r.bytes = 0;
    texs.set(im, r);
    gl.bindTexture(gl.TEXTURE_2D, r.tex);
    texParams(gl.NEAREST, gl.CLAMP_TO_EDGE);
    r.filt = 0;
  } else gl.bindTexture(gl.TEXTURE_2D, r.tex);
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  } catch (e) {
    gl.deleteTexture(r.tex); texBytes -= r.bytes; texs.delete(im);
    return null;
  }
  texBytes += w * h * 4 - r.bytes;
  r.bytes = w * h * 4; r.w = w; r.h = h; r.v = v; r.used = frameN;
  stats.uploads++; stats.upBytes += r.bytes;
  if (statsOut) (stats.upl || (stats.upl = [])).push(`${im.constructor.name} ${w}x${h} v${v}${im.id ? ' #' + im.id : ''}${im.__glTag ? ' ' + im.__glTag : ''}`);
  return r;
}
function texParams(f, wrap) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
}
function texDrop(im, r) {
  gl.deleteTexture(r.tex);
  texBytes -= r.bytes;
  texs.delete(im);
}
/** Let go the textures not drawn for `age` frames, and the least lately drawn past the budget. */
function sweep(age, budget) {
  // (a picture let go meanwhile — a closed bitmap, a cache canvas emptied — at once)
  for (const [im, r] of texs) if (frameN - r.used > age || !im.width) texDrop(im, r);
  if (texBytes > budget) {
    const l = [...texs].filter(([, r]) => r.used < frameN).sort((x, y) => x[1].used - y[1].used);
    for (const [im, r] of l) { if (texBytes <= budget) break; texDrop(im, r); }
  }
}

// ---- the batch ----
// Samplers: 0 nearest, 1 smooth, 2 nearest repeated, 3 smooth repeated (WebGL 1: the texture's own, one way a batch).
/** The unit of the batch the texture is bound to with this sampler, binding it (flushing a full batch first). */
function unitOf(r, s) {
  if (r.bid === batchId) {
    const u = r.u[s];
    if (u >= 0) return u;
    if (!gl2 && (r.u[0] >= 0 || r.u[1] >= 0 || r.u[2] >= 0 || r.u[3] >= 0)) { flush(); return unitOf(r, s); }
  } else { r.bid = batchId; r.u[0] = r.u[1] = r.u[2] = r.u[3] = -1; }
  if (units.length >= nUnits * 2) { flush(); r.bid = batchId; r.u[0] = r.u[1] = r.u[2] = r.u[3] = -1; }
  const u = units.length / 2;
  units.push(r, s);
  r.u[s] = u;
  return u;
}
function setBlend(b) {
  if (b === blend) return;
  flush();
  blend = b;
  if (b === 2) gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
  else if (b === 3) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
  else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
/** The batch's blend for the current composite ('lighter' is the normal blend with a colour of no alpha). */
function blendNow() {
  setBlend(S.op === 2 || S.op === 3 ? S.op : 0);
  setScissor();
}
function setScissor() {
  const want = S.clip === 1;
  if (!want && !scis) return;
  if (want && scis && scis[0] === S.cx0 && scis[1] === S.cy0 && scis[2] === S.cx1 && scis[3] === S.cy1) return;
  flush();
  if (!want) { gl.disable(gl.SCISSOR_TEST); scis = null; return; }
  scis = [S.cx0, S.cy0, S.cx1, S.cy1];
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(S.cx0, H - S.cy1, Math.max(0, S.cx1 - S.cx0), Math.max(0, S.cy1 - S.cy0));
}
function flush() {
  if (!nq) { units.length = 0; batchId++; runsInBatch.length = 0; return; }
  const n = units.length / 2;
  for (let i = 0; i < n; i++) {
    const r = units[i * 2], s = units[i * 2 + 1];
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, r.tex);
    if (gl2) gl.bindSampler(i, smp[s]);
    else if (r.filt !== s) {
      texParams(s & 1 ? gl.LINEAR : gl.NEAREST, s & 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      r.filt = s;
    }
  }
  gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, nq * 4 * FLOATS), gl.STREAM_DRAW);
  gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0);
  stats.flushes++;
  stats.quads += nq;
  nq = 0;
  units.length = 0;
  runsInBatch.length = 0;
  batchId++;
}
/** Room in the batch for one more quad. */
function room() { if (nq >= MAX_QUADS) flush(); }
let vi = 0;
function vtx(x, y, u, v, col, k, e0, e1, e2, e3) {
  const i = vi;
  verts[i] = x; verts[i + 1] = y; verts[i + 2] = u; verts[i + 3] = v; vu32[i + 4] = col; verts[i + 5] = k;
  verts[i + 6] = e0; verts[i + 7] = e1; verts[i + 8] = e2; verts[i + 9] = e3;
  vi = i + FLOATS;
}
/** A textured quad of the user-space rectangle (x, y, w, h) under the matrix (corners top-left, top-right, bottom-left, bottom-right). */
function rectQuad(r, sm, x, y, w, h, u0, v0, u1, v1, col) {
  room();
  const k = unitOf(r, sm), X = x + w, Y = y + h;
  vi = nq * 4 * FLOATS;
  vtx(ta * x + tc * y + te, tb * x + td * y + tf, u0, v0, col, k, 0, 0, 0, 0);
  vtx(ta * X + tc * y + te, tb * X + td * y + tf, u1, v0, col, k, 0, 0, 0, 0);
  vtx(ta * x + tc * Y + te, tb * x + td * Y + tf, u0, v1, col, k, 0, 0, 0, 0);
  vtx(ta * X + tc * Y + te, tb * X + td * Y + tf, u1, v1, col, k, 0, 0, 0, 0);
  nq++;
}
/** A quad of device-space box (x0, y0)-(x1, y1), square to the screen. */
function devQuad(r, sm, x0, y0, x1, y1, u0, v0, u1, v1, col) {
  room();
  const k = unitOf(r, sm);
  vi = nq * 4 * FLOATS;
  vtx(x0, y0, u0, v0, col, k, 0, 0, 0, 0);
  vtx(x1, y0, u1, v0, col, k, 0, 0, 0, 0);
  vtx(x0, y1, u0, v1, col, k, 0, 0, 0, 0);
  vtx(x1, y1, u1, v1, col, k, 0, 0, 0, 0);
  nq++;
}
const clamp8 = x => (x <= 0 ? 0 : x >= 1 ? 255 : (x * 255 + 0.5) | 0);
function rgba(r, g, b, a) { return (clamp8(r) | (clamp8(g) << 8) | (clamp8(b) << 16) | (clamp8(a) << 24)) >>> 0; }
/** A colour [r, g, b, a] under globalAlpha × k, premultiplied, as the vertex's word ('lighter': no alpha). */
function colWord(c, k) {
  const a = c[3] * S.a * k;
  return rgba(c[0] * a, c[1] * a, c[2] * a, S.op === 1 ? 0 : a);
}

// Rectangles square to the screen drawn as the canvas does: a pixel an edge crosses takes the share of it covered.
// The frame of a strokeRect is the outer box less the inner one; each 1-pixel column or row an edge crosses is its own cell.
const XS = [], YS = [];
function cover(a, b, p) { const o = Math.min(b, p + 1) - Math.max(a, p); return o > 0 ? o : 0; }
function breaks(out, a, b, c, d) {
  out.length = 0;
  out.push(Math.floor(a), Math.ceil(a), Math.floor(b), Math.ceil(b));
  if (c !== undefined && c < d) out.push(Math.floor(c), Math.ceil(c), Math.floor(d), Math.ceil(d));
  out.sort((x, y) => x - y);
}
/** Device box (ox0, oy0)-(ox1, oy1) less (ix0, iy0)-(ix1, iy1) (none when ix0 is undefined), colour c (0..1) at globalAlpha. */
function aaBox(ox0, oy0, ox1, oy1, c, ix0, iy0, ix1, iy1) {
  if (ox1 < ox0) { const t = ox0; ox0 = ox1; ox1 = t; }
  if (oy1 < oy0) { const t = oy0; oy0 = oy1; oy1 = t; }
  const hole = ix0 !== undefined && ix1 > ix0 && iy1 > iy0;
  if (!hole && ox0 === (ox0 | 0) && oy0 === (oy0 | 0) && ox1 === (ox1 | 0) && oy1 === (oy1 | 0)) {
    devQuad(white, 0, ox0, oy0, ox1, oy1, 0, 0, 1, 1, colWord(c, 1));
    return;
  }
  if (hole) { breaks(XS, ox0, ox1, ix0, ix1); breaks(YS, oy0, oy1, iy0, iy1); } else { breaks(XS, ox0, ox1); breaks(YS, oy0, oy1); }
  for (let j = 0; j + 1 < YS.length; j++) {
    const y0 = YS[j], y1 = YS[j + 1];
    if (y1 <= y0) continue;
    const cyo = cover(oy0, oy1, y0), cyi = hole ? cover(iy0, iy1, y0) : 0;
    if (cyo <= 0) continue;
    for (let i = 0; i + 1 < XS.length; i++) {
      const x0 = XS[i], x1 = XS[i + 1];
      if (x1 <= x0) continue;
      const cv = cover(ox0, ox1, x0) * cyo - (hole ? cover(ix0, ix1, x0) * cyi : 0);
      if (cv <= 0.002) continue;
      devQuad(white, 0, x0, y0, x1, y1, 0, 0, 1, 1, colWord(c, cv));
    }
  }
}
/** A user-space rectangle filled with colour c (0..1): with the canvas's soft edges when square to the screen. */
function fillBox(x, y, w, h, c) {
  if (tb === 0 && tc === 0) aaBox(ta * x + te, td * y + tf, ta * (x + w) + te, td * (y + h) + tf, c);
  else rectQuad(white, 0, x, y, w, h, 0, 0, 1, 1, colWord(c, 1));
}

// ---- ellipses: a quad round each, its edge found in the shader ----
/** The path's one ellipse, filled (mode 1) or stroked (mode 2, half width hw in user px), in colour c. */
function ellipseQuad(mode, c, hw) {
  const [cx, cy, rx, ry, rot, a, b, cc, d, e, f] = pEl;
  const s = Math.sqrt(Math.abs(a * d - b * cc)) || 1, m = (mode === 2 ? hw : 0) + 2 / s;
  const X = Math.abs(rx) + m, Y = Math.abs(ry) + m, cs = Math.cos(rot), sn = Math.sin(rot);
  room();
  vi = nq * 4 * FLOATS;
  const col = colWord(c, 1), k = 16 * mode;
  for (let j = -1; j <= 1; j += 2) for (let i = -1; i <= 1; i += 2) {
    const lx = i * X, ly = j * Y, ux = cx + lx * cs - ly * sn, uy = cy + lx * sn + ly * cs;
    vtx(a * ux + cc * uy + e, b * ux + d * uy + f, lx, ly, col, k, Math.abs(rx), Math.abs(ry), hw, s);
  }
  nq++;
}

// ---- gradients and patterns ----
// The game's gradients and patterns made on this context are marked with what they are; a gradient's colours are drawn
// once along a 256 px strip (by the canvas, so the same blend of its stops) and that strip is the texture.
function gradInfo(gr) { return gr && gr.__gi; }
function rampOf(gi) {
  let c = gi.ramp;
  if (!c) { c = gi.ramp = document.createElement('canvas'); c.width = 256; c.height = 1; gi.rv = -1; }
  if (gi.rv !== gi.v) {
    const g = c.getContext('2d'), lg = g.createLinearGradient(0.5, 0, 255.5, 0);
    for (const [o, col] of gi.stops) lg.addColorStop(o, col);
    g.clearRect(0, 0, 256, 1);
    g.fillStyle = lg;
    g.fillRect(0, 0, 256, 1);
    gi.rv = gi.v;
  }
  return c;
}
const RAMP = t => (t * 255 + 0.5) / 256;
/** A rectangle filled with a gradient made here: true when drawn. */
function gradRect(gi, x, y, w, h) {
  const rp = rampOf(gi), r = texOf(rp, 256, 1);
  if (!r) return false;
  const col = colWord(WHITE, 1);
  if (gi.type === 'l') {
    const dx = gi.x1 - gi.x0, dy = gi.y1 - gi.y0, dd = dx * dx + dy * dy;
    if (!dd) return false;
    const t = (px, py) => RAMP(((px - gi.x0) * dx + (py - gi.y0) * dy) / dd);
    room();
    const u = unitOf(r, 1);
    vi = nq * 4 * FLOATS;
    const X = x + w, Y = y + h;
    vtx(ta * x + tc * y + te, tb * x + td * y + tf, t(x, y), 0.5, col, u, 0, 0, 0, 0);
    vtx(ta * X + tc * y + te, tb * X + td * y + tf, t(X, y), 0.5, col, u, 0, 0, 0, 0);
    vtx(ta * x + tc * Y + te, tb * x + td * Y + tf, t(x, Y), 0.5, col, u, 0, 0, 0, 0);
    vtx(ta * X + tc * Y + te, tb * X + td * Y + tf, t(X, Y), 0.5, col, u, 0, 0, 0, 0);
    nq++;
    return true;
  }
  if (gi.x0 !== gi.x1 || gi.y0 !== gi.y1 || gi.r0 === gi.r1) return false;
  room();
  const X = x + w, Y = y + h, k = unitOf(r, 1) + 48;
  vi = nq * 4 * FLOATS;
  vtx(ta * x + tc * y + te, tb * x + td * y + tf, x - gi.x0, y - gi.y0, col, k, gi.r0, gi.r1, 0, 0);
  vtx(ta * X + tc * y + te, tb * X + td * y + tf, X - gi.x0, y - gi.y0, col, k, gi.r0, gi.r1, 0, 0);
  vtx(ta * x + tc * Y + te, tb * x + td * Y + tf, x - gi.x0, Y - gi.y0, col, k, gi.r0, gi.r1, 0, 0);
  vtx(ta * X + tc * Y + te, tb * X + td * Y + tf, X - gi.x0, Y - gi.y0, col, k, gi.r0, gi.r1, 0, 0);
  nq++;
  return true;
}
/** A rectangle filled with a repeated pattern made here: true when drawn. */
function patRect(pi, x, y, w, h) {
  if (pi.xf || pi.rep !== 'repeat') return false;
  const im = pi.im, sz = srcSize(im);
  if (!sz[0] || !sz[1] || (im instanceof HTMLImageElement && !im.complete)) return false;
  if (!gl2 && ((sz[0] & (sz[0] - 1)) || (sz[1] & (sz[1] - 1)))) return false; // (WebGL 1 repeats a texture only of a power of two)
  const r = texOf(im, sz[0], sz[1]);
  if (!r) return false;
  rectQuad(r, S.sm ? 3 : 2, x, y, w, h, x / sz[0], y / sz[1], (x + w) / sz[0], (y + h) / sz[1], colWord(WHITE, 1));
  return true;
}

// ---- the scratch: what the 2D canvas drew, put in the order ----
function markRun(x0, y0, x1, y1, why) {
  if (x0 < 0) x0 = 0;
  if (y0 < 0) y0 = 0;
  if (x1 > W) x1 = W;
  if (y1 > H) y1 = H;
  if (statsOut) stats.fb[why] = (stats.fb[why] || 0) + 1;
  if (!(x1 > x0 && y1 > y0)) return;
  const op = S.op < 0 ? 0 : S.op;
  if (runOpen && op !== runOp) closeRun();
  if (!runOpen) { runOpen = true; runOp = op; rx0 = x0; ry0 = y0; rx1 = x1; ry1 = y1; return; }
  if (x0 < rx0) rx0 = x0;
  if (y0 < ry0) ry0 = y0;
  if (x1 > rx1) rx1 = x1;
  if (y1 > ry1) ry1 = y1;
}
function markAll(why) { markRun(0, 0, W, H, why); }
function closeRun() {
  if (!runOpen) return;
  runOpen = false;
  const x0 = Math.floor(rx0), y0 = Math.floor(ry0), x1 = Math.min(W, Math.ceil(rx1)), y1 = Math.min(H, Math.ceil(ry1)), w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  for (let i = 0; i < runsInBatch.length; i += 4) {
    if (x0 < runsInBatch[i + 2] && x1 > runsInBatch[i] && y0 < runsInBatch[i + 3] && y1 > runsInBatch[i + 1]) { flush(); break; }
  }
  const r = scratchRec();
  gl.bindTexture(gl.TEXTURE_2D, r.tex);
  if (gl2) {
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  } else {
    if (!tmpCv) tmpCv = document.createElement('canvas');
    if (tmpCv.width < w || tmpCv.height < h) { tmpCv.width = Math.max(tmpCv.width, w); tmpCv.height = Math.max(tmpCv.height, h); }
    const g = tmpCv.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, w, h);
    g.drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, gl.RGBA, gl.UNSIGNED_BYTE, g.getImageData(0, 0, w, h));
  }
  stats.runs++;
  stats.runPx += w * h;
  runsInBatch.push(x0, y0, x1, y1);
  setBlend(runOp === 2 || runOp === 3 ? runOp : 0);
  setScissor();
  const k = 1 / scratchW, q = 1 / scratchH;
  devQuad(r, 0, x0, y0, x1, y1, x0 * k, y0 * q, x1 * k, y1 * q, runOp === 1 ? 0x00ffffff : 0xffffffff);
  P2.save.call(ctx);
  P2.setTransform.call(ctx, 1, 0, 0, 1, 0, 0);
  P2.clearRect.call(ctx, x0, y0, w, h);
  P2.restore.call(ctx);
}
function scratchRec() {
  if (!scratchTex || scratchW !== W || scratchH !== H) {
    if (scratchTex) { gl.deleteTexture(scratchTex.tex); texBytes -= scratchTex.bytes; }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    texParams(gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    scratchTex = newRec(t, W, H);
    scratchTex.filt = 0;
    texBytes += scratchTex.bytes;
    scratchW = W; scratchH = H;
  }
  return scratchTex;
}

// ---- boxes of what the 2D canvas is asked to draw ----
let bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;
function boxPt(x, y) {
  const X = ta * x + tc * y + te, Y = tb * x + td * y + tf;
  if (X < bx0) bx0 = X;
  if (X > bx1) bx1 = X;
  if (Y < by0) by0 = Y;
  if (Y > by1) by1 = Y;
}
function boxRect(x, y, w, h) {
  bx0 = by0 = Infinity; bx1 = by1 = -Infinity;
  boxPt(x, y); boxPt(x + w, y); boxPt(x, y + h); boxPt(x + w, y + h);
}
function pathPt(x, y) {
  const X = ta * x + tc * y + te, Y = tb * x + td * y + tf;
  if (X < px0) px0 = X;
  if (X > px1) px1 = X;
  if (Y < py0) py0 = Y;
  if (Y > py1) py1 = Y;
}
function pathBox(x, y, rx, ry) { pathPt(x - rx, y - ry); pathPt(x + rx, y - ry); pathPt(x - rx, y + ry); pathPt(x + rx, y + ry); }
const scaleNow = () => Math.max(Math.abs(ta) + Math.abs(tc), Math.abs(tb) + Math.abs(td));
/** Mark the run for a box (device px) grown by m, and the shadow. */
function markBox(x0, y0, x1, y1, m, why) {
  if (S.filt) { markAll(why + ' filter'); return; }
  if (S.shad) m += S.shadR;
  markRun(x0 - m, y0 - m, x1 + m, y1 + m, why);
}
function strokeRoom() {
  const s = scaleNow() * S.lw;
  return s * (P2_get.lineJoin.call(ctx) === 'miter' ? Math.max(1, P2_get.miterLimit.call(ctx) / 2) : 1) + 2;
}
/** What the quads cannot draw now (a filter, a shadow, a clip not a rectangle, another composite). */
const plainNow = () => !S.filt && !S.shad && S.clip !== 2 && S.op >= 0;

// ---- the context's functions ----
const P2_get = {}, P2_set = {};
for (const k of ['globalAlpha', 'globalCompositeOperation', 'fillStyle', 'strokeStyle', 'filter', 'imageSmoothingEnabled', 'shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY', 'lineWidth', 'lineJoin', 'miterLimit']) {
  const d = Object.getOwnPropertyDescriptor(P2, k);
  if (d) { P2_get[k] = d.get; P2_set[k] = d.set; }
}
function readShadow() {
  const blur = P2_get.shadowBlur.call(ctx), ox = P2_get.shadowOffsetX.call(ctx), oy = P2_get.shadowOffsetY.call(ctx);
  const col = P2_get.shadowColor.call(ctx);
  const transparent = /rgba\([^)]*,\s*0\)$/.test(col);
  S.shad = !transparent && (blur > 0 || ox !== 0 || oy !== 0);
  S.shadR = blur * 2 + Math.max(Math.abs(ox), Math.abs(oy)) + 2;
}

function install() {
  const own = (k, fn) => { ctx[k] = fn; };
  const prop = (k, after) => {
    const g = P2_get[k], s = P2_set[k];
    if (!g || !s) return;
    Object.defineProperty(ctx, k, { configurable: true, enumerable: true, get() { return g.call(this); }, set(v) { s.call(this, v); after(v); } });
  };
  prop('globalAlpha', () => { S.a = P2_get.globalAlpha.call(ctx); });
  prop('globalCompositeOperation', v => {
    if (v === S.opRaw) return;
    const n = P2_get.globalCompositeOperation.call(ctx);
    S.opRaw = n;
    S.op = OP[n] !== undefined ? OP[n] : -1;
  });
  prop('fillStyle', v => {
    if (typeof v === 'string') { const c = parseColor(v); if (c !== null) { S.fill = c; S.fillObj = null; } } else if (v && typeof v === 'object') { S.fill = null; S.fillObj = v; }
  });
  prop('strokeStyle', v => {
    if (typeof v === 'string') { const c = parseColor(v); if (c !== null) S.stroke = c; } else if (v && typeof v === 'object') S.stroke = null;
  });
  prop('filter', () => { S.filt = P2_get.filter.call(ctx) !== 'none'; });
  prop('imageSmoothingEnabled', () => { S.sm = P2_get.imageSmoothingEnabled.call(ctx); });
  for (const k of ['shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY']) prop(k, readShadow);
  prop('lineWidth', () => { S.lw = P2_get.lineWidth.call(ctx); });
  own('setLineDash', function (l) {
    P2.setLineDash.call(this, l);
    S.dash = P2.getLineDash.call(this).length > 0;
  });

  const fin = Number.isFinite;
  own('save', function () {
    for (let i = 0; i < SK.length; i++) stack.push(S[SK[i]]);
    stack.push(ta, tb, tc, td, te, tf);
    P2.save.call(this);
  });
  own('restore', function () {
    if (stack.length) {
      tf = stack.pop(); te = stack.pop(); td = stack.pop(); tc = stack.pop(); tb = stack.pop(); ta = stack.pop();
      for (let i = SK.length - 1; i >= 0; i--) S[SK[i]] = stack.pop();
    }
    P2.restore.call(this);
  });
  own('translate', function (x, y) {
    if (fin(x) && fin(y)) { te += ta * x + tc * y; tf += tb * x + td * y; }
    P2.translate.call(this, x, y);
  });
  own('scale', function (x, y) {
    if (fin(x) && fin(y)) { ta *= x; tb *= x; tc *= y; td *= y; }
    P2.scale.call(this, x, y);
  });
  own('rotate', function (t) {
    if (fin(t)) {
      const cs = Math.cos(t), sn = Math.sin(t), a = ta, b = tb;
      ta = a * cs + tc * sn; tb = b * cs + td * sn;
      tc = tc * cs - a * sn; td = td * cs - b * sn;
    }
    P2.rotate.call(this, t);
  });
  own('transform', function (a, b, c, d, e, f) {
    if (fin(a) && fin(b) && fin(c) && fin(d) && fin(e) && fin(f)) {
      const A = ta, B = tb, C = tc, D = td;
      ta = A * a + C * b; tb = B * a + D * b;
      tc = A * c + C * d; td = B * c + D * d;
      te += A * e + C * f; tf += B * e + D * f;
    }
    P2.transform.call(this, a, b, c, d, e, f);
  });
  own('setTransform', function (a, b, c, d, e, f) {
    if (arguments.length >= 6) {
      if (fin(a) && fin(b) && fin(c) && fin(d) && fin(e) && fin(f)) { ta = a; tb = b; tc = c; td = d; te = e; tf = f; }
      return P2.setTransform.call(this, a, b, c, d, e, f);
    }
    P2.setTransform.call(this, a);
    const m = P2.getTransform.call(this);
    ta = m.a; tb = m.b; tc = m.c; td = m.d; te = m.e; tf = m.f;
  });
  own('resetTransform', function () {
    ta = td = 1; tb = tc = te = tf = 0;
    P2.resetTransform.call(this);
  });
  if (P2.reset) own('reset', function () { resetState(); P2.reset.call(this); });

  // Gradients and patterns: marked with what they are (gradRect, patRect).
  own('createLinearGradient', function (x0, y0, x1, y1) {
    const g = P2.createLinearGradient.call(this, x0, y0, x1, y1);
    g.__gi = { type: 'l', x0, y0, x1, y1, stops: [], v: 0 };
    return g;
  });
  own('createRadialGradient', function (x0, y0, r0, x1, y1, r1) {
    const g = P2.createRadialGradient.call(this, x0, y0, r0, x1, y1, r1);
    g.__gi = { type: 'r', x0, y0, r0, x1, y1, r1, stops: [], v: 0 };
    return g;
  });
  own('createPattern', function (im, rep) {
    const p = P2.createPattern.call(this, im, rep);
    if (p) p.__pi = { im, rep: rep || 'repeat', xf: false };
    return p;
  });

  // The path: its box followed (device px) for the run a fill or a stroke of it marks; one rectangle or one whole
  // ellipse kept for the quads.
  own('beginPath', function () {
    px0 = py0 = Infinity; px1 = py1 = -Infinity; pRect = pOther = pMove = 0; pE = false;
    P2.beginPath.call(this);
  });
  own('moveTo', function (x, y) { if (on) { pathPt(x, y); pMove++; } P2.moveTo.call(this, x, y); });
  own('lineTo', function (x, y) { if (on) { pathPt(x, y); pOther++; } P2.lineTo.call(this, x, y); });
  own('closePath', function () { P2.closePath.call(this); });
  own('rect', function (x, y, w, h) {
    if (on) {
      pathPt(x, y); pathPt(x + w, y + h); pathPt(x + w, y); pathPt(x, y + h);
      if (!pRect) { pR[0] = x; pR[1] = y; pR[2] = w; pR[3] = h; pR[4] = ta; pR[5] = tb; pR[6] = tc; pR[7] = td; pR[8] = te; pR[9] = tf; }
      pRect++;
    }
    P2.rect.call(this, x, y, w, h);
  });
  if (P2.roundRect) own('roundRect', function (x, y, w, h) { if (on) { pathPt(x, y); pathPt(x + w, y + h); pathPt(x + w, y); pathPt(x, y + h); pOther++; } return P2.roundRect.apply(this, arguments); });
  const ell = (x, y, rx, ry, rot, a0, a1) => {
    const r = Math.max(Math.abs(rx), Math.abs(ry));
    pathBox(x, y, r, r);
    if (!pOther && !pRect && !pE && pMove <= 1 && Math.abs(a1 - a0) >= TAU - 1e-9 && rx > 0 && ry > 0) {
      pE = true;
      pEl[0] = x; pEl[1] = y; pEl[2] = rx; pEl[3] = ry; pEl[4] = rot;
      pEl[5] = ta; pEl[6] = tb; pEl[7] = tc; pEl[8] = td; pEl[9] = te; pEl[10] = tf;
    } else { pE = false; pOther++; }
  };
  own('arc', function (x, y, r, a0, a1) { if (on) ell(x, y, r, r, 0, a0, a1); return P2.arc.apply(this, arguments); });
  own('ellipse', function (x, y, rx, ry, rot, a0, a1) { if (on) ell(x, y, rx, ry, rot, a0, a1); return P2.ellipse.apply(this, arguments); });
  own('arcTo', function (x1, y1, x2, y2, r) { if (on) { pathBox(x1, y1, r, r); pathBox(x2, y2, r, r); pOther++; pE = false; } return P2.arcTo.apply(this, arguments); });
  own('quadraticCurveTo', function (a, b, x, y) { if (on) { pathPt(a, b); pathPt(x, y); pOther++; pE = false; } return P2.quadraticCurveTo.apply(this, arguments); });
  own('bezierCurveTo', function (a, b, c, d, x, y) { if (on) { pathPt(a, b); pathPt(c, d); pathPt(x, y); pOther++; pE = false; } return P2.bezierCurveTo.apply(this, arguments); });
  // (one ellipse, or one rectangle put under the matrix there is now)
  const sameXf = m => m[0] === ta && m[1] === tb && m[2] === tc && m[3] === td && m[4] === te && m[5] === tf;
  const rectXf = [0, 0, 0, 0, 0, 0];

  own('fill', function (a) {
    if (on) {
      if (a && typeof a === 'object') markAll('fill path2d');
      else if (S.fill && plainNow() && !pOther && (pE ? !pRect : pRect === 1 && !pMove)) {
        closeRun();
        blendNow();
        if (pE) { ellipseQuad(1, S.fill, 0); return; }
        for (let i = 0; i < 6; i++) rectXf[i] = pR[4 + i];
        if (sameXf(rectXf)) { fillBox(pR[0], pR[1], pR[2], pR[3], S.fill); return; }
        markBox(px0, py0, px1, py1, 1, 'fill rect');
      } else markBox(px0, py0, px1, py1, 1, pE ? 'fill ellipse state' : 'fill');
    }
    return P2.fill.apply(this, arguments);
  });
  own('stroke', function (a) {
    if (on) {
      if (a && typeof a === 'object') markAll('stroke path2d');
      else if (pE && !pRect && !pOther && S.stroke && !S.dash && plainNow() && S.lw > 0) {
        closeRun();
        blendNow();
        ellipseQuad(2, S.stroke, S.lw / 2);
        return;
      } else markBox(px0, py0, px1, py1, strokeRoom(), pE ? 'stroke ellipse state' : 'stroke');
    }
    return P2.stroke.apply(this, arguments);
  });
  own('clip', function (a) {
    if (on) {
      closeRun();
      // (one rectangle, square to the screen: a scissor for the quads; anything else: they are drawn by the canvas meanwhile)
      if (!(a && typeof a === 'object') && pRect === 1 && !pOther && !pE && tb === 0 && tc === 0 && S.clip !== 2) {
        let x0 = Math.round(px0), y0 = Math.round(py0), x1 = Math.round(px1), y1 = Math.round(py1);
        if (S.clip === 1) { x0 = Math.max(x0, S.cx0); y0 = Math.max(y0, S.cy0); x1 = Math.min(x1, S.cx1); y1 = Math.min(y1, S.cy1); }
        S.clip = 1; S.cx0 = x0; S.cy0 = y0; S.cx1 = Math.max(x0, x1); S.cy1 = Math.max(y0, y1);
      } else S.clip = 2;
    }
    return P2.clip.apply(this, arguments);
  });
  own('strokeRect', function (x, y, w, h) {
    if (on) {
      if (S.stroke && !S.dash && plainNow() && tb === 0 && tc === 0 && S.lw > 0 && P2_get.lineJoin.call(this) === 'miter') {
        closeRun();
        blendNow();
        const hx = Math.abs(ta) * S.lw / 2, hy = Math.abs(td) * S.lw / 2;
        let X0 = ta * x + te, X1 = ta * (x + w) + te, Y0 = td * y + tf, Y1 = td * (y + h) + tf;
        if (X1 < X0) { const t = X0; X0 = X1; X1 = t; }
        if (Y1 < Y0) { const t = Y0; Y0 = Y1; Y1 = t; }
        if (w && h) aaBox(X0 - hx, Y0 - hy, X1 + hx, Y1 + hy, S.stroke, X0 + hx, Y0 + hy, X1 - hx, Y1 - hy);
        else if (w || h) aaBox(X0 - hx, Y0 - hy, X1 + hx, Y1 + hy, S.stroke); // (a line: the canvas strokes it as such)
        return;
      }
      boxRect(x, y, w, h);
      markBox(bx0, by0, bx1, by1, strokeRoom(), 'strokeRect');
    }
    P2.strokeRect.call(this, x, y, w, h);
  });
  const text = (k, stroke) => own(k, function (t, x, y) {
    if (on) {
      const m = P2.measureText.call(this, t);
      boxRect(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
      markBox(bx0, by0, bx1, by1, (stroke ? strokeRoom() : 0) + 2, k);
    }
    return P2[k].apply(this, arguments);
  });
  text('fillText', false);
  text('strokeText', true);
  own('putImageData', function (im, dx, dy) {
    if (on) { closeRun(); markRun(dx, dy, dx + im.width, dy + im.height, 'putImageData'); }
    return P2.putImageData.apply(this, arguments);
  });

  own('fillRect', function (x, y, w, h) {
    if (on) {
      if (!w || !h) return;
      if (plainNow()) {
        if (S.fill) {
          closeRun();
          blendNow();
          fillBox(x, y, w, h, S.fill);
          return;
        }
        const o = S.fillObj, gi = o && o.__gi, pi = o && o.__pi;
        if (gi || pi) {
          closeRun();
          blendNow();
          if (gi ? gradRect(gi, x, y, w, h) : patRect(pi, x, y, w, h)) return;
        }
      }
      boxRect(x, y, w, h);
      markBox(bx0, by0, bx1, by1, 1, S.fill ? 'fillRect state' : S.fillObj && S.fillObj.__pi ? 'fillRect pattern' : 'fillRect grad');
    }
    P2.fillRect.call(this, x, y, w, h);
  });
  own('clearRect', function (x, y, w, h) {
    if (on) {
      if (S.clip !== 2) {
        closeRun();
        setBlend(0);
        setScissor();
        // (cleared: black on the opaque field, whatever the alpha and the composite)
        const a = S.a, op = S.op;
        S.a = 1; S.op = 0;
        fillBox(x, y, w, h, BLACK);
        S.a = a; S.op = op;
      } else { boxRect(x, y, w, h); markRun(bx0, by0, bx1, by1, 'clearRect clip'); }
    }
    P2.clearRect.call(this, x, y, w, h);
  });
  own('drawImage', function (im, a, b, c, d, e, f, g, h) {
    if (!on) {
      switch (arguments.length) {
        case 3: return P2.drawImage.call(this, im, a, b);
        case 5: return P2.drawImage.call(this, im, a, b, c, d);
        default: return P2.drawImage.call(this, im, a, b, c, d, e, f, g, h);
      }
    }
    const n = arguments.length, sz = srcSize(im), iw = sz[0], ih = sz[1];
    let sx = 0, sy = 0, sw = iw, sh = ih, dx, dy, dw, dh;
    if (n === 3) { dx = a; dy = b; dw = iw; dh = ih; } else if (n === 5) { dx = a; dy = b; dw = c; dh = d; } else { sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h; }
    if (!iw || !ih || (im instanceof HTMLImageElement && !im.complete)) return;
    if (sw < 0) { sx += sw; sw = -sw; }
    if (sh < 0) { sy += sh; sh = -sh; }
    if (dw < 0) { dx += dw; dw = -dw; }
    if (dh < 0) { dy += dh; dh = -dh; }
    if (!sw || !sh || !dw || !dh) return;
    // (a source box past the picture's edge: cut to it, the destination by as much)
    if (sx < 0 || sy < 0 || sx + sw > iw || sy + sh > ih) {
      const kx = dw / sw, ky = dh / sh;
      const x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(iw, sx + sw), y1 = Math.min(ih, sy + sh);
      if (x1 <= x0 || y1 <= y0) return;
      dx += (x0 - sx) * kx; dy += (y0 - sy) * ky; dw = (x1 - x0) * kx; dh = (y1 - y0) * ky;
      sx = x0; sy = y0; sw = x1 - x0; sh = y1 - y0;
    }
    let r = null, why = '';
    if (S.filt) why = 'drawImage filter';
    else if (S.shad) why = 'drawImage shadow';
    else if (S.clip === 2) why = 'drawImage clip';
    else if (S.op < 0) why = 'drawImage op ' + S.opRaw;
    else if (im === canvas) why = 'drawImage self';
    else {
      // (the run's scratch first: a picture redrawn now must not change what an earlier quad showed)
      closeRun();
      r = texOf(im, iw, ih);
      if (!r) why = 'drawImage tex';
    }
    if (!r) {
      boxRect(dx, dy, dw, dh);
      markBox(bx0, by0, bx1, by1, 1, why);
      switch (n) {
        case 3: return P2.drawImage.call(this, im, a, b);
        case 5: return P2.drawImage.call(this, im, a, b, c, d);
        default: return P2.drawImage.call(this, im, a, b, c, d, e, f, g, h);
      }
    }
    blendNow();
    const k = S.a;
    rectQuad(r, S.sm ? 1 : 0, dx, dy, dw, dh, sx / iw, sy / ih, (sx + sw) / iw, (sy + sh) / ih, rgba(k, k, k, S.op === 1 ? 0 : k));
  });
}
const BLACK = [0, 0, 0, 1], WHITE = [1, 1, 1, 1];
function resetState() {
  ta = td = 1; tb = tc = te = tf = 0;
  stack.length = 0;
  Object.assign(S, { a: 1, op: 0, opRaw: 'source-over', fill: [0, 0, 0, 1], fillObj: null, stroke: [0, 0, 0, 1], filt: false, sm: true, shad: false, shadR: 0, lw: 1, dash: false, clip: 0 });
}

// ---- the version of every canvas's pixels; a gradient's stops ----
function bumpPrototypes() {
  const bump = (proto, names) => {
    for (const k of names) {
      const f = proto[k];
      if (typeof f !== 'function') continue;
      proto[k] = function () { const c = this.canvas; if (c) c.__glv = (c.__glv | 0) + 1; return f.apply(this, arguments); };
    }
  };
  const draws = ['drawImage', 'fillRect', 'clearRect', 'strokeRect', 'fill', 'stroke', 'fillText', 'strokeText', 'putImageData', 'reset'];
  bump(CanvasRenderingContext2D.prototype, draws);
  if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') bump(OffscreenCanvasRenderingContext2D.prototype, draws);
  const size = proto => {
    for (const k of ['width', 'height']) {
      const d = Object.getOwnPropertyDescriptor(proto, k);
      if (!d || !d.set) continue;
      Object.defineProperty(proto, k, { configurable: true, enumerable: d.enumerable, get: d.get, set(v) { this.__glv = (this.__glv | 0) + 1; d.set.call(this, v); } });
    }
  };
  size(HTMLCanvasElement.prototype);
  if (typeof OffscreenCanvas !== 'undefined') size(OffscreenCanvas.prototype);
  const add = CanvasGradient.prototype.addColorStop;
  CanvasGradient.prototype.addColorStop = function (o, col) {
    add.call(this, o, col);
    const gi = this.__gi;
    if (gi) { gi.stops.push([o, col]); gi.v++; }
  };
  const pt = CanvasPattern.prototype.setTransform;
  if (pt) CanvasPattern.prototype.setTransform = function (m) { if (this.__pi) this.__pi.xf = true; return pt.call(this, m); };
}

// ---- WebGL ----
const VS = `
attribute vec2 aPos; attribute vec2 aUv; attribute vec4 aCol; attribute float aKind; attribute vec4 aExt;
uniform vec2 uRes;
varying highp vec2 vUv; varying mediump vec4 vCol; varying mediump float vKind; varying highp vec4 vExt;
void main() {
  vUv = aUv; vCol = aCol; vKind = aKind; vExt = aExt;
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
}`;
function fsSource(n, high) {
  const P = high ? 'highp' : 'mediump';
  let s = `precision ${P} float;
varying ${P} vec2 vUv; varying mediump vec4 vCol; varying mediump float vKind; varying ${P} vec4 vExt;
uniform sampler2D uS[${n}];
vec4 tex(float u, ${P} vec2 uv) {
`;
  for (let i = 0; i < n; i++) s += `  ${i ? 'else ' : ''}${i < n - 1 ? `if (u < ${i}.5) ` : ''}return texture2D(uS[${i}], uv);\n`;
  return s + `}
void main() {
  float m = floor(vKind / 16.0 + 0.01), u = vKind - m * 16.0;
  if (m < 0.5) { gl_FragColor = tex(u, vUv) * vCol; return; }
  if (m < 2.5) {
    // (an ellipse: its edge's distance in device px, from the implicit function over its gradient)
    vec2 r = vExt.xy, p = vUv, q = p / r;
    float f = dot(q, q) - 1.0;
    float d = f / max(length(2.0 * p / (r * r)), 1e-6) * vExt.w;
    float cov;
    if (m < 1.5) cov = clamp(0.5 - d, 0.0, 1.0);
    else {
      float hw = vExt.z * vExt.w;
      cov = hw >= 0.5 ? clamp(hw + 0.5 - abs(d), 0.0, 1.0) : clamp(1.0 - abs(d), 0.0, 1.0) * 2.0 * hw;
    }
    gl_FragColor = vCol * cov;
    return;
  }
  float t = clamp((length(vUv) - vExt.x) / (vExt.y - vExt.x), 0.0, 1.0);
  gl_FragColor = tex(u, vec2((t * 255.0 + 0.5) / 256.0, 0.5)) * vCol;
}`;
}
function glInit() {
  const attrs = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default' };
  gl = /[?&]gl1\b/.test(location.search) ? null : glc.getContext('webgl2', attrs); // (test: ?gl1, WebGL 1)
  gl2 = !!gl;
  if (!gl) gl = glc.getContext('webgl', attrs) || glc.getContext('experimental-webgl', attrs);
  if (!gl) { failed = 'no webgl'; return false; }
  if (gl.isContextLost()) { failed = 'lost'; return false; }
  const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  nUnits = Math.max(1, Math.min(N_UNITS_MAX, gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)));
  maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fsSource(nUnits, hp && hp.precision > 0)));
    ['aPos', 'aUv', 'aCol', 'aKind', 'aExt'].forEach((a, i) => gl.bindAttribLocation(prog, i, a));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    failed = 'shader ' + e.message;
    return false;
  }
  gl.useProgram(prog);
  uRes = gl.getUniformLocation(prog, 'uRes');
  gl.uniform1iv(gl.getUniformLocation(prog, 'uS'), Array.from({ length: nUnits }, (_, i) => i));
  vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.STREAM_DRAW);
  const st = FLOATS * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, st, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, st, 8);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, st, 16);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, st, 20);
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, st, 24);
  const idx = new Uint16Array(MAX_QUADS * 6);
  for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) { idx[i] = v; idx[i + 1] = v + 1; idx[i + 2] = v + 2; idx[i + 3] = v + 1; idx[i + 4] = v + 3; idx[i + 5] = v + 2; }
  ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  blend = 0; scis = null;
  if (gl2) {
    smp = [];
    for (const [f, w] of [[gl.NEAREST, gl.CLAMP_TO_EDGE], [gl.LINEAR, gl.CLAMP_TO_EDGE], [gl.NEAREST, gl.REPEAT], [gl.LINEAR, gl.REPEAT]]) {
      const s = gl.createSampler();
      gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f);
      gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f);
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, w);
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, w);
      smp.push(s);
    }
  }
  const wt = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, wt);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  texParams(gl.NEAREST, gl.CLAMP_TO_EDGE);
  white = newRec(wt, 1, 1);
  white.filt = 0;
  for (let i = 0; i < nUnits; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, wt); }
  texs.clear(); texBytes = 0; scratchTex = null; nq = 0; units.length = 0; runsInBatch.length = 0; W = H = 0;
  failed = '';
  return true;
}

function show(glOn) {
  on = glOn;
  window.__glOn = glOn;
  glc.style.display = glOn ? '' : 'none';
  canvas.style.opacity = glOn ? '0' : '';
  if (glOn) {
    // (the 2D canvas is now the see-through scratch: nothing on it)
    P2.save.call(ctx);
    P2.setTransform.call(ctx, 1, 0, 0, 1, 0, 0);
    P2.clearRect.call(ctx, 0, 0, canvas.width, canvas.height);
    P2.restore.call(ctx);
    runOpen = false;
    if (!stack.length) S.clip = 0;
  }
}

function wantedAtBoot() {
  try { const s = JSON.parse(localStorage.getItem('bs_settings') || '{}'); return s.draw === 'gl'; } catch (e) { return false; }
}

/**
 * Make the field's 2D context, with the WebGL canvas beside it when wanted (the setting 그리기 방식, WebGL unless 기본).
 * Returns the 2D context the game draws on. With WebGL its canvas is see-through (the scratch layer), else opaque.
 */
export function attach(cv) {
  canvas = cv;
  want = wantedAtBoot();
  glc = document.createElement('canvas');
  glc.id = 'game-gl';
  glc.style.display = 'none';
  cv.after(glc);
  let ok = false;
  if (want && !/[?&]nogl\b/.test(location.search)) {
    try { ok = glInit(); } catch (e) { failed = 'init ' + e.message; ok = false; }
  }
  // (with WebGL the 2D canvas is kept in memory, not on the GPU: what it draws is read back for the quads, a rectangle at a
  // time; from the GPU that read would stall the frame each time)
  ctx = cv.getContext('2d', ok ? { alpha: true, willReadFrequently: true } : { alpha: false });
  ctx.__glAlpha = ok;
  resetState();
  // (프레임 끊김 점검 2026-12-16: 기본 그리기에서도 모든 그리기 호출과 fillStyle 등 상태 대입이 여기 감싼 함수를 거쳐 갔다 — 보스전
  //  그리기 시간의 4분의 1. 불투명 2D 캔버스로 시작하면 이번 실행 동안 WebGL이 켜질 수 없으니(setWanted 'restart') 감싸지 않는다)
  if (ok) {
    install();
    bumpPrototypes();
  }
  glc.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    if (on) { nq = 0; show(false); }
    texs.clear(); texBytes = 0; scratchTex = null;
  });
  glc.addEventListener('webglcontextrestored', () => {
    lost = false;
    if (!ctx.__glAlpha) return; // (opaque 2D canvas: WebGL from the next start only, as setWanted)
    try { if (glInit() && want) show(true); } catch (e) { failed = 'restore ' + e.message; }
  });
  if (ok) show(true);
  window.__glr = GLR; // test: info(), stats(cb), setWanted
  return ctx;
}

/** 그리기 방식 changed: WebGL (true) or the 2D canvas (false). False when WebGL cannot be had now (why: GLR.why). */
export function setWanted(w) {
  want = w;
  if (!w) { if (on) { nq = 0; units.length = 0; show(false); } return true; }
  if (on) return true;
  if (!ctx.__glAlpha) { failed = 'restart'; return false; } // (the 2D canvas was made opaque: from the next start)
  if (lost) return false;
  if (!gl || gl.isContextLost()) { try { if (!glInit()) return false; } catch (e) { return false; } }
  show(true);
  return true;
}

/** A frame's drawing begins (frame → render). */
export function begin() {
  if (!on) return;
  if (gl.isContextLost()) { show(false); return; }
  frameN++;
  if (glc.width !== canvas.width || glc.height !== canvas.height) {
    glc.width = canvas.width;
    glc.height = canvas.height;
  }
  if (W !== canvas.width || H !== canvas.height) {
    W = canvas.width; H = canvas.height;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(uRes, W, H);
    scis = null; gl.disable(gl.SCISSOR_TEST);
  }
  const ir = canvas.style.imageRendering;
  if (glc.style.imageRendering !== ir) glc.style.imageRendering = ir;
  if (statsOut) for (const k in stats) stats[k] = k === 'fb' ? {} : k === 'upl' ? [] : 0;
}
/** A frame's drawing ends: what is left drawn, now and then the old textures let go. */
export function end() {
  if (!on) return;
  closeRun();
  flush();
  if (scis) { gl.disable(gl.SCISSOR_TEST); scis = null; }
  if (frameN % 60 === 0) sweep(240, budget());
  if (statsOut) statsOut(Object.assign({}, stats, { tex: texs.size, texMB: +(texBytes / 1e6).toFixed(1) }));
}
let lowUntil = 0;
const budget = () => (performance.now() < lowUntil ? 48e6 : 128e6);
/** The phone short of memory (game.js __appTrim): what was not drawn in the last second let go now, a smaller budget for two minutes. */
export function trim() {
  lowUntil = performance.now() + 120000;
  if (on) sweep(60, budget());
}
export const GLR = {
  attach, setWanted, begin, end, trim,
  get on() { return on; },
  get why() { return failed; },
  get available() { return !!gl && !lost; },
  stats(cb) { statsOut = cb || null; },
  info() { return { on, gl2, units: nUnits, maxTex, tex: texs.size, texMB: +(texBytes / 1e6).toFixed(1), failed, lost }; },
};
