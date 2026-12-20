// 쟁 월드 보스: 네 모습의 재앙 (2026-12-05, 사용자 "쟁 월드 보스는 이런 게 더 쟁 같아 … 쟁 월드 보스 전투를 페이즈로 나눠").
// 사용자가 준 GIF 넷(tools/worldboss_assets.py → GEAR_DIR/ywboss_add, repack_from_apk.py ywboss_add → assets/ywboss/, 매니페스트 wboss)을
// 한 싸움의 네 단계로: 체력 100~75% 모래 뱀, 75~50% 흑기사, 50~25% 마수, 25~0% 흑금룡. 단계가 넘어갈 때마다 앞 모습이 쓰러지고(death),
// 무적인 동안 새 모습이 등장(appear)하며 띠 글(banner)과 대사가 뜬다. 각 모습의 기술은 레이드 기믹(raidmech.js)의 낱말 그대로
// (zone half·inout·outin·lines·clones·safe1, spread, stack, tower, buster, dps, pull, knock, shrink): 바닥에 미리 보이는 칸 = 맞는 칸.
//
// war.js(쟁)가 부르는 것:
//   wbInit({ M, pic })            매니페스트와 그림 얻개(A.pic: 'ywboss/<file>' → 그림 또는 null)를 한 번. 시트가 빌드에 없으면 wbReady() false.
//   wbStart(boss, t)              보스가 깨어날 때(bossWake): boss.wb 상태, 첫 모습의 등장. 반환: 첫 단계 사건(띠 글·대사).
//   wbTick(boss, t)               매 프레임: 체력이 문턱을 넘으면 단계 전환을 시작하고 사건을 돌려준다 ({ kind: 'phase' | 'form', ... }).
//   wbInvuln(boss, t)             전환 중 무적(피해를 버린다: wbClampHp가 문턱 아래로 못 내려가게).
//   wbClampHp(boss, hp)           한 방에 두 모습을 건너뛰지 않게 — 다음 문턱(전환이 끝나기 전엔 지금 문턱) 아래로 못 내려감.
//   wbPhaseOf(hpFrac)             0~3. wbPatterns(phase) 그 모습의 기술 목록, wbTimeline(phase) raidmech 꼴 시간표 {theme, gap, first, enrage, P}.
//   wbAct(boss, anim, t)          기술을 풀 때 그 동작(예: 'sweep')을 한 번 틀고 그 길이(초)를 돌려줌. 기술 정의의 anim이 그 이름.
//   wbDraw(ctx, boss, t, x, y, o) 발 자리(게임 px, drawMonster와 같은 좌표)에 지금 모습·동작의 장을 그린다. o: { alpha, face (-1 왼쪽, 1 오른쪽),
//                                 k (그리는 배율: 쟁이 화면 높이에 맞춰 줄일 때. 맞는 몸 wbBody(phase, k)도 같은 배율) }.
//   wbBody(phase)                 맞는 몸(게임 px [w, h], 칸 [tw, th]) — 보이는 것 = 맞는 것.
//   wbSheets(phase)               그 모습의 시트 경로들 (단계 전에 미리 불러 두기: picWarm), 지나간 모습은 놓아도 된다.
//   wbDie(boss, t)                마지막 쓰러짐 (흑금룡: 엎드려 무너짐).
// 미리 보기: window.__wbPreview({ phase, anim, t, grid }) — 돌아가는 게임 위에 그 모습을 게임 크기로 그린다 (wbInit가 건다).

const TILE = 48;

// 기술 (raidmech.js RAID_MECH와 같은 꼴: t, name, cast, 그 꼴의 손잡이) + anim: 그 기술을 풀 때의 동작, line: 시전 대사
// (이 짓개들은 raidmech.js도 가져다 쓴다: 한 벌만)
export const Z = (name, cast, shape, o = {}) => ({ t: 'zone', name, cast, shape, ...o });
export const SP = (name, cast, o = {}) => ({ t: 'spread', name, cast, n: 4, r: 2, ...o });
export const ST = (name, cast, o = {}) => ({ t: 'stack', name, cast, on: 'hero', r: 1.6, ...o });
export const TW = (name, cast, o = {}) => ({ t: 'tower', name, cast, n: 3, r: 1.2, ...o });
export const BU = (name, cast, o = {}) => ({ t: 'buster', name, cast, r: 2, ...o });
export const DPS = (name, cast, o = {}) => ({ t: 'dps', name, cast, ...o });
export const PULL = (name, cast, o = {}) => ({ t: 'pull', name, cast, n: 3, r: 3, ...o });
export const KN = (name, cast, o = {}) => ({ t: 'knock', name, cast, n: 4, ring: 8, ...o });
export const SH = (name, cast, o = {}) => ({ t: 'shrink', name, cast, R: 10, ...o });

export const WB_NAME = '네 모습의 재앙';
// 동작 꼴: 시트 구간 이름, 또는 { seg, rev (거꾸로), from, to (장 범위), ms, hold (끝 장에 멈춤), grow: [처음, 끝] (배율이 커짐) }
export const WB_PHASES = [
  {
    key: 'wb_sand', name: '모래무덤 가면뱀', from: 1, to: 0.75, theme: 'earth', face: -1,
    banner: '모래 아래에서 무언가 꿈틀거린다', line: '내 굴에 발을 들인 자, 모래가 되어라!',
    intro: ['burrow', 'burrow', 'appear'], death: { seg: 'dive', hold: true }, inv: 4.5,
    gap: [9], first: 4, idle: 'idle',
    P: [
      Z('모래 낫 휩쓸기', 3.2, 'half', { anim: 'sweep', line: '모래 낫이 들판 반을 가른다!' }),
      SP('모래 숨결', 4, { n: 4, anim: 'spit', line: '숨결에 묻혀라!' }),
      Z('꼬리 후리기', 3, 'inout', { anim: 'tail', line: '꼬리가 닿는 곳은 모두 무덤이다!' }),
      PULL('모래 소용돌이', 3.4, { n: 4, anim: 'vortex', fx: 'fx_burst', line: '구덩이로 빨려 들어와라!' }),
      Z('모래 속 잠행', 3, 'lines', { n: 3, anim: 'dive', then: 'appear', line: '발밑을 조심해라!' }),
    ],
  },
  {
    key: 'wb_knight', name: '흑창 기사', from: 0.75, to: 0.5, theme: 'dark', face: -1,
    banner: '모래가 걷히고 검은 창이 꽂힌다', line: '창 하나로 세 길드를 꿰어 주마.',
    intro: ['appear'], death: { seg: 'death', hold: true }, inv: 4.5,
    gap: [8.5], first: 3, idle: 'idle',
    P: [
      Z('반달 베기', 3, 'half', { anim: 'sweep', line: '창날이 반달을 그린다!' }),
      BU('흑창 꿰뚫기', 3, { anim: 'thrust', line: '너부터 꿰뚫겠다!' }),
      Z('흑창 돌진', 3, 'lines', { n: 3, anim: 'lunge', line: '창끝을 피할 수 있겠느냐!' }),
      Z('창 내리꽂기', 3.2, 'outin', { anim: 'slam', line: '땅째로 꿰어 버린다!' }),
      Z('그림자 분신', 3.8, 'clones', { n: 3, anim: 'vanish', fx: 'fx_swirl', line: '그림자들이여, 나를 따라 찔러라!' }),
      ST('검은 깃발 아래로', 4, { on: 'raider', anim: 'thrust', line: '한데 모여 꿰여라!' }),
    ],
  },
  {
    key: 'wb_demon', name: '핏날개 마수', from: 0.5, to: 0.25, theme: 'blood', face: -1,
    banner: '쓰러진 기사의 그림자에서 뿔이 솟는다', line: '피 냄새다. 셋 다 찢어 주마!',
    intro: ['appear'], death: { seg: 'appear', rev: true, hold: true }, inv: 4.5,
    gap: [8], first: 3, idle: 'idle',
    P: [
      SP('핏발톱 낙인', 4, { n: 5, anim: 'claw', line: '발톱 자국마다 피가 터진다!' }),
      Z('날개 폭풍', 3.4, 'inout', { anim: 'whirl', line: '날개 안이냐, 밖이냐!' }),
      KN('마수의 포효', 3.2, { anim: 'roar', line: '물러서라, 벌레들아!' }),
      Z('하늘 급강하', 4, 'lines', { n: 2, anim: 'takeoff', then: 'dive', line: '하늘에서 떨어지는 발톱을 보아라!' }),
      BU('꼬리 후려치기', 2.8, { anim: 'tail' }),
      Z('발톱 연타', 3, 'half', { anim: 'combo' }),
      TW('피의 기둥', 4.2, { n: 3, anim: 'roar', line: '기둥을 막지 못하면 모두 피를 쏟는다!' }),
    ],
  },
  {
    key: 'wb_dragon', name: '흑금룡', from: 0.25, to: 0, theme: 'chaos', face: -1, final: true,
    banner: '하늘이 검게 물들고 흑금룡이 내려앉는다', line: '감히 내 둥지 앞에서 다투느냐. 모두 재가 되어라!',
    intro: [{ seg: 'approach', grow: [1, 2.2] }, 'land', 'roar'], death: { seg: 'charge', from: 8, hold: true, ms: 140 }, inv: 6,
    gap: [10, 8.5], first: 2, idle: 'idle', enrage: '흑금 멸망',
    P: [
      Z('흑금 숨결', 3.6, 'half', { anim: 'breath', line: '숨결 한 번에 반이 사라진다!' }),
      DPS('용비늘 결계', 13, { anim: 'roar', line: '비늘을 깨 보아라. 못 깨면 모두 녹는다!' }),
      Z('흑금 돌진', 3.2, 'lines', { n: 3, anim: 'charge', line: '길을 비켜라!' }),
      TW('용의 탑', 4.2, { n: 4, anim: 'roar', line: '탑을 지켜라, 아니면 하늘이 무너진다!' }),
      SP('불티 낙인', 3.6, { n: 5, anim: 'breath' }),
      Z('날개 내려치기', 3, 'inout', { anim: 'land' }),
      SH('검은 하늘', 3, { R: 12, anim: 'roar', line: '하늘이 내려앉는다!' }),
    ],
  },
];
// 전환: 앞 모습의 쓰러짐(death)이 끝나면 새 모습으로. 무적은 전환이 시작될 때부터 inv초 (새 모습의 등장이 그 안에 끝난다).
export const WB_CINE = { fadeOut: 0.3, fadeIn: 0.25, shake: 0.6 };

let M = null, picFn = null;
const own = new Map(); // (no pic given: own <img> cache)
function defaultPic(path) {
  let im = own.get(path);
  if (!im) { im = new Image(); im.src = 'assets/' + path; own.set(path, im); }
  return im.complete && im.naturalWidth ? im : null;
}
const pic = path => (picFn || defaultPic)(path);
const info = ph => (M && M.wboss && M.wboss[WB_PHASES[ph].key]) || null;

/** The manifest and a picture getter (path under assets/ → loaded picture or null); installs window.__wbPreview. */
export function wbInit(o = {}) {
  M = o.M || M;
  picFn = o.pic || picFn;
  if (typeof window !== 'undefined') window.__wbPreview = opts => wbPreview(opts);
  return wbReady();
}
/** Whether the build has every form's sheets. */
export function wbReady() { return WB_PHASES.every((_, i) => !!info(i)); }

export function wbPhaseOf(hpFrac) {
  for (let i = WB_PHASES.length - 1; i >= 0; i--) if (hpFrac <= WB_PHASES[i].from + 1e-9 && i > 0) return i;
  return 0;
}
export function wbPatterns(phase) { return WB_PHASES[phase].P; }
/** A form's timeline in raidmech.js's shape (one phase of blows; the boss's own HP phases are the forms). */
export function wbTimeline(phase) {
  const p = WB_PHASES[phase];
  return { theme: p.theme, gap: p.gap, first: p.first, enrage: p.enrage, P: [p.P], wb: phase };
}
export function wbSheets(phase) {
  const I = info(phase);
  return I ? Object.values(I.segs).map(e => 'ywboss/' + e.file) : [];
}
/** The body that is struck: the standing body's game px and tiles (k: the scale it is drawn at, wbDraw's o.k). */
export function wbBody(phase, k = 1) {
  const I = info(phase);
  const [w0, h0] = I ? I.body : [200, 230], w = w0 * k, h = h0 * k;
  return { w, h, tw: Math.max(2, Math.round(w / TILE)), th: Math.max(2, Math.round(h / TILE / 2)) };
}

// ---- 동작
const spec = s => (typeof s === 'string' ? { seg: s } : s);
/** Seconds an animation spec takes on a form (0 if unknown). */
function specLen(ph, s) {
  const I = info(ph), e = I && I.segs[s.seg];
  if (!e) return 0;
  const n = (s.to ?? e.n) - (s.from || 0);
  return (n * (s.ms || e.ms)) / 1000;
}
function play(boss, list, t) {
  const w = boss.wb;
  w.q = list.map(spec);
  w.cur = w.q.shift() || null;
  w.at = t;
}
/** Plays a form's action once (then back to standing); its length in seconds. A `then` (a def's second part) follows it. */
export function wbAct(boss, anim, t, then) {
  const w = boss.wb;
  if (!w || w.cine || w.dead) return 0;
  const list = [anim, ...(then ? [then] : [])];
  play(boss, list, t);
  return list.reduce((a, s) => a + specLen(w.ph, spec(s)), 0);
}

/**
 * A blow's action timed to its landing (모션 맞추기 2026-12-08: wbAct was never called — the forms stood in their idle while their
 * blows fell): its first frame held from the cast (the wind-up) until the action, played at its own pace, reaches WB_SWING of its
 * length as the blow lands at `landAt`; then its `then`. A cast too short to hold: the action at once.
 */
const WB_SWING = 0.7;
export function wbActAt(boss, anim, then, t, landAt) {
  const w = boss.wb;
  if (!w || w.cine || w.dead) return 0;
  const sp = spec(anim), len = specLen(w.ph, sp);
  if (!len) return 0;
  const hold = landAt - t - len * WB_SWING, list = [];
  if (hold > 0.05 && !sp.rev) list.push({ ...sp, to: (sp.from || 0) + 1, ms: hold * 1000 });
  list.push(sp);
  if (then) list.push(then);
  play(boss, list, t);
  return list.reduce((a, s) => a + specLen(w.ph, spec(s)), 0);
}

/** The boss's world-boss state, its first form standing up out of the sand. */
export function wbStart(boss, t) {
  boss.wb = { ph: 0, q: [], cur: null, at: t, invTo: t + WB_PHASES[0].inv, cine: null, dead: false, alpha: 1 };
  play(boss, WB_PHASES[0].intro, t);
  boss.wb.introFirst = boss.wb.cur;
  const p = WB_PHASES[0];
  return { kind: 'phase', from: -1, to: 0, name: p.name, banner: p.banner, line: p.line, inv: p.inv };
}
export function wbInvuln(boss, t) { return !!(boss.wb && (boss.wb.cine || boss.wb.invTo > t)); }
/** Never past the next threshold while a change is to come (one blow cannot skip a form); held while invulnerable. */
export function wbClampHp(boss, hp) {
  const w = boss.wb;
  if (!w || w.dead) return hp;
  if (w.cine) return Math.max(hp, boss.hp);
  const nx = WB_PHASES[w.ph].to;
  return nx > 0 ? Math.max(hp, boss.maxHp * nx - 1) : hp;
}

/** Each frame: the animation queue, and the change of form at a threshold. Returns an event or null. */
export function wbTick(boss, t) {
  const w = boss.wb;
  if (!w) return null;
  let ev = null;
  // the action playing: done → next in the queue → (a change of form: the new form / the change over) → standing
  if (w.cur && t - w.at >= specLen(w.ph, w.cur)) {
    if (w.q.length) { w.cur = w.q.shift(); w.at = t; }
    else if (w.cine && w.cine.step === 'out') {
      // the old form down: the new one comes
      const to = w.cine.to, p = WB_PHASES[to];
      w.ph = to;
      w.cine.step = 'in';
      play(boss, p.intro, t);
      w.introFirst = w.cur;
      ev = { kind: 'form', to, name: p.name, line: p.line };
    } else if (w.cine) { w.cine = null; w.cur = null; w.at = t; }
    else if (!w.dead) { w.cur = null; w.at = t; } // (the dead: its last frame held, fading)
  }
  if (!w.cine && !w.dead && boss.maxHp > 0) {
    const want = wbPhaseOf(boss.hp / boss.maxHp);
    if (want > w.ph) {
      const p = WB_PHASES[w.ph + 1];
      w.cine = { to: w.ph + 1, at: t, step: 'out' };
      w.invTo = t + p.inv;
      play(boss, [WB_PHASES[w.ph].death], t);
      ev = { kind: 'phase', from: w.ph, to: w.ph + 1, name: p.name, banner: p.banner, line: p.line, inv: p.inv, shake: WB_CINE.shake };
    }
  }
  return ev;
}
export function wbDie(boss, t) {
  const w = boss.wb;
  if (!w) return;
  w.dead = true;
  w.cine = null;
  play(boss, [WB_PHASES[w.ph].death], t);
}

// ---- 그리기
/** The frame to draw: { e (segment), f, k, grow, alpha }. */
function frameOf(boss, t) {
  const w = boss.wb, I = info(w.ph);
  if (!I) return null;
  const s = w.cur || { seg: WB_PHASES[w.ph].idle };
  const e = I.segs[s.seg];
  if (!e) return null;
  const ms = s.ms || e.ms, from = s.from || 0, to = s.to ?? e.n, n = to - from;
  const el = Math.max(0, t - w.at);
  let i = Math.floor((el * 1000) / ms);
  const loop = !w.cur && e.loop;
  i = loop ? i % n : Math.min(n - 1, i);
  let f = s.rev ? to - 1 - i : from + i;
  const u = Math.min(1, el / Math.max(0.001, (n * ms) / 1000));
  const grow = s.grow ? s.grow[0] + (s.grow[1] - s.grow[0]) * u : 1;
  // fades: the old form at the end of its fall, the new at its first frames; the last fall fades away
  let alpha = 1;
  if (w.cine && w.cine.step === 'out') alpha = Math.min(1, Math.max(0, ((n * ms) / 1000 - el) / WB_CINE.fadeOut));
  else if (w.cine && w.cine.step === 'in' && w.cur === w.introFirst) alpha = Math.min(1, el / WB_CINE.fadeIn);
  if (w.dead) alpha = Math.min(1, Math.max(0, ((n * ms) / 1000 + 1.2 - el) / 1.2));
  return { e, f, k: e.k || I.k, grow, alpha, I };
}

/** Draws the boss's current form and action, its foot at (x, y) in the caller's game-px space. o: { alpha, face, shadow, k }. */
export function wbDraw(ctx, boss, t, x, y, o = {}) {
  if (!boss.wb) return false;
  const r = frameOf(boss, t);
  if (!r) return false;
  const im = pic('ywboss/' + r.e.file);
  if (!im) return false;
  const face = o.face ?? boss.face ?? -1, mirror = face * WB_PHASES[boss.wb.ph].face < 0;
  const k = o.k || 1;
  return drawCell(ctx, im, r.e, r.f, r.k * r.grow * k, x, y, (o.alpha ?? 1) * r.alpha, mirror, o.shadow !== false ? r.I.foot_w * k : 0, boss.flash > 0 ? Math.min(1, boss.flash / 0.12) : 0);
}
/** A form's effect-only segment (fx_burst, fx_swirl) `el` seconds in, its foot at (x, y). False once it has played. */
export function wbFx(ctx, phase, seg, el, x, y, alpha = 1) {
  const I = info(phase), e = I && I.segs[seg];
  if (!e) return false;
  const f = Math.floor((el * 1000) / e.ms);
  if (f >= e.n) return false;
  const im = pic('ywboss/' + e.file);
  if (im) drawCell(ctx, im, e, f, e.k || I.k, x, y, alpha, false, 0, 0);
  return true;
}
function drawCell(ctx, im, e, f, k, x, y, alpha, mirror, footW, flash) {
  const [cw, ch] = e.cell, [ax, ay] = e.anchor, cols = e.cols;
  const sx = (f % cols) * cw, sy = Math.floor(f / cols) * ch;
  ctx.save();
  if (footW && alpha > 0.05) {
    ctx.globalAlpha = 0.32 * alpha;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, footW * 0.6, Math.max(6, footW * 0.14), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (mirror) ctx.scale(-1, 1);
  // (k: game px per sheet px — near 1, or above where the art was small: smoothed as a picture, not nearest)
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(im, sx, sy, cw, ch, -ax * k, -ay * k, cw * k, ch * k);
  if (flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * flash * 0.22;
    ctx.drawImage(im, sx, sy, cw, ch, -ax * k, -ay * k, cw * k, ch * k);
  }
  ctx.restore();
  return true;
}

// ---- 미리 보기 (window.__wbPreview)
let pv = null;
/** Draws a form over the running game at its in-game size: { phase (0~3), anim (segment, default idle), t (s into it; omitted = plays),
 *  grid (tile lines), x, y (0~1 of the screen for the foot), off: true removes it }. Returns the segments the form has. */
export async function wbPreview(o = {}) {
  if (o.off) { if (pv) { cancelAnimationFrame(pv.raf); pv.cv.remove(); pv = null; } return null; }
  if (!M) { try { M = await (await fetch('assets/manifest.json')).json(); } catch (e) { return null; } }
  const ph = o.phase || 0, I = info(ph);
  if (!I) return null;
  const game = document.querySelector('canvas');
  const dpr = window.devicePixelRatio || 1;
  if (!pv) {
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
    document.body.appendChild(cv);
    pv = { cv, raf: 0 };
  }
  const cv = pv.cv;
  cv.width = Math.round(innerWidth * dpr);
  cv.height = Math.round(innerHeight * dpr);
  // device px per game px: Z canvas px per game px × the screen's scaling of the game canvas
  const Zg = (window.__Z && window.__Z()) || 3;
  const q = game && game.width ? Zg * (game.clientWidth * dpr) / game.width : 2 * dpr;
  const sg = spec(o.anim || 'idle');
  const boss = { wb: { ph, q: [], cur: sg.seg === WB_PHASES[ph].idle && !o.anim ? null : sg, at: 0, cine: null }, face: o.face ?? -1, hp: 1, maxHp: 1 };
  await Promise.all(wbSheets(ph).filter(p => p.endsWith(`_${sg.seg}.webp`)).map(p => new Promise(res => {
    const go = () => (pic(p) ? res() : setTimeout(go, 50));
    go();
  })));
  const draw = now => {
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(q, 0, 0, q, 0, 0);
    const W = cv.width / q, H = cv.height / q, fx = W * (o.x ?? 0.5), fy = H * (o.y ?? 0.72);
    if (o.grid !== false) {
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      c.lineWidth = 1 / q;
      for (let gx = fx % TILE; gx < W; gx += TILE) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
      for (let gy = fy % TILE; gy < H; gy += TILE) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    }
    const t = o.t ?? now / 1000;
    if (boss.wb.cur && o.t === undefined) {
      const len = specLen(ph, boss.wb.cur);
      boss.wb.at = Math.floor(t / (len + 0.6)) * (len + 0.6);
    }
    wbDraw(c, boss, t, fx, fy);
    c.font = `${12}px sans-serif`;
    c.fillStyle = '#fff';
    c.fillText(`${WB_PHASES[ph].name} / ${sg.seg}`, 8, 16);
    if (o.t === undefined) pv.raf = requestAnimationFrame(draw);
  };
  cancelAnimationFrame(pv.raf);
  if (o.t === undefined) pv.raf = requestAnimationFrame(draw);
  else draw(0);
  return Object.keys(I.segs);
}
