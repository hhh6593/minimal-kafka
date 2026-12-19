// 장터 (2026-12-19, 사용자 "장터 컨텐츠도 추가해봐 게임성 분석을 진행해서. 버그도 찾아내고.")
//
// 게임성 분석 (마을과 돈의 흐름): 전은 상인의 재료 몇 개(사냥마다 다섯), 주막, 대장간 별 올리기로만 나가고, 재료는 쓰는 곳보다
// 훨씬 많이 쌓인다 (사용자 저장: 은나무 파편 3200, 백옥 412, 짐승 가죽 163). 아래 단계 장비의 사본도 쌓이기만 한다. 장터라는
// 이름의 거리는 있는데 사고팔 곳이 없었다. 그래서 장터는 「쌓인 것을 값으로 바꾸고, 필요한 것을 찾아 사고, 값이 움직이는 것을
// 보는」 곳으로 만든다. 레이드 보상(주화, 사본 전환, 천장)과는 겹치지 않게: 레이드 장비, 진품, 용무기, 콜라보는 거래하지 않는다.
//
//  좌판     AI 장꾼들이 올린 재료와 사본 (시세는 수요와 공급으로 움직인다). 흥정 한 번.
//  내 좌판  내 재료와 남는 사본을 올려 두면 AI 손님이 시간을 두고 사 간다 (자리를 비운 동안도, 돌아오면 셈한다). 수수료와 세금.
//  거간꾼   바로 팔기: 시세의 40%, 하루 한도 (innPrice의 3배).
//  경매     세 시간마다 한 물건 (코디, 재료 꾸러미, 사본 꾸러미). 시작하면 AI 손님들이 값을 부르는 것을 본다.
//  떠돌이   네 시간마다 바뀌는 떠돌이 상인의 물건 (싼 재료, 코디, 수상한 보따리).
//  의뢰     하루 세 가지: 납품, 흥정, 내 좌판 판매, 경매 값 부르기. 장터 명성이 오르면 좌판 자리, 세금, 흥정, 떠돌이 에누리.
//
// 돈이 끝없이 불어나지 않게: 거간꾼 매입가(40%) < 상인 값과 AI 좌판의 가장 싼 값, 내 좌판 판매는 수수료 2%와 세금 3~8%,
// 바로 팔기와 내 좌판 판매는 하루 돈줄(innPrice의 3배, 5배)까지, 사고팔면 시세가 움직인다. 사본은 지금 가방에 있는 사냥터
// 장비의 것만 산다 (장비의 문, 등급 단계를 넘지 않음).

import { pick, rand, clamp, josa, dayKey, escHtml as esc } from './util.js';
import { relNote } from './persona.js'; // (인간군상: 경매에서 내가 값을 넘어 이긴 사람은 기억한다)

let A = null;
export function initMarket(api) { A = api; }

export const MK = {
  slots: [3, 4, 4, 5, 5, 6], tax: [0.08, 0.07, 0.06, 0.05, 0.04, 0.03], fee: 0.02,
  quick: 0.4, quickCapK: 3, sellCapK: 5,
  idxMin: 0.7, idxMax: 1.45, buyBump: 0.02, sellDrop: 0.015, pull: 0.12, swing: 0.035,
  stepMin: 10, simMaxH: 48, refreshH: 2, peddlerH: 4, aucH: 3, aucLive: 60, aucMax: 140,
  rep: [0, 30, 100, 250, 500, 1000], repName: ['뜨내기', '좌판꾼', '장돌뱅이', '객주', '거상', '천하거상'],
  hagZone: [0, 0, 0.03, 0.03, 0.06, 0.06], pedOff: [0, 0, 0.03, 0.05, 0.07, 0.1],
  presets: [[0.85, '급매'], [1, '시세'], [1.15, '후하게'], [1.3, '배짱']],
  maxList: 20,
};
// AI 손님이 한 시간에 찾아오는 수: 값이 시세에 견주어 쌀수록 잦다 (1.45배 넘으면 아무도 안 산다)
export function buyerRate(r) {
  if (r <= 0.85) return 3;
  if (r <= 1) return 3 - (r - 0.85) / 0.15 * 1.8;
  if (r <= 1.15) return 1.2 - (r - 1) / 0.15 * 0.7;
  if (r <= 1.3) return 0.5 - (r - 1.15) / 0.15 * 0.3;
  if (r <= 1.45) return 0.2 - (r - 1.3) / 0.15 * 0.2;
  return 0;
}
const COS_FAIR = [3000, 8000, 30000, 80000, 200000];
const HOUR = 3600e3;

// ---------------------------------------------------------------- 말
const L = {
  hawk: ['{item} 사려! 한 개 {p}!', '골라 골라! {item} 한 개 {p}이오!', '오늘 막 들어온 {item}이오! 날이면 날마다 오는 물건이 아니오!', '{item} 떨이요 떨이! 한 개 {p}!',
    '싸다 싸! {item} {p}!', '보고만 가도 좋소! {item} 구경하시오!', '{item} 찾는 분! 이 값 다시 없소!'],
  cheap: ['오늘 {item:이} 시세보다 싸오!', '{item} 값이 바닥이오. 쟁여 두시오!'],
  dear: ['요즘 {item} 값이 금값이오.', '{item:을} 찾는 사람이 많아 값이 올랐소.'],
  idle: ['장이 섰소! 사고팔 물건 있으면 이리 오시오.', '남는 재료는 썩히지 말고 내 좌판에 올리시오.', '흥정은 장터의 꽃이지!'],
  ask: ['얼마요?', '좀 깎아 주시오', '물건은 좋아 보이는군', '어제보다 올랐구먼', '저쪽 좌판이 더 싸던데', '이 값이면 사겠소', '이거 진짜 물건이오?', '하나만 더 얹어 주시오'],
  deal: ['눈썰미가 좋으시오!', '에잇, 밑지고 파는 거요', '거래 성사! 또 오시오', '좋은 물건 가져가는 거요'],
  nodeal: ['다음에 오시오', '그 값엔 못 주오', '구경만 할 거면 비키시오'],
  hagStart: ['값을 깎자고? 어디 한번 해 보시오.', '흥정이라, 좋지. 눈치껏 불러 보시오.', '허허, 장사꾼 앞에서 흥정을?'],
  hag: [
    ['흥, 그럼 값을 더 받아야겠소!', '말이 안 통하는구먼. 값을 올리겠소.'],
    ['에누리는 요만큼이오.', '쪼끔만 빼 드리지.'],
    ['좋소, 조금 빼 드리지.', '단골 삼는 셈 치고 깎아 드리오.'],
    ['허허, 졌소 졌어! 그 값에 가져가시오.', '이런 고수를 봤나! 밑지고 드리오.'],
  ],
  bid: ['{v}!', '내가 사겠소, {v}!', '{v} 부르오!', '어림없지, {v}', '{v}! 물러서시오', '이건 내 거요, {v}'],
  fold: ['더는 못 올리겠군', '에이 비싸다', '포기하오', '눈물을 머금고 접소', '그 값이면 사냥을 가지'],
  // 귀한 물건이 장에 나오면 (사용자 "장터에 고급 장비가 올라오면 대화가 시끌시끌해지는것도 좋을듯")
  buzz: ['{item} 나왔다던데?', '장터에 {item} 떴소!', '저 값이면 거저다', '내가 먼저 찜했소', '{item}? 진짜요?', '돈 좀 빌려 줄 사람 ㅠ', '사냥 접고 장터 간다',
    '{seller} 좌판이래', '벌써 팔렸으려나', '구경이라도 가 봐야지', '그거 내 직업 거네', '저런 물건이 다 나오네', '줄 서시오 줄!', '얼마요 얼마?', '와 {item}', '누가 좀 사 줘요'],
  buzzAuc: ['이번 경매 불 붙겠네', '{item} 경매라니', '오늘 경매는 꼭 간다', '경매꾼 목 쉬겠소', '전 다 털릴 각'],
  buzzMine: ['{seller} 좌판에 {item}이 올라왔다던데', '저 사람 물건 좋네', '{item} 저 값이면 살 만한데'],
  got: ['{item} 내가 샀소! 하하', '{item} 손에 넣었소', '늦었소, 내가 먼저 샀다오', '이건 이제 내 거요'],
  show: ['어제 장터에서 산 {item}, 어떻소?', '이 {item}, 경매에서 이겨 왔소', '장터에서 건진 {item}이지'],
  peddler: ['떠돌이 방물장수 꽃분이', '서역 상인 아발', '남만 행상 우바', '왜관 상인 겐지', '북방 모피상 테무', '보부상 덕배', '약초꾼 심마니'],
  pedLine: ['먼 길 왔소. 귀한 물건 좀 보시오.', '이번 장만 머물다 가오.', '여기 아니면 못 사는 물건이오.'],
};
const fill = (t, o) => t.replace(/\{(\w+)(?::(\S+?))?\}/g, (m, k, j) => (o[k] === undefined ? m : j ? josa(String(o[k]), j) : String(o[k])));

// ---------------------------------------------------------------- 상태
const T0 = { off: 0 };
const now = () => Date.now() + T0.off;
let uid = 0;
function st() {
  const p = A.progress();
  let m = p.market;
  if (!m || typeof m !== 'object' || m.v !== 1) {
    m = p.market = { v: 1, t: now(), idx: {}, ai: [], aiAt: -1, mine: [], purse: 0, rep: 0, log: [], day: '', dq: 0, ds: 0, cnt: {}, req: null, auc: null, ped: null,
      stat: { buy: 0, sell: 0, quick: 0, fee: 0, tax: 0, req: 0, auc: 0, ped: 0 } };
  }
  if (!Array.isArray(m.mine)) m.mine = [];
  if (!Array.isArray(m.ai)) m.ai = [];
  if (!Array.isArray(m.log)) m.log = [];
  m.stat = m.stat || {};
  m.idx = m.idx || {};
  return m;
}
function dayRoll(m, t = now()) {
  const d = dayKey(new Date(t));
  if (m.day !== d) { m.day = d; m.dq = 0; m.ds = 0; m.cnt = {}; }
}
const save = () => A.save();
export function repLv(m = st()) { let l = 0; for (let i = 0; i < MK.rep.length; i++) if (m.rep >= MK.rep[i]) l = i; return l; }
function addRep(n) {
  const m = st(), was = repLv(m);
  m.rep = (m.rep || 0) + n;
  const lv = repLv(m);
  if (lv > was) { A.say(`장터 명성이 올랐습니다: 「${MK.repName[lv]}」 (좌판 ${MK.slots[lv]}자리, 세금 ${Math.round(MK.tax[lv] * 100)}%)`, 'sys'); A.banner && A.banner(`장터 명성 「${MK.repName[lv]}」`); }
}
function logAdd(m, s, t = now()) { m.log.unshift({ t, s }); if (m.log.length > 30) m.log.length = 30; }
function quickCap() { return A.innPrice() * MK.quickCapK; }
function sellCap() { return A.innPrice() * MK.sellCapK; }

// ---------------------------------------------------------------- 물건
// it: { t: 'mat', id } | { t: 'copy', cls, key } | { t: 'cos', id } | { t: 'bag' } (수상한 보따리)
export function tradeMats() { return Object.keys(A.MAT_PRICE).filter(id => A.MATS[id] && A.matOpen(id)); }
function idx(id) { const m = st(); const v = m.idx[id]; return typeof v === 'number' && isFinite(v) ? v : 1; }
function bump(id, k) { const m = st(); m.idx[id] = clamp(idx(id) + k, MK.idxMin, MK.idxMax); }
const r10 = v => Math.max(10, Math.round(v / 10) * 10);
/** 사는 AI: 이름과 직업 (사본은 그 장비의 직업이, 코디는 입을 수 있는 직업이). 산 사람은 기억해 두어 대항전, 레이드에서 다시 만난다 (A.met). */
function buyer(it) {
  let c = null;
  if (it && it.t === 'copy') c = it.cls;
  else if (it && it.t === 'cos') { const ci = A.cosItems()[it.id]; if (ci && ci.classes && ci.classes.length) c = pick(ci.classes); }
  const cl = A.classes(), cls = cl.find(x => x.id === c) || pick(cl);
  return { n: A.aiName(), c: cls.id, cn: cls.name };
}
const bl = b => `${b.n}(${b.cn})`;
function bought(m, b, it, k, v, t = now(), where = '', verb = '샀소') {
  m.news = m.news || [];
  m.news.unshift({ t, s: `${bl(b)}님이 ${where ? where + ' ' : ''}${josa(itName(it) + (k > 1 ? ` ${k}개` : ''), '을')} ${A.won(v)}에 ${verb}` });
  if (m.news.length > 20) m.news.length = 20;
  if (it.t === 'cos' || v >= A.innPrice()) { m.buyers = m.buyers || []; m.buyers.unshift({ n: b.n, c: b.c, item: itName(it), t }); if (m.buyers.length > 12) m.buyers.length = 12; }
  if (it.t === 'cos') wornAdd(m, b, it.id, t);
  try { A.met && A.met([b.n]); } catch (e) { /* 기억 못 함 */ }
}
// 산 코디 입기 (2026-12-19, 사용자 "산 코디입기는 진행"): 장터에서 코디를 산 AI는 그 코디를 입고 다닌다 (마을 장면, 대항전과 레이드의 명부 사람).
// 진행 기록 market.worn { 이름: { c: 직업, cos: { 칸: 코디 id }, t } }, 최근 WORN_MAX명. 그림은 그 사람이 나올 때 한 번 입힐 뿐 (매 프레임 셈 없음).
const WORN_MAX = 30, WORN_KINDS = new Set(['armor', 'hair', 'head', 'helmet', 'cape', 'face', 'weapon', 'shield']);
function wornAdd(m, b, id, t) {
  const ci = A.cosItems()[id];
  if (!ci || !WORN_KINDS.has(ci.kind) || !(ci.classes || []).includes(b.c)) return;
  const W = m.worn && typeof m.worn === 'object' ? m.worn : (m.worn = {}), was = W[b.n];
  W[b.n] = { c: b.c, cos: { ...(was && was.c === b.c ? was.cos : {}), [ci.kind]: id }, item: ci.name, t };
  const ks = Object.keys(W);
  if (ks.length > WORN_MAX) { ks.sort((x, y) => (W[x].t || 0) - (W[y].t || 0)); for (const k of ks.slice(0, ks.length - WORN_MAX)) delete W[k]; }
}
/** 장터에서 산 코디를 입은 AI의 코디 { 칸: id } (그 직업일 때만), 없으면 null. */
export function aiWorn(name, clsId) {
  if (!A || !name) return null;
  const w = (A.progress().market || {}).worn, e = w && w[name];
  return e && e.c === clsId && e.cos ? e.cos : null;
}
/** 산 코디를 입은 AI 하나 { n, c, item } (clsId가 있으면 그 직업에서), 없으면 null. */
export function wornBuyer(clsId) {
  if (!A) return null;
  const w = (A.progress().market || {}).worn;
  if (!w) return null;
  const ks = Object.keys(w).filter(k => w[k] && w[k].cos && (!clsId || w[k].c === clsId));
  if (!ks.length) return null;
  const k = pick(ks);
  return { n: k, c: w[k].c, item: w[k].item };
}
/** AI 손님 b가 AI 좌판 l에서 k개를 사 감: 좌판에서 빼고(다 팔리면 내림) 소식에 남김. */
function stallSold(m, l, k, b, t = now()) {
  l.n -= k;
  m.ai = m.ai.filter(x => x.n > 0);
  bought(m, b, l.it, k, l.p * k, t, `${l.who}의 좌판에서`);
}
// 시끌시끌 (장터에 귀한 물건): 마을 대화에 몇 줄 (등급만큼), 장터 마당에 구경꾼이 몰리는 장면 (game.js A.crowd), [장터] 소식. 한 번 뒤 2분은 쉰다.
const BUZZ = { q: [], cool: 0, t: 0 };
function buzz(level, item, seller, kind = 'buzz') {
  if (BUZZ.cool > 0 && level < 3) return false;
  BUZZ.cool = 120;
  const n = Math.min(6, 2 + level * 1.5 | 0), pool = [...L[kind], ...(kind === 'buzz' ? [] : L.buzz)];
  let at = 1.5;
  BUZZ.q.push({ at: 0.5, s: `[장터] ${kind === 'buzzAuc' ? '경매장에' : '장터에'} 귀한 물건이 나왔습니다: ${item}`, k: 'shout' });
  const used = new Set();
  for (let i = 0; i < n; i++) {
    let line = pick(pool);
    for (let g = 0; g < 4 && used.has(line); g++) line = pick(pool);
    used.add(line);
    at += rand(1.4, 3.2);
    BUZZ.q.push({ at, s: `${A.aiName()}: ${fill(line, { item, seller: seller || '어느 장꾼' })}`, k: '' });
  }
  BUZZ.crowd = { level, item, seller };
  return true;
}
function copyBase(key) { const t = +key.split(':')[1]; return 250 * (t + 1) * (t + 1) * 0.7; }
export function fair(it) {
  if (it.t === 'mat') return r10(A.MAT_PRICE[it.id] * idx(it.id));
  if (it.t === 'copy') return r10(copyBase(it.key) * idx('g'));
  if (it.t === 'cos') { const c = A.cosItems()[it.id]; return COS_FAIR[c ? c.grade : 0] || 3000; }
  if (it.t === 'bag') return bagPrice();
  return 0;
}
// (보따리 값: 열린 재료 가운데 가장 싼 것 세 개 값 아래로는 안 내린다. 여관값이 낮은 초반엔 100전짜리 보따리에서 1,500전 재료가 나왔다)
function bagPrice() { const u = tradeMats().map(id => A.MAT_PRICE[id]); return r10(Math.max(A.innPrice() * 0.5, u.length ? Math.min(...u) * 3 : 0)); }
export function itName(it) {
  if (it.t === 'mat') return (A.MATS[it.id] || {}).name || it.id;
  if (it.t === 'copy') { const [k, t] = it.key.split(':'); return `${A.gearName(it.cls, k, +t) || '장비'} 사본`; }
  if (it.t === 'cos') { const c = A.cosItems()[it.id]; return c ? c.name : '코디'; }
  if (it.t === 'bag') return '수상한 보따리';
  return '물건';
}
function itIcon(it) {
  try {
    if (it.t === 'mat') return A.matIcon(it.id);
    if (it.t === 'copy') { const [k, t] = it.key.split(':'); return A.pieceIcon(it.cls, k, +t) || ''; }
    if (it.t === 'cos') { const c = A.cosItems()[it.id]; return c && c.icon ? 'assets/' + c.icon : ''; }
    if (it.t === 'bag') return A.bagIcon ? A.bagIcon() : '';
  } catch (e) { /* no picture */ }
  return '';
}
function itGrade(it) { if (it.t !== 'cos') return ''; const c = A.cosItems()[it.id]; const g = c && A.cosGrades()[c.grade]; return g ? ` <i style="color:${g.color}">${g.name}</i>` : ''; }
function have(it) {
  const p = A.progress();
  if (it.t === 'mat') return (p.mats || {})[it.id] || 0;
  if (it.t === 'copy') { const s = A.spare(it.cls).find(x => x.key === it.key); return s ? s.n : 0; }
  return 0;
}
function give(it, n) {
  const p = A.progress();
  if (it.t === 'mat') { p.mats = p.mats || {}; p.mats[it.id] = (p.mats[it.id] || 0) + n; return true; }
  if (it.t === 'copy') { for (let i = 0; i < n; i++) A.addCopy(it.cls, it.key); return true; }
  if (it.t === 'cos') return A.giveCos(it.id);
  if (it.t === 'bag') { openBag(); return true; }
  return false;
}
function take(it, n) {
  const p = A.progress();
  if (have(it) < n) return false;
  if (it.t === 'mat') { p.mats[it.id] -= n; return true; }
  if (it.t === 'copy') return A.takeCopy(it.cls, it.key, n);
  return false;
}
/** 수상한 보따리: 지금 단계 재료 둘셋, 값어치가 보따리 값의 0.5 ~ 1.8배 (평균 조금 밑). */
function openBag() {
  const ids = tradeMats();
  const price = bagPrice(), worth = price * (Math.random() < 0.15 ? rand(1.3, 1.8) : rand(0.5, 1.15));
  const got = {};
  let left = worth;
  const minU = Math.min(...ids.map(id => A.MAT_PRICE[id]), Infinity), n = Math.max(1, Math.min(2 + (Math.random() < 0.4 ? 1 : 0), Math.floor(worth / minU) || 1));
  for (let i = 0; i < n && ids.length; i++) {
    // (한 몫보다 비싼 재료는 고르지 않는다: 몫이 1,500전인데 8,000전 은화 한 개가 나오지 않게)
    const share = left / (n - i), fit = ids.filter(x => A.MAT_PRICE[x] <= share * 1.2);
    if (!fit.length) break;
    const id = pick(fit), u = A.MAT_PRICE[id], k = Math.max(1, Math.round(share / u));
    got[id] = (got[id] || 0) + k;
    left -= k * u;
  }
  if (!Object.keys(got).length) { const c = ids.slice().sort((x, y) => A.MAT_PRICE[x] - A.MAT_PRICE[y])[0] || 'fur'; got[c] = 1; }
  const p = A.progress();
  p.mats = p.mats || {};
  for (const [id, k] of Object.entries(got)) p.mats[id] = (p.mats[id] || 0) + k;
  const val = Object.entries(got).reduce((s, [id, k]) => s + A.MAT_PRICE[id] * k, 0);
  A.say(`수상한 보따리: ${Object.entries(got).map(([id, k]) => `${A.MATS[id].name} ${k}`).join(', ')} (시세로 ${A.won(val)})${val > price * 1.25 ? ' 횡재!' : val < price * 0.75 ? ' 에잇, 속았다' : ''}`, 'sys');
  if (val > price * 1.25) buzz(1, `수상한 보따리 횡재 (${A.won(val)})`, A.heroName());
}

// ---------------------------------------------------------------- AI 좌판
function aiRefresh(m, t = now()) {
  const slot = Math.floor(t / (MK.refreshH * HOUR));
  if (m.aiAt === slot) return false;
  const steps = m.aiAt < 0 ? 1 : Math.min(12, slot - m.aiAt);
  // 시세의 흐름: 한 장마다 1로 조금 돌아오고 흔들린다
  for (const id of [...Object.keys(A.MAT_PRICE), 'g']) {
    let v = idx(id);
    for (let i = 0; i < steps; i++) v += (1 - v) * MK.pull + (Math.random() * 2 - 1) * MK.swing;
    m.idx[id] = clamp(v, MK.idxMin, MK.idxMax);
  }
  m.aiAt = slot;
  const ids = tradeMats(), out = [];
  const nMat = ids.length ? Math.min(12, 6 + Math.floor(ids.length / 2)) : 0;
  for (let i = 0; i < nMat; i++) {
    const id = pick(ids), it = { t: 'mat', id }, f = fair(it), k = Math.random() < 0.12 ? rand(0.78, 0.86) : rand(0.9, 1.3);
    out.push({ id: 'a' + (++uid) + '_' + slot, it, n: 1 + Math.floor(Math.random() * 6), p: r10(f * k), who: A.aiName(), hag: 0 });
  }
  for (const key of A.wantCopies().slice(0, 2)) {
    const it = { t: 'copy', cls: A.cls().id, key }, f = fair(it);
    out.push({ id: 'c' + (++uid) + '_' + slot, it, n: 1 + Math.floor(Math.random() * 3), p: r10(f * rand(0.95, 1.3)), who: A.aiName(), hag: 0 });
  }
  // 귀한 매물 (18%): 영웅·전설 코디 하나, 또는 비싼 재료 큰 묶음이 싸게. 장에 나오면 마을이 시끌시끌.
  let rare = null;
  if (Math.random() < 0.18) {
    const cid = Math.random() < 0.6 ? A.cosPick(Math.random() < 0.08 ? [4] : [3]) : null;
    if (cid) { const it = { t: 'cos', id: cid }; rare = { id: 'r' + (++uid) + '_' + slot, it, n: 1, p: r10(fair(it) * rand(0.9, 1.2)), who: A.aiName(), hag: 0, rare: (A.cosItems()[cid] || {}).grade >= 4 ? 3 : 2 }; }
    else if (ids.length) { const id = ids.slice().sort((a, b) => A.MAT_PRICE[b] - A.MAT_PRICE[a])[0], it = { t: 'mat', id }; rare = { id: 'r' + (++uid) + '_' + slot, it, n: 15, p: r10(fair(it) * 0.8), who: A.aiName(), hag: 0, rare: 1 }; }
  }
  out.sort((a, b) => itName(a.it).localeCompare(itName(b.it)) || a.p - b.p);
  if (rare) { out.unshift(rare); m.rareNew = { item: itName(rare.it) + (rare.n > 1 ? ` ${rare.n}개` : ''), seller: rare.who, level: rare.rare }; }
  m.ai = out;
  return true;
}
/** 지금 반에게 쓸모 있는 사본: 가방의 사냥터 장비(레이드·용무기·진품 아님)로 ★이 다 오르지 않은 것, 입은 것 먼저. */

// ---------------------------------------------------------------- 시간 흐름 (내 좌판의 손님, 자리를 비운 동안도)
export function sim(t = now(), live = false) {
  const m = st();
  const from = Math.max(m.t || t, t - MK.simMaxH * HOUR);
  const step = MK.stepMin * 60e3;
  let tt = from, sold = [];
  while (tt + step <= t) {
    tt += step;
    dayRoll(m, tt);
    for (const l of m.mine) {
      if (l.n <= 0) continue;
      const f = fair(l.it), r = l.p / Math.max(1, f), rate = buyerRate(r);
      if (!rate || Math.random() >= 1 - Math.exp(-rate * MK.stepMin / 60)) continue;
      let k = Math.min(l.n, 1 + Math.floor(Math.random() * 3));
      while (k > 0 && m.ds + l.p * k > sellCap()) k--;
      if (k <= 0) continue;
      const gross = l.p * k, tax = Math.round(gross * MK.tax[repLv(m)]);
      l.n -= k; l.sold = (l.sold || 0) + k;
      m.purse += gross - tax; m.ds += gross;
      m.stat.sell = (m.stat.sell || 0) + gross - tax; m.stat.tax = (m.stat.tax || 0) + tax;
      m.cnt.sold = (m.cnt.sold || 0) + 1;
      if (l.it.t === 'mat') bump(l.it.id, -MK.sellDrop * k); else bump('g', -MK.sellDrop * k * 0.5);
      const b = buyer(l.it), who = bl(b);
      const s = `${who}님이 내 ${itName(l.it)} ${k}개를 ${A.won(gross)}에 사 갔소`;
      logAdd(m, s, tt);
      bought(m, b, l.it, k, gross, tt, '내 좌판에서');
      sold.push({ who, it: l.it, k, gross, net: gross - tax });
      addRep(1);
    }
  }
  m.t = Math.max(m.t || 0, tt);
  m.mine = m.mine.filter(l => l.n > 0 || l.keep);
  aiBuys(m, Math.min(t - from, MK.simMaxH * HOUR) / HOUR, t);
  if (sold.length) {
    const net = sold.reduce((s, x) => s + x.net, 0);
    if (live) for (const x of sold) A.say(`[장터] 내 좌판: ${x.who}님이 ${itName(x.it)} ${x.k}개를 샀습니다. +${A.won(x.net)} (수금 대기)`, 'sys');
    else A.say(`[장터] 자리를 비운 사이 내 좌판에서 ${sold.length}번 팔렸습니다. +${A.won(net)} (장터에서 수금)`, 'sys');
    save();
  }
  return sold;
}

/** AI 손님도 AI 좌판에서 산다 (사용자 "굳이 나만 사가는게 아니라 다른 캐릭이 사기도 하는거지?"): 싼 물건일수록 먼저. 시간(h)만큼. */
function aiBuys(m, h, t = now()) {
  if (!(h > 0)) return [];
  const out = [];
  for (const l of m.ai) {
    if (l.n <= 0) continue;
    const r = l.p / Math.max(1, fair(l.it)), rate = (l.rare ? 0.35 : buyerRate(r) * 0.45) * h;
    if (Math.random() >= 1 - Math.exp(-rate)) continue;
    const k = Math.min(l.n, 1 + Math.floor(Math.random() * 3)), b = buyer(l.it);
    l.n -= k;
    bought(m, b, l.it, k, l.p * k, t, `${l.who}의 좌판에서`);
    out.push({ b, l, k });
  }
  m.ai = m.ai.filter(x => x.n > 0);
  return out;
}

// ---------------------------------------------------------------- 사고팔기
function buyAi(l, n) {
  const m = st(), cost = l.p * n;
  if (n <= 0 || l.n < n || (A.progress().gold || 0) < cost) return false;
  if (l.it.t === 'cos' && A.cosOwned(l.it.id)) { A.say('이미 가진 코디입니다.', 'sys'); return false; }
  A.progress().gold -= cost;
  give(l.it, n);
  l.n -= n;
  m.ai = m.ai.filter(x => x.n > 0);
  if (l.it.t === 'mat') bump(l.it.id, MK.buyBump * n); else bump('g', MK.buyBump * n * 0.5);
  m.stat.buy = (m.stat.buy || 0) + cost;
  addRep(Math.max(1, Math.round(cost / 20000)));
  logAdd(m, `${l.who}의 ${itName(l.it)} ${n}개를 ${A.won(cost)}에 샀소`);
  A.audio('chest');
  save();
  return true;
}
function quickPrice(it) { return Math.max(1, Math.floor(fair(it) * MK.quick)); }
function quickSell(it, n) {
  const m = st();
  dayRoll(m);
  let k = Math.min(n, have(it)), got = 0;
  const cap = quickCap();
  while (k > 0) {
    const u = quickPrice(it);
    if (m.dq + u > cap) break;
    if (!take(it, 1)) break;
    got += u; m.dq += u; k--;
    if (it.t === 'mat') bump(it.id, -MK.sellDrop * 0.5); else bump('g', -MK.sellDrop * 0.25);
  }
  if (!got) return 0;
  A.progress().gold = (A.progress().gold || 0) + got;
  m.stat.quick = (m.stat.quick || 0) + got;
  A.audio('coin');
  save();
  return got;
}
function listMine(it, n, k) {
  const m = st(), lv = repLv(m);
  if (m.mine.length >= MK.slots[lv]) return '좌판 자리가 다 찼소.';
  n = Math.min(n, have(it), MK.maxList);
  if (n <= 0) return '올릴 물건이 없소.';
  const p = r10(fair(it) * k), fee = Math.max(10, Math.round(p * n * MK.fee));
  if ((A.progress().gold || 0) < fee) return '자릿세가 모자라오.';
  if (!take(it, n)) return '올릴 물건이 없소.';
  A.progress().gold -= fee;
  m.stat.fee = (m.stat.fee || 0) + fee;
  m.mine.push({ id: 'm' + (++uid) + '_' + now(), it, n, p, at: now(), sold: 0 });
  logAdd(m, `${itName(it)} ${n}개를 한 개 ${A.won(p)}에 올렸소 (자릿세 ${A.won(fee)})`);
  if (p * n >= A.innPrice() * 2) buzz(1, `${itName(it)} ${n}개`, A.heroName(), 'buzzMine');
  A.audio('click');
  save();
  return null;
}
function unlist(l) {
  const m = st();
  if (l.n > 0) give(l.it, l.n);
  m.mine = m.mine.filter(x => x !== l);
  save();
}
function collect() {
  const m = st(), v = m.purse || 0;
  if (!v) return 0;
  A.progress().gold = (A.progress().gold || 0) + v;
  m.purse = 0;
  A.audio('coin');
  save();
  return v;
}

// ---------------------------------------------------------------- 떠돌이 상인
function pedRefresh(m, t = now()) {
  const slot = Math.floor(t / (MK.peddlerH * HOUR));
  if (m.ped && m.ped.slot === slot) return false;
  const ids = tradeMats(), items = [], off = MK.pedOff[repLv(m)];
  const sh = ids.slice().sort(() => Math.random() - 0.5);
  for (const id of sh.slice(0, 2)) { const it = { t: 'mat', id }; items.push({ id: 'p' + (++uid), it, n: 3 + Math.floor(Math.random() * 6), p: r10(fair(it) * rand(0.72, 0.85) * (1 - off)), hag: 0 }); }
  const cid = A.cosPick([0, 1, 2]);
  if (cid) { const it = { t: 'cos', id: cid }; items.push({ id: 'p' + (++uid), it, n: 1, p: r10(fair(it) * 0.9 * (1 - off)), hag: 0 }); }
  if (ids.length) items.push({ id: 'p' + (++uid), it: { t: 'bag' }, n: 2, p: r10(bagPrice() * (1 - off)), hag: 0 });
  const ck = A.wantCopies()[0];
  if (ck) { const it = { t: 'copy', cls: A.cls().id, key: ck }; items.push({ id: 'p' + (++uid), it, n: 1, p: r10(fair(it) * 0.85 * (1 - off)), hag: 0 }); }
  m.ped = { slot, who: pick(L.peddler), line: pick(L.pedLine), items };
  return true;
}
function buyPed(l) {
  const m = st();
  if (l.n <= 0 || (A.progress().gold || 0) < l.p) return false;
  if (l.it.t === 'cos' && A.cosOwned(l.it.id)) { A.say('이미 가진 코디입니다.', 'sys'); return false; }
  A.progress().gold -= l.p;
  if (!give(l.it, 1)) { A.progress().gold += l.p; return false; }
  l.n -= 1;
  m.stat.ped = (m.stat.ped || 0) + l.p;
  addRep(Math.max(1, Math.round(l.p / 20000)));
  if (l.it.t !== 'bag') A.say(`떠돌이 상인에게서 ${josa(itName(l.it), '을')} ${A.won(l.p)}에 샀습니다.`, 'sys');
  A.audio('chest');
  save();
  return true;
}

// ---------------------------------------------------------------- 경매
function aucRefresh(m, t = now()) {
  const slot = Math.floor(t / (MK.aucH * HOUR));
  if (m.auc && m.auc.slot === slot) return false;
  const was = m.auc;
  if (was && was.state === 'live') aucFinish(was, true);
  let it = null, n = 1;
  const r = Math.random(), cid = r < 0.55 ? A.cosPick(Math.random() < 0.15 ? [3] : Math.random() < 0.5 ? [2] : [1]) : null, ids = tradeMats();
  if (cid) it = { t: 'cos', id: cid };
  else if (r < 0.85 && ids.length) { it = { t: 'mat', id: pick(ids) }; n = 8 + Math.floor(Math.random() * 13); }
  else { const ck = A.wantCopies()[0]; if (ck) { it = { t: 'copy', cls: A.cls().id, key: ck }; n = 3; } else if (ids.length) { it = { t: 'mat', id: pick(ids) }; n = 10; } }
  if (!it) { m.auc = { slot, state: 'none' }; return true; }
  const f = fair(it) * n, hot = it.t === 'cos' && (A.cosItems()[it.id] || {}).grade >= 3;
  const bidders = [];
  // (귀한 물건이면 손님이 더 많고 값을 세게 부른다)
  for (let i = 0; i < (hot ? 5 : 3) + Math.floor(Math.random() * 3); i++) { const b = buyer(it); bidders.push({ who: bl(b), b, max: r10(f * (hot ? rand(0.85, 1.5) : rand(0.65, 1.3))) }); }
  m.auc = { slot, state: 'wait', it, n, fair: r10(f), start: r10(f * 0.5), top: null, bids: [], bidders, end: 0, nextAi: 0, me: false, hot };
  if (hot) m.rareNew = { item: itName(it), seller: '경매장', level: 2, kind: 'buzzAuc' };
  return true;
}
function aucStart() {
  const m = st(), a = m.auc;
  if (!a || a.state !== 'wait') return;
  a.state = 'live';
  a.t0 = now();
  a.end = now() + MK.aucLive * 1000;
  a.nextAi = now() + 1500;
  a.bids.push({ t: 0, who: '경매꾼', s: `${itName(a.it)}${a.n > 1 ? ` ${a.n}개` : ''}! ${A.won(a.start)}부터 시작하오!` });
  save();
}
function aucNext(a) { return r10(Math.max(a.start, a.top ? a.top.v * 1.05 : a.start)); }
function aucBid(k) {
  const m = st(), a = m.auc;
  if (!a || a.state !== 'live') return '경매가 열려 있지 않소.';
  if (a.it.t === 'cos' && A.cosOwned(a.it.id)) return '이미 가진 코디라 값을 부를 수 없소.';
  const v = r10(a.top ? a.top.v * (1 + k) : a.start * (1 + k - 0.05));
  if ((A.progress().gold || 0) < v) return '가진 돈이 모자라오.';
  if (a.top && !a.top.me && a.top.b) a.beat = a.top.b.n; // (내가 넘은 AI: 낙찰되면 relNote 'outbid')
  a.top = { who: A.heroName(), v, me: true };
  a.me = true;
  a.bids.push({ t: Math.round((now() - a.t0) / 1000), who: A.heroName(), s: `${A.won(v)}!`, me: true });
  if (a.end - now() < 8000) a.end = Math.min(a.t0 + MK.aucMax * 1000, now() + 8000);
  m.cnt.bid = (m.cnt.bid || 0) + 1;
  A.audio('click');
  return null;
}
function aucAi(a, t) {
  if (a.state !== 'live' || t < a.nextAi) return false;
  a.nextAi = t + rand(1200, 3600);
  const need = aucNext(a);
  const can = a.bidders.filter(b => b.max >= need && !(a.top && a.top.who === b.who) && !b.out);
  if (!can.length) {
    // 떨어져 나가는 사람의 한 마디
    const out = a.bidders.find(b => !b.out && b.max < need && !(a.top && a.top.who === b.who));
    if (out) { out.out = true; a.bids.push({ t: Math.round((t - a.t0) / 1000), who: out.who, s: pick(L.fold) }); return true; }
    return false;
  }
  const b = pick(can), v = Math.min(b.max, r10(need * rand(1, 1.07)));
  a.top = { who: b.who, b: b.b, v, me: false };
  a.bids.push({ t: Math.round((t - a.t0) / 1000), who: b.who, s: fill(pick(L.bid), { v: A.won(v) }) });
  if (a.end - t < 8000) a.end = Math.min(a.t0 + MK.aucMax * 1000, t + 8000);
  return true;
}
/** 경매를 끝까지 (창을 닫거나 시간이 다 되어): 남은 AI끼리 값을 다 부르고, 맨 위가 가져간다. */
function aucFinish(a, fast = false) {
  if (a.state !== 'live') return;
  if (fast) { let guard = 0; while (guard++ < 60 && aucAi(a, a.nextAi)) { /* 빨리 감기 */ } }
  a.state = 'done';
  const m = st();
  if (a.top && a.top.me) {
    if ((A.progress().gold || 0) >= a.top.v) {
      A.progress().gold -= a.top.v;
      give(a.it, a.n);
      m.stat.auc = (m.stat.auc || 0) + a.top.v;
      addRep(Math.max(2, Math.round(a.top.v / 15000)));
      a.won = true;
      if (a.beat) relNote(a.beat, 'outbid');
      A.say(`[장터] 경매 낙찰! ${itName(a.it)}${a.n > 1 ? ` ${a.n}개` : ''}, ${A.won(a.top.v)}`, 'sys');
      A.banner && A.banner(`경매 낙찰: ${itName(a.it)}`);
    } else { a.won = false; A.say('[장터] 낙찰값을 치를 돈이 모자라 경매가 무효가 되었습니다.', 'sys'); a.top = null; }
  } else if (a.top) { A.say(`[장터] 경매: ${itName(a.it)}${a.n > 1 ? ` ${a.n}개` : ''}, ${a.top.who}님에게 ${A.won(a.top.v)}에 낙찰!${a.me ? ' (내 값을 넘었습니다)' : ''}`, 'shout'); if (a.top.b) bought(m, a.top.b, a.it, a.n, a.top.v, now(), '경매에서', '낙찰받았소'); }
  a.bids.push({ t: Math.round((now() - a.t0) / 1000), who: '경매꾼', s: a.top ? `${a.top.who}님 낙찰! ${A.won(a.top.v)}` : '부르는 이가 없어 유찰이오.' });
  save();
}

// ---------------------------------------------------------------- 장터 의뢰
function reqRefresh(m) {
  dayRoll(m);
  if (m.req && m.req.day === m.day) return;
  const ids = tradeMats(), list = [], L0 = A.innPrice();
  const sh = ids.slice().sort(() => Math.random() - 0.5);
  for (const id of sh.slice(0, 2)) {
    // (주간 모의 2026-12-19: 시세 × 수량이면 비싼 재료 의뢰가 하루 7만 전을 넘었다) 값어치가 innPrice의 45%쯤 되게 수량을 맞춘다
    const it = { t: 'mat', id }, f = fair(it), n = Math.max(2, Math.min(10, Math.round(L0 * 0.45 / f)));
    list.push({ k: 'deliver', id, n, gold: r10(f * n * 1.25), rep: 6, who: A.aiName() });
  }
  const extra = pick([['haggle', '흥정 한 번 이기기 (에누리 받기)', 0.25, 4], ['sold', '내 좌판에서 세 번 팔기', 0.4, 5], ['bid', '경매에서 값 한 번 부르기', 0.2, 3]]);
  list.push({ k: extra[0], text: extra[1], gold: r10(L0 * extra[2]), rep: extra[3], need: extra[0] === 'sold' ? 3 : 1 });
  m.req = { day: m.day, list };
}
function reqHave(r) {
  const m = st();
  if (r.k === 'deliver') return (A.progress().mats || {})[r.id] || 0;
  return (m.cnt || {})[r.k === 'haggle' ? 'hag' : r.k] || 0;
}
function reqDone(r) {
  const m = st();
  if (r.done) return false;
  if (r.k === 'deliver') { if (!take({ t: 'mat', id: r.id }, r.n)) return false; }
  else if (reqHave(r) < (r.need || 1)) return false;
  r.done = true;
  A.progress().gold = (A.progress().gold || 0) + r.gold;
  m.stat.req = (m.stat.req || 0) + r.gold;
  addRep(r.rep);
  A.say(`장터 의뢰 완료: +${A.won(r.gold)}, 장터 명성 +${r.rep}`, 'sys');
  A.audio('chest');
  save();
  return true;
}

// ---------------------------------------------------------------- 거리의 말 (game.js의 거간꾼, 호객 장면, 장터 소식)
/** 거간꾼이나 호객꾼이 외칠 한 마디: 지금 좌판의 물건과 값으로. */
export function marketCry() {
  try {
    const m = st();
    aiRefresh(m);
    const l = m.ai.length ? pick(m.ai) : null;
    if (!l) return pick(L.idle);
    const item = itName(l.it), r = Math.random();
    if (r < 0.2 && idx(l.it.id || 'g') < 0.88) return fill(pick(L.cheap), { item });
    if (r < 0.3 && idx(l.it.id || 'g') > 1.15) return fill(pick(L.dear), { item });
    if (r < 0.38 && m.auc && m.auc.state === 'wait') return `경매가 열렸소! 이번 물건은 ${itName(m.auc.it)}이오!`;
    if (r < 0.45 && m.ped) return `떠돌이 ${josa(m.ped.who, '이')} 장에 왔다오.`;
    return fill(pick(L.hawk), { item, p: A.won(l.p), n: l.n });
  } catch (e) { return pick(L.idle); }
}
/** 호객 장면 하나의 재료: 좌판의 한 물건과 그 말들. 장면이 거래로 끝나면 sold(k)로 그 좌판의 물건이 실제로 줄고 소식이 뜬다. */
export function hawkScene() {
  const m = st();
  aiRefresh(m);
  const l = m.ai.length ? pick(m.ai) : null;
  const item = l ? itName(l.it) : null;
  return {
    item, kind: l && l.it.t === 'copy' ? 'weapon' : null,
    call: () => (l ? fill(pick(L.hawk), { item, p: A.won(l.p), n: l.n }) : pick(L.idle)),
    ask: () => pick(L.ask), deal: () => pick(L.deal), nodeal: () => pick(L.nodeal),
    sold: () => {
      if (!l || l.n <= 0) return;
      const k = Math.min(l.n, 1 + Math.floor(Math.random() * 2)), b = buyer(l.it);
      stallSold(m, l, k, b);
      if (l.it.t === 'mat') bump(l.it.id, MK.buyBump * k * 0.5);
      newsPush(`${bl(b)}님이 ${l.who}의 ${item} ${k}개를 ${A.won(l.p * k)}에 샀습니다.`);
    },
  };
}
const NEWS = { t: 0, next: 50, q: [] };
function newsPush(s) { NEWS.q.push(s); }
/** 장터에서 무언가 산 AI 하나 (마을의 호객, 구경 장면에서 자랑하러 나온다): { n, c, item } | null */
export function marketBuyer() { const b = (st().buyers || []); return b.length ? pick(b.slice(0, 6)) : null; }
export function buzzLine(kind = 'buzz', o = {}) { return fill(pick(L[kind] || L.buzz), o); }
/** 마을에서 매 프레임 (game.js): 내 좌판 셈 (20초마다), 장터 소식 한 줄 (1~2분마다, 장터 마당에 있을 때). */
export function marketTick(dt, inHub) {
  if (!A) return;
  NEWS.t += dt;
  if ((NEWS.simT = (NEWS.simT || 0) + dt) >= 20) { NEWS.simT = 0; try { sim(now(), true); } catch (e) { /* 다음에 */ } }
  if (BUZZ.cool > 0) BUZZ.cool -= dt;
  try { const m = st(); if (m.rareNew) { const r = m.rareNew; m.rareNew = null; if (buzz(r.level, r.item, r.seller, r.kind || 'buzz')) NEWS.t = 0; } } catch (e) { /* 조용 */ }
  if (BUZZ.q.length) {
    BUZZ.t += dt;
    while (BUZZ.q.length && BUZZ.q[0].at <= BUZZ.t) { const x = BUZZ.q.shift(); A.say(x.s, x.k); }
    if (!BUZZ.q.length) BUZZ.t = 0;
  }
  // 구경꾼 장면: 자리가 안 나면 몇 초 더 찾아본다
  if (BUZZ.crowd && inHub && A.crowd) { let ok = false; try { ok = A.crowd(BUZZ.crowd); } catch (e) { ok = true; } BUZZ.crowdT = (BUZZ.crowdT || 0) + dt; if (ok || BUZZ.crowdT > 12) { BUZZ.crowd = null; BUZZ.crowdT = 0; } }
  if (!inHub) return;
  if (NEWS.q.length && NEWS.t > 3) { const s2 = `[장터] ${NEWS.q.shift()}`; A.say(s2, 'shout'); NEWS.t = 0; return; }
  if (NEWS.t < NEWS.next) return;
  NEWS.t = 0; NEWS.next = rand(60, 130);
  try {
    const m = st();
    aiRefresh(m);
    const r = Math.random();
    if (r < 0.55 && m.ai.length) {
      const l = pick(m.ai), k = Math.min(l.n, 1 + Math.floor(Math.random() * 3)), b = buyer(l.it);
      stallSold(m, l, k, b);
      const s2 = `[장터] ${bl(b)}님이 ${itName(l.it)} ${k}개를 ${A.won(l.p * k)}에 샀습니다.`;
      A.say(s2, 'shout');
    } else if (r < 0.75) {
      const ids = tradeMats();
      if (!ids.length) return;
      const id = pick(ids), v = idx(id);
      if (Math.abs(v - 1) > 0.1) A.say(`[장터] 요즘 ${A.MATS[id].name} 값이 ${v > 1 ? '오르' : '내리'}고 있습니다. (시세 ${A.won(fair({ t: 'mat', id }))})`, 'shout');
    } else if (r < 0.88 && m.auc && m.auc.state === 'wait') A.say(`[장터] 경매가 열렸습니다! 이번 물건: ${itName(m.auc.it)}${m.auc.n > 1 ? ` ${m.auc.n}개` : ''}`, 'shout');
    else if (m.ped) A.say(`[장터] 떠돌이 ${josa(m.ped.who, '이')} 장에 물건을 풀었습니다.`, 'shout');
  } catch (e) { /* 소식 없음 */ }
}
/** 마을에 들어올 때 (game.js enterTown): 자리를 비운 동안의 내 좌판. */
export function marketArrive() { try { const m = st(); sim(now(), false); aiRefresh(m); } catch (e) { /* 다음에 */ } }

// ---------------------------------------------------------------- 창
const W = { tab: 'ai', el: null, raf: 0, hag: null, pick: null, msg: '' };
const TABS = [['ai', '좌판'], ['mine', '내 좌판'], ['quick', '바로 팔기'], ['auc', '경매'], ['ped', '떠돌이'], ['req', '의뢰']];
function el() {
  if (W.el) return W.el;
  const d = document.createElement('div');
  d.id = 'market';
  d.hidden = true;
  d.innerHTML = `<div id="mk-box"><div class="caption"><span id="mk-title">장터</span><small id="mk-gold"></small><span id="mk-rep"></span><button id="mk-close" class="btn">닫기</button></div>
    <div id="mk-tabs"></div><div id="mk-msg"></div><div id="mk-body"></div><div id="mk-hag" hidden></div></div>`;
  document.body.append(d);
  d.querySelector('#mk-close').onclick = () => closeMarket();
  d.addEventListener('click', e => { if (e.target === d) closeMarket(); });
  W.el = d;
  return d;
}
export function marketOpen() { return !!(W.el && !W.el.hidden); }
export function openMarket(tab) {
  if (!A) return;
  const m = st();
  sim(now(), false);
  aiRefresh(m); pedRefresh(m); aucRefresh(m); reqRefresh(m);
  const d = el();
  if (tab) W.tab = tab;
  W.pick = null; W.msg = '';
  d.hidden = false;
  render();
  loop();
}
export function closeMarket() {
  if (!W.el) return;
  if (W.hag) { W.hag = null; W.el.querySelector('#mk-hag').hidden = true; }
  const a = st().auc;
  if (a && a.state === 'live') aucFinish(a, true);
  W.el.hidden = true;
  cancelAnimationFrame(W.raf);
  save();
  A.closed && A.closed();
}
function loop() {
  cancelAnimationFrame(W.raf);
  let last = 0;
  const f = t => {
    if (!W.el || W.el.hidden) return;
    W.raf = requestAnimationFrame(f);
    if (W.hag) hagFrame(t);
    if (t - last < 250) return;
    last = t;
    liveBuy(t);
    const a = st().auc;
    if (a && a.state === 'live') {
      let ch = aucAi(a, now());
      if (now() >= a.end) { aucFinish(a); ch = true; }
      if (W.tab === 'auc') { if (ch) render(); else aucClock(a); }
    }
  };
  W.raf = requestAnimationFrame(f);
}
/** 창을 연 동안에도 AI 손님이 좌판에서 사 간다 (싼 물건일수록 먼저): 6~14초에 한 번쯤, 한 줄 알림. */
function liveBuy(t) {
  if (!W.nextBuy) W.nextBuy = t + rand(6000, 14000);
  if (t < W.nextBuy) return;
  W.nextBuy = t + rand(6000, 14000);
  const m = st();
  if (!m.ai.length || W.hag) return;
  const w = m.ai.map(l => (l.rare ? 0.6 : buyerRate(l.p / Math.max(1, fair(l.it)))));
  let r = Math.random() * w.reduce((a, b) => a + b, 0), l = m.ai[0];
  for (let i = 0; i < m.ai.length; i++) if ((r -= w[i]) < 0) { l = m.ai[i]; break; }
  if (Math.random() > 0.55 && !l.rare) return;
  const k = Math.min(l.n, 1 + Math.floor(Math.random() * 2)), b = buyer(l.it);
  stallSold(m, l, k, b);
  if (l.it.t === 'mat') bump(l.it.id, MK.buyBump * k * 0.5);
  msg(`${bl(b)}님이 ${josa(itName(l.it) + (k > 1 ? ` ${k}개` : ''), '을')} 사 갔소!${l.n <= 0 ? ' (매진)' : ''}`);
  if (l.rare) A.say(`${b.n}: ${fill(pick(L.got), { item: itName(l.it) })}`, '');
  if (W.tab === 'ai') render();
}
function msg(s) { W.msg = s || ''; const e = W.el && W.el.querySelector('#mk-msg'); if (e) { e.textContent = W.msg; e.hidden = !W.msg; } }
function render() {
  const d = el(), m = st(), lv = repLv(m);
  d.querySelector('#mk-title').textContent = A.townName ? `${A.townName()} 장터` : '장터';
  d.querySelector('#mk-gold').textContent = `소지금 ${A.won(A.progress().gold || 0)}`;
  const nx = MK.rep[lv + 1];
  d.querySelector('#mk-rep').innerHTML = `명성 <b>${MK.repName[lv]}</b> ${nx ? `${m.rep}/${nx}` : m.rep}`;
  const tabs = d.querySelector('#mk-tabs');
  tabs.innerHTML = '';
  for (const [id, name] of TABS) {
    const b = document.createElement('button');
    b.className = 'btn' + (W.tab === id ? ' on' : '');
    let badge = '';
    if (id === 'mine' && m.purse) badge = ' ●';
    if (id === 'auc' && m.auc && (m.auc.state === 'wait' || m.auc.state === 'live')) badge = ' ●';
    if (id === 'req' && m.req && m.req.list.some(r => !r.done && (r.k === 'deliver' ? reqHave(r) >= r.n : reqHave(r) >= (r.need || 1)))) badge = ' ●';
    b.textContent = name + badge;
    b.onclick = () => { W.tab = id; W.pick = null; msg(''); render(); A.audio('click'); };
    tabs.append(b);
  }
  msg(W.msg);
  const body = d.querySelector('#mk-body');
  body.innerHTML = '';
  ({ ai: tabAi, mine: tabMine, quick: tabQuick, auc: tabAuc, ped: tabPed, req: tabReq })[W.tab](body, m);
}
function row(body, it, title, sub, btns = [], cls = '') {
  const r = document.createElement('div');
  r.className = 'mk-row' + (cls ? ' ' + cls : '');
  const ic = it ? itIcon(it) : '';
  r.innerHTML = `${ic ? `<img class="mk-pic" loading="lazy" src="${ic}" alt="">` : it ? '<span class="mk-pic"></span>' : ''}<div class="mk-txt"><b>${title}</b><span>${sub}</span></div>`;
  const bx = document.createElement('div');
  bx.className = 'mk-btns';
  for (const [label, fn, off, hot] of btns) {
    const b = document.createElement('button');
    b.className = 'btn' + (hot ? ' hot' : '');
    b.textContent = label;
    b.disabled = !!off;
    b.onclick = e => { e.stopPropagation(); fn(); };
    bx.append(b);
  }
  r.append(bx);
  body.append(r);
  return r;
}
function head(body, text) { const h = document.createElement('div'); h.className = 'mk-head'; h.innerHTML = text; body.append(h); }
function trend(it) {
  const v = it.t === 'mat' ? idx(it.id) : it.t === 'copy' ? idx('g') : 1;
  return v > 1.08 ? '<em class="up">▲</em>' : v < 0.92 ? '<em class="dn">▼</em>' : '';
}
function vsFair(p, f) { const r = p / Math.max(1, f); return r <= 0.9 ? '<em class="dn">싸다</em>' : r >= 1.2 ? '<em class="up">비싸다</em>' : ''; }

function tabAi(body, m) {
  aiRefresh(m);
  const g = A.progress().gold || 0;
  const left = Math.ceil(((m.aiAt + 1) * MK.refreshH * HOUR - now()) / 60e3);
  head(body, `AI 장꾼들의 좌판 <small>새 물건까지 ${hm(left)}</small>`);
  if (!m.ai.length) { head(body, tradeMats().length ? '좌판이 다 팔렸소. 다음 장을 기다리시오.' : '장이 아직 한산하오. 사냥터를 정복하면 그 땅의 재료가 장에 들어오오.'); newsList(body, m); return; }
  for (const l of m.ai) {
    const f = fair(l.it), mine = have(l.it);
    row(body, l.it, `${l.rare ? '<em class="up">귀한 물건</em> ' : ''}${itName(l.it)}${itGrade(l.it)} <small>×${l.n}</small>`,
      `${esc(l.who)}의 좌판, 한 개 <b class="pr">${A.won(l.p)}</b> ${vsFair(l.p, f)}<br>시세 ${A.won(f)}${trend(l.it)}, ${l.it.t === 'cos' ? (A.cosOwned(l.it.id) ? '이미 가짐' : '아직 없음') : `가진 것 ${l.it.t === 'copy' ? A.copiesHave(l.it.cls, l.it.key) : mine}`}`,
      [[l.hag ? (l.hag === 2 ? '흥정 끝' : '깎음') : '흥정', () => hagOpen(l, 'ai'), !!l.hag],
        ['1개', () => { if (buyAi(l, 1)) { msg(`${itName(l.it)} 1개를 ${A.won(l.p)}에 샀소.`); render(); } }, g < l.p, true],
        ...(l.n > 1 ? [[`${l.n}개`, () => { const n = l.n, c = l.p * n; if (buyAi(l, n)) { msg(`${itName(l.it)} ${n}개를 ${A.won(c)}에 샀소.`); render(); } }, g < l.p * l.n]] : [])], l.rare ? 'rare' : '');
  }
  newsList(body, m);
}
function newsList(body, m) {
  if (!(m.news && m.news.length)) return;
  head(body, '요즘 장터에서 오간 물건');
  const d = document.createElement('div');
  d.className = 'mk-log';
  d.innerHTML = m.news.slice(0, 8).map(e => `<div><small>${ago(e.t)}</small> ${esc(e.s)}</div>`).join('');
  body.append(d);
}
function sellables() {
  const out = [];
  const mats = A.progress().mats || {};
  for (const id of Object.keys(A.MAT_PRICE)) if (A.MATS[id] && (mats[id] || 0) > 0) out.push({ t: 'mat', id });
  for (const s of A.spare(A.cls().id)) out.push({ t: 'copy', cls: A.cls().id, key: s.key });
  return out;
}
function tabMine(body, m) {
  const lv = repLv(m);
  head(body, `내 좌판 ${m.mine.length}/${MK.slots[lv]} <small>자릿세 ${Math.round(MK.fee * 100)}%, 팔리면 세금 ${Math.round(MK.tax[lv] * 100)}%, 오늘 판 돈 ${A.won(m.ds)}/${A.won(sellCap())}</small>`);
  row(body, null, `수금 <b class="pr">${A.won(m.purse || 0)}</b>`, '팔린 값은 여기 모이오.', [['수금', () => { const v = collect(); msg(v ? `${A.won(v)}을 받았소.` : ''); render(); }, !m.purse, true]], 'purse');
  for (const l of m.mine) {
    const f = fair(l.it), r = l.p / Math.max(1, f), rate = buyerRate(r);
    row(body, l.it, `${itName(l.it)} <small>×${l.n}${l.sold ? `, ${l.sold}개 팔림` : ''}</small>`,
      `한 개 <b class="pr">${A.won(l.p)}</b> (시세 ${A.won(f)}${trend(l.it)}) ${rate >= 1.2 ? '손님이 자주 오오' : rate >= 0.4 ? '손님이 가끔 오오' : rate > 0 ? '손님이 드물게 오오' : '이 값엔 아무도 안 사오'}`,
      [['내리기', () => { unlist(l); msg(`${josa(itName(l.it), '을')} 거두었소.`); render(); }]]);
  }
  if (W.pick) return composer(body, m, W.pick);
  if (m.mine.length >= MK.slots[lv]) { head(body, '좌판 자리가 다 찼소. 장터 명성이 오르면 자리가 늘어나오.'); }
  else {
    head(body, '올릴 물건');
    const list = sellables();
    if (!list.length) head(body, '올릴 재료나 남는 사본이 없소.');
    for (const it of list) row(body, it, `${itName(it)} <small>${have(it)}개</small>`, `시세 ${A.won(fair(it))}${trend(it)}`, [['올리기', () => { W.pick = it; render(); }]]);
  }
  if (m.log.length) { head(body, '장부'); for (const e of m.log.slice(0, 8)) head(body, `<small>${ago(e.t)} ${esc(e.s)}</small>`); }
}
/** 남은 분을 「1시간 5분」, 「40분」으로. */
const hm = mi => `${mi >= 60 ? `${Math.floor(mi / 60)}시간 ` : ''}${mi % 60}분`;
function ago(t) { const mi = Math.max(0, Math.round((now() - t) / 60e3)); return mi < 1 ? '방금' : mi < 60 ? `${mi}분 전` : mi < 1440 ? `${Math.floor(mi / 60)}시간 전` : `${Math.floor(mi / 1440)}일 전`; }
function composer(body, m, it) {
  const h = have(it), f = fair(it);
  W.cq = Math.min(W.cq || 5, h, MK.maxList) || 1;
  W.ck = W.ck || 1;
  const box = document.createElement('div');
  box.className = 'mk-comp';
  const draw = () => {
    const n = Math.min(W.cq, h, MK.maxList), p = r10(f * W.ck), fee = Math.max(10, Math.round(p * n * MK.fee)), rate = buyerRate(W.ck);
    box.innerHTML = `<div class="mk-comp-h"><b>${itName(it)}</b> 가진 것 ${h}, 시세 ${A.won(f)}</div>
      <div class="mk-comp-r"><span>수량</span>${[1, 5, 10, MK.maxList].filter((v, i, a) => v <= Math.max(1, Math.min(h, MK.maxList)) || i === 0).map(v => `<button class="btn${n === Math.min(v, h) ? ' on' : ''}" data-q="${v}">${v === MK.maxList ? '최대' : v}</button>`).join('')}</div>
      <div class="mk-comp-r"><span>값</span>${MK.presets.map(([k, nm]) => `<button class="btn${W.ck === k ? ' on' : ''}" data-k="${k}">${nm} ${A.won(r10(f * k))}</button>`).join('')}</div>
      <div class="mk-comp-r"><small>${n}개, 한 개 ${A.won(p)}, 자릿세 ${A.won(fee)}. ${rate >= 1.2 ? '금방 팔리겠소.' : rate >= 0.4 ? '반나절이면 팔리겠소.' : '오래 걸리겠소.'}</small></div>
      <div class="mk-comp-r"><button class="btn hot" data-go="1">좌판에 올리기</button><button class="btn" data-x="1">그만</button></div>`;
    box.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { W.cq = +b.dataset.q; draw(); }; });
    box.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { W.ck = +b.dataset.k; draw(); }; });
    box.querySelector('[data-go]').onclick = () => { const e = listMine(it, Math.min(W.cq, h), W.ck); W.pick = null; msg(e || `${josa(itName(it), '을')} 좌판에 올렸소. 손님을 기다리시오.`); render(); };
    box.querySelector('[data-x]').onclick = () => { W.pick = null; render(); };
  };
  draw();
  body.append(box);
  box.scrollIntoView && box.scrollIntoView({ block: 'nearest' });
}
function tabQuick(body, m) {
  dayRoll(m);
  const cap = quickCap();
  head(body, `거간꾼이 바로 사 가오 (시세의 ${Math.round(MK.quick * 100)}%) <small>오늘 ${A.won(m.dq)}/${A.won(cap)}</small>`);
  const list = sellables();
  if (!list.length) { head(body, '팔 재료나 남는 사본이 없소.'); return; }
  for (const it of list) {
    const h = have(it), u = quickPrice(it), room = Math.max(0, Math.floor((cap - m.dq) / u));
    const sell = n => { const g = quickSell(it, n); msg(g ? `${josa(itName(it), '을')} 팔아 ${A.won(g)}을 받았소.` : '오늘은 거간꾼 돈이 바닥났소. 내일 오시오.'); render(); };
    row(body, it, `${itName(it)} <small>${h}개</small>`, `한 개 <b class="pr">${A.won(u)}</b> (시세 ${A.won(fair(it))}${trend(it)})${it.t === 'copy' ? ', 남는 사본' : ''}`,
      [['1개', () => sell(1), !room], ...(h > 1 ? [[`${Math.min(10, h)}개`, () => sell(10), !room]] : []), ...(h > 10 ? [[`모두`, () => sell(h), !room]] : [])]);
  }
}
function tabAuc(body, m) {
  aucRefresh(m);
  const a = m.auc;
  const left = Math.ceil(((a.slot + 1) * MK.aucH * HOUR - now()) / 60e3);
  head(body, `경매장 <small>다음 물건까지 ${hm(left)}</small>`);
  if (a.state === 'none') { head(body, '이번엔 내놓을 물건이 없소.'); return; }
  const f = a.fair;
  const r = row(body, a.it, `${itName(a.it)}${itGrade(a.it)}${a.n > 1 ? ` <small>×${a.n}</small>` : ''}`,
    `시세 ${A.won(f)}, 시작가 ${A.won(a.start)}<br>${a.state === 'wait' ? `손님 ${a.bidders.length}명이 기다리오.` : a.state === 'live' ? `지금 <b class="pr">${a.top ? A.won(a.top.v) : A.won(a.start)}</b> ${a.top ? esc(a.top.who) : ''}` : a.top ? `${esc(a.top.who)}님 낙찰 ${A.won(a.top.v)}` : '유찰'}`,
    a.state === 'wait' ? [['경매 시작', () => { aucStart(); render(); }, false, true]]
      : a.state === 'live' ? [['+5%', () => { const e = aucBid(0.05); msg(e || ''); render(); }, (A.progress().gold || 0) < aucNext(a), true], ['+10%', () => { const e = aucBid(0.1); msg(e || ''); render(); }, (A.progress().gold || 0) < r10(aucNext(a) * 1.05)]] : [], 'auc');
  if (a.state === 'live') { const c = document.createElement('div'); c.className = 'mk-clock'; c.id = 'mk-clock'; r.querySelector('.mk-txt').append(c); aucClock(a); }
  if (a.it.t === 'cos' && A.cosOwned(a.it.id) && !a.won) head(body, '<small>이미 가진 코디요. 구경만 할 수 있소.</small>');
  const log = document.createElement('div');
  log.className = 'mk-log';
  log.innerHTML = a.bids.slice(-14).reverse().map(b => `<div${b.me ? ' class="me"' : ''}><small>${b.t}초</small> <b>${esc(b.who)}</b> ${esc(b.s)}</div>`).join('') || '<div>경매를 시작하면 손님들이 값을 부르오. 구경만 해도 좋소.</div>';
  body.append(log);
}
function aucClock(a) {
  const c = W.el && W.el.querySelector('#mk-clock');
  if (!c) return;
  const s = Math.max(0, Math.ceil((a.end - now()) / 1000));
  c.textContent = `남은 시간 ${s}초${a.top && a.top.me ? ', 내가 맨 위' : ''}`;
  c.classList.toggle('hurry', s <= 8);
}
function tabPed(body, m) {
  pedRefresh(m);
  const p = m.ped, left = Math.ceil(((p.slot + 1) * MK.peddlerH * HOUR - now()) / 60e3);
  head(body, `<b>${esc(p.who)}</b>: ${esc(p.line)} <small>떠나기까지 ${hm(left)}</small>`);
  const g = A.progress().gold || 0;
  if (!p.items.length) head(body, '오늘은 짐이 비었소.');
  for (const l of p.items) {
    const f = fair(l.it), owned = l.it.t === 'cos' && A.cosOwned(l.it.id);
    row(body, l.it, `${itName(l.it)}${itGrade(l.it)} <small>${l.n > 0 ? `${l.n}개 남음` : '다 팔림'}</small>`,
      l.it.t === 'bag' ? `한 개 <b class="pr">${A.won(l.p)}</b>, 무엇이 들었는지는 열어 봐야 아오` : `한 개 <b class="pr">${A.won(l.p)}</b> ${vsFair(l.p, f)} (시세 ${A.won(f)})${owned ? ', 이미 가짐' : ''}`,
      [[l.hag ? (l.hag === 2 ? '흥정 끝' : '깎음') : '흥정', () => hagOpen(l, 'ped'), !!l.hag || l.n <= 0], ['사기', () => { if (buyPed(l)) { msg(`${josa(itName(l.it), '을')} 샀소.`); render(); } }, l.n <= 0 || g < l.p || owned, true]]);
  }
}
function tabReq(body, m) {
  reqRefresh(m);
  head(body, '오늘의 장터 의뢰 <small>자정에 바뀌오</small>');
  for (const r of m.req.list) {
    const h = reqHave(r), need = r.k === 'deliver' ? r.n : r.need || 1, ok = h >= need;
    const it = r.k === 'deliver' ? { t: 'mat', id: r.id } : null;
    row(body, it, r.k === 'deliver' ? `${esc(r.who)}: ${A.MATS[r.id].name} ${r.n}개를 구하오` : r.text,
      `보상 ${A.won(r.gold)}, 명성 +${r.rep}${r.done ? '' : `, ${r.k === 'deliver' ? `가진 것 ${h}` : `${Math.min(h, need)}/${need}`}`}`,
      [[r.done ? '완료' : r.k === 'deliver' ? '건네기' : '보상 받기', () => { if (reqDone(r)) { msg('의뢰를 마쳤소.'); render(); } }, r.done || !ok, ok && !r.done]], r.done ? 'done' : '');
  }
  const lv = repLv(m);
  head(body, `장터 명성 「${MK.repName[lv]}」: 좌판 ${MK.slots[lv]}자리, 세금 ${Math.round(MK.tax[lv] * 100)}%${MK.pedOff[lv] ? `, 떠돌이 에누리 ${Math.round(MK.pedOff[lv] * 100)}%` : ''}${MK.hagZone[lv] ? ', 흥정이 쉬워짐' : ''}`);
  const st2 = m.stat;
  head(body, `<small>지금까지 산 값 ${A.won((st2.buy || 0) + (st2.ped || 0) + (st2.auc || 0))}, 판 값 ${A.won((st2.sell || 0) + (st2.quick || 0))}, 의뢰 ${A.won(st2.req || 0)}</small>`);
}

// ---------------------------------------------------------------- 흥정 (바늘 멈추기)
function hagOpen(l, from) {
  if (l.hag) return;
  const lv = repLv();
  const w = 0.16 + MK.hagZone[lv], c = rand(0.2 + w / 2, 0.8 - w / 2);
  W.hag = { l, from, x: 0, dir: 1, t: 0, zone: [c - w / 2, c + w / 2], speed: rand(1.1, 1.5), done: false, last: 0 };
  const box = W.el.querySelector('#mk-hag');
  box.hidden = false;
  box.innerHTML = `<div class="hg-who">${esc(l.who || (st().ped && st().ped.who) || '장꾼')}: ${esc(pick(L.hagStart))}</div>
    <div class="hg-item">${itName(l.it)}, 한 개 ${A.won(l.p)}</div>
    <div class="hg-bar"><div class="hg-zone"></div><div class="hg-core"></div><div class="hg-pin"></div></div>
    <div class="hg-row"><button class="btn hot" id="hg-go">흥정!</button><button class="btn" id="hg-x">그만</button></div><div class="hg-say"></div>`;
  const z = W.hag.zone, cw = (z[1] - z[0]) / 3;
  Object.assign(box.querySelector('.hg-zone').style, { left: z[0] * 100 + '%', width: (z[1] - z[0]) * 100 + '%' });
  Object.assign(box.querySelector('.hg-core').style, { left: (z[0] + cw) * 100 + '%', width: cw * 100 + '%' });
  box.querySelector('#hg-go').onclick = () => hagStop();
  box.querySelector('#hg-x').onclick = () => { W.hag = null; box.hidden = true; };
  A.audio('click');
}
function hagFrame(t) {
  const h = W.hag;
  if (!h || h.done) return;
  const dt = h.last ? Math.min(0.05, (t - h.last) / 1000) : 0;
  h.last = t;
  h.x += h.dir * h.speed * dt;
  if (h.x >= 1) { h.x = 1; h.dir = -1; } else if (h.x <= 0) { h.x = 0; h.dir = 1; }
  const pin = W.el.querySelector('.hg-pin');
  if (pin) pin.style.left = h.x * 100 + '%';
}
function hagStop() {
  const h = W.hag;
  if (!h || h.done) return;
  h.done = true;
  const [a, b] = h.zone, cw = (b - a) / 3, x = h.x;
  const tier = x >= a + cw && x <= b - cw ? 3 : x >= a && x <= b ? 2 : x >= a - 0.08 && x <= b + 0.08 ? 1 : 0;
  const off = [-0.05, 0.03, 0.08, 0.15][tier];
  const l = h.l, was = l.p;
  l.p = r10(l.p * (1 - off));
  l.hag = tier ? 1 : 2;
  const m = st();
  if (tier >= 2) m.cnt.hag = (m.cnt.hag || 0) + 1;
  const box = W.el.querySelector('#mk-hag');
  box.querySelector('.hg-say').innerHTML = `<b>${esc(pick(L.hag[tier]))}</b><br>${A.won(was)} → <b class="${off > 0 ? 'dn' : 'up'}">${A.won(l.p)}</b> (${off > 0 ? '-' : '+'}${Math.round(Math.abs(off) * 100)}%)`;
  box.querySelector('#hg-go').hidden = true;
  box.querySelector('#hg-x').textContent = '닫기';
  box.querySelector('#hg-x').onclick = () => { W.hag = null; box.hidden = true; render(); };
  A.audio(tier >= 2 ? 'chest' : 'click');
  save();
}

// ---------------------------------------------------------------- 시험 (window.__mk)
export const marketTest = {
  st, sim, fair, tradeMats, repLv, buyAi, quickSell, listMine, unlist, collect, aucStart, aucBid, aucFinish, aucAi, buyPed, reqDone, hagOpen, hagStop,
  skip(h) { T0.off += h * HOUR; }, off: () => T0.off, now, refresh() { const m = st(); aiRefresh(m); pedRefresh(m); aucRefresh(m); reqRefresh(m); return m; },
  hag: () => W.hag, cry: marketCry, buzz, aiBuys, buzzQ: () => BUZZ, hawk: hawkScene, tab(t) { W.tab = t; render(); }, render,
};
