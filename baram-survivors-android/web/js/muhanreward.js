// 무한장 보상 넓히기 (2026-12-07, 사용자 "무한장 컨텐츠는 좋은데 보상이 코디뿐"): three things on top of the 무한장 (game.js 무한장,
// war.js MUHAN, muhanrank.js), kept here so game.js only calls in at a few places (mrwKo, mrwArrive, mrwTick, the windows):
//  1. 열쇠교환상의 갈래 셋: 코디 (명품의 코디, game.js openMhKey, and two 코디 상자 here), 성장 (재료, 사신 옥새 조각, 재련 인장),
//     소모품 (주막 상차림, 레이드주화, 전). Weekly limits on each row (a week from local Monday 00:00).
//  2. 무한장 칭호 (titles.js TITLE_FX, filled in from here): the 명예 등급 titles get a small effect, and new ones for the weekly
//     rank and for milestones (처치, 복수, 연승, 의뢰).
//  3. 오늘의 의뢰: three a local day from a pool, counted from the fight room's own events (war.js muhanFall → game.js muhanKo
//     → mrwKo; the 관전 없이 버티기 from mrwTick, once a second), paid in keys at once. A tab in 무천's window, a short line in the
//     lobby (over 「명예 등급」) and in the fight room (beside 관전으로, 로비로).
//
// ---- 열쇠 수입과 값 (the math the prices follow)
// 열쇠 수입 (game.js MH_KEY, muhanrank.js MR.weekKeys, the bots of scratchpad rk/kd*.txt, speed 2 = 300 game s each):
//  - 처치마다 1개, 한 목숨에 3연승마다 1개 더. 전투력이 맞는 영웅(6천~2만)은 5분에 19~25 처치 = 분당 4~5 처치, 연승 몫까지 분당
//    약 5개 = 시간당 약 300개 (봇: 쉬지 않고 가장 가까운 상대만). 손으로는 그 절반쯤(먼젓번 기록: 명품의 한 부위 60~110개가 30~60분)
//    = 시간당 약 120개. 갓 시작한 영웅(전투력 1500)은 5분에 5 처치 = 시간당 약 60개. 장비가 넘치는 영웅(5만~11만)은 분당 17 처치까지
//    (명예는 +1씩이라 오래 하지 않지만, 아래 주간 한도가 그 몫을 막는다).
//  - 처음 오른 명예 등급: 10 × 등급 차례, 모두 합쳐 한 번 280개. 주간 순위: 5~50개 (한 주에).
//  - 오늘의 의뢰(아래): 하루 세 개, 18~24개 = 하루 한 시간 싸우면 시간당 약 20개 더.
//  => 보통 시간당 120~300개 (분당 2~5개).
// 사냥과 레이드의 몫 (docs/9cha_rules.md 2. 최고급 장비 파밍): 깊은 사냥터 한 판(2~4분, 정복한 곳 ×3 속도면 1분 안팎)에 겁화의 파편
//  15~34, 은나무 파편 15~40, 조각 2~5, 조화의 정수 2~7, 6~13만 전. 레이드 한 판(약 4~5분)에 레이드주화 10 × 레벨(150~200) = 분당
//  약 40주화와 재료, 전. 통합 대항전 1위 S 한 판(약 5분)에 옥새 조각 약 17개.
// 값의 기준: 열쇠 1개 = 레이드 상점 값(SHOP_PRICE_K 3배)으로 약 레이드주화 4개어치 (레이드 상점 값 ÷ 4, 올림). 분당 2~5개면 분당
//  8~20주화어치로, 레이드의 분당 40주화(재료와 전은 따로)보다, 사냥 한 판의 재료(분당 겁화 8, 정수 1.5 남짓)보다 적다. 예:
//  겁화 5개 6열쇠 (사냥 1분에 약 8개, 열쇠로는 1분에 2~4개), 정수 3개 15열쇠 (사냥 분당 약 1.5개, 열쇠로 0.4~1개), 여의주 45열쇠
//  (레이드 상점 180주화 = 레이드 4.5분, 열쇠로 9~22분), 은나무 가지 190열쇠 (750주화 = 레이드 19분, 열쇠로 38~95분), 옥새 조각
//  2개 16열쇠 (대항전 분당 2~3조각, 열쇠로 0.25~0.6조각), 재련 인장 60열쇠 (옥새 조각 25 = 대항전 약 8~12분, 열쇠로 12~30분).
//  소모품: 전 꾸러미 = 주막 상차림 값 두 배(사냥 한 판 전의 절반쯤, 약 1.5~2분 사냥) 10열쇠 (2~5분), 레이드주화 20개 6열쇠 (레이드
//  0.5분, 열쇠로 1.2~3분), 상차림 12열쇠 (주막에서 사냥 1분어치 전).
// 주간 한도 (WEEK below): 성장 갈래를 모두 사도 한 주에 약 670열쇠로 겁화 40, 은나무 파편 40, 비늘 20, 고문서 5, 조각 8, 정수 12,
//  여의주 1, 가지 1, 옥새 조각 8, 인장 1: 깊은 사냥터 두세 판과 레이드 한 판의 몫. 사냥이 늘 주된 길이고 무한장은 곁들이는 몫.
//
// ---- 무한장 칭호 (효과는 titles.js의 다른 칭호와 같은 결: 1~3%)
// 명예 등급 칭호(이미 있던 일곱, 효과가 없던 것)와 새 칭호. 주간 순위 칭호는 그 주의 보상을 받을 때(싸운 주의 최종 순위로) 얻고,
// 한 번 얻으면 계속 가진다 (주마다 빼앗으면 단 칭호가 말없이 바뀌어 헷갈리고, 1위는 한 번이라도 오르기 어렵다).

import { TITLE_FX, titleFxText, titleHtml, HONE, titleHoneOf, titleHoneable } from './titles.js';
import { dayKey, weekKey as weekKeyOf, josa, particle } from './util.js';
import { MR_STYLES, mulberry } from './muhanrank.js';
import { dropCostume, randomCostume } from './costume.js';
import { DM_SINGAP, DM_SINGAP_PRICE } from './myeongpum.js';

let A = null;

// ------------------------------------------------ 칭호
const TIER_FX = {
  '도전자': { gold: 0.01 }, '결투자': { exp: 0.01 }, '승부사': { gold: 0.02 }, '결투에 굶주린': { exp: 0.02 },
  '명예로운 승부사': { drop: 0.02 }, '전투의 악귀': { dmg: 0.02 }, '무한장의 패자': { dmg: 0.02, exp: 0.02 },
};
// (2026-12-14: these replaced the 무한장 +2~8% the title window and the docs give (사용자 2026-12-09 칭호조정): now added to it)
for (const [t, fx] of Object.entries(TIER_FX)) if (TITLE_FX[t]) TITLE_FX[t].fx = { ...TITLE_FX[t].fx, ...fx };
/** The new titles: look, from, fx, and when it is had (r: progress.muhan, w: its rw, B: the board). */
export const MH_TITLES = [
  { t: '무한장 1위', look: 'tiger', from: '무한장 주간 명예 순위 1위', fx: { dmg: 0.03, gold: 0.02 }, rank: 1 },
  { t: '명예 3위권', look: 'blood', from: '무한장 주간 명예 순위 3위 안', fx: { dmg: 0.02, gold: 0.01 }, rank: 3 },
  { t: '주간 10위권', look: 'gold', from: '무한장 주간 명예 순위 10위 안', fx: { gold: 0.02, exp: 0.01 }, rank: 10 },
  { t: '주간 30위권', look: 'silver', from: '무한장 주간 명예 순위 30위 안', fx: { exp: 0.02 }, rank: 30 },
  { t: '백인참수', look: 'ink', from: '무한장 처치 100', fx: { huntDmg: 0.02 }, need: 100, have: r => r.ko || 0, what: '처치' },
  { t: '오백의 칼날', look: 'flame', from: '무한장 처치 500', fx: { dmg: 0.01, huntDmg: 0.02 }, need: 500, have: r => r.ko || 0, what: '처치' },
  { t: '천인참수', look: 'blood', from: '무한장 처치 1000', fx: { dmg: 0.03 }, need: 1000, have: r => r.ko || 0, what: '처치' },
  { t: '은원을 갚는 자', look: 'rose', from: '무한장 복수 성공 5번', fx: { drop: 0.02 }, need: 5, have: (r, w) => w.rev || 0, what: '복수 성공' },
  { t: '복수귀', look: 'violet', from: '무한장 복수 성공 20번', fx: { bossDmg: 0.02, drop: 0.01 }, need: 20, have: (r, w) => w.rev || 0, what: '복수 성공' },
  { t: '십연승', look: 'frost', from: '무한장 최고 연승 10', fx: { gold: 0.03 }, need: 10, have: r => r.best || 0, what: '최고 연승' },
  { t: '불패의 기세', look: 'flame', from: '무한장 최고 연승 20', fx: { dmg: 0.02, gold: 0.02 }, need: 20, have: r => r.best || 0, what: '최고 연승' },
  { t: '무한장 해결사', look: 'jade', from: '무한장 오늘의 의뢰 30번', fx: { gold: 0.02 }, need: 30, have: (r, w) => w.qDone || 0, what: '의뢰' },
];
for (const d of MH_TITLES) if (!TITLE_FX[d.t]) TITLE_FX[d.t] = { look: d.look, from: d.from, fx: d.fx };

// ------------------------------------------------ the record (progress.muhan.rw), robust to an old or broken save
const now = () => new Date(Date.now() + (+window.__mrwShift || 0)); // (test: the clock moved on)
const today = () => dayKey(now());
const weekKey = () => weekKeyOf(now());
function rw() {
  const r = A.rec();
  const w = r.rw && typeof r.rw === 'object' ? r.rw : (r.rw = {});
  for (const k of ['qDone', 'rev']) if (!(w[k] >= 0)) w[k] = 0;
  if (!Array.isArray(w.q)) { w.q = []; w.day = ''; }
  if (!w.buy || typeof w.buy !== 'object') w.buy = {};
  if (w.wk !== weekKey()) { w.wk = weekKey(); w.buy = {}; }
  if (w.day !== today()) newDay(w);
  return w;
}

// ------------------------------------------------ 오늘의 의뢰
const QK = {
  ko: { n: 15, keys: 6, text: q => `상대 ${q.n}명 처치`, short: () => '처치' },
  ranker: { n: 2, keys: 8, text: q => `명예 순위 30위 안의 랭커 ${q.n}명 처치`, short: () => '랭커 처치' },
  revenge: { n: 1, keys: 8, text: q => `복수 성공 ${q.n}번 (나를 쓰러뜨린 상대를 처치)`, short: () => '복수' },
  streak: { n: 5, keys: 8, text: q => `한 목숨에 ${q.n}연승`, short: () => '연승' },
  ambush: { n: 2, keys: 6, text: q => `잠행형 상대 ${q.n}명 처치 (투명해지는 상대)`, short: () => '잠행형 처치' },
  style: { n: 3, keys: 6, text: q => `${styleName(q.a)} 상대 ${q.n}명 처치`, short: q => `${styleName(q.a)} 처치` },
  steal: { n: 4, keys: 6, text: q => `막타 ${q.n}번 (다른 수행자가 때리던 상대를 처치)`, short: () => '막타' },
  survive: { n: 3, keys: 8, text: q => `관전으로 물러나지 않고 한 목숨으로 ${q.n}분 버티기`, short: () => '버티기(분)' },
  cls: { n: 3, keys: 6, text: q => `${A.clsName(q.a)} 상대 ${q.n}명 처치`, short: q => `${A.clsName(q.a)} 처치` },
};
const styleName = s => (MR_STYLES[s] || { name: s }).name;
const QUEST_EASY = ['ko', 'steal', 'cls'], QUEST_HARD = ['ranker', 'revenge', 'streak', 'ambush', 'style', 'survive'];
/** Today's three, drawn from the day alone (so the same day gives the same three): one of the easy, two of the rest. */
function newDay(w) {
  const d = today(), seed = d.split('-').reduce((a, x) => a * 100 + +x, 0);
  const rng = mulberry(seed ^ 0x6d72);
  const pick = arr => arr.splice(Math.floor(rng() * arr.length), 1)[0];
  const ks = [pick(QUEST_EASY.slice()), ...(arr => [pick(arr), pick(arr)])(QUEST_HARD.slice())];
  // (a way of fighting and a class that are about: those many of the roster have, so a day's quest can be done)
  let B = null;
  try { B = A.board(); } catch (e) { B = null; }
  const count = f => { const n = {}; for (const e of (B && B.L) || []) if (e.a) n[f(e)] = (n[f(e)] || 0) + 1; return n; };
  const styles = Object.entries(count(e => e.y)).filter(([s, n]) => n >= 6 && s !== 'ambush' && MR_STYLES[s]).map(([s]) => s).sort();
  const clss = Object.entries(count(e => e.c)).filter(([, n]) => n >= 6).map(([c]) => c).sort();
  w.q = ks.map(k => {
    const q = { k, n: QK[k].n, got: 0, done: false, keys: QK[k].keys };
    if (k === 'style') q.a = styles.length ? styles[Math.floor(rng() * styles.length)] : 'brawl';
    if (k === 'cls') q.a = clss.length ? clss[Math.floor(rng() * clss.length)] : A.classes()[0].id;
    return q;
  });
  w.day = d;
  shown = '';
}
let shown = '';
function progressQ(q, v, set = false) {
  if (q.done) return;
  q.got = set ? Math.max(q.got, v) : q.got + v;
  if (q.got >= q.n) {
    q.got = q.n;
    q.done = true;
    const w = rw(), G = A.G(), run = G && G.war && G.war.muhan ? G.war.run : null;
    w.qDone++;
    A.keyAdd(q.keys, run);
    A.say(`[오늘의 의뢰] 「${QK[q.k].text(q)}」 완료! 무한장 열쇠 ${q.keys}개를 받았습니다. (가진 열쇠 ${A.rec().keys}개)`, 'loot');
    A.banner(`의뢰 완료: 무한장 열쇠 ${q.keys}개`);
    if (w.q.every(x => x.done)) A.say('[오늘의 의뢰] 오늘의 의뢰를 모두 마쳤습니다. 자정이 지나면 새 의뢰가 들어옵니다.', 'sys');
    A.audio() && A.audio().play('chest');
    titles(true);
    A.save();
  }
}
/** A foe downed by the hero (game.js muhanKo): f the body, e its roster entry (or null), rank its rank before, rev 복수 성공. */
export function mrwKo(f, run, e, rank, rev) {
  if (!A) return;
  try {
    const w = rw(), G = A.G(), W = G && G.war;
    const style = f.mhStyle || (e && e.y) || '', cls = (f.cls && f.cls.id) || (e && e.c) || '';
    // (막타: another fighter struck it too; war.js keeps who struck it in f.mhHitBy, the hitBy map is cleared before)
    const steal = !!(W && W.hero && (f.mhHitBy || []).some(o => o !== W.hero));
    if (rev) w.rev++;
    for (const q of w.q) {
      if (q.done) continue;
      if (q.k === 'ko') progressQ(q, 1);
      else if (q.k === 'ranker' && e && rank > 0 && rank <= 30) progressQ(q, 1);
      else if (q.k === 'revenge' && rev) progressQ(q, 1);
      else if (q.k === 'streak') progressQ(q, run.streak || 0, true);
      else if (q.k === 'ambush' && style === 'ambush') progressQ(q, 1);
      else if (q.k === 'style' && style === q.a) progressQ(q, 1);
      else if (q.k === 'steal' && steal) progressQ(q, 1);
      else if (q.k === 'cls' && cls === q.a) progressQ(q, 1);
    }
    titles(true);
    track();
  } catch (err) { console.warn('muhanreward ko', err); }
}
/** Once a second in the fight room (game.js mhSync, st: 'in' | 'watch' | 'dead' | ''): one life's time without watching. */
let tickT = -1, lifeG = null, lifeT = -1;
export function mrwTick(st) {
  if (!A || !st) { lifeT = -1; return; }
  const G = A.G();
  if (!G) return;
  if (G !== lifeG) { lifeG = G; lifeT = -1; tickT = -1; }
  if (st !== 'in') { lifeT = -1; return; }
  if (lifeT < 0) lifeT = G.t;
  if (G.t < tickT) return;
  tickT = G.t + 1;
  try {
    const w = rw(), q = w.q.find(x => x.k === 'survive' && !x.done);
    if (q) progressQ(q, Math.floor((G.t - lifeT) / 60), true);
    track();
  } catch (err) { console.warn('muhanreward tick', err); }
}
/** Into the lobby (game.js muhanArrive): a new day's quests, the weekly rank's titles, the lobby's line. */
export function mrwArrive() {
  if (!A) return;
  try { rw(); titles(true); track(); } catch (err) { console.warn('muhanreward arrive', err); }
}

// ------------------------------------------------ 칭호를 얻다
function titles(tell) {
  const r = A.rec(), w = rw(), p = A.progress(), t2 = p.titles2 = Array.isArray(p.titles2) ? p.titles2 : [];
  let B = null;
  try { B = r.board; } catch (e) { B = null; }
  const rew = B && B.rew && B.rew.keys > 0 ? B.rew.rank : 0; // (the week's reward taken: the hero fought that week)
  const got = [];
  for (const d of MH_TITLES) {
    if (t2.includes(d.t)) continue;
    const ok = d.rank ? rew > 0 && rew <= d.rank : d.have(r, w) >= d.need;
    if (ok) { t2.push(d.t); got.push(d.t); }
  }
  if (!got.length) return;
  // (several at once, as the 1위 with the 3위권 and the rest under it: one line, the best named in the banner)
  if (tell) {
    A.say(`칭호 ${got.map(t => `「${t}」`).join(', ')}${particle(got[got.length - 1], '을')} 얻었습니다. ${got.length === 1 ? `효과: ${titleFxText(got[0])}. ` : ''}칭호 창이나 관원에게서 답니다.`, 'sys');
    A.banner(`칭호: ${got[0]}`);
  }
  A.save();
}

// ------------------------------------------------ the line (lobby, fight room)
function trackText() {
  const w = rw(), left = w.q.filter(q => !q.done), n = w.q.length - left.length;
  if (!left.length) return { t: `오늘의 의뢰 ${n}/${w.q.length} 모두 완료`, done: true };
  const q = left[0];
  return { t: `의뢰 ${n}/${w.q.length}  ${QK[q.k].short(q)} ${q.got}/${q.n}`, done: false };
}
function track() {
  const el1 = document.getElementById('mrw-lobby'), el2 = document.getElementById('mrw-room');
  if (!el1 && !el2) return;
  const x = trackText(), s = x.t + x.done;
  if (s === shown) return;
  shown = s;
  for (const el of [el1, el2]) if (el) { el.textContent = x.t; el.classList.toggle('done', x.done); }
}

// ------------------------------------------------ 무천's window: 「오늘의 의뢰」
export function mrwQuestHtml() {
  const w = rw(), r = A.rec(), d = now(), mid = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d;
  const hh = Math.floor(mid / 3600e3), mm = Math.floor(mid % 3600e3 / 60e3);
  const rows = w.q.map(q => `<tr class="${q.done ? 'on' : ''}"><td>${QK[q.k].text(q)}</td><td>${q.got}/${q.n}</td><td>열쇠 ${q.keys}개</td><td>${q.done ? '완료' : '진행 중'}</td></tr>`).join('');
  const B = r.board, rew = B && B.rew && B.rew.keys > 0 ? B.rew.rank : 0, t2 = A.progress().titles2 || [];
  const tl = MH_TITLES.map(dd => {
    const has = t2.includes(dd.t), prog = dd.rank ? (rew ? `지난 보상 ${rew}위` : '아직 보상 전') : `${Math.min(dd.need, dd.have(r, w))}/${dd.need}`;
    return `<tr class="${has ? 'on' : ''}"><td>${titleHtml(dd.t, true)}</td><td>${dd.from.replace('무한장 ', '')}</td><td>${titleFxText(dd.t)}</td><td>${has ? '보유' : prog}</td></tr>`;
  }).join('');
  return `<div class="mh-tier"><span class="mh-badge">오늘의 의뢰</span><span>${w.q.filter(q => q.done).length}/${w.q.length} 완료, 새 의뢰까지 ${hh}시간 ${mm}분, 지금까지 마친 의뢰 <b>${w.qDone}</b>번</span></div>
    <table class="mh-tiers mrw-q"><tr><th>의뢰</th><th>진행</th><th>보상</th><th></th></tr>${rows}</table>
    <p class="mh-note">의뢰는 하루에 세 개, 자정에 바뀝니다. 중앙무한장의 싸움에서 저절로 세고, 마치면 바로 무한장 열쇠를 받습니다. 직업과 상관없이 셉니다.</p>
    <table class="mh-tiers mrw-t"><tr><th>무한장 칭호</th><th>얻는 법</th><th>효과</th><th>진행</th></tr>${tl}</table>
    <p class="mh-note">명예 등급의 칭호(도전자부터 무한장의 패자까지)도 작은 효과가 있습니다. 순위 칭호는 매주 순위 보상을 받을 때 그 순위로 얻고, 한 번 얻으면 계속 가집니다. 칭호는 한 번에 하나만 달고, 관원이나 칭호 창에서 고릅니다.</p>`;
}

// ------------------------------------------------ 열쇠교환상: 갈래와 물건
let shopTab = 'cos';
export const mrwShopTab = () => shopTab;
// price: 열쇠, wk: 한 주에 몇 번 (row id마다; 상차림 셋은 한 몫)
const WEEK_ID = { soup: 'meal', meat: 'meal', wine: 'meal' };
function goods(tab) {
  const M = A.MATS, mat = (id, n, price, wk) => ({ id, icon: A.matIcon(id), name: `${M[id].name} ${n}개`, desc: `재료, 보유 ${(A.progress().mats || {})[id] || 0}`, price, wk, give: () => give({ mats: { [id]: n } }) });
  if (tab === 'grow') {
    const sm = A.innMat(), L = A.metaLevel(), sn = 2 + Math.floor(L / 8);
    // 동명성왕신갑 망토 장비 (2026-12-15, myeongpum.js DM_SINGAP): 한 번, 모든 직업 가방에 하나씩. 열쇠 1500 = 손으로 약 5~12시간의 무한장
    // (위 열쇠 수입), 성장 갈래의 주간 한도 한 주치(약 670)의 두 배 남짓 — 무한장만으로 얻는 전설 망토.
    const dmHave = dmSingapHave();
    const dm = { id: 'dmSingap', icon: A.gearIcon ? A.gearIcon(DM_SINGAP.picName) : '', name: `${DM_SINGAP.name} (망토 장비, ${DM_SINGAP.pow}등급)`,
      desc: dmHave ? '보유: 모든 직업의 가방에 있음. 별은 대장장이 강화에서' : '방어 +3, 체력 +40, 특수 회생. 모든 직업 가방에 하나씩, 코디 모습도 함께 열림',
      price: DM_SINGAP_PRICE, wk: 1, once: true, have: dmHave, ok: () => !dmSingapHave(), give: () => dmSingapGive() };
    return [
      dm,
      { ...mat(sm, sn, 6, 10), id: 'stage', name: `${M[sm].name} ${sn}개 (지금 단계 재료)`, give: () => give({ mats: { [sm]: sn } }) },
      mat('kalpa', 5, 6, 8), mat('silver1', 5, 5, 8), mat('scale', 5, 8, 4), mat('scroll', 1, 4, 5), mat('silver2', 2, 12, 4), mat('essence', 3, 15, 4),
      mat('pearl', 1, 45, 1), mat('silver3', 1, 190, 1),
      { id: 'seals', icon: 'assets/hud/ui_icon_medal01.png', name: '사신 옥새 조각 2개', desc: `옥새 상점(대장장이)에서 쓰는 조각, 보유 ${A.progress().seals || 0}`, price: 16, wk: 4, give: () => { const p = A.progress(); p.seals = (p.seals || 0) + 2; } },
      { id: 'rfSeal', icon: 'assets/hud/ui_icon_medal01.png', name: '재련 인장 1개', desc: `추가 옵션 재설정 한 번의 재료와 전 절반, 보유 ${A.progress().rfSeal || 0}`, price: 60, wk: 1, give: () => { const p = A.progress(); p.rfSeal = (p.rfSeal || 0) + 1; } },
    ];
  }
  if (tab === 'use') {
    const meal = A.meal(), out = A.meals().map(m => ({ id: m.id, icon: '', name: `주막 상차림: ${m.name}`, desc: `다음 사냥터나 레이드 한 번, ${m.desc}${meal ? ` (지금 ${josa(meal.name, '을')} 먹는 중, 한 상만)` : ''}`, price: 12, wk: 5, lock: !!meal, give: () => { A.progress().meal = m.id; } }));
    const g = A.innPrice() * 2;
    out.push({ id: 'coins', icon: 'assets/hud/ui_Icon_Medal_Gold_01.png', name: '레이드주화 20개', desc: `대장장이의 레이드 상점에서 쓰는 주화, 보유 ${A.progress().coins || 0}`, price: 6, wk: 5, give: () => give({ coins: 20 }) });
    out.push({ id: 'gold', icon: 'assets/hud/ui_icon_gold2.png', name: `전 꾸러미 ${A.won(g)}`, desc: '지금 단계의 사냥 한 판 몫의 절반쯤 (단계가 오르면 커짐)', price: 10, wk: 5, give: () => give({ gold: g }) });
    return out;
  }
  // 코디: the 명품의 rows are game.js openMhKey's; these two boxes after them
  return [
    { id: 'box1', icon: A.chestIcon(), name: '코디 상자', desc: '아직 없는 일반이나 고급 코디 하나 (모든 직업 코디 창)', price: 12, wk: 3, ok: () => !!randomCostume(COS_GRADES[0]), give: () => dropCostume([0], '코디 상자') },
    { id: 'box2', icon: A.chestIcon(), name: '희귀 코디 상자', desc: '아직 없는 희귀 코디 하나', price: 35, wk: 2, ok: () => !!randomCostume(COS_GRADES[1]), give: () => dropCostume([1], '희귀 코디 상자') },
  ];
}
/** 동명성왕신갑 망토 장비가 어느 직업 가방에든 있는지. */
function dmSingapHave() {
  const inv = A.progress().inv || {};
  return Object.values(inv).some(b => Array.isArray(b) && b.includes('sp:' + DM_SINGAP.id));
}
/** 모든 직업 가방에 하나씩 (game.js grantChamp와 같은 꼴: 가방이 아직 없는 직업은 처음 장비 둘과 함께). */
function dmSingapGive() {
  const p = A.progress();
  p.inv = p.inv || {};
  for (const c of A.classes()) {
    const b = p.inv[c.id] = p.inv[c.id] || ['armor:0', 'weapon:0'];
    if (!b.includes('sp:' + DM_SINGAP.id)) b.push('sp:' + DM_SINGAP.id);
  }
  A.banner(`무한장: ${DM_SINGAP.name}`);
}
/** Into the save, without a word (the window says what came). */
function give(r) {
  const p = A.progress();
  if (r.gold) p.gold = (p.gold || 0) + r.gold;
  if (r.coins) p.coins = (p.coins || 0) + r.coins;
  if (r.mats) { p.mats = p.mats || {}; for (const [id, n] of Object.entries(r.mats)) p.mats[id] = (p.mats[id] || 0) + n; }
  A.wallet();
}
const COS_GRADES = { 0: [0, 1], 1: [2] }; // (costume.js dropCostume's tiers)
const arm = { id: '', t: 0 };
/** 한 주 한도: 줄의 wk에 요괴 도감 보상(codex.js keyWk)을 더한다 (한 번만 파는 줄은 그대로). */
const wkOf = it => (it.once ? it.wk : it.wk + ((A.codexWk && A.codexWk()) || 0));
function rowOf(it, box) {
  const w = rw(), keys = A.rec().keys, used = w.buy[WEEK_ID[it.id] || it.id] || 0, wk = wkOf(it), left = wk - used;
  const none = it.ok && !it.ok(), can = !it.have && !it.lock && !none && left > 0 && keys >= it.price;
  const row = document.createElement('div');
  row.className = 'trade-row' + (can ? ' ready' : '');
  row.innerHTML = (it.icon ? `<img class="trade-pic" loading="lazy" src="${it.icon}" alt="">` : '<span class="trade-pic"></span>')
    + `<div><b>${it.name}</b><span>${it.desc}</span><span>무한장 열쇠 ${it.price}개, ${it.once ? '한 번만' : `이번 주 ${Math.max(0, left)}/${wk}번 남음`}</span></div>`;
  const b = document.createElement('button');
  b.className = 'btn';
  const armed = arm.id === it.id && performance.now() - arm.t < 3000;
  b.textContent = it.have ? '보유' : left <= 0 ? '이번 주 끝' : it.lock ? '한 상만' : none ? '남은 코디 없음' : armed ? '정말 교환' : '교환';
  b.disabled = !can;
  b.onclick = () => {
    // (값이 큰 것은 한 번 더 눌러야: 명품의 코디와 같게)
    if (it.price >= 40 && !(arm.id === it.id && performance.now() - arm.t < 3000)) { arm.id = it.id; arm.t = performance.now(); A.audio() && A.audio().play('click'); A.openShop(); return; }
    arm.id = '';
    if (mrwBuy(it.id, tabOf(it.id)) === false) return;
    A.openShop();
  };
  row.append(b);
  box.append(row);
}
const tabOf = id => (['box1', 'box2'].includes(id) ? 'cos' : goods('grow').some(x => x.id === id) ? 'grow' : 'use');
/** One purchase (the row's id); false when it may not be bought. Exported for the tests. */
export function mrwBuy(id, tab = tabOf(id)) {
  const it = goods(tab).find(x => x.id === id);
  if (!it) return false;
  const w = rw(), r = A.rec(), wid = WEEK_ID[it.id] || it.id, used = w.buy[wid] || 0, wk = wkOf(it);
  if (it.lock || used >= wk || r.keys < it.price || (it.ok && !it.ok())) return false;
  r.keys -= it.price;
  w.buy[wid] = used + 1;
  const got = it.give();
  A.save();
  A.hud();
  A.audio() && A.audio().play('chest');
  const tail = it.once ? `(남은 열쇠 ${r.keys}개, 모든 직업 가방에 들어감)` : `(남은 열쇠 ${r.keys}개, 이번 주 ${wk - w.buy[wid]}번 남음)`;
  A.say(tab === 'cos' ? `무한장 열쇠 ${it.price}개로 ${josa(it.name, '을')} 열었습니다. ${tail}` : `무한장 열쇠 ${it.price}개로 ${josa(it.name, '을')} 받았습니다. ${tail}`, 'sys');
  if (tab === 'cos' && got) A.banner(`코디: ${got}`);
  return true;
}
// ------------------------------------------------ 칭호 연마 (titles.js HONE): 가진 무한장 칭호마다 1~3단, 주간 한도 없음
/** The titles that take 연마 and are had: the 무한장's own first (MH_TITLES order), then the others from the 무한장. */
function honeList() {
  const t2 = A.progress().titles2 || [];
  return t2.filter(titleHoneable);
}
/** One 연마 step of a title; false when it may not. Exported for the tests. */
export function mrwHone(t) {
  const p = A.progress(), r = A.rec(), n = titleHoneOf(t);
  if (!titleHoneable(t) || !(p.titles2 || []).includes(t) || n >= HONE.max || r.keys < HONE.cost[n]) return false;
  r.keys -= HONE.cost[n];
  p.titleHone = p.titleHone || {};
  p.titleHone[t] = n + 1;
  A.save();
  A.hud();
  A.audio() && A.audio().play('levelup');
  A.say(`칭호 「${t}」${particle(t, '을')} ${n + 1}단으로 연마했습니다. ${titleFxText(t)} (남은 열쇠 ${r.keys}개)`, 'sys');
  return true;
}
function honeRows(box) {
  const list = honeList(), keys = A.rec().keys;
  if (!list.length) {
    const row = document.createElement('div');
    row.className = 'trade-row';
    row.innerHTML = '<div><b>연마할 칭호가 없습니다</b><span>무한장 명예 등급, 순위, 처치, 토너먼트로 얻은 칭호를 연마합니다.</span></div>';
    box.append(row);
    return;
  }
  for (const t of list) {
    const n = titleHoneOf(t), top = n >= HONE.max, cost = HONE.cost[n], fx = TITLE_FX[t].fx;
    const next = Object.entries(fx).map(([k, v]) => `+${Math.round((v + HONE.step * (n + 1)) * 100)}%`).join(', ');
    const can = !top && keys >= cost;
    const row = document.createElement('div');
    row.className = 'trade-row' + (can ? ' ready' : '');
    row.innerHTML = `<img class="trade-pic" loading="lazy" src="assets/hud/ui_icon_medal01.png" alt=""><div><b>${titleHtml(t, true)} ${n}/${HONE.max}단</b><span>지금 ${titleFxText(t)}${top ? '' : `, ${n + 1}단이면 ${next}`}</span><span>${top ? '끝까지 연마함' : `무한장 열쇠 ${cost}개`}</span></div>`;
    const b = document.createElement('button');
    b.className = 'btn';
    const id = 'hone:' + t, armed = arm.id === id && performance.now() - arm.t < 3000;
    b.textContent = top ? '최고 단' : armed ? '정말 연마' : '연마';
    b.disabled = !can;
    b.onclick = () => {
      if (!(arm.id === id && performance.now() - arm.t < 3000)) { arm.id = id; arm.t = performance.now(); A.audio() && A.audio().play('click'); A.openShop(); return; }
      arm.id = '';
      mrwHone(t);
      A.openShop();
    };
    row.append(b);
    box.append(row);
  }
  const note = document.createElement('div');
  note.className = 'note';
  note.textContent = `단마다 칭호의 모든 효과 +${Math.round(HONE.step * 100)}%, ${HONE.max}단까지. 한 주 한도 없음.`;
  box.append(note);
}
/** The tabs over the window's rows (코디 / 성장 / 소모품 / 칭호 연마). */
export function mrwTabs() {
  const el = document.createElement('div');
  el.className = 'ttl-tabs mrw-tabs';
  for (const [k, label] of [['cos', '코디'], ['grow', '성장'], ['use', '소모품'], ['hone', '칭호 연마']]) {
    const b = document.createElement('button');
    b.className = 'btn' + (shopTab === k ? ' on' : '');
    b.textContent = label;
    b.onclick = () => { if (shopTab === k) return; shopTab = k; A.audio() && A.audio().play('click'); const box = document.getElementById('trade-rows'); if (box) box.scrollTop = 0; A.openShop(); };
    el.append(b);
  }
  return el;
}
/** The 코디 tab's boxes, after the 명품의 rows (game.js openMhKey). */
export function mrwCosRows(box) {
  const h = document.createElement('h4');
  h.textContent = '코디 상자 (한 주에 몇 번만)';
  h.style.margin = '6px 0 2px';
  box.append(h);
  for (const it of goods('cos')) rowOf(it, box);
}
/** The 성장 and 소모품 tabs in the #trade window (game.js openMhKey hands over when the tab is not 코디). */
export function mrwOpenShop() {
  const box = document.getElementById('trade-rows'), r = A.rec(), sc = box.scrollTop;
  box.innerHTML = '';
  document.getElementById('trade-title').textContent = shopTab === 'grow' ? '열쇠교환상 (성장 재료)' : shopTab === 'hone' ? '열쇠교환상 (칭호 연마)' : '열쇠교환상 (소모품)';
  document.getElementById('trade-gold').textContent = `무한장 열쇠 ${r.keys}개`;
  const say0 = document.createElement('div');
  say0.className = 'trade-row';
  say0.innerHTML = `<img class="trade-pic" src="assets/ytown/g_keyman.png" alt=""><div><b>열쇠교환상</b><span>${shopTab === 'hone'
    ? '무한장에서 얻은 칭호는 열쇠로 갈고닦을 수 있지. 한 단마다 효과가 조금씩 깊어진다네.'
    : shopTab === 'grow'
    ? '사냥터에서 쓰는 재료도 조금 내어 주지. 다만 한 주에 내줄 수 있는 양이 정해져 있네. 재료는 역시 사냥터와 레이드에서 모으는 게 빠르지.'
    : '주막 상차림, 레이드주화, 전도 바꿔 주지. 한 주에 몇 번씩만이네.'}</span></div>`;
  box.append(say0);
  box.append(mrwTabs());
  if (shopTab === 'hone') { honeRows(box); box.scrollTop = sc; return; }
  for (const it of goods(shopTab)) rowOf(it, box);
  const w = rw(), d = now(), mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 - ((d.getDay() + 6) % 7)) - d;
  const note = document.createElement('div');
  note.className = 'note';
  note.textContent = `이번 주 교환 한도는 ${Math.floor(mon / 86400e3)}일 ${Math.floor(mon % 86400e3 / 3600e3)}시간 뒤(월요일 0시)에 다시 찹니다.`;
  box.append(note);
  box.scrollTop = sc;
  document.getElementById('trade').hidden = false;
  return w;
}

// ------------------------------------------------ setup
export function initMuhanReward(api) {
  A = api;
  const css = document.createElement('style');
  css.textContent = `
  .mrw-track { display: block; max-width: 230px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 6px;
    font: 10px/14px G9, monospace; color: #e8d8b0; background: rgba(30,16,8,.82); border: 1px solid #a0602a; cursor: pointer; pointer-events: auto; }
  .mrw-track.done { color: #9fe0ff; border-color: #4f7f9f; }
  #mh-lobby .mrw-track { margin: 0 0 4px auto; text-align: right; }
  #mh-ui .mrw-track { align-self: center; pointer-events: none; cursor: default; }
  #mh-win .mrw-q td:nth-child(n+2), #mh-win .mrw-t td:nth-child(4) { white-space: nowrap; }
  #mh-win .mrw-t td { font-size: 10px; }
  #mh-win .mrw-t .ttl { font-size: 10px; }`;
  document.head.append(css);
  const lob = document.getElementById('mh-lobby'), ui = document.getElementById('mh-ui');
  const mk = id => { const el = document.createElement('span'); el.id = id; el.className = 'mrw-track'; el.onclick = e => { e.stopPropagation(); A.openQuests(); }; return el; };
  if (lob && !document.getElementById('mrw-lobby')) lob.prepend(mk('mrw-lobby'));
  if (ui && !document.getElementById('mrw-room')) ui.append(mk('mrw-room'));
  // tests
  window.__mrw = () => JSON.parse(JSON.stringify(rw()));
  window.__mrwBuy = (id) => mrwBuy(id);
  window.__mrwTab = t => { shopTab = t; A.openShop(); };
  window.__mrwKo = (o) => mrwKo(o.f || {}, o.run || { streak: 0 }, o.e || null, o.rank || 0, !!o.rev);
}
