// 지붕 앞그림 (2026-12-19, 사용자 "모든 컨텐츠던 간에 캐릭터가 대문?을 이동하면 항상 지붕위로 올라가지네"): 마을·전장·레이드의 땅은 한 장의
// 그림이라 대문·성문·누각의 지붕도 땅과 함께 맨 밑에 깔리고, 그 아래를 지나는 몸은 늘 지붕 위에 그려졌다.
// tools/over_roofs.py가 연의 맵 칸(위 칸 층)에서 그 구조물의 픽셀만 골라 마스크로 남긴다(overroof_data.js). 여기서는 이미 불러 둔
// 땅 그림의 그 자리를 마스크로 오려 캔버스 하나(구조물 하나에 한 번)로 두고, 몸들 사이에 발치(foot) 순서로 한 번 더 그린다: 발이
// 그 줄보다 위(북쪽)인 몸은 지붕 아래로 가려지고, 앞에 선 몸은 그대로 위에 선다. 새 그림은 없다(땅과 같은 픽셀).
// 한 프레임의 일: 화면 안의 구조물 몇 개, 그 상자에 닿는 몸이 있을 때만 그림 한 장씩.

import { OVER_ROOFS } from './overroof_data.js';

// 몸 하나가 덮는 곳 (발치 기준): tools/over_roofs.py의 HW, H와 같게
const HW = 26, H = 100;
const PRE = 160, CELL_SH = 9; // (화면 밖 이만큼까지 미리 그려 둘 조각)
let curKey = null, cur = null;

/** 맵 하나의 조각들: 마스크(deflate)를 풀어 각 조각에 제 줄들을 나눠 준다. 푸는 동안은 빈 목록. */
function list(key) {
  if (key === curKey) return cur;
  curKey = key;
  cur = []; // (다른 맵의 캔버스는 놓아 준다)
  const e = OVER_ROOFS[key];
  if (!e || typeof DecompressionStream === 'undefined') return cur;
  const want = key, bin = Uint8Array.from(atob(e), ch => ch.charCodeAt(0));
  new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(buf => {
    if (curKey !== want) return;
    // (조각 수 u32, 조각마다 x y w h foot u16, 그다음 마스크들: tools/over_roofs.py)
    const dv = new DataView(buf), n = dv.getUint32(0, true), bits = new Uint8Array(buf), out = [];
    let at = 4 + n * 10;
    for (let i = 0; i < n; i++) {
      const o = 4 + i * 10, x = dv.getUint16(o, true), y = dv.getUint16(o + 2, true), w = dv.getUint16(o + 4, true), h = dv.getUint16(o + 6, true);
      const foot = dv.getUint16(o + 8, true), len = Math.ceil(w / 8) * h;
      out.push({ x, y, w, h, foot, bits: bits.subarray(at, at + len), c: null, wait: 0, used: 0 });
      at += len;
    }
    // (칸 512 px의 격자: 한 프레임에 화면 곁 칸의 조각만 본다)
    const grid = new Map();
    for (const o of out)
      for (let gy = o.y >> CELL_SH; gy <= (o.y + o.h - 1) >> CELL_SH; gy++)
        for (let gx = o.x >> CELL_SH; gx <= (o.x + o.w - 1) >> CELL_SH; gx++) {
          const k = gy * 4096 + gx;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(o);
        }
    out.grid = grid;
    cur = out;
  }, () => {});
  return cur;
}

/** 조각의 그림: paint(g, x, y, w, h)가 그 세계 칸의 땅을 g에 그리고(불러 오는 중이면 false), 마스크 밖은 비운다. */
function build(s, paint, dim) {
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.setTransform(1, 0, 0, 1, -s.x, -s.y);
  if (paint(g, s.x, s.y, s.w, s.h) === false) return null;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (dim) { g.fillStyle = dim; g.fillRect(0, 0, s.w, s.h); } // (땅 위에 덮던 어둡게를 그대로)
  // (마스크는 따로 한 장에 써서 destination-in으로: 땅 그림을 다시 읽어 오지 않는다)
  const m = document.createElement('canvas');
  m.width = s.w;
  m.height = s.h;
  const mg = m.getContext('2d'), id = mg.createImageData(s.w, s.h), d = new Uint32Array(id.data.buffer), rb = Math.ceil(s.w / 8);
  for (let y = 0, i = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++, i++)
      if (s.bits[y * rb + (x >> 3)] & (128 >> (x & 7))) d[i] = 0xffffffff;
  mg.putImageData(id, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(m, 0, 0);
  return c;
}

const WHOLE = [{ ox: 0, oy: 0, sx0: -1e9, sx1: 1e9, sy0: -1e9, sy1: 1e9, fx: false }];
let feet = new Float32Array(1024), sweptAt = 0, stamp = 0;

/**
 * 화면 안의 구조물 중 그 뒤(발이 foot보다 위)에 선 몸이 상자에 닿는 것을 몸 목록에 넣는다: { y: 세계의 foot, x, over, ...자리 }.
 * at(b) → [x, y] 몸의 발치 (없으면 건너뜀). paint(g, x, y, w, h): 연 맵(원본) 좌표의 땅을 g에. dim: 땅에 덮던 색(없으면 null).
 * views: 원본의 어느 칸이 세계의 어디에 놓였나 (넓은 사냥터가 비춰 이어 붙인 맵): [{ ox, oy, sx0, sx1, sy0, sy1, fx }] — 원본
 * [sx0, sx1) × [sy0, sy1)이 세계 (ox, oy)부터, fx면 좌우로 비춰. 위아래로 비춘 반쪽은 지붕이 거꾸로라 넣지 않는다.
 */
export function overAdd(key, bodies, camX, camY, VW, VH, at, paint, dim = null, views = WHOLE) {
  const L = list(key);
  if (!L.length) return;
  const now = performance.now();
  let n = 0;
  if (feet.length < bodies.length * 2) feet = new Float32Array(bodies.length * 4);
  for (const b of bodies) { const p = at(b); if (p) { feet[n++] = p[0]; feet[n++] = p[1]; } }
  F.n = n; F.built = false; F.now = now; F.paint = paint; F.dim = dim; F.bodies = bodies;
  F.x0 = camX; F.y0 = camY; F.x1 = camX + VW; F.y1 = camY + VH;
  for (const v of views) {
    // (화면 + PRE가 원본의 어느 칸인가: 그 격자 칸의 조각만)
    const sx0 = v.sx0 > -1e9 ? v.sx0 : 0, sy0 = v.sy0 > -1e9 ? v.sy0 : 0, lx = camX - PRE - v.ox, rx = camX + VW + PRE - v.ox;
    const ax = v.fx ? v.sx1 - rx : sx0 + lx, bx = v.fx ? v.sx1 - lx : sx0 + rx;
    const ay = sy0 + camY - PRE - v.oy, by = sy0 + camY + VH + PRE - v.oy;
    stamp++;
    for (let gy = Math.max(0, ay >> CELL_SH); gy <= by >> CELL_SH; gy++)
      for (let gx = Math.max(0, ax >> CELL_SH); gx <= bx >> CELL_SH; gx++) {
        const cell = L.grid.get(gy * 4096 + gx);
        if (cell) for (const s of cell) if (s.stamp !== stamp) { s.stamp = stamp; place(s, v); }
      }
  }
  // (몇 초 안 쓴 조각의 그림은 놓아 준다: 큰 성을 돌아다니며 쌓이지 않게)
  if (now - sweptAt > 2000) {
    sweptAt = now;
    for (const s of L) if (s.c && now - s.used > 6000) s.c = null;
  }
}
// overAdd의 이번 프레임 (place가 읽는다)
const F = { n: 0, built: false, now: 0, paint: null, dim: null, bodies: null, x0: 0, y0: 0, x1: 0, y1: 0 };
/** 조각 s를 반쪽 v의 세계 자리에: 화면 곁이면 미리 그려 두고, 화면 안에서 그 뒤에 선 몸이 닿으면 몸 목록에. */
function place(s, v) {
  const c0 = Math.max(s.x, v.sx0), c1 = Math.min(s.x + s.w, v.sx1), r0 = Math.max(s.y, v.sy0), r1 = Math.min(s.y + s.h, v.sy1);
  if (c1 <= c0 || r1 <= r0) return;
  const wx = v.fx ? v.ox + v.sx1 - c1 : v.ox + c0 - (v.sx0 > -1e9 ? v.sx0 : 0), wy = v.oy + r0 - (v.sy0 > -1e9 ? v.sy0 : 0);
  const ww = c1 - c0, wh = r1 - r0, foot = wy + (s.foot - r0);
  if (wx > F.x1 + PRE || wx + ww < F.x0 - PRE || wy > F.y1 + PRE || wy + wh < F.y0 - PRE) return;
  s.used = F.now;
  // (화면 곁에 들어온 조각은 미리 그려 둔다, 한 프레임에 하나: 몸이 닿은 그 프레임에 여럿을 한꺼번에 만들지 않게)
  const stale = !s.c || s.dim !== F.dim;
  if (stale && s.wait > 0) s.wait--; // (땅 조각이 아직이면 열 프레임 뒤에 다시)
  else if (stale && !F.built) { F.built = true; make(s); }
  if (wx > F.x1 || wx + ww < F.x0 || wy > F.y1 || wy + wh < F.y0) return;
  let hit = false;
  for (let i = 0; i < F.n; i += 2) {
    const fx = feet[i], fy = feet[i + 1];
    if (fy < foot && fy > wy && fy - H < wy + wh && fx + HW > wx && fx - HW < wx + ww) { hit = true; break; }
  }
  if (!hit) return;
  if ((!s.c || s.dim !== F.dim) && (s.wait > 0 || !make(s))) return; // (닿았는데 아직이면 지금 만든다)
  F.bodies.push({ y: foot, x: wx + ww / 2, over: s, wx, wy, ww, wh, c0, r0, fx: v.fx });
}
function make(s) {
  s.c = build(s, F.paint, F.dim);
  s.dim = F.dim;
  if (!s.c) s.wait = 10;
  return !!s.c;
}

/** 몸 목록의 구조물 하나를 그린다. */
export function overDraw(ctx, b) {
  const s = b.over;
  if (!s.c) return;
  if (!b.fx) { ctx.drawImage(s.c, b.c0 - s.x, b.r0 - s.y, b.ww, b.wh, b.wx, b.wy, b.ww, b.wh); return; }
  ctx.save();
  ctx.translate(b.wx + b.ww, b.wy);
  ctx.scale(-1, 1);
  ctx.drawImage(s.c, b.c0 - s.x, b.r0 - s.y, b.ww, b.wh, 0, 0, b.ww, b.wh);
  ctx.restore();
}

/** 발치 (x, y)의 몸이 목록에 든 구조물에 가려지는가 (영웅 표시의 비침). */
export function overCovers(bodies, x, y) {
  for (const b of bodies) {
    if (b.over && y < b.y && y > b.wy && y - H < b.wy + b.wh && x + HW > b.wx && x - HW < b.wx + b.ww) return true;
  }
  return false;
}

/** 시험: 지금 맵의 조각 상자 (풀린 뒤). */
export const overList = () => cur.map(({ x, y, w, h, foot }) => ({ x, y, w, h, foot }));
