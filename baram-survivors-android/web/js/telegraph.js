import { hypot } from './util.js'; // 거리: Math.hypot보다 빠름 (util.js)
// ======== 표식 사용법 (가독성 2차 2026-12-19) — 새 기믹은 이것만 부르면 된다 ========
// 원칙: 뜻 하나에 모양 하나 (FF14 표식 말). 색은 둘째 단서. 보이는 칸 = 맞는 칸 (칸 장판은 맞는 칸 그대로 그린다).
// kind 문자열 (TG_KIND): avoid 피하라 | haz 밟지 마라(남는 장판) | safe 안전 지대 | stack 모여라 | spread 흩어져라 | tower 탑 밟기 |
//   knock 밀려남 | pull 당겨짐 | buster 대상 지정 | tether 줄 끊기 | break 파훼 대상 | counter 끊어라 | order 순서 숫자 | brand 낙인 | light 빛
// 그리는 곳 (raidmech.js): 기믹의 draw(ctx)는 두 번 불린다 — 몸 아래(TOP=false: 옅은 바닥만)와 몸 위(TOP=true: 선, 꺾쇠, 패).
//   over(ctx)는 몸 위에서 한 번 (머리 위 패).
// - 칸 장판: raidmech zone(tiles, at, o) 를 m.zones에 넣고 zoneRun → drawZone이 알아서 (곧 맞을 것만 꽉 차게, 늦은 것은 가는 테두리,
//     곧 맞을 피하라엔 ⚠ 패, z.num 순서 패, z.safe 안전 네모, z.lit 빛 원). 직접: tgTiles + tgEdges (tgBatch/tgFlush 사이).
// - 원 표식: tgMark(ctx, kind, x, y, R, k, { top, under, col, alpha, inside, strong, r0, len })
//     몸 아래에선 { under: true }(옅은 원판), 몸 위에선 { top: true }(선과 모양). raidmech ringK(..., { mark: kind })가 둘을 갈라 부른다.
// - 머리 위 패: tgHead(ctx, kind, x, y, { n, col, scale, alpha }) — raidmech iconOver(ctx, body, col, kind)가 몸 머리 위에 띄운다.
// - 줄: tgChain(ctx, x0, y0, x1, y1, { ok })   안전 네모: tgSafeBox(ctx, x0, y0, x1, y1)   남는 장판: tgHatch(ctx, tiles, { view })
// - 시전 막대 꼬리표: 기믹 정의에 cap: '말', capKind: 'kind' (없으면 raidmech CAP 표의 기본값). 2~6자, 할 일만.
// 값싸게: 패와 물들인 그림은 한 번 만든 비트맵, 바닥 표식은 경로 몇 개. 프레임마다 새 배열(색)을 만들지 말고 상수로 둘 것.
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
  // (가독성 2026-12-19: 노랑 주황이던 것은 금빛 안전 칸과 같아 보였다 — 붉은 바닥 위에서도 튀고 금빛과 갈리는 선홍)
  warm: { back: [60, 6, 24, 0.32], gage: [255, 60, 120, 0.6], lit: [255, 110, 150, 0.95], edge: [255, 105, 150], wave: [255, 160, 190] },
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
  // 경고 동안은 옅게 (2026-12-06 피드백: 장판이 보스 이펙트를 덮음): one faint flat fill for the whole area, its front 연's wave
  // running over the tiles in their order; the edge (tgEdges) carries the shape.
  // (레이드 가독성 2026-12-19, 사용자 "장판들로 인해 보스가 너무 안 보이고 정신사납다": 다른 게임의 장판처럼 또렷한 테두리 + 옅은 바닥.
  //  바닥은 0.12에서 맞는 순간 0.34까지 고르게 차오르고 깜박임은 없앴다(마지막 10% 두 번 깜박임이 장판 수만큼 겹쳐 번쩍였다).
  //  tgBatch 사이에서는 칠하지 않고 모아 두었다가 tgFlush가 같은 색끼리 한 번에 칠한다: 장판 여럿이 겹친 칸도 가장 진한 하나만큼만)
  const kk = Math.max(0, Math.min(1, k)), late = kk > 0.72;
  const fa = a0 * al * (o.uniform ? 0.16 + 0.06 * kk : 0.12 + 0.22 * kk);
  if (BATCH) {
    let g = BATCH.g.get(C);
    if (!g) BATCH.g.set(C, (g = new Map()));
    for (const q of tiles) if (!v || !(q[0] < v[0] || q[0] > v[2] || q[1] < v[1] || q[1] > v[3])) {
      const key = (q[0] + 32768) * 65536 + (q[1] + 32768), cur = g.get(key), val = fa + (late ? 4 : 0); // (4 + a: 차오른 막바지 칸은 밝은 색)
      if (cur === undefined || val > cur) g.set(key, val);
    }
  } else {
    ctx.beginPath();
    let n = 0;
    for (const q of tiles) if (!v || !(q[0] < v[0] || q[0] > v[2] || q[1] < v[1] || q[1] > v[3])) { ctx.rect(q[0] * TILE, q[1] * TILE, TILE, TILE); n++; }
    if (n) { ctx.globalAlpha = fa; ctx.fillStyle = css(late ? C.lit : C.gage); ctx.fill(); }
  }
  if (kk > 0 && kk < 1 && !o.uniform) { // the fill's front: 연's wave, added
    const W = src(waveSpr(o.accent || C.wave)), front = o.front ?? 0.14, op = ctx.globalCompositeOperation;
    if (BATCH) { BATCH.w.push(W, a0 * al * 0.4, tiles, kk, front, v); }
    else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a0 * al * 0.4;
      waveRun(ctx, W, tiles, kk, front, v);
      ctx.globalCompositeOperation = op;
    }
  }
  ctx.globalAlpha = a0;
}
function waveRun(ctx, W, tiles, k, front, v) {
  for (const q of tiles) { const d = k - (q[2] ?? 0); if (d >= 0 && d <= front && (!v || !(q[0] < v[0] || q[0] > v[2] || q[1] < v[1] || q[1] > v[3]))) ctx.drawImage(W, q[0] * TILE, q[1] * TILE, TILE, TILE); }
}
// 한 장면의 장판 묶음 (tgBatch → 그리기 → tgFlush): 바닥 채움은 색(경고 종류)마다 칸별로 가장 진한 값만 남겨 알파 단계별 path 하나씩,
// 그다음 물결, 그다음 테두리 (테두리가 늘 채움 위). 겹친 장판 셋이 0.34 × 3 ≈ 0.7로 불투명해지던 것이 0.34에서 멈춘다.
let BATCH = null;
const AQ = 0.03; // (알파를 이만큼 단위로 묶어 path 수를 줄임)
export function tgBatch() { BATCH = BATCH || { g: new Map(), w: [], e: [] }; }
export function tgFlush(ctx) {
  const B = BATCH;
  if (!B) return;
  BATCH = null;
  const a0 = ctx.globalAlpha;
  for (const [C, g] of B.g) {
    const buckets = new Map();
    for (const [key, val] of g) {
      const lit = val >= 4, a = Math.min(0.34, lit ? val - 4 : val), bk = (lit ? 1000 : 0) + Math.round(a / AQ);
      let l = buckets.get(bk);
      if (!l) buckets.set(bk, (l = []));
      l.push(key);
    }
    for (const [bk, l] of buckets) {
      ctx.beginPath();
      for (const key of l) { const x = Math.floor(key / 65536) - 32768, y = (key % 65536) - 32768; ctx.rect(x * TILE, y * TILE, TILE, TILE); }
      ctx.globalAlpha = (bk % 1000) * AQ;
      ctx.fillStyle = css(bk >= 1000 ? C.lit : C.gage);
      ctx.fill();
    }
  }
  if (B.w.length) {
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < B.w.length; i += 6) { ctx.globalAlpha = B.w[i + 1]; waveRun(ctx, B.w[i], B.w[i + 2], B.w[i + 3], B.w[i + 4], B.w[i + 5]); }
    ctx.globalCompositeOperation = op;
  }
  ctx.globalAlpha = a0;
  for (let i = 0; i < B.e.length; i += 3) { const ga = ctx.globalAlpha; ctx.globalAlpha = B.e[i + 2]; edgesNow(ctx, B.e[i], B.e[i + 1]); ctx.globalAlpha = ga; }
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
  if (BATCH) { BATCH.e.push(e0, o, ctx.globalAlpha); return; }
  edgesNow(ctx, e0, o);
}
function edgesNow(ctx, e0, o) {
  const e = runsOf(e0);
  // 연's edge piece as a soft glow along the outline, and over it one crisp line (a single path): the edge of what is hit.
  // (dark: a dark line under it first, so it reads on a bright floor or over the bodies)
  const kind = o.kind || 'danger', col = o.col || colK(kind, 'danger').edge, v = o.view, a0 = ctx.globalAlpha, th = (o.th || 8) * 0.75, al = o.alpha ?? 1;
  const H = src(edgeSpr(col, false, false)), V = src(edgeSpr(col, true, false));
  ctx.beginPath();
  let n = 0;
  ctx.globalAlpha = a0 * al * 0.55; // (가독성 2026-12-19: 빛 띠는 옅고 좁게, 선 하나가 모양을 말한다)
  for (let i = 0; i < e.length; i += 4) {
    const x0 = e[i], y0 = e[i + 1], x1 = e[i + 2], y1 = e[i + 3];
    if (v && (Math.max(x0, x1) < v[0] || Math.min(x0, x1) > v[2] + 1 || Math.max(y0, y1) < v[1] || Math.min(y0, y1) > v[3] + 1)) continue;
    if (y0 === y1) ctx.drawImage(H, Math.min(x0, x1) * TILE, y0 * TILE - th / 2, Math.abs(x1 - x0) * TILE, th);
    else ctx.drawImage(V, x0 * TILE - th / 2, Math.min(y0, y1) * TILE, th, Math.abs(y1 - y0) * TILE);
    ctx.moveTo(x0 * TILE, y0 * TILE); ctx.lineTo(x1 * TILE, y1 * TILE);
    n++;
  }
  if (n) {
    ctx.globalAlpha = a0 * al * (o.dark ? 0.6 : 0.45); ctx.strokeStyle = 'rgb(20,4,2)'; ctx.lineWidth = 3.6; ctx.stroke(); // (밑줄: 밝은 바닥에서도)
    ctx.globalAlpha = a0 * al; ctx.strokeStyle = css(col); ctx.lineWidth = th >= 7.5 ? 2.4 : 2; ctx.stroke();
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
    const kk = Math.max(0, Math.min(1, k)); // (가독성 2026-12-19: 깜박임 없이 차오름만)
    ctx.globalAlpha = a0 * al * (0.12 + 0.12 * kk); ctx.fillStyle = css(C.gage); ctx.fill();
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

// ================================================================ 표식 어휘 (가독성 2차 2026-12-19)
// 사용자 "장판 구분이 색으로 되어있어서 이게 뭔지도 모르겠고 난잡해 보여": FF14의 표식 말(모여라 = 안으로 모이는 화살,
// 흩어져라 = 사람마다 원과 밖으로 뻗는 화살, 탱버 = 머리 위 아래 꺾쇠, 탑 = 선 원과 필요한 사람 수, 넉백 = 근원에서 뻗는 화살,
// 리밋컷 = 머리 위 숫자)을 따라, 뜻 하나에 모양 하나. 색은 거들 뿐이다. 그림은 모두 단순한 도형(원, 꺾쇠, 화살)을 캔버스로
// 한 번 그려 비트맵으로 두고 매 프레임 drawImage 한 번 (머리 표식), 바닥 표식은 경로 몇 개.
// TG_KIND의 키가 곧 kind 문자열이다 (파일 맨 위 설명 참고).
export const TG_KIND = {
  avoid: { cap: '피하라', col: [255, 110, 60] }, // 맞는 칸: 옅은 바닥 + 또렷한 테두리, 곧 맞을 것엔 ⚠ 삼각
  haz: { cap: '밟지 마라', col: [255, 110, 60] }, // 남는 장판(웅덩이, 허공): 빗금
  safe: { cap: '안전 지대', col: [255, 240, 170] }, // 꺾쇠 네 귀 + ✓
  stack: { cap: '모여라', col: [255, 214, 90] }, // 겹 원 + 안으로 모이는 꺾쇠 넷, 머리 위 같은 꺾쇠
  spread: { cap: '흩어져라', col: [205, 130, 255] }, // 끊긴 원 + 밖으로 뻗는 화살, 머리 위 X로 뻗는 화살
  tower: { cap: '탑 밟기', col: [255, 214, 90] }, // 원 + 빛기둥 + 칸 수 점(●○)
  knock: { cap: '밀려남', col: [255, 150, 70] }, // 근원에서 밖으로 흐르는 꺾쇠 줄
  pull: { cap: '당겨짐', col: [255, 150, 70] }, // 근원으로 흐르는 꺾쇠 줄
  buster: { cap: '대상 지정', col: [255, 70, 50] }, // 굵은 원 + 안쪽 눈금, 머리 위 아래 꺾쇠 셋
  tether: { cap: '줄 끊기', col: [255, 96, 140] }, // 사슬 줄, 머리 위 사슬 고리
  break: { cap: '파훼 대상', col: [255, 236, 160] }, // 조준 꺾쇠(돌아감), 머리 위 조준경
  counter: { cap: '끊어라', col: [110, 190, 255] }, // 푸른 원 + 조준 꺾쇠, 머리 위 번개
  order: { cap: '순서', col: [255, 226, 190] }, // 숫자 패
  brand: { cap: '낙인', col: [255, 110, 60] },
  light: { cap: '빛에 모여라', col: [255, 232, 150] },
};
const kcol = (kind, o) => (o && o.col) || (TG_KIND[kind] || TG_KIND.avoid).col;
const badgeCache = new Map();
const BADGE = 19; // (머리 표식 반지름, 게임 px)
/** 머리 위 표식 하나 (kind, 그 색, 숫자): 한 번 그려 둔 비트맵. */
function badgeSpr(kind, col, n) {
  const co = colOf(col), bm = co.h || (co.h = new Map()), hk = n === undefined ? kind : kind + n;
  let e = bm.get(hk);
  if (e) return e;
  const key = `${kind}|${co.key}|${n ?? ''}`;
  e = badgeCache.get(key);
  if (e) { bm.set(hk, e); return e; }
  const R = BADGE * SC, P = 4, c = mk(R * 2 + P * 2, R * 2 + P * 2), g = c.getContext('2d'), cx = R + P, cy = R + P, u = R; // (u: 1 = 반지름)
  const C = rgba(col, 1);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // 바탕: 어두운 패 + 색 테두리 (경고는 세모 패)
  g.beginPath();
  if (kind === 'avoid') { g.moveTo(cx, cy - u * 0.98); g.lineTo(cx + u * 0.98, cy + u * 0.78); g.lineTo(cx - u * 0.98, cy + u * 0.78); g.closePath(); }
  else g.arc(cx, cy, u * 0.94, 0, Math.PI * 2);
  g.fillStyle = 'rgba(12,8,6,0.82)'; g.fill();
  g.lineWidth = u * 0.13; g.strokeStyle = C; g.stroke();
  const L = (pts, close) => { g.beginPath(); g.moveTo(cx + pts[0] * u, cy + pts[1] * u); for (let i = 2; i < pts.length; i += 2) g.lineTo(cx + pts[i] * u, cy + pts[i + 1] * u); if (close) g.closePath(); };
  const chev = (x, y, a, s) => { const ca = Math.cos(a), sa = Math.sin(a), w = s * 0.85; L([x - ca * s - sa * w, y - sa * s + ca * w, x, y, x - ca * s + sa * w, y - sa * s - ca * w]); g.stroke(); }; // (a 쪽을 가리키는 꺾쇠)
  g.strokeStyle = C; g.fillStyle = C; g.lineWidth = u * 0.16;
  if (kind === 'stack') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; chev(Math.cos(a) * 0.36, Math.sin(a) * 0.36, a + Math.PI, 0.24); } g.beginPath(); g.arc(cx, cy, u * 0.1, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'spread') { g.beginPath(); g.arc(cx, cy, u * 0.12, 0, Math.PI * 2); g.fill(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3, ca = Math.cos(a), sa = Math.sin(a); L([ca * 0.2, sa * 0.2, ca * 0.66, sa * 0.66]); g.stroke(); chev(ca * 0.68, sa * 0.68, a, 0.24); } } // (FF14 플레어처럼 밖으로 뻗는 화살 셋)
  else if (kind === 'buster') { for (let i = 0; i < 3; i++) chev(0, -0.22 + i * 0.3, Math.PI / 2, 0.32); }
  else if (kind === 'tether') { g.save(); g.translate(cx, cy); g.rotate(-Math.PI / 4); for (const d of [-0.22, 0.22]) { g.beginPath(); const w = u * 0.5, h = u * 0.28, x = d * u - w / 2, y = -h / 2, r = h / 2; g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.stroke(); } g.restore(); }
  else if (kind === 'break') { g.beginPath(); g.arc(cx, cy, u * 0.42, 0, Math.PI * 2); g.lineWidth = u * 0.12; g.stroke(); g.lineWidth = u * 0.15; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; L([Math.cos(a) * 0.2, Math.sin(a) * 0.2, Math.cos(a) * 0.72, Math.sin(a) * 0.72]); g.stroke(); } }
  else if (kind === 'counter') { L([0.12, -0.7, -0.34, 0.08, -0.02, 0.08, -0.14, 0.7, 0.34, -0.1, 0.02, -0.1], true); g.fill(); }
  else if (kind === 'safe') { g.lineWidth = u * 0.2; L([-0.4, 0.02, -0.1, 0.34, 0.42, -0.3]); g.stroke(); }
  else if (kind === 'avoid') { g.lineWidth = u * 0.18; L([0, -0.38, 0, 0.18]); g.stroke(); g.beginPath(); g.arc(cx, cy + u * 0.44, u * 0.1, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'order') { g.font = `bold ${Math.round(u * 1.15)}px G11, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = u * 0.18; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.strokeText(String(n), cx, cy + u * 0.06); g.fillText(String(n), cx, cy + u * 0.06); }
  e = done(key, c);
  bm.set(hk, e);
  return e;
}
/** 머리 위(또는 바닥 위 한 점) 표식: kind의 모양 패를 (x, y) 가운데에. o: { col, n (order의 숫자, '?'도), scale, alpha }. */
export function tgHead(ctx, kind, x, y, o = {}) {
  const e = badgeSpr(kind, kcol(kind, o), o.n), s = (o.scale || 1) * (BADGE + 4 / SC), a0 = ctx.globalAlpha;
  if (o.alpha !== undefined) ctx.globalAlpha = a0 * o.alpha;
  ctx.drawImage(src(e), x - s, y - s, s * 2, s * 2);
  ctx.globalAlpha = a0;
}
/** 바닥 표식: (x, y) 둘레 R px의 원과 그 뜻의 모양. k: 0..1 다가옴. kind: stack | spread | buster | tower | counter | break | knock | pull | safe.
 *  o: { col, alpha, len (knock/pull: 화살 줄의 길이 px), r0 (knock/pull: 시작 반지름 px), n, need (tower: 든 사람/필요), top (몸 위 다시 긋기: 선만) } */
export function tgMark(ctx, kind, x, y, R, k, o = {}) {
  const col = kcol(kind, o), C = css(col), a0 = ctx.globalAlpha, al = a0 * (o.alpha ?? 1), TAU = Math.PI * 2, t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const disc = a => { if (o.top) return; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.globalAlpha = al * a; ctx.fillStyle = C; ctx.fill(); };
  const chevs = (list, s, w) => { // [cx, cy, angle]...: 꺾쇠들을 한 경로로
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 3) { const px = list[i], py = list[i + 1], a = list[i + 2], ca = Math.cos(a), sa = Math.sin(a); const b = s * 1.1, w = s * 0.62; ctx.moveTo(px - ca * b - sa * w, py - sa * b + ca * w); ctx.lineTo(px, py); ctx.lineTo(px - ca * b + sa * w, py - sa * b - ca * w); } // (뾰족한 화살촉: 네모 귀처럼 보이지 않게)
    ctx.globalAlpha = al * 0.6; ctx.strokeStyle = 'rgb(16,6,4)'; ctx.lineWidth = w + 2; ctx.stroke();
    ctx.globalAlpha = al; ctx.strokeStyle = C; ctx.lineWidth = w; ctx.stroke();
  };
  const kk = Math.max(0, Math.min(1, k));
  if (o.under) { // (몸 아래: 옅은 원판만. 선과 모양은 몸 위에서 o.top으로)
    const fa = kind === 'tower' ? (o.inside ? 0.22 : 0.1) : kind === 'counter' || kind === 'break' || kind === 'knock' || kind === 'pull' || kind === 'safe' ? 0 : 0.08 + 0.14 * kk;
    if (fa) { ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.globalAlpha = al * fa; ctx.fillStyle = C; ctx.fill(); }
    ctx.globalAlpha = a0;
    return;
  }
  // (값싸게: 원과 눈금은 kind, 크기, 색마다 한 번 그린 비트맵 — 끊긴 원 stroke가 폰 CPU 그리기에서 비쌌다. 움직이는 꺾쇠만 매번)
  const bake = () => { const e = ringBake(kind, R, col, !!o.strong); ctx.globalAlpha = al; ctx.drawImage(src(e), x - e.h, y - e.h, e.h * 2, e.h * 2); };
  if (kind === 'stack') {
    disc(0.1 + 0.1 * kk);
    bake();
    const l = [], ph = (t * 0.9) % 1;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, r = R + 18 - ph * 12; l.push(x + Math.cos(a) * r, y + Math.sin(a) * r, a + Math.PI); }
    chevs(l, 10, 3.2);
  } else if (kind === 'spread') {
    disc(0.08 + 0.12 * kk);
    bake();
    const l = [], ph = (t * 0.9) % 1;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, r = R + 8 + ph * 10; l.push(x + Math.cos(a) * r, y + Math.sin(a) * r, a); }
    chevs(l, 8, 2.6);
  } else if (kind === 'buster') {
    disc(0.1 + 0.14 * kk);
    bake();
  } else if (kind === 'tower') {
    disc(o.inside ? 0.22 : 0.1);
    bake();
  } else if (kind === 'counter' || kind === 'break') {
    if (kind === 'counter') { disc(0.06); bake(); }
    // 조준 꺾쇠 넷 (돌아간다)
    const rot = t * (kind === 'break' ? 0.8 : 1.6);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = rot + i * Math.PI / 2, a1 = a - 0.32, a2 = a + 0.32, r = R + 4; ctx.moveTo(x + Math.cos(a1) * r, y + Math.sin(a1) * r); ctx.arc(x, y, r, a1, a2); }
    ctx.globalAlpha = al * 0.6; ctx.strokeStyle = 'rgb(16,6,4)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.globalAlpha = al; ctx.strokeStyle = C; ctx.lineWidth = 3.4; ctx.stroke();
  } else if (kind === 'knock' || kind === 'pull') {
    // 근원에서 8줄: 꺾쇠 둘씩, 흐름 방향(밀려남 밖, 당겨짐 안)으로 흘러간다
    const r0 = o.r0 || R, len = o.len || 120, out = kind === 'knock', ph = (t * 1.2) % 1, l = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j < 2; j++) { const f = ((j + (out ? ph : 1 - ph)) / 2), r = r0 + f * len; l.push(x + ca * r, y + sa * r * 0.8, out ? Math.atan2(sa * 0.8, ca) : Math.atan2(-sa * 0.8, -ca)); }
    }
    chevs(l, 9, 3);
  } else if (kind === 'safe') {
    bake();
  }
  ctx.globalAlpha = a0;
}
const RB = 1.5; // (구운 원의 배율: 폰 Z 2~3에서 흐리지 않게, 메모리는 적게)
/** tgMark의 멈춰 있는 선(원, 겹 원, 끊긴 원, 눈금)을 한 번 그린 비트맵. e.h: 그릴 때의 반 너비(게임 px). */
function ringBake(kind, R, col, strong) {
  const co = colOf(col), mm = co.m || (co.m = new Map()), Rr = Math.round(R), hk = kind + Rr + (strong ? 's' : '');
  let e = mm.get(hk);
  if (e) return e;
  const key = `m|${hk}|${co.key}`;
  e = cache.get(key);
  if (e) { mm.set(hk, e); return e; }
  const h = Rr + 6, c = mk(h * 2 * RB, h * 2 * RB), g = c.getContext('2d'), C = css(col), TAU = Math.PI * 2;
  g.scale(RB, RB); g.lineCap = 'round'; g.lineJoin = 'round';
  const x = h, y = h;
  const ring = (r, w, dash) => {
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.globalAlpha = 0.55; g.strokeStyle = 'rgb(16,6,4)'; g.lineWidth = w + 1.8; if (dash) g.setLineDash(dash); g.stroke();
    g.globalAlpha = 0.95; g.strokeStyle = C; g.lineWidth = w; g.stroke(); if (dash) g.setLineDash([]);
  };
  if (kind === 'stack') { ring(Rr, 2.6); ring(Rr - 6, 1.2); }
  else if (kind === 'spread') ring(Rr, 2.4, [10, 6]);
  else if (kind === 'buster') {
    ring(Rr, 3.4);
    g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.moveTo(x + Math.cos(a) * Rr, y + Math.sin(a) * Rr); g.lineTo(x + Math.cos(a) * (Rr - 8), y + Math.sin(a) * (Rr - 8)); }
    g.globalAlpha = 0.9; g.strokeStyle = C; g.lineWidth = 2; g.stroke();
  } else if (kind === 'tower') { ring(Rr, 2.6); ring(Rr * 0.55, 1.4, [4, 5]); }
  else if (kind === 'counter') ring(Rr, strong ? 3.2 : 2);
  else ring(Rr, 2.4);
  e = done(key, c);
  e.h = h;
  mm.set(hk, e);
  return e;
}
/** 안전 지대 네모 (x0, y0)–(x1, y1) px: 네 귀의 꺾쇠 (안쪽을 감싸 쥔다). */
export function tgSafeBox(ctx, x0, y0, x1, y1, o = {}) {
  const C = css(kcol('safe', o)), a0 = ctx.globalAlpha, s = Math.min(18, (x1 - x0) / 3);
  ctx.beginPath();
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(x + dx * s, y + dy * 3); ctx.lineTo(x + dx * 3, y + dy * 3); ctx.lineTo(x + dx * 3, y + dy * s); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = a0 * 0.6; ctx.strokeStyle = 'rgb(16,6,4)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.globalAlpha = a0 * (o.alpha ?? 1); ctx.strokeStyle = C; ctx.lineWidth = 4; ctx.stroke();
  ctx.globalAlpha = a0;
}
/** 줄 연결 (x0, y0)–(x1, y1): 사슬 고리처럼 끊긴 굵은 선이 흐른다. o: { col, ok (끊기는 중: 금빛, 가늘게), alpha } */
export function tgChain(ctx, x0, y0, x1, y1, o = {}) {
  const C = css(o.ok ? TG_KIND.stack.col : kcol('tether', o)), a0 = ctx.globalAlpha, t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.lineCap = 'round';
  ctx.globalAlpha = a0 * 0.6; ctx.strokeStyle = 'rgb(16,6,4)'; ctx.lineWidth = o.ok ? 4 : 7; ctx.stroke();
  ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 40;
  ctx.globalAlpha = a0 * (o.alpha ?? 1); ctx.strokeStyle = C; ctx.lineWidth = o.ok ? 2 : 4; ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.globalAlpha = a0;
}
/** 남는 장판의 빗금 (한 번 만든 무늬): tgTiles의 o.hatch. */
let hatchPat = null, hatchFor = null;
function hatchOf(ctx, col) {
  if (hatchPat && hatchFor === col) return hatchPat;
  const n = 16, c = mk(n, n), g = c.getContext('2d');
  g.strokeStyle = rgba(col, 1); g.lineWidth = 3;
  g.beginPath(); g.moveTo(-4, n + 4); g.lineTo(n + 4, -4); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(n - 4, n + 4); g.lineTo(n + 4, n - 4); g.stroke();
  hatchPat = ctx.createPattern(c, 'repeat'); hatchFor = col;
  return hatchPat;
}
/** 남는 장판(웅덩이, 허공): 옅은 바닥 위 빗금. 묶음(tgBatch)과 상관없이 바로 그린다. */
export function tgHatch(ctx, tiles, o = {}) {
  const v = o.view, C = colK(o.kind || 'danger', 'danger'), a0 = ctx.globalAlpha;
  ctx.beginPath();
  let n = 0;
  for (const q of tiles) if (!v || !(q[0] < v[0] || q[0] > v[2] || q[1] < v[1] || q[1] > v[3])) { ctx.rect(q[0] * TILE, q[1] * TILE, TILE, TILE); n++; }
  if (!n) return;
  ctx.globalAlpha = a0 * 0.14 * (o.alpha ?? 1); ctx.fillStyle = css(C.gage); ctx.fill();
  ctx.globalAlpha = a0 * 0.42 * (o.alpha ?? 1); ctx.fillStyle = hatchOf(ctx, C.edge); ctx.fill();
  ctx.globalAlpha = a0;
}
