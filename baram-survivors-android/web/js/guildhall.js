// 문파관 (2026-12-16, 사용자 "문파는 컨텐츠는 있지만 문파 장소가 없다"): 청운 문파의 터.
//
// 문파의 것은 이미 여럿 있었다. 대항전, 쟁, 통합 대항전에서 영웅은 청운 문파로 싸우고(war.js GUILDS[0]), 판마다 문파 공훈이
// 쌓이며(league.js guildEarn) 그 공훈으로 문파 기술 여섯을 배우고(대항전 게시판 안), 리그 주간 목표가 공훈을 주고, 레이드 상점의
// 문파 후원이 주화를 공훈으로 바꾼다. 함께 싸운 청운 사람들은 명부에 남는다(people.js: 만난 횟수, 함께 이긴 횟수, 살려 준 일).
// 그런데 그 문파가 모이는 곳이 없었다. 여기서:
//  - 땅: 바람의나라 연의 국내성 문파관 맵 그대로(tools/yeon_clanhouse.py → ytown/clan_gn_*), 키 큰 물체(나무, 대문, 전각, 담장
//    머리)는 사람들 사이에 발치 순서로 그린다. 국내성 남쪽 두 수로 사이 초가의 왼쪽 문, 또는 마을 메뉴 「문파」로 들어간다.
//  - 사람: 문주(문파 소식과 내 자리), 장로(문파 기술), 출전 사범(주간 목표와 대항전, 레이드), 창고지기(하루 한 번 문파 지급),
//    문파 게시판(문파원과 기여 순위). 창은 모두 한 창(listWin)의 탭.
//  - 문파원: 명부의 청운 사람들이 마당에 서 있다가 말을 하고, 둘이 주고받고, 가끔 자리를 옮긴다. 영웅이 다가가면 함께 싸운 일을
//    기억해 말한다. 누르면 상태 정보. 새로 그리는 그림은 없다(마을 사람의 그림 lifeActor, 말풍선).
// game.js에는 작은 고리만 있다(ghInit, 문과 나가는 길, 사람 목록, 틱, 그리기, 말 걸기, 메뉴).

import { pick, dayKey, weekKey, hashStr } from './util.js';
import { GUILD_SKILLS, GUILD_MAX, GUILD_ROW_NEED, guildOf, guildCan, guildBuy, guildReset, leagueOf, leagueTier, LEAGUE_TIERS,
  leagueGoals, leagueGoalDef, leagueGoalClaim, leagueGoalReward, warRule, raidAffix } from './league.js';
import { voiced } from './people.js';
import { persLine } from './lines.js'; // (인간군상: 문파원도 저마다의 성격대로 떠든다)

export const GH_AREA = 'clan_gn';
export const GH_TOWN = 'gungnae';
const GUILD = '청운';
// 국내성의 문: 남문 안 두 수로 사이, 울타리 두른 초가의 왼쪽 문 앞 섬돌 (허브의 px)
const GH_DOOR = { x: 2752, y: 3156 };
// 문파관의 사람들 (문파관 맵의 px, 발치): 문주는 본당 앞 화로 사이 융단, 장로는 동쪽 수련관, 창고지기는 서쪽 정자,
// 출전 사범은 큰 마당 십자 단상, 게시판은 남쪽 마당 들머리
const GH_FOLK = {
  gh_master: { x: 1312, y: 316, look: 'gh_master', name: '청운 문주', tab: 'news',
    lines: ['어서 오게. 청운의 터일세.', '문파는 함께 싸운 이들이 지키는 것이지.', '공을 세운 이는 문파가 잊지 않네.', '흑월 놈들이 요즘 부쩍 기세가 오르더군.'] },
  gh_elder: { x: 2352, y: 316, look: 'gh_elder', name: '수련관 장로', tab: 'skill',
    lines: ['공훈을 모아 오면 문파의 무공을 일러 주지.', '윗줄을 다져야 아랫줄이 열리는 법이네.', '서두르지 말게. 기술은 언제든 되돌릴 수 있네.'] },
  gh_keeper: { x: 272, y: 380, look: 'gh_keeper', name: '창고지기', tab: 'store',
    lines: ['오늘 몫은 챙겨 가셨수?', '문파 창고는 하루 한 번 열리오.', '경지가 높을수록 몫도 두둑하지요.'] },
  gh_drill: { x: 1312, y: 1404, look: 'gh_drill', name: '출전 사범', tab: 'out',
    lines: ['출전할 텐가? 이번 주 전장 규칙부터 보게.', '주간 목표를 채우면 공훈이 따라오지.', '레이드도 문파의 이름으로 가는 걸세.'] },
  gh_board: { x: 1552, y: 2300, look: 'gh_board', name: '문파 게시판', tab: 'members',
    lines: ['문파원 명단과 기여 순위가 붙어 있다.'] },
};
const TABS = [['news', '문파 소식'], ['members', '문파원'], ['skill', '문파 기술'], ['out', '출전'], ['store', '창고']];
// 문파원의 기여 (명부엔 함께 싸운 판만 있다): 함께한 판의 공훈 셈(패 4, 승 10)에, 영웅 없이 뛴 판을 급으로 어림한 배수
const TIER_ORDER = ['peak', 'server', 'high', 'upper', 'mid', 'low', 'newbie'];
const TIER_ACT = { peak: 9, server: 7, high: 5.5, upper: 4.2, mid: 3.2, low: 2.4, newbie: 1.6 };
// 창고 하루 몫: 경지마다 전, 배운 문파 기술 단계마다 조금 더; 일류부터 겁화의 파편, 초절정부터 조화의 정수
const STORE = { gold: 1200, perTier: 600, perLv: 80, kalpaAt: 2, essenceAt: 4, coins: 3 };
// 창고 넓히기와 큰 시주 (2026-12-17 사용자 "재화 활용 방안 다 진행해줘": 쓸 곳 없이 쌓이던 레이드주화): 창고를 1~5단 넓히면(레이드주화
// up[단], 합 4만) 하루 지급의 전이 단마다 +gold, 겁화의 파편이 단마다 +1. 큰 시주는 한 주에 한 번 주화 bigCost에 공훈 bigGh
// (레이드 상점 문파 후원 300주화에 5보다 조금 싸게: 후원을 다 한 뒤에 쓰는 몫).
export const GH_STORE_UP = { up: [2000, 4000, 7000, 11000, 16000], gold: 0.2, kalpa: 1, bigCost: 3000, bigGh: 60 };
const CROWD = { n: 18, chat: [3, 6], pair: [13, 21], walk: [6, 11], log: 0.3 };

const IDLE = ['오늘도 출석', '대항전 언제 열려요?', '공훈 조금만 더 모으면 된다', '다들 수고 많아요', '레이드 파티 구해요', '{rival} 문파 또 시비 걸던데',
  '연못 잉어 귀엽네', '문파관 넓어서 좋다', '창고 지급 받으세요~', '오늘 쟁 가실 분?', '기여 순위 올라가는 맛이 있네', 'ㅎㅇ', '잠깐 자리 비워요',
  '수련관 장로님 말씀 길다', '청운 화이팅', '어제 판 진짜 아슬아슬했어요'];
const PAIRS = [
  ['오늘 대항전 몇 시에 가요?', '저녁에 다 모여서 가요'],
  ['이번 주 전장 규칙 {rule}이래요', '그럼 작전 좀 바꿔야겠네요'],
  ['{rival} 애들 요즘 세던데요', '다음엔 우리가 이겨요'],
  ['이번 주 레이드 변주 {affix}네요', '치유 하나 더 데려가요'],
  ['공훈 얼마나 모였어요?', '기술 하나 더 올릴 만큼은요'],
  ['창고 지급 받으셨어요?', '아 깜빡했다 ㅋㅋ'],
  ['같이 사냥 가실 분?', '저요 어디로 가요?'],
  ['장로님이 기술 가르쳐 주신대요', '공훈 모아서 가 봐야겠다'],
  ['{won}', '{wonBack}'],
  ['{hero}님 요즘 자주 보이네요', '대항전마다 나오시더라고요'],
];

let A = null;
export function ghInit(api) { A = api; }
const yt = () => { const M = A.M(); return M && M.ui && M.ui.ytown; };
/** The build has the hall (its map in the manifest: tools/yeon_clanhouse.py, the merge). */
export const ghReady = () => !!(yt() && yt().areas && yt().areas[GH_AREA] && yt().towns && yt().towns[GH_TOWN]);
const member = () => !!A.progress().war; // (청운으로 싸운 적이 있다: game.js HERO_GUILD의 기준 그대로)
const heroCall = () => A.progress().heroName || (A.T() && A.T().cls ? A.T().cls.name : '협객');
const fill = (s, c) => s.replace(/\{(\w+)\}/g, (_, k) => (c[k] !== undefined ? c[k] : ''));

/** The door in 국내성 and the hall's way out, into the town's lists once (game.js townWaysFix). */
export function ghWays(Y) {
  const td = Y.towns && Y.towns[GH_TOWN], a = Y.areas && Y.areas[GH_AREA];
  if (!td || !a || td.doors.some(d => d.to === GH_AREA)) return;
  td.doors.push({ area: td.hub, x: GH_DOOR.x, y: GH_DOOR.y, to: GH_AREA, label: '청운 문파', fixed: true });
  td.exits[GH_AREA] = { x: a.exit.x, y: a.exit.y, fixed: true };
}
/** The hall's people (game.js townFolkAll). */
export function ghFolk(town, td) {
  if (town !== GH_TOWN || !ghReady()) return [];
  const Y = yt();
  return Object.entries(GH_FOLK).filter(([, f]) => Y.folk[f.look]).map(([id, f]) => ({ id, name: f.name, label: f.name, x: f.x, y: f.y, area: GH_AREA, look: f.look,
    line: f.lines[0], lines: f.lines, k: 0 }));
}
/** 말 걸기: the window on the NPC's tab. True when it was one of the hall's. */
export function ghTalk(n) {
  const f = n && GH_FOLK[n.id];
  if (!f) return false;
  openHall(f.tab);
  return true;
}

// ---------------------------------------------------------------- 들어가기
/** 마을 메뉴 「문파」: into the hall from anywhere in town (국내성 first); in the hall, the window. */
export function ghGo() {
  const T = A.T();
  if (!T) return;
  if (!ghReady()) { A.say('문파관 그림이 아직 빌드에 없습니다.', 'sys'); return; }
  if (T.area === GH_AREA) { openHall('news'); return; }
  if (T.town !== GH_TOWN) {
    A.goTown(GH_TOWN);
    if (!A.T() || A.T().town !== GH_TOWN) return;
  }
  const ex = A.townExits()[GH_AREA];
  if (!ex) return;
  A.goArea(GH_AREA, ex.x, ex.y - 40, -1);
  const T2 = A.T(), q = A.townOpenNear(T2.x, T2.y, ex);
  T2.x = q[0]; T2.y = q[1];
  A.audio() && A.audio().play('click');
}
/** Into the hall (game.js goArea, after the bar is named): its name on the bar, its pictures warmed, a word of welcome. */
export function ghArrive(area) {
  const T = A.T();
  if (!T || area !== GH_AREA) return;
  A.setBar('청운 문파관');
  A.picWarm([...A.townPics(area), `ytown/${yt().areas[GH_AREA].obj.sheet}`]);
  A.say(member() ? '청운 문파관에 들어왔습니다.' : '청운 문파관에 들어왔습니다. 대항전에 한 번 나서면 청운의 문파원이 됩니다.', 'sys');
  if (T.gh) T.gh.greet = 1.2;
}

// ---------------------------------------------------------------- 문파원 (명부)
function roster() {
  const P = A.progress().people;
  return (P && P.g && P.g[GUILD]) || [];
}
const tierOf = p => Math.max(0, TIER_ORDER.indexOf(p.t));
/** A member's 기여 (공훈 어림): 함께한 판 몫에 급의 배수, 사람마다 조금 다르게 (늘 같은 값). */
function contrib(p) {
  const base = (p.met || 0) * 4 + (p.w || 0) * 6;
  const k = TIER_ACT[p.t] || 2, j = 0.8 + ((hashStr(p.n + p.id) >>> 0) % 41) / 100;
  return Math.round((base * k + 20 * (6 - tierOf(p))) * j);
}
const ROLE = r => (r === 1 ? '부문주' : r <= 5 ? '1급 문파원' : r <= 15 ? '2급 문파원' : '문파원');
/** Everyone ranked by 기여, the hero among them (its 기여: 공훈 모두 받은 것). */
function ranking() {
  const g = guildOf(A.progress());
  const rows = roster().map(p => ({ p, c: contrib(p) }));
  if (member()) rows.push({ me: true, c: g.got || 0 });
  rows.sort((a, b) => b.c - a.c);
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

// ---------------------------------------------------------------- 창
function openHall(tab = 'news') {
  openHall.tab = tab;
  const pr = A.progress(), g = guildOf(pr);
  const W = A.listWin('청운 문파', `문파 공훈 ${g.gh}, 전 ${(pr.gold || 0).toLocaleString()}`, () => openHall(openHall.tab));
  W.row(TABS.map(([k, n]) => (k === tab ? `<b>[${n}]</b>` : '')).join(''), TABS.filter(([k]) => k !== tab).map(([k, n]) => [n, () => { openHall.tab = k; }]));
  ({ news, members, skill, out, store })[tab](W, pr, g);
  W.show();
  A.audio() && A.audio().play('click');
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function news(W, pr, g) {
  const L = leagueOf(pr), ti = leagueTier(L.pts), Tn = LEAGUE_TIERS[ti], war = pr.war || {};
  W.head('청운 문파');
  if (!member()) {
    W.row('<span>아직 문파원이 아닙니다. 대항전에 한 번 나서면 청운의 이름으로 싸우고, 판마다 문파 공훈이 쌓입니다.</span>', [['대항전 게시판', () => later(() => A.errand('war'))]]);
  } else {
    const R = ranking(), me = R.find(r => r.me);
    W.row(`<b>내 자리: ${ROLE(me.rank)}</b> <small>기여 ${me.c.toLocaleString()}, ${R.length}명 가운데 ${me.rank}위</small><span>기여는 지금까지 받은 문파 공훈입니다. 대항전, 쟁, 주간 목표, 레이드 상점의 문파 후원으로 쌓입니다.</span>`, []);
  }
  W.row(`<b>문파원 ${roster().length + (member() ? 1 : 0)}명</b> <small>오늘 문파관에 ${(A.T() && A.T().gh ? A.T().gh.crowd.length : 0)}명</small><span>리그 경지 <i style="font-style:normal;color:${Tn.col};text-shadow:0 0 1px #000">${Tn.name}</i> (점수 ${L.pts}), 대항전 ${war.played || 0}전 ${war.won || 0}승</span>`, []);
  const log = (L.log || []).slice(0, 5);
  if (log.length) {
    W.head('최근 전적');
    for (const e of log) W.row(`<b>${esc(e.what)}</b> <small>${e.won ? '승리' : '패배'}${e.tier ? `, 기여 ${e.tier}` : ''}</small><span>리그 점수 ${e.d >= 0 ? '+' : ''}${e.d}</span>`, []);
  }
  const ready = member() && GUILD_SKILLS.some(s => guildCan(pr, s.id).ok);
  if (ready) W.row('<span>배울 수 있는 문파 기술이 있습니다.</span>', [['문파 기술', () => { openHall.tab = 'skill'; }]]);
}
function members(W, pr) {
  const R = ranking(), here = new Set((A.T() && A.T().gh ? A.T().gh.crowd : []).map(a => a.person && a.person.id));
  W.head('기여 순위');
  if (!R.length) { W.row('<span>아직 함께 싸운 문파원이 없습니다. 대항전에서 만난 청운 사람들이 여기에 남습니다.</span>', []); return; }
  const cls = id => (A.CLASSES.find(c => c.id === id) || { name: id }).name;
  const shown = R.slice(0, 30);
  const me = R.find(r => r.me);
  if (me && me.rank > 30) shown.push(me);
  for (const r of shown) {
    if (r.me) { W.row(`<b>${r.rank}위 ${esc(heroCall())} (나)</b> <small>${ROLE(r.rank)}</small><span>기여 ${r.c.toLocaleString()}</span>`, [], ''); continue; }
    const p = r.p, T = A.TIERS[p.t] || { name: '', col: '#888' };
    const with_ = [p.met ? `함께 ${p.met}판` : '', p.w ? `함께 이김 ${p.w}` : '', p.rez ? `나를 살림 ${p.rez}` : ''].filter(Boolean).join(', ');
    W.row(`<b>${r.rank}위 ${esc(p.n)}</b> <small>${ROLE(r.rank)}, <i style="font-style:normal;color:${T.col};text-shadow:0 0 1px #000">${T.name}</i> ${cls(p.c)}${here.has(p.id) ? ', 문파관에 있음' : ''}</small><span>기여 ${r.c.toLocaleString()}${with_ ? `, ${with_}` : ''}</span>`, []);
  }
}
function skill(W, pr, g) {
  W.head('문파 기술');
  W.row(`<span>공훈은 판마다(승 10, 패 4, 얻은 리그 점수의 1/5) 쌓이고 시즌이 바뀌어도 남습니다. 둘째 줄은 윗줄 ${GUILD_ROW_NEED[1]}단계, 셋째 줄은 ${GUILD_ROW_NEED[2]}단계부터 열립니다. 기술은 대항전과 쟁에서 우리 문파 모두에게 듭니다.</span>`, []);
  for (const sk of GUILD_SKILLS) {
    const lv = (g.sk && g.sk[sk.id]) || 0, c = guildCan(pr, sk.id), now = sk.per * lv, nx = sk.per * Math.min(GUILD_MAX, lv + 1);
    const desc = lv ? sk.desc(now) : '아직 배우지 않음';
    W.row(`<b>${sk.name}</b> <small>${lv}/${GUILD_MAX}단계</small><span>${desc}${lv < GUILD_MAX ? `. 다음: ${sk.desc(nx)}` : ''}</span>`,
      lv >= GUILD_MAX ? [['최고 단계', null]] : [[c.ok ? `배우기 (공훈 ${c.cost})` : c.why, c.ok && member() ? () => { if (guildBuy(pr, sk.id)) { A.audio() && A.audio().play('levelup'); A.say(`[문파 기술] ${sk.name} ${lv + 1}단계를 익혔습니다.`, 'sys'); } } : null]]);
  }
  const spent = GUILD_SKILLS.reduce((a, s) => a + ((g.sk && g.sk[s.id]) || 0), 0);
  if (spent) W.row('<span>배운 기술을 모두 되돌리고 공훈을 돌려받습니다.</span>', [['초기화', () => { guildReset(pr); A.say('문파 기술을 초기화했습니다. 공훈을 모두 돌려받았습니다.', 'sys'); }]]);
}
function out(W, pr) {
  const r = warRule(), af = raidAffix();
  W.head('이번 주 전장');
  W.row(`<b>${r.name}</b><span>${r.desc}</span>`, [['대항전 게시판', () => later(() => A.errand('war'))]]);
  if (af) W.row(`<b>레이드 변주 ${af.name}</b><span>${af.desc}. 이기면 레이드주화 +${Math.round(af.rew * 100)}%</span>`, [['레이드', () => later(() => A.errand('raid'))]]);
  const w = leagueGoals(pr);
  W.head(`리그 주간 목표 ${w.claimed.length}/${w.list.length}`);
  for (const id of w.list) {
    const gd = leagueGoalDef(id), have = Math.min(gd.need, w.c[id] || 0), done = w.claimed.includes(id);
    W.row(`<b>${gd.text}</b> <small>${have}/${gd.need}</small><span>${leagueGoalReward(gd)}</span>`,
      [[done ? '받음' : have >= gd.need ? '받기' : '진행 중', !done && have >= gd.need ? () => { const got = leagueGoalClaim(pr, id); if (got) { A.audio() && A.audio().play('chest'); A.say(`[리그 주간 목표] ${got.text}: ${leagueGoalReward(got)}`, 'sys'); } } : null]]);
  }
}
/** Today's share from the 문파 창고: by the league 경지 and the 문파 기술 learnt. */
function storeShare(pr) {
  const ti = leagueTier(leagueOf(pr).pts), g = guildOf(pr), lv = GUILD_SKILLS.reduce((a, s) => a + ((g.sk && g.sk[s.id]) || 0), 0);
  const mats = {};
  if (ti >= STORE.kalpaAt) mats.kalpa = 1 + (ti >= 5 ? 1 : 0);
  if (ti >= STORE.essenceAt) mats.essence = 1;
  const up = storeLv(pr);
  if (up) mats.kalpa = (mats.kalpa || 0) + GH_STORE_UP.kalpa * up;
  return { gold: Math.round((STORE.gold + STORE.perTier * ti + STORE.perLv * lv) * (1 + GH_STORE_UP.gold * up)), coins: STORE.coins, mats };
}
/** 창고 단 (0~5). */
const storeLv = pr => Math.max(0, Math.min(GH_STORE_UP.up.length, (pr.ghStore && pr.ghStore.lv) || 0));
function store(W, pr) {
  const st = pr.ghStore || {}, today = dayKey(), got = st.day === today, r = storeShare(pr);
  const what = [`전 ${r.gold.toLocaleString()}`, `레이드주화 ${r.coins}`, ...Object.entries(r.mats).map(([k, n]) => `${(A.MATS[k] || { name: k }).name} ${n}`)].join(', ');
  W.head('문파 창고');
  W.row(`<b>오늘의 문파 지급</b> <small>${got ? '오늘 받음' : member() ? '받을 수 있음' : '대항전에 나서면 문파원'}</small><span>${what}. 하루 한 번, 리그 경지가 높고 문파 기술을 많이 배울수록 늘어납니다.</span>`,
    [[got ? '내일 다시' : !member() ? '문파원만' : '받기', !got && member() ? () => {
      pr.ghStore = { ...st, day: today, n: (st.n || 0) + 1 };
      A.payReward(r, '문파 창고');
      A.audio() && A.audio().play('chest');
    } : null]]);
  W.row(`<span>지금까지 ${st.n || 0}번 받았습니다. 레이드주화를 공훈으로 바꾸는 문파 후원은 레이드 상점에 있습니다.</span>`, []);
  const U = GH_STORE_UP, lv = storeLv(pr), coins = pr.coins || 0, cost = U.up[lv];
  W.head(`창고 넓히기 (${lv}/${U.up.length}단, 레이드주화 ${coins.toLocaleString()}개)`);
  W.row(`<b>${lv < U.up.length ? `${lv + 1}단으로` : '끝까지 넓힘'}</b> <small>지금 전 +${Math.round(U.gold * lv * 100)}%, ${(A.MATS.kalpa || { name: '겁화의 파편' }).name} +${U.kalpa * lv}</small><span>${lv < U.up.length ? `레이드주화 ${cost.toLocaleString()}개. 하루 지급의 전 +${Math.round(U.gold * (lv + 1) * 100)}%, ${(A.MATS.kalpa || { name: '겁화의 파편' }).name} +${U.kalpa * (lv + 1)}` : `하루 지급의 전 +${Math.round(U.gold * lv * 100)}%, ${(A.MATS.kalpa || { name: '겁화의 파편' }).name} +${U.kalpa * lv}`}</span>`,
    [[lv >= U.up.length ? '최고 단' : !member() ? '문파원만' : coins >= cost ? '넓히기' : '주화 모자람', lv < U.up.length && member() && coins >= cost ? () => {
      pr.coins -= cost;
      pr.ghStore = { ...(pr.ghStore || {}), lv: lv + 1 };
      A.audio() && A.audio().play('levelup');
      A.say(`[문파 창고] ${lv + 1}단으로 넓혔습니다. 레이드주화 ${cost.toLocaleString()}개를 썼습니다.`, 'sys');
    } : null]]);
  const wk = weekKey(), bigDone = pr.ghStore && pr.ghStore.bigWk === wk, g = guildOf(pr);
  W.row(`<b>큰 시주</b> <small>${bigDone ? '이번 주에 함' : '한 주에 한 번'}</small><span>레이드주화 ${U.bigCost.toLocaleString()}개로 문파 공훈 ${U.bigGh} (지금 ${g.gh})</span>`,
    [[bigDone ? '다음 주' : !member() ? '문파원만' : coins >= U.bigCost ? '시주' : '주화 모자람', !bigDone && member() && coins >= U.bigCost ? () => {
      pr.coins -= U.bigCost;
      pr.ghStore = { ...(pr.ghStore || {}), bigWk: wk };
      g.gh += U.bigGh;
      g.got = (g.got || 0) + U.bigGh;
      A.audio() && A.audio().play('chest');
      A.say(`[문파 창고] 큰 시주를 했습니다. 문파 공훈 +${U.bigGh} (지금 ${g.gh})`, 'sys');
    } : null]]);
}
const later = f => setTimeout(() => { const t = document.querySelector('#trade'); if (t) t.hidden = true; f(); }, 0);

// ---------------------------------------------------------------- 마당의 문파원
function spots(T) {
  const a = yt().areas[GH_AREA], t = a.tile, ob = a.obj, out = [];
  const npc = Object.values(GH_FOLK), ex = a.exit;
  for (let r = 4; r < a.rows - 3; r++) for (let c = 2; c < a.cols - 2; c++) {
    if (a.walk[r][c] !== '.' || a.walk[r - 1][c] !== '.' || a.walk[r + 1][c] !== '.' || a.walk[r][c - 1] !== '.' || a.walk[r][c + 1] !== '.') continue;
    const x = c * t + t / 2, y = r * t + t - 4;
    if (npc.some(f => Math.abs(f.x - x) < 70 && Math.abs(f.y - y) < 60)) continue;
    if (Math.abs(x - ex.x) < 90 && y > ex.y - 220) continue; // (들머리와 대문 길은 비워 둔다)
    if (Math.abs(x - 1312) < 40 && r < 40) continue; // (본당 오르는 계단 길)
    // (나무나 전각에 가려지지 않는 자리)
    if (ob.at.some(([i, ox, oy, foot]) => { const R = ob.rects[i]; return foot > y && x > ox + 8 && x < ox + R[2] - 8 && y - 40 > oy && y - 40 < oy + R[3]; })) continue;
    out.push([x, y]);
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  // (마당 가운데와 남쪽 뜰을 먼저: 넓은 터 구석에 흩어지지 않게)
  const mid = ([x, y]) => { const c = x / t, r = y / t; return c >= 18 && c <= 63 && r >= 9 && r <= 80; };
  return [...out.filter(mid), ...out.filter(s => !mid(s))];
}
function makeCrowd(T) {
  const L = { crowd: [], chatT: 2.5, pairT: 9, walkT: 7, greet: 1.2, seq: [] };
  const all = spots(T), used = [];
  const free = (x, y) => !used.some(([ux, uy]) => Math.hypot(ux - x, uy - y) < 70);
  const ok = id => A.CLASSES.some(c => c.id === id && !c.hidden) && A.M().yhero2 && A.M().yhero2[id];
  // (자주 함께한 사람부터, 나머지는 섞어서: 늘 같은 얼굴만 있지 않게)
  const rs = roster().filter(p => ok(p.c)).slice().sort((x, y) => (y.met || 0) - (x.met || 0));
  const pool = [...rs.slice(0, 6), ...rs.slice(6).sort(() => Math.random() - 0.5)].slice(0, CROWD.n);
  const n = pool.length || 8;
  // (두셋씩 모여 선다: 한 자리를 잡고 그 곁 자리를 이어 잡는다)
  const groups = [];
  let g = null;
  for (let i = 0; i < n && all.length; i++) {
    let k = -1;
    if (g && g.length < g.size) k = all.findIndex(([x, y]) => free(x, y) && Math.hypot(x - g[0].x, y - g[0].y) < 110);
    if (k < 0) { k = all.findIndex(([x, y]) => free(x, y) && !used.some(([ux, uy]) => Math.hypot(ux - x, uy - y) < 220)); g = null; }
    if (k < 0) k = all.findIndex(([x, y]) => free(x, y));
    if (k < 0) break;
    const [x, y] = all.splice(k, 1)[0];
    used.push([x, y]);
    if (!g) { g = []; g.size = Math.random() < 0.5 ? 2 : 3; groups.push(g); }
    const p = pool[i];
    let a;
    if (p) {
      const ti = tierOf(p), lk = A.lifeLook(ti, p.c);
      a = A.lifeActor('hero', { cls: lk.cls, gear: lk.gear, tierI: ti, name: p.n, guild: GUILD, voice: p.v, person: p });
    } else a = A.lifeActor('hero', { guild: GUILD }); // (명부가 빈 새 저장: 처음 보는 청운 사람들)
    a.x = x; a.y = y;
    a.fdx = a.mdx = 0; a.fdy = a.mdy = Math.random() < 0.7 ? 1 : -1;
    a.ghHome = [x, y];
    L.crowd.push(a);
    g.push(a);
  }
  // (모인 사람끼리 마주 본다)
  for (const G of groups) if (G.length > 1) {
    const cx = G.reduce((s, o) => s + o.x, 0) / G.length, cy = G.reduce((s, o) => s + o.y, 0) / G.length;
    for (const a of G) {
      const dx = cx - a.x, dy = cy - a.y;
      if (Math.abs(dx) > Math.abs(dy)) { a.fdx = a.mdx = Math.sign(dx); a.fdy = a.mdy = 0; } else { a.fdx = a.mdx = 0; a.fdy = a.mdy = Math.sign(dy) || 1; }
    }
  }
  L.spots = all;
  return L;
}
function ctxWords() {
  const pr = A.progress(), L = leagueOf(pr), last = (L.log || [])[0], af = raidAffix();
  return {
    rival: pick(['흑월', '백야', '창천']), rule: warRule().name, affix: af ? af.name : '분노', hero: heroCall(),
    won: last ? (last.won ? `어제 ${last.what} 이긴 거 봤어요?` : `어제 ${last.what} 아쉬웠네요`) : '요즘 대항전 어때요?',
    wonBack: last ? (last.won ? '문주님 기분 좋으시겠다' : '다음엔 꼭 이겨요') : '다들 열심이에요',
  };
}
function sayOf(a, text, t = 2.6) {
  if (!text) return;
  const v = voiced(a, text);
  A.lifeSay(a, v, t);
  if (Math.random() < CROWD.log) A.say(`[문파] ${a.name}: ${v}`, 'party');
}
/** A member's word to the hero coming near: what it remembers of the fights together, else a greeting. */
function nearLine(a) {
  const p = a.person, h = heroCall();
  if (!member()) return pick(['문파관 구경 오셨어요?', '청운에 들어오실 생각 있으세요?', '대항전 한 번 같이 가요']);
  if (p && p.rez) return pick(['그때 살려 주신 거 아직 기억해요', `${h}님 덕에 그 판 살았죠`]);
  if (p && p.w) return pick([`${h}님! 같이 이긴 판이 벌써 ${p.w}번이네요`, '다음 대항전도 같이 가요', `오 ${h}님 오셨다`]);
  if (p && p.met) return pick([`${h}님 지난번에 같이 싸웠죠? 반가워요`, '그때 고생 많으셨어요']);
  return A.heroReactLine(a);
}
function walkTo(a, x, y) {
  const m = yt().areas[GH_AREA], t = m.tile;
  const F = A.lifeFlow(m, Math.floor(x / t), Math.floor((y - 2) / t), 40), c = Math.floor((a.y - 2) / t) * m.cols + Math.floor(a.x / t);
  if (F.dist[c] < 0) return false;
  const way = A.lifeWay(F, m, c);
  if (way.length < 2) return false;
  a.way = way.slice(1); a.moving = true;
  return true;
}
/** The hall's life, each frame the hero is in it (game.js updateTown). */
export function ghTick(dt) {
  const T = A.T();
  if (!T || T.area !== GH_AREA || !ghReady()) return;
  if (!T.gh) T.gh = makeCrowd(T);
  const L = T.gh, C = L.crowd;
  if (L.greet > 0 && (L.greet -= dt) <= 0) {
    const a = C.filter(o => !o.say).sort((x, y) => Math.hypot(x.x - T.x, x.y - T.y) - Math.hypot(y.x - T.x, y.y - T.y))[0];
    if (a) sayOf(a, member() ? pick([`${heroCall()}님 오셨어요?`, '어서 와요~', 'ㅎㅇ', '오 반가워요']) : '손님이 오셨네', 2.6);
  }
  for (let i = L.seq.length - 1; i >= 0; i--) if ((L.seq[i].t -= dt) <= 0) L.seq.splice(i, 1)[0].f();
  const idle = () => C.filter(o => !o.moving && !o.say && !o.ghBusy);
  if ((L.chatT -= dt) <= 0) {
    L.chatT = CROWD.chat[0] + Math.random() * (CROWD.chat[1] - CROWD.chat[0]);
    const a = pick(idle());
    if (a) { sayOf(a, persLine('guild', a, null, 0.35) || fill(pick(IDLE), ctxWords()), 2.4); if (Math.random() < 0.3) { a.poseT = 0.3; a.cast = true; } }
  }
  if ((L.pairT -= dt) <= 0) {
    L.pairT = CROWD.pair[0] + Math.random() * (CROWD.pair[1] - CROWD.pair[0]);
    const I = idle(), a = pick(I), b = a && I.filter(o => o !== a).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y))[0];
    if (a && b) {
      const w = ctxWords(), pr = PAIRS.filter(p => member() || !p[0].includes('{hero}')), p = pick(pr);
      a.ghBusy = b.ghBusy = true;
      A.lifeFace(a, b); A.lifeFace(b, a);
      sayOf(a, fill(p[0], w), 2.8);
      L.seq.push({ t: 2.4, f: () => sayOf(b, fill(p[1], w), 2.6) });
      L.seq.push({ t: 5.4, f: () => { a.ghBusy = b.ghBusy = false; } });
    }
  }
  if ((L.walkT -= dt) <= 0) {
    L.walkT = CROWD.walk[0] + Math.random() * (CROWD.walk[1] - CROWD.walk[0]);
    const a = pick(idle().filter(o => Math.hypot(o.x - T.x, o.y - T.y) > 60));
    const s = a && L.spots.find(([x, y]) => Math.hypot(x - a.x, y - a.y) < 420 && Math.hypot(x - a.x, y - a.y) > 90 && !C.some(o => Math.hypot(o.x - x, o.y - y) < 60));
    if (s && walkTo(a, s[0], s[1])) { L.spots.splice(L.spots.indexOf(s), 1); L.spots.push([a.x, a.y]); }
  }
  for (const a of C) {
    if (a.moving) A.lifeMove(a, dt);
    if (a.say && (a.sayT += dt) > a.sayLen) a.say = null;
    a.poseT = Math.max(0, (a.poseT || 0) - dt);
    const near = Math.abs(a.x - T.x) < 60 && Math.abs(a.y - T.y) < 46;
    if (near && !a.reacted && !a.moving && !a.ghBusy) { a.reacted = true; A.lifeFace(a, T); if (!a.say) sayOf(a, nearLine(a), 2.6); }
    else if (!near && a.reacted && Math.hypot(a.x - T.x, a.y - T.y) > 260) a.reacted = false;
  }
}
/** A member standing still is not walked through (game.js townBlocked). */
export function ghBlocks(x, y) {
  const T = A.T();
  return !!(T && T.area === GH_AREA && T.gh && T.gh.crowd.some(n => !n.moving && Math.abs(n.x - x) < 14 && y > n.y - 14 && y < n.y + 6));
}
/** The members for a tap (살펴보기) and the tests. */
export function ghPeople() {
  const T = A.T();
  return T && T.area === GH_AREA && T.gh ? T.gh.crowd.filter(a => a.kind === 'hero' && !a.gone) : [];
}

// ---------------------------------------------------------------- 그리기
let objBodies = null;
/** The members and the tall objects among the bodies drawn by their feet (game.js drawTown). Only those near the screen. */
export function ghBodies(bodies, camX, camY, VW, VH) {
  const T = A.T();
  if (!T || T.area !== GH_AREA || !ghReady()) return;
  if (T.gh) for (const a of T.gh.crowd) bodies.push(a);
  const ob = yt().areas[GH_AREA].obj;
  if (!objBodies) objBodies = ob.at.map(([i, x, y, foot]) => {
    const R = ob.rects[i];
    return { y: foot, gx: x, gy: y, gw: R[2], gh: R[3], ghDraw: () => { const im = A.pic(`ytown/${ob.sheet}`); if (im && im.width) A.ctx.drawImage(im, R[0], R[1], R[2], R[3], x, y, R[2], R[3]); } };
  });
  for (const o of objBodies) if (o.gx < camX + VW && o.gx + o.gw > camX && o.gy < camY + VH && o.gy + o.gh > camY) bodies.push(o);
}

// ---------------------------------------------------------------- 시험
if (typeof window !== 'undefined') {
  window.__gh = {
    go: () => ghGo(), open: t => openHall(t), ready: () => ghReady(), people: () => ghPeople().map(a => [a.name, a.cls && a.cls.id, Math.round(a.x), Math.round(a.y), a.say || '']),
    rank: () => ranking().slice(0, 10).map(r => [r.me ? '나' : r.p.n, r.c, r.rank]), share: () => storeShare(A.progress()),
  };
}
