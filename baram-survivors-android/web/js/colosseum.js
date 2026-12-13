// 콜로세움 (32강 토너먼트)과 지역 챔피언 (2026-12-13, 사용자 "콜로세움처럼 토너먼트가 있으면 좋겟어. 32강부터 시작하는 형태로",
// "시작 시 플레이어들 소개 연출이나 전대 챔피언", "포켓몬처럼 어디 지역별 (마을보다 더 많이) 챔피언이 있는 구조",
// "콜라보 무기 중에 토너먼트를 통해 얻는 것도 조건을 넣으면 좋을듯").
//
// 지역 챔피언 (COLO_REGIONS): sixteen lands, each held by one of the 무한장 roster (the board's players by 전투력, the first lands
// the weaker, the last the board's strongest), fought one after another in a 1:1 in the 중앙무한장 (muhanseason.js MhsDuel, kind
// 'champ'). Each win a 증표 (S.badges) and keys; all sixteen, the title 「팔도 제패」. A land's champion is fixed when first met
// (S.holders) and stays until it leaves the board.
// 콜로세움 (COLO): once a day per class, with COLO.need 증표: thirty-two — the reigning champion (전대 챔피언, S.reign) at seed 1, the
// rest the board's top by 명예 who are online, then the rest by 명예 —, single elimination over five rounds (32강 … 결승). The
// hero's matches are 1:1s in the 중앙무한장 with a crowd that grows round by round (COLO.watch) and a foe that came to win
// (COLO.floor: its least strength against the hero's by the round, COLO.pot its 물약); the others drawn by the roster's hidden skill
// (Elo, as the 주말 토너먼트). Before each match the two are shown side by side (선수 소개) and the 진행 calls them in.
// The winner is the new 전대 챔피언 (S.champs: the roll of past champions); a win counts toward the 콜라보 무기 that asks for it
// (egg.js get2 'colo').

import { mrOnline, mrGet, mulberry } from './muhanrank.js';
import { TITLE_FX } from './titles.js';
import { dayKey, josa, meName } from './util.js';

export const COLO = {
  need: 3, rounds: ['32강', '16강', '8강', '4강', '결승'],
  floor: [0.85, 0.95, 1.05, 1.15, 1.25], pot: [0, 1, 1, 2, 2], watch: [22, 26, 30, 36, 44],
  // by finish: keys, title (its look)
  win: { name: '우승', keys: 200, title: '콜로세움 챔피언', look: 'tiger' },
  second: { name: '준우승', keys: 110, title: '콜로세움 준우승', look: 'gold' },
  semi: { name: '4강', keys: 60, title: '콜로세움 4강', look: 'flame' },
  eight: { name: '8강', keys: 30 }, sixteen: { name: '16강', keys: 15 }, thirtytwo: { name: '32강', keys: 5 },
  champsMax: 20,
};
const PLACE_BY_ROUND = ['thirtytwo', 'sixteen', 'eight', 'semi', 'second'];
for (const k of ['win', 'second', 'semi']) TITLE_FX[COLO[k].title] = { look: COLO[k].look, from: '콜로세움', fx: {} };
// 지역 챔피언: [id, the land, the champion's 칭호]; the board's players by 전투력, land i at share COLO_REGION_AT[i] of it
export const COLO_REGIONS = [
  ['gungnae', '국내성'], ['buyeo', '부여성'], ['hanji', '한지 마을'], ['gogyun', '고균도'], ['gareung', '가릉도'], ['pokyeom', '폭염도'],
  ['baekdu', '백두산'], ['steppe', '흉노 고원'], ['japan', '왜'], ['yonggung', '용궁'], ['cheonchuk', '천축'], ['afterlife', '저승'],
  ['hell', '지옥'], ['igye', '이계'], ['abyss', '심연'], ['skybelow', '하늘 아래'],
];
const BADGE_KEYS = i => 10 + i * 4;
const ALL_TITLE = '팔도 제패';
TITLE_FX[ALL_TITLE] = { look: 'gold', from: '지역 챔피언 증표 열여섯', fx: {} };
for (const [, land] of COLO_REGIONS) TITLE_FX[`${land} 챔피언`] = { look: 'fine', from: '지역 챔피언', fx: {} };

let A = null, H = null; // muhanseason.js's api (game.js) and its helpers (giveTitle, eggCount)

export function initColo(api, helpers) {
  A = api; H = helpers;
  const st = document.createElement('style');
  st.textContent = `
  #mh-win .colo-reg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; margin: 4px 0; }
  #mh-win .colo-reg .btn { min-width: 0; padding: 2px 3px; font-size: 10px; line-height: 13px; display: flex; flex-direction: column; align-items: center; }
  #mh-win .colo-reg .btn small { color: #b8a888; font-size: 9px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  #mh-win .colo-reg .btn.got { color: #ffd860; border-color: #c8962c; background: rgba(200,150,44,.16); }
  #mh-win .colo-reg .btn.next { color: #ffe6a8; border-color: #ff9a4a; box-shadow: 0 0 6px rgba(255,140,40,.5); }
  #mh-win .colo-reg .btn.lock { opacity: .45; }
  #mh-win .colo-champs { font-size: 10px; color: #c8b898; margin: 4px 0; }
  #mh-win .colo-champs b { color: #ffd860; }
  #mh-win .mhs-br.c32 .mhs-p { font-size: 9px; line-height: 11px; padding: 0 2px; }`;
  document.head.append(st);
}

// ---------------------------------------------------------------- state (progress.muhan.colo)
function st() {
  const r = A.rec();
  const S = r.colo || (r.colo = {});
  if (!S.done || typeof S.done !== 'object') S.done = {};
  if (!Array.isArray(S.champs)) S.champs = [];
  if (!S.badges || typeof S.badges !== 'object') S.badges = {};
  if (!S.holders || typeof S.holders !== 'object') S.holders = {};
  return S;
}
const badgeN = () => Object.keys(st().badges).length;
const today = () => dayKey(new Date());

// ---------------------------------------------------------------- 지역 챔피언
/** The land's champion: the one fixed when first met, else the board's player at its share of the 전투력 order. */
function holderOf(i) {
  const S = st(), B = A.board(), id = COLO_REGIONS[i][0];
  const kept = S.holders[id] && mrGet(B, S.holders[id]);
  if (kept) return kept;
  const taken = new Set(Object.entries(S.holders).filter(([k]) => k !== id).map(([, v]) => v));
  const L = B.L.filter(e => e.a && !taken.has(e.i)).sort((a, b) => a.cp - b.cp);
  if (!L.length) return null;
  // (land 1 at about the board's 30%, the last its very top)
  const at = Math.round((0.3 + 0.7 * i / (COLO_REGIONS.length - 1)) * (L.length - 1));
  const e = L[Math.min(L.length - 1, at)];
  S.holders[id] = e.i;
  return e;
}
function nextRegion() { const S = st(); return COLO_REGIONS.findIndex(([id]) => !S.badges[id]); }
function champFight(i) {
  const T = A.T(), S = st();
  if (!T || T.area !== A.HALL) { A.say('지역 챔피언전은 무한장 로비에서 시작합니다.', 'warn'); return; }
  if (i !== nextRegion()) { A.say('앞의 지역 챔피언부터 차례로 꺾어야 합니다.', 'warn'); return; }
  const e = holderOf(i);
  if (!e) return;
  const land = COLO_REGIONS[i][1];
  S.live = { kind: 'champ', i, at: Date.now() };
  A.save();
  A.closeWin();
  A.startDuel(T.cls, {
    kind: 'champ', arena: 'dojo', title: `${land} 챔피언전`, label: `${i + 1}번째 증표`, foe: e.i, name: e.n, floor: 0.75 + i * 0.03, pot: i >= 8 ? 2 : 1, watch: 18 + i,
    intro: introOf(T.cls.id, e, `${land} 챔피언`), announce: [`${land}의 챔피언 ${e.n}님이 도전을 받습니다!`, `도전자 ${meName(A.clsName(T.cls.id))}님, 증표 ${badgeN()}개.`],
    cheer: [`${land} 챔피언 지켜라!`, '증표 가져가나 보자', `${e.n} 이 땅의 주인이다`],
  });
}
function champBack(res) {
  const S = st(), L = S.live;
  S.live = null;
  const [id, land] = COLO_REGIONS[L.i], e = mrGet(A.board(), S.holders[id]);
  if (res !== 'win') { A.say(res === 'forfeit' ? `[무한장] ${land} 챔피언전을 기권했습니다.` : `[무한장] ${land} 챔피언 ${e ? e.n : ''}님에게 졌습니다. 언제든 다시 도전할 수 있습니다.`, 'warn'); A.save(); return; }
  S.badges[id] = { at: Date.now(), cls: A.T() ? A.T().cls.id : null };
  const k = BADGE_KEYS(L.i);
  A.keyAdd(k);
  H.giveTitle(`${land} 챔피언`, 'fine', '지역 챔피언');
  A.banner(`${land} 증표 획득!`);
  A.say(`[무한장] ${land} 챔피언 ${e ? e.n : ''}님을 꺾고 증표를 얻었습니다! (증표 ${badgeN()}/${COLO_REGIONS.length}) 보상: 무한장 열쇠 ${k}개, 칭호 「${land} 챔피언」`, 'party');
  if (badgeN() === COLO.need) A.say(`[무한장] 증표 ${COLO.need}개: 이제 콜로세움에 나갈 수 있습니다.`, 'party');
  if (badgeN() === COLO_REGIONS.length) { H.giveTitle(ALL_TITLE, 'gold', '지역 챔피언 증표 열여섯'); A.banner(`팔도 제패!`); A.say(`[무한장] 열여섯 지역 챔피언을 모두 꺾었습니다! 칭호 「${ALL_TITLE}」`, 'party'); }
  A.save();
}

// ---------------------------------------------------------------- 콜로세움
// (the bracket's places by seed: 1 meets 32, the top two only in the final)
function seedOrder(n) {
  let o = [1];
  while (o.length < n) { const m = o.length * 2 + 1; o = o.flatMap(s => [s, m - s]); }
  return o.map(s => s - 1);
}
const SEED32 = seedOrder(32);
const meIdx = t => t.P.findIndex(p => p.me);
function heroFoe(t) { const R = t.R[t.round], j = R ? R.indexOf(meIdx(t)) : -1; return j < 0 ? -1 : R[j ^ 1]; }
const skillOf = (B, p) => { if (p.me) return p.h; const e = mrGet(B, p.i); return e ? e.s : p.h; };
function playRound(t, B, r, heroWon) {
  const R = t.R[r], out = [], me = meIdx(t);
  for (let k = 0; k < R.length; k += 2) {
    const a = R[k], b = R[k + 1];
    if (a === me || b === me) { out.push(heroWon ? me : a === me ? b : a); continue; }
    const rng = mulberry((t.seed ^ Math.imul(r * 977 + k * 131 + 11, 0x9e3779b1)) >>> 0);
    const pa = 1 / (1 + Math.pow(10, (skillOf(B, t.P[b]) - skillOf(B, t.P[a])) / 400));
    out.push(rng() < pa ? a : b);
  }
  t.R[r + 1] = out;
  return out;
}
function coloEnter(cls) {
  const S = st(), B = A.board(), now = Date.now(), dk = today();
  if (badgeN() < COLO.need) return `콜로세움은 지역 챔피언 증표 ${COLO.need}개부터 나갈 수 있습니다. (지금 ${badgeN()}개)`;
  if (S.run && !S.run.done) return '진행 중인 콜로세움이 있습니다.';
  if ((S.done[dk] || {})[cls]) return `오늘은 ${josa(A.clsName(cls), '으로')} 이미 나갔습니다. 다른 직업으로는 나갈 수 있습니다.`;
  const pool = [], take = new Set();
  const reign = S.reign && !S.reign.me ? mrGet(B, S.reign.i) : null;
  if (reign) { pool.push(reign); take.add(reign.i); }
  // (나머지 서른: 내 명예 언저리의 수행자, 접속 중이면 조금 앞 — 명예 순 상위 서른을 데려오면 명예가 낮은 나는 늘 32번 시드로
  //  첫 판부터 1위를 만났음. 전대 챔피언은 그대로 1번 시드: 끝까지 오르면 결승에서 만남)
  const on = new Set(mrOnline(B, now).map(e => e.i)), h = A.H(cls);
  for (const e of B.L.filter(x => x.a && !take.has(x.i)).sort((a, b) => (Math.abs(a.h - h) - (on.has(a.i) ? 150 : 0)) - (Math.abs(b.h - h) - (on.has(b.i) ? 150 : 0)))) if (pool.length < 31) { pool.push(e); take.add(e.i); }
  const P = pool.map(e => ({ i: e.i, n: e.n, c: e.c, h: e.h, champ: reign && e.i === reign.i ? 1 : 0 }))
    .concat([{ me: 1, cls, h: A.H(cls), champ: S.reign && S.reign.me && S.reign.cls === cls ? 1 : 0 }])
    .sort((a, b) => b.champ - a.champ || b.h - a.h);
  S.run = { dk, cls, seed: (now & 0x7fffffff) ^ 0xc0105, P, R: [SEED32.slice()], round: 0, done: false, place: null, at: now };
  (S.done[dk] = S.done[dk] || {})[cls] = '진행 중';
  for (const k of Object.keys(S.done)) if (k !== dk && Object.keys(S.done).length > 8) delete S.done[k];
  const champ = P[0].champ ? P[0] : null;
  A.say(`[콜로세움] 서른둘이 모였습니다. ${josa(A.clsName(cls), '으로')} 시드 ${meIdx(S.run) + 1}번.${champ ? ` 전대 챔피언 ${champ.me ? '나' : champ.n}님이 1번 시드로 나섭니다.` : ''}`, 'party');
  A.save();
  return '';
}
function introOf(cls, e, tag) {
  const info = A.pick('duel', null, null, e.i);
  const h = A.H(cls), ti = A.tierOf(h);
  const S = st(), wins = S.champs.filter(c => c.me).length;
  return {
    me: { name: meName(A.clsName(cls)), cls: A.clsName(cls), cp: Math.round(A.heroCp(cls)), tier: `${A.TIERS[ti].name} ${h}`, tag: S.reign && S.reign.me && S.reign.cls === cls ? '전대 챔피언' : '', rec: wins ? `콜로세움 우승 ${wins}회` : `증표 ${badgeN()}개` },
    foe: { name: e.n, cls: A.clsName(e.c), cp: info ? Math.round(info.cp) : 0, tier: info && info.tier ? `${info.tier} ${e.h}` : `명예 ${e.h}`, tag: tag || '', rec: `${e.w || 0}승 ${e.l || 0}패` },
  };
}
function coloPlay() {
  const S = st(), t = S.run, T = A.T();
  if (!t || t.done || !T || T.area !== A.HALL) return;
  if (T.cls.id !== t.cls) { A.say(`이 콜로세움은 ${josa(A.clsName(t.cls), '으로')} 나갔습니다. 그 직업으로 이어 가세요.`, 'warn'); return; }
  const f = t.P[heroFoe(t)], e = f && mrGet(A.board(), f.i);
  if (!e) { coloResolve('win'); return; } // (the foe gone from the board: 부전승)
  const r = t.round, label = COLO.rounds[r];
  S.live = { kind: 'colo', r, at: Date.now() };
  A.save();
  A.closeWin();
  const ann = [`콜로세움 ${label}! ${f.champ ? '전대 챔피언' : `시드 ${t.P.indexOf(f) + 1}번`} ${f.n}님 입장!`, `맞서는 ${meName(A.clsName(t.cls))}님, 시드 ${meIdx(t) + 1}번 입장!`];
  if (r === 4) ann.push('마지막 한 판, 이기는 쪽이 새 챔피언입니다!');
  A.startDuel(T.cls, {
    kind: 'colo', arena: 'court', title: '콜로세움', label, foe: f.i, name: f.n, floor: COLO.floor[r], pot: COLO.pot[r], watch: COLO.watch[r],
    intro: introOf(t.cls, e, f.champ ? '전대 챔피언' : ''), announce: ann,
    cheer: r >= 3 ? ['결승 같은 4강이다', '콜로세움 역대급이다', '챔피언 나온다!'] : ['콜로세움 재밌다', `${label}부터 빡세네`],
  });
}
function coloResolve(res) {
  const S = st(), t = S.run, B = A.board();
  if (!t || t.done) return;
  S.live = null;
  const r = t.round, foe = t.P[heroFoe(t)], won = res === 'win';
  playRound(t, B, r, won);
  if (won && r === 4) return coloFinish(t, 'win');
  if (won) {
    t.round++;
    A.say(`[콜로세움] ${COLO.rounds[r]}에서 ${foe ? foe.n : '상대'}님을 꺾었습니다. 다음은 ${COLO.rounds[r + 1]}입니다.`, 'party');
    A.save();
    return;
  }
  A.say(res === 'forfeit' ? `[콜로세움] ${COLO.rounds[r]} 경기를 기권했습니다.` : `[콜로세움] ${COLO.rounds[r]}에서 ${foe ? foe.n : '상대'}님에게 졌습니다.`, 'warn');
  coloFinish(t, PLACE_BY_ROUND[r]);
}
function coloFinish(t, place) {
  const S = st(), B = A.board(), P = COLO[place];
  for (let k = 0; k < 5; k++) if (!t.R[k + 1]) playRound(t, B, k, false);
  t.done = true; t.place = place;
  (S.done[t.dk] = S.done[t.dk] || {})[t.cls] = P.name;
  const champ = t.P[t.R[5][0]], cn = A.clsName(t.cls);
  if (P.keys) A.keyAdd(P.keys);
  if (P.title) H.giveTitle(P.title, P.look, '콜로세움');
  // 전대 챔피언: the winner holds it till the next one; a holder winning again defends it
  const was = S.reign;
  const same = was && (champ.me ? was.me && was.cls === t.cls : !was.me && was.i === champ.i);
  S.reign = champ.me ? { me: 1, cls: t.cls, n: same ? (was.n || 1) + 1 : 1, at: Date.now() } : { i: champ.i, n: same ? (was.n || 1) + 1 : 1, at: Date.now() };
  S.champs.unshift({ at: Date.now(), me: champ.me ? 1 : 0, cls: champ.me ? t.cls : champ.c, name: champ.me ? meName(cn) : champ.n, def: same ? S.reign.n - 1 : 0 });
  if (S.champs.length > COLO.champsMax) S.champs.length = COLO.champsMax;
  if (place === 'win') {
    A.banner(`콜로세움 우승! 새 챔피언`);
    A.say(`[콜로세움] ${meName(cn)}님이 서른둘을 뚫고 콜로세움 챔피언이 되었습니다!${same ? ` (${S.reign.n - 1}차 방어)` : ''} 보상: 무한장 열쇠 ${P.keys}개, 칭호 「${P.title}」`, 'party');
    H.eggCount('colo'); // (콜라보 무기 get2)
  } else {
    A.banner(`콜로세움 ${P.name}${P.keys ? `: 무한장 열쇠 ${P.keys}개` : ''}`);
    A.say(`[콜로세움] ${P.name}.${P.keys ? ` 보상: 무한장 열쇠 ${P.keys}개` : ''}${P.title ? `, 칭호 「${P.title}」` : ''}`, 'party');
    A.say(`[콜로세움] 우승: ${champ.n}님${same ? `, 챔피언 자리를 지켰습니다 (${S.reign.n - 1}차 방어)` : ', 새 챔피언'}`, 'party');
  }
  A.bump();
  A.save();
}

// ---------------------------------------------------------------- the duel's end (muhanseason.js mhsBack), the app's start
/** Back from the room: true when it was this file's match. */
export function coloBack(run) {
  const S = st();
  if (!S.live) return false;
  const res = run.duel;
  const kind = S.live.kind;
  if (kind === 'champ') champBack(res); else coloResolve(res);
  setTimeout(() => { if (A.T() && A.T().area === A.HALL) A.open('colo', kind === 'champ' ? 'champ' : 'colo'); }, 600);
  return true;
}
/** At the app's start: a match it was shut in is lost by 기권. */
export function coloBoot() {
  const S = st();
  if (!S.live) return;
  const L = S.live;
  setTimeout(() => { if (L.kind === 'champ') champBack('forfeit'); else coloResolve('forfeit'); A.say('[무한장] 경기 도중 자리를 떠나 기권 처리되었습니다.', 'warn'); }, 0);
}
/** A run of another day not done: the next match 기권. */
function coloStale() {
  const S = st(), t = S.run;
  if (t && !t.done && !S.live && t.dk !== today() && !(A.G() && A.G().war)) { A.say('[콜로세움] 날이 바뀌어 남은 경기는 기권 처리되었습니다.', 'warn'); coloResolve('forfeit'); }
}

// ---------------------------------------------------------------- the window: 콜로세움 and 지역 챔피언 tabs
function bracketHtml(t) {
  const me = meIdx(t), cols = [], heads = ['32강', '16강', '8강', '4강', '결승', '우승'];
  for (let r = 0; r < 6; r++) {
    const R = t.R[r];
    const cell = k => {
      if (!R || R[k] === undefined) return '<span class="mhs-p x">-</span>';
      const p = t.P[R[k]], won = t.R[r + 1] && t.R[r + 1].includes(R[k]), lost = t.R[r + 1] && !won;
      return `<span class="mhs-p${R[k] === me ? ' me' : ''}${won || r === 5 ? ' w' : ''}${lost ? ' out' : ''}">${p.champ ? '★' : ''}${p.me ? meName(A.clsName(p.cls)) : p.n}</span>`;
    };
    cols.push(`<div class="mhs-col">${Array.from({ length: 32 >> r }, (_, k) => cell(k)).join('')}</div>`);
  }
  return `<div class="mhs-br mhs-brh">${heads.map(x => `<div class="mhs-col"><h5>${x}</h5></div>`).join('')}</div><div class="mhs-br c32">${cols.join('')}</div>`;
}
function champsHtml() {
  const S = st(), B = A.board();
  const now = S.reign ? (S.reign.me ? `${meName(A.clsName(S.reign.cls))} (나)` : (mrGet(B, S.reign.i) || {}).n || '-') : '아직 없음';
  const roll = S.champs.slice(0, 6).map(c => `${dayKey(new Date(c.at)).slice(5)} ${c.me ? `<b>${c.name}</b>` : c.name}${c.def ? ` ${c.def}차 방어` : ''}`).join(', ');
  return `<p class="colo-champs">현 챔피언 <b>${now}</b>${S.reign && S.reign.n > 1 ? ` (${S.reign.n - 1}차 방어 중)` : ''}${roll ? `<br>역대 챔피언: ${roll}` : ''}</p>`;
}
export function coloHtml() {
  coloStale();
  const S = st(), t = S.run, T = A.T(), cls = T && T.cls ? T.cls.id : null, inHall = T && T.area === A.HALL, dk = today();
  let head = '', act = '';
  if (t && !t.done) {
    const f = t.P[heroFoe(t)];
    head = `<b>${josa(A.clsName(t.cls), '으로')}</b> 출전 중. 다음 경기 <b>${COLO.rounds[t.round]}</b>, 상대 <b>${f ? f.n : '-'}</b>${f && f.champ ? ' (전대 챔피언)' : ''}.`;
    act = inHall ? `<button class="btn hot" data-colo="play">${COLO.rounds[t.round]} 경기 시작</button><button class="btn" data-colo="quit">기권</button>` : '<small>무한장 로비에서 경기를 시작합니다.</small>';
  } else if (badgeN() < COLO.need) head = `콜로세움은 지역 챔피언 증표 ${COLO.need}개부터 나갈 수 있습니다. 지금 <b>${badgeN()}</b>개. 「지역 챔피언」에서 도전하세요.`;
  else if (cls && (S.done[dk] || {})[cls]) head = `오늘은 ${josa(A.clsName(cls), '으로')} 나갔습니다 (${S.done[dk][cls]}). 다른 직업으로 한 번 더 나갈 수 있습니다.`;
  else { head = '오늘의 콜로세움. 서른둘이 겨뤄 하나만 남습니다.'; act = inHall ? '<button class="btn hot" data-colo="enter">출전하기</button>' : '<small>무한장 로비에서 출전합니다.</small>'; }
  const last = t ? `${t.done ? `<p class="mh-note">${t.dk}, ${A.clsName(t.cls)}: <b>${COLO[t.place].name}</b></p>` : ''}${bracketHtml(t)}` : '';
  const rew = ['win', 'second', 'semi'].map(k => `${COLO[k].name} 열쇠 ${COLO[k].keys}개와 칭호 「${COLO[k].title}」`).join(', ');
  return `<p class="mhs-season">${head}</p>${act ? `<div class="mhs-act">${act}</div>` : ''}${champsHtml()}${last}
    <p class="mh-note">하루에 직업마다 한 번, 서른둘이 겨루는 토너먼트입니다. 32강부터 결승까지 다섯 판, 라운드가 오를수록 상대가 세지고 관중이 늘어납니다. 우승하면 새 챔피언이 되고, 다음 대회에서 1번 시드로 자리를 지킵니다. 보상: ${rew}. 우승하면 소문 속 무기의 실마리가 풀린다는 말도 있습니다.</p>`;
}
export function champHtml() {
  const S = st(), nx = nextRegion(), inHall = A.T() && A.T().area === A.HALL;
  const cells = COLO_REGIONS.map(([id, land], i) => {
    const got = !!S.badges[id], e = got || i === nx ? holderOf(i) : null;
    const cls = got ? 'got' : i === nx ? 'next' : 'lock';
    return `<button class="btn ${cls}" ${i === nx && inHall ? `data-champ="${i}"` : 'disabled'}>${land}<small>${got ? '증표' : e ? `${e.n} ${A.clsName(e.c)}` : '???'}</small></button>`;
  }).join('');
  const e = nx >= 0 ? holderOf(nx) : null, info = e ? A.pick('duel', null, null, e.i) : null;
  const head = nx < 0 ? `열여섯 지역 챔피언을 모두 꺾었습니다. 칭호 「${ALL_TITLE}」` : `증표 <b>${badgeN()}</b>/${COLO_REGIONS.length}. 다음 도전: <b>${COLO_REGIONS[nx][1]}</b> 챔피언 ${e ? `${e.n} (${A.clsName(e.c)}, 전투력 ${info ? Math.round(info.cp).toLocaleString() : '-'})` : ''}`;
  return `<p class="mhs-season">${head}</p><div class="colo-reg">${cells}</div>
    <p class="mh-note">땅마다 그곳을 지키는 챔피언이 있습니다. 앞에서부터 차례로 1:1로 꺾으면 증표와 무한장 열쇠를 줍니다. 뒤로 갈수록 강자이고, 마지막은 무한장 최강자입니다. 증표 ${COLO.need}개면 콜로세움에 나갈 수 있습니다. ${inHall ? '' : '도전은 무한장 로비에서 합니다.'}</p>`;
}
export function coloBind(root, reopen) {
  for (const b of root.querySelectorAll('[data-colo]')) b.onclick = () => {
    const k = b.dataset.colo, T = A.T();
    A.audio() && A.audio().play('click');
    if (k === 'enter') { const why = T && coloEnter(T.cls.id); if (why) A.say(why, 'warn'); reopen(); }
    else if (k === 'play') coloPlay();
    else if (k === 'quit') {
      if (b.dataset.armed) { coloResolve('forfeit'); reopen(); return; }
      b.dataset.armed = '1'; b.textContent = '정말 기권';
    }
  };
  for (const b of root.querySelectorAll('[data-champ]')) b.onclick = () => { A.audio() && A.audio().play('click'); champFight(+b.dataset.champ); };
}
/** The lobby's word for the 콜로세움 관리인 (game.js speaker line). */
export function coloLine() {
  const S = st(), B = A.board();
  if (S.reign) return S.reign.me ? '오, 현 챔피언이 오셨군. 오늘도 자리를 지키겠나?' : `지금 챔피언은 ${(mrGet(B, S.reign.i) || {}).n || '누군가'}일세. 꺾을 자신 있나?`;
  return badgeN() < COLO.need ? `지역 챔피언 증표 ${COLO.need}개를 모아 오게. 그래야 콜로세움에 설 수 있지.` : '서른둘이 겨뤄 하나만 남는 곳, 콜로세움일세.';
}
export const coloTest = { enter: c => coloEnter(c), play: () => coloPlay(), resolve: r => coloResolve(r), champ: i => champFight(i), champBack: r => champBack(r), st: () => st(), holder: i => holderOf(i) };
