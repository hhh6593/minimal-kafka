// 술사 셋의 손맛 (2026-12-19 직업 매력 개편, 사용자 "공을 들인 전사 도적 빼고는 매력도 없고 다 이상해"):
// 주술사·도사·마도사가 저마다 한 가지 뼈대와 그것이 눈과 귀에 보이는 순간을 갖게 한다. game.js 는 몇 군데에서 부르기만 한다
// (classFlourish, traitHit, traitCast, traitOverheal, traitTick, castUlt). 그림은 모두 연 원본(직업 제 것), 소리는 연·원작 소리.
//
//  주술사 (원작 화염·저주술사): 저주가 새긴 각인 위로 불이 닿으면 업화가 터진다(작열). 저주 계열 주술은 각인을 두 겹씩 새기고,
//    네 겹이 찬 몬스터에는 해골 각인이 떠서 보이며, 불 계열 주술이 닿는 순간 헬파이어의 불꽃(k_x_m_ult_hit)이 3×3으로 터져
//    그 일격의 일부를 둘레에 옮기고 각인을 태워 없앤다. 큰 주술엔 연 주술사의 부적진(k_u_m_seal)이 발밑에 깔린다.
//  도사 (원작 회복·보호·부활): 쓰러진 동료를 부활시킨다(환혼, 12초에 한 번, 사냥과 레이드 동료). 넘치는 기원의 보호막이 차면
//    보호(k_p_protect)가 몸을 감싸고, 큰 술법엔 금빛 부적진(k_u_p_seal)이 발밑에 깔린다.
//  마도사 (연 금기의 마력): 광폭 기운이 차면 붉은 금기진(k_md_frenetic)이 몸 아래 퍼지고 광폭화 동안 광폭 기술이 더 세다.
//    맞은 몬스터 위 작은 불꽃은 제 분홍 광폭 기운(k_u_md_storm): 주술사의 푸른 청기폭렬, 도사의 자무주와 갈린다.
// 모든 술사의 공격 주술: 지팡이를 겨누는 짧은 내뻗음(lunge, 근접보다 작게).

let A = null; // game.js 가 넘긴 도구 (initCaster)
export function initCaster(api) { A = api; }

const CASTERS = new Set(['mage', 'poet', 'magus']);
// 주술사 작열: 각인 네 겹 위에 불이 닿으면 그 일격의 `k` 만큼을 둘레 한 칸(3×3)에, 한 판에 `gap` 초에 한 번까지
export const MAGE_BURST = { k: 0.35, gap: 0.5, tiles: 3 };
// 저주 계열 (각인 두 겹): 원작 저주·마비·중독·절망·혼돈과 그 줄기
const CURSE_IDS = new Set(['m_curse', 'm_para', 'm_poison', 'm_despair', 'm_chaos', 'm_manpa', 'm_seonsim', 'm_seonsim_sa', 'm_toema', 'm_hwanyeong']);
const FIRE_RE = /fire|flame|inferno|sammae|desert|kalpa|jiok|hell|m_ult|m_cross|m_quake|seongryeo|hyeongsang|coldveil/;
// 도사 환혼: 쓰러진 동료 하나를 `cd` 초에 한 번, 체력 `hp` 로
export const POET_RAISE = { cd: 12, hp: 0.5 };
// 마도사 광폭화 동안 이름에 광폭이 든 기술의 피해
export const MAGUS_FRENZY_K = 1.25;

/** 영웅 발밑 바닥 층에 `tiles` 칸 네모로 깔려 `dur` 초 도는 진 (몸과 몬스터 밑: 가리지 않음). */
function floorLoop(id, tiles, tag, dur, alpha) {
  if (!A.M().fx[id]) return null;
  const f = A.tkLoopAt(A.fxSquare(id, tiles, tag), 0, 0, dur, { follow: true, alpha });
  if (f) f.floor = true;
  return f;
}
const isCaster = () => { const G = A && A.G(); return !!(G && G.cls && CASTERS.has(G.cls.id)); };
const now = () => A.G().t;
/** 이 기술의 불 성질 (주술사 작열의 불씨). */
function fiery(id) {
  const d = A.SKILLS[id];
  if (!d) return false;
  return d.elem === 'fire' || FIRE_RE.test(d.base || id);
}

// ---------------------------------------------------------------- 모든 술사: 시전 몸짓
/** classFlourish 의 술사 몫: 공격 주술은 겨눈 쪽으로 짧게 내뻗고, 큰 주술은 제 직업의 진이 발밑에 깔린다. */
export function flourish(def, skill, st) {
  if (!isCaster()) return;
  const G = A.G(), p = G.player, id = G.cls.id;
  if (!(st.dmg > 0) || def.heal) return;
  const e = A.nearestEnemies(1, Math.max(3, st.range || 6))[0];
  if (e) {
    const dx = e.tx - p.tx, dy = e.ty - p.ty;
    p.lungeAt = G.t;
    p.lungeK = 0.5;
    if (Math.abs(dx) >= Math.abs(dy)) { p.ldx = Math.sign(dx) || p.face || 1; p.ldy = 0; } else { p.ldx = 0; p.ldy = Math.sign(dy); }
  }
  const heavy = (st.cd || def.cd || 0) >= 3 || /screen|9$|10$/.test(def.kind);
  if (!heavy || G.t < (G.cstSealAt || 0)) return;
  G.cstSealAt = G.t + 1.2; // (진은 1.2초에 한 장: 큰 주술이 잇달아도 발밑이 겹겹이 쌓이지 않게)
  const seal = { mage: 'k_u_m_seal', poet: 'k_u_p_seal', magus: 'k_md_frenetic' }[id];
  if (!A.M().fx[seal]) return;
  // (몸 아래 바닥에, 두 칸 남짓: 시전자를 감싸는 진. 마도사는 광폭화 때 더 크게 쓰므로 평소엔 옅게)
  floorLoop(seal, id === 'magus' ? 1.8 : 2.2, 'cst', 0.6, A.settings().calmFx ? 0.35 : id === 'magus' ? 0.45 : 0.8);
}

// ---------------------------------------------------------------- 주술사: 저주 각인과 작열
/** traitHit 의 주술사 몫: 각인을 새기고(저주 계열은 두 겹), 네 겹 위에 불이 닿으면 터뜨린다. 이 일격에 곱할 값. */
export function mageHit(e, dmg, C) {
  const G = A.G();
  const m = e.trMark && e.trMark.until > G.t ? e.trMark.n : 0, k = 1 + m * C.per;
  const src = G.blowSrc;
  if (!src) return k;
  if (m >= C.max && fiery(src) && G.t >= (G.cstBurstAt || 0) && dmg > 0) {
    G.cstBurstAt = G.t + MAGE_BURST.gap;
    G.cstBursts = (G.cstBursts || 0) + 1; // (measuring)
    e.trMark = null;
    burst(e, dmg * k);
    return k;
  }
  const add = CURSE_IDS.has(src) || CURSE_IDS.has(A.SKILLS[src] && A.SKILLS[src].base) ? 2 : 1;
  const n = Math.min(C.max, m + add);
  e.trMark = { n, until: G.t + C.dur };
  if (n === C.max && m < C.max) markShow(e);
  return k;
}
/** 네 겹이 찬 몬스터 위에 해골 각인 (연 저주 k_m_curse, 몸을 따라가다 쓰러지면 사라짐): 한 번에 여섯까지, 0.15초에 하나. */
function markShow(e) {
  const G = A.G();
  if (G.t < (G.cstMarkAt || 0) || !A.M().fx.k_m_curse) return;
  G.cstMarkAt = G.t + 0.15;
  const h = e.m ? e.m.h * (e.scale || 1) : 48;
  A.fxOnBody('k_m_curse', e, -h - 6, { scale: 0.55, alpha: A.settings().calmFx ? 0.6 : 0.95 });
}
/** 작열: 헬파이어의 불꽃이 3×3 에 터져 둘레 한 칸의 몬스터에 그 일격의 MAGE_BURST.k 만큼 (보이는 범위 = 맞는 범위). */
function burst(e, dmg) {
  const G = A.G(), run = G;
  const x = e.tx * A.TILE + A.TILE / 2, y = e.ty * A.TILE + A.TILE - 30;
  if (A.M().fx.k_x_m_ult_hit) A.fxAtSquare('k_x_m_ult_hit', MAGE_BURST.tiles, x, y, { alpha: A.settings().calmFx ? 0.7 : 1 }, 'jk');
  A.audio().play('cst_mage_burst', 'spell');
  A.traitSay('작열!', '#ff9a50', 0.9);
  A.later(0.06, () => {
    if (A.G() !== run) return;
    const foes = A.tkNear(e.tx, e.ty, 1.5).filter(o => Math.abs(o.tx - e.tx) <= 1 && Math.abs(o.ty - e.ty) <= 1);
    G.procHitting = true; // (작열의 불은 각인을 새기지도, 다시 터뜨리지도 않는다: 연쇄 없음)
    try { for (const o of foes) if (o.hp > 0) A.hurtEnemy(o, dmg * MAGE_BURST.k); } finally { G.procHitting = false; }
  });
}

// ---------------------------------------------------------------- 도사: 환혼과 넘치는 기원
/** 매 프레임 (traitTick): 도사는 쓰러진 동료를 일으킨다. */
export function tick() {
  if (!isCaster()) return;
  const G = A.G();
  if (G.cls.id !== 'poet' || G.dead || G.war || !G.party || !G.party.length) return;
  if (G.t < (G.cstRaiseAt || 0)) return;
  const p = G.player;
  const m = G.party.find(o => o.down && !o.war && !o.dead && A.tdist(o, p) <= 8);
  if (!m) return;
  G.cstRaiseAt = G.t + POET_RAISE.cd;
  G.cstRaises = (G.cstRaises || 0) + 1; // (measuring)
  A.strikePose('magic');
  A.say(`환혼: ${A.josa(m.name, '을')} 다시 일으킵니다.`, 'sys');
  if (A.M().fx.k_u_p_pillar_o) A.fxOnBody('k_u_p_pillar_o', m, 0, { anchor: 'bottom', scale: 1 });
  const run = G;
  A.later(0.35, () => {
    if (A.G() !== run || !m.down) return;
    m.down = 0;
    m.hp = m.maxHp * POET_RAISE.hp;
    A.addFx(A.FX.revive, m.x, m.y + 2, { anchor: 'bottom' });
    A.audio().play('revive');
    m.bubble = { text: A.line('hunt.thanks', m) || '고마워!', t: G.t + 0.3 };
  });
}
/** 넘치는 기원의 보호막이 반 넘게 찼을 때 (traitOverheal): 보호가 몸을 감싼다 (4초에 한 번). */
export function poetShield() {
  if (!isCaster()) return;
  const G = A.G();
  if (G.t < (G.cstShieldAt || 0) || !A.M().fx.k_p_protect) return;
  G.cstShieldAt = G.t + 4;
  A.fxOnBody('k_p_protect', G.player, -20, { scale: 1.2 });
  A.audio().play('cst_poet_shield', 'spell');
}

// ---------------------------------------------------------------- 마도사: 광폭화
/** 광폭화가 시작될 때 (traitCast): 붉은 금기진이 몸 아래 퍼져 광폭화 동안 남고, 연 광폭화의 소리. */
export function frenzyOn(dur) {
  if (!isCaster()) return;
  const G = A.G();
  if (A.M().fx.k_md_frenetic) {
    A.fxAt(A.fxSquare('k_md_frenetic', 3, 'fz'), 0, -10, { follow: true, alpha: A.settings().calmFx ? 0.5 : 1 });
    floorLoop('k_md_frenetic', 2.4, 'fl', dur, A.settings().calmFx ? 0.25 : 0.5);
  }
  A.audio().play('cst_magus_frenzy', 'spell');
  A.quake('heroBig');
  G.cstFrenzyUntil = G.t + dur;
}
/** 광폭화 동안 광폭 기술의 피해 (traitCast 가 st.dmg 에 곱함). */
export function frenzyK(def) {
  const G = A.G();
  return G.cstFrenzyUntil > G.t && def && /광폭/.test(def.name || '') ? MAGUS_FRENZY_K : 1;
}

// ---------------------------------------------------------------- 필살기
/** castUlt 바로 뒤: 술사의 필살기엔 제 진이 크게 깔리고, 헬파이어엔 원작 헬파이어의 소리가 겹친다. */
export function ult(def) {
  if (!isCaster()) return;
  const G = A.G(), id = G.cls.id;
  const seal = { mage: 'k_u_m_seal', poet: 'k_u_p_seal', magus: 'k_md_frenetic' }[id];
  floorLoop(seal, 3.2, 'cu', 1.4, A.settings().calmFx ? 0.4 : 0.85);
  if (def && (def.id === 'm_ult' || def.id === 'm_hell2')) A.audio().play('cst_mage_hellfire', 'ult');
}
