import { hypot } from './util.js'; // 거리: Math.hypot보다 빠름 (util.js)
// 보스 장판 (2026-12-06, 사용자 "해당 장판들은 직접 만든거 같은데 좀 짜치기도"): the floor telegraphs drawn with 연's own warning art
// (tools/yeon_warning.py: the Warning bundle's Mob_Gage_Emblem edge, Mob_Gage_Wave front, DragonPalace_circle ring, Aurora_Mix
// streak → assets/ywarn/, manifest ui.ywarn): the area a faint red, its edge 연's orange glow with one crisp line on it, a bright
// wave running over the tiles as the blow fills, rings for the round ones.
//
// One colour language (사용자): danger in the red family (연's own reds; the boss's colour only as an accent: the wave's front and
// its cast ring), stand-here (safe, stack, tower, lit circles) in gold. 보이는 칸 = 맞는 칸: what is drawn is the caller's tiles.
// 경고 동안은 옅게, 맞는 순간 사라짐 (2026-12-06 피드백): the fill stays faint (about 0.13) until the last stretch; the callers drop the
// telegraph the moment the blow lands and the boss's 연 picture covers the same tiles (raidmech coverFx).
// Cheap on a phone: every tint is made once into a small canvas (then an ImageBitmap); an area is one path fill, its edge a few
// strips (unit segments joined into runs) and one stroke, a ring a few arcs. Until the pictures are in (or in a build without
// them), ready() is false and the callers draw as before.

const TILE = 48, SC = 2; // (sprites at twice the game's pixels: Z is 2~3 on a phone)
let IDX = null, base = '';
const pics = {}; // key → <img>
const cache = new Map(); // tint key → { c, bm }

export const TG_COL = {
  // 연's warning colours (SpriteRenderer colours read from the prefabs): Gage_Back, Base, the edge pieces, Line_up (the wave)
  danger: { back: [58, 10, 6, 0.32], gage: [235, 48, 16, 0.6], lit: [255, 96, 40, 0.95], edge: [255, 133, 41], wave: [245, 54, 0] },
  gold: { back: [84, 60, 8, 0.3], gage: [255, 204, 84, 0.65], lit: [255, 226, 130, 0.95], edge: [255, 214, 90], wave: [255, 236, 160] },
  poison: { back: [14, 46, 8, 0.32], gage: [110, 230, 60, 0.6], lit: [140, 255, 90, 0.95], edge: [150, 240, 90], wave: [170, 255, 120] },
  // (레이드 감사 2026-12-14 색 언어: 흩어져라는 보라, 붉은 바닥의 땅에선 피하라를 노랑 주황으로 — 빨강 위의 빨강이 안 보였다)
  spread: { back: [40, 10, 60, 0.32], gage: [170, 80, 255, 0.6], lit: [200, 120, 255, 0.95], edge: [205, 130, 255], wave: [220, 160, 255] },
  warm: { back: [60, 44, 6, 0.32], gage: [255, 176, 40, 0.6], lit: [255, 200, 70, 0.95], edge: [255, 214, 80], wave: [255, 230, 120] },
};
let warmFloor = false;
/** 바닥이 붉은 땅(피의 제단, 이계, 지옥): 'danger'를 노랑 주황(warm)으로 그린다. */
export function tgWarm(on) { warmFloor = !!on; }
const colK = (kind, dflt) => (kind === 'danger' && warmFloor ? TG_COL.warm : TG_COL[kind] || TG_COL[dflt]);

export function tgInit(M, root = 'assets/') {
  IDX = (M && M.ui && M.ui.ywarn) || null;
  base = root;
  if (!IDX) return false;
  for (const [k, v] of Object.entries(IDX)) {
    const im = new Image();
    im.src = base + 'ywarn/' + v.file;
    pics[k] = im;
  }
  return true;
}
const ok = k => { const im = pics[k]; return !!(im && im.complete && im.naturalWidth); };
export function tgReady() { return !!IDX && ok('frame') && ok('wave') && ok('ring') && (!IDX.beam || ok('beam')); }

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// Per colour array (TG_COL's, or a caller's kept one): its css string and its sprites, so a frame makes no key strings. A fresh
// array each call still works (it misses here and finds its sprite by the string key in cache).
const byCol = new WeakMap();
function colOf(col) {
  let o = byCol.get(col);
  if (!o) byCol.set(col, (o = { css: rgba(col, 1), key: col.join(',') }));
  return o;
}
const css = col => colOf(col).css;
/** A finished sprite: the canvas until its bitmap is made (then the bitmap: a canvas drawn every frame is copied up each time). */
function done(key, c) {
  const e = { c, bm: null };
  if (window.createImageBitmap) createImageBitmap(c).then(b => { e.bm = b; }).catch(() => {});
  cache.set(key, e);
  return e;
}
const src = e => e.bm || e.c;
function tinted(c, col, a = 1) {
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = rgba(col, a);
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}
/** The wave's front over a tile (drawn added): Mob_Gage_Wave in the accent. */
function waveSpr(col) {
  const o = colOf(col);
  if (o.w) return o.w;
  const key = `w|${o.key}`;
  let e = cache.get(key);
  if (e) return (o.w = e);
  const S = TILE * SC, c = mk(S, S);
  c.getContext('2d').drawImage(pics.wave, 0, 0, S, S);
  return (o.w = done(key, tinted(c, col)));
}
/** An edge piece: the middle of Mob_Gage_Emblem's left side (its glowing line), as a strip a tile long, either way. */
function edgeSpr(col, vert, dark) {
  const o = colOf(col), j = (vert ? 1 : 0) + (dark ? 2 : 0), es = o.e || (o.e = []);
  if (es[j]) return es[j];
  const key = `e|${o.key}|${vert ? 1 : 0}|${dark ? 1 : 0}`;
  let e = cache.get(key);
  if (e) return (es[j] = e);
  const f = pics.frame, fw = f.naturalWidth, th = 14, L = TILE * SC, c = vert ? mk(th * SC, L) : mk(L, th * SC), g = c.getContext('2d');
  // (the emblem's left side: x 0..th of the frame's own 128 px, rows from its middle third — the straight part)
  const sx = 0, sy = Math.round(fw * 0.35), sw = Math.round(th * fw / 128), sh = Math.round(fw * 0.3);
  if (vert) g.drawImage(f, sx, sy, sw, sh, 0, 0, th * SC, L);
  else { g.translate(0, th * SC); g.rotate(-Math.PI / 2); g.drawImage(f, sx, sy, sw, sh, 0, 0, th * SC, L); }
  return (es[j] = done(key, tinted(c, dark ? [0, 0, 0] : col, dark ? 0.7 : 1)));
}
/** A round warning's ring (DragonPalace_circle), cropped to the ring and tinted; with its share of the width (r). */
function ringSpr(col) {
  const o = colOf(col);
  if (o.r) return o.r;
  const key = `r|${o.key}`;
  let e = cache.get(key);
  if (e) return (o.r = e);
  const R = IDX.ring, im = pics.ring, w = im.naturalWidth, half = Math.ceil(w * (R.r + R.hw * 3)), c = mk(half * 2, half * 2);
  c.getContext('2d').drawImage(im, w / 2 - half, w / 2 - half, half * 2, half * 2, 0, 0, half * 2, half * 2);
  e = done(key, tinted(c, col));
  e.k = (w * R.r) / half; // (the ring's radius as a share of the sprite's half)
  return (o.r = e);
}
/** A pillar of light (Aurora_Mix's streak), fading up, tinted. */
// (a plain white pillar stands in while Aurora_Mix loads, or in a build without it: kept apart, so the real one is made once it is in)
function beamSpr(col) {
  const o = colOf(col);
  if (o.b) return o.b;
  const im = pics.beam, real = !!(im && im.naturalWidth), key = `${real ? 'b' : 'b0'}|${o.key}`;
  let e = cache.get(key);
  if (e) { if (real) o.b = e; return e; }
  const c = mk(64, 192), g = c.getContext('2d');
  if (real) g.drawImage(im, 0, 0, 64, 192);
  else { g.fillStyle = '#fff'; g.fillRect(16, 0, 32, 192); }
  tinted(c, col);
  g.globalCompositeOperation = 'destination-in';
  const gr = g.createLinearGradient(0, 0, 0, 192);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 192);
  e = done(key, c);
  if (real || !IDX || !IDX.beam) o.b = e; // (no picture coming: the stand-in is the beam)
  return e;
}

/**
 * A set of tiles: each its 연 tile; those whose order (q[2], 0..1) is past the fill k lit, the front of the fill a bright wave in
 * the accent colour (added light). o: { kind ('danger'|'gold'|'poison'), accent: [r,g,b] (the wave), view: [x0,y0,x1,y1] in tiles,
 * uniform (no order: every tile lit by k at once), alpha }.
 */
export function tgTiles(ctx, tiles, k, o = {}) {
  const kind = o.kind || 'danger', C = colK(kind, 'danger'), v = o.view, a0 = ctx.globalAlpha, al = o.alpha ?? 1;
  // 경고 동안은 옅게 (2026-12-06 피드백: 장판이 보스 이펙트를 덮음): one faint flat fill for the whole area (a single path: as cheap
  // as the old squares), stronger only in the last stretch as the blow comes; the fill's front is 연's wave running over the tiles in
  // their order. The edge (tgEdges) carries the shape; the fill never hides what stands on it. (No per-tile sprite: on a phone a
  // sprite a tile over a hundred tiles cost several times the fill.)
  const late = Math.max(0, Math.min(1, (k - 0.72) / 0.28));
  ctx.beginPath();
  let n = 0;
  for (const q of tiles) if (!v || !(q[0] < v[0] || q[0] > v[2] || q[1] < v[1] || q[1] > v[3])) { ctx.rect(q[0] * TILE, q[1] * TILE, TILE, TILE); n++; }
  if (n) {
    // (레이드 감사 2026-12-14: 처음 72%가 알파 0.13이라 바닥과 대비 1.0~1.16, 형태가 선 하나로만 있었다. 0.22에서 0.45까지 고르게 차오르고,
    //  마지막 10%는 두 번 깜박여 '곧 맞는다')
    const kk = Math.max(0, Math.min(1, k)), blink = kk > 0.9 && Math.floor((kk - 0.9) * 40) % 2 === 0 ? 0.14 : 0;
    ctx.globalAlpha = a0 * al * (o.uniform ? 0.2 + 0.08 * kk : 0.22 + 0.23 * kk + blink);
    ctx.fillStyle = css(late > 0 ? C.lit : C.gage);
    ctx.fill();
  }
  if (k > 0 && k < 1 && !o.uniform && n) { // the fill's front: 연's wave, added
    const W = src(waveSpr(o.accent || C.wave)), front = o.front ?? 0.14, op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a0 * al * 0.45;
    for (const q of tiles) { const d = k - (q[2] ?? 0); if (d >= 0 && d <= front && (!v || !(q[0] < v[0] || q[0] > v[2] || q[1] < v[1] || q[1] > v[3]))) ctx.drawImage(W, q[0] * TILE, q[1] * TILE, TILE, TILE); }
    ctx.globalCompositeOperation = op;
  }
  ctx.globalAlpha = a0;
}
/** An area's outline (segments x0,y0,x1,y1 in tiles, as raidmech edges()): 연's edge piece along each; dark: a shadow under it first. */
const runCache = new WeakMap();
/** Outline segments joined into runs (unit segments end to end on one line drawn as one): fewer draws (cached per array). */
function runsOf(e) {
  let r = runCache.get(e);
  if (r) return r;
  const hs = [], vs = [];
  for (let i = 0; i < e.length; i += 4) {
    const x0 = e[i], y0 = e[i + 1], x1 = e[i + 2], y1 = e[i + 3];
    if (y0 === y1) hs.push([y0, Math.min(x0, x1), Math.max(x0, x1)]); else vs.push([x0, Math.min(y0, y1), Math.max(y0, y1)]);
  }
  r = [];
  for (const [list, hor] of [[hs, true], [vs, false]]) {
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let cur = null;
    for (const q of list) {
      if (cur && cur[0] === q[0] && Math.abs(cur[2] - q[1]) < 1e-6) { cur[2] = Math.max(cur[2], q[2]); continue; }
      if (cur) r.push(hor ? cur[1] : cur[0], hor ? cur[0] : cur[1], hor ? cur[2] : cur[0], hor ? cur[0] : cur[2]);
      cur = q.slice();
    }
    if (cur) r.push(hor ? cur[1] : cur[0], hor ? cur[0] : cur[1], hor ? cur[2] : cur[0], hor ? cur[0] : cur[2]);
  }
  runCache.set(e, r);
  return r;
}
export function tgEdges(ctx, e0, o = {}) {
  const e = runsOf(e0);
  // 연's edge piece as a soft glow along the outline, and over it one crisp line (a single path): the edge of what is hit.
  // (dark: a dark line under it first, so it reads on a bright floor or over the bodies)
  const kind = o.kind || 'danger', col = o.col || colK(kind, 'danger').edge, v = o.view, a0 = ctx.globalAlpha, th = o.th || 8, al = o.alpha ?? 1;
  const H = src(edgeSpr(col, false, false)), V = src(edgeSpr(col, true, false));
  ctx.beginPath();
  let n = 0;
  ctx.globalAlpha = a0 * al * 0.8;
  for (let i = 0; i < e.length; i += 4) {
    const x0 = e[i], y0 = e[i + 1], x1 = e[i + 2], y1 = e[i + 3];
    if (v && (Math.max(x0, x1) < v[0] || Math.min(x0, x1) > v[2] + 1 || Math.max(y0, y1) < v[1] || Math.min(y0, y1) > v[3] + 1)) continue;
    if (y0 === y1) ctx.drawImage(H, Math.min(x0, x1) * TILE, y0 * TILE - th / 2, Math.abs(x1 - x0) * TILE, th);
    else ctx.drawImage(V, x0 * TILE - th / 2, Math.min(y0, y1) * TILE, th, Math.abs(y1 - y0) * TILE);
    ctx.moveTo(x0 * TILE, y0 * TILE); ctx.lineTo(x1 * TILE, y1 * TILE);
    n++;
  }
  if (n) {
    ctx.globalAlpha = a0 * al * (o.dark ? 0.6 : 0.45); ctx.strokeStyle = 'rgb(20,4,2)'; ctx.lineWidth = 4.2; ctx.stroke(); // (밑줄: 밝은 바닥에서도)
    ctx.globalAlpha = a0 * al; ctx.strokeStyle = css(col); ctx.lineWidth = th >= 10 ? 2.8 : 2.4; ctx.stroke();
  }
  ctx.globalAlpha = a0;
}
/** A round warning about (x, y), radius R game px: 연's ring, and its fill growing with k (fill: the inside lit as well). */
export function tgRing(ctx, x, y, R, k, o = {}) {
  const kind = o.kind || 'danger', C = colK(kind, 'danger'), a0 = ctx.globalAlpha, al = o.alpha ?? 1;
  const col = o.col || (kind === 'danger' ? C.lit : C.edge), TAU = Math.PI * 2;
  // the inside: a faint flat disc, its filled part (k) a little brighter (path fills: a sprite the ring's size was ten times dearer)
  if (o.fill !== false && !o.top) {
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
    const kk = Math.max(0, Math.min(1, k)), blink = kk > 0.9 && Math.floor((kk - 0.9) * 40) % 2 === 0 ? 0.12 : 0;
    ctx.globalAlpha = a0 * al * (0.18 + 0.1 * kk + blink); ctx.fillStyle = css(C.gage); ctx.fill();
    if (k > 0.02) { ctx.beginPath(); ctx.arc(x, y, R * Math.min(1, k), 0, TAU); ctx.globalAlpha = a0 * al * 0.14; ctx.fill(); }
  }
  // 연's ring (DragonPalace_circle) as the glow on a small one; a big one a soft wide line instead (its band kept a few px)
  if (R <= 72) {
    const e = ringSpr(col), s = R / e.k;
    ctx.globalAlpha = a0 * al * (o.strong ? 0.8 : 0.55) * (o.top ? 0.6 : 1);
    ctx.drawImage(src(e), x - s, y - s, s * 2, s * 2);
  } else {
    ctx.beginPath(); ctx.arc(x, y, R - 2.5, 0, TAU);
    ctx.globalAlpha = a0 * al * (o.strong ? 0.35 : 0.25) * (o.top ? 0.6 : 1); ctx.strokeStyle = css(col); ctx.lineWidth = 5; ctx.stroke();
  }
  // a crisp line at R: the edge of what is hit (a dark line under it)
  const lw = o.strong ? 2.8 : 2.4;
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
  ctx.globalAlpha = a0 * al * 0.55; ctx.strokeStyle = 'rgb(20,4,2)'; ctx.lineWidth = lw + 1.6; ctx.stroke();
  ctx.globalAlpha = a0 * al * 0.95; ctx.strokeStyle = css(col); ctx.lineWidth = lw; ctx.stroke();
  // the closing ring (연's DragonPalace warnings close theirs as the blow comes): a thin line at k
  if (k > 0.05 && k < 1 && o.closing !== false) {
    ctx.globalAlpha = a0 * al * 0.7; ctx.lineWidth = 1.2; ctx.strokeStyle = css(C.wave || col);
    ctx.beginPath(); ctx.arc(x, y, R * k, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = a0;
  return 0;
}
/** A pillar of light standing on (x, y): w wide, H high (a tower), added. */
export function tgBeam(ctx, x, y, w, H, o = {}) {
  const kind = o.kind || 'gold', C = TG_COL[kind] || TG_COL.gold, a0 = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a0 * (o.alpha ?? 0.6);
  ctx.drawImage(src(beamSpr(o.col || C.edge)), x - w, y - H, w * 2, H);
  ctx.globalCompositeOperation = op;
  ctx.globalAlpha = a0;
}
/** The moment tiles strike: only a brief flash of their edge (a: 1 → 0 over ~0.13 s); the 연 hit picture is what shows there.
 *  e: the outline segments (tgEdgesOf / raidmech edges()). */
export function tgFlash(ctx, e, a, o = {}) {
  if (!(a > 0) || !e || !e.length) return;
  tgEdges(ctx, e, { kind: o.kind || 'danger', col: o.col, view: o.view, alpha: a, th: 10 });
}
/** The outline of a set of tiles ([x, y, …]): segments x0,y0,x1,y1 between in and out (call once and keep it). */
export function tgEdgesOf(tiles) {
  const set = new Set(tiles.map(q => q[0] * 65536 + q[1])), has = (x, y) => set.has(x * 65536 + y), e = [];
  for (const [x, y] of tiles) {
    if (!has(x, y - 1)) e.push(x, y, x + 1, y);
    if (!has(x, y + 1)) e.push(x, y + 1, x + 1, y + 1);
    if (!has(x - 1, y)) e.push(x, y, x, y + 1);
    if (!has(x + 1, y)) e.push(x + 1, y, x + 1, y + 1);
  }
  return e;
}
/** The tiles with a fill order (0..1) from their middle out: a mark that has none fills as 연's do, a wave from its heart (keep it). */
export function tgOrder(tiles) {
  if (tiles.length < 2) return tiles.map(q => [q[0], q[1], 0]);
  let cx = 0, cy = 0;
  for (const q of tiles) { cx += q[0]; cy += q[1]; }
  cx /= tiles.length; cy /= tiles.length;
  let m = 0;
  const d = tiles.map(q => { const r = hypot(q[0] - cx, q[1] - cy); m = Math.max(m, r); return r; });
  return tiles.map((q, i) => [q[0], q[1], m ? 0.9 * d[i] / m : 0]);
}
/** The sprites made so far (test). */
export function tgStat() { return { ready: tgReady(), sprites: cache.size }; }
