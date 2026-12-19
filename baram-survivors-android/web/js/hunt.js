import { hypot, josa, shuffle } from './util.js';
import { bossLine, bossWord, killTitle } from './bosslines.js'; // 보스 알림 문구: 유형별 (2026-12-15) // 거리: Math.hypot보다 빠름 (util.js)
// 사냥 대개편 (design/hunt_overhaul.md): the hunting grounds' own rules, kept apart from game.js
// as war.js is. game.js calls in where marked "사냥 기믹".
//
//   - 계측 (P0): window.__pace — each game second's kills, level, field and boss life, and the
//     moments something new happens, so a run's tempo can be measured (tools/pace.js).
//   - 템포 (P1): no fixed clock. 토벌도 (G.hunt.prog, 0~1) rises with kills, champions, leaders,
//     treasure and (P3) the ground's objective; at 100% (or by 3:30 at the latest) the boss is
//     called. Three acts: 돌입 (a full field at the gate, quick levels, a 갈림길 at 0:40), 목표
//     (beats tied to the gauge, the gaps filled), 보스 (red-tile patterns, phases, 그로기, 광폭화).
//
// settings.legacyPace keeps the old four-minute script, for comparison. Raids, 대항전, 수련장 and
// 계속 사냥 never take these rules.

import { abyssStart, abyssDraw, openGate, goalSpots } from './abyss.js';
import { SKILLS, COMBOS, MAX_SKILL_LEVEL } from './data.js';
import { initHuntPlus } from './huntplus.js'; // 사냥터 보강: 희귀 출현, 성탄, 떠돌이 네임드, 보물 방, 연전
import { initHuntMore } from './huntmore.js'; // 사냥터 볼거리: 현상수배 방, 땅의 사건, ★5와 패, 비경, 업적, 난입

let A = null; // game.js internals (initHunt)
let Plus = null; // huntplus.js (initHunt)
let More = null; // huntmore.js (initHunt)

// ------------------------------------------------------------------ tuning
export const PACE = {
  introAt: 14, act1End: 50, maxBoss: 210, warn: 2,
  gap: 15,                   // seconds with nothing new before a filler beat
  killK: 0.0004, killCap: 0.002,  // per plain kill, and at most this much a second from kills
  champ: 0.02, mini: 0.12, treasure: 0.05,
  champsAt: [0.12, 0.5, 0.82], minisAt: [0.32, 0.68],
  open: 1.6, openHp: 0.6,    // 1막: the field at the gate ×1.6, each weaker
  // The gauge's ceiling: (t - 20) / (110 × k), k by the hero's strength (개편 A, P0-2): the strong
  // (k 0.55) may meet the boss at 1:20, the weak (k 1.35) at about 2:50, 3:30 at the latest.
  floorT: [20, 110], strength: { lo: 0.55, hi: 1.6, pow: 0.9, mid: 0.7, from: 62 },
  boss: {
    // (전체 난이도 재조정 2026-11-29: life 26 → 34 · cap 0.03 → 0.025 — 보스전이 1.3배 남짓, 가장 빠른 판 33초 → 40초)
    cap: 0.025, decayAt: 75, decay: 0.006, enrageAt: 90, killAt: 150, fight: 40, life: 34, lo: 0.4, hi: 1.8,
    // The field stays full while the boss stands (개편 A, P0-1): 0.45 of the field's floor, and
    // a few called every 8 s about the boss; each of the crowd felled fills its 그로기 a little.
    floorK: 0.45, floorMin: 50, floorMax: 90, every: 8, call: [4, 6], gro: 0.008,
  },
  groggy: { fill: 0.25, stun: 3, take: 1.5 },
  share: 0.5,                // a red tile in a hunt takes half a raid's share
  // 몰이 파도 (개편 A, P1-2): every 45 s from 0:35 — a warning (5 s) from one side, a big crowd
  // from there in three rows, quick (13 s at most), then 수확 (the drops pulled in, a chest for a
  // clean drive) and 5 s of breath (the field ×0.6).
  // The drive's size: about 7 s of the hero's own kills of late (no fewer than 16, no more than the
  // field's floor), in rows a beat apart on a band of the side 11 tiles wide, so they come in a heap.
  wave: { first: 38, every: 45, warn: 5, len: 15, rest: 5, k: 1, secs: 6, min: 16, max: 140, hp: 0.2, step: 0.6, done: 0.75, restK: 0.6, warnK: 0.6, span: 5, rowEvery: 0.4, rows: 8 },
  // 판 중 사건 (개편 A, P1-3; no longer asked — 2차 피드백): when the first and the second happen.
  choice: { first: 55, second: 35 },
  stopMax: 10, // (2026-12-11: 합격기를 잇는 카드, 각성 단을 채우는 카드, 처음 고르는 보조 능력도 멈춰 세움 — 6 → 10)
  // 필드 보스 (개편 A, P2-4, 연): on a ground conquered before, three runs in ten a roaming one of the
  // ground's boss comes past 60% of the gauge, with its blows; 레이드주화, a special's chance.
  field: { chance: 0.3, at: 0.6, life: 0.35, every: 5 },                // cards that stop the hunt (자동 선택 off), the 정비 among them
};

// 판 중 사건: what each of the run's events gives (위험 감수·광폭 도전 are no longer taken).
export const PATHS = {
  elite: { name: '정예 토벌', desc: '정예 무리 ×2, 재료 ×1.5' },
  treasure: { name: '보물 사냥', desc: '보물 도깨비 3회, 돈 ×1.6' },
  swift: { name: '속공', desc: '토벌도 ×1.3, 몬스터 걸음 +15%' },
  pact: { name: '위험 감수', desc: '규약 하나를 켜고 그 보상을 받음' },
  jar: { name: '회복 항아리', desc: '체력 가득, 회복약 셋' },
  tune: { name: '정비', desc: '보스 전 카드 한 장 고르기' },
  rage: { name: '광폭 도전', desc: '광폭화한 보스와 싸움, 보상 ×1.3' },
};
const CHOICES = [
  // (no longer asked: each is taken for the player — see ask())
  { id: 'c1', auto: () => (Math.random() < 0.5 ? 'elite' : 'treasure') },
  { id: 'c2', auto: G => (G.player.hp < G.player.maxHp * 0.6 ? 'jar' : 'swift') },
  { id: 'c3', auto: () => 'tune' },
];

// The boss's own blows on a hunting ground (the raid patterns' names), by ground; by its group
// when the ground has none of its own (design §4.5).
// 2026-11-28 (사용자 승인: 보스마다 고유 패턴 하나씩 — ring·hunt·charge가 겹침): every boss before the hells has a blow
// of its own besides its two (game.js OWN_PATTERNS, its name and nature); then (2차) the hells, 하늘 아래, the abyss, 사슴왕 and the old
// 바닷속·환상의 섬·화산 too — every hunting ground's boss now has one.
const BOSS_PATTERNS = {
  novice: ['charge', 'kick'], rabbit: ['pounce', 'hop'], rat: ['stampede', 'charge', 'burrow'], snake: ['breath', 'rain', 'slither'], bigsnake: ['whirl', 'breath', 'coil'],
  deer: ['charge', 'trample', 'antlers'], pig: ['charge', 'quake', 'roll'], bear: ['claw', 'stomp', 'maul'], bearman: ['claw', 'stomp', 'totem'], fox: ['clones', 'hunt', 'tails'],
  mantis: ['xslash', 'claw', 'scythe'], skull: ['hunt', 'ring', 'graves'], haunt: ['hunt', 'safe', 'phantoms'], goblin: ['quake', 'sparks'], bandit: ['iai', 'charge', 'net'],
  japan: ['iai', 'xslash', 'volley'], steppe: ['charge', 'stampede', 'arrows'], zud: ['charge', 'stampede', 'zigzag'], zud2: ['hunt', 'ring', 'pentagram'], hwagwa: ['staff', 'clones', 'cloud'],
  kirin: ['thunder', 'meteor'], wolf: ['pounce', 'claw', 'frenzy'], greatwall: ['quake', 'stomp', 'collapse'], qin: ['seal', 'pillars', 'phalanx'], baekdu: ['pounce', 'trample', 'avalanche'],
  baekdu2: ['whirl', 'ring', 'roots'], baekdu3: ['meteor', 'breath', 'dive'], baekdu4: ['tide', 'whirl', 'bagua'],
  sea: ['whirl', 'tide', 'current'], palace: ['sweep', 'tide', 'trident'], deepsea: ['whirl', 'ring', 'tentacles'], reef: ['hunt', 'rain', 'anchor'], wreck: ['charge', 'ring', 'broadside'],
  island: ['rain', 'claw', 'coconut'], gogyun: ['rain', 'claw', 'venom'], volcano: ['lava', 'pillars', 'flare', 'magma'], spidercave: ['pounce', 'ring', 'web'], gareung: ['hunt', 'seal', 'molt'], pokyeom: ['flare', 'charge', 'heatwave'],
  yogoe: ['hunt', 'clones', 'gates'], royal: ['safe', 'ring', 'mirror'], murim: ['xslash', 'stomp', 'palm'], musin: ['iai', 'xslash', 'blades'], tagye: ['seal', 'sweep', 'rift'],
  hwatang: ['lava', 'pillars', 'flamewheel'], hanbing: ['breath', 'ring', 'icicles'], geohae: ['quake', 'stomp', 'boulder'], cheolsang: ['pillars', 'seal', 'pincers'],
  sandolim: ['charge', 'quake', 'seeds'], fallforest: ['hunt', 'whirl', 'lure'], jagwi: ['rain', 'drought'], oldaram: ['seal', 'sweep', 'madrings'], haya: ['breath', 'flare', 'guillotine'],
  lobi: ['tide', 'whirl', 'scream'], aram: ['sweep', 'ring', 'veil'], ancient: ['seal', 'xslash', 'tombs'],
  abyss: ['hunt', 'ring', 'drain'], abyss2: ['hunt', 'rain', 'maiden'], abyss3: ['pillars', 'seal', 'bonecage'], abyss4: ['quake', 'meteor', 'ruin'], cow: ['stampede', 'charge', 'herd'],
  // 2026-11-28: each its own blow (game.js raidPattern) — 은월토's 월광 반달, 모래 악어's 모래 소용돌이
  haewol: ['crescent', 'pounce'], sahwido: ['sinkhole', 'charge'],
  // 사흉수 확장 (2026-11-28): 사흉수 넷의 고유 패턴 (game.js SAHYUNG_PATTERNS)
  sh_rift: ['goretusk', 'stampede', 'quake'], sh_beach: ['wingstorm', 'pounce', 'rain'], sh_grave: ['gluttony', 'hunt', 'ring'], sh_afterlife: ['chaosrift', 'seal', 'meteor'],
  // 이계의 도시 (2026-11-28, city.js): 라이더 두목 갈지자 돌격, VR 광전사 무너뜨리기, 저격 대장 일제 사격·포격, 이계 분대장 레이저 소사(game.js 고유)
  ct_outskirts: ['zigzag', 'charge', 'stampede'], ct_ruins: ['collapse', 'pounce', 'quake'], ct_front: ['volley', 'broadside', 'cross'], ct_downtown: ['laserline', 'broadside', 'hunt'],
  // 심연 개편 (2026-11-28, abyss.js): 예배당 피의 사제(원·처녀귀신 울음), 감옥 백작(사냥·뼈 감옥), 대성당 군주(손아귀 = 용암 가장자리 칸·기둥·운석)
  ab_chapel: ['maiden', 'ring', 'drain'], ab_dungeon: ['hunt', 'bonecage', 'seal'], ab_cathedral: ['abyssedge', 'pillars', 'meteor'],
  // 천축과 서라벌 (2026-12-05): 있는 패턴으로 — 모래 나찰왕 모래 꺼짐·내려찍기, 나가 여왕 독·허물, 인드라의 장수 벼락비·기둥, 멧돼지 대장 몰이,
  // 황룡의 그림자 숨결·운석, 해골 무당 봉인·흡혼
  in_oasis: ['sinkhole', 'stomp', 'charge'], in_naga: ['venom', 'molt', 'hunt'], in_deva: ['rain', 'pillars', 'cross'],
  sr_toham: ['stampede', 'charge', 'quake'], sr_hwangnyong: ['breath', 'meteor', 'ring'], sr_wolseong: ['seal', 'drain', 'ring'],
  // 백귀야행 (2026-12-09): 오로치 여덟 머리 숨결·똬리, 조로구모 거미줄·독, 진'오로치 뿌리·포자·삼두 화염, 바다영혼 촉수·소용돌이·해일
  bg_strange: ['coil', 'venom', 'heads'], bg_black: ['tide', 'venom', 'web'], bg_bizarre: ['roots', 'seeds', 'heads3'], bg_soulsea: ['whirl', 'tide', 'tentacles'],
  // 천축 깊은 곳 (2026-12-09): 선혈 지네 모래 꺼짐·집게·가뭄, 아수라 검귀 분신·십자 베기·검무, 루드라의 화신 불바퀴·용암·불기둥
  in_sandstorm: ['sinkhole', 'pincers', 'drought'], in_svarga: ['clones', 'xslash', 'blades'], in_shiva: ['flamewheel', 'lava', 'pillars'],
  // 풍문의 땅 (2026-12-14, 콜라보): 초승달 검귀 반달 베기·분신·십자 베기, 견귀 대장 덮치기·십자·광란, 저주왕 빛 한 조각·봉인·균열
  cl_moon: ['crescent', 'clones', 'xslash'], cl_fang: ['pounce', 'cross', 'frenzy'], cl_curse: ['safe', 'seal', 'rift'],
};

// ------------------------------------------------------------------ state

/** The new rules apply: a hunting ground (not a raid, war, 수련장 or 계속 사냥), legacyPace off. */
function on(G = A.G()) {
  return !!(G && G.hunt && !G.endless);
}

function start(G) {
  G.pace = { s: [], ev: [], cards: 0, manual: 0, last: -1 };
  // G.war is set after this (War.setup runs later): the 대항전·쟁 known by their stage too.
  if (A.settings().legacyPace || G.stage.raid || G.stage.war || G.war || G.training) return;
  G.hunt = {
    prog: 0, act: 1, lastNew: 0, killSec: -1, killGot: 0, intro: false, path: null, paths: {},
    champsAt: PACE.champsAt.slice(), minisAt: PACE.minisAt.slice(), treasures: 0, warnAt: null,
    bigDmg: 0, bigTime: 0, bonusLv: 0, beat: 0, k: 1, str: 0,
    wv: { n: 0, state: 'idle', next: PACE.wave.first, ok: 0, clean: 0 },
    asked: 0,
  };
  eventsStart(G.hunt);
  G.phase = 0;
  arenaStart(G, G.stage.arena || G.stage.id); // (풍문의 땅: 있는 사냥터의 지도를 빌려 씀)
  ambientLoad(G);
  modeStart(G);
  Plus.start(G); // (보물 방, 연전)
  // The old clock's leaders and champions are the gauge's now.
  G.minis = [];
  G.champs = [];
  G.events = [];
}

/** A moment something new happened (champions, a leader, an event, the boss …). */
const NEW = /^(champ|mini|event|boss|press|clear|cross|goal|stage|hazard|phase|groggy|elite|act|intro|pat)/;
function note(kind) {
  const G = A.G();
  if (!G || !G.pace) return;
  G.pace.ev.push([Math.round(G.t * 10) / 10, kind]);
  if (G.hunt && NEW.test(kind)) G.hunt.lastNew = G.t;
}

/** Once a game second: kills, level, field, boss life (%), hero life (%), 토벌도 (%). */
function sample() {
  const G = A.G();
  if (!G || !G.pace) return;
  const sec = Math.floor(G.t);
  if (sec === G.pace.last) return;
  G.pace.last = sec;
  const b = G.enemies.find(e => e.kind === 'boss'), p = G.player;
  G.pace.s.push([sec, G.kills, p.lvl, G.enemies.length, b ? Math.round(100 * b.hp / b.maxHp) : -1, Math.round(100 * p.hp / p.maxHp),
    G.hunt ? Math.round(G.hunt.prog * 100) : -1]);
}

/** 토벌도 up (by k of the whole). */
function gain(k) {
  const G = A.G(), H = G.hunt;
  if (!H || H.act >= 3) return;
  if (H.paths.swift) k *= 1.3;
  k *= surgeK(); // 폭주, 일망타진, 몰이 파도
  // However strong the hero, the gauge cannot run ahead of the run's own time (full at 2:10 at the
  // soonest): what comes in over that is kept and paid out as the time allows.
  H.bank = (H.bank || 0) + k;
  release();
}

function release() {
  const G = A.G(), H = G.hunt;
  if (!H || !H.bank) return;
  const room = Math.max(0, Math.min(1, (G.t - (H.floor0 ?? PACE.floorT[0])) / (PACE.floorT[1] * H.k)) - H.prog);
  const k = Math.min(room, H.bank);
  H.prog = Math.min(1, H.prog + k);
  H.bank -= k;
}

/** The boss's life as callBoss would make it before matching it to the hero (addEnemy's boss at
 *  the third act: tough() = 2.3, then the level's and 승급's growth). */
function bossLifeOld() {
  const G = A.G(), m = G.boss.m, area = G.stage.big ? Math.min(m.area, 5200) : m.area;
  const tough = (1 + G.level * 0.1) * 2.3 * (G.cleared ? 1.5 : 1) * (G.stage.ease || 1);
  const grow = 1 + 0.04 * Math.max(0, G.player.lvl - 15) + 0.1 * A.promoOf(G.cls.id);
  return (180 + area / 5) * tough * 4 * (A.pactOn('hp') ? 1.4 : 1) * grow * A.mobBal().hp; // (전체 난이도 재조정: game.js BAL.mob)
}

/** 힘지수 (개편 A, P0-2), once a second from the second act: the hero's blow on one foe against
 *  what the boss's fight of 40 s asks. k (the gauge's ceiling stretched or shortened) follows. */
function strengthTick() {
  const G = A.G(), H = G.hunt, S = PACE.strength;
  if (H.act !== 2 || H.mode === 'rush' || G.t < S.from || G.t - (H.strT || 0) < 1) return;
  H.strT = G.t;
  // 힘지수 is the hero's own blow: with 동료 모드 the companions' blows on champions counted too, so
  // the gauge's ceiling came sooner (화탕지옥, 9차 주술사: the boss at 1:42 against 2:37 alone) and the
  // hunt ended before the hero had grown. Their kills still fill the gauge; the boss's life keeps
  // the whole party's blow (dpsEstimate).
  const dps = H.bigTime >= 4 ? (H.ownDmg || 0) / H.bigTime : 0;
  if (!dps) return;
  H.str = dps * PACE.boss.fight / Math.max(1, bossLifeOld());
  H.k = Math.max(S.lo, Math.min(S.hi, Math.pow(H.str / S.mid, -S.pow))) * (H.paths.swift ? 0.85 : 1);
  G.pace.str = Math.round(H.str * 100) / 100;
  G.pace.k = Math.round(H.k * 100) / 100;
}

/** The time on the old clock this run stands at: the field and the monsters grow with the gauge. */
function clock() {
  const G = A.G(), H = G.hunt;
  if (!H) return G.t;
  return H.act >= 3 ? 240 : Math.min(235, Math.max(G.t * 0.55, 235 * H.prog));
}

/** Monsters' toughness: by act and 토벌도, not the clock (×2.3 at the boss, against the old ×2.8 at 4:00). */
function tough() {
  const H = A.G().hunt;
  return 1 + 0.9 * (H.act >= 3 ? 1 : H.prog) + 0.2 * (H.act - 1);
}

const XP = { act2: 0.65, act3: 0.6, k20: 0.15, k25: 0.25 };

/** Experience by act: the first 15 seconds ×2.5, easing to ×1.5 by 0:50; ×1.3 in the second act. */
function xpK() {
  const G = A.G(), H = G.hunt;
  if (!H) return 1;
  if (H.mode === 'rush') return 0; // 보스 직행: no experience (the build comes made)
  const t = G.t, act = H.act === 1 ? (t < 15 ? 2.5 : 2.5 - (Math.min(t, PACE.act1End) - 15) / (PACE.act1End - 15)) : H.act === 2 ? XP.act2 : XP.act3;
  // A steeper climb past 20, steeper again past 25: the run ends about Lv 32~38 (개편 A, P1-4).
  const l = G.player.lvl;
  // stage.xpK: a ground's own share (data.js; 외곽 마을이 한 장으로 줄어 쫓는 무리가 덜 모인 몫 — 도시 땅 다시 짜기)
  return act * surgeK() * (G.stage.xpK || 1) / (1 + XP.k20 * Math.max(0, l - 20) + XP.k25 * Math.max(0, l - 25));
}

// ------------------------------------------------------------------ the field

function spawn(dt) {
  const G = A.G(), H = G.hunt, t = G.t;
  const boss = G.bossT !== undefined;
  const ct = clock();
  const B = PACE.boss, rest = H.wv.state === 'rest';
  const base = boss ? Math.max(B.floorMin, Math.min(B.floorMax, A.floorCount(ct) * B.floorK))
    : A.floorCount(ct) * (H.act === 1 ? PACE.open : 1) * (rest ? PACE.wave.restK : H.wv.state === 'warn' ? PACE.wave.warnK : 1);
  // 숨 고르기 (2026-12-11 게임성 점검: 토벌도가 차자마자 우두머리가 무리 한복판에 떨어져 쉴 틈이 없었음): while the boss's air
  // gathers, half the crowd and a fifth of the hero's life back over the warning
  const lull = !boss && H.warnAt !== null;
  if (lull && !G.dead && G.player.hp > 0) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.2 * A.underHealK() / Math.max(1, H.warn || 5) * dt);
  const floor = Math.round(base * (lull ? 0.5 : 1) * (A.pactOn('horde') ? 1.35 : 1) * (G.arena ? 0.8 : 1) * More.thinK()); // (난입·비경: 마당을 덜어 맞대결로)
  H.floor = floor;
  // 영역형: the chasing crowd is the floor less the camps' share; the camps keep their own (campTick)
  const tShare = terrShare(G), swarmFloor = tShare ? Math.round(floor * (1 - tShare)) : floor;
  let swarm = tShare ? G.enemies.length - campN(G) : G.enemies.length;
  if (tShare && !boss && t >= 2) campTick(G, floor);
  for (let i = 0; i < 4 && swarm < swarmFloor; i++, swarm++) {
    const e = A.addEnemy(A.pickMonster());
    if (e && H.act === 1) { e.hp *= PACE.openHp; e.maxHp *= PACE.openHp; }
  }
  if (!boss && (rest || H.wv.state === 'run')) beats(dt); // a drive, or the breath after it: no trickle on top
  else if (!boss) {
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      G.spawnT = 1;
      // 압박, as before: a hero who stays well is pressed harder.
      const p = G.player, well = p.hp / p.maxHp > 0.75 && t >= 60;
      G.calm = well ? (G.calm || 0) + 1 : Math.max(0, (G.calm || 0) - 3);
      const press = Math.min(3, Math.floor(G.calm / 20));
      if (press > (G.press || 0)) {
        A.say(press === 3 ? '몬스터들이 사방에서 몰려듭니다!' : '몬스터들이 더 몰려듭니다!', 'warn');
        if (press >= 2) A.banner(press === 3 ? '압박 최고조!' : '몬스터가 몰려든다!');
        note('press' + press);
      }
      G.press = press;
      const extra = Math.round(((ct >= 180 ? 4 : ct >= 120 ? 3 : ct >= 60 ? 2 : t >= 8 ? 1 : 0) + press) * (1 - tShare)); // (영역형: the trickle less the camps' share)
      const cap = Math.min(420, floor + 120);
      // 대형 (몬스터 역할): a share of the trickle is kept back and comes at once, in a shape (formTick) — as many in all
      const kept = H.act >= 2 || t >= 25 ? Math.round(extra * formShare(G)) : 0;
      H.fBank = (H.fBank || 0) + kept;
      for (let i = 0; i < extra - kept && G.enemies.length < cap; i++) A.addEnemy(A.pickMonster());
      formTick(G, cap);
    }
    beats(dt);
  } else bossFight(dt);
  if (H.act >= 3 && H.goal && !H.goal.over) goalDone(H.goal.step >= goalSteps(H.goal));
  slamTick();
  if (G.marks.length) A.raidMarks();
}

// ---------------- 몬스터 역할: 대형 (2026-11-28)
// 고르게 둘레에서 하나씩 나오던 것 말고, 흘러드는 몫(초당 extra)의 일부를 모아 한 번에 한 모양으로: 종대(한쪽에서 두 줄로 줄지어),
// 포위망(화면 가장자리를 두른 고리가 한꺼번에 좁혀 듦), 횡대(한쪽 끝을 가로지른 줄이 그대로 걸어와 쓸고 지나감, 잠시 뒤 흩어져 사냥),
// 매복(걸어가는 앞쪽 4~6칸에 한 무더기가 솟아 잠깐 섰다가 덮침). 모은 만큼만 나오므로 전체 수(압박)는 그대로.
// 사냥터 등급 2부터(그 밑은 고르게만), 모양은 등급에 따라 늘어남(FORM.kinds). 몰이 파도·보스 동안엔 쉼.
export const FORM = { share: [[2, 0.45], [10, 0.55]], min: 8, max: 18, gap: [7, 11], flush: 30,
  kinds: [[2, 'column'], [2, 'encircle'], [5, 'sweep'], [8, 'ambush']], sweep: 7, hold: 0.7 };
const FORM_NAME = { column: '종대', encircle: '포위망', sweep: '횡대', ambush: '매복' };
function formShare(G) {
  if (A.settings().noForm || G.arena || G.endless) return 0;
  return FORM.share.reduce((v, [l, x]) => (G.level >= l ? x : v), 0);
}
function formTick(G, cap) {
  const H = G.hunt, t = G.t;
  if (!H.fBank) return;
  // held too long (a drive, a wall): what was kept comes as before, one by one
  if (H.fBank > FORM.flush) { for (let i = 0; i < H.fBank - FORM.flush && G.enemies.length < cap; i++) A.addEnemy(A.pickMonster()); H.fBank = FORM.flush; }
  if (H.fBank < FORM.min || t < (H.formNext || 0) || H.wv.state !== 'idle' || H.warnAt !== null) return;
  const kinds = FORM.kinds.filter(([l]) => G.level >= l).map(([, k]) => k).filter(k => k !== H.formLast);
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const n = Math.min(FORM.max, H.fBank, Math.max(0, cap - G.enemies.length));
  if (n < FORM.min) return;
  const got = formation(G, kind, n);
  H.fBank -= got;
  H.formLast = kind;
  H.formAt = t;
  H.formNext = t + FORM.gap[0] + Math.random() * (FORM.gap[1] - FORM.gap[0]);
  G.roleStat['f_' + kind] = (G.roleStat['f_' + kind] || 0) + 1;
  if (!(H.formSaid = H.formSaid || {})[kind]) {
    H.formSaid[kind] = true;
    const side = H.formSide ? SIDE[H.formSide.join(',')] + '쪽' : '';
    A.say(kind === 'column' ? `${side}에서 몬스터가 줄지어 옵니다 (종대).` : kind === 'encircle' ? '몬스터가 사방에서 좁혀 옵니다 (포위망).'
      : kind === 'sweep' ? `${side}에서 몬스터가 한 줄로 쓸고 옵니다 (횡대).` : '앞에 몬스터가 숨어 있었습니다! (매복)', 'warn');
  }
  note('form:' + kind);
}
/** n monsters at once in the shape; how many came. */
function formation(G, kind, n) {
  const p = G.player, [w, h] = halfView(), m = A.pickMonster(), spots = [];
  const ok = (x, y) => A.free(x, y) && (!G.arena || reach(x, y)) && !spots.some(([a, b]) => a === x && b === y);
  if (kind === 'column' || kind === 'sweep') {
    const d = waveSide();
    G.hunt.formSide = d;
    const far = d[0] ? w + 1 : h + 1;
    if (kind === 'column') {
      // two abreast, a tile apart from the next pair, coming down the line to the hero
      const j0 = Math.round((Math.random() - 0.5) * 4);
      for (let r = 0; spots.length < n && r < n + 6; r++) for (let lane = 0; lane < 2 && spots.length < n; lane++) {
        const x = d[0] ? p.tx + d[0] * (far + r) : p.tx + j0 + lane, y = d[0] ? p.ty + j0 + lane : p.ty + d[1] * (far + r);
        if (ok(x, y)) spots.push([x, y]);
      }
    } else {
      // a row across the side, centred on the hero's row
      for (let j = 0; spots.length < n && j < (d[0] ? 2 * h + 3 : 2 * w + 3); j++) {
        const o = (j & 1 ? 1 : -1) * Math.ceil(j / 2);
        const x = d[0] ? p.tx + d[0] * far : p.tx + o, y = d[0] ? p.ty + o : p.ty + d[1] * far;
        if (ok(x, y)) spots.push([x, y]);
      }
    }
  } else if (kind === 'encircle') {
    // round the edge of the screen, evenly, all closing at once
    for (let i = 0; i < n * 2 && spots.length < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i >= n ? Math.PI / n : 0);
      const x = p.tx + Math.round(Math.cos(a) * (w - 1)), y = p.ty + Math.round(Math.sin(a) * h);
      if (ok(x, y)) spots.push([x, y]);
    }
  } else {
    // 매복: a heap ahead of the way the hero goes, four to six tiles on, a little to one side
    const mv = p.stepping ? [Math.sign(p.tx - p.sfx), Math.sign(p.ty - p.sfy)] : [p.fdx || 0, p.fdy || 1];
    const dx = mv[0] || 0, dy = mv[1] || (mv[0] ? 0 : 1), far = 4 + Math.floor(Math.random() * 3), side = Math.round((Math.random() - 0.5) * 4);
    const cx = p.tx + dx * far + (dx ? 0 : side), cy = p.ty + dy * far + (dy ? 0 : side);
    for (let r = 0; r <= 2 && spots.length < n; r++) for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
      if (Math.max(Math.abs(x), Math.abs(y)) !== r || spots.length >= Math.min(n, 9)) continue;
      const tx = cx + x, ty = cy + y;
      if (Math.abs(tx - p.tx) + Math.abs(ty - p.ty) >= 3 && ok(tx, ty)) spots.push([tx, ty]);
    }
  }
  let got = 0;
  const d = G.hunt.formSide;
  for (const at of spots) {
    const e = A.addEnemy(Math.random() < 0.8 ? m : A.pickMonster(), null, null, 0, at);
    if (!e) continue;
    got++;
    e.formK = kind;
    if (kind === 'sweep') e.form = { dir: [-d[0], -d[1]], until: G.t + FORM.sweep };
    if (kind === 'ambush') {
      e.form = { hold: G.t + FORM.hold };
      e.alertAt = G.t;
      e.noticed = true;
      A.addFx('44', e.x, e.y - 20, { scale: 0.5 });
    }
  }
  if (kind === 'ambush' && got) G.shake = Math.max(G.shake || 0, 0.15);
  return got;
}

// ---------------- 영역형 무리 (몬스터 역할 2단계, 2026-11-28)
// (사용자 "몰려드는 애들도 있지만 자기 범위 내에 다가오는 적을 인식하면 공격하는 적도 있어서 캐릭터를 직접 움직이면서 적을 처치해가는 방식도
// 좋을 거 같아 … 몬스터 양이 좀 줄테니 경험치량이 늘어야겠지. 맵의 크기 넓어야 사냥하는 느낌도 날 거고") 마당의 한 몫은 영웅을 쫓지 않고
// 사냥터 곳곳의 제 자리(무리터)에 3~6마리씩 모여 서성인다. 영웅(또는 동료)이 TERR.sight 칸 안에 들어오거나 한 마리라도 맞으면 무리 전체가
// 알아채고('!') 덤빈다. 영웅이 집에서 TERR.leash 칸 넘게 벗어나면 돌아가 체력을 채운다. 무리를 다 잡으면 '소탕' — 돈 몇 닢, 그리고
// 새 무리가 다른 곳에 선다. 쫓아오는 무리(지금까지의 잡몹)는 그 몫만큼 줄어든다. 사냥터 등급에 따라 몫이 늘어난다(TERR.share: 첫 사냥터는
// 없음, 초반 15~30%, 중반 45%, 후반 55~60%) — 초반은 몰려오는 맛을 익히는 곳, 깊은 곳일수록 찾아다니며 잡는 곳. 사냥터마다 stage.territory로
// 바꿀 수 있다(0: 없음). 마당이 성겨지는 만큼 한 마리의 경험치·돈·회복약(TERR.reward), 연속 처치의 끊김 시간(TERR.combo)이 는다.
export const TERR = {
  share: [[0, 0], [2, 0.15], [5, 0.25], [10, 0.5], [16, 0.6], [22, 0.65]],
  pack: [3, 6], sight: 4.5, leash: 14, home: 2, near: [9, 26], apart: 7, gone: 48, max: 16, idle: [1.5, 4],
  // chest: every this many packs cleared, a 보물 상자 at the last one (QA·게임성 2026-11-28: 소탕이 돈 두 닢뿐이라 무리를 찾아다닐 까닭이 약했다)
  reward: 0.95, combo: 2.5, coins: 2, chest: 4,
};
function terrShare(G = A.G()) {
  if (!G.hunt || G.endless || G.training || G.stage.raid || G.war || A.settings().noTerritory) return 0;
  if (G.stage.territory !== undefined) return G.stage.territory;
  return TERR.share.reduce((v, [l, x]) => (G.level >= l ? x : v), 0);
}
/** Each plain kill's experience, gold and potions: more as the field thins (game.js addEnemy, killEnemy). */
function rewardK() {
  // (a kill a second follows the chasing crowd's density, 1 − share: each is worth as much more — measured, fun3 2026-11-28)
  // (사냥 개편 2026-12-04: the field ×BAL.crowd.n — each kill worth as much more, A.crowdN)
  return 1 / (1 - TERR.reward * terrShare()) / A.crowdN();
}
/** Kills this far apart still chain (연속 처치). */
function comboGap() {
  return 3 + TERR.combo * terrShare();
}
/** The share of the field's floor that is not in camps (spawn: the chasing crowd). */
function swarmK() {
  return 1 - terrShare();
}
function campN(G) {
  let n = 0;
  for (const e of G.enemies) if (e.camp && e.hp > 0) n++;
  return n;
}
/** A camp's place: open, 9~26 tiles from the hero (off the screen), apart from the others. */
function campSpot(G) {
  const p = G.player, [w, h] = halfView();
  // a ground's own camp places (manifest yhunt camps [x, y, room], 이계의 도시): an empty one off the screen first
  const own = G.arena && (G.arena.src.camps || G.arena.map.camps);
  if (own) {
    const free = own.filter(([x, y]) => !(Math.abs(x - p.tx) <= w + 1 && Math.abs(y - p.ty) <= h + 1) && A.free(x, y)
      && !(G.hunt.camps || []).some(c => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) < TERR.apart));
    if (free.length) { const [x, y] = free[Math.floor(Math.random() * free.length)]; return [x, y]; }
  }
  for (let i = 0; i < 40; i++) {
    let x, y;
    if (G.arena) {
      const m = G.arena.map;
      x = Math.floor(Math.random() * m.cols); y = Math.floor(Math.random() * m.rows);
      const d = flowAt(x, y);
      if (d < TERR.near[0] || d > TERR.near[1] * 2) continue;
    } else {
      const a = Math.random() * Math.PI * 2, r = TERR.near[0] + Math.random() * (TERR.near[1] - TERR.near[0]);
      x = p.tx + Math.round(Math.cos(a) * r); y = p.ty + Math.round(Math.sin(a) * r * 0.8);
    }
    if (Math.abs(x - p.tx) <= w + 1 && Math.abs(y - p.ty) <= h + 1) continue;
    if (!A.free(x, y)) continue;
    if ((G.hunt.camps || []).some(c => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) < TERR.apart)) continue;
    return [x, y];
  }
  return null;
}
function campMake(G) {
  const at = campSpot(G);
  if (!at) return null;
  const H = G.hunt, c = { x: at[0], y: at[1], id: (H.campId = (H.campId || 0) + 1), members: [], aggro: false, born: G.t };
  const n = TERR.pack[0] + Math.floor(Math.random() * (TERR.pack[1] - TERR.pack[0] + 1)) + (G.level >= 16 ? 1 : 0);
  const m = A.pickMonster();
  for (let r = 0; r <= 2 && c.members.length < n; r++)
    for (let dx = -r; dx <= r && c.members.length < n; dx++) for (let dy = -r; dy <= r && c.members.length < n; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || Math.random() < 0.3) continue;
      const x = at[0] + dx, y = at[1] + dy;
      if (!A.free(x, y) || (G.arena && !open(x, y))) continue;
      const e = A.addEnemy(Math.random() < 0.75 ? m : A.pickMonster(), null, null, 0, [x, y]);
      if (!e) continue;
      e.camp = c;
      e.home = [x, y];
      e.idleT = G.t + Math.random() * 2;
      c.members.push(e);
    }
  if (!c.members.length) return null;
  (H.camps = H.camps || []).push(c);
  return c;
}
/** The camps: a full set kept (their share of the floor), the cleared ones paid and replaced, the far-behind ones let go. */
function campTick(G, floor) {
  const H = G.hunt, s = terrShare(G);
  if (!s) return;
  H.camps = H.camps || [];
  if (G.t - (H.campT || 0) < 0.5) return;
  H.campT = G.t;
  const p = G.player;
  for (const c of H.camps) {
    // (QA 2026-11-28: a pack felled all in one frame — one 화면기, or one blow each from afar — was never roused, and its 소탕 went unpaid)
    if (c.members.some(e => !(e.hp > 0))) c.felled = true;
    c.members = c.members.filter(e => e.hp > 0 && G.enemies.includes(e));
    if (c.members.length) {
      // left far behind on an endless ground: gone, to stand again ahead
      if (!G.arena && !c.aggro && Math.max(Math.abs(c.x - p.tx), Math.abs(c.y - p.ty)) > TERR.gone) {
        for (const e of c.members) { const i = G.enemies.indexOf(e); if (i >= 0) { G.enemies.splice(i, 1); A.leave(e); } }
        c.members = [];
        c.gone = true;
      }
      continue;
    }
    if (c.gone || c.done) continue;
    c.done = true;
    if (!c.aggro && !c.felled) continue;
    if (!c.aggro) H.campsQuiet = (H.campsQuiet || 0) + 1;
    // 소탕: the whole pack felled
    H.campsCleared = (H.campsCleared || 0) + 1;
    for (let i = 0; i < TERR.coins; i++) G.drops.push({ x: c.x * A.TILE + A.TILE / 2 + (i - 1) * 18, y: c.y * A.TILE + A.TILE - 6, kind: 'coin' });
    const chest = TERR.chest && H.campsCleared % TERR.chest === 0;
    if (chest) G.drops.push({ x: c.x * A.TILE + A.TILE / 2, y: c.y * A.TILE + A.TILE + 10, kind: 'chest' });
    if (chest) A.say(`무리 ${H.campsCleared}개 소탕! 보물 상자가 나왔습니다.`, 'sys');
    else if (H.campsCleared === 1) A.say(`무리를 소탕했습니다! (${TERR.chest}개마다 보물 상자)`);
    note('camp');
  }
  H.camps = H.camps.filter(c => c.members.length);
  const want = Math.round(floor * s);
  let have = campN(G);
  for (let i = 0; i < 3 && have < want && H.camps.length < TERR.max && G.enemies.length < 400; i++) {
    const c = campMake(G);
    if (!c) break;
    have += c.members.length;
  }
}
/** A camp's member this frame (game.js moveEnemies): true while it keeps to its place (idle), false once its pack is roused. */
function campIdle(e) {
  const G = A.G(), c = e.camp, p = G.player;
  if (!c || !G.hunt) return false;
  const hx = c.x, hy = c.y;
  if (c.aggro) {
    // 끈: the hero gone far from the camp — back home, healed
    if (!G.dead && Math.max(Math.abs(p.tx - hx), Math.abs(p.ty - hy)) <= TERR.leash) return false;
    c.aggro = false;
    c.calmAt = G.t;
    for (const m of c.members) { m.provoked = false; m.noticed = false; }
  }
  // 알아챔: the hero (or a companion) within sight of any of the pack, or one of it struck
  const sees = b => b && Math.max(Math.abs(b.tx - e.tx), Math.abs(b.ty - e.ty)) <= TERR.sight;
  if (!G.dead && !(G.buffs.stealth > G.t) && (sees(p) || e.provoked || G.party.some(m => !m.down && sees(m)))) {
    c.aggro = true;
    c.roused = (c.roused || 0) + 1;
    G.campRoused = (G.campRoused || 0) + 1;
    let shown = 0;
    for (const m of c.members) { m.noticed = true; m.provoked = true; if (shown++ < 3) m.alertAt = G.t; }
    return false;
  }
  // 서성임: now and then a step about its place, back toward it when it has strayed
  if (e.moving || e.stun > 0 || G.t < (e.idleT || 0)) return true;
  e.idleT = G.t + TERR.idle[0] + Math.random() * (TERR.idle[1] - TERR.idle[0]);
  const [ox, oy] = e.home || [hx, hy];
  if (Math.abs(e.tx - ox) + Math.abs(e.ty - oy) > TERR.home) {
    for (const [dx, dy] of A.towards(e, ox, oy)) if (A.step(e, dx, dy, e.stepTime * 1.4)) break;
    if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25);
  } else if (Math.random() < 0.5) {
    const [dx, dy] = [[0, 1], [-1, 0], [1, 0], [0, -1]][Math.floor(Math.random() * 4)];
    if (Math.abs(e.tx + dx - ox) + Math.abs(e.ty + dy - oy) <= TERR.home) A.step(e, dx, dy, e.stepTime * 1.4);
  } else if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25);
  return true;
}
/** For the minimap and the bot: the camps standing ([x, y, members, roused]). */
function camps() {
  const G = A.G();
  return G && G.hunt && G.hunt.camps ? G.hunt.camps.filter(c => c.members.length).map(c => [c.x, c.y, c.members.length, c.aggro]) : [];
}
/** On a minimap: each camp a ring (gold standing, red roused) with its size. */
function drawCamps(ctx, X, Y, d) {
  const G = A.G();
  for (const c of (G.hunt && G.hunt.camps) || []) {
    if (!c.members.length) continue;
    const x = X(c.x), y = Y(c.y), r = (2.2 + Math.min(4, c.members.length) * 0.45) * d;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(x, y, r + d, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.aggro ? '#ff4a3a' : '#ffb040';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

/**
 * 끝없는 사냥터의 미니맵 (영역형): the walled grounds have their map at the top right; an open ground none. Here the land round the
 * hero (TERR_MM.r tiles each way): the camps, the crowd, the strong, the objective and the boss, as the walled ground's.
 */
const TERR_MM = { r: 30 };
let radarSeen = new Uint32Array(0), radarStamp = 0; // (radar: the tiles a dot was put on this frame)
function radar(ctx, cv) {
  const G = A.G();
  if (!G.hunt || G.arena || G.war || (window.__dbgHunt && window.__dbgHunt.nomm)) return 0;
  const v = A.mmView('radar');
  const d = cv.width / (A.boxOf(cv).width || cv.width), room = A.mmRoom('right');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (v.mode === 'fold') { G.mmBig = 0; const b = A.mmFoldTab('radar', cv.width - 8 * d - room.pad, 4 * d, true); ctx.restore(); return b; }
  const size = v.mode === 'big' ? Math.max(80 * d, Math.min(190 * d, room.floor - 6 * d - (A.MM_KEY_H + 10) * d)) : 92 * d;
  const r = { x: cv.width - size - 10 * d - room.pad, y: 6 * d, w: size, h: size, d };
  const p = G.player, R = TERR_MM.r, TL = A.TILE, W = (2 * R + 1) * TL;
  // (the land round the hero as a map of its own, (tx - p.tx + R) tiles across: mmFrame's zoom and drag work on it)
  const T = A.mmFrame('radar', r, W, W, W / 2, W / 2);
  const X = tx => T.X((tx - p.tx + R + 0.5) * TL), Y = ty => T.Y((ty - p.ty + R + 0.5) * TL);
  // The back, the crowd, the camps and the strong: kept (game.js mmLayer), painted again at 8 a second or as the hero's tile or
  // the window moves; the objective, the screen's frame and the hero over it every frame.
  const paint = ctx => {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(r.x - 3 * d, r.y - 3 * d, r.w + 6 * d, r.h + 6 * d);
    ctx.strokeStyle = 'rgb(201,162,74)';
    ctx.lineWidth = d;
    ctx.strokeRect(r.x - 2.5 * d, r.y - 2.5 * d, r.w + 5 * d, r.h + 5 * d);
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    // (성능 점검 2026-12-16: 무리의 점은 한 길(path)에 모아 한 번에 칠하고, 같은 칸의 점은 한 번만: 불투명한 한 빛깔의 같은
    //  네모라 그림은 같다. 센 것들은 같은 한 바퀴에서 모아 두었다가 캠프 위에 예전 차례대로)
    let n = 0, strong = null;
    const S = 2 * R + 1, seen = radarSeen.length >= S * S ? radarSeen : (radarSeen = new Uint32Array(S * S));
    if (++radarStamp > 0xfffffff0) { radarSeen.fill(0); radarStamp = 1; }
    const stamp = radarStamp;
    ctx.fillStyle = '#d83a2a';
    ctx.beginPath();
    for (const e of G.enemies) { // (161 at most of those in range: counted after the range test, not every one on the map)
      const dx = e.tx - p.tx, dy = e.ty - p.ty;
      if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
      if (e.kind) { if (e.kind !== 'minion') (strong || (strong = [])).push(e); continue; }
      if (e.camp || e.ally) continue;
      if (n++ > 160) continue;
      const i = (dy + R) * S + dx + R;
      if (seen[i] === stamp) continue;
      seen[i] = stamp;
      ctx.rect(X(e.tx) - d, Y(e.ty) - d, 2 * d, 2 * d);
    }
    ctx.fill();
    drawCamps(ctx, X, Y, d);
    if (strong) for (const e of strong) {
      ctx.fillStyle = e.kind === 'boss' ? '#e060ff' : e.flee || e.kind === 'treasure' ? '#ffe070' : '#ff9a2a';
      ctx.fillRect(X(e.tx) - 2.5 * d, Y(e.ty) - 2.5 * d, 5 * d, 5 * d);
    }
  };
  // (5차 성능: 레이더는 바탕 그림 없이 점뿐이라 그림 한 장에 담아 1/8초마다 다시 그리는 길(mmLayer)이 더 비쌌다 — ×4에서 8초에
  //  155 ms → 바로 그리면 80 ms. 매 프레임 바로 그린다. window.__mmLayerHunt = true 면 그림 한 장 길)
  if (A.mmLayer && window.__mmLayerHunt) {
    A.mmLayer('radar', r.x - 3.5 * d, r.y - 3.5 * d, r.w + 7 * d, r.h + 7 * d, `${p.tx}|${p.ty}|${v.mode}|${T.k}|${T.x0}|${T.y0}|${r.w}|${d}`, paint);
    ctx.lineWidth = d; // (as the frame's stroke left it: the screen's frame below)
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  } else paint(ctx);
  const gs = goalSpot();
  if (gs) {
    // the objective: a gold diamond (held at the edge when it lies past the radar)
    const gx = Math.max(p.tx - R, Math.min(p.tx + R, gs[0])), gy = Math.max(p.ty - R, Math.min(p.ty + R, gs[1])), s = 4.5 * d * (1 + 0.25 * Math.sin(G.t * 6));
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.moveTo(X(gx), Y(gy) - s - d); ctx.lineTo(X(gx) + s + d, Y(gy)); ctx.lineTo(X(gx), Y(gy) + s + d); ctx.lineTo(X(gx) - s - d, Y(gy)); ctx.fill();
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath(); ctx.moveTo(X(gx), Y(gy) - s); ctx.lineTo(X(gx) + s, Y(gy)); ctx.lineTo(X(gx), Y(gy) + s); ctx.lineTo(X(gx) - s, Y(gy)); ctx.fill();
  }
  const vw = A.VW() / TL, vh = A.VH() / TL;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.strokeRect(T.X((R + 0.5 - vw / 2) * TL), T.Y((R + 0.5 - vh / 2) * TL), vw * TL * T.k, vh * TL * T.k);
  ctx.fillStyle = '#fff';
  ctx.fillRect(X(p.tx) - 2 * d, Y(p.ty) - 2 * d, 4 * d, 4 * d);
  ctx.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  A.mmChrome(T, gs ? '◆ 목표 ● 무리' : '● 무리');
  ctx.restore();
  G.mmBig = v.mode === 'big' ? r.x : 0; // (연속 처치는 크게 연 지도의 왼쪽으로: game.js)
  return r.y + size + (A.MM_KEY_H + 7) * d; // (5차 점검: 크게 연 지도 위에 연속 처치와 획득 줄이 겹쳤다. 크게면 그 아래로)
}

// ---------------- 손맛 개편 3: 정예의 강타 (위험)
// (사용자 2026-11-28 "지켜보는 맛도 없고": fit 장비로 최저 체력 75~82%, 잃은 체력 2~5%, 죽음 0 — 맞아도 아프지 않음.) 잡몹은 그대로
// 쓸리고, 챔피언·우두머리가 가까이 오면 가끔 '강타'를 모은다: 그 몸이 붉게 떨고, 맞을 칸이 바닥에 붉게(보이는 칸 = 맞는 칸, game.js
// raidMarks가 그 칸 그대로 판정), 칸 안쪽이 차오르다 꽉 차면 떨어진다. 한 번에 하나, SLAM.every 초 간격. 피해는 영웅 최대 체력의 몫
// (방어 무시) — 사냥터 등급(G.level)이 낮으면 없음(초반은 순하게), 올라갈수록 세게. 질주로 떨어지기 직전(SLAM.perfect 초 안)에 빠지면
// '간파': 잠깐 느려지고, 그 정예가 휘청(기절·받는 피해↑), 마력(필살기)이 차고, 질주가 바로 다시 준비된다.
export const SLAM = {
  every: [4.5, 7.5], near: 5, warn: 0.9, warnMini: 1.05, fromLvl: 4, fullLvl: 14,
  share: [0.15, 0.4], mini: 1.2, spare: 0.55, perfect: 0.5, stun: 1.6, weak: 1.5, weakSec: 3, mp: 0.25,
};
function slamShare(e) {
  const G = A.G(), S = SLAM;
  const k = Math.max(0, Math.min(1, (G.level - S.fromLvl) / (S.fullLvl - S.fromLvl)));
  const dz = (G.danger && G.danger.t) || 0;
  return (S.share[0] + (S.share[1] - S.share[0]) * k) * (e.kind === 'mini' ? S.mini : 1) * (1 + 0.04 * dz);
}
function slamTick() {
  const G = A.G(), H = G.hunt, p = G.player, S = SLAM;
  if (!H || G.dead || G.war || G.stage.raid || G.training || G.level < S.fromLvl) return;
  if (G.t < (H.slamNext || 20) || G.marks.some(m => m.slam && !m.done)) return;
  // (위험이지 죽음이 아님: 체력이 SLAM.spare 밑이면 새 강타를 모으지 않는다 — 한 번 맞으면 30~50%까지 내려가되, 거기서 더 몰아치지 않음)
  if (p.hp < p.maxHp * SLAM.spare) return;
  let by = null, bd = 99;
  for (const e of G.enemies) {
    if ((e.kind !== 'champ' && e.kind !== 'mini') || e.hp <= 0 || e.goal === 'nest' || e.stun > 0 || e.groggyT > G.t) continue;
    const d = Math.max(Math.abs(e.tx - p.tx), Math.abs(e.ty - p.ty));
    if (d <= S.near && d < bd) { bd = d; by = e; }
  }
  if (!by) return;
  H.slamNext = G.t + S.every[0] + Math.random() * (S.every[1] - S.every[0]);
  const T = [], mini = by.kind === 'mini';
  const add = (x, y) => { if (!(x === by.tx && y === by.ty) && !A.walled(x, y) && !T.some(([a, b]) => a === x && b === y)) T.push([x, y]); };
  let shape;
  if (bd <= 1) {
    // 내려찍기: the tiles round it (a leader's two deep)
    shape = 'ring';
    const r = mini ? 2 : 1;
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) add(by.tx + x, by.ty + y);
  } else {
    // 돌진 베기: a row from it through the hero and two past (a leader's three wide)
    shape = 'line';
    const ox = p.tx - by.tx, oy = p.ty - by.ty, dx = Math.sign(ox), dy = Math.sign(oy);
    for (let k = 1; k <= bd + 2; k++) {
      const x = by.tx + Math.round(ox * k / bd), y = by.ty + Math.round(oy * k / bd);
      add(x, y);
      if (mini) { if (dx) add(x, y + 1), add(x, y - 1); if (!dx || dy) add(x + 1, y), add(x - 1, y); }
    }
  }
  if (!T.length) return;
  const warn = mini ? S.warnMini : S.warn;
  const mk = { tiles: T, at: G.t + warn, made: G.t, dmg: p.maxHp * slamShare(by), share: slamShare(by), slam: shape, by };
  mk.onFall = () => {
    if (!(by.hp > 0)) return;
    by.lunge = 0.3;
    by.atkAt = A.G().t; // (모션 맞추기: the 강타 swings as it lands — its wind-up held till now, game.js yunitAnim)
    if (A.audio()) A.audio().play('hit', 'hit', 1, 0.7);
  };
  G.marks.push(mk);
  by.windup = mk.at;
  G.teleN = (G.teleN || 0) + 1;
  if (G.t - (H.slamSaid || -99) > 30) { H.slamSaid = G.t; A.say(`${josa(by.name || '정예', '이')} 강타를 모읍니다. 붉은 칸에서 벗어나세요! (떨어지기 직전 질주: 간파)`, 'warn'); }
  note('slam:' + shape);
}
/** A slam fell: the hero out of it by a 질주 just before (간파), or struck (game.js raidMarks). */
function slamFell(mk, hit) {
  const G = A.G(), p = G.player, S = SLAM, by = mk.by;
  if (by) by.windup = 0;
  if (hit) { G.teleHit = (G.teleHit || 0) + 1; return; }
  const dashed = G.dashFrom && G.dashFrom.t >= mk.at - S.perfect && mk.tiles.some(([x, y]) => x === G.dashFrom.tx && y === G.dashFrom.ty);
  if (!dashed) return;
  // 간파
  G.dodges = (G.dodges || 0) + 1;
  G.slowmo = Math.max(G.slowmo || 0, 0.3);
  G.dashReady = G.t;
  p.mp = Math.min(p.maxMp, p.mp + p.maxMp * S.mp);
  G.castNext = G.t; // (the next of the 시전 대기열 at once)
  A.floatText(p.x, p.y - 70, '간파!', '#7ae0ff', true);
  if (by && by.hp > 0) {
    A.applyStatus(by, 'stun', S.stun);
    by.weak = Math.max(by.weak || 1, S.weak);
    const run = G;
    A.later(S.weakSec, () => { if (A.G() === run && by.weak === S.weak) by.weak = 1; });
    A.floatText(by.x, by.y - by.m.h * by.scale - 20, '휘청!', '#ffe070', true);
  }
  note('slam:perfect');
}

function champs(n = 1, aff = null) {
  const G = A.G();
  const H = G.hunt, k = H.paths.elite && !aff ? 2 : 1;
  let pack = 0, named = '';
  for (let j = 0; j < n * k; j++) {
    const m = A.pickMonster(true), a = aff || affixOf(G);
    // Later in the run (or on 정예 토벌) a pack may carry a second affix of the ground's or the common ones.
    // (위험도, game.js DANGER: from the start, and more often, the higher it is)
    const dz = G.danger && G.danger.t || 0;
    const a2 = !aff && (H.prog >= 0.5 || H.paths.elite || dz >= 2) && Math.random() < 0.35 + 0.08 * dz ? affixOf(G, a) : null;
    pack = ++G.packs;
    for (let i = 0; i < 3; i++) { const e = A.addEnemy(m, 'champ', { name: '정예', scale: 1.15 }, pack); if (e) { affix(e, a); affix(e, a2); named = e.name; } }
  }
  A.say(`${named || '정예'} 무리가 나타났습니다!`, 'warn');
  if (A.audio()) A.audio().play('thud'); // (정예 등장이 무음이었다)
  if (Math.random() < 0.6) A.emote('surprise');
  note('champ');
  return pack;
}

function leader() {
  const G = A.G();
  if (!A.addEnemy(G.mini.m, 'mini', G.mini)) return false;
  for (let i = 0; i < 3; i++) A.addEnemy(A.pickMonster(), 'minion');
  A.say(bossLine(G.mini.name, 'come'), 'warn');
  A.banner(`${G.mini.name} 등장`);
  if (A.audio()) A.audio().play('thud');
  note('mini');
  return true;
}

/** The acts' beats: the intro, the 몰이 파도 every 45 s, the two-way picks, champions and leaders
 *  on the gauge, a 보물 도깨비 or a pack in the gaps, the boss. */
function beats(dt) {
  const G = A.G(), H = G.hunt, t = G.t;
  if (!H.intro && t >= PACE.introAt) {
    H.intro = true;
    A.huntEvent(Math.random() < 0.5 ? 'march' : 'ring');
    note('intro');
  }
  if (H.act === 1 && t >= PACE.act1End && H.mode !== 'rush') {
    H.act = 2;
    note('act2');
    goalStart();
  }
  if (H.rushGoal && t >= H.rushGoal) { H.rushGoal = 0; goalStart(); }
  if (H.act === 2) { goalTick(dt); hazardTick(); strengthTick(); }
  affixTick();
  breakTick();
  waveTick();
  if (H.warnAt === null) {
    // 판 중 사건: the first in the second act, the second half a minute on with the gauge past half.
    if (H.asked === 0 && t >= PACE.choice.first && H.act >= 2) ask(CHOICES[0]);
    else if (H.asked === 1 && t >= H.askedAt + PACE.choice.second && H.prog >= 0.45 && H.wv.state !== 'run') ask(CHOICES[1]);
  }
  if (H.act >= 2) fieldTick();
  if (H.act >= 2) {
    if (H.champsAt.length && H.prog >= H.champsAt[0]) { H.champsAt.shift(); champs((G.danger && G.danger.t || 0) >= 4 ? 2 : 1); } // (위험도 IV부터 한 무리 더)
    if (H.minisAt.length && H.prog >= H.minisAt[0] && G.mini && leader()) H.minisAt.shift();
    else if (H.minisAt.length && H.prog >= H.minisAt[0] && !G.mini) { H.minisAt.shift(); champs(); }
    // 보물 사냥: three treasure goblins, one at once and then every 35 s.
    if (H.paths.treasure && H.treasures < 3 && t >= H.treasureAt && H.warnAt === null) { H.treasures++; H.treasureAt = t + 35; goblin(); }
  }
  // Nothing new for a while (between the drives): a champion pack, a 보물 도깨비, a pack again.
  // (2026-12-11: the kinds come off the run's own shuffled deck — 정예, 보물 도깨비, 저주 제단, 사당, 현상수배, 매복 — and the
  // gap itself is a little longer or shorter each run, so no two runs keep the same rhythm)
  if (t >= PACE.introAt && t - H.lastNew >= (H.gap || PACE.gap) && H.warnAt === null && H.wv.state === 'idle') {
    H.beat++;
    gapEvent(deckDraw(H));
  }
  // The boss is called: at 100%, or at the latest by 3:30 (a weak hero still gets there).
  // (an objective under way holds the boss a while: a strong hero filled the gauge before it could be done, and it failed —
  // GOAL_TUNE.hold seconds at most past the full gauge)
  if (H.prog >= 1 && H.fullAt === undefined) H.fullAt = t;
  const goalOn = H.goal && !H.goal.over && t - H.fullAt < GOAL_TUNE.hold;
  if (H.warnAt === null && H.act >= 2 && ((H.prog >= 1 && !goalOn) || t >= (H.maxBoss || PACE.maxBoss))) {
    H.warnAt = t;
    H.warn = PACE.warn;
    A.banner(`${G.boss.name} 등장`);
    A.say(`토벌도가 가득 찼습니다. ${josa(G.boss.name, '이')} 나타납니다!`, 'warn');
    A.audio() && A.audio().play('boss');
    note('act3');
    if (H.wv.state === 'run') harvest(); // the drive's spoils in before the fight
    H.wv.state = 'done';
    // 정비: a card of three while the boss's air gathers.
    ask(CHOICES[2]);
  }
  if (H.warnAt !== null && t >= H.warnAt + H.warn) callBoss();
}

// ------------------------------------------------------------------ 몰이 파도 (개편 A, P1-2)

const SIDE = { '1,0': '동', '-1,0': '서', '0,1': '남', '0,-1': '북' };

/** The view's half size, in tiles. */
function halfView() {
  // (the game's view at 기본: 화면 확대 only draws it larger, the monsters still come from as far)
  return [Math.ceil((A.VW0 || A.VW)() / A.TILE / 2), Math.ceil((A.VH0 || A.VH)() / A.TILE / 2)];
}

/** Open tiles on a row k tiles past the screen's edge on side d, across the side (or a band of it). */
function edgeRow(d, k, band = 99) {
  const G = A.G(), p = G.player, [w, h] = halfView(), out = [];
  const span = Math.min(band, d[0] ? h + 1 : w + 1);
  for (let j = -span; j <= span; j++) {
    const tx = d[0] ? p.tx + d[0] * (w + k) : p.tx + j, ty = d[0] ? p.ty + j : p.ty + d[1] * (h + k);
    if (A.free(tx, ty) && (!G.arena || reach(tx, ty))) out.push([tx, ty]);
  }
  return out;
}

/** The side a drive comes from: the one with most room (on a bounded map). */
function waveSide() {
  const sides = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  if (!A.G().arena) return sides[0];
  let best = sides[0], n = -1;
  for (const d of sides) { const k = edgeRow(d, 1).length; if (k > n) { n = k; best = d; } }
  return best;
}

function waveTick() {
  const G = A.G(), H = G.hunt, W = H.wv, P = PACE.wave, t = G.t;
  if (H.act >= 3 || H.warnAt !== null || W.state === 'done') return;
  if (W.state === 'idle' && t >= W.next && H.prog < 0.92) {
    W.state = 'warn';
    W.n++;
    W.warnedAt = t;
    W.side = waveSide();
    W.until = t + P.warn;
    W.elite = W.n % 3 === 0;
    // the hero's kills a second over the last ten (before the field thins for the warning)
    const s = G.pace.s, back = s[Math.max(0, s.length - 11)];
    W.rate = back && s.length > 1 ? (s[s.length - 1][1] - back[1]) / Math.max(1, s[s.length - 1][0] - back[0]) : 3;
    const side = SIDE[W.side.join(',')];
    A.banner(`몰이: ${side}쪽${W.elite ? ', 정예' : ''}`);
    A.say(`몰이 파도: ${side}쪽에서 몬스터 무리가 몰려옵니다! 모아서 쓸어 버리세요.`, 'warn');
    const au = A.audio();
    if (au) au.play('skill_nova');
    note('event:wavewarn');
  } else if (W.state === 'warn' && t >= W.until) {
    W.state = 'run';
    W.id = (W.id || 0) + 1;
    W.at = t;
    W.until = t + P.len;
    W.killed = 0;
    W.left = 0;
    W.total = 0;
    W.taken = H.taken || 0;
    const want = Math.round(Math.max(P.min, Math.min(P.max, A.floorCount(clock()) * P.k, W.rate * P.secs)));
    // Rows a beat apart, from just past the screen's edge, on a band of that side: they come as one heap.
    const R = Math.max(2, Math.min(P.rows, Math.ceil(want / Math.max(4, edgeRow(W.side, 1, P.span).length))));
    for (let r = 0; r < R; r++) A.later(r * P.rowEvery, () => { if (A.G() === G && W.state === 'run') waveRow(W, r, Math.ceil(want / R)); });
    W.want = want;
    W.spawnEnd = t + R * P.rowEvery + 0.3;
    if (W.elite) champs(1);
    G.shake = Math.max(G.shake || 0, 0.25);
    note('event:wave');
  } else if (W.state === 'run') {
    if (t - (W.cntT || 0) >= 0.5) {
      W.cntT = t;
      W.left = 0;
      for (const e of G.enemies) if (e.wave === W.id && e.hp > 0) W.left++;
    }
    const spawned = t >= W.spawnEnd;
    if ((spawned && W.total && W.left <= W.total * (1 - P.done)) || t >= W.until) harvest();
  } else if (W.state === 'rest' && t >= W.until) {
    W.state = 'idle';
    W.next = Math.max(W.warnedAt + P.every, t + 8);
  }
}

function waveRow(W, r, n) {
  const G = A.G(), m = A.pickMonster();
  // On the band, a row in and the next behind it; not enough room there (a wall): a row further
  // out, then the whole side; what finds no room there (a walled map) comes in from wherever the field may.
  const P = PACE.wave, sh = shuffle; // (in place, evenly: util.js)
  const spots = [...sh(edgeRow(W.side, 1 + (r & 1), P.span)), ...sh(edgeRow(W.side, 3, P.span)), ...sh(edgeRow(W.side, 2 - (r & 1)))];
  for (let i = 0; i < n && G.enemies.length < 420; i++) {
    const at = spots[i] && A.free(spots[i][0], spots[i][1]) ? spots[i] : null;
    const e = A.addEnemy(i % 5 === 4 ? A.pickMonster() : m, null, null, 0, at);
    if (!e) continue;
    e.wave = W.id;
    e.stepTime *= PACE.wave.step;
    e.hp = e.maxHp = e.maxHp * PACE.wave.hp; // a drive falls in heaps
    W.total++;
  }
}

/** 수확: what the drive left flies to the hero; a clean drive leaves a chest too. */
function harvest() {
  const G = A.G(), H = G.hunt, W = H.wv, t = G.t;
  const ok = W.total > 0 && W.killed >= W.total * PACE.wave.done;
  if (G.pace) (G.pace.waves = G.pace.waves || []).push([Math.round(W.at), Math.round(t - W.at), W.want, W.total, W.killed, Math.round(W.rate || 0)]);
  W.state = 'rest';
  W.until = t + PACE.wave.rest;
  if (H.act === 2 && Math.random() < EV.shrine.chance) shrines(); // 사당 축복: sometimes in the breath after a drive
  G.vacuumAt = t;
  G.vacuumEnd = t + 1.6;
  G.vacuumSaid = false;
  if (ok) {
    W.ok++;
    const clean = (H.taken || 0) - W.taken < 0.15;
    if (clean) W.clean++;
    G.drops.push({ x: G.player.x, y: G.player.y + 14, kind: 'chest' });
    for (let i = 0; i < 4; i++) G.drops.push({ x: G.player.x + (i - 1.5) * 18, y: G.player.y - 12, kind: 'coin' });
    gain(0.04);
    A.banner(clean ? '몰이 완수, 무피해 수확!' : '몰이 완수, 수확!');
    G.shake = Math.max(G.shake || 0, 0.2);
    note('event:harvest');
  } else {
    A.lootFeed(`몰이 파도 ${W.killed}/${W.total}`);
    note('event:harvest0');
  }
}

// ------------------------------------------------------------------ 필드 보스 (P2-4)

function fieldTick() {
  const G = A.G(), H = G.hunt, F = PACE.field, t = G.t;
  // (decided here: G.wasCleared is known only after start())
  if (H.fieldBoss === undefined) H.fieldBoss = !!(G.wasCleared && (Math.random() < F.chance || (window.__dbgHunt && window.__dbgHunt.field)));
  const f = H.fieldBoss;
  if (f === true) {
    if (H.mode !== 'conquer' || H.prog < F.at || H.warnAt !== null || H.wv.state !== 'idle') return;
    const nm = Plus.named(G); // (떠돌이 네임드: 이웃 땅 우두머리나 연의 안 쓰는 유닛, 제 별호로)
    const e = A.addEnemy(nm.m, 'mini', { name: nm.name, scale: nm.scale });
    if (!e) return;
    e.field = true;
    e.namedKey = nm.key;
    e.hp = e.maxHp = bossLifeOld() * F.life;
    e.patT = t + 3;
    H.fieldBoss = e;
    A.banner(`떠돌이: ${nm.name}`);
    A.say(`${bossLine(nm.name, 'come')} 붉은 칸을 피하며 잡으면 레이드주화를 얻습니다.`, 'warn');
    const au = A.audio();
    if (au) au.play('boss');
    note('mini:field');
  } else if (f && f.hp > 0 && G.enemies.includes(f) && t >= f.patT && !(f.stun > 0)) {
    f.patT = t + F.every;
    const pool = BOSS_PATTERNS[G.stage.id] || ['charge', 'ring'];
    const k = pool[Math.floor(Math.random() * pool.length)];
    A.raidPattern(f, k);
    note('pat:field');
  }
}

/** The roaming boss fell: 레이드주화 and a special's chance. */
function fieldDeath(e) {
  const G = A.G(), pr = A.progress(), n = 5 + Math.round(G.level / 2);
  pr.coins = (pr.coins || 0) + n;
  A.say(`떠돌이 ${killTitle(e.name)}, 레이드주화 ${n}개를 받았습니다.`, 'sys');
  A.lootFeed(`레이드주화 ${n}개`);
  if (Math.random() < 0.5) A.rollSpecial(e);
  A.rollMats(e);
  gain(0.08);
  G.vacuumAt = G.t + 0.3;
  G.vacuumEnd = G.t + 1.8;
  G.vacuumSaid = false;
}

// ------------------------------------------------------------------ 보물 도깨비 추격

/** A 보물 도깨비: runs from the hero, scattering coins as it is struck, gone in 15 s unless struck. */
function goblin() {
  const G = A.G(), p = G.player;
  let spot = null;
  for (let i = 0; i < 30 && !spot; i++) {
    const a = Math.random() * Math.PI * 2, tx = p.tx + Math.round(Math.cos(a) * 4), ty = p.ty + Math.round(Math.sin(a) * 3);
    if (A.free(tx, ty) && (!G.arena || reach(tx, ty))) spot = [tx, ty];
  }
  const e = A.addEnemy(Plus.goblinMon() || A.pickMonster(true), 'treasure', { name: '보물 도깨비', scale: 1.1 }, 0, spot); // (보물 지도: 연의 도깨비)
  if (!e) return;
  Plus.markGoblin(e);
  e.flee = G.t + 15;
  e.fleeMax = G.t + 24;
  e.hp = e.maxHp = e.maxHp * 0.6;
  e.stepTime = Math.min(e.stepTime, 0.3);
  e.coinAt = 0.85;
  A.say('보물 도깨비가 나타났습니다! 때릴수록 엽전을 흘립니다. 달아나기 전에 잡으세요.', 'warn');
  A.banner('보물 도깨비 출현');
  note('event:treasure');
}

/** The goblin struck: coins on the ground behind it, and a little longer before it gets away. */
function goblinHurt(e) {
  const G = A.G();
  while (e.coinAt > 0.1 && e.hp < e.maxHp * e.coinAt) {
    e.coinAt -= 0.15;
    G.drops.push({ x: e.x + (Math.random() - 0.5) * 20, y: e.y + 8, kind: 'coin' });
    e.flee = Math.min(e.fleeMax, e.flee + 1.5);
  }
}

// ------------------------------------------------------------------ 판 중 사건 (개편 A, P1-3 → 2차 피드백)
// The in-run two-way picks (a strip over the chat) read as noise: they are no longer asked. Each
// one now simply happens, chosen for the player — 정예 토벌 or 보물 사냥 by turns, 회복 항아리 when
// the hero is hurt (else 속공), and the 정비 card before the boss — announced as an event.

/** An event of the run in place of the old pick: its option taken at once, nothing on screen to answer. */
function ask(c) {
  const G = A.G(), H = G.hunt;
  H.asked++;
  H.askedAt = G.t;
  note('cross:ask');
  takePath(c.auto(G), true);
}
window.__huntPick = () => {}; // (the strip is gone; old test scripts may still call it)

/** A pick of three before a big moment (the 갈림길, the boss): it stops even with few cards. */
function tune() {
  const G = A.G();
  G.tuneCard = true;
  G.pendingLevels++;
  if (!G.choosing) A.nextChoice();
}

// ------------------------------------------------------------------ the boss

/** The hero's blow on one target a second, from what fell on champions and leaders. */
function dpsEstimate() {
  const H = A.G().hunt;
  return H.bigTime >= 4 ? H.bigDmg / H.bigTime : 0;
}

function callBoss() {
  const G = A.G(), H = G.hunt, t = G.t;
  const bo = A.addEnemy(G.boss.m, 'boss', G.boss);
  if (!bo) {
    if (t > H.warnAt + 30) { G.bossDue = false; G.bossT = t; A.clearStage(); }
    return;
  }
  G.bossDue = false;
  G.bossT = t;
  H.act = 3;
  // Its life: as before (grows with the hero's level and 승급), then matched to how hard this hero
  // strikes one foe, so the fight is about forty to seventy seconds for the weak and the strong.
  const grow = 1 + 0.04 * Math.max(0, G.player.lvl - 15) + 0.1 * A.promoOf(G.cls.id);
  const old = bo.maxHp * grow, dps = dpsEstimate(), B = PACE.boss;
  // (the fight's own crowd takes some of the blows: a little less than the 40 s the measure asks)
  // (사냥터 권장 전투력, game.js HUNT_REC: the life for the blow the hero would strike at its 권장 — under it the fight is longer, not matched away)
  const want = dps ? dps / ((G.under && G.under.dealt) || 1) * B.life : old;
  bo.hp = bo.maxHp = Math.max(old * B.lo, Math.min(old * B.hi, want));
  bo.guardT = t + 2;
  bo.capPerSec = B.cap;
  bo.gro = 0;
  bo.groNeed = 1;
  G.raidT = 3;
  G.waveT = t + PACE.boss.every;
  H.bossE = bo;
  // 광폭 도전: it comes in its rage (its blows ×1.3, its patterns quicker); the spoils ×1.3.
  if (H.paths.rage) {
    G.enraged = true;
    bo.dmg *= 1.3;
    A.banner(`광폭 도전: ${G.boss.name} 광폭화!`);
  }
  H.boss = { old: Math.round(old), dps: Math.round(dps), hp: Math.round(bo.maxHp), k: H.k, str: Math.round(H.str * 100) / 100 };
  G.pace.boss = H.boss;
  note('boss');
  const au = A.audio();
  if (au) au.bgm('boss');
  // (연출 점검 2차: 보스 등장이 작은 띠 하나였다. 흔들림을 줄인 자리를 큰 알림과 소리로)
  A.herald(G.boss.name, '붉은 칸을 피하라', 'purple', { pri: 7, snd: 'boss', shake: 0.3, ms: 2400 });
  A.say(`${bossLine(G.boss.name, 'come')} 붉은 칸을 피하세요.`, 'warn');
  A.emote(Math.random() < 0.5 ? 'ready' : 'popcorn');
}

function pickPattern() {
  const G = A.G(), pool = BOSS_PATTERNS[G.stage.id] || ['charge', 'ring'];
  const list = pool.length > 1 ? pool.filter(k => k !== G.lastPattern) : pool;
  // From the second phase a common blow joins in now and then.
  if (G.phase >= 1 && Math.random() < 0.3) list.push(['cross', 'ring', 'meteor'][G.phase - 1] || 'rain');
  // (위험도 III부터: from its first phase, and more often, one of the common blows besides its own two)
  const dz = G.danger && G.danger.t || 0;
  if (dz >= 3 && Math.random() < 0.15 + 0.05 * dz) list.push(['cross', 'ring', 'meteor', 'plus', 'rain'][Math.floor(Math.random() * 5)]);
  return G.lastPattern = list[Math.floor(Math.random() * list.length)];
}

function bossFight(dt) {
  const G = A.G(), H = G.hunt, t = G.t, B = PACE.boss;
  const since = t - G.bossT, b = G.enemies.find(e => e.kind === 'boss');
  if (!b) {
    if (!G.cleared) A.clearStage();
    return;
  }
  // (사냥터 점검 2026-12-14, 사용자 "권장보다 한참 낮은 전투력인데 너무 손쉽게 깨": 살아만 있으면 150초에 보스가 저절로 죽고
  //  75초부터 스스로 닳았다. 권장의 90% 아래에서는 둘 다 없고, 광폭 뒤 15초마다 보스가 25%씩 더 세진다(못 잡으면 진다))
  const weak = G.under && G.under.r < 0.9;
  if (weak && G.enraged && since > (G.furyT || 0)) {
    G.furyT = since + 15;
    b.dmg *= 1.25;
    G.furyN = (G.furyN || 0) + 1;
    A.herald(`${G.boss.name}의 ${bossWord(G.boss.name, 3)} ${G.furyN}단`, '오래 끌수록 강해짐', 'purple', { pri: 4, snd: 'boss', shake: 0.15 });
  }
  if ((!weak && since > B.killAt) || !(b.hp > -Infinity)) {
    b.hp = 0;
    A.killEnemy(b);
    return;
  }
  // From 1:15 it wears down by itself (0.6% a second), never the most of its life.
  if (!weak && since > B.decayAt) {
    b.hp -= b.maxHp * B.decay * dt;
    if (b.hp <= 0) { A.killEnemy(b); return; }
  }
  if (!G.enraged && since > B.enrageAt) {
    G.enraged = true;
    b.dmg *= 1.3;
    A.herald(`${G.boss.name} ${bossWord(G.boss.name, 2)}`, `${bossLine(G.boss.name, 'rage')} (피해 증가)`, 'purple', { pri: 4, snd: 'boss', shake: 0.25 });
    A.emote('rage');
    note('phase:enrage');
  }
  const phase = b.hp < b.maxHp * 0.4 ? 2 : b.hp < b.maxHp * 0.7 ? 1 : 0;
  if (phase > G.phase) {
    G.phase = phase;
    b.guardT = t + 2;
    A.herald(`${G.boss.name} ${bossWord(G.boss.name, phase >= 2 ? 1 : 0)}`, bossLine(G.boss.name, phase >= 2 ? 'p2' : 'p1'), 'purple', { pri: 4, snd: 'boss', shake: 0.3 });
    A.bossRoar(b, phase); // (2026-12-04 보스 움직임: 포효)
    A.raidWave(b, 6 + 2 * phase);
    G.raidT = Math.max(G.raidT, 2.5);
    note('phase' + phase);
  }
  // 위기 (체력 4분의 1 아래): 갈래의 한 줄을 띠로 (한 번)
  if (!G.criSaid && b.hp < b.maxHp * 0.25) { G.criSaid = true; A.banner(bossLine(G.boss.name, 'cri')); }
  const groggy = b.groggyT > t;
  if (groggy) return; // 그로기: no blows, no calls
  if (A.bossMove(b, dt)) return; // 보스 움직임 (game.js bossMove): 도약·돌진·순간이동, 허점
  if (t >= G.waveT) {
    // A few of the crowd called about the boss every 8 s, more as it grows fierce (not past the floor
    // and half a hundred: the field stays full, not swollen).
    G.waveT = t + B.every;
    if (G.enemies.length < (H.floor || 60) + 50) {
      A.raidWave(b, B.call[0] + Math.floor(Math.random() * (B.call[1] - B.call[0] + 1)) + 2 * G.phase);
      note('pat:summon');
    }
  }
  G.raidT -= dt;
  if (G.raidT <= 0 && !(t < (G.seqTill || 0))) {
    G.raidT = [4.5, 3.8, 3.2][G.phase] * (G.enraged ? 0.7 : 1) * (1 - 0.03 * (G.danger && G.danger.t || 0)); // (위험도: blows quicker)
    const k = pickPattern();
    A.raidPattern(b, k);
    note('pat:' + k);
  }
}

/** A blow landed (after the boss's cap): the boss's 그로기 fills; the single-target measure. */
function hurt(e, dmg) {
  const G = A.G(), H = G.hunt;
  if (!H || !(dmg > 0)) return;
  if (e.kind === 'treasure' && e.coinAt) goblinHurt(e);
  if (e.kind === 'boss' && e.gro !== undefined && !(e.groggyT > G.t)) {
    const heavy = G.castCd >= 2.5 || G.heavyHit;
    e.gro += dmg / (e.maxHp * PACE.groggy.fill) * (heavy ? 2 : 1) / e.groNeed;
    if (e.gro >= 1) groggy(e);
  } else if (e.kind === 'champ' || e.kind === 'mini') {
    H.bigDmg += dmg;
    if (!G.allyHitting) H.ownDmg = (H.ownDmg || 0) + dmg; // the hero's own (힘지수): not its 동료's
  }
}

/** 그로기: three seconds stunned, taking half again as much; it calls no one meanwhile. */
function groggy(e, sec = PACE.groggy.stun) {
  const G = A.G();
  e.gro = 0;
  e.groNeed *= 1.25;
  e.groggyT = G.t + sec;
  e.stun = Math.max(e.stun || 0, sec);
  G.slowmo = Math.max(G.slowmo || 0, 0.25);
  G.shake = Math.max(G.shake, 0.35);
  A.herald(`${G.boss.name} 그로기`, `${Math.round(sec)}초`, 'gold', { pri: 6, snd: 'thud', ms: 1800 });
  if (G.hunt) G.hunt.groggyN = (G.hunt.groggyN || 0) + 1; // (업적: 보스 그로기)
  if (A.hitStop) A.hitStop(0.1, 'groggy');
  A.floatText(e.x, e.y - e.m.h * e.scale - 20, '그로기!', '#ffd84a', true);
  note('groggy');
}

/** The damage a struck foe takes on top (그로기). */
function takeK(e) {
  const t = A.G().t;
  return (e.groggyT > t ? PACE.groggy.take : 1) * (e.ward > t ? 0.5 : 1) * mightK();
}

/** Each frame: the time near champions and leaders counted, for the boss's measure. */
function tick(dt) {
  sample();
  const G = A.G(), H = G.hunt;
  if (H) { momentumTick(); release(); unstick(); eventsTick(dt); comboTick(); Plus.tick(); More.tick(dt); }
  if (!H || H.act >= 3 || !dt) return;
  const p = G.player;
  let n = 0;
  for (const e of G.enemies) if ((e.kind === 'champ' || e.kind === 'mini') && Math.abs(e.tx - p.tx) + Math.abs(e.ty - p.ty) <= 5) n++;
  if (n) H.bigTime += dt * Math.pow(n, 0.8); // (a crowd-striker hits the whole pack at once)
}

/** A monster fell: the gauge. */
function kill(e) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  Plus.kill(e); // (희귀 출현, 성탄, 보물 도깨비의 지도 조각, 네임드)
  More.kill(e); // (현상범, 비경의 주인, 난입한 고수, 땅의 사건)
  momentumKill(e);
  if (e.affix) affixDeath(e);
  if (e.wave && H.wv.id === e.wave) H.wv.killed++;
  if (e.field) fieldDeath(e);
  if (e.bountyT) bountyDeath(e);
  if (e.kind === 'champ' || e.kind === 'mini') charmDrop(e);
  if (e.camp) G.campKills = (G.campKills || 0) + 1;
  const g = H.goal;
  if (g && !g.over && g.kind === 'destroy' && e.goal === 'nest') goalStep(`${g.label.split(' ')[0]} 하나를 부쉈습니다!`);
  if (g && !g.over && g.kind === 'elite' && e.goal === 'elite') goalStep(`${josa(e.name, '을')} 쓰러뜨렸습니다!`);
  if (g && !g.over && g.kind === 'streak' && g.ring && !e.goal && !e.kind) {
    // (judged where it stood: the ring drawn round the spot)
    const S = GOAL_TUNE.streak, R = g.ring, [cx, cy] = ringAt(R.at);
    if (hypot(e.x - cx, e.y - cy) <= S.r * A.TILE) {
      R.c = G.t - R.lastT <= S.gap * (1 + terrShare(G)) ? R.c + 1 : 1; // (영역형: a thinner field, a longer breath between)
      R.lastT = G.t;
      if (R.c >= R.need) {
        A.floatText(cx, cy - 60, `${R.need}연쇄!`, '#ffd84a', true);
        if (g.step + 1 < g.n) streakRing(g, spotNear(5, 8));
        else g.ring = null;
        goalStep();
      }
    }
  }
  if (g && !g.over && g.kind === 'purify' && g.items[0] && !e.goal) {
    const it = g.items[0], [cx, cy] = ringAt(it.at);
    if (hypot(e.x - cx, e.y - cy) <= GOAL_TUNE.cap.r * A.TILE && (it.kc || 0) < GOAL_TUNE.cap.killMax) {
      it.kc = (it.kc || 0) + GOAL_TUNE.cap.kill; // (at most killMax of a spot from kills: the rest is standing in it)
      it.fill = Math.min(0.999, it.fill + GOAL_TUNE.cap.kill);
    }
  }
  // During the boss: each of the crowd felled fills its 그로기 a little (개편 A, P0-1).
  const b = H.bossE;
  if (H.act >= 3 && b && b !== e && b.hp > 0 && b.gro !== undefined && !(b.groggyT > G.t) && e.kind !== 'boss') {
    b.gro += PACE.boss.gro * (e.kind ? 3 : 1) / b.groNeed;
    if (b.gro >= 1) groggy(b);
  }
  if (!e.kind || e.kind === 'minion') {
    const sec = Math.floor(G.t);
    if (H.killSec !== sec) { H.killSec = sec; H.killGot = 0; }
    const k = Math.min(PACE.killK * rewardK(), PACE.killCap - H.killGot); // (영역형: fewer, each worth more)
    if (k > 0) { H.killGot += k; gain(k); }
  } else if (e.kind === 'champ') gain(PACE.champ);
  else if (e.kind === 'mini') gain(PACE.mini);
  else if (e.kind === 'treasure') gain(PACE.treasure);
  // 정예 토벌: the champions' spoils half again.
  if (H.paths.elite && e.kind === 'champ' && Math.random() < 0.5) A.rollMats(e);
}

/** The conquest: the 갈림길's own spoils. */
function cleared() {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  G.slowmo = Math.max(G.slowmo || 0, 0.8);
  G.marks = [];
  if (H.paths.treasure) G.gold = Math.round(G.gold * 1.6);
  if (H.paths.rage) G.gold = Math.round(G.gold * 1.3);
  if (H.paths.elite) { const b = { x: G.player.x, y: G.player.y + 20, kind: 'boss' }; A.dropGear(b, 30); }
  Plus.cleared(); // (연전: 전 +10%씩)
  More.cleared(); // (비경의 문)
}

// ------------------------------------------------------------------ cards

/** A pick that stops the hunt (without 자동 선택): a new spell, a 계승, a 숙련, a 정비 pick. */
function stops(picks) {
  const G = A.G();
  if (!G.hunt) return true;
  // (a new spell only while the build is still being chosen: the first three; and no more than
  // six stops a run, one kept for the 정비 — 개편 A, P1-4)
  // (the 정비 is held a place until it is dealt or the boss is up: it stops without asking here)
  const H = G.hunt, keep = H.paths.tune || H.act >= 3 ? 0 : 1, manual = G.pace ? G.pace.manual : 0;
  // (2026-12-11) a card that wakes a 합격기 or brings a spell to its 각성's 단: shown, with a little room of its own past the cap
  if (manual < PACE.stopMax + 2 && picks.some(o => comboCompletes(o) || awakenStep(o))) return true;
  if (manual >= PACE.stopMax - keep) return false;
  // a passive's first pick, for the first three passives (more would spend the stops before the build's big moments)
  const owned = Object.values(G.passives).filter(v => v > 0).length;
  return picks.some(o => (o.type === 'skill' && (o.from || o.mastered || (o.lv === 1 && G.skills.length < 3)))
    || (o.type === 'passive' && o.lv === 1 && owned < 3));
}

/** Past Lv 20 a card weighs two steps: the extra one, if the spell or skill may take it. */
function cardBonus(o) {
  const G = A.G();
  if (!G.hunt || G.player.lvl <= 20) return 0;
  if (o.type === 'skill' && o.lv > 1 && !o.from) {
    const s = G.skills.find(x => x.id === o.id);
    if (s && s.lv < A.levelCap(o.id)) { s.lv++; G.hunt.bonusLv++; return 1; }
  } else if (o.type === 'passive' && G.passives[o.id] < A.MAX_PASSIVE_LEVEL) {
    G.passives[o.id]++;
    if (o.id === 'life') { G.player.maxHp += 20; G.player.hp += 20; }
    G.hunt.bonusLv++;
    return 1;
  }
  return 0;
}

// ------------------------------------------------------------------ 수련장 → 첫 카드 (개편 A, P1-10)

/** A spell tried in the 수련장: the class's last three tried are its preset (kept with the progress). */
function trainTried(cls, id) {
  const pr = A.progress();
  pr.trainPreset = pr.trainPreset || {};
  pr.trainPreset[cls] = [id, ...(pr.trainPreset[cls] || []).filter(x => x !== id)].slice(0, 3);
  if (A.saveProgress) A.saveProgress();
}

/** The first card of a 정복/소탕 on a ground conquered before: the preset's spells this first card may
 *  hold (ok: a first-tier attack or a 숙련 one), the rest of the deal after; null when none fit. */
function firstPicks(cls, ok, rest) {
  const G = A.G(), H = G && G.hunt;
  if (!H || H.mode === 'rush' || !G.wasCleared) return null;
  const pre = ((A.progress().trainPreset || {})[cls] || []).filter(ok);
  if (!pre.length) return null;
  note('cross:preset');
  const cards = pre.map(id => ({ type: 'skill', id, lv: 1, preset: true }));
  for (const o of rest) if (cards.length < 3 && !cards.some(c => c.id === o.id)) cards.push(o);
  return cards;
}

// ------------------------------------------------------------------ the picks' effects

function takePath(k, event = false) {
  const G = A.G(), H = G.hunt;
  H.path = k;
  H.paths[k] = true;
  note('cross:' + k);
  if (k !== 'tune') {
    A.say(`${event ? '' : '선택: '}${PATHS[k].name}: ${PATHS[k].desc}`, 'sys');
    A.banner(PATHS[k].name);
  }
  if (k === 'elite') champs(1);
  if (k === 'treasure') H.treasureAt = G.t + 1;
  if (k === 'jar') {
    const p = G.player;
    p.hp = p.maxHp;
    for (let i = 0; i < 3; i++) G.drops.push({ x: p.x + (i - 1) * 40, y: p.y + 30, kind: 'heal' });
  }
  if (k === 'tune') tune();
  if (k === 'swift') H.k *= 0.85;
  if (k === 'pact') pactTake();
  if (k === 'swift') for (const e of G.enemies) e.stepTime *= 0.87;
}

/** A monster's step on the 속공 path. */
/** A pact not yet on, turned on for the run (위험 감수, 저주 제단); its id, or null when every one is on already. */
function pactTake() {
  const G = A.G();
  const off = Object.keys(A.PACTS).filter(id => !A.pactOn(id));
  const id = off[Math.floor(Math.random() * off.length)];
  if (id) { G.pacts = { ...(G.pacts || {}), [id]: true }; A.say(`규약 ${A.PACTS[id].name}: ${A.PACTS[id].desc}`, 'warn'); }
  return id || null;
}

function stepK() {
  const H = A.G().hunt;
  return H && H.paths.swift ? 0.87 : 1;
}

// ------------------------------------------------------------------ the screen

function clockText() {
  const G = A.G(), H = G.hunt;
  if (!H) return null;
  if (G.endless && H.vault) return Plus.clock(G); // (보물 방)
  if (G.endless) return G.endEnd ? `소탕: 남은 시간 ${Math.max(0, Math.ceil(G.endEnd - G.t))}초` : '계속 사냥';
  if (G.bossT !== undefined) return G.cleared ? '' : `${G.boss.name}${G.enraged ? ' (광폭화)' : ''}`;
  return `토벌도 ${Math.floor(H.prog * 100)}%, ${['', '돌입', '목표', '보스'][H.act]}`;
}

/** Where the gauge stands: under the map's name, or under the leader's bar while it shows. */
let bossBarEl = null; // (#bossbar, found once: the DOM may not be there when this module loads)
function hudTop(cv) {
  if (!bossBarEl || !bossBarEl.isConnected) bossBarEl = document.querySelector('#bossbar');
  const bb = bossBarEl;
  return (bb && !bb.hidden && !document.body.classList.contains('bosstop') ? 82 : 46) * (cv.width / 860); // (in a hunt the bar stands at the very top, game.js bosstop)
}

let dashEl = null; // (#dash-btn, found once)
/** Does the hero stand in a 강타's (or a mob's) red, still to fall? */
function onSlam(G) {
  const p = G.player;
  for (const m of G.marks) {
    if (!(m.slam || m.mob) || m.done) continue;
    for (const q of m.tiles) if (q[0] === p.tx && q[1] === p.ty) return true;
  }
  return false;
}
/** A full-screen glow from the rim (r0: the clear middle's radius as a share of the height), made once per screen size and
 *  colour at full strength, its strength put on with globalAlpha (a gradient per frame before). */
const rimCache = new Map();
function rimGlow(ctx, cv, r0, rgb0, rgb, a) {
  const key = rgb0 + rgb + r0, w = cv.width, h = cv.height;
  let e = rimCache.get(key);
  if (!e || e.w !== w || e.h !== h) {
    const gr = ctx.createRadialGradient(w / 2, h / 2, h * r0, w / 2, h / 2, hypot(w, h) / 2);
    gr.addColorStop(0, `rgba(${rgb0},0)`);
    gr.addColorStop(1, `rgba(${rgb},1)`);
    rimCache.set(key, (e = { w, h, gr }));
  }
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * a;
  ctx.fillStyle = e.gr;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = a0;
}
/** (연출 전수 점검 2026-12-13) 띠(#banner)가 위의 그림 줄들 — 토벌도 막대와 '다음:', 목표 줄, 몰이 파도 줄, 보스 그로기 막대 — 위에 겹쳐
 *  글자끼리 덮였다(우두머리 막대가 뜨면 그 줄들이 화면 22% 아래로 내려옴). 그 줄들의 아래 끝을 CSS --hudb로 알려 띠가 그 밑에 뜨게 한다.
 *  (값이 바뀔 때만 쓰고, 캔버스의 화면 배율은 0.5초에 한 번만 읽는다) */
function bannerClear(cv) {
  const G = A.G(), H = G && G.hunt, s = cv.width / 860;
  let b = 0;
  if (H && !G.endless) {
    const top = hudTop(cv);
    if (G.bossT === undefined) {
      b = top + 21 * s;
      if (H.goal) b = Math.max(b, top + 32 * s);
      if (H.wv && (H.wv.state === 'warn' || H.wv.state === 'run')) b = Math.max(b, top + 44 * s);
    } else b = 52 * s; // (the boss bar at the top with its 그로기 gauge in it, 2026-12-14)
  }
  const t = performance.now();
  if (!bannerClear.k || t - bannerClear.t > 500) { bannerClear.t = t; bannerClear.k = (cv.clientWidth || cv.width) / cv.width; }
  const v = Math.round(b * bannerClear.k + 2) + 'px';
  if (v !== bannerClear.v) { bannerClear.v = v; document.body.style.setProperty('--hudb', v); document.body.classList.toggle('hunthud', b > 0); }
}
/** The boss's 그로기 for the boss bar's gauge (game.js syncUlt #bb-gro): its share, its state, its words. */
function groHud(b) {
  const G = A.G(), down = b.groggyT > G.t;
  return { k: down ? (b.groggyT - G.t) / PACE.groggy.stun : Math.min(1, b.gro), state: down ? 'down' : 'up', text: down ? '그로기!' : `그로기 ${Math.floor(Math.min(1, b.gro) * 100)}%` };
}
/** The gauge across the top, and the boss's warning on the screen's edge. */
function hud(ctx, cv) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  const s = cv.width / 860;
  if (G.endless) return;
  if (G.bossT === undefined) {
    const w = 200 * s, h = 6 * s, x = (cv.width - w) / 2, y = hudTop(cv);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - s, y - s, w + 2 * s, h + 2 * s);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#a03018');
    g.addColorStop(1, H.prog >= 1 ? '#ffd84a' : '#e86a2a');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * H.prog, h);
    ctx.fillStyle = 'rgba(255,240,200,0.7)';
    for (const k of H.ticks || PACE.minisAt.concat(PACE.champsAt)) ctx.fillRect(x + w * k, y, Math.max(1, s), h);
    ctx.font = `${Math.round(10 * s)}px G9`;
    ctx.textAlign = 'center';
    // (UI 점검 2026-11-28: the line above already says 토벌도 N% — under the bar, what comes next and at what share instead)
    const nc = H.champsAt[0], nm = G.mini ? H.minisAt[0] : undefined;
    const nx = nc !== undefined && (nm === undefined || nc <= nm) ? ['정예', nc] : nm !== undefined ? ['우두머리', nm] : ['보스', 1];
    // (2026-12-18 점검: 정예·우두머리는 2막(0:50)부터라 1막에 토벌도가 문턱을 넘으면 「토벌도 13%」 밑에 「다음: 정예 9%」가 남았다 → 「곧」)
    A.outline(`다음: ${nx[0]} ${nx[1] <= H.prog && nx[0] !== '보스' ? '곧' : Math.round(nx[1] * 100) + '%'}`, cv.width / 2, y + h + 11 * s, '#f0e0c0');
  } else {
    // The boss's 그로기: now the boss bar's own gauge (groHud, game.js #bb-gro), not a canvas bar under it.
    const b = null;
    if (b && b.gro !== undefined) {
      const w = 160 * s, h = 4 * s, x = (cv.width - w) / 2, y = 90 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - s, y - s, w + 2 * s, h + 2 * s);
      ctx.fillStyle = b.groggyT > G.t ? '#ffffff' : '#ffd84a';
      ctx.fillRect(x, y, w * (b.groggyT > G.t ? (b.groggyT - G.t) / PACE.groggy.stun : Math.min(1, b.gro)), h);
      ctx.font = `${Math.round(9 * s)}px G9`;
      ctx.textAlign = 'center';
      A.outline(b.groggyT > G.t ? '그로기!' : '그로기', cv.width / 2, y + h + 10 * s, '#ffe9a0');
    }
  }
  if (H.warnAt !== null && G.t < H.warnAt + PACE.warn + 0.3) {
    rimGlow(ctx, cv, 0.3, '160,0,0', '220,20,10', 0.3 + 0.25 * Math.sin(G.t * 16));
  }
}

// ------------------------------------------------------------------ 손맛 (P2)
//
// 기세: the kill streak (G.combo) in four steps (10/40/100/200); a broken streak loses one step
// every three seconds, not all. 1 걸음 +8%, 2 기술 재사용 -8%, 3 처치마다 마력 +0.4, 4 폭주 6초
// (피해 +25%, 경험치·토벌도 ×1.5). 처형: a champion or leader under 15% falls at once to the 질주,
// a 필살기 or a chain's blow (and to a heavy blow), in slow motion. 질주: Shift or the button, three
// tiles, a quarter second untouchable, striking what it passes; sooner after a kill; it cancels a
// cast's stance and readies the plain swing. 일망타진: a chain started on twenty or more strikes
// harder. 속성 반응 between a status and a spell's element. 스타일 등급 at the end.

const MOMENTUM_AT = [10, 40, 100, 200], FRENZY_GAP = 35;
const MOMENTUM_NAME = ['', '기세 1단', '기세 2단', '기세 3단', '폭주'];
const EXEC_AT = 0.15;
const DASH = { tiles: 3, inv: 0.25, cd: 2.2, quick: 0.9, cancel: 0.3, dmg: 0.6 }; // (B: 질주 손맛 — cd 3 → 2.2, after a kill 1.2 → 0.9)

function mo() {
  const G = A.G();
  return G.momentum || (G.momentum = { tier: 0, best: 0, frenzy: 0, dropAt: 0, execs: 0, sweeps: 0, reactions: 0, multi: [] });
}

/** 기세 1단부터: 떨어진 것을 반 칸 더 멀리서 줍는다 (2026-12-18: 이동 +8%였던 것, 걸음은 장비만). */
function reachAdd() {
  const G = A.G();
  if (!G.hunt) return 0;
  return mo().tier >= 1 ? 0.5 : 0;
}

function cdK() {
  const G = A.G();
  if (!G.hunt) return 1;
  return mo().tier >= 2 ? 1 / 0.92 : 1;
}

/** On each kill: the streak's step, 폭주, the multi-kill call. */
function momentumKill() {
  const G = A.G(), m = mo(), c = G.combo;
  let want = 0;
  for (let i = 0; i < MOMENTUM_AT.length; i++) if (c.n >= MOMENTUM_AT[i]) want = i + 1;
  // 폭주 again only after another 250 of the same streak, and (게임성 점검 2026-11-28) no sooner than FRENZY_GAP seconds
  // after the last: on the deep grounds the streak never breaks and 폭주 came every 12~20 s, 8~14 banners a run over
  // everything else (the boss's own calls among them) — a mark that stood for nothing.
  if (want === 4 && (c.n < (m.nextFrenzy || 0) || G.t < (m.frenzyAgain || 0))) want = 3;
  // (연출 점검) Not after the conquest: sweepField's kills used to set off 폭주 over the 정복 banner.
  if (want === 4 && G.cleared) want = 3;
  if (want > m.tier) {
    m.tier = want;
    m.best = Math.max(m.best, want);
    m.dropAt = G.t;
    if (want === 4) {
      m.frenzy = G.t + 6;
      m.nextFrenzy = c.n + 250;
      m.frenzyAgain = G.t + FRENZY_GAP;
      G.shake = Math.max(G.shake, 0.25);
      A.banner('폭주! 피해 +25%, 경험치와 토벌도 ×1.5');
      G.flash = G.t;
      note('elite:frenzy');
    } else A.floatText(G.player.x, G.player.y - 70, MOMENTUM_NAME[want], '#ffd84a', true);
  }
  if (m.tier >= 3 && G.player.mp < G.player.maxMp) G.player.mp = Math.min(G.player.maxMp, G.player.mp + 0.4);
  // 오연살 · 십연살 · 이십연살: kills within 0.4 s.
  m.multi.push(G.t);
  while (m.multi.length && G.t - m.multi[0] > 0.4) m.multi.shift();
  // (2026-12-18 점검: 꼭 5·10·20마리일 때 불러, 떼 속에서 0.4초 창이 4와 5를 오가면 같은 「오연살!」이 0.1초 사이로 서넛 겹쳐 떴다.
  // 이제 한 번 부른 단은 창이 비거나 1.5초가 지나기 전엔 다시 부르지 않고, 더 높은 단만)
  const n = m.multi.length, tier = n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0;
  if (n <= 1 || G.t - (m.multiAt ?? -9) > 1.5) m.multiTier = 0;
  if (tier > (m.multiTier || 0)) {
    // (한 틈에 오른 단: 앞의 낮은 단 글자를 걷고 그 자리에 높은 단 하나)
    if (m.multiTier && G.t - m.multiAt < 0.3) { const i = G.texts.findIndex(t => t.box && /연살!$/.test(t.text) && t.t < 0.35); if (i >= 0) G.texts.splice(i, 1); }
    m.multiTier = tier;
    m.multiAt = G.t;
    A.floatText(G.player.x, G.player.y - 86, ['', '오연살!', '십연살!', '이십연살!'][tier], tier >= 3 ? '#ff7a3a' : '#ffe070', true);
  }
}

function momentumTick() {
  const G = A.G(), m = mo();
  if (m.frenzy && G.t >= m.frenzy) { m.frenzy = 0; m.tier = Math.min(m.tier, 3); m.dropAt = G.t; }
  if (m.tier > 0 && !(m.frenzy > G.t) && G.t - G.combo.t > 3 && G.t - m.dropAt > 3) { m.tier--; m.dropAt = G.t; }
}

/** A champion or leader low enough to be finished. */
function executable(e) {
  return (e.kind === 'champ' || e.kind === 'mini') && e.hp > 0 && e.hp < e.maxHp * EXEC_AT;
}

/** The blow now landing may finish (the 질주, a 필살기's moment, a chain's first, a heavy blow). */
function finisher() {
  const G = A.G();
  return G.dashHit || (G.ultAt !== undefined && G.t - G.ultAt < 1) || (G.chainRun && G.chainRun.done <= 1) || G.castCd >= 2.5;
}

/** Before a blow lands: 처형 (true: it was finished here). */
function tryExecute(e) {
  const G = A.G();
  if (!G.hunt || G.allyHitting || !executable(e) || !finisher()) return false;
  const m = mo();
  m.execs++;
  e.executed = true;
  G.slowmo = Math.max(G.slowmo || 0, 0.35);
  G.shake = Math.max(G.shake, 0.3);
  A.floatText(e.x, e.y - e.m.h * e.scale - 18, '처형!', '#ff5a3a', true);
  if (A.M().fx.h_kill) A.addFx('h_kill', e.x, e.y - 20, { scale: 1.3 });
  if (e.curse > 0) for (const o of A.around(e.tx, e.ty, 2)) if (o !== e) { o.curse = Math.max(o.curse || 0, 4); A.applyStatus(o, 'curse', 4); }
  note('elite:exec');
  e.hp = 0;
  A.killEnemy(e);
  // A coin or two more for the clean finish.
  for (let i = 0; i < 3; i++) G.drops.push({ x: e.x + (i - 1) * 16, y: e.y + 10, kind: 'coin' });
  return true;
}

// 속성 반응: the element of the spell landing (its own, else read from its name).
const ELEM_RX = [['thunder', /뢰|뇌|천둥|번개|섬광|풍/], ['fire', /화|염|불|열|폭/], ['water', /빙|수|파도|물|해|한/], ['earth', /지|땅|진|암|석|산|토/]];
function elemOf(def) {
  if (!def) return null;
  if (def.elem) return def.elem;
  for (const [k, rx] of ELEM_RX) if (rx.test(def.name || '')) return k;
  return null;
}
const REACT = { shatter: ['파쇄', '#c8a050'], spread: ['확산', '#b08aff'], blast: ['폭발', '#ff7a3a'], purge: ['정화 폭발', '#6ab0ff'] };

/** A reaction on the struck: the blow's extra weight (×). */
function react(e) {
  const G = A.G();
  if (!G.hunt || G.allyHitting || G.procHitting || !G.castElem) return 1;
  if (G.t - (e.reactAt || -9) < 0.6) return 1;
  const live = k => e.st && e.st[k] && e.st[k].until > G.t;
  const el = G.castElem;
  let r = null, k = 1;
  if (el === 'earth' && (e.slow > 0 || live('freeze'))) { r = 'shatter'; k = 1.8; if (e.gro !== undefined && !(e.groggyT > G.t)) e.gro += 0.08; }
  else if (el === 'thunder' && live('burn')) {
    r = 'spread';
    let n = 0;
    for (const o of A.around(e.tx, e.ty, 2)) if (o !== e && n++ < 6) A.applyStatus(o, 'burn', 4, e.st.burn.k);
  } else if (el === 'fire' && (e.stun > 0 || live('para'))) {
    r = 'blast';
    const near = A.around(e.tx, e.ty, 1).filter(o => o !== e).slice(0, 8), base = G.castDmg || 0;
    const bk = blessOn('elem') ? EV.bless.react : 1;
    if (base > 0) A.later(0.06, () => { for (const o of near) if (o.hp > 0) A.hurtEnemy(o, base * 0.5 * bk); });
    if (A.M().fx.h_hit_fire) A.addFx('h_hit_fire', e.x, e.y - 16, { scale: 0.8 });
  } else if (el === 'water' && (live('poison') || live('venom'))) {
    r = 'purge';
    const s = live('venom') ? e.st.venom : e.st.poison;
    k = 1 + Math.min(2, (s.until - G.t) * 0.15 * (s.k || 1));
    s.until = G.t;
  }
  if (!r) return 1;
  if (blessOn('elem')) k = 1 + (k - 1) * EV.bless.react + (k === 1 ? 0.5 : 0); // 조화의 축복: a reaction's weight twice (those with none of their own, ×1.5)
  e.reactAt = G.t;
  mo().reactions++;
  if (A.fxBudget('react', 3)) A.floatText(e.x, e.y - e.m.h * e.scale - 30, REACT[r][0], REACT[r][1], true);
  return k;
}

/** 질주 (Shift / the button). True when it went. */
function dash(dir = null) {
  const G = A.G();
  if (!G || !G.hunt || G.dead || G.choosing || G.paused || G.over) return false;
  if (G.t < (G.dashReady || 0)) return false;
  const p = G.player, melee = A.MELEE.has(G.cls.id);
  let dx = p.fdx || 0, dy = p.fdy || 0;
  if (!dx && !dy) dy = 1;
  // (손맛 개편 3: out of a 강타's red the 질주 goes the way the hero is walking, whatever the class — a caster's 후퇴 보법 would
  // have stepped it back into the red; a way given — the bot's — is taken as it is)
  // (몬스터 역할: a mob's red — 돌진·자폭 — as a 강타's)
  const onSlam = G.marks.some(m => (m.slam || m.mob) && !m.done && m.tiles.some(([x, y]) => x === p.tx && y === p.ty));
  if (dir) { dx = Math.sign(dir[0]); dy = Math.sign(dir[1]); if (!dx && !dy) dy = 1; }
  else if (!melee && !onSlam) { dx = -dx; dy = -dy; } // 후퇴 보법: the caster steps back
  const bx = p.tx, by = p.ty;
  let land = null;
  const passed = [];
  for (let k = 1; k <= DASH.tiles; k++) {
    const tx = bx + dx * k, ty = by + dy * k;
    if (A.walled(tx, ty)) break;
    const b = A.occ.get(tx + ',' + ty);
    if (b && b.hp > 0 && !b.ally) passed.push(...(A.bodiesAt(tx, ty) || [b]));
    if (A.free(tx, ty)) land = [tx, ty];
  }
  if (!land) return false;
  const quick = G.t - G.combo.t < 0.6;
  G.dashReady = G.t + (quick ? DASH.quick : DASH.cd) * (blessOn('wind') ? EV.bless.dash : 1); // (바람의 축복: half the wait)
  G.dashFrom = { t: G.t, tx: bx, ty: by };
  G.dashBtnAt = G.t;
  G.dashUsed = true;
  G.hunt.dashN = (G.hunt.dashN || 0) + 1; // (업적: 질주 없이)
  p.stepping = false;
  p.moving = false;
  p.inv = Math.max(p.inv, DASH.inv);
  p.poseT = 0; // 캔슬: the cast's stance is cut
  const x0 = p.x, y0 = p.y;
  p.x = land[0] * A.TILE + A.TILE / 2;
  p.y = land[1] * A.TILE + A.TILE - 6;
  A.heroTile();
  A.dashFrom(x0, y0);
  p.atkT = 0;
  // What it passes takes the strongest spell's blow, less.
  const top = Math.max(0, ...G.skills.map(s => (A.stats(s).dmg || 0)));
  const hit = top * DASH.dmg;
  G.dashHit = true;
  for (const o of passed) if (o.hp > 0 && hit > 0) A.hurtEnemy(o, hit, [dx, dy]);
  G.dashHit = false;
  // The caster's next spell goes at once.
  if (!melee) {
    const s = G.skills.filter(x => x.timer > 0).sort((a, b) => a.timer - b.timer)[0];
    if (s) s.timer = 0;
  }
  G.dashes = (G.dashes || 0) + 1;
  return true;
}

/** Just after a 질주: the plain swing does not wait. */
function cancel() {
  const G = A.G();
  return !!(G.hunt && G.t - (G.dashBtnAt || -9) < DASH.cancel);
}

/** 일망타진: a chain started with twenty or more within three tiles. */
function chainPower(base) {
  const G = A.G();
  if (!G.hunt || !chainReady()) return base;
  const m = mo();
  m.sweeps++;
  G.sweepAt = G.t;
  G.slowmo = Math.max(G.slowmo || 0, 0.3);
  A.banner('일망타진!');
  note('elite:sweep');
  return 1.6;
}

/** Ready for a 일망타진 (the chain's glow). */
function chainReady() {
  const G = A.G();
  if (!G.hunt) return false;
  const p = G.player;
  let n = 0;
  for (const e of G.enemies) if (Math.abs(e.tx - p.tx) <= 3 && Math.abs(e.ty - p.ty) <= 3 && ++n >= 20) return true;
  return false;
}

/** The hero's blows: 폭주 +25%. */
function mightK() {
  const G = A.G();
  return G.hunt && G.momentum && G.momentum.frenzy > G.t && !G.allyHitting ? 1.25 : 1;
}

/** Experience and 토벌도 on top: 폭주, and the kills of a 일망타진. */
function surgeK() {
  const G = A.G();
  return (G.momentum && G.momentum.frenzy > G.t ? 1.5 : 1) * (G.t - (G.sweepAt || -9) < 2 ? 1.5 : 1)
    * (G.hunt && G.hunt.wv && G.hunt.wv.state === 'run' ? 1.3 : 1);
}

function hurtTaken(dmg) {
  const G = A.G();
  if (G.hunt && G.player.maxHp) G.hunt.taken = (G.hunt.taken || 0) + dmg / G.player.maxHp;
}

/** 스타일 등급: S 10~20%, A 35%, B 35%, C 15% of runs (개편 A, P1-5). */
// (set from 48 bot runs, 4 classes × 4 grounds × 3: S 19% · A 35% · B 27% · C 19%)
const GRADE = { S: 67, A: 58, B: 48 };

/** 스타일 등급: time, the best 기세, 처형, 일망타진, the drives, health lost, the objective, the risks. */
function styleParts(G, H, m, run) {
  const W = H.wv || { ok: 0, clean: 0 };
  // 개편 A (P1-5): the time weighs half what it did; the hunt's own moments the rest — the
  // drives taken whole, 처형, 일망타진.
  return {
    quick: Math.max(0, Math.min(15, (260 - run) / 8)),               // quick: up to 15
    best: [0, 4, 8, 12, 16][m.best],                                 // 기세: up to 16
    execs: Math.min(12, m.execs * 2),                                // 처형
    sweeps: Math.min(12, m.sweeps * 3),                              // 일망타진
    waves: Math.min(16, W.ok * 4 + W.clean * 2),                     // 몰이 파도 완수, 무피해
    taken: Math.max(0, 12 - (H.taken || 0) * 3),                     // 받은 피해
    goal: H.goalBonus ? 10 : H.goalDone ? 5 : 0,                     // 목표
    risk: (H.paths.rage ? 5 : 0) + (H.paths.swift ? 3 : 0) + (H.paths.pact ? 3 : 0), // 위험 선택
  };
}
/** The style score as it stands (huntmore.js: the 비경's door at the conquest, before the grade is taken). */
function styleScore() {
  const G = A.G(), H = G.hunt;
  if (!H) return 0;
  return Object.values(styleParts(G, H, mo(), G.clearT || G.t)).reduce((a, b) => a + b, 0);
}
function grade() {
  const G = A.G(), H = G.hunt, m = mo();
  if (!H) return null;
  if (H.grade) return H.grade;
  const run = G.clearT || G.t, W = H.wv || { ok: 0, clean: 0 };
  const part = styleParts(G, H, m, run);
  const sc = Object.values(part).reduce((a, b) => a + b, 0);
  const g = sc >= GRADE.S ? 'S' : sc >= GRADE.A ? 'A' : sc >= GRADE.B ? 'B' : 'C';
  H.grade = { g, sc: Math.round(sc), k: { S: 1.3, A: 1.2, B: 1.1, C: 1 }[g], best: m.best, execs: m.execs, sweeps: m.sweeps, reactions: m.reactions, waves: W.ok };
  // The results screen (C) lists these.
  const LABEL = { quick: '빠르기', best: '기세', execs: '처형', sweeps: '일망타진', waves: '몰이 파도', taken: '무피해', goal: '목표', risk: '위험 선택' };
  H.grade.parts = Object.entries(part).filter(([k, v]) => v > 0 || k === 'quick' || k === 'waves').map(([k, v]) => [LABEL[k], Math.round(v)]);
  if (G.pace) G.pace.grade ={ g, sc: Math.round(sc), part: Object.fromEntries(Object.entries(part).map(([k, v]) => [k, Math.round(v)])) };
  G.style = { grade: g };
  // 숙련 ★ (정복 or 숙련 도전): ★1 the conquest, ★2 the objective without a slip, ★3 an S.
  if (H.mode !== 'rush' && G.cleared) {
    const pr = A.progress(), id = G.stage.id;
    pr.mastery = pr.mastery || {};
    // (★4·★5: huntmore.js stars — 위험도 VII 이상의 S, 그 위에 X 또는 거의 무피해)
    const stars = More.stars(1 + (H.goalBonus ? 1 : 0) + (g === 'S' ? 1 : 0), g, H);
    H.grade.stars = stars;
    H.grade.newStar = stars > (pr.mastery[id] || 0);
    pr.mastery[id] = Math.max(pr.mastery[id] || 0, stars);
    More.graded(H.grade, H, m, run); // (땅의 업적, ★5의 패)
  }
  // The ★ of every ground together: a little more money from every hunt (0.5% a ★, to 25%).
  H.grade.starK = 1 + Math.min(0.25, 0.005 * starTotal());
  H.grade.k = Math.round(H.grade.k * H.grade.starK * 100) / 100;
  return H.grade;
}

/** Over the field (world space): the 처형 mark over those that may be finished. */
function world(ctx) {
  const G = A.G();
  if (!G.hunt) return;
  if (G.hunt.bounty) drawBounty(ctx);
  More.world(ctx); // (현상범의 표식)
  const im = A.images['hud/st_debuff_dead_1.png'];
  for (const e of G.enemies) {
    if (!executable(e)) continue;
    const y = e.y - e.m.h * e.scale - 14 + Math.sin(G.t * 8) * 2;
    if (im && im.width) ctx.drawImage(im, Math.round(e.x - 8), Math.round(y - 16), 16, 16);
    else { ctx.font = 'bold 10px G9'; ctx.textAlign = 'center'; A.outline('처형', e.x, y, '#ff5a3a'); }
  }
}

/** The 기세 ticks under the 殺 strip, the 폭주 glow, the 질주 button's wait. */
function hud2(ctx, cv) {
  const G = A.G(), m = mo(), s = cv.width / 860;
  const x = cv.width - 126 * s, y = 86 * s;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < m.tier ? (i === 3 ? '#ff6a2a' : '#ffd84a') : 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + i * 14 * s, y, 11 * s, 4 * s);
  }
  if (m.tier) {
    ctx.font = `${Math.round(9 * s)}px G9`;
    ctx.textAlign = 'left';
    A.outline(MOMENTUM_NAME[m.tier], x, y + 13 * s, m.tier === 4 ? '#ff8a4a' : '#ffe9a0');
  }
  const bl = G.hunt && G.hunt.bless;
  if (bl && bl.until > G.t) {
    ctx.font = `${Math.round(10 * s)}px G9`;
    ctx.textAlign = 'center';
    A.outline(`${EV.bless.names[bl.k]} ${Math.ceil(bl.until - G.t)}초`, cv.width / 2, 50 * s, '#bfe8ff'); // (under the 토벌도 line)
  }
  if (m.frenzy > G.t) {
    rimGlow(ctx, cv, 0.35, '255,200,40', '255,190,40', 0.25 + 0.12 * Math.sin(G.t * 10));
  }
  if (!dashEl || !dashEl.isConnected) dashEl = document.querySelector('#dash-btn');
  const b = dashEl;
  if (b) {
    if (b.hidden) b.hidden = false;
    const w = Math.max(0, (G.dashReady || 0) - G.t);
    const txt = w > 0 ? `${w.toFixed(1)}` : '질주';
    if (b._t !== txt) { b._t = txt; b.textContent = txt; }
    const ready = w <= 0;
    if (b._ready !== ready) { b._ready = ready; b.classList.toggle('ready', ready); }
    // (손맛 개편 4: the button glows too while the hero stands in a 강타's red — a 질주 now is a 간파)
    const glow = chainReady() || (ready && onSlam(G));
    if (b._glow !== glow) { b._glow = glow; b.classList.toggle('glow', glow); }
  }
}

// ------------------------------------------------------------------ 사냥터마다의 정체성 (P3)
//
// Each ground belongs to a group (군) and has, in its second act, one objective (목표) of its own,
// its hazards (위험: red tiles that strike monsters too) and its champions' affixes (정예 속성).
// The objective's steps raise the 토벌도 and call champions and leaders. Its pieces are the
// build's own official pictures (prop/: war_totem, war_cart, war_seal, war_brazier …).

export const GROUPS = {
  cave: { name: '국내성 굴', light: 0.8 },
  plain: { name: '대륙 들판', light: 0.95, tint: 'rgba(255,170,90,0.10)' },
  snow: { name: '백두산', light: 1, tint: 'rgba(230,240,255,0.12)' },
  sea: { name: '바다', light: 0.85, tint: 'rgba(40,160,170,0.14)' },
  isle: { name: '환상의 섬', light: 0.9, tint: 'rgba(90,200,80,0.08)' },
  newisle: { name: '하월과 사휘도', light: 0.9 },
  house: { name: '집과 탑', light: 0.75 },
  hell: { name: '지옥', light: 0.75, tint: 'rgba(230,50,20,0.16)' },
  sky: { name: '하늘 아래', light: 0.9, tint: 'rgba(255,140,40,0.12)' },
  abyss: { name: '끝없는 지옥', light: 1 },
  city: { name: '이계의 도시', light: 0.9, tint: 'rgba(80,140,255,0.08)' },
};

// id: [group, goal, hazards, elites]. goal: [kind, n (steps or seconds), label, prop].
const G_ = (group, goal, hazard = [], elite = []) => ({ group, goal: goal && { kind: goal[0], n: goal[1], label: goal[2], prop: goal[3], mode: goal[4], limit: goal[5], ban: goal[6] }, hazard, elite });
export const GROUNDS = {
  novice: G_('cave', ['chase', 3, '사슴왕 추격'], [], []),
  rabbit: G_('cave', ['collect', 3, '황금 토끼털 줍기', 'island_shells'], [], ['swift']),
  rat: G_('cave', ['destroy', 3, '쥐구멍 부수기', 'war_lock'], [], ['swift']),
  snake: G_('cave', ['survive', 50, '독 웅덩이 버티기', null, 'bog'], ['bog'], ['vampiric']),
  bigsnake: G_('cave', ['chase', 3, '이무기 추격'], ['bog'], ['vampiric']),
  deer: G_('cave', ['defend', 70, '성황당 토템 지키기', 'war_totem'], ['stampede'], ['swift']),
  pig: G_('cave', ['collect', 5, '도토리 자루 줍기', 'field_barrel'], [], ['splitting']),
  bear: G_('cave', ['chase', 3, '이름 붙은 호랑이 사냥'], [], ['swift']),
  bearman: G_('cave', ['elite', 3, '곰인 전사 셋 사냥'], [], ['swift']),
  fox: G_('cave', ['chase', 3, '불구미호 분신 쫓기'], [], ['cursed']),
  mantis: G_('cave', ['destroy', 4, '사마귀 알 부수기', 'war_rocks'], [], ['swift']),
  skull: G_('cave', ['purify', 3, '비석 정화', 'war_seal'], [], ['shaman']),
  haunt: G_('house', ['relay', 4, '등롱 잇달아 밝히기', 'house_lantern'], [], ['cursed']),
  goblin: G_('cave', ['collect', 4, '도깨비 보물 줍기', 'jar2'], ['sparks'], ['swift']),
  bandit: G_('cave', ['escort', 26, '빼앗긴 짐수레 되찾기', 'war_cart'], [], ['swift']),
  japan: G_('plain', ['elite', 3, '왜장 셋 사냥'], ['cannon'], ['swift']),
  steppe: G_('plain', ['drive', 3, '사냥대회: 몰이 셋'], ['stampede'], ['swift']),
  zud: G_('plain', ['drive', 3, '사냥대회: 기마 몰이'], ['stampede'], ['swift']),
  zud2: G_('plain', ['elite', 3, '고원 주술사 셋 사냥'], ['stampede'], ['shaman']),
  hwagwa: G_('plain', ['chase', 3, '원숭이 장수 추격'], [], ['swift']),
  kirin: G_('plain', ['purify', 3, '하늘 제단 정화', 'war_altar'], ['sparks'], ['warding']),
  wolf: G_('plain', ['survive', 45, '만월: 등불 곁에서 버티기', 'cave_torch', 'moon'], [], ['vampiric', 'swift']),
  greatwall: G_('plain', ['relay', 4, '갱도 횃불 잇기', 'cave_torch'], ['rockfall'], ['warding']),
  qin: G_('plain', ['defend', 70, '봉인진 지키기', 'war_seal'], ['pillars'], ['warding']),
  baekdu: G_('snow', ['chase', 3, '설담비 추격'], ['stampede'], ['swift']),
  baekdu2: G_('snow', ['destroy', 3, '요괴거목 베기', 'war_totem'], [], ['warding']),
  baekdu3: G_('snow', ['purify', 3, '봉우리 제단 정화', 'war_altar'], ['icefall'], ['frozen']),
  baekdu4: G_('snow', ['defend', 70, '백두선인의 결계 지키기', 'war_totem'], ['tide'], ['frozen']),
  sea: G_('sea', ['collect', 5, '진주 줍기', 'sea_shells'], ['tide'], ['frozen']),
  palace: G_('sea', ['escort', 24, '거북 사신 호위', 'war_cart2'], ['tide'], ['warding']),
  deepsea: G_('sea', ['destroy', 3, '대왕오징어 촉수 끊기', 'sea_kelp2'], [], ['frozen']),
  reef: G_('sea', ['streak', 3, '해골 선원 연쇄 처치'], ['tide'], ['shaman']),
  wreck: G_('sea', ['survive', 50, '포격 속 갑판 버티기', null, 'cannon'], ['cannon'], ['swift']),
  island: G_('isle', ['collect', 4, '인성초 뿌리 줍기', 'island_plant'], ['bog'], ['frozen']),
  gogyun: G_('isle', ['collect', 4, '인성초 뿌리 줍기', 'island_plant'], ['bog'], ['frozen']),
  volcano: G_('isle', ['survive', 50, '차오르는 용암 버티기', null, 'lava'], ['eruption'], ['burning']),
  spidercave: G_('isle', ['streak', 3, '새끼 거미 떼 연쇄 처치'], [], ['frozen']),
  gareung: G_('isle', ['collect', 3, '유물 운반', 'war_lock'], [], ['cursed']),
  pokyeom: G_('isle', ['defend', 70, '절벽 위 봉화 지키기', 'war_brazier'], ['rockfall'], ['burning']),
  yogoe: G_('house', ['destroy', 3, '요괴 문 부수기', 'war_door'], [], ['shaman']),
  royal: G_('house', ['escort', 24, '궁녀 호위', 'war_cart3'], [], ['warding']),
  murim: G_('house', ['duel', 3, '대련: 사범 셋'], [], []),
  musin: G_('house', ['floors', 3, '탑 오르기'], [], ['swift', 'warding', 'burning']),
  tagye: G_('house', ['purify', 4, '마령 구멍 봉인', 'war_seal'], [], ['shaman', 'cursed']),
  hwatang: G_('hell', ['streak', 3, '업화 속 연쇄 처치'], ['eruption'], ['burning']),
  hanbing: G_('hell', ['survive', 50, '화로 곁에서 버티기', 'war_brazier', 'warm'], ['icefall'], ['frozen']),
  geohae: G_('hell', ['destroy', 3, '거해 둥지 부수기', 'war_rocks'], ['quake'], ['warding']),
  cheolsang: G_('hell', ['purify', 5, '다섯 돌 밝히기', 'war_seal'], ['pillars'], ['warding']),
  sandolim: G_('sky', ['escort', 28, '협곡 전진', 'war_cart'], ['rockfall'], ['swift']),
  fallforest: G_('sky', ['defend', 70, '귀장승 지키기', 'war_totem'], [], ['cursed']),
  jagwi: G_('sky', ['survive', 50, '번지는 늪 버티기', null, 'bog'], ['bog'], ['vampiric']),
  oldaram: G_('sky', ['streak', 3, '귀병 연쇄 처치'], [], ['shaman']),
  haya: G_('sky', ['survive', 50, '번지는 불길 버티기', null, 'fire'], ['eruption'], ['burning', 'swift']),
  lobi: G_('sky', ['chase', 3, '파도뱀 추격'], ['tide'], ['frozen']),
  aram: G_('sky', ['survive', 50, '모래폭풍 버티기', null, 'storm'], [], ['swift']),
  ancient: G_('sky', ['purify', 3, '성문 점령', 'war_gate'], [], ['warding']),
  abyss: G_('abyss', ['relay', 5, '무덤 횃불 잇기', 'cave_torch'], [], ['cursed']),
  abyss2: G_('abyss', ['chase', 3, '울부짖는 달걀귀신 추격'], [], ['cursed']),
  abyss3: G_('abyss', ['purify', 3, '봉인 셋 깨기', 'war_seal'], ['pillars'], ['shaman']),
  abyss4: G_('abyss', ['destroy', 3, '세계석 조각 부수기', 'war_rocks'], ['quake'], ['warding']),
  cow: G_('abyss', ['drive', 3, '소 떼 몰이'], ['stampede'], ['swift']),
  // 하월·사휘도 (2026-11-28): 점령 and 파괴 by today's rules (one circle each step / a nest a step)
  haewol: G_('newisle', ['collect', 4, '달맞이꽃 줍기', 'island_plant'], [], ['cursed', 'swift']), // (목표 다양화 2: 기린산·망천후의 점령 곁, 줍기로)
  sahwido: G_('newisle', ['destroy', 3, '모래 악어 알둥지 부수기', 'war_rocks'], ['rockfall'], ['burning', 'swift']),
  // 사흉수 확장 (2026-11-28): 사흉수의 땅 넷 — 덜 쓰인 목표(지키기·호위·잇기·연쇄)와 그 땅의 위협
  sh_rift: G_('hell', ['defend', 70, '토우 봉인석 지키기', 'war_seal'], ['rockfall'], ['warding', 'swift']),
  sh_beach: G_('hell', ['relay', 4, '붉은 해변 봉화 잇기', 'war_brazier'], ['eruption'], ['burning', 'swift']),
  sh_grave: G_('hell', ['escort', 26, '혼백 상여 호위', 'war_cart3'], [], ['vampiric', 'cursed']),
  sh_afterlife: G_('hell', ['streak', 4, '명부의 망자 연쇄 처치'], ['pillars'], ['cursed', 'shaman']),
  // 이계의 도시 (2026-11-28): 외곽 추격 · 폐허 균열 부수기 · 전장 포격 버티기 · 도심 이계의 틈 닫기
  ct_outskirts: G_('city', ['chase', 3, '폭주 오토바이 추격'], [], ['swift']), // (좁은 길: 몰이 위협 없이 — 봇 2026-11-28)
  ct_ruins: G_('city', ['destroy', 3, '이계의 균열 부수기', 'war_rocks'], ['rockfall'], ['warding', 'cursed']),
  ct_front: G_('city', ['survive', 50, '포격 속 광장 버티기', null, 'cannon'], ['cannon'], ['swift', 'warding']),
  ct_downtown: G_('city', ['elite', 3, '칼날 처형자 셋 사냥', 'mini'], [], ['shaman', 'burning']), // (목표 다양화 2: 점령 → 우두머리 그림의 정예)
  // 심연 개편 (2026-11-28, abyss.js): 정한 자리의 목표 — 이루면(또는 보스가 오면) 봉인된 보스 방의 결계가 풀린다
  ab_chapel: G_('abyss', ['purify', 3, '오각별 의식 끊기', 'war_altar'], [], ['cursed', 'vampiric']),
  ab_dungeon: G_('abyss', ['elite', 3, '간수장 셋 사냥'], [], ['warding', 'cursed']),
  ab_cathedral: G_('abyss', ['destroy', 4, '붉은 룬 부수기', 'war_seal'], ['pillars'], ['burning', 'warding']),
  // 천축과 서라벌 (2026-12-05): 둥지 부수기, 물길 제단 점령, 하늘길 제단 밝히기, 석굴 지키기, 탑 조각 부수기, 봉화 잇기
  // (목표 다양화 2 2026-12-05, 사용자 "사냥터의 미션이 다 점령하는거밖에 없네": 7만~10만대가 도는 땅의 목표 절반 넘게가 원 안에 서기
  //  — 점령·잇기·지키기·호위·연쇄. 여섯을 둥지 부수기, 추격, 정예 사냥, 몰이, 맞대결, 항아리 부수기로: 이웃한 땅끼리 겹치지 않게.
  //  정예·맞대결의 prop: 'mini'면 그 땅 우두머리 그림으로(이름 = 그림), 맞대결은 상대의 이름)
  in_oasis: G_('newisle', ['destroy', 3, '모래 나찰의 둥지 부수기', 'war_rocks'], ['rockfall'], ['burning', 'swift']),
  in_naga: G_('isle', ['chase', 3, '달아나는 나찰 문지기 추격'], ['bog'], ['vampiric', 'cursed']),
  in_deva: G_('snow', ['elite', 3, '여섯 날개 데바 셋 사냥', 'mini'], ['pillars'], ['swift', 'warding']),
  sr_toham: G_('snow', ['drive', 3, '사냥대회: 멧돼지 장수 몰이'], ['stampede'], ['swift', 'burning']),
  sr_hwangnyong: G_('house', ['duel', 3, '토우거인 셋과 맞대결', '토우거인'], ['rockfall'], ['warding', 'cursed']),
  sr_wolseong: G_('house', ['destroy', 3, '혼불 항아리 부수기', 'jar2'], [], ['cursed', 'shaman']),
  // 백귀야행 (2026-12-09): 추격, 버티기, 부수기, 정예 — 이웃한 땅끼리 겹치지 않게
  bg_strange: G_('isle', ['chase', 3, '둔갑한 너구리 추격'], [], ['cursed', 'swift']),
  bg_black: G_('sea', ['survive', 50, '검은 파도 속 버티기', null, 'bog'], ['bog'], ['vampiric', 'warding']),
  bg_bizarre: G_('isle', ['destroy', 3, '독버섯 포자 무덤 부수기', 'war_rocks'], ['rockfall'], ['burning', 'cursed']),
  bg_soulsea: G_('sea', ['elite', 3, '은홍날치 셋 사냥', 'mini'], [], ['shaman', 'swift']),
  // 천축 깊은 곳 (2026-12-09): 버티기(모래폭풍), 정예(은하 나방), 부수기(성소의 불항아리)
  in_sandstorm: G_('newisle', ['survive', 50, '모래폭풍 속 버티기', null, 'storm'], ['rockfall'], ['swift', 'burning']),
  in_svarga: G_('snow', ['elite', 3, '은하 나방 셋 사냥', 'mini'], ['pillars'], ['warding', 'shaman']),
  in_shiva: G_('isle', ['destroy', 3, '시바의 불항아리 부수기', 'jar2'], ['rockfall'], ['burning', 'vampiric']),
  // 풍문의 땅 (2026-12-14, 콜라보): 긴 밤 버티기(등불 곁: 만월과 같은 규칙, 제 알림), 영험 구슬 조각 줍기, 특급 저주 셋 봉인(정예)
  cl_moon: G_('house', ['survive', 50, '해 뜰 때까지 등불 곁에서 버티기', 'cave_torch', 'moon', undefined, '긴 밤이 내린다! 등불을 떠나면 혈귀들이 사나워진다'], ['pillars'], ['vampiric', 'cursed']),
  cl_fang: G_('sky', ['collect', 4, '부서진 영험 구슬 조각 줍기', 'sea_shells'], ['stampede'], ['swift', 'vampiric']),
  cl_curse: G_('city', ['elite', 3, '특급 저주 셋 봉인', 'mini'], ['pillars'], ['cursed', 'shaman']),
};

const AFFIX = {
  burning: '불타는', frozen: '얼어붙은', vampiric: '흡혈하는', splitting: '쪼개지는', warding: '수호하는', cursed: '저주받은', swift: '날랜', shaman: '주술사',
};

function ground(G = A.G()) {
  return GROUNDS[G.stage.id] || G_('cave', ['chase', 3, '우두머리 추격'], [], ['swift']);
}

/** Tiles at distance about r from the hero, open. */
function spotNear(r0, r1) {
  const G = A.G(), p = G.player;
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0);
    const tx = p.tx + Math.round(Math.cos(a) * r), ty = p.ty + Math.round(Math.sin(a) * r * 0.75);
    // (사냥터 지형: on 연's own map a spot across a chasm or a wall is near by eye but far on foot —
    // the objective is put where the walk to it is not much longer than its distance)
    if (A.free(tx, ty) && !(A.walled(tx, ty)) && (!G.arena || (flowAt(tx, ty) >= 0 && flowAt(tx, ty) <= r1 * 2 + 4))) return [tx, ty];
  }
  if (G.arena) {
    // none drawn: the open tile whose walk is nearest the wanted distance
    const R = G.arena, m = R.map, f = flowFresh();
    let best = -1;
    for (let c = 0; c < f.length; c++) {
      const x = c % m.cols, y = (c - x) / m.cols;
      if (f[c] >= r0 && (best < 0 || Math.abs(f[c] - r0) < Math.abs(f[best] - r0)) && A.free(x, y)) best = c;
    }
    if (best >= 0) return [best % m.cols, Math.floor(best / m.cols)];
  }
  // (2차 점검: 벽 속에 떨어지던 마지막 수. 바깥으로 넓혀 가며 빈 칸을 찾는다)
  for (let r = r0; r < r0 + 12; r++) for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, tx = p.tx + Math.round(Math.cos(a) * r), ty = p.ty + Math.round(Math.sin(a) * r);
    if (A.free(tx, ty) && open(tx, ty)) return [tx, ty];
  }
  return [p.tx, p.ty];
}

// ---------------- the objective
//
// (사용자 2026-11-28: 토벌도 미션은 재미없고 어디 있는지 찾기도, 깨기도 어렵다 — 특히 점령은 기술 시전·자동 돌진에 밀려
// 가만히 서 있을 수가 없어 깨기 불가능.) Measured (bot that heads for the objective, 21 grounds): 파괴 never moved
// (a nest's fall counted for nothing), 점령 2~3 of 4~5 spots by the boss. Now:
//   점령 (purify) — a ring of r tiles drawn as it judges (the hero's feet in the ring, in pixels): time inside adds up,
//     a step out keeps it for `hold` s and then it ebbs slowly; each kill in the ring fills it a little (at most killMax of it); foes in it
//     slow it less (at most 4 counted).
//   줍기 (collect) — picked up within `pick` tiles (the ring drawn), not on the very tile.
//   파괴 (destroy) — each nest felled is a step.
//   every kind — a time limit (`limit`, shown with the line), a clear reward (a chest and gold; within `fast` of the limit
//     a second chest: 신속 달성) and a failure that shows (the banner, the screen shaken); the HUD names how far it is
//     (an arrow and N칸 at the screen's edge, a marker over it on screen); with the 토벌도 full the boss waits for it
//     (`hold` s at most).
export const GOAL_TUNE = {
  cap: { r: 2.2, fill: 4.5, foe: 0.15, foeMax: 4, kill: 0.015, killMax: 0.4, hold: 3, decay: 30 },
  pick: 1.1, escortR: 3, hold: 40,
  limit: { collect: 50, purify: 70, destroy: 70, chase: 60, duel: 110, floors: 120, drive: 80, elite: 70, streak: 75, relay: 75 }, fast: 0.6,
  // 2026-11-28 (사용자 승인: 파괴 14·점령 12로 반복) — three kinds more:
  //   정예 사냥 (elite) — n named champions far apart (far tiles off, a ring under each = its body), each holding its ground
  //     till the hero comes within `wake` tiles (hunted, not coming); each felled a step.
  //   연쇄 처치 (streak) — a ring of r tiles with a pack in it: `need` kills inside it, each within `gap` s of the last
  //     (the chain shown on the ring; it breaks past gap), a step; the ring moves on. Kills judged where the monster stood.
  //   연속 점령 (relay) — small rings one after another (r tiles): stood in `stand` s each (out of it, it drains `drain` times
  //     as fast); each burns `fuse` s, then goes out and is lit again elsewhere.
  elite: { far: [8, 12], hp: 2.2, scale: 1.3, wake: 5 },
  streak: { r: 2.6, need: 14, gap: 2.5, pack: 12, refill: 5, every: 1.5, cap: 32, kExp: 0.8, kMax: 3, hpExp: 0.8 },
  relay: { r: 1.4, stand: 1.4, drain: 2, fuse: 18, near: [5, 8] },
  gold: 0.6, // a chest's worth of gold as coins, × the ground's level + 4
};

function goalStart() {
  const G = A.G(), H = G.hunt, gd = ground().goal;
  if (!gd) return;
  const g = H.goal = { kind: gd.kind, n: gd.n, label: gd.label, prop: gd.prop, mode: gd.mode, ban: gd.ban, step: 0, at: G.t, items: [], ok: true };
  // (the kinds that run on a clock of their own — 지키기·버티기·호위 — keep it; the rest get a limit)
  // (심연 개편: 넓은 땅의 정한 자리 목표는 제 시간 — GOAL_LIMIT)
  const lim = GOAL_LIMIT[G.stage.id] || GOAL_TUNE.limit[gd.kind];
  if (lim && H.mode !== 'rush') g.limit = G.t + lim;
  // 심연 개편: 정한 자리(룬·방·의식진)가 있는 땅은 그 자리에 (abyss.js goalSpots)
  g.fixed = goalSpots(G, gd.kind);
  A.banner(`목표: ${g.label}${lim ? ` (${lim}초)` : ''}`);
  A.say(`목표: ${g.label}${lim ? `, ${lim}초 안에 (보상: 보물 상자와 돈, ${Math.round(lim * GOAL_TUNE.fast)}초 안이면 상자 하나 더)` : ''}`, 'sys');
  note('goal:start');
  const k = g.kind;
  if (k === 'collect') for (let i = 0; i < g.n; i++) g.items.push({ at: spotNear(5 + i * 2, 9 + i * 2), done: false });
  else if (k === 'purify') { g.items.push({ at: fixedSpot(g, 0) || spotNear(6, 9), fill: 0 }); }
  else if (k === 'destroy') for (let i = 0; i < g.n; i++) nest(g, fixedSpot(g, i) || spotNear(5 + i * 2, 8 + i * 2));
  else if (k === 'defend') { g.items.push({ at: spotNear(3, 4), hp: 1 }); g.end = G.t + g.n; g.waveT = G.t + 4; }
  else if (k === 'escort') { const [x, y] = spotNear(2, 3); g.cart = { x: x + 0.5, y: y + 0.5, hp: 1, done: 0, dx: Math.random() < 0.5 ? 1 : -1, path: cartPath(x, y, g.n) }; }
  else if (k === 'survive') { g.end = G.t + g.n; survivePrep(g); }
  else if (k === 'chase') chaseSpawn(g);
  else if (k === 'duel') g.next = G.t + 1;
  else if (k === 'floors') g.next = G.t + 1;
  else if (k === 'drive') g.next = G.t + 2;
  else if (k === 'elite') for (let i = 0; i < g.n; i++) eliteSpawn(g, i);
  else if (k === 'streak') streakRing(g, spotNear(4, 7));
  else if (k === 'relay') relayRing(g, spotNear(...GOAL_TUNE.relay.near));
}

/** 심연 개편: an objective's i-th fixed place (abyss.js goalSpots), free now (else the nearest free tile round it), or null. */
export const GOAL_LIMIT = { ab_dungeon: 150, ab_cathedral: 170, ab_chapel: 90, ct_ruins: 100, ct_downtown: 110 }; // (도시 땅 다시 짜기: 정한 자리 셋을 걸어 도는 몫)
function fixedSpot(g, i) {
  const at = g.fixed && g.fixed[i % g.fixed.length];
  if (!at) return null;
  for (let r = 0; r <= 2; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && A.free(at[0] + dx, at[1] + dy) && open(at[0] + dx, at[1] + dy)) return [at[0] + dx, at[1] + dy];
  return null;
}

/** 정예 사냥: one named champion of the ground's, far off, its own affix. */
function eliteSpawn(g, i) {
  const G = A.G(), E = GOAL_TUNE.elite, aff = ground().elite[i % ground().elite.length] || 'swift';
  // (prop 'mini': the ground's leader's own picture, so the name on it is the body seen — 수미산의 여섯 날개 데바, 도심의 칼날 처형자)
  const who = g.prop === 'mini' && G.mini && G.mini.m ? G.mini : null;
  const e = A.addEnemy(who ? who.m : A.pickMonster(true), 'champ', { name: g.label.replace(/ ?셋 사냥$/, '').replace(/^고원 /, '') + ` ${i + 1}`, scale: who ? Math.max(E.scale, who.scale || 1) : E.scale }, ++G.packs,
    fixedSpot(g, i) || spotNear(E.far[0] + i, E.far[1] + i));
  if (!e) return;
  affix(e, aff);
  e.goal = 'elite';
  e.hp = e.maxHp = e.maxHp * E.hp;
}
/** 연쇄 처치: the ring at `at`, its pack in it. */
function streakRing(g, at) {
  // (강한 빌드: the chain asked longer, the ring's pack more and tougher, by the hero's power over the ground's par — streakK)
  const m = streakK();
  g.ring = { at, c: 0, lastT: -9, fedT: 0, fed: 0, m, need: Math.round(GOAL_TUNE.streak.need * m), cap: Math.round(GOAL_TUNE.streak.cap * m) };
  streakFeed(g, GOAL_TUNE.streak.pack);
}
function streakFeed(g, n) {
  const G = A.G(), S = GOAL_TUNE.streak, [x0, y0] = g.ring.at, rr = Math.floor(S.r - 0.4);
  g.ring.fedT = G.t;
  g.ring.fed += n;
  for (let i = 0; i < n * 3 && n > 0; i++) {
    const s = [x0 + Math.round((Math.random() * 2 - 1) * rr), y0 + Math.round((Math.random() * 2 - 1) * rr)];
    if (!A.free(s[0], s[1]) || (G.arena && !open(s[0], s[1]))) continue;
    G.noRole = true; // (몬스터 역할: the ring's pack stands in it to be felled — no 원거리 backing out of it, no 방패)
    const e = A.addEnemy(A.pickMonster(), null, null, 0, s);
    G.noRole = false;
    if (e) { e.stun = Math.max(e.stun || 0, 0.6); e.hp = e.maxHp = e.maxHp * g.ring.m ** GOAL_TUNE.streak.hpExp; n--; }
  }
}
/** 연쇄 처치's weight: the hero's power over the ground's par (game.js dangerOf: G.danger.pow / par), 1 for a hero at or under
 *  it (as before), up to streak.kMax — a strong build cleared it in 2~12 s (best9), now 20~40 s. */
function streakK() {
  const d = A.G().danger, S = GOAL_TUNE.streak;
  const gap = d && d.par ? d.pow / d.par : 1;
  return Math.max(1, Math.min(S.kMax, Math.pow(gap, S.kExp)));
}
/** 연속 점령: the next small ring, lit for `fuse` s. */
function relayRing(g, at) {
  g.items = [{ at, fill: 0, fuse: A.G().t + GOAL_TUNE.relay.fuse }];
}

/** A step of the objective done: the gauge, and a beat on it. */
function goalStep(text) {
  const G = A.G(), H = G.hunt, g = H.goal;
  g.step++;
  const share = 0.5 / Math.max(1, typeof g.n === 'number' && g.n <= 6 ? g.n : 3);
  gain(share);
  note('goal:' + g.step);
  A.floatText(G.player.x, G.player.y - 90, `${g.label} ${Math.min(g.step, goalSteps(g))}/${goalSteps(g)}`, '#9ad8ff', true);
  if (text) A.say(text, 'sys');
  // The steps call the elite: a pack after the first, a leader after the second.
  if (g.step === 1) champs();
  else if (g.step === 2 && G.mini) leader();
  if (g.step >= goalSteps(g)) goalDone(true);
}

function goalSteps(g) {
  if (A.G().hunt.mode === 'rush') return 1;
  return g.kind === 'defend' || g.kind === 'survive' || g.kind === 'escort' ? 3 : g.n;
}

function goalDone(ok) {
  const G = A.G(), H = G.hunt, g = H.goal;
  if (!g || g.over) return;
  g.over = true;
  H.goalDone = ok;
  H.goalBonus = ok && g.ok;
  for (const e of G.enemies) if (e.goal && e.hp > 0 && e.kind !== 'mini') { e.hp = 0; A.killEnemy(e); }
  if (!ok) for (const e of G.enemies) if (e.goal && e.kind === 'mini' && e.hp > 0) { e.flee = G.t + 0.1; e.goal = null; } // (실패한 목표의 추격 대상·맞대결 상대는 물러간다)
  if (ok) {
    const took = G.t - g.at, lim = g.limit ? g.limit - g.at : 0, fast = lim && took <= lim * GOAL_TUNE.fast;
    A.banner(`목표 달성: ${g.label}${fast ? ' (신속 달성!)' : ''}`);
    gain(0.1);
    A.G().drops.push({ x: G.player.x, y: G.player.y + 26, kind: 'chest' });
    if (fast) A.G().drops.push({ x: G.player.x + 30, y: G.player.y + 26, kind: 'chest' });
    for (let i = 0; i < 8; i++) G.drops.push({ x: G.player.x + Math.cos(i * 0.8) * 40, y: G.player.y + Math.sin(i * 0.8) * 26, kind: 'coin' });
    G.gold += Math.round(GOAL_TUNE.gold * 25 * (G.level + 4));
    A.say(`목표 달성 (${Math.round(took)}초): 보물 상자${fast ? ' 둘(신속 달성)' : ''}과 돈을 얻었습니다.`, 'sys');
    G.slowmo = Math.max(G.slowmo || 0, 0.3);
    if (A.audio()) A.audio().play('levelup');
  } else {
    A.banner(`목표 실패: ${g.label}`);
    A.say(`목표 실패: ${g.label}`, 'warn');
    G.shake = Math.max(G.shake || 0, 0.4);
  }
  note(ok ? 'goal:done' : 'goal:fail');
  // 심연 개편: 봉인된 보스 방의 결계가 풀린다 (이루었든 못 이루었든 — 보스와는 싸워야 하니; 못 이루면 보물 상자 없이)
  openGate(G, () => { A.banner(ok ? '결계 해제: 보스 방 개방' : '결계 약화: 보스 방 개방'); A.say('봉인된 보스 방의 결계가 풀렸습니다 (붉은 결계가 있던 길).', 'sys'); });
}

/** A spawning nest (파괴): a still body among the monsters, struck like one. */
function nest(g, at) {
  const G = A.G();
  const e = A.addEnemy(A.pickMonster(true), 'champ', { name: g.label.split(' ')[0], scale: 1 }, 0, at);
  if (!e) return;
  e.goal = 'nest';
  e.hunt = { prop: g.prop };
  e.hp = e.maxHp = e.maxHp * 1.6;
  e.dmg = 0;
  e.spawnT = G.t + 3;
}

function chaseSpawn(g) {
  const G = A.G();
  const who = G.mini || G.boss;
  const at = spotNear(4, 6);
  const e = A.addEnemy(who.m, 'mini', { name: who.name, scale: (who.scale || 1.3) * 0.9 }, 0, at);
  if (!e) { g.retry = G.t + 1; return; }
  e.goal = 'chase';
  e.hp = e.maxHp = e.maxHp * 0.7;
  e.flee = Infinity;
  e.stepTime = Math.max(0.42, e.stepTime * 0.75);
  g.target = e;
}

function survivePrep(g) {
  const G = A.G();
  if (g.mode === 'warm' || g.mode === 'moon') for (let i = 0; i < 3; i++) g.items.push({ at: spotNear(3 + i * 3, 5 + i * 3), r: 2.5 });
  if (g.mode === 'moon') { A.banner(g.ban || '만월: 늑대인간 광폭'); for (const e of G.enemies) e.stepTime *= 0.77; }
  if (g.mode === 'storm') A.banner('모래폭풍: 시야 감소');
}

function goalTick(dt) {
  const G = A.G(), H = G.hunt, g = H.goal, p = G.player, t = G.t;
  if (!g || g.over) return;
  if (g.limit && t >= g.limit) { goalDone(false); return; }
  const near = (at, r) => Math.abs(at[0] - p.tx) <= r && Math.abs(at[1] - p.ty) <= r;
  if (g.kind === 'collect') {
    for (const it of g.items) if (!it.done && inRing(it.at, GOAL_TUNE.pick)) { it.done = true; A.addFx && A.M().fx.h_kill && A.addFx('h_kill', it.at[0] * A.TILE + 24, it.at[1] * A.TILE + 24, { scale: 0.6 }); goalStep(); }
  } else if (g.kind === 'purify') {
    const it = g.items[0];
    if (it) {
      const C = GOAL_TUNE.cap, [cx, cy] = ringAt(it.at), R = C.r * A.TILE;
      const foes = Math.min(C.foeMax, G.enemies.filter(e => !e.goal && e.hp > 0 && hypot(e.x - cx, e.y - cy) <= R).length);
      it.inside = inRing(it.at, C.r);
      if (it.inside) { it.out = 0; it.fill = Math.min(1, it.fill + dt / C.fill / (1 + foes * C.foe)); }
      else if ((it.out = (it.out || 0) + dt) > C.hold) it.fill = Math.max(0, it.fill - dt / C.decay);
      if (it.fill >= 1) {
        g.items.shift();
        (g.lit = g.lit || []).push(it.at);
        if (g.step + 1 < g.n) g.items.push({ at: fixedSpot(g, g.step + 1) || spotNear(6, 10), fill: 0 });
        goalStep();
      }
    }
  } else if (g.kind === 'destroy') {
    for (const e of G.enemies) if (e.goal === 'nest' && e.hp > 0 && t >= e.spawnT) {
      e.spawnT = t + Math.max(2.5, 5 - 0.6 * (g.n - G.enemies.filter(o => o.goal === 'nest').length));
      for (let i = 0; i < 2; i++) { const s = [e.tx + (i ? 1 : -1), e.ty]; if (A.free(s[0], s[1])) A.addEnemy(A.pickMonster(), null, null, 0, s); }
    }
  } else if (g.kind === 'defend') {
    const it = g.items[0];
    let bite = 0;
    for (const e of G.enemies) if (!e.kind && Math.abs(e.tx - it.at[0]) + Math.abs(e.ty - it.at[1]) <= 1) bite++;
    it.hp -= bite * dt * 0.006;
    if (it.hp < 0.5) g.ok = false;
    if (t >= g.waveT) {
      g.waveT = t + 9;
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, s = [it.at[0] + Math.round(Math.cos(a) * 6), it.at[1] + Math.round(Math.sin(a) * 4)];
        const e = A.free(s[0], s[1]) && A.addEnemy(A.pickMonster(), null, null, 0, s);
        if (e) e.hunt = { to: it.at };
      }
    }
    const left = g.end - t, part = Math.floor((g.n - left) / (g.n / 3));
    while (g.step < Math.min(3, part)) goalStep();
    if (it.hp <= 0) goalDone(false);
  } else if (g.kind === 'escort') {
    const c = g.cart;
    // 수레 약탈꾼: 9초마다 넷이 수레를 노린다 (영웅이 가까이 가면 영웅에게 돌아선다)
    if (!g.raidT) g.raidT = t + 6;
    if (t >= g.raidT && !g.over) {
      g.raidT = t + 9;
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2, s = [Math.floor(c.x) + Math.round(Math.cos(a) * 6), Math.floor(c.y) + Math.round(Math.sin(a) * 4)];
        const e = A.free(s[0], s[1]) && A.addEnemy(A.pickMonster(), null, null, 0, s);
        if (e) e.hunt = { to: [Math.floor(c.x), Math.floor(c.y)], cart: true };
      }
    }
    for (const e of G.enemies) if (e.hunt && e.hunt.cart) e.hunt.to = [Math.floor(c.x), Math.floor(c.y)];
    const by = hypot(p.x - c.x * A.TILE, p.y - (c.y * A.TILE + A.TILE / 2 - 6)) <= GOAL_TUNE.escortR * A.TILE; // (the ring drawn round it)
    let bite = 0;
    for (const e of G.enemies) if (!e.kind && e.hunt && e.hunt.cart && Math.abs(e.tx + 0.5 - c.x) <= 1.5 && Math.abs(e.ty + 0.5 - c.y) <= 1.5) bite++; // (2차 점검: 수레를 노리는 놈만. 영웅에게 몰린 들판 전체가 세던 탓에 멈춰 섰다)
    c.hp -= bite * dt * 0.004;
    if (c.hp < 0.5) g.ok = false;
    if (by) {
      c.done += dt * 0.9 / (1 + 0.3 * bite);
      if (c.path) {
        const i = Math.min(c.path.length - 1, Math.floor(c.done)), j = Math.min(c.path.length - 1, i + 1), f = c.done - Math.floor(c.done);
        const nx = c.path[i][0] + (c.path[j][0] - c.path[i][0]) * f + 0.5, ny = c.path[i][1] + (c.path[j][1] - c.path[i][1]) * f + 0.5;
        if (nx !== c.x) c.dx = nx > c.x ? 1 : -1;
        c.x = nx; c.y = ny;
      } else c.x += c.dx * dt * 0.9;
    }
    c.moving = by;
    const part = Math.floor(c.done / (g.n / 3));
    while (g.step < Math.min(3, part)) goalStep();
    if (c.hp <= 0) goalDone(false);
  } else if (g.kind === 'survive') {
    survivTick(g, dt);
    const left = g.end - t, part = Math.floor((g.n - left) / (g.n / 3));
    while (g.step < Math.min(3, part)) goalStep();
  } else if (g.kind === 'chase') {
    if (g.retry && t >= g.retry) { g.retry = 0; chaseSpawn(g); }
    const e = g.target;
    if (e && e.hp > 0 && G.enemies.includes(e)) {
      const caught = e.hp < e.maxHp * (1 - (g.step + 1) / g.n) && t > (g.grace || 0);
      if (e.hp < e.maxHp * (1 - (g.step + 1) / g.n) && t <= (g.grace || 0)) e.hp = e.maxHp * (1 - (g.step + 1) / g.n) + 1;
      if (caught && g.step + 1 < g.n) {
        // Caught: it shakes free, leaves its followers and runs off again.
        for (let i = 0; i < 3; i++) A.addEnemy(A.pickMonster(), 'minion', null, 0, null);
        const at = spotNear(7, 10);
        A.relocate(e, at);
        e.guardT = t + 1.5;
        g.grace = t + 6;
        A.floatText(e.x, e.y - 40, '놓침', '#ffd84a', true);
        goalStep(`${josa(e.name, '을')} 붙잡았지만 달아났습니다!`);
      }
    } else if (e && !G.enemies.includes(e)) {
      g.target = null;
      while (g.step < g.n) goalStep();
    }
  } else if (g.kind === 'duel') {
    if (!g.master && t >= g.next && g.step < g.n) {
      const who = G.mini || G.boss;
      // (prop: the foe's name — 황룡사의 토우거인; none: 무림 수련장's 사범)
      const nm = `${g.prop || '사범'} ${g.step + 1}`;
      const e = A.addEnemy(who.m, 'mini', { name: nm, scale: Math.max(1.3, who.scale || 1) }, 0, spotNear(2, 3));
      if (e) { e.goal = 'duel'; g.master = e; A.banner(`${g.prop ? '맞대결' : '대련'}: ${nm}`); }
    }
    if (g.master) {
      // The crowd holds back while the master fights.
      for (const e of G.enemies) if (!e.kind) e.stun = Math.max(e.stun, 0.3);
      if (!G.enemies.includes(g.master)) { g.master = null; g.next = t + 2; goalStep(); }
    }
  } else if (g.kind === 'floors') {
    if (!g.wave && t >= g.next && g.step < g.n) {
      const aff = ground().elite[g.step % ground().elite.length] || 'swift';
      g.wave = champs(1, aff);
      A.banner(`무신의 탑 ${g.step + 1}층`);
    }
    if (g.wave && !G.enemies.some(e => e.pack === g.wave)) { g.wave = 0; g.next = t + 2; goalStep(); }
  } else if (g.kind === 'streak' && g.ring) {
    const S = GOAL_TUNE.streak, R = g.ring, [cx, cy] = ringAt(R.at), Rp = S.r * A.TILE;
    if (R.c && t - R.lastT > S.gap) { R.c = 0; A.floatText(cx, cy - 60, '연쇄 끊김', '#ff9a6a', true); }
    // the pack kept up while the hero is at the ring (not past `cap` of a ring's: the field does not swell)
    const inRingN = G.enemies.filter(e => !e.kind && e.hp > 0 && hypot(e.x - cx, e.y - cy) <= Rp).length;
    if (inRingN < S.refill && t - R.fedT > S.every && R.fed < R.cap && inRing(R.at, S.r + 2)) streakFeed(g, S.refill);
  } else if (g.kind === 'relay' && g.items[0]) {
    const Q = GOAL_TUNE.relay, it = g.items[0];
    it.inside = inRing(it.at, Q.r);
    it.fill = it.inside ? Math.min(1, it.fill + dt / Q.stand) : Math.max(0, it.fill - dt * Q.drain / Q.stand / 4);
    if (it.fill >= 1) {
      (g.lit = g.lit || []).push(it.at);
      g.items = [];
      if (g.step + 1 < g.n) relayRing(g, spotNear(...Q.near));
      goalStep();
    } else if (t >= it.fuse) {
      const [x, y] = ringAt(it.at);
      A.floatText(x, y - 60, '꺼짐', '#ff9a6a', true);
      relayRing(g, spotNear(...Q.near));
    }
  } else if (g.kind === 'drive') {
    // (2차 점검: 한 줄이 그냥 지나가도 단계가 올랐다. 이제 그 줄의 60%를 잡아야 한 단계, 놓치면 다음 줄이 온다.)
    if (!g.line && t >= g.next && g.step < g.n) {
      const L = A.huntEvent('march');
      if (L) { g.line = L.id; g.lineN = L.n; g.lineAt = t; } else g.next = t + 2;
    }
    if (g.line) {
      const left = G.enemies.filter(e => e.line === g.line && e.hp > 0).length, gone = (G.lineGone && G.lineGone[g.line]) || 0;
      const killed = g.lineN - left - gone, need = Math.ceil(g.lineN * 0.6);
      if (killed >= need) { for (const e of G.enemies) if (e.line === g.line) e.march = null; g.line = 0; g.next = t + 4; goalStep(); }
      else if (t - g.lineAt > 18 || g.lineN - gone < need) {
        g.line = 0; g.next = t + 3; g.ok = false;
        A.floatText(G.player.x, G.player.y - 70, '놓침', '#ff9a6a', true);
      }
    }
  }
}

/** The cart's way on a bounded map: the open tiles of a walk n long, away from where it starts. */
function cartPath(x, y, n) {
  // (2차 점검: 열린 들판에서는 길 없이 x로만 밀려 벽을 지나갔다. 이제 들판도 걸을 수 있는 칸으로 길을 낸다.)
  const prev = new Map(), q = [[x, y]], k = (a, b) => a * 4096 + b;
  prev.set(k(x, y), null);
  let far = [x, y], fd = 0;
  const dist = new Map([[k(x, y), 0]]);
  while (q.length) {
    const [cx, cy] = q.shift(), d = dist.get(k(cx, cy));
    if (d > fd) { fd = d; far = [cx, cy]; }
    if (d >= n) continue;
    for (const [dx, dy] of DIR4) {
      const nx = cx + dx, ny = cy + dy;
      if (!open(nx, ny) || !A.free(nx, ny) || dist.has(k(nx, ny)) || Math.abs(nx - x) + Math.abs(ny - y) > n * 2) continue;
      dist.set(k(nx, ny), d + 1);
      prev.set(k(nx, ny), [cx, cy]);
      q.push([nx, ny]);
    }
  }
  const path = [];
  for (let c = far; c; c = prev.get(k(c[0], c[1]))) path.unshift(c);
  return path.length > 4 ? path : null;
}

/** 생존: the ground's own pressure while the objective lasts. */
function survivTick(g, dt) {
  const G = A.G(), p = G.player, t = G.t;
  if (g.mode === 'warm' || g.mode === 'moon') {
    const warm = g.items.some(it => inRing(it.at, it.r));
    if (g.mode === 'warm' && !warm && t - (g.coldT || 0) > 1.5) { g.coldT = t; A.heroStatus('slow'); g.cold = (g.cold || 0) + 1; if (g.cold % 4 === 0) A.heroStatus('freeze'); g.ok = g.ok && g.cold < 12; }
    if (warm) g.cold = Math.max(0, (g.cold || 0) - dt);
    if (g.mode === 'moon') for (const e of G.enemies) if (!e.kind) e.dmg = e.baseDmg ? e.baseDmg * (warm ? 0.8 : 1.3) : (e.baseDmg = e.dmg, e.dmg);
  } else if (g.mode === 'bog' && t - (g.bogT || 0) > 3) {
    g.bogT = t;
    bog(spotNear(1, 4), 2);
  } else if (g.mode === 'lava' && t - (g.lavaT || 0) > 3.5) {
    g.lavaT = t;
    hazard('eruption', true);
  } else if (g.mode === 'fire' && t - (g.fireT || 0) > 3) {
    g.fireT = t;
    hazard('eruption', true);
  } else if (g.mode === 'cannon' && t - (g.canT || 0) > 3.2) {
    g.canT = t;
    hazard('cannon', true);
  }
}

// ---------------- 위험 (hazards): red tiles that strike the hero and the monsters alike

function hazardMark(tiles, warn, onFall) {
  const G = A.G();
  const H = G.hunt;
  if (G.marks.filter(m => !m.mob).length > 8) return; // (몬스터 역할의 붉은 칸은 세지 않음)
  const share = 0.08 * Math.min(1, 0.5 + G.level / 24);
  const mk = { tiles, at: G.t + warn, made: G.t, dmg: G.player.maxHp * share, share, hazard: true };
  mk.onFall = () => {
    // The monsters on the tiles are struck as hard (a plain one falls, an elite feels it).
    const set = new Set(tiles.map(([x, y]) => x + ',' + y));
    let n = 0;
    for (const e of G.enemies.slice()) {
      if (e.hp <= 0 || e.kind === 'boss' || e.goal || !set.has(e.tx + ',' + e.ty)) continue;
      const d = e.kind ? e.maxHp * 0.12 : e.maxHp * 0.7;
      G.allyHitting = true;
      A.hurtEnemy(e, d / Math.max(0.2, A.might ? A.might() : 1));
      G.allyHitting = false;
      if (e.hp <= 0) n++;
    }
    if (n >= 10) { A.banner('지형 활용!'); gain(0.03); H.terrain = (H.terrain || 0) + 1; note('hazard:terrain'); }
    if (onFall) onFall();
  };
  G.marks.push(mk);
}

function hazard(kind, quiet) {
  const G = A.G(), p = G.player, v = { w: 8, h: 4 };
  const T = [];
  const sq = (cx, cy, r) => { for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) T.push([cx + x, cy + y]); };
  if (kind === 'eruption') { for (let i = 0; i < 3; i++) { const [x, y] = spotNear(1, 6); sq(x, y, 1); } hazardMark(T, 1.3); }
  else if (kind === 'icefall') { const dx = Math.random() < 0.5 ? 1 : 0, o = Math.round(Math.random() * 2 - 1); for (let k = -2; k <= 2; k++) T.push(dx ? [p.tx + k, p.ty + o] : [p.tx + o, p.ty + k]); hazardMark(T, 1.1); }
  else if (kind === 'rockfall') { const y = p.ty + Math.round(Math.random() * 4 - 2), gap = p.tx + Math.round(Math.random() * 10 - 5); for (let x = p.tx - v.w; x <= p.tx + v.w; x++) if (Math.abs(x - gap) > 1) T.push([x, y]); hazardMark(T, 1.4); }
  else if (kind === 'cannon') {
    if (Math.random() < 0.5) { const y = p.ty + Math.round(Math.random() * 4 - 2); for (let x = p.tx - v.w; x <= p.tx + v.w; x++) T.push([x, y]); }
    else { const x = p.tx + Math.round(Math.random() * 6 - 3); for (let y = p.ty - v.h - 1; y <= p.ty + v.h + 1; y++) T.push([x, y]); }
    hazardMark(T, 1.3);
  } else if (kind === 'tide') {
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let w = 0; w < 3; w++) A.later(w * 0.9, () => { const L = []; const x0 = p.tx - dir * (v.w - w * 4); for (let x = x0; x !== x0 + dir * 3; x += dir) for (let y = p.ty - v.h; y <= p.ty + v.h; y++) L.push([x, y]); hazardMark(L, 1.2); });
  } else if (kind === 'bog') bog(spotNear(2, 6), 1);
  else if (kind === 'stampede') {
    const y = p.ty + Math.round(Math.random() * 4 - 2);
    for (let x = p.tx - v.w; x <= p.tx + v.w; x++) T.push([x, y]);
    hazardMark(T, 1.6, () => A.huntEvent('march'));
  } else if (kind === 'quake') { for (let a = 0; a < 16; a++) T.push([p.tx + Math.round(Math.cos(a / 16 * Math.PI * 2) * 3), p.ty + Math.round(Math.sin(a / 16 * Math.PI * 2) * 3)]); hazardMark(T, 1.3); }
  else if (kind === 'sparks') { for (let i = 0; i < 6; i++) T.push(spotNear(0, 5)); hazardMark(T, 1.1); }
  else if (kind === 'pillars') { const [dx, dy] = [[1, 0], [0, 1]][Math.floor(Math.random() * 2)]; const [x0, y0] = spotNear(2, 4); for (let k = 0; k < 4; k++) sq(x0 + dx * k * 2, y0 + dy * k * 2, 0); hazardMark(T, 1.1); }
  if (!quiet) note('hazard:' + kind);
}

/** 늪: tiles that stay a while; the hero on them is poisoned, the monsters slowed. */
function bog(at, r) {
  const G = A.G(), H = G.hunt;
  H.bogs = (H.bogs || []).filter(b => b.until > G.t).slice(-10);
  H.bogs.push({ x: at[0], y: at[1], r, until: G.t + 9 });
}

function hazardTick() {
  const G = A.G(), H = G.hunt, t = G.t, list = ground().hazard;
  if (H.act === 2 && list.length && t >= (H.hazT || 25)) {
    H.hazT = t + 5.5 + Math.random() * 2;
    hazard(list[Math.floor(Math.random() * list.length)]);
  }
  if (H.bogs && H.bogs.length) {
    const p = G.player;
    if (H.bogs.some(b => b.until > t && Math.abs(b.x - p.tx) <= b.r && Math.abs(b.y - p.ty) <= b.r) && t - (H.bogHit || 0) > 1) { H.bogHit = t; A.heroStatus('poison'); }
    for (const b of H.bogs) if (b.until > t) for (const e of G.enemies) if (!e.kind && Math.abs(b.x - e.tx) <= b.r && Math.abs(b.y - e.ty) <= b.r) e.slow = Math.max(e.slow, 0.5);
  }
}

// ---------------- 정예 속성 (champion affixes)

/** An affix of the ground's (a second one: another, of the ground's or the common ones). */
function affixOf(G, not = null) {
  let list = ground(G).elite;
  if (not) list = list.concat(['swift', 'vampiric', 'warding', 'burning']).filter(a => a !== not);
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

/** The champion has this affix (its first or its second). */
function has(e, a) {
  return e.affix === a || e.affix2 === a;
}

function affix(e, a) {
  if (!a || has(e, a)) return;
  if (e.affix) e.affix2 = a;
  else e.affix = a;
  e.name = `${AFFIX[a]} ${e.name || '정예'}`;
  if (a === 'swift') e.stepTime *= 0.67;
}

function affixTick() {
  const G = A.G(), t = G.t;
  if (t - (G.hunt.affT || 0) < 0.5) return;
  G.hunt.affT = t;
  let wards = null; // (warding: its pack's others shielded — the packs counted once, then one pass, not one pass per warder)
  for (const e of G.enemies) {
    if (!e.affix || e.hp <= 0) continue;
    if (has(e, 'burning') && t - (e.burnT || 0) > 2) { e.burnT = t; hazardMark([[e.tx, e.ty], [e.tx + 1, e.ty], [e.tx - 1, e.ty]], 0.9); }
    if (has(e, 'warding')) { if (!wards) wards = new Map(); wards.set(e.pack, (wards.get(e.pack) || 0) + 1); e.wardSelf = t; }
  }
  if (wards) for (const o of G.enemies) {
    const n = wards.get(o.pack);
    if (n && n - (o.wardSelf === t ? 1 : 0) > 0) o.ward = t + 0.7;
  }
}

/** A champion struck the hero: its affix. */
function hurtBy(from) {
  const G = A.G();
  if (!G.hunt || !from || !from.affix) return;
  if (has(from, 'frozen')) A.heroStatus('slow');
  if (has(from, 'vampiric')) from.hp = Math.min(from.maxHp, from.hp + from.maxHp * 0.06);
}

/** A champion fell: its affix. */
function affixDeath(e) {
  const G = A.G();
  if (has(e, 'splitting') && !e.split) {
    for (let i = 0; i < 2; i++) {
      const s = A.addEnemy(e.m, null, null, 0, [e.tx + (i ? 1 : -1), e.ty]);
      if (s) { s.split = true; s.scale = 0.8; }
    }
  }
  if (has(e, 'cursed')) {
    const T = [];
    for (let a = 0; a < 12; a++) T.push([e.tx + Math.round(Math.cos(a / 12 * Math.PI * 2) * 2), e.ty + Math.round(Math.sin(a / 12 * Math.PI * 2) * 2)]);
    hazardMark(T, 1);
  }
  // 주술사: the first of its pack to fall gets up again, once.
  const sh = G.enemies.find(o => has(o, 'shaman') && o.pack === e.pack && o !== e && o.hp > 0 && !o.raised);
  if (sh && e.kind === 'champ') {
    sh.raised = true;
    A.later(1.2, () => {
      if (A.G() !== G) return;
      const r = A.addEnemy(e.m, 'champ', { name: e.name, scale: e.scale }, e.pack, A.free(e.tx, e.ty) ? [e.tx, e.ty] : null);
      if (r) { r.hp = r.maxHp * 0.5; if (A.M().fx.k_revive) A.addFx('k_revive', r.x, r.y - 20, { scale: 0.8 }); A.floatText(r.x, r.y - 40, '부활!', '#c8a0ff', true); }
    });
  }
}

/** The monster moves of the objective (true: handled). */
function move(e) {
  const G = A.G();
  if (e.goal === 'nest' || e.root) return true; // still (e.root: huntmore.js 식인화)
  // 정예 사냥: each holds its ground till the hero comes within `wake` tiles (it is hunted, it does not come)
  if (e.goal === 'elite' && Math.abs(e.tx - G.player.tx) + Math.abs(e.ty - G.player.ty) > GOAL_TUNE.elite.wake) return true;
  if (e.hunt && e.hunt.to) {
    const [tx, ty] = e.hunt.to;
    if (Math.abs(e.tx - tx) + Math.abs(e.ty - ty) <= 1) return true; // at the totem: it gnaws (goalTick)
    if (Math.abs(e.tx - G.player.tx) + Math.abs(e.ty - G.player.ty) <= 2) { e.hunt = null; return false; } // the hero is in the way
    e.cd -= 1 / 60;
    if (e.moving || e.cd > 0) return true;
    e.cd = e.stepTime;
    for (const [dx, dy] of A.towards(e, tx, ty)) if (A.step(e, dx, dy, e.stepTime)) break;
    return true;
  }
  return false;
}

/** Where the bot (tools/pace.js) heads for the objective. */
/** An objective's ring on the ground: its centre in pixels (the tile's foot, where it is drawn). */
function ringAt(at) {
  const T = A.TILE;
  return [at[0] * T + T / 2, at[1] * T + T - 6];
}
/** The hero's feet within r tiles of an objective's ring centre: what the drawn ring shows. */
function inRing(at, r) {
  const p = A.G().player, [cx, cy] = ringAt(at);
  return hypot(p.x - cx, p.y - cy) <= r * A.TILE;
}

/**
 * 돌격 잠금 (docs/9cha_rules.md): the objective's ring the hero is holding now — 점령 (purify), 연속 점령 (relay), the cart's
 * ring (escort), a fire or a lamp to keep by (survive: warm, moon) — as {x, y, r} in tiles, or null. game.js holds the
 * hero's auto-cast techniques that carry it (data.js movesSelf) while it stands in one: a 돌진 out of the ring lost it.
 */
function holdRing() {
  const G = A.G(), H = G && G.hunt, g = H && H.goal;
  if (!g || g.over || G.dead) return null;
  const on = (at, r) => (at && inRing(at, r) ? { x: at[0], y: at[1], r } : null);
  if (g.kind === 'purify') return on(g.items[0] && g.items[0].at, GOAL_TUNE.cap.r);
  if (g.kind === 'relay') return on(g.items[0] && g.items[0].at, GOAL_TUNE.relay.r);
  if (g.kind === 'escort' && g.cart) {
    const c = g.cart, p = G.player;
    return hypot(p.x - c.x * A.TILE, p.y - (c.y * A.TILE + A.TILE / 2 - 6)) <= GOAL_TUNE.escortR * A.TILE ? { x: c.x, y: c.y, r: GOAL_TUNE.escortR } : null;
  }
  if (g.kind === 'survive' && (g.mode === 'warm' || g.mode === 'moon')) for (const it of g.items) { const z = on(it.at, it.r); if (z) return z; }
  return null;
}

// (asked up to four times a frame — the radar, the minimap, the arrow, the line: worked out once per game moment)
let gsG = null, gsGoal = null, gsT = NaN, gsV = null;
function goalSpot() {
  const G = A.G(), H = G && G.hunt, g = H && H.goal;
  if (!g || g.over) return null;
  if (G === gsG && g === gsGoal && G.t === gsT) return gsV;
  gsG = G; gsGoal = g; gsT = G.t;
  return (gsV = goalSpotNow(G, g));
}
function goalSpotNow(G, g) {
  if (g.kind === 'collect') { const it = g.items.find(i => !i.done); return it && it.at; }
  if (g.kind === 'purify') return g.items[0] && g.items[0].at;
  if (g.kind === 'destroy') { const e = G.enemies.find(o => o.goal === 'nest'); return e && [e.tx, e.ty]; }
  if (g.kind === 'defend') return g.items[0] && g.items[0].at;
  if (g.kind === 'escort') return [Math.floor(g.cart.x), Math.floor(g.cart.y)];
  if (g.kind === 'chase') { const e = g.target; return e && [e.tx, e.ty]; }
  if (g.kind === 'elite') { // (the nearest: the first of the nearest, as the stable sort had it)
    const p = G.player;
    let best = null, bd = Infinity;
    for (const o of G.enemies) if (o.goal === 'elite' && o.hp > 0) { const d = hypot(o.tx - p.tx, o.ty - p.ty); if (d < bd) { bd = d; best = o; } }
    return best ? [best.tx, best.ty] : null;
  }
  if (g.kind === 'drive' && g.line) { const p = G.player; let best = null, bd = Infinity; for (const o of G.enemies) if (o.line === g.line && o.hp > 0) { const d = hypot(o.tx - p.tx, o.ty - p.ty); if (d < bd) { bd = d; best = o; } } return best ? [best.tx, best.ty] : null; }
  if (g.kind === 'duel') return g.master && g.master.hp > 0 ? [g.master.tx, g.master.ty] : null; // (맞대결: the foe itself)
  if (g.kind === 'streak') return g.ring && g.ring.at;
  if (g.kind === 'relay') return g.items[0] && g.items[0].at;
  if (g.kind === 'survive' && g.items.length) {
    const p = G.player;
    let it = null, bd = Infinity;
    for (const o of g.items) { const d = hypot(o.at[0] - p.tx, o.at[1] - p.ty); if (d < bd) { bd = d; it = o; } }
    return (it || g.items[0]).at;
  }
  return null;
}

// ---------------- drawing

function propImg(name) {
  const im = name && A.pic(`prop/${name}.png`);
  return im && im.width ? im : null;
}

function drawGoal(ctx) {
  const G = A.G(), H = G.hunt, g = H && H.goal, T = A.TILE;
  if (H && H.bogs) for (const b of H.bogs) if (b.until > G.t) {
    ctx.fillStyle = `rgba(70,120,40,${0.28 * Math.min(1, (b.until - G.t) / 2)})`;
    ctx.fillRect((b.x - b.r) * T, (b.y - b.r) * T, (2 * b.r + 1) * T, (2 * b.r + 1) * T);
  }
  if (H) drawEvents(ctx);
  if (H) Plus.ground(ctx); // (희귀 출현의 고리, 보물 방의 항아리)
  if (H) More.ground(ctx); // (땅의 사건, 비경의 문)
  if (!g) return;
  const at = (x, y) => [x * T + T / 2, y * T + T - 6];
  const pic = (name, x, y, alpha = 1) => {
    const im = propImg(name);
    if (!im) return;
    const s = Math.min(1, 72 / Math.max(im.width, im.height));
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, Math.round(x - im.width * s / 2), Math.round(y - im.height * s), Math.round(im.width * s), Math.round(im.height * s));
    ctx.globalAlpha = 1;
  };
  const ring = (x, y, r, k, color) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
  };
  if (g.kind === 'collect') for (const it of g.items) { if (it.done) continue; const [x, y] = at(...it.at); pic(g.prop, x, y + Math.sin(G.t * 4) * 2); ring(x, y, GOAL_TUNE.pick * T, 1, 'rgba(120,200,255,0.6)'); }
  if (g.kind === 'purify') {
    for (const l of g.lit || []) { const [x, y] = at(...l); pic(g.prop, x, y); }
    for (const it of g.items) {
      // the ring is the judgement (inRing): its floor lit while the hero is in it, the fill round its edge
      const [x, y] = at(...it.at), R = GOAL_TUNE.cap.r * T;
      ctx.fillStyle = it.inside ? 'rgba(122,208,255,0.16)' : 'rgba(122,208,255,0.06)';
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ring(x, y, R, 1, 'rgba(255,255,255,0.25)');
      ring(x, y, R, it.fill, '#7ad0ff');
      pic(g.prop, x, y, 0.7);
      ctx.font = 'bold 11px G9'; ctx.textAlign = 'center';
      A.outline(`${Math.floor(it.fill * 100)}%`, x, y - 78, it.inside ? '#bfe8ff' : '#7aa0c0');
    }
  }
  if (g.kind === 'defend' && g.items[0]) {
    const it = g.items[0], [x, y] = at(...it.at);
    pic(g.prop, x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 21, y + 4, 42, 5);
    ctx.fillStyle = it.hp > 0.5 ? '#6ad04a' : '#e05a3a'; ctx.fillRect(x - 20, y + 5, 40 * Math.max(0, it.hp), 3);
  }
  if (g.kind === 'survive') for (const it of g.items) { const [x, y] = at(...it.at); pic(g.prop, x, y); ring(x, y, it.r * T, 1, 'rgba(255,190,80,0.35)'); }
  if (g.kind === 'escort' && g.cart) {
    const c = g.cart, x = c.x * T, y = c.y * T + T / 2 - 6;
    const im = propImg(g.prop);
    if (im) { ctx.save(); ctx.translate(x, y); if (c.dx < 0) ctx.scale(-1, 1); const s = Math.min(1, 80 / im.width); ctx.drawImage(im, -im.width * s / 2, -im.height * s, im.width * s, im.height * s); ctx.restore(); }
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 21, y + 4, 42, 5);
    ctx.fillStyle = c.hp > 0.5 ? '#6ad04a' : '#e05a3a'; ctx.fillRect(x - 20, y + 5, 40 * Math.max(0, c.hp), 3);
    ring(x, y, GOAL_TUNE.escortR * T, 1, c.moving ? 'rgba(120,220,120,0.35)' : 'rgba(255,255,255,0.15)');
  }
  if (g.kind === 'elite' && !g.over) for (const e of G.enemies) if (e.goal === 'elite' && e.hp > 0) {
    // the champion itself is the mark: a red ring at its feet, its name over it
    const y = e.y + 2;
    ring(e.x, y, T * 0.7, 1, 'rgba(255,110,60,0.85)');
  }
  if (g.kind === 'streak' && g.ring && !g.over) {
    // the ring is the judgement (a kill counts where the monster stood in it); the chain round its edge, and how long
    // before it breaks (the inner arc)
    const S = GOAL_TUNE.streak, R = g.ring, [x, y] = at(...R.at), Rr = S.r * T, live = R.c && G.t - R.lastT <= S.gap;
    ctx.fillStyle = live ? 'rgba(255,170,60,0.16)' : 'rgba(255,170,60,0.07)';
    ctx.beginPath(); ctx.arc(x, y, Rr, 0, Math.PI * 2); ctx.fill();
    ring(x, y, Rr, 1, 'rgba(255,255,255,0.25)');
    ring(x, y, Rr, live ? R.c / R.need : 0, '#ffb43a');
    if (live) ring(x, y, Rr - 6, 1 - (G.t - R.lastT) / S.gap, 'rgba(255,90,40,0.8)');
    ctx.font = 'bold 11px G9'; ctx.textAlign = 'center';
    A.outline(`연쇄 ${live ? R.c : 0}/${R.need}`, x, y - 78, live ? '#ffd27a' : '#c0a070');
  }
  if (g.kind === 'relay') {
    for (const l of g.lit || []) { const [x, y] = at(...l); pic(g.prop, x, y); }
    for (const it of g.over ? [] : g.items) {
      const Q = GOAL_TUNE.relay, [x, y] = at(...it.at), R = Q.r * T, left = Math.max(0, it.fuse - G.t);
      ctx.fillStyle = it.inside ? 'rgba(150,255,170,0.18)' : 'rgba(150,255,170,0.07)';
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ring(x, y, R, 1, 'rgba(255,255,255,0.25)');
      ring(x, y, R, it.fill, '#8ef0a0');
      ring(x, y, R + 5, left / Q.fuse, left < 4 ? 'rgba(255,90,40,0.85)' : 'rgba(255,220,120,0.6)');
      pic(g.prop, x, y, 0.6);
      ctx.font = 'bold 11px G9'; ctx.textAlign = 'center';
      A.outline(`${Math.ceil(left)}초`, x, y - 78, left < 4 ? '#ff9a6a' : '#d8ffd8');
    }
  }
  // Nests: their prop over the monster's place.
  for (const e of G.enemies) if (e.goal === 'nest' && e.hunt) pic(e.hunt.prop, e.x, e.y + 4);
  // Where to go next: a marker bobbing over it (the HUD's arrow and 칸 when it is off the screen).
  const gs = !g.over && G.bossT === undefined && goalSpot();
  if (gs) {
    const [x, y0] = at(...gs), y = y0 - 96 + Math.sin(G.t * 5) * 4;
    ctx.fillStyle = '#9ad8ff'; ctx.strokeStyle = '#0a2030'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x - 8, y - 4); ctx.lineTo(x + 8, y - 4); ctx.closePath(); ctx.stroke(); ctx.fill();
  }
}

/** 몰이 파도 on the screen: arrows on the edge it comes from, and how much of it is left. */
function drawWave(ctx, cv) {
  const G = A.G(), H = G.hunt, W = H && H.wv;
  if (!W || (W.state !== 'warn' && W.state !== 'run') || G.bossT !== undefined) return;
  const s = cv.width / 860, [dx, dy] = W.side, t = G.t;
  const warn = W.state === 'warn', pulse = 0.55 + 0.45 * Math.sin(t * (warn ? 12 : 6));
  const cx = cv.width / 2 + dx * (cv.width / 2 - 22 * s), cy = cv.height / 2 + dy * (cv.height / 2 - 22 * s);
  const a = Math.atan2(-dy, -dx); // pointing inward: the way they come
  ctx.save();
  ctx.globalAlpha = warn ? pulse : 0.5;
  ctx.fillStyle = warn ? '#ff5a3a' : '#ffb040';
  ctx.strokeStyle = '#200800';
  ctx.lineWidth = 2 * s;
  for (let i = -1; i <= 1; i++) {
    const ox = dy ? i * 70 * s : 0, oy = dx ? i * 60 * s : 0;
    ctx.save();
    ctx.translate(cx + ox, cy + oy);
    ctx.rotate(a);
    for (let j = 0; j < 2; j++) {
      ctx.beginPath();
      const x = j * 9 * s;
      ctx.moveTo(x + 9 * s, 0); ctx.lineTo(x - 5 * s, -9 * s); ctx.lineTo(x - 1 * s, 0); ctx.lineTo(x - 5 * s, 9 * s); ctx.closePath();
      ctx.stroke(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.font = `${Math.round(10 * s)}px G9`;
  ctx.textAlign = 'center';
  const txt = warn ? `몰이 파도 ${Math.max(0, Math.ceil(W.until - t))}초 전` : `몰이 파도: 남은 ${W.left || 0}/${W.total || 0}`;
  A.outline(txt, cv.width / 2, hudTop(cv) + 40 * s, warn ? '#ff9a6a' : '#ffd84a');
}

/** The objective's line under the 토벌도, and an arrow to it when off screen. */
function drawGoalHud(ctx, cv) {
  const G = A.G(), H = G.hunt, g = H && H.goal, s = cv.width / 860;
  if (!g || G.bossT !== undefined) return;
  const n = goalSteps(g);
  let txt = `${g.label} ${Math.min(g.step, n)}/${n}`;
  if ((g.end || g.limit) && !g.over) txt += `, ${Math.max(0, Math.ceil((g.end || g.limit) - G.t))}초`;
  if (g.over) txt = `${g.label}: ${H.goalDone ? '달성' : '실패'}`;
  ctx.font = `${Math.round(10 * s)}px G9`;
  ctx.textAlign = 'center';
  A.outline(txt, cv.width / 2, hudTop(cv) + 28 * s, g.over ? (H.goalDone ? '#9ae07a' : '#ff8a6a') : '#9ad8ff');
  const at = goalSpot();
  if (!at) return;
  const p = G.player, dx = at[0] - p.tx, dy = at[1] - p.ty;
  const sw = A.VW() / A.TILE / 2, sh = A.VH() / A.TILE / 2;
  if (Math.abs(dx) < sw - 0.5 && Math.abs(dy) < sh - 0.5) return;
  // how far on foot (the walled map's walk, else as the crow flies)
  const walk = G.arena && flowAt(at[0], at[1]) >= 0 ? flowAt(at[0], at[1]) : Math.round(hypot(dx, dy));
  const a = Math.atan2(dy, dx), cx = cv.width / 2, cy = cv.height / 2;
  const r = Math.min(cx / Math.abs(Math.cos(a) || 1e-6), cy / Math.abs(Math.sin(a) || 1e-6)) - 26 * s;
  const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = '#9ad8ff';
  ctx.strokeStyle = '#0a2030';
  ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(12 * s, 0); ctx.lineTo(-8 * s, -8 * s); ctx.lineTo(-4 * s, 0); ctx.lineTo(-8 * s, 8 * s); ctx.closePath();
  ctx.stroke(); ctx.fill();
  ctx.restore();
  ctx.font = `${Math.round(10 * s)}px G9`;
  ctx.textAlign = 'center';
  A.outline(`${walk}칸`, x - Math.cos(a) * 22 * s, y - Math.sin(a) * 16 * s + 4 * s, '#9ad8ff');
}

/** 모래폭풍 (아람 황무지): the light closes in and opens again while it lasts. */
function drawStorm(ctx, cv) {
  const G = A.G(), g = G.hunt && G.hunt.goal;
  if (!g || g.mode !== 'storm' || g.over) return;
  const k = 0.35 + 0.15 * Math.sin(G.t * 0.9);
  const gr = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * k * 0.6, cv.width / 2, cv.height / 2, cv.height * (k + 0.35));
  gr.addColorStop(0, 'rgba(150,110,50,0)');
  gr.addColorStop(1, 'rgba(150,110,50,0.88)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, cv.width, cv.height);
}

// ---------------- 부서지는 소품 (jars, barrels): broken by walking into them

function breakTick() {
  const G = A.G(), H = G.hunt, p = G.player;
  if (G.t - (H.brkT || 0) < 0.25) return;
  H.brkT = G.t;
  G.broken = G.broken || new Set();
  const list = A.propsNear(p.x, p.y);
  for (const b of list) {
    if (!/^(jar\d|field_barrel|house_barrel)$/.test(b.prop)) continue;
    const k = b.x + ',' + b.y;
    if (G.broken.has(k) || hypot(b.x - p.x, b.y - p.y) > 30) continue;
    G.broken.add(k);
    const r = Math.random();
    const more = H.paths.treasure ? 2 : 1;
    for (let i = 0; i < more; i++) G.drops.push({ x: b.x + i * 12, y: b.y, kind: r < 0.25 ? 'heal' : 'coin' });
    if (A.M().fx.h_kill) A.addFx('h_kill', b.x, b.y - 12, { scale: 0.5 });
    note('break');
  }
}

// ------------------------------------------------------------------ 실제 지도 전장 (P4)
//
// A ground with an arena (tools/yeon_grounds.py arena → assets/yhunt/, manifest yhunt) is fought on
// 연's own map of it, bounded: its walls, cliffs, bridges and lava hold the hero and the monsters
// (the wars' walk grid). The monsters find the hero by a flow field (a breadth-first search from
// the hero's tile, again only when that tile changes), are born on open tiles the hero can reach,
// and the camera stops at the map's edge.

const arenaBms = new Map();
function arenaStart(G, id = G.stage.id) {
  const M = A.M(), map = M.yhunt && M.yhunt[id];
  if (!map || A.settings().arena === false || (window.__dbgHunt && window.__dbgHunt.noarena)) return;
  let walk = new Uint8Array(map.cols * map.rows);
  map.walk.forEach((row, y) => { for (let x = 0; x < map.cols; x++) walk[y * map.cols + x] = row[x] === '.' ? 1 : 0; });
  // 넓은 사냥터 (영역형 2026-11-28): a small 연 map is joined to its own mirror across the edge where it opens most (the picture
  // meets itself there without a seam — the same pixels both sides of the line), once or twice, so there is room to roam.
  const mir = arenaMirror(map, walk);
  if (mir.x || mir.y) walk = mir.walk;
  const vm = mir.x || mir.y ? { ...map, cols: mir.cols, rows: mir.rows, w: mir.cols * A.TILE, h: mir.rows * A.TILE } : map;
  G.arena = { id, map: vm, src: map, mir, walk, flow: new Int16Array(vm.cols * vm.rows), at: -1 };
  // The pieces as decoded bitmaps, kept for the hunt (drawn from an <img> a piece was decoded
  // again whenever the browser had let it go: a long frame on a slow phone, as the wars found).
  // (game.js loadImage decodes each into a bitmap of its own; another ground's are let go)
  for (const k of Object.keys(A.images)) if (k.startsWith('yhunt/') && !k.startsWith(`yhunt/${id}_`)) A.picDrop(k);
  for (const pc of arenaPieces(id, map)) if (!A.images[pc.path]) A.loadImage(pc.path); // (ext: webp for the grounds since, repack_from_apk.py)
  const p = G.player, [sx, sy] = mir.x || mir.y ? [mir.vx(map.start[0]), mir.vy(map.start[1])] : map.start;
  p.x = sx * A.TILE + A.TILE / 2;
  p.y = sy * A.TILE + A.TILE - 6;
  A.heroTile();
  abyssStart(G); // 심연 개편: 빛 지도·봉인된 보스 방의 결계
}

// 이계의 도시 (2026-11-28, tools/city_assets.py): a ground stored as one small picture at its art's own pixels (yhunt base [w, h],
// px: screen px per art pixel, drawn nearest) laid out as its mirror pattern says (tile [nx, ny, h0]: nx by ny copies, mirrored
// left-right where i + h0 is odd and up-down where j is odd — each copy the mirror of its neighbour, so the seams meet; the walk
// grid is the whole). Every other ground: its chunks as before.
function arenaPieces(id, m) {
  const ext = m.ext || 'png', out = [];
  if (m.base) {
    const k = m.px || 1, w = m.base[0] * k, h = m.base[1] * k, [nx, ny, h0] = m.tile || [1, 1, 0];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) out.push({ path: `yhunt/${id}_base.${ext}`, x: i * w, y: j * h, w, h, fh: (i + h0) % 2, fv: j % 2, whole: true });
    return out;
  }
  for (let cy = 0; cy * m.chunk < m.h; cy++)
    for (let cx = 0; cx * m.chunk < m.w; cx++) out.push({ path: `yhunt/${id}_${cx}_${cy}.${ext}`, x: cx * m.chunk, y: cy * m.chunk });
  return out;
}
/** A whole piece drawn at its place (scaled, mirrored). */
function pieceDraw(g, im, pc, s = 1) {
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate((pc.x + (pc.fh ? pc.w : 0)) * s, (pc.y + (pc.fv ? pc.h : 0)) * s);
  g.scale(pc.fh ? -1 : 1, pc.fv ? -1 : 1);
  g.drawImage(im, 0, 0, pc.w * s, pc.h * s);
  g.restore();
}

function open(tx, ty) {
  const R = A.G().arena;
  if (!R) return true;
  const m = R.map;
  return tx >= 0 && ty >= 0 && tx < m.cols && ty < m.rows && R.walk[ty * m.cols + tx] === 1;
}

/** 이계의 도시 (2026-11-28, 보이는 곳 = 맞는 곳): is the straight way between two tiles open all along — every tile its line
 *  crosses open, and no corner cut between two closed ones? For the moves that carry a body more than a step at once (돌진·도약·
 *  끌어당김·밀쳐내기·보스 돌진): what they pass over must be ground, not a wall or a rooftop. True off an arena. */
function line(x0, y0, x1, y1) {
  if (!A.G().arena) return true;
  // (the body's footprint, 0.35 of a tile round its middle, sampled eight times a tile along the way: a way that only grazes a
  // wall's corner is shut too — the drawn glide passes through what the footprint touches)
  const n = Math.max(1, Math.ceil(hypot(x1 - x0, y1 - y0) * 8)), F = 0.35;
  for (let i = 1; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    if (!open(Math.round(x - F), Math.round(y - F)) || !open(Math.round(x + F), Math.round(y - F))
      || !open(Math.round(x - F), Math.round(y + F)) || !open(Math.round(x + F), Math.round(y + F))) return false;
  }
  return true;
}

/** The flow field to the hero, made again when the hero's tile changes. */
function flowFresh() {
  const G = A.G(), R = G.arena, m = R.map, p = G.player;
  const k = p.ty * m.cols + p.tx;
  if (R.at === k) return R.flow;
  R.at = k;
  const f = R.flow;
  f.fill(-1);
  // (A hero pressed onto a closed tile: the search starts from the open ones round it.) The queue kept on the arena.
  const q = R.flowQ && R.flowQ.length === m.cols * m.rows ? R.flowQ : (R.flowQ = new Int32Array(m.cols * m.rows));
  let h = 0, n = 0;
  for (let r = 0; r <= 3 && !n; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !open(p.tx + dx, p.ty + dy)) continue;
      const c = (p.ty + dy) * m.cols + p.tx + dx;
      if (f[c] < 0) { f[c] = r; q[n++] = c; }
    }
  while (h < n) {
    const c = q[h++], x = c % m.cols, y = (c - x) / m.cols, d = f[c] + 1;
    if (x > 0 && f[c - 1] < 0 && R.walk[c - 1]) { f[c - 1] = d; q[n++] = c - 1; }
    if (x < m.cols - 1 && f[c + 1] < 0 && R.walk[c + 1]) { f[c + 1] = d; q[n++] = c + 1; }
    if (y > 0 && f[c - m.cols] < 0 && R.walk[c - m.cols]) { f[c - m.cols] = d; q[n++] = c - m.cols; }
    if (y < m.rows - 1 && f[c + m.cols] < 0 && R.walk[c + m.cols]) { f[c + m.cols] = d; q[n++] = c + m.cols; }
  }
  return f;
}

function flowAt(tx, ty) {
  const R = A.G().arena;
  if (!open(tx, ty)) return -1;
  return flowFresh()[ty * R.map.cols + tx];
}

/** Toward the hero by the flow: the neighbours nearer, best first (null: not toward the hero). */
const DIR4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
function flowDirs(b, tx, ty) {
  const G = A.G();
  if (!G.arena || tx !== G.player.tx || ty !== G.player.ty) return null;
  const here = flowAt(b.tx, b.ty);
  if (here < 0) return null;
  // (the DIR4 pairs themselves, nearest first — a stable insertion, as the sort was: one small array a step, not nine; read only)
  const out = [];
  for (const D of DIR4) {
    const d = flowAt(b.tx + D[0], b.ty + D[1]);
    if (!(d >= 0 && d < here)) continue;
    let j = out.length;
    out.push(D);
    while (j > 0 && flowD[j - 1] > d) { out[j] = out[j - 1]; flowD[j] = flowD[j - 1]; j--; }
    out[j] = D; flowD[j] = d;
  }
  return out;
}
const flowD = new Int32Array(4);

/** A tile a monster may be born on: open, and within 25 steps of the hero. */
function reach(tx, ty) {
  const d = flowAt(tx, ty);
  return d >= 0 && d <= 25;
}

/** When the screen's rim is all wall: an open tile 7 to 18 steps away. */
function spawnTile() {
  const G = A.G(), R = G.arena, m = R.map, f = flowFresh();
  const at = c => { const x = c % m.cols; return [x, (c - x) / m.cols]; };
  for (let i = 0; i < 60; i++) {
    const c = Math.floor(Math.random() * m.cols * m.rows);
    if (f[c] >= 7 && f[c] <= 18 && A.free(...at(c))) return at(c);
  }
  // Few such tiles (a small deck): any free one the hero can reach, nearest past three steps.
  let best = -1;
  for (let c = 0; c < f.length; c++) if (f[c] >= 3 && (best < 0 || Math.abs(f[c] - 9) < Math.abs(f[best] - 9)) && A.free(...at(c))) best = c;
  return best >= 0 ? at(best) : null;
}

/** The camera held inside the map. */
function cam(camX, camY) {
  const G = A.G(), R = G.arena, VW = A.VW(), VH = A.VH();
  if (!R) return [camX, camY];
  const m = R.map;
  return [m.w <= VW ? Math.round((m.w - VW) / 2) : Math.max(0, Math.min(m.w - VW, camX)),
    m.h <= VH ? Math.round((m.h - VH) / 2) : Math.max(0, Math.min(m.h - VH, camY))];
}

/** 넓은 사냥터: a small map (fewer than ARENA_GROW.open open tiles) is joined to its own mirror across the side where it opens
 *  most — the picture meets itself on that line without a seam (the same pixels both sides). The line may stand up to
 *  ARENA_GROW.in tiles in from the edge (a crop's border of rock left out), and needs ARENA_GROW.edge open tiles on it to be a
 *  way through. Then the other way too while the ground is still small. Per axis: the source tiles [a, b) kept and which half
 *  is the mirror (first: the mirror on the left / top). */
export const ARENA_GROW = { open: 1500, edge: 3, in: 2 };
function arenaMirror(map, walk) {
  const C = map.cols, Rw = map.rows, none = { x: null, y: null, cols: C, rows: Rw, walk, C, R: Rw };
  let open = 0;
  for (let i = 0; i < walk.length; i++) open += walk[i];
  if (open >= ARENA_GROW.open || A.settings().bigMap === false || map.grow === false || map.base) return none; // (이계의 도시: its own mirror pattern)
  const at = (x, y) => walk[y * C + x];
  // the best line on each side: [open tiles on it, tiles trimmed]
  const side = (n, len, get) => {
    let best = [0, 0];
    for (let k = 0; k <= ARENA_GROW.in; k++) { let c = 0; for (let i = 0; i < len; i++) c += get(k, i); if (c > best[0]) best = [c, k]; }
    return best;
  };
  const S = {
    R: side(C, Rw, (k, i) => at(C - 1 - k, i)), L: side(C, Rw, (k, i) => at(k, i)),
    B: side(Rw, C, (k, i) => at(i, Rw - 1 - k)), T: side(Rw, C, (k, i) => at(i, k)),
  };
  const pick = sides => sides.filter(s => S[s][0] >= ARENA_GROW.edge).sort((a, b) => S[b][0] - S[a][0])[0];
  let first = pick(['R', 'L', 'B', 'T']);
  if (!first) return none;
  const axis = s => (s === 'R' || s === 'L' ? 'x' : 'y');
  const span = (s, n) => (s === 'R' || s === 'B' ? { a: 0, b: n - S[s][1], mirFirst: false } : { a: S[s][1], b: n, mirFirst: true });
  const out = { x: null, y: null, C, R: Rw };
  out[axis(first)] = span(first, axis(first) === 'x' ? C : Rw);
  if (open * 2 < ARENA_GROW.open) {
    const second = pick(axis(first) === 'x' ? ['B', 'T'] : ['R', 'L']);
    if (second) out[axis(second)] = span(second, axis(second) === 'x' ? C : Rw);
  }
  const ax = out.x, ay = out.y;
  out.cols = ax ? 2 * (ax.b - ax.a) : C;
  out.rows = ay ? 2 * (ay.b - ay.a) : Rw;
  // a tile of the joined ground → the source tile
  out.sx = x => { if (!ax) return x; const n = ax.b - ax.a, h = Math.floor(x / n), i = x - h * n; return (h === 0) === !ax.mirFirst ? ax.a + i : ax.b - 1 - i; };
  out.sy = y => { if (!ay) return y; const n = ay.b - ay.a, h = Math.floor(y / n), i = y - h * n; return (h === 0) === !ay.mirFirst ? ay.a + i : ay.b - 1 - i; };
  // the source tile → the joined ground (its unmirrored copy), for the start
  out.vx = x => (ax ? (ax.mirFirst ? ax.b - ax.a : 0) + x - ax.a : x);
  out.vy = y => (ay ? (ay.mirFirst ? ay.b - ay.a : 0) + y - ay.a : y);
  const w2 = new Uint8Array(out.cols * out.rows);
  for (let y = 0; y < out.rows; y++) for (let x = 0; x < out.cols; x++) w2[y * out.cols + x] = walk[out.sy(y) * C + out.sx(x)];
  out.walk = w2;
  return out;
}
/** The map's picture over (x0, y0, VW, VH) of the world (scale s), each half of a joined ground from the source, the mirrored
 *  one turned over (pic: a chunk's path to its image). */
function arenaPaint(g, R, x0, y0, VW, VH, pic, s = 1) {
  const m = R.src, c = m.chunk, T = A.TILE, mir = R.mir;
  // per axis: the halves [world start, source px start, source px end, mirrored]
  const halves = (ax, full) => {
    if (!ax) return [[0, 0, full, false]];
    const n = (ax.b - ax.a) * T, o = [[0, ax.a * T, ax.b * T, ax.mirFirst], [n, ax.a * T, ax.b * T, !ax.mirFirst]];
    return o;
  };
  const HX = halves(mir.x, m.w), HY = halves(mir.y, m.h), joined = !!(mir.x || mir.y);
  let ok = true;
  for (const [wy, sy0p, sy1p, fy] of HY) for (const [wx, sx0p, sx1p, fx] of HX) {
    const W = sx1p - sx0p, Hh = sy1p - sy0p;
    if (wx > x0 + VW || wx + W < x0 || wy > y0 + VH || wy + Hh < y0) continue;
    // the view's part of this half, in the half's own px (0..W), then in the source
    const u0 = Math.max(0, x0 - wx), u1 = Math.min(W, x0 + VW - wx), v0 = Math.max(0, y0 - wy), v1 = Math.min(Hh, y0 + VH - wy);
    const sx0 = fx ? sx1p - u1 : sx0p + u0, sx1 = fx ? sx1p - u0 : sx0p + u1, sy0 = fy ? sy1p - v1 : sy0p + v0, sy1 = fy ? sy1p - v0 : sy0p + v1;
    if (joined) {
      g.save();
      g.beginPath(); g.rect(wx * s, wy * s, W * s, Hh * s); g.clip();
      // source px → world: x = wx + (sx - sx0p), or mirrored wx + (sx1p - sx)
      g.translate((fx ? wx + sx1p : wx - sx0p) * s, (fy ? wy + sy1p : wy - sy0p) * s);
      g.scale(fx ? -1 : 1, fy ? -1 : 1);
    }
    for (let cy = Math.max(0, Math.floor(sy0 / c)); cy * c < Math.min(m.h, sy1); cy++)
      for (let cx = Math.max(0, Math.floor(sx0 / c)); cx * c < Math.min(m.w, sx1); cx++) {
        const im = pic(`yhunt/${R.id}_${cx}_${cy}.${m.ext || 'png'}`);
        if (!im || !im.width) { ok = false; continue; }
        const ix = Math.max(0, Math.floor(sx0 - cx * c)), iy = Math.max(0, Math.floor(sy0 - cy * c));
        const iw = Math.min(im.width - ix, Math.ceil(sx1 - cx * c - ix) + 1), ih = Math.min(im.height - iy, Math.ceil(sy1 - cy * c - iy) + 1);
        if (iw > 0 && ih > 0) g.drawImage(im, ix, iy, iw, ih, (cx * c + ix) * s, (cy * c + iy) * s, iw * s, ih * s);
      }
    if (joined) g.restore();
  }
  return ok;
}

/** The minimap's crowd: the 161 nearest (by steps) of the plain ones, picked again at most every 0.25 s (a sort of the whole
 *  crowd every frame before); a small crowd, all of it. */
const MM_NEAR = 161;
let mmNearG = null, mmNearAt = -1, mmNearList = [], mmKeys = new Float64Array(512);
function mmNear(G, p) {
  const es = G.enemies;
  if (es.length <= MM_NEAR) return es;
  if (G === mmNearG && G.t >= mmNearAt && G.t - mmNearAt < 0.25) return mmNearList;
  mmNearG = G; mmNearAt = G.t;
  if (mmKeys.length < es.length) mmKeys = new Float64Array(es.length * 2);
  // each plain one as (steps away) * 65536 + its place in the list: the 161 smallest found by quickselect, no sort, no garbage
  let n = 0;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.kind || e.dying || e.ally) continue;
    mmKeys[n++] = Math.round(Math.abs(e.tx - p.tx) + Math.abs(e.ty - p.ty)) * 65536 + i;
  }
  const out = mmNearList;
  out.length = 0;
  if (n > MM_NEAR) quickselect(mmKeys, n, MM_NEAR);
  for (let i = 0, k = Math.min(n, MM_NEAR); i < k; i++) out.push(es[mmKeys[i] % 65536]);
  return out;
}
/** Partly order a[0..n): its k smallest first (in no order). */
function quickselect(a, n, k) {
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const pv = a[(lo + hi) >> 1];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pv) i++;
      while (a[j] > pv) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k - 1 <= j) hi = j; else if (k - 1 >= i) lo = i; else break;
  }
}

/** 지붕 앞그림 (game.js overBodies): the 연 map's own box (x0, y0, w, h, its px before any mirror) into g; and where the map's
 *  parts lie in the world (넓은 사냥터: the halves joined to their mirrors) — the halves turned upside down are left out. */
function arenaSrcPaint(g, x0, y0, w, h) {
  const R = A.G().arena, m = R.src, c = m.chunk;
  let ok = true;
  for (let cy = Math.max(0, Math.floor(y0 / c)); cy * c < Math.min(m.h, y0 + h); cy++)
    for (let cx = Math.max(0, Math.floor(x0 / c)); cx * c < Math.min(m.w, x0 + w); cx++) {
      const path = `yhunt/${R.id}_${cx}_${cy}.${m.ext || 'png'}`, im = arenaBms.get(path) || A.images[path];
      if (!im || !im.width) { ok = false; continue; }
      const sx = Math.max(0, x0 - cx * c), sy = Math.max(0, y0 - cy * c);
      const sw = Math.min(im.width, x0 + w - cx * c) - sx, sh = Math.min(im.height, y0 + h - cy * c) - sy;
      if (sw > 0 && sh > 0) g.drawImage(im, sx, sy, sw, sh, cx * c + sx, cy * c + sy, sw, sh);
    }
  return ok;
}
function arenaViews() {
  const R = A.G().arena, m = R.src, T = A.TILE, mir = R.mir;
  if (R.views) return R.views;
  const halves = (ax, full) => (ax ? [[0, ax.a * T, ax.b * T, ax.mirFirst], [(ax.b - ax.a) * T, ax.a * T, ax.b * T, !ax.mirFirst]] : [[0, 0, full, false]]);
  const v = [];
  for (const [oy, sy0, sy1, fy] of halves(mir.y, m.h)) if (!fy) for (const [ox, sx0, sx1, fx] of halves(mir.x, m.w)) v.push({ ox, oy, sx0, sx1, sy0, sy1, fx });
  R.views = v;
  return v;
}
function drawMap(ctx, camX, camY) {
  const G = A.G(), R = G.arena, m = R.map, c = m.chunk;
  // Into the ground's buffer (game.js drawGroundCached): painted again only as the view leaves it.
  A.drawGroundCached(`hunt:${R.id}`, camX, camY, (g, x0, y0, VW, VH) => {
    if (m.base) { // (이계의 도시: one picture, mirrored by its own pattern)
      let ok = true;
      for (const pc of arenaPieces(R.id, m)) {
        if (pc.x > x0 + VW || pc.y > y0 + VH || pc.x + pc.w < x0 || pc.y + pc.h < y0) continue;
        const im = arenaBms.get(pc.path) || A.images[pc.path];
        if (!im || !im.width) { ok = false; continue; }
        pieceDraw(g, im, pc);
      }
      return ok;
    }
    return arenaPaint(g, R, x0, y0, VW, VH, im => arenaBms.get(im) || A.images[im]); // (넓은 사냥터: the joined halves)
  });
  abyssDraw(ctx, G, A.TILE, camX, camY, A.VW(), A.VH()); // 심연 개편: 닫힌 결계(붉은 빛의 벽 = 닫힌 칸)·봉인석 고리
  if (window.__dbgHunt && window.__dbgHunt.walls) {
    const VW = A.VW(), VH = A.VH();
    ctx.fillStyle = 'rgba(255,0,0,0.3)';
    for (let y = Math.max(0, Math.floor(camY / A.TILE)); y * A.TILE < camY + VH && y < m.rows; y++)
      for (let x = Math.max(0, Math.floor(camX / A.TILE)); x * A.TILE < camX + VW && x < m.cols; x++)
        if (!R.walk[y * m.cols + x]) ctx.fillRect(x * A.TILE, y * A.TILE, A.TILE, A.TILE);
  }
}

/**
 * (성능 점검 2026-12-16) The walled ground's minimap dots, taken down at 8 a second (the pace its kept picture had): the
 * crowd's places (the nearest 160, mmNear), the camps (place, size, colour), the strong and the boss, in the map's own px.
 */
const picIds = new WeakMap();
let picIdN = 0;
const picId = o => picIds.get(o) || (picIds.set(o, ++picIdN), picIdN);
const mmDotsAt = { G: null, at: -1e9, R: null, n: 0, xy: new Float64Array(0), camps: [], strong: [], boss: null };
function mmDots(G, p, R) {
  const D = mmDotsAt, now = performance.now();
  if (D.G === G && D.R === R && now - D.at < 125 && now >= D.at) return D;
  D.G = G; D.R = R; D.at = now;
  const near = mmNear(G, p);
  if (D.xy.length < near.length * 2) D.xy = new Float64Array(near.length * 2 + 64);
  let n = 0;
  for (const e of near) {
    if (e.kind || e.dying || e.ally || e.hp <= 0) continue; // (hp: one fallen since the pick, up to 0.25 s ago)
    D.xy[2 * n] = e.x; D.xy[2 * n + 1] = e.y; n++;
  }
  D.n = n;
  D.camps.length = 0;
  for (const c of (G.hunt && G.hunt.camps) || []) if (c.members.length) D.camps.push({ x: c.x, y: c.y, r: 2.2 + Math.min(4, c.members.length) * 0.45, col: c.aggro ? '#ff4a3a' : '#ffb040' });
  D.strong.length = 0;
  D.boss = null;
  for (const e of G.enemies) {
    if (e.kind && e.kind !== 'boss' && e.kind !== 'minion' && !e.dying) D.strong.push({ x: e.x, y: e.y, col: e.flee || e.kind === 'treasure' ? '#ffe070' : '#ff9a2a' });
    else if (e.kind === 'boss' && !D.boss) D.boss = { x: e.x, y: e.y };
  }
  return D;
}

/** The minimap's back: the ground's own picture small, its closed tiles a shade darker. */
function mmBackPaint(g, s, R) {
  const m = R.map;
  let ok = true;
  if (m.base) {
    for (const pc of arenaPieces(R.id, m)) {
      const im = A.images[pc.path];
      if (!im || !im.width) { ok = false; continue; }
      pieceDraw(g, im, pc, s);
    }
  } else ok = arenaPaint(g, R, 0, 0, m.w, m.h, path => A.images[path], s);
  if (A.mmShadeClosed) A.mmShadeClosed(g, R.walk, m.cols, m.rows, A.TILE * s, 0.4); // (6차 성능: 한 장으로)
  else {
    g.fillStyle = 'rgba(0,0,0,0.4)';
    const ts = A.TILE * s;
    for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) if (!R.walk[y * m.cols + x]) g.fillRect(x * ts, y * ts, ts + 0.5, ts + 0.5);
  }
  return ok;
}
/** (사냥터 진입 끊김 2차 2026-12-18) The minimap's back painted in the entry's wait (game.js goHunt), its pieces in: it was the
 *  first frame's largest single piece (×4: 50~70 ms of a 270~620 ms frame). The ground as arenaStart lays it out; not a ground
 *  with a gate (심연: its key carries the gate's state, set as the run starts). */
function mmWarm(stage) {
  const M = A.M(), id = stage.arena || stage.id, map = M.yhunt && M.yhunt[id];
  if (!map || map.gate || A.settings().arena === false || (window.__dbgHunt && window.__dbgHunt.noarena)) return;
  let walk = new Uint8Array(map.cols * map.rows);
  map.walk.forEach((row, y) => { for (let x = 0; x < map.cols; x++) walk[y * map.cols + x] = row[x] === '.' ? 1 : 0; });
  const mir = arenaMirror(map, walk);
  if (mir.x || mir.y) walk = mir.walk;
  const vm = mir.x || mir.y ? { ...map, cols: mir.cols, rows: mir.rows, w: mir.cols * A.TILE, h: mir.rows * A.TILE } : map;
  const R = { id, map: vm, src: map, mir, walk };
  A.mmBackOf(`hunt:${id}:0`, vm.w, vm.h, (g, s) => mmBackPaint(g, s, R));
}
// The walled ground's minimap (사용자 2026-11-28: 지형이 생긴 사냥터에 접었다 펼 수 있는 미니맵, 목표 위치와 연동). At the top right,
// as 연's own (its pickup list stands under it): the ground's own picture small, the closed ground a shade darker, the
// objective (goalSpot: a gold diamond, throbbing — the same place the edge arrow points to), the boss (violet), the
// champions and lieutenants (orange), the monsters (small red), the screen's frame and the hero. 접기 · 작게 · 크게 and the
// zoom are game.js's (mmFrame / mmChrome). Returns how far down it reaches (canvas px), for what stands under it.
function minimap(ctx, cv) {
  const G = A.G(), R = G.arena;
  if (!R || (window.__dbgHunt && window.__dbgHunt.nomm)) return 0;
  const m = R.map, d = cv.width / (A.boxOf(cv).width || cv.width), v = A.mmView('hunt');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // (크게: no lower than the keys at the right — 질주·속도 — leave room for its own keys under it; clear of the 상태창 tab)
  const room = A.mmRoom('right');
  if (v.mode === 'fold') { G.mmBig = 0; const b = A.mmFoldTab('hunt', cv.width - 8 * d - room.pad, 4 * d, true); ctx.restore(); return b; }
  const bigH = Math.max(80 * d, Math.min(230 * d, room.floor - 6 * d - (A.MM_KEY_H + 10) * d));
  const maxW = (v.mode === 'big' ? 300 : 116) * d, maxH = v.mode === 'big' ? bigH : 92 * d, k = Math.min(maxW / m.w, maxH / m.h);
  const w = m.w * k, h = m.h * k, r = { x: cv.width - w - 10 * d - room.pad, y: 6 * d, w, h, d };
  const p = G.player, T = A.mmFrame('hunt', r, m.w, m.h, p.x, p.y);
  // (the key carries the gate's state: the back is painted again when the 심연 gate opens, its tiles no longer drawn as wall)
  const gk = R.gate ? (R.gate.open ? 2 : 1) : 0;
  if (R.mmKeyG !== gk || !R.mmKey) { R.mmKeyG = gk; R.mmKey = `hunt:${R.id}:${gk}`; }
  const bg = A.mmBackOf(R.mmKey, m.w, m.h, (g, s) => mmBackPaint(g, s, R));
  const TL = A.TILE, X = tx => T.X((tx + 0.5) * TL), Y = ty => T.Y((ty + 0.5) * TL);
  const dot = (px, py, col, s, diamond, g = ctx) => {
    g.fillStyle = '#000';
    if (diamond) {
      g.beginPath(); g.moveTo(px, py - s - d); g.lineTo(px + s + d, py); g.lineTo(px, py + s + d); g.lineTo(px - s - d, py); g.fill();
      g.fillStyle = col;
      g.beginPath(); g.moveTo(px, py - s); g.lineTo(px + s, py); g.lineTo(px, py + s); g.lineTo(px - s, py); g.fill();
      return;
    }
    g.fillRect(px - s / 2 - d * 0.5, py - s / 2 - d * 0.5, s + d, s + d);
    g.fillStyle = col;
    g.fillRect(px - s / 2, py - s / 2, s, s);
  };
  // (성능 점검 2026-12-16) The back (the ground's picture, its frame): kept (game.js mmLayer), painted again only as the window
  // moves. The crowd, the camps, the strong and the boss: where they stood taken down at 8 a second (mmDots), as the kept
  // picture had them, and drawn over the back every frame, the crowd as one path. The whole had been one picture painted
  // again at 8 a second: its painting and handing over cost more (0.7 to 1 ms a frame at a slow phone's speed) than these
  // few hundred small squares. The objective, the screen's frame and the hero over it every frame, as before.
  // (the back's key carries which picture of the ground it drew: mmBackOf gives a new one as its pieces come in, then its bitmap)
  const paintBack = ctx => A.mmBackDraw(T, bg, 0.9, ctx);
  A.mmLayer('hunt', r.x - 3.5 * d, r.y - 3.5 * d, r.w + 7 * d, r.h + 7 * d, `${R.mmKey}|${v.mode}|${T.k}|${T.x0}|${T.y0}|${r.w}|${r.h}|${d}|${bg.width}|${picId(bg)}`, paintBack, 1000);
  ctx.imageSmoothingEnabled = true; // (as mmBackDraw left it)
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  const D = mmDots(G, p, R);
  // (the crowd as small red points, the nearest 160 at most; the strong over them)
  ctx.fillStyle = '#d83a2a';
  ctx.beginPath();
  for (let i = 0; i < D.n; i++) ctx.rect(T.X(D.xy[2 * i]) - d, T.Y(D.xy[2 * i + 1]) - d, 2 * d, 2 * d);
  ctx.fill();
  for (const c of D.camps) {
    const x = X(c.x), y = Y(c.y), cr = c.r * d;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(x, y, cr + d, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.col;
    ctx.beginPath(); ctx.arc(x, y, cr, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of D.strong) dot(T.X(e.x), T.Y(e.y), e.col, 3 * d, false);
  if (D.boss) dot(T.X(D.boss.x), T.Y(D.boss.y), '#e060ff', 5 * d, true);
  // The objective, where the edge arrow points: a gold diamond, throbbing, and a ring round it in 크게.
  const gs = goalSpot();
  if (gs) {
    const pulse = 1 + 0.25 * Math.sin(G.t * 6);
    dot(X(gs[0]), Y(gs[1]), '#ffd84a', 4.5 * d * pulse, true);
    if (v.mode === 'big') { ctx.strokeStyle = 'rgba(255,216,74,0.8)'; ctx.lineWidth = d; ctx.beginPath(); ctx.arc(X(gs[0]), Y(gs[1]), 9 * d * pulse, 0, Math.PI * 2); ctx.stroke(); }
  }
  const VW = A.VW(), VH = A.VH(), [cx0, cy0] = G.camAt || cam(p.x - VW / 2, p.y - 30 - VH / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = d;
  ctx.strokeRect(T.X(cx0), T.Y(cy0), VW * T.k, VH * T.k);
  if (!G.dead && (Math.floor(performance.now() / 400) % 2 === 0 || v.mode === 'big')) dot(T.X(p.x), T.Y(p.y - 10), '#fff', 4 * d);
  ctx.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  A.mmChrome(T, gs ? '◆ 목표' : '');
  ctx.restore();
  // (5차 점검: 크게 연 지도 위에 연속 처치와 획득 줄이 겹쳐 그려지고, 지도 단추 줄과 같은 높이에 글이 걸렸다. 이제 그 아래로)
  G.mmBig = v.mode === 'big' ? r.x : 0;
  return r.y + h + (A.MM_KEY_H + 7) * d;
}

/** Monsters stuck in place five seconds (walled off): moved to an open tile near the hero. */
function unstick() {
  const G = A.G(), R = G.arena;
  if (!R || G.t - (R.stuckT || 0) < 1) return;
  R.stuckT = G.t;
  let stuck = 0;
  for (const e of G.enemies) {
    if (e.kind === 'boss' || e.goal || (e.camp && !e.camp.aggro)) continue; // (영역형: a camp keeps its place)
    const k = e.tx * 4096 + e.ty;
    if (e.lastK !== k) { e.lastK = k; e.lastKt = G.t; continue; }
    if (G.t - e.lastKt < 5 || flowAt(e.tx, e.ty) <= 1) continue;
    stuck++;
    const at = spawnTile();
    if (at) { A.relocate(e, at); e.lastKt = G.t; }
  }
  R.stuck = (R.stuck || 0) + stuck;
}

// ------------------------------------------------------------------ 조명·분위기 (P5)
//
// Each group's light (the dark round the hero, with holes of light at the lit objectives and the
// hero), its colour, and its weather: 연's own particle pictures (FXs.unity3d: weather_snow,
// csg04_rain, bubble_blue, csg04_leaf, weather_tachukbo, fog3 → assets/yamb/, tools/yeon_grounds.py
// ambient) drifting over the field, or the abyss's embers (k_ab_embers). The dark is drawn at a
// fifth of the screen every third frame and stretched, as the abyss's is.

const AMBIENT = {
  cave: { light: 0.8 }, house: { light: 0.7 }, abyss: { light: 1 },
  plain: { light: 1, tint: 'rgba(255,170,90,0.07)', fx: 'dust' },
  snow: { light: 1, tint: 'rgba(225,238,255,0.10)', fx: 'snow' },
  sea: { light: 0.85, tint: 'rgba(30,150,170,0.12)', fx: 'bubble' },
  isle: { light: 0.95, tint: 'rgba(90,200,80,0.06)', fx: 'leaf' },
  newisle: { light: 0.95 },
  hell: { light: 0.75, tint: 'rgba(230,50,20,0.12)', fx: 'embers', edge: 'rgba(200,30,0,0.35)' },
  sky: { light: 0.9, tint: 'rgba(255,140,40,0.10)', fx: 'leaf' },
  city: { light: 0.95, tint: 'rgba(80,140,255,0.06)' },
};
const AMBIENT_GROUND = {
  haunt: { light: 0.6 }, skull: { light: 0.6 }, fox: { light: 0.6 }, volcano: { fx: 'embers', light: 0.8, tint: 'rgba(230,70,20,0.10)' },
  haya: { fx: 'embers' }, hanbing: { fx: 'snow', tint: 'rgba(200,225,255,0.14)' }, jagwi: { fx: 'rain', light: 0.8 }, lobi: { fx: 'rain' },
  aram: { fx: 'dust' }, wolf: { light: 0.65, fx: null }, deepsea: { light: 0.7 }, tagye: { light: 0.65 }, yogoe: { light: 0.7 },
  musin: { light: 0.85 }, royal: { light: 0.9 }, murim: { light: 0.95 }, novice: { light: 1 }, japan: { fx: 'leaf' },
  haewol: { light: 0.7, fx: null, tint: 'rgba(60,80,200,0.10)' }, sahwido: { fx: 'dust', tint: 'rgba(255,140,50,0.08)' },
  sh_rift: { light: 0.8, fx: 'dust', tint: 'rgba(90,70,200,0.10)' }, sh_beach: { light: 0.8, fx: 'embers', tint: 'rgba(220,40,30,0.10)' },
  sh_grave: { light: 0.65, fx: null, tint: 'rgba(40,120,110,0.10)' }, sh_afterlife: { light: 0.6, fx: 'embers', tint: 'rgba(120,60,200,0.12)' },
  ct_outskirts: { light: 0.9, fx: 'leaf', tint: 'rgba(255,150,60,0.06)' }, ct_ruins: { light: 0.85, fx: 'dust' },
  ct_front: { light: 0.9, fx: 'dust', tint: 'rgba(200,180,120,0.06)' }, ct_downtown: { light: 0.95, fx: null, tint: 'rgba(80,140,255,0.08)' },
  ab_cathedral: { fx: 'embers' },
  // 천축과 서라벌: 샘골 모래 바람, 사원 밀림의 잎, 수미산 하늘길은 밝은 금빛(빛의 땅), 토함산 눈, 황룡사 재, 월성 밤
  in_oasis: { fx: 'dust', tint: 'rgba(255,150,60,0.08)' }, in_naga: { light: 0.85, fx: 'leaf', tint: 'rgba(40,140,90,0.08)' },
  in_deva: { light: 1, fx: 'snow', tint: 'rgba(255,236,180,0.10)' }, sr_toham: { fx: 'snow' },
  sr_hwangnyong: { light: 0.9, fx: 'embers', tint: 'rgba(230,140,60,0.06)' }, sr_wolseong: { light: 0.75, fx: null, tint: 'rgba(60,70,140,0.10)' },
  // 백귀야행: 기묘한 숲 붉은 잎, 검은 해변 밤, 기괴한 숲 포자 먼지, 영혼 바다 물방울(어둠)
  bg_strange: { light: 0.8, fx: 'leaf', tint: 'rgba(200,40,60,0.08)' }, bg_black: { light: 0.7, fx: null, tint: 'rgba(30,30,70,0.12)' },
  bg_bizarre: { light: 0.75, fx: 'dust', tint: 'rgba(120,60,160,0.10)' }, bg_soulsea: { light: 0.6, fx: 'bubble', tint: 'rgba(30,90,160,0.14)' },
  // 천축 깊은 곳: 모래폭풍 먼지, 별빛 모래 밤빛, 성소의 불티
  in_sandstorm: { light: 0.85, fx: 'dust', tint: 'rgba(200,160,90,0.14)' }, in_svarga: { light: 0.7, fx: null, tint: 'rgba(90,60,170,0.12)' },
  in_shiva: { light: 0.75, fx: 'embers', tint: 'rgba(230,80,30,0.10)' },
};
const AMB_PIC = { snow: 'weather_snow', rain: 'csg04_rain', dust: 'weather_tachukbo', bubble: 'bubble_blue', leaf: 'csg04_leaf' };

function ambientOf(G) {
  const gr = ground(G).group;
  return Plus.ambient(G, { ...(AMBIENT[gr] || { light: 1 }), ...(AMBIENT_GROUND[G.stage.id] || {}) }); // (성탄: 눈)
}

let shade = null, shadeN = 0, shadeBig = null;
const patterns = {};

function ambPic(name) {
  const im = A.images[`yamb/${name}.png`];
  return im && im.width ? im : null;
}

/** The light and the weather, over the field and under the screen's own marks. */
function ambient(ctx, cv, camX, camY) {
  const G = A.G();
  if (!G.hunt || G.stage.abyss || (window.__dbgHunt && window.__dbgHunt.noamb)) return;
  const am = G.hunt.amb || (G.hunt.amb = ambientOf(G));
  const Z = A.Z(), p = G.player, t = G.t;
  // The weather layer: a tile of 연's particles scrolled over the screen.
  const name = AMB_PIC[am.fx];
  if (name && (am.fx === 'snow' || am.fx === 'rain' || am.fx === 'dust')) {
    const im = ambPic(name);
    if (im) {
      const pat = patterns[name] || (patterns[name] = ctx.createPattern(im, 'repeat'));
      const v = am.fx === 'rain' ? [-40, 520] : am.fx === 'snow' ? [18, 46] : [70, 8];
      const ox = ((camX * Z * 0.6 + t * v[0]) % im.width + im.width) % im.width, oy = ((camY * Z * 0.6 + t * v[1]) % im.height + im.height) % im.height;
      ctx.save();
      ctx.globalAlpha = am.fx === 'dust' ? 0.55 : am.fx === 'rain' ? 0.5 : 0.75;
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(-ox, -oy);
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, cv.width + im.width, cv.height + im.height);
      ctx.restore();
    }
  } else if (am.fx === 'bubble' || am.fx === 'leaf') {
    // A few drifting pieces: bubbles rising, leaves falling across.
    const im = ambPic(name);
    if (im) {
      const n = 9;
      ctx.save();
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < n; i++) {
        const seed = i * 97.3, sp = am.fx === 'bubble' ? -28 - (i % 3) * 9 : 26 + (i % 4) * 7;
        const x = ((seed * 37 + t * (am.fx === 'leaf' ? 22 : 4) + Math.sin(t * 0.8 + i) * 18) % cv.width + cv.width) % cv.width;
        const y = ((seed * 53 + t * sp * Z / 3) % cv.height + cv.height) % cv.height;
        if (am.fx === 'bubble') { const s = (10 + (i % 3) * 5) * Z / 3; ctx.drawImage(im, x, y, s, s); }
        else { const f = i % 8, fx = (f % 4) * 32, fy = Math.floor(f / 4) * 32, s = 14 * Z / 3; ctx.drawImage(im, fx, fy, 32, 32, x, y, s, s); }
      }
      ctx.restore();
    }
  } else if (am.fx === 'embers' && A.M().fx.k_ab_embers && t - (G.hunt.embT || 0) > 0.35 && A.fxBudget('amb', 4)) {
    G.hunt.embT = t;
    A.addFx('k_ab_embers', p.x + (Math.random() - 0.5) * A.VW(), p.y + (Math.random() - 0.5) * A.VH(), { scale: 0.8 });
  }
  // The colour, the dark with its holes of light and the edge: drawn together at a fifth of the
  // screen every third frame, one stretched picture a frame (each full-screen fill costs a phone).
  const dark = Math.max(1 - (am.light ?? 1), G.hunt.dimUntil > t ? 0.55 : 0); // (huntmore.js 원귀의 곡소리: 잠시 어둠)
  if (dark <= 0.02 && !am.tint && !am.edge) return;
  const q = 5, w = Math.ceil(cv.width / q), h = Math.ceil(cv.height / q);
  if (!shade || shade.width !== w || shade.height !== h) { shade = document.createElement('canvas'); shade.width = w; shade.height = h; shadeN = 0; }
  const D = window.__dbgHunt || {};
  // (6차 성능: 화면 크기 그림(shadeBig, 2400×1080)에 늘려 두고 매 프레임 통째로 베끼던 것 — GPU 캔버스면 1/3 프레임마다 10 MB를 올리고
  //  매 프레임 전체 화면 합성. 이제 1/5 크기 그대로를 매 프레임 늘려 그린다: 부드러운 그늘이라 보기엔 같다. __shadeBig: 옛 길)
  const big = window.__shadeBig;
  if (big && (!shadeBig || shadeBig.width !== cv.width || shadeBig.height !== cv.height)) {
    shadeBig = document.createElement('canvas');
    shadeBig.width = cv.width;
    shadeBig.height = cv.height;
    shadeN = 0;
  }
  if (shadeN++ % 3 === 0) {
    const g = shade.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    if (dark > 0.02) {
      g.fillStyle = `rgba(0,0,0,${Math.min(0.85, dark * 1.6)})`;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r) => {
        const gr = g.createRadialGradient(x, y, r * 0.25, x, y, r);
        gr.addColorStop(0, 'rgba(0,0,0,1)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      };
      const sx = x => (x - camX) * Z / q, sy = y => (y - camY) * Z / q;
      hole(sx(p.x), sy(p.y - 22), h * 0.62);
      const gl = G.hunt.goal, T = A.TILE;
      for (const l of (gl && gl.lit) || []) hole(sx(l[0] * T + T / 2), sy(l[1] * T + T / 2), h * 0.3);
      if (gl && (gl.kind === 'survive' || gl.kind === 'defend')) for (const it of gl.items) hole(sx(it.at[0] * T + T / 2), sy(it.at[1] * T + T / 2), h * 0.28);
      g.globalCompositeOperation = 'source-over';
    }
    if (am.tint) { g.fillStyle = am.tint; g.fillRect(0, 0, w, h); }
    if (am.edge) {
      const gr = g.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, hypot(w, h) / 2);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, am.edge);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    // Stretched to the screen's size here, once in three frames; each frame copies it as it is
    // (a stretch with smoothing over the whole screen every frame cost as much as the ground).
    if (big) {
    const b = shadeBig.getContext('2d');
    b.clearRect(0, 0, cv.width, cv.height);
    b.imageSmoothingEnabled = !D.shadeNN;
    b.imageSmoothingQuality = 'low';
    b.drawImage(shade, 0, 0, cv.width, cv.height);
    }
  }
  if (D.noshade) return;
  if (big) { ctx.drawImage(shadeBig, 0, 0); return; }
  const sm = ctx.imageSmoothingEnabled, sq = ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled = !D.shadeNN;
  ctx.imageSmoothingQuality = 'low';
  ctx.drawImage(shade, 0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = sm;
  ctx.imageSmoothingQuality = sq;
}

/** The weather's pictures, asked for at the start of a hunt. */
function ambientLoad(G) {
  const am = ambientOf(G), name = AMB_PIC[am.fx];
  if (name && (A.M().yamb || []).includes(name) && !A.images[`yamb/${name}.png`]) A.loadImage(`yamb/${name}.png`);
}

// ------------------------------------------------------------------ 사냥 사건 2 (2026-12-11 게임성 점검)
//
// 판마다 결이 다르게, 그리고 영웅이 움직일 까닭이 있게:
//   저주 제단 — 4~6칸 앞에 선다. 그 둘레에 2초 서 있으면 규약 하나가 켜지고(몬스터가 세지는 만큼 보상도) 상자 둘. 20초 그대로 두면 사라진다.
//   사당 축복 — 몰이 파도 뒤 숨 돌릴 때 이따금 사당 셋. 하나를 밟으면 30초 축복(폭주, 질주 대기 절반, 속성 반응 두 배), 나머지는 꺼진다.
//   현상수배 — 속성 둘 붙은 이름난 정예. 25초 안에 잡으면 보상 두 배, 못 잡으면 보물 도깨비처럼 달아난다.
//   사건 패 — 빈틈을 메우는 사건이 판마다 섞인 순서로 나오고, 정예·우두머리가 오는 토벌도 자리도 조금씩 흔들린다.
//   부적 — 정예·우두머리가 이따금 떨군다. 빨려 오지 않으니 걸어가 밟아야: 흡입(떨어진 것 모두 끌어옴), 천벌(화면 안 잡몹을 친다).
//   합격기 — 계열이 다른 두 기술(data.js COMBOS)을 둘 다 4단 넘게 올리면 깨어나, 둘이 1.5초 안에 잇달아 나가면 한 번 더 크게 터진다.
// 모든 그림은 있는 것(소품 war_altar·war_brazier·war_lantern·war_seal, 물건 그림, 기술 그림)을 그대로 쓴다.
export const EV = {
  deck: ['champ', 'treasure', 'altar', 'shrine', 'bounty', 'ambush', 'champ', 'treasure'],
  jitter: { champ: 0.06, mini: 0.05, gap: 3 },
  altar: { r: [4, 6], ring: 1.4, hold: 2, life: 20, chests: 2 },
  shrine: { chance: 0.4, life: 12, ring: 0.9, again: 50 },
  bless: { sec: 30, dash: 0.5, react: 2, names: { fury: '분노의 축복', wind: '바람의 축복', elem: '조화의 축복' } },
  bounty: { sec: 25, hp: 2.5, scale: 1.3, flee: 6 },
  charm: { champ: 0.08, mini: 0.35, life: 25, max: 2, r: 0.9 },
  combo: { lv: 4, win: 1.5, cd: 3, k: 2.2, r: 2 },
};
const SHRINES = [
  { k: 'fury', name: '분노의 사당', prop: 'war_brazier', col: '#ff9a5a', say: '30초 동안 폭주합니다.', short: '30초 폭주' },
  { k: 'wind', name: '바람의 사당', prop: 'war_lantern', col: '#9ae8ff', say: '30초 동안 질주를 두 배로 자주 쓸 수 있습니다.', short: '30초 질주 대기 절반' },
  { k: 'elem', name: '조화의 사당', prop: 'war_seal', col: '#c8a0ff', say: '30초 동안 속성 반응의 힘이 두 배가 됩니다.', short: '30초 속성 반응 두 배' },
];
const CHARM_NAME = { pull: '흡입 부적', smite: '천벌 부적' };
const CHARM_ITEM = { pull: 'magnet', smite: 'm_scroll' };

/** A run's own rhythm: the deck shuffled, the champions' and leaders' marks shaken a little, the gap too. */
function eventsStart(H) {
  const J = EV.jitter, sh = (v, k) => Math.max(0.05, Math.min(0.95, v + (Math.random() * 2 - 1) * k));
  H.deck = shuffle(EV.deck.slice());
  Plus.deck(H); // (성탄 사건 한 장)
  More.deck(H); // (땅의 사건 한 장)
  H.champsAt = H.champsAt.map(v => sh(v, J.champ)).sort((a, b) => a - b);
  H.minisAt = H.minisAt.map(v => sh(v, J.mini)).sort((a, b) => a - b);
  H.ticks = H.champsAt.concat(H.minisAt); // (토벌도 띠의 눈금: 이 판의 흔든 자리 — 전에는 흔들기 전 값을 그려 눈금과 실제 출현이 어긋남)
  H.gap = PACE.gap + Math.round((Math.random() * 2 - 1) * J.gap);
  H.charms = [];
  H.combo = { woke: {}, last: {}, cd: 0, chk: 0, fired: 0 };
}

/** The next gap event off the deck (once through, shuffled again; one altar a run). */
function deckDraw(H) {
  const w = More.deckDraw(H); // (현상수배 방: 오늘의 현상범이 이 땅이면 둘째 막의 첫 사건으로)
  if (w) return w;
  if (!H.deck || !H.deck.length) H.deck = shuffle(EV.deck.filter(k => k !== 'altar' || !H.altarUsed));
  let k = H.deck.shift();
  if (k === 'altar' && (H.altarUsed || H.act < 2)) k = 'champ';
  if ((k === 'shrine' && (H.shrines || H.act < 2)) || (k === 'bounty' && H.bounty)) k = 'champ';
  return k;
}

function gapEvent(k) {
  const G = A.G(), H = G.hunt;
  if (k === 'treasure' && H.treasures < 4) { H.treasures++; goblin(); }
  else if (k === 'altar') altar();
  else if (k === 'shrine') shrines();
  else if (k === 'bounty') { if (!More.wanted()) bounty(); }
  else if (k === 'local') { if (!More.localEvent()) champs(); }
  else if (k === 'ambush') ambushPack();
  else if (k === 'xmas') { if (!Plus.xmas()) champs(); }
  else champs();
}

// ---------------- 저주 제단

function altar() {
  const G = A.G(), H = G.hunt, R = EV.altar;
  H.altarUsed = true;
  H.altar = { at: spotNear(R.r[0], R.r[1]), until: G.t + R.life, hold: 0 };
  A.say('저주 제단이 솟았습니다. 그 곁에 2초 서 있으면 규약이 걸리는 대신 보상이 커지고 상자 둘을 받습니다.', 'warn');
  A.banner('저주 제단');
  note('event:altar');
}

function altarTick(dt) {
  const G = A.G(), H = G.hunt, al = H.altar, R = EV.altar;
  if (G.t >= al.until || H.warnAt !== null) {
    H.altar = null;
    A.lootFeed('저주 제단이 사그라졌습니다');
    return;
  }
  const inside = inRing(al.at, R.ring);
  al.hold = inside ? al.hold + dt : Math.max(0, al.hold - dt * 2);
  al.inside = inside;
  if (al.hold < R.hold) return;
  H.altar = null;
  const [x, y] = ringAt(al.at);
  const id = pactTake();
  A.banner(id ? `저주 수락: ${A.PACTS[id].name}` : '저주 수락');
  if (!id) A.say('더 걸 규약이 없어 상자만 받습니다.', 'sys');
  for (let i = 0; i < R.chests; i++) G.drops.push({ x: x + (i ? 18 : -18), y: y + 10, kind: 'chest' });
  if (A.M().fx['44']) A.addFx('44', x, y - 20, { scale: 0.9 });
  G.shake = Math.max(G.shake || 0, 0.25);
  const au = A.audio();
  if (au) au.play('chest');
  note('event:altar:take');
}

// ---------------- 사당 축복

function shrines() {
  const G = A.G(), H = G.hunt;
  if (H.shrines || G.t < (H.shrineAgain || 0)) return false;
  const spots = [];
  for (let i = 0; i < 12 && spots.length < 3; i++) {
    const at = spotNear(3, 5);
    if (!spots.some(o => Math.abs(o[0] - at[0]) + Math.abs(o[1] - at[1]) < 3)) spots.push(at);
  }
  if (spots.length < 3) return false;
  H.shrineAgain = G.t + EV.shrine.again;
  H.shrines = shuffle(SHRINES.slice()).map((d, i) => ({ d, at: spots[i] }));
  H.shrineUntil = G.t + EV.shrine.life;
  A.say('사당 셋이 나타났습니다. 하나를 골라 밟으면 30초 동안 축복을 받습니다.', 'sys');
  A.banner('사당 셋 중 하나');
  note('event:shrine');
  return true;
}

function shrineTick() {
  const G = A.G(), H = G.hunt;
  if (G.t >= H.shrineUntil) { H.shrines = null; return; }
  for (const s of H.shrines) {
    if (!inRing(s.at, EV.shrine.ring)) continue;
    H.shrines = null;
    bless(s.d);
    const [x, y] = ringAt(s.at);
    if (A.M().fx.h_levelup) A.addFx('h_levelup', x, y, { anchor: 'bottom' });
    return;
  }
}

function bless(d) {
  const G = A.G(), H = G.hunt, B = EV.bless;
  H.bless = { k: d.k, until: G.t + B.sec };
  if (d.k === 'fury') {
    const m = mo();
    m.tier = 4;
    m.best = 4;
    m.frenzy = G.t + B.sec;
    m.frenzyAgain = G.t + B.sec + FRENZY_GAP;
    m.dropAt = G.t;
  }
  if (d.k === 'wind') G.dashReady = Math.min(G.dashReady || 0, G.t);
  A.banner(B.names[d.k]);
  A.say(`${d.name}: ${d.say}`, 'sys');
  const au = A.audio();
  if (au) au.play('levelup');
  note('event:bless:' + d.k);
}

/** 사당 축복 k is on now. */
function blessOn(k) {
  const G = A.G(), b = G && G.hunt && G.hunt.bless;
  return !!(b && b.k === k && b.until > G.t);
}

// ---------------- 현상수배 정예

function bounty() {
  const G = A.G(), H = G.hunt, B = EV.bounty;
  const a = affixOf(G) || 'swift', a2 = affixOf(G, a);
  const e = A.addEnemy(A.pickMonster(true), 'champ', { name: '정예', scale: B.scale }, ++G.packs, spotNear(5, 7));
  if (!e) return champs();
  affix(e, a);
  affix(e, a2);
  e.name = `현상수배 ${e.name}`;
  e.hp = e.maxHp = e.maxHp * B.hp;
  e.bountyT = G.t + B.sec;
  e.noticed = true;
  H.bounty = e;
  A.banner(`현상수배: ${e.name.slice(5)}`);
  A.say(`현상수배 정예가 나타났습니다! ${B.sec}초 안에 잡으면 보상이 두 배입니다.`, 'warn');
  note('elite:bounty');
}

function bountyTick() {
  const G = A.G(), H = G.hunt, e = H.bounty;
  if (e.hp <= 0 || !G.enemies.includes(e)) { H.bounty = null; return; }
  if (!e.flee && G.t >= e.bountyT) {
    // gone over its time: it runs as the 보물 도깨비 runs (game.js: e.flee), out of the hunt in a few seconds
    e.flee = G.t + EV.bounty.flee;
    e.stepTime = Math.min(e.stepTime, 0.3);
    e.windup = 0;
    A.say('현상수배 정예가 달아납니다! 서두르세요.', 'warn');
    note('elite:bounty:flee');
  }
}

/** The named one fell: in time, its spoils twice over (another roll of materials, a chest, coins). */
function bountyDeath(e) {
  const G = A.G(), H = G.hunt;
  H.bounty = null;
  if (e.flee) { A.lootFeed('현상수배 정예를 늦게 잡았습니다'); return; }
  A.rollMats(e);
  A.rollMats(e);
  G.drops.push({ x: e.x, y: e.y + 12, kind: 'chest' });
  for (let i = 0; i < 5; i++) G.drops.push({ x: e.x + (i - 2) * 14, y: e.y - 6, kind: 'coin' });
  gain(PACE.champ * 2);
  A.banner('현상수배 완료! 보상 두 배');
  note('elite:bounty:done');
}

/** 그 사람의 표: its name and the seconds left, always over it (not only near, as other champions'). */
function drawBounty(ctx) {
  const G = A.G(), e = G.hunt.bounty;
  if (!e || e.hp <= 0) return;
  const y = e.y - e.m.h * e.scale - 18;
  ctx.font = 'bold 11px G9';
  ctx.textAlign = 'center';
  A.outline(e.flee ? '달아나는 중' : `현상수배 ${Math.max(0, Math.ceil(e.bountyT - G.t))}초`, e.x, y, e.flee ? '#ffd84a' : '#ff6a4a');
  ctx.strokeStyle = 'rgba(255,90,60,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, A.TILE * 0.75, A.TILE * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
}

// ---------------- 매복 정예 무리

function ambushPack() {
  const G = A.G();
  const n = formation(G, 'ambush', 10);
  if (!n) return champs();
  champs(1);
  A.banner('매복! 정예가 이끄는 무리');
  note('event:ambush');
}

// ---------------- 부적

function charmDrop(e) {
  const G = A.G(), H = G.hunt, C = EV.charm;
  if (!H.charms || H.charms.length >= C.max) return;
  if (Math.random() >= (e.kind === 'mini' ? C.mini : C.champ)) return;
  const k = Math.random() < 0.5 ? 'pull' : 'smite';
  H.charms.push({ x: e.x, y: e.y, k, until: G.t + C.life });
  A.floatText(e.x, e.y - 40, CHARM_NAME[k], '#ffe07a', true);
}

function charmTick() {
  const G = A.G(), H = G.hunt, p = G.player, R = EV.charm.r * A.TILE;
  for (let i = H.charms.length - 1; i >= 0; i--) {
    const c = H.charms[i];
    if (G.t >= c.until) { H.charms.splice(i, 1); continue; }
    if (Math.abs(c.x - p.x) > R || Math.abs(c.y - p.y) > R) continue;
    H.charms.splice(i, 1);
    charmUse(c);
  }
}

function charmUse(c) {
  const G = A.G(), p = G.player;
  A.floatText(p.x, p.y - 80, CHARM_NAME[c.k], '#ffe07a', true);
  const au = A.audio();
  if (c.k === 'pull') {
    G.vacuumAt = G.t;
    G.vacuumEnd = G.t + 1.6;
    G.vacuumSaid = false;
    if (au) au.play('pickup');
  } else {
    // 천벌: every plain monster on the screen struck hard (leaders, champions and bosses spared)
    const hw = A.VW() / 2, hh = A.VH() / 2, hit = [];
    for (const e of G.enemies) if (!e.kind && e.hp > 0 && !e.ally && Math.abs(e.x - p.x) < hw && Math.abs(e.y - p.y) < hh && hit.length < 90) hit.push(e);
    let n = 0;
    G.procHitting = true;
    try {
      for (const e of hit) {
        if (n++ < 10 && A.M().fx['89']) A.addFx('89', e.x, e.y - 16, { scale: 0.6 });
        A.hurtEnemy(e, e.maxHp * 3);
      }
    } finally { G.procHitting = false; }
    G.shake = Math.max(G.shake || 0, 0.3);
    G.flash = G.t;
    if (au) au.play('skill_nova');
  }
  note('event:charm:' + c.k);
}

// ---------------- 합격기

/** The class's combos (data.js COMBOS). */
function combos() {
  const G = A.G();
  return (G && G.cls && COMBOS[G.cls.id]) || [];
}
/** The held spell of a combo's side: itself, or the spell that took its place (계승). */
function heldOf(id) {
  const G = A.G();
  return G.skills.find(x => x.id === id || x.from === id || x.slot === id || (SKILLS[x.id] && SKILLS[x.id].base === id)) || null; // (정파·사파 파생도 그 바탕으로)
}

function comboWake(c) {
  const G = A.G(), H = G.hunt;
  if (H.combo.woke[c.id]) return;
  H.combo.woke[c.id] = true;
  const na = SKILLS[c.a].name, nb = SKILLS[c.b].name;
  A.banner(`합격기: ${c.name}`);
  A.say(`${josa(na, '와')} ${nb}의 합격기 ${josa(c.name, '이')} 열렸습니다. 두 기술이 잇달아 나가면 한 번 더 터집니다.`, 'sys');
  const au = A.audio();
  if (au) au.play('levelup');
  note('event:combo:' + c.id);
}

/** Each frame: casts seen by their wait starting over (fireSkill: timer += cd); twice a second, the combos' 단 checked. */
function comboTick() {
  const G = A.G(), H = G.hunt, C = H.combo, list = combos();
  if (!C || !list.length || G.dead) return;
  const t = G.t;
  if (t >= C.chk) {
    C.chk = t + 0.5;
    for (const c of list) {
      if (C.woke[c.id]) continue;
      const a = heldOf(c.a), b = heldOf(c.b);
      if (a && b && a.lv >= EV.combo.lv && b.lv >= EV.combo.lv) comboWake(c);
    }
  }
  let any = false;
  for (const c of list) if (C.woke[c.id]) { any = true; break; }
  if (!any) return;
  for (const s of G.skills) {
    const was = s.hcT;
    s.hcT = s.timer;
    if (was === undefined || !(s.timer > was + 0.05)) continue;
    for (const c of list) {
      if (!C.woke[c.id]) continue;
      const bs = SKILLS[s.id] && SKILLS[s.id].base;
      const side = s.id === c.a || s.from === c.a || bs === c.a ? 'a' : s.id === c.b || s.from === c.b || bs === c.b ? 'b' : null;
      if (!side) continue;
      C.last[c.id + side] = t;
      const other = C.last[c.id + (side === 'a' ? 'b' : 'a')];
      if (other !== undefined && t - other <= EV.combo.win && t >= C.cd) comboFire(c);
    }
  }
}

/** The combo strike: on the thickest knot of monsters near the hero, the two spells' blows together, in one of their pictures. */
function comboFire(c) {
  const G = A.G(), H = G.hunt, C = H.combo, p = G.player, K = EV.combo;
  let best = null, bn = 0, seen = 0;
  for (const e of G.enemies) {
    if (e.hp <= 0 || e.ally || Math.abs(e.tx - p.tx) > 6 || Math.abs(e.ty - p.ty) > 5) continue;
    if (seen++ >= 24) break;
    const n = A.around(e.tx, e.ty, 1).length;
    if (n > bn) { bn = n; best = e; }
  }
  if (!best) return;
  C.cd = G.t + K.cd;
  C.last = {};
  C.fired++;
  const sa = heldOf(c.a), sb = heldOf(c.b);
  const dmg = ((sa ? A.stats(sa).dmg || 0 : 0) + (sb ? A.stats(sb).dmg || 0 : 0)) * K.k;
  const T = A.TILE, x = best.tx * T + T / 2, y = best.ty * T + T / 2;
  const fx = [c.fx, SKILLS[c.a].fx, SKILLS[c.b].fx, 'h_hit_tiger'].find(k => k && A.M().fx[k]);
  if (fx) A.addFx(fx, x, y, { scale: 1.3, cap: 2 * K.r + 1 });
  const hit = A.around(best.tx, best.ty, K.r);
  G.procHitting = true;
  try { if (dmg > 0) for (const e of hit) if (e.hp > 0) A.hurtEnemy(e, dmg); } finally { G.procHitting = false; }
  A.floatText(x, y - 50, c.name, '#ffd84a', true);
  G.shake = Math.max(G.shake || 0, 0.2);
  const au = A.audio();
  if (au) au.play('skill_nova');
  note('event:combofire');
}

// ---------------- cards (game.js drawCards, cardScore, the card's tag)

/** What the hero's build is working toward: the combos' other halves (spells) and the passives that feed them. */
function wanted() {
  const G = A.G(), out = new Set();
  if (!G || !G.skills) return out;
  for (const c of combos()) {
    const a = heldOf(c.a), b = heldOf(c.b);
    if (a && !b) out.add(c.b);
    if (b && !a) out.add(c.a);
    if (a && b) out.add('haste'); // two spells that must fall close: their waits shorter
  }
  for (const s of G.skills) {
    const d = SKILLS[s.id];
    if (!d) continue;
    if (d.up && SKILLS[d.up] && A.promoOf(G.cls.id) >= (SKILLS[d.up].promo || 0)) out.add('power'); // the line to its 각성
    if (d.kind === 'nova' || d.kind === 'screen' || d.kind === 'cleave' || d.kind === 'aura') out.add('area');
  }
  return out;
}

/** This card's spell the one a combo of the class waits on: the combo, else null. */
function comboOf(o) {
  if (o.type !== 'skill') return null;
  let any = null;
  for (const c of combos()) {
    if (o.id !== c.a && o.id !== c.b) continue;
    if (heldOf(o.id === c.a ? c.b : c.a)) return c; // (the one whose other half is held first)
    any = any || c;
  }
  return any;
}
/** Taking this card wakes a combo (both at 4단 after it). */
function comboCompletes(o) {
  const G = A.G(), c = comboOf(o);
  if (!c || !G.hunt || !G.hunt.combo || G.hunt.combo.woke[c.id]) return false;
  const mine = o.id === c.a ? c.a : c.b, other = heldOf(mine === c.a ? c.b : c.a);
  return o.lv === EV.combo.lv && !!other && other.lv >= EV.combo.lv;
}
/** The 단 left before this spell's 각성 (its 승급 already won), or -1. */
function awakenLeft(o) {
  const G = A.G();
  if (o.type !== 'skill' || o.from) return -1;
  const d = SKILLS[o.id], into = d && d.up && SKILLS[d.up];
  if (!into || A.promoOf(G.cls.id) < (into.promo || 0)) return -1;
  return Math.max(0, MAX_SKILL_LEVEL - o.lv);
}
/** This card brings its spell to the 단 its 각성 needs. */
function awakenStep(o) {
  return awakenLeft(o) === 0;
}
/** The card's own tag (nextChoice): how far its 각성, or the combo it belongs to. */
function cardTag(o) {
  const G = A.G();
  if (!G || !G.hunt) return '';
  const n = awakenLeft(o);
  if (n > 0) return `각성까지 ${n}단`;
  if (n === 0) return '각성 준비';
  const c = comboOf(o);
  return c ? `합격: ${c.name}` : '';
}
/** The 자동 선택's lean (cardScore): a card that wakes a combo or reaches a 각성, a combo's half, a wanted passive. */
function cardPlus(o) {
  const G = A.G();
  if (!G || !G.hunt) return 0;
  if (o.type === 'passive') return o.lv === 1 && wanted().has(o.id) ? 1.5 : 0;
  if (comboCompletes(o) || awakenStep(o)) return 4;
  return comboOf(o) ? 1.5 : 0;
}

/** Each frame: the run's events (the altar, the shrines, the named one, the charms). */
function eventsTick(dt) {
  const G = A.G(), H = G.hunt;
  if (H.altar) altarTick(dt);
  if (H.shrines) shrineTick();
  if (H.bounty) bountyTick();
  if (H.charms && H.charms.length) charmTick();
}

/** On the ground (under the bodies): the altar and its ring, the shrines, the charms. */
function drawEvents(ctx) {
  const G = A.G(), H = G.hunt, T = A.TILE, t = G.t;
  const prop = (name, x, y, max = 72, alpha = 1) => {
    const im = propImg(name);
    if (!im) return;
    const s = Math.min(1, max / Math.max(im.width, im.height));
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, Math.round(x - im.width * s / 2), Math.round(y - im.height * s), Math.round(im.width * s), Math.round(im.height * s));
    ctx.globalAlpha = 1;
  };
  const arc = (x, y, r, k, col, w = 3) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
  };
  ctx.font = 'bold 11px G9';
  ctx.textAlign = 'center';
  const al = H.altar;
  if (al) {
    const [x, y] = ringAt(al.at), R = EV.altar.ring * T, left = al.until - t;
    ctx.fillStyle = al.inside ? 'rgba(200,40,60,0.2)' : 'rgba(200,40,60,0.08)';
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    arc(x, y, R, 1, 'rgba(0,0,0,0.45)', 4);
    arc(x, y, R, al.hold / EV.altar.hold, '#ff5a6a');
    prop('war_altar', x, y, 80, left < 4 ? 0.5 + 0.5 * Math.abs(Math.sin(t * 6)) : 1);
    A.outline(`저주 제단 ${Math.ceil(left)}초`, x, y - 86, '#ff9aa6');
  }
  if (H.shrines) {
    const left = Math.max(0, H.shrineUntil - t) / EV.shrine.life; // (the ring's arc: how long before they go out)
    for (const s of H.shrines) {
      const [x, y] = ringAt(s.at), R = EV.shrine.ring * T;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      arc(x, y, R, 1, 'rgba(0,0,0,0.4)', 3);
      arc(x, y, R, left, s.d.col, 2);
      prop(s.d.prop, x, y + Math.sin(t * 3) * 1.5, 60);
      A.outline(s.d.name, x, y - 80, s.d.col);
      A.outline(s.d.short, x, y - 66, '#e8e8e8');
    }
  }
  if (H.charms && H.charms.length) {
    const items = A.M().items;
    for (const c of H.charms) {
      const it = items[CHARM_ITEM[c.k]], im = it && A.pic(`item/${it.id}.png`), by = c.y - 4 + Math.sin(t * 5) * 2;
      ctx.strokeStyle = c.k === 'pull' ? 'rgba(120,220,255,0.7)' : 'rgba(255,220,90,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 2, T * 0.5, T * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
      if (im) ctx.drawImage(im, Math.round(c.x - 12), Math.round(by - 24), 24, 24);
      if (c.until - t > 3 || Math.sin(t * 10) > 0) A.outline(CHARM_NAME[c.k], c.x, by - 30, '#ffe07a');
    }
  }
}

// ------------------------------------------------------------------ 반복 판 (P6)
//
// A ground conquered before can be entered three ways (the stage card's buttons): 정복 (the three
// acts; 숙련 ★ counted), 보스 직행 (the class's recorded build, as a raid starts; the gauge at 70%,
// one step of the objective; no experience: 90~120 s), 소탕 (no boss: two and a half minutes of
// the fullest field, champions every half minute, materials ×1.5 and specials ×1.3).

export const MODES = {
  conquer: { name: '정복', desc: '세 막, 숙련 ★' },
  rush: { name: '보스 직행', desc: '최고 기록의 기술로 토벌도 70%부터' },
  sweep: { name: '소탕', desc: '보스 없이 2:30, 재료 ×1.5' },
};

function starTotal() {
  return Object.values(A.progress().mastery || {}).reduce((a, n) => a + n, 0);
}

function modeStart(G) {
  const H = G.hunt, mode = (A.mode && A.mode()) || 'conquer';
  const done = !!A.progress().cleared[G.stage.id];
  H.mode = done ? mode : 'conquer';
  if (H.mode === 'rush') {
    const p = G.player, start = Math.max(A.raidStart(A.best()[G.cls.id]), parseInt(String(G.stage.lv || '').split('~').pop()) || 1); // (2차 점검: 기록 없는 직업이 Lv 1로 보스 앞에 섰다. 사냥터 권장 레벨이 바닥)
    p.lvl = start;
    p.next = A.xpFor(start);
    G.pendingLevels = 0;
    G.firstCard = false;
    A.applyBuild(start);
    H.prog = 0.7;
    H.act = 2;
    H.intro = true;
    H.asked = 2;
    H.floor0 = -64;
    H.maxBoss = 75;
    H.rushGoal = 3;
    G.plainDropAt = Infinity;
  }
}

/** 소탕: the run as 계속 사냥 runs, for two and a half minutes. */
function sweep(G, from = G.t) {
  G.endless = true;
  G.clearT = from;
  G.endEnd = from + 150;
  G.endlessChamp = from + 30;
  if (G.hunt) G.hunt.mode = 'sweep';
}

/** 소탕's richer spoils, on a kill. */
function sweepKill(e) {
  const G = A.G();
  if (!G.endEnd) return;
  if (e.kind && Math.random() < 0.5) A.rollMats(e);
  if (Math.random() < 0.3) A.rollSpecial(e);
}

// ------------------------------------------------------------------

export function initHunt(api) {
  A = api;
  Plus = initHuntPlus(api, { note, gain, spotNear, affix, affixOf, goblin, hazard, groundOf: ground, MODES });
  More = initHuntMore(api, { note, gain, spotNear, affix, affixOf, hazard, bog, formation, inRing, ringAt, bossLifeOld, dpsEstimate, propImg, BOSS_PATTERNS, styleScore, GRADE,
    frenzyOn: () => { const G = A.G(); return !!(G.momentum && G.momentum.frenzy > G.t); } });
  const H = {
    start, note, on, clock, tough, xpK, spawn, kill, hurt, takeK, cleared, stops, cardBonus, stepK, clockText,
    groHud, // (the boss bar's 그로기 gauge, game.js syncUlt)
    hud(ctx, cv) { drawStorm(ctx, cv); hud(ctx, cv); hud2(ctx, cv); drawGoalHud(ctx, cv); drawWave(ctx, cv); Plus.hud(ctx, cv); bannerClear(cv); },
    results: () => Plus.results(), // (연전: 결과창의 「이어서」)
    vaultLine: () => Plus.vaultLine(), // (사냥터 카드: 보물 지도 조각)
    // 사냥터 볼거리 (huntmore.js): 결과창 기다림(비경), 비경에서 밀려남, 사냥터 카드 줄, 결과창 줄, 숙련 ★ 상한, 업적 수
    holding: () => More.holding(), lairLost: () => More.lairLost(), cardLine: id => More.cardLine(id), resultsMore: st => More.results(st), STAR_MAX: More.STAR_MAX, featCount: () => More.featCount(),
    ground: drawGoal, move, hurtBy, GROUNDS, GROUPS, groundOf: ground,
    open, line, cam, drawMap, arenaSrcPaint, arenaViews, minimap, flowDirs, reach, spawnTile, ambient, sweep, sweepKill, MODES, starTotal,
    world, reachAdd, cdK, tryExecute, react, elemOf, dash, cancel, chainPower, hurtTaken, grade, trainTried, firstPicks, slamFell, SLAM, FORM,
    TERR, terrShare, campIdle, rewardK, comboGap, radar, camps, holdRing, wanted, cardTag, cardPlus,
    bossPatternsOf: id => BOSS_PATTERNS[id] || null, // (game.js BOSS_SIGNATURE: a hunting boss's own blow for its signature)
    mmWarm, // (사냥터 진입 끊김 2차: game.js goHunt)
    arenaAt: (G, id) => arenaStart(G, id), // (심연 개편: 레이드 '피의 제단'이 그 땅의 걷는 칸 위에서)
    /** The walled ground's pieces (game.js runPics): decoded with the run's other pictures, before it starts. */
    arenaPaths(id) {
      const map = A.M().yhunt && A.M().yhunt[id];
      if (!map || A.settings().arena === false || (window.__dbgHunt && window.__dbgHunt.noarena)) return [];
      return [...new Set(arenaPieces(id, map).map(pc => pc.path))];
    },
    tick(dt) { tick(dt); },
    PACE, PATHS,
    /** The hunt is left (game.js enterTown): its walled ground's pieces are closed. */
    release() { for (const k of Object.keys(patterns)) delete patterns[k]; },
  };
  window.__pace = () => { const G = A.G(); return G && G.pace; };
  window.__hunt = () => { const G = A.G(); return G && G.hunt; };
  window.__dash = () => dash();
  window.__dodge = d => dash(d); // test/bot: a 질주 the given way
  window.__huntGoal = () => goalSpot();
  window.__huntCamps = () => camps(); // (영역형: the bot roams to them)
  window.__hazard = k => hazard(k);
  window.__arena = () => { const G = A.G(); return G && G.arena && { id: G.arena.id, stuck: G.arena.stuck || 0, cols: G.arena.map.cols, rows: G.arena.map.rows }; };
  window.__momentum = () => { const G = A.G(); return G && G.momentum; };
  // test: 사냥 사건 (altar, shrine, bounty, ambush, charm:pull|smite, combo:<index>) at once
  window.__huntEv = k => {
    const G = A.G(), H = G && G.hunt;
    if (!H) return false;
    if (k.startsWith('charm:')) { (H.charms = H.charms || []).push({ x: G.player.x + 2 * A.TILE, y: G.player.y, k: k.slice(6), until: G.t + EV.charm.life }); return true; }
    if (k.startsWith('combo:')) { const c = (COMBOS[G.cls.id] || [])[+k.slice(6)]; if (c) comboWake(c); return !!c; }
    gapEvent(k);
    return true;
  };
  window.__huntCard = o => ({ tag: cardTag(o), stop: stops([o]), plus: cardPlus(o), wanted: [...wanted()] }); // test: a card's 합격기·각성 reading
  return H;
}
