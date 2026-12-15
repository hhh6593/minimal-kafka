// 무한장 명예 순위 (2026-12-07, 사용자 "온라인 서버처럼 느껴지는 무한장 명예 순위"): every other player of the 무한장 is an AI, but
// each is one of a lasting roster (progress.muhan.board): made once from a fixed seed (name, class, way of fighting, 전투력, 명예,
// how often it is online), and lived on by the real time gone (an hour a step, at most MR.cap steps a visit): each one online
// plays a few matches an hour, its 명예 moving by Elo toward its own strength (its hidden skill), the strong drifting up slowly,
// a few newcomers climbing fast, now and then one stops playing (and after a week off is replaced by a newcomer). The steps are
// drawn from the seed and the step's number alone, so the same time gone gives the same board. The fights the hero sees (the
// fight room, game.js/war.js) move it too. Nothing here runs per frame.

import { mulberry } from './util.js';
import { AI_MAX_CP, spreadCp } from './aispread.js'; // AI 전투력 분포의 한 곳

export const MR = {
  n: 100, seed: 0x6d75686e, hour: 3600e3, cap: 168, slot: 20 * 60e3,
  // 명예 by share of the roster: [share up to, from, to] (the top few 4200~5500: someone above the hero for a long time)
  spread: [[0.5, 1000, 2200], [0.78, 2200, 3200], [0.93, 3200, 4200], [1, 4200, 5500]],
  // 전투력 by skill: its share of the roster by skill (spread) → the server's even spread (aispread.js spreadCp), ± cpJit of a share.
  // (사용자 2026-12-07 "분포를 골고루 해서 12만 최대치까지 올리자 그래야 더 진짜 같지": log-linear 4500~8만 → linear 4500~12만)
  // (AI 분포 2026-12-15, 사용자 "장비를 최대치로 도달할 수 있는 수준으로 … 분포를 고르게": linear 4500~12만 by skill put half the roster
  //  under 3.7만 (the skill's lower half is crowded) and its 1위 at 11.3만 — now even in 전투력 by the share, 5천 up to the full
  //  endgame gear (the shield classes' 16.2만; the kit holds each class to its own, game.js muhanKit), the top 5% at it. cpV 3: remade so)
  cpJit: 0.03, cpV: 3,
  duelTuned: true, // (대회 1:1의 세기는 cpV 2의 눈금 그대로: mrDuelCp)
  rise: 8, quit: 1 / (24 * 45), gone: 7 * 24, drift: 0.35, skillMax: 6400,
  week: 7 * 24 * 3600e3,
  // 주간 순위 보상 (무한장 열쇠): [rank up to, keys]; past the last, MR.weekMin if the hero fought that week
  weekKeys: [[1, 50], [3, 35], [10, 25], [30, 15]], weekMin: 5,
};

// 싸움 방식 (사용자 "전투유형도 늘려줘"): each player's own, kept on the board; by class fit (war.js muhanStyle plays them).
export const MR_STYLES = {
  brawl: { name: '난투형' }, ambush: { name: '잠행형' }, dot: { name: '독술형' }, snipe: { name: '저격형' }, tank: { name: '버티기형' },
  vulture: { name: '막타형' }, berserk: { name: '광전사형' }, hitrun: { name: '치고 빠지기형' }, avenger: { name: '복수자형' },
  survivor: { name: '생존형' }, zoner: { name: '설치형' },
};
// 대회 1:1의 세팅 (2026-12-13 사용자 "현경급이더라도 … 방어 몰빵 세팅이 버텨서 체력이 시간 제한 내 더 높아서 이기거나 상태이상 걸고
// 도망다녀서 이기거나 … 현경급 최강 스펙이라도 챔피언이 무조건 되는 건 아니어야"): each of the roster comes to a 1:1 in a build of its
// own, by its 싸움 방식 (war.js duelWays plays them; muhanseason.js MhsDuel's 시간 제한 decides on life left). hp: its life ×, out: its blows ×,
// in: the blows on it ×.
//   iron 철벽: life and guard, light blows; it means to be ahead when the time runs out (판정).
//   bind 묶고 빠지기: every bindT s within reach a hold on the hero (root, then a slow) and away for runSec s, striking from afar.
//   burst 한 방: frail, and every burstT s a 기세 (blows ×burstK for burstSec s) called out before it lands.
//   drain 흡혈: mends drain of its life a second while at the hero; the long fight is its.
//   steady 균형: none of it.
export const DUEL_BUILD = {
  iron: { name: '철벽', hp: 1.3, out: 0.88, in: 0.88, guardT: 11 },
  bind: { name: '묶고 빠지기', hp: 1.0, out: 0.92, in: 1, bindT: 7, bindSec: 1.3, slowSec: 2.5, runSec: 2.6 },
  burst: { name: '한 방', hp: 0.82, out: 1.15, in: 1.05, burstT: 9, burstK: 1.7, burstSec: 1.6 },
  drain: { name: '흡혈', hp: 1.05, out: 0.9, in: 1, drain: 0.003 },
  steady: { name: '균형', hp: 1, out: 1, in: 1 },
};
/** A player's 1:1 build: by its way of fighting, the rest by its id (the same each time). */
export function duelBuildOf(id, style) {
  if (style === 'tank') return 'iron';
  if (['dot', 'snipe', 'zoner', 'ambush', 'hitrun'].includes(style)) return 'bind';
  if (style === 'berserk') return 'burst';
  const r = hash01(id || 0, 77);
  return r < 0.3 ? 'steady' : r < 0.55 ? 'drain' : r < 0.78 ? 'iron' : 'burst';
}
const FIT = {
  ambush: { rogue: 4, dokkaebi: 3 }, dot: { mage: 3, archer: 2 }, snipe: { archer: 3, mage: 2, poet: 2, magus: 2 },
  tank: { warrior: 3, monk: 3, lancer: 2, dokkaebi: 2, celestial: 2 }, berserk: { warrior: 2, lancer: 2, monk: 2, reaper: 2, dokkaebi: 2 },
  hitrun: { rogue: 2, reaper: 3, monk: 1, lancer: 1, archer: 1 }, zoner: { archer: 2, poet: 3, magus: 3 },
};
export function styleFor(cls, rng) {
  const w = { brawl: 3, vulture: 1, avenger: 1, survivor: 1 };
  for (const [s, by] of Object.entries(FIT)) if (by[cls]) w[s] = by[cls];
  let r = rng() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [s, v] of Object.entries(w)) if ((r -= v) < 0) return s;
  return 'brawl';
}

export { mulberry }; // (util.js's: the same seeds give the same rolls; game.js·muhanreward·muhanseason import it from here)
const hash01 = (a, b) => mulberry((a * 0x9e3779b1) ^ (b * 0x85ebca6b) ^ 0x1234567)();
/** A skill's share of the roster (MR.spread read back: the bands' shares by their skill; past the top band, all of it). */
function skillShare(s) {
  let u0 = 0;
  for (const [u, lo, hi] of MR.spread) { if (s <= hi) return u0 + (u - u0) * Math.max(0, (s - lo) / (hi - lo)); u0 = u; }
  return 1;
}
const cpOfSkill = (s, rng) => Math.round(spreadCp(skillShare(s) + (rng() - 0.5) * 2 * MR.cpJit, AI_MAX_CP.shield) / 10) * 10;
/** A player's measure in the 대회 1:1 (주말 토너먼트, 콜로세움, 지역 챔피언: war.js muhanFighter), its strength against the hero's: its
 *  전투력 by the rule of cpV 2 (linear 4500~12만 by skill), on which those duels' floors and 실력 보정 were tuned — the 전투력 shown is the
 *  even spread's now (AI 분포 2026-12-15), a player of high 명예 up to the full gear: against it a 9만 hero of 명예 4천 met 14만~15만 at the
 *  1.8 ceiling where it met its own 9만 (the user's save), so the duels keep their tuned difficulty. */
export function mrDuelCp(e) {
  if (!MR.duelTuned) return 0; // (off: the duels by the 전투력 shown — harder for a hero of high 명예 under it)
  const rng = mulberry((e.i * 2246822519) ^ 0x5bd1e995);
  return Math.round(Math.min(121000, (4500 + 115500 * Math.max(0, Math.min(1, (e.s - 1000) / 4300))) * (0.92 + 0.16 * rng())) / 10) * 10;
}
/** A board made before MR.cpV: each player's 전투력 again by the rule now (from its own skill and id: the same each time). */
export function mrFixCp(B) {
  if (!B || B.cpV === MR.cpV) return false;
  for (const e of B.L) e.cp = cpOfSkill(e.s, mulberry((e.i * 2246822519) ^ 0x5bd1e995));
  B.cpV = MR.cpV;
  return true;
}

function mkEntry(B, rng, o) {
  const names = new Set(B.L.map(e => e.n));
  let n = '';
  for (let k = 0; k < 40 && (!n || names.has(n)); k++) n = o.name(rng);
  const c = o.classes[Math.floor(rng() * o.classes.length)];
  return { i: B.nid++, n, c, y: styleFor(c, rng), o: Math.round((0.3 + 0.45 * rng()) * 100) / 100, a: 1, k: 0, w: 0, l: 0 };
}
/** A new board: MR.n players, their 명예 spread over the bands, a few rising newcomers among the low. */
export function mrNew(o, now) {
  const B = { v: 1, cpV: MR.cpV, seed: MR.seed, tick: 0, t: now, nid: 1, L: [], seen: null, news: [], wk: now, wkKo: 0, rew: null };
  const rng = mulberry(B.seed);
  for (let i = 0; i < MR.n; i++) {
    const u = (i + rng()) / MR.n, [, lo, hi] = MR.spread.find(b => u <= b[0]), p = MR.spread.find(b => u <= b[0]);
    const prev = MR.spread[MR.spread.indexOf(p) - 1], u0 = prev ? prev[0] : 0;
    const e = mkEntry(B, rng, o);
    e.s = Math.round(lo + (hi - lo) * (u - u0) / (p[0] - u0));
    e.h = Math.max(1000, Math.round(e.s + (rng() - 0.5) * 300));
    B.L.push(e);
  }
  // 떠오르는 신인: a few of the low with a strength far over their 명예
  const low = B.L.filter(e => e.h < 2000);
  for (let k = 0; k < MR.rise && low.length; k++) { const e = low.splice(Math.floor(rng() * low.length), 1)[0]; e.s += 1200 + Math.round(rng() * 1000); e.r = 1; }
  for (const e of B.L) { e.cp = cpOfSkill(e.s, rng); e.bt = o.tierOf(e.h); }
  return B;
}

/** The hero's rows: [{cls, h}] (직업마다 한 줄, id 'me:직업'); a bare number, one row of no class (id 'me:'). */
const heroRows = heroes => (typeof heroes === 'number' ? [{ cls: '', h: heroes }] : heroes || []);
/** The roster sorted by 명예, the hero's classes among it (id 'me:직업'): [{e, me, cls, h, rank}]. */
export function mrRanks(B, heroes) {
  const rows = B.L.map(e => ({ e, h: e.h, id: e.i }));
  for (const x of heroRows(heroes)) rows.push({ me: true, cls: x.cls, h: x.h, id: 'me:' + x.cls });
  // (ties: the hero after those already there, its classes by name)
  rows.sort((a, b) => b.h - a.h || (a.me ? (b.me ? (a.cls < b.cls ? -1 : 1) : 1) : b.me ? -1 : a.id - b.id));
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}
export const mrRankMap = rows => Object.fromEntries(rows.map(r => [r.id, r.rank]));

/** The board lived on to `now`: an hour a step (MR.cap at most). Returns the steps taken. o: { tierOf, tierK, name, base, classes, heroes } */
export function mrAdvance(B, now, o) {
  let n = Math.floor((now - B.t) / MR.hour);
  if (n <= 0) return 0;
  const steps = Math.min(n, MR.cap);
  const before = mrRanks(B, o.heroes).slice(0, 3).map(r => r.id);
  for (let s = 0; s < steps; s++) mrStep(B, o);
  B.t = n > MR.cap ? now : B.t + n * MR.hour;
  // 단상의 주인이 바뀜: the top three's news (was: the one passed, a player's id or one of the hero's rows, 'me:직업')
  const after = mrRanks(B, o.heroes).slice(0, 3).map(r => r.id);
  after.forEach((id, k) => { if (typeof id === 'number' && before[k] !== id && !before.slice(0, k).includes(id)) mrNews(B, { k: 'top', i: id, was: before[k] || 0, r: k + 1 }); });
  return steps;
}
export function mrNews(B, n) {
  B.news.push({ ...n, at: B.tick });
  if (B.news.length > 12) B.news.splice(0, B.news.length - 12);
}
function mrStep(B, o) {
  const tick = ++B.tick, rng = mulberry((B.seed ^ Math.imul(tick, 0x9e3779b1)) >>> 0);
  for (let j = B.L.length - 1; j >= 0; j--) {
    const e = B.L[j];
    if (!e.a) {
      if (tick - e.q >= MR.gone) {
        // a week off: gone from the board, a newcomer in its place
        const ne = mkEntry(B, rng, o);
        ne.s = 1100 + Math.round(rng() * 2300);
        if (rng() < 0.25) { ne.s += 1000; ne.r = 1; }
        ne.h = 1000; ne.cp = cpOfSkill(ne.s, rng); ne.bt = 0; ne.b = tick;
        B.L[j] = ne;
        mrNews(B, { k: 'new', i: ne.i });
      }
      continue;
    }
    if (rng() < MR.quit) { e.a = 0; e.q = tick; continue; }
    if (e.s > 3500) e.s = Math.min(MR.skillMax, e.s + MR.drift);
    e.s += (rng() - 0.5) * 6;
    if (hash01(e.i, tick) >= e.o * 0.7) continue;
    const m = rng() < 0.5 ? 1 : 2;
    for (let k = 0; k < m; k++) {
      const win = rng() < 1 / (1 + Math.pow(10, (e.h - e.s) / 400));
      mrResult(B, e, win ? Math.round(o.tierK(e.h) / 2) : -Math.round(o.tierK(e.h) / 2), o);
    }
  }
}
/** One match's 명예 on a player (d: + won, − lost): its streak, its record, its first time in a tier (news). */
export function mrResult(B, e, d, o) {
  e.h = Math.max(1000, e.h + d);
  if (d > 0) { e.w++; e.k++; } else if (d < 0) { e.l++; e.k = 0; }
  const t = o.tierOf(e.h);
  if (t > (e.bt || 0)) { e.bt = t; mrNews(B, { k: 'tier', i: e.i, t }); }
}
/** Online just now (by its own share, in slots of MR.slot): who may walk in. */
export function mrOnline(B, now) {
  const slot = Math.floor(now / MR.slot);
  return B.L.filter(e => e.a && hash01(e.i + 7777, slot) < e.o);
}
export const mrGet = (B, id) => B.L.find(e => e.i === id) || null;
/** The week's keys by rank (fought: the hero fought at least once that week). */
export function mrWeekKeys(rank, fought) {
  const b = MR.weekKeys.find(([r]) => rank <= r);
  return b ? b[1] : fought ? MR.weekMin : 0;
}
