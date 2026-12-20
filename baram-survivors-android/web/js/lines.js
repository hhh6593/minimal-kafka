// 대사 은행 (2026-12-05, 사용자 "AI와 마을 사람이 진짜 사람처럼", docs/9cha_rules.md "대사 은행"): no model at run time, only many
// hand-written lines (lines_town.js, lines_fight.js) and a small picker.
//  - A line comes from a situation ('town.greet', 'war.charge' …). A speaker has a persona, fixed by its name (or set by the
//    caller: a war's 입문자 is a 뉴비), and a class: its persona's own rows and its class's come up often, the plain rows else.
//  - Slots ({item}, {map}, {boss} …) are filled from the game's own names (data.js stages and raids, avatar.js gear,
//    titles.js AI titles), with the right particle after a word ({item:을} → 을/를).
//  - Each list keeps the last few it gave (a ring a list), so a line does not come back soon.
//  - Pairs ("A|B"): one says, the other answers; the town's chats and groups are made of them.
// Cheap: a line is picked when someone speaks (seconds apart), never a frame; the lists are split once, when first asked.
import { CLASSES, STAGES, RAIDS } from './data.js';
import { pick, batchim, particle as utilParticle, hash31 } from './util.js';
import { GEAR } from './avatar.js';
import { AI_TITLES } from './titles.js';
import { TOWN_LINES } from './lines_town.js';
import { FIGHT_LINES } from './lines_fight.js';
import { TALK_LINES } from './lines_talk.js';
import { RAID_LINES } from './lines_raid.js';
import { EXTRA_LINES } from './lines_extra.js';
import { MORE_LINES, MORE_LINES_B } from './lines_more.js';
import { REACT_LINES } from './lines_react.js'; // (마을 사람의 눈길, 북적이는 무리, 무한장)
import { NEWS_LINES } from './lines_news.js'; // (마을 소식, 정사의 눈길, 가게 사람의 말)
import { PERS_LINES, REL_LINES } from './lines_pers.js'; // (인간군상: 성격마다의 말, 관계에 따른 말)
import { ARCH, archOf, relMood, roughLevel, soften } from './persona.js';

export const PERSONAS = { vet: '고인물', newb: '뉴비', brag: '허세꾼', healer: '친절한 치유사', trader: '장사꾼', grump: '투덜이', quiet: '과묵한', prank: '장난꾸러기' };
const PKEYS = Object.keys(PERSONAS);
export const SLOTS = ['name', 'hero', 'item', 'map', 'boss', 'raid', 'title', 'class', 'guild', 'town', 'mob', 'money', 'point', 'foe'];
// particle forms after a slot: [after a final consonant, after a vowel] (으로/로: ㄹ takes 로)
const JOSA = { 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 은: ['은', '는'], 는: ['은', '는'], 과: ['과', '와'], 와: ['과', '와'],
  으로: ['으로', '로'], 로: ['으로', '로'], 아: ['아', '야'], 야: ['아', '야'], 이랑: ['이랑', '랑'], 랑: ['이랑', '랑'], 이나: ['이나', '나'], 나: ['이나', '나'],
  이에요: ['이에요', '예요'], 예요: ['이에요', '예요'], 이야: ['이야', '야'], 이다: ['이다', '다'], 다: ['이다', '다'], 이면: ['이면', '면'], 면: ['이면', '면'] };
export const JOSA_FORMS = Object.keys(JOSA);
export const GUILD_NAMES = ['청운', '흑월', '백호', '주작', '현무', '청룡', '천하', '무림', '은하', '적월', '설화', '비천'];
// (the files add to one another: a key in two of them has the rows of both)
const BANK = new Map();
for (const src of [TOWN_LINES, TALK_LINES, FIGHT_LINES, RAID_LINES, EXTRA_LINES, MORE_LINES, MORE_LINES_B, REACT_LINES, NEWS_LINES]) {
  for (const k of Object.keys(src)) {
    const rows = src[k].split('\n').map(s => s.trim()).filter(Boolean);
    BANK.set(k, BANK.has(k) ? BANK.get(k).concat(rows) : rows);
  }
}
// 인간군상 (persona.js): an archetype's rows as 'p.<kind>@<archetype>', the relations' as 'rel.<mood>' and 'rel.<mood>@<archetype>'
const rowsOf = t => t.split('\n').map(s => s.trim()).filter(Boolean);
for (const [a, kinds] of Object.entries(PERS_LINES)) for (const [k, t] of Object.entries(kinds)) {
  if (k in REL_LINES) BANK.set('rel.' + k + '@' + a, rowsOf(t)); else BANK.set('p.' + k + '@' + a, rowsOf(t));
}
for (const [k, t] of Object.entries(REL_LINES)) BANK.set('rel.' + k, rowsOf(t));

// ---------------------------------------------------------------- the game's names for the slots
const plain = s => typeof s === 'string' && s && !/[A-Za-z]/.test(s);
let SRC = null;
function sources() {
  if (SRC) return SRC;
  const stages = STAGES.filter(s => !s.hidden && !s.raid && plain(s.name));
  const items = {}, all = [];
  for (const c of CLASSES) {
    const g = GEAR[c.id];
    if (!g) continue;
    items[c.id] = [...(g.weapon || []), ...(g.armor || []), ...(g.shield || [])].filter(plain);
    all.push(...items[c.id]);
  }
  const t = AI_TITLES;
  SRC = {
    maps: stages.map(s => s.name),
    bosses: [...stages.map(s => s.boss && s.boss.name), ...RAIDS.map(r => r.boss && r.boss.name)].filter(plain),
    raids: RAIDS.map(r => r.name).filter(plain),
    mobs: stages.map(s => s.mini && s.mini.name).filter(plain),
    items, all,
    titles: [...t.high.list, ...t.upper.list, ...t.server.list, ...t.mid.list].filter(plain),
    classes: CLASSES.filter(c => !c.hidden).map(c => c.name),
    towns: ['국내성', '부여성', '한지 마을'],
    money: ['삼천 전', '오천 전', '만 전', '이만 전', '칠천 전', '천오백 전', '만오천 전', '사천 전'],
  };
  return SRC;
}
let nameFn = null, heroWord = '나그네';
/** Hooks from the game: how a passer-by is named (war.js aiName), how the hero is called (its class's name). */
export function initLines(o = {}) { if (o.name) nameFn = o.name; if (o.hero) heroWord = o.hero; }
export function setHero(word) { if (word) heroWord = word; }
const FALLBACK_NAMES = ['바람', '달빛', '청운', '은월', '화랑', '설화', '무영', '별빛', '하늘', '초롱'];

function slotValue(k, who, ctx) {
  if (ctx && ctx[k] != null) return ctx[k];
  const S = sources(), cid = who && (who.cid || (who.cls && who.cls.id));
  switch (k) {
    case 'name': case 'foe': return nameFn ? nameFn() : pick(FALLBACK_NAMES);
    case 'hero': return heroWord;
    case 'item': return pick(cid && S.items[cid] && S.items[cid].length ? S.items[cid] : S.all);
    case 'map': return pick(S.maps);
    case 'boss': return pick(S.bosses);
    case 'raid': return pick(S.raids);
    case 'mob': return pick(S.mobs);
    case 'title': return pick(S.titles);
    case 'class': return pick(S.classes);
    case 'guild': return pick(GUILD_NAMES);
    case 'town': return pick(S.towns);
    case 'money': return pick(S.money);
    case 'point': return '거점';
  }
  return '';
}
/** The particle after a slot (util.js's batchim·particle; the forms util.js does not know — 이랑·랑, 나, 이에요·예요, 이야, 다, 이면·면 — from this table). */
function particle(word, form) {
  const p = JOSA[form];
  if (!p) return form;
  return UTIL_FORMS.has(form) ? utilParticle(word, form) : batchim(word) ? p[0] : p[1];
}
const UTIL_FORMS = new Set(['이', '가', '을', '를', '은', '는', '과', '와', '으로', '로', '아', '야', '이나', '이다']);
const SLOT_RE = /\{([a-z]+)(?::([가-힣]+))?\}/g;
/** A row with its slots filled (who: the speaker, for its class's gear; ctx: values the caller knows). */
export function fill(t, who, ctx) {
  if (t.indexOf('{') < 0) return t;
  return t.replace(SLOT_RE, (_, k, j) => { const v = String(slotValue(k, who, ctx)); return j ? v + particle(v, j) : v; });
}

// ---------------------------------------------------------------- personas
/** A speaker's persona: set once (by the caller, or from its name: the same name always talks the same way). */
export function personaOf(who) {
  if (!who) return null;
  if (who.pz) return who.pz;
  // (인간군상: a named one talks in its archetype's old persona — the rude one a 투덜이's rows, the 사기꾼 a 장사꾼's)
  const ak = who.name && archOf(who);
  if (ak && ARCH[ak].fb) return (who.pz = ARCH[ak].fb);
  const s = String(who.name || '');
  return (who.pz = PKEYS[hash31(s) % PKEYS.length]);
}
export function setPersona(who, key) { if (who && PERSONAS[key]) who.pz = key; return who; }

// ---------------------------------------------------------------- picking
const recent = new Map();
/** One row of a list, not one of the last few given from it. */
function pickIn(key) {
  const a = BANK.get(key);
  if (!a || !a.length) return null;
  if (a.length === 1) return a[0];
  let h = recent.get(key);
  // (a long list keeps more of its last rows: 마을 사람의 눈길 — the same word seldom twice in one visit)
  if (!h) recent.set(key, (h = { r: new Int16Array(Math.min(a.length > 24 ? 14 : 8, a.length >> 1) || 1).fill(-1), i: 0 }));
  let k = 0;
  for (let n = 0; n < 10; n++) { k = (Math.random() * a.length) | 0; if (!h.r.includes(k)) break; }
  h.r[h.i] = k;
  h.i = (h.i + 1) % h.r.length;
  return a[k];
}
/** Which list a speaker draws from: its persona's (about four in ten), its class's (two in ten), the plain one. */
function keyFor(cat, who) {
  const p = who ? personaOf(who) : null, cid = who && (who.cid || (who.cls && who.cls.id));
  const pk = p && cat + '@' + p, ck = cid && cat + '#' + cid, r = Math.random();
  // (the town's own people, persona 'npc': their own rows whenever the situation has them — they talk as townsfolk, not players)
  if (p === 'npc' && BANK.has(pk)) return pk;
  if (pk && r < 0.42 && BANK.has(pk)) return pk;
  if (ck && r < 0.62 && BANK.has(ck)) return ck;
  if (BANK.has(cat)) return cat;
  return pk && BANK.has(pk) ? pk : ck && BANK.has(ck) ? ck : cat;
}
// ---------------------------------------------------------------- 인간군상: a situation's kind for the archetypes' rows
const PERS_SLOT = {
  'town.idle': 'idle', 'town.gossip': 'idle', 'town.greet': 'see', 'town.eyeHero': 'see', 'stranger.hi': 'see', 'stranger.again': 'see',
  'react.peer': 'see', 'react.idle': 'see', 'react.hcls': 'see', 'react.party': 'see', 'react.help': 'see', 'react.vet': 'see', 'react.title': 'see', 'react.ally': 'see',
  'react.awe': 'seeStrong', 'react.cpHigh': 'seeStrong', 'react.titleTop': 'seeStrong', 'react.myeongpum': 'seeStrong', 'react.jinpum': 'seeStrong',
  'react.dragon': 'seeStrong', 'react.final': 'seeStrong', 'react.gear': 'seeStrong', 'react.raid': 'seeStrong', 'react.league': 'seeStrong', 'react.cos': 'seeStrong',
  'react.cpLow': 'seeWeak', 'react.gearLow': 'seeWeak', 'react.newbie': 'seeWeak', 'react.titleNew': 'seeWeak',
  'react.grudge': 'seeRival', 'react.rival': 'seeRival', 'react.rivalWon': 'seeRival', 'react.rivalLost': 'seeRival',
  'war.taunt': 'taunt', 'war.kill': 'taunt', 'war.charge': 'cheer', 'war.start': 'cheer', 'war.rally': 'cheer', 'hunt.start': 'cheer', 'hunt.boss': 'cheer', 'raid.pull': 'cheer',
  'war.win': 'win', 'raid.clear': 'win', 'hunt.clear': 'win', 'war.lose': 'wipe', 'raid.wipe': 'wipe',
  'war.died': 'down', 'hunt.down': 'down', 'war.back': 'revenge', 'war.comeback': 'revenge', 'war.thanks': 'thx', 'hunt.thanks': 'thx', 'raid.loot': 'loot',
  'war.idle': 'widle', 'hunt.idle': 'widle', 'muhan.idle': 'widle',
  'duel.ask': 'duel', 'duel.ok': 'duelOk', 'duel.no': 'duelNo', 'guild.reply': 'guild',
  'fight.bump': 'bump', 'fight.back': 'bump', 'fight.heat': 'bump', 'beg.no': 'beg', 'beg.give': 'beg', 'show.wow': 'wow',
  'trade.price': 'sell', 'trade.haggle': 'deal', 'shout.deal': 'sell', 'react.fan': 'seeStrong', 'react.fan.open': 'seeStrong', 'busk.wow': 'wow', 'react.whisper': 'seeStrong',
};
// where the plain row is praise (or pity), a sour one (or a soft one) keeps to its own row most times: a 성격 나쁜 놈 in a ring of fans
// does not say 「와 실물 영접」
const SOUR = new Set(['rude', 'sapa', 'jealous', 'troll', 'grump', 'coach', 'cold', 'drunk']), SOFT_A = new Set(['kind', 'flatter', 'loyal', 'rustic']);
const PRAISE_SLOT = new Set(['seeStrong', 'wow', 'news']), PITY_SLOT = new Set(['seeWeak', 'taunt']);
// the town's own people (persona 'npc') only in these: they are townsfolk, not players at war
const FOLK_SLOTS = new Set(['idle', 'see', 'seeStrong', 'seeWeak', 'beg', 'bump', 'news', 'deal', 'sell']);
export function persSlot(cat) {
  const s = PERS_SLOT[cat];
  if (s) return s;
  if (cat.startsWith('news.') || cat.startsWith('react.news.') || cat.startsWith('folk.news.')) return 'news';
  if (cat.startsWith('react.side.jung')) return 'seeJung';
  if (cat.startsWith('react.side.sa')) return 'seeSa';
  if (cat.startsWith('react.hcls')) return 'see';
  return null;
}
// the situations where one speaks to the hero (its relation to the hero colours them)
const REL_CAT = /^(react\.|town\.greet|town\.eyeHero|stranger\.(hi|again)|duel\.ask)/;
const ROUGH_P = { rude: [0.5, 1.6, 2], cap: [0, 0.8, 0.95], sour: [1, 1.3, 1.6], borrow: [0, 0.2, 0.45] };
// (성질 있는 성격(투덜이, 질투쟁이, 훈수꾼, 깐족이, 술꾼)은 보통부터 가끔 성격 나쁜 놈의 말을 빌려 쓴다: 욱하는 한마디)
const BORROW = new Set(['grump', 'jealous', 'coach', 'troll', 'drunk']);
function roughBorrow(s, a) {
  const r = roughLevel();
  if (!r || !BORROW.has(a) || Math.random() >= ROUGH_P.borrow[r]) return null;
  const k = 'p.' + s + '@rude';
  return BANK.has(k) ? k : null;
}
/** How often an archetype says its own row (the rude ones less under 순하게, more under 거칠게). */
function archP(a, npc) {
  const r = roughLevel(), rude = ARCH[a] && ARCH[a].rude;
  const p = npc ? 0.38 : 0.5;
  // (보통: a rude one's own row a little more than the others', so a sour word is heard; 순하게 seldom; 거칠게 most times)
  // (2026-12-19 사용자 동의: 보통의 거친 말 약 6%에서 12~15%로. 거친 성격은 제 말을 더 자주, 비꼬는 성격(SOUR)도 조금 더. 순하게는 그대로)
  if (rude) return r === 0 ? p * 0.5 : Math.min(ROUGH_P.cap[r], p * ROUGH_P.rude[r]);
  return r > 0 && SOUR.has(a) ? Math.min(0.85, p * ROUGH_P.sour[r]) : p;
}
/** The archetype's (or its relation's) row for a situation, or null. */
function persPick(cat, who) {
  if (!who || who.hero || !who.name) return null;
  const a = archOf(who);
  if (!a) return null;
  const npc = who.pz === 'npc';
  if (REL_CAT.test(cat)) {
    const m = relMood(who);
    if (m && Math.random() < 0.6) { const k = 'rel.' + m + '@' + a; return pickIn(BANK.has(k) && Math.random() < 0.75 ? k : 'rel.' + m); }
  }
  const s = persSlot(cat);
  if (!s || (npc && !FOLK_SLOTS.has(s))) return null;
  const k = 'p.' + s + '@' + a, b = roughBorrow(s, a);
  if (b) return pickIn(b);
  const p = (PRAISE_SLOT.has(s) && SOUR.has(a)) || (PITY_SLOT.has(s) && SOFT_A.has(a)) ? 0.8 : archP(a, npc);
  return BANK.has(k) && Math.random() < p ? pickIn(k) : null;
}
/** An archetype's row of a kind (persSlot's kinds: 'taunt', 'cheer', 'sell' …) for `who`, about half the time; else null.
 *  (banter.js's war talk, and market.js's hawkers may use it: persLine('sell', who) / persLine('news', who)) */
export function persLine(slot, who, ctx = null, p = null) {
  if (!who || who.hero || !who.name) return null;
  const a = archOf(who), b = a && roughBorrow(slot, a);
  if (b) return soften(fill(pickIn(b), who, ctx));
  const k = a && 'p.' + slot + '@' + a;
  if (!k || !BANK.has(k) || Math.random() >= (p ?? archP(a, who.pz === 'npc'))) return null;
  return soften(fill(pickIn(k), who, ctx));
}
/** `who`'s word to the hero by what passed between them (persona.js relMood), or null when nothing did. */
export function relLine(who, ctx = null) {
  if (!who || who.hero || !who.name) return null;
  const m = relMood(who);
  if (!m) return null;
  const k = 'rel.' + m + '@' + archOf(who);
  return soften(fill(pickIn(BANK.has(k) && Math.random() < 0.75 ? k : 'rel.' + m), who, ctx));
}
/** A line for a situation, said by `who` (an actor, a fighter, a companion: its name, cls, pz), slots from ctx. '' if none. */
export function line(cat, who = null, ctx = null) {
  let t = persPick(cat, who);
  if (t == null) t = pickIn(keyFor(cat, who));
  if (t == null) return '';
  const out = soften(fill(t, who, ctx));
  if (globalThis.__lineTap && globalThis.__lineTap.length < 20000) globalThis.__lineTap.push([cat, who && who.name || '', who ? archOf(who) || '' : '', out]);
  return out;
}
/** A pair: a says the first half, b answers. ({name} in each is the other's name.) */
export function pair(cat, a = null, b = null, ctx = null) {
  const t = pickIn(cat);
  if (t == null) return null;
  const i = t.indexOf('|');
  const ca = { ...(ctx || {}), name: b && b.name ? b.name : undefined }, cb = { ...(ctx || {}), name: a && a.name ? a.name : undefined };
  const out = [soften(fill(i < 0 ? t : t.slice(0, i), a, ca)), i < 0 ? '' : soften(fill(t.slice(i + 1), b, cb))];
  if (globalThis.__lineTap && globalThis.__lineTap.length < 20000) globalThis.__lineTap.push([cat, a && a.name || '', a ? archOf(a) || '' : '', out[0]], [cat, b && b.name || '', b ? archOf(b) || '' : '', out[1]]);
  return out;
}
export const PAIR_TOPICS = [...BANK.keys()].filter(k => k.startsWith('pair.'));
export function has(cat) { return BANK.has(cat); }
/** Test: the lists and how many rows each. */
export function bankStats() { const o = {}; for (const [k, a] of BANK) o[k] = a.length; return o; }
export function bankRows() { return BANK; }
