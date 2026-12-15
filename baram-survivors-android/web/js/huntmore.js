// 사냥터 볼거리 (2026-12-14, r4/hunt_titles.md 1.3 ② ③ ④ ⑥ ⑨ ⑪): hunt.js가 부르는 곁가지 규칙 둘째 묶음.
//
//   ② 현상수배 방: 관원 창에 날마다 셋(game.js wantedList, progress.wanted = { day, list, done }). 그 땅에 들면 둘째 막의 첫 사건이
//      그 현상범: 시간 제한 없이, 생명이 깎일 때마다(또는 25초마다) 다른 곳으로 달아나 다시 섬. 잡으면 현상금(game.js wantedCaught).
//      셈: progress.stats.bounty (잡은 현상범 수)
//   ③ 땅의 사건: 땅마다 한 장(LOCAL)을 판 중 사건 패에 섞음. 새 규칙이 아니라 있는 부품(정예, 도주, 위협, 지키기, 줍기, 맞대결, 대형)을
//      그 땅의 이름과 몹으로. 흉가(원귀 8052, 3072, 12012), 산적굴(노인 2001), 바닷속(해룡 11017), 환상의 섬(식인화 9013)은 연의 안 쓰던 유닛.
//      셈: progress.locals[땅] = 이룬 수
//   ④ 숙련 ★5와 땅의 패: ★4 = ★3의 조건을 위험도 VII 이상에서, ★5 = 그 위에 위험도 X 또는 받은 피해가 목숨의 1/4 아래.
//      땅마다 ★5를 처음 달면 「땅이름의 패」(그 땅 재료 5). 셈: progress.plaques[땅] = 1
//   ⑥ 비경: 땅마다의 조건(LAIR)으로 보스를 잡으면 「비경의 문」이 열림(정복은 이미 됨). 10초 안에 들어서면 두 번째 보스.
//      결과창은 그 싸움이 끝날 때까지 기다림(game.js clearStage → Hunt.holding). 비경에서 쓰러지면 밀려날 뿐(game.js die → lairLost).
//      셈: progress.lairs[땅] = 처치 수
//   ⑨ 땅의 업적: 땅마다 셋(FEATS에서 땅 이름으로 고른 셋), grade()가 재는 값으로. progress.feats[땅] = 비트. 결과창에 새 업적.
//   ⑪ 난입: 정복한 땅에서 드물게 AI 고수(그 급의 칭호를 단 연의 직업 그림, game.js rivalLook)가 1:1로 들이침. 직업마다 붉은 칸 셋.
//      이기면 무훈 증표. 셈: progress.stats.rivals[칭호] = 꺾은 수, progress.stats.rivalWins
//
// 그림은 연의 유닛과 효과만(기술이 안 쓰는 cs_compass, new_raid_hydra, new_raid_sorcerer), 색은 있는 b.tint 길로. 매 프레임 새로 만드는 것 없음.

import { josa } from './util.js';
import { bossLine, bossWord, killTitle } from './bosslines.js'; // 보스 알림 문구: 유형별 (2026-12-15)

let A = null, K = null;

export const MORE = {
  // cap: the most of its life one second's blows take (as the boss's PACE.boss.cap), so a strong hero still fights it
  wanted: { hp: 4, scale: 1.35, hop: 0.25, every: 25, cap: 0.1 },
  lair: { wait: 3, gate: 10, ring: 1.1, life: 0.8, dmg: 1.6, every: 3.6, rage: 45, leave: 80, cap: 0.03 },
  rival: { chance: 0.06, at: 0.4, life: 0.3, dmg: 1.4, every: 4.2, leave: 70, marks: [3, 6], cap: 0.04 },
};

// ------------------------------------------------------------------ ③ 땅의 사건

const HELL_PATROL = { kind: 'patrol', name: '옥졸 순찰', mon: 'y615010', who: '옥졸', say: '옥졸이 망자 무리를 몰고 지나갑니다. 옥졸을 베면 망자가 흩어집니다.' };
export const LOCAL = {
  haunt: { kind: 'ghosts', name: '원귀의 곡소리', mons: ['8052', '3072', '12012'], who: ['원귀', '흰 옷 원귀', '붉은 옷 여인'], dark: 20, say: '곡소리가 들리고 불빛이 잦아듭니다. 원귀 셋이 다가옵니다.' },
  bandit: { kind: 'rescue', name: '인질 구출', mon: '2001', who: '붙잡힌 농부', life: 45, say: '산적에게 붙잡힌 농부가 있습니다. 지키는 산적을 베고 곁에 서서 풀어 주세요.' },
  sea: { kind: 'guard', name: '용궁 사신', prop: 'war_cart2', mon: '11017', who: '해룡', sec: 18, life: 40, r: 3, say: '용궁 사신의 수레를 해룡이 노립니다. 수레 곁에서 버티세요.' },
  island: { kind: 'bloom', name: '식인화 개화', mon: '9013', who: '식인화', n: 4, life: 40, say: '땅이 갈라지며 식인화가 솟습니다. 덩굴을 피해 뿌리째 베세요.' },
  fox: { kind: 'mimic', name: '구미호의 홀림', mon: 'y400800', who: '불구미호 분신', life: 30, say: '상자 셋이 나타났습니다. 둘은 구미호의 홀림입니다.' },
  rat: { kind: 'thieves', name: '서생원의 곳간', n: 5, flee: 14, say: '쥐 떼가 곡식 자루를 물고 달아납니다. 잡으면 엽전을 떨굽니다.' },
  goblin: { kind: 'duel', name: '도깨비 씨름', mon: 'y303201', who: '도깨비 장사', life: 45, say: '도깨비 장사가 씨름을 청합니다. 맞지 않고 이기면 보상이 두 배입니다.' },
  musin: { kind: 'duel', name: '낭인의 도전장', mon: 'y608011', who: '떠돌이 낭인', life: 45, say: '떠돌이 낭인이 대련을 청합니다. 맞지 않고 이기면 보상이 두 배입니다.' },
  deer: { kind: 'stag', name: '흰 사슴의 발자국', mon: '1004', who: '흰 사슴', flee: 16, say: '눈처럼 흰 사슴이 나타났습니다. 놓치지 마세요.' },
  bear: { kind: 'herbs', name: '쑥과 마늘', prop: 'island_plant', n: 4, life: 35, sec: 30, say: '쑥과 마늘이 돋았습니다. 다 모으면 웅녀의 축복을 받습니다.' },
  baekdu: { kind: 'avalanche', name: '눈사태', n: 4, every: 1.8, say: '비탈에서 눈사태가 쏟아집니다. 틈으로 피하세요.' },
  hwatang: HELL_PATROL, hanbing: HELL_PATROL, geohae: HELL_PATROL, cheolsang: HELL_PATROL,
};
const GHOST_TINT = 'brightness(1.15) saturate(0.6)';
const STAG_TINT = 'brightness(1.9) saturate(0.15)';

function local(G = A.G()) { return LOCAL[G.stage.id] || null; }

/** A run's deck: the ground's own card, once, somewhere in its first half. */
function deck(H) {
  const G = A.G();
  if (!local(G) || !H.deck) return;
  H.deck.splice(1 + Math.floor(Math.random() * 3), 0, 'local');
}

function localDone(L, ok, text) {
  const G = A.G(), H = G.hunt;
  if (!H.loc || H.loc !== L) return;
  H.loc = null;
  H.dimUntil = 0;
  if (!ok) { A.lootFeed(text || `${L.d.name}: 놓쳤습니다`); K.note('event:local:miss'); return; }
  const p = G.player, pr = A.progress();
  (pr.locals = pr.locals || {})[G.stage.id] = (pr.locals[G.stage.id] || 0) + 1;
  H.localGot = L.d.name;
  const n = L.chests || 1;
  for (let i = 0; i < n; i++) G.drops.push({ x: p.x + (i - (n - 1) / 2) * 30, y: p.y + 22, kind: 'chest' });
  for (let i = 0; i < 4; i++) G.drops.push({ x: p.x + (i - 1.5) * 16, y: p.y - 14, kind: 'coin' });
  K.gain(0.05);
  A.herald(L.d.name, text || '사건을 마쳤다', 'gold', { pri: 5, ms: 2000 });
  const au = A.audio();
  if (au) au.play('chest');
  K.note('event:local:done');
}

/** Open tiles near a tile (for a pack round a spot). */
function around(at, r, n) {
  const out = [];
  for (let i = 0; i < 40 && out.length < n; i++) {
    const x = at[0] + Math.round((Math.random() * 2 - 1) * r), y = at[1] + Math.round((Math.random() * 2 - 1) * r);
    if ((x !== at[0] || y !== at[1]) && A.free(x, y) && !A.walled(x, y) && !out.some(o => o[0] === x && o[1] === y)) out.push([x, y]);
  }
  return out;
}

/** A unit drawn on the ground, not a foe (the bound farmer): its own small body, drawn by game.js drawMonster. */
function figure(id, at) {
  const m = A.monster(id);
  if (!m) return null;
  const [x, y] = K.ringAt(at);
  return { m, x, y, tx: at[0], ty: at[1], face: -1, mdx: -1, mdy: 0, phase: 0, flash: 0, moving: false, scale: 1.2, kind: null };
}

function localEvent() {
  const G = A.G(), H = G.hunt, d = local(G);
  if (!d || H.loc || H.localUsed) return false;
  H.localUsed = true;
  const t = G.t, L = { d, t0: t, until: t + (d.life || 40), foes: [] };
  if (d.kind === 'ghosts') {
    H.dimUntil = t + d.dark;
    L.until = t + d.dark + 15;
    d.mons.forEach((id, i) => {
      const m = A.monster(id), e = m && A.addEnemy(m, 'champ', { name: d.who[i], scale: 1.35 }, ++G.packs, K.spotNear(6, 8));
      if (!e) return;
      K.affix(e, 'cursed');
      e.name = d.who[i];
      e.tint = GHOST_TINT;
      e.noticed = true;
      e.hp = e.maxHp = e.maxHp * 1.2;
      L.foes.push(e);
    });
    L.chests = 2;
  } else if (d.kind === 'rescue') {
    const at = K.spotNear(5, 7);
    L.at = at;
    L.fig = figure(d.mon, at);
    L.hold = 0;
    const m = A.pickMonster(true), pack = ++G.packs;
    for (const s of around(at, 2, 4)) { const e = A.addEnemy(m, 'champ', { name: '산적', scale: 1.15 }, pack, s); if (e) { e.name = '인질 지기'; L.foes.push(e); } }
    L.chests = 2;
  } else if (d.kind === 'guard') {
    L.at = K.spotNear(3, 5);
    L.need = d.sec;
    L.held = 0;
    const m = A.monster(d.mon), e = m && A.addEnemy(m, 'mini', { name: d.who, scale: 1.5 }, 0, K.spotNear(6, 8));
    if (e) { e.hp = e.maxHp = e.maxHp * 0.7; L.foes.push(e); if (A.M().fx.new_raid_hydra) A.addFx('new_raid_hydra', e.x, e.y - 30, { scale: 1.4 }); }
    L.wave = t + 3;
    L.chests = 2;
  } else if (d.kind === 'bloom') {
    const m = A.monster(d.mon);
    for (let i = 0; i < d.n && m; i++) {
      const e = A.addEnemy(m, 'champ', { name: d.who, scale: 1.4 }, ++G.packs, K.spotNear(2 + i, 4 + i));
      if (!e) continue;
      e.name = d.who;
      e.goal = 'local';
      e.root = true; // (hunt.js move: it stands where it grew)
      e.dmg *= 0.6;
      L.foes.push(e);
    }
    L.vine = t + 2;
    L.chests = 2;
  } else if (d.kind === 'mimic') {
    L.boxes = [];
    for (let i = 0; i < 16 && L.boxes.length < 3; i++) {
      const at = K.spotNear(3, 6);
      if (!L.boxes.some(b => Math.abs(b.at[0] - at[0]) + Math.abs(b.at[1] - at[1]) < 3)) L.boxes.push({ at, real: false, open: false });
    }
    if (!L.boxes.length) return false;
    L.boxes[Math.floor(Math.random() * L.boxes.length)].real = true;
  } else if (d.kind === 'thieves') {
    const m = A.pickMonster();
    for (let i = 0; i < d.n; i++) {
      const e = A.addEnemy(m, 'minion', null, 0, K.spotNear(3, 6));
      if (!e) continue;
      e.flee = t + d.flee;
      e.stepTime = Math.min(e.stepTime, 0.34);
      e.locSack = true;
      L.foes.push(e);
    }
    L.until = t + d.flee + 1;
    L.any = true;
  } else if (d.kind === 'duel') {
    const m = A.monster(d.mon), e = m && A.addEnemy(m, 'mini', { name: d.who, scale: 1.4 }, 0, K.spotNear(3, 4));
    if (!e) return false;
    // a duel lasts: about ten seconds of the hero's blow on one foe (strong saves), never under the old measure
    const old = K.bossLifeOld() * 0.3, dps = K.dpsEstimate();
    e.hp = e.maxHp = dps ? Math.max(old, Math.min(dps * 10, old * 6)) : old;
    e.capPerSec = 0.07;
    e.noticed = true;
    L.foes.push(e);
    L.taken = H.taken || 0;
  } else if (d.kind === 'stag') {
    const m = A.monster(d.mon), e = m && A.addEnemy(m, 'champ', { name: d.who, scale: 1.5 }, ++G.packs, K.spotNear(3, 5));
    if (!e) return false;
    e.tint = STAG_TINT;
    e.flee = t + d.flee;
    e.stepTime = Math.min(e.stepTime, 0.3);
    e.hp = e.maxHp = e.maxHp * 0.5;
    L.foes.push(e);
    L.until = t + d.flee + 1;
  } else if (d.kind === 'herbs') {
    L.items = [];
    for (let i = 0; i < 16 && L.items.length < d.n; i++) {
      const at = K.spotNear(3, 7);
      if (!L.items.some(o => Math.abs(o.at[0] - at[0]) + Math.abs(o.at[1] - at[1]) < 3)) L.items.push({ at, got: false });
    }
    L.got = 0;
  } else if (d.kind === 'avalanche') {
    L.rows = 0;
    L.next = t + 1;
    L.until = t + d.n * d.every + 3;
  } else if (d.kind === 'patrol') {
    K.formation(G, 'column', 14);
    const m = A.monster(d.mon), e = m && A.addEnemy(m, 'champ', { name: d.who, scale: 1.2 }, ++G.packs, K.spotNear(6, 8));
    if (e) { K.affix(e, 'warding'); e.name = d.who; L.foes.push(e); }
    L.chests = 1;
  }
  H.loc = L;
  A.banner(d.name);
  A.say(d.say, 'warn');
  const au = A.audio();
  if (au) au.play('thud');
  K.note('event:local:' + d.kind);
  return true;
}

function alive(L) {
  const G = A.G();
  let n = 0;
  for (const e of L.foes) if (e.hp > 0 && G.enemies.includes(e)) n++;
  return n;
}

function localTick(dt) {
  const G = A.G(), H = G.hunt, L = H.loc, d = L.d, t = G.t, p = G.player;
  if (H.herbUntil > t && !G.dead) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * dt);
  if (!L) return;
  if (H.warnAt !== null && d.kind !== 'stag' && d.kind !== 'thieves') { localDone(L, false, `${d.name}: 보스의 기운에 흩어졌습니다`); return; }
  if (t - (L.chk || 0) < 0.2 && d.kind !== 'guard' && d.kind !== 'rescue') return; // (a fifth of a second is enough to look)
  L.chk = t;
  const left = L.foes.length ? alive(L) : 0;
  if (d.kind === 'ghosts' || d.kind === 'bloom' || d.kind === 'patrol') {
    if (d.kind === 'bloom' && t >= L.vine && left) {
      // 덩굴: a 늪 at one of the flowers still standing, now and then
      L.vine = t + 2.5;
      const e = L.foes.find(o => o.hp > 0 && G.enemies.includes(o));
      if (e) K.bog([e.tx, e.ty], 1);
    }
    if (!left) localDone(L, true, d.kind === 'ghosts' ? '원귀를 달랬다' : d.kind === 'bloom' ? '식인화를 뿌리째 뽑았다' : '옥졸을 베었다');
    else if (t >= L.until) localDone(L, false);
  } else if (d.kind === 'rescue') {
    if (t >= L.until) { localDone(L, false, '농부가 끌려갔습니다'); return; }
    if (left) return;
    const inside = K.inRing(L.at, 1.3);
    L.hold = inside ? L.hold + dt : Math.max(0, L.hold - dt);
    if (L.hold >= 2) localDone(L, true, '농부를 풀어 주었다');
  } else if (d.kind === 'guard') {
    if (K.inRing(L.at, d.r)) L.held += dt;
    if (t >= L.wave && left) { L.wave = t + 5; K.formation(G, 'encircle', 10); }
    if (L.held >= L.need) { localDone(L, true, '용궁 사신을 지켰다'); for (const e of L.foes) if (e.hp > 0 && G.enemies.includes(e)) e.flee = t + 3; }
    else if (t >= L.until) localDone(L, false, '용궁 사신이 물러났습니다');
  } else if (d.kind === 'mimic') {
    for (const b of L.boxes) {
      if (b.open || !K.inRing(b.at, 0.8)) continue;
      b.open = true;
      const [x, y] = K.ringAt(b.at);
      if (b.real) {
        G.drops.push({ x, y: y + 6, kind: 'chest' });
        A.floatText(x, y - 40, '진짜 상자!', '#ffe07a', true);
        L.chests = 1;
        localDone(L, true, '홀림을 꿰뚫었다');
        return;
      }
      A.floatText(x, y - 40, '홀림!', '#ff8a6a', true);
      const m = A.monster(d.mon);
      for (const s of around(b.at, 1, 2)) { const e = m && A.addEnemy(m, 'champ', { name: d.who, scale: 1.2 }, ++G.packs, s); if (e) { e.name = d.who; e.noticed = true; } }
    }
    if (t >= L.until) localDone(L, false);
  } else if (d.kind === 'thieves') {
    if (!left || t >= L.until) {
      const got = L.foes.filter(e => e.hp <= 0).length;
      if (got >= Math.ceil(d.n / 2)) { L.chests = 1; localDone(L, true, `자루 ${got}개를 되찾았다`); }
      else localDone(L, false, `자루 ${got}개만 되찾았습니다`);
    }
  } else if (d.kind === 'duel') {
    if (!left) {
      const clean = (H.taken || 0) - L.taken < 0.05;
      L.chests = clean ? 2 : 1;
      localDone(L, true, clean ? '맞지 않고 이겼다, 보상 두 배' : '겨루기에서 이겼다');
    } else if (t >= L.until) {
      for (const e of L.foes) if (e.hp > 0) e.flee = t + 2;
      localDone(L, false, `${d.who}${josa(d.who, '이').slice(d.who.length)} 물러갔습니다`);
    }
  } else if (d.kind === 'stag') {
    if (!left) {
      const e = L.foes[0];
      if (e.hp <= 0) { A.rollMats(e); A.rollMats(e); L.chests = 1; localDone(L, true, '흰 사슴을 잡았다'); }
      else localDone(L, false, '흰 사슴이 숲으로 사라졌습니다');
    }
  } else if (d.kind === 'herbs') {
    for (const it of L.items) {
      if (it.got || !K.inRing(it.at, 0.8)) continue;
      it.got = true;
      L.got++;
      const [x, y] = K.ringAt(it.at);
      A.floatText(x, y - 30, L.got % 2 ? '쑥' : '마늘', '#b8f08a', true);
    }
    if (L.got >= L.items.length) {
      H.herbUntil = t + d.sec;
      if (A.M().fx.h_levelup) A.addFx('h_levelup', p.x, p.y, { anchor: 'bottom' });
      localDone(L, true, `웅녀의 축복, ${d.sec}초 동안 생명이 차오른다`);
    } else if (t >= L.until) localDone(L, false);
  } else if (d.kind === 'avalanche') {
    if (L.rows < d.n && t >= L.next) { L.rows++; L.next = t + d.every; K.hazard('rockfall', true); }
    if (L.rows >= d.n && t >= L.until) { L.chests = 1; localDone(L, true, '눈사태를 견뎠다'); }
  }
}

/** A foe of an event fell (hunt.js kill). */
function localKill(e) {
  const G = A.G();
  if (e.locSack) for (let i = 0; i < 3; i++) G.drops.push({ x: e.x + (i - 1) * 12, y: e.y, kind: 'coin' });
}

function drawLocal(ctx) {
  const G = A.G(), H = G.hunt, L = H.loc, T = A.TILE, t = G.t;
  if (!L) return;
  const d = L.d;
  const prop = (name, x, y, max) => {
    const im = K.propImg(name);
    if (!im) return;
    const s = Math.min(1, max / Math.max(im.width, im.height));
    ctx.drawImage(im, Math.round(x - im.width * s / 2), Math.round(y - im.height * s), Math.round(im.width * s), Math.round(im.height * s));
  };
  const ring = (x, y, r, col, k = 1) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
  };
  ctx.font = 'bold 11px G9';
  ctx.textAlign = 'center';
  if (d.kind === 'rescue' && L.fig) {
    const [x, y] = K.ringAt(L.at), left = L.foes.length ? alive(L) : 0;
    ring(x, y, 1.3 * T, left ? 'rgba(255,120,90,0.7)' : '#9ff08a', left ? 1 : L.hold / 2);
    A.drawUnit(L.fig, x, y, L.fig.scale, 1);
    A.outline(left ? `${d.who} (지키는 산적 ${left})` : `${d.who}: 곁에 서기`, x, y - 70, left ? '#ffb0a0' : '#c8ffb0');
  } else if (d.kind === 'guard') {
    const [x, y] = K.ringAt(L.at);
    ctx.fillStyle = 'rgba(80,200,255,0.08)';
    ctx.beginPath(); ctx.arc(x, y, d.r * T, 0, Math.PI * 2); ctx.fill();
    ring(x, y, d.r * T, '#7ae0ff', Math.min(1, L.held / L.need));
    prop(d.prop, x, y, 80);
    A.outline(`용궁 사신 ${Math.ceil(Math.max(0, L.need - L.held))}초`, x, y - 86, '#9ae8ff');
  } else if (d.kind === 'mimic') {
    const it = A.M().items.chest, im = it && A.pic(`item/${it.id}.png`);
    for (const b of L.boxes) {
      if (b.open) continue;
      const [x, y] = K.ringAt(b.at), by = y - 6 + Math.sin(t * 4 + b.at[0]) * 1.5;
      ring(x, y, 0.8 * T, 'rgba(255,210,120,0.8)');
      if (im) ctx.drawImage(im, Math.round(x - 14), Math.round(by - 26), 28, 28);
    }
    A.outline(`구미호의 홀림 ${Math.ceil(Math.max(0, L.until - t))}초`, G.player.x, G.player.y - 92, '#ffd0a0');
  } else if (d.kind === 'herbs') {
    for (const o of L.items) {
      if (o.got) continue;
      const [x, y] = K.ringAt(o.at);
      ring(x, y, 0.8 * T, 'rgba(170,240,120,0.8)');
      prop(d.prop, x, y + Math.sin(t * 3 + o.at[1]) * 1.5, 44);
    }
    A.outline(`쑥과 마늘 ${L.got}/${L.items.length}`, G.player.x, G.player.y - 92, '#c8ffb0');
  }
}

// ------------------------------------------------------------------ ② 현상수배 방

/** Today's 현상범 on this ground, not yet caught (game.js wantedHere), or null. */
function wantedDef() {
  return (A.wantedHere && A.wantedHere()) || null;
}
/** The deck's next card: the 현상범 first, once the second act is on. */
function deckDraw(H) {
  if (H.wantedUsed || H.act < 2 || H.bounty || H.wanted) return null;
  if (!wantedDef()) return null;
  H.wantedUsed = true;
  return 'bounty';
}

/** The 현상수배 card on a ground with a 현상범 of the day: that one, not a nameless champion (false: none). */
function wanted(def = wantedDef()) {
  const G = A.G(), H = G.hunt, W = MORE.wanted;
  if (!def || H.wanted) return false;
  const m = A.monster(def.mon) || A.pickMonster(true);
  const e = A.addEnemy(m, 'champ', { name: '정예', scale: W.scale }, ++G.packs, K.spotNear(5, 7));
  if (!e) return false;
  const a = K.affixOf(G) || 'swift', a2 = K.affixOf(G, a);
  K.affix(e, a);
  K.affix(e, a2);
  const how = e.name.split(' ').slice(0, -1).join(' ');
  e.name = def.name;
  e.wanted = def;
  e.hp = e.maxHp = e.maxHp * W.hp;
  e.capPerSec = W.cap;
  e.hopAt = 1 - W.hop;
  e.hopT = G.t + W.every;
  e.noticed = true;
  H.wanted = e;
  A.herald(`척살령: ${def.name}`, '맞으면 달아난다, 끝까지 쫓아라', 'red', { pri: 5, snd: 'thud', ms: 2200 });
  A.say(`관아의 척살령에 적힌 ${josa(def.name, '이')} 나타났습니다(${how}). 맞으면 달아나니 끝까지 쫓으세요.`, 'warn');
  K.note('elite:wanted');
  return true;
}

const SIDE4 = [[1, 0, '동'], [-1, 0, '서'], [0, 1, '남'], [0, -1, '북']];
function wantedTick() {
  const G = A.G(), H = G.hunt, e = H.wanted, W = MORE.wanted;
  if (!(e.hp > 0) || !G.enemies.includes(e)) { H.wanted = null; return; }
  if (e.hp >= e.maxHp * e.hopAt && G.t < e.hopT) return;
  // 달아남: to another place 6~9 tiles off, a beat later
  e.hopAt = Math.max(0.1, e.hopAt - W.hop);
  e.hopT = G.t + W.every;
  const at = K.spotNear(6, 9);
  if (!at) return;
  if (A.M().fx.h_kill) A.addFx('h_kill', e.x, e.y - 10, { scale: 0.8 });
  A.floatText(e.x, e.y - 50, '달아났다!', '#ffd84a', true);
  A.relocate(e, at);
  const p = G.player, dx = at[0] - p.tx, dy = at[1] - p.ty, s = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? SIDE4[0] : SIDE4[1]) : (dy >= 0 ? SIDE4[2] : SIDE4[3]);
  A.banner(`${josa(e.name, '이')} ${s[2]}쪽으로 달아났다`);
  K.note('elite:wanted:hop');
}

function wantedDeath(e) {
  const G = A.G(), H = G.hunt;
  if (H.wanted === e) H.wanted = null;
  if (A.wantedCaught) A.wantedCaught(e.wanted);
  A.rollMats(e);
  A.rollMats(e);
  G.drops.push({ x: e.x - 16, y: e.y + 12, kind: 'chest' });
  G.drops.push({ x: e.x + 16, y: e.y + 12, kind: 'chest' });
  for (let i = 0; i < 8; i++) G.drops.push({ x: e.x + (i - 3.5) * 12, y: e.y - 6, kind: 'coin' });
  K.gain(0.06);
  H.wantedGot = e.wanted.name;
  A.herald('척살령 완수', e.wanted.name, 'gold', { pri: 6, snd: 'chest', ms: 2200 });
  K.note('elite:wanted:done');
}

// ------------------------------------------------------------------ ⑥ 비경

// The ground's 비경: its master, and what opens its door (c: the run's measure at the conquest).
const LAIR = {
  sea: { mon: '11017', name: '해룡왕', scale: 2.0, pats: ['tide', 'whirl', 'breath', 'ring'], hint: '스타일 S로 보스를 잡으면', ok: c => c.S },
  haunt: { mon: '8052', name: '처녀귀신', scale: 1.9, tint: GHOST_TINT, pats: ['hunt', 'phantoms', 'safe', 'ring'], hint: '받은 피해가 한 목숨에 못 미치게 정복하면', ok: c => c.taken < 1 },
  fox: { mon: 'y400270', name: '천년 구미호', scale: 1.25, tint: 'brightness(1.6) saturate(0.35)', pats: ['clones', 'tails', 'hunt', 'cross'], hint: '꼬리 달린 짐승을 아홉 번 넘게 잡은 뒤 정복하면', ok: c => c.tails >= 9 },
  island: { mon: '9013', name: '식인화 군주', scale: 2.2, pats: ['roots', 'seeds', 'venom', 'ring'], hint: '목표를 신속히 이루고 정복하면', ok: c => c.goal },
  bandit: { mon: '2001', name: '쇠스랑 노인', scale: 1.6, tint: 'brightness(0.7) saturate(1.6)', pats: ['charge', 'net', 'cross'], hint: '인질을 구하고 정복하면', ok: c => c.local === '인질 구출' },
};
// Elsewhere: the ground's boss in shadow, on a hard conquest (S, 위험도 V 이상).
const SHADOW = { tint: 'brightness(0.45) saturate(1.8) hue-rotate(250deg)', hint: '위험도 V 이상에서 스타일 S로 정복하면', ok: c => c.S && c.dz >= 5 };

function lairOf(G) {
  const d = LAIR[G.stage.id];
  if (d) return d;
  if (!G.boss || !G.boss.m) return null;
  const own = K.BOSS_PATTERNS[G.stage.id] || ['charge', 'ring'];
  return { mon: G.boss.m.id, m: G.boss.m, name: `그림자 ${G.boss.name}`, scale: (G.boss.scale || 1.4) * 1.05, tint: SHADOW.tint, pats: [...own, 'meteor'], hint: SHADOW.hint, ok: SHADOW.ok, shadow: true };
}

/** The conquest (hunt.js cleared): the 비경's door, when the run met its ground's measure. */
function cleared() {
  const G = A.G(), H = G.hunt;
  if (!H || H.mode === 'rush' || G.endless || G.dead) return;
  const d = lairOf(G);
  if (!d) return;
  const sc = K.styleScore(), pr = A.progress();
  const c = { S: sc >= K.GRADE.S, taken: H.taken || 0, goal: !!H.goalBonus, dz: A.dangerT(), tails: (pr.egg || {}).tails || 0, local: H.localGot || '' };
  if (!(H.lairForce || d.ok(c))) return;
  const at = K.spotNear(2, 3);
  if (!at) return;
  const t = G.t, L = MORE.lair;
  H.gate = { at, d, from: t + L.wait, until: t + L.wait + L.gate };
  A.later(L.wait, () => {
    if (A.G() !== G || !H.gate) return;
    A.herald('비경의 문', `${L.gate}초 안에 들어서라`, 'purple', { pri: 8, snd: 'boss', ms: 2400 });
    A.say(`보스가 쓰러진 자리에 비경의 문이 열렸습니다. ${L.gate}초 안에 들어서면 비경의 주인과 겨룹니다.`, 'sys');
  });
  K.note('event:lair:gate');
}

/** The results wait while the door is open or its master stands (game.js clearStage). */
function holding() {
  const G = A.G(), H = G && G.hunt;
  return !!(H && (H.gate || H.lair) && !G.dead);
}

function lairTick() {
  const G = A.G(), H = G.hunt, t = G.t, L = MORE.lair;
  const g = H.gate;
  if (g) {
    if (t < g.from) return;
    if (t >= g.until) { H.gate = null; A.lootFeed('비경의 문이 닫혔습니다'); K.note('event:lair:shut'); return; }
    if (!K.inRing(g.at, L.ring)) return;
    H.gate = null;
    lairSpawn(g.d);
    return;
  }
  const e = H.lair;
  if (!e) return;
  if (!(e.hp > 0) || !G.enemies.includes(e)) { H.lair = null; return; }
  const since = t - e.lairT;
  if (since > L.leave) { leaveField(e, 'new_raid_hydra'); H.lair = null; A.lootFeed(`${e.name}${josa(e.name, '이').slice(e.name.length)} 안개 속으로 사라졌습니다`); return; }
  if (!e.raged && since > L.rage) { e.raged = true; e.dmg *= 1.3; A.herald(`${e.name} ${bossWord(e.name, 2)}`, bossLine(e.name, 'rage'), 'purple', { pri: 4, snd: 'boss' }); }
  if (t >= e.patT && !(e.stun > 0)) {
    e.patT = t + L.every * (e.raged ? 0.7 : 1);
    strike(e, e.lair.pats[Math.floor(Math.random() * e.lair.pats.length)]);
  }
}

function lairSpawn(d) {
  const G = A.G(), H = G.hunt, L = MORE.lair;
  const m = d.m || A.monster(d.mon) || G.boss.m;
  const e = A.addEnemy(m, 'mini', { name: d.name, scale: d.scale }, 0, K.spotNear(3, 4));
  if (!e) return;
  e.lair = d;
  e.lairT = G.t;
  if (d.tint) e.tint = d.tint;
  e.hp = e.maxHp = ((H.boss && H.boss.hp) || K.bossLifeOld()) * L.life;
  e.capPerSec = L.cap;
  e.dmg *= L.dmg;
  e.patT = G.t + 2.5;
  e.noticed = true;
  H.lair = e;
  if (A.M().fx.new_raid_hydra) A.addFx('new_raid_hydra', e.x, e.y - 30, { scale: 1.6 });
  A.herald(d.name, '비경의 주인이 깨어났다', 'purple', { pri: 8, snd: 'boss', ms: 2400 });
  A.say(bossLine(d.name, 'come'), 'warn');
  const au = A.audio();
  if (au) au.bgm('boss');
  K.note('boss:lair');
}

function lairDeath(e) {
  const G = A.G(), H = G.hunt, pr = A.progress(), id = G.stage.id;
  if (H.lair === e) H.lair = null;
  const n = (pr.lairs = pr.lairs || {})[id] = (pr.lairs[id] || 0) + 1;
  for (let i = 0; i < 2; i++) G.drops.push({ x: e.x + (i ? 24 : -24), y: e.y + 14, kind: 'chest' });
  A.rollSpecial(e);
  if (n === 1) { A.rollSpecial(e); A.rollSpecial(e); }
  A.rollMats(e);
  A.dropGear(e, 0);
  const coins = 10 + Math.round(G.level);
  pr.coins = (pr.coins || 0) + coins;
  A.lootFeed(`레이드주화 ${coins}개`);
  H.lairGot = { name: e.name, first: n === 1 };
  A.saveProgress();
  A.herald(killTitle(e.name), n === 1 ? '비경을 처음 열었다' : '비경의 주인을 꺾었다', 'gold', { pri: 9, ms: 2600, end: true });
  K.note('clear:lair');
}

/** The hero fell in the 비경 (game.js die): thrown out of it, not dead (the ground is already conquered). */
function lairLost() {
  const G = A.G(), H = G && G.hunt;
  if (!H || !G.cleared || !(H.lair || H.gate)) return false;
  if (H.lair) leaveField(H.lair, 'new_raid_hydra');
  H.lair = null;
  H.gate = null;
  const p = G.player;
  p.hp = p.maxHp * 0.3;
  A.herald('비경에서 밀려났다', '다음에 다시 열린다', 'red', { pri: 8, ms: 2200 });
  return true;
}

/** A body leaves the field (not killed): a puff where it stood. */
function leaveField(e, fx) {
  const G = A.G(), i = G.enemies.indexOf(e);
  if (i < 0) return;
  G.enemies.splice(i, 1);
  A.leave(e);
  if (fx && A.M().fx[fx]) A.addFx(fx, e.x, e.y - 20, { scale: 1.2 });
}

/** A red-tile blow of a named one, its name kept off the screen's banner (game.js raidPattern names a new blow after the
 *  ground's boss) and laid even after the conquest (raidSeq stops at G.cleared: its first wave). */
function strike(e, k) {
  const G = A.G(), seen = G.patSeen || (G.patSeen = {}), had = seen[k], cl = G.cleared;
  seen[k] = true;
  G.cleared = false;
  try { A.raidPattern(e, k); } finally { G.cleared = cl; if (!had) delete seen[k]; }
  K.note('pat:named');
}

// ------------------------------------------------------------------ ⑪ 난입

// Each class's three blows (the bosses' red tiles named for what the class does).
const RIVAL_PATS = {
  warrior: ['charge', 'xslash', 'cross'], rogue: ['iai', 'xslash', 'hunt'], mage: ['meteor', 'rain', 'ring'], poet: ['ring', 'plus', 'safe'],
  archer: ['arrows', 'volley', 'rain'], lancer: ['charge', 'trident', 'cross'], monk: ['palm', 'charge', 'plus'], magus: ['meteor', 'cross', 'ring'],
  celestial: ['blades', 'ring', 'plus'], dokkaebi: ['quake', 'sparks', 'charge'], reaper: ['iai', 'guillotine', 'hunt'],
};
const RIVAL_SAY = ['이 땅의 사냥감은 내 몫이다.', '네 솜씨를 보러 왔다.', '칼을 뽑아라.', '소문만 요란하구나.', '한 수 겨뤄 보자.'];
// The rival's body: no monster picture under the hero's figure (drawn by game.js drawParty); an empty one for the fall.
let BLANK = null;
function blankMon() {
  if (!BLANK) {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    BLANK = { id: 'rival', w: 28, h: 62, area: 1800, img: c, pages: [], rank: 1, name: '고수' };
  }
  return BLANK;
}

function rivalSpawn(force = false) {
  const G = A.G(), H = G.hunt, R = MORE.rival;
  const look = A.rivalLook && A.rivalLook();
  if (!look) { H.rival = false; return false; }
  const at = K.spotNear(4, 6);
  const e = at && A.addEnemy(blankMon(), 'mini', { name: look.name, scale: 1 }, 0, at);
  if (!e) { if (!force) H.rival = false; return false; }
  e.cls = look.cls;
  e.gear = look.gear;
  e.rival = { title: look.title, label: `「${look.title}」`, pats: RIVAL_PATS[look.cls.id] || ['charge', 'cross', 'ring'] };
  e.hp = e.maxHp = K.bossLifeOld() * R.life;
  e.capPerSec = R.cap;
  e.dmg *= R.dmg;
  e.patT = G.t + 3;
  e.rivalT = G.t;
  e.noticed = true;
  e.fdx = 0; e.fdy = 1; e.walkT = 0; e.poseT = 0;
  H.rival = e;
  if (A.M().fx.new_raid_sorcerer) A.addFx('new_raid_sorcerer', e.x, e.y - 30, { scale: 1.8 });
  A.herald('난입', `「${look.title}」 ${look.name}`, 'red', { pri: 7, snd: 'boss', ms: 2400 });
  A.say(`「${look.title}」 ${josa(look.name, '이')} 사냥터에 난입했습니다! 꺾으면 무훈 증표를 얻습니다.`, 'warn');
  A.later(1.2, () => { if (A.G() === G && e.hp > 0) A.say(`${look.name}: ${RIVAL_SAY[Math.floor(Math.random() * RIVAL_SAY.length)]}`); });
  K.note('mini:rival');
  return true;
}

function rivalTick(dt) {
  const G = A.G(), H = G.hunt, R = MORE.rival, t = G.t;
  if (H.rival === undefined) {
    if (H.act < 2) return;
    // (decided once, in the second act: G.wasCleared is known only after start)
    H.rival = !!(G.wasCleared && H.mode === 'conquer' && !G.endless && (Math.random() < R.chance || (window.__dbgHunt && window.__dbgHunt.rival))) ? 'due' : false;
  }
  const e = H.rival;
  if (e === 'due') {
    if (H.prog < R.at || H.warnAt !== null || H.wv.state !== 'idle' || (H.fieldBoss && H.fieldBoss.hp > 0)) return;
    rivalSpawn();
    return;
  }
  if (!e) return;
  if (!(e.hp > 0) || !G.enemies.includes(e)) { H.rival = false; return; }
  // the figure's walk and blows (game.js drawParty reads them as a companion's)
  e.fdx = e.mdx || 0;
  e.fdy = e.mdy === undefined ? 1 : e.mdy;
  if (e.moving) e.walkT += dt * 1000;
  if (e.atkAt !== undefined && e.atkAt !== e.atkSeen) { e.atkSeen = e.atkAt; e.pose = 'attack'; e.poseT = 0.22; }
  if (e.poseT > 0) e.poseT -= dt;
  if (H.warnAt !== null || t - e.rivalT > R.leave) {
    leaveField(e, 'new_raid_sorcerer');
    H.rival = false;
    A.lootFeed(`${e.name}${josa(e.name, '이').slice(e.name.length)} 물러갔습니다`);
    return;
  }
  if (t >= e.patT && !(e.stun > 0)) {
    e.patT = t + R.every;
    e.pose = 'cast';
    e.poseT = 0.3;
    strike(e, e.rival.pats[Math.floor(Math.random() * e.rival.pats.length)]);
  }
}

function rivalDeath(e) {
  const G = A.G(), H = G.hunt, R = MORE.rival, pr = A.progress(), s = A.qstats();
  if (H.rival === e) H.rival = false;
  const n = R.marks[0] + Math.floor(Math.random() * (R.marks[1] - R.marks[0] + 1));
  pr.marks = (pr.marks || 0) + n;
  (s.rivals = s.rivals || {})[e.rival.title] = (s.rivals[e.rival.title] || 0) + 1;
  s.rivalWins = (s.rivalWins || 0) + 1;
  A.saveProgress();
  A.lootFeed(`무훈 증표 ${n}개`);
  H.rivalGot = { name: e.name, title: e.rival.title, marks: n };
  if (A.M().fx.new_raid_sorcerer) A.addFx('new_raid_sorcerer', e.x, e.y - 30, { scale: 1.8 });
  A.herald('난입한 고수를 꺾었다', `「${e.rival.title}」 ${e.name}, 무훈 증표 ${n}`, 'gold', { pri: 7, snd: 'promote', ms: 2400 });
  K.note('mini:rival:down');
}

// ------------------------------------------------------------------ ④ 숙련 ★5, ⑨ 업적

export const STAR_MAX = 5;
/** 숙련 ★ of a conquest: ★1 the conquest, ★2 the objective swift, ★3 an S; ★4 that S at 위험도 VII or more; ★5 at X, or with
 *  less than a quarter of a life lost. */
function stars(base, g, H) {
  const dz = A.dangerT();
  let s = base;
  if (s >= 3 && g === 'S' && dz >= 7) s = 4;
  if (s >= 4 && (dz >= 10 || (H.taken || 0) < 0.25)) s = 5;
  return s;
}

const FEATS = [
  { id: 'nodash', name: '발로만 정복', desc: '질주 없이 정복', ok: c => c.dash === 0 },
  { id: 'clean', name: '깨끗한 몰이', desc: '몰이 파도 무피해 3번', ok: c => c.clean >= 3 },
  { id: 'groggy', name: '보스 꺾기', desc: '보스 그로기 2번', ok: c => c.groggy >= 2 },
  { id: 'frenzy', name: '폭주의 막타', desc: '폭주 중에 보스 처치', ok: c => c.frenzy },
  { id: 'swift', name: '신속한 목표', desc: '목표를 신속히 이룸', ok: c => c.goal },
  { id: 'exec', name: '처형인', desc: '한 판에 처형 20', ok: c => c.execs >= 20 },
  { id: 'sweep', name: '일망타진', desc: '한 판에 일망타진 5', ok: c => c.sweeps >= 5 },
  { id: 'quick', name: '쾌속 정복', desc: '2분 30초 안에 정복', ok: c => c.run <= 150 },
  { id: 'unhurt', name: '털끝 하나', desc: '받은 피해가 한 목숨에 못 미침', ok: c => c.taken < 1 },
];
const featCache = new Map();
/** A ground's three feats (the same three always: by its name). */
function featsOf(id) {
  let f = featCache.get(id);
  if (f) return f;
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const idx = [];
  for (let k = 0; idx.length < 3 && k < 40; k++) { const i = (h >>> (k % 24)) % FEATS.length; if (!idx.includes(i)) idx.push(i); else h = (h * 17 + 11) >>> 0; }
  for (let i = 0; idx.length < 3; i++) if (!idx.includes(i)) idx.push(i);
  f = idx.map(i => FEATS[i]);
  featCache.set(id, f);
  return f;
}
function featBits(id) { return ((A.progress().feats || {})[id]) || 0; }

/** At the grade (hunt.js grade, a conquest): the ground's feats met now; the new ones saved; ★5's 패. */
function graded(gr, H, m, run) {
  const G = A.G(), id = G.stage.id, pr = A.progress();
  if (H.mode !== 'conquer') return;
  const W = H.wv || { clean: 0 };
  const c = { dash: H.dashN || 0, clean: W.clean || 0, groggy: H.groggyN || 0, frenzy: !!H.frenzyKill, goal: !!H.goalBonus, execs: m.execs || 0, sweeps: m.sweeps || 0, run, taken: H.taken || 0 };
  const list = featsOf(id);
  let bits = featBits(id);
  const got = [];
  list.forEach((f, i) => { if (!(bits & (1 << i)) && f.ok(c)) { bits |= 1 << i; got.push(f.name); } });
  if (got.length) (pr.feats = pr.feats || {})[id] = bits;
  gr.feats = got;
  if (gr.stars >= STAR_MAX && !(pr.plaques || {})[id]) {
    (pr.plaques = pr.plaques || {})[id] = 1;
    const name = `${G.stage.name}의 패`;
    A.payReward({ mats: { [A.stageMat(id)]: 5 } }, name);
    gr.plaque = name;
  }
}

/** Feats of every ground together (titles may count them). */
function featCount() {
  let n = 0;
  for (const b of Object.values(A.progress().feats || {})) for (let v = b; v; v &= v - 1) n++;
  return n;
}

/** The stage card's line: the feats, the 패, the 비경's rumour. */
function cardLine(id) {
  const list = featsOf(id), bits = featBits(id), pr = A.progress();
  const n = list.filter((f, i) => bits & (1 << i)).length;
  const fs = list.map((f, i) => `${f.name}${bits & (1 << i) ? '(이룸)' : ''}`).join(', ');
  const lair = LAIR[id], seen = (pr.lairs || {})[id];
  const lairT = lair ? (seen ? `, 비경: ${lair.name} ${seen}번` : `, 비경의 소문: ${lair.hint}`) : seen ? `, 비경 ${seen}번` : '';
  return `<div class="party feat" style="font-size:11px">업적 ${n}/3: ${fs}${(pr.plaques || {})[id] ? `, ${'패'} 받음` : ''}${lairT}</div>`;
}

/** The results screen's line (game.js resultsHTML): new feats, the 패, the 비경, the 현상범, the rival, the ground's event. */
function results(style) {
  const G = A.G(), H = G && G.hunt;
  if (!H) return '';
  const out = [];
  if (style && style.feats) for (const f of style.feats) out.push(`새 업적 「${f}」`);
  if (style && style.plaque) out.push(style.plaque);
  if (H.lairGot) out.push(`비경: ${H.lairGot.name}${H.lairGot.first ? ' 첫 처치' : ''}`);
  if (H.wantedGot) out.push(`척살령 완수: ${H.wantedGot}`);
  if (H.rivalGot) out.push(`「${H.rivalGot.title}」 ${H.rivalGot.name} 격파, 무훈 증표 ${H.rivalGot.marks}`);
  if (H.localGot) out.push(H.localGot);
  return out.length ? `<div class="r-special r-feat">${out.map(x => `<span>${x}</span>`).join('')}</div>` : '';
}

// ------------------------------------------------------------------ hooks

function tick(dt) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  if (H.loc || H.herbUntil) localTick(dt);
  if (H.wanted) wantedTick();
  if (H.gate || H.lair) lairTick();
  if (H.rival !== false && !G.cleared && !G.endless) rivalTick(dt);
}

function kill(e) {
  if (e.wanted) wantedDeath(e);
  if (e.lair) lairDeath(e);
  if (e.rival) rivalDeath(e);
  if (e.locSack) localKill(e);
  const H = A.G().hunt;
  if (e.kind === 'boss' && H && K.frenzyOn()) H.frenzyKill = true;
}

/** Over the bodies: the 현상범's mark (연's cs_compass, turning), the 비경's door. */
function world(ctx) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  const e = H.wanted;
  if (e && e.hp > 0) {
    const y = e.y - e.m.h * e.scale - 22;
    A.fxLoop('cs_compass', e.x, y - 10, 0.28);
    ctx.font = 'bold 11px G9';
    ctx.textAlign = 'center';
    A.outline(`척살령 ${e.name}`, e.x, y - 30, '#ff7a5a');
  }
}

function ground(ctx) {
  const G = A.G(), H = G.hunt;
  if (!H) return;
  drawLocal(ctx);
  const g = H.gate;
  if (g && G.t >= g.from) {
    const [x, y] = K.ringAt(g.at), T = A.TILE, left = g.until - G.t;
    ctx.fillStyle = 'rgba(150,90,255,0.12)';
    ctx.beginPath(); ctx.arc(x, y, MORE.lair.ring * T, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8a0ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, MORE.lair.ring * T, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, left / MORE.lair.gate)); ctx.stroke();
    const im = K.propImg('war_gate');
    if (im) {
      const s = Math.min(1, 96 / Math.max(im.width, im.height));
      ctx.globalAlpha = left < 3 ? 0.5 + 0.5 * Math.abs(Math.sin(G.t * 6)) : 1;
      ctx.drawImage(im, Math.round(x - im.width * s / 2), Math.round(y - im.height * s), Math.round(im.width * s), Math.round(im.height * s));
      ctx.globalAlpha = 1;
    }
    ctx.font = 'bold 11px G9';
    ctx.textAlign = 'center';
    A.outline(`비경의 문 ${Math.ceil(left)}초`, x, y - 104, '#d8c0ff');
  }
}

/** The field thinned (a duel, the 비경): hunt.js spawn's floor. */
function thinK() {
  const H = A.G().hunt;
  return H && ((H.rival && H.rival !== 'due') || H.lair) ? 0.4 : 1;
}

export function initHuntMore(api, k) {
  A = api;
  K = k;
  // tests: force each piece
  window.__huntLocal = () => { const H = A.G() && A.G().hunt; if (!H) return false; H.localUsed = false; H.loc = null; return localEvent(); };
  window.__huntWanted = () => {
    const G = A.G(), H = G && G.hunt;
    if (!H) return false;
    const def = wantedDef() || { id: 'test', stage: G.stage.id, name: `붉은 눈 ${(G.mini && G.mini.name) || '우두머리'}`, mon: G.mini && G.mini.m && G.mini.m.id, gold: 100 };
    return wanted(def);
  };
  window.__huntRival = () => { const H = A.G() && A.G().hunt; if (!H) return false; H.rival = false; return rivalSpawn(true); };
  window.__huntLair = () => { const H = A.G() && A.G().hunt; if (!H) return false; H.lairForce = true; if (A.G().cleared && !H.gate && !H.lair) cleared(); return true; };
  window.__huntFeats = id => featsOf(id || A.G().stage.id).map(f => f.name);
  return { deck, deckDraw, wanted, localEvent, tick, kill, world, ground, cleared, holding, lairLost, stars, graded, featCount, featsOf, cardLine, results, thinK, LOCAL, LAIR, STAR_MAX };
}
