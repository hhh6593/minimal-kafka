// 문파 리그 · 주간 전장 규칙 (엔드게임 2026-11-28, docs/9cha_rules.md "엔드게임 심층 분석·설계").
//
// Every 사냥터 cleared, the 대항전 and the 「쟁」 are what is left to play, and they had no ladder: a war won or lost paid
// the same 성물 and left nothing to climb. Here, with no other file's state:
// - 리그 점수 (명성): a war or a 「쟁」 moves it (won/lost, the hero's tier S~C, a run of wins, the day's first win),
//   seven 무림 경지 from 삼류 to 현경 by it; a 경지 reached the first time in a season pays at once, the season's best
//   pays at its end. A season is four weeks (the 괴력난신's Monday week); at its turn the points fall back halfway.
//   A loss at the floor of a 경지 does not take it away (강등 보호) below 일류 — the climb is never lost to one bad war.
// - 주간 전장 규칙: one of five rules a week (the same Monday week) shapes every war and 「쟁」 of that week — the shrines
//   come more often, kills mend, the guild behind fights harder, supply doubles, the commanders stand longer — so the week's
//   wars do not play as the last week's did (the 쐐기돌 어픽스 / 주간 리셋 idea), and its win pays a little more.

import { gwoeWeek } from './data.js';

export const LEAGUE_TIERS = [
  { id: 'samryu', name: '삼류', at: 0, col: '#b8a888' },
  { id: 'iryu', name: '이류', at: 250, col: '#9fd0a0' },
  { id: 'ilryu', name: '일류', at: 600, col: '#8ac8ff' },
  { id: 'jeoljeong', name: '절정', at: 1050, col: '#c89aff' },
  { id: 'chojeol', name: '초절정', at: 1600, col: '#ffb060' },
  { id: 'hwagyeong', name: '화경', at: 2250, col: '#ff7a6a' },
  { id: 'hyeongyeong', name: '현경', at: 3000, col: '#ffd040' },
];
export const SEASON_WEEKS = 4;
/** 무훈 증표 a league fight (leagueApply): a loss `play`, a win `win`, and `tier` a 경지 above 삼류; 무한장 `muhanKo` a knockout to `muhanMax` a run. */
export const MARKS = { play: 2, win: 4, tier: 1, muhanKo: 1, muhanMax: 8 };
/** The season of a week (four of the 괴력난신's weeks). */
export const seasonOf = (week = gwoeWeek()) => Math.floor(week / SEASON_WEEKS);
/** Days left in the season (its last Monday's end). */
export function seasonDaysLeft(now = Date.now()) {
  const week = gwoeWeek(now), end = new Date(2024, 0, 1 + (seasonOf(week) + 1) * SEASON_WEEKS * 7).getTime(); // (현지 자정: gwoeWeek와 같은 기준)
  return Math.max(1, Math.ceil((end - now) / 864e5));
}
export function leagueTier(pts) {
  let i = 0;
  while (i + 1 < LEAGUE_TIERS.length && pts >= LEAGUE_TIERS[i + 1].at) i++;
  return i;
}
// What reaching a 경지 pays the first time in a season, and what the season's best pays at its end.
// (mats: game ids — kalpa 겁화의 파편, essence 조화의 정수, scroll 고문서; coins 레이드주화.)
export const TIER_REWARD = [
  null,
  { gold: 3000, coins: 10, mats: { kalpa: 2 } },
  { gold: 5000, coins: 20, mats: { kalpa: 3, essence: 1 } },
  { gold: 8000, coins: 30, mats: { kalpa: 4, essence: 2 } },
  { gold: 12000, coins: 45, mats: { kalpa: 5, essence: 3, scroll: 1 } },
  { gold: 16000, coins: 60, mats: { kalpa: 6, essence: 4, scroll: 1 }, cos: true },
  { gold: 22000, coins: 80, mats: { kalpa: 8, essence: 5, scroll: 2 }, cos: true },
];
export const SEASON_REWARD = tier => ({ gold: 4000 + 4000 * tier, coins: 15 + 20 * tier, mats: tier >= 3 ? { kalpa: 2 + tier, essence: tier - 1 } : { kalpa: 1 + tier }, cos: tier >= 4 });
/** The title a 경지 gives on the war's board and the results (the season's best). */
export const tierTitle = i => `${LEAGUE_TIERS[i].name} 문파장`;

/** The save's 리그 (pr.league), turned over to this season when a new one has begun (its end paid: pending). */
export function leagueOf(pr, week = gwoeWeek()) {
  const season = seasonOf(week);
  let L = pr.league;
  if (!L) L = pr.league = { season, first: season, pts: 0, peak: 0, streak: 0, played: 0, won: 0, paid: [], log: [], pending: null, day: null, best: 0 };
  if (L.season !== season) {
    // The season's end: its best 경지 is paid (claimed in the board), the points fall back halfway.
    if (L.played) L.pending = { season: L.season, tier: leagueTier(L.peak), reward: SEASON_REWARD(leagueTier(L.peak)) };
    L.best = Math.max(L.best || 0, leagueTier(L.peak));
    L.season = season;
    L.pts = Math.round(L.pts * 0.5);
    L.peak = L.pts;
    L.paid = [];
    L.streak = 0;
    L.played = L.won = 0;
    L.log = [];
  }
  return L;
}

/**
 * The points a war or a 「쟁」 brings: won (+40) or lost (−22); the hero's tier (S +14, A +8, B +2, C −6 — a war
 * lost while carrying it costs little, one won while away gains little), a run of wins (+4 a win, up to +16), the day's
 * first win (+25), the week's rule won (+6). 「쟁」: by place (1위 +40, 2위 +8, 3위 −18) on the same scale.
 * 강등 보호: a loss never takes the points under the floor of the 경지 held, below 일류 (it does from 절정 on, by half).
 */
export function leagueGain(L, o) {
  const parts = [];
  const won = o.place ? o.place === 1 : !!o.win;
  // (통합 대항전: four places, its own points — war.js GRAND_PLACE)
  if (o.place) parts.push([`${o.label || '쟁'} ${o.place}위`, (o.placePts || [0, 40, 8, -18])[o.place] || 0]);
  else parts.push([won ? '승리' : '패배', won ? 40 : -22]);
  const tk = { S: 14, A: 8, B: 2, C: -6 }[o.tier] || 0;
  if (tk) parts.push([`기여 ${o.tier}`, tk]);
  if (won && L.streak >= 1) parts.push([`${L.streak + 1}연승`, Math.min(16, 4 * L.streak)]);
  if (won && o.day && L.day !== o.day) parts.push(['오늘 첫 승', 25]);
  if (won && o.rule) parts.push([`주간 규칙: ${o.rule}`, 6]);
  let delta = parts.reduce((a, p) => a + p[1], 0);
  // (백호 난투, three minutes: 0.7 of a war's points)
  if (o.short) { const d2 = Math.round(delta * 0.7); parts.push(['3분 난투 ×0.7', d2 - delta]); delta = d2; }
  if (delta < 0) {
    const i = leagueTier(L.pts), floor = LEAGUE_TIERS[i].at;
    if (i <= 2 && L.pts + delta < floor) { parts.push(['강등 보호', floor - (L.pts + delta)]); delta = floor - L.pts; }
    else if (i > 2 && L.pts + delta < floor) { const keep = Math.round((floor - (L.pts + delta)) / 2); parts.push(['강등 완충', keep]); delta += keep; }
  }
  return { delta, parts, won };
}

/** Into the save: the points, the run, the 경지 reached (its reward the first time this season). */
export function leagueApply(pr, o) {
  const L = leagueOf(pr);
  const before = L.pts, tBefore = leagueTier(before);
  const g = leagueGain(L, o);
  L.pts = Math.max(0, before + g.delta);
  L.peak = Math.max(L.peak, L.pts);
  L.played++;
  if (g.won) { L.won++; L.streak++; if (o.day) L.day = o.day; } else L.streak = 0;
  const tAfter = leagueTier(L.pts);
  const ups = [];
  for (let i = tBefore + 1; i <= tAfter; i++) if (!L.paid.includes(i)) { L.paid.push(i); ups.push(i); }
  L.log.unshift({ what: o.what, d: g.delta, won: g.won, tier: o.tier || '', t: Date.now() });
  L.log.length = Math.min(L.log.length, 12);
  // 무훈 증표 (사용자 2026-12-10 "명예 리그 보상도 추가"): the points are a standing, not a purse; each fight pays 증표 besides, more
  // a win and more the higher the 경지, for the 무훈 상점 at the smith's (game.js MARK_SHOP).
  const marks = (g.won ? MARKS.win : MARKS.play) + tAfter * MARKS.tier;
  pr.marks = (pr.marks || 0) + marks;
  return { marks, before, after: L.pts, delta: g.delta, parts: g.parts, tBefore, tAfter, ups, streak: L.streak, next: LEAGUE_TIERS[tAfter + 1] || null };
}

// ------------------------------------------------ 주간 전장 규칙
// One a week, in turn (the Monday week), for every 대항전 and 「쟁」 of the week. war.js reads the numbers.
export const WAR_RULES = [
  { id: 'shrine', name: '신단의 주', desc: '전장 신단이 더 자주(45초마다) 깨어나고, 신단의 힘이 1.5배로 오래 간다.', shrineEvery: 45, shrineK: 1.5 },
  { id: 'blood', name: '혈풍', desc: '적을 쓰러뜨린 자는 체력 15%를 되찾고, 처치 점수(백호전, 쟁)가 1.5배.', killHeal: 0.15, killPts: 1.5 },
  { id: 'comeback', name: '역전의 기세', desc: '뒤지는 문파는 점수 차만큼 공격이 강해진다(최대 +15%). 끝까지 알 수 없다.', comeback: 0.15 },
  { id: 'supply', name: '보급 풍년', desc: '보급 상자가 두 배로 나오고, 운반 효과가 1.5배.', crateK: 2, deliverK: 1.5 },
  { id: 'siege', name: '공성 병기', desc: '현무전 충차가 더 튼튼하고 빨리 다시 만들어지며, 백호전, 청룡전, 주작전엔 진영대장이 25% 단단하다.', ramK: 1.5, cmdHpK: 1.25 },
];
/** The week's rule (window.__warRule overrides it for tests). */
export function warRule(week = gwoeWeek()) {
  if (typeof window !== 'undefined' && window.__warRule) return WAR_RULES.find(r => r.id === window.__warRule) || WAR_RULES[0];
  return WAR_RULES[((week % WAR_RULES.length) + WAR_RULES.length) % WAR_RULES.length];
}

// ------------------------------------------------ 문파 성장 트리 (엔드게임 2차, 2026-11-28)
// The league's 경지 is a ladder that falls back every season; this is what stays: 문파 공훈 (pr.guild.gh), earned by every war,
// 난투 and 「쟁」 (more for a win and for the points it brought) and by the league's weekly goals, spent on six 문파 기술 of three
// levels each, in three rows (a row opens once enough levels are learnt in the rows above). Only our guild has them, so each
// is small. At the first numbers (shrine 4 s, rise 0.7 s, ram 8%, supply 10%, tactic 6%, banner 8% a level) all eighteen levels
// took 청룡전 11 of 12 against 3 of 12 with none (a fighting bot; the 25 risen sooner and the 거점 turned faster); now
// 3 of 6 against 4 of 6 (docs/9cha_rules.md, 엔드게임 2차). 초기화 gives everything back, so a build can be tried.
// war.js reads them through guildK.
export const GUILD_SKILLS = [
  { id: 'shrine', row: 0, name: '신단 수호', per: 3, desc: n => `우리가 차지한 신단의 힘이 ${n}초 더 간다` },
  { id: 'rise', row: 0, name: '회생술', per: 0.3, desc: n => `우리 문파가 쓰러진 뒤 ${n.toFixed(1)}초 빨리 일어난다 (영웅 포함, 쟁도)` },
  { id: 'ram', row: 1, name: '공성 장인', per: 0.06, desc: n => `현무전: 우리 충차 체력 +${Math.round(n * 100)}%, 수성에서 적 충차를 ${Math.round(n * 100)}% 빨리 태운다` },
  { id: 'supply', row: 1, name: '보급로', per: 0.06, desc: n => `우리가 나른 보급 상자의 효과 +${Math.round(n * 100)}%` },
  { id: 'tactic', row: 2, name: '분대 전술', per: 0.05, desc: n => `전술 키(집중, 총공격, 후퇴) 대기 −${Math.round(n * 100)}%, 집중한 적에게 피해 +${Math.round(n * 50)}%p` },
  { id: 'banner', row: 2, name: '문파 깃발', per: 0.06, desc: n => `전장과 쟁의 신단을 ${Math.round(n * 100)}%, 거점을 ${Math.round(n * 50)}% 빨리 차지한다` },
];
export const GUILD_MAX = 3;
export const GUILD_COST = [20, 40, 70];
export const GUILD_ROW_NEED = [0, 3, 7];
export function guildOf(pr) {
  const g = pr.guild || (pr.guild = { gh: 0, got: 0, sk: {} });
  g.sk = g.sk || {};
  return g;
}
export const guildLv = (pr, id) => (pr && pr.guild && pr.guild.sk && pr.guild.sk[id]) || 0;
/** Whether the next level of a skill can be learnt: { ok, why, cost }. */
export function guildCan(pr, id) {
  const g = guildOf(pr), s = GUILD_SKILLS.find(x => x.id === id), lv = g.sk[id] || 0;
  if (!s) return { ok: false, why: '없는 기술' };
  if (lv >= GUILD_MAX) return { ok: false, why: '최고 단계', cost: 0 };
  const cost = GUILD_COST[lv];
  const need = GUILD_ROW_NEED[s.row], above = GUILD_SKILLS.filter(x => x.row < s.row).reduce((a, x) => a + (g.sk[x.id] || 0), 0);
  if (above < need) return { ok: false, why: `윗줄 ${need}단계 필요 (${above}/${need})`, cost };
  if (g.gh < cost) return { ok: false, why: `공훈 ${cost} 필요`, cost };
  return { ok: true, cost };
}
export function guildBuy(pr, id) {
  const c = guildCan(pr, id);
  if (!c.ok) return false;
  const g = guildOf(pr);
  g.gh -= c.cost;
  g.sk[id] = (g.sk[id] || 0) + 1;
  return true;
}
/** Every level back as 공훈. */
export function guildReset(pr) {
  const g = guildOf(pr);
  for (const lv of Object.values(g.sk)) for (let i = 0; i < lv; i++) g.gh += GUILD_COST[i];
  g.sk = {};
}
/** The 공훈 a war brings: a win 10, a loss 4, and a fifth of the league points it gained (난투 ×0.7). */
export function guildEarn(pr, o) {
  const g = guildOf(pr);
  let n = (o.won ? 10 : 4) + Math.max(0, Math.floor((o.delta || 0) / 5));
  if (o.short) n = Math.round(n * 0.7);
  g.gh += n;
  g.got += n;
  return n;
}
/** A skill's worth for war.js (its per × level); window.__guild ({id: lv}) overrides the save for tests. */
export function guildK(pr, id) {
  const ov = typeof window !== 'undefined' && window.__guild;
  const lv = ov ? ov[id] || 0 : guildLv(pr, id);
  const s = GUILD_SKILLS.find(x => x.id === id);
  return s ? s.per * Math.min(GUILD_MAX, lv) : 0;
}

// ------------------------------------------------ 리그 주간 목표 (엔드게임 2차)
// Four a week (the Monday week), the same four all week, always one of the 신단 ones; each pays 문파 공훈 and a little 전 or
// 레이드주화, claimed at the 관원's 의뢰판 (game.js) or on the war board. war.js counts them at a war's end (goalsAfter).
export const LEAGUE_GOALS = [
  { id: 'shrine', text: '신단 5개 차지 (우리 문파, 대항전이나 난투)', need: 5, gh: 25, gold: 3000 },
  { id: 'jshrine', text: '쟁 신단 3개 차지', need: 3, gh: 25, gold: 3000 },
  { id: 'ram', text: '충차 3번 막기 (현무 수성에서 부수기)', need: 3, gh: 25, gold: 3000 },
  { id: 'nan', text: '백호 난투 3승', need: 3, gh: 20, gold: 2500 },
  { id: 'win', text: '대항전 5승', need: 5, gh: 30, coins: 20 },
  { id: 'pts', text: '리그 점수 +150', need: 150, gh: 30, coins: 15 },
  { id: 'gate', text: '충차를 성문에 2번 붙이기 (현무 공성)', need: 2, gh: 20, gold: 2500 },
  { id: 'sgrade', text: '대항전이나 쟁에서 기여 S 3번', need: 3, gh: 25, coins: 15 },
];
export const leagueGoalDef = id => LEAGUE_GOALS.find(g => g.id === id);
export function leagueGoals(pr, week = gwoeWeek()) {
  let w = pr.lgoal;
  if (w && w.week === week) return w;
  const rest = LEAGUE_GOALS.filter(g => g.id !== 'shrine' && g.id !== 'jshrine');
  const out = [week % 2 ? 'jshrine' : 'shrine'];
  for (let i = 0; out.length < 4 && i < 20; i++) { const g = rest[((week * 3 + i * 2) % rest.length + rest.length) % rest.length]; if (!out.includes(g.id)) out.push(g.id); }
  w = pr.lgoal = { week, list: out, c: {}, claimed: [] };
  return w;
}
/** Counts into this week's goals (only the week's count); the goals just reached. */
export function leagueGoalBump(pr, adds) {
  const w = leagueGoals(pr), done = [];
  for (const [id, n] of Object.entries(adds)) {
    if (!(n > 0) || !w.list.includes(id)) continue;
    const g = leagueGoalDef(id), was = w.c[id] || 0;
    w.c[id] = was + n;
    if (was < g.need && w.c[id] >= g.need) done.push(g);
  }
  return done;
}
export function leagueGoalsReady(pr) {
  const w = leagueGoals(pr);
  return w.list.map(leagueGoalDef).filter(g => !w.claimed.includes(g.id) && (w.c[g.id] || 0) >= g.need);
}
/** Claim one: its 공훈 into the tree, its 전·주화 into the purse. */
export function leagueGoalClaim(pr, id) {
  const w = leagueGoals(pr), g = leagueGoalDef(id);
  if (!g || w.claimed.includes(id) || (w.c[id] || 0) < g.need) return null;
  w.claimed.push(id);
  const G = guildOf(pr);
  G.gh += g.gh;
  G.got += g.gh;
  pr.gold = (pr.gold || 0) + (g.gold || 0);
  pr.coins = (pr.coins || 0) + (g.coins || 0);
  return g;
}
export const leagueGoalReward = g => [`문파 공훈 ${g.gh}`, g.gold ? `전 ${g.gold.toLocaleString()}` : '', g.coins ? `레이드주화 ${g.coins}` : ''].filter(Boolean).join(', ');

// ------------------------------------------------ 레이드 주간 변주 (엔드게임 3차, 2026-11-28)
// The 대항전's weekly rule for the raids (the 쐐기돌 어픽스 idea): one of five a week (the same Monday week, two weeks off the
// war rule's turn so the two do not move together), on every raid of the week; shown on the raid's card with next week's,
// in the raid's opening chat and its HUD; a raid won under it pays its coins `rew` more. war.js and game.js read the numbers.
// paceK: the boss's blows (its floor, bolts and blasts) that much sooner; addK: its called servants that many more, champ: a
// champion with each call; pool: elemental floors under the raiders every `every` s (3×3 tiles, `life` s, `k` of the life
// a second — the drawn tiles are what burn); bond: 공대원 `n` within `r` tiles → blows ×dmg, blows taken ×taken, alone ×alone;
// iron: the boss takes ×bossTaken but its 무력화 gauge breaks `groK` faster and, broken, it takes ×groTake.
export const RAID_AFFIXES = [
  { id: 'fury', name: '분노', desc: '보스의 장판과 탄, 광역기가 25% 빨리 온다', paceK: 0.8, rew: 0.3 },
  { id: 'surge', name: '쇄도', desc: '보스가 부르는 졸개가 1.6배, 부를 때마다 정예 하나가 함께 온다', addK: 1.6, champ: 1, rew: 0.2 },
  { id: 'element', name: '원소', desc: '10초마다 공대원 발밑에 원소 장판(3×3칸)이 깔려 6초 동안 초당 체력 6%를 태운다. 칸 밖으로 피하라', pool: { every: 10, life: 6, k: 0.06, n: 3 }, rew: 0.2 },
  { id: 'bond', name: '결속', desc: '2칸 안에 공대원 3명 이상과 함께 서면 주는 피해 +6%, 받는 피해 −10%, 아무도 없으면 받는 피해 +20%', bond: { r: 2, n: 3, dmg: 1.06, taken: 0.9, alone: 1.2 }, rew: 0.15 },
  { id: 'iron', name: '철갑', desc: '보스가 받는 피해 −20%. 대신 무력화 막대가 1.3배 빨리 깎이고, 무력화되면 받는 피해 +100%', bossTaken: 0.8, groK: 1.3, groTake: 2, rew: 0.25 },
];
/** The week's raid affix (window.__raidAffix: an id, or 'none' for none — tests). */
export function raidAffix(week = gwoeWeek()) {
  if (typeof window !== 'undefined' && window.__raidAffix) return RAID_AFFIXES.find(r => r.id === window.__raidAffix) || null;
  const n = RAID_AFFIXES.length;
  return RAID_AFFIXES[(((week + 2) % n) + n) % n];
}
/** A line for the raid's card: this week's and next week's. */
export function raidAffixLine(week = gwoeWeek()) {
  const a = raidAffix(week), b = typeof window !== 'undefined' && window.__raidAffix ? null : raidAffix(week + 1);
  return a ? `이번 주 레이드 변주 「${a.name}」: ${a.desc}. 이기면 레이드주화 +${Math.round(a.rew * 100)}%${b && b !== a ? `, 다음 주 「${b.name}」` : ''}` : '';
}

// ------------------------------------------------ 상대 문파의 문파 기술 (엔드게임 3차)
// Our guild's skills climbed with every war (all eighteen levels at some 50~60 wars) while the guilds it met stayed as they
// were: a win rate that only rose. The guilds met at a higher 경지 now have theirs too, as many levels as the 경지 (삼류 0,
// 이류 2, 일류 5, 절정 8, 초절정 11, 화경 14, 현경 18), learnt in the tree's order (each guild ±1 at random).
export const FOE_GUILD_LV = [0, 2, 5, 8, 11, 14, 18];
const FOE_ORDER = ['rise', 'shrine', 'rise', 'shrine', 'rise', 'shrine', 'supply', 'ram', 'supply', 'ram', 'supply', 'ram', 'banner', 'tactic', 'banner', 'tactic', 'banner', 'tactic'];
/** How many levels a foe guild has at our 경지 (tier), ±jitter; window.__foeGuild (a number of levels) overrides. */
export function foeGuildLv(tier, jitter = 0) {
  const ov = typeof window !== 'undefined' && window.__foeGuild !== undefined ? +window.__foeGuild : null;
  if (ov !== null) return Math.max(0, Math.min(18, ov));
  const base = FOE_GUILD_LV[Math.max(0, Math.min(6, tier))];
  return base ? Math.max(0, Math.min(18, base + jitter)) : 0;
}
/** A foe guild's skills of n levels: { id: worth }, as guildK gives ours. */
export function foeGuildK(n) {
  const lv = {};
  for (const id of FOE_ORDER.slice(0, n)) lv[id] = (lv[id] || 0) + 1;
  return Object.fromEntries(GUILD_SKILLS.map(s => [s.id, s.per * Math.min(GUILD_MAX, lv[s.id] || 0)]));
}
