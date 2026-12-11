import { hypot } from './util.js'; // 거리: Math.hypot보다 빠름 (util.js)
// 심연 개편 (2026-11-28, docs/9cha_rules.md "심연 개편"): 사흉수의 땅 아래, 끝없는 지옥의 바닥 — 심연의 땅 셋과 최종 레이드 하나.
// 땅 그림은 사용자가 권리자에게 메일로 허락을 받았다는 위에서 본 전투 지도 넷(tools/abyss_assets.py: 한 어두운 붉은 팔레트·원작 픽셀 2배,
// 걷는 칸 tools/abyss_walk.json), 몬스터·보스는 빌드에 있는 연의 지옥·심연 몬스터. 이 모듈은 그 땅의 규칙만 — 걸음·싸움은 game.js·hunt.js 그대로:
//   · 빛 지도: 그림의 불(촛불·화로·횃불·용암·룬)마다 빛 웅덩이(yhunt/<id>_light.webp, 칸 하나 = 4 px) — 어둠(game.js drawAbyss)에서 한 번의
//     drawImage로 덜어 낸다(웅덩이 수와 상관없이 같은 값).
//   · 봉인된 보스 방(gate): 목표를 이루기 전에는 문 칸이 닫혀 있고(붉은 결계로 그림 = 닫힌 칸), 목표를 이루거나 보스가 올 때 열린다.
//     보스는 그 방의 정한 자리(오각별·성소)에서 나온다.
//   · 정한 목표 자리: 용암 대성당의 붉은 룬 넷(파괴), 지하 감옥의 방(정예 사냥: 감옥·서고·강당), 예배당의 의식 자리(점령).
//   · 방(rooms): 영역형 무리의 무리터(매니페스트 camps) — 보스 방은 빼고.
//   · 레이드 '피의 제단': 떠 있는 제단 위(허공 = 벽), 보스가 2·3페이즈에 거는 '심연의 봉인'(그 페이즈의 곁 섬 둘의 봉인석을 부수기 전에는 보스 피해 −50%),
//     고유 패턴 '심연의 손아귀'(허공에 맞닿은 가장자리 칸을 붉게 → 내리침; 그린 칸 = 맞는 칸).

export const ABYSS_GROUNDS = ['ab_chapel', 'ab_dungeon', 'ab_cathedral'];
export const ABYSS_RAID = 'raid_abyss';

// ---- 수치 (retune here) ----
export const ABYSS_TUNE = {
  light: { alpha: 0.95, flick: 0.05 },     // 빛 지도로 덜어 내는 어둠의 몫, 흔들림
  seal: { phases: [1, 2], guard: 0.5, hp: 2.2, scale: 1.25, last: 40 }, // 레이드 봉인: 페이즈(0부터), 그동안 보스가 받는 피해 ×, 봉인석 체력(영웅 초당 피해 ×), 저절로 풀리기까지(초)
  edge: { r: 7, near: 1 },                // 손아귀: 표적 둘레 r칸 안, 허공에서 near칸 안의 열린 칸
};

/** The ground's manifest entry (yhunt) behind the arena, if it is one of these. */
function src(G) {
  const s = G && G.arena && G.arena.src;
  return s && (s.light || s.spots) ? s : null; // (이계의 도시: 빛 지도 없이 목표 자리만 있는 땅도)
}

// ---------------------------------------------------------------- 빛

const lightPics = new Map();
/** The light map of a ground, loaded once (an <img>; small). */
function lightPic(id) {
  let im = lightPics.get(id);
  if (!im) {
    im = new Image();
    im.src = `assets/yhunt/${id}_light.webp`;
    lightPics.set(id, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
/** Warm the light map at the ground's start (hunt.js arenaStart). */
export function abyssStart(G) {
  const s = src(G);
  if (s && s.light) lightPic(G.arena.id);
  closeGate(G);
}
/** Into the darkness's shade canvas (game.js drawAbyss, composite destination-out, its scale 1/q of the screen): the ground's
 *  light pools at their places. One drawImage of the whole small map (the canvas clips it). */
export function abyssLights(G, g, q, camX, camY, Z, t) {
  const s = src(G);
  if (!s || !s.light) return;
  const im = lightPic(G.arena.id);
  if (!im) return;
  const k = Z / q, L = ABYSS_TUNE.light;
  g.globalAlpha = L.alpha * (1 - L.flick + L.flick * Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1));
  g.imageSmoothingEnabled = true;
  g.drawImage(im, -camX * k, -camY * k, G.arena.map.w * k, G.arena.map.h * k);
}

// ---------------------------------------------------------------- 봉인된 보스 방

/** The gate's tiles shut (at the ground's start; 열린 칸이면 닫음). */
function closeGate(G) {
  const s = src(G), R = G.arena;
  if (!s || !s.gate || !R || G.war) return;
  R.gate = { tiles: [], open: false };
  for (const [x0, y0, x1, y1] of s.gate)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = y * R.map.cols + x;
      if (R.walk[c]) { R.walk[c] = 0; R.gate.tiles.push(c); }
    }
  R.at = -1;
}
/** The gate opened (the objective done, or the boss come): its tiles open again. */
export function openGate(G, say) {
  const R = G && G.arena;
  if (!R || !R.gate || R.gate.open) return false;
  for (const c of R.gate.tiles) R.walk[c] = 1;
  R.gate.open = true;
  R.gate.at = G.t;
  R.at = -1;
  if (say) say();
  return true;
}
export function gateShut(G) {
  return !!(G && G.arena && G.arena.gate && !G.arena.gate.open);
}
/** Where the boss comes: its room's spot (오각별·성소), if open. */
export function bossSpot(G) {
  const s = src(G);
  if (!s || !s.boss) return null;
  return s.boss.slice();
}
/** 이계의 도시 (매니페스트 near): the fixed places walked as a chain from where the hero stands — the nearest first, then the
 *  nearest to that — so the objective leads on round the ground instead of across it. */
function nearChain(G, spots) {
  const p = G.player, left = spots.map(a => a.slice()), out = [];
  let at = [p.tx, p.ty];
  while (left.length) {
    let bi = 0;
    left.forEach((a, i) => { if (hypot(a[0] - at[0], a[1] - at[1]) < hypot(left[bi][0] - at[0], left[bi][1] - at[1])) bi = i; });
    at = left.splice(bi, 1)[0];
    out.push(at);
  }
  return out;
}
/** The objective's fixed places, in order (hunt.js goalStart): the runes, the rooms, the circle. */
export function goalSpots(G, kind) {
  const s = src(G);
  if (!s) return null;
  if (s.near && s.spots && (kind === 'destroy' || kind === 'purify')) return nearChain(G, s.spots);
  if (kind === 'destroy' && s.runes) return s.runes.map(a => a.slice());
  if (kind === 'elite' && s.rooms) {
    const r = s.rooms.filter(x => x.role === 'prison' || x.role === 'library' || x.role === 'hall');
    return r.length ? r.map(x => x.at.slice()) : null;
  }
  if ((kind === 'purify' || kind === 'relay') && s.spots) return s.spots.map(a => a.slice());
  return null;
}

/** The gate's tiles by column (its glow's alpha goes by x alone: one path a column), made once. */
function gateCols(R) {
  if (R.gate.cols) return R.gate.cols;
  const by = new Map();
  for (const c of R.gate.tiles) {
    const x = c % R.map.cols;
    let l = by.get(x);
    if (!l) by.set(x, (l = []));
    l.push(Math.floor(c / R.map.cols));
  }
  return (R.gate.cols = [...by].map(([x, ys]) => ({ x, ys })));
}
/** Over the ground (world px): the shut gate as a wall of red light, the runes' and seals' rings. vx, vy, vw, vh: the view
 *  (world px; the tiles out of it are skipped — left out, all are drawn). */
export function abyssDraw(ctx, G, TILE, vx = -1e9, vy = -1e9, vw = 2e9, vh = 2e9) {
  const R = G && G.arena;
  if (!R) return;
  const t = G.t, vx1 = vx + vw, vy1 = vy + vh;
  if (R.gate && (!R.gate.open || t - R.gate.at < 1.2)) {
    const fade = R.gate.open ? 1 - (t - R.gate.at) / 1.2 : 1, cols = gateCols(R);
    ctx.save();
    // the fill: a column's tiles in one path (they share its alpha); the bars: every tile's in one path, one stroke
    ctx.fillStyle = '#7a0606';
    let any = false;
    for (const { x: tx, ys } of cols) {
      const x = tx * TILE;
      if (x + TILE < vx || x > vx1) continue;
      ctx.beginPath();
      let n = 0;
      for (const ty of ys) { const y = ty * TILE; if (y + TILE < vy || y > vy1) continue; ctx.rect(x, y, TILE, TILE); n++; }
      if (!n) continue;
      any = true;
      ctx.globalAlpha = fade * (0.45 + 0.15 * Math.sin(t * 5 + x * 0.05));
      ctx.fill();
    }
    if (any) {
      ctx.beginPath();
      for (const { x: tx, ys } of cols) {
        const x = tx * TILE;
        if (x + TILE < vx || x > vx1) continue;
        for (const ty of ys) {
          const y = ty * TILE;
          if (y + TILE < vy || y > vy1) continue;
          for (let k = 6; k < TILE; k += 12) { ctx.moveTo(x + k, y + 2); ctx.lineTo(x + k, y + TILE - 2); }
        }
      }
      ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = '#ff3a2a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
  const W = G.war;
  // (피의 제단: 붉은 허공·붉은 바닥 위에서 붉은 예고 칸이 묻히지 않게, 내리칠 칸마다 노란 테두리 — 그린 칸 = 맞는 칸; 보이는 칸만, 한 번의 stroke)
  if (W && G.marks && G.marks.length) {
    ctx.save();
    ctx.strokeStyle = '#ffd23a';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (const m of G.marks) if (!m.done && m.tiles) for (const [x, y] of m.tiles) {
      const px = x * TILE, py = y * TILE;
      if (px + TILE < vx || px > vx1 || py + TILE < vy || py > vy1) continue;
      ctx.rect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    ctx.stroke();
    ctx.restore();
  }
  if (W && W.abyssSeal) {
    ctx.save();
    for (const e of W.abyssSeal.list) {
      if (e.hp <= 0) continue;
      ctx.strokeStyle = '#ff4a3a';
      ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y - 4, TILE * 1.1, TILE * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- 레이드: 피의 제단

/** The raid's field: its own walled map (the arena hunt.js made from the manifest) — cols, rows, walk shared, the camp and lair. */
export function raidField(G) {
  const R = G.arena;
  if (!R) return null;
  if (!R.src.camp) {
    // (레이드 기믹 2026-12-05, 레이드마다 제 땅: a hunting ground's map as a raid's arena — the boss's lair where the floor is most open
    // (13×13 about it), the raid's camp where it is open (7×7) some 14~22 steps away by the walk grid, so it walks up to the boss)
    const { cols, rows } = R.map, w = R.walk, at = (x, y) => (x >= 0 && y >= 0 && x < cols && y < rows ? w[y * cols + x] : 0);
    const sum = new Int32Array((cols + 1) * (rows + 1));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) sum[(y + 1) * (cols + 1) + x + 1] = at(x, y) + sum[y * (cols + 1) + x + 1] + sum[(y + 1) * (cols + 1) + x] - sum[y * (cols + 1) + x];
    const box = (x, y, r) => { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(cols, x + r + 1), y1 = Math.min(rows, y + r + 1); return sum[y1 * (cols + 1) + x1] - sum[y0 * (cols + 1) + x1] - sum[y1 * (cols + 1) + x0] + sum[y0 * (cols + 1) + x0]; };
    let lair = null, lb = -1;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (at(x, y)) { const v = box(x, y, 6) * 4 + box(x, y, 2) - hypot(x - cols / 2, y - rows / 2) * 0.5; if (v > lb) { lb = v; lair = [x, y]; } }
    if (!lair) return null;
    const dist = new Int16Array(cols * rows).fill(-1), q = [lair];
    dist[lair[1] * cols + lair[0]] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i], d = dist[y * cols + x];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (at(nx, ny) && dist[ny * cols + nx] < 0) { dist[ny * cols + nx] = d + 1; q.push([nx, ny]); } }
    }
    let camp = null, cb = -1;
    for (const [x, y] of q) { const d = dist[y * cols + x]; if (d < 14 || d > 24) continue; const v = box(x, y, 3) * 3 - Math.abs(d - 18); if (v > cb) { cb = v; camp = [x, y]; } }
    if (!camp) { const far = q[q.length - 1]; camp = far; }
    return { cols, rows, walk: w, camp: camp.slice(), lair: lair.slice() };
  }
  return { cols: R.map.cols, rows: R.map.rows, walk: R.walk, camp: R.src.camp.slice(), lair: R.src.lair.slice() };
}
/** 심연의 봉인 (war.js raidTasks' side): at phases 2 and 3 the boss seals itself — that phase's two seal stones on the side islands stand,
 *  and till they fall it takes ABYSS_TUNE.seal.guard of the damage. api: { addEnemy, pickMonster, rate, banner, say, bubble }. */
export function raidSeals(G, W, api) {
  const s = G.arena && G.arena.src && G.arena.src.seals, S = ABYSS_TUNE.seal;
  if (!s || !W.boss || W.boss.dying) return;
  const st = W.abyssSeal || (W.abyssSeal = { done: new Set(), list: [], up: false, n: 0 });
  if (st.up && st.list.every(e => e.hp <= 0)) {
    st.up = false;
    st.n++;
    api.banner('심연의 봉인이 깨졌다! 보스가 휘청인다');
    api.say('심연의 봉인석을 모두 부쉈습니다. 보스가 다시 온전히 피해를 받습니다.', 'sys');
    W.boss.stun = Math.max(W.boss.stun || 0, 2.5);
  }
  // (QA 2026-11-28: 3페이즈 가운데 섬의 봉인은 봇 8판 중 7판이 끝까지 못 깨 보스가 마지막 2분을 절반 피해로 버텼다 — 봉인은 S.last초 뒤 저절로
  // 풀린다(휘청 없이, 봉인석은 무너짐). 일찍 깨면 휘청 2.5초와 남은 시간만큼의 온전한 피해가 그대로 보상.)
  if (st.up && S.last && G.t >= st.until) {
    st.up = false;
    for (const e of st.list) if (e.hp > 0) { e.hp = 0; if (api.kill) api.kill(e); }
    api.banner('심연의 봉인이 스스로 풀렸다');
  }
  const ph = G.phase || 0;
  if (st.up || st.done.has(ph) || !S.phases.includes(ph)) return;
  st.done.add(ph);
  st.list = [];
  for (const at of s) {
    if (at[2] !== undefined && at[2] !== ph) continue; // (봉인 자리마다 그 페이즈: 2페이즈 위 곁 섬 둘, 3페이즈 가운데 곁 섬 둘)
    const e = api.addEnemy(api.pickMonster(true), 'champ', { name: '심연의 봉인석', scale: S.scale }, 0, [at[0], at[1]]);
    if (!e) continue;
    e.hp = e.maxHp = api.rate * S.hp;
    e.stun = 1e9;
    e.dmg = 0;
    e.totem = true;
    e.abyssSeal = true;
    st.list.push(e);
  }
  if (!st.list.length) return;
  st.up = true;
  st.until = G.t + (S.last || 1e9);
  api.bubble('심연이 나를 감싼다!');
  const where = ph === 1 ? '위 곁 섬 둘' : '가운데 곁 섬 둘';
  api.banner(`심연의 봉인: ${where}의 봉인석을 부숴라 (${S.last}초 동안 보스 피해 −${Math.round((1 - S.guard) * 100)}%)`);
  api.say(`[심연의 봉인] 보스가 봉인으로 몸을 감쌌습니다. 계단과 줄다리로 이어진 ${where}의 봉인석(붉은 고리)을 부수세요. 그동안 보스는 피해를 절반만 받습니다.`, 'warn');
}
/** The boss's guard while its seal stands (war.js raidGuarded). */
export function sealGuard(W) {
  return W && W.abyssSeal && W.abyssSeal.up ? ABYSS_TUNE.seal.guard : 1;
}

/** 심연의 손아귀 (game.js OWN_PATTERNS.abyssedge): the open tiles within edge.r of the mark that touch the void or a wall (8 ways) —
 *  the ground's rim is what the claws reach for; stand in from the edge. */
export function edgeTiles(G, p) {
  const R = G.arena, E = ABYSS_TUNE.edge, out = [];
  if (!R) return out;
  const m = R.map, op = (x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.rows && R.walk[y * m.cols + x] === 1;
  for (let y = p.ty - E.r; y <= p.ty + E.r; y++)
    for (let x = p.tx - E.r; x <= p.tx + E.r; x++) {
      if (!op(x, y)) continue;
      let edge = false;
      for (let dy = -E.near; dy <= E.near && !edge; dy++) for (let dx = -E.near; dx <= E.near; dx++) if (!op(x + dx, y + dy)) { edge = true; break; }
      if (edge) out.push([x, y]);
    }
  return out;
}
