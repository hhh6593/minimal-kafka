// 무한장 시즌제, 주말 토너먼트, 무한장 전용 외형 (2026-12-07, 사용자 "4. 시즌제 5. 주말 토너먼트 6. 무한장 전용 외형 보상").
// game.js keeps the 무한장 (the record, the board, the lobby, the window) and calls in here at a few hooks (initMhSeason's api);
// war.js plays the tournament's 1:1 in the 중앙무한장 room (A.mhsDuel). Nothing here runs per frame but the two draws (a kept
// picture each) and the duel's tick.
//
// 시즌 (MHS.season): four of the board's weeks (MR.week), its ends on the weekly reward's own boundaries (the season's start is
// the board's week start, B.wk, when first seen), so the week's keys are paid first at a season's end (game.js muhanWeek with
// that end's time), then the season's by the hero's best class final rank (MHS_BANDS: keys, a title in the 칭호 system, the
// season's own 이름표, a 발밑 빛), then every 명예, the roster's and each of the hero's classes, soft-reset:
//   새 명예 = 1000 + (지난 명예 − 1000) × MHS.keep  (keep 0.5: a 5000 becomes 3000, a 2000 becomes 1500; the order kept, the gaps
//   halved). The roster's hidden skill (e.s) is not touched: the strong climb back over the season (Elo toward the skill).
//   Checked where the board is lived on (game.js muhanBoardTick: the app's start, the lobby), before the board moves past the end.
//   Many seasons gone: each processed in order (the board lived on to each end, at most MR.cap steps), at most MHS.maxCatch of
//   them one by one; older ones in one jump (the soft-reset to the power of their number, one line in the 명예의 전당).
//   Paid only for a season the hero fought in (B.ssFt, as B.wkFt for the week).
// 명예의 전당 (S.hof): each past season's top three and the hero's result; the 「명예의 전당」 tab and the lobby's 비석.
// 주말 토너먼트 (MHS_TOUR): on a real Saturday or Sunday (local time), once per weekend per class, from the lobby's 대회 진행관
// (or the window's tab): eight, the hero and seven of the board's top who are online, single elimination. The hero's matches
// are 1:1 in the 중앙무한장 (war.js W.duel: the foe at its own 전투력 by relK as ever, the watchers cheering); the others drawn
// by the roster's hidden skill (Elo). Lost: out. Left (door, 로비로) or the app shut mid-match: 기권. The weekend over with the
// bracket not done: the next match 기권, the place as it stands.
// 무한장 전용 외형 (MHS_COS): looks only. 이름표 (the hero's name under its feet in the 무한장 and the towns, in a 칭호 look),
// 승리 동작 (after each KO: 연's own emoticon and a short cast pose, or the revive light), 발밑 빛 (원작 스타일룸's foot effects,
// tools/muhancos_assets.py → assets/ymhcos/, under the hero on a 단상 or while ranked on one). Chosen in the 「꾸미기」 tab.

import { DUEL_BUILD, duelBuildOf } from './muhanrank.js';
import { MR, mrAdvance, mrRanks, mrRankMap, mrOnline, mrGet, mrNews, mulberry } from './muhanrank.js';
import { TITLE_FX, TITLE_LOOK } from './titles.js';
import { dayKey, josa, particle, meName } from './util.js';
import { initColo, coloBack, coloBoot, coloHtml, champHtml, coloBind, coloLine, coloTest, rewardHtml, rewardBind, coloDaily, champMarkAdd, champMarkOf, champMarkSpend, CHAMP_MARK, coloPodium } from './colosseum.js';
export { coloPodium };

export const MHS = { season: 4 * MR.week, keep: 0.5, maxCatch: 6, hofMax: 24, pedTop: 7 };
// 시즌 보상 by the hero's best class final rank: [rank up to, keys, title (N: the season), the 칭호's look, 발밑 빛, 승리 동작]
export const MHS_BANDS = [
  [1, 300, '{N}시즌 무한장 1위', 'tiger', 'halo', 'light'],
  [3, 200, '{N}시즌 무한장 {R}위', 'gold', 'gold', 'light'],
  [10, 120, '{N}시즌 무한장 {R}위', 'flame', 'abyss', 'light'],
  [30, 70, '{N}시즌 무한장 정예', 'silver', 'noble', null],
  [60, 40, '{N}시즌 무한장 용사', 'fine', null, null],
  [1e9, 20, '{N}시즌 무한장 참가', 'plain', null, null],
];
// 강자 (2026-12-13 사용자 "그만큼 강한 상대도 있어야"): 명예 순위 위쪽이 대회에 나오면 그 판의 바닥 세기에 더 (3위 안 top3, 10위 안 top10).
// 최강 장비의 영웅이라도 바닥 세기 × 세팅으로 맞붙으니, 위쪽 수행자와는 이기고 지는 판이 갈린다.
export const DUEL_ELITE = { top3: 0.1, top10: 0.05, champ: 0.08 };
/** A foe's least strength in a 1:1: the round's, more for one high on the board (info: A.pick('duel')). */
export function duelFloor(base, info, champ = false) {
  const r = info && info.rank ? info.rank : 999, T = A.T && A.T();
  return base + (r <= 3 ? DUEL_ELITE.top3 : r <= 10 ? DUEL_ELITE.top10 : 0) + (champ ? DUEL_ELITE.champ : 0) + duelEdge(T && T.cls ? T.cls.id : null);
}
// 실력 보정 (2026-12-13 사용자 "콜로세움 8만 캐릭으로 너무 쉽게 우승해버림 ... 결승 가는 동안 한 번도 위험이 없었음"): 자동 조작으로
// 잰 바닥 세기는 사람이 피하며 싸우면 한참 쉽다. 그래서 대결의 결과로 직업마다 보정을 쌓는다: 체력을 많이 남기고 이길수록 다음 상대가
// 세지고(남은 체력 35%를 기준으로), 지면 내려간다. 한 판 한 판이 체력 바닥 근처에서 갈리도록.
export const DUEL_EDGE = { mid: 0.35, k: 0.32, up: 0.16, lose: 0.1, min: -0.2, max: 0.7 };
export function duelEdge(cls) { const e = cls == null ? 0 : (st().edge || {})[cls]; return typeof e === 'number' ? e : 0; }
function duelEdgeAfter(cls, won, hk) {
  const S = st(), E = S.edge || (S.edge = {}), was = duelEdge(cls);
  const d = won ? Math.max(-0.06, Math.min(DUEL_EDGE.up, (hk - DUEL_EDGE.mid) * DUEL_EDGE.k)) : -DUEL_EDGE.lose;
  E[cls] = Math.round(Math.max(DUEL_EDGE.min, Math.min(DUEL_EDGE.max, was + d)) * 1000) / 1000;
}
/** The foe's side of the 선수 소개: its build and its place on the board. */
export function duelFoeTag(e, info, tag) {
  const b = DUEL_BUILD[duelBuildOf(e.i, e.y)];
  return { build: b ? b.name : '', tag: [tag, info && info.rank && info.rank <= 10 ? `명예 ${info.rank}위` : ''].filter(Boolean).join(', ') };
}
export const MHS_TOUR = {
  // by finish: keys, title, its look, the looks it opens
  win: { name: '우승', keys: 120, title: '주말 토너먼트 우승', look: 'flame', foot: 'dragon', win: 'light', plate: 'tour' },
  second: { name: '준우승', keys: 70, title: '주말 토너먼트 준우승', look: 'gold', foot: 'wave', win: 'godgame' },
  semi: { name: '4강', keys: 40, title: '주말 토너먼트 4강', look: 'silver', foot: 'bless', win: 'ready' },
  eight: { name: '8강', keys: 0 },
  rounds: ['8강', '4강', '결승'],
  // (대회 1:1: 라운드마다 상대의 바닥 세기, 물약, 관중 수 — MhsDuel)
  floor: [0.95, 1.05, 1.15], pot: [1, 1, 2], watch: [45, 58, 68],
};
const TOUR_TFX = { win: 0.05, second: 0.04, semi: 0.02 }; // (칭호의 몫: 무한장에서 주는 피해)
for (const k of ['win', 'second', 'semi']) TITLE_FX[MHS_TOUR[k].title] = { look: MHS_TOUR[k].look, from: '무한장 주말 토너먼트', fx: { muhan: TOUR_TFX[k] } };
// 외형: tier (the account's best 명예 등급, game.js r.bestTier) opens it, else earned (S.own)
export const MHS_COS = {
  plate: {
    duel: { name: '결투자의 이름표', look: 'fine', tier: 2 }, honor: { name: '명예로운 이름표', look: 'gold', tier: 5 },
    akgwi: { name: '악귀의 이름표', look: 'blood', tier: 6 }, paeja: { name: '패자의 이름표', look: 'tiger', tier: 7 },
    tour: { name: '우승자의 이름표', look: 'flame', how: '주말 토너먼트 우승' },
  },
  win: {
    hehe: { name: '흐뭇한 웃음', emo: 'hehe', tier: 1 }, gains: { name: '힘자랑', emo: 'gains', tier: 3 },
    ready: { name: '덤벼라', emo: 'ready', how: '주말 토너먼트 4강' }, godgame: { name: '엄지', emo: 'godgame', how: '주말 토너먼트 준우승' },
    light: { name: '승리의 빛', fx: 'k_revive', how: '주말 토너먼트 우승, 시즌 10위 이내' },
  },
  // (스타일룸 신발 칸: tools/muhancos.json)
  foot: {
    // (2026-12-10 사용자 "무한장 꾸미기오라가 좀 별로라서": 성기던 일곱을 연 원본 발밑 오라로. 키는 그대로라 얻은 것·고른 것이 이어진다)
    sea: { name: '고요의 바다 빛무리', tier: 4 }, silver: { name: '붉은 연화', tier: 6 },
    bless: { name: '금빛 소용돌이', how: '주말 토너먼트 4강' }, wave: { name: '너울 파도', how: '주말 토너먼트 준우승' },
    dragon: { name: '승자의 기운', how: '주말 토너먼트 우승' }, noble: { name: '금빛 법진', how: '시즌 30위 이내' },
    abyss: { name: '심연의 보랏빛 불길', how: '시즌 10위 이내' }, gold: { name: '푸른 기염', how: '시즌 3위 이내' }, halo: { name: '황금 법륜', how: '시즌 1위' },
  },
};
// (2026-12-17 사용자 "무한장에서 얻는 오라 그래픽 개선이 안된 항목같은데": 여섯 칸뿐이라 성기고 끊기던 스타일룸 둘(바다 빛무리, 너울 파도)과
//  외부 CC0 그림이라 흐릿하던 푸른 기염을 연 원본 기술 그림으로. game.js auraFx로 그린다: 칸 범위만 돌리고 보이는 폭 w에 맞춤)
const FOOT_FX = {
  sea: [{ fx: 'o_cl_sunbo', i0: 1, i1: 12, ms: 140, w: 56, ky: 0.42, oy: 1, a: 0.9 }], // (천인 순보선풍의 푸른 물결 고리)
  wave: [{ fx: 'k_a_spiral', i0: 9, i1: 17, ms: 70, pp: true, w: 50, oy: 2, a: 0.85 }], // (궁사 청명파살의 소용돌이 물살)
  gold: [{ fx: 'o_cl_sunbo', i0: 1, i1: 12, ms: 110, w: 44, ky: 0.42, oy: 1, a: 0.7 }, { fx: 'k_u_mk_energy', i0: 3, i1: 14, ms: 60, w: 40, oy: 4, a: 0.6, up: true }], // (고리에 푸른 불길)
};
// 휘장으로 열기 (2026-12-17 사용자 "재화 활용 방안 다 진행해줘": 패자의 황금 별을 다 올리면 쓸 곳이 없던 챔피언 휘장): 주말 토너먼트로만
// 열리던 발밑 빛과 승리 동작을 챔피언 휘장으로도. 시즌 순위의 것과 이름표는 그대로 순위로만.
export const MHS_MARK = { foot: 40, win: 25 };
const markable = (slot, id) => !!(MHS_MARK[slot] && MHS_COS[slot][id] && /주말 토너먼트/.test(MHS_COS[slot][id].how || ''));
const SLOT_NAME = { plate: '이름표', win: '승리 동작', foot: '발밑 빛' };
const PLATE_LOOK = ['plain', 'fine', 'silver', 'flame', 'gold', 'tiger'];

let A = null; // game.js's api (initMhSeason)
let foot = null; // assets/ymhcos/index.json
let booted = false;

export function initMhSeason(api) {
  A = api;
  initColo(api, { giveTitle: (t, l, f) => giveTitle(t, l, f), eggCount: k => A.eggCount(k), grantChamp: p => A.grantChamp(p), champHas: p => A.champHas(p), champStar: p => A.champStar(p), champStarSet: (p, n) => A.champStarSet(p, n) });
  window.__colo = coloTest; // test
  fetch('assets/ymhcos/index.json').then(r => (r.ok ? r.json() : null)).then(j => { foot = j; }).catch(() => {});
  const st = document.createElement('style');
  st.textContent = `
  #mh-win .mh-tabs { flex-wrap: wrap; }
  #mh-win .mh-tabs .btn { padding: 3px 8px; }
  #mh-win .mhs-season { margin: 0 0 6px; padding: 3px 6px; color: #ffe6a8; background: rgba(200,150,44,.12); border: 1px solid #5a3a1a; }
  #mh-win .mhs-season b { color: #ffd860; }
  #mh-win .mhs-hof td { white-space: nowrap; }
  #mh-win .mhs-br { display: flex; gap: 6px; margin: 4px 0 6px; align-items: stretch; }
  #mh-win .mhs-col { flex: 1; display: flex; flex-direction: column; justify-content: space-around; gap: 2px; min-width: 0; }
  #mh-win .mhs-brh { margin-bottom: 0; }
  #mh-win .mhs-col h5 { margin: 0; color: #d8b070; font: 400 10px G9, monospace; text-align: center; }
  #mh-win .mhs-p { padding: 1px 4px; font-size: 10px; line-height: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: #1c1008; border: 1px solid #4a2e14; color: #b8a888; }
  #mh-win .mhs-p.w { color: #f0e0c0; border-color: #8a6a3a; }
  #mh-win .mhs-p.me { color: #ffd860; border-color: #c8962c; background: rgba(200,150,44,.18); }
  #mh-win .mhs-p.out { text-decoration: line-through; opacity: .6; }
  #mh-win .mhs-p.x { visibility: hidden; }
  #mh-win .mhs-cos h5 { margin: 6px 0 2px; color: #d8b070; font: 400 11px G9, monospace; }
  #mh-win .mhs-chips { display: flex; flex-wrap: wrap; gap: 4px; }
  #mh-win .mhs-chips .btn { min-width: 0; padding: 2px 8px; font-size: 11px; display: inline-flex; align-items: center; gap: 4px; }
  #mh-win .mhs-chips .btn.on { color: #ffd860; border-color: #ffd860; }
  #mh-win .mhs-chips .btn.lock { opacity: .45; }
  #mh-win .mhs-chips i { display: inline-block; background-repeat: no-repeat; image-rendering: pixelated; }
  #mh-win .mhs-act { display: flex; gap: 6px; justify-content: center; margin: 4px 0; }
  #mhs-vs { position: fixed; left: 50%; top: 18%; transform: translateX(-50%); z-index: 60; pointer-events: none; min-width: 320px; max-width: 92vw;
    background: linear-gradient(180deg, rgba(30,14,6,.94), rgba(14,6,2,.94)); border: 2px solid #c8962c; box-shadow: 0 0 24px rgba(255,160,40,.35); padding: 6px 10px 8px;
    color: #f0e0c0; font: 400 12px G11, monospace; animation: mhsVsIn .35s ease-out; transition: opacity .45s; }
  #mhs-vs.out { opacity: 0; }
  #mhs-vs .mhs-vs-h { text-align: center; color: #ffd860; font-size: 13px; margin-bottom: 4px; letter-spacing: 1px; }
  #mhs-vs .mhs-vs-b { display: flex; align-items: center; gap: 10px; }
  #mhs-vs .mhs-vs-b > i { font: 700 22px G11, monospace; color: #ff6a3a; text-shadow: 0 0 8px #ff3a1a; font-style: normal; }
  #mhs-vs .mhs-vs-s span.bd { color: #ffb070; }
  #mhs-vs .mhs-vs-b > i img { width: 44px; height: 44px; display: block; filter: drop-shadow(0 0 6px #ff3a1a); animation: mhsVsHan .5s .15s ease-out backwards; }
  @keyframes mhsVsHan { from { transform: scale(2.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  #mhs-vs .mhs-vs-s .flag { position: absolute; top: -4px; width: 26px; height: 33px; opacity: .9; }
  #mhs-vs .mhs-vs-s.me .flag { left: 4px; } #mhs-vs .mhs-vs-s:not(.me) .flag { right: 4px; }
  #mhs-vs .mhs-vs-s { position: relative; flex: 1; display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 0; }
  #mhs-vs .mhs-vs-s b { font-size: 14px; color: #ffe6a8; white-space: nowrap; }
  #mhs-vs .mhs-vs-s.me b { color: #ffd860; }
  #mhs-vs .mhs-vs-s em { font-style: normal; color: #ff9a6a; }
  #mhs-vs .mhs-vs-s small { color: #b8a888; font-size: 10px; }
  @keyframes mhsVsIn { from { transform: translate(-50%, -20px) scale(1.15); opacity: 0; } to { transform: translateX(-50%); opacity: 1; } }`;
  document.head.append(st);
}

// ---------------------------------------------------------------- state (progress.muhan.mhs)
function st() {
  const r = A.rec();
  const S = r.mhs || (r.mhs = {});
  if (!(S.sn >= 1)) S.sn = 1;
  if (!Array.isArray(S.hof)) S.hof = [];
  if (!S.own || typeof S.own !== 'object') S.own = {};
  for (const k of ['plate', 'win', 'foot']) if (!Array.isArray(S.own[k])) S.own[k] = [];
  if (!S.on || typeof S.on !== 'object') S.on = {};
  if (!S.tourDone || typeof S.tourDone !== 'object') S.tourDone = {};
  if (!S.splates || typeof S.splates !== 'object') S.splates = {};
  if (S.dk !== 2) { // (once: the weekend keys of an old save, unpadded, as weekendKey now writes them)
    S.dk = 2;
    for (const k of Object.keys(S.tourDone)) { const p = padKey(k); if (p !== k) { S.tourDone[p] = Object.assign(S.tourDone[p] || {}, S.tourDone[k]); delete S.tourDone[k]; } }
    if (S.tour && S.tour.wk) S.tour.wk = padKey(S.tour.wk);
  }
  return S;
}
const soft = (h, k = MHS.keep) => Math.max(1000, Math.round(1000 + (h - 1000) * k));
function seasonTitleLook(t) {
  const m = /^\d+시즌 무한장 (.+)$/.exec(t);
  if (!m) return null;
  const s = m[1];
  return s === '1위' ? 'tiger' : s === '2위' || s === '3위' ? 'gold' : /위$/.test(s) ? 'flame' : s === '정예' ? 'silver' : s === '용사' ? 'fine' : 'plain';
}
function registerTitles() {
  for (const t of A.progress().titles2 || []) { const l = seasonTitleLook(t); if (l && !TITLE_FX[t]) TITLE_FX[t] = { look: l, from: '무한장 시즌 보상', fx: { muhan: 0.02, gold: 0.02 } }; }
}
function giveTitle(t, look, from) {
  const pr = A.progress();
  if (!TITLE_FX[t]) TITLE_FX[t] = { look, from, fx: { muhan: 0.02, gold: 0.02 } }; // (2026-12-14: 시즌 칭호에 효과가 없었다)
  pr.titles2 = pr.titles2 || [];
  if (!pr.titles2.includes(t)) pr.titles2.push(t);
}
function giveCos(slot, id, auto = true) {
  if (!id) return false;
  const S = st();
  const had = S.own[slot].includes(id);
  if (!had) S.own[slot].push(id);
  if (auto && !S.on[slot]) S.on[slot] = id;
  cosV++;
  return !had;
}

// ---------------------------------------------------------------- 시즌
/** Called where the board is lived on (game.js muhanBoardTick), before it moves: the seasons ended since, in order. */
export function mhsTick(B, lobby) {
  const S = st(), now = Date.now();
  if (!booted) { booted = true; registerTitles(); tourBoot(B); coloBoot(); }
  if (lobby) coloDaily(); // (현 챔피언 수당)
  if (!(S.ss > 0)) S.ss = B.wk || now; // (the first season starts with the board's week)
  let first = true, guard = 0;
  while (now >= S.ss + MHS.season && guard++ < MHS.maxCatch + 4) {
    const left = Math.floor((now - S.ss) / MHS.season);
    if (!first && left > MHS.maxCatch) {
      // (long gone: the oldest of them in one jump)
      const k = left - MHS.maxCatch;
      seasonReset(B, Math.pow(MHS.keep, k));
      S.hof.push({ n: S.sn, n2: S.sn + k - 1, end: S.ss + k * MHS.season, skip: 1 });
      S.sn += k; S.ss += k * MHS.season;
      B.t = Math.max(B.t, S.ss);
      continue;
    }
    const end = S.ss + MHS.season;
    mrAdvance(B, end, A.opts());
    // the week's reward at the season's end first, by the ranks as they stood (once; long gone, the weeks between as one)
    if (first && B.wk + MR.week <= end) A.week(B, end);
    seasonEnd(B, S, end, first);
    seasonReset(B, MHS.keep);
    S.sn++; S.ss = end;
    B.ssFt = 0;
    if (B.wk < end) { B.wk = end; B.wkFt = 0; }
    first = false;
  }
  if (S.hof.length > MHS.hofMax) S.hof.splice(0, S.hof.length - MHS.hofMax);
  if (lobby) tourStale(B);
}
function seasonEnd(B, S, end, fought0) {
  const n = S.sn, hs = A.heroes(true), rows = mrRanks(B, hs.length ? hs : A.heroes());
  const top = rows.slice(0, 3).map(r => (r.me ? { me: 1, cls: r.cls, h: r.h } : { i: r.e.i, n: r.e.n, c: r.e.c, h: r.h }));
  const fought = (B.ssFt || 0) > 0 && hs.length;
  const rec = { n, end, top, me: null };
  if (fought) {
    const { rank, cls } = A.bestRow(B), h = A.H(cls);
    const band = MHS_BANDS.find(b => rank <= b[0]), [, keys, tt, look, ft, win] = band;
    const title = tt.replace('{N}', n).replace('{R}', rank);
    A.keyAdd(keys);
    giveTitle(title, look, '무한장 시즌 보상');
    const pid = 's' + n;
    S.splates[pid] = { name: `${n}시즌 이름표`, look: PLATE_LOOK[Math.max(0, 5 - MHS_BANDS.indexOf(band))] || 'plain', season: n };
    giveCos('plate', pid, true);
    if (ft) giveCos('foot', ft);
    if (win) giveCos('win', win);
    rec.me = { rank, cls, h, keys, title };
    A.say(`[무한장] ${n}시즌이 끝났습니다. ${A.clsName(cls)} 명예 순위 ${rank}위. 보상: 무한장 열쇠 ${keys}개, 칭호 「${title}」, ${n}시즌 이름표${ft ? `, 발밑 빛 「${MHS_COS.foot[ft].name}」` : ''}${win ? `, 승리 동작 「${MHS_COS.win[win].name}」` : ''}.`, 'loot');
    A.banner(`${n}시즌 ${rank}위: 무한장 열쇠 ${keys}개`);
  } else if (fought0) A.say(`[무한장] ${n}시즌이 끝났습니다. 이번 시즌에는 싸운 적이 없어 시즌 보상이 없습니다.`, 'sys');
  S.hof.push(rec);
  const t1 = top.find(x => !x.me);
  mrNews(B, { k: 'season', n, i: t1 ? t1.i : 0, me: rec.me ? rec.me.rank : 0 });
  A.save();
}
/** Every 명예 toward 1000 by k (the roster's and the hero's classes); its hidden skill kept. */
function seasonReset(B, k) {
  for (const e of B.L) { e.h = soft(e.h, k); e.k = 0; e.bt = A.tierOf(e.h); }
  const r = A.rec();
  for (const c of Object.keys(r.honorBy)) A.setH(r, c, soft(A.H(c), k));
  B.seen = mrRankMap(mrRanks(B, A.heroes()));
  A.bump();
}
const ddhh = ms => { ms = Math.max(0, ms); const d = Math.floor(ms / 86400e3), h = Math.floor(ms % 86400e3 / 3600e3); return d ? `${d}일 ${h}시간` : `${h}시간 ${Math.floor(ms % 3600e3 / 60e3)}분`; };
/** The season's line over the 「명예 순위」 tab. */
export function mhsSeasonHtml(B) {
  const S = st(), left = S.ss + MHS.season - Date.now();
  const band = MHS_BANDS.slice(0, 5).map((b, i) => `${i ? MHS_BANDS[i - 1][0] + 1 + '~' : ''}${b[0]}위 ${b[1]}개`).join(', ');
  return `<p class="mhs-season"><b>${S.sn}시즌</b> 끝나기까지 <b>${ddhh(left)}</b>. 시즌이 끝날 때 내 직업 가운데 가장 높은 순위로 무한장 열쇠(${band}, 그 밖은 ${MHS_BANDS[5][1]}개), 시즌 칭호, 그 시즌의 이름표를 받습니다. 그 뒤 모든 명예가 1000 쪽으로 절반만큼 돌아갑니다.</p>`;
}

// ---------------------------------------------------------------- 명예의 전당
const who = x => (x.me ? meName(A.clsName(x.cls)) : `${x.n} <small>${A.clsName(x.c)}</small>`);
const dstr = t => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
export function mhsHofHtml() {
  const S = st(), list = S.hof.slice().reverse();
  const rows = list.map(h => h.skip
    ? `<tr><td>${h.n}~${h.n2}시즌</td><td colspan="4"><small>자리를 비운 사이에 지나간 시즌 (기록 없음)</small></td></tr>`
    : `<tr><td>${h.n}시즌</td><td>${h.top[0] ? who(h.top[0]) : '-'}</td><td>${h.top[1] ? who(h.top[1]) : '-'}</td><td>${h.top[2] ? who(h.top[2]) : '-'}</td><td>${h.me ? `${A.clsName(h.me.cls)} ${h.me.rank}위, 열쇠 ${h.me.keys}` : '<small>참가 안 함</small>'}</td></tr>`).join('');
  return `<div class="mh-tier"><span class="mh-badge">명예의 전당</span><span>지금 <b>${S.sn}시즌</b>, 끝나기까지 ${ddhh(S.ss + MHS.season - Date.now())}</span></div>
    <table class="mh-tiers mh-rank mhs-hof"><tr><th>시즌</th><th>1위</th><th>2위</th><th>3위</th><th>나</th></tr>${rows || '<tr><td colspan="5">아직 끝난 시즌이 없습니다.</td></tr>'}</table>
    <p class="mh-note">시즌마다 그때의 1위부터 3위까지가 여기 새겨집니다. 시즌 끝(${dstr(S.ss + MHS.season)})의 순위로 보상을 받습니다.</p>`;
}

// ---------------------------------------------------------------- 주말 토너먼트
function weekendKey(now = Date.now()) {
  const d = new Date(now), day = d.getDay();
  if (day !== 6 && day !== 0) return null;
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (day === 0 ? 1 : 0));
  return dayKey(s);
}
/** An old save's weekend key ('2026-1-3', before util.js's dayKey) as dayKey writes it ('2026-01-03'). */
const padKey = k => String(k).replace(/^(\d+)-(\d+)-(\d+)$/, (_, y, m, d) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
function nextWeekend(now = Date.now()) {
  const d = new Date(now), s = new Date(d.getFullYear(), d.getMonth(), d.getDate() + ((6 - d.getDay() + 7) % 7));
  return s.getTime();
}
const SEED_POS = [0, 7, 3, 4, 1, 6, 2, 5]; // (the bracket's places by seed: 1-8, 4-5, 2-7, 3-6)
function tourEnter(cls) {
  const S = st(), B = A.board(), now = Date.now(), wk = weekendKey(now);
  if (!wk) return '주말 토너먼트는 토요일과 일요일에만 열립니다.';
  if (S.tour && !S.tour.done) return '진행 중인 토너먼트가 있습니다.';
  if ((S.tourDone[wk] || {})[cls]) return `이번 주말에는 ${josa(A.clsName(cls), '으로')} 이미 참가했습니다. 다른 직업으로는 참가할 수 있습니다.`;
  // (일곱: 내 명예 언저리의 수행자, 접속 중이면 조금 앞 — 명예 상위 일곱이면 명예가 낮은 나는 늘 8번 시드로 첫 판에 1위를 만남)
  const pool = [], on = new Set(mrOnline(B, now).map(e => e.i)), h = A.H(cls), gap = e => Math.abs(e.h - h) - (on.has(e.i) ? 150 : 0);
  for (const e of B.L.filter(x => x.a).sort((a, b) => gap(a) - gap(b))) if (pool.length < 7) pool.push(e);
  const P = pool.map(e => ({ i: e.i, n: e.n, c: e.c, h: e.h })).concat([{ me: 1, cls, h: A.H(cls) }]).sort((a, b) => b.h - a.h);
  const slots = SEED_POS.slice(); // (P sorted by 명예: its index is the seed)
  S.tour = { wk, cls, seed: (now & 0x7fffffff) ^ 0x5eed, P, R: [slots], round: 0, live: null, done: false, place: null, at: now };
  (S.tourDone[wk] = S.tourDone[wk] || {})[cls] = '진행 중';
  for (const k of Object.keys(S.tourDone)) if (k !== wk && Object.keys(S.tourDone).length > 6) delete S.tourDone[k];
  A.say(`[무한장] 주말 토너먼트에 ${josa(A.clsName(cls), '으로')} 참가했습니다. 여덟 명 가운데 시드 ${P.findIndex(p => p.me) + 1}번입니다.`, 'party');
  A.save();
  return '';
}
const meIdx = t => t.P.findIndex(p => p.me);
/** The hero's foe this round (an index into t.P), or -1. */
function heroFoe(t) {
  const R = t.R[t.round], j = R ? R.indexOf(meIdx(t)) : -1;
  return j < 0 ? -1 : R[j ^ 1];
}
function skillOf(B, p) { const e = p.me ? null : mrGet(B, p.i); return p.me ? p.h : e ? e.s : p.h; }
/** The round's other matches drawn by strength; the hero's by its result. Returns the winners. */
function playRound(t, B, r, heroWon) {
  const R = t.R[r], out = [], me = meIdx(t);
  for (let k = 0; k < R.length; k += 2) {
    const a = R[k], b = R[k + 1];
    if (a === me || b === me) { out.push(heroWon ? me : a === me ? b : a); continue; }
    const rng = mulberry((t.seed ^ Math.imul(r * 977 + k * 131 + 7, 0x9e3779b1)) >>> 0);
    const pa = 1 / (1 + Math.pow(10, (skillOf(B, t.P[b]) - skillOf(B, t.P[a])) / 400));
    out.push(rng() < pa ? a : b);
  }
  t.R[r + 1] = out;
  return out;
}
// 무한장 단상 (2026-12-13 사용자 "무한장 단상은 내 캐릭이 아니더라도 랭킹에 따라 올라가는 거 아니었어? 주말 토너먼트 기준으로"):
// 가장 최근 주말 토너먼트의 결과대로 우승, 준우승, 4강 둘, 8강 셋(명예 순). 영웅이 그 주말에 나갔으면 그 대진(tourFinish가 남김),
// 아니면 명예 상위 여덟의 대진을 그 주말의 날짜로 정한 결과로. 아직 지난 주말이 없거나 여덟이 안 되면 null(명예 순위대로).
export const PODIUM_PLACE = { win: '토너먼트 우승', second: '토너먼트 준우승', semi: '토너먼트 4강', eight: '토너먼트 8강' };
export const COLO_PLACE = { win: '콜로세움 우승', second: '콜로세움 준우승', semi: '콜로세움 4강' };
function lastWeekendKey(now = Date.now()) {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - 1);
  while (d.getDay() !== 0) d.setDate(d.getDate() - 1); // (오늘 전의 가장 가까운 일요일: 끝난 주말)
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}
function podiumRows(t) {
  const P = t.P, R = t.R, champ = R[3][0], second = R[2].find(x => x !== champ);
  const semi = R[1].filter(x => !R[2].includes(x)), eight = R[0].filter(x => !R[1].includes(x)).sort((a, b) => P[b].h - P[a].h).slice(0, 3);
  const row = (k, place) => ({ ...(P[k].me ? { me: 1, cls: P[k].cls } : { i: P[k].i }), place });
  return [row(champ, 'win'), row(second, 'second'), ...semi.map(k => row(k, 'semi')), ...eight.map(k => row(k, 'eight'))];
}
export function tourPodium(now = Date.now()) {
  const S = st(), wk = lastWeekendKey(now);
  if (S.tourPodium && S.tourPodium.wk >= wk) return S.tourPodium.rows;
  const B = A.board(), L = B.L.filter(x => x.a).sort((a, b) => b.h - a.h).slice(0, 8);
  if (L.length < 8) return null;
  let h = 0x7a11;
  for (const ch of wk) h = Math.imul(h ^ ch.charCodeAt(0), 0x9e3779b1) >>> 0;
  const t = { seed: h, P: L.map(e => ({ i: e.i, n: e.n, c: e.c, h: e.h })), R: [SEED_POS.slice()] };
  for (let r = 0; r < 3; r++) playRound(t, B, r, false);
  S.tourPodium = { wk, rows: podiumRows(t), sim: 1 };
  return S.tourPodium.rows;
}
function tourResolve(res) {
  const S = st(), t = S.tour, B = A.board();
  if (!t || t.done) return;
  t.live = null;
  const r = t.round, foe = t.P[heroFoe(t)], won = res === 'win';
  playRound(t, B, r, won);
  if (won && r === 2) return tourFinish(t, 'win');
  if (won) {
    t.round++;
    A.say(`[무한장] 주말 토너먼트 ${MHS_TOUR.rounds[r]}에서 ${foe ? foe.n : '상대'}님을 이겼습니다. 다음은 ${MHS_TOUR.rounds[r + 1]}입니다.`, 'party');
    A.save();
    return;
  }
  A.say(res === 'forfeit' ? `[무한장] 주말 토너먼트 ${MHS_TOUR.rounds[r]} 경기를 기권했습니다.` : `[무한장] 주말 토너먼트 ${MHS_TOUR.rounds[r]}에서 ${foe ? foe.n : '상대'}님에게 졌습니다.`, 'warn');
  for (let k = r + 1; k < 3; k++) playRound(t, B, k, false);
  tourFinish(t, ['eight', 'semi', 'second'][r]);
}
function tourFinish(t, place) {
  const S = st(), B = A.board(), P = MHS_TOUR[place];
  // (the bracket to its end, the rounds the hero is not in drawn)
  for (let k = 0; k < 3; k++) if (!t.R[k + 1]) playRound(t, B, k, false);
  t.done = true; t.place = place; t.live = null;
  (S.tourDone[t.wk] = S.tourDone[t.wk] || {})[t.cls] = P.name;
  const cn = A.clsName(t.cls), champ = t.P[t.R[3][0]];
  if (P.keys) A.keyAdd(P.keys);
  const mk = CHAMP_MARK.tour[place] || 0; if (mk) champMarkAdd(mk);
  if (place === 'win') A.grantChamp('cape');
  if (P.title) giveTitle(P.title, P.look, '무한장 주말 토너먼트');
  for (const s of ['foot', 'win', 'plate']) if (P[s]) giveCos(s, P[s]);
  if (place === 'win') { A.banner(`주말 토너먼트 우승: 무한장 열쇠 ${P.keys}개`); A.say(`[무한장] ${meName(cn)}님이 주말 토너먼트에서 우승했습니다! 보상: 무한장 열쇠 ${P.keys}개, 칭호 「${P.title}」, 발밑 빛 「${MHS_COS.foot[P.foot].name}」, 우승자의 이름표, 챔피언 휘장 ${mk}개.`, 'party'); }
  else {
    if (P.keys) { A.banner(`주말 토너먼트 ${P.name}: 무한장 열쇠 ${P.keys}개`); A.say(`[무한장] 주말 토너먼트 ${P.name}. 보상: 무한장 열쇠 ${P.keys}개, 칭호 「${P.title}」, 발밑 빛 「${MHS_COS.foot[P.foot].name}」, 승리 동작 「${MHS_COS.win[P.win].name}」${mk ? `, 챔피언 휘장 ${mk}개` : ''}.`, 'loot'); }
    A.say(`[무한장] 주말 토너먼트 우승: ${champ.me ? `${meName(cn)}` : champ.n}님`, 'party');
  }
  S.tourPodium = { wk: padKey(t.wk), rows: podiumRows(t) }; // (단상: 이 대진의 결과로)
  { const medal = { win: 'gold', second: 'silver', semi: 'bronze' }[place];
    if (medal && A.winCeremony) setTimeout(() => A.winCeremony({ head: `주말 토너먼트 ${P.name}`, medal, hero: t.cls, who: place === 'win' ? `${meName(cn)}, 여덟 중 마지막에 선 자` : `${meName(cn)}, 우승은 ${champ.me ? meName(cn) : champ.n}`,
      title: P.title, gifts: [P.keys ? `무한장 열쇠 ${P.keys}` : '', mk ? `챔피언 휘장 ${mk}` : '', P.foot ? `발밑 빛 「${MHS_COS.foot[P.foot].name}」` : '', place === 'win' ? '챔피언 망토' : ''].filter(Boolean) }), 700); }
  mrNews(B, { k: 'tour', i: champ.me ? 0 : champ.i, me: champ.me ? 1 : 0, place });
  A.bump();
  A.save();
}
/** At the app's start: a match the app was shut in is lost by 기권 (it cannot be played on). */
function tourBoot(B) {
  const t = st().tour;
  if (t && !t.done && t.live) { t.live = null; A.save(); setTimeout(() => { tourResolve('forfeit'); A.say('[무한장] 토너먼트 경기 도중 자리를 떠나 기권 처리되었습니다.', 'warn'); }, 0); }
}
/** The weekend over with the bracket not done: the next match 기권. */
function tourStale() {
  const t = st().tour;
  if (t && !t.done && !t.live && weekendKey() !== t.wk && !(A.G() && A.G().war)) { A.say('[무한장] 주말이 끝나 남은 토너먼트 경기는 기권 처리되었습니다.', 'warn'); tourResolve('forfeit'); }
}
/** Into the hero's next match (the lobby's key). */
function tourPlay() {
  const S = st(), t = S.tour, T = A.T();
  if (!t || t.done || !T || T.area !== A.HALL) return;
  if (T.cls.id !== t.cls) { A.say(`이 토너먼트는 ${josa(A.clsName(t.cls), '으로')} 참가했습니다. 그 직업으로 이어 가세요.`, 'warn'); return; }
  if (weekendKey() !== t.wk) { tourStale(); return; }
  const f = t.P[heroFoe(t)];
  if (!f || !mrGet(A.board(), f.i)) { tourResolve('win'); return; } // (the foe gone from the board: 부전승)
  t.live = { r: t.round, at: Date.now() };
  A.save();
  A.closeWin();
  const r = t.round, info = A.pick('duel', null, null, f.i), h = A.H(t.cls);
  A.startDuel(T.cls, {
    kind: 'tour', arena: 'bimu', title: '주말 토너먼트', foe: f.i, name: f.n, label: MHS_TOUR.rounds[r], floor: duelFloor(MHS_TOUR.floor[r], info), pot: MHS_TOUR.pot[r], watch: MHS_TOUR.watch[r],
    intro: { me: { name: meName(A.clsName(t.cls)), cls: A.clsName(t.cls), cp: Math.round(A.heroCp(t.cls)), tier: `${A.TIERS[A.tierOf(h)].name} ${h}`, tag: `시드 ${meIdx(t) + 1}번` },
      foe: { name: f.n, cls: A.clsName(f.c), cp: info ? Math.round(info.cp) : 0, tier: info && info.tier ? `${info.tier} ${f.h}` : `명예 ${f.h}`, ...duelFoeTag(mrGet(A.board(), f.i), info, `시드 ${t.P.indexOf(f) + 1}번`) } },
    announce: [`주말 토너먼트 ${MHS_TOUR.rounds[r]}, ${f.n}님 입장!`, `맞서는 ${meName(A.clsName(t.cls))}님 입장!`],
  });
}
/** Back in the lobby from the room (game.js muhanBack): the duel's result into the bracket. */
export function mhsBack(run) {
  if (!run || !run.duel) return;
  if (coloBack(run)) return; // (콜로세움·지역 챔피언전)
  const t = st().tour;
  if (!t || t.done || !t.live) return;
  tourResolve(run.duel);
  setTimeout(() => { if (A.T() && A.T().area === A.HALL) A.open('tour', 'tour'); }, 600);
}
function bracketHtml(t) {
  const me = meIdx(t), cols = [];
  for (let r = 0; r < 4; r++) {
    const R = t.R[r];
    const cell = k => {
      if (!R || R[k] === undefined) return '<span class="mhs-p x">-</span>';
      const p = t.P[R[k]], won = t.R[r + 1] && t.R[r + 1].includes(R[k]), lost = t.R[r + 1] && !won;
      return `<span class="mhs-p${R[k] === me ? ' me' : ''}${won || r === 3 ? ' w' : ''}${lost ? ' out' : ''}">${p.me ? meName(A.clsName(p.cls)) : p.n} <small>${p.h}</small></span>`;
    };
    cols.push(`<div class="mhs-col">${Array.from({ length: 8 >> r }, (_, k) => cell(k)).join('')}</div>`);
  }
  return `<div class="mhs-br mhs-brh">${['8강', '4강', '결승', '우승'].map(x => `<div class="mhs-col"><h5>${x}</h5></div>`).join('')}</div><div class="mhs-br">${cols.join('')}</div>`;
}
export function mhsTourHtml() {
  const S = st(), t = S.tour, T = A.T(), now = Date.now(), wk = weekendKey(now), cls = T && T.cls ? T.cls.id : null, inHall = T && T.area === A.HALL;
  let head = '', act = '';
  const rew = ['win', 'second', 'semi'].map(k => `${MHS_TOUR[k].name} 열쇠 ${MHS_TOUR[k].keys}개와 칭호 「${MHS_TOUR[k].title}」`).join(', ');
  if (t && !t.done) {
    const f = t.P[heroFoe(t)];
    head = `<b>${A.clsName(t.cls)}</b>${particle(A.clsName(t.cls), '으로')} 참가 중. 다음 경기: <b>${MHS_TOUR.rounds[t.round]}</b>, 상대 <b>${f ? f.n : '-'}</b> (명예 ${f ? f.h : '-'}).`;
    act = inHall ? `<button class="btn hot" data-mhs="play">${MHS_TOUR.rounds[t.round]} 경기 시작</button><button class="btn" data-mhs="quit">기권</button>` : '<small>무한장 로비에서 경기를 시작합니다.</small>';
  } else if (!wk) head = `주말 토너먼트는 토요일과 일요일에 열립니다. 다음 대회까지 ${ddhh(nextWeekend(now) - now)}.`;
  else if (cls && (S.tourDone[wk] || {})[cls]) head = `이번 주말에는 ${josa(A.clsName(cls), '으로')} 참가했습니다 (${S.tourDone[wk][cls]}). 다른 직업으로 한 번 더 참가할 수 있습니다.`;
  else { head = '이번 주말 토너먼트가 열렸습니다. 지금 접속한 상위 수행자 일곱과 겨룹니다.'; act = inHall ? '<button class="btn hot" data-mhs="enter">참가하기</button>' : '<small>무한장 로비의 대회 진행관에게 참가합니다.</small>'; }
  const last = t ? `${t.done ? `<p class="mh-note">${t.wk} 주말, ${A.clsName(t.cls)}: <b>${MHS_TOUR[t.place].name}</b></p>` : ''}${bracketHtml(t)}` : '';
  return `<p class="mhs-season">${head}</p>${act ? `<div class="mhs-act">${act}</div>` : ''}${last}
    <p class="mh-note">토요일과 일요일에 직업마다 한 번, 여덟 명이 겨루는 토너먼트입니다. 내 경기는 중앙무한장에서 1:1로 싸우고, 다른 경기는 실력대로 결판납니다. 지면 그대로 끝나고, 경기 도중 나가면 기권입니다. 보상: ${rew}.</p>`;
}

// ---------------------------------------------------------------- 외형
let cosV = 0;
// (asked every frame by mhsUnder·mhsPlate·the win pose: made again when the looks change — cosV — the best tier rises, or the
//  record is a new one; the Set is shared: read only)
const ownMemo = {};
function owned(slot) {
  const S = st(), bt = A.rec().bestTier || 0, list = S.own[slot];
  const m = ownMemo[slot];
  if (m && m.v === cosV && m.bt === bt && m.S === S && m.list === list && m.n === list.length) return m.out;
  const out = new Set(list);
  for (const [id, c] of Object.entries(MHS_COS[slot])) if (c.tier && bt >= c.tier) out.add(id);
  ownMemo[slot] = { v: cosV, bt, S, list, n: list.length, out };
  return out;
}
const cosDef = (slot, id) => (slot === 'plate' && id && id[0] === 's' && /^s\d+$/.test(id) ? st().splates[id] : MHS_COS[slot][id]) || null;
export function mhsCosHtml() {
  const S = st(), parts = [];
  for (const slot of ['plate', 'win', 'foot']) {
    const own = owned(slot), on = S.on[slot] && own.has(S.on[slot]) ? S.on[slot] : null;
    const ids = Object.keys(MHS_COS[slot]).concat(slot === 'plate' ? Object.keys(S.splates).sort((a, b) => +b.slice(1) - +a.slice(1)) : []);
    const chip = id => {
      const c = cosDef(slot, id), have = own.has(id), how = c.tier ? `명예 등급 ${A.TIERS[c.tier].name}` : c.how || `${c.season}시즌 보상`;
      let pv = '';
      const ic = slot === 'foot' && FOOT_FX[id] && A.auraIcon('mh_' + id, FOOT_FX[id], 22);
      if (ic) pv = `<i style="width:${ic.w}px;height:${ic.h}px;background-image:url(${ic.url});background-size:100% 100%"></i>`;
      else if (slot === 'foot' && foot && foot[id]) { const f = foot[id], k = Math.min(1, 22 / f.h); pv = `<i style="width:${Math.round(f.w * k)}px;height:${Math.round(f.h * k)}px;background-image:url(assets/ymhcos/${f.file});background-size:${Math.round(f.w * f.n * k)}px ${Math.round(f.h * k)}px"></i>`; }
      if (slot === 'plate') { const L = TITLE_LOOK[c.look] || TITLE_LOOK.plain; pv = `<i style="width:10px;height:10px;background:${L.plate || '#000'};border:1px solid ${L.edge || L.col}"></i>`; }
      const buy = !have && markable(slot, id) ? `<button class="btn mhs-mark${champMarkOf() >= MHS_MARK[slot] ? ' hot' : ''}" data-mhsmark="${slot}:${id}" ${champMarkOf() >= MHS_MARK[slot] ? '' : 'disabled'}>휘장 ${MHS_MARK[slot]}</button>` : '';
      return `<button class="btn${have ? '' : ' lock'}${on === id ? ' on' : ''}" ${have ? `data-mhscos="${slot}:${id}"` : 'disabled'} title="${how}">${pv}${c.name}${have ? '' : ` <small>(${how})</small>`}</button>${buy}`;
    };
    parts.push(`<h5>${SLOT_NAME[slot]}</h5><div class="mhs-chips"><button class="btn${on ? '' : ' on'}" data-mhscos="${slot}:">쓰지 않음</button>${ids.map(chip).join('')}</div>`);
  }
  return `<div class="mhs-cos"><p class="mhs-season">챔피언 휘장 <b>${champMarkOf()}</b>개: 토너먼트 전용 발밑 빛은 ${MHS_MARK.foot}개, 승리 동작은 ${MHS_MARK.win}개로도 엽니다</p>${parts.join('')}</div><p class="mh-note">무한장 꾸미기는 보여 주기 위한 것이라 능력치는 없습니다. 이름표는 무한장과 마을에서 이름 아래에, 승리 동작은 중앙무한장에서 상대를 쓰러뜨릴 때, 발밑 빛은 단상 위에 서거나 명예 순위 ${MHS.pedTop}위 안에 들었을 때 발밑에 보입니다. 명예 등급, 시즌 순위, 주말 토너먼트로 얻습니다.</p>`;
}

// ---------------------------------------------------------------- the window: its tabs and keys
export const MHS_TABS = [['hof', '명예의 전당'], ['tour', '주말 토너먼트'], ['colo', '콜로세움'], ['champ', '지역 챔피언'], ['reward', '챔피언 보상'], ['cos', '꾸미기']];
export function mhsTabHtml(tab) {
  return tab === 'hof' ? mhsHofHtml() : tab === 'tour' ? mhsTourHtml() : tab === 'colo' ? coloHtml() : tab === 'champ' ? champHtml() : tab === 'reward' ? rewardHtml() : tab === 'cos' ? mhsCosHtml() : '';
}
/** The speaker over the window for the lobby's 비석 and 대회 진행관 (else null: 무천, 무두). */
export function mhsSpeaker(whoId) {
  if (whoId === 'stone') return ['명예의 비석', '지난 시즌 1위부터 3위까지 이름을 새긴 비석이다.'];
  if (whoId === 'colo') return ['콜로세움 관리인', coloLine()];
  if (whoId === 'tour') return ['대회 진행관', weekendKey() ? '주말 토너먼트가 열렸네. 여덟이 겨뤄 하나만 남지.' : '토너먼트는 주말에만 열리네. 토요일에 다시 오게.'];
  return null;
}
export function mhsBind(root, reopen) {
  coloBind(root, reopen);
  rewardBind(root, reopen);
  for (const b of root.querySelectorAll('[data-mhscos]')) b.onclick = () => {
    const [slot, id] = b.dataset.mhscos.split(':');
    st().on[slot] = id || null;
    cosV++;
    A.save();
    A.audio() && A.audio().play('click');
    reopen();
  };
  for (const b of root.querySelectorAll('[data-mhsmark]')) b.onclick = () => {
    const [slot, id] = b.dataset.mhsmark.split(':'), S = st();
    if (!markable(slot, id) || owned(slot).has(id) || !champMarkSpend(MHS_MARK[slot])) return;
    if (!S.own[slot].includes(id)) S.own[slot].push(id);
    cosV++;
    A.save();
    A.audio() && A.audio().play('chest');
    A.say(`[무한장] 챔피언 휘장 ${MHS_MARK[slot]}개로 ${SLOT_NAME[slot]} 「${MHS_COS[slot][id].name}」${particle(MHS_COS[slot][id].name, '을')} 열었습니다.`, 'party');
    reopen();
  };
  for (const b of root.querySelectorAll('[data-mhs]')) b.onclick = () => {
    const k = b.dataset.mhs, T = A.T();
    A.audio() && A.audio().play('click');
    if (k === 'enter') { const why = T && tourEnter(T.cls.id); if (why) A.say(why, 'warn'); reopen(); }
    else if (k === 'play') tourPlay();
    else if (k === 'quit') {
      if (b.dataset.armed) { tourResolve('forfeit'); reopen(); return; }
      b.dataset.armed = '1'; b.textContent = '정말 기권';
    }
  };
}
/** The lobby's two: the 비석 (an existing stone tablet picture) and the 대회 진행관. */
export function mhsFolk(hall, area) {
  const out = [];
  if (!hall) return out;
  hall.folk.mhsstone = hall.folk.mhsstone || { x: 96, y: 600 };
  hall.folk.mhstour = hall.folk.mhstour || { x: 608, y: 600 };
  hall.folk.mhscolo = hall.folk.mhscolo || { x: 352, y: 640 };
  out.push({ id: 'mhsstone', name: '명예의 비석', label: '명예의 비석', x: hall.folk.mhsstone.x, y: hall.folk.mhsstone.y, area, prop: 'prop/war_sealstone1.png', line: '지난 시즌 1위부터 3위까지의 이름이 새겨져 있다.', lines: ['지난 시즌 1위부터 3위까지의 이름이 새겨져 있다.'], k: 0 });
  out.push({ id: 'mhstour', name: '대회 진행관', label: '대회 진행관', x: hall.folk.mhstour.x, y: hall.folk.mhstour.y, area, look: 'g_pguard', line: '주말에는 토너먼트가 열린다네.', lines: ['주말에는 토너먼트가 열린다네.', '여덟이 겨뤄 하나만 남지.', '지면 그걸로 끝이야. 신중하게.'], k: 0 });
  out.push({ id: 'mhscolo', name: '콜로세움 관리인', label: '콜로세움 관리인', x: hall.folk.mhscolo.x, y: hall.folk.mhscolo.y, area, look: 'g_pguard', line: '서른둘이 겨뤄 하나만 남는 곳이지.', lines: ['서른둘이 겨뤄 하나만 남는 곳이지.', '지역 챔피언 증표부터 모아 오게.', '전대 챔피언을 꺾어 보겠나?'], k: 0 });
  return out;
}
export function mhsTalk(id) {
  if (id === 'mhsstone') { A.open('stone', 'hof'); return true; }
  if (id === 'mhstour') { A.open('tour', 'tour'); return true; }
  if (id === 'mhscolo') { A.open('colo', 'colo'); return true; }
  return false;
}
/** A board news of the season's or the tournament's: a line for one in the lobby to say (game.js muhanNewsScene). */
export function mhsNewsLine(B, n) {
  const e = n.i ? mrGet(B, n.i) : null;
  if (n.k === 'season') return e ? `${n.n}시즌 1위 ${e.n}, 대단했지` : `${n.n}시즌 끝났다! 다들 수고했어`;
  if (n.k === 'tour') return n.me ? '이번 토너먼트 우승자 저기 있다' : e ? `토너먼트 우승 ${e.n} 축하해!` : '';
  return '';
}

// ---------------------------------------------------------------- the duel (war.js W.duel)
// The duel's kinds share one room: 주말 토너먼트 (tour), 콜로세움 (colo, colosseum.js), 지역 챔피언전 (champ). D.title names it
// over the banner and the HUD; D.floor the foe's least strength by the round (war.js muhanFighter); D.watch the crowd.
// (2026-12-13 사용자 "8만인데도 너무 쉽게 우승" + "관전 플레이어들이 있어서 실제로 대결하는 느낌"): the foe fights as one who came to
// win: a 물약 (DUEL_AI.pot of them, D.pot) when low, its 각성 once under DUEL_AI.awakeAt (blows ×DUEL_AI.awakeK for DUEL_AI.awakeSec s);
// before the bell the two are shown side by side (선수 소개, D.intro), and the crowd answers what happens (W.mhEvt: swing, pot, awake, low).
// time: 종이 울리고 이만큼(게임 초) 지나면 남은 체력 비율로 판정 (2026-12-13 사용자 "방어 몰빵 세팅이 버텨서 체력이 시간 제한 내 더 높아서 이기거나"), warn: 남은 초 경고
export const DUEL_AI = { time: 60, warn: 10, potAt: 0.32, potHeal: 0.28, awakeAt: 0.5, awakeK: 1.22, awakeSec: 7, lowAt: 0.25 };
const DUEL_EVT = new Set(['pot', 'awake', 'low', 'swing', 'bell', 'ko', 'down', 'bind', 'burst', 'guard', 'time', 'dec']);
const duelTitle = D => D.title || '주말 토너먼트';
const duelFoe = W => W.bodies.find(b => b.team === 1);
function vsCard(D, G) {
  const old = document.getElementById('mhs-vs');
  if (old) old.remove();
  const I = D.intro;
  if (!I) return;
  const side = (x, me) => `<div class="mhs-vs-s${me ? ' me' : ''}"><img class="flag" src="assets/hud/ui_tag_${me ? 'blue' : 'red'}_team.png" alt=""><b>${x.name}</b><span>${x.cls}</span><span>전투력 ${x.cp.toLocaleString()}</span>${x.tier ? `<span>${x.tier}</span>` : ''}${x.build ? `<span class="bd">${x.build} 세팅</span>` : ''}${x.tag ? `<em>${x.tag}</em>` : ''}${x.rec ? `<small>${x.rec}</small>` : ''}</div>`;
  const el = document.createElement('div');
  el.id = 'mhs-vs';
  el.innerHTML = `<div class="mhs-vs-h">${duelTitle(D)} ${D.label}</div><div class="mhs-vs-b">${side(I.me, true)}<i><img src="assets/hud/ui_vs.png" alt="對"></i>${side(I.foe, false)}</div>`;
  document.body.append(el);
  setTimeout(() => el.classList.add('out'), 2100);
  setTimeout(() => el.remove(), 2600);
}
function refSay(W, G, text) {
  const r = W.mhWatch.find(w => w.ref);
  if (!r) return;
  r.bubble = { text, t: G.t };
  r.pose = 'cast'; r.poseT = 0.5;
}
export const MhsDuel = {
  foeAt: [10, 14], watch: 14,
  own: e => DUEL_EVT.has(e),
  setup(W, heroTo, at) {
    const D = W.duel, G = A.G();
    // (2026-12-18 사용자 "상대가 맵 중앙에서 시작하는 게 이상해": 두 사람은 mid를 사이에 둔 좌우 대칭 자리(war.js ARENAS)에서 마주 본다.
    //  들어선 칸(enter)이 곧 그 자리: 다시 놓으면 제 몸이 그 칸을 막아 한 칸 비껴 섰음. 상대의 자리도 여기서 정해 둠(tick이 종까지 붙잡음))
    const p = G.player, h0 = at ? at.heroAt : [10, 8];
    if (p.tx !== h0[0] || p.ty !== h0[1]) heroTo(...h0);
    const f = duelFoe(W);
    if (f) {
      f.mhLeave = false; D.pots = D.pot ?? 1;
      D.fx0 = f.x; D.fy0 = f.y; D.ftx0 = f.tx; D.fty0 = f.ty;
      D.side = Math.sign(f.tx - p.tx) || 1; // (상대가 선 쪽: 1 오른쪽)
      p.fdx = D.side; p.fdy = 0; p.face = D.side;
      f.fdx = -D.side; f.fdy = 0;
    }
    A.banner(`${duelTitle(D)} ${D.label}`);
    vsCard(D, G);
    if (D.announce) for (const [i, l] of D.announce.entries()) setTimeout(() => A.say(`[장내 진행] ${l}`, 'party'), 300 + i * 700);
    A.say(`${duelTitle(D)} ${D.label}: ${D.name}님과 1:1. 잠시 뒤 시작합니다. 나가면 기권입니다.`, 'sys');
  },
  tick(W, G, join) {
    const D = W.duel, f = duelFoe(W);
    // (심판: 서로 인사, 종, 판정)
    // (2026-12-14 사용자 "타이머 없이 바로 움직여서 캐릭터가 나오기 전부터 앞으로 다가온다": 상대는 제자리에 서 있고, 그 모습이 다 그려진 뒤
    //  심판의 인사, 3, 2, 1, 시작. 그림이 늦어도 6초면 센다)
    if (!D.go && f) {
      if (D.fx0 === undefined) { D.fx0 = f.x; D.fy0 = f.y; D.ftx0 = f.tx; D.fty0 = f.ty; }
      f.x = D.fx0; f.y = D.fy0; f.tx = D.ftx0; f.ty = D.fty0; f.dest = null; f.target = null; f.retargetT = G.t + 1;
      f.fdx = -(D.side || 1); f.fdy = 0; // (종이 울릴 때까지 영웅을 마주 봄)
    }
    if (D.readyT === undefined && (W.t >= 6 || !f || !W.lookReady || W.lookReady(f))) D.readyT = Math.max(W.t, 1.6); // (대진 카드가 걷힌 뒤)
    const rt = D.readyT === undefined ? -1e9 : W.t - D.readyT;
    if (!D.bow && rt >= 0.3) { D.bow = 1; refSay(W, G, '두 사람 앞으로. 서로 예를 갖추고!'); }
    for (const [i, n] of [[1, '3'], [2, '2'], [3, '1']]) if ((D.cnt || 0) < i && rt >= 0.9 + (i - 1) * 0.9) { D.cnt = i; A.herald(n, '', 'gold', { pri: 5, ms: 700 }); A.audio().play('click'); }
    if (!D.go && !G.dead && rt >= 0.9 + 3 * 0.9) { D.go = 1; D.goT = W.t; join(true); if (f) { f.target = W.hero; f.retargetT = G.t + 99; } W.mhEvt = { k: 'bell', t: G.t }; A.herald('시작', `${G.cls.name} 대 ${D.name}`, 'gold', { pri: 6, snd: 'swing', ms: 1200 }); refSay(W, G, '시작!'); }
    if (!D.res && D.go) D.left = Math.max(0, DUEL_AI.time - (W.t - D.goT));
    if (!D.res && D.go && f && !f.dead && !G.dead) {
      if (D.left <= DUEL_AI.warn && !D.warned) { D.warned = 1; A.herald(`${DUEL_AI.warn}초`, '곧 판정', 'red', { pri: 4, ms: 1300 }); refSay(W, G, `${DUEL_AI.warn}초!`); W.mhEvt = { k: 'time', t: G.t }; }
      if (D.left <= 0) { // (시간: 남은 체력 비율이 높은 쪽이 이긴다. 같으면 도전한 쪽)
        const k = f.hp / f.maxHp, hk = G.player.hp / Math.max(1, G.player.maxHp), won = hk >= k, pct = x => `${Math.round(x * 100)}%`;
        D.res = won ? 'win' : 'lose'; D.dec = 1; D.endT = G.t + 3;
        f.target = null; f.retargetT = G.t + 99; f.dest = null; W.joined = false;
        A.herald(won ? '판정승' : '판정패', `남은 체력 ${pct(hk)} 대 ${pct(k)}`, won ? 'gold' : 'red', { pri: 9, ms: 2200 });
        if (!won) A.dimFall(1400);
        refSay(W, G, `시간! 판정으로 ${won ? G.cls.name : D.name} 승!`);
        W.mhEvt = { k: 'dec', t: G.t, a: won ? 'me' : 'foe' };
        W.mhCheerT = G.t + 0.3;
        A.say(`${duelTitle(D)} ${D.label}: 시간이 다 되어 남은 체력으로 판정합니다. ${meName(G.cls.name)} ${pct(hk)}, ${D.name} ${pct(k)}. ${won ? '판정승입니다.' : '판정패입니다. 잠시 뒤 로비로 돌아갑니다.'}`, won ? 'party' : 'warn');
        if (!won) A.audio().play('lose');
        D.kind !== 'spar' && duelEdgeAfter(G.cls.id, won, hk);
      }
    }
    if (!D.res && D.go) {
      if (!f || f.dead) { D.kind !== 'spar' && duelEdgeAfter(G.cls.id, true, G.player.hp / Math.max(1, G.player.maxHp)); D.res = 'win'; D.endT = G.t + 2.6; A.herald('승리', `${D.name} 쓰러짐`, 'gold', { pri: 9, ms: 2200 }); W.mhEvt = { k: 'ko', t: G.t }; refSay(W, G, `그만! ${G.cls.name} 승!`); }
      else {
        const k = f.hp / f.maxHp, hk = G.player.hp / Math.max(1, G.player.maxHp);
        if (k < DUEL_AI.potAt && D.pots > 0 && G.t > (D.potT || 0)) { // (물약: 숨 돌릴 틈에 한 모금)
          D.pots--; D.potT = G.t + 4;
          f.hp = Math.min(f.maxHp, f.hp + f.maxHp * DUEL_AI.potHeal);
          A.addFx(A.fxIds().revive, f.x, f.y - 20, { scale: 0.8, must: true });
          f.bubble = { text: '아직이다!', t: G.t };
          W.mhEvt = { k: 'pot', t: G.t, a: D.name };
        }
        if (k < DUEL_AI.awakeAt && !D.awake) { // (각성: 한 번, 몰리면 거세짐)
          D.awake = 1;
          f.powT = G.t + DUEL_AI.awakeSec; f.powK = DUEL_AI.awakeK;
          A.addFx(A.fxIds().shield, f.x, f.y - 20, { scale: 1.1, must: true });
          f.bubble = { text: pickOf(['이제부터 진심이다', '재밌어지는군', '여기서 질 순 없지']), t: G.t };
          W.mhEvt = { k: 'awake', t: G.t, a: D.name };
        }
        const low = hk < DUEL_AI.lowAt ? 'me' : k < DUEL_AI.lowAt ? 'foe' : '';
        let fresh = W.mhEvt && W.mhEvt.t === G.t; // (이 순간 이미 뜬 일: 물약·각성)
        if (low && D.low !== low && !fresh) { D.low = low; W.mhEvt = { k: 'low', t: G.t, a: low }; fresh = true; }
        const lead = hk - k > 0.3 ? 'me' : k - hk > 0.3 ? 'foe' : '';
        // (역전: 위기와 한 순간에 오면 위기가 먼저 — 「위험해!」가 「역전이다!」에 덮였음)
        if (lead && D.lead && lead !== D.lead && !fresh) W.mhEvt = { k: 'swing', t: G.t, a: lead };
        if (lead) D.lead = lead;
      }
    }
    return (D.res === 'win' || D.dec) && G.t >= D.endT;
  },
  /** The hero down in the 1:1: the referee's call, the crowd's groan, 패배. */
  down(W, G) {
    const D = W.duel;
    if (!D.res) D.kind !== 'spar' && duelEdgeAfter(G.cls.id, false, 0);
    D.res = D.res || 'lose';
    refSay(W, G, `그만! ${D.name} 승!`);
    W.mhEvt = { k: 'down', t: G.t };
    W.mhCheerT = G.t + 0.3;
    A.herald('패배', `${D.name} 승`, 'red', { pri: 9, ms: 2200 });
    A.dimFall(1600);
    A.say(`${duelTitle(D)} ${D.label}: ${D.name}님에게 졌습니다. 잠시 뒤 로비로 돌아갑니다.`, 'warn');
  },
  hud(W, G) {
    const D = W.duel, hn = meName(G.cls.name), T = duelTitle(D);
    return !D.go ? `${T} ${D.label}  ${hn} 대 ${D.name}  곧 시작` : D.res === 'win' ? `${T} ${D.label}  ${D.dec ? '판정승!' : '승리!'}` : D.res ? `${T} ${D.label}  ${D.dec ? '판정패' : '패배'}` : `${T} ${D.label}  ${hn} 대 ${D.name}  남은 시간 ${Math.ceil(D.left ?? DUEL_AI.time)}초`;
  },
  cheer(W, e, ev) {
    const D = W.duel, hn = A.G().cls.name, fn = D.name;
    const L = e === 'bell' ? ['시작한다!', `${fn} 가자!`, `${hn} 믿는다!`, '눈 떼지 마']
      : e === 'pot' ? [`${fn} 물약 먹었다!`, '아직 안 끝났어', '회복했네 저거']
      : e === 'awake' ? [`${fn} 각성했다!`, '저거 진심 모드야', '이제부터 진짜다']
      : e === 'low' ? (ev && ev.a === 'me' ? [`${hn} 위험해!`, '버텨!', `${fn} 끝내라!`, '한 대면 끝이다'] : [`${fn} 피 없다!`, `${hn} 마무리해!`, '끝났다 이건', '역전당하지 마'])
      : e === 'swing' ? ['역전이다!', '뒤집었다!', '와 이걸 뒤집네']
      : e === 'bind' ? [`${fn} 묶었다!`, '못 움직인다', `${hn} 풀어!`, '저 세팅 짜증나네']
      : e === 'burst' ? [`${fn} 한 방 온다!`, '피해!', '저거 맞으면 끝이야']
      : e === 'guard' ? [`${fn} 또 막는다`, '철벽이네', '시간 끄는 거 봐라', '판정까지 가겠는데']
      : e === 'time' ? ['시간 없다!', '판정 가나?', `${hn} 몰아쳐!`, `${fn} 버텨라!`]
      : e === 'dec' ? (ev && ev.a === 'me' ? ['판정승!', `${hn} 버텼다!`, '아슬아슬했다'] : [`${fn} 판정승!`, '버티기에 졌네', '시간이 모자랐어', `${hn} 아깝다`])
      : e === 'down' ? [`${fn} 승!`, '아깝다 진짜', `${hn} 잘 싸웠다`, '다음엔 이길 거야', `역시 ${fn}`]
      : e === 'idle' ? [`${fn} 힘내라!`, `${hn} 이겨라!`, `${D.label}부터 불꽃 튄다`, '누가 올라갈까', '숨도 못 쉬겠네', `${fn}한테 만 전 건다`, `나는 ${hn}에 걸게`, ...(D.cheer || [])]
      : ['끝났다!', `${hn} 올라간다!`, '와 잡았다!'];
    return pickOf(L);
  },
};
const pickOf = L => L[Math.floor(Math.random() * L.length)];

// ---------------------------------------------------------------- KO: the 승리 동작
export function mhsKo() {
  const G = A.G(), on = st().on.win;
  if (!G || !on || !owned('win').has(on)) return;
  const c = MHS_COS.win[on], p = G.player;
  if (!c || G.dead) return;
  if (c.emo) A.emote(c.emo, p);
  if (c.fx) A.addFx(c.fx, p.x, p.y + 2, { anchor: 'bottom', scale: 0.7 });
  if (!p.moving) { p.pose = 'cast'; p.poseT = 0.45; }
}

// ---------------------------------------------------------------- the draws (a kept picture each: next to nothing a frame)
const plates = new Map();
let rankAt = { v: -1, t: 0, top: false };
/** Ranked on a 단상 (the hero's best class among the top seven): looked at again as the board changes, at most every 2 s. */
function topRanked() {
  const now = performance.now(), v = A.boardV();
  if (v !== rankAt.v || now - rankAt.t > 2000) {
    rankAt = { v, t: now, top: false };
    try { rankAt.top = A.bestRow(A.board()).rank <= MHS.pedTop; } catch (e) { /* (no board yet) */ }
  }
  return rankAt.top;
}
/** Where the hero stands (town: T; the fight room: G) and whether it shows: in the 무한장 and the towns. */
function onPed(x, y) {
  const T = A.T();
  return !!(T && T.area === A.HALL && !A.G() && A.PED.some(([px, py]) => Math.abs(px - x) < 40 && Math.abs(py - y) < 34));
}
/** The 발밑 빛 under the hero (before its figure). */
export function mhsUnder(ctx, x, y, now) {
  const id = st().on.foot;
  if (!id || !foot || !foot[id] || !owned('foot').has(id)) return;
  if (!onPed(x, y) && !topRanked()) return;
  if (FOOT_FX[id]) { A.auraFx(FOOT_FX[id], x, y, now, 1, ctx); return; }
  const f = foot[id], im = A.pic('ymhcos/' + f.file);
  if (!im) return;
  const k = Math.floor(now * 1000 / f.ms) % f.n;
  if (f.add) { ctx.save(); ctx.globalCompositeOperation = 'screen'; } // (연 가산 오라: 빛을 바닥에 겹친다. lighter는 밝은 바닥에서 하얗게 날아가 screen)
  ctx.drawImage(im, k * f.w, 0, f.w, f.h, Math.round(x - f.foot[0]), Math.round(y - f.foot[1]), f.w, f.h);
  if (f.add) ctx.restore();
}
/** The 이름표 under the hero's feet. */
export function mhsPlate(ctx, x, y, cls) {
  const S = st(), id = S.on.plate;
  if (!id || !cls) return;
  const c = cosDef('plate', id);
  if (!c || !owned('plate').has(id)) return;
  const text = c.season ? `${c.season}시즌 ${cls.name}` : cls.name, key = id + '|' + text;
  let pc = plates.get(key);
  if (!pc) {
    if (document.fonts && !document.fonts.check('9px G9')) return;
    pc = plateCanvas(text, TITLE_LOOK[c.look] || TITLE_LOOK.plain);
    if (plates.size > 40) plates.clear();
    plates.set(key, pc);
  }
  ctx.drawImage(pc, Math.round(x - pc.width / 2), Math.round(y + 3));
}
function plateCanvas(text, L) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = '9px G9';
  const tw = Math.ceil(g.measureText(text).width), w = tw + 12, h = 13;
  c.width = w + 2; c.height = h + 2;
  g.font = '9px G9';
  g.textAlign = 'center';
  if (L.plate) { g.fillStyle = L.plate; g.fillRect(1, 1, w, h); }
  if (L.edge2) { g.strokeStyle = L.edge2; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w + 1, h + 1); }
  if (L.edge) { g.strokeStyle = L.edge; g.lineWidth = 1; g.strokeRect(1.5, 1.5, w - 1, h - 1); }
  if (L.studs) { g.fillStyle = L.studs; for (const sx of [3, w - 1]) { g.beginPath(); g.moveTo(sx, h / 2 - 1); g.lineTo(sx + 1.5, h / 2 + 1); g.lineTo(sx, h / 2 + 3); g.lineTo(sx - 1.5, h / 2 + 1); g.fill(); } }
  g.fillStyle = '#000';
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) g.fillText(text, c.width / 2 + dx, 11 + dy);
  g.fillStyle = L.col;
  g.fillText(text, c.width / 2, 11);
  return c;
}

// Test hooks
window.__mhs = () => JSON.parse(JSON.stringify(st()));
window.__mhsTour = { enter: c => tourEnter(c), play: () => tourPlay(), resolve: r => tourResolve(r), owned: s => [...owned(s)] };
