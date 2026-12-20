// 사냥터 보강 (2026-12-14, r4/hunt_titles.md 1.3 ① ⑤ ⑦ ⑧ ⑩): hunt.js가 부르는 곁가지 규칙만 따로 모은 곳.
//
//   ① 희귀 출현: 정복한 땅에서 아주 드물게 황금 요괴(보물로 셈, 상자 둘·엽전·재료)나 변이 정예(붉은 빛, 접사 둘, 진품 세 번 굴림).
//      판에 하나까지. 발밑 고리는 연 그림 ca_fire(황금)·ca_redbolt(변이), 화면 밖이면 가장자리에 화살표.
//      셈: progress.egg.gold, progress.egg.mut (eggCount), 땅별 progress.rare[땅] = { gold, mut }
//   ⑤ 성탄 사냥: 12/20~12/31(시험: ?xmas 또는 window.__xmas = true) 눈 땅·국내성 굴의 사건 덱에 「성탄」 한 장. 산타 모자 눈사람
//      (4010·3058)과 눈사람 해골(3060) 무리, 그리고 루돌프 하나(4014·4016·4018·4020 중 오늘 아직 못 잡은 색)가 달아남.
//      하루에 넷을 다 잡으면 선물 보따리(코디 상자). 셈: progress.xmas = { day, got: {id: true}, gift }, progress.egg.xmas, progress.egg.deer
//   ⑦ 떠돌이 네임드: 떠돌이 보스가 그 땅 보스 복사본 대신 같은 지역 이웃 땅의 우두머리나 연의 안 쓰는 유닛, 제 별호로.
//      셈: progress.named[키] = 처치 수 (처음 잡으면 진품 한 번 더)
//   ⑧ 보물 지도와 보물 방: 보물 도깨비를 연의 도깨비 그림으로, 잡으면 가끔 보물 지도 조각. 다섯 개면 정복한 땅 카드에 「보물 방」:
//      60초, 항아리 부수기, 보물 도깨비 셋, 도깨비불 함정. 셈: progress.vault = { maps, runs, best }, progress.stats.vault (들어간 수)
//   ⑩ 연전: 정복 결과창의 「이어서」로 같은 지역의 다음 땅에 바로, 연전마다 전 +10%(최대 +50%), 체력은 이어받음.
//      셈: progress.chain[지역] = 최고 연전 수, progress.stats.chainBest
//
// 그림은 연의 유닛·효과만(기술이 안 쓰는 id), 색은 있는 틴트로. 매 프레임 새로 만드는 것 없음.

import { josa, dayKey, hypot } from './util.js';
import { STAGES, DERIVE_TINT } from './data.js';
import { dropCostume } from './costume.js';

let A = null, K = null;

export const PLUS = {
  rare: { from: 20, gold: 0.0012, mut: 0.0009, goldHp: 5, mutHp: 1.6, coins: 6 },
  xmas: { mobs: 10, bones: 2, flee: 16, fleeMax: 26, coin: 0.35 },
  vault: { need: 5, sec: 60, jars: 12, gob: [2, 20, 38], trap: 9, drop: 0.3, dropRun: 0.12 },
  chain: { step: 0.1, max: 0.5 },
};
const GOLD = 'sepia(1) saturate(5) hue-rotate(-12deg) brightness(1.25)'; // (game.js GOLD_TINT와 같은 줄: 같은 그림을 다시 만들지 않음)
const DEER = [['4014', '붉은 루돌프'], ['4016', '노란 루돌프'], ['4018', '푸른 루돌프'], ['4020', '분홍 루돌프']];
const SNOW = ['4010', '3058'], BONE = '3060';
const GOBLIN_MON = 'y303201'; // 연의 도깨비
// 떠돌이 네임드: 지역(그룹)마다 연의 안 쓰는 유닛 (scale은 몸 높이에 맞춰 따로)
const NAMED_UNUSED = {
  cave: [['6014', '떠돌이 장사'], ['9003', '독거미 여왕']], plain: [['6014', '떠돌이 장사'], ['9002', '독침 왕벌']],
  snow: [['6014', '떠돌이 장사']], sea: [['9005', '삼지창 어부']], isle: [['9002', '독침 왕벌'], ['9003', '독거미 여왕']],
  newisle: [['9005', '삼지창 어부'], ['9002', '독침 왕벌']], house: [['3003', '잿빛 원귀']], hell: [['3003', '잿빛 원귀']],
  abyss: [['3003', '잿빛 원귀']], sky: [['6014', '떠돌이 장사']],
};
const EPITHET = ['굶주린', '성난', '외눈', '늙은', '흉터 난', '핏빛', '떠돌이'];

const copies = new Map();
/** A unit of the build as a plain crowd monster (its own copy, ranked, so addEnemy reads it as one of the field). */
function mon(id, rank = 0.7) {
  const key = id + ':' + rank;
  if (copies.has(key)) return copies.get(key);
  const m = A.monster(id);
  const c = m ? { ...m, rank } : null;
  if (c) copies.set(key, c);
  return c;
}
function pr() { return A.progress(); }
function save() { A.saveProgress(); }

// ------------------------------------------------------------------ 성탄

/** 12/20~12/31, or forced (?xmas, window.__xmas). */
export function xmasOn() {
  if (window.__xmas !== undefined) return !!window.__xmas;
  if (xmasOn.q === undefined) { try { xmasOn.q = /[?&]xmas\b/.test(location.search); } catch (e) { xmasOn.q = false; } }
  if (xmasOn.q) return true;
  const d = new Date();
  return d.getMonth() === 11 && d.getDate() >= 20;
}
function xmasGround(G) {
  const g = K.groundOf(G), id = G.stage.id;
  return (g && g.group === 'snow') || G.stage.map === 'gungnae' || id === 'hanbing' || id === 'deer' || id === 'sr_toham'; // (눈 땅, 국내성 굴)
}
function xmasDay() {
  const p = pr(), day = dayKey();
  if (!p.xmas || p.xmas.day !== day) p.xmas = { day, got: {}, gift: false };
  return p.xmas;
}
/** The ground's ambient: snow on an outdoor ground while 성탄 lasts. */
function ambient(G, a) {
  if (!xmasOn() || !xmasGround(G) || G.stage.terrain === 'cave') return a;
  return { ...a, fx: 'snow' };
}
/** A run's deck: one 성탄 card early on. */
function deck(H) {
  const G = A.G();
  if (!xmasOn() || !xmasGround(G) || !H.deck) return;
  H.deck.splice(Math.min(H.deck.length, 1 + Math.floor(Math.random() * 2)), 0, 'xmas');
}
function xmas() {
  const G = A.G(), H = G.hunt, X = PLUS.xmas;
  const at = K.spotNear(5, 7);
  if (!at) return false;
  let n = 0;
  const near = (r) => { for (let i = 0; i < 12; i++) { const x = at[0] + Math.round((Math.random() - 0.5) * r * 2), y = at[1] + Math.round((Math.random() - 0.5) * r * 2); if (A.free(x, y) && !A.walled(x, y)) return [x, y]; } return null; };
  for (let i = 0; i < X.mobs + X.bones; i++) {
    const m = mon(i < X.mobs ? SNOW[i % 2] : BONE, 0.8), spot = near(2);
    if (!m || !spot) continue;
    const e = A.addEnemy(m, null, null, 0, spot);
    if (e) { e.xmas = 1; e.noticed = true; n++; }
  }
  const lead = mon(SNOW[0]);
  if (lead) { const e = A.addEnemy(lead, 'champ', { name: '산타 눈사람', scale: 1.5 }, ++G.packs, at); if (e) e.xmas = 2; }
  // 루돌프: 오늘 아직 못 잡은 색 하나
  const X2 = xmasDay(), left = DEER.filter(([id]) => !X2.got[id]), [did, dname] = (left.length ? left : DEER)[Math.floor(Math.random() * (left.length || DEER.length))];
  const dm = mon(did, 1), ds = K.spotNear(3, 5);
  if (dm && ds) {
    const e = A.addEnemy(dm, 'treasure', { name: dname, scale: 1 }, 0, ds);
    if (e) {
      e.xmas = 3; e.deer = did; e.tint = 'none'; // (달아나도 금빛이 아닌 제 색)
      e.flee = G.t + X.flee; e.fleeMax = G.t + X.fleeMax; e.coinAt = 0.85;
      e.hp = e.maxHp = e.maxHp * 0.8;
      e.stepTime = Math.min(e.stepTime, 0.32);
      H.deer = e;
      if (A.M().fx.ca_spark) A.addFx('ca_spark', e.x, e.y - 24, { scale: 1 });
    }
  }
  A.banner('성탄 손님: 산타 눈사람 무리');
  A.say(`산타 모자를 쓴 눈사람들이 몰려옵니다. 함께 온 ${josa(dname, '을')} 잡으면 선물이 있습니다.`, 'warn');
  if (A.audio()) A.audio().play('thud');
  K.note('event:xmas');
  return n > 0;
}
function xmasDeath(e) {
  const G = A.G();
  if (e.xmas === 1 && Math.random() < PLUS.xmas.coin) G.drops.push({ x: e.x, y: e.y, kind: 'coin' });
  if (e.xmas !== 3) return;
  if (G.hunt.deer === e) G.hunt.deer = null;
  const X = xmasDay();
  A.eggCount('deer');
  if (X.got[e.deer]) { A.lootFeed(`${e.name}: 오늘 이미 잡은 색`); return; }
  X.got[e.deer] = true;
  const n = DEER.filter(([id]) => X.got[id]).length;
  A.floatText(e.x, e.y - 60, `${e.name} ${n}/4`, '#ffd0d0', true);
  A.say(`${josa(e.name, '을')} 잡았습니다. 오늘 잡은 루돌프 ${n}/4.`, 'sys');
  if (n >= 4 && !X.gift) {
    X.gift = true;
    A.eggCount('xmas');
    G.drops.push({ x: e.x, y: e.y + 14, kind: 'chest' });
    let got = null;
    try { got = dropCostume([1, 2], '성탄 선물 보따리'); } catch (err) { got = null; }
    if (got) (G.gained = G.gained || []).push(`[${got}]`);
    A.herald('선물 보따리', '루돌프 4/4', 'gold', { pri: 5, snd: 'promote' });
  }
  save();
}

// ------------------------------------------------------------------ ① 희귀 출현

function plainHp(G) {
  let s = 0, n = 0;
  for (const o of G.enemies) if (!o.kind && o.maxHp > 0) { s += o.maxHp; if (++n >= 40) break; }
  return n ? s / n : 0;
}
/** A rare one now ('gold' | 'mut'), near the screen's edge. */
function rare(kind) {
  const G = A.G(), H = G.hunt, R = PLUS.rare;
  if (!H || H.rareE) return null;
  const m = A.pickMonster(true), at = K.spotNear(6, 8);
  if (!m || !at) return null;
  const base = m.name || '요괴', ph = plainHp(G);
  let e;
  if (kind === 'gold') {
    e = A.addEnemy(m, 'treasure', { name: `황금 ${base}`, scale: 1.3 }, 0, at);
    if (!e) return null;
    e.tint = GOLD;
    if (ph) e.hp = e.maxHp = ph * R.goldHp;
  } else {
    e = A.addEnemy(m, 'champ', { name: base, scale: 1.35 }, ++G.packs, at);
    if (!e) return null;
    const a = K.affixOf(G) || 'swift';
    K.affix(e, a);
    K.affix(e, K.affixOf(G, a) || 'vampiric');
    e.name = `변이 ${e.name}`;
    e.tint = DERIVE_TINT.sa;
    e.hp = e.maxHp = e.maxHp * R.mutHp;
    e.dmg *= 1.2;
  }
  e.rare = kind;
  e.noticed = true;
  H.rareE = e;
  H.rareDone = true; // (판에 하나까지)
  H.rareKind = kind;
  if (A.M().fx.h_levelup) A.addFx('h_levelup', e.x, e.y, { scale: 0.9 });
  A.banner(`${e.name} 출현`);
  A.say(kind === 'gold' ? `${josa(e.name, '이')} 나타났습니다. 달아나지 않으니 잡아서 보물을 챙기세요.` : `붉은 기운에 물든 ${josa(e.name, '이')} 나타났습니다. 진품이 잘 나옵니다.`, 'warn');
  if (A.audio()) A.audio().play('chest');
  K.note('event:rare:' + kind);
  return e;
}
function rareTick(G, H) {
  const R = PLUS.rare;
  const s = Math.floor(G.t);
  if (s === H.rareSec) return;
  H.rareSec = s;
  // (once a second: the rare one or the reindeer gone off the field, slain or fled)
  if (H.rareE && (H.rareE.hp <= 0 || !G.enemies.includes(H.rareE))) H.rareE = null;
  if (H.deer && (H.deer.hp <= 0 || !G.enemies.includes(H.deer))) H.deer = null;
  if (H.rareDone || H.mode === 'vault' || !G.wasCleared || G.bossT !== undefined || G.t < R.from || G.dead) return;
  const r = Math.random();
  if (r < R.gold) rare('gold');
  else if (r < R.gold + R.mut) rare('mut');
}
function rareDeath(e) {
  const G = A.G(), p = pr(), id = G.stage.id;
  const k = e.rare;
  A.eggCount(k);
  const rr = (p.rare = p.rare || {});
  (rr[id] = rr[id] || { gold: 0, mut: 0 })[k]++;
  if (k === 'gold') {
    G.drops.push({ x: e.x + 16, y: e.y + 10, kind: 'chest' });
    for (let i = 0; i < PLUS.rare.coins; i++) G.drops.push({ x: e.x + (i % 3 - 1) * 20, y: e.y + 26 + (i < 3 ? 0 : 14), kind: 'coin' });
    A.rollMats(e);
    A.rollMats(e);
    if (A.M().fx.ca_fire) A.addFx('ca_fire', e.x, e.y - e.m.h * e.scale / 2, { scale: 1.2 });
  } else {
    A.rollSpecial(e);
    A.rollSpecial(e);
    A.rollMats(e);
    if (A.M().fx.ca_redbolt) A.addFx('ca_redbolt', e.x, e.y - e.m.h * e.scale / 2, { scale: 1 });
  }
  (G.gained = G.gained || []).push(`★${e.name.replace(/^(.*?)(황금|변이) /, '$2 ')} 처치`);
  A.banner(k === 'gold' ? '황금 요괴 처치' : '변이 정예 처치');
  save();
}

// ------------------------------------------------------------------ ⑦ 떠돌이 네임드

/** Who roams this ground: a neighbour ground's leader with an epithet, or one of 연's unused units; else the ground's boss. */
function named(G) {
  const list = [];
  for (const st of STAGES) {
    if (st.map !== G.stage.map || st.id === G.stage.id || st.raid || st.war || !st.mini) continue;
    const m = A.monster(st.mini.id);
    if (m && m.h <= 110) list.push({ m, base: st.mini.name, scale: (st.mini.scale || 1.3) * 1.1, key: 'n:' + st.mini.id, epi: true });
  }
  const g = K.groundOf(G);
  for (const [id, name] of NAMED_UNUSED[g && g.group] || []) {
    const m = A.monster(id);
    if (m) list.push({ m, base: name, scale: Math.max(1.4, Math.min(2.2, 72 / m.h)), key: 'u:' + id, epi: false });
  }
  if (!list.length) return { m: G.boss.m, name: `떠도는 ${G.boss.name}`, scale: (G.boss.scale || 1.6) * 0.8, key: 'b:' + G.stage.id };
  const c = list[Math.floor(Math.random() * list.length)];
  const name = c.epi ? `${EPITHET[Math.floor(Math.random() * EPITHET.length)]} ${c.base}` : c.base;
  return { m: c.m, name, scale: c.scale, key: c.key };
}
function namedDeath(e) {
  const p = pr(), nm = (p.named = p.named || {}), k = e.namedKey;
  if (!k) return;
  const first = !nm[k];
  nm[k] = (nm[k] || 0) + 1;
  if (first) {
    A.say(`처음 잡은 떠돌이: ${e.name}. 진품을 한 번 더 굴립니다.`, 'sys');
    A.rollSpecial(e);
  }
  save();
}

// ------------------------------------------------------------------ ⑧ 보물 지도, 보물 방

function vaultData() {
  const p = pr();
  return (p.vault = Object.assign({ maps: 0, runs: 0, best: 0 }, p.vault));
}
/** The 보물 도깨비's look: 연's 도깨비. */
function goblinMon() {
  return mon(GOBLIN_MON, 1);
}
function goblinDeath(e) {
  const G = A.G(), H = G.hunt, V = PLUS.vault;
  if (Math.random() >= (H.mode === 'vault' ? V.dropRun : V.drop)) return;
  const v = vaultData();
  v.maps++;
  save();
  A.floatText(e.x, e.y - 60, `보물 지도 조각 ${v.maps}/${V.need}`, '#ffe07a', true);
  A.lootFeed(`보물 지도 조각 (${v.maps}/${V.need})`, () => A.pic('gicon/mat_scroll.png'));
  A.say(`보물 도깨비가 보물 지도 조각을 떨어뜨렸습니다. (${v.maps}/${V.need})`, 'sys');
  if (v.maps === V.need) A.say('보물 지도 조각을 다섯 모았습니다. 정복한 땅 카드에서 「보물 방」으로 들어갈 수 있습니다.', 'sys');
}

/** The stage card's line: the pieces in hand (nothing until the first). */
function vaultLine() {
  const n = vaultData().maps;
  return n > 0 ? `<div class="vmap" style="font-size:11px;color:#7a1800;margin-top:2px"><img src="assets/gicon/mat_scroll.png" alt="" style="height:14px;vertical-align:middle"> 보물 지도 조각 ${n}/${PLUS.vault.need}${n >= PLUS.vault.need ? ', 보물 방에 들어갈 수 있음' : ''}</div>` : '';
}
/** 보물 방 begins (Hunt.start, after the mode): five pieces spent, 60 s of jars, three goblins, traps; the record's build. */
function vaultStart(G) {
  const H = G.hunt, V = PLUS.vault, v = vaultData();
  if (v.maps < V.need) { H.mode = 'conquer'; return; }
  v.maps -= V.need;
  v.runs++;
  const st = A.qstats();
  st.vault = (st.vault || 0) + 1;
  save();
  const p = G.player, lv = Math.max(A.raidStart(A.best()[G.cls.id]), parseInt(String(G.stage.lv || '').split('~').pop()) || 1);
  p.lvl = lv;
  p.next = A.xpFor(lv);
  G.pendingLevels = 0;
  G.firstCard = false;
  A.applyBuild(lv);
  G.endless = true;
  G.clearT = 20; // (소탕의 바닥 90 + 2초당 하나 → 보물 방은 50에서 130까지)
  G.endEnd = V.sec + 2;
  G.endlessChamp = Infinity;
  G.plainDropAt = Infinity;
  H.vault = { jars: [], broke: 0, gob: V.gob.slice(), trapT: 6 };
}
function vaultJars(G) {
  const H = G.hunt, VT = H.vault, p = G.player, T = A.TILE;
  for (let i = 0; i < PLUS.vault.jars * 3 && VT.jars.length < PLUS.vault.jars; i++) {
    const at = K.spotNear(2 + (i % 4) * 2, 4 + (i % 4) * 2);
    if (!at || VT.jars.some(j => j.tx === at[0] && j.ty === at[1]) || (at[0] === p.tx && at[1] === p.ty)) continue;
    VT.jars.push({ tx: at[0], ty: at[1], x: at[0] * T + T / 2, y: at[1] * T + T - 6, prop: 'jar' + (1 + (VT.jars.length % 4)), done: false });
  }
}
function vaultTick(G, H) {
  const VT = H.vault, p = G.player, V = PLUS.vault;
  if (!VT.jars.length && G.t > 0.5) { vaultJars(G); A.banner('보물 방'); A.say('보물 방에 들어왔습니다. 60초 안에 항아리를 부수고 보물 도깨비를 잡으세요. 도깨비불을 조심하세요.', 'warn'); }
  for (const j of VT.jars) {
    if (j.done || Math.abs(j.x - p.x) > 40 || Math.abs(j.y - p.y) > 40) continue;
    j.done = true;
    VT.broke++;
    const r = Math.random();
    for (let i = 0; i < 3; i++) G.drops.push({ x: j.x + (i - 1) * 14, y: j.y - 4, kind: 'coin' });
    if (r < 0.2) G.drops.push({ x: j.x, y: j.y + 12, kind: 'chest' });
    else if (r < 0.45) G.drops.push({ x: j.x, y: j.y + 12, kind: 'heal' });
    if (A.M().fx.cs_explode) A.addFx('cs_explode', j.x, j.y - 22, { scale: 0.6 }); // (항아리 한 칸 크기)
    if (A.audio()) A.audio().play('kill');
    const v = vaultData();
    if (VT.broke > v.best) { v.best = VT.broke; save(); }
    if (VT.broke === VT.jars.length) { A.banner('항아리 전부 파괴'); G.drops.push({ x: p.x + 20, y: p.y, kind: 'chest' }); }
  }
  if (VT.gob.length && G.t >= VT.gob[0]) { VT.gob.shift(); K.goblin(); }
  if (G.t >= VT.trapT && G.t < G.endEnd - 3) { VT.trapT = G.t + V.trap; K.hazard('sparks', true); A.say('도깨비불 함정이 깔립니다!', 'warn'); }
  if (G.marks.length) A.raidMarks(); // (계속 사냥 쪽은 붉은 칸을 거두지 않음: 보물 방은 여기서)
}

// ------------------------------------------------------------------ ⑩ 연전

let pendingChain = null;
function chainBonus(n) { return Math.min(PLUS.chain.max, PLUS.chain.step * n); }
/** The next ground of the region, open to this hero (after this one, round again). */
function chainNext(G) {
  const i = STAGES.indexOf(G.stage);
  if (i < 0) return null;
  const same = STAGES.map((s, k) => [s, k]).filter(([s, k]) => s.map === G.stage.map && s !== G.stage && !s.raid && !s.war && A.unlocked(k));
  if (!same.length) return null;
  return (same.find(([, k]) => k > i) || same[0])[0];
}
function chainStart(G) {
  const c = pendingChain;
  pendingChain = null;
  if (!c || c.to !== G.stage.id || G.hunt.mode !== 'conquer') return;
  G.chainN = c.n;
  G.chainHp = c.hp;
}
/** The conquest (Hunt.cleared): the chain's money, its record. */
function cleared() {
  const G = A.G();
  if (!G.chainN) return;
  const k = chainBonus(G.chainN);
  G.gold = Math.round(G.gold * (1 + k));
  const p = pr(), ch = (p.chain = p.chain || {}), st = A.qstats();
  ch[G.stage.map] = Math.max(ch[G.stage.map] || 0, G.chainN + 1);
  st.chainBest = Math.max(st.chainBest || 0, G.chainN + 1);
  save();
}
/** The results window: the 「이어서」 key on a conquest, the chain's line. */
function results() {
  const G = A.G(), row = document.querySelector('#over .row');
  let b = document.getElementById('chain-next');
  if (!row) return;
  if (!b) {
    b = document.createElement('button');
    b.id = 'chain-next';
    b.className = 'btn hot';
    row.insertBefore(b, document.getElementById('to-select'));
  }
  const nx = G && G.hunt && G.cleared && !G.dead && !G.endless && !G.training && !G.war && !G.stage.raid && G.hunt.mode !== 'sweep' ? chainNext(G) : null;
  b.hidden = !nx;
  if (G && G.chainN) {
    const st = document.getElementById('over-stats');
    if (st) st.insertAdjacentHTML('beforeend', `<div class="r-quest"><span class="done">연전 ${G.chainN + 1}번째 땅: 전 +${Math.round(chainBonus(G.chainN) * 100)}%</span></div>`);
  }
  if (!nx) return;
  const n = (G.chainN || 0) + 1;
  // (화면 점검 2026-12-17: 「이어서 땅이름 (전 +N%)」 한 줄이 결과 창 단추 줄을 밀어 창 밖으로 삐져나갔다) 두 줄로: 위에 「이어서」, 아래 땅 이름과 덤
  b.innerHTML = `이어서<small>${nx.name} 전 +${Math.round(chainBonus(n) * 100)}%</small>`;
  b.title = '마을에 들르지 않고 같은 지역의 다음 땅으로. 체력은 이어받습니다.';
  b.onclick = () => {
    const P = G.player;
    pendingChain = { to: nx.id, n, hp: Math.max(0.35, P.hp / P.maxHp) };
    b.hidden = true;
    A.goStage(nx);
  };
}

// ------------------------------------------------------------------ the run

function start(G) {
  const H = G.hunt;
  if (!H) return;
  if (H.mode === 'vault') vaultStart(G);
  chainStart(G);
}
function tick() {
  const G = A.G(), H = G.hunt;
  if (!H || G.over) return;
  if (G.chainHp && G.t > 0.2) {
    const p = G.player;
    p.hp = Math.min(p.hp, p.maxHp * G.chainHp);
    A.say(`연전 ${G.chainN + 1}번째 땅: 체력을 이어받았습니다. 정복하면 전 +${Math.round(chainBonus(G.chainN) * 100)}%.`, 'sys');
    G.chainHp = 0;
  }
  if (H.vault) vaultTick(G, H);
  rareTick(G, H);
}
function kill(e) {
  const H = A.G().hunt;
  if (H.rareE === e) H.rareE = null;
  if (H.deer === e) H.deer = null;
  if (e.rare) rareDeath(e);
  if (e.xmas) xmasDeath(e);
  if (e.gob) goblinDeath(e);
  if (e.namedKey) namedDeath(e);
}

/** On the ground, under the bodies: the rare one's ring, the vault's jars, the reindeer's sparkle. */
function ground(ctx) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  const e = H.rareE;
  if (e && e.hp > 0) {
    const id = e.rare === 'gold' ? 'ca_fire' : 'ca_redbolt';
    // 몸을 두른 고리: 몸 높이만큼
    const h = e.m.h * e.scale, f = A.M().fx[id];
    if (f) A.fxLoop(id, e.x, e.y - h * 0.45, (h * 1.25) / f.h, null);
  }
  const d = H.deer;
  if (d && d.hp > 0 && A.M().fx.ca_spark) A.fxLoop('ca_spark', d.x, d.y - d.m.h * d.scale * 0.5, 0.9, null);
  if (H.vault) {
    const VT = H.vault;
    for (const j of VT.jars) {
      if (j.done) continue;
      const im = A.pic(`prop/${j.prop}.png`);
      if (!im || !im.width) continue;
      const s = Math.min(1.2, 56 / Math.max(im.width, im.height));
      ctx.drawImage(im, Math.round(j.x - im.width * s / 2), Math.round(j.y - im.height * s), Math.round(im.width * s), Math.round(im.height * s));
    }
  }
}

/** Over the screen: an arrow to the rare one when it is off the view, the vault's jar count. */
function hud(ctx, cv) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  if (H.rareE) edgeArrow(ctx, cv, G, H.rareE);
  if (H.deer) edgeArrow(ctx, cv, G, H.deer);
}
function edgeArrow(ctx, cv, G, e) {
  const s = cv.width / 860;
  {
    if (e.hp <= 0) return;
    const p = G.player, dx = (e.x - p.x) / A.TILE, dy = (e.y - p.y) / A.TILE;
    const sw = A.VW() / A.TILE / 2, sh = A.VH() / A.TILE / 2;
    if (Math.abs(dx) < sw - 0.5 && Math.abs(dy) < sh - 0.5) return;
    const a = Math.atan2(dy, dx), cx = cv.width / 2, cy = cv.height / 2;
    const r = Math.min(cx / Math.abs(Math.cos(a) || 1e-6), cy / Math.abs(Math.sin(a) || 1e-6)) - 30 * s;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, col = e.rare === 'mut' ? '#ff6a5a' : e.deer ? '#ffb0c0' : '#ffd84a';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#201000';
    ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(12 * s, 0); ctx.lineTo(-8 * s, -8 * s); ctx.lineTo(-4 * s, 0); ctx.lineTo(-8 * s, 8 * s); ctx.closePath();
    ctx.stroke(); ctx.fill();
    ctx.restore();
    ctx.font = `${Math.round(10 * s)}px G9`;
    ctx.textAlign = 'center';
    A.outline(e.name, x - Math.cos(a) * 26 * s, y - Math.sin(a) * 18 * s + 4 * s, col);
  }
}
/** The clock line in the 보물 방. */
function clock(G) {
  const VT = G.hunt && G.hunt.vault;
  if (!VT) return null;
  return `보물 방: 남은 ${Math.max(0, Math.ceil(G.endEnd - 2 - G.t))}초, 항아리 ${VT.broke}/${VT.jars.length || PLUS.vault.jars}`;
}

/** hunt.js wires this in (K: its own parts). */
export function initHuntPlus(api, k) {
  A = api;
  K = k;
  // 보물 방: shown on a conquered ground's card while five pieces are in hand (game.js stageInfo reads `on`)
  K.MODES.vault = { name: '보물 방', desc: '보물 지도 조각 5개: 60초 동안 항아리와 보물 도깨비', on: () => vaultData().maps >= PLUS.vault.need };
  window.__rare = (kind = 'gold') => { const e = rare(kind); return !!e; }; // test: 황금 요괴 / 변이 정예 at once
  window.__xmasEv = () => { const G = A.G(); return !!(G && G.hunt) && xmas(); }; // test: 성탄 사건 now (the date: ?xmas or window.__xmas)
  window.__xmasPre = () => { const G = A.G(), X = xmasDay(), d = G && G.hunt && G.hunt.deer; for (const [id] of DEER) if (!d || id !== d.deer) X.got[id] = true; save(); return { ...X.got }; }; // test: the other three reindeer caught today
  window.__plusNear = (k, dx = 3, dy = 0) => { const G = A.G(), H = G && G.hunt, e = H && (k === 'deer' ? H.deer : k === 'named' ? H.fieldBoss : H.rareE); if (!e || !e.m) return false; A.relocate(e, [G.player.tx + dx, G.player.ty + dy]); return true; }; // test: bring the rare one, the reindeer or the roaming one beside the hero
  window.__vaultMaps = n => { const v = vaultData(); if (n !== undefined) { v.maps = n; save(); } return { ...v }; }; // test: 보물 지도 조각
  window.__named = () => { const G = A.G(), H = G && G.hunt; if (!H) return false; H.fieldBoss = true; H.prog = Math.max(H.prog, 0.61); if (H.act < 2) H.act = 2; return true; }; // test: 떠돌이 네임드 on the next tick (2막으로 당김)
  window.__chainNext = () => { const G = A.G(); const s = G && chainNext(G); return s ? s.id : null; }; // test: 연전's next ground
  window.__chainGo = () => { const b = document.getElementById('chain-next'); if (!b || b.hidden) return false; b.click(); return true; };
  return {
    start, tick, kill, ground, hud, clock, ambient, deck, xmas, named, goblinMon, cleared, results, vaultLine, PLUS,
    markGoblin: e => { if (e) e.gob = true; },
  };
}
