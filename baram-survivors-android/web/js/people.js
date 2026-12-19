// 사람 명부 (2026-12-10, 사용자 "레이드 쟁 대항전 ... ai랑 하는 느낌만 들 뿐이야 여전히"): 판마다 새로 뽑던 이름을 고정된 사람으로.
// 판을 기록해 보니 (docs/9cha_rules.md "사람 같은 판") AI 느낌은 움직임보다 말과 얼굴에서 왔다:
//  - 판마다 처음 보는 사람뿐이다. 같은 문파원도, 지난번 나를 잡은 흑월 사람도 다시 오지 않는다.
//  - 모두 같은 말투로 말하고, 2분에 같은 문장이 네다섯 번 나온다 ("저 왜 때려요 ㅠㅠ" 넷, "마비! 마비!" 다섯).
//  - 말이 혼잣말뿐이다. 묻는 말에 아무도 답하지 않고, 칭찬받은 사람도 말이 없다.
//  - 판의 시작과 끝 인사(ㅎㅇ, 수고하셨습니다)가 없다.
// 그래서:
//  1. 명부: 문파마다 사람들이 저장되어 (진행 기록 people), 같은 직업이면 그 사람이 다시 나온다. 만난 횟수, 함께 이긴 횟수,
//     나를 살려 준 일, 나를 잡은 일, 내가 잡은 일을 기억하고 판 처음에 그걸 말한다.
//  2. 말투: 사람마다 하나 (존댓말 그대로, 끝맺음 생략, ㅋ 붙임, 줄임말, 띄어쓰기 안 함, 물결, 느낌표). 같은 문장도 사람마다 달리 나온다.
//  3. 반복 막기: 한 판에서 45초 안에 나온 문장은 다시 고르지 않는다.
//  4. 주고받기: 물음에는 누가 답하고, 칭찬받은 사람은 받아치고, 자책에는 누가 다독이고, 인사에는 인사가 온다.
// 화면에 새로 그리는 것은 없고 채팅 줄과 말풍선만 쓴다 (렉 없음). 고르는 일은 누가 말할 때만 (몇 초에 한 번).

import { pick, rand as rnd, shuffle, fillWords as fill } from './util.js';
import { persTone, relNote } from './persona.js'; // (인간군상: 말버릇, 순하게, 주인공과의 관계)
import { persLine } from './lines.js';
import { aiWorn, wornBuyer } from './market.js'; // (산 코디 입기: 장터에서 코디를 산 사람은 그것을 입고 온다)

let A = null, H = null;
export function peopleInit(api, helpers) { A = api; H = helpers; }

export const PEOPLE = { cap: 80, reuse: 0.8, raidOwn: 0.45, recent: 45, threadGap: 6, replyP: 0.55, wornP: 0.3 };
const TIERS = ['peak', 'server', 'high', 'upper', 'mid', 'low', 'newbie'];

// ---------------------------------------------------------------- 말투
// polite: 그대로 · plain: 끝의 ! ~ . 를 떼고 · laugh: ㅋㅋ를 붙이고 · short: 줄임말(ㄳ ㅈㅅ ㅅㄱ ㄱㄱ ㅇㅇ) ·
// nospace: 띄어쓰기를 안 하고 · tilde: 물결과 ^^ · loud: 느낌표를 겹쳐
export const VOICES = ['polite', 'polite', 'plain', 'plain', 'laugh', 'short', 'nospace', 'tilde', 'loud'];
const SHORT = [[/감사합니다|감사해요|감사요|고마워요|고맙습니다/g, 'ㄳ'], [/죄송합니다|죄송해요|미안해요/g, 'ㅈㅅ'], [/수고하셨습니다|수고하셨어요|수고했어요/g, 'ㅅㄱ'],
  [/^(가요|갑시다|고고)!*$/, 'ㄱㄱ'], [/^네!*$/, 'ㅇㅇ'], [/^아니요!*$/, 'ㄴㄴ'], [/괜찮아요/g, 'ㄱㅊ'], [/축하해요|축하합니다/g, 'ㅊㅋ']];
export function voiced(b, text) {
  if (!b || b.hero || !text || typeof text !== 'string') return text;
  const v = b.voice || 'polite', r = Math.random();
  // (an urgent call or a sad one keeps its own tone: no ㅋㅋ or ^^ on 「암살 붙었어요!」, no !!! after ㅠ)
  const urgent = /!/.test(text), sad = /ㅠ/.test(text);
  let t = text;
  if (v === 'plain') t = t.replace(/[!~.]+$/, '') || text;
  else if (v === 'laugh') { if (r < 0.45 && !urgent && !sad && !/[ㅋㅎ]$/.test(t)) t = t.replace(/[.]+$/, '') + (r < 0.2 ? ' ㅋ' : ' ㅋㅋ'); }
  else if (v === 'short') { for (const [a, z] of SHORT) t = t.replace(a, z); t = t.replace(/[.]+$/, ''); }
  else if (v === 'nospace') { if (t.length <= 16 && r < 0.75) t = t.replace(/ +/g, ''); }
  else if (v === 'tilde') { if (/요[!.]?$/.test(t)) t = t.replace(/요[!.]?$/, '요~'); else if (r < 0.3 && !urgent && !sad) t = t.replace(/[.]+$/, '') + ' ^^'; }
  else if (v === 'loud' && !sad && r < 0.5) { t = /!$/.test(t) ? t.replace(/!+$/, '!!') : t + '!!'; }
  return persTone(b, t);
}

// ---------------------------------------------------------------- 반복 막기
/** True when this text was said in this fight within PEOPLE.recent seconds. */
export function recent(W, text) {
  if (!W || !text) return false;
  const m = W.saidRecent, G = A.G();
  return !!(m && m.has(text) && G.t - m.get(text) < PEOPLE.recent);
}
export function mark(W, text) {
  if (!W || !text) return;
  const m = W.saidRecent || (W.saidRecent = new Map()), G = A.G();
  m.set(text, G.t);
  if (m.size > 80) for (const [k, t] of m) if (G.t - t >= PEOPLE.recent) m.delete(k);
}
/** A line not said lately: gen() is asked up to four times. */
export function fresh(W, gen) {
  let t = '';
  for (let i = 0; i < 4; i++) { t = gen(); if (!t || !recent(W, t)) break; }
  if (t && recent(W, t)) return '';
  mark(W, t);
  return t;
}

// ---------------------------------------------------------------- 명부
function store() {
  const pr = A.progress();
  const P = pr.people || (pr.people = { n: 0, g: {} });
  return P;
}
function roster(key) { const P = store(); return P.g[key] || (P.g[key] = []); }
const tierIx = t => { const i = TIERS.indexOf(t); return i < 0 ? 6 : i; };
const voiceOf = () => pick(VOICES);

/** Each fighter of the fight is someone of its guild's roster (the same class, a 급 near): the name, the voice and the talk
 *  are that person's; one not found is a new person added to the roster. The 무한장 has its own (muhanRoster). */
export function peopleBind(W) {
  if (!A || !W || W.muhan || W.arena || W.practiceRoom) return;
  const used = new Set();
  const ourGuild = W.teams && W.teams[0] && W.teams[0].name || '청운';
  for (const b of W.bodies) {
    if (!b.cls || b.hero || b.troop || b.cmdr || b.alt || b.gate || !b.tier) continue;
    let key;
    if (W.raid) key = Math.random() < PEOPLE.raidOwn ? ourGuild : '떠돌이';
    else key = (W.teams && W.teams[b.team] && W.teams[b.team].name) || (b.team === 0 ? ourGuild : '흑월');
    const list = roster(key);
    const near = list.filter(p => p.c === b.cls.id && !used.has(p.id) && Math.abs(tierIx(p.t) - tierIx(b.tier)) <= 1);
    let p = near.length && Math.random() < PEOPLE.reuse ? near.sort((x, y) => (y.met || 0) - (x.met || 0) + Math.random() * 2 - 1)[0] : null;
    if (!p) {
      const P = store();
      // (장터에서 그 직업 코디를 산 사람이 가끔 새 얼굴로: 산 것을 입고)
      const by = Math.random() < PEOPLE.wornP ? wornBuyer(b.cls.id) : null;
      p = { id: ++P.n, n: by && !list.some(q => q.n === by.n) ? by.n : b.name, c: b.cls.id, t: b.tier, v: voiceOf(), ch: Math.round(b.chatty * 100) / 100, met: 0, w: 0, rez: 0, kh: 0, hk: 0 };
      // (a name already in the roster: a number after it, as a server's would)
      if (list.some(q => q.n === p.n)) p.n = p.n + (10 + ((Math.random() * 89) | 0));
      list.push(p);
      if (list.length > PEOPLE.cap) {
        // the one met least (and longest ago) leaves the roster
        let lo = 0;
        for (let i = 1; i < list.length - 1; i++) if ((list[i].met || 0) < (list[lo].met || 0)) lo = i;
        list.splice(lo, 1);
      }
    }
    used.add(p.id);
    p.t = b.tier;
    b.name = p.n;
    b.voice = p.v;
    b.chatty = p.ch;
    b.person = p;
    b.pkey = key;
    const w = b.gear && aiWorn(p.n, b.cls.id);
    if (w) { const was = b.gear.cos; b.gear = { ...b.gear }; Object.defineProperty(b.gear, 'cos', { value: { ...(was || {}), ...w }, enumerable: false, writable: true }); }
  }
}

// ---------------------------------------------------------------- 지나가는 사냥꾼 (game.js STRANGER, 게임성 분석 4차 #4)
/** Someone of the hunting grounds' roster ('사냥터') for a stranger passing through a conquered ground: one met before
 *  (the one met most, give or take) now and then, else a new one added. classes: the class ids that may come; not: ids
 *  already in this hunt; name(): a new one's name (war.js aiName). Returns the person or null. */
export function peopleStranger(classes, not, name) {
  if (!A || !classes || !classes.length) return null;
  const list = roster('사냥터');
  const known = list.filter(p => classes.includes(p.c) && !not.has(p.id));
  // (자주 본 사람 셋 가운데 하나: 한 사람만 거듭 오지 않게)
  let p = known.length && Math.random() < 0.5 ? known.sort((x, y) => (y.met || 0) - (x.met || 0))[(Math.random() * Math.min(3, known.length)) | 0] : null;
  if (!p) {
    const P = store();
    p = { id: ++P.n, n: name(), c: pick(classes), t: 'mid', v: voiceOf(), ch: 0.5, met: 0, w: 0, rez: 0, kh: 0, hk: 0 };
    if (list.some(q => q.n === p.n)) p.n = p.n + (10 + ((Math.random() * 89) | 0));
    list.push(p);
    if (list.length > PEOPLE.cap) {
      let lo = 0;
      for (let i = 1; i < list.length - 1; i++) if ((list[i].met || 0) < (list[lo].met || 0)) lo = i;
      list.splice(lo, 1);
    }
  }
  return p;
}

/** The hero as the others call it: its class without 「(나)」 (it has no name of its own); `none` when there is no hero yet.
 *  (한 곳에: banter.js와 war.js가 따로 베껴 쓰던 것 — banter.js 것은 W.hero가 없을 때 넘어졌음) */
export const heroCall = (W, none = '그쪽') => (W && W.hero && W.hero.name || '').replace('(나)', '').trim() || none;
function guildOf(W, t) { return (W.teams && W.teams[t] && W.teams[t].name) || ''; }
/** A line from a fighter to the chat (party for ours and the raid, shout for another guild) and its bubble. */
function post(W, b, text, own = null) {
  const G = A.G();
  if (!G || !b || !text || W.over && !own) return false;
  const ours = b.team === 0 || W.raid;
  const t = voiced(b, text);
  mark(W, t);
  b.bubble = { text: H.bubble(t), t: G.t };
  A.say(`${ours ? '' : `[${guildOf(W, b.team)}] `}${b.name}: ${t}`, ours ? 'party' : 'shout');
  W.lastLine = G.t;
  return true;
}
const speakersOf = (W, team, not) => W.bodies.filter(b => b.team === team && b.cls && !b.hero && !b.troop && !b.cmdr && !b.dead && b !== not);

// ---------------------------------------------------------------- 판의 시작: 인사와 기억
const L = {
  hi: ['ㅎㅇ', 'ㅎㅇㅎㅇ', '안녕하세요', '하이', '오늘 첫판이다', '잘 부탁드려요', '반가워요', 'ㅎㅇ요', '다들 왔어요?'],
  hiBack: ['ㅎㅇ', 'ㅎㅇㅎㅇ', '안녕하세요', '하이요', 'ㅎㅇ요'],
  knownAlly: ['{h}님 또 뵙네요', '{h}님 오늘도 같이네요 ㅎㅎ', '오 {h}님이다', '{h}님 지난번에 잘하시던데', '{h}님 반가워요', '{h}님 또 만났다'],
  rezAlly: ['{h}님 오늘도 눕지 마요 ㅋㅋ', '{h}님 누우면 또 제가 살려드림', '{h}님 지난번처럼 제 옆에 붙어요'],
  winAlly: ['{h}님 있으면 이기던데', '{h}님이랑 하면 잘 풀림', '{h}님 오늘도 버스 부탁해요 ㅋ'],
  foeGrudge: ['{h} 또 왔네 ㅋ', '{h} 지난번처럼 눕혀 준다', '{h} 아직도 그 장비냐 ㅋ', '어 {h}다 ㅋㅋ 오늘도 잡는다'],
  foeRevenge: ['{h} 지난번 빚 갚는다', '{h} 기억한다', '{h} 오늘은 안 당한다', '{h} 너 오늘 각오해라'],
  foeKnown: ['{g} 또 너희냐', '{g} 오늘도 붙네', '또 {g}이네 ㅋ', '{g} 지난번처럼 털어 준다'],
};
/** As the fight opens: two or three of ours say hello (one an old acquaintance, by what it remembers), one of a foe guild
 *  that met the hero before says so. */
export function peopleOpen(W) {
  if (!A || !W || W.muhan || W.arena) return;
  const G = A.G(), h = heroCall(W);
  const ours = shuffle(speakersOf(W, 0));
  const known = ours.filter(b => b.person && b.person.met > 0).sort((a, b) => (b.person.met + 3 * b.person.rez + 2 * b.person.w) - (a.person.met + 3 * a.person.rez + 2 * a.person.w));
  let at = rnd(0.6, 1.4);
  const q = [];
  const k = known[0];
  if (k) {
    const p = k.person;
    q.push([k, fill(pick(p.rez > 0 && Math.random() < 0.6 ? L.rezAlly : p.w >= 2 && Math.random() < 0.6 ? L.winAlly : L.knownAlly), { h })]);
  }
  const fresh = ours.filter(b => b !== k).slice(0, 1 + (Math.random() < 0.5 ? 1 : 0));
  for (const b of fresh) q.push([b, pick(L.hi)]);
  if (fresh.length && Math.random() < 0.6) { const r = ours.find(b => b !== k && !fresh.includes(b)); if (r) q.push([r, pick(L.hiBack)]); }
  if (!W.raid) {
    const foes = W.bodies.filter(b => b.team !== 0 && b.cls && b.person && b.person.met > 0 && !b.troop && !b.cmdr);
    // (원수는 war.js pkStart가 따로 인사한다)
    const g = foes.find(b => b.person.kh > 0 && !b.nemesis) || foes.find(b => b.person.hk > 0 && !b.nemesis) || (Math.random() < 0.5 ? foes.find(b => !b.nemesis) : null);
    if (g) {
      const p = g.person;
      q.push([g, fill(pick(p.kh > 0 ? L.foeGrudge : p.hk > 0 ? L.foeRevenge : L.foeKnown), { h, g: guildOf(W, 0) }), true]);
    }
  }
  for (const [b, text] of q) {
    A.later(at, () => { if (A.G().war === W && !W.over) post(W, b, text); });
    at += rnd(0.7, 1.8);
  }
  W.lastLine = G.t;
}

// ---------------------------------------------------------------- 판 중: 기억할 일
/** kind: 'killedHero' (b took the hero down) · 'heroKilled' (the hero took b down) · 'revive' (b raised the hero) · 'heroKill' (b fell to the hero). */
export function peopleEvent(W, kind, b) {
  // (인간군상: 이름이 있는 사람이면 명부 밖이어도 관계로 남는다. 무한장, 결투장에서 이긴 건 'beat')
  if (A && W && b && !b.hero && b.cls && b.name && !b.troop && !b.cmdr) relNote(b.name, kind === 'heroKilled' ? (W.muhan || W.arena ? 'beat' : 'kill') : kind === 'killedHero' ? 'lost' : kind === 'revive' ? 'saved' : null);
  if (!A || !W || W.muhan || !b || !b.person) return;
  const p = b.person;
  if (kind === 'killedHero') p.kh = (p.kh || 0) + 1;
  else if (kind === 'heroKilled') p.hk = (p.hk || 0) + 1;
  else if (kind === 'revive') p.rez = (p.rez || 0) + 1;
}
/** The hero's own run of kills: one of ours says so (three in twenty seconds). */
export function peopleHeroKill(W) {
  if (!A || !W || W.muhan || W.raid) return;
  const G = A.G();
  const ks = (W.heroKs = (W.heroKs || []).filter(t => G.t - t < 20));
  ks.push(G.t);
  if (ks.length !== 3 || G.t - (W.heroKsSaid || -99) < 40) return;
  W.heroKsSaid = G.t;
  const w = pick(speakersOf(W, 0));
  if (w) A.later(rnd(0.6, 1.5), () => post(W, w, fill(pick(['{h}님 미쳤다', '{h}님 혼자 다 잡네 ㅋㅋ', '와 {h}님 뭐임', '{h}님 캐리 ㄷㄷ', '{h}님 따라갈게요']), { h: heroCall(W) })));
}

// ---------------------------------------------------------------- 판의 끝: 인사와 기록
const END = {
  win: ['수고하셨습니다', 'ㅅㄱㅅㄱ', '수고요', 'ㅅㄱ', '고생하셨습니다', '굿굿', '한 판 더 가실 분?', '{h}님 수고요', '오늘 잘 풀리네'],
  lose: ['수고하셨습니다', 'ㅅㄱ', '아쉽다', '다음엔 이겨요', '수고요 ㅠ', '한 판 더?', '아 아깝다', '고생하셨어요'],
  foeWin: ['ㅅㄱ ㅋ', '수고', '쉬웠다', '{g} 다음에 또 와라'],
  foeLose: ['다음에 보자', '{g} 기억한다', '아 졌네', 'ㅅㄱ'],
};
/** As the fight ends: everyone met is remembered (a win with ours counted), and a few say goodbye quickly (before the result). */
export function peopleEnd(W, won) {
  if (!A || !W || W.muhan || W.arena) return;
  for (const b of W.bodies) {
    const p = b.person;
    if (!p) continue;
    p.met = (p.met || 0) + 1;
    if (won && b.team === 0) p.w = (p.w || 0) + 1;
    p.seen = Date.now();
  }
  const h = heroCall(W);
  const ours = shuffle(speakersOf(W, 0)).slice(0, 2 + (Math.random() < 0.5 ? 1 : 0));
  let at = 0.15;
  // (real time: the fight's clock stops once it is over, and A.later with it; all before the result shows, 1.4 s)
  for (const b of ours) { const text = persLine(won ? 'win' : 'wipe', b, null, 0.4) || fill(pick(won ? END.win : END.lose), { h }); setTimeout(() => post(W, b, text, true), at * 1000); at += rnd(0.2, 0.4); }
  if (!W.raid) {
    const foe = pick(W.bodies.filter(b => b.team !== 0 && b.cls && !b.troop && !b.cmdr && !b.hero));
    if (foe) setTimeout(() => post(W, foe, persLine(won ? 'wipe' : 'win', foe, null, 0.4) || fill(pick(won ? END.foeLose : END.foeWin), { g: guildOf(W, 0) }), true), (at + 0.1) * 1000);
  }
}

// ---------------------------------------------------------------- 주고받기
const ANS = {
  raid: ['빨간 바닥만 피하면 돼요', '공대장님 말 따라요', '그냥 딜만 하세요', '보라 원 받으면 떨어지면 돼요', '저도 잘 몰라요 ㅋㅋ', '따라오세요', '보스 뒤에 붙어요'],
  war: ['분대장 따라가요', '그냥 같이 다녀요', '거점 쪽으로요', '치유사 옆에 붙어요', '저도 몰라요 ㅋ', '저 따라와요', '지도 보세요'],
  any: ['ㅇㅇ', '네', '글쎄요', 'ㄴㄴ', '아마도?', '몰라요 ㅋㅋ'],
  praised: ['ㅎㅎ 감사요', 'ㄳㄳ', '장비빨이에요 ㅋ', '에이 아니에요', '운 좋았어요', 'ㅋㅋ 오늘 손이 좀 풀림', '부끄럽네요'],
  sad: ['ㄱㅊㄱㅊ', '괜찮아요', 'ㅋㅋㅋ', '다시 가요', '토닥토닥', '그럴 수 있죠', '저도 아까 누움 ㅋ'],
  hello: ['ㅎㅇ', 'ㅎㅇㅎㅇ', '안녕하세요', '하이요'],
};
const PRAISE = /미쳤|대단|잘하|든든|굿|최고|압도|딜 1등|반피|버스|장비 구경|캐리/;
const SAD = /방심|놓쳤|누웠|죽었|못 봤|아 또|실수/;
/** A line of ours was just said (`text` by `b`): now and then someone answers it. */
export function followUp(W, b, text) {
  if (!A || !W || W.over || W.muhan || !b || !text || b.team !== 0 && !W.raid) return;
  const G = A.G();
  if (G.t - (W.threadT || -99) < PEOPLE.threadGap) return;
  const ours = speakersOf(W, 0, b);
  if (!ours.length) return;
  let who = null, pool = null;
  const named = ours.find(m => m.name && text.includes(m.name));
  if (named && PRAISE.test(text) && Math.random() < 0.7) { who = named; pool = ANS.praised; }
  else if (/\?$|어떻게|어디|뭐 눌러|뭐예요|해요\?/.test(text) && Math.random() < PEOPLE.replyP) { who = pick(ours); pool = Math.random() < 0.7 ? (W.raid ? ANS.raid : ANS.war) : ANS.any; }
  else if (SAD.test(text) && Math.random() < 0.35) { who = pick(ours); pool = ANS.sad; }
  else if (/^(ㅎㅇ|안녕|하이)/.test(text) && Math.random() < 0.5) { who = pick(ours); pool = ANS.hello; }
  if (!who) return;
  W.threadT = G.t;
  A.later(rnd(1.3, 3.2), () => {
    if (W.over || A.G().war !== W || who.dead) return;
    const t = fresh(W, () => pick(pool));
    if (t) post(W, who, t);
  });
}

/** Test: the rosters (names, counts, what each remembers). */
export function peopleState() {
  const P = store(), out = {};
  for (const [k, l] of Object.entries(P.g)) out[k] = l.map(p => ({ n: p.n, c: p.c, t: p.t, v: p.v, met: p.met, w: p.w, rez: p.rez, kh: p.kh, hk: p.hk }));
  return out;
}

// ---------------------------------------------------------------- 복수 (war.js PLAY_STYLE)
const REVENGE = {
  ally: ['{n} 아까 너!', '{n} 어디 갔냐', '{n} 기다려라', '아까 {n}한테 당함 ㅂㄷ', '{n} 잡으러 감'],
  hero: ['{n} 아까 그 사람 어디 갔냐', '{n} 기다려라', '{n} 아까 너지', '{n} 다시 붙자'],
};
/** A fallen one back from the camp, after its killer: says so (ours in the party chat, a foe's after the hero shouted). */
export function peopleRevenge(W, b, foe, force = false) {
  if (!A || !W || W.over || !b || !foe || (!force && Math.random() > 0.6)) return;
  const G = A.G();
  // (force: 영웅에게 잡힌 사람은 반드시 한마디 한다. 겹쳐 나오지 않게 2초만 띄운다)
  if (G.t - (W.revengeT || -99) < (force ? 2 : 8)) return;
  W.revengeT = G.t;
  const n = foe.hero ? heroCall(W) : foe.name;
  // (연출 전수 점검 2026-12-13: 잡힌 둘이 3초 사이로 같은 말 "전사 아까 너지"를 했다 — 바로 앞의 말은 다시 고르지 않는다)
  const one = L => { const l = pick(L.filter(x => x !== W.revengeLine)); W.revengeLine = l; return l; };
  if (b.team === 0) post(W, b, fill(one(REVENGE.ally), { n }));
  else if (foe.hero) post(W, b, fill(one(REVENGE.hero), { n }));
}

// ---------------------------------------------------------------- PK의 기억 (war.js PK 손맛, 2026-12-11)
/** A fighter's line in the chat (its voice, the guild's tag for another guild): war.js's 원수, 결투, 현상금 lines. */
export function peopleSay(W, b, text) { return post(W, b, text); }
/** 원수: of the other guilds' people in this fight, the one who took the hero down most often before (kh, at least `min`). */
export function peopleNemesis(W, min = 2) {
  if (!A || !W || W.muhan || W.raid || W.arena) return null;
  let best = null;
  for (const b of W.bodies) {
    const p = b.person;
    if (!p || b.team === 0 || b.hero || b.troop || b.cmdr || (p.kh || 0) < min) continue;
    if (!best || p.kh > best.person.kh || (p.kh === best.person.kh && (p.hk || 0) < (best.person.hk || 0))) best = b;
  }
  return best;
}
/** What the PK left in a person's memory. kind: 'settle' (the hero paid back its 원수: one fall forgiven) ·
 *  'duelWon' (b beat the hero 1:1) · 'duelLost' (the hero beat b 1:1). */
export function peopleNote(W, b, kind) {
  if (A && b && b.name && !b.hero) relNote(b.name, kind === 'duelWon' ? 'lost' : kind === 'duelLost' ? 'beat' : null);
  if (!A || !W || W.muhan || !b || !b.person) return;
  const p = b.person;
  if (kind === 'settle') { p.paid = (p.paid || 0) + 1; p.kh = Math.max(0, (p.kh || 0) - 1); }
  else if (kind === 'duelWon') p.dw = (p.dw || 0) + 1;
  else if (kind === 'duelLost') p.dl = (p.dl || 0) + 1;
}
