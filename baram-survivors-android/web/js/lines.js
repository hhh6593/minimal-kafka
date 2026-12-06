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
import { GEAR } from './avatar.js';
import { AI_TITLES } from './titles.js';
import { TOWN_LINES } from './lines_town.js';
import { FIGHT_LINES } from './lines_fight.js';
import { TALK_LINES } from './lines_talk.js';
import { RAID_LINES } from './lines_raid.js';
import { EXTRA_LINES } from './lines_extra.js';
import { MORE_LINES, MORE_LINES_B } from './lines_more.js';
import { REACT_LINES } from './lines_react.js'; // (마을 사람의 눈길, 북적이는 무리, 무한장)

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
for (const src of [TOWN_LINES, TALK_LINES, FIGHT_LINES, RAID_LINES, EXTRA_LINES, MORE_LINES, MORE_LINES_B, REACT_LINES]) {
  for (const k of Object.keys(src)) {
    const rows = src[k].split('\n').map(s => s.trim()).filter(Boolean);
    BANK.set(k, BANK.has(k) ? BANK.get(k).concat(rows) : rows);
  }
}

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
const rnd = a => a[(Math.random() * a.length) | 0];
let nameFn = null, heroWord = '나그네';
/** Hooks from the game: how a passer-by is named (war.js aiName), how the hero is called (its class's name). */
export function initLines(o = {}) { if (o.name) nameFn = o.name; if (o.hero) heroWord = o.hero; }
export function setHero(word) { if (word) heroWord = word; }
const FALLBACK_NAMES = ['바람', '달빛', '청운', '은월', '화랑', '설화', '무영', '별빛', '하늘', '초롱'];

function slotValue(k, who, ctx) {
  if (ctx && ctx[k] != null) return ctx[k];
  const S = sources(), cid = who && (who.cid || (who.cls && who.cls.id));
  switch (k) {
    case 'name': case 'foe': return nameFn ? nameFn() : rnd(FALLBACK_NAMES);
    case 'hero': return heroWord;
    case 'item': return rnd(cid && S.items[cid] && S.items[cid].length ? S.items[cid] : S.all);
    case 'map': return rnd(S.maps);
    case 'boss': return rnd(S.bosses);
    case 'raid': return rnd(S.raids);
    case 'mob': return rnd(S.mobs);
    case 'title': return rnd(S.titles);
    case 'class': return rnd(S.classes);
    case 'guild': return rnd(GUILD_NAMES);
    case 'town': return rnd(S.towns);
    case 'money': return rnd(S.money);
    case 'point': return '거점';
  }
  return '';
}
/** Does a word end in a final consonant (and is it ㄹ)? Digits are read as Korean numbers. */
function batchim(word) {
  const ch = word.charCodeAt(word.length - 1);
  if (ch >= 0xac00 && ch <= 0xd7a3) { const f = (ch - 0xac00) % 28; return f ? (f === 8 ? 'l' : 'y') : ''; }
  if (ch >= 48 && ch <= 57) return '0136780'.includes(word[word.length - 1]) ? (word.endsWith('1') || word.endsWith('7') || word.endsWith('8') ? 'l' : 'y') : '';
  return '';
}
function particle(word, form) {
  const p = JOSA[form];
  if (!p) return form;
  const b = batchim(word);
  if (form === '으로' || form === '로') return b === 'y' ? '으로' : '로';
  return b ? p[0] : p[1];
}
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
  const s = String(who.name || '');
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (who.pz = PKEYS[h % PKEYS.length]);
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
/** A line for a situation, said by `who` (an actor, a fighter, a companion: its name, cls, pz), slots from ctx. '' if none. */
export function line(cat, who = null, ctx = null) {
  const t = pickIn(keyFor(cat, who));
  return t == null ? '' : fill(t, who, ctx);
}
/** A pair: a says the first half, b answers. ({name} in each is the other's name.) */
export function pair(cat, a = null, b = null, ctx = null) {
  const t = pickIn(cat);
  if (t == null) return null;
  const i = t.indexOf('|');
  const ca = { ...(ctx || {}), name: b && b.name ? b.name : undefined }, cb = { ...(ctx || {}), name: a && a.name ? a.name : undefined };
  return [fill(i < 0 ? t : t.slice(0, i), a, ca), i < 0 ? '' : fill(t.slice(i + 1), b, cb)];
}
export const PAIR_TOPICS = [...BANK.keys()].filter(k => k.startsWith('pair.'));
export function has(cat) { return BANK.has(cat); }
/** Test: the lists and how many rows each. */
export function bankStats() { const o = {}; for (const [k, a] of BANK) o[k] = a.length; return o; }
export function bankRows() { return BANK; }
