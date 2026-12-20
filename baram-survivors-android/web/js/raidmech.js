import { hypot, clamp, rand as rnd, pick, shuffle, particle } from './util.js'; // 거리: Math.hypot보다 빠름 (util.js)
// 레이드 기믹 (2026-12-05, 사용자 "레이드가 여전히 시체 수준으로 행동 패턴이 없고 … 사흉수라는 보스 이름과 개성에 맞는 악랄하고 범위기
// 스킬을 사용하고 돌진하고 기믹이 있어서 파헤쳐야 하거나 … 파이널 판타지 레이드 같은 데서 여러 가지 참고해봐 … 보스의 난이도를 높여보는 건").
//
// Each raid boss has a timeline (RAID_MECH below): named casts that rotate by phase and escalate, each shown on the boss bar's cast bar
// with its name, laid on the floor with a filling telegraph, and resolved with the boss's own themed 연 picture. The vocabulary is
// FFXIV's, made of this game's tiles (보이는 칸 = 맞는 칸: every damage zone is a set of tiles, drawn as it strikes):
//   zone    — tiles that strike when the cast ends: half (cleave with a safe side), inout / outin (chariot then donut, or the other
//             way), lines (charges crossing the arena, one after another), arms (six wedges in a numbered order), safe1 (all red but
//             one spot that moves once), lit (eclipse: dark but for lit circles), clones (shadow copies each striking a line)
//   spread  — purple circles on the hero and some raiders: each bursts on whoever stands in it (not on its bearer)
//   stack   — a gold ring on one: the blow is shared by all inside it; too few, each takes more
//   tower   — light pillars to stand in; the gold one is the hero's alone. One unsoaked strikes the whole raid
//   buster  — a heavy blow on whom the boss has turned to (and what stands by them)
//   dps     — a shield to break before the cast ends (the raiders' blows count a quarter: the hero must strike), or a raid-wide blow
//   adds    — priority foes (shield: the boss takes little while they stand; heal: they mend it); the raiders scratch them
//   pull / knock — every body dragged in or thrown out; landing in the hazard ring, a pool or the void hurts
//   tether  — a chain from the hero to a raider or the altar, broken by walking far enough apart
//   pools / shrink — the arena changes: blood that spreads, darkness that closes in (lasting hazards, a tick of harm)
//   enrage  — past the boss's rage, a named raid-wide blow that grows each time (soft enrage)
// The raiders read the mechanics by their own knack (b.dodge, by tier, less a mechanic's own difficulty), after their reaction:
// those who read it walk to where the solver (bestTile) says; the others do not, and take it. The hero is drawn into every one.
// game.js: bossBrain calls tick (true while the boss is casting: no other blow), the ground and over passes draw, syncUlt the bar.

import { wbTimeline, wbFx, WB_PHASES, wbActAt, Z, SP, ST, TW, BU, DPS, PULL, KN, SH } from './worldboss.js'; // (기술 짓개: worldboss.js와 한 벌)
import { tgReady, tgTiles, tgEdges, tgRing, tgBeam, tgFlash, tgWarm, tgBatch, tgFlush, tgHead, tgMark, tgSafeBox, tgChain, tgHatch, TG_KIND } from './telegraph.js';

let A = null; // game.js internals (initRaidMech)
const TILE = 48;
const dk = (x, y) => (x + 1000) * 10000 + (y + 1000); // (war.js dk: the same key)

// ---- tuning ----
// (레이드 감사 2026-12-14: 큰 장판 반지름 11칸은 15×7칸 화면에 한 번도 다 들어오지 않았다. 8칸으로: 반쪽, 바깥 고리, 일식)
const ZR = 8;
export const MECH = {
  // the hero's share of its life per blow (× raidK, then the raid's own hero scaling in hurtPlayer); a raider takes the same share of its own
  zone: 0.55, spread: 0.32, spreadSelf: 0.12, stack: 1.6, stackNeed: 4, stackMax: 0.7, tower: 0.12, towerFail: 0.22, towerFailMore: 0.08, heroTowerFail: 0.34,
  buster: 0.62, busterMate: 0.8, busterSplash: 0.45, dpsFail: 0.7, dpsFailMate: 0.75, addsBoom: 0.22, knock: 0.5, tether: 0.5, tetherHeal: 0.04,
  pool: 0.05, enrage: [0.1, 0.035], mate: 0.5, // mate: a raider takes this much of the hero's share (twenty-five of them: the healers keep up) // pool: a share every half second standing in it; enrage: first, then more each time
  // the raiders' knack for a mechanic: their dodge less this (and never under lo, over hi); their reaction plus react
  hard: { zone: 0.02, spread: 0.12, stack: 0.08, tower: 0.12, buster: 0.06, knock: 0.15, tether: 0.1, pull: 0.08, adds: 0 }, lo: 0.25, hi: 0.95, react: 0.3,
  // the DPS check's shield: the cast's seconds of the hero's blows (its rate measured, against the 권장 전투력) and of the raiders' (they count ai)
  dpsHero: 0.42, dpsAi: 0.05, dpsCpExp: 1.3, // (dpsAi: of the raiders' whole rate — they strike a mechanic's shield at war.js raidGuarded's 0.25 × MECH_SHIELD_AI 0.4)
  litR: 2.2, litShare: 0.42, // (일식: its lit circles, one more than the def's n; a lighter blow — the whole floor but them)
  hpK: 0.75, // (a timeline's raid boss: its life × this — measured at the 권장, the raid lost 15~30% of its blows to the mechanics)
  addsHp: 3.5, addsHeal: 0.0025, // an add's life: this many seconds of the hero's blows at the 권장
  light: 0.65, // the older raids: their blows × this, no DPS check, adds nor tether
};

// The bosses' themes: the colour of their telegraphs (rgb) and their 연 pictures for each kind of blow.
// (직업 그림 빼기 2026-12-19, 사용자 "보스가 직업 스킬을 쓰는게 이상해, 이펙트 동일한게 있어": 땅, 바람, 아귀, 혼돈, 칼, 피, 물, 달, 거미, 별의
//  보스가 격투가 지진, 도사 대지진, 궁사 폭풍, 마도사 썩음, 흡수, 차사 수라, 광란, 천인 해일, 발톱, 무사 보름달, 반달 같은 직업 기술 그림을
//  그대로 썼다 → 직업 기술에 없는 연 그림(심연 몬스터 bx는 아래 BOSS_PICS: 몬스터, 격, 보스 그림을 보스 빛깔로 물들임)으로)
const THEMES = {
  fire: { rgb: '255,90,40', zone: 'k_ab_fireburst', big: 'k_ab_flame', tower: 'k_ab_molten', spread: 'k_ab_lava', stack: 'k_ab_flame', hit: 'bx_fire_hit' },
  earth: { rgb: '230,140,60', zone: 'bx_earth_zone', big: 'bx_earth_big', tower: 'bx_earth_tower', spread: 'bx_earth_spread', stack: 'bx_earth_big', hit: 'h_hit_6' },
  wind: { rgb: '170,230,200', zone: 'bx_wind_zone', big: 'bx_wind_big', tower: 'bx_wind_big', spread: 'bx_wind_spread', stack: 'bx_wind_big', hit: 'bx_wind_hit' },
  maw: { rgb: '200,60,120', zone: 'g_grab_ghost', big: 'g_grab_ghost', tower: 'bx_maw_tower', spread: 'bx_maw_spread', stack: 'bx_maw_stack', hit: 'h_hit_6' },
  chaos: { rgb: '255,70,40', zone: 'k_ab_fireburst', big: 'k_ab_darkburst', tower: 'k_ab_molten', spread: 'bx_chaos_spread', stack: 'k_ab_darkburst', hit: 'bx_fire_hit' },
  blade: { rgb: '255,60,70', zone: 'k_ab_slash', big: 'bx_blade_big', tower: 'bx_blade_tower', spread: 'bx_blade_spread', stack: 'bx_blade_big', hit: 'bx_blade_hit' },
  // (사용자 제공 그림 rx_*: tools/raid_ext_assets.py — 한 보스의 묶음은 한 색조. 지옥·피의 제단은 검붉은 불과 뼈 팔, 암흑왕은 보라 어둠, 선계는
  // 푸른 번개와 금빛 태초의 빛, 이계는 그 번개를 기계 군주의 자홍으로)
  dark: { rgb: '150,80,255', zone: 'rx_darkcoil', big: 'rx_darkskull', tower: 'k_ab_shadow', spread: 'rx_darkcoil', stack: 'rx_darkskull', hit: 'k_ab_darkburst' },
  blood: { rgb: '230,20,50', zone: 'rx_bloodink', big: 'rx_bonearm2', tower: 'rx_bloodbeam', spread: 'bx_blood_spread', stack: 'rx_hellcut', hit: 'rx_hellcut', altar: 'rx_altar' },
  water: { rgb: '70,170,255', zone: 'bx_water_zone', big: 'bx_water_big', tower: 'bx_water_tower', spread: 'bx_water_spread', stack: 'bx_water_stack', hit: 'h_hit_6' },
  hell: { rgb: '255,80,30', zone: 'rx_hellbomb', big: 'rx_bonearm', tower: 'k_ab_molten', spread: 'rx_flamecol', stack: 'rx_hellbomb', hit: 'rx_hellcut' },
  sky: { rgb: '150,190,255', zone: 'rx_skyshard', big: 'rx_skyorb', tower: 'rx_skypillar2', spread: 'rx_skypillar', stack: 'rx_skycircle', hit: 'rx_skyball' },
  igye: { rgb: '220,70,255', zone: 'rx_ig_shard', big: 'rx_ig_orb', tower: 'rx_ig_pillar', spread: 'rx_ig_circle', stack: 'rx_ig_ring', hit: 'gx_atom' },
  // 바수키의 할라할라 독 (2026-12-09): 같은 사용자 그림을 독빛 초록으로 (rx_vs_*)
  venom: { rgb: '110,230,80', zone: 'rx_vs_circle', big: 'rx_vs_bomb', tower: 'rx_vs_pillar', spread: 'rx_vs_coil', stack: 'rx_vs_ring', hit: 'bx_venom_hit' },
  // 새 레이드 (2026-12-19): 수화 늑대왕의 달빛(은빛 발톱 자국, 초승달, 은빛 번개 기둥), 수호천장의 별빛(금빛 벼락, 빛 터짐, 금빛 고리)
  moon: { rgb: '190,210,255', zone: 'bx_moon_zone', big: 'bx_moon_big', tower: 'bx_moon_tower', spread: 'bx_moon_spread', stack: 'bx_moon_stack', hit: 'bx_moon_hit' },
  // 진여왕지주의 거미독 (2026-12-19): 혼령 손(maw)은 독 웅덩이 여럿에 겹치면 보스를 덮었다 → 보랏빛 불꽃과 그림자 기둥, 큰 그림은 보랏빛 촉수
  web: { rgb: '190,90,220', zone: 'k_ab_darkburst', big: 'rx_darkcoil', tower: 'k_ab_shadow', spread: 'bx_web_spread', stack: 'rx_vs_ring', hit: 'h_hit_6' },
  star: { rgb: '255,205,90', zone: 'bx_star_zone', big: 'bx_star_big', tower: 'rx_skypillar2', spread: 'bx_star_spread', stack: 'bx_star_stack', hit: 'bx_star_hit' },
};
// 보스 그림 (2026-12-19): 직업 기술에 없는 연 그림(심연 몬스터 k_ab, 격 g_, 레이드 rx_, 연 공통 h_hit_6, 받은 번개 xs_)을 보스 빛깔로.
// id: [바탕, 물들이기(CSS 필터, 워커에서 한 번), 크기를 따를 예전 그림(그냥 크기로 그리는 곳: 보스 위 큰 그림, 머리 위 표식), 둥근 그림]
// 모두 여러 장 깔지 않음(noTile): 장판 덮개는 큰 그림(115px 넘게)이라 3칸 칸에 거의 제 크기. 작고 둥근 것(구슬, 불티, 별빛)은 FX_ROUND처럼
// 2.2배, 3칸까지만 늘리고 한 번에 셋까지(roundOk). 그냥 크기로 그리는 곳은 예전 크기를 따르되 1.6배까지(도트 지킴)
const BOSS_PICS = {
  bx_fire_hit: ['k_ab_embers', null, 'h_hit_fire'],
  bx_venom_hit: ['g_sola', null, 'h_hit_fire'],
  bx_earth_zone: ['g_tf_backho_claw', 'sepia(1) saturate(1.4) brightness(0.85)', 'k_mk_quake'],
  bx_earth_big: ['k_ab_flame', 'sepia(0.55) saturate(1.3)', 'k_p_daejijin'],
  bx_earth_tower: ['rx_vs_pillar', 'hue-rotate(-95deg) saturate(1.3) brightness(1.05)', null],
  bx_earth_spread: ['k_ab_embers', 'sepia(1) saturate(1.6) brightness(0.95)', 'k_m_quake', 1],
  bx_wind_zone: ['g_sinsu_cheong', 'hue-rotate(-50deg) saturate(1.1)', 'k_a_tempest'],
  bx_wind_big: ['g_cr_storm', 'hue-rotate(-50deg)', 'k_a_storm'],
  bx_wind_spread: ['g_wind', null, 'k_a_whirl', 1],
  bx_wind_hit: ['g_wind', null, 'h_ml_wind'],
  bx_maw_tower: ['rx_bloodbeam', null, 'k_md_decay'],
  bx_maw_spread: ['g_sunmoon', 'hue-rotate(60deg) saturate(1.3)', 'k_md_absorb', 1],
  bx_maw_stack: ['g_hell_weapon', 'hue-rotate(40deg) saturate(1.4)', 'k_md_absorb', 1],
  bx_chaos_spread: ['rx_darkcoil', 'hue-rotate(115deg) saturate(1.3)', 'k_m_chaos'],
  bx_blade_big: ['g_tf_backho_claw', 'hue-rotate(-45deg) saturate(2.2) brightness(1.05)', 'k_rp_asura'],
  bx_blade_tower: ['rx_bloodbeam', 'hue-rotate(20deg) saturate(1.3)', 'k_u_cl_pillar'],
  bx_blade_spread: ['rx_hellcut', null, 'k_rp_deadly'],
  bx_blade_hit: ['k_ab_slash', null, 'h_ml_slash'],
  bx_blood_spread: ['g_hell_weapon', 'hue-rotate(95deg) saturate(1.8) brightness(0.9)', 'k_cl_blood', 1],
  bx_water_zone: ['g_freeze_hit', null, 'k_cl_haeil'],
  bx_water_big: ['g_roaring_dragon', null, 'k_l_waves', 1],
  bx_water_tower: ['g_cr_storm', null, 'k_u_p_pillar_b'],
  bx_water_spread: ['g_freeze_hit', null, 'k_cl_haeil'],
  bx_water_stack: ['g_roaring_dragon', null, 'k_u_p_swirl', 1],
  bx_moon_zone: ['g_tf_backho_claw', 'saturate(0.25) brightness(1.35)', 'k_cl_claw'],
  bx_moon_big: ['h_hit_6', null, 'k_l_moonfull', 1],
  bx_moon_tower: ['g_cr_storm', 'saturate(0.2) brightness(1.4)', 'k_u_l_moonbeam'],
  bx_moon_spread: ['h_hit_6', null, 'k_l_halfmoon', 1],
  bx_moon_stack: ['g_mountain', null, 'k_mk_wolf', 1],
  bx_moon_hit: ['h_hit_6', null, 'h_ml_slash', 1],
  bx_web_spread: ['g_sunmoon', null, 'k_md_absorb', 1],
  bx_star_zone: ['g_sinsu_cheong', 'sepia(1) saturate(2.5) brightness(1.35)', 'h_hit_light'],
  bx_star_big: ['g_anger_son', null, 'k_p_daejijin', 1],
  bx_star_spread: ['g_astra', 'sepia(1) saturate(2.5) brightness(1.2)', 'k_u_l_pillar', 1],
  bx_star_stack: ['g_china', 'sepia(1) saturate(2) brightness(1.3)', 'k_u_dk_gold'],
  bx_star_hit: ['g_wind', null, 'h_hit_light'],
  // 기믹 표식: 무기 읽기(푸른 빛 / 붉은 불), 낙인, 빛 운반(빛 고리, 머리 위 빛), 머리 위 산개, 모이기, 강타
  bx_weapon_in: ['g_astra', null, 'k_md_arrow'],
  bx_weapon_out: ['k_ab_fireburst', null, 'k_a_chain'],
  bx_brand: ['k_ab_fireburst', null, 'k_dk_firebat'],
  bx_light_ring: ['g_china', 'sepia(1) saturate(0.7) brightness(1.7)', 'k_rp_eye'],
  bx_light_icon: ['g_wind', null, 'k_rp_eye'],
  bx_icon_spread: ['g_cr_bolt', null, 'k_m_chain'],
  bx_icon_stack: ['g_sunmoon', null, 'k_rp_chain'],
  bx_icon_buster: ['rx_hellcut', null, 'k_w_sword'],
};
/** 보스 그림 만들기 (game.js 부팅, 매니페스트 뒤): 바탕을 물들인 둘째 이름. 크기는 예전 그림이 그려지던 크기(그린 상자의 긴 변) 그대로. */
function picExt(F, id) {
  const f = F[id], sh = f && (f.src ? F[f.src] || f : f), bb = sh && sh.bb;
  if (!f) return 0;
  if (!bb) return Math.max(f.w, f.h) * (f.k || 1);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = f.f0 || 0, e = (f.f0 || 0) + f.n; i < e && i * 4 + 3 < bb.length; i++) if (bb[i * 4 + 2]) {
    x0 = Math.min(x0, bb[i * 4]); y0 = Math.min(y0, bb[i * 4 + 1]); x1 = Math.max(x1, bb[i * 4] + bb[i * 4 + 2]); y1 = Math.max(y1, bb[i * 4 + 1] + bb[i * 4 + 3]);
  }
  return x1 > x0 ? Math.max(x1 - x0, (y1 - y0) * (f.ky || 1)) * (f.k || 1) : Math.max(f.w, f.h) * (f.k || 1);
}
function bossPics(F) {
  for (const [id, [src, tint, like, round]] of Object.entries(BOSS_PICS)) {
    const b = F[src];
    if (!b) continue;
    const e0 = picExt(F, src), e1 = like && F[like] ? picExt(F, like) : e0;
    F[id] = { ...b, src: b.src || src, k: (b.k || 1) * Math.min(1.6, e0 > 0 ? e1 / e0 : 1), noTile: true, ...(tint ? { tint } : {}), ...(round ? { round: true } : {}) };
    if (round) ROUND.ids.add(id);
  }
}

// ---- the timelines ----
// An entry: t (its kind), name (on the cast bar and banner), cast (s), its own knobs; line: the boss's words as it casts.
// A boss: theme, gap (s between one blow's end and the next cast, by phase), first (s after it stands), P (its blows by phase: the
// first of a later phase is cast as that phase begins, then the rest rotate), enrage (the soft enrage's name).
const AD = (name, cast, o = {}) => ({ t: 'adds', name, cast, n: 2, kind: 'shield', sec: 22, ...o });
const TE = (name, cast, o = {}) => ({ t: 'tether', name, cast, to: 'raider', need: 7, sec: 9, ...o });
const PO = (name, cast, o = {}) => ({ t: 'pools', name, cast, n: 3, ...o });
// (레이드 감사 2026-12-14 새 기믹) 카운터: 보스가 푸르게 빛나는 1초 안에 기절, 마비, 필살기로 끊으면 무력화. 놓치면 공대 전체가 맞는다
const CO = (name, cast, o = {}) => ({ t: 'counter', name, cast, win: 1.1, ...o });
// 분담: 피할 수 없는 일격을 금빛 원 n개에 나눠 서서 받는다. 원 밖은 혼자 다 맞고, 원 하나에 몰리면 그 원이 무겁다
const SO = (name, cast, o = {}) => ({ t: 'soak', name, cast, n: 4, r: 1.6, ...o });
// 레이드 감사 E-3 새 기믹: 무기 읽기(머리 위 그림으로 안/밖을 읽고 장판은 마지막 1.2초에만), 엇갈린 표식(산개와 모이기를 한꺼번에),
// 기억 순서(숫자를 보여 주고 감춘 뒤 그 순서대로), 업화 넘기기(몸을 부딪쳐 넘기는 낙인), 빛 운반(빛을 든 이 곁만 안전), 바닥 붕괴(한동안 허공)
const WR = (name, cast, o = {}) => ({ t: 'weapon', name, cast, ...o });
const XM = (name, cast, o = {}) => ({ t: 'cross', name, cast, n: 3, r: 2, ...o });
const MEM = (name, cast, o = {}) => ({ t: 'memory', name, cast, n: 4, ...o });
const PA = (name, cast, o = {}) => ({ t: 'pass', name, cast, sec: 10, ...o });
const LI = (name, cast, o = {}) => ({ t: 'light', name, cast, n: 3, ...o });
const FC = (name, cast, o = {}) => ({ t: 'collapse', name, cast, ...o });

export const RAID_MECH = {
  // 사흉수탑: each floor's 사흉 its own beast's nature, 혼돈 at the top all four and its own chaos.
  raid_sahyung: {
    floors: [
      { theme: 'earth', gap: [7], first: 5, P: [[TW('도올의 땅울림', 4, { n: 3, line: '엄니로 땅을 찢는다! 버텨 보아라!' }), Z('엄니 회오리', 3.2, 'inout', { line: '도올의 엄니가 돈다!' })]] },
      { theme: 'wind', gap: [7], first: 5, P: [[Z('궁기의 교차 돌진', 3, 'lines', { n: 3, line: '바람보다 빠르게 꿰뚫어 주마!' }), SP('날개 깃 표식', 4, { line: '깃털 하나하나가 칼날이다!' })]] },
      { theme: 'maw', gap: [7], first: 5, P: [[{ t: 'devour', name: '도철의 탐식', cast: 3.5, n: 3, r: 3, line: '모두 이리 오너라! 한입에 삼키마!' }, BU('아귀 물기', 3, { line: '네가 제일 맛있겠구나!' })]] },
    ],
    lord: {
      theme: 'chaos', gap: [13, 11, 9.5], first: 6, enrage: '사흉의 종말',
      P: [
        [Z('혼돈의 뒤틀림', 5, 'safe1', { line: '어디가 안전할까? 혼돈도 모른다!' }), SP('사흉 낙인', 4, { line: '흩어져라, 흩어져 불타라!' }), BU('혼돈의 일격', 3.2), TW('도올의 탑', 4.5, { n: 4, line: '도올의 발굽이 땅을 울린다!' })],
        [DPS('혼돈의 껍질', 14, { line: '껍질을 깨 보아라. 못 깨면 모두 뒤틀린다!' }), AD('사흉의 권속', 3, { n: 2, kind: 'shield', line: '권속들아, 나를 감싸라!' }), Z('궁기의 날개', 3.2, 'lines', { n: 3 }),
          { t: 'devour', name: '도철의 아가리', cast: 3.5, n: 3, r: 3, line: '도철의 아가리가 열린다!' }, Z('혼돈의 뒤틀림', 4.5, 'safe1'), SP('사흉 낙인', 3.6)],
        [SH('혼돈의 소용돌이', 3, { R: 12, line: '세상의 끝이 좁아진다!' }), DPS('사흉 합일', 13, { line: '넷이 하나가 된다!' }), TW('도올의 탑', 4, { n: 4 }), Z('혼돈의 뒤틀림', 4, 'safe1'),
          { t: 'devour', name: '도철의 아가리', cast: 3.2, n: 3, r: 3 }, Z('궁기의 날개', 2.8, 'lines', { n: 4 }), BU('혼돈의 일격', 3)],
      ],
    },
  },
  raid_asura: {
    theme: 'blade', gap: [13, 11, 9.5], first: 6, enrage: '수라도 개문',
    P: [
      [Z('육비 연참', 3.4, 'arms', { line: '첫째 팔부터 차례로 베어 주마!' }), BU('수라 참격', 3, { line: '너부터 베겠다!' }), Z('수라 내려찍기', 3, 'inout', { line: '안이냐, 밖이냐!' }), SP('피의 맹세', 4, { line: '피로 맹세하라!' })],
      [DPS('금강신 보호막', 14, { line: '금강의 몸을 깨 보아라!' }), Z('육비 연참', 3, 'arms', { step: 0.55 }), ST('수라의 포옹', 4, { on: 'raider', line: '하나로 모여 내 품에 안겨라!' }), Z('수라 휘감기', 3, 'outin'),
        BU('수라 참격', 2.8), TW('여섯 팔의 탑', 4.2, { n: 4, line: '여섯 팔이 하늘을 받친다!' })],
      [DPS('아수라 각성', 13, { line: '여섯 팔 모두 깨어난다!' }), Z('천수 난무', 3, 'arms', { step: 0.5, twice: true, line: '천 개의 팔이다!' }), SP('피의 맹세', 3.5, { n: 5 }), Z('수라 내려찍기', 2.6, 'inout'),
        ST('수라의 포옹', 3.6, { on: 'hero' }), BU('수라 참격', 2.6)],
    ],
  },
  raid_amheuk: {
    theme: 'dark', gap: [13, 11, 9.5], first: 6, enrage: '영원한 밤',
    P: [
      [Z('개기일식', 5, 'lit', { n: 3, line: '해를 가린다. 빛을 찾아 기어라!' }), SP('어둠의 낙인', 4, { line: '어둠이 너희를 갈라놓는다!' }), BU('칠흑의 일격', 3), Z('그림자 분신', 4, 'clones', { n: 3, line: '나의 그림자들이여, 나를 따라 하라!' })],
      [AD('어둠의 사도', 3, { n: 2, kind: 'heal', line: '사도들이여, 나를 채워라!' }), Z('그림자 분신', 3.6, 'clones', { n: 3 }), Z('개기일식', 4.5, 'lit', { n: 3 }), ST('그림자 모으기', 4, { on: 'raider', line: '어둠 속에 모여라!' }),
        KN('암흑 파동', 3.6, { line: '어둠 밖으로 밀려나라!' }), TW('흑월의 탑', 4.2, { n: 4 })],
      [SH('영원한 밤', 3, { R: 12, line: '빛이 사라진다. 밤이 너희를 조인다!' }), DPS('암흑 결계', 13, { line: '결계를 깨지 못하면 어둠이 삼킨다!' }), Z('개기일식', 4.2, 'lit', { n: 2 }), Z('그림자 분신', 3.4, 'clones', { n: 4 }),
        SP('어둠의 낙인', 3.6, { n: 5 }), KN('암흑 파동', 3.2), BU('칠흑의 일격', 2.8)],
    ],
  },
  raid_abyss: {
    theme: 'blood', gap: [13, 11, 9.5], first: 6, enrage: '피의 홍수',
    P: [
      [PO('피웅덩이', 3, { n: 3, line: '제단이 피를 마신다!' }), TE('제물의 사슬', 3, { to: 'raider', line: '둘 중 하나는 제물이 된다!' }), TW('핏빛 탑', 4.5, { n: 4, line: '피의 탑에 몸을 바쳐라!' }), Z('뼈 감옥', 3.4, 'outin', { line: '뼈가 너희를 가둔다!' })],
      [DPS('피의 대의식', 14, { line: '의식을 막아 보아라!' }), KN('심연의 파도', 3.6, { line: '허공으로 떨어져라!' }), TE('제단의 사슬', 3, { to: 'boss', need: 9, line: '제단이 너를 부른다!' }), PO('피웅덩이', 3, { n: 3 }),
        BU('제단의 낫', 3), ST('피의 성배', 4, { on: 'hero', line: '성배에 피를 모아라!' })],
      [AD('제단의 망령', 3, { n: 2, kind: 'heal', line: '망령들이여, 피를 바쳐라!' }), TW('핏빛 탑', 4, { n: 4 }), KN('심연의 파도', 3.2), TE('제물의 사슬', 2.8, { to: 'raider' }), SP('피의 낙인', 3.6, { n: 5 }), PO('피웅덩이', 2.6, { n: 3 })],
    ],
  },
  raid_yonggung: {
    floors: [
      { theme: 'water', gap: [7], first: 5, P: [[Z('날치 돌격', 3, 'lines', { n: 2, line: '지느러미로 갈라 주마!' })]] },
      { theme: 'water', gap: [7], first: 5, P: [[SP('산성 거품', 4, { n: 3, line: '거품이 터진다!' })]] },
      { theme: 'water', gap: [7], first: 5, P: [[Z('영혼 소용돌이', 3.2, 'inout', { line: '혼들아, 돌아라!' })]] },
    ],
    lord: {
      theme: 'water', gap: [14, 12, 10], first: 6, enrage: '용궁 침몰',
      P: [
        [{ t: 'devour', name: '쇠 삼키기', cast: 3.5, n: 2, r: 3, line: '너희 칼부터 먹어 주마!' }, Z('산호 가시 반쪽', 3, 'half', { line: '가시가 솟는다!' }), BU('불가살 물기', 3)],
        [KN('대해일', 3.6, { line: '바다가 뒤집힌다!' }), TW('용궁의 기둥', 4.5, { n: 3 }), SP('산호 포자', 4, { n: 3 }), Z('산호 가시 반쪽', 2.8, 'half')],
        [DPS('불사의 껍질', 14, { line: '불가살은 죽지 않는다!' }), KN('대해일', 3.2), TW('용궁의 기둥', 4, { n: 3 }), SP('산호 포자', 3.6, { n: 4 }), Z('산호 가시 반쪽', 2.6, 'half')],
      ],
    },
  },
  // 이계의 문: 1층 강철 포격수(교차 포격, 조준 표식, 반쪽 베기, 신경 사슬), 꼭대기 기계 군주.
  raid_igye: {
    floors: [
      { theme: 'igye', gap: [7], first: 5, P: [[Z('일제 포격', 3, 'lines', { n: 3, line: '포신 정렬. 사선을 가른다.' }), SP('조준 표식', 4, { n: 4, line: '표적 확인. 흩어져도 소용없다.' }),
        Z('포신 반쪽 소사', 3, 'half', { line: '사각은 없다.' }), TE('신경 사슬', 3, { to: 'raider', line: '둘을 묶어 함께 날려 주마.' })]] },
    ],
    lord: {
      theme: 'igye', gap: [13, 11, 9.5], first: 6, enrage: '이계 융합',
      P: [
        [Z('강철 팔 휩쓸기', 3.2, 'outin', { line: '팔이 닿는 곳은 모두 고철이다!' }), TW('공명 기둥', 4.5, { n: 4, line: '공명 기둥을 세운다. 막지 못하면 탑이 울린다!' }), BU('기계 주먹', 3, { line: '분쇄한다!' }), SP('조준 표식', 4)],
        [AD('이계 전투체', 3, { n: 3, kind: 'shield', unit: 'ct_space', line: '전투체 출격! 나를 보호하라!' }), KN('충격파 방출', 3.6, { line: '출력 개방! 날아가라!' }), Z('레이저 교차 사격', 3, 'lines', { n: 4 }),
          ST('중력 집속', 4, { on: 'raider', line: '한곳에 모아 짓눌러 주마!' }), Z('강철 팔 휩쓸기', 2.8, 'inout')],
        [SH('차원 붕괴', 3, { R: 12, line: '틈이 무너진다. 세상이 좁아진다!' }), DPS('과부하 방벽', 13, { line: '방벽 출력 최대. 뚫지 못하면 모두 녹는다!' }), Z('궤도 폭격', 4, 'safe1', { line: '궤도 폭격 좌표 전송!' }),
          TW('공명 기둥', 4, { n: 4 }), SP('조준 표식', 3.6, { n: 5 }), BU('기계 주먹', 2.8)],
      ],
    },
  },
  raid_hell: {
    theme: 'hell', gap: [14, 12, 10], first: 6, enrage: '지옥문 개방',
    P: [
      [TW('아홉 머리 불기둥', 4.5, { n: 4, line: '아홉 머리가 불을 뿜는다!' }), Z('쌍낫 가르기', 3, 'half', { line: '쌍낫이 지하국을 가른다!' }), BU('대적의 낫', 3)],
      [AD('옥졸 호위', 3, { n: 2, kind: 'shield', line: '옥졸들아, 나를 지켜라!' }), SP('업화', 4, { n: 4, line: '업화에 타올라라!' }), Z('지옥문 회오리', 3.2, 'inout'), Z('쌍낫 가르기', 2.8, 'half')],
      [DPS('지옥불 결계', 14, { line: '결계 속에서 지옥불이 끓는다!' }), ST('지하국의 사슬', 4, { on: 'raider' }), TW('아홉 머리 불기둥', 4, { n: 4 }), Z('쌍낫 가르기', 2.6, 'half'), SP('업화', 3.6, { n: 5 })],
    ],
  },
  // 백귀야행 (2026-12-09): 오타케마루 — 세 명검(칼날)의 줄 베기·분신·벼락, 초우황 — 정원의 가시·포자·독꽃(대지).
  raid_otake: {
    theme: 'blade', gap: [13, 11, 9], first: 6, enrage: '삼명검 합일',
    P: [
      [Z('무영도 일섬', 3, 'lines', { n: 3, line: '그림자 없는 칼이다. 줄 밖으로 피해 보아라!' }), BU('멸화검 내려베기', 3, { line: '너부터 태워 베겠다!' }), Z('섬뢰창 회전', 3.2, 'inout', { line: '창이 돈다. 안이냐, 밖이냐!' }), SP('뇌공신의 낙뢰', 4, { line: '벼락이 너희를 고른다!' })],
      [AD('날아다니는 명검', 3, { n: 3, kind: 'shield', line: '명검들아, 주인을 지켜라!' }), Z('그림자 분신', 3.6, 'clones', { n: 3, line: '어느 것이 나일까?' }), TE('칼끈 묶기', 3, { to: 'raider', line: '둘을 한 칼에 베어 주마!' }),
        Z('무영도 일섬', 2.8, 'lines', { n: 4 }), TW('뇌공신의 탑', 4.2, { n: 4, line: '하늘의 기둥을 받쳐라!' }), BU('멸화검 내려베기', 2.8)],
      [DPS('삼명검 결계', 13, { line: '세 칼이 하나 된다. 깨지 못하면 모두 벤다!' }), Z('천검 난무', 3, 'arms', { step: 0.5, twice: true, line: '천 개의 칼날이다!' }), SP('뇌공신의 낙뢰', 3.4, { n: 5 }), Z('그림자 분신', 3.2, 'clones', { n: 4 }),
        KN('섬뢰창 폭풍', 3.2, { line: '날아가라!' }), Z('섬뢰창 회전', 2.6, 'outin'), BU('멸화검 내려베기', 2.6)],
    ],
  },
  // 풍문의 레이드 (2026-12-14): 봉인을 깬 구미호. 꼬리 셋(인 맺기 순서, 꼬리 휘두르기, 여우 구슬), 여섯(불구미호 분신 호위, 그림자 분신, 봉인 사슬·기둥),
  // 아홉(봉인진 수축, 요기의 결계, 꼬리 구슬 분담, 포효). 불빛은 여우불 (theme fire)
  raid_gumiho: {
    theme: 'fire', gap: [13, 11, 9], first: 6, enrage: '천 년 요기 폭주',
    P: [
      [MEM('봉인 인 맺기', 3.4, { n: 4, line: '봉인을 맺던 순서를 기억하느냐? 틀리면 그 자리에서 탄다!' }), Z('꼬리 휘두르기', 3.2, 'half', { line: '꼬리 한 번에 숲 반쪽이 쓸린다!' }),
        BU('여우불 일격', 3, { line: '너부터 태워 주마!' }), SP('여우 구슬', 4, { n: 4, line: '구슬이 너희를 골랐다!' })],
      [AD('불구미호 분신', 3, { n: 3, kind: 'shield', unit: 'y400800', line: '새끼들아, 나를 감싸라!' }), Z('그림자 분신', 3.6, 'clones', { n: 3, line: '꼬리 여섯, 몸도 여섯이다!' }),
        TE('봉인 사슬', 3, { line: '너희를 묶던 사슬로 너희를 묶어 주마!' }), TW('봉인 기둥', 4.5, { n: 4, line: '봉인 기둥이 선다. 막지 못하면 터진다!' }), Z('꼬리 휘두르기', 2.8, 'half'), BU('여우불 일격', 2.8)],
      [SH('봉인진 수축', 3, { R: 12, line: '봉인진이 너희를 가둔다!' }), DPS('아홉 꼬리의 요기', 13, { line: '아홉 꼬리의 요기다. 깨지 못하면 모두 홀린다!' }), SO('꼬리 구슬 폭발', 4.2, { n: 4, line: '구슬 넷이 떨어진다. 나눠 받아 보아라!' }),
        KN('요호의 포효', 3.4, { line: '날아가라!' }), Z('그림자 분신', 3.2, 'clones', { n: 4 }), SP('여우 구슬', 3.4, { n: 5 }), BU('여우불 일격', 2.6)],
    ],
  },
  raid_choou: {
    theme: 'earth', gap: [13, 11, 9], first: 6, enrage: '정원의 만개',
    P: [
      [PO('독꽃 웅덩이', 3, { n: 3, line: '꽃이 독을 흘린다!' }), Z('가시 뿌리', 3.2, 'half', { line: '정원 반쪽이 가시로 덮인다!' }), BU('여황의 채찍', 3, { line: '무릎 꿇어라!' }), TW('꽃봉오리 탑', 4.5, { n: 4, line: '봉오리가 맺힌다. 막지 못하면 터진다!' })],
      [AD('새론과 유우카', 3, { n: 2, kind: 'heal', line: '새론, 유우카, 나를 돌보아라!' }), PULL('넝쿨 당기기', 3.4, { line: '넝쿨이 너희를 끌어온다!' }), SP('꽃가루 표식', 4, { n: 4, line: '꽃가루가 몸에 붙는다!' }),
        Z('가시 뿌리', 2.8, 'half'), ST('꽃잎 감싸기', 4, { on: 'raider', line: '모여라, 꽃잎 속으로!' }), PO('독꽃 웅덩이', 3, { n: 4 })],
      [SH('정원의 가시 울타리', 3, { R: 12, line: '정원이 닫힌다!' }), DPS('만개의 꽃', 13, { line: '꽃이 다 피면 모두 거름이 된다!' }), TW('꽃봉오리 탑', 4, { n: 4 }), Z('가시 뿌리', 2.6, 'half'),
        SP('꽃가루 표식', 3.4, { n: 5 }), PO('독꽃 웅덩이', 2.8, { n: 4 }), BU('여황의 채찍', 2.6)],
    ],
  },
  // 천축 깊은 곳 (2026-12-09): 바수키 — 할라할라 독 웅덩이, 똬리 조이기(안팎), 독의 탑, 바다 젓기(넉백), 고행승·아수라 호위.
  raid_vasuki: {
    theme: 'venom', gap: [13, 11, 9], first: 6, enrage: '할라할라 범람',
    P: [
      [PO('할라할라 웅덩이', 3, { n: 3, line: '독이 흘러넘친다!' }), Z('똬리 조이기', 3.2, 'outin', { line: '내 몸이 너희를 감는다. 밖으로 나가 보아라!' }), BU('독니', 3, { line: '너부터 물어 주마!' }), SP('독 비늘', 4, { n: 4, line: '비늘이 너희에게 박힌다!' })],
      [AD('고행승의 주문', 3, { n: 3, kind: 'heal', unit: 'df_sadhu', line: '고행승들아, 나를 위해 외어라!' }), KN('바다 젓기', 3.6, { line: '바다를 젓던 그날처럼 휘저어 주마!' }), TW('독의 탑', 4.5, { n: 4, line: '독이 탑으로 솟는다. 막지 못하면 터진다!' }),
        Z('똬리 조이기', 2.8, 'inout'), PO('할라할라 웅덩이', 3, { n: 4 }), ST('독안개 모으기', 4, { on: 'raider', line: '한곳에 모여 함께 녹아라!' })],
      [SH('뱀왕의 똬리', 3, { R: 12, line: '똬리가 좁혀 온다!' }), DPS('푸른 목의 독', 13, { line: '시바도 삼키지 못한 독이다. 깨지 못하면 모두 녹는다!' }), AD('아수라 호위', 3, { n: 2, kind: 'shield', unit: 'df_asura', line: '아수라여, 칼을 뽑아라!' }),
        TW('독의 탑', 4, { n: 4 }), SP('독 비늘', 3.4, { n: 5 }), PO('할라할라 웅덩이', 2.8, { n: 4 }), BU('독니', 2.6)],
    ],
  },
  // 새 레이드 다섯 (2026-12-19): 보스마다 앞의 레이드에 없던 짝 — 진여왕지주는 사슬과 당기기와 웅덩이(묶고 끌어 녹이기), 용마는 줄 돌진과
  // 넉백과 물기둥(달리는 짐승), 수화 늑대왕은 층마다 제 성질(피, 얼음, 불)과 꼭대기의 무리 치유와 사냥 사슬, 청린 용장은 어둠 속 금빛 칸과
  // 해류(물의 감옥, 대해류), 수호천장은 별빛 장막(빛 웅덩이)과 천수 창무(팔)와 하늘 문 기둥.
  raid_jiju: {
    theme: 'web', gap: [14, 12, 10], first: 6, enrage: '천 갈래 거미줄',
    P: [
      [TE('거미줄 묶기', 3, { to: 'raider', line: '둘을 한 실로 묶어 주마!' }), PULL('거미줄 당기기', 3.4, { line: '실을 감는다. 이리 오너라!' }), BU('여왕의 독니', 3, { line: '너부터 녹여 주마!' })],
      [AD('새끼 거미', 3, { n: 3, kind: 'shield', unit: 'y316509', line: '새끼들아, 어미를 감싸라!' }), PO('독 웅덩이', 3, { n: 3, line: '독이 고인다!' }), SP('알주머니', 4, { n: 3, line: '알이 너희 몸에 붙었다!' }),
        TE('거미줄 묶기', 2.8, { to: 'raider' }), PULL('거미줄 당기기', 3.2)],
      [DPS('고치 껍질', 14, { line: '고치가 굳으면 모두 녹는다!' }), PULL('거미줄 당기기', 3), PO('독 웅덩이', 2.8, { n: 4 }), SP('알주머니', 3.6, { n: 4 }), BU('여왕의 독니', 2.8), TE('거미줄 묶기', 2.6, { to: 'raider' })],
    ],
  },
  raid_yongma: {
    theme: 'wind', gap: [14, 12, 10], first: 6, enrage: '주인 없는 하늘',
    P: [
      [Z('용마 돌진', 3, 'lines', { n: 3, line: '비켜라, 발굽이 간다!' }), KN('뒷발차기', 3.6, { line: '저리 날아가라!' }), BU('발굽 내려찍기', 3)],
      [Z('갈지자 질주', 3, 'lines', { n: 4, line: '바람처럼 꺾어 달린다!' }), TW('용소의 물기둥', 4.5, { n: 3, line: '용소의 물이 솟는다!' }), Z('갈기 회오리', 3.2, 'inout'), SP('번개 갈기', 4, { n: 4 })],
      [SH('용소의 물안개', 3, { R: 12, line: '안개가 황무지를 덮는다!' }), DPS('용마의 비상', 14, { line: '날개가 돋는다. 막지 못하면 모두 짓밟힌다!' }), Z('용마 돌진', 2.8, 'lines', { n: 4 }),
        KN('뒷발차기', 3.2), TW('용소의 물기둥', 4, { n: 4 }), BU('발굽 내려찍기', 2.8)],
    ],
  },
  raid_suhwa: {
    floors: [
      { theme: 'blood', gap: [7], first: 5, P: [[Z('붉은 발톱', 3, 'half', { line: '발톱 반쪽에 쓸려라!' }), SP('핏자국', 4, { n: 3, line: '피 냄새를 묻혀 주마!' })]] },
      { theme: 'water', gap: [7], first: 5, P: [[KN('눈보라 포효', 3.6, { line: '얼음 바람에 날아가라!' }), Z('얼음 송곳니', 3.2, 'inout')]] },
      { theme: 'fire', gap: [7], first: 5, P: [[TW('불꽃 갈기', 4.5, { n: 3, line: '갈기의 불을 받아라!' }), Z('화염 돌진', 3, 'lines', { n: 2 })]] },
    ],
    lord: {
      theme: 'moon', gap: [13, 11, 9.5], first: 6, enrage: '만월의 사냥',
      P: [
        [Z('월광 할퀴기', 3.2, 'half', { line: '달빛이 닿는 반쪽은 내 사냥터다!' }), Z('늑대 무리 돌격', 3, 'lines', { n: 3, line: '형제들아, 달려라!' }), BU('늑대왕의 송곳니', 3, { line: '네 목덜미다!' }), SP('달빛 표식', 4, { line: '달이 너희를 비춘다. 흩어져 보아라!' })],
        [AD('늑대 무리', 3, { n: 3, kind: 'heal', unit: 'y315011', line: '형제들아, 내 상처를 핥아라!' }), Z('보름달 포효', 3.2, 'inout', { line: '달을 보고 울어라!' }), TE('사냥 사슬', 3, { to: 'raider', line: '둘 중 하나는 내 먹이다!' }),
          Z('그림자 늑대', 3.6, 'clones', { n: 3, line: '어느 그림자가 나일까!' }), TW('달빛 기둥', 4.2, { n: 4, line: '달빛 기둥을 받쳐라!' }), BU('늑대왕의 송곳니', 2.8)],
        [SH('그믐의 어둠', 3, { R: 12, line: '달이 숨는다. 어둠이 조여 온다!' }), DPS('만월 변신', 13, { line: '보름달이 찼다. 깨지 못하면 모두 찢긴다!' }), Z('월광 할퀴기', 2.6, 'half'),
          Z('늑대 무리 돌격', 2.8, 'lines', { n: 4 }), SP('달빛 표식', 3.4, { n: 5 }), TE('사냥 사슬', 2.8, { to: 'raider' }), BU('늑대왕의 송곳니', 2.6)],
      ],
    },
  },
  raid_cheongrin: {
    theme: 'water', gap: [13, 11, 9], first: 6, enrage: '용궁 대해일',
    P: [
      [Z('청린 창격', 3, 'lines', { n: 3, line: '삼지창 셋이 바다를 가른다!' }), Z('해류 소용돌이', 3.2, 'outin', { line: '바깥 물살부터 너희를 감는다!' }), BU('용장의 삼지창', 3, { line: '너부터 꿰어 주마!' }), SP('혼의 물방울', 4, { line: '혼이 물방울로 터진다!' })],
      [AD('바다영혼의 몸', 3, { n: 2, kind: 'heal', unit: 'y617103', line: '바다의 혼들아, 나를 채워라!' }), KN('대해류', 3.6, { line: '해류에 휩쓸려 가라!' }), Z('물의 감옥', 4.4, 'safe1', { line: '빠져나갈 틈은 하나뿐이다!' }),
        ST('혼 모으기', 4, { on: 'raider', line: '한곳에 모여 가라앉아라!' }), TW('용궁의 기둥', 4.2, { n: 4, line: '용궁의 기둥을 받쳐라!' }), Z('청린 창격', 2.8, 'lines', { n: 4 })],
      [SH('심해의 압력', 3, { R: 12, line: '바다가 너희를 짓누른다!' }), DPS('청린 갑주', 13, { line: '갑주를 깨지 못하면 모두 가라앉는다!' }), Z('물의 감옥', 4, 'safe1'), KN('대해류', 3.2),
        SP('혼의 물방울', 3.4, { n: 5 }), Z('청린 창격', 2.6, 'lines', { n: 4 }), BU('용장의 삼지창', 2.6)],
    ],
  },
  raid_svarga: {
    theme: 'star', gap: [13, 11, 9], first: 6, enrage: '하늘 문 닫힘',
    P: [
      [Z('천창 일섬', 3, 'lines', { n: 3, line: '하늘의 창이 땅을 꿰뚫는다!' }), Z('별빛 장막', 4.6, 'lit', { n: 3, line: '별빛을 거둔다. 빛을 찾아라!' }), BU('수호천장의 창', 3, { line: '문을 넘보는 자부터!' }), TW('하늘 문 기둥', 4.5, { n: 4, line: '하늘 문의 기둥을 받쳐라!' })],
      [AD('스바르가의 아수라', 3, { n: 2, kind: 'shield', unit: 'df_asura', line: '아수라여, 문을 지켜라!' }), KN('천풍', 3.6, { line: '하늘 바람에 떨어져라!' }), Z('천수 창무', 3, 'arms', { line: '천 개의 창이 차례로 내린다!' }),
        SP('별똥 표식', 4, { n: 4, line: '별똥이 너희를 고른다!' }), Z('별빛 장막', 4.2, 'lit', { n: 3 }), BU('수호천장의 창', 2.8)],
      [SH('하늘 문 닫힘', 3, { R: 12, line: '문이 닫힌다. 하늘이 좁아진다!' }), DPS('인드라의 가호', 13, { line: '인드라의 가호다. 깨지 못하면 모두 떨어진다!' }), Z('천수 창무', 2.8, 'arms', { step: 0.5, twice: true }),
        TW('하늘 문 기둥', 4, { n: 4 }), SP('별똥 표식', 3.4, { n: 5 }), Z('천창 일섬', 2.6, 'lines', { n: 4 }), BU('수호천장의 창', 2.6)],
    ],
  },
  raid_heaven: {
    theme: 'sky', gap: [14, 12, 10], first: 6, enrage: '천지개벽',
    P: [
      [SP('천벌 낙뢰', 4, { n: 4, line: '하늘의 벌을 받아라!' }), Z('구름 결계', 3.2, 'inout', { line: '구름 안이냐, 밖이냐.' }), TW('선계의 문', 4.5, { n: 3 })],
      [AD('선계의 수호천', 3, { n: 2, kind: 'heal', unit: 'rx_angel', line: '수호천들이여, 내려와 나를 지켜라.' }), KN('천풍', 3.6, { line: '하늘 바람에 날아가라.' }), Z('백두의 검기', 3, 'half'), BU('선인의 일장', 3), SP('천벌 낙뢰', 3.6, { n: 5 })],
      [DPS('백두의 심판', 14, { line: '하늘의 심판이다. 버틸 수 있겠느냐.' }), TW('선계의 문', 4, { n: 4 }), Z('구름 결계', 2.8, 'outin'), SP('천벌 낙뢰', 3.4, { n: 5 }), Z('백두의 검기', 2.6, 'half')],
    ],
  },
};
// The older raids (up to 아이라바타 and the week's beast): a lighter version of the same — a cleave or in/out with a cast bar, then from
// the middle rungs a spread, and from the high ones towers. No DPS check, adds nor tether; their blows × MECH.light.
const OLD_THEME = { raid_boar: 'earth', raid_tiger: 'earth', raid_goblin: 'earth', raid_hydra: 'fire', raid_sorcerer: 'dark', raid_sea: 'water', raid_fire: 'fire',
  raid_wukong: 'wind', raid_musin: 'blade', raid_brit: 'dark', raid_varuna: 'water', raid_agni: 'fire', raid_airavata: 'sky', raid_gwoe: 'earth' };
// (2차 개편 2026-12-12: 예전 레이드 14개가 모두 '대격·회오리·표식·기둥' 한 벌이었다. 보스마다 제 기믹, 세 단계, 소프트 광폭화 이름)
const OLD_TL = {
  raid_boar: [[Z('멧돼지 돌진', 3.4, 'lines', { n: 2, line: '꿀꿀! 들이받는다!' }), Z('엄니 휘두르기', 3.4, 'half')], [Z('땅 구르기', 3.4, 'inout', { line: '발을 구른다!' })], [Z('멧돼지 돌진', 3, 'lines', { n: 3 })], '성난 멧돼지'],
  raid_tiger: [[Z('산군의 할퀴기', 3.4, 'half', { line: '어흥!' }), Z('산군의 도약', 3.4, 'lines', { n: 2 })], [Z('산군의 포효', 3.4, 'inout', { line: '산이 운다!' })], [Z('산군의 할퀴기', 3, 'half')], '산의 분노'],
  raid_goblin: [[Z('방망이 내려찍기', 3.4, 'half', { line: '뚝딱!' }), SP('도깨비불', 4.2, { n: 3, line: '불 받아라!' })], [Z('도깨비 분신', 3.6, 'clones', { n: 2, line: '나도 나, 저것도 나!' })], [Z('방망이 회오리', 3.2, 'inout')], '도깨비 난장'],
  raid_hydra: [[Z('세 갈래 불길', 3.4, 'lines', { n: 3, line: '세 머리가 함께 뿜는다!' }), Z('꼬리 휘두르기', 3.4, 'half')], [PO('독 웅덩이', 3, { n: 2, line: '독이 고인다!' })], [Z('세 머리 회오리', 3.2, 'inout')], '세 머리의 격노'],
  raid_sorcerer: [[Z('흑마술 일식', 4.6, 'lit', { n: 3, line: '빛을 거둔다!' }), SP('저주 표식', 4.2, { n: 3 })], [Z('그림자 분신', 3.8, 'clones', { n: 3, line: '그림자들아!' })], [Z('어둠의 반쪽', 3.2, 'half')], '흑마술 폭주'],
  raid_sea: [[Z('해일', 3.4, 'half', { line: '바다가 일어선다!' }), Z('소용돌이', 3.4, 'inout')], [PO('물방울 감옥', 3, { n: 2 }), TW('파도 기둥', 4.4, { n: 3 })], [Z('해일', 3, 'half'), SP('물보라', 4, { n: 3 })], '바다의 분노'],
  raid_fire: [[TW('화령의 불기둥', 4.6, { n: 3, line: '불기둥에 몸을 던져라!' }), Z('불의 회오리', 3.4, 'outin')], [PO('불바다', 3, { n: 3, line: '땅이 끓는다!' })], [Z('불의 반쪽', 3, 'half'), SP('불씨', 4, { n: 3 })], '화령 폭발'],
  raid_wukong: [[Z('분신술', 3.8, 'clones', { n: 3, line: '털 한 올이 나 하나!' }), Z('여의봉 돌진', 3.4, 'lines', { n: 3 })], [Z('근두운 회오리', 3.2, 'inout', { line: '구름을 타고 돈다!' }), BU('여의봉 내려치기', 3.2)], [SP('금고아 표식', 4, { n: 4 }), Z('분신술', 3.4, 'clones', { n: 4 })], '대성의 난동'],
  raid_musin: [[Z('여섯 칼 춤', 3.6, 'arms', { line: '칼 여섯이 돈다!' }), Z('발도 일섬', 3.4, 'lines', { n: 3 })], [BU('무신의 일격', 3.2, { line: '너부터 벤다!' }), TW('무신의 기둥', 4.4, { n: 3 })], [Z('여섯 칼 춤', 3.2, 'arms', { step: 0.55 }), SP('검기', 4, { n: 4 })], '무신 각성'],
  raid_gwoe: [[Z('진묘수의 발굽', 3.4, 'half', { line: '무덤을 지킨다!' }), TW('수호 기둥', 4.6, { n: 4 })], [Z('땅 가르기', 3.4, 'lines', { n: 3 }), KN('무덤의 울림', 3.6)], [Z('진묘수의 발굽', 3, 'half'), SP('봉인 표식', 4, { n: 4 })], '무덤의 저주'],
  raid_varuna: [[KN('바다의 밀치기', 3.6, { line: '물러가라!' }), PO('조수 웅덩이', 3, { n: 3 })], [Z('해일', 3.4, 'half'), ST('물의 그물', 4.2, { on: 'raider', line: '그물에 모여라!' })], [KN('바다의 밀치기', 3.2), Z('조수 회오리', 3.2, 'outin')], '대해의 심판'],
  raid_brit: [[Z('가뭄의 일식', 4.6, 'lit', { n: 3, line: '물을 삼켰다. 빛도 삼킨다!' }), PO('독 웅덩이', 3, { n: 3 })], [Z('똬리', 3.4, 'outin', { line: '조인다!' }), SP('비늘 표식', 4.2, { n: 4 })], [Z('가뭄의 일식', 4.2, 'lit', { n: 2 }), BU('독니', 3)], '가뭄의 끝'],
  raid_agni: [[TW('아그니의 불기둥', 4.6, { n: 4, line: '불을 받들어라!' }), PO('불바다', 3, { n: 3 })], [SP('불의 낙인', 4.2, { n: 4 }), BU('화염 주먹', 3.2)], [SH('불의 고리', 3, { R: 11, line: '불이 너희를 조인다!' }), Z('불의 회오리', 3.2, 'inout')], '불의 신'],
  raid_airavata: [[Z('코끼리 돌진', 3.4, 'lines', { n: 3, line: '하늘 코끼리가 달린다!' }), KN('천둥 발굽', 3.6)], [TW('하늘의 기둥', 4.4, { n: 4 }), BU('상아 찌르기', 3.2)], [Z('코끼리 돌진', 3, 'lines', { n: 4 }), SP('번개 표식', 4, { n: 4 })], '천상의 진노'],
};
function oldTimeline(st) {
  const o = OLD_TL[st.id];
  if (o) {
    const [p1, p2, p3, enrage] = o;
    return { theme: OLD_THEME[st.id] || 'earth', gap: [13, 11, 9.5], first: 7, light: true, enrage, P: [p1, [...p2, ...p1], [...p3, ...p2, ...p1]] };
  }
  const n = st.boss && st.boss.name ? st.boss.name : '보스', lv = st.level || 1;
  const a = [Z(`${n}의 대격`, 3.4, 'half'), Z(`${n}의 회오리`, 3.4, 'inout')];
  if (lv >= 9) a.push(SP(`${n}의 표식`, 4.2, { n: 3 }));
  if (lv >= 13) a.push(TW(`${n}의 기둥`, 4.6, { n: 3 }));
  return { theme: OLD_THEME[st.id] || 'earth', gap: [14, 12, 10], first: 8, light: true, P: [a, a.slice().reverse(), a] };
}

// The first time each kind comes (in this save), a short word on how to meet it.
const HINTS = {
  zone: '붉게 차오르는 칸이 곧 맞는 칸입니다. 차기 전에 밖으로',
  half: '보스의 반쪽이 붉습니다. 반대편으로',
  inout: '안쪽 원이 먼저, 그다음 바깥 고리. 원 밖에 섰다가 곧바로 보스 품으로',
  outin: '바깥 고리가 먼저, 그다음 안쪽 원. 보스 품에 섰다가 곧바로 밖으로',
  lines: '숫자 순서대로 돌진합니다. 줄과 줄 사이로',
  arms: '팔이 숫자 순서대로 내려칩니다. 이미 지나간 곳으로 들어가세요',
  safe1: '금빛 한 군데만 안전합니다. 중간에 한 번 자리를 옮깁니다',
  lit: '어둠이 덮칩니다. 빛 웅덩이 안에 서세요',
  clones: '분신들이 보스를 가로질러 내려칩니다. 줄 사이로',
  spread: '보라 원이 붙은 이는 서로 떨어지세요. 내 원에 든 공대원이 다칩니다',
  stack: '금빛 고리 안에 함께 서서 나눠 맞으세요. 적으면 각자 더 아픕니다',
  tower: '빛기둥 안에 서서 막으세요. 금빛 기둥은 나의 몫, 비면 공대 전체가 다칩니다',
  buster: '보스가 노리는 이에게서 떨어지세요',
  dps: '보호막을 시간 안에 깨세요. 공대원의 칼은 잘 들지 않습니다. 못 깨면 공대가 무너집니다',
  adds: '표시된 권속부터 쓰러뜨리세요. 공대원의 칼은 잘 들지 않습니다',
  pull: '끌려간 뒤 곧바로 원 밖으로',
  devour: '끌려간 뒤 원 밖으로 나가 금빛 고리에 모이세요',
  knock: '밀려날 곳에 불길이나 허공이 없게, 보스 가까이 서세요',
  tether: '사슬로 묶인 이와 멀리 떨어져 사슬을 끊으세요',
  pools: '핏물이 점점 번집니다. 밟지 마세요',
  shrink: '가장자리가 좁혀 옵니다. 안쪽으로',
  counter: '보스가 푸르게 빛날 때 기절, 마비, 필살기로 끊으세요. 놓치면 공대 전체가 맞습니다',
  soak: '금빛 원에 고루 나눠 서세요. 원 밖은 혼자 다 맞습니다',
  raidwide: '피할 수 없는 공대 전체 피해입니다. 체력을 채워 두고, 이어 오는 강타에 대비하세요',
  weapon: '보스 머리 위가 푸른 빛이면 품으로, 붉은 불이면 밖으로. 장판은 마지막 순간에야 보입니다',
  cross: '보라 표식은 홀로 떨어지고, 금빛 고리에는 모두 모이세요. 보라 표식이 고리에 들면 모두 다칩니다',
  memory: '숫자를 외우세요. 숫자가 사라진 뒤 그 순서대로 터집니다',
  pass: '낙인은 몸을 부딪쳐 넘깁니다. 오래 들면 타들어 가고, 끝날 때 든 이 곁에 있으면 함께 터집니다',
  light: '빛을 든 이 곁에 서세요. 어둠이 세 번 덮칩니다',
  collapse: '갈라진 바닥이 무너져 한동안 허공이 됩니다. 들어가지 마세요',
  sig_objs: '보스의 큰 기술입니다. 조준 표식이 뜬 것을 시간 안에 모두 부수면 그로기, 못 부수면 큰일이 납니다',
  sig_towers: '봉인마다 정해진 수만큼 서세요. 하나라도 비면 실패합니다',
  sig_gauge: '보스를 감싼 막대를 시간 안에 깎으세요. 기절, 마비가 크게 깎습니다. 깨면 그로기',
  sig_order: '숫자를 외우세요. 숫자가 사라진 뒤 그 순서대로 깨어납니다. 깨어날 때 그 표식 위에 서고, 차례가 아닌 표식은 밟지 마세요',
  sig_bubble: '숨 쉴 곳은 금빛 원 하나뿐입니다. 밖에 서 있으면 즉사합니다',
  sig_sanct: '금빛 성역 안에 서세요. 밖에 서 있으면 즉사합니다',
};

// The raid leader's call on each (the raid is seen to read it), and what a raider says as it moves to it.
const CALLS = {
  half: ['반대편으로 빠져요!', '반쪽 장판! 뒤로!'], inout: ['안쪽 먼저 터져요, 밖에 있다가 들어와요!', '안 다음 밖!'], outin: ['바깥 먼저! 보스 품으로!', '밖 다음 안!'],
  lines: ['돌진 줄 사이로!', '줄 피해요, 숫자 순서!'], arms: ['팔 순서 봐요, 지나간 데로!', '숫자 따라 돌아요!'], safe1: ['금빛 칸으로! 한 번 옮겨요!', '안전 칸 하나뿐!'],
  lit: ['빛 웅덩이로!', '어두워져요, 빛 안으로!'], clones: ['분신 줄 사이로!', '그림자 줄 피해요!'],
  spread: ['표식 받은 사람 흩어져요!', '보라 원 서로 떨어져요!'], stack: ['금빛 고리로 다 모여요!', '모여서 나눠 맞아요!'], tower: ['탑 하나씩 들어가요!', '탑 비우면 다 죽어요!'],
  buster: ['탱 쪽에서 떨어져요!', '방패 일격 온다!'], dps: ['보호막 딜 몰아요!', '보호막 깨요 전부 딜!'], adds: ['권속부터 잡아요!', '표시된 놈 먼저!'],
  knock: ['보스 붙어요, 밀려나요!', '넉백! 가장자리 조심!'], pull: ['끌려가요, 바로 나와요!'], devour: ['끌려간 뒤 밖에서 모여요!'], tether: ['사슬 끊어요, 멀리!'],
  pools: ['핏물 밟지 마요!'], shrink: ['가장자리 좁혀 와요, 안으로!'], raidwide: ['전체 피해 와요, 힐 준비!', '피 채워요, 광역 와요!'],
  weapon: ['머리 위 봐요! 파랑은 안, 빨강은 밖!', '무기 읽어요!'], cross: ['보라는 빠지고 나머지 금빛으로!', '표식 섞였어요, 보라 떨어져요!'],
  memory: ['숫자 외워요!', '순서 기억해요, 1번부터!'], pass: ['낙인 받으면 바로 넘겨요!', '끝날 때 낙인 든 사람한테서 떨어져요!'],
  light: ['빛 든 사람한테 붙어요!', '어둠 와요, 빛으로!'], collapse: ['바닥 무너져요, 빠져요!', '갈라진 쪽 나와요!'],
  sig_objs: ['명검부터 부숴요! 나눠 붙어요!', '조준 표식 먼저 잡아요!'], sig_towers: ['봉인 하나에 둘씩!', '탑 비우면 다 피 1이에요!'],
  sig_gauge: ['막대 깎아요! 기절 넣어요!', '딜 몰아요, 못 깨면 끝나요!'], sig_order: ['숫자 외워요! 1번부터!', '순서 지켜요, 남의 표식 밟지 마요!'],
  sig_bubble: ['방울 안으로 다 들어와요!', '밖에 있으면 즉사예요!'], sig_sanct: ['성역 안으로! 나눠 들어가요!', '금빛 원 밖은 죽어요!'],
};
const SAYS = ['갑니다!', '자리 잡아요', '피해요!', '들어가요!', '빠질게요!', '확인!'];

const ONCE = new Set(['dps', 'adds', 'shrink', 'collapse']);

// ---------------------------------------------------------------- state
const G = () => A.G();
function W() { return G().war; }
/** The boss's timeline here (a tower floor's guardian its own). */
function timelineOf() {
  const g = G(), st = g.stage, d = RAID_MECH[st.id];
  if (d) {
    if (d.floors) return g.towerSt ? tierTimeline(d.floors[g.floor || 0] || null) : withSig(tierTimeline(d.lord), st.id);
    return withSig(tierTimeline(d), st.id);
  }
  return st.raid && OLD_THEME[st.id] ? withSig(tierTimeline(oldTimeline(st)), st.id) : null;
}
// 보스마다 새 기믹 하나씩 (레이드 감사 2026-12-14 E-4: 같은 원형만 돌아 보스끼리 차이가 없었다). [단계, 기믹]: 그 단계 목록의 맨 앞에 끼운다
const SIG = {
  raid_otake: [[1, CO('명검 세 자루', 3.6, { line: '세 자루가 한꺼번에 간다. 막아 보아라!' })], [1, WR('대통련 뽑기', 3.2)], [2, SO('삼명검 낙하', 4.2, { n: 4 })]],
  raid_asura: [[1, CO('아수라 돌진', 3.4, { line: '여섯 팔로 꿰뚫어 주마!' })], [2, MEM('육도 윤회', 3.4, { line: '어느 길이 먼저인지 기억하느냐?' })]],
  raid_sahyung: [[1, CO('혼돈의 돌격', 3.4, { line: '막을 수 있겠느냐!' })], [2, SO('네 짐승의 포효', 4, { n: 4 })]],
  raid_hell: [[1, CO('대적의 돌진', 3.4, { line: '지하국의 힘이다!' })], [1, WR('대적의 무기', 3.2, { line: '어느 손이 내려칠지 맞혀 보아라.' })], [2, SO('지옥문 붕괴', 4, { n: 4 })]],
  raid_heaven: [[1, SO('하늘 기둥', 4, { n: 4, line: '하늘을 받쳐 보아라.' })], [2, CO('선인의 장풍', 3.4)], [2, XM('천벌 표식', 4.2)]],
  raid_yonggung: [[0, SO('용궁의 해일', 4.2, { n: 3, line: '물결을 나눠 받아라!' })]],
  raid_abyss: [[1, SO('피의 제물', 4, { n: 4, line: '피를 바쳐라!' })], [1, PA('업화 낙인', 2.4, { line: '타오르는 낙인을 받아라.' })], [2, CO('제단의 일격', 3.2)], [2, FC('제단 붕괴', 3.6)]],
  raid_amheuk: [[1, CO('어둠의 돌진', 3.4)], [1, LI('흑월의 등불', 3, { line: '빛은 하나뿐이다.' })], [2, SO('흑염 분담', 4, { n: 4 })]],
  raid_igye: [[1, SO('궤도 폭격', 4, { n: 4, line: '좌표 고정. 포격 개시.' })], [2, CO('기계 군주의 돌격', 3.2)], [2, FC('궤도 붕괴', 3.6)]],
  raid_gumiho: [[1, CO('여우 구슬 되받기', 3.4, { line: '구슬을 되받아 보아라!' })], [2, PA('요기 낙인', 2.4, { line: '요기를 나눠 지고 버텨 보아라.' })]],
  raid_choou: [[1, SO('꽃잎 폭풍', 4, { n: 4 })], [2, CO('초우황의 돌진', 3.2)], [2, XM('꽃잎 표식', 4.2)]],
  raid_vasuki: [[1, CO('뱀왕의 돌진', 3.4)], [1, PA('할라할라 낙인', 2.4, { line: '독을 나눠 마셔라.' })], [2, SO('독 분담', 4, { n: 4 })]],
  raid_jiju: [[1, CO('여왕의 도약', 3.4, { line: '실을 타고 내려간다!' })], [2, SO('알집 터뜨리기', 4, { n: 3, line: '알집이 터진다. 나눠 받아 보아라!' })]],
  raid_yongma: [[1, CO('하늘 질주', 3.4, { line: '막을 수 있겠느냐!' })], [2, MEM('아기장수의 발자국', 3.4, { line: '주인의 발자국을 기억하느냐?' })]],
  raid_suhwa: [[1, CO('늑대왕의 도약', 3.4, { line: '달을 등지고 뛰어든다!' })], [1, PA('피의 사냥 낙인', 2.4, { line: '사냥감의 표식을 넘겨 보아라.' })], [2, SO('만월 분담', 4, { n: 4 })]],
  raid_cheongrin: [[1, WR('용장의 자세', 3.2, { line: '창이냐, 방패냐. 읽어 보아라.' })], [1, LI('초롱아귀의 불빛', 3, { line: '불빛은 하나뿐이다.' })], [2, CO('용장의 돌격', 3.2)]],
  raid_svarga: [[1, XM('별자리 표식', 4.2, { line: '별자리를 읽어라!' })], [1, CO('천장의 돌격', 3.4)], [2, FC('별빛 모래 붕괴', 3.6)]],
  raid_wukong: [[1, CO('여의봉 돌진', 3.4, { line: '막아 봐라!' })], [2, MEM('분신 술법', 3.4, { line: '어느 놈이 진짜일까?' })]], raid_musin: [[1, WR('무신의 자세', 3.2)], [2, CO('무신의 돌진', 3.2)]], raid_agni: [[2, SO('불의 비', 4, { n: 3 })]],
  raid_airavata: [[2, SO('하늘 코끼리의 발', 4, { n: 3 })]], raid_brit: [[1, CO('마왕의 돌격', 3.4)], [2, LI('마왕의 그림자', 3)]], raid_varuna: [[2, SO('대해일', 4, { n: 3 })]],
};
function withSig(tl, id) {
  if (!tl || !SIG[id]) return tl;
  const P = tl.P.map(a => a.slice());
  for (const [ph, d] of SIG[id]) { const i = Math.min(ph, P.length - 1); P[i].splice(i > 0 ? 1 : 0, 0, d); }
  return { ...tl, P };
}
// 레이드 난이도 (2차 개편, FF/WoW식): 영웅부터 두 번째 단계 뒤로 공대 전체 피해(힐 점검)가 끼고, 신화의 마지막 단계는 장판과 표식이 한꺼번에
// (with: 두 기믹을 동시에), 그 단계의 탑과 밀치기도 겹친다. tier: 'hero'|'myth'인 항목은 그 난이도부터.
const DIFF_RANK = { normal: 0, hero: 1, myth: 2 };
const RW_NAME = { fire: '불바다', earth: '대지 진동', wind: '폭풍의 숨', maw: '굶주린 포효', web: '천 갈래 독실', chaos: '혼돈의 파동', blade: '칼바람', dark: '어둠의 물결', blood: '피의 홍수',
  water: '해일', hell: '지옥불 분출', sky: '천벌', igye: '차원 붕괴', venom: '독무', moon: '만월의 포효', star: '별비' };
function tierTimeline(tl) {
  if (!tl) return tl;
  const rank = DIFF_RANK[(A.raidDiff && A.raidDiff().id) || 'normal'] || 0, last = tl.P.length - 1;
  const P = tl.P.map((ph, i) => {
    const a = ph.filter(d => !d.tier || DIFF_RANK[d.tier] <= rank);
    if (rank >= 1 && (i >= 1 || last === 0)) a.push({ t: 'raidwide', name: RW_NAME[tl.theme] || '공대 강타', cast: 3.4, share: 0.16 + 0.04 * rank, bleed: rank >= 2 });
    if (rank >= 2 && i === last) {
      const z = a.find(d => d.t === 'zone' && !d.with), sp = a.find(d => d.t === 'spread'), tw = a.find(d => d.t === 'tower'), kn = a.find(d => d.t === 'knock' || d.t === 'zone' && d !== z);
      if (z && sp) a.push({ ...z, name: `${z.name}${particle(z.name, '과')} ${sp.name}`, with: [{ ...sp, cast: z.cast }] });
      if (tw && kn && kn.t === 'knock') a.push({ ...kn, name: `${kn.name}${particle(kn.name, '과')} ${tw.name}`, with: [{ ...tw, cast: kn.cast + 1.2 }] });
    }
    return a;
  });
  return { ...tl, P, gap: tl.gap };
}
function S() { return G().mech; }
// The raiders: the party in a raid; in 「쟁」 (월드 보스) every guild's fighters about the boss (A.mechCrowd)
const crowd = () => (A.mechCrowd ? A.mechCrowd() : G().party);
// (the hazards' signature, war.js W.mechSig: counted on across raids — a new raid's first hazard map never takes an old one's number)
let hazSig = 0;

/** A boss stands (game.js raidSpawn): its timeline begins. (「쟁」's world boss, worldboss.js: its form's own, wbTimeline.) */
function start(b) {
  const g = G(), wb = !!(b && b.wb && g.war && g.war.jaeng), tl = wb ? wbTimeline(b.wb.ph) : timelineOf();
  if (!g.war || !(g.war.raid || wb) || !tl) { g.mech = null; return; }
  const keep = g.mech || {};
  g.mech = {
    tl, b, theme: THEMES[tl.theme] || THEMES.fire, ph: -1, i: 0, next: g.t + tl.first, list: [], cast: null, castN: 0,
    haz: keep.haz || new Map(), hazSig, hazAt: 0, pools: keep.pools || [], voids: keep.voids || [], shrinkR: keep.shrinkR || 0,
    rates: [], enrN: 0, enrAt: 0, stat: keep.stat || { n: 0, ok: 0, fail: 0, log: [] }, flash: [], light: !!tl.light,
  };
  W().mechDanger = g.mech.haz;
  tgWarm((warmNow = WARM_THEMES.has(tl.theme))); // (붉은 바닥의 땅: 피하라를 노랑 주황으로)
}
// (가독성 2026-12-19: 불 테마라도 바닥은 초록 풀밭(화령), 잿빛 동굴(삼두룡), 도시(이계)였다 — 거기서 노랑 주황 '피하라'가 금빛 '여기 서라'와
//  같은 색이 되어 위험과 안전이 갈리지 않았다. 바닥이 정말 붉은 피의 제단만, 그것도 금빛과 다른 선홍으로: telegraph.js TG_COL.warm)
const WARM_THEMES = new Set(['blood']);
function on() { const s = S(); return !!(s && s.b && s.b.hp > 0 && G().war && (G().war.raid || G().war.jaeng)); }
/** While the boss is casting a mechanic: its other blows wait. */
function busy() { const s = S(); return !!(s && s.cast && s.cast.at > G().t); }
const lightK = () => (S() && S().light ? MECH.light : 1);

// ---------------------------------------------------------------- the boss's turn
/** Each frame from bossBrain: true while it casts (no other blow). */
function tick(b, dt) {
  const g = G(), s = S();
  // (「쟁」's world boss: a new form, a new timeline; while it changes form nothing is cast and what was cast is gone)
  if (b.wb && (b.wb.cine || b.wb.dead)) { if (s) { s.list = []; s.cast = null; } return true; }
  if (!s || s.b !== b || (b.wb && s.tl.wb !== b.wb.ph)) { start(b); if (!S()) return false; return tick(b, dt); }
  const t = g.t;
  sampleRates(s, t);
  runList(s, b, t, dt);
  softEnrage(s, b, t);
  // 전멸 위기 (레이드 감사 E-5): 공대의 절반 넘게 쓰러지면 화면 가장자리가 진홍으로, 한 번 알림
  if (!b.wb && t - (s.crisisChk || 0) > 1) {
    s.crisisChk = t;
    const all = crowd().filter(o => !o.hero), up = all.filter(o => !o.dead && !o.down && o.hp > 0).length;
    const was = s.crisis;
    s.crisis = all.length >= 6 && up < all.length * 0.5;
    if (s.crisis && !was && t - (s.crisisSaid || -99) > 25) { s.crisisSaid = t; A.herald('전멸 위기', `생존 ${up}/${all.length}`, 'red', { pri: 5, ms: 1800, snd: 'ext_drums' }); }
  }
  if (sigTick(s, b, t)) return true; // (시그니처 파훼: 체력 선을 넘으면 다른 시전보다 먼저)
  if (b.stun > 0 || b.groggyT > t || (b.rg && b.rg.until > t)) return false;
  // a new phase: its first blow at once (after the roar's guard)
  const ph = Math.min(s.tl.P.length - 1, g.phase || 0);
  if (ph !== s.ph) {
    const first = s.ph >= 0;
    s.ph = ph;
    s.i = 0;
    if (first && s.tl.P.length > 1) s.next = Math.min(s.next, t + 2.4);
  }
  if (s.cast && s.cast.at > t) { b.windup = Math.max(b.windup || 0, t + 0.2); return true; }
  // (test: a named blow cast now — the GIFs' full cycle, window.__mechForce = its name)
  const fn = typeof window !== 'undefined' && window.__mechForce;
  if (fn && !s.list.length) { const fd = s.tl.P.flat().find(d => d.name === fn); window.__mechForce = null; if (fd) { cast(s, b, fd); return true; } }
  if (t < s.next || s.list.some(m => m.hold)) return false;
  // (2차 개편: 영웅이 쓰러져 있는 동안 보스가 기믹을 멈췄고, 마지막 부활 뒤로는 끝까지 아무것도 안 했다. 이제 계속 시전하고,
  //  영웅을 노리는 기믹은 공격대원에게로)
  const list = s.tl.P[s.ph];
  if (s.ph > 0 && s.i >= list.length && list.length > 1) s.i = 1; // (a later phase's first, its transition, comes once; the rest rotate)
  let def = list[s.i % list.length];
  s.i++;
  // (a DPS check, adds or the closing dark: once a phase — while a shield stands the raid's blows go into it, not the boss)
  s.once = s.once || new Set();
  for (let k = 0; k < list.length && ONCE.has(def.t) && s.once.has(def); k++) { def = list[s.i % list.length]; s.i++; }
  if (ONCE.has(def.t) && s.once.has(def)) { s.next = t + 2; return false; }
  if (g.dead) {
    if (def.t === 'tether' && def.to !== 'raider') { s.next = t + 1; return false; }
    if (def.on === 'hero') def = { ...def, on: 'raider' };
  }
  // (딜 체크가 다른 보호막과 겹쳐 시전이 안 되면 그 단계의 딜 체크가 영영 빠졌다: 시전이 된 뒤에만 '한 번' 처리, 안 되면 곧 다시)
  const ok = cast(s, b, def);
  if (ONCE.has(def.t)) { if (ok) s.once.add(def); else s.i--; }
  return ok;
}
/** 기믹들의 한 프레임 (보스가 무력화로 서 있는 동안에도: game.js raidSpawn → idle). 그 동안 기믹이 멈추면 시간만 흘러 한꺼번에 터졌다. */
function runList(s, b, t, dt) {
  hazTick(s, t);
  for (const m of s.list) {
    if (m.done) continue;
    // 판정 0.5초 전: 보스가 한 번 더 번쩍이고 짧은 틱. 판정 순간: 보스가 내려친다(모든 기믹)
    if (m.warnAt && t >= m.warnAt && !m.warned) { m.warned = 1; if (!b.wb) { b.flash = 0.16; b.castFlashTo = t + 0.16; } A.audio().play('click', null, 1, 1.6); }
    if (m.at && t >= m.at && !m.swung) { m.swung = 1; if (!b.wb && b.hp > 0) { b.atkAt = t; b.lunge = Math.max(b.lunge || 0, 0.45); if (A.bossSwing) A.bossSwing(b, m); } }
    m.tick(dt);
    if (m.done && m.hh0 !== undefined) mechVerdict(s, m);
  }
  s.list = s.list.filter(m => !m.done);
  raidersFollow(s, t);
}
/** 무력화(war.js, 시그니처 그로기)로 보스 머리가 멈춘 동안: 새 시전 없이 걸린 기믹만 돈다. */
function idle(b, dt) {
  const s = S();
  if (!s || s.b !== b || b.wb) return;
  runList(s, b, G().t, dt);
  sigTick(s, b, G().t);
}
/** 기믹 종류마다 할 일 꼬리표(컷인 아래 줄), 그 색(herald tone), 시전 소리. */
const MECH_TAG = {
  zone: { say: '피하라', tone: 'red', snd: 'whoosh' }, pull: { say: '피하라', tone: 'red', snd: 'whoosh' }, devour: { say: '피하라', tone: 'red', snd: 'whoosh' },
  knock: { say: '밀려난다, 떨어질 곳을 보라', tone: 'red', snd: 'whoosh' }, pools: { say: '밟지 마라', tone: 'red', snd: 'whoosh' }, shrink: { say: '가운데로', tone: 'red', snd: 'ext_gong' },
  spread: { say: '흩어져라', tone: 'purple', snd: 'flip' }, stack: { say: '모여라', tone: 'gold', snd: 'ext_bell' }, tower: { say: '탑을 막아라', tone: 'gold', snd: 'ext_bell' },
  buster: { say: '표식에서 떨어져라', tone: 'red', snd: 'thud' }, raidwide: { say: '공대 전체, 버텨라', tone: 'purple', snd: 'ext_gong' },
  dps: { say: '보호막을 깨라', tone: 'gold', snd: 'ext_gong' }, adds: { say: '권속을 먼저', tone: 'gold', snd: 'boss' }, tether: { say: '사슬을 끊어라, 멀어져라', tone: 'purple', snd: 'flip' },
  counter: { say: '푸른 빛에 끊어라', tone: 'blue', snd: 'ext_gong' }, soak: { say: '금빛 원에 나눠 서라', tone: 'gold', snd: 'ext_gong' },
  weapon: { say: '푸른 빛은 품으로, 붉은 불은 밖으로', tone: 'red', snd: 'whoosh' }, cross: { say: '보라는 흩어지고 금빛은 모여라', tone: 'purple', snd: 'flip' },
  memory: { say: '순서를 외워라', tone: 'blue', snd: 'ext_bell' }, pass: { say: '낙인을 넘겨라, 끝엔 홀로', tone: 'red', snd: 'flip' },
  light: { say: '빛을 든 이에게 모여라', tone: 'gold', snd: 'ext_bell' }, collapse: { say: '무너질 바닥에서 벗어나라', tone: 'red', snd: 'ext_gong' },
  sig: { say: '파훼하라', tone: 'gold', snd: 'ext_gong' },
};
/** 기믹의 힌트·외침 열쇠: 장판은 모양, 시그니처는 파훼 방식. */
const mkey = def => (def.t === 'zone' ? def.shape : def.t === 'sig' ? 'sig_' + def.brk : def.t);

function cast(s, b, def) {
  const g = G(), t = g.t, M = MAKERS[def.t];
  if (!M) { s.next = t + 2; return false; }
  const m = M(def, b, s);
  if (!m) { s.next = t + 2; return false; }
  m.def = def; m.name = def.name; m.t0 = t;
  m.at = m.at || t + def.cast;
  // (the boss stands casting until its blow is cast: a run of zones until the last, a DPS check its whole length, a tether or adds their cast)
  s.cast = { name: def.name, t0: t, at: m.busyTo || t + def.cast, kind: def.t, shield: m.shield || null, cap: capOf(def) };
  s.castN++;
  s.list.push(m);
  // (with: 함께 오는 기믹 — 신화의 장판과 표식, 밀치기와 탑. 따로 그려지고 따로 맞는다)
  for (const d of def.with || []) {
    const M2 = MAKERS[d.t], m2 = M2 && M2(d, b, s);
    if (!m2) continue;
    m2.def = d; m2.name = d.name; m2.t0 = t; m2.at = m2.at || t + d.cast;
    s.list.push(m2);
    m.end = Math.max(m.end || m.at, m2.end || m2.at);
  }
  s.calmTo = (m.end || m.at) + 2; // (game.js: the random red floor rests through the cast and 2 s after)
  s.next = (m.end || m.at) + s.tl.gap[Math.min(s.tl.gap.length - 1, s.ph)] * (g.enraged ? 0.8 : 1) * (A.raidDiff ? A.raidDiff().gap : 1);
  s.stat.n++;
  (s.stat.kinds = s.stat.kinds || {})[def.t] = ((s.stat.kinds || {})[def.t] || 0) + 1;
  // the cast: its name on the bar, a banner, the boss's words
  // (the cast's name is on the boss panel's cast bar: no banner over the field for it — 레이드 HUD 정리)
  b.bubble = { text: `${def.name}!`, t };
  if (def.line) A.bossLine(def.line);
  b.windup = m.at;
  if (A.bossCast && !b.wb) A.bossCast(b, def, m); // (보스 무기: 칼을 뽑아 든다, bossblade.js)
  if (b.wb && def.anim) wbActAt(b, def.anim, def.then, t, m.at); // (「쟁」's world boss: the blow's own action, swung as it lands)
  // (레이드 감사 2026-12-14: 모든 기믹이 같은 whoosh였다. 소리로 무엇을 할지: 피하기 바람, 모이기 종, 흩어지기 마법, 공대 전체와 필사는 징)
  const tag = MECH_TAG[def.t === 'zone' ? 'zone' : def.t] || MECH_TAG.zone;
  A.audio().play(tag.snd);
  // 보스 몸이 번쩍이고(그때만 보이는 흰 빛), 체력바 아래 이름 컷인과 할 일 꼬리표
  if (!b.wb) { b.flash = 0.22; b.castFlashTo = t + 0.22; }
  if (A.herald && !b.wb) A.herald(def.name, def.tip || (capOf(def) || [tag.say])[0], tag.tone, { pri: def.t === 'sig' ? 7 : 3, ms: def.t === 'sig' ? 2400 : 1500, top: true }); // (체력바 바로 아래: 장판을 가리지 않게)
  m.warnAt = m.at - 0.5;
  m.hh0 = heroHitN(s);
  hint(def);
  const k = mkey(def);
  const C = CALLS[k];
  if (C) A.mechCall(k, C);
  // (시전 시작에 테마의 큰 그림을 터뜨리던 것을 뺌: 이미 맞은 것처럼 읽혔다. 큰 그림은 맞는 순간에만)
  // (「쟁」's world boss: its form's own effect, worldboss.js wbFx — fx_burst, fx_swirl — at its feet; it was never played)
  if (def.fx && s.tl.wb !== undefined) (s.wbfx = s.wbfx || []).push({ ph: s.tl.wb, seg: def.fx, t0: t, x: b.x, y: b.y });
  if (k === 'dps' || k === 'shrink' || def.t === 'sig') A.roar(b, g.phase || 1, true);
  if (def.t === 'sig') { s.cast.gauge = m.gauge || null; s.cast.label = def.label || (def.brk === 'objs' ? '남은 것' : null); if (m.shield) s.cast.shield = m.shield; }
  return true;
}
// 판정이 끝난 기믹: 영웅이 피했으면 '회피' (이어지면 '완벽 n'), 맞았으면 무엇을 했어야 했는지 한 줄 (8초에 한 번)
const DODGE_KINDS = new Set(['zone', 'spread', 'buster', 'pull', 'devour', 'knock', 'tether', 'counter', 'soak', 'weapon', 'cross', 'memory', 'pass', 'light', 'collapse']);
const heroHitN = s => { let n = 0; for (const [k, v] of Object.entries(s.stat.heroHit || {})) if (k !== 'pool') n += v; return n; };
function mechVerdict(s, m) {
  const g = G(), k = m.def && m.def.t;
  if (!DODGE_KINDS.has(k) || g.dead || (m.def && m.def.on && m.def.on !== 'hero' && k !== 'zone' && k !== 'light')) return;
  const p = g.player, hit = m.heroHit ? m.heroHit() : heroHitN(s) > m.hh0;
  if (!hit) {
    s.clean = (s.clean || 0) + 1;
    s.stat.dodged = (s.stat.dodged || 0) + 1; s.stat.bestClean = Math.max(s.stat.bestClean || 0, s.clean);
    A.floatText(p.x, p.y - 96, s.clean >= 3 ? `완벽 ${s.clean}` : '회피', s.clean >= 3 ? '#ffd860' : '#e8f0ff', s.clean >= 3);
    if (s.clean >= 3 && s.clean % 3 === 0) A.audio().play('quest');
  } else {
    s.clean = 0;
    s.stat.missed = (s.stat.missed || 0) + 1;
    if (g.t - (s.failSayAt || -99) > 8) {
      s.failSayAt = g.t;
      const hk = k === 'zone' ? m.def.shape : k;
      const tip = (HINTS[hk] || HINTS.zone).split('. ').slice(-1)[0];
      A.floatText(p.x, p.y - 112, `${m.name}에 맞음: ${tip}`, '#ff9a80', false);
    }
  }
}
function hint(def) {
  const k = mkey(def), pr = A.progress();
  pr.mechHint = pr.mechHint || {};
  if (pr.mechHint[k] || !HINTS[k]) return;
  pr.mechHint[k] = 1;
  A.saveProgress();
  A.say(`[술수] ${def.name}: ${HINTS[k]}`, 'sys');
  const p = G().player;
  A.floatText(p.x, p.y - 110, HINTS[k], '#ffe9a0', true);
}

// ---------------------------------------------------------------- bodies, harm
function bodies() {
  const g = G(), out = [];
  if (!g.dead) out.push(g.player);
  for (const m of crowd()) if (!m.hero && !m.dead && !m.down && m.hp > 0) out.push(m);
  return out;
}
/** bodies() for the drawing (towers', stacks' counts): made once a frame (a frame's draws see the same raid). */
let bfG = null, bfT = NaN, bfL = null;
function bodiesFrame() {
  const g = G();
  if (g !== bfG || g.t !== bfT || !bfL) { bfG = g; bfT = g.t; bfL = bodies(); }
  return bfL;
}
/** How many of all (but one) stand within r of (x, y). */
function countIn(all, but, x, y, r) {
  let n = 0;
  for (const o of all) if (o !== but && inR(o.tx, o.ty, x, y, r)) n++;
  return n;
}
const isHero = m => m === G().player;
function hurt(m, share, tag) {
  const g = G(), s = S(), b = s && s.b;
  share *= A.raidK() * lightK();
  if (!(share > 0)) return;
  if (isHero(m)) {
    if (g.dead) return;
    g.player.inv = 0;
    // (레이드 점검 2026-12-14 취약: 기믹을 놓칠 때마다(noteHero) 30초 동안 받는 기믹 피해 +40%씩 쌓인다. 두 번 실수하면 세 번째가 아프다)
    const v = g.mechVuln && g.mechVuln.until > g.t ? g.mechVuln.n : 0;
    A.hurtHero(g.player.maxHp * share * (1 + 0.4 * v), b, tag || 'mech');
  } else A.hurtMember(m, m.maxHp * share * MECH.mate, b);
}
function raidWide(share, tag) { for (const m of bodies()) hurt(m, share, tag); }
// (a ring of r: the tiles whose middles lie inside its drawn circle, r + half a tile — what is seen is what is hit)
const near = (a, x, y, r) => hypot(a.tx - x, a.ty - y) <= r + 0.5;
const inR = (x0, y0, x, y, r) => hypot(x - x0, y - y0) <= r + 0.5;

// ---------------------------------------------------------------- shapes (tiles [x, y, o]: o, 0..1, the order they fill)
function openT(x, y) { return A.raidOpen(x, y); }
function shape(list) {
  const out = [], seen = new Set();
  for (const q of list) { const k = dk(q[0], q[1]); if (seen.has(k) || !openT(q[0], q[1])) continue; seen.add(k); out.push(q); }
  return { tiles: out, set: seen };
}
function circleT(cx, cy, r) { const o = []; const R = Math.ceil(r); for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const d = hypot(x, y); if (d <= r + 0.3) o.push([cx + x, cy + y, d / Math.max(1, r)]); } return o; }
function ringT(cx, cy, r0, r1) { const o = []; const R = Math.ceil(r1); for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const d = hypot(x, y); if (d > r0 + 0.3 && d <= r1 + 0.3) o.push([cx + x, cy + y, (r1 - d) / Math.max(1, r1 - r0)]); } return o; }
function halfT(cx, cy, dx, dy, R) { const o = []; for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const v = x * dx + y * dy; if (v >= 1 && hypot(x, y) <= R + 0.3) o.push([cx + x, cy + y, v / R]); } return o; }
function lineT(x0, y0, a, len, w) { const o = [], c = Math.cos(a), s = Math.sin(a); for (let k = -len; k <= len; k += 0.5) for (let q = -w; q <= w; q += 0.5) o.push([Math.round(x0 + c * k - s * q), Math.round(y0 + s * k + c * q), (k + len) / (2 * len)]); return o; }
function wedgeT(cx, cy, a0, half, R) { const o = []; for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const d = hypot(x, y); if (d < 1 || d > R + 0.3) continue; let da = Math.atan2(y, x) - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) <= half) o.push([cx + x, cy + y, d / R]); } return o; }
/** A zone: its tiles, when it strikes, its look. */
function zone(tiles, at, o = {}) {
  const z = shape(tiles);
  return { ...z, at, made: G().t, ...o };
}
const boundsCache = new WeakMap();
/** The outline of a set of tiles (the edges between in and out), cached. */
function edges(z) {
  let e = boundsCache.get(z);
  if (e) return e;
  e = [];
  for (const [x, y] of z.tiles) {
    if (!z.set.has(dk(x, y - 1))) e.push(x, y, x + 1, y);
    if (!z.set.has(dk(x, y + 1))) e.push(x, y + 1, x + 1, y + 1);
    if (!z.set.has(dk(x - 1, y))) e.push(x, y, x, y + 1);
    if (!z.set.has(dk(x + 1, y))) e.push(x + 1, y, x + 1, y + 1);
  }
  boundsCache.set(z, e);
  return e;
}

// ---------------------------------------------------------------- the makers (a mechanic's instance: tick, cost, draw, over)
// cost(x, y, body): what standing on (x, y) when it falls costs that body (the solver's sum; ~10 a heavy blow).
const MAKERS = {};
function base(o) {
  // (in place: the closures of a maker hold this very object)
  const d = { zones: [], done: false, tick() {}, cost() { return 0; }, draw() {}, over() {}, kind: 'zone' };
  for (const k in d) if (!(k in o)) o[k] = d[k];
  return o;
}
/** Zones that strike one after another: each its tiles at its time. */
function zoneRun(m, s, share, after = null) {
  return base(Object.assign(m, {
    tick() {
      const t = G().t;
      for (const z of m.zones) if (!z.fell && t >= z.at) { z.fell = true; z.fellAt = t; strike(s, z, z.share || share); if (z.onFall) z.onFall(); }
      if (m.zones.every(z => z.fell) && t >= m.zones.reduce((a, z) => Math.max(a, z.at), 0) + 0.45) { m.done = true; if (after) after(); }
    },
    cost(x, y) {
      const t = G().t, k = dk(x, y);
      let c = 0;
      // (what falls soon is what matters; a later blow of a run, only a little — one stands in the blow that has just fallen)
      for (const z of m.zones) if (!z.fell && z.set.has(k)) { const d = z.at - t; c += d < 1.8 ? 10 : d < 3 ? 1.5 : 0.3; }
      return c;
    },
    // (a run of zones: the next to fall drawn full, the later ones faint with their numbers — the order is read at a glance)
    draw(ctx) { let first = 1e9; for (const z of m.zones) if (!z.fell) first = Math.min(first, z.at); for (const z of m.zones) drawZone(ctx, s, z, z.at > first + 0.05); },
  }));
}
/** A zone falls: who stands on it is struck, and it shows (the theme's picture over it, a flash of its tiles). */
function strike(s, z, share) {
  let hitN = 0;
  // (모션 맞추기: the boss swings as its zone lands — its attack row, game.js yunitAnim; the world boss its own action, wbActAt)
  if (s.b && s.b.hp > 0 && !s.b.wb) { s.b.atkAt = G().t; s.b.lunge = Math.max(s.b.lunge || 0, 0.3); if (A.bossStrike) A.bossStrike(s.b, z); } // (보스 무기: 그 칸 쪽으로 휘두름, 궤적은 그 칸 안에)
  for (const m of bodies()) if (z.set.has(dk(m.tx, m.ty))) { hurt(m, share, 'mech'); hitN++; if (isHero(m)) noteHero(s, z.tag || 'zone'); }
  s.stat.log.push(['zone', +G().t.toFixed(1), hitN]);
  // (보이는 칸 = 맞는 칸, 2026-12-06: the telegraph is already gone; the theme's 연 picture now covers exactly the zone's tiles)
  coverFx(z.tiles, z.fx || s.theme.zone, { big: z.tiles.length >= 30 ? s.theme.big : null });
  return hitN;
}
/**
 * A blow landing on a set of tiles: 연's picture over exactly them. The tiles in view are cut into square cells (3 tiles, wider
 * while that makes more than COVER.max pictures), each cell's picture squared to the cell's own span (fxSquare) at the middle
 * of the tiles in it; o.big: the big picture at the heart of a large area as well (its size the area's). Returns how many.
 */
// 둥근 그림(고리·구슬·점 무리)은 한 번에 ROUND.max개까지, 같은 그림끼리 ROUND.gap칸 넘게 떨어져서만: 격자로 줄서면 환공포를 부른다
const ROUND = { max: 3, gap: 4, ids: new Set(['k_u_dk_gold', 'k_m_sun', 'k_u_p_bubble', 'k_mk_pointlight', 'k_dk_goldhit', 'k_md_decay', 'rx_vs_bomb', 'rx_vs_circle', 'rx_skycircle', 'rx_ig_circle', 'rx_ig_ring']) };
function roundOk(fx, x, y) {
  if (!ROUND.ids.has(fx)) return true;
  const g2 = (ROUND.gap * TILE) ** 2;
  for (const f of G().fxs) {
    if (f.t >= f.life || !String(f.id).startsWith(fx)) continue;
    const fx2 = f.on ? f.on.x + f.x : f.x, fy2 = f.on ? f.on.y + f.y : f.y;
    if ((fx2 - x) ** 2 + (fy2 - y) ** 2 < g2) return false;
  }
  return true;
}
const COVER = { c0: 3, max: 8, cMax: 9, pad: 0.35, big: 7 }; // (a phone: at most 8 cells a blow, the big one at most 7 tiles across)
function coverFx(tiles, fx, o = {}) {
  if (!tiles.length || !A.fxOk(fx)) return 0;
  const seen = tiles.filter(q => A.near(q[0], q[1]));
  if (!seen.length) return 0;
  let c = COVER.c0, cells;
  for (;;) {
    cells = new Map();
    for (const q of seen) { const k = Math.floor(q[0] / c) * 65536 + Math.floor(q[1] / c); let e = cells.get(k); if (!e) cells.set(k, (e = [])); e.push(q); }
    if (cells.size <= (ROUND.ids.has(fx) ? ROUND.max : COVER.max) || c >= COVER.cMax) break;
    c++;
  }
  let n = 0;
  for (const e of cells.values()) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, sx = 0, sy = 0;
    for (const q of e) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); sx += q[0]; sy += q[1]; }
    const span = Math.max(x1 - x0, y1 - y0) + 1, w = Math.max(1, span) + COVER.pad;
    const cx = (sx / e.length) * TILE + TILE / 2, cy = (sy / e.length) * TILE + TILE / 2;
    if (!roundOk(fx, cx, cy)) continue;
    if (!A.fxBudget('mechfx', 24)) break;
    A.addFx(A.fxSquare(fx, w, 'cv'), cx, cy, { must: true, mech: true, delay: Math.random() * 0.06 });
    n++;
  }
  if (o.big && seen.length >= 8 && A.fxOk(o.big) && A.fxBudget('mechbig', 2)) {
    let sx = 0, sy = 0;
    for (const q of seen) { sx += q[0]; sy += q[1]; }
    A.addFx(A.fxSquare(o.big, Math.min(COVER.big, Math.sqrt(seen.length) + 1), 'cv'), (sx / seen.length) * TILE + TILE / 2, (sy / seen.length) * TILE + TILE / 2, { must: true, mech: true });
  }
  return n;
}
/** The theme's picture scattered over a set of tiles (a few, spread out; within the fx budget). */
function burstOver(s, tiles, fx, scale, n) {
  if (!tiles.length || !A.fxOk(fx)) return;
  const step = Math.max(1, Math.floor(tiles.length / n));
  let shown = 0;
  for (let i = Math.floor(Math.random() * step); i < tiles.length && shown < n; i += step) {
    const [x, y] = tiles[i];
    if (!A.near(x, y) || !roundOk(fx, x * TILE + TILE / 2, y * TILE + TILE / 2 + 10) || !A.fxBudget('mechfx', 14)) continue;
    A.addFx(fx, x * TILE + TILE / 2, y * TILE + TILE / 2 + 10, { scale, must: true, mech: true });
    shown++;
  }
}
function noteHero(s, k) {
  (s.stat.heroHit = s.stat.heroHit || {})[k] = (s.stat.heroHit[k] || 0) + 1;
  if (k === 'pool') return;
  const g = G(), v = g.mechVuln && g.mechVuln.until > g.t ? g.mechVuln.n : 0, n = Math.min(4, v + 1);
  g.mechVuln = { n, until: g.t + 30 };
  A.floatText(g.player.x, g.player.y - 90, `취약 ${n}`, n >= 2 ? '#ff4040' : '#ffa040', true);
}

MAKERS.zone = (def, b, s) => {
  const g = G(), t = g.t, p = g.player, at = t + def.cast, share = MECH.zone, m = { kind: 'zone', zones: [] };
  const bx = b.tx, by = b.ty, foot = b.foot || 0;
  const aimA = Math.atan2(p.ty - by, p.tx - bx);
  if (def.shape === 'half') {
    // a cleave: the half of the floor toward a way (the hero's side, now and then the other), 10 tiles from it; the rest is safe
    const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]], toward = ways.reduce((a, w) => (w[0] * (p.tx - bx) + w[1] * (p.ty - by) > a[0] * (p.tx - bx) + a[1] * (p.ty - by) ? w : a));
    const w = Math.random() < 0.7 ? toward : pick(ways);
    m.zones.push(zone(halfT(bx, by, w[0], w[1], ZR), at, { arrow: w }));
  } else if (def.shape === 'inout' || def.shape === 'outin') {
    const r = 3 + foot, inner = zone(circleT(bx, by, r), 0), outer = zone(ringT(bx, by, r, ZR), 0);
    const [z1, z2] = def.shape === 'inout' ? [inner, outer] : [outer, inner];
    z1.at = at; z2.at = at + Math.max(2.1, (3 + foot) * 0.3 + 0.9); // (2차 개편: 1.7초는 공격대가 큰 보스 발밑을 빠져나오기에 짧아 둘째 판정이 늘 맞았다)
    m.zones.push(z1, z2);
  } else if (def.shape === 'lines') {
    // charges across the floor: 3 wide, through the raid, each at its own angle, one after another (it runs each)
    const n = def.n || 3, a0 = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = a0 + i * Math.PI / n + rnd(-0.2, 0.2), cx = (p.tx + bx) / 2 + rnd(-2, 2), cy = (p.ty + by) / 2 + rnd(-2, 2);
      const z = zone(lineT(cx, cy, a, 12, 1), at + i * 1.1, { num: i + 1, ang: a, cx, cy });
      z.onFall = () => { const ex = Math.round(cx + Math.cos(a) * 9), ey = Math.round(cy + Math.sin(a) * 9); A.leap(b, ex, ey, 0.22); };
      m.zones.push(z);
    }
  } else if (def.shape === 'arms') {
    // six arms, 60° each, round the boss in a numbered turn (once, or twice round for 천수 난무)
    const a0 = Math.random() * Math.PI * 2, dir = Math.random() < 0.5 ? 1 : -1, step = def.step || 0.65, n = def.twice ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const a = a0 + dir * (i % 6) * Math.PI / 3;
      m.zones.push(zone(wedgeT(bx, by, a, Math.PI / 6 + 0.02, 9), at + i * step, { num: (i % 6) + 1, ang: a, cx: bx, cy: by, fxN: 3 }));
    }
  } else if (def.shape === 'safe1') {
    // all red but one 5×5 of light, which moves once halfway (혼돈): the light is where to go
    const R = 9, spot = () => { for (let i = 0; i < 30; i++) { const a = Math.random() * Math.PI * 2, r = rnd(4 + foot, 6.5); const x = Math.round(bx + Math.cos(a) * r), y = Math.round(by + Math.sin(a) * r); if (openT(x, y)) return [x, y]; } return [bx + 4, by]; };
    let sp = spot();
    const all = circleT(bx, by, R).filter(([x, y]) => Math.max(Math.abs(x - sp[0]), Math.abs(y - sp[1])) > 2);
    const z = zone(all, at, { safe: [sp], fxN: 9 });
    m.zones.push(z);
    m.moveAt = t + def.cast * 0.5;
    m.shift = () => {
      let sp2 = spot();
      for (let i = 0; i < 6 && hypot(sp2[0] - sp[0], sp2[1] - sp[1]) < 4; i++) sp2 = spot();
      sp = sp2;
      const nz = zone(circleT(bx, by, R).filter(([x, y]) => Math.max(Math.abs(x - sp[0]), Math.abs(y - sp[1])) > 2), z.at, { safe: [sp], fxN: 9, made: z.made });
      m.zones[0] = nz;
      A.floatText(sp[0] * TILE + TILE / 2, sp[1] * TILE - 20, '빛 이동', '#ffe08a', true);
    };
  } else if (def.shape === 'lit') {
    // eclipse: dark over all, lit circles (r 1.8) 3~7 tiles off the boss are safe
    const R = ZR, lit = [], LR = MECH.litR;
    for (let i = 0; i < 80 && lit.length < (def.n || 3) + 1; i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(3 + foot, 8), x = Math.round(bx + Math.cos(a) * r), y = Math.round(by + Math.sin(a) * r);
      if (openT(x, y) && !lit.some(q => hypot(q[0] - x, q[1] - y) < 5)) lit.push([x, y]);
    }
    const all = circleT(bx, by, R).filter(([x, y]) => !lit.some(q => hypot(q[0] - x, q[1] - y) <= LR + 0.5)); // (the lit circle as drawn)
    m.zones.push(zone(all, at, { lit, dark: true, fxN: 10, share: MECH.litShare }));
  } else if (def.shape === 'clones') {
    // shadow copies about the boss, each striking a 3-wide line through it to the far side
    const n = def.n || 3, a0 = Math.random() * Math.PI * 2;
    m.clones = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + i * Math.PI * 2 / n + rnd(-0.25, 0.25), r = 7, cx = Math.round(bx + Math.cos(a) * r), cy = Math.round(by + Math.sin(a) * r);
      m.clones.push({ x: cx, y: cy, a });
      m.zones.push(zone(lineT(bx, by, a, 9, 1), at + (i % 2) * 0.9, { num: (i % 2) + 1, fxN: 4 }));
    }
  }
  if (!m.zones.length) return null;
  const r = zoneRun(m, s, share);
  if (m.shift) { const tk = r.tick; r.tick = () => { if (m.moveAt && G().t >= m.moveAt) { m.moveAt = 0; m.shift(); } tk(); }; }
  r.end = m.zones.reduce((a, z) => Math.max(a, z.at), 0);
  r.at = at;
  if (def.shape === 'lines' || def.shape === 'arms' || def.shape === 'clones') r.busyTo = r.end;
  r.hard = MECH.hard.zone + (def.shape === 'arms' || def.shape === 'safe1' ? 0.08 : 0);
  return r;
};

MAKERS.spread = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = def.r || 2;
  const raiders = shuffle(crowd().filter(m => !m.hero && !m.dead && !m.down && m.hp > 0 && m.role !== 'tank')).slice(0, def.n || 4);
  const on = def.noHero || g.dead ? raiders : [g.player, ...raiders];
  const m = base({ kind: 'spread', on, at, r, hard: MECH.hard.spread });
  m.tick = () => {
    if (G().t < at) return;
    m.done = true;
    const all = bodies(), hitBy = new Map();
    for (const c of on) {
      if (c !== g.player ? c.dead || c.down || !(c.hp > 0) : g.dead) continue;
      hurt(c, MECH.spreadSelf, 'spread');
      for (const o of all) if (o !== c && near(o, c.tx, c.ty, r)) hitBy.set(o, (hitBy.get(o) || 0) + 1);
      if (A.near(c.tx, c.ty) && A.fxOk(s.theme.spread) && roundOk(s.theme.spread, c.x, c.y - 4) && A.fxBudget('mechfx', 14)) A.addFx(A.fxSquare(s.theme.spread, 2 * r + 1, 'cv'), c.x, c.y - 4, { must: true, mech: true }); // (its ring's size: 보이는 칸 = 맞는 칸)
    }
    let byHero = 0;
    for (const [o, n] of hitBy) { hurt(o, MECH.spread * Math.min(2, n), 'spread'); if (isHero(o)) noteHero(s, 'spread'); else if (near(o, g.player.tx, g.player.ty, r)) byHero++; }
    if (byHero >= 2) { A.say(`내 표식에 공대원 ${byHero}명이 휘말렸습니다!`, 'warn'); s.stat.heroFail = (s.stat.heroFail || 0) + 1; }
  };
  m.cost = (x, y, body) => {
    let c = 0;
    const mine = on.includes(body);
    for (const o of bodies()) {
      if (o === body) continue;
      if (!inR(o.tx, o.ty, x, y, r)) continue;
      if (mine) c += isHero(body) ? 5 : 4; // (my burst on them)
      if (on.includes(o)) c += 4; // (theirs on me)
    }
    return c;
  };
  m.draw = ctx => { const k = prog(m); for (const c of on) if (c === g.player ? !g.dead : !c.dead) ringK(ctx, c.x, c.y, r, 'spread', k, { old: '190,90,255', fill: true }); };
  m.over = ctx => { for (const c of on) if (c === g.player ? !g.dead : !c.dead) iconOver(ctx, c, '#c070ff', 'spread'); };
  return m;
};

MAKERS.stack = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = def.r || 1.6;
  let tgt = g.player;
  if (def.on === 'raider') {
    const pool = crowd().filter(m => !m.hero && !m.dead && !m.down && m.hp > 0 && m.role !== 'tank' && hypot(m.tx - b.tx, m.ty - b.ty) < 12 && !(def.exclude || []).includes(m));
    if (pool.length) tgt = pick(pool);
  }
  const m = base({ kind: 'stack', tgt, at, r, hard: MECH.hard.stack });
  m.tick = () => {
    if (G().t < at) return;
    m.done = true;
    if (tgt === g.player ? g.dead : tgt.dead || !(tgt.hp > 0)) return;
    const inside = bodies().filter(o => near(o, tgt.tx, tgt.ty, r)), n = inside.length, need = def.need || MECH.stackNeed;
    let per = MECH.stack / Math.max(1, n);
    if (n < need) per *= 1 + 0.3 * (need - n);
    if (tgt !== g.player && !inside.includes(g.player) && !g.dead) per *= 1.2; // (the hero away from the stack: the raid short of its strongest)
    per = Math.min(MECH.stackMax, per);
    for (const o of inside) hurt(o, per, 'stack');
    if (inside.includes(g.player)) noteHero(s, 'stack');
    m.n = n; m.need = need; m.heroIn = inside.includes(g.player);
    if (A.fxOk(s.theme.stack) && A.near(tgt.tx, tgt.ty)) A.addFx(A.fxSquare(s.theme.stack, 2 * r + 1, 'cv'), tgt.x, tgt.y - 4, { must: true, mech: true }); // (its ring's size)
    A.floatText(tgt.x, tgt.y - 90, n >= need ? `${n}명이 나눠 맞음` : `${n}명뿐!`, n >= need ? '#ffe08a' : '#ff7050', true);
    if (n < need) { s.stat.fail++; } else s.stat.ok++;
    s.stat.log.push(['stack', +G().t.toFixed(1), n, isHero(tgt) ? 'H' : 'R', inside.includes(g.player) ? 1 : 0]);
  };
  // (the one it is on goes toward the raid; the others to it)
  m.cost = (x, y, body, all) => (body === tgt ? -1.2 * countIn(all || bodies(), body, x, y, r) : inR(tgt.tx, tgt.ty, x, y, r) ? -6 : 0);
  m.goal = o => (o !== tgt && hypot(o.tx - tgt.tx, o.ty - tgt.ty) < 12 && hypot(o.tx - tgt.tx, o.ty - tgt.ty) > r ? [tgt.tx + Math.sign(o.tx - tgt.tx), tgt.ty + Math.sign(o.ty - tgt.ty)] : null);
  m.draw = ctx => { if (tgt === g.player ? !g.dead : !tgt.dead) ringK(ctx, tgt.x, tgt.y, r, 'gold', prog(m), { old: '255,210,60', arrows: true, strong: true }); };
  m.over = ctx => {
    if (tgt === g.player ? g.dead : tgt.dead) return;
    iconOver(ctx, tgt, '#ffd040', 'stack');
    let n = 0;
    for (const o of bodiesFrame()) if (near(o, tgt.tx, tgt.ty, r)) n++;
    A.text(ctx, `${n}/${def.need || MECH.stackNeed}`, tgt.x, tgt.y + 22, n >= (def.need || MECH.stackNeed) ? '#ffe08a' : '#ff9a7a');
  };
  return m;
};

MAKERS.counter = (def, b, s) => {
  const g = G(), at = g.t + def.cast, w0 = at - (def.win || 1.1);
  const m = base({ kind: 'counter', at, w0, prevSt: b.stun || 0, ult0: g.ultAt });
  m.end = at + 0.3;
  const win = (by) => {
    m.won = by;
    m.done = true;
    b.groggyT = Math.max(b.groggyT || 0, G().t + 3);
    b.stun = Math.max(b.stun || 0, 3);
    A.herald('카운터!', by === 'hero' ? `${def.name} 끊음, 3초 무력화` : `${by}, ${def.name} 끊음`, 'gold', { pri: 6, ms: 1500, snd: 'thud' });
    A.audio().play('ext_gong');
    if (A.hitStop) A.hitStop(0.08, 'groggy');
    s.stat.ok++;
    s.stat.log.push(['counter', +G().t.toFixed(1), by === 'hero' ? 'H' : 'R']);
    if (by === 'hero') s.stat.counters = (s.stat.counters || 0) + 1;
  };
  m.tick = () => {
    const t = G().t;
    if (t >= w0 && t < at) {
      // 끊기: 보스의 기절(stun)이 오르거나 영웅이 필살기를 쓰면
      if ((b.stun || 0) > m.prevSt + 0.05 || (g.ultAt !== undefined && g.ultAt !== m.ult0 && g.ultAt >= w0)) return win('hero');
      // (기절기가 없는 직업도 있다: 창의 끝 무렵 공대원이 열에 셋은 끊는다)
      if (!m.aiTry && t >= at - 0.25) { m.aiTry = 1; if (Math.random() < 0.3) { const c = crowd().filter(o => !o.hero && !o.dead && !o.down && o.hp > 0); if (c.length) return win(pick(c).name); } }
    }
    m.prevSt = b.stun || 0;
    if (t >= at && !m.done) {
      m.done = true;
      raidWide(0.3, 'counter');
      if (!g.dead) noteHero(s, 'counter');
      s.stat.fail++;
      A.shake(0.4);
      if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y - 10, { scale: 1.5, must: true, mech: true, anchor: 'bottom' });
      A.floatText(g.player.x, g.player.y - 90, `${def.name}: 끊기 실패`, '#ff8a70', true);
      s.stat.log.push(['counter', +t.toFixed(1), 'X']);
    }
  };
  // 그리기: 창이 열리면 보스 발밑의 푸른 고리가 두 번 번쩍이고 굵어진다(그 전엔 가는 푸른 고리)
  m.draw = ctx => {
    const t = G().t, open = t >= w0 && t < at;
    const pulse = open ? 0.55 + 0.45 * Math.abs(Math.sin((t - w0) * Math.PI * 2.2)) : 0.35;
    // (가독성 2차: 끊을 수 있는 기술 — 푸른 원과 도는 조준 꺾쇠, 보스 머리 위 번개 패. 창이 열리면 굵고 밝게)
    if (TOP) { ctx.save(); tgMark(ctx, 'counter', b.x, b.y - 4, ((b.foot || 0) + 1.2) * TILE + TILE / 2, open ? 1 : prog(m), { strong: open, alpha: pulse }); ctx.restore(); }
  };
  m.over = ctx => {
    const open = G().t >= w0 && G().t < at;
    if (b.hp > 0 && G().t < at) tgHead(ctx, 'counter', b.x, headY(b) - 6, { scale: open ? 1.25 : 1, alpha: open ? 1 : 0.75 });
    if (open) A.text(ctx, '지금 끊어라!', b.x, b.y + 34, '#9fd4ff');
  };
  return m;
};
MAKERS.soak = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = def.r || 1.6, n = def.n || 4, spots = [];
  const ok = (x, y) => openT(x, y) && !spots.some(q => hypot(q.x - x, q.y - y) < 2 * r + 2) && hypot(x - b.tx, y - b.ty) > (b.foot || 0) + 2;
  for (let i = 0; i < 120 && spots.length < n; i++) {
    const a = (spots.length / n) * Math.PI * 2 + rnd(-0.3, 0.3), rr = rnd(3.5, 6), x = Math.round(b.tx + Math.cos(a) * rr), y = Math.round(b.ty + Math.sin(a) * rr);
    if (ok(x, y)) spots.push({ x, y });
  }
  if (spots.length < 2) return null;
  const all = bodies().length, need = Math.max(2, Math.round(all / spots.length * 0.6));
  const m = base({ kind: 'soak', at, spots, r });
  m.tick = () => {
    if (G().t < at) return;
    m.done = true;
    let short = 0;
    const counts = spots.map(q => bodies().filter(o => near(o, q.x, q.y, r)).length);
    for (const o of bodies()) {
      const i = spots.findIndex(q => near(o, q.x, q.y, r));
      if (i < 0) { hurt(o, 0.5, 'soak'); if (isHero(o)) noteHero(s, 'soak'); continue; }
      const c = counts[i];
      hurt(o, 0.14 * Math.max(1, need / Math.max(1, c)) * (c > need * 2 ? 1.3 : 1), 'soak');
    }
    for (let i = 0; i < spots.length; i++) {
      const q = spots[i], x = q.x * TILE + TILE / 2, y = q.y * TILE + TILE / 2;
      if (counts[i] < need) short++;
      if (A.fxOk(s.theme.stack) && A.near(q.x, q.y)) A.addFx(A.fxSquare(s.theme.stack, 2 * r + 1, 'cv'), x, y - 4, { must: true, mech: true });
    }
    A.shake(0.35);
    if (short) s.stat.fail++; else s.stat.ok++;
    A.floatText(g.player.x, g.player.y - 90, short ? `빈 원 ${short}개` : '고루 나눔', short ? '#ff9a7a' : '#ffe08a', true);
    s.stat.log.push(['soak', +G().t.toFixed(1), counts.join('/')]);
  };
  // (공대원: 가까운 원 중 덜 찬 곳으로)
  m.goal = o => {
    if (spots.some(q => near(o, q.x, q.y, r))) return null;
    let best = null, bd = 1e9;
    for (const q of spots) { const c = bodiesFrame().filter(x => near(x, q.x, q.y, r)).length, d = hypot(o.tx - q.x, o.ty - q.y) + c * 1.5; if (d < bd) { bd = d; best = q; } }
    return best ? [best.x, best.y] : null;
  };
  m.cost = (x, y) => (spots.some(q => inR(q.x, q.y, x, y, r)) ? -6 : 0);
  m.draw = ctx => { for (const q of spots) ringK(ctx, q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 + 4, r, 'gold', prog(m), { old: '255,210,60', arrows: true }); };
  m.over = ctx => {
    for (const q of spots) {
      let c = 0;
      for (const o of bodiesFrame()) if (near(o, q.x, q.y, r)) c++;
      A.text(ctx, `${c}/${need}`, q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 + 26, c >= need ? '#ffe08a' : '#ff9a7a');
    }
  };
  return m;
};

// ---- 새 기믹 (레이드 감사 E-3) ----
const headY = o => o.y - (o.m ? o.m.h * (o.scale || 1) : 58) - 34;
const alive = o => (o === G().player ? !G().dead : !o.dead && !o.down && o.hp > 0);
/** 무기 읽기: 보스 머리 위에 푸른 빛(밖이 터진다, 품으로) 또는 붉은 불(안이 터진다, 밖으로). 장판은 마지막 1.2초에만 보인다 */
MAKERS.weapon = (def, b, s) => {
  const g = G(), at = g.t + def.cast, bx = b.tx, by = b.ty, r = 3 + (b.foot || 0), inn = Math.random() < 0.5;
  const z = zone(inn ? ringT(bx, by, r, ZR) : circleT(bx, by, r), at, { hideTo: at - 1.2, tag: 'weapon', fxN: 8 });
  const run = zoneRun({ kind: 'zone', zones: [z] }, s, MECH.zone);
  run.at = at; run.end = at; run.hard = MECH.hard.zone + 0.1;
  const id = inn ? 'bx_weapon_in' : 'bx_weapon_out';
  run.over = () => { if (G().t < at && b.hp > 0) A.fxLoop(id, b.x, headY(b) - 10, inn ? 0.9 : 1); };
  return run;
};
/** 엇갈린 표식: 산개(보라)와 모이기(금빛)가 한꺼번에. 영웅이 어느 쪽인지는 그때그때 */
MAKERS.cross = (def, b, s) => {
  const heroSpread = !G().dead && Math.random() < 0.5;
  const sp = MAKERS.spread({ ...def, n: def.n || 3, r: def.r || 2, noHero: !heroSpread }, b, s);
  const st = MAKERS.stack({ ...def, r: 1.6, on: heroSpread ? 'raider' : 'hero', exclude: sp.on }, b, s);
  const parts = st && !(heroSpread && st.tgt === G().player) ? [sp, st] : [sp];
  const m = base({ kind: 'cross', at: sp.at, hard: MECH.hard.spread, sp, st: parts[1] || null });
  m.sp0 = (s.stat.heroHit || {}).spread || 0;
  m.tick = dt => { for (const q of parts) if (!q.done) q.tick(dt); m.done = parts.every(q => q.done); };
  m.cost = (x, y, body, all) => parts.reduce((a, q) => a + q.cost(x, y, body, all), 0);
  m.goal = o => (sp.on.includes(o) || !m.st ? null : m.st.goal(o));
  m.draw = ctx => { for (const q of parts) q.draw(ctx); };
  m.over = ctx => { for (const q of parts) q.over(ctx); };
  // (판정: 영웅이 보라에 맞았거나, 금빛 고리에 들었는데 사람이 모자랐으면)
  m.heroHit = () => ((s.stat.heroHit || {}).spread || 0) > m.sp0 || !!(m.st && m.st.heroIn && m.st.n < m.st.need);
  return m;
};
/** 기억 순서: 원 네 개에 숫자가 2.2초 보이고 사라진다. 그 순서대로 터지고, 터지기 0.7초 전에야 다시 붉어진다 */
MAKERS.memory = (def, b, s) => {
  const g = G(), t = g.t, n = def.n || 4, foot = b.foot || 0, spots = [];
  for (let i = 0; i < 240 && spots.length < n; i++) {
    const a = Math.random() * Math.PI * 2, rr = rnd(2 + foot, 7.5), x = Math.round(b.tx + Math.cos(a) * rr), y = Math.round(b.ty + Math.sin(a) * rr);
    if (openT(x, y) && !spots.some(q => hypot(q[0] - x, q[1] - y) < 5)) spots.push([x, y]);
  }
  if (spots.length < 3) return null;
  const first = t + def.cast, step = def.step || 0.9, showTo = t + Math.min(2.2, def.cast - 0.8);
  const zones = spots.map(([x, y], i) => zone(circleT(x, y, 2), first + i * step, { num: i + 1, memo: true, showTo, cx: x, cy: y, tag: 'memory', fxN: 4 }));
  const run = zoneRun({ kind: 'zone', zones }, s, MECH.zone * 0.8);
  run.at = first; run.end = first + (zones.length - 1) * step; run.busyTo = run.end; run.hard = MECH.hard.zone + 0.12;
  return run;
};
/** 업화 넘기기: 낙인을 든 이는 들수록 더 타고, 몸을 부딪쳐 넘긴다. 끝날 때 든 이가 터지고 곁에 선 이도 함께 */
MAKERS.pass = (def, b, s) => {
  const g = G(), t = g.t, at = t + def.cast, end = at + (def.sec || 10), r = 2;
  const raiders = crowd().filter(o => !o.hero && alive(o) && hypot(o.tx - b.tx, o.ty - b.ty) < 14);
  const holder = g.dead ? (raiders.length ? pick(raiders) : null) : g.player;
  if (!holder) return null;
  const m = base({ kind: 'pass', at, end, r, holder, since: t, burnAt: at + 1, cool: new Map(), passes: 0, hard: 0.1 });
  const give = to => {
    m.cool.set(m.holder, G().t + 3);
    m.holder = to; m.since = G().t; m.passes++;
    A.floatText(to.x, to.y - 80, to === g.player ? '낙인 받음' : '낙인 넘김', to === g.player ? '#ff7a50' : '#ffc080', to === g.player);
    A.audio().play('flip');
  };
  m.tick = () => {
    const now = G().t, h = m.holder;
    if (!alive(h)) { const c = bodies().filter(o => o !== h && alive(o)).sort((a, q) => hypot(a.tx - h.tx, a.ty - h.ty) - hypot(q.tx - h.tx, q.ty - h.ty))[0]; if (!c) { m.done = true; return; } give(c); return; }
    if (now >= m.end) {
      m.done = true;
      hurt(h, 0.25, 'pass');
      let n = 0;
      for (const o of bodies()) if (o !== h && near(o, h.tx, h.ty, r)) { hurt(o, 0.45, 'pass'); n++; if (isHero(o)) noteHero(s, 'pass'); }
      if (isHero(h) && n) noteHero(s, 'pass');
      if (A.fxOk(s.theme.big) && A.near(h.tx, h.ty)) A.addFx(A.fxSquare(s.theme.big, 2 * r + 1, 'cv'), h.x, h.y - 4, { must: true, mech: true });
      A.shake(0.3);
      A.floatText(h.x, h.y - 96, n ? `낙인 폭발, ${n}명 휘말림` : '혼자 받아 냄', n ? '#ff8a70' : '#ffe08a', true);
      if (n) s.stat.fail++; else s.stat.ok++;
      s.stat.log.push(['pass', +now.toFixed(1), m.passes, n]);
      return;
    }
    if (now < at) return;
    // 타들어 감: 1초마다, 오래 들수록 더
    if (now >= m.burnAt) { m.burnAt = now + 1; hurt(h, 0.035 * (1 + (now - m.since) / 2), 'burn'); }
    // 넘기기: 1초 넘게 든 뒤, 1.5칸 안에 들어온, 3초 안에 넘겨준 적 없는 이에게 (끝나기 1.5초 전부터는 안 넘어간다)
    if (now - m.since < 1 || m.end - now < 1.5) return;
    for (const o of bodies()) if (o !== h && alive(o) && (m.cool.get(o) || 0) < now && hypot(o.tx - h.tx, o.ty - h.ty) <= 1.5) { give(o); break; }
  };
  m.goal = o => {
    const now = G().t, h = m.holder;
    if (o !== h || now < at || now - m.since < 1) return null;
    // (끝 무렵 든 공대원은 보스 반대쪽, 사람이 없는 데로 빠진다)
    if (m.end - now < 2.6) { const d = Math.max(1, hypot(o.tx - b.tx, o.ty - b.ty)); return [Math.round(o.tx + (o.tx - b.tx) / d * 4), Math.round(o.ty + (o.ty - b.ty) / d * 4)]; }
    let best = null, bd = 1e9;
    for (const q of bodies()) if (q !== h && alive(q) && (m.cool.get(q) || 0) < now) { const d = hypot(q.tx - o.tx, q.ty - o.ty); if (d < bd) { bd = d; best = q; } }
    return best && bd < 10 ? [best.tx, best.ty] : null;
  };
  m.cost = (x, y, body, all) => {
    const h = m.holder, left = m.end - G().t;
    if (left > 2.6) return 0;
    if (body === h) return countIn(all || bodies(), body, x, y, r) * 4;
    return inR(h.tx, h.ty, x, y, r) ? 8 : 0;
  };
  m.draw = ctx => {
    const h = m.holder, left = m.end - G().t;
    if (!alive(h)) return;
    // (든 이의 발밑에 터질 범위 2칸이 늘 보이고, 끝나기 3.5초 전부터 붉게 차오른다: 보이는 것 = 맞는 것)
    if (left < 3.5) ringK(ctx, h.x, h.y, r, 'danger', clamp(1 - left / 3.5, 0, 1), { old: s.theme.rgb, fill: true, strong: true, mark: 'spread', col: TG_KIND.brand.col });
    else ringK(ctx, h.x, h.y, r, 'danger', 0, { old: s.theme.rgb, fill: false, closing: false, alpha: 0.55, mark: 'spread', col: TG_KIND.brand.col });
  };
  m.over = ctx => {
    const h = m.holder;
    if (!alive(h)) return;
    A.fxLoop('bx_brand', h.x, headY(h) + 2, 0.8);
    const left = Math.max(0, m.end - G().t);
    A.text(ctx, `낙인 ${Math.ceil(left)}`, h.x, h.y + 26, left < 3 ? '#ff6040' : '#ffd0a0', 1.2);
  };
  return m;
};
/** 빛 운반: 빛을 든 이(영웅, 때로 공대원) 곁 2.4칸만 밝다. 어둠이 1.6초 간격으로 세 번 덮친다 */
MAKERS.light = (def, b, s) => {
  const g = G(), t = g.t, at = t + def.cast, n = def.n || 3, step = 1.6, R = 2.4;
  let holder = g.player;
  if (def.on === 'raider' || g.dead) { const pool = crowd().filter(o => !o.hero && alive(o) && o.role !== 'tank' && hypot(o.tx - b.tx, o.ty - b.ty) < 12); if (pool.length) holder = pick(pool); else if (g.dead) return null; }
  const m = base({ kind: 'light', at, end: at + (n - 1) * step, holder, R, k: 0, n, step, hard: 0.08 });
  m.tick = () => {
    const now = G().t;
    while (m.k < n && now >= at + m.k * step) {
      m.k++;
      const h = m.holder;
      let out = 0;
      for (const o of bodies()) if (!(alive(h) && near(o, h.tx, h.ty, R))) { hurt(o, MECH.litShare * 0.55, 'light'); out++; if (isHero(o)) noteHero(s, 'light'); }
      if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y - 10, { scale: 1.2, must: true, mech: true, anchor: 'bottom' });
      if (alive(h) && A.fxOk('bx_light_ring') && A.near(h.tx, h.ty)) A.addFx(A.fxSquare('bx_light_ring', 2 * R + 1, 'lr'), h.x, h.y - 4, { must: true, mech: true }); // (빛 고리 한 장: 밝은 곳의 가장자리)
      s.stat.log.push(['light', +now.toFixed(1), out]);
      if (m.k >= n) m.done = true;
    }
  };
  m.goal = o => { const h = m.holder; return o !== h && alive(h) && hypot(o.tx - h.tx, o.ty - h.ty) > R - 0.5 && hypot(o.tx - h.tx, o.ty - h.ty) < 14 ? [h.tx + Math.sign(o.tx - h.tx), h.ty + Math.sign(o.ty - h.ty)] : null; };
  m.cost = (x, y, body) => { const h = m.holder; return body === h ? 0 : inR(h.tx, h.ty, x, y, R) ? -6 : G().t > at - 1.5 ? 6 : 0; };
  m.draw = ctx => { const h = m.holder; if (alive(h)) ringK(ctx, h.x, h.y, R, 'gold', 1, { old: '255,220,120', strong: true, closing: false, mark: 'stack', col: TG_KIND.light.col }); };
  m.over = ctx => {
    const h = m.holder;
    if (!alive(h)) return;
    A.fxLoop('bx_light_icon', h.x, headY(h) + 4, 0.32);
    let c = 0;
    for (const o of bodiesFrame()) if (near(o, h.tx, h.ty, R)) c++;
    A.text(ctx, `빛 ${n - m.k}`, h.x, h.y + 24, '#ffe8a0');
  };
  return m;
};
/** 바닥 붕괴: 보스를 중심으로 한 사분면(보스 발치는 남는다)이 무너져 45초 동안 허공. 그 위는 0.5초마다 아프다 */
MAKERS.collapse = (def, b, s) => {
  const g = G(), at = g.t + def.cast, bx = b.tx, by = b.ty, keep = (b.foot || 0) + 1.5, p = g.player;
  const qs = [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4];
  // (영웅이 선 사분면이 열에 여섯: 빠져나와야 한다)
  const heroA = Math.atan2(p.ty - by, p.tx - bx), mine = qs.reduce((a, q) => (Math.cos(q - heroA) > Math.cos(a - heroA) ? q : a));
  const a0 = Math.random() < 0.6 ? mine : pick(qs);
  const tiles = wedgeT(bx, by, a0, Math.PI / 4 + 0.02, 12).filter(([x, y]) => hypot(x - bx, y - by) > keep && openT(x, y));
  if (tiles.length < 10) return null;
  const z = zone(tiles, at, { tag: 'collapse', fxN: 10 });
  const run = zoneRun({ kind: 'zone', zones: [z] }, s, MECH.zone, () => { s.voids = [{ tiles: z.tiles, t0: G().t }]; hazBuild(s); A.shake(0.3); });
  run.at = at; run.end = at; run.hard = MECH.hard.zone;
  return run;
};

MAKERS.tower = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = def.r || 1.2, p = g.player, n = def.n || 3, towers = [];
  // the hero's first, 3~5 tiles from the hero toward the boss side; the others 4~7 off the boss, spread out
  const ok = (x, y) => openT(x, y) && !towers.some(q => hypot(q.x - x, q.y - y) < 4) && hypot(x - b.tx, y - b.ty) > (b.foot || 0) + 2.5;
  for (let i = 0; i < 80 && towers.length < n; i++) {
    const hero = !towers.length;
    const cx = hero ? p.tx : b.tx, cy = hero ? p.ty : b.ty, a = Math.random() * Math.PI * 2, rr = hero ? rnd(3, 5) : rnd(4, 7.5);
    const x = Math.round(cx + Math.cos(a) * rr), y = Math.round(cy + Math.sin(a) * rr);
    if (ok(x, y)) towers.push({ x, y, hero, need: hero ? 1 : 1, got: 0 });
  }
  if (!towers.length) return null;
  const m = base({ kind: 'tower', towers, at, r, hard: MECH.hard.tower });
  m.inT = (o, q) => near(o, q.x, q.y, r);
  m.tick = () => {
    if (G().t < at) return;
    m.done = true;
    let miss = 0, heroMiss = false;
    for (const q of towers) {
      const who = q.hero ? (!g.dead && m.inT(p, q) ? [p] : []) : bodies().filter(o => !isHero(o) && m.inT(o, q));
      if (!q.hero && !g.dead && m.inT(p, q)) who.push(p); // (the hero may soak another's too)
      q.got = who.length;
      for (const o of who) hurt(o, MECH.tower, 'tower');
      if (A.fxOk(s.theme.tower)) A.addFx(s.theme.tower, q.x * TILE + TILE / 2, q.y * TILE + TILE - 4, { scale: 1.2, anchor: 'bottom', must: true, mech: true });
      if (who.length < q.need) { miss++; if (q.hero && !g.dead) heroMiss = true; }
    }
    s.stat.log.push(['tower', +G().t.toFixed(1), towers.map(q => (q.hero ? 'H' : '') + q.got).join(' ')]);
    if (miss) {
      raidWide(Math.min(0.6, MECH.towerFail + MECH.towerFailMore * (miss - 1) + (heroMiss ? MECH.heroTowerFail - MECH.towerFail : 0)), 'towerFail');
      A.banner(heroMiss ? '내 탑 비움: 공대 전체 피해' : `빈 탑 ${miss}개: 공대 전체 피해`);
      A.shake(0.45);
      A.quake('wipe'); // (화면 흔들림: 공대 전체가 무너지는 한 방)
      burstOver(s, bodies().map(o => [o.tx, o.ty]), s.theme.hit, 0.9, 10);
      s.stat.fail++;
      if (heroMiss) s.stat.heroFail = (s.stat.heroFail || 0) + 1;
    } else { s.stat.ok++; A.floatText(p.x, p.y - 96, '탑 모두 막음', '#ffe08a', true); }
    m.miss = miss;
  };
  m.cost = (x, y, body) => {
    const q = body.mechTower;
    if (isHero(body)) { const h = towers[0]; return h && inR(h.x, h.y, x, y, r) ? -8 : 0; }
    return q && inR(q.x, q.y, x, y, r) ? -7 : 0;
  };
  m.draw = ctx => { const k = prog(m); for (const q of towers) towerAt(ctx, s, q, r, k, m); };
  m.over = ctx => { for (const q of towers) towerTop(ctx, s, q, prog(m), m); };
  m.goal = o => (o.mechTower && towers.includes(o.mechTower) ? [o.mechTower.x, o.mechTower.y] : null);
  m.assign = list => {
    // raiders (by knack) to the towers that are not the hero's, nearest first
    for (const q of towers) if (!q.hero) {
      const c = list.filter(o => !o.mechTower).sort((a, z) => hypot(a.tx - q.x, a.ty - q.y) - hypot(z.tx - q.x, z.ty - q.y))[0];
      if (c) c.mechTower = q;
    }
  };
  return m;
};

MAKERS.buster = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = def.r || 2;
  let tgt = g.aggro && (g.aggro === g.player ? !g.dead : !g.aggro.dead && !g.aggro.down) ? g.aggro : A.raidTarget();
  if (!tgt) return null;
  const m = base({ kind: 'buster', tgt, at, r, hard: MECH.hard.buster });
  m.tick = () => {
    if (G().t < at) return;
    m.done = true;
    const alive = tgt === g.player ? !g.dead : !tgt.dead && tgt.hp > 0;
    if (!alive) return;
    // 탱커 교대 (2차 개편, FF/WoW식): 탱커 강타는 20초 동안 남는 '약화'를 쌓는다 (한 겹마다 다음 강타 +60%). 두 겹이면 다른 탱커가
    // 도발해 받아가야 한다 (war.js의 탱커가 그렇게 하고, 영웅이 두 겹이면 경고)
    const now = G().t, n = tgt.mVulnT > now ? tgt.mVuln || 0 : 0;
    hurt(tgt, (isHero(tgt) ? MECH.buster : MECH.busterMate) * (1 + 0.6 * n), 'buster');
    tgt.mVuln = n + 1; tgt.mVulnT = now + 20;
    A.floatText(tgt.x, tgt.y - 64, `약화 ${n + 1}겹`, n ? '#ff5050' : '#ffb060', true);
    if (isHero(tgt) && n + 1 >= 2) A.banner('약화 2겹: 탱커 교대');
    if (isHero(tgt)) noteHero(s, 'buster');
    for (const o of bodies()) if (o !== tgt && near(o, tgt.tx, tgt.ty, r)) { hurt(o, MECH.busterSplash, 'buster'); if (isHero(o)) noteHero(s, 'busterSplash'); }
    A.shake(0.35);
    if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, tgt.x, tgt.y + 4, { scale: 0.85, must: true, mech: true, anchor: 'bottom' });
    if (A.fxOk(s.theme.hit)) A.addFx(s.theme.hit, tgt.x, tgt.y - 24, { scale: 2.2, must: true, mech: true });
  };
  m.cost = (x, y, body, all) => (body !== tgt && inR(tgt.tx, tgt.ty, x, y, r) ? 8 : body === tgt ? countIn(all || bodies(), body, x, y, r) * 2 : 0);
  m.draw = ctx => { if (tgt === g.player ? !g.dead : !tgt.dead) ringK(ctx, tgt.x, tgt.y, r, 'danger', prog(m), { old: s.theme.rgb, fill: true, strong: true, accent: s.theme.rgb, mark: 'buster' }); };
  m.over = ctx => { if (tgt === g.player ? !g.dead : !tgt.dead) iconOver(ctx, tgt, '#ff4030', 'buster'); };
  return m;
};

// 공대 전체 피해 (2차 개편, FF/WoW의 레이드와이드): 피할 수 없다. 체력을 채워 두고 버티는 힐 점검 (신화는 이어서 3초 출혈)
MAKERS.raidwide = (def, b, s) => {
  const g = G(), at = g.t + def.cast, share = def.share || 0.18;
  const m = base({ kind: 'raidwide', at, hits: 0 });
  m.end = at + (def.bleed ? 3 : 0);
  m.tick = () => {
    const t = G().t;
    if (!m.hits && t >= at) {
      m.hits = 1;
      raidWide(share, 'raidwide');
      A.shake(0.45);
      if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y - 10, { scale: 1.6, must: true, mech: true, anchor: 'bottom' });
      A.floatText(g.player.x, g.player.y - 90, def.name, `rgb(${s.theme.rgb})`, true);
    }
    if (def.bleed && m.hits && m.hits < 4 && t >= at + m.hits) { m.hits++; raidWide(share * 0.15, 'raidwide'); }
    if (t >= m.end && m.hits) m.done = true;
  };
  // (레이드 감사 2026-12-14: 피할 수 없는 것을 바닥 원으로 그리면 피할 수 있어 보였다. 바닥엔 그리지 않고 화면 가장자리가 어두워진다: drawOver)
  m.draw = () => {};
  m.edge = true;
  return m;
};

MAKERS.dps = (def, b, s) => {
  const g = G(), Wr = W(), at = g.t + def.cast;
  if (s.light || Wr.shield) return null;
  // the shield: the cast's seconds of the hero's blows (its rate of late, as at the raid's 권장 전투력) and of the raiders' (they count dpsAi)
  const r = rateNow(s), rec = Wr.recCp && Wr.heroCp ? clamp(Math.pow(Wr.recCp / Wr.heroCp, MECH.dpsCpExp), 0.7, 1.8) : 1;
  const hp = def.cast * (MECH.dpsHero * r.hero * rec + MECH.dpsAi * r.ai) * (def.k || 1);
  const sh = { hp, max: hp, kind: 'mech', name: def.name };
  s.stat.log.push(['dps', +g.t.toFixed(1), Math.round(hp), Math.round(r.hero), Math.round(r.ai), +rec.toFixed(2)]);
  Wr.shield = sh;
  const m = base({ kind: 'dps', at, shield: sh, hard: 0, busyTo: at });
  m.tick = () => {
    const t = G().t;
    // (피의 제단: the altar's apparition — 날개 달린 관 — behind the boss while the rite is cast)
    if (s.theme.altar && sh.hp > 0 && t >= (m.altarAt || 0) && A.fxOk(s.theme.altar)) { m.altarAt = t + 2.4; A.addFx(s.theme.altar, b.x, b.y - 40 - (b.m ? b.m.h * b.scale * 0.6 : 120), { scale: 1.2, must: true, mech: true }); }
    if (sh.hp <= 0) {
      m.done = true;
      if (Wr.shield === sh) Wr.shield = null;
      Wr.exposed = t + 6;
      b.stun = Math.max(b.stun || 0, 3);
      S().cast = null;
      A.banner(`${def.name} 파괴: 6초간 피해 +30%`);
      A.floatText(b.x, b.y - 140, '보호막 파괴!', '#9ad8ff', true);
      if (A.fxOk(A.FX.shield)) A.addFx(A.FX.shield, b.x, b.y - 60, { scale: 2.4, must: true, mech: true });
      s.stat.ok++; s.stat.dpsOk = (s.stat.dpsOk || 0) + 1;
      s.stat.log.push(['dpsOk', +t.toFixed(1), +(at - t).toFixed(1)]);
      S().next = Math.max(S().next, t + 4);
      return;
    }
    if (t < at) return;
    m.done = true;
    if (Wr.shield === sh) Wr.shield = null;
    for (const o of bodies()) hurt(o, isHero(o) ? MECH.dpsFail : MECH.dpsFailMate, 'dps');
    A.banner(`${def.name}: 보호막 파괴 실패`);
    A.shake(0.8);
    A.quake('wipe');
    A.dark(0.5);
    burstOver(s, bodies().map(o => [o.tx, o.ty]), s.theme.zone, 1.2, 12);
    if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y, { scale: 1.6, must: true, mech: true, anchor: 'bottom' });
    s.stat.fail++; s.stat.dpsFail = (s.stat.dpsFail || 0) + 1;
    s.stat.log.push(['dpsFail', +t.toFixed(1), +(sh.hp / sh.max).toFixed(2)]);
  };
  // (가독성 2차: 깨야 할 대상 — 보스 둘레 조준 꺾쇠와 머리 위 조준경 패)
  m.draw = ctx => { if (TOP) { ctx.save(); tgMark(ctx, 'break', b.x, b.y - 4, ((b.foot || 0) + 1.6) * TILE + TILE / 2, 1 - sh.hp / sh.max, { col: COL_SHIELD }); ctx.restore(); } };
  m.over = ctx => { if (b.hp > 0 && W().shield === sh) tgHead(ctx, 'break', b.x, headY(b) - 6, { col: COL_SHIELD }); };
  return m;
};

MAKERS.adds = (def, b, s) => {
  if (s.light) return null;
  const g = G(), Wr = W(), at = g.t + def.cast, list = [];
  const r = rateNow(s), rec = Wr.recCp && Wr.heroCp ? clamp(Math.pow(Wr.recCp / Wr.heroCp, MECH.dpsCpExp), 0.7, 1.8) : 1;
  const m = base({ kind: 'adds', at, list, hard: 0, hold: false });
  m.spawned = false;
  m.tick = dt => {
    const t = G().t;
    if (!m.spawned) {
      if (t < at) return;
      m.spawned = true;
      for (let i = 0; i < (def.n || 2); i++) {
        const sp = A.raidSpot(3, 6);
        const mon = (def.unit && A.monster(def.unit)) || A.pickMonster(true);
        const e = sp && A.addEnemy(mon, 'champ', { name: def.unit ? def.name : def.kind === 'heal' ? '치유의 권속' : '수호의 권속', scale: def.unit ? 1 : 1.3 }, 0, sp);
        if (!e) continue;
        e.hp = e.maxHp = Math.max(1, MECH.addsHp * r.hero * rec + 2 * r.ai * 0.2);
        e.mechAdd = def.kind;
        e.dmg *= 0.6;
        list.push(e);
      }
      m.until = t + def.sec;
      if (!list.length) { m.done = true; return; }
      A.say(`${def.name}: 표시된 권속을 먼저 쓰러뜨리세요! (${def.sec}초)`, 'warn');
      return;
    }
    const live = list.filter(e => e.hp > 0 && G().enemies.includes(e));
    if (!live.length) { m.done = true; s.stat.ok++; A.banner(`${def.name} 처치!`); return; }
    if (def.kind === 'heal' && !(b.stun > 0)) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * MECH.addsHeal * live.length * (dt || 0));
    if (t >= m.until) {
      m.done = true;
      for (const e of live) { A.kill(e); }
      raidWide(MECH.addsBoom * live.length, 'adds');
      A.banner(`${def.name} 폭주`);
      A.shake(0.4);
      A.quake('wipe');
      s.stat.fail++;
    }
  };
  m.cost = () => 0;
  m.draw = ctx => { if (TOP) { ctx.save(); for (const e of list) if (e.hp > 0) tgMark(ctx, 'break', e.x, e.y - 4, TILE * 1.2, 1, { col: def.kind === 'heal' ? COL_HEAL : COL_ADDS }); ctx.restore(); } };
  m.over = ctx => { for (const e of list) if (e.hp > 0) iconOver(ctx, e, def.kind === 'heal' ? '#78ff8c' : '#78c8ff', 'add'); };
  m.guard = () => (def.kind === 'shield' && list.some(e => e.hp > 0) ? 0.35 : 1);
  return m;
};

/** Every body dragged in (n tiles toward the boss) or thrown out (knock: n tiles away). */
function carryAll(b, n, away) {
  const g = G();
  for (const o of bodies()) {
    const dx = o.tx - b.tx, dy = o.ty - b.ty, d = hypot(dx, dy) || 1;
    const ux = dx / d * (away ? 1 : -1), uy = dy / d * (away ? 1 : -1);
    let tx = o.tx, ty = o.ty;
    const steps = away ? n : Math.min(n, Math.max(0, d - (b.foot || 0) - 1));
    let fell = false;
    for (let k = 1; k <= steps; k++) {
      const x = Math.round(o.tx + ux * k), y = Math.round(o.ty + uy * k);
      if (!openT(x, y)) { fell = away; break; }
      tx = x; ty = y;
    }
    if (tx !== o.tx || ty !== o.ty) A.carry(o, tx, ty);
    o.mechFell = fell;
  }
  A.shake(0.4);
}
MAKERS.pull = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = (def.r || 3) + (b.foot || 0);
  const m = base({ kind: 'pull', at, hard: MECH.hard.pull });
  const bite = zone(circleT(b.tx, b.ty, r), at + 1.9, { fxN: 6 });
  m.zones.push(bite);
  const run = zoneRun(m, s, MECH.zone, null);
  let pulled = false;
  const tk = run.tick;
  run.tick = () => {
    if (!pulled && G().t >= at) {
      pulled = true;
      carryAll(b, def.n || 3, false);
      if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y, { scale: 1.2, must: true, mech: true, anchor: 'bottom' });
      A.banner(`${def.name}: 원 밖으로`);
    }
    tk();
  };
  run.cost = (x, y) => { const t = G().t; return bite.set.has(dk(x, y)) && pulled ? 10 : !pulled && hypot(x - b.tx, y - b.ty) < r + (def.n || 3) + 0.5 ? 3 : 0; };
  // (가독성 2차: 당겨질 길 — 보스 쪽으로 흘러드는 꺾쇠 줄)
  const dr = run.draw;
  run.draw = ctx => { dr(ctx); if (!pulled && TOP) { ctx.save(); tgMark(ctx, 'pull', b.x, b.y, 0, prog(run), { r0: (r + 0.5) * TILE, len: (def.n || 3) * TILE + TILE }); ctx.restore(); } };
  run.at = at; run.end = bite.at;
  return run;
};
MAKERS.devour = (def, b, s) => {
  // 도철: dragged in, then the maw bites round it — and a stack on the hero to meet outside it
  const pm = MAKERS.pull(def, b, s);
  const st = MAKERS.stack({ ...def, on: 'hero', r: 1.6, cast: def.cast + 2.6 }, b, s);
  pm.t0 = st.t0 = G().t;
  const both = base({ kind: 'devour', at: pm.at, end: st.at, hard: MECH.hard.pull + 0.04 });
  both.tick = dt => { if (!pm.done) pm.tick(dt); if (!st.done) st.tick(dt); both.done = pm.done && st.done; };
  both.cost = (x, y, body, all) => pm.cost(x, y, body, all) + (G().t > pm.at ? st.cost(x, y, body, all) : 0);
  both.draw = ctx => { pm.draw(ctx); if (G().t > pm.at - 0.5) st.draw(ctx); };
  both.over = ctx => { st.over(ctx); };
  both.parts = [pm, st];
  return both;
};
MAKERS.knock = (def, b, s) => {
  // thrown n tiles out from the boss; a burning ring past `ring` tiles (and the void, and the pools) strikes who lands there
  const g = G(), at = g.t + def.cast, n = def.n || 4, R = (def.ring || 8) + (b.foot || 0);
  const m = base({ kind: 'knock', at, hard: MECH.hard.knock });
  const ring = zone(ringT(b.tx, b.ty, R, R + 5), at + 0.35, { fxN: 8 });
  m.zones.push(ring);
  const run = zoneRun(m, s, MECH.knock, null);
  let thrown = false;
  const tk = run.tick;
  run.tick = () => {
    if (!thrown && G().t >= at) {
      thrown = true;
      carryAll(b, n, true);
      for (const o of bodies()) if (o.mechFell) { hurt(o, MECH.knock, 'knock'); o.mechFell = false; if (isHero(o)) { noteHero(s, 'void'); A.floatText(o.x, o.y - 70, G().stage.id === 'raid_abyss' ? '추락' : '벽 충돌', '#ff7050', true); } }
      if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y, { scale: 1.3, must: true, mech: true, anchor: 'bottom' });
    }
    tk();
  };
  run.cost = (x, y) => {
    if (thrown) return ring.set.has(dk(x, y)) ? 10 : 0;
    const dx = x - b.tx, dy = y - b.ty, d = hypot(dx, dy) || 1;
    let lx = x, ly = y;
    for (let k = 1; k <= n; k++) { const nx = Math.round(x + dx / d * k), ny = Math.round(y + dy / d * k); if (!openT(nx, ny)) return 10; lx = nx; ly = ny; }
    return ring.set.has(dk(lx, ly)) || S().haz.has(dk(lx, ly)) ? 9 : 0;
  };
  run.draw = ctx => {
    drawZone(ctx, s, ring);
    // (가독성 2차: 밀려날 길 — 보스에게서 밖으로 흘러가는 꺾쇠 줄 여덟, 밀리는 칸 수만큼 길게. 몸 위에서 한 번)
    if (!thrown && TOP) { ctx.save(); tgMark(ctx, 'knock', b.x, b.y, 0, prog(run), { r0: ((b.foot || 0) + 1.5) * TILE, len: n * TILE }); ctx.restore(); }
  };
  run.at = at; run.end = ring.at;
  return run;
};
MAKERS.tether = (def, b, s) => {
  if (s.light) return null;
  const g = G(), p = g.player, at = g.t + def.cast + def.sec;
  let to = null;
  if (def.to === 'raider') {
    const pool = crowd().filter(m => !m.hero && !m.dead && !m.down && m.hp > 0 && m.role !== 'tank' && hypot(m.tx - p.tx, m.ty - p.ty) < 9);
    to = pool.length ? pick(pool) : null;
  }
  const anchor = to || b, need = def.need || 7;
  const m = base({ kind: 'tether', at, to: anchor, need, hard: MECH.hard.tether, held: 0 });
  m.tick = dt => {
    const t = G().t;
    if (g.dead) { m.done = true; return; }
    if (anchor !== b && (anchor.dead || !(anchor.hp > 0))) { m.done = true; return; }
    const d = hypot(p.tx - anchor.tx, p.ty - anchor.ty);
    m.held = d >= need ? m.held + dt : 0;
    if (m.held >= 1) {
      m.done = true;
      A.banner(`${def.name} 끊음`);
      A.floatText(p.x, p.y - 90, '사슬 끊음!', '#ffe08a', true);
      if (A.fxOk(s.theme.hit)) A.addFx(s.theme.hit, (p.x + anchor.x) / 2, (p.y + anchor.y) / 2 - 20, { scale: 1.6, must: true, mech: true });
      s.stat.ok++;
      return;
    }
    if (t < at) return;
    m.done = true;
    hurt(p, MECH.tether, 'tether');
    noteHero(s, 'tether');
    if (anchor !== b) hurt(anchor, MECH.tether * 1.2, 'tether');
    b.hp = Math.min(b.maxHp, b.hp + b.maxHp * MECH.tetherHeal);
    A.banner(`${def.name}: 보스 체력 회복`);
    A.floatText(b.x, b.y - 140, `+${Math.round(MECH.tetherHeal * 100)}%`, '#78ff8c', true);
    if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, p.x, p.y, { scale: 1, must: true, mech: true, anchor: 'bottom' });
    s.stat.fail++; s.stat.heroFail = (s.stat.heroFail || 0) + 1;
  };
  m.cost = (x, y, body) => (isHero(body) ? (hypot(x - anchor.tx, y - anchor.ty) < need ? 7 : 0) : body === anchor ? (hypot(x - p.tx, y - p.ty) < need ? 6 : 0) : 0);
  m.draw = ctx => {
    if (g.dead) return;
    // (가독성 2차: 사슬 줄 — 끊긴 굵은 선이 흐르고, 거리가 차면 금빛으로 가늘게. 몸 위에서 한 번만)
    if (!TOP) return;
    const d = hypot(p.tx - anchor.tx, p.ty - anchor.ty);
    ctx.save();
    tgChain(ctx, p.x, p.y - 26, anchor.x, anchor.y - (anchor === b ? 60 : 26), { ok: d >= need });
    ctx.restore();
  };
  m.over = ctx => {
    if (g.dead) return;
    const d = hypot(p.tx - anchor.tx, p.ty - anchor.ty);
    A.text(ctx, d >= need ? '끊는 중' : `${Math.max(0, Math.ceil(m.at - G().t))}초 ${Math.floor(d)}/${need}칸`, (p.x + anchor.x) / 2, (p.y + anchor.y) / 2 - 30, d >= need ? '#ffe08a' : '#ff9a7a');
    iconOver(ctx, p, '#ff4060', 'tether');
    if (anchor !== b) iconOver(ctx, anchor, '#ff4060', 'tether');
  };
  m.end = at;
  return m;
};
MAKERS.pools = (def, b, s) => {
  // blood welling under some of the raid (and the hero): a lasting hazard that spreads a ring every 10 s, three rings at most
  const g = G(), at = g.t + def.cast, spots = [];
  const cand = shuffle([g.player, ...crowd().filter(m => !m.hero && !m.dead && m.hp > 0)]);
  for (const c of cand) {
    if (spots.length >= (def.n || 3)) break;
    if (!spots.some(q => hypot(q[0] - c.tx, q[1] - c.ty) < 5) && hypot(c.tx - b.tx, c.ty - b.ty) > (b.foot || 0) + 2) spots.push([c.tx, c.ty]);
  }
  const m = base({ kind: 'pools', at, hard: MECH.hard.zone });
  const first = zone(spots.flatMap(([x, y]) => circleT(x, y, 1)), at, { fxN: 6 });
  m.zones.push(first);
  const run = zoneRun(m, s, MECH.zone * 0.6, () => { for (const [x, y] of spots) s.pools.push({ x, y, r: 1, t0: G().t, grow: G().t + 10 }); hazBuild(s); });
  run.at = at; run.end = at;
  return run;
};
MAKERS.shrink = (def, b, s) => {
  const g = G(), at = g.t + def.cast;
  const m = base({ kind: 'shrink', at, hard: MECH.hard.zone });
  const c = [b.tx, b.ty], R = def.R || 12;
  const z = zone(ringT(c[0], c[1], R, R + 14), at, { fxN: 10 });
  m.zones.push(z);
  const run = zoneRun(m, s, MECH.zone * 0.5, () => { s.shrinkR = R; s.shrinkC = c; hazBuild(s); });
  run.at = at; run.end = at;
  return run;
};

// ---------------------------------------------------------------- 시그니처 파훼 (레이드 2차 개편 2026-12-19)
// 사용자: "레이드는 특정 패턴이 나오면 패턴을 파훼하는 기믹이 나오고 그걸 깨면 그로기가 오거나 생존하고 아니면 즉사기나 피를 1로 만드는
// 기술이 나오거나 … 이건 뭐 그냥 큰 몬스터만 잡는 기분이야". 로스트아크 군단장(무력화, 파괴, 카운터 → 그로기 / 실패하면 전멸)과 FF14(탑,
// 모이기, 숫자 순서, 피 1: Heartless Angel, Hell's Judgment)처럼 상위 레이드 보스는 체력이 정해진 선(SIG_AT)을 넘을 때 제 이름의 큰 기술을
// 길게 시전하고, 그 사이 보스마다 다른 파훼 기믹이 선다 (raid2/a_refs.md). 깨면 그로기(SIG_GROGGY초 동안 서서 받는 피해 증가: war.js
// 무력화와 같은 상태, 같은 막대) 또는 모두 생존, 못 깨면 즉사 또는 모두 체력 1. 시전 동안 보스 체력은 그 선에서 SIG_FLOOR 넘게 내려가지
// 않는다 (딜로 기믹을 건너뛰지 못하게). 공대원은 제 눈썰미(dodge)만큼 읽고, 못 읽은 이도 2초마다 다시 볼 기회(reread)가 있다.
//   objs   — 부술 것(명검, 꽃심): 시간 안에 모두 부수면 성공. 공대원은 나눠 붙고 영웅의 단일기도 그것부터 (game.js priorityIn: sigObj)
//   towers — 봉인 탑 n개에 need명씩: 하나라도 모자라면 실패
//   gauge  — 보스를 감싼 막대(결계, 만월)를 딜로 깎기. cc: 영웅의 기절, 마비가 크게 깎는다 (로아 무력화)
//   order  — 숫자 표식이 3초 보이고 사라진 뒤 그 순서대로 하나씩 깨어난다: 깨어날 때 그 표식 위에 누가 서 있어야 한다
//   bubble / sanct — 숨 쉴 곳(공기 방울 하나 / 별빛 성역 여럿): 밖에 선 이는 즉사. 영웅과 공대의 열에 일곱이 들면 성공
const SIG_AT = [0.7, 0.35], SIG_FLOOR = 0.05, SIG_GROGGY = 6;
// 시전 막대 꼬리표 [말, telegraph.js TG_KIND]: 파훼 방식마다 (탑은 탑 표식, 부술 것과 막대는 파훼 대상, 순서는 숫자 패, 숨 쉴 곳은 안전 지대)
const SIG_CAP = { towers: ['봉인 탑 밟기', 'tower'], gauge: ['막대 깨기', 'break'], objs: ['파훼 대상 부수기', 'break'], order: ['순서대로 밟기', 'order'], bubble: ['방울 안으로', 'safe'], sanct: ['성역 안으로', 'safe'] };
const SG = (name, brk, o) => ({ t: 'sig', name, brk, cast: 10, win: 'groggy', fail: 'wipe', capKind: SIG_CAP[brk][1], ...o, cap: o.cap || o.tip || SIG_CAP[brk][0] });
export const SIGNATURE = {
  raid_abyss: SG('피의 대제사', 'towers', { n: 4, need: 2, fail: 'hp1', failName: '제물의 피', tip: '봉인 넷에 둘씩 서라', line: '네 봉인에 피를 바쳐라. 비어 있으면 너희 피를 받겠다!' }),
  raid_suhwa: SG('만월 각성', 'gauge', { cc: true, hpK: 2.3, ccChip: 0.04, label: '무력화', failName: '만월 사냥', tip: '막대를 깎아 쓰러뜨려라', line: '달이 찼다. 나를 꺾지 못하면 모두 찢긴다!' }),
  raid_otake: SG('삼명검 합일', 'objs', { cast: 11, objs: ['대통련', '소통련', '켄묘렌'], units: ['y550226', 'y550225', 'y550227'], hpK: 0.85, failName: '삼명검 일섬', tip: '세 명검을 부숴라', line: '대통련, 소통련, 켄묘렌! 세 칼이 하나 되면 모두 벤다!' }),
  raid_gumiho: SG('구미호 봉인진', 'order', { n: 4, hard: 0.3, rereadP: 0.3, fail: 'hp1', failName: '천 년 홀림', tip: '숫자 순서대로 밟아라', line: '봉인을 맺던 순서대로 밟아 보아라. 틀리면 홀린다!' }),
  raid_cheongrin: SG('심해 압궤', 'bubble', { cast: 10, win: 'survive', failName: '심해 압궤', tip: '공기 방울 안으로', line: '바다가 너희를 짓누른다. 숨 쉴 곳은 하나뿐이다!' }),
  raid_choou: SG('만개', 'objs', { hpK: 1.6, objs: ['꽃심'], near: true, unit: 'y550204', fail: 'hp1', failName: '만개의 독', tip: '꽃심을 부숴라', line: '꽃심이 피면 모두 거름이 된다!' }),
  raid_svarga: SG('인드라의 심판', 'sanct', { n: 3, hard: 0.07, cast: 9, win: 'survive', failName: '인드라의 벼락', tip: '별빛 성역 안으로', line: '별빛 성역 밖은 모두 벼락이다!' }),
  raid_vasuki: SG('할라할라 결계', 'gauge', { cast: 11, label: '결계', hpK: 0.9, fail: 'hp1', failName: '할라할라 범람', tip: '결계를 깨라', line: '결계를 깨지 못하면 독이 너희 숨을 빼앗는다!' }),
};
// 막대·부술 것의 크기: 시전 시간 × (영웅의 최근 딜 × hero + 공대원 딜 × ai). 막대는 공대원 손을 넷에 하나만 받고(war.js raidGuarded), 부술 것은 그대로
const SIGK = { hero: 0.36, ai: 0.1, objHero: 0.45, objAi: 0.55, ccChip: 0.1, aiChip: 0.012, okShare: 0.7 };
/** 체력 선을 넘으면 시그니처를 건다 (tick에서 매 프레임). 시전되면 true. */
function sigTick(s, b, t) {
  const g = G(), def = !g.towerSt && !b.wb && SIGNATURE[g.stage.id];
  if (!def) return false;
  s.sigI = s.sigI || 0;
  g.sigFocus = !!s.sigOn; // (시그니처 시전 중: 말풍선, 임무 알림, 작은 피해 숫자를 줄인다 — game.js floatText, war.js speak/taskEnd)
  if (b.swordsBroken && !(b.groggyT > t) && !s.sigOn) b.swordsBroken = null; // (부서진 명검은 그로기 동안만 비고, 다시 쥔다: bossblade.js가 읽음)
  if (!s.sigDue && !s.sigOn && s.sigI < SIG_AT.length && b.hp <= SIG_AT[s.sigI] * b.maxHp) { s.sigDue = SIG_AT[s.sigI]; s.sigI++; s.sigDueT = t; }
  // (자리가 안 나거나 오래 막히면 이번 것은 건너뛴다: 보스 피를 붙잡아 둔 채 끝없이 기다리지 않게)
  if (s.sigDue && t - (s.sigDueT ?? t) > 15) { s.sigDue = 0; (s.stat.sigSkip = (s.stat.sigSkip || 0) + 1); }
  const lineK = s.sigDue || (s.sigOn ? s.sigOn.k : 0);
  if (lineK && b.hp > 0 && b.hp < (lineK - SIG_FLOOR) * b.maxHp) b.hp = (lineK - SIG_FLOOR) * b.maxHp;
  if (!s.sigDue || (s.cast && s.cast.at > t) || W().shield || b.stun > 0 || b.groggyT > t || (b.rg && b.rg.until > t)) return false;
  const k = s.sigDue;
  s.sigDue = 0;
  if (!cast(s, b, def)) { s.sigDue = k; return false; }
  s.sigOn = { k, t0: t };
  return true;
}
const SIG_BRK = {};
MAKERS.sig = (def, b, s) => {
  const M = SIG_BRK[def.brk], m = M && M(def, b, s);
  if (!m) return null;
  base(m);
  m.kind = 'sig'; m.sig = def; m.reread = true; m.busyTo = m.at;
  if (def.hard !== undefined) m.hard = def.hard; else if (m.hard === undefined) m.hard = 0.06;
  m.rereadP = def.rereadP ?? 0.45;
  return m;
};
/** 파훼의 끝: 성공이면 그로기 또는 생존, 실패면 즉사 또는 체력 1. safe: 실패해도 사는 이들 (숨 쉴 곳 안). */
function sigEnd(s, b, m, ok, safe = null, note = '') {
  if (m.done) return;
  m.done = true;
  const g = G(), t = g.t, def = m.sig;
  s.sigOn = null;
  if (s.cast && s.cast.kind === 'sig') s.cast = null;
  const st = s.stat.sig || (s.stat.sig = { ok: 0, fail: 0, log: [] });
  st[ok ? 'ok' : 'fail']++;
  st.log.push([def.brk, +t.toFixed(1), ok ? 1 : 0, note, +(t - m.t0).toFixed(1)]);
  if (ok) s.stat.ok++; else s.stat.fail++;
  // (숨 쉴 곳: 성공해도 밖에 선 이는 죽는다 — 제 몫을 못 한 이만)
  if (safe) { let n = 0; for (const o of bodies()) if (!safe.has(o)) { sigKill(o, b); n++; } if (n && ok) A.floatText(g.player.x, g.player.y - 120, `밖에 선 ${n}명 쓰러짐`, '#ff9a7a', true); }
  if (ok) {
    if (def.win === 'groggy') sigGroggy(s, b);
    else {
      A.herald('파훼 성공', `${def.name}을 버텨 냈다`, 'gold', { pri: 9, ms: 2200, snd: 'quest' });
      A.floatText(b.x, b.y - 150, '파훼 성공', '#ffe14a', true);
      s.next = Math.max(s.next, t + 4);
    }
    return;
  }
  // 실패: 보스가 그 기술을 내리친다 (테마의 큰 그림, 화면이 한 번 흔들리고 어두워진다)
  if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y, { scale: 1.8, must: true, mech: true, anchor: 'bottom' });
  burstOver(s, bodies().map(o => [o.tx, o.ty]), s.theme.hit, 1.1, 10);
  A.quake('wipe');
  A.dark(0.6);
  if (b.hp > 0) { b.atkAt = t; b.lunge = Math.max(b.lunge || 0, 0.6); }
  b.bubble = { text: `${def.failName}!`, t };
  if (def.fail === 'wipe') {
    if (!safe) for (const o of bodies()) sigKill(o, b);
    A.herald('파훼 실패', `${def.failName}: 즉사`, 'red', { pri: 9, ms: 2600, snd: 'ext_drums' });
  } else {
    for (const o of bodies()) {
      if (isHero(o)) g.player.hp = Math.min(g.player.hp, 1);
      else o.hp = Math.min(o.hp, 1);
    }
    A.floatText(g.player.x, g.player.y - 100, '체력 1', '#ff5040', true);
    A.herald('파훼 실패', `${def.failName}: 모두 체력 1`, 'red', { pri: 9, ms: 2600, snd: 'ext_drums' });
    s.next = Math.max(s.next, t + 7); // (체력 1: 힐이 채울 틈)
  }
}
function sigKill(o, b) {
  if (isHero(o)) { if (!G().dead) A.hurtHero(G().player.maxHp * 50, b, 'sig'); }
  else if (alive(o)) A.hurtMember(o, o.maxHp * 50, b);
}
/** 그로기: 보스가 SIG_GROGGY초 무릎 꿇고(war.js 무력화와 같은 상태: 체력바 아래 막대, 받는 피해 증가), 공대는 몰아친다. */
function sigGroggy(s, b) {
  const g = G(), t = g.t, sec = SIG_GROGGY, Wr = W(), take = (Wr.affix && Wr.affix.groTake) || 1.5;
  b.rg = b.rg || { v: 100, max: 100, until: 0, n: 0, hero: 0, last: -99, heroT: -99 };
  b.rg.until = Math.max(b.rg.until || 0, t + sec);
  b.groggyT = t + sec;
  b.stun = Math.max(b.stun || 0, sec);
  s.groggyTo = t + sec;
  s.next = Math.max(s.next, t + sec + 3);
  b.bubble = { text: '크윽!', t };
  (s.stat.sig.groggy = (s.stat.sig.groggy || 0) + 1);
  A.herald('파훼 성공', `그로기 ${sec}초, 받는 피해 +${Math.round((take - 1) * 100)}%`, 'gold', { pri: 9, ms: 2400, snd: 'thud' });
  A.audio().play('ext_gong');
  if (A.hitStop) A.hitStop(0.12, 'groggy');
  A.floatText(b.x, b.y - 150, '그로기!', '#ffe14a', true);
  if (A.FX && A.fxOk(A.FX.shield)) A.addFx(A.FX.shield, b.x, b.y - 60, { scale: 2.4, must: true, mech: true });
  A.mechCall('groggy', ['그로기! 다 쏟아부어요!', '지금이에요, 필살기!', '무릎 꿇었다, 몰아쳐요!']);
  // 영웅의 필살기: 손을 놓고 있는 영웅(자동)은 그로기에 맞춰 쓴다. 손으로 하는 중이면 플레이어 몫
  if (A.heroIdle && A.heroIdle() > 2.5 && A.ult) A.ult();
}
/** 둘레에 흩어진 빈 칸 n개 (보스에서 r0~r1, 서로 gap 넘게). */
function sigSpots(b, n, r0, r1, gap, hr = 2) {
  const out = [], foot = b.foot || 0, reach = walkable(b.tx, b.ty, Math.ceil(r1 + foot + 3));
  // (걸어서 먼 칸은 빼고: 허공을 빙 돌아야 닿는 자리엔 시전 안에 못 간다. 남는 장판 곁은 먼저 피하되, 자리가 모자라면 그래도 세운다)
  for (const avoidHaz of [true, false]) for (let i = 0; i < 200 && out.length < n; i++) {
    const a = (out.length / n) * Math.PI * 2 + rnd(-0.5, 0.5), rr = rnd(r0 + foot, r1 + foot), x = Math.round(b.tx + Math.cos(a) * rr), y = Math.round(b.ty + Math.sin(a) * rr);
    const pd = reach.get(dk(x, y));
    if (pd !== undefined && pd <= hypot(x - b.tx, y - b.ty) * 1.5 + 2 && !(avoidHaz && hazNear(x, y, hr)) && !out.some(q => hypot(q.x - x, q.y - y) < gap)) out.push({ x, y });
  }
  return out;
}
/** 남는 장판(웅덩이, 허공 가장자리)이 2칸 안에 있나: 그 위에 탑, 방울을 세우면 공대원이 장판을 피해 밖에 선다. */
function hazNear(x, y, R = 2) { const h = S() && S().haz; if (!h || !h.size) return false; for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) if (h.has(dk(x + dx, y + dy))) return true; return false; }
/** 보스 발치에서 걸어 닿는 칸 (R칸 안): 피의 제단처럼 허공으로 갈린 땅에서 닿지 못할 섬에 탑을 세우지 않게. */
function walkable(x0, y0, R) {
  const seen = new Map([[dk(x0, y0), 0]]), q = [[x0, y0]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = dk(nx, ny);
      if (seen.has(k) || Math.abs(nx - x0) > R || Math.abs(ny - y0) > R || !openT(nx, ny)) continue;
      seen.set(k, seen.get(dk(x, y)) + 1); q.push([nx, ny]);
    }
  }
  return seen;
}
/** 빈 칸 하나를 공대원마다: 원 안의 칸, 아직 아무도 고르지 않은 것 먼저. */
function spotIn(q, r, taken) {
  const R = Math.floor(r);
  let best = null, bd = 1e9;
  for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    const x = q.x + dx, y = q.y + dy;
    if (hypot(dx, dy) > r - 0.3 || !openT(x, y)) continue;
    const c = (taken.get(dk(x, y)) || 0) * 3 + hypot(dx, dy) * 0.3 + Math.random() * 0.5;
    if (c < bd) { bd = c; best = [x, y]; }
  }
  if (best) taken.set(dk(best[0], best[1]), (taken.get(dk(best[0], best[1])) || 0) + 1);
  return best;
}
const pTile = o => [o.tx, o.ty];
const notHeal = o => o.role !== 'healer';

// 부술 것 (오타케마루의 세 명검, 초우황의 꽃심)
SIG_BRK.objs = (def, b, s) => {
  const g = G(), t = g.t, at = t + def.cast, list = [], names = def.objs || ['핵'];
  const r = rateNow(s), raw = r.ai * (W().afkNow ? 2 : 1); // (자리비움: 보스에 반만 들던 손이 부술 것에는 온전히)
  const total = Math.max(1, def.cast * (SIGK.objHero * r.hero + SIGK.objAi * raw) * (def.hpK || 1));
  const mon = (def.unit && A.monster(def.unit)) || (g.stage.boss && A.monster(g.stage.boss.id)) || A.pickMonster(true);
  names.forEach((nm, i) => {
    // (오타케마루: 연의 '날아다니는 명검' 유닛 — 같은 id의 칼이 떠 있으면 agent C의 bossblade.js는 보스 곁에서 그 칼을 빼고 그린다)
    const sp = def.near ? A.raidSpot(2, 3) : A.raidSpot(4, 7), u = def.units && A.monster(def.units[i]);
    const e = sp && A.addEnemy(u || mon, 'champ', { name: nm, scale: u ? 1.6 : def.near ? 1.2 : 0.75 }, 0, sp);
    if (!e) return;
    e.hp = e.maxHp = total / names.length;
    e.sigObj = true; e.stun = 1e9; e.dmg = 0;
    if (def.units) e.sword = def.units[i];
    list.push(e);
  });
  if (!list.length) return null;
  s.stat.log.push(['sigObj', +t.toFixed(1), Math.round(total), Math.round(r.hero), Math.round(raw)]);
  const live = () => list.filter(e => e.hp > 0 && G().enemies.includes(e));
  const m = { at, list, hard: 0.05 };
  m.tick = () => {
    const l = live();
    for (const e of list) if (e.sword && !(e.hp > 0)) (b.swordsBroken = b.swordsBroken || {})[e.sword] = true; // (부서진 명검: 보스 곁에서도 지운다)
    if (!l.length) return sigEnd(s, b, m, true, null, `${(at - G().t).toFixed(1)}s`);
    if (G().t >= at) { for (const e of l) A.kill(e); sigEnd(s, b, m, false, null, `${l.length}left`); } // (실패: 세 칼이 주인 손으로 돌아가 내리친다)
  };
  m.gauge = () => { let h = 0, mx = 0; for (const e of list) { mx += e.maxHp; if (e.hp > 0) h += e.hp; } return mx ? h / mx : 0; };
  m.assign = rs => { const l = live(); let i = 0; for (const o of rs.filter(notHeal).filter(o => o.role !== 'tank').sort((a, z) => a.tx - z.tx)) o.sigAim = l[i++ % l.length]; };
  const aimOf = o => { let e = o.sigAim; if (!e || !(e.hp > 0)) { const l = live(); e = o.sigAim = l.length ? l.reduce((a, z) => (hypot(z.tx - o.tx, z.ty - o.ty) < hypot(a.tx - o.tx, a.ty - o.ty) ? z : a)) : null; } return e; };
  m.aim = o => (notHeal(o) && o.role !== 'tank' ? aimOf(o) : null);
  m.goal = o => {
    const e = m.aim(o);
    if (!e) return null;
    const d = hypot(o.tx - e.tx, o.ty - e.ty), reach = o.kit && o.kit.range > 1 ? Math.min(3, o.kit.range - 0.5) : 1;
    if (d <= reach + 0.4) return [o.tx, o.ty];
    return [Math.round(e.tx + (o.tx - e.tx) / Math.max(1, d) * reach), Math.round(e.ty + (o.ty - e.ty) / Math.max(1, d) * reach)];
  };
  m.heroGoal = p => { let e = null, d = 1e9; for (const z of list) if (z.hp > 0) { const v = hypot(z.tx - p.tx, z.ty - p.ty); if (v < d) { d = v; e = z; } } return e && d > 1.5 ? [e.tx, e.ty] : null; }; // (손 놓은 영웅: 가장 가까운 것에 붙는다)
  m.cost = (x, y, body) => {
    if (!isHero(body)) return 0;
    let best = 1e9;
    for (const e of list) if (e.hp > 0) best = Math.min(best, hypot(x - e.tx, y - e.ty));
    return best <= 1.5 ? -7 : best < 1e8 ? Math.min(4, best * 0.4) : 0;
  };
  m.draw = ctx => { if (TOP) { ctx.save(); for (const e of list) if (e.hp > 0) tgMark(ctx, 'break', e.x, e.y - 4, TILE * 1.4, 1 - e.hp / e.maxHp, { strong: true }); ctx.restore(); } };
  m.over = ctx => {
    for (const e of list) if (e.hp > 0) { iconOver(ctx, e, '#ff6040', 'add'); A.text(ctx, e.name, e.x, e.y + 24, '#ffd0a0', 1.1); }
  };
  m.focus = () => live();
  return m;
};
// 봉인 탑 (피의 제단): 넷에 둘씩
SIG_BRK.towers = (def, b, s) => {
  const g = G(), at = g.t + def.cast, r = 1.4, need = def.need || 2;
  const towers = sigSpots(b, def.n || 4, 4, 7, 4.5).map(q => ({ ...q, hero: false, need, got: 0 }));
  if (towers.length < 2) return null;
  const m = { at, towers, r };
  m.inT = (o, q) => near(o, q.x, q.y, r);
  m.tick = () => {
    if (G().t < at) return;
    let miss = 0;
    for (const q of towers) { q.got = bodies().filter(o => m.inT(o, q)).length; if (q.got < q.need) miss++; if (A.fxOk(s.theme.tower)) A.addFx(s.theme.tower, q.x * TILE + TILE / 2, q.y * TILE + TILE - 4, { scale: 1.2, anchor: 'bottom', must: true, mech: true }); }
    const al = crowd().filter(o => !o.hero && alive(o)), far = al.filter(o => b2(o, b) > 16).length, asg = towers.map(q => al.filter(o => o.sigTower === q).length).join('/');
    if (miss && window.__sigDiag) { const w = towers.reduce((a, z) => (z.got < a.got ? z : a)); s.stat.diag = (s.stat.diag || []).concat([{ t: +G().t.toFixed(1), tw: [w.x, w.y], b: [b.tx, b.ty], foot: b.foot, rs: al.filter(o => o.sigTower === w).map(o => { const r = m.read && m.read.get(o); return [o.tx, o.ty, r ? +r.ok : -1, o.taskGo ? o.taskGo.at.join(',') : '-', o.sigSpot ? o.sigSpot.join(',') : '-', o.role, o.stun > 0 ? 'stun' : '', o.target === b ? 'tB' : '', o.sigSpot ? viaPath(s, o, o.sigSpot).join(',') : '', o.dest ? o.dest.join(',') : '-', o.blocked || 0]; }) }]); }
    sigEnd(s, b, m, !miss, null, `${towers.map(q => q.got).join('/')} 산 ${al.length} 멀리 ${far} 배정 ${asg}`);
  };
  m.assign = rs => {
    const pool = rs.filter(o => o.role !== 'tank').slice();
    // 탑마다 need+1명씩, 가까운 이부터
    for (let round = 0; round < need + 1; round++) for (const q of towers) {
      if (!pool.length) break;
      let bi = 0, bd = 1e9;
      pool.forEach((o, i) => { const d = hypot(o.tx - q.x, o.ty - q.y); if (d < bd) { bd = d; bi = i; } });
      const o = pool.splice(bi, 1)[0];
      o.sigTower = q;
    }
  };
  const taken = new Map();
  const fewest = (list, key) => list.reduce((a, z) => (bodiesFrame().filter(o => o[key] === z).length < bodiesFrame().filter(o => o[key] === a).length ? z : a));
  const inN = q => bodiesFrame().filter(o => m.inT(o, q)).length;
  m.goal = o => {
    if (o.role === 'tank') return null;
    let q = o.sigTower; if (!q || !towers.includes(q)) q = o.sigTower = fewest(towers, 'sigTower');
    // (시전 끝 5초: 넘치는 탑의 사람이 빈 탑으로 한 번 옮겨 간다. 콜을 듣고 메우는 것처럼)
    if (o.sigMoved !== m && G().t > at - 5 && m.inT(o, q) && inN(q) - (q.out || 0) > q.need + 1) { const lack = towers.filter(z => inN(z) + (z.inc || 0) < z.need).sort((a, z) => hypot(a.x - o.tx, a.y - o.ty) - hypot(z.x - o.tx, z.y - o.ty))[0]; if (lack) { o.sigMoved = m; q.out = (q.out || 0) + 1; lack.inc = (lack.inc || 0) + 1; q = o.sigTower = lack; } }
    if (m.inT(o, q)) return pTile(o); if (!o.sigSpot || o.sigSpotQ !== q) { o.sigSpot = spotIn(q, r, taken); o.sigSpotQ = q; } return o.sigSpot; };
  m.heroGoal = p => { if (towers.some(q => m.inT(p, q))) return null; const n = q => bodiesFrame().filter(o => o !== p && m.inT(o, q)).length; const q = towers.slice().sort((a, z) => (n(a) >= a.need) - (n(z) >= z.need) || hypot(a.x - p.tx, a.y - p.ty) - hypot(z.x - p.tx, z.y - p.ty))[0]; return q ? [q.x, q.y] : null; }; // (모자란 탑 가운데 가까운 것)
  m.cost = (x, y, body) => {
    if (!isHero(body)) { const q = body.sigTower; return q && towers.includes(q) && inR(q.x, q.y, x, y, r) ? -7 : 0; }
    let c = 0;
    for (const q of towers) if (inR(q.x, q.y, x, y, r)) { const n = bodiesFrame().filter(o => o !== body && m.inT(o, q)).length; c = Math.min(c, n < q.need ? -9 : -4); }
    return c;
  };
  m.draw = ctx => { const k = prog(m); for (const q of towers) towerAt(ctx, s, q, r, k, m); };
  m.over = ctx => { const k = prog(m); for (const q of towers) towerTop(ctx, s, q, k, m); };
  m.stand = () => towers.map(q => [q.x, q.y]);
  return m;
};
// 막대 (수화 늑대왕의 만월, 바수키의 결계): 보스 체력 대신 막대가 맞는다
SIG_BRK.gauge = (def, b, s) => {
  const g = G(), Wr = W(), at = g.t + def.cast;
  if (Wr.shield) return null;
  const r = rateNow(s), hp = Math.max(1, def.cast * (SIGK.hero * r.hero + SIGK.ai * r.ai) * (def.hpK || 1));
  const sh = { hp, max: hp, kind: 'sig', name: def.name };
  Wr.shield = sh;
  s.stat.log.push(['sigGauge', +g.t.toFixed(1), Math.round(hp), Math.round(r.hero), Math.round(r.ai)]);
  const m = { at, shield: sh, prevSt: b.stun || 0, chipAt: g.t + 1, hard: 0 };
  m.tick = () => {
    const t = G().t;
    if (def.cc) {
      // 무력화: 영웅의 기절, 마비가 막대의 열에 하나를 깎고, 보스 곁 공대원의 제어가 1초마다 조금씩
      if ((b.stun || 0) > m.prevSt + 0.05) { sh.hp -= sh.max * (def.ccChip ?? SIGK.ccChip); A.floatText(b.x, b.y - 120, '무력화!', '#ffe14a', false); }
      m.prevSt = b.stun || 0;
    }
    {
      // 보스 곁에 붙은 공대원이 1초마다 조금씩 (막대가 영웅 한 사람의 손에만 달리지 않게)
      if (t >= m.chipAt) { m.chipAt = t + 1; const n = crowd().filter(o => !o.hero && alive(o) && notHeal(o) && hypot(o.tx - b.tx, o.ty - b.ty) < 4 + (b.foot || 0)).length; sh.hp -= sh.max * SIGK.aiChip * Math.min(6, n) / 3; }
    }
    if (sh.hp <= 0) { if (Wr.shield === sh) Wr.shield = null; return sigEnd(s, b, m, true, null, `${(at - t).toFixed(1)}s`); }
    if (t >= at) { if (Wr.shield === sh) Wr.shield = null; sigEnd(s, b, m, false, null, `${Math.round(sh.hp / sh.max * 100)}%`); }
  };
  m.heroGoal = p => (hypot(p.tx - b.tx, p.ty - b.ty) > (b.foot || 0) + 3 ? [b.tx, b.ty] : null);
  m.cost = (x, y, body) => (isHero(body) && hypot(x - b.tx, y - b.ty) <= (b.foot || 0) + 1.6 ? -2 : 0);
  m.draw = ctx => { if (TOP) { ctx.save(); tgMark(ctx, 'break', b.x, b.y - 4, ((b.foot || 0) + 1.6) * TILE + TILE / 2, 1 - Math.max(0, sh.hp) / sh.max, { col: def.cc ? undefined : COL_SHIELD }); ctx.restore(); } };
  m.over = ctx => { if (b.hp > 0) tgHead(ctx, 'break', b.x, headY(b) - 6, { col: def.cc ? undefined : COL_SHIELD }); };
  return m;
};
// 순서 밟기 (구미호): 숫자는 SHOW초 보이고 사라진다. 깨어나는 순간 그 표식 위에 누가 있어야, 아직 차례가 아닌 표식 위는 홀린다
SIG_BRK.order = (def, b, s) => {
  const g = G(), t = g.t, n = def.n || 4, r = 1.2, SHOW = 3.2, step = 1.7;
  const seals = sigSpots(b, n, 3.5, 6.5, 4);
  if (seals.length < 3) return null;
  shuffle(seals);
  const first = t + def.cast - (seals.length - 1) * step;
  seals.forEach((q, i) => { q.i = i; q.act = first + i * step; q.done = false; });
  const m = { at: seals[seals.length - 1].act, seals, r, showTo: t + SHOW, k: 0, miss: 0, wrong: 0 };
  const cur = () => seals[m.k];
  m.tick = () => {
    const now = G().t;
    while (m.k < seals.length && now >= cur().act) {
      const q = cur(), on = bodies().filter(o => near(o, q.x, q.y, r));
      q.done = true; q.got = on.length;
      if (!on.length) m.miss++;
      // 차례가 아닌 표식 위: 홀림 (그 사람만)
      for (const z of seals) if (!z.done) for (const o of bodies()) if (near(o, z.x, z.y, r)) { hurt(o, 0.25, 'order'); m.wrong++; if (isHero(o)) noteHero(s, 'order'); }
      if (A.fxOk(s.theme.tower) && A.near(q.x, q.y)) A.addFx(s.theme.tower, q.x * TILE + TILE / 2, q.y * TILE + TILE - 4, { scale: 1, anchor: 'bottom', must: true, mech: true });
      A.floatText(q.x * TILE + TILE / 2, q.y * TILE - 30, on.length ? `${q.i + 1} 봉인` : `${q.i + 1} 비었다!`, on.length ? '#ffe08a' : '#ff7050', true);
      m.k++;
    }
    if (m.k >= seals.length) sigEnd(s, b, m, !m.miss, null, `miss${m.miss} wrong${m.wrong}`);
  };
  // 공대원: 표식마다 둘. 앞 표식이 깨어날 때까지 곁(2칸 밖)에서 기다렸다가 들어간다
  m.assign = rs => { const pool = rs.filter(o => o.role !== 'tank'); seals.forEach((q, i) => { for (let j = 0; j < 2 && pool.length; j++) { let bi = 0, bd = 1e9; pool.forEach((o, k) => { const d = hypot(o.tx - q.x, o.ty - q.y); if (d < bd) { bd = d; bi = k; } }); pool.splice(bi, 1)[0].sigSeal = q; } }); };
  m.goal = o => {
    if (o.role === 'tank') return null;
    let q = o.sigSeal;
    if (!q || !seals.includes(q)) { const open = seals.filter(z => !z.done); if (!open.length) return null; q = o.sigSeal = open.reduce((a, z) => (bodiesFrame().filter(x => x.sigSeal === z).length < bodiesFrame().filter(x => x.sigSeal === a).length ? z : a)); }
    if (q.done) return null;
    const now = G().t, open = q.i === 0 ? now >= m.showTo : seals[q.i - 1].done;
    if (open) return near(o, q.x, q.y, r) ? pTile(o) : [q.x, q.y];
    const d = Math.max(1, hypot(o.tx - q.x, o.ty - q.y)), ax = (b.tx - q.x), ay = (b.ty - q.y), L = Math.max(1, hypot(ax, ay));
    const wx = Math.round(q.x + ax / L * 2.6), wy = Math.round(q.y + ay / L * 2.6);
    return d > 2.2 && hypot(o.tx - wx, o.ty - wy) < 1 ? pTile(o) : [wx, wy];
  };
  m.cost = (x, y, body) => {
    let c = 0;
    for (const q of seals) if (!q.done && inR(q.x, q.y, x, y, r)) {
      const now = G().t, mine = q === cur() && (q.i === 0 ? now >= m.showTo : true);
      c += mine ? (isHero(body) ? -6 : 0) : 8;
    }
    return c;
  };
  m.draw = ctx => { for (const q of seals) if (!q.done) ringK(ctx, q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 + 4, r, 'gold', clamp((G().t - m.t0) / Math.max(0.1, q.act - m.t0), 0, 1), { old: '255,210,60', fill: undefined }); };
  m.over = ctx => {
    const now = G().t;
    for (const q of seals) {
      const x = q.x * TILE + TILE / 2, y = q.y * TILE + TILE / 2;
      if (q.done) { A.text(ctx, q.got ? '봉인' : '비었다', x, y - 24, q.got ? '#ffe08a' : '#ff7050'); continue; }
      tgHead(ctx, 'order', x, y - 30, { n: now < m.showTo ? q.i + 1 : '?', scale: now < m.showTo ? 1.2 : 1, alpha: now < m.showTo ? 1 : 0.85 }); // (B의 숫자 패)
    }
    if (now < m.showTo) A.text(ctx, `순서를 외워라 ${Math.max(0, m.showTo - now).toFixed(1)}초`, b.x, b.y + 40, '#ffe08a', 1.2); // (외우는 동안만: 그 뒤 할 일은 꼬리표 한 줄)
  };
  return m;
};
/** 숨 쉴 곳 (청린의 공기 방울 하나, 수호천장의 별빛 성역 여럿): 밖은 즉사, 영웅과 열에 일곱이 들면 성공. */
function breathe(def, b, s, spots, r) {
  const g = G(), at = g.t + def.cast;
  const m = { at, spots, r, hard: 0.04 };
  const inAny = o => spots.some(q => near(o, q.x, q.y, r));
  m.tick = () => {
    if (G().t < at) return;
    const all = bodies(), safe = new Set(all.filter(inAny));
    const heroOk = G().dead || safe.has(G().player), ok = heroOk && safe.size >= all.length * SIGK.okShare;
    for (const q of spots) if (A.fxOk(s.theme.stack) && A.near(q.x, q.y)) A.addFx(A.fxSquare(s.theme.stack, 2 * r + 1, 'cv'), q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 - 4, { must: true, mech: true });
    sigEnd(s, b, m, ok, safe, `${safe.size}/${all.length}${heroOk ? '' : ' heroOut'}`);
  };
  m.assign = rs => { let i = 0; for (const o of rs.slice().sort((a, z) => a.tx - z.tx)) o.sigSpotQ = spots[i++ % spots.length]; };
  const taken = new Map();
  m.goal = o => {
    if (inAny(o) && (G().t > m.t0 + 2 || (o.sigSpot && o.tx === o.sigSpot[0] && o.ty === o.sigSpot[1]))) return pTile(o);
    const q = spots.includes(o.sigSpotQ) ? o.sigSpotQ : spots[0];
    if (!o.sigSpot || o.sigSpotFor !== m) { o.sigSpot = spotIn(q, r, taken); o.sigSpotFor = m; }
    return o.sigSpot;
  };
  m.cost = (x, y, body) => (spots.some(q => inR(q.x, q.y, x, y, r - 0.3)) ? -8 : prog(m) > 0.3 ? 5 : 0);
  m.heroGoal = p => { if (inAny(p)) return null; const q = spots.reduce((a, z) => (hypot(z.x - p.tx, z.y - p.ty) < hypot(a.x - p.tx, a.y - p.ty) ? z : a)); return [q.x, q.y]; };
  m.draw = ctx => { const k = prog(m); for (const q of spots) ringK(ctx, q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 + 4, r, 'gold', k, { old: '255,214,90', mark: 'safe', strong: true }); };
  m.dark = () => clamp(prog(m), 0, 1);
  m.over = ctx => {
    for (const q of spots) { let c = 0; for (const o of bodiesFrame()) if (near(o, q.x, q.y, r)) c++; tgHead(ctx, 'safe', q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 - 36); A.text(ctx, `${c}명`, q.x * TILE + TILE / 2, q.y * TILE + TILE / 2 + 30, '#ffe08a'); }
  };
  return m;
}
SIG_BRK.bubble = (def, b, s) => { const sp = sigSpots(b, 1, 4, 6, 0, 4); return sp.length ? breathe(def, b, s, sp, 3) : null; };
SIG_BRK.sanct = (def, b, s) => { const sp = sigSpots(b, def.n || 3, 4, 7, 5.5, 3); return sp.length >= 2 ? breathe(def, b, s, sp, 2) : null; };

/** 자동 영웅의 발 (game.js input: 플레이어가 1.2초 넘게 손을 놓으면): 기믹이 있는 동안 풀이(bestTile)가 고른 칸 쪽으로 한 걸음. */
let hsAt = -9, hsTo = null, hsG = null;
function heroStep() {
  const s = S(), g = G();
  if (!s || g.dead || g.over) return null;
  const p = g.player;
  if (!s.list.length && !s.haz.has(dk(p.tx, p.ty))) { hsTo = null; return null; }
  if (hsG !== g || g.t - hsAt > 0.3 || g.t < hsAt) { hsG = g; hsAt = g.t; const sg = s.sigOn && s.list.find(m => m.heroGoal && !m.done); hsTo = (sg && sg.heroGoal(p)) || bestTile(p, s.sigOn ? 10 : 7); }
  if (!hsTo) return null;
  const st = s.sigOn ? viaPath(s, p, hsTo) : hsTo, dx = st[0] - p.tx, dy = st[1] - p.ty;
  if (!dx && !dy) { hsTo = null; return null; }
  return [dx, dy];
}

// ---------------------------------------------------------------- lasting hazards (pools, the closing dark)
function hazBuild(s) {
  const h = new Map(), g = G();
  for (const q of s.pools) for (const [x, y] of circleT(q.x, q.y, q.r)) if (openT(x, y)) h.set(dk(x, y), { made: q.t0, haz: true });
  for (const q of s.voids || []) for (const [x, y] of q.tiles) h.set(dk(x, y), { made: q.t0, haz: true, v: true });
  if (s.shrinkR) { const [cx, cy] = s.shrinkC; for (const [x, y] of ringT(cx, cy, s.shrinkR, s.shrinkR + 14)) if (openT(x, y)) h.set(dk(x, y), { made: g.t, haz: true, edge: true }); }
  s.haz = h;
  s.hazSig = ++hazSig;
  W().mechDanger = h;
  W().mechSig = s.hazSig;
}
function hazTick(s, t) {
  let grew = false;
  for (const q of s.pools) if (t >= q.grow && q.r < 2) { q.r++; q.grow = t + 12; grew = true; }
  // (the oldest pools dry after a minute and a half: the altar never all blood)
  const before = s.pools.length;
  s.pools = s.pools.filter(q => t - q.t0 < 90);
  const vb = (s.voids || []).length;
  s.voids = (s.voids || []).filter(q => t - q.t0 < 45); // (무너진 바닥: 45초 뒤 다시 메워진다)
  if (grew || s.pools.length !== before || s.voids.length !== vb) hazBuild(s);
  if (!s.haz.size || t < s.hazAt) return;
  s.hazAt = t + 0.5;
  for (const o of bodies()) { const e = s.haz.get(dk(o.tx, o.ty)); if (e) { hurt(o, e.v ? MECH.pool * 2.4 : MECH.pool, 'pool'); if (isHero(o)) noteHero(s, 'pool'); } }
}

// ---------------------------------------------------------------- soft enrage
function softEnrage(s, b, t) {
  const g = G();
  if (!g.enraged || !s.tl.enrage) return;
  if (!s.enrAt) { s.enrAt = t + 12; return; }
  if (t < s.enrAt || busy()) return;
  s.enrAt = t + 9;
  const k = MECH.enrage[0] + MECH.enrage[1] * s.enrN++;
  A.banner(`${g.boss.name}: ${s.tl.enrage} ${s.enrN}`);
  b.bubble = { text: `${s.tl.enrage}!`, t };
  raidWide(k, 'enrage');
  A.shake(0.5);
  A.quake('enrage');
  A.dark(0.25);
  if (A.fxOk(s.theme.big)) A.addFx(s.theme.big, b.x, b.y, { scale: 1.5, must: true, mech: true, anchor: 'bottom' });
}

// ---------------------------------------------------------------- the rates (for the DPS check's shield and the adds' life)
function sampleRates(s, t) {
  const Wr = W(), b = s.b;
  if (Wr.shield) return; // (a shield takes the blows: the boss's life stands still)
  if (s.rates.length && t - s.rates[s.rates.length - 1].t < 1) return;
  s.rates.push({ t, hero: Wr.heroBoss || 0, lost: b.maxHp - b.hp, dead: G().dead });
  while (s.rates.length > 26) s.rates.shift();
}
function rateNow(s) {
  const r = s.rates, Wr = W();
  const fallback = { hero: (A.heroRate ? A.heroRate() : 1) * 0.6, ai: 1 };
  if (r.length < 6) return { hero: fallback.hero, ai: Math.max(1, fallback.hero) };
  const a = r[0], z = r[r.length - 1], dt = Math.max(1, z.t - a.t);
  const hero = Math.max(0, z.hero - a.hero) / dt, all = Math.max(0, z.lost - a.lost) / dt;
  // (the raiders' own blows: all the boss lost less the hero's; a shield takes them at a quarter, MECH.dpsAi)
  return { hero: Math.max(hero, fallback.hero * 0.5), ai: Math.max(0, all - hero) };
}

// ---------------------------------------------------------------- the solver (where to stand) and the raiders
/** The boss's own red floor falling soon (a mechanic's tile is no good under a blow): its tiles' keys, or null. */
function redSoon() {
  let red = null;
  const t = G().t;
  for (const mk of G().marks) if (!mk.done && mk.at - t < 1.6) { red = red || new Set(); for (const q of mk.tiles) red.add(dk(q[0], q[1])); }
  return red;
}
/** The best tile for a body about its own: the sum of the mechanics' costs, a little for every step. ctx: { red, all } made
 *  once for many bodies (raidersFollow): the red floor and bodies() (the costs count bodies about a tile). */
function bestTile(body, R = 7, ctx = null) {
  const s = S();
  if (!s || (!s.list.length && !s.haz.has(dk(body.tx, body.ty)))) return null;
  const bx = body.tx, by = body.ty, b = s.b, foot = (b && b.foot) || 0;
  const red = ctx ? ctx.red : redSoon(), all = ctx ? ctx.all : bodies();
  let best = null, bc = 1e9, here = 0;
  for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    const x = bx + dx, y = by + dy;
    if (!openT(x, y)) continue;
    if (b && Math.max(Math.abs(x - b.tx), Math.abs(y - b.ty)) <= foot && (dx || dy)) continue;
    let c = Math.max(Math.abs(dx), Math.abs(dy)) * 0.35;
    for (const m of s.list) c += m.cost(x, y, body, all);
    if (s.haz.has(dk(x, y))) c += 6;
    if (red && red.has(dk(x, y))) c += 9;
    if (!dx && !dy) here = c;
    if (c < bc - 1e-6) { bc = c; best = [x, y]; }
  }
  if (!best || here - bc < 0.5) return null;
  return best;
}
/** The raiders by their knack: those who read the mechanic walk to the solver's tile. */
function raidersFollow(s, t) {
  if (!s.list.length || t < (s.followAt || 0)) return;
  s.followAt = t + 0.45;
  const g = G(), Wr = W();
  const live = s.list.filter(m => !m.done && (m.end || m.at) > t - 0.05).sort((a, z) => (z.kind === 'sig') - (a.kind === 'sig')); // (시그니처의 자리가 다른 기믹보다 먼저)
  if (!live.length) return;
  const raiders = crowd().filter(m => !m.hero && !m.dead && !m.down && m.hp > 0);
  for (const m of live) {
    if (!m.read) {
      m.read = new Map();
      const hard = m.hard || 0;
      for (const o of raiders) m.read.set(o, { ok: Math.random() < clamp((o.dodge || 0.7) - hard, MECH.lo, MECH.hi), at: m.t0 + (o.react || 0.25) + MECH.react + Math.random() * 0.3 });
      if (m.assign) m.assign(raiders.filter(o => m.read.get(o).ok && o.role !== 'tank'));
    } else if (m.reread) {
      // (시그니처: 못 읽은 이도 2초마다 다시 본다 — 외침을 듣고 늦게라도 온다)
      for (const [o, r] of m.read) if (!r.ok && t >= r.at + 2) { r.at = t + 0.3; r.ok = Math.random() < (m.rereadP ?? 0.45); }
    }
  }
  let bt = null;
  for (const o of raiders) {
    // close to the fight only (a raider at the camp has nothing to read)
    if (b2(o, s.b) > 16) continue;
    let ok = false;
    for (const m of live) { const r = m.read.get(o); if (r && r.ok && t >= r.at) { ok = true; break; } }
    if (!ok) continue;
    // (a raider given a place — its tower, the stack it joins — walks there; else the solver's tile about it)
    let to = null, sigGo = false;
    for (const m of live) if (m.goal && (to = m.goal(o))) { sigGo = m.kind === 'sig'; break; }
    if (sigGo && !(to[0] === o.tx && to[1] === o.ty)) to = viaPath(s, o, to);
    if (!bt) bt = { red: redSoon(), all: bodies() }; // (once a pass, for every raider's solve)
    if (to && hypot(to[0] - o.tx, to[1] - o.ty) < 1.2) to = bestTile(o, 2, bt) || [o.tx, o.ty];
    if (!to) to = bestTile(o, 6, bt);
    for (const m of live) if (m.aim) { const r = m.read.get(o); const e = r && r.ok ? m.aim(o) : null; if (e) { o.target = e; break; } }
    if (to && !(o.taskGo && o.taskGo.mech) && Math.random() < 0.08) A.mechTalk(o, SAYS);
    if (to) o.taskGo = { at: to, until: t + 0.9 };
    else if (o.taskGo && o.taskGo.mech) o.taskGo = null;
    if (o.taskGo) o.taskGo.mech = true;
  }
  for (const o of raiders) if (o.mechTower && !live.some(m => m.towers && m.towers.includes(o.mechTower))) o.mechTower = null;
}
const b2 = (a, b) => hypot(a.tx - b.tx, a.ty - b.ty);
/** 시그니처 자리까지 걷는 길: 자리에서 거꾸로 편 거리 지도(빈 칸, 보스 몸 빼고)를 따라 세 칸 앞을 디딘다.
 *  (레이드의 걸음은 곧장 가다 허공이나 보스 몸에 막히면 멈춘다: 피의 제단의 갈린 땅에서 탑에 못 닿던 까닭.) */
function viaPath(s, o, to) {
  const b = s.b, k = dk(to[0], to[1]);
  if (!s.pf || s.pfFor !== s.sigOn) { s.pf = new Map(); s.pfFor = s.sigOn; }
  let f = s.pf.get(k);
  if (!f) for (const v of s.pf.values()) if (hypot(v.sx - to[0], v.sy - to[1]) <= 2.5) { f = v; break; } // (곁의 자리는 같은 지도로: 공대원마다 길을 새로 펴지 않게)
  if (!f) {
    if (s.pf.size > 60) return aroundBoss(o, to, b);
    f = new Map([[k, 0]]); const q = [to], R = 18, bf = (b && b.hp > 0 ? (b.foot || 0) + 0.6 : -1);
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i], d = f.get(dk(x, y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, nk = dk(nx, ny);
        if (f.has(nk) || Math.abs(nx - to[0]) > R || Math.abs(ny - to[1]) > R || !openT(nx, ny)) continue;
        if (dx && dy && (!openT(x + dx, y) || !openT(x, y + dy))) continue;
        if (bf > 0 && hypot(nx - b.tx, ny - b.ty) < bf) continue;
        f.set(nk, d + 1); q.push([nx, ny]);
      }
    }
    f.sx = to[0]; f.sy = to[1];
    s.pf.set(k, f);
  }
  let x = o.tx, y = o.ty, d = f.get(dk(x, y));
  if (d == null) return aroundBoss(o, to, b);
  if (d <= 2) return to;
  // (디딤돌: 길을 따라 최대 8칸, 지금 칸과 그 칸 사이 네모가 모두 빈 칸인 가장 먼 곳. 레이드 걸음은 곧장(가로세로) 가므로
  //  네모 안이 비어 있으면 어떤 순서로 디뎌도 닿는다. 꺾이는 길에선 꺾이는 칸까지, 곧은 길은 멀리 한 번에)
  const x0 = x, y0 = y, box = (ax, ay) => { for (let i = Math.min(x0, ax); i <= Math.max(x0, ax); i++) for (let j = Math.min(y0, ay); j <= Math.max(y0, ay); j++) if (!openT(i, j) || (bf > 0 && hypot(i - b.tx, j - b.ty) < bf)) return false; return true; }, bf = b && b.hp > 0 ? (b.foot || 0) + 0.6 : -1;
  let wx = x, wy = y, wd = d;
  for (let n = 0; n < 8 && d > 0; n++) {
    let bx = x, by = y, bd = d;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const v = f.get(dk(x + dx, y + dy)); if (v != null && v < bd) { bd = v; bx = x + dx; by = y + dy; } }
    if (bx === x && by === y) break;
    x = bx; y = by; d = bd;
    if (box(x, y)) { wx = x; wy = y; wd = d; } else { if (wx === x0 && wy === y0) { wx = x; wy = y; wd = d; } break; } // (첫 걸음부터 막히면 그 한 칸)
  }
  x = wx; y = wy; d = wd;
  return d <= 0 ? to : [x, y];
}
/** 보스 몸을 가로지르는 길이면 보스 옆을 돌아가는 칸 (레이드의 걸음은 곧장 가다 막히면 멈춘다: war.js walk). */
function aroundBoss(o, to, b) {
  if (!b || !(b.hp > 0)) return to;
  const ax = to[0] - o.tx, ay = to[1] - o.ty, L2 = ax * ax + ay * ay;
  if (L2 < 4) return to;
  const u = clamp(((b.tx - o.tx) * ax + (b.ty - o.ty) * ay) / L2, 0, 1), px = o.tx + ax * u, py = o.ty + ay * u, R = (b.foot || 0) + 1.6;
  if (hypot(px - b.tx, py - b.ty) > R || u <= 0.05 || u >= 0.95) return to;
  const L = Math.sqrt(L2), nx = -ay / L, ny = ax / L, sd = (o.tx - b.tx) * nx + (o.ty - b.ty) * ny >= 0 ? 1 : -1, k = R + 1.5;
  for (const sg of [sd, -sd]) { const x = Math.round(b.tx + nx * k * sg), y = Math.round(b.ty + ny * k * sg); if (openT(x, y)) return [x, y]; }
  return to;
}

// ---------------------------------------------------------------- drawing
const prog = m => clamp((G().t - m.t0) / Math.max(0.1, m.at - m.t0), 0, 1);
// 레이드 가독성 (2026-12-05, 사용자 "레이드 보스 스킬이 … 안 보이는"): the telegraphs are drawn twice — under the bodies as ever
// (drawGround: tinted tiles, fills), and once more over every skill picture (drawOver, which game.js render calls after the
// pictures): TOP, outlines with a dark edge under them, a light fill on what falls soon, rings and numbers. No tile fill
// under the bodies is redone there, so a skill picture is seen through, and the boss's blow is never lost under one.
let TOP = false;
/** An outline (edges(z)'s segments), over the pictures with a dark edge under it. */
function strokeEdges(ctx, e, col, w) {
  ctx.beginPath();
  for (let i = 0; i < e.length; i += 4) { ctx.moveTo(e[i] * TILE, e[i + 1] * TILE); ctx.lineTo(e[i + 2] * TILE, e[i + 3] * TILE); }
  if (TOP) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = w + 3; ctx.stroke(); }
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.stroke();
}
/** The tiles in view (with a tile of margin), [x0, y0, x1, y1]. */
const tv = [0, 0, 0, 0], tvAt = [NaN, NaN, NaN, NaN];
function tView() { // (one array, made again only when the view moves: asked per zone, per pass)
  const v = A.view();
  if (v[0] !== tvAt[0] || v[1] !== tvAt[1] || v[2] !== tvAt[2] || v[3] !== tvAt[3]) {
    tvAt[0] = v[0]; tvAt[1] = v[1]; tvAt[2] = v[2]; tvAt[3] = v[3];
    tv[0] = v[0] / TILE - 1; tv[1] = v[1] / TILE - 1; tv[2] = (v[0] + v[2]) / TILE + 1; tv[3] = (v[1] + v[3]) / TILE + 1;
  }
  return tv;
}
const rgbArr = rgb => rgb.split(',').map(Number);
/** A theme colour 'r,g,b' as [r, g, b], made once per colour (the same array each time: telegraph.js keys its sprites on it). */
const rgbCache = new Map();
function rgbOf(rgb) {
  let a = rgbCache.get(rgb);
  if (!a) rgbCache.set(rgb, (a = rgbArr(rgb)));
  return a;
}
/** The boss's colour as an accent (the wave's front): its own hue, mixed half with 연's warning red so danger stays red. */
const accentCache = new Map();
function accentOf(s) {
  let a = accentCache.get(s.theme.rgb);
  if (!a) { const c = rgbArr(s.theme.rgb); a = [Math.round((c[0] + 245) / 2), Math.round((c[1] + 54) / 2), Math.round((c[2] + 0) / 2)]; accentCache.set(s.theme.rgb, a); }
  return a;
}
const FLASH_T = 0.13; // 맞는 순간 장판 가장자리 번쩍임 (초)
/** A safe 5×5 (혼돈의 뒤틀림): its tiles and its outline, gold (cached on the zone). */
function safeArea(z) {
  if (z.safeT) return z.safeT;
  const tiles = [], e = [];
  for (const [x, y] of z.safe) {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) tiles.push([x + i, y + j, 0]);
    e.push(x - 2, y - 2, x + 3, y - 2, x - 2, y + 3, x + 3, y + 3, x - 2, y - 2, x - 2, y + 3, x + 3, y - 2, x + 3, y + 3);
  }
  return (z.safeT = { tiles, e });
}
// 한 프레임의 장판 우선순위 (drawGround/drawOver가 정함): 가장 먼저 맞을 장판의 시각, 꽉 찬 채움의 수
let FIRST = 1e9, FULLN = 0;
const FULL_MAX = 3;
function firstAt(s) {
  const t = G().t;
  let f = 1e9;
  for (const m of s.list) for (const z of m.zones) if (!z.fell && !zoneHidden(z, t) && z.at < f) f = z.at;
  return f;
}
/** 장판 한가운데에 가장 가까운 그 장판의 칸 (⚠ 패 자리): 칸이 그대로인 동안 두고 쓴다. */
function zoneMid(z) {
  if (z.midOf === z.tiles) return z.mid;
  let sx = 0, sy = 0;
  for (const q of z.tiles) { sx += q[0]; sy += q[1]; }
  sx /= z.tiles.length; sy /= z.tiles.length;
  let best = null, bd = 1e9;
  for (const q of z.tiles) { const d = (q[0] - sx) ** 2 + (q[1] - sy) ** 2; if (d < bd) { bd = d; best = q; } }
  z.midOf = z.tiles; z.mid = best;
  return best;
}
const WARN_RED = [255, 96, 48], WARN_PINK = [255, 105, 150];
let warmNow = false;
const TG_WARN = () => (warmNow ? WARN_PINK : WARN_RED);
/** The zone's tile farthest out on its way (where its number stands): kept on the zone while its tiles stay. */
function farTile(z) {
  if (z.farOf !== z.tiles) { z.farOf = z.tiles; z.far = z.tiles.reduce((a, q) => (q[2] > a[2] ? q : a), z.tiles[0]); }
  return z.far;
}
/** A zone on the floor, in 연's warning art (telegraph.js): its tiles (the fill sweeping them in their order, a bright wave at its
 *  front), its orange edge; safe spots and lit circles in gold; numbers, arrows. Over the pictures (TOP): the edge only, dark-edged. */
/** 가려진 장판(무기 읽기의 마지막 1.2초 전, 기억 순서의 숫자가 사라진 뒤): 그리지도, 위험 칸으로 치지도 않는다 */
function zoneHidden(z, t) { return (z.hideTo && t < z.hideTo) || (z.memo && t >= z.showTo && z.at - t >= 0.7); }
function drawZone(ctx, s, z, dim = false) {
  if (z.fell) return;
  if (z.hideTo && G().t < z.hideTo) return;
  // (기억 순서: 숫자가 사라진 뒤에는 원 넷이 똑같이 흐리게, 터지기 0.7초 전에야 그 원이 붉게)
  if (z.memo) {
    const t = G().t;
    if (t >= z.showTo && z.at - t >= 0.7) {
      if (tgReady()) { if (!TOP) tgTiles(ctx, z.tiles, 0.35, { view: tView(), uniform: true, alpha: 0.55 }); tgEdges(ctx, edges(z), { view: tView(), alpha: 0.8, dark: true }); }
      if (TOP) tgHead(ctx, 'order', z.cx * TILE + TILE / 2, z.cy * TILE + TILE / 2, { n: '?', alpha: 0.85 });
      return;
    }
    dim = false; // (보여 주는 동안과 터지기 직전: 넷 다 또렷이)
  }
  if (!tgReady()) { drawZoneOld(ctx, s, z, dim); return; }
  const g = G(), t = g.t, v = tView();
  // (가독성 2차 2026-12-19, 사용자 "난잡해 보인다": 한 화면에 꽉 찬 장판은 곧 맞을 것 몇 개만. 그보다 0.6초 넘게 늦은 장판(다른 기믹의 것까지)과
  //  FULL_MAX를 넘는 것은 가는 테두리와 순서 패만 — 무엇이 먼저인지가 한눈에)
  if (!dim && (z.at > FIRST + 0.6 || FULLN >= FULL_MAX)) dim = true;
  if (dim) {
    // a later blow of the run: its outline and number only
    tgEdges(ctx, edges(z), { view: v, alpha: TOP ? 0.5 : 0.4, dark: TOP, th: 5 });
    if (z.num && TOP) { const far = z.memo ? [z.cx, z.cy] : farTile(z); if (far) tgHead(ctx, 'order', far[0] * TILE + TILE / 2, far[1] * TILE + TILE / 2, { n: z.num, alpha: 0.6, scale: 0.8 }); }
    return;
  }
  FULLN++;
  const k = clamp((t - (z.made || t)) / Math.max(0.1, z.at - (z.made || t)), 0, 1);
  const soon = z.at - t < 1.8;
  if (!TOP) tgTiles(ctx, z.tiles, k, { view: v, accent: accentOf(s) });
  tgEdges(ctx, edges(z), { view: v, dark: true, alpha: TOP ? 0.9 : 1, th: soon ? 12 : 10 });
  if (z.safe) {
    const sa = safeArea(z); // (가독성 2026-12-19: 초당 1.3번 숨쉬던 금빛을 고정 — 안전한 곳은 가만히 있다)
    if (!TOP) tgTiles(ctx, sa.tiles, 1, { kind: 'gold', view: v, uniform: true, alpha: 1 });
    tgEdges(ctx, sa.e, { kind: 'gold', view: v, dark: TOP, th: 10 });
    // (가독성 2차: 안전 지대 = 네 귀를 감싸 쥔 꺾쇠 + ✓ 패. 금빛 모여라/탑과 모양으로 갈린다)
    if (TOP) for (const [x, y] of z.safe) { tgSafeBox(ctx, (x - 2) * TILE, (y - 2) * TILE, (x + 3) * TILE, (y + 3) * TILE); tgHead(ctx, 'safe', x * TILE + TILE / 2, y * TILE + TILE / 2); }
  }
  if (z.lit) for (const [x, y] of z.lit) {
    tgRing(ctx, x * TILE + TILE / 2, y * TILE + TILE / 2, MECH.litR * TILE + TILE / 2, 1, { kind: 'gold', fill: !TOP, top: TOP, closing: false, strong: true });
    if (TOP) tgHead(ctx, 'safe', x * TILE + TILE / 2, y * TILE + TILE / 2);
  }
  if (z.num) {
    // its turn's number (FF14 리밋컷처럼 숫자 패), at the tile of the zone farthest out on its way
    const far = z.memo ? [z.cx, z.cy] : farTile(z);
    if (TOP && far && (!z.memo || t < z.showTo)) tgHead(ctx, 'order', far[0] * TILE + TILE / 2, far[1] * TILE + TILE / 2, { n: z.num, scale: z.memo ? 1.3 : 1.05 });
  } else if (TOP && soon && !z.safe && !z.lit && z.tiles.length >= 4) {
    // (가독성 2차: 곧 맞을 '피하라' 장판엔 그 한가운데 ⚠ 세모 패 하나 — 금빛 '서라' 표식과 모양으로 갈린다)
    const c = zoneMid(z);
    if (c && c[0] >= v[0] && c[0] <= v[2] && c[1] >= v[1] && c[1] <= v[3]) tgHead(ctx, 'avoid', c[0] * TILE + TILE / 2, c[1] * TILE + TILE / 2, { col: TG_WARN() });
  }
  if (z.arrow) {
    const [dx, dy] = z.arrow, b = S().b, cx = b.x + dx * 3 * TILE, cy = b.y + dy * 3 * TILE;
    A.text(ctx, dx > 0 ? '▶' : dx < 0 ? '◀' : dy > 0 ? '▼' : '▲', cx, cy, '#ff9a4a', 2.4);
  }
}
/** The zone as it was drawn before (no 연 warning art in the build). */
function drawZoneOld(ctx, s, z, dim) {
  const g = G(), t = g.t;
  if (z.fell) return;
  if (dim) {
    // a later blow of the run: its outline and number only
    strokeEdges(ctx, edges(z), `rgba(${s.theme.rgb},${TOP ? 0.55 : 0.35})`, 2);
    if (z.num) { const far = farTile(z); if (far) A.text(ctx, String(z.num), far[0] * TILE + TILE / 2, far[1] * TILE + TILE / 2 + 6, 'rgba(255,220,190,0.8)', 1.4); }
    return;
  }
  const k = clamp((t - (z.made || t)) / Math.max(0.1, z.at - (z.made || t)), 0, 1), rgb = s.theme.rgb;
  const v = A.view(), x0 = v[0] / TILE - 1, y0 = v[1] / TILE - 1, x1 = (v[0] + v[2]) / TILE + 1, y1 = (v[1] + v[3]) / TILE + 1;
  const soon = z.at - t < 1.8;
  // (over the pictures: one light tint on what falls soon, not the fills — the pictures under it seen through)
  ctx.fillStyle = `rgba(${rgb},${TOP ? 0.13 : soon ? 0.2 : 0.11})`;
  if (!TOP || soon) for (const [x, y] of z.tiles) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  ctx.fillStyle = `rgba(${rgb},${soon ? 0.36 : 0.18})`;
  if (!TOP) for (const [x, y, o] of z.tiles) if (o <= k && x >= x0 && x <= x1 && y >= y0 && y <= y1) ctx.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
  strokeEdges(ctx, edges(z), `rgba(${rgb},${soon || TOP ? 0.95 : 0.6})`, soon ? 3 : 2);
  if (z.safe) for (const [x, y] of z.safe) {
    ctx.fillStyle = `rgba(255,230,140,${(0.25 + 0.15 * Math.sin(t * 8)) * (TOP ? 0.5 : 1)})`;
    ctx.fillRect((x - 2) * TILE, (y - 2) * TILE, 5 * TILE, 5 * TILE);
    if (TOP) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 6; ctx.strokeRect((x - 2) * TILE + 2, (y - 2) * TILE + 2, 5 * TILE - 4, 5 * TILE - 4); }
    ctx.strokeStyle = 'rgba(255,230,140,0.95)'; ctx.lineWidth = 3; ctx.strokeRect((x - 2) * TILE + 2, (y - 2) * TILE + 2, 5 * TILE - 4, 5 * TILE - 4);
  }
  if (z.lit) for (const [x, y] of z.lit) {
    ctx.beginPath(); ctx.arc(x * TILE + TILE / 2, y * TILE + TILE / 2, MECH.litR * TILE + TILE / 2, 0, Math.PI * 2);
    if (TOP) { ctx.strokeStyle = 'rgba(255,240,180,0.9)'; ctx.lineWidth = 3; ctx.stroke(); continue; }
    ctx.fillStyle = `rgba(255,240,180,${0.22 + 0.1 * Math.sin(t * 6)})`;
    ctx.fill();
  }
  if (z.num) {
    // its turn's number, at the tile of the zone farthest out on its way
    const far = farTile(z);
    if (far) A.text(ctx, String(z.num), far[0] * TILE + TILE / 2, far[1] * TILE + TILE / 2 + 6, soon ? '#fff' : '#ffd0a0', 2);
  }
  if (z.arrow) {
    const [dx, dy] = z.arrow, b = S().b, cx = b.x + dx * 3 * TILE, cy = b.y + dy * 3 * TILE;
    A.text(ctx, dx > 0 ? '▶' : dx < 0 ? '◀' : dy > 0 ? '▼' : '▲', cx, cy, `rgba(${rgb},1)`, 2.4);
  }
}
/** A ring on the ground about (x, y), r tiles; filling (k) as the blow comes. */
function ringAt(ctx, x, y, r, rgb, k, fill, arrows = false) {
  const R = r * TILE + TILE / 2, ry = R; // (a circle on the square tiles: the tiles inside are the tiles struck)
  ctx.save();
  if (TOP) {
    // (over the pictures: the filling as a ring of its own, the edge dark-edged — no fill over what is under it)
    if (k > 0.05) { ctx.strokeStyle = `rgba(${rgb},0.7)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 4, R * k, ry * k, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x, y - 4, R, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 6; ctx.stroke();
  } else {
    ctx.fillStyle = `rgba(${rgb},${fill ? 0.12 : 0.08})`;
    ctx.beginPath(); ctx.ellipse(x, y - 4, R, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(${rgb},0.28)`;
    ctx.beginPath(); ctx.ellipse(x, y - 4, R * k, ry * k, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = `rgba(${rgb},0.95)`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y - 4, R, ry, 0, 0, Math.PI * 2); ctx.stroke();
  if (arrows) {
    // four arrows pointing in (a stack: come here)
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + G().t * 0.8, ax = x + Math.cos(a) * (R + 10), ay = y - 4 + Math.sin(a) * (ry + 8);
      ctx.beginPath(); ctx.moveTo(ax - Math.cos(a) * 14, ay - Math.sin(a) * 9); ctx.lineTo(ax + Math.cos(a + 0.6) * 9, ay + Math.sin(a + 0.6) * 6); ctx.lineTo(ax + Math.cos(a - 0.6) * 9, ay + Math.sin(a - 0.6) * 6); ctx.closePath();
      ctx.fillStyle = `rgba(${rgb},0.95)`; ctx.fill();
    }
  }
  ctx.restore();
}
/** A round warning in 연's art (telegraph.js): kind 'danger' (red: spread, buster) or 'gold' (stand here: stack, tower, lit), k the
 *  fill. o: { fill (the inside tinted), strong (the ring doubled), arrows (four arrows in: come here), col (the ring's own colour:
 *  the boss's cast ring in its theme), old (the colour drawn without the art) }. Over the pictures (TOP): the ring only. */
function ringK(ctx, x, y, r, kind, k, o = {}) {
  // (가독성 2차: 뜻이 있는 원은 그 모양으로 — 모여라 안으로 모이는 꺾쇠, 흩어져라 끊긴 원과 밖으로 뻗는 꺾쇠, 대상 지정 굵은 원과 눈금.
  //  바닥(몸 아래)엔 옅은 원판만, 선과 꺾쇠는 몸 위(TOP)에 한 번)
  const mk = o.mark || (kind === 'spread' ? 'spread' : o.arrows ? 'stack' : null);
  if (mk) { tgMark(ctx, mk, x, y - 4, r * TILE + TILE / 2, k, { top: TOP, under: !TOP, col: o.col, alpha: o.alpha, inside: o.inside, strong: o.strong }); return; }
  if (!tgReady()) { ringAt(ctx, x, y, r, o.old || (kind === 'gold' ? '255,210,60' : '255,70,40'), k, !!o.fill, !!o.arrows); return; }
  const R = r * TILE + TILE / 2;
  tgRing(ctx, x, y - 4, R, k, { kind, fill: o.fill !== false && !TOP, top: TOP, strong: o.strong, col: o.col, closing: o.closing, alpha: o.alpha });
  if (o.arrows) {
    const c = kind === 'gold' ? '255,214,90' : '255,133,41';
    ctx.fillStyle = `rgba(${c},0.95)`;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + G().t * 0.8, ax = x + Math.cos(a) * (R + 10), ay = y - 4 + Math.sin(a) * (R + 8);
      ctx.beginPath(); ctx.moveTo(ax - Math.cos(a) * 14, ay - Math.sin(a) * 9); ctx.lineTo(ax + Math.cos(a + 0.6) * 9, ay + Math.sin(a + 0.6) * 6); ctx.lineTo(ax + Math.cos(a - 0.6) * 9, ay + Math.sin(a - 0.6) * 6); ctx.closePath();
      ctx.fill();
    }
  }
}
/** A tower: its gold ring (stand here), filling; the hero's doubled. */
function towerAt(ctx, s, q, r, k, m) {
  const x = q.x * TILE + TILE / 2, y = q.y * TILE + TILE / 2;
  let inside = false;
  if (q.hero) inside = !G().dead && m.inT(G().player, q);
  else for (const o of bodiesFrame()) if (m.inT(o, q)) { inside = true; break; }
  ringK(ctx, x, y + 4, r, 'gold', k, { old: q.hero ? '255,215,80' : s.theme.rgb, fill: inside || !tgReady() ? true : undefined, strong: q.hero, mark: 'tower', inside }); // (y + 4: drawn at y − 4, the tile's middle)
}
function towerTop(ctx, s, q, k, m) {
  const g = G(), x = q.x * TILE + TILE / 2, y = q.y * TILE + TILE / 2 + 4, rgb = q.hero ? '255,215,80' : s.theme.rgb;
  const H = 150 + 40 * k, w = (1.2 * TILE + TILE / 2) * 0.9;
  if (tgReady()) tgBeam(ctx, x, y, w * 0.7, H, { kind: 'gold', alpha: (q.hero ? 0.55 : 0.4) + 0.3 * k });
  else {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createLinearGradient(0, y - H, 0, y);
    gr.addColorStop(0, `rgba(${rgb},0)`);
    gr.addColorStop(1, `rgba(${rgb},${0.18 + 0.2 * k})`);
    ctx.fillStyle = gr;
    ctx.fillRect(x - w, y - H, w * 2, H);
    ctx.restore();
  }
  let n = 0;
  if (q.hero) n = !g.dead && m.inT(g.player, q) ? 1 : 0;
  else for (const o of bodiesFrame()) if (m.inT(o, q)) n++;
  // (가독성 2차: 탑에 든 사람 수를 FF14처럼 점으로 — 찬 점 ●, 빈 점 ○)
  if (q.hero) A.text(ctx, n ? '나의 탑 ✔' : '나의 탑', x, y - H + 18, '#ffe08a', 1.1);
  const need = q.need || 1, gap = 12, px0 = x - (need - 1) * gap / 2, py = y - H + (q.hero ? 32 : 18);
  ctx.save();
  for (let i = 0; i < need; i++) {
    ctx.beginPath(); ctx.arc(px0 + i * gap, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = i < n ? '#ffe08a' : 'rgba(20,10,4,0.75)'; ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,4,0.9)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.restore();
}
/** An icon over a body's head: the mechanic it bears. */
// (가독성 2차 2026-12-19, 사용자 "색으로만 구분돼서 뭔지 모르겠다": 연 기술 그림을 물들인 머리 표식은 셋 다 비슷한 빛 덩이였다.
//  FF14처럼 뜻마다 모양이 다른 패 — 모여라 안으로 모이는 꺾쇠, 흩어져라 밖으로 뻗는 화살, 대상 지정 아래 꺾쇠 셋, 줄 사슬 고리,
//  파훼 대상 조준경. telegraph.js tgHead)
const COL_SHIELD = [122, 208, 255], COL_HEAL = [120, 255, 140], COL_ADDS = [120, 200, 255];
const HEAD_KIND = { spread: 'spread', stack: 'stack', buster: 'buster', tether: 'tether', add: 'break' };
function iconOver(ctx, o, col, kind) {
  const h = o.m ? o.m.h * (o.scale || 1) : 58, x = o.x, y = o.y - h - (o === G().player ? 62 : 26) + Math.sin(G().t * 4) * 2; // (영웅: 칭호 위)
  const k = HEAD_KIND[kind] || kind;
  tgHead(ctx, k, x, y, k === 'break' ? { col: hexArr(col) } : undefined);
}
const hexCache = new Map();
function hexArr(h) { let a = hexCache.get(h); if (!a) hexCache.set(h, (a = h.replace('#', '').match(/../g).map(v => parseInt(v, 16)))); return a; }
/** Under the bodies: the zones, rings, towers, tethers, the lasting hazards, a moment's flash where a zone fell. */
function drawGround(ctx) {
  const s = S();
  if (!s) return;
  const g = G(), t = g.t;
  // (가독성 2026-12-19: 바닥 장판은 한 묶음으로 — 같은 색이 겹친 칸은 가장 진한 하나만큼, 테두리는 채움 위. tgFlush 아래)
  // (가독성 2차: 남는 장판(웅덩이, 허공)은 빗금 — 곧 맞을 장판(옅은 바닥 + 차오르는 물결)과 모양으로 갈린다)
  if (s.haz.size && tgReady()) tgHatch(ctx, hazTiles(s), { view: tView() });
  else if (s.haz.size) {
    const v = A.view(), x0 = v[0] / TILE - 1, y0 = v[1] / TILE - 1, x1 = (v[0] + v[2]) / TILE + 1, y1 = (v[1] + v[3]) / TILE + 1;
    ctx.fillStyle = `rgba(${s.theme.rgb},${0.3 + 0.08 * Math.sin(t * 3)})`;
    for (const k of s.haz.keys()) { const x = Math.floor(k / 10000) - 1000, y = (k % 10000) - 1000; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) ctx.fillRect(x * TILE, y * TILE, TILE, TILE); }
  }
  if (tgReady()) tgBatch();
  FIRST = firstAt(s); FULLN = 0;
  for (const m of s.list) m.draw(ctx);
  // (a struck zone: its edge flashes for FLASH_T and is gone; the boss's 연 picture is what shows where it lands)
  const fl = tgReady() ? FLASH_T : 0.45, F = s.flash; // (in place: no new array a frame)
  let j = 0;
  for (let i = 0; i < F.length; i++) if (t - F[i].t < fl) F[j++] = F[i];
  F.length = j;
  if (tgReady()) { const v = tView(); for (const f of s.flash) tgFlash(ctx, edges(f.z), 1 - (t - f.t) / FLASH_T, { view: v }); tgFlush(ctx); }
  else for (const f of s.flash) {
    const a = 0.45 * (1 - (t - f.t) / 0.45);
    ctx.fillStyle = `rgba(255,240,200,${a.toFixed(3)})`;
    for (const [x, y] of f.z.tiles) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  }
  // the boss casting: a ring of its colour under it
  // (가독성 2차: 시전 고리는 장판이 아니다 — 옅게, 몸 위에서는 긋지 않는다(바닥 표식과 겹쳐 무엇이 맞는 곳인지 흐렸다))
  if (s.cast && s.cast.at > t && s.b.hp > 0) {
    const k = clamp((t - s.cast.t0) / Math.max(0.1, s.cast.at - s.cast.t0), 0, 1);
    ringK(ctx, s.b.x, s.b.y, (s.b.foot || 0) + 0.8, 'danger', k, { old: s.theme.rgb, col: rgbOf(s.theme.rgb), fill: false, alpha: 0.55 });
  }
}
/** Over the bodies and every skill picture (game.js render, after them): the dark of an eclipse with its lit holes, the
 *  telegraphs once more (TOP), the icons, the counts, the shadow copies. */
function drawOver(ctx) {
  const s = S();
  if (!s) return;
  const g = G(), t = g.t;
  for (const m of s.list) {
    for (const z of m.zones) if (z.dark && !z.fell) {
      const k = clamp((t - z.made) / Math.max(0.1, z.at - z.made), 0, 1), v = A.view();
      ctx.save();
      ctx.fillStyle = `rgba(0,0,8,${(0.3 + 0.45 * k).toFixed(3)})`;
      ctx.beginPath();
      ctx.rect(v[0], v[1], v[2], v[3]);
      for (const [x, y] of z.lit) { const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2, R = MECH.litR * TILE + TILE / 2; ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 0, Math.PI * 2); }
      ctx.fill('evenodd');
      ctx.restore();
    }
  }
  // 빛 운반: 든 이 곁만 밝고 나머지는 어둠이 짙어 온다
  for (const m of s.list) if (m.kind === 'light' && !m.done && alive(m.holder)) {
    const k = clamp((t - m.t0) / Math.max(0.1, m.at - m.t0), 0, 1), v = A.view(), h = m.holder, R = m.R * TILE + TILE / 2;
    ctx.save();
    ctx.fillStyle = `rgba(0,0,10,${(0.25 + 0.4 * k).toFixed(3)})`;
    ctx.beginPath(); ctx.rect(v[0], v[1], v[2], v[3]); ctx.moveTo(h.x + R, h.y - 4); ctx.arc(h.x, h.y - 4, R, 0, Math.PI * 2); ctx.fill('evenodd');
    ctx.restore();
  }
  // 숨 쉴 곳 (시그니처): 금빛 원 밖이 어두워져 온다 (빛 운반과 같은 어둠)
  for (const m of s.list) if (m.dark && m.spots && !m.done) {
    const k = m.dark(), v = A.view(), R = m.r * TILE + TILE / 2;
    ctx.save();
    ctx.fillStyle = `rgba(0,4,16,${(0.15 + 0.4 * k).toFixed(3)})`;
    ctx.beginPath(); ctx.rect(v[0], v[1], v[2], v[3]);
    for (const q of m.spots) { const cx = q.x * TILE + TILE / 2, cy = q.y * TILE + TILE / 2; ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 0, Math.PI * 2); }
    ctx.fill('evenodd');
    ctx.restore();
  }
  // 피할 수 없는 공대 전체기: 바닥 대신 화면 테두리가 테마색으로 조여 온다(버텨라)
  for (const m of s.list) if (m.edge && t < m.at) {
    const k = clamp((t - m.t0) / Math.max(0.1, m.at - m.t0), 0, 1), v = A.view(), w = 10 + 26 * k;
    ctx.save();
    ctx.strokeStyle = `rgba(${s.theme.rgb},${(0.18 + 0.32 * k).toFixed(3)})`;
    ctx.lineWidth = w; ctx.strokeRect(v[0] + w / 2, v[1] + w / 2, v[2] - w, v[3] - w);
    ctx.strokeStyle = `rgba(20,0,30,${(0.25 + 0.25 * k).toFixed(3)})`;
    ctx.lineWidth = w * 0.45; ctx.strokeRect(v[0] + w * 0.22, v[1] + w * 0.22, v[2] - w * 0.45, v[3] - w * 0.45);
    ctx.restore();
  }
  // the telegraphs again over the bodies and the pictures (a zone under a big boss or a screen of spells is still seen)
  // (가독성 2026-12-19, 사용자 "장판 때문에 보스가 안 보인다": 바닥 표식은 몸 아래(데칼). 다시 긋는 테두리도 보스의 몸 위에는 긋지 않는다 —
  //  보스 몸 상자를 뺀 곳에만. 다른 게임의 바닥 장판이 늘 캐릭터 밑에 깔리는 것과 같다)
  const bb = A.bossBox && A.bossBox();
  ctx.save();
  if (bb) { const v = A.view(); ctx.beginPath(); ctx.rect(v[0], v[1], v[2], v[3]); ctx.rect(bb[0], bb[2], bb[1] - bb[0], bb[3] - bb[2]); ctx.clip('evenodd'); }
  TOP = true;
  FIRST = firstAt(s); FULLN = 0;
  try {
    for (const m of s.list) m.draw(ctx);
    if (s.haz.size) { if (tgReady()) tgEdges(ctx, hazEdges(s), { view: tView(), dark: true, alpha: 0.6, th: 5 }); else strokeEdges(ctx, hazEdges(s), `rgba(${s.theme.rgb},0.85)`, 2); }
  } finally { TOP = false; ctx.restore(); }
  for (const m of s.list) {
    m.over(ctx);
    if (m.clones && !m.done) for (const c of m.clones) A.drawShadow(s.b, c.x * TILE + TILE / 2, c.y * TILE + TILE - 6, 0.5 + 0.2 * Math.sin(t * 5));
  }
  if (s.wbfx && s.wbfx.length) s.wbfx = s.wbfx.filter(f => wbFx(ctx, f.ph, f.seg, t - f.t0, f.x, f.y, 1));
  if (s.list.length) { standMarks(ctx, s, t); offScreen(ctx, s, t); }
  if (s.crisis) {
    const v = A.view(), w = 18 + 6 * Math.sin(t * 3);
    ctx.save(); ctx.strokeStyle = 'rgba(170,10,20,0.32)'; ctx.lineWidth = w; ctx.strokeRect(v[0] + w / 2, v[1] + w / 2, v[2] - w, v[3] - w); ctx.restore();
  }
}
/** 지금 곧 맞을 칸에 선 이: 영웅은 발밑 붉은 고리가 깜박이고, 공대원은 작은 붉은 점 (레이드 감사 E-1 층 규칙) */
function standMarks(ctx, s, t) {
  const g = G(), p = g.player;
  ctx.save();
  if (!g.dead && danger(p.tx, p.ty)) {
    ctx.globalAlpha = 0.7 + 0.25 * Math.abs(Math.sin(t * 4)); // (가독성 2026-12-19: 초당 3번 깜박임 → 부드러운 숨, 덜 번쩍이게)
    ctx.strokeStyle = '#ff3020'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 22, 11, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 0.85; ctx.fillStyle = '#ff3a28';
  let n = 0;
  for (const o of bodiesFrame()) if (o !== p && n < 30 && danger(o.tx, o.ty)) { n++; ctx.beginPath(); ctx.arc(o.x, o.y + 4, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
/** 화면 밖의 목표(시전 중인 보스, 내 탑, 모일 곳, 분담 원): 화면 가장자리에 그쪽을 가리키는 화살표 */
function offScreen(ctx, s, t) {
  const v = A.view(), pad = 18, pts = [];
  if (s.cast && s.cast.at > t && s.b.hp > 0) pts.push([s.b.x, s.b.y - 40, '255,120,60']);
  for (const m of s.list) {
    if (m.kind === 'tower' && m.towers) { const q = m.towers.find(q => q.hero); if (q) pts.push([q.x * TILE + TILE / 2, q.y * TILE + TILE / 2, '255,214,90']); }
    if (m.kind === 'stack' && m.tgt && m.tgt !== G().player) pts.push([m.tgt.x, m.tgt.y, '255,214,90']);
    if (m.kind === 'soak') for (const q of m.spots) pts.push([q.x * TILE + TILE / 2, q.y * TILE + TILE / 2, '255,214,90']);
    if (m.kind === 'cross' && m.st && m.st.tgt !== G().player) pts.push([m.st.tgt.x, m.st.tgt.y, '255,214,90']);
    if (m.kind === 'light' && m.holder !== G().player) pts.push([m.holder.x, m.holder.y, '255,232,150']);
  }
  const cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2;
  ctx.save();
  for (const [x, y, col] of pts) {
    if (x > v[0] + pad && x < v[0] + v[2] - pad && y > v[1] + pad && y < v[1] + v[3] - pad) continue;
    const a = Math.atan2(y - cy, x - cx), hx = v[2] / 2 - pad, hy = v[3] / 2 - pad;
    const k = Math.min(Math.abs(hx / (Math.cos(a) || 1e-6)), Math.abs(hy / (Math.sin(a) || 1e-6)));
    const ex = cx + Math.cos(a) * k, ey = cy + Math.sin(a) * k;
    ctx.globalAlpha = 0.8 + 0.2 * Math.abs(Math.sin(t * 3));
    ctx.fillStyle = `rgb(${col})`; ctx.strokeStyle = 'rgba(20,4,2,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 12, ey + Math.sin(a) * 12);
    ctx.lineTo(ex + Math.cos(a + 2.4) * 10, ey + Math.sin(a + 2.4) * 10);
    ctx.lineTo(ex + Math.cos(a - 2.4) * 10, ey + Math.sin(a - 2.4) * 10);
    ctx.closePath(); ctx.stroke(); ctx.fill();
  }
  ctx.restore();
}
/** The lasting hazards' outline (cached while the hazard map stands). */
const hazCache = new WeakMap(), hazTileCache = new WeakMap();
function hazTiles(s) {
  let l = hazTileCache.get(s.haz);
  if (!l) { l = []; for (const k of s.haz.keys()) l.push([Math.floor(k / 10000) - 1000, (k % 10000) - 1000, 0]); hazTileCache.set(s.haz, l); }
  return l;
}
function hazEdges(s) {
  let e = hazCache.get(s.haz);
  if (e) return e;
  const tiles = [];
  for (const k of s.haz.keys()) tiles.push([Math.floor(k / 10000) - 1000, (k % 10000) - 1000]);
  e = edges({ tiles, set: s.haz });
  hazCache.set(s.haz, e);
  return e;
}
/** 어둠이 몸 위를 덮는 세기 0..1 (일식, 빛 운반): game.js가 그만큼 보스를 다시 밝혀 그린다 (암흑왕 가독성 2026-12-19). */
function darkK() {
  const s = S();
  if (!s) return 0;
  const t = G().t;
  let k = 0;
  for (const m of s.list) {
    for (const z of m.zones) if (z.dark && !z.fell) k = Math.max(k, 0.3 + 0.45 * clamp((t - z.made) / Math.max(0.1, z.at - z.made), 0, 1));
    if (m.kind === 'light' && !m.done && alive(m.holder)) k = Math.max(k, 0.25 + 0.4 * clamp((t - m.t0) / Math.max(0.1, m.at - m.t0), 0, 1));
  }
  return k;
}
// 시전 막대 앞의 짧은 꼬리표 (가독성 2차 2026-12-19: FF14/WoW처럼 기술 이름 곁에 할 일 한 마디). 기믹 정의의 cap이 있으면 그것.
// 장판(zone)은 모양마다. kind 문자열은 telegraph.js TG_KIND와 같은 말 (색: 꼬리표 테두리)
const CAP = {
  zone: ['피하라', 'avoid'], half: ['반대편으로', 'avoid'], inout: ['안 다음 밖', 'avoid'], outin: ['밖 다음 안', 'avoid'], lines: ['줄 피하라', 'avoid'],
  arms: ['차례로 피하라', 'order'], safe1: ['안전 지대로', 'safe'], lit: ['빛 속으로', 'safe'], clones: ['분신 줄 피하라', 'avoid'],
  pull: ['당겨짐', 'pull'], devour: ['당겨짐, 모여라', 'pull'], knock: ['밀려남', 'knock'], pools: ['밟지 마라', 'haz'], shrink: ['가운데로', 'safe'],
  spread: ['흩어져라', 'spread'], stack: ['모여라', 'stack'], tower: ['탑 밟기', 'tower'], buster: ['표식 피하라', 'buster'], raidwide: ['전체 공격', 'buster'],
  dps: ['보호막 깨기', 'break'], adds: ['권속 먼저', 'break'], tether: ['줄 끊기', 'tether'], counter: ['끊어라', 'counter'], soak: ['나눠 서라', 'stack'],
  weapon: ['무기 보고 피하라', 'avoid'], cross: ['흩어지고 모여라', 'spread'], memory: ['순서 외워라', 'order'], pass: ['낙인 넘기기', 'brand'],
  light: ['빛에 모여라', 'light'], collapse: ['바닥 붕괴', 'haz'],
};
function capOf(def) {
  if (!def) return null;
  if (def.cap) return [def.cap, def.capKind || 'avoid'];
  return CAP[def.t === 'zone' ? def.shape : def.t] || CAP[def.t] || null;
}
/** The cast bar's state for the boss bar (game.js syncUlt): name, 0..1, the shield's share left, its kind, its caption [말, kind]. */
function castHud() {
  const s = S(), g = G();
  if (!s || !s.cast) return null;
  const c = s.cast, t = g.t;
  if (t > c.at + 0.6 && !(c.shield && W().shield === c.shield)) { if (t > c.at + 0.6) s.cast = null; return null; }
  const sh = c.shield && W().shield === c.shield ? Math.max(0, c.shield.hp / c.shield.max) : c.gauge ? c.gauge() : null;
  return { name: c.name, kind: c.kind, cap: c.cap, k: clamp((t - c.t0) / Math.max(0.1, c.at - c.t0), 0, 1), left: Math.max(0, c.at - t), shield: sh, label: c.label || null };
}

// ---------------------------------------------------------------- for others
/** war.js raidGuarded: the boss's guard while shield adds stand. */
function guard() { const s = S(); if (!s) return 1; let k = 1; for (const m of s.list) if (m.guard) k *= m.guard(); return k; }
/** game.js onRed / War.heroHolds: the hero stands where a mechanic wants it (hold ground: no auto dash), or on its red. */
function holds(x, y) {
  const s = S();
  if (!s || !s.list.length) return false;
  return true;
}
function danger(x, y) {
  const s = S();
  if (!s) return false;
  const k = dk(x, y);
  if (s.haz.has(k)) return true;
  const t = G().t;
  for (const m of s.list) for (const z of m.zones) if (!z.fell && z.set.has(k) && !zoneHidden(z, t)) return true;
  return false;
}
/** The bot's view (test): where the solver puts the hero, and the mechanics now. */
function botView() {
  const s = S(), g = G();
  if (!s) return null;
  return { to: g.dead ? null : bestTile(g.player, 8), list: s.list.filter(m => m.kind !== 'adds' && m.kind !== 'dps').map(m => ({ kind: m.kind, name: m.name, at: m.at, t0: m.t0 })), adds: s.list.some(m => m.kind === 'adds' && m.spawned) };
}
// 보스 기술 이펙트 (2026-12-06, 사용자 "보스 공격 이펙트는 여전히 안보이네"): a hunting ground's boss had no picture for its blows — its
// red floor, its bolts and its blast all asked for G.stage.fx, which no hunting ground has (80 of 80) — so they struck unseen. Each
// ground's boss now takes the theme its land reads as (the raids' own 연 pictures, THEMES), by its id.
const HUNT_THEME = [
  [/^ct_/, 'igye'], [/^in_|deva|heaven/, 'sky'], [/hwatang|volcano|pokyeom|fire|magma|flame/, 'fire'], [/cheolsang|hell|jiok|bulmyeol/, 'hell'],
  [/sea|palace|deepsea|reef|wreck|haewol|geohae|island|lobi|yonggung|hanbing/, 'water'], [/abyss|haunt|skull|tagye|jagwi|ab_|cathedral|grave|qin|wolf/, 'dark'],
  [/steppe|zud|sandolim|haya|aram|kirin|hwagwa|gareung|baekdu|fallforest|oldaram/, 'wind'], [/murim|musin|bandit|japan|royal|greatwall|ancient|sr_|spidercave/, 'blade'],
  [/sahwido|blood|altar/, 'blood'],
];
/** The theme a stage's boss strikes in: its raid's timeline, an older raid's, 「쟁」's world boss form now, or its ground's look. */
function themeOf(st) {
  if (!st) return THEMES.earth;
  const g = A && A.G(), s = g && g.mech;
  if (s && s.theme && g.stage === st) return s.theme;
  const d = RAID_MECH[st.id];
  const th = d ? d.theme || (d.lord && d.lord.theme) : OLD_THEME[st.id] || (HUNT_THEME.find(([rx]) => rx.test(st.id)) || [0, 'earth'])[1];
  return THEMES[th] || THEMES.earth;
}
/** The 연 picture for a kind of boss blow now (zone, big, hit, …): the boss's own theme. */
function bossFx(kind) { const g = A.G(), T = themeOf(g && g.stage); return T[kind] || T.zone; }
/** Every picture a stage's boss can strike with, to load at its start and keep for the run (game.js startFxIds, fxRunPin). */
function bossFxIds(st) {
  if (!st) return [];
  const w = st.war || st;
  if (st.jaeng || w.jaeng) { const out = new Set(); for (const ph of WB_PHASES) { const T = THEMES[ph.theme]; if (T) for (const k of ['zone', 'big', 'tower', 'spread', 'stack', 'hit']) if (T[k]) out.add(T[k]); } return [...out]; }
  if (st.war) return [];
  const ids = fxIds(st.id);
  if (ids.length) return ids;
  const T = themeOf(st);
  return [...new Set(['zone', 'big', 'hit'].map(k => T[k]).filter(Boolean))];
}
function fxIds(id) {
  const d = RAID_MECH[id], out = new Set();
  const themes = d ? [d.theme, ...(d.floors || []).map(f => f.theme), d.lord && d.lord.theme].filter(Boolean) : [OLD_THEME[id]].filter(Boolean);
  for (const th of themes) { const T = THEMES[th]; if (T) for (const k of ['zone', 'big', 'tower', 'spread', 'stack', 'hit', 'altar']) if (T[k]) out.add(T[k]); }
  return [...out];
}
function stat() { const s = S(); return s ? s.stat : null; }
/** test: 오타케마루 세 명검 — 떠 있는 칼(유닛 id), 보스의 부서진 칼(b.swordsBroken). */
function swords() { const s = S(); if (!s) return null; return { flying: G().enemies.filter(e => e.sword && e.hp > 0).map(e => e.sword), broken: s.b && s.b.swordsBroken ? Object.keys(s.b.swordsBroken) : [] }; }
/** The raid boss's life with a full timeline (war.js raidBossHp): the raid strikes less while it meets the mechanics. */
function hpK(id) { return RAID_MECH[id] ? MECH.hpK : 1; }
/** The units a raid's mechanics call (its adds' own pictures), to load with the run. */
function units(id) {
  const d = RAID_MECH[id], out = new Set();
  const tls = d ? [d, ...(d.floors || []), d.lord].filter(Boolean) : [];
  for (const tl of tls) for (const ph of tl.P || []) for (const e of ph) if (e.unit) out.add(e.unit);
  return [...out];
}

/** 꼬리표 테두리 색 (telegraph.js TG_KIND의 색) */
function capCol(kind) { const c = (TG_KIND[kind] || TG_KIND.avoid).col; return `rgb(${c[0]},${c[1]},${c[2]})`; }
const RM = { capCol, swords, heroStep, idle, bossPics, coverFx, hpK, units, start, on, busy, tick, drawGround, drawOver, darkK, castHud, guard, holds, danger, bestTile, botView, fxIds, bossFx, bossFxIds, stat, MECH, RAID_MECH };
export function initRaidMech(api) {
  A = api;
  return RM;
}
