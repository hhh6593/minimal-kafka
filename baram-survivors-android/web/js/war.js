import { hypot, clamp, rand as rnd, pick, shuffle, shuffled, compact, dayKey, meName, particle } from './util.js'; // 공통 도구 (util.js): 거리는 Math.hypot보다 빠름
import { POSE_ANIM } from './pose.js';
import { bossLine, killTitle } from './bosslines.js'; // 보스 알림 문구: 유형별 (2026-12-15)
import { DUEL_BUILD, duelBuildOf } from './muhanrank.js'; // 대회 1:1의 세팅
import { AI_MAX_CP, CAPE_CP_ALLOW } from './aispread.js'; // AI 전투력 분포의 한 곳: 직업의 꼭대기
/** 대회 1:1은 양쪽 다 이만큼 오래 버틴다: 한 판이 15초 안팎에 끝나 세팅도 판정도 드러날 틈이 없었다. */
const DUEL_LONG = 3;
// 사신수 문파대항전: two guilds of twenty, a war for each 사신수 (청룡전 거점 점령, 백호전 대장전,
// 주작전 호위, 현무전 수성/공성), fought on 바람의나라 연's own 사신수 공성전 castles and the 길림 field.
//
// The hunt runs as it always does — the hero, its skills, cards, 필살기, 격 and statuses — and this
// file adds the war around it (game.js calls in where marked "대항전"):
//   - the enemy guild's fighters stand in G.enemies, so every spell of the hero strikes them as it
//     would a monster; the hero's guild stands in G.party. Both are this file's fighters: each a
//     real player's figure of its class (drawYhero2) in its own random gear, with its class's spells.
//   - every AI fighter thinks about eight times a second (staggered across frames): its role
//     (방패 front line, taunts and peels; 치유사 keeps the lowest ally up and backs off when dived;
//     공격수 focuses its squad leader's target and kites; 책사 buffs, curses, captures and carries),
//     falls back when low, and follows its squad's order; each guild's commander gives the four
//     squads their orders from the score and the field, not from the player.
//   - contribution is counted for everyone (damage, healing, damage taken, objectives, kills,
//     assists, revives), weighed by role, and paid out as the war's 사신수 성물 and gold.
//   - 전장 보정: the field is matched to the hero (a fighter's life and blows are in units of the
//     hero's own blow, gear counting at its square root), and the start level is floored.
//   - 레이드 (공대): a raid is fought on the same fighters — the hero and twenty-four raiders against
//     the raid's boss and servants, which stay game.js's monsters (see the 레이드 section).

import { guideSteps, openGuide, guideOpen, closeGuide } from './warguide.js';
import { frameBox, drawLayers, dyeImage, dropCostume, aiCostume, loadCostumes } from './costume.js';
import { raidField, raidSeals, sealGuard } from './abyss.js';
import { AI_TITLES, AI_GRAND_TITLES, titleHtml, titleK } from './titles.js'; // 칭호: the AI's, and the hero's on the boards
import { wbInit, wbReady, wbStart, wbTick, wbInvuln, wbClampHp, wbDraw, wbBody, wbSheets, wbDie, WB_NAME, WB_PHASES } from './worldboss.js'; // 「쟁」 월드 보스
import { banterInit, banterTick, banterKill, banterHeroDown, banterPk, banterPkAs } from './banter.js'; // 판 채팅 (도발·응원·얕봄·우러름)
import { heroCall as heroCallP, peopleInit, peopleBind, peopleOpen, peopleEvent, peopleHeroKill, peopleEnd, peopleRevenge, followUp, voiced, fresh, recent, peopleState, peopleSay, peopleNemesis, peopleNote } from './people.js'; // 사람 명부, 말투, 주고받기 (2026-12-10)
import * as Ln from './lines.js'; // 대사 은행 (docs/9cha_rules.md): the fighters' words by situation, persona and class
import { gwoeWeek, isMend, movesSelf, SIDE_OUGI, MEND_FX, MEND_TUNE, RAID_TASKS, RAID_TASK_DEF, WAR_COMMANDS, GRAND_COMMANDS, WAR_COMMAND_EVERY, WAR_COMMAND_PICK } from './data.js';
import { SPECIAL, specialName, dragonName, cpScale, raidRec, raidRecOn } from './items.js';
import { warResult, warPerk } from './warperks.js'; // 전장 각인: 판 결과의 성물과 성주
import { hasShield, gearName } from './avatar.js';
import { drawMotionFx } from './spellfx.js'; // 무기와 옷의 마법·공격 모션 (2026-12-08)
import { MARKS, LEAGUE_TIERS, TIER_REWARD, leagueOf, leagueTier, leagueApply, seasonOf, seasonDaysLeft, warRule, GUILD_SKILLS, GUILD_MAX, GUILD_COST, guildOf, guildCan, guildBuy, guildReset, guildEarn, guildK, leagueGoals, leagueGoalDef, leagueGoalBump, leagueGoalsReady, leagueGoalClaim, leagueGoalReward, foeGuildLv, foeGuildK, FOE_GUILD_LV, raidAffix } from './league.js';

let A = null; // game.js internals (initWar)
const TILE = 48;
const k2 = (x, y) => x + ',' + y;
const DIR4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
// Twenty-five a side: five squads of five (the squads are only how the AI is organised; the
// commanders send most of them to the same place, so the guild fights as one crowd).
const SQUADS = 5;
// 대규모 전투 (the menu's switch, settings.bigBattle): seven squads a side in a war (35, against 25)
// and seven parties in a raid (35) unless turned off (false); with 'all' also four squads a guild in
// a 「쟁」 (16, against 12). Measured at a quarter of a desktop's speed (4x CPU throttle), a war and a
// raid of 35 keep nine frames in ten at 16.7 ms even where the crowd is thickest; a 「쟁」 of 48 and a
// boss did not (p90 33 ms in three runs of four), so it stays at 12 unless asked for.
// crowdK: how much more the crowd strikes (the boss's life and the PK points are matched to it).
const BIG = { war: 7, raid: 7, jaeng: 4 }, SMALL = { war: SQUADS, raid: SQUADS, jaeng: 3 };
const bigOn = mode => { const b = A.settings().bigBattle; return mode === 'jaeng' ? b === 'all' : b !== false; };
const squadsOf = mode => (bigOn(mode) ? BIG : SMALL)[mode];
// 전장 보정 on the enemy guild (W.foeK), by the hero's 전투력 against the field's middle (FIELD_CP, the mean of the
// guilds' makes, SIDE_MAKES): FOE_HERO of strength for each field's worth over it, within FOE_MIN … FOE_MAX.
// (It was by 승급: +2.4% a 승급 to 5차, the same 1.12 for a hero of 1.7만 as for one of 7.5만 — the first lost
// two wars in three, the second won 9 of 10 청룡전 and its guild took 5 of 6 in every mode: balance runs.)
// By mode (FOE_MODE, on the part over 1): where the war is won on the ground — a 거점 held, the cart's ring — a hero
// that seldom falls counts for most; in the 대장전's race of kills it is one blade among seventy, and a few percent
// decide it (a hero of 7.5만: 청룡전 won 6 of 6 at 1.29 and 1 of 6 at 1.39; 대장전 6 of 6 at 1, 0 of 6 at 1.15: balance runs).
// (FOE_MAX 1.32 → 1.16, 2026-11-28: a strong hero now falls in a war — heroHurtK, heroHealK, the shorter blink — and won
// 2 of 12 at 7.7만 with the old ceiling, 2 of 12 at 1.2 and 12 of 16 at 1.12 with the floor below at 0.9; its own deaths are now the price of its strength, balance runs.)
// (warrank 2026-11-29: 0.25 · 1.06 · 1.16 → 0.1 · 0.98 · 1.1 — the hero is now one fighter of its 전투력 (WAR_FAIR: its
// credit, its life, its holds as an AI's of its 전투력), not a fighter of twice it the foe had to be made up for: at the old
// floor a 3.4만 hero's guild lost 9 of 10 난투.)
const FIELD_CP = cpScale(34500), FOE_HERO = 0.1, FOE_MIN = 0.98, FOE_MAX = 1.1;
// (escort 1.35 → 1.2, 2026-11-28: the strong hero now falls — heroHurtK, heroHealK, the shorter blink — and the cart is
// lost while it lies: 0 of 3 주작전 at 7.7만, balance runs.)
const FOE_MODE = { capture: 10, escort: 8, commander: 5, nanjeon: 16, siege: 1, siege2: 16, bosspk: 1, grand: 8 }; // (maps2b: the five on 연's big fields, 13.4만 자동 won 4 of 4 at the old 1.1, 1.2, 0.25, balance runs; 난투 by its id; the board and the start's line say it: 상대 문파 전력 ×) // (장안성 4: 영웅이 판 가운데를 넘는 만큼 적 문파가 따라 세진다. 1.5에서 13.4만 자동이 6판 중 5판 1위)
// The hero's 전투력 as the war reads it (test: window.__warHeroCp in its place, for the rank and 1:N runs).
const heroCpNow = G => Math.max(1500, window.__warHeroCp || (A.combatPower ? A.combatPower(G.cls) : 3000));
// (전투력 분포 2026-12-05: the field now follows the hero part of the way — FIELD below — so its worth is the hero's 전투력 over
//  the field's own middle, (cp / FIELD.mid)^(1 − FIELD.heroK); FIELD_CP stays for the 1:N test bouts.)
const foeKOf = (cp, mode) => 1 + (clamp(1 + FOE_HERO * (Math.pow(cp / FIELD.mid, 1 - FIELD.heroK) - 1), FOE_MIN, FOE_MAX) - 1) * (FOE_MODE[mode] ?? 1);
/**
 * 문파원의 전투력 분포 (2026-12-05, 사용자 "8만5천 정도 전투력인데 2등이네" · "문파원은 전투력 폭은 최대치가 아닌 거 같네?"): every
 * guild (and 공격대) is drawn about a middle that lies between the server's own (mid) and the hero's 전투력 (heroK of the way, in
 * logs) — mid^(1−heroK) × hero^heroK — times its make's lean (SIDE_MAKES m), spread in logs by lo under it and hi over it
 * (more of the server's crowd lags than leads); a draw past the ceiling is one of the server's best at it (AI_MAX_CP × 0.94~1),
 * the 초절정·절정 heads of the makes (lead) on top as before. A raid's crowd is drawn about its 권장 × raid (its rung's for the
 * older raids) in place of mid: those who come to it. Measured (대항전 35명): a hero of 2만 about 28th, 5만 21st, 8.5만 13th,
 * 12만 4th~5th, the ceiling (12.36만) first by 전투력 — its contribution against fighters of about its own.
 * (It was the six 급's bands by fixed shares, the same for every hero: the guilds' middle 3.5~3.8만, a hero of 8.5만 1st~6th of
 * 35 and of 12만 always 1st, and a raid of 12.1만 drawn about 3.7만.)
 */
const FIELD = { mid: 65000, heroK: 0.62, pkMid: 27000, pkK: 0.55, headMid: 50000, pkMin: 6000, lo: 0.5, hi: 0.24, raid: 0.9, min: 12500, pile: 0.94 };
const ROLES = {
  tank: { name: '방패', desc: '앞줄에서 적을 붙잡고 도발한다. 받은 피해와 막아 낸 공격이 기여도가 된다.', bonus: '체력 +35%, 받는 피해 -20%, 6초마다 주변 적 도발' },
  healer: { name: '치유사', desc: '가장 위태로운 아군을 살린다. 회복량과 부활이 기여도가 된다.', bonus: '회복 +60%, 4초마다 주변 아군 기원, 쓰러진 아군 위에 서면 부활' },
  dps: { name: '공격수', desc: '분대장이 찍은 적을 함께 친다. 피해와 처치가 기여도가 된다.', bonus: '주는 피해 +15%, 처치 경험치 +50%' },
  support: { name: '책사', desc: '거점, 보급, 정찰을 맡고 아군을 보호, 적을 저주한다. 목표 기여가 기여도가 된다.', bonus: '점령 속도 ×2, 보급 운반 감속 없음, 8초마다 보호/저주' },
};
// Which 격 suit a role (gyeok.js GYEOK): tank — struck-procs, wards, drain, holds; healer — the
// 격 that heal or strengthen the party; dps — the heavy blows; support — the statuses that spread.
function gyeokRoles(g) {
  const r = new Set();
  if (!g) return r;
  if (g.on === 'hurt' || g.drain || (g.self && g.self[0] === 'ward')) r.add('tank');
  if (g.heal || g.party) r.add('healer');
  if ((g.dmg >= 3 && !g.st) || (g.self && (g.self[0] === 'power' || g.self[0] === 'pierce')) || g.targets) r.add('dps');
  if (g.st && ['curse', 'despair', 'para', 'stun', 'freeze', 'slow', 'mark', 'poison', 'venom', 'burn'].includes(g.st[0])) r.add('support');
  if (g.st && (g.st[0] === 'stun' || g.st[0] === 'para') && g.on === 'hurt') r.add('tank');
  return r;
}
const REC_GYEOK = {
  tank: ['hyeoncheorong', 'heupyeol', 'ban_stun', 'gijeol'],
  healer: ['maryeongcham', 'jujakbisang', 'cheongsinsok'],
  dps: ['baekmaeng', 'nakroe', 'jiok', 'cheonja', 'yeomryeong'],
  support: ['jeoju', 'jeolmang', 'cheongrin', 'jujakbul', 'mabi', 'honma'],
};

// 사신수 2차 맵 (maps2b, 2026-12-16): the four wars and the 난투 on 연's big fields (tools/yeon_war_maps.py), their points from
// tools/war_maps2/<id>.json (the layouts, kept here as data: sides or roles, points, links, stages, gates). Tiles of 48 px.
const MAPS2 = {
  cheong_baekdu: {"sides":[{"name":"북","spawn":[66,22],"cmd":[62,17],"respawn":[[66,22],[60,24],[72,26]]},{"name":"남","spawn":[70,88],"cmd":[74,92],"respawn":[[70,88],[66,86],[76,86]]}],"flags":[{"id":"n1","name":"북 갈림길","at":[50,45],"home":0},{"id":"n2","name":"북동 고원","at":[90,38],"home":0},{"id":"s1","name":"남 갈림길","at":[50,72],"home":1},{"id":"s2","name":"남서 눈밭","at":[46,94],"home":1},{"id":"c","name":"나무다리","at":[48,62]},{"id":"w","name":"서쪽 얼음여울","at":[24,63]},{"id":"e","name":"녹지 섬","at":[100,62],"isolated":true}],"links":[["n1","c"],["s1","c"],["n1","w"],["s2","w"],["n2","e"],["s1","e"],["n1","n2"],["s1","s2"]],"camp_links":{"0":["n1","n2"],"1":["s1","s2"]},"score":{"per_flag_per_sec":[0,1,2.5,4.5,7,10,14,19],"isolated_k":0.5,"target":900},"neutral":[{"name":"동쪽 다리 보급","kind":"crate","at":[75,56]},{"name":"서쪽 끝 여울 보급","kind":"crate","at":[11,57]},{"name":"북 고원 망루","kind":"scout","at":[40,15]},{"name":"남동 비탈 망루","kind":"scout","at":[98,94]},{"name":"설원 영수(북쪽 둑)","kind":"beast","at":[57,58]},{"name":"설원 영수(남쪽 둑)","kind":"beast","at":[54,65]},{"name":"서북 보급","kind":"crate","at":[30,30]},{"name":"동남 보급","kind":"crate","at":[70,70]}]},
  baekho_castle: {"sides":[{"name":"서","spawn":[22,55],"cmd":[22,26],"respawn":[[22,55],[25,66],[22,40]],"guard":[[20,24],[24,23],[19,28],[24,28]],"hideouts":[[22,26],[41,57],[15,89]]},{"name":"동","spawn":[86,55],"cmd":[88,26],"respawn":[[86,55],[83,66],[88,39]],"guard":[[86,24],[90,24],[86,28],[90,28]],"hideouts":[[88,26],[71,66],[92,92]]}],"routes":{"서 대장 순찰":[[22,26],[22,40],[25,66],[33,65],[41,57],[53,70],[53,85],[35,82],[15,89]],"동 대장 순찰":[[88,26],[88,39],[83,66],[78,61],[71,66],[53,70],[53,85],[75,85],[92,92]]},"altar":{"name":"백호 석상 단(봉화대)","at":[53,33]},"reveal":{"every_sec":45,"show_sec":8,"altar_show_sec":20,"low_hp_show":0.3},"neutral":[{"name":"남문 보급","kind":"crate","at":[53,70]},{"name":"정전 북쪽 보급","kind":"crate","at":[53,21]},{"name":"서 마당 보급","kind":"crate","at":[30,45]},{"name":"동 마당 보급","kind":"crate","at":[78,45]},{"name":"서남 들판 망루","kind":"scout","at":[40,80]},{"name":"동남 들판 망루","kind":"scout","at":[66,80]},{"name":"남문 앞 들판 영수","kind":"beast","at":[53,95]}]},
  jujak_road: {"roles":{"attack":{"spawn":[40,104],"cmd":[42,105],"respawn":[[40,104],[36,102],[44,102]]},"defense":{"spawn":[36,52],"cmd":[36,9],"respawn":[[36,52],[34,54],[38,54]]}},"route":[[40,105],[40,92],[37,85],{"kind":"checkpoint","name":"남쪽 다리","at":[36,80]},[37,74],[28,66],{"kind":"checkpoint","name":"가운데 섬","at":[28,55]},[30,46],[36,42],{"kind":"checkpoint","name":"북쪽 다리","at":[38,36]},[38,30],[37,24],{"kind":"checkpoint","name":"성문 앞 다리","at":[37,17]},[37,12],{"kind":"checkpoint","name":"주작성 문","at":[36,7]}],"stages":[{"to":"남쪽 다리","cp":[36,80],"att":[40,104],"def":[36,52]},{"to":"가운데 섬","cp":[28,55],"att":[37,86],"def":[36,23]},{"to":"북쪽 다리","cp":[38,36],"att":[28,62],"def":[28,10]},{"to":"성문 앞 다리","cp":[37,17],"att":[36,42],"def":[21,7]},{"to":"주작성 문","cp":[36,7],"att":[37,24],"def":[21,7]}],"ambush":[{"name":"서쪽 윗다리","at":[21,27]},{"name":"서쪽 여울 다리","at":[14,44]},{"name":"섬 서쪽 다리","at":[21,55]},{"name":"남서 다리","at":[23,84]},{"name":"동쪽 굽은 다리","at":[51,43]},{"name":"섬 동쪽 다리","at":[48,56]},{"name":"북동 다리","at":[54,32]}],"cart":{"speed_tiles_per_sec":0.9,"ring":3,"back_after_sec":6,"half_sec":150},"neutral":[{"name":"들판 보급","kind":"crate","at":[30,98]},{"name":"들판 보급","kind":"crate","at":[52,92]},{"name":"섬 언덕 보급","kind":"crate","at":[37,62]},{"name":"윗들 보급","kind":"crate","at":[30,40]},{"name":"서쪽 망루","kind":"scout","at":[14,44]},{"name":"동쪽 망루","kind":"scout","at":[58,40]}]},
  hyeonmu_pyeong: {"roles":{"attack":{"spawn":[77,9],"cmd":[77,5],"respawn":[[77,9],[70,10],[84,10]],"rams":[[77,14]]},"defense":{"spawn":[77,88],"cmd":[77,84],"respawn":[[77,88],[72,91],[82,90]],"posts":{"N":[[71,30],[83,30]],"W":[[22,89]],"E":[[135,88]],"S":[[77,141]]}}},"gates":[{"id":"N","name":"외성 북문","rect":[77,24,78,28],"at":[77,23],"inner":[77,29],"hp":1.6},{"id":"W","name":"외성 서문","rect":[15,87,16,90],"at":[13,88],"inner":[18,88],"hp":1.0},{"id":"E","name":"외성 동문","rect":[140,87,144,90],"at":[146,88],"inner":[139,88],"hp":1.0},{"id":"S","name":"외성 남문","rect":[77,149,78,157],"at":[77,158],"inner":[77,147],"hp":0.7},{"id":"iN","name":"내성 북문","rect":[76,63,77,65],"at":[76,62],"inner":[77,67],"sealed_by":"seal","hp":1.2},{"id":"iS","name":"내성 남쪽 쪽문","rect":[75,94,79,97],"at":[77,99],"inner":[77,93],"defense_only":true},{"id":"iSE","name":"내성 동남 쪽문","rect":[99,94,99,97],"at":[99,99],"inner":[99,92],"defense_only":true}],"guardians":[{"name":"서쪽 수호석","at":[50,58]},{"name":"동쪽 수호석","at":[104,58]}],"seals":[{"name":"내성 봉인석","at":[77,59],"needs":["서쪽 수호석","동쪽 수호석"]}],"core":{"name":"현무 석상","at":[77,84]},"neutral":[{"name":"북서 망루","kind":"scout","at":[22,39]},{"name":"북동 망루","kind":"scout","at":[130,40]},{"name":"서쪽 마을 보급","kind":"crate","at":[45,43]},{"name":"동쪽 사당 보급","kind":"crate","at":[107,47]},{"name":"서남 장터 보급","kind":"crate","at":[41,100]},{"name":"동남 마당 보급","kind":"crate","at":[115,96]},{"name":"남쪽 밭 보급","kind":"crate","at":[60,130]},{"name":"남쪽 탑 보급","kind":"crate","at":[97,130]}]},
  nanjeon_wae: {"sides":[{"name":"서","spawn":[8,30],"cmd":[3,40],"respawn":[[8,30],[4,28],[10,42]],"late_respawn":[[22,25],[18,30]]},{"name":"동","spawn":[53,30],"cmd":[58,40],"respawn":[[53,30],[57,28],[51,42]],"late_respawn":[[39,25],[43,30]]}],"zones":[{"t":0,"at":[31,17],"r":34},{"t":30,"at":[31,17],"r":24},{"t":70,"at":[31,17],"r":16},{"t":110,"at":[31,17],"r":10},{"t":140,"at":[31,17],"r":6}],"zone_dps":[0,0.02,0.03,0.05,0.08],"shrines":[{"name":"서북 전각 신단","at":[8,6]},{"name":"동북 전각 신단","at":[53,6]}],"neutral":[{"name":"내성 앞 보급","kind":"crate","at":[30,26]},{"name":"남문 마당 보급","kind":"crate","at":[31,43]},{"name":"북문 마당 보급","kind":"crate","at":[31,5]},{"name":"서쪽 해자길 보급","kind":"crate","at":[17,17]},{"name":"동쪽 해자길 보급","kind":"crate","at":[44,17]}]}
};
const m2At = (id, kind) => MAPS2[id].neutral.filter(n => n.kind === kind).map(n => n.at);
const m2Route = id => MAPS2[id].route.map(r => (Array.isArray(r) ? r : r.at));

// The four wars and the 난투 (WARS.<id>.map: the field; m2: laid out by MAPS2, m2Layout).
export const WARS = {
  cheong: {
    id: 'cheong', name: '청룡전', mode: 'capture', title: '거점 연결', mat: 'sinsu_cheong', sinsu: '청룡', art: 'ui_sinsu_castlebattle_04', pic: 'ui_img_sinsu_4',
    map: 'cheong_baekdu', m2: true,
    desc: '백두산 설원의 일곱 거점. 진영과 이어진 거점만 온전히 점수를 내고, 거점이 많을수록 초당 점수가 크게 뛴다. 먼저 900점이면 승리.',
    more: '거점 하나 1점, 둘 2.5점, 셋 4.5점, 넷 7점 (초당). 진영과 끊긴 거점은 점수 절반에 더 쉽게 뺏긴다. 강둑에 설원 영수가 번갈아 나오고, 잡은 문파는 다음 점령이 두 배 빠르다. 막판에 크게 뒤지면 영수는 뒤진 쪽 둑에.',
    time: 300, target: 900, spawns: MAPS2.cheong_baekdu.sides.map(x => x.spawn), cmds: MAPS2.cheong_baekdu.sides.map(x => x.cmd),
    flags: MAPS2.cheong_baekdu.flags.map(f => f.at), crates: m2At('cheong_baekdu', 'crate'), scouts: m2At('cheong_baekdu', 'scout'), mid: [48, 62],
  },
  baekho: {
    id: 'baekho', name: '백호전', mode: 'commander', title: '대장 추적', mat: 'sinsu_baekho', sinsu: '백호', art: 'ui_sinsu_castlebattle_02', pic: 'ui_img_sinsu_1',
    map: 'baekho_castle', m2: true,
    desc: '백호성. 진영대장이 호위 넷을 데리고 은신처 세 곳을 돈다. 적 대장을 찾아 쓰러뜨리면 그 자리에서 승리.',
    more: '대장은 평소 지도에 없다. 2분 30초부터 45초마다 8초, 체력 30% 아래면 늘 드러난다. 석상 단 봉화대를 잡으면 적 대장이 20초 드러난다. 호위가 둘 쓰러지면 대장이 다음 은신처로 옮긴다. 시간이 끝나면 처치 점수와 대장 체력으로 가른다.',
    time: 300, spawns: MAPS2.baekho_castle.sides.map(x => x.spawn), cmds: MAPS2.baekho_castle.sides.map(x => x.cmd), mid: [54, 55],
    crates: m2At('baekho_castle', 'crate'), scouts: m2At('baekho_castle', 'scout'),
  },
  jujak: {
    id: 'jujak', name: '주작전', mode: 'escort', title: '수레 호위', mat: 'sinsu_jujak', sinsu: '주작', art: 'ui_sinsu_castlebattle_01', pic: 'ui_img_sinsu_3',
    map: 'jujak_road', m2: true,
    desc: '주작성 진입로. 불씨 수레를 다리 넷 너머 주작성 문까지 민다. 2분 30초씩 공수를 바꿔, 더 멀리 민 쪽이 이기고 같으면 더 빨리 민 쪽이 이긴다.',
    more: '수레 둘레 3칸에 공격 측만 있으면 나아간다. 6초 동안 아무도 밀지 않으면 지난 관문까지 천천히 물러난다. 관문을 넘을 때마다 양쪽 부활 자리가 앞으로 옮겨진다. 옆 다리 일곱 곳은 수성의 매복 자리.',
    time: 300, half: 150, path: m2Route('jujak_road'),
    spawnStart: MAPS2.jujak_road.roles.attack.spawn, spawnEnd: MAPS2.jujak_road.roles.defense.spawn, cmdStart: MAPS2.jujak_road.roles.attack.cmd, cmdEnd: MAPS2.jujak_road.roles.defense.cmd,
    crates: m2At('jujak_road', 'crate'), scouts: m2At('jujak_road', 'scout'),
  },
  hyeonmu: {
    id: 'hyeonmu', name: '현무전', mode: 'siege2', title: '성문 돌파', mat: 'sinsu_hyeonmu', sinsu: '현무', art: 'ui_sinsu_castlebattle_03', pic: 'ui_img_sinsu_2',
    map: 'hyeonmu_pyeong', m2: true,
    desc: '평양성. 외성 문 하나를 깨고, 수호석 둘과 봉인석을 부숴 내성 북문을 연 뒤 현무 석상을 부순다. 3분씩 공수를 바꾼다.',
    more: '석상을 부수면 그 자리에서 승리. 아니면 더 깊이 들어간 쪽, 같으면 더 빨리 간 쪽이 이긴다. 북문은 단단하고 남문은 약하다. 깬 문과 부순 수호석 앞으로 공격 부활 자리가 옮겨진다. 내성 쪽문 둘은 수성만 지난다.',
    time: 360, half: 180, crates: m2At('hyeonmu_pyeong', 'crate'), scouts: m2At('hyeonmu_pyeong', 'scout'), mid: [77, 45],
  },
  // 백호 난투 (엔드게임 2026-11-28): a short war for a short sitting, ten a side for three minutes; first to 70 kill points, or the
  // 진영대장 felled. Its pay and its league points are 0.6 / 0.7 of a war's (league.js leagueGain short). (maps2b: on 연's 왜성
  // 마당, the ring closing in from 0:30, MAPS2.nanjeon_wae.zones)
  nanjeon: {
    id: 'nanjeon', name: '백호 난투', mode: 'commander', title: '3분 난투', mat: 'sinsu_baekho', sinsu: '백호', art: 'ui_sinsu_castlebattle_02', pic: 'ui_img_sinsu_1', short: true,
    map: 'nanjeon_wae', m2: true,
    desc: '왜성 마당에서 10 대 10으로 3분. 처치 점수 70점을 먼저 따거나 적 진영대장을 쓰러뜨리면 승리. 싸울 곳이 점점 좁아진다.',
    more: '30초부터 붉은 테 밖에 서 있으면 체력이 깎이고, 테는 갈수록 좁아지고 아파진다. 1분 50초부터 부활 자리가 마당 안쪽으로 옮겨진다. 양쪽 전각에 신단. 보상은 대항전의 0.6배, 리그 점수는 0.7배.',
    time: 180, squads: 2, kills: 70, spawns: MAPS2.nanjeon_wae.sides.map(x => x.spawn), cmds: MAPS2.nanjeon_wae.sides.map(x => x.cmd), mid: [31, 22],
    crates: m2At('nanjeon_wae', 'crate'), scouts: [],
  },
  // 통합 대항전 (2026-11-30): the four wars in one — four guilds of fifteen on the whole walled 백호성 (tools/yeon_war.py
  // 'grand'): 현무's gates, 백호's melee, 주작's escort, 청룡's hold. Its rules and AI at the 통합 대항전 section below
  // (GRAND, grandSetup); its pay a war's, its 성물 the week's 신수 (GRAND_MATS), its league points by place (GRAND_PLACE).
  grand: {
    id: 'grand', name: '장안성 쟁탈전', mode: 'grand', grand: true, title: '보급지, 다리, 옥좌', sinsu: '사신수', art: 'ui_sinsu_castlebattle_02', pic: 'ui_img_sinsu_1',
    get mat() { return GRAND_MATS[((gwoeWeek() % 4) + 4) % 4]; }, map: 'jangan',
    desc: '네 문파가 장안성을 두고 싸운다. 보급지를 잇고, 해자 다리의 봉인석을 깨고, 내궁 옥좌를 지키면 승리.',
    more: '네 문파 15명씩, 8분. 1국면 보급지 여섯 곳(곳마다 효과, 진영과 이어져야 온전), 2국면 해자 다리 봉인석(깬 문파만 통과)과 영수, 3국면 옥좌(혼자 3초면 차지, 내리 60초 지키면 승리, 5분부터 짧아짐). 여의주를 제단에 바치면 큰 점수. 사기, 부활권, 패왕의 표식, 역전 현상금. 명령과 책략 2번, 적 문파장과 일기토. 리그 점수는 순위로 (1위 +40, 2위 +12, 3위 -8, 4위 -20).',
    time: 480, squads: 3, size: 5, payK: 1.3, crates: [], scouts: [],
  },
};
const GUILDS = [['청운', '#7cf08a'], ['흑월', '#ff7a6a']];
const NAMES = ['바람', '달빛', '청운', '흑풍', '은월', '화랑', '검성', '설화', '무영', '천둥', '소나기', '별빛', '유성', '태양', '한울', '가람',
  '누리', '도담', '라온', '미르', '새벽', '아라', '온새', '하늘', '해솔', '초롱', '다온', '구름', '이슬', '바다', '청풍', '백야',
  '흑룡', '적토', '청솔', '단비', '보라', '나래', '여울', '하람', '서리', '모래', '돌개', '불꽃', '매화', '노을'];
// 바람의나라 같은 이름: 순우리말 이름이거나 한 글자씩 짝지은 무협 이름(청룡·흑풍·설검 …); 기호 없이.
const NAME_PRE = ['청', '흑', '백', '적', '은', '금', '설', '월', '풍', '화', '뇌', '현', '비', '천', '무', '혈', '야', '광', '운', '진'];
const NAME_SUF = ['룡', '호', '풍', '월', '검', '랑', '령', '운', '영', '혼', '객', '협', '선', '도', '랑', '봉', '성', '휘'];
const TAGS = ['', '', '', '', '', '', '이', '아', '2', '7'];
const baseName = () => Math.random() < 0.55 ? pick(NAMES) + pick(TAGS) : pick(NAME_PRE) + pick(NAME_SUF) + (Math.random() < 0.25 ? pick(['', '이', '아']) : '');
/** An AI fighter's name, as the wars name them (마을 살림: the town's passers-by read like other players). */
export function aiName() { return baseName(); }
/** The same, drawn from a given random source (무한장 명예 순위: the roster made once from a fixed seed). No 기호, no number tag. */
export function aiNameR(r) {
  const at = a => a[Math.floor(r() * a.length)];
  return r() < 0.55 ? at(NAMES) + at(['', '', '', '', '이', '아']) : at(NAME_PRE) + at(NAME_SUF) + (r() < 0.25 ? at(['', '이', '아']) : '');
}

// What each class does on the field: its plain blow, its spread spell, its great one; ranged or not.
// Classes another session adds fall back to their own spells by kind (kitFor).
const KITS = {
  warrior: { range: 1, basic: [null, 1.0, 1.1], aoe: ['w_tiger', 1.7, 6], ult: ['w_roar', 4.2, 17], buff: 'w_buff' },
  rogue: { range: 1, basic: ['r_blink', 1.05, 1.0], aoe: ['r_dance', 1.5, 6], ult: ['r_ult', 4.5, 18], stealth: 'r_stealth' },
  mage: { range: 5, basic: ['m_fire', 1.0, 1.25], aoe: ['m_para', 0.8, 8], ult: ['m_ult', 4.0, 18], curse: 'm_curse' },
  poet: { range: 5, basic: ['p_orb', 0.55, 1.4], aoe: ['m_curse', 0.4, 8], ult: ['p_ult', 0, 22], heal: 'c_heal', group: 'p_sky' },
  archer: { range: 5, basic: ['a_shot', 1.0, 1.0], aoe: ['a_bomb', 1.5, 6.5], ult: ['a_aim', 4.0, 14] },
};

let SK = null; // SKILLS
/** The 전사's class (a commander, classless, sweeps with its 백호참). */
const WARRIOR = () => A.CLASSES.find(c => c.id === 'warrior');
const CLOSE_KIT = new Set(['lancer', 'monk', 'dokkaebi', 'reaper', 'celestial']);
// The classes whose blows are their weapon's (blade, spear, fist, bow): the attack clip, not the cast.
const STRIKERS = new Set(['warrior', 'rogue', 'lancer', 'monk', 'dokkaebi', 'reaper', 'archer']);
/** The pose of a fighter's blow: its weapon's swing, a caster's cast (the 천인's plain blow a strike, its spells cast). */
const blowPose = (b, spell) => (STRIKERS.has(b.cls.id) || (!spell && b.cls.id === 'celestial') ? 'attack' : 'cast');
/** A war 궁사's flying arrow: 연's own, else the old site's (53, 활쏘기). */
const ARROW = () => (A.M().fx.k_a_shot ? 'k_a_shot' : '53');
/** A class's spells ([id, def] in SK's order), sorted out of SK once a war (newWar): kitFor, partyKit and aiKit each went
 *  through every spell there is for each of a war's seventy fighters (some 250 ms of a 통합 대항전's setup at a phone's speed). */
let skByCls = null;
function skOfCls(clsId) {
  if (!skByCls) { skByCls = new Map(); for (const e of Object.entries(SK)) { const c = e[1] && e[1].cls; if (!skByCls.has(c)) skByCls.set(c, []); skByCls.get(c).push(e); } }
  return skByCls.get(clsId) || [];
}
function kitFor(cls) {
  if (KITS[cls.id]) return KITS[cls.id];
  const mine = skOfCls(cls.id).filter(([, d]) => d.fx);
  // Its blows: damage spells only (a 기원 is never a blow, whatever numbers it carries).
  const hit = mine.filter(([, d]) => d.dmg && !isMend(d) && d.kind !== 'ult').sort((a, b) => (a[1].req || 1) - (b[1].req || 1));
  const heal = mine.find(([, d]) => d.kind === 'heal');
  // A close-in class fights close whatever reach its later spells have (each has one of four
  // tiles or more: the 무사, 격투가, 도깨비 and 차사 stood off and threw their blows as a caster's
  // shots, in the casting pose). The 천인 too, its spells thrown from among the blades (hybrid).
  const ranged = !CLOSE_KIT.has(cls.id) && hit.some(([, d]) => (d.range || 0) >= 4);
  return {
    range: ranged ? 5 : 1, basic: [hit[0] ? hit[0][0] : null, 1.0, 1.1], aoe: [hit[1] ? hit[1][0] : null, 1.6, 6.5],
    ult: [cls.ult && SK[cls.ult] ? cls.ult : null, 4.0, 18], heal: heal ? heal[0] : null,
  };
}
function rolesFor(cls) {
  const r = ['dps'];
  if (cls.id === 'warrior' || cls.hp >= 160 || cls.armor >= 3) r.push('tank');
  // The blades (STRIKERS) are dealers and tanks: every class has some 기원 of its own, and the 무사,
  // 격투가, 도깨비 and 차사 were drawn as healers and supporters, casting all fight long.
  const blade = STRIKERS.has(cls.id) && cls.id !== 'archer';
  if (cls.id === 'poet' || (!blade && (KITS[cls.id] ? KITS[cls.id].heal : kitFor(cls).heal))) r.push('healer');
  if (cls.id === 'mage' || cls.id === 'poet' || cls.id === 'archer' || (!KITS[cls.id] && !blade)) r.push('support');
  return r;
}

// 대사 은행: a fighter's way of talking from its 급 and way of playing (a 입문자 is a 뉴비, the 힐봇 kind, the chatter a joker …),
// else from its name (lines.js personaOf). Lines given as '@situation' come from the bank (wline), arrays as before.
const PLAY_PZ = { healbot: 'healer', chatter: 'prank', greedy: 'brag', careful: 'quiet', afk: 'grump', wander: 'newb', suicide: 'prank', late: 'grump' };
function warPz(b) {
  if (!b || b.pz) return b;
  const W = A.G() && A.G().war, lead = b.leader || (W && W.leaderBody === b);
  const k = b.tier === 'newbie' && !lead ? 'newb' : lead && (b.tier === 'newbie' || PLAY_PZ[b.play] === 'newb') ? 'vet' : PLAY_PZ[b.play];
  if (k) b.pz = k;
  else if (Ln.personaOf(b) === 'newb' && b.tier && b.tier !== 'low') b.pz = topTier(b.tier) ? 'brag' : 'vet';
  return b;
}
function wline(b, lines, ctx) {
  // (사람 명부: the speaker's own voice, and no line said again within the fight's last 45 s — people.js)
  const W = A.G() && A.G().war;
  const gen = () => voiced(b, typeof lines !== 'string' ? pick(lines) : lines[0] === '@' ? Ln.line(lines.slice(1), warPz(b), ctx) : lines);
  return W ? fresh(W, gen) : gen();
}
const BUBBLE_MAX = 18; // (the bank's war lines are short; longer ones are cut in the bubble, whole in the chat)
const bubbleText = t => (t.length > BUBBLE_MAX ? t.slice(0, BUBBLE_MAX - 1) + '…' : t);
const d2 = (a, b) => hypot(a.tx - b.tx, a.ty - b.ty);

// ------------------------------------------------ sides
// A war has two guilds (0 is the hero's) and a raid one side against the boss's monsters; 「쟁」 has
// three guilds and a boss whose servants strike them all. These ask the war, so the two-side modes
// run exactly as they did (the same lists, in the same order).
const TWO = [0, 1];
/** The war's guilds, by number. */
function teamsOf(W) { return W.teamIds || TWO; }
/** The fighters a team fights (the living of every other guild; a war's gate among them): the other
 * side's list itself in a war of two, the frame's own list in 「쟁」 (made in update). The boss's
 * monsters are apart (W.mobs), looked at by the look-arounds that may strike them. */
function foesOf(W, team) { return W.foes ? W.foes[team] : W.alive[1 - team]; }
/** The hunt's list a body of the team stands in: the hero's guild with the hero (G.party), every
 * other in G.enemies (the hero's spells strike them). */
function listOf(team) { const G = A.G(); return team === 0 ? G.party : G.enemies; }
/** A guild's colours (bars, names, the feed): ours green, the first foe red, 「쟁」's third violet. */
// (통합 대항전: a fourth guild, sky blue)
const TEAM_COL = { bar: ['#3ad04a', '#e8402a', '#b05aff', '#3a9cff'], name: ['#9ff08a', '#ff9a8a', '#d8a8ff', '#a8dcff'], lead: ['#d8ff7a', '#ffb07a', '#e8c8ff', '#d0f0ff'] };
/** A guild's index into the colour lists (0 ours, 1 the first foe, 2 「쟁」's third, 3 통합 대항전's fourth). */
const teamIx = team => (team === 0 || team === 2 || team === 3 ? team : 1);
function teamCol(kind, team) { return TEAM_COL[kind][teamIx(team)]; }
/** 「쟁」, each frame: every guild's foes (the living of the other two) and the boss's living monsters. */
function jaengLists(W) {
  const G = A.G(), ids = W.teamIds;
  // (Each guild's foes in turn after it — 1, 2 for 0; 2, 0 for 1; 0, 1 for 2: a look-around's ties
  // fall on each guild alike, not on the first.)
  foeLists(W);
  const mobs = W.mobs || (W.mobs = []);
  mobs.length = 0;
  W.boss = null;
  for (const e of G.enemies) if (!e.war && e.hp > 0) { mobs.push(e); if (!W.boss && e.kind === 'boss') W.boss = e; }
}
/** Every guild's foes, made again each frame into the same arrays (read within the frame only, as the lists of the living). */
function foeLists(W) {
  const ids = W.teamIds, n = ids.length;
  if (!W.foes || W.foes.length !== n) W.foes = ids.map(() => []);
  for (let t = 0; t < n; t++) {
    const out = W.foes[t];
    out.length = 0;
    for (let k = 1; k < n; k++) for (const b of W.alive[ids[(t + k) % n]]) out.push(b);
  }
}

export function initWar(api) {
  A = api;
  banterInit(api, { bubble: t => bubbleText(t), voiced, fresh, recent, followUp, fieldMid: fieldMidOf });
  peopleInit(api, { bubble: t => bubbleText(t) });
  setTimeout(idlePrefill, 8000); // (the AI's kits made ahead while idle: prefillLooks)
  window.__people = () => peopleState();
  window.__warFinish = win => { const W = A.G() && A.G().war; if (W && !W.over && !W.raid) (W.jaeng ? (W.score[win ? 0 : 1] += 1e6, jaengEnd(W, '시험')) : finish(W, win ? 0 : 1, '시험')); }; // test: a war ended now
  SK = api.SKILLS;
  injectUi();
  window.__war = (id, cls, role, opts = {}) => startWar(id, typeof cls === 'number' ? A.CLASSES[cls] : cls, role, opts);
  window.__warPath = (a, b) => { const W = A.G() && A.G().war; return W ? pathCells(W, a, b)[1] || null : null; }; // (시험용: 봇이 벽을 돌아 걷게)
  window.__warState = () => warState();
  // Test (4차 거점 쟁탈): a 청룡전 point handed to `team` now as if it took it, for the before and after of the answer.
  window.__rushForce = (i, team) => {
    const W = A.G() && A.G().war, f = W && W.flags && W.flags[i];
    if (!f) return false;
    f.owner = team; f.prog = team === 0 ? -1 : 1; f.takenT = W.t;
    rushNote(W, 'flag', f.x, f.y, team);
    return [f.x, f.y];
  };
  // Test: what each fighter cast (casts a minute) and every fighter's persona and spec.
  window.__tallies = () => { const W = A.G() && A.G().war; return W ? W.bodies.filter(b => b.cls).map(b => ({ team: b.team, role: b.role, cls: b.cls.id, tier: b.tier, play: b.play, alive: b.aliveT || 0, t: b.tally || {} })).concat([{ W: W.t, fx: A.G().fxs.length }]) : null; };
  window.__aiPersonas = () => aiPersonas();
  // Test (screenshots): fighters of each 급 of our side in a row just below the hero.
  window.__aiLineup = (tiers = ['server', 'server', 'high', 'mid', 'low', 'newbie']) => {
    const G = A.G(), W = G && G.war;
    if (!W) return null;
    const used = new Set(), out = [];
    tiers.forEach((t, i) => {
      const b = W.bodies.find(x => x.cls && x.team === 0 && x.tier === t && !used.has(x) && !x.dead) || W.bodies.find(x => x.cls && x.team === 0 && x.tier === t && !x.dead);
      if (!b || used.has(b)) return;
      used.add(b);
      placeBody(W, b, [G.player.tx + 2 * (i - Math.floor(tiers.length / 2)), G.player.ty + 2]);
      b.dest = null; b.fdx = 0; b.fdy = 1;
      out.push(`${b.name} ${AI_TIERS[t].name} ${b.cls.name} ${b.gearDesc}`);
    });
    return out;
  };
  window.__warBoard = () => openBoard();
  window.__warArena = o => warArena(o);
  window.__warArenaRead = () => arenaRead();
  // 무한장 (tests): into the fight room now (from anywhere), in or out of the fight, how it stands
  window.__muhanRoom = (cls, town) => startMuhan(typeof cls === 'number' ? A.CLASSES[cls] : cls || A.chosenClass() || A.CLASSES[0], { town });
  window.__muhanJoin = (on = true) => muhanJoin(on);
  // test (AI 분포): the 전투력 of the fighters a field would draw — fieldPlan's targets, each worn as setPersona wears it (aiGear) —
  // o: { heroCp, raid: RAID index (its 권장 and rung), jaeng, n: fields, size: a side }
  window.__warDist = (o = {}) => {
    const out = [], cl = A.CLASSES.filter(c => !c.hidden), R = o.raid !== undefined ? A.RAIDS && A.RAIDS[o.raid] : null;
    for (let f = 0; f < (o.n || 10); f++) {
      const W = { heroCp: o.heroCp || 50000, raid: !!R, jaeng: !!o.jaeng, raidCp: R ? RAID_CP(R.level) : 0, recCp: R && raidRecOn(R) ? raidRec(R) : 0, bodies: [] };
      const plans = fieldPlan(W, R ? { 0: o.size || 30 } : { 0: o.size || 34, 1: o.size || 34 });
      for (const t of Object.keys(plans)) for (const q of plans[t]) { const cls = pick(cl), kit = aiGear(W, cls, Math.min(aiMaxCp(cls), q.cp)); out.push({ cp: kit.cp, tier: tierByCp(kit.cp), team: +t, want: Math.round(q.cp) }); }
      if (R) out.push({ crowdK: W.raidCrowdK });
    }
    return out;
  };
  window.__muhanDuel = (cls, foe, name = '상대', label = '시험', o = {}) => startMuhan(typeof cls === 'number' ? A.CLASSES[cls] : cls, { duel: { foe, name, label, ...o } }); // test: a 1:1 of the tournament
  window.__muhanFight = () => { const W = A.G() && A.G().war; return W && W.muhan ? { joined: W.joined, run: { ...W.run }, dead: A.G().dead, hp: Math.round(A.G().player.hp), maxHp: Math.round(A.G().player.maxHp),
    hero: [A.G().player.tx, A.G().player.ty], heroCp: W.heroCp, refCp: W.refCp, roomCp: Math.round(W.roomCp), U: W.U, refHp: W.refHp, cutK: W.cutK || 1, watchers: W.mhWatch.filter(w => !w.out).length, stat: JSON.parse(JSON.stringify(W.mhStat)), heroDot: W.heroDot ? W.heroDot.kind : null,
    fighters: W.bodies.map(b => ({ name: b.name, cls: b.cls && b.cls.id, style: b.mhStyle, hidden: b.hidden > A.G().t, leave: !!b.mhLeave, cpAsk: b.cpAsk, pw: +(b.pw || 0).toFixed(2), tier: b.tier, cp: b.cp, hp: Math.round(b.hp), maxHp: Math.round(b.maxHp), dead: b.dead, at: [b.tx, b.ty], target: b.target ? (b.target.hero ? 'hero' : b.target.name) : null })) } : null; };
  // 「쟁」: window.__jaeng(classIndex | class, role, { map, raid, week, idle, practice })
  window.__pkState = pkState; // (PK 손맛: test)
  window.__jaeng = (cls, role, opts = {}) => startJaeng(typeof cls === 'number' ? A.CLASSES[cls] : cls, role, opts);
  window.__jaengCmd = kind => heroCommand(kind);
  window.__warCmd = kind => warCommand(kind);
  window.__warPlace = (b, x, y) => { A.leave(b); A.place(b, x, y); moved(b, 'place'); }; // test: a body set down on a tile
  window.__warTac = kind => warTactic(kind);
  // 통합 대항전 (the guide's hook): the phase, the gates' life, the treasure and the altar, the HUD panel's ids.
  window.__grandPhase = () => grandPhase();
  window.__grandBreak = (i, team = 0) => { const W = A.G() && A.G().war; if (W && W.grand) grandGateBreak(W, null, W.gates[i], false, team); }; // test: a 봉인석 broken for a guild
  window.__jgCmd = (kind, id) => jgCommand(kind, id); // 장안성: the hero's command (post id, seal index, throne, free)
  window.__jgPloy = kind => jgPloy(kind); // 장안성: the hero's ploy (fire, raid, smash, rally)
  window.__jgDuel = () => jgDuel(); // 장안성: 일기토 on the enemy 문파장 near
  window.__jgSpots = () => ({ JANGAN, snap: (x, y) => { const W = A.G() && A.G().war; return W ? snap(W, x, y) : null; } }); // test: the QA of 장안성's places
  window.__jgFlow = (x, y, team, px, py) => { const W = A.G().war, f = flowTo(W, x, y, team), c = W.map.cols; return [f[py * c + px], f[py * c + px + 1], f[py * c + px - 1], f[(py + 1) * c + px], f[(py - 1) * c + px], !!W.map.walk[py * c + px], A.free(px, py)]; }; // test: the QA of a body standing
  window.__jgTp = (x, y) => heroTo(x, y); // test: the hero set down (the QA's views)
  window.__jgTicket = () => { const W = A.G() && A.G().war; return !!(W && W.jg && A.G().dead && useTicket(W, 0, W.hero)); };
  window.__warTacState = () => tacState();
  // Test: how many composited fighter frames are kept, and how many were made (cache churn).
  window.__warFrames = () => {
    const box = {};
    for (const [k, e] of frames) {
      const m = k.match(/^[a-z]+/);
      if (!m) continue;
      const c = m[0], b = box[c] = box[c] || [1e9, 1e9, -1, -1, 0, 0];
      b[0] = Math.min(b[0], e.ox); b[1] = Math.min(b[1], e.oy); b[2] = Math.max(b[2], e.ox + e.w); b[3] = Math.max(b[3], e.oy + e.h);
      b[4] += e.w * e.h; b[5]++;
    }
    for (const c in box) box[c][4] = Math.round(box[c][4] / box[c][5]);
    let hdN = 0, kb = 0;
    for (const [k, e] of frames) { const r = lookR(k.split('|')[0]); kb += e.w * e.h * 4; if (r > 1) hdN++; }
    return { kept: frames.size, made: framesMade, looks: new Set([...frames.keys()].map(k => k.split('|')[0])).size, warmLeft: warming.size, box,
      // (화질 3차: the looks given R > 1 of those asked, their kept frames, all frames' MB, the R > 1 frames' MB)
      hd: [[...hdGiven.values()].filter(r => r > 1).length, hdGiven.size, hdN, Math.round(kb / 1e5) / 10, Math.round(hdWBytes / 1e5) / 10] };
  };
  // Test: the hero's next step toward a tile along the field's paths (for a bot's input).
  window.__warStep = (x, y) => {
    const G = A.G(), W = G && G.war, p = G && G.player;
    if (!W) return [0, 0];
    const f = flowTo(W, x, y, 0), c = W.map.cols, here = f[p.ty * c + p.tx];
    let best = null, bv = here < 0 ? 1e9 : here;
    for (const [dx, dy] of DIR4) {
      const nx = p.tx + dx, ny = p.ty + dy;
      if (nx < 0 || ny < 0 || nx >= c || ny >= W.map.rows) continue;
      const v = f[ny * c + nx];
      if (v >= 0 && v < bv) { bv = v; best = [dx, dy]; }
    }
    return best || [0, 0];
  };
  War.release = releaseWar;
  window.__memBoard = () => toggleBoard(); // test (memory): the war's 현황 (문파원 목록, their portraits)
  // test: the world boss's sheets decoded now (what is held: one form at a time, the next warmed near its threshold)
  window.__wbMem = () => { const by = {}; let mb = 0; for (const k in A.images) { const im = A.images[k]; if (!k.startsWith('ywboss/') || !im || !im.width) continue; const m = im.width * im.height * 4 / 1048576; mb += m; const f = k.split('/')[1].split('_').slice(0, 2).join('_'); by[f] = Math.round((by[f] || 0) + m); } return { mb: Math.round(mb), by }; };
  window.__warMem = () => ({ frames: frames.size, maps: mapBms.size, labels: labels.size, plates: plates.size, portraits: portraits.size, hud: hudPics.size, glow: glowPics.size });
  return War;
}
/** The war is left (game.js enterTown; a hunt started): its field's pieces are closed, and its small
 *  made pictures (names, plates, glows) let go; with `all` (the town, a hunt) the fighters' frames
 *  too (some 3000 cropped pictures: the next war makes its own again in its opening count). */
function releaseWar(all) {
  startSeq++; // (a start still loading stops: the screen it was for is gone)
  warmGen++;
  warming.clear();
  warmQueue.length = 0;
  for (const [path, bm] of mapBms) { if (bm && bm.close) bm.close(); mapBms.delete(path); }
  for (const m of [labels, plates, hudPics, glowPics]) clearPics(m);
  portraits.clear();
  for (let ph = 0; ph < WB_PHASES.length; ph++) wbFree(ph); // (「쟁」 월드 보스's sheets)
  if (all) {
    for (const e of frames.values()) { if (e) e.gone = true; freePic(e && e.pic); }
    frames.clear();
    lookAny.clear();
  }
}

// ---------------------------------------------------------------- the war board (town)

let pickWar = 'cheong', pickRole = 'dps', pickSide = 'atk';
function injectUi() {
  const st = document.createElement('style');
  st.textContent = `
  #war-board, #war-result { background: rgba(8,6,4,0.92); overflow-y: auto; justify-content: flex-start; padding: 10px 12px; }
  #war-board .wb-cards { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  #war-board .wb-card { width: 128px; min-height: 140px; border: 2px solid #5a4630; background: #1d140c; color: #efe3c2; cursor: pointer; padding: 6px; font: 12px G11, sans-serif; text-align: center; }
  #war-board .wb-card.on { border-color: #ffd040; background: #2b1e10; }
  #war-board .wb-card img { height: 62px; max-width: 120px; object-fit: contain; display: block; margin: 0 auto 4px; }
  #war-board .wb-card b { display: block; font-size: 14px; color: #ffd27a; }
  #war-board .wb-row { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; margin: 8px 0 4px; }
  #war-board .wb-role { min-width: 110px; }
  #war-board .wb-actions { align-self: stretch; z-index: 2; position: sticky; bottom: -10px; margin: 6px -12px -10px; padding: 6px 0 8px; background: rgba(8,6,4,0.96); border-top: 1px solid #5a4630; } /* 출전 always on screen */
  #war-board .wb-role.on, #war-board .wb-side.on { border-color: #ffd040; color: #ffd040; }
  #war-board .wb-info { max-width: 820px; margin: 0 auto; color: #e8dcc0; font: 12px G11, sans-serif; line-height: 1.5; }
  #war-board .wb-load { max-width: 820px; margin: 6px auto; border: 1px solid #5a4630; padding: 6px 8px; color: #e8dcc0; font: 12px G11, sans-serif; }
  #war-board .wb-load .fit { color: #8cf08a; } #war-board .wb-load .nofit { color: #aa9a80; }
  #war-board .wb-league { max-width: 820px; margin: 4px auto 6px; border: 1px solid #7a6040; background: rgba(40,28,16,0.6); padding: 5px 8px; color: #e8dcc0; font: 12px G11, sans-serif; line-height: 1.5; }
  .lg-bar { height: 5px; background: #2a2016; margin: 2px 0; } .lg-bar i { display: block; height: 100%; }
  #war-board .wb-guild { max-width: 820px; margin: 0 auto 6px; border: 1px solid #5a4630; padding: 5px 8px; color: #e8dcc0; font: 12px G11, sans-serif; line-height: 1.45; }
  #war-board .wb-guild summary { cursor: pointer; color: #ffd27a; }
  #war-board .gt-rows { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 4px 8px; margin-top: 4px; }
  #war-board .gt-sk { border: 1px solid #4a3a28; padding: 3px 6px; background: rgba(20,14,8,0.5); }
  #war-board .gt-sk b { color: #ffd27a; } #war-board .gt-sk.lock { opacity: 0.55; } #war-board .gt-sk small { display: block; color: #cbbd9e; }
  #war-board .gt-pip { color: #ffd040; letter-spacing: 1px; } #war-board .wb-guild button { font-size: 11px; padding: 1px 8px; margin-left: 4px; }
  #war-board .gt-goal { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; } #war-board .gt-goal .lg-bar { flex: 0 0 80px; } #war-board .gt-goal.done { color: #9ff08a; }
  .lg-plus { color: #9ff08a; } .lg-minus { color: #ff9a8a; } .lg-pend { color: #ffd27a; } .lg-pend button { font-size: 11px; padding: 1px 8px; }
  #war-result .lg-line { max-width: 520px; margin: 3px auto; } #war-result .lg-up { color: #ffd040; }
  #war-result .mo-list span { display: inline-block; margin: 0 5px; }
  body.grand #war-result .mo-list { max-width: min(720px, 100%); margin: 2px auto; line-height: 1.6; max-height: 3.2em; overflow: hidden; }
  body.grand #war-result .wr-score { max-width: min(640px, 100%); margin: 2px auto; line-height: 1.5; } #war-result .mo-hero { color: #ffd040; } #war-result .mo-ours { color: #9ff08a; } #war-result .mo-foe { color: #ff9a8a; }
  #war-board .wb-load button { font-size: 11px; padding: 1px 6px; margin-left: 6px; }
  #war-board h2, #war-result h2 { color: #ffd27a; text-align: center; margin: 4px 0; }
  #war-result .wr-head { display: flex; align-items: center; justify-content: center; gap: 14px; color: #efe3c2; font: 13px G11, sans-serif; }
  #war-result .wr-head img { height: 96px; }
  #war-result .wr-title { margin: 4px auto 0; width: 220px; height: 54px; background: center/100% 100% no-repeat; color: #fff; font: bold 28px G11, serif;
      text-align: center; line-height: 54px; text-shadow: 0 2px 0 #000; }
  #war-result .wr-stage { display: flex; align-items: flex-end; justify-content: center; gap: 18px; min-height: 120px; flex: none; margin: 0 auto;
      background: center 70%/220px 150px no-repeat; }
  #war-result .wr-hero { height: 96px; image-rendering: pixelated; flex: none; }
  #war-result .wr-flag { height: 84px; flex: none; }
  #war-result .wr-flag.rank { height: 76px; align-self: center; }
  #war-result > * { flex: none; }
  /* (불편 점검 2026-12-16: 결과 창이 화면 네다섯 장 길이라 「다시 출전」, 「마을로」가 맨 아래까지 내려야 보였다) 단추 줄은 창 아래에 붙여 둔다 */
  /* (장안성 결과창 점검: 단추 줄이 단추 폭으로 줄어 옆으로 장면 글이 비쳤다) 줄을 창 폭 전체로 */
  #war-result > .row:last-child, #war-result > .wr-acts { position: sticky; bottom: -10px; align-self: stretch; margin: 6px -12px -10px; padding: 6px 0 10px; background: rgba(8,6,4,0.96); border-top: 1px solid #3a2c1c; z-index: 2; }
  #war-result .wr-sub { text-align: center; color: #efe3c2; font: 12px G11, sans-serif; margin: 2px 0; }
  #war-result .wr-medals { display: flex; justify-content: center; gap: 14px; margin: 4px 0; }
  #war-result .wr-medal { position: relative; width: 74px; height: 86px; text-align: center; color: #fff; font: 11px G11, sans-serif; }
  #war-result .wr-mbg { position: absolute; left: 4px; top: 0; width: 66px; height: 66px; }
  #war-result .wr-mic { position: absolute; left: 25px; top: 20px; width: 24px; height: 24px; image-rendering: pixelated; }
  #war-result .wr-medal b { position: absolute; left: 0; right: 0; top: 50px; text-shadow: 0 1px 0 #000; }
  #war-result .wr-medal span { position: absolute; left: 0; right: 0; top: 66px; color: #8cf08a; font-weight: bold; }
  #war-result .wr-tier { font: bold 18px G11, serif; color: #ffd040; }
  #war-result .wr-medal.mr { opacity: 0; transform: translateY(-26px) scale(1.4); transition: opacity .18s, transform .32s cubic-bezier(.3,1.6,.5,1); }
  #war-result .wr-medal.mr.on { opacity: 1; transform: none; }
  #war-result .wr-medal.sgrade::before { content: ''; position: absolute; left: -26px; right: -26px; top: -60px; bottom: 10px; background: url(assets/hud/ui_Light.png) center/contain no-repeat; mix-blend-mode: screen; animation: wrBeam 1.6s ease-out both; pointer-events: none; }
  @keyframes wrBeam { 0% { opacity: 0; transform: scaleY(.2); } 30% { opacity: 1; transform: none; } 100% { opacity: .75; } }
  #war-result .wr-title.silver { filter: grayscale(.7) brightness(1.2); }
  #war-result .wr-title.silver::after { content: ''; display: inline-block; width: 30px; height: 30px; margin-left: 6px; vertical-align: -4px; background: url(assets/hud/ui_icon_medal01.png) center/contain no-repeat; filter: grayscale(1) brightness(1.3); }
  #war-result table, #war-sb table { border-collapse: collapse; margin: 6px auto; font: 11px G9, sans-serif; color: #e8dcc0; }
  #war-result td, #war-result th, #war-sb td, #war-sb th { padding: 1px 6px; border-bottom: 1px solid #3a2c1c; text-align: right; white-space: nowrap; }
  #war-result td:nth-child(2), #war-sb td:nth-child(2) { text-align: left; }
  #war-result tr.me td, #war-sb tr.me td { color: #ffd040; }
  #war-result .t0 td:first-child, #war-sb .t0 td:first-child { color: #7cf08a; } #war-result .t1 td:first-child, #war-sb .t1 td:first-child { color: #ff7a6a; }
  #war-result .t2 td:first-child, #war-sb .t2 td:first-child { color: #c88aff; }
  #war-result .wr-cols { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  #war-sb { position: fixed; inset: 6% 8%; background: rgba(10,8,6,0.93); border: 2px solid #5a4630; z-index: 40; overflow: auto; padding: 6px; }
  #war-sb .wr-cols { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  #war-sb .sb-head { display: flex; gap: 6px; align-items: center; position: sticky; top: -6px; background: rgba(10,8,6,0.97); padding: 2px 0 4px; z-index: 1; }
  #war-sb .sb-head b { flex: 1; text-align: center; color: #ffd27a; font: 700 13px G11, sans-serif; }
  #war-sb .sb-head button, #war-sb .sb-teams button, #war-sb .sb-stat button { font: 700 11px G11, monospace; padding: 2px 10px; color: #f4e2c0; background: #2a1606; border: 2px solid #5a4630; }
  #war-sb .sb-head button.on, #war-sb .sb-teams button.on { border-color: #ffd040; color: #ffd040; }
  #war-sb .sb-teams { display: flex; gap: 6px; justify-content: center; margin: 4px 0; }
  #war-sb .sb-cards { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  #war-sb .sb-card { width: 112px; border: 1px solid #5a4630; background: #1d140c; color: #e8dcc0; font: 10px G9, sans-serif; text-align: center; padding: 3px; cursor: pointer; }
  #war-sb .sb-card.me { border-color: #ffd040; }
  #war-sb .sb-card.dead { opacity: 0.5; }
  #war-sb .sb-card img, #war-sb .sb-card i { display: block; height: 60px; margin: 0 auto; image-rendering: pixelated; object-fit: contain; max-width: 100px; }
  #war-sb .sb-card .nm { font: 700 11px G11, sans-serif; color: #efe3c2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #war-sb .sb-card .hp { height: 3px; background: #000; margin: 2px 4px; } #war-sb .sb-card .hp span { display: block; height: 3px; background: #6ad86a; }
  #war-sb .sb-card .st { color: #ffb070; min-height: 10px; }
  #war-sb .sb-star { margin-left: 3px; text-shadow: 0 0 2px #000; }
  #war-sb .sb-tip { text-align: center; color: #9a8a70; font: 10px G9, sans-serif; margin: 4px; }
  #war-sb .sb-stat { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; color: #e8dcc0; font: 12px G11, sans-serif; margin-top: 6px; }
  #war-sb .sb-stat .pic { text-align: center; } #war-sb .sb-stat .pic img { height: 150px; image-rendering: pixelated; display: block; margin: 0 auto; }
  #war-sb .sb-stat .pic .nm { font: 700 14px G11, sans-serif; color: #ffd27a; }
  #war-sb .sb-stat .info { max-width: 420px; } #war-sb .sb-stat th { color: #c8b48a; text-align: left; padding-right: 10px; } #war-sb .sb-stat td { text-align: left; }
  #war-sb .sb-stat .kit { margin: 6px 0; } #war-sb .sb-stat .kit b, #war-sb .sb-stat .rec b { color: #c8b48a; margin-right: 6px; }
  #war-sb .sb-stat .sk { display: inline-block; border: 1px solid #5a4630; padding: 1px 5px; margin: 2px; } #war-sb .sb-stat .sk small { color: #9a8a70; margin-left: 3px; }
  #war-sb .sb-stat .rec { margin: 6px 0; font-size: 11px; }
  body.war #map-tab { display: none; }
  body:not(.war) #war-guide-open { display: none; }
  #jaeng-share { position: relative; height: 5px; margin-top: 2px; display: flex; background: rgba(0,0,0,0.6); }
  #jaeng-share i { display: block; height: 100%; }
  #jaeng-share span { position: absolute; left: 0; right: 0; top: 5px; text-align: center; font: 9px G9, sans-serif; color: #f4e2c0; text-shadow: 0 1px 0 #000; white-space: nowrap; }
  /* 「쟁」 월드 보스: the boss's bar a row lower — its name and life on one line, the guilds' shares written on their strip (WB, wbFitK) */
  body.jaeng #bossbar.wbb { padding: 1px 6px 3px 4px; }
  body.jaeng #bossbar.wbb #bb-face { width: 26px; height: 26px; }
  body.jaeng #bossbar.wbb #bb-total { display: none; }
  body.jaeng #bossbar.wbb #jaeng-share { height: 10px; margin-top: 2px; }
  body.jaeng #bossbar.wbb #jaeng-share span { top: 0; font: 8px/10px G9, sans-serif; }
  #war-result .jr-guilds td:first-child { color: #ffd040; }
  #war-result .t3 td:first-child, #war-sb .t3 td:first-child { color: #6ab8ff; }
  #grand-hud { position: fixed; left: 50%; top: calc(env(safe-area-inset-top) + 34px); transform: translateX(-50%); z-index: 20; pointer-events: none;
    text-align: center; font: 11px G9, sans-serif; color: #ffd27a; text-shadow: 0 1px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 -1px 0 #000; max-width: 70vw; }
  #grand-hud[hidden], body:not(.grand) #grand-hud { display: none; }
  #grand-hud #grand-phase { font: bold 12px G11, sans-serif; color: #fff4c8; }
  #grand-hud #grand-cmd { color: #ffd040; font-weight: bold; } #grand-hud #grand-cmd:empty { display: none; }
  body.grand #war-cmd { top: calc(env(safe-area-inset-top) + 112px); }
  #grand-hud #grand-gates { color: #f0c890; } #grand-hud #grand-relic { color: #ffe08a; }
  #grand-hud #grand-altar { position: relative; width: 180px; height: 6px; margin: 3px auto 0; background: rgba(0,0,0,0.6); }
  #grand-hud #grand-altar[hidden] { display: none; }
  #grand-hud #grand-altar i { display: block; height: 100%; }
  #grand-hud #grand-altar span { position: absolute; left: 0; right: 0; top: 6px; font: 10px G9, sans-serif; color: #fff; white-space: nowrap; }
  body:has(#war-result:not([hidden])) #grand-hud, body:has(#war-board:not([hidden])) #grand-hud { display: none; }
  #war-sb-btn { font: 700 11px G11, monospace; padding: 2px 6px; color: #f4e2c0; background: #2a1606; border: 2px solid rgb(148,48,219); }
  #war-call-btn { font: 700 11px G11, monospace; padding: 2px 6px; color: #f4e2c0; background: #1a2a10; border: 2px solid rgb(88,168,60); }
  body:not(.war) #war-call-btn { display: none; }
  body.muhan #war-call-btn { display: none; } /* (불편 점검 2026-12-16: 무한장 싸움방은 모두가 적이라 부를 아군이 없다) */
  .jaeng-cmd { box-sizing: border-box; min-width: 40px; font: 700 11px G11, monospace; padding: 2px 5px; color: #f4e2c0; background: #2a1030; border: 2px solid rgb(176,90,255); }
  .jaeng-cmd.cool { opacity: 0.45; }
  #jaeng-cmds { position: fixed; right: calc(env(safe-area-inset-right) + 4px); top: 34%; z-index: 30; display: grid; grid-template-columns: repeat(2, auto); gap: 3px; } /* (탈출 넷째 키: 2×2, 세로 넷은 현황에 겹침) */
  body:not(.jaeng) #jaeng-cmds { display: none; }
  #war-tac { position: fixed; right: calc(env(safe-area-inset-right) + 4px); top: 44%; z-index: 30; display: grid; grid-template-columns: repeat(2, auto); gap: 3px; } /* (탈출 넷째 키: 2×2, 세로 넷은 현황에 겹침) */
  body.jaeng #war-tac { top: 34%; right: calc(env(safe-area-inset-right) + 92px); } /* (2026-12-14: 62px이면 쟁 지시 열 왼쪽 절반(보스, 봉인)을 덮었다 → 그 열 너비 40×2+3+4 밖으로) */
  /* (4차 분석 #15: 쟁 단추 13개 → 지휘 넷은 「지휘 ▸」 하나로 접는다. 접힌 동안 지휘 칸은 자리만 지키고(보이지 않게), 전술 넷이 그 자리에 선다.
     펼치면 지금처럼 지휘 넷이 오른쪽, 전술이 그 왼쪽. 접기 단추는 어느 쪽이든 같은 자리(둘째 줄 밑)) */
  #jaeng-fold { grid-column: 1 / -1; box-sizing: border-box; font: 700 11px G11, monospace; padding: 2px 5px; color: #ffe0a0; background: #3a1640; border: 2px solid rgb(176,90,255); }
  body.jaeng:not(.jcmd-open) #jaeng-cmds .jaeng-cmd { visibility: hidden; pointer-events: none; }
  body.jaeng:not(.jcmd-open) #war-tac { right: calc(env(safe-area-inset-right) + 4px); }
  body.jaeng #war-tac { z-index: 31; }
  /* (4차 분석 #5: 지휘 선택은 처음 한 번만 가운데, 그다음부터 전술 키 왼쪽의 세로 칸 (cmdPanel이 자리를 잰다)) */
  #war-cmd.side { left: auto; transform: none; padding: 3px 4px; align-items: stretch; }
  #war-cmd.side .wc-row { flex-direction: column; flex-wrap: nowrap; gap: 3px; }
  #war-cmd.side button { font-size: 11px; padding: 2px 5px; min-width: 0; }
  #war-cmd.side button small { max-width: 104px; font-size: 8px; }
  #war-tac[hidden], body:not(.war) #war-tac { display: none; }
  /* (UI 점검 2026-11-28) On a low phone the column stays above 현황·모여 (at 44% of 360px its 후퇴 sat on 모여);
     over the result and the 현황 board the tactics and the 쟁 commands step aside (they stood over the medals). */
  body:not(.jaeng) #war-tac { top: min(44%, calc(100% - 240px)); }
  body.jaeng #war-tac, #jaeng-cmds { top: min(34%, calc(100% - 256px)); } /* (QA 2026-12-05: 780×360에서 신단이 현황에 11px 겹침) */
  body:has(#war-result:not([hidden])) #war-tac, body:has(#war-result:not([hidden])) #jaeng-cmds,
  body:has(#war-result:not([hidden])) #war-cmd { display: none; }
  #war-tac button { font: 700 11px G11, monospace; padding: 2px 5px; color: #f4e2c0; background: #301a0a; border: 2px solid rgb(230,120,60); min-width: 52px; }
  #war-tac button.cool { opacity: 0.45; }
  #war-tac button.on { background: #6a2a10; color: #ffe0a0; }
  #war-cmd { position: fixed; left: 50%; top: 21%; transform: translateX(-50%); z-index: 31; display: flex; flex-direction: column; align-items: center; gap: 3px;
    padding: 4px 6px; background: rgba(20,14,6,0.82); border: 2px solid #c08a10; border-radius: 4px; max-width: 96vw; }
  #war-cmd[hidden], body:not(.war) #war-cmd { display: none; }
  #pk-duel { position: fixed; left: 50%; top: 64%; transform: translateX(-50%); z-index: 32; font: 700 13px G11, monospace; padding: 5px 14px; color: #ffe8b0; background: #5a1206; border: 2px solid rgb(255,208,64); }
  #pk-duel[hidden], body:not(.war) #pk-duel, body:has(#war-result:not([hidden])) #pk-duel { display: none; }
  #war-cmd .wc-h { font: 700 11px G11, monospace; color: #ffd27a; }
  #war-cmd .wc-row { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; }
  #war-cmd button { font: 700 12px G11, monospace; padding: 3px 8px; color: #f4e2c0; background: #2a1606; border: 2px solid rgb(192,138,16); min-width: 64px; }
  #war-cmd button small { display: block; font: 9px G9, sans-serif; color: #e8d8b0; max-width: 120px; white-space: normal; }
  `;
  document.head.append(st);
  const board = document.createElement('div');
  board.id = 'war-board';
  board.className = 'screen';
  board.hidden = true;
  document.body.append(board);
  const res = document.createElement('div');
  res.id = 'war-result';
  res.className = 'screen';
  res.hidden = true;
  document.body.append(res);
  const sb = document.createElement('div');
  sb.id = 'war-sb';
  sb.hidden = true;
  // (Closed by its 닫기 key or a tap on its empty space; the tabs and cards inside keep it open.)
  sb.onclick = e => { if (e.target === sb) sb.hidden = true; };
  document.body.append(sb);
  const keys = document.getElementById('keys');
  if (keys) {
    const b = document.createElement('button');
    b.id = 'war-sb-btn';
    b.hidden = true;
    b.textContent = '현황';
    b.onclick = () => toggleBoard();
    keys.prepend(b);
    // 집결: the hero calls the allies near to follow it (대항전·레이드; shown with the war's keys).
    const c = document.createElement('button');
    c.id = 'war-call-btn';
    c.textContent = '모여';
    c.title = '주변 아군을 불러 따라오게 한다';
    c.onclick = () => heroCall();
    b.after(c);
    // 「쟁」: the hero's command to its squad and the first (20 s, every 10 s), a small column of
    // its own at the right edge (in the keys' grid it fell under the 질주 key).
    const col = document.createElement('div');
    col.id = 'jaeng-cmds';
    document.body.append(col);
    // 전술 (대항전·「쟁」): the hero's own keys — 집중 · 총공격 · 후퇴 (warTactic), each with its seconds.
    const tc = document.createElement('div');
    tc.id = 'war-tac';
    tc.hidden = true;
    document.body.append(tc);
    for (const [kind, def] of Object.entries(TACTICS)) {
      const k = document.createElement('button');
      k.dataset.tac = kind;
      k.textContent = def.name;
      k.title = def.tip;
      k.onclick = e => { e.stopPropagation(); warTactic(kind); };
      tc.append(k);
    }
    // 대항전 가이드 보기 (the menu): every step of this war and role, the war held while it is open.
    const gb = document.getElementById('war-guide-open');
    if (gb) gb.onclick = () => guideAll();
    // 대항전 지휘 선택: once a minute, four choices for the guild's squads (warCommands).
    const wc = document.createElement('div');
    wc.id = 'war-cmd';
    wc.hidden = true;
    document.body.append(wc);
    for (const [kind, label, tip] of [['boss', '보스', '보스 집중: 내 분대와 1분대가 20초 동안 보스를 친다'], ['pk', '견제', '견제: 보스를 가장 많이 치는 다른 문파의 공격수, 치유사를 끊는다'], ['seal', '봉인', '봉인: 우리 것이 아닌 가장 가까운 봉인석을 차지한다'], ['shrine', '신단', '신단: 내 분대와 1분대가 20초 동안 쟁 신단으로 (깨어 있거나 곧 깨어날 때)']]) {
      const k = document.createElement('button');
      k.className = 'jaeng-cmd';
      k.dataset.cmd = kind;
      k.textContent = label;
      k.title = tip;
      k.onclick = () => heroCommand(kind);
      col.append(k);
    }
    const fold = document.createElement('button');
    fold.id = 'jaeng-fold';
    fold.textContent = '지휘 ▸';
    fold.title = '문파원 지휘 (보스, 견제, 봉인, 신단) 펼치기';
    fold.onclick = e => { e.stopPropagation(); const on = document.body.classList.toggle('jcmd-open'); fold.textContent = on ? '지휘 ◂' : '지휘 ▸'; };
    col.append(fold);
  }
}

function img(name) {
  const im = A.images[`hud/${name}.png`];
  return im && im.width ? im : null;
}

export function openBoard() {
  const cls = A.chosenClass();
  if (!cls) return;
  const box = document.getElementById('war-board');
  const roles = rolesFor(cls);
  const pr = A.progress();
  const w = WARS[pickWar] || jaengCard(cls, pr);
  const mats = pr.mats || {};
  const cards = Object.values(WARS).map(x => {
    const pic = img(x.art) ? `assets/hud/${x.art}.png` : '';
    const gate = (A.SINSU_GATE[x.mat] || [])[0], open = !gate || (pr.raids || {})[gate];
    return `<button class="wb-card${x.id === pickWar ? ' on' : ''}" data-war="${x.id}">${pic ? `<img src="${pic}" alt="">` : ''}<b>${x.name}</b>${x.title}<br><small>보상: ${x.grand ? `사신 옥새 조각 (보유 ${pr.seals || 0})` : open ? `${A.MATS[x.mat].name} (보유 ${mats[x.mat] || 0})` : `겁화의 파편 (${A.raidName(gate)}${particle(A.raidName(gate), '을')} 깨면 ${A.MATS[x.mat].name})`}</small></button>`;
  }).join('') + jaengCardHtml(cls, pr);
  const roleBtns = Object.entries(ROLES).map(([id, r]) => {
    const fit = roles.includes(id);
    return `<button class="btn wb-role${id === pickRole ? ' on' : ''}" data-role="${id}" title="${r.desc}">${r.name}${fit ? '' : ' (비주력)'}</button>`;
  }).join('');
  const side = w.mode === 'siege2' ? `<div class="wb-row"><button class="btn wb-side${pickSide === 'atk' ? ' on' : ''}" data-side="atk">전반 공성</button><button class="btn wb-side${pickSide === 'def' ? ' on' : ''}" data-side="def">전반 수성</button></div>`
    : w.mode === 'siege' ? `<div class="wb-row"><button class="btn wb-side${pickSide === 'atk' ? ' on' : ''}" data-side="atk">공성 (성문을 부순다)</button><button class="btn wb-side${pickSide === 'def' ? ' on' : ''}" data-side="def">수성 (성문을 지킨다)</button></div>` : '';
  box.innerHTML = `<h2>대항전 게시판</h2>
    ${leagueBoardHtml(pr)}
    ${guildBoardHtml(pr)}
    <div class="wb-cards">${cards}</div>
    <div class="wb-info"><b>${w.name}: ${w.title}</b><br>${w.desc}<br>
    ${w.more ? w.more + (w.m2 ? ' 혼자 들어가도 인원이 채워지고, 상대 문파 전력은 내 전투력에 맞춰진다.' : '') : `양 문파 ${w.short ? '10명씩, 3분, 보상은 대항전의 0.6배, 리그 점수는 0.7배' : '25명씩'}. 혼자 들어가도 인원이 채워지고, 양 진영 전력은 맞춰집니다.`}</div>
    ${side}
    <div class="wb-row">${roleBtns}</div>
    <div class="wb-info"><b>${ROLES[pickRole].name}</b>: ${ROLES[pickRole].desc}<br>역할 효과: ${ROLES[pickRole].bonus}</div>
    ${loadoutHtml(cls, pickRole)}
    <div class="wb-row wb-actions"><button class="btn" id="wb-back">마을로</button><button class="btn" id="wb-guide" title="처음 하는 전장과 역할에서 단계별 안내를 띄웁니다. 전투 중 메뉴의 대항전 안내 보기는 늘 쓸 수 있습니다">안내: ${A.settings().warGuide !== false ? '켬' : '끔'}</button><button class="btn" id="wb-go"${w.locked ? ' disabled' : ''}>${w.jaeng && w.practice ? '연습 출전' : '출전'}</button></div>`;
  box.querySelectorAll('[data-war]').forEach(b => { b.onclick = () => { pickWar = b.dataset.war; openBoard(); }; });
  box.querySelectorAll('[data-role]').forEach(b => { b.onclick = () => { pickRole = b.dataset.role; openBoard(); }; });
  box.querySelectorAll('[data-side]').forEach(b => { b.onclick = () => { pickSide = b.dataset.side; openBoard(); }; });
  box.querySelectorAll('[data-wear]').forEach(b => {
    b.onclick = () => { const [kind, tier, sp] = b.dataset.wear.split('|'); A.wear(kind, +tier, sp || null); openBoard(); };
  });
  document.getElementById('wb-back').onclick = () => A.enterTown(cls);
  document.getElementById('wb-guide').onclick = () => { const st = A.settings(); st.warGuide = st.warGuide === false; A.saveSettings(); openBoard(); };
  const lc = document.getElementById('lg-claim');
  if (lc) lc.onclick = () => { leagueClaim(); openBoard(); };
  box.querySelectorAll('[data-gsk]').forEach(b => { b.onclick = () => { if (guildBuy(pr, b.dataset.gsk)) { A.saveProgress(); A.audio().play('levelup'); } guildOpen = true; openBoard(); }; });
  box.querySelectorAll('[data-lgc]').forEach(b => { b.onclick = () => { const g = leagueGoalClaim(pr, b.dataset.lgc); if (g) { A.saveProgress(); A.audio().play('chest'); A.say(`[리그 주간 목표] ${g.text}: ${leagueGoalReward(g)}`, 'sys'); } guildOpen = true; openBoard(); }; });
  const gr = document.getElementById('gt-undo');
  if (gr) gr.onclick = () => { guildReset(pr); A.saveProgress(); guildOpen = true; openBoard(); };
  const gd = box.querySelector('.wb-guild');
  if (gd) gd.ontoggle = () => { guildOpen = gd.open; };
  // (one start at a time: the key is shut while the field loads — two taps were two wars started, startSeq)
  const go = document.getElementById('wb-go');
  go.onclick = () => {
    if (go.disabled || (w.jaeng && w.locked)) return;
    go.disabled = true;
    const started = w.jaeng ? startJaeng(cls, pickRole, {}) : startWar(pickWar, cls, pickRole, { side: pickSide });
    Promise.resolve(started).then(ok => { if (!ok && go.isConnected) go.disabled = false; });
  };
  A.showScreen('war-board');
}

/** The 격 worn and in the bag, marked by how they suit the role; a bag piece can be put on here. */
function loadoutHtml(cls, role) {
  const g = A.savedGear(cls);
  const worn = wornGyeoks(cls, g);
  const fitN = worn.filter(x => gyeokRoles(x).has(role)).length;
  const rec = REC_GYEOK[role].filter(id => A.GYEOK[id]).map(id => A.GYEOK[id].name).join(', ');
  const lines = worn.length ? worn.map(x => `<div class="${gyeokRoles(x).has(role) ? 'fit' : 'nofit'}">${gyeokRoles(x).has(role) ? '✓' : '✗'} ${A.gyeokText(x.id) || x.name}</div>`).join('')
    : '<div class="nofit">착용한 장비에 격이 없습니다.</div>';
  const bag = [];
  for (const kind of ['weapon', 'armor', 'shield', 'helmet', 'cape']) {
    for (const [tier, sp] of A.bagPieces(cls, kind)) {
      if (!sp) continue;
      const def = A.SPECIAL[sp];
      const gy = def && def.gyeok && A.GYEOK[def.gyeok];
      if (!gy || !gyeokRoles(gy).has(role) || g[kind + 'Sp'] === sp) continue;
      bag.push(`<div class="fit">✓ ${def ? A.specialName(def, cls.id) : sp} (${gy.name})<button class="btn" data-wear="${kind}|${tier}|${sp}">착용</button></div>`);
    }
  }
  return `<div class="wb-load"><b>장비 격</b>: 역할에 맞는 격 ${fitN}개 (격 하나당 역할 효과 +8%, 최대 +24%)<br>
    <small>추천 격: ${rec}</small>${lines}${bag.length ? '<b>가방에서 교체</b>' + bag.slice(0, 6).join('') : ''}</div>`;
}

function wornGyeoks(cls, g) {
  const out = [];
  for (const k of ['weapon', 'armor', 'shield', 'helmet', 'cape']) {
    const sp = g[k + 'Sp'] && A.SPECIAL[g[k + 'Sp']];
    if (sp && sp.gyeok && A.GYEOK[sp.gyeok]) out.push({ id: sp.gyeok, ...A.GYEOK[sp.gyeok] });
  }
  return out;
}

// ---------------------------------------------------------------- starting a war

async function startWar(id, cls, role, opts = {}) {
  const def = WARS[id];
  const map = A.M().ywar && def && A.M().ywar[def.map || id];
  if (!def || !map) return false;
  id = def.map || id; // (the field's pieces: 백호 난투 is fought on 백호성's)
  A.setChosenClass(cls);
  const seq = ++startSeq;
  // The battlefield's pieces, before the field is shown (장안성: ours drawn now, its pieces about our camp first).
  const camp = def.grand ? (window.__grandCamp !== undefined ? window.__grandCamp : Math.floor(Math.random() * 4)) : -1;
  // (maps2b: the sides drawn by lot, W.flip; the field's pieces about our own camp first)
  const flip = def.m2 && MAPS2[def.map].sides ? (window.__warFlip !== undefined ? window.__warFlip : Math.random() < 0.5 ? 1 : 0) : 0;
  const loads = loadField(`ywar/${id}_`, map, seq, camp >= 0 ? JANGAN.camps[camp] : def.m2 ? m2StartAt(def, flip, opts.side) : null);
  // The fighters' looks (aiLooks), kept for the session: a later war's frames are made already (see warmLooks).
  await aiLooksReady();
  if (seq !== startSeq) return true;
  const looks = sessionLooks;
  // The effects of the hero's own spells, the hits, kills and revives decoded now (off the main
  // thread). The fighters' spells are not: every class's kit at once was some 245 MB decoded at the
  // war's start, most of it never drawn — they are loaded as fighters come near the screen
  // (nearKitFx), each sheet past the effects' budget let go again (game.js fxTrim).
  const fxIds = new Set(['h_hit_tiger', 'h_kill', 'k_revive', A.FX.revive, A.FX.shield, A.FX.heal]);
  const skFx = id => { const d = id && SK[id]; if (!d) return; if (d.fx) fxIds.add(d.fx); if (d.fxs) for (const f of d.fxs) fxIds.add(f); };
  // (엔드게임 3차: the hero's own build, as it starts — A.startFxIds; every spell of its class was 147 sheets, past the budget)
  if (A.startFxIds && !window.__fxAll) for (const id of A.startFxIds(cls, { war: def })) fxIds.add(id);
  else for (const [id, d] of Object.entries(SK)) if (d.cls === cls.id) skFx(id);
  for (const col of Object.values(A.SHOT_FX || {})) fxIds.add(col);
  // (loaded too: an effect sheet is loaded as a run needs it, game.js fxWarm)
  loads.push(A.fxWarm(fxIds));
  // (the AI's piece lists, game.js kitPieces, made while the field loads if the title and town had not the time: setup's;
  //  then the session's kits, prefillLooks — as far as they get while the field loads: the start never waits on them)
  let loaded = false;
  const stopKits = () => loaded || seq !== startSeq;
  (async () => { if (A.kitWarmNow) await A.kitWarmNow(stopKits); await prefillLooks(looks, stopKits, cls); })().catch(() => {});
  // 통합 대항전: its gates' doors, the altar, the treasure, the camps' braziers.
  if (def.grand || def.m2) for (const n of ['war_sealstone1', 'war_sealstone2', 'war_sealstone3', 'war_totem', 'war_totem_r', 'war_bossaltar', 'war_seal', 'war_brazier'])
    if (!A.images[`prop/${n}.png`] && (A.M().prop || {})[n]) loads.push(A.loadImage(`prop/${n}.png`));
  if ((def.grand || def.m2) && A.M().beast && A.M().beast.garuda && !A.images['beast/garuda.png']) loads.push(A.loadImage('beast/garuda.png'));
  await Promise.all(loads);
  loaded = true;
  if (seq !== startSeq) return true; // (left, or another started, while it loaded: given up, not failed — game.js's town says a failure)
  // (5차 성능: 세션 첫 판이 일찍 열리면 풀이 비어 setup이 한 프레임에 장비 40벌을 지었다 — ×4에서 0.2~0.4초 멈춤. 아직 빈 풀은 여기서
  //  잘게 나눠 채운다, 0.7초까지만: 화면은 멈추지 않고, 다 찬 풀이면 바로 지나간다)
  const tFill = nowMs();
  await prefillLooks(looks, () => seq !== startSeq || nowMs() - tFill > 700, cls);
  if (seq !== startSeq) return true;
  const stage = {
    id: 'war_' + id, name: def.name, war: def, terrain: 'war', level: 10, monsters: [], intro: def.desc, pages: [],
  };
  pendingWar = { def, role: ROLES[role] ? role : 'dps', side: opts.side === 'def' ? 'def' : 'atk', idle: !!opts.idle, looks, grand: !!def.grand, camp, flip };
  A.startRun(cls, stage);
  return true;
}
let pendingWar = null, sessionLooks = null;
/**
 * A war's common state (the five setups: 대항전, 레이드, 「쟁」, 통합 대항전, 무한장 — each wrote these out, and drifted: the
 * base war had no `danger` to look at), the field's walkable tiles from its map (mp: the war's own; a raid passes its
 * `map` in `extra`), and the mode's own fields over it.
 */
function newWar(mp, extra) {
  skByCls = null; // (skOfCls: sorted again for the new war)
  return Object.assign({
    t: 0, over: false, side: 'atk', feed: [], ghosts: [], crates: [], zones: [], bodies: [], squads: [], nextId: 1, flow: new Map(),
    sndT: 0, shoutT: 0, fxN: 0, round: 1, gateDown: false, heroDmgK: 1, roleK: 1, thinkIdx: 0, events: [], danger: new Map(), dangerSig: '',
    map: mp ? { cols: mp.cols, rows: mp.rows, w: mp.w, h: mp.h, chunk: mp.chunk, ext: mp.ext, mini: mp.mini, walk: Uint8Array.from(mp.walk.join(''), c => (c === '.' ? 1 : 0)) } : null,
  }, extra);
}
/**
 * Counters for the tests (__warState().diag): whom the enemy's blows fall on, whom the healers mend, how long the guild's
 * fighters stand about their camp … — kept only under window.__warDiag (set it before the war starts): counting them cost
 * a look-around a fighter a frame (campIdle) and work in every blow.
 */
function warDiag(more) {
  if (!window.__warDiag) return null;
  return Object.assign({ atk: { hero: 0, tank: 0, other: 0 }, heal: { tank: 0, hero: 0, other: 0 }, campIdle: 0, stuck: {} }, more);
}
/** The start under way (startWar, startJaeng, startMuhan): bumped by each start and by releaseWar, so a start whose field was
 *  still loading when the board was left (or a second tap started another) stops at its next await instead of starting a
 *  war over the town. */
let startSeq = 0; // (a start given up returns true, as one handled: false is a field missing, which the town reports)
/**
 * The field's pieces (1024 pixels square) as decoded bitmaps, kept for the war (prefix: the field's, `ywar/cheong_` …):
 * drawn from their <img> each was decoded on the spot the first time it came into view (and again once the browser had
 * let it go) — a long frame each time the fight moved across the field. Another field's pieces are let go. A piece that
 * comes in after its start was given up (seq) is closed, not kept. Returns the loads.
 */
function loadField(prefix, map, seq, at = null) {
  const loads = [];
  for (const [path, bm] of mapBms) if (!path.startsWith(prefix)) { if (bm && bm.close) bm.close(); mapBms.delete(path); }
  streamLoading.clear();
  if (bigField(map)) {
    // (장안성 7488px: its 64 pieces whole were some 256 MB decoded. Only those about the start now, and the minimap's small
    //  picture; the rest as the view comes near them, fieldNeed)
    const mm = `${prefix}mm.${map.ext || 'png'}`;
    if (map.mini && !mapBms.has(mm)) loads.push(sheetBitmap(mm).then(bm => { if (bm && seq === startSeq) mapBms.set(mm, bm); else if (bm && bm.close) bm.close(); }));
    if (at) {
      const c = map.chunk, cx0 = Math.floor(at[0] * TILE / c), cy0 = Math.floor(at[1] * TILE / c);
      for (let cy = cy0 - 1; cy <= cy0 + 1; cy++) for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) {
        if (cx < 0 || cy < 0 || cx * c >= map.w || cy * c >= map.h) continue;
        const p = `${prefix}${cx}_${cy}.${map.ext || 'png'}`;
        if (!mapBms.has(p)) loads.push(sheetBitmap(p).then(bm => { if (!bm) return; if (seq !== startSeq || mapBms.has(p)) { if (bm.close) bm.close(); } else mapBms.set(p, bm); }));
      }
    }
    return loads;
  }
  for (let cy = 0; cy * map.chunk < map.h; cy++)
    for (let cx = 0; cx * map.chunk < map.w; cx++) {
      const p = `${prefix}${cx}_${cy}.${map.ext || 'png'}`; // (ext: webp for the fields cut since, repack_from_apk.py)
      if (!mapBms.has(p)) loads.push(sheetBitmap(p).then(bm => { if (!bm) return; if (seq !== startSeq || mapBms.has(p)) { if (bm.close) bm.close(); } else mapBms.set(p, bm); }));
    }
  return loads;
}
// The fighters' looks: four a class for the session, one for each step of a fighter's strength
// (aiLook), each in plain gear of its step and 연's own 코디 pieces (costume.js aiCostume) — a
// crowd of fifty in some forty looks rather than two a class. Fighters of a look share its
// composited frames (warmLooks), so the frames made stay about one look's worth (~0.5 MB) a look.
const LOOK_STEPS = 4;
async function aiLooksReady() {
  if (sessionLooks) return;
  await Promise.race([loadCostumes(), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  sessionLooks = Object.fromEntries(A.CLASSES.map(c => [c.id, Array.from({ length: LOOK_STEPS }, (_, i) => aiLook(c, i))]));
}
/**
 * The session's kits by class and 급 (W.looks, aiGear's pools) made while the field loads, a few milliseconds a task: the first
 * war of a session found every pool empty and made each kit in its setup (applyPersonas: some 70 kits, 250~500 ms of one
 * frame at a phone's speed). Each is made as setup made it (aiGear, about a 전투력 of its 급's band) and kept for the session, as
 * the first war's were for the wars after it; setup then picks among them and tunes the one it takes (game.js aiKitFor).
 */
/** prefillLooks while the title or the town stands idle (no run: game.js G), one kit a 60 ms; again after each run, to fill
 *  what a war's start cut short. */
function idlePrefill() {
  if (A.G() || !A.M() || !A.M().yhero2) { setTimeout(idlePrefill, 3000); return; }
  aiLooksReady().then(() => prefillLooks(sessionLooks, () => !!A.G(), null, 60)).then(done => { if (!done) setTimeout(idlePrefill, 3000); }, () => {});
}
async function prefillLooks(looks, stop, hero, gap = 0) {
  if (!looks || stop()) return false;
  const fake = { looks };
  let t0 = nowMs();
  // (the 급 about the field's middle first — the most of a field's fighters, fieldPlan — the farther ones as time allows)
  let mid = 0;
  try { mid = TIER_ORDER.indexOf(tierByCp(fieldMid({ heroCp: A.combatPower && hero ? A.combatPower(hero) : 0 }))); } catch (e) { mid = 0; }
  const tiers = TIER_ORDER.slice().sort((x, y) => Math.abs(TIER_ORDER.indexOf(x) - mid) - Math.abs(TIER_ORDER.indexOf(y) - mid));
  for (const tier of tiers) for (const cls of A.CLASSES) {
    const T = AI_TIERS[tier], key = cls.id + ':' + tier, max = topTier(tier) || tier === 'high' || tier === 'upper' ? 3 : 2;
    for (let n = 0; n < 6 && (looks[key] || []).length < max; n++) {
      if (gap || nowMs() - t0 > 8) { await new Promise(r => setTimeout(r, gap)); t0 = nowMs(); if (stop()) return false; }
      const lo = Math.max(T.cp, T.bot || 0), hi = Math.min(T.top, aiMaxCp(cls));
      if (!(hi > lo)) break;
      try { aiGear(fake, cls, lo + (hi - lo) * Math.random()); } catch (e) { break; }
    }
  }
  return true;
}
function aiLook(cls, step) {
  const gear = randGear(cls, 16 + step * 9 + rnd(0, 6));
  const cos = aiCostume(cls.id, step);
  if (cos) gear.cos = cos;
  return gear;
}
const mapBms = new Map();
/** A field too big to keep whole (장안성): its pieces streamed (loadField, fieldNeed). */
// (maps2b: 주작성 진입로 3456x5440 too: its 24 pieces whole were about 75 MB decoded; streamed once it has a minimap picture)
const bigField = m => !!(m && (m.w * m.h > 5000 * 5000 || (m.mini && m.w * m.h > 9e6)));
const STREAM_MAX = 16; // (pieces of a big field kept decoded at once: 1024 px each, about 4 MB)
const streamLoading = new Set();
/** A big field's piece wanted on the screen (drawMap): loaded now, the farthest from (cx, cy) let go past STREAM_MAX. */
function fieldNeed(path, m, cx, cy) {
  if (streamLoading.has(path) || mapBms.has(path)) return;
  streamLoading.add(path);
  const seq = startSeq;
  sheetBitmap(path).then(bm => {
    streamLoading.delete(path);
    if (!bm) return;
    if (seq !== startSeq || mapBms.has(path)) { if (bm.close) bm.close(); return; }
    mapBms.set(path, bm);
    const pre = path.slice(0, path.lastIndexOf('_', path.lastIndexOf('_') - 1) + 1), keys = [];
    for (const k of mapBms.keys()) if (k.startsWith(pre) && /_\d+_\d+\.\w+$/.test(k)) keys.push(k);
    if (keys.length <= STREAM_MAX) return;
    const far = k => { const [a, b] = k.slice(pre.length).split('.')[0].split('_').map(Number); return Math.hypot((a + 0.5) * m.chunk - cx, (b + 0.5) * m.chunk - cy); };
    keys.sort((a, b) => far(b) - far(a));
    for (const k of keys.slice(0, keys.length - STREAM_MAX)) { const o = mapBms.get(k); if (o && o.close) o.close(); mapBms.delete(k); }
  });
}

/** Called from startRun when the stage is a war: the field, both guilds, the hero's place. */
function setup() {
  if (pendingWar.muhan) return muhanSetup();
  if (pendingWar.jaeng) return jaengSetup();
  if (pendingWar.grand) return grandSetup();
  const G = A.G();
  const { def, role, side } = pendingWar;
  const M = A.M(), mp = M.ywar[def.map || def.id];
  const W = G.war = newWar(mp, {
    def, mode: def.mode, role, side, left: def.time, score: [0, 0], lastCmd: [0, 0], cmdSaid: 0,
    diag: warDiag(),
    looks: pendingWar.looks || {},
  });
  G.bossDue = false;
  // 연's PvP opening: an ink blot with 3, 2, 1, 시작 — nobody moves until it is done.
  W.countdown = 4;
  G.events = [];
  // The hero's level and spells: its best build, floored to the battlefield (전장 보정).
  const p = G.player, best = A.best()[G.cls.id];
  const start = Math.max(A.raidStart(best), 22);
  p.lvl = start;
  W.startLvl = start;
  p.next = A.xpFor(start);
  G.pendingLevels = 0;
  G.firstCard = false;
  A.applyBuild(start);
  // 격 that suit the role strengthen it (+8% each, three at most).
  const fit = (p.gyeoks || []).filter(g => gyeokRoles(g).has(role)).length;
  W.roleK = 1 + 0.08 * Math.min(3, fit);
  W.fit = fit;
  if (role === 'tank') { p.maxHp = Math.round(p.maxHp * 1.35 * W.roleK); p.hp = p.maxHp; }
  if (role === 'dps') W.heroDmgK = 1.15 * W.roleK;
  // The field's unit: the hero's own blow at its level, its gear counting at the square root.
  W.U = (6 + 1.2 * p.lvl) * Math.sqrt(Math.max(1, p.gearPower || 1));
  W.refHp = W.U * 22;
  // 전장 보정 by the hero's standing: the field's unit follows the hero's level and gear, but a
  // strong hero brings more than its blows (its spells' reach and holds, its 격, its armour, its
  // life given back — it holds a 거점 or the gate's mouth where a fighter falls). The enemy's
  // fighters and guards strike harder and last longer by the hero's 전투력 over the field's (foeKOf;
  // its 진영대장 strikes harder, its life, the war's objective, is left as it was): measured with the
  // test bots, a hero that stands about loses most wars, one that fights and plays the objective
  // wins most, not all.
  W.tier = A.promo ? A.promo(G.cls.id) : 0;
  W.foeK = window.__warFoeK || foeKOf(heroCpNow(G), FOE_MODE[W.def.id] ? W.def.id : W.mode);
  // The hero's armour counts at its square root against the guild's blows (as its gear does in
  // the unit): a well-armoured hero took as little as a third of what an AI fighter took.
  W.heroArmorK = Math.sqrt((20 + Math.min(46.7, Math.max(0, (p.armor || 0) + 2 * ((G.passives && G.passives.armor) || 0)))) / 20);
  // Teams: 0 is the hero's guild.
  W.teams = [0, 1].map(i => ({ id: i, name: GUILDS[i][0], color: GUILDS[i][1], cmd: null, squads: [], spawn: [0, 0], kills: 0 }));
  layout(W);
  // The hero, as one of its guild.
  W.hero = {
    id: 0, hero: true, team: 0, name: meName(G.cls.name), role, cls: G.cls, tx: 0, ty: 0, x: 0, y: 0, hp: 1, maxHp: 1, dead: false,
    stats: blankStats(), hitBy: new Map(), m: { h: 46 }, scale: 1,
  };
  const sp = W.teams[0].spawn;
  heroTo(sp[0], sp[1]);
  // Both guilds: four squads of five (the hero's squad has four besides the hero).
  for (const team of [0, 1]) {
    for (let s = 0; s < (W.def.squads || squadsOf('war')); s++) {
      const sq = { id: s, team, name: `${s + 1}분대`, members: [], leader: null, order: null, target: null, said: -9, focusT: 0 };
      W.squads.push(sq);
      W.teams[team].squads.push(sq);
      const plan = ['tank', 'healer', 'dps', 'dps', 'support'];
      // The hero fights in the second squad, the guild's main body (the first keeps the home
      // 거점 or the 진영대장, a post with little fighting).
      if (team === 0 && s === 1) plan.splice(plan.indexOf(role), 1);
      for (const r of plan) {
        const f = mkFighter(W, team, r, sq);
        sq.members.push(f);
      }
      sq.leader = sq.members.find(m => m.role === 'tank') || sq.members[0];
      sq.leader.leader = true;
    }
    W.teams[team].troops = [];
  }
  W.squads[1].members.push(W.hero);
  W.hero.squad = W.squads[1];
  // A 공격수 or 책사 hero has its squad's healer to itself (전담 치유사): it follows the hero, not the
  // tank, and mends the hero first. Without one the hero roamed out of every healer's reach.
  const pocket = (role === 'dps' || role === 'support') && W.squads[1].members.find(m => m.role === 'healer');
  if (pocket) pocket.pocket = true;
  applyPersonas(W);
  mkCommanders(W);
  mkTroops(W);
  // The escort's camps are set by its road (and the troops' posts by the camps), before anyone stands.
  if (W.mode === 'escort') resetEscort(W);
  heroTo(...W.teams[0].spawn);
  for (const b of W.bodies) {
    placeBody(W, b, b.home || W.teams[b.team].spawn);
    listOf(b.team).push(b);
  }
  // The enemy's gate can be struck by the hero's spells like any foe.
  if (W.gate && W.gate.team === 1) G.enemies.push(W.gate);
  if (W.sg) m2SiegeGates(W);
  W.alive = [0, 1].map(t => W.bodies.filter(b => b.team === t));
  orders(W, 0, true);
  orders(W, 1, true);
  endgameSetup(W);
  A.say(`[${def.name}] ${W.teams[0].name} 문파 대 ${W.teams[1].name} 문파, ${def.title}. 역할: ${ROLES[role].name}`, 'sys');
  if (def.m2 && Math.abs(W.foeK - 1) > 0.005) A.say(`[전장 보정] 상대 문파 전력 ×${W.foeK.toFixed(2)} (내 전투력에 맞춤)`, 'sys');
  if (fit) A.say(`역할에 맞는 격 ${fit}개: ${ROLES[role].name} 효과 +${Math.round((W.roleK - 1) * 100)}%`, 'sys');
  if (pocket) A.say(`${pocket.name}(${pocket.cls.name})${particle(pocket.name, '이')} 나를 맡아 치유합니다`, 'sys');
  // (연출 전수 점검 2026-12-13: 이 띠가 먹물 3, 2, 1 숫자 위에 겹쳐 떴다 — 숫자가 끝나고 「시작」이 걷힌 뒤에. later는 판의 시계라 셈 동안 멈춰 있다)
  A.later(1.1, () => { if (A.G() && A.G().war === W && !W.over) A.banner(`${def.name}: ${def.title}`); });
  openTalk(W);
  const btn = document.getElementById('war-sb-btn');
  if (btn) btn.hidden = false;
  document.body.classList.remove('jaeng', 'grand'); // (QA 2026-12-05: 앞 싸움의 꼬리표가 남지 않게)
  document.body.classList.remove('raidfight'); document.body.classList.add('war');
  W.idle = pendingWar.idle;
  warmLooks(W);
  guideReady(W);
}

// ================================================================ 사신수 2차 맵 (maps2b, 2026-12-16)
// The four wars and the 난투 on 연's big fields, laid out by MAPS2 (tools/war_maps2): 청룡 seven 거점 joined by roads (a 거점 cut
// off from its camp scores half and turns faster), the 설원 영수 on the river's banks; 백호 the 진영대장 hidden among its 은신처,
// seen only at its times, by the 봉화대 or near; 주작 the cart over five 관문 that move the camps up; 현무 평양성's four gates, the
// 수호석, the 봉인석 and the 현무 석상, the halves swapped; 난투 the ring closing on 왜성's court. What is shown is what counts.
const M2 = {
  capIso: 1.6, capBoost: 2, beastFirst: 70, beastEvery: 80, beastWarn: 8, beastHp: 14, beastSec: 22, comebackGap: 150,
  sight: 9, hideHpK: 3, exposeFrom: 150, exposeEvery: 45, exposeSec: 8, lowShow: 0.3, beaconSec: 4, beaconShow: 20, beaconCd: 40, dwell: [35, 55], escortsDown: 2,
  cartBack: 6, cartBackV: 0.35,
  sgGate: 9, sgGateSec: 40, sgStone: 7, sgStoneSec: 20, sgSeal: 9, sgSealSec: 24, sgCore: 12, sgCoreSec: 30, gatePick: { N: 0.4, W: 0.2, E: 0.2, S: 0.2 },
};
function m2StartAt(def, flip, side) {
  const L = MAPS2[def.map];
  if (L.sides) return L.sides[flip].spawn;
  return L.roles[def.mode === 'siege2' && side === 'def' ? 'defense' : 'attack'].spawn;
}
/** layout for a maps2b field: the sides (by lot, W.flip), the mode's points from MAPS2. */
function m2Layout(W) {
  const d = W.def, L = W.L = MAPS2[d.map];
  W.flip = L.sides ? (pendingWar && pendingWar.flip) || 0 : 0;
  const side = t => L.sides[t ^ W.flip];
  if (L.sides) for (const t of [0, 1]) W.teams[t].spawn = side(t).spawn.slice();
  W.mid = d.mid;
  if (W.mode === 'capture') {
    W.flags = L.flags.map(f => {
      const own = f.home === undefined ? -1 : f.home ^ W.flip, s = snap(W, f.at[0], f.at[1]);
      return { id: f.id, x: s[0], y: s[1], owner: own, prog: own === 0 ? -1 : own === 1 ? 1 : 0, name: f.name, linked: own >= 0, iso: false };
    });
    const ix = Object.fromEntries(L.flags.map((f, i) => [f.id, i]));
    W.links = W.flags.map(() => []);
    for (const [a, b] of L.links) { W.links[ix[a]].push(ix[b]); W.links[ix[b]].push(ix[a]); }
    W.campLinks = [0, 1].map(t => L.camp_links[String(t ^ W.flip)].map(id => ix[id]));
    W.capBoost = [0, 0];
    W.flagRate = [0, 0];
    W.m2b = { next: M2.beastFirst, bank: Math.random() < 0.5 ? 0 : 1, body: null, warned: false, n: 0 };
    m2Links(W);
  } else if (W.mode === 'commander' && L.altar) {
    W.hide = [0, 1].map(t => ({ spots: side(t).hideouts.map(p => snap(W, p[0], p[1])), at: 0, moveAt: rnd(...M2.dwell), down: 0 }));
    W.shown = [false, false];
    W.known = [null, null];
    W.showSaid = -1;
    const a = snap(W, L.altar.at[0], L.altar.at[1]);
    W.beacon = { x: a[0], y: a[1], name: L.altar.name, prog: [0, 0], until: [0, 0], cd: [0, 0] };
  } else if (W.mode === 'commander' && L.zones) {
    W.ring = { x: L.zones[0].at[0], y: L.zones[0].at[1], r: L.zones[0].r, dps: 0, i: 0, hurt: 0 };
    W.lateDone = false;
  } else if (W.mode === 'escort') {
    W.attacker = 0;
    const pts = d.path.map(p => snap(W, p[0], p[1]));
    W.path = [pts[0].slice()];
    W.cps = [];
    const cpAt = L.route.map(r => !Array.isArray(r));
    for (let i = 1; i < pts.length; i++) {
      const seg = pathCells(W, W.path[W.path.length - 1], pts[i]);
      for (const c of seg.slice(1)) W.path.push(c);
      if (cpAt[i]) W.cps.push({ i: W.path.length - 1, name: L.route[i].name });
    }
    W.cart = { i: 0, x: 0, y: 0, best: [0, 0], speed: L.cart.speed_tiles_per_sec, boost: 0, stage: 0, pushT: 0 };
  } else if (W.mode === 'siege2') m2SiegeLayout(W);
}
/** mkCommanders' places on a maps2b field. */
function m2CmdAt(W) {
  const L = W.L;
  if (L.sides) return [0, 1].map(t => L.sides[t ^ W.flip].cmd);
  const R = L.roles;
  if (W.mode === 'escort') return [R.attack.cmd, R.defense.cmd];
  return W.attacker === 0 ? [R.attack.cmd, R.defense.cmd] : [R.defense.cmd, R.attack.cmd];
}

// ------------------------------------------------ 청룡: links, the score table, the 설원 영수
/** Which 거점 are joined to their owner's camp by roads of its own 거점 (f.linked); the rest of a side's are cut off (f.iso). */
function m2Links(W) {
  for (const f of W.flags) { f.linked = false; f.iso = false; }
  for (const t of [0, 1]) {
    const q = W.campLinks[t].filter(i => W.flags[i].owner === t), seen = new Set(q);
    while (q.length) { const i = q.shift(); for (const j of W.links[i]) if (!seen.has(j) && W.flags[j].owner === t) { seen.add(j); q.push(j); } }
    for (const i of seen) W.flags[i].linked = true;
  }
  for (const f of W.flags) f.iso = f.owner >= 0 && !f.linked;
}
/** A second's points: the table by the 거점 held, the cut off ones at half. */
function m2CapScore(W) {
  const S = W.L.score, tab = S.per_flag_per_sec;
  for (const t of [0, 1]) {
    const mine = W.flags.filter(f => f.owner === t), n = mine.length;
    if (!n) { W.flagRate[t] = 0; continue; }
    const lk = mine.filter(f => f.linked).length, rate = tab[Math.min(n, tab.length - 1)] * (lk + S.isolated_k * (n - lk)) / n;
    W.flagRate[t] = rate;
    W.score[t] += rate;
  }
}
/** The turn's speed on a 거점 for the side pushing it: a cut off 거점 of the other's goes faster, and the 영수's gift doubles it. */
function m2CapK(W, f, push) {
  if (!W.links) return 1;
  const t = push > 0 ? 0 : 1;
  let k = 1;
  if (f.owner === 1 - t && f.iso) k *= M2.capIso;
  if (W.capBoost[t]) k *= M2.capBoost;
  return k;
}
function m2Captured(W, f) {
  if (!W.links) return;
  if (W.capBoost[f.owner]) {
    W.capBoost[f.owner] = 0;
    A.say(`[영수의 기운] ${W.teams[f.owner].name} 문파가 ${f.name}을(를) 두 배로 빨리 점령했다.`, f.owner === 0 ? 'sys' : 'warn');
  }
  m2Links(W);
}
function m2BeastTick(W, dt) {
  const B = W.m2b, G = A.G();
  if (B.body) {
    const b = B.body;
    if (b.dead) return;
    b.atkT -= dt;
    if (b.atkT <= 0) {
      b.atkT = 2;
      for (const t of [0, 1]) for (const e of W.alive[t]) if (!e.gate && hypot(e.tx - b.tx, e.ty - b.ty) <= 3) hit(W, b, e, W.refHp * 0.05 * rnd(0.8, 1.2));
      if (!G.dead && heroIn(W, b.tx, b.ty, 3)) hit(W, b, W.hero, W.refHp * 0.05);
    }
    return;
  }
  if (!B.warned && W.t >= B.next - M2.beastWarn) {
    // (막판 역전: the last minute with a gap of 150 or more, the beast on the trailing side's bank)
    const gap = W.score[0] - W.score[1];
    if (W.left <= 60 && Math.abs(gap) >= M2.comebackGap) { B.bank = (gap > 0 ? 1 : 0) ^ W.flip; B.comeback = true; }
    else { B.bank ^= 1; B.comeback = false; }
    B.warned = true;
    const spots = W.L.neutral.filter(n => n.kind === 'beast');
    B.spot = spots[B.bank] || spots[0];
    const near = B.bank ^ W.flip;
    A.herald('설원 영수 예고', `${M2.beastWarn}초 뒤 ${near === 0 ? '우리' : '적'} 쪽 둑`, 'purple', { pri: 6, ms: 1800 });
    A.say(`[설원 영수] ${M2.beastWarn}초 뒤 ${B.spot.name.replace(/.*\(|\)/g, '')}에 나타난다. 잡은 문파는 다음 점령이 두 배 빠르다.${B.comeback ? ' (뒤진 쪽 둑)' : ''}`, 'sys');
    return;
  }
  if (B.warned && W.t >= B.next) m2BeastSpawn(W);
}
function m2BeastSpawn(W) {
  const G = A.G(), B = W.m2b, [x, y] = snap(W, B.spot.at[0], B.spot.at[1]);
  const b = m2Body(W, { beast: true, kind: 'beast', name: '설원 영수', x0: x, x1: x, y0: y, y1: y, tx: x, ty: y, hp: W.refHp * M2.beastHp, sec: M2.beastSec, h: 110 });
  b.x = (x + 0.5) * TILE; b.y = (y + 1) * TILE - 6; b.atkT = 2;
  B.body = b;
  B.n++;
  G.enemies.push(b);
  A.banner('설원 영수 출현');
  orders(W, 0, true);
  orders(W, 1, true);
}
function m2BeastDown(W, by, b) {
  const B = W.m2b, killer = by && by.team >= 0 ? by : b.lastHitBy, t = killer && killer.team >= 0 ? killer.team : -1;
  B.body = null; B.warned = false; B.next = W.t + M2.beastEvery;
  if (t < 0) return;
  W.capBoost[t] = 1;
  credit(killer, 'obj', 50);
  A.herald('설원 영수 처치', `${W.teams[t].name} 다음 점령 두 배`, t === 0 ? 'gold' : 'red', { pri: 7, ms: 2000 });
  moment(W, `${W.teams[t].name}, 설원 영수 처치${killer === W.hero ? ' (내 일격)' : ''}`, t, { kind: 'beast', big: true, hero: killer === W.hero });
  orders(W, 0, true);
  orders(W, 1, true);
}

// ------------------------------------------------ 백호: 은신처, 드러남, 봉화대
/** The enemy's 대장 as `team` sees it: now (shown), else where it was last seen, else a guess among its 은신처. */
function m2Seen(W, team) { return W.hide ? W.shown[1 - team] : true; }
function m2Guess(W, team) {
  const t = 1 - team, k = W.known[t];
  if (k && W.t - k.t < 25) return [k.x, k.y];
  const P = W.plans && W.plans[team];
  // (the 봉화대 first when it can be lit; else the 은신처 in turn, from the one nearest the middle)
  if (P && W.beacon.cd[team] <= W.t && W.t > 40) return [W.beacon.x, W.beacon.y];
  const sp = W.hide[t].spots, i = P ? (P.search || 0) % sp.length : 0;
  if (P && m2Near(W, team, sp[i])) P.search = (P.search || 0) + 1;
  return sp[i];
}
function m2Near(W, team, at) { return W.alive[team].some(b => !b.troop && !b.cmdr && hypot(b.tx - at[0], b.ty - at[1]) < 5); }
function m2HideTick(W, dt) {
  const G = A.G();
  for (const t of [0, 1]) {
    const c = W.teams[t].cmd, H = W.hide[t];
    if (!c || c.dead) continue;
    // Its escorts: about it; two down, it moves on to its next 은신처 (once a fall of them).
    const down = W.teams[t].troops.filter(x => x.dead).length;
    if (down >= M2.escortsDown && H.down < M2.escortsDown) { H.moveAt = W.t; if (t === 0) A.say('[백호] 호위가 쓰러졌다. 우리 대장이 자리를 옮긴다.', 'warn'); }
    H.down = down;
    if (W.t >= H.moveAt) {
      H.at = (H.at + 1) % H.spots.length;
      c.home = H.spots[H.at];
      H.moveAt = W.t + rnd(...M2.dwell);
    }
    W.teams[t].troops.forEach((x, i) => { x.home = snap(W, c.tx + [-1, 1, -1, 1][i % 4] * 2, c.ty + (i < 2 ? -1 : 1) * 2); });
  }
  // Shown: from 2:30 at its times, below 30% always, by the other's 봉화대, or with a foe within sight.
  const el = W.def.time - W.left, Bc = W.beacon;
  const timed = el >= M2.exposeFrom && (el - M2.exposeFrom) % M2.exposeEvery < M2.exposeSec;
  if (timed && W.showSaid !== Math.floor((el - M2.exposeFrom) / M2.exposeEvery)) {
    W.showSaid = Math.floor((el - M2.exposeFrom) / M2.exposeEvery);
    A.herald('대장 드러남', `${M2.exposeSec}초`, 'purple', { pri: 5, ms: 1500 });
  }
  for (const t of [0, 1]) {
    const c = W.teams[t].cmd;
    if (!c || c.dead) { W.shown[t] = false; continue; }
    let s = timed || hpk(c) < M2.lowShow || Bc.until[1 - t] > W.t;
    if (!s) s = W.alive[1 - t].some(e => !e.troop && !e.cmdr && hypot(e.tx - c.tx, e.ty - c.ty) <= M2.sight) || (t === 1 && !G.dead && heroIn(W, c.tx, c.ty, M2.sight));
    W.shown[t] = s;
    if (s) W.known[t] = { x: c.tx, y: c.ty, t: W.t };
  }
  // The 봉화대: one side alone on it for 4 s lights it; the other's 대장 shows 20 s; 40 s before it lights again.
  const [n0, n1] = countAt(W, Bc.x, Bc.y, 2.2), who = n0 && !n1 ? 0 : n1 && !n0 ? 1 : -1;
  for (const t of [0, 1]) if (t !== who) Bc.prog[t] = Math.max(0, Bc.prog[t] - dt);
  if (who >= 0 && Bc.cd[who] <= W.t) {
    Bc.prog[who] += dt;
    if (Bc.prog[who] >= M2.beaconSec) {
      Bc.prog[who] = 0;
      Bc.until[who] = W.t + M2.beaconShow;
      Bc.cd[who] = W.t + M2.beaconCd;
      for (const b of W.alive[who]) if (hypot(b.tx - Bc.x, b.ty - Bc.y) <= 2.5) credit(b, 'obj', 25);
      A.herald('봉화', who === 0 ? `적 대장 ${M2.beaconShow}초 드러남` : `우리 대장이 ${M2.beaconShow}초 드러남`, who === 0 ? 'blue' : 'red', { pri: 6, ms: 1800 });
      moment(W, `${W.teams[who].name}, 봉화대 점화${heroIn(W, Bc.x, Bc.y, 2.5) && who === 0 ? ' (내 참여)' : ''}`, who, { hero: who === 0 && heroIn(W, Bc.x, Bc.y, 2.5), kind: 'flag' });
      orders(W, who, true);
    }
  }
}

// ------------------------------------------------ 주작: 관문, 물러남, 매복
function m2EscortTick(W, dt) {
  const c = W.cart, att = W.attacker, S = W.L.stages;
  if (c.moving) c.pushT = W.t;
  const passed = W.cps.filter(p => c.i >= p.i - 0.01).length;
  // (6 s with none pushing: back toward the last 관문 passed, never past it)
  const floor = passed ? W.cps[passed - 1].i : 0;
  if (!c.moving && W.t - c.pushT > M2.cartBack && c.i > floor) { c.i = Math.max(floor, c.i - M2.cartBackV * dt); cartPos(W); c.back = true; } else c.back = false;
  const st = Math.min(passed, S.length - 1);
  if (st !== c.stage) {
    const up = st > c.stage;
    c.stage = st;
    W.teams[att].spawn = snap(W, S[st].att[0], S[st].att[1]);
    W.teams[1 - att].spawn = snap(W, S[st].def[0], S[st].def[1]);
    for (const t of [0, 1]) for (const tr of W.teams[t].troops) tr.home = snap(W, W.teams[t].spawn[0] + (tr.id % 3 - 1) * 2, W.teams[t].spawn[1] + (t === att ? 2 : -2));
    if (up) {
      const p = W.cps[passed - 1];
      A.herald(`${p.name} 통과`, '부활 자리 앞으로', att === 0 ? 'blue' : 'red', { pri: 6, ms: 1600 });
      moment(W, `${W.teams[att].name}, ${p.name} 통과`, att, { kind: 'flag' });
    }
  }
}
/** The defence's ambush: the 매복 자리 by the road ahead of the cart (within 16 tiles of its next stretch). */
function m2Ambush(W) {
  const c = W.cart, ahead = W.path[Math.min(W.path.length - 1, Math.floor(c.i) + 14)];
  let best = null, bd = 1e9;
  for (const a of W.L.ambush) { const d = hypot(a.at[0] - ahead[0], a.at[1] - ahead[1]); if (d < bd) { bd = d; best = a; } }
  return bd < 16 ? best : null;
}

// ------------------------------------------------ 난투: the closing ring
function m2RingTick(W, dt) {
  const G = A.G(), Z = W.L.zones, R = W.ring, el = W.def.time - W.left;
  let i = 0;
  while (i + 1 < Z.length && el >= Z[i + 1].t) i++;
  const a = Z[i], b = Z[i + 1];
  R.r = b ? a.r + (b.r - a.r) * clamp((el - a.t) / (b.t - a.t), 0, 1) : a.r;
  R.x = a.at[0]; R.y = a.at[1];
  if (i !== R.i) { R.i = i; if (i > 0) A.herald('테가 좁아진다', `밖은 초당 ${Math.round(W.L.zone_dps[i] * 100)}%`, 'red', { pri: 5, ms: 1500 }); }
  R.dps = W.L.zone_dps[Math.min(i, W.L.zone_dps.length - 1)];
  if (R.dps > 0) {
    for (const t of [0, 1]) for (const f of W.alive[t].slice()) {
      if (f.cmdr || f.troop || f.dead || hypot(f.tx - R.x, f.ty - R.y) <= R.r) continue;
      f.hp -= f.maxHp * R.dps * dt;
      if (f.hp <= 0) kill(W, f, null);
    }
    const p = G.player;
    if (!G.dead && hypot(p.tx - R.x, p.ty - R.y) > R.r) {
      R.hurt += p.maxHp * R.dps * dt;
      if (R.hurt >= p.maxHp * 0.01) { A.hurtPlayer(R.hurt, null, true); R.hurt = 0; }
    } else R.hurt = 0;
  }
  // (1:50: the camps come into the court)
  if (!W.lateDone && el >= 110) {
    W.lateDone = true;
    for (const t of [0, 1]) { const q = W.L.sides[t ^ W.flip].late_respawn[0]; W.teams[t].spawn = snap(W, q[0], q[1]); }
    A.say('[난투] 부활 자리가 마당 안쪽으로 옮겨졌다.', 'sys');
  }
}
/** An order's spot drawn inside the ring (난투): the squads do not gather where the ring hurts. */
function m2InRing(W, sq) {
  const R = W.ring, o = sq.order;
  if (!R || !o || R.dps <= 0 && R.i === 0) return;
  const d = hypot(o.x - R.x, o.y - R.y), r = Math.max(2, R.r - 2);
  if (d <= r || (o.obj && o.obj.cmdr)) return;
  const s = snap(W, R.x + (o.x - R.x) / d * r, R.y + (o.y - R.y) / d * r);
  o.x = s[0]; o.y = s[1];
}

// ------------------------------------------------ 현무: 평양성
/** An objective's body (a gate, a 수호석, the 봉인석, the 석상, the 영수): its life through m2ObjHit, the hero's spells too. */
function m2Body(W, o) {
  const b = {
    war: true, gate: true, m2: true, team: -1, kind: o.kind, name: o.name, _hp: o.hp, maxHp: o.hp, sec: o.sec, beast: !!o.beast, ring: !o.beast && o.kind !== 'gate',
    x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1, tx: o.tx, ty: o.ty, m: { h: o.h || 70 }, scale: 1, stats: blankStats(), hitBy: new Map(), flash: 0, dead: false, capSec: -1, capUsed: 0, locked: false,
  };
  Object.defineProperty(b, 'hp', { get() { return this._hp; }, set(v) { const d = this._hp - v; if (d > 0) m2ObjHit(W, W.hero, this, d); else this._hp = v; }, enumerable: true });
  return b;
}
function m2ObjHit(W, src, b, dmg) {
  const G = A.G();
  if (b.dead || b.locked || !src) return;
  if (W.mode === 'siege2' && src.team !== W.attacker) return;
  const sec = Math.floor(G.t);
  if (b.capSec !== sec) { b.capSec = sec; b.capUsed = 0; }
  dmg = Math.min(dmg * (src.team >= 0 ? m2PerkObj(W, src, b) : 1), b.maxHp / b.sec - b.capUsed);
  if (!(dmg > 0)) return;
  b.capUsed += dmg;
  b._hp -= dmg;
  b.flash = 0.1;
  b.lastHitBy = src;
  credit(src, 'dmg', dmg);
  credit(src, 'obj', dmg / W.refHp * 6);
  if (onScreen(b)) num(W, b, dmg, false);
  if (b._hp <= 0) m2ObjDown(W, src, b);
}
function m2ObjDown(W, by, b) {
  if (b.dead) return;
  b.dead = true; b._hp = 0;
  const G = A.G(), at = G.enemies.indexOf(b);
  if (at >= 0) G.enemies.splice(at, 1);
  if (b.beast) return m2BeastDown(W, by, b);
  if (by) credit(by, 'obj', 60);
  m2SiegeStep(W, by, b);
}
function m2SiegeLayout(W) {
  const L = W.L, { cols, rows } = W.map;
  W.attacker = W.side === 'atk' ? 0 : 1;
  W.round = 1;
  W.sg = { stage: 0, pick: null, res: [null, null], at: [0, 0] };
  W.gateCell = new Uint8Array(cols * rows);
  W.sealPass = new Uint8Array(L.gates.length);
  W.objs = [];
  W.sgGates = L.gates.map((g, i) => {
    const [rx0, ry0, rx1, ry1] = g.rect, cells = [];
    for (let y = ry0; y <= ry1; y++) for (let x = rx0; x <= rx1; x++) if (W.map.walk[y * cols + x]) { cells.push([x, y]); W.gateCell[y * cols + x] = i + 1; }
    const front = snap(W, g.at[0], g.at[1]), inner = snap(W, g.inner[0], g.inner[1]);
    const hk = g.hp || 1, b = m2Body(W, { kind: 'gate', name: g.name, hp: W.refHp * M2.sgGate * hk, sec: M2.sgGateSec * hk, x0: rx0, x1: rx1, y0: ry0, y1: ry1, tx: front[0], ty: front[1], h: 90 });
    Object.assign(b, { i, id: g.id, cells, front, inner, outer: !g.sealed_by && !g.defense_only, inner2: !!g.sealed_by, post: !!g.defense_only });
    b.x = (rx0 + rx1 + 1) / 2 * TILE; b.y = (ry1 + 1) * TILE - 6;
    if (!b.post) W.objs.push(b);
    return b;
  });
  const obj = (o, kind, hp, sec, name) => {
    const [x, y] = snap(W, o.at[0], o.at[1]);
    const b = m2Body(W, { kind, name: name || o.name, hp: W.refHp * hp, sec, x0: x, x1: x, y0: y, y1: y, tx: x, ty: y, h: 80 });
    b.x = (x + 0.5) * TILE; b.y = (y + 1) * TILE - 6;
    W.objs.push(b);
    return b;
  };
  W.sgStones = L.guardians.map(g => obj(g, 'stone', M2.sgStone, M2.sgStoneSec));
  W.sgSeal = obj(L.seals[0], 'seal', M2.sgSeal, M2.sgSealSec);
  W.sgCore = obj(L.core, 'core', M2.sgCore, M2.sgCoreSec);
  m2SiegeReset(W);
}
/** The half's start: every objective whole, the gates shut, the camps at their places. */
function m2SiegeReset(W) {
  const R = W.L.roles, att = W.attacker, G = A.G();
  W.sg.stage = 0;
  W.sg.t0 = W.t;
  W.sg.res[att] = { stage: 0, depth: 0, t: 0 };
  for (const b of W.objs) { b._hp = b.maxHp; b.dead = false; b.capUsed = 0; }
  W.teams[att].spawn = snap(W, R.attack.spawn[0], R.attack.spawn[1]);
  W.teams[1 - att].spawn = snap(W, R.defense.spawn[0], R.defense.spawn[1]);
  // (the AI's gate: weighted, 북문 most; the hero's guild as the AI's, the hero free to go elsewhere)
  let r = Math.random(), pick = W.sgGates.find(g => g.outer);
  for (const g of W.sgGates.filter(g => g.outer)) { r -= M2.gatePick[g.id] || 0; if (r <= 0) { pick = g; break; } }
  W.sg.pick = pick;
  m2SiegeGates(W);
}
function m2SiegeGates(W) {
  const att = W.attacker, dfn = 1 - att, st = W.sg.stage;
  for (const g of W.sgGates) W.sealPass[g.i] = g.post ? 1 << dfn : g.dead ? 3 : g.outer ? 1 << dfn : 0;
  for (const g of W.sgGates) g.locked = g.post || g.dead || (g.inner2) || (g.outer && st > 0);
  for (const s of W.sgStones) s.locked = st !== 1;
  W.sgSeal.locked = st !== 2;
  W.sgCore.locked = st !== 3;
  W.gateKey = 's' + Array.from(W.sealPass).join('.');
  W.flow.clear();
  const G = A.G();
  G.enemies = G.enemies.filter(e => !e.m2 || e.beast);
  if (att === 0) for (const b of W.objs) if (!b.dead && !b.locked) G.enemies.push(b);
}
/** The objectives the attack goes for now. */
function m2SiegeTargets(W) {
  const st = W.sg.stage;
  if (st === 0) return W.sgGates.filter(g => g.outer && !g.dead);
  if (st === 1) return W.sgStones.filter(s => !s.dead);
  if (st === 2) return [W.sgSeal];
  return [W.sgCore];
}
function m2SiegeStep(W, by, b) {
  const att = W.attacker, S = W.sg, nm = W.teams[att].name;
  let line = '';
  if (b.kind === 'gate' && S.stage === 0) {
    S.stage = 1; line = `${b.name} 붕괴`;
    W.teams[att].spawn = snap(W, b.inner[0], b.inner[1]);
  } else if (b.kind === 'stone') {
    line = `${b.name} 파괴`;
    W.teams[att].spawn = snap(W, b.tx, b.ty - 3);
    if (W.sgStones.every(s => s.dead)) S.stage = 2;
  } else if (b.kind === 'seal') {
    S.stage = 3; line = '봉인석 파괴, 내성 북문 열림';
    const iN = W.sgGates.find(g => g.inner2);
    if (iN) iN.dead = true;
    W.teams[att].spawn = snap(W, b.tx, b.ty - 2);
  } else if (b.kind === 'core') { S.stage = 4; line = '현무 석상 파괴'; }
  S.res[att] = { stage: S.stage, depth: S.stage, t: W.t - S.t0 };
  m2SiegeGates(W);
  A.herald(line, `${nm} ${S.stage}단계`, att === 0 ? 'blue' : 'red', { pri: 8, snd: 'blast', ms: 2200 });
  moment(W, `${nm}, ${line}${by === W.hero ? ' (내 일격)' : ''}`, att, { hero: by === W.hero, big: true, kind: 'gate' });
  if (A.M().fx.h_kill && onScreen(b)) A.addFx('h_kill', b.x, b.y - 30, { scale: 1.4 });
  orders(W, 0, true);
  orders(W, 1, true);
}
/** How deep the attack has come: its stage, and the life taken from what it is on now (0..1). */
function m2SiegeDepth(W) {
  const T = m2SiegeTargets(W);
  if (W.sg.stage >= 4 || !T.length) return W.sg.stage;
  const part = Math.max(...T.map(b => 1 - b._hp / b.maxHp)) * (W.sg.stage === 1 ? 0.5 + 0.5 * (W.sgStones.filter(s => s.dead).length) : 1);
  return W.sg.stage + clamp(part, 0, 0.99);
}
function m2SiegeTick(W) {
  const G = A.G(), S = W.sg, att = W.attacker;
  const r = S.res[att], dep = m2SiegeDepth(W);
  if (dep > r.depth + 0.001) { r.depth = dep; if (Math.floor(dep) > r.stage) { r.stage = Math.floor(dep); r.t = W.t - S.t0; } }
  if (W.round === 1 && (W.left <= W.def.time - W.def.half) && S.stage < 4) {
    W.round = 2;
    W.left = W.def.half;
    A.say(`전반 종료: ${W.teams[att].name} 문파 ${r.stage}단계까지. 공수 교대!`, 'sys');
    A.banner('공수 교대!');
    W.attacker = 1 - att;
    for (const q of W.squads) { q.tac = null; q.route = null; q.routeKey = null; for (const m of q.members) m.lurk = 0; }
    m2SiegeReset(W);
    const cs = m2CmdAt(W);
    for (const t of [0, 1]) { W.teams[t].cmd.home = snap(W, cs[t][0], cs[t][1]); for (const tr of W.teams[t].troops) tr.home = m2TroopHome(W, t, tr.idx || 0); }
    for (const b of W.bodies) if (!b.dead) placeBody(W, b, b.home || W.teams[b.team].spawn);
    if (!G.dead) heroTo(...W.teams[0].spawn);
    orders(W, 0, true);
    orders(W, 1, true);
  }
}
function m2TroopHome(W, team, i) {
  const R = W.L.roles;
  if (W.mode === 'siege2' && team !== W.attacker) {
    const posts = [].concat(...Object.values(R.defense.posts)), p = posts[i % posts.length];
    return snap(W, p[0], p[1]);
  }
  const c = W.teams[team].cmd.home;
  return snap(W, c[0] + (i % 3 - 1) * 2, c[1] + (i < 3 ? -1 : 1) * 2);
}
/** The squads' orders on 평양성 (ordersMode). */
function m2SiegePlan(W, team, set, squads) {
  const S = W.sg, attack = team === W.attacker, T = m2SiegeTargets(W);
  const near = (p, side, r = 14) => W.alive[side].filter(b => !b.troop && !b.cmdr && hypot(b.tx - p[0], b.ty - p[1]) <= r).length;
  if (attack) {
    const sp = W.teams[team].spawn;
    let tgt = S.stage === 0 ? (S.pick && !S.pick.dead ? S.pick : T[0]) : T.slice().sort((a, b) => a._hp / a.maxHp - b._hp / b.maxHp || hypot(a.tx - sp[0], a.ty - sp[1]) - hypot(b.tx - sp[0], b.ty - sp[1]))[0];
    // (the hero's guild goes with the hero on a gate it has gone to)
    if (team === 0 && S.stage === 0 && !A.G().dead) { const p = A.G().player, hg = T.find(g => hypot(g.tx - p.tx, g.ty - p.ty) < 10); if (hg) tgt = hg; }
    if (!tgt) return;
    const at = tgt.front || [tgt.tx, tgt.ty];
    squads.forEach((q, i) => set(q, at[0] + ((i % 3) - 1) * 1.5, at[1] + (i > 2 ? 2 : 0), i < 3 ? 'gate' : 'hold', i < 3 ? tgt : null, i === 0 ? `${tgt.name}! 다 붙어요!` : null));
    return;
  }
  // The defence: posts over the gates until the attack shows where it goes; then the most of it there, one squad on the 석상.
  const posts = W.L.roles.defense.posts;
  if (S.stage === 0) {
    const hot = W.sgGates.filter(g => g.outer).map(g => [g, near(g.front, 1 - team, 9)]).sort((a, b) => b[1] - a[1])[0];
    if (hot && hot[1] >= 4) {
      const g = hot[0], rest = ['W', 'E', 'S', 'N'].filter(k => k !== g.id);
      squads.forEach((q, i) => { if (i < 3) set(q, g.inner[0] + ((i % 3) - 1) * 1.5, g.inner[1], 'hold', null, i === 0 ? `${g.name} 막아요!` : null); else { const p = posts[rest[(i - 3) % rest.length]][0]; set(q, p[0], p[1], 'hold'); } });
    } else squads.forEach((q, i) => { const p = [posts.N[0], posts.N[1], posts.W[0], posts.E[0], posts.S[0]][i % 5]; set(q, p[0], p[1], 'hold', null, i === 0 ? '성문마다 지켜요' : null); });
    return;
  }
  const core = W.sgCore;
  squads.forEach((q, i) => {
    const b = i === squads.length - 1 ? core : T[i % T.length] || core;
    set(q, b.tx + ((i % 3) - 1) * 1.5, b.ty + (b === core ? 2 : 1), 'defend', null, i === 0 ? `${b.name} 지켜요!` : null);
  });
}

// ------------------------------------------------ 패왕의 표식 (one): the field's best, the other side's blades on it
// (maps2b 자동 균형: a 13.4만 hero left to follow its 대열 topped every board and carried its guild. Now whoever leads the whole
//  field's board — kills and objective, the hero or an AI — wears the mark over its head from 1:00; every foe near goes for it.)
const KING = { from: 60, every: 5, pull: 3, min: 40 };
const kingVal = b => (b.stats ? b.stats.kills * 12 + b.stats.obj : 0);
function kingTick(W) {
  if (W.t < KING.from || W.t < (W.kingT || 0)) return;
  W.kingT = W.t + KING.every;
  let best = null, bv = KING.min;
  for (const b of W.bodies) if (b.cls && !b.cmdr && !b.troop && !b.dead && kingVal(b) > bv) { bv = kingVal(b); best = b; }
  if (!A.G().dead && kingVal(W.hero) > bv) best = W.hero;
  if (best === W.king) return;
  W.king = best;
  if (best === W.hero) A.say('[패왕의 표식] 전장 최고 기여. 적이 나를 노린다.', 'warn');
  else if (best) A.say(`[패왕의 표식] ${W.teams[best.team] ? W.teams[best.team].name + ' ' : ''}${best.name}`, 'sys');
}

// ------------------------------------------------ the tick, the orders' touches, the props
function m2Tick(W, dt) {
  kingTick(W);
  if (W.links) { m2BeastTick(W, dt); W.linkT = (W.linkT || 0) - dt; if (W.linkT <= 0) { W.linkT = 1; m2Links(W); } }
  if (W.hide) m2HideTick(W, dt);
  if (W.ring) m2RingTick(W, dt);
  if (W.mode === 'escort' && W.cps) m2EscortTick(W, dt);
  if (W.sg) m2SiegeTick(W);
}
/** After a side's orders (orders): the 영수 (two squads go for it), the ambush, the ring. */
function m2Orders(W, team) {
  const sq = W.teams[team].squads;
  if (W.m2b && W.m2b.body && !W.m2b.body.dead) {
    const b = W.m2b.body;
    for (const q of [sq[2], sq[3]]) if (q && q !== (team === 0 && W.hero.squad)) q.order = { x: b.tx + (q.id % 2 ? 1 : -1), y: b.ty, kind: 'gate', obj: b, face: [0, 0] };
  }
  if (W.cps && team !== W.attacker && sq.length > 2) {
    const a = m2Ambush(W), q = sq[sq.length - 1];
    if (a) { const s = snap(W, a.at[0], a.at[1]); q.order = { x: s[0], y: s[1], kind: 'hold', obj: null, face: [0, 0] }; }
  }
  if (W.ring) for (const q of sq) m2InRing(W, q);
  // (백호 2차: no squad goes at the hidden 대장 where it truly stands, whatever sent it: the 돌격 command, the 결전, a 신단's pull)
  if (W.hide && !W.shown[1 - team]) {
    const ec = W.teams[1 - team].cmd, g = m2Guess(W, team);
    for (const q of sq) if (q.order && (q.order.obj === ec || q.order.kind === 'assault')) { const s = snap(W, g[0] + (q.id % 3 - 1) * 1.5, g[1] + (q.id > 2 ? 1 : -1)); q.order = { x: s[0], y: s[1], kind: 'hold', obj: null, face: [0, 0] }; }
  }
}
/** The hero's 전장 각인 on a blow on a maps2b field (War.scale): a 대장 outside 백호 (there it is in the blow already), a foe by a cut off 거점. */
function m2PerkK(W, e) {
  if (!e || e.m2) return 1;
  let k = 1;
  if ((e.cmdr && W.mode !== 'commander') || e === W.king) k *= 1 + perk('leaderDmg');
  if (W.links && e.team >= 0 && W.flags.some(f => f.owner === e.team && f.iso && hypot(f.x - e.tx, f.y - e.ty) <= 6)) k *= 1 + perk('isoDmg');
  return k;
}
/** The war-perk's lift on an objective's blow (warperks.js: gateDmg on a gate or the 석상, leaderDmg off 영수). */
function m2PerkObj(W, src, b) {
  if (src !== W.hero) return 1;
  return b.kind === 'beast' ? 1 : 1 + (perk('gateDmg') || 0);
}
function m2Props(W, out) {
  const G = A.G(), K = W.king;
  if (K && (K.hero ? !G.dead : !K.dead)) out.push({ war: true, wprop: 'm2', king: K, x: K.hero ? G.player.x : K.x, y: (K.hero ? G.player.y : K.y) + 3 });
  if (W.objs) for (const b of W.objs) if (!b.dead) out.push({ war: true, wprop: 'm2', b, x: b.x, y: b.y + 2 });
  if (W.sgGates) for (const g of W.sgGates) if (g.post) out.push({ war: true, wprop: 'm2', b: g, x: g.x, y: g.y + 2 });
  if (W.m2b && W.m2b.body && !W.m2b.body.dead) out.push({ war: true, wprop: 'm2', b: W.m2b.body, x: W.m2b.body.x, y: W.m2b.body.y });
  if (W.beacon) out.push({ war: true, wprop: 'jp', name: 'war_brazier', x: W.beacon.x * TILE + TILE / 2, y: W.beacon.y * TILE + TILE - 10, k: 0.7, label: '봉화대' });
}
function drawM2Prop(W, p) {
  const G = A.G(), ctx = A.ctx, b = p.b;
  if (p.king) { const K = p.king, x = K.hero ? G.player.x : K.x, y = K.hero ? G.player.y : K.y; drawLabel('패왕의 표식', x, y - 84, '#ff9af0', 'bold 10px G11'); return; }
  if (b.beast) {
    const M = A.M(), d = M.beast && M.beast.garuda, im = A.pic('beast/garuda.png');
    if (d && im && im.width) {
      const k = 0.7, f = Math.floor(G.t * 6) % (d.cols || 1);
      if (b.flash > 0) { b.flash -= 0.016; ctx.globalAlpha = 0.7; }
      ctx.drawImage(im, f * d.cell[0], 0, d.cell[0], d.cell[1], Math.round(b.x - d.feet[0] * k), Math.round(b.y - d.feet[1] * k), Math.round(d.cell[0] * k), Math.round(d.cell[1] * k));
      ctx.globalAlpha = 1;
    }
    A.bar(b.x - 40, b.y - 120, 80, 5, b.hp / b.maxHp, '#c88aff');
    drawLabel('설원 영수', b.x, b.y - 124, '#e8c8ff', 'bold 11px G11');
    return;
  }
  const pic = { stone: 'war_totem', seal: 'war_sealstone2', core: 'war_bossaltar', gate: null }[b.kind];
  const im = pic && A.pic(`prop/${pic}.png`), k = b.kind === 'core' ? 0.9 : 0.75;
  if (im && im.width) {
    if (b.flash > 0) { b.flash -= 0.016; ctx.globalAlpha = 0.7; }
    if (b.locked && !b.post) ctx.globalAlpha = 0.6;
    ctx.drawImage(im, Math.round(b.x - im.width * k / 2), Math.round(b.y - im.height * k), Math.round(im.width * k), Math.round(im.height * k));
    ctx.globalAlpha = 1;
  }
  const top = b.y - (b.kind === 'gate' ? 70 : 96);
  if (b.post) { drawLabel('쪽문 (수성만)', b.x, b.y - 40, '#c8d8ff', 'bold 10px G11'); return; }
  if (!b.locked) A.bar(b.x - 40, top + 4, 80, 5, b._hp / b.maxHp, W.attacker === 0 ? '#ff8a5a' : '#58c8ff');
  drawLabel(`${b.name}${b.locked ? ' (잠김)' : ''}`, b.x, top, b.locked ? '#a0a0a0' : '#ffe8b0', 'bold 11px G11');
}
function drawM2Ground(G, W, ctx, ring) {
  if (W.ring && (W.ring.dps > 0 || W.ring.i > 0 || W.t > 20)) {
    const R = W.ring;
    const cx = R.x * TILE + TILE / 2, cy = R.y * TILE + TILE / 2, rr = R.r * TILE, far = rr + 80 * TILE;
    ctx.save();
    // (the ring reads as a ring: the ground outside it dims red, a band and its edge; up close the edge alone looked like a stray line)
    ctx.fillStyle = '#ff2a1a';
    ctx.globalAlpha = R.dps > 0 ? 0.16 : 0.08;
    ctx.beginPath();
    ctx.rect(cx - far, cy - far, far * 2, far * 2);
    ctx.arc(cx, cy, rr, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#ff3a2a';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, rr + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (W.beacon) { const B = W.beacon, lit = B.until[0] > W.t ? '#58e868' : B.until[1] > W.t ? '#ff4a3a' : '#ffd040'; ring(B.x, B.y, 2.2, lit); }
  if (W.m2b && W.m2b.warned && !W.m2b.body && W.m2b.spot) { const [x, y] = W.m2b.spot.at; ring(x, y, 2.5, Math.floor(G.t * 3) % 2 ? '#c88aff' : '#ffffff'); }
  if (W.cps) for (const p of W.cps) { const [x, y] = W.path[p.i]; ring(x, y, 1.2, W.cart.i >= p.i - 0.01 ? (W.attacker === 0 ? '#58e868' : '#ff4a3a') : '#ffd040'); }
}
/** Minimap marks (drawWarMinimap): the 영수, the 봉화대, the objectives, the ring. */
function m2Mini(W, ctx, dot, X, Y, ts, d) {
  if (W.ring) {
    ctx.save(); ctx.strokeStyle = '#ff3a2a'; ctx.lineWidth = 1.5 * d;
    ctx.beginPath(); ctx.arc(X(W.ring.x), Y(W.ring.y), W.ring.r * ts, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  if (W.m2b && W.m2b.body && !W.m2b.body.dead) dot(W.m2b.body.tx, W.m2b.body.ty, '#c88aff', 3);
  if (W.beacon) dot(W.beacon.x, W.beacon.y, '#ffd040', 2.5);
  if (W.objs) for (const b of W.objs) if (!b.dead) dot(b.tx, b.ty, b.locked ? '#909090' : '#ffd040', b.kind === 'core' ? 3.5 : 2.5);
  if (W.cps) for (const p of W.cps) { const [x, y] = W.path[p.i]; dot(x, y, W.cart.i >= p.i - 0.01 ? '#ffffff' : '#ffd040', 2); }
}
/** The HUD's objective line on a maps2b field. */
function m2HudLine(W) {
  if (W.links) return `, 초당 ${W.flagRate[0].toFixed(1)} : ${W.flagRate[1].toFixed(1)}${W.capBoost[0] ? ', 영수 기운' : ''} (목표 ${W.def.target}점)`;
  if (W.hide) return `, 처치 ${Math.floor(W.score[0])} : ${Math.floor(W.score[1])}, 적 대장 ${W.shown[1] ? '드러남' : '숨음'}`;
  if (W.ring) return `, 처치 ${Math.floor(W.score[0])} : ${Math.floor(W.score[1])} (목표 ${W.def.kills})${W.ring.dps > 0 ? `, 테 밖 초당 ${Math.round(W.ring.dps * 100)}%` : ''}`;
  if (W.sg) { const r = W.sg.res; return `, ${W.attacker === 0 ? '공성' : '수성'} ${W.round}국면, ${W.sg.stage}단계${r[1 - W.attacker] ? ` (상대 ${r[1 - W.attacker].stage}단계)` : ''}`; }
  return '';
}

function blankStats() {
  return { dmg: 0, heal: 0, taken: 0, obj: 0, kills: 0, deaths: 0, assists: 0, revives: 0, boss: 0 };
}

/** Where everything stands for the war's mode. */
function layout(W) {
  const d = W.def;
  if (d.m2) m2Layout(W);
  else if (W.mode === 'capture') {
    W.teams[0].spawn = d.spawns[0]; W.teams[1].spawn = d.spawns[1];
    W.flags = d.flags.map((at, i) => ({ x: at[0], y: at[1], owner: i === 0 ? 0 : i === 2 ? 1 : -1, prog: i === 1 ? 0 : (i === 0 ? -1 : 1), name: ['청', '중', '적'][i] }));
    for (const f of W.flags) { const s = snap(W, f.x, f.y); f.x = s[0]; f.y = s[1]; }
  } else if (W.mode === 'commander') {
    W.teams[0].spawn = d.spawns[0]; W.teams[1].spawn = d.spawns[1];
  } else if (W.mode === 'escort') {
    W.attacker = 0;
    W.path = pathCells(W, snap(W, ...d.path[0]), snap(W, ...d.path[1]));
    // (the cart's pace: 0.8 tiles a second took it 15 tiles before the defence came down the road and to the end in
    // 1:00~1:30 of a two-minute half, the second half a race to pass it: balance runs. At 0.5 a half is fought out.)
    W.cart = { i: 0, x: 0, y: 0, best: [0, 0], speed: 0.5, boost: 0 };
  } else if (W.mode === 'siege') {
    W.attacker = W.side === 'atk' ? 0 : 1;
    W.teams[W.attacker].spawn = d.outside;
    W.teams[1 - W.attacker].spawn = d.inside;
    const g = d.gate;
    W.gate = {
      war: true, gate: true, team: 1 - W.attacker, name: '현무 성문', hp: W.refHp * 18, maxHp: W.refHp * 18, x0: g.x0, x1: g.x1, y0: g.y0, y1: g.y1,
      tx: Math.round((g.x0 + g.x1) / 2), ty: g.y1, m: { h: 90 }, scale: 1, stats: blankStats(), hitBy: new Map(), flash: 0, prop: null,
    };
    W.gate.x = W.gate.tx * TILE + TILE / 2; W.gate.y = (g.y1 + 1) * TILE - 6;
    // 쪽문 (gate rule, 2026-11-28): the shut gate passes no one, its own side neither (it walked through its own gate
    // and the defence spilled out of it at will); the defence goes out and in by the 쪽문, on foot only.
    W.postern = new Set((d.posterns || []).map(([x, y]) => y * W.map.cols + x));
  }
  for (const t of W.teams) t.spawn = snap(W, t.spawn[0], t.spawn[1]);
  W.zones = (d.scouts || []).map(([x, y]) => { const s = snap(W, x, y); return { x: s[0], y: s[1], owner: -1, prog: 0, kind: 'scout', until: 0 }; });
}

function mkFighter(W, team, role, squad, want = null) {
  const classes = A.CLASSES.filter(c => rolesFor(c).includes(role));
  // A healer is a 도사 more often than not (연's healer); the 마도사 and 천인 the rest.
  // (warrank: a healer is a 도사 — only a 도사's 기원 mends others, mendsAll; it was a 도사 three times in five, the 마도사 and 천인 the rest)
  const poet = role === 'healer' && classes.find(c => c.id === 'poet');
  // (무한장: a class asked for its way of fighting, muhanFighter)
  const cls = (want && A.CLASSES.find(c => c.id === want)) || poet || pick(classes.length ? classes : A.CLASSES);
  const lv = Math.round(rnd(18, 42));
  // Its look by its strength (aiLooks): the step of its level, now and then one either side; the
  // same looks on every side (the ▼ over the head tells the sides apart).
  const pool = (W.looks = W.looks || {})[cls.id] = W.looks[cls.id] || Array.from({ length: LOOK_STEPS }, (_, i) => aiLook(cls, i));
  const step = clamp(Math.floor((lv - 18) / 6.01) + (Math.random() < 0.3 ? pick([-1, 1]) : 0), 0, pool.length - 1);
  const gear = pool[step];
  // 전장 보정: a fighter's own strength (level and gear) counts, but pulled toward the field's.
  const own = Math.sqrt(lv / 30) * (0.85 + 0.3 * Math.random());
  const pw = (1 + (own - 1) * 0.35) * (team !== 0 && !W.raid ? W.foeK || 1 : 1);
  const hpK = fighterHpK(role, cls);
  const name = baseName();
  const f = {
    war: true, id: W.nextId++, team, role, cls, kit: kitFor(cls), lv, gear, name, pw, squad,
    maxHp: W.refHp * hpK * pw, hp: 0, x: 0, y: 0, tx: 0, ty: 0, fx: 0, fy: 0, mt: 0, dur: 0.25, moving: false, phase: 0,
    face: 1, mdx: 0, mdy: 1, fdx: 0, fdy: 1, walkT: 0, pose: null, poseT: 0, flash: 0, stun: 0, slow: 0, curse: 0, st: null,
    m: { h: 46, area: 2000, id: 'f' }, scale: 1, kind: undefined, cd: { a: rnd(0, 1), b: rnd(2, 6), c: rnd(4, 10), d: rnd(8, 16), e: rnd(2, 5), r: 0 },
    thinkT: Math.random() * 0.125, target: null, dest: null, state: 'go', stats: blankStats(), hitBy: new Map(), dmgIn: [], shield: 0,
    speed: cls.speed || 70, dead: false, respawnAt: 0, carry: null, said: -9, bubble: null, aliveT: 0,
    // How well it reads a red floor: some step off at once, some late, some not at all.
    dodge: rnd(0.65, 0.97), react: rnd(0.1, 0.35),
    // (출발, 2026-12-10: the whole field stepped off in one frame as the count ended — 51 of 70 in a war; people
    //  go when they look up: most within the second, some two, a few three or four)
    goAt: startDelay(),
  };
  f.hp = f.maxHp;
  persona(f);
  f.style = warStyle(W, f);
  f.timid = timidOf(W, f);
  W.bodies.push(f);
  return f;
}

function fighterHpK(role, cls) {
  return { tank: 1.7, healer: 0.9, dps: 1.0, support: 1.05 }[role] * Math.sqrt(cls.hp / 140);
}

function randGear(cls, lv) {
  const line = A.GEAR[cls.id];
  const g = { armor: 0, weapon: 0, shield: -1, helmet: -1, cape: -1 };
  if (!line) return g;
  for (const kind of ['armor', 'weapon', 'shield', 'helmet', 'cape']) {
    const list = (A.plainList ? A.plainList(cls.id, kind) : null) || (line[kind] || []).map((_, i) => i);
    if (!list.length) continue;
    if ((kind === 'helmet' || kind === 'cape' || kind === 'shield') && Math.random() < 0.35) continue;
    const at = clamp(Math.round((lv / 45) * (list.length - 1) + rnd(-1.4, 1.4)), 0, list.length - 1);
    g[kind] = list[at];
  }
  return g;
}

function mkCommanders(W) {
  const d = W.def;
  let at;
  if (d.m2) at = m2CmdAt(W);
  else if (W.mode === 'escort') at = [d.cmdStart, d.cmdEnd];
  else if (W.mode === 'siege') at = W.attacker === 0 ? [d.cmdOut, d.cmdIn] : [d.cmdIn, d.cmdOut];
  else at = d.cmds;
  const units = ['3079', '9023'];
  for (const team of [0, 1]) {
    const unit = A.M().yunit && A.M().yunit[units[team]] ? units[team] : null;
    const c = {
      war: true, cmdr: true, id: W.nextId++, team, role: 'tank', cls: null, unit, name: `${W.teams[team].name} 진영대장`, lv: 50, pw: team === 1 ? W.foeK : 1,
      maxHp: W.refHp * (W.mode === 'commander' ? CMD_HP * (W.hide ? M2.hideHpK : 1) : W.mode === 'siege' ? 28 : 20), hp: 0, x: 0, y: 0, tx: 0, ty: 0, fx: 0, fy: 0, mt: 0, dur: 0.4, moving: false, phase: 0,
      face: 1, mdx: 0, mdy: 1, fdx: 0, fdy: 1, walkT: 0, pose: null, poseT: 0, flash: 0, stun: 0, slow: 0, curse: 0, st: null,
      m: { h: 96, area: 9000, id: unit || 'c' }, scale: 1.25, cd: { a: 1, b: 3, c: 6, d: 9, e: 4, r: 0 }, thinkT: 0, target: null, dest: null,
      stats: blankStats(), hitBy: new Map(), dmgIn: [], shield: 0, speed: 55, dead: false, respawnAt: 0, home: snap(W, ...at[team]), quietT: 0,
    };
    c.hp = c.maxHp;
    W.teams[team].cmd = c;
    W.bodies.push(c);
  }
}

/** Helmeted guards of each side (연's 평양성 and 동부여성 경비병) about the camp or the gate. */
function mkTroops(W) {
  const units = [['war_g1', 'war_g2', 'war_cap1'], ['war_g3', 'war_g4', 'war_cap2']];
  for (const team of [0, 1]) {
    const c = W.teams[team].cmd;
    let post = c.home;
    if (W.mode === 'siege' && team !== W.attacker) post = [W.gate.tx, W.gate.y0 - 3];
    if (W.mode === 'escort') post = team === W.attacker ? W.teams[team].spawn : snap(W, W.def.path[1][0], W.def.path[1][1] + 6);
    for (let i = 0; i < (W.hide ? 4 : 6); i++) { // (백호 2차: the 대장's four escorts)
      const u = units[team][i === 0 ? 2 : i % 2];
      const ok = A.M().yunit && A.M().yunit[u];
      const t = {
        war: true, troop: true, id: W.nextId++, team, role: 'dps', cls: null, unit: ok ? u : null, name: i === 0 ? '경비대장' : '경비병', lv: 30, pw: (i === 0 ? 1.3 : 1) * (team === 1 ? W.foeK : 1),
        maxHp: W.refHp * (i === 0 ? 1.1 : 0.55) * (team === 1 ? W.foeK : 1), hp: 0, x: 0, y: 0, tx: 0, ty: 0, fx: 0, fy: 0, mt: 0, dur: 0.3, moving: false, phase: 0,
        face: 1, mdx: 0, mdy: 1, fdx: 0, fdy: 1, walkT: 0, pose: null, poseT: 0, flash: 0, stun: 0, slow: 0, curse: 0, st: null,
        m: { h: 52, area: 3000, id: u }, scale: 1, cd: { a: rnd(0, 1.2), b: 3, c: 6, d: 9, e: 4, r: 0 }, thinkT: Math.random() * 0.2, target: null, dest: null,
        stats: blankStats(), hitBy: new Map(), dmgIn: [], shield: 0, speed: 58, dead: false, respawnAt: 0,
        home: W.mode === 'siege2' ? m2TroopHome(W, team, i) : snap(W, post[0] + (i % 3 - 1) * 2, post[1] + (i < 3 ? -1 : 1) * 2), idx: i,
      };
      t.hp = t.maxHp;
      W.teams[team].troops.push(t);
      W.bodies.push(t);
    }
  }
}

// ---------------------------------------------------------------- the field

function open(W, x, y, team = -1) {
  const m = W.map;
  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
  // 쪽문: open to the gate's own side, on foot (pass: never to a leap, a dash or a blink).
  if (W.postern && W.postern.has(y * m.cols + x)) return team === W.gate.team;
  if (!m.walk[y * m.cols + x]) return false;
  return !shutGate(W, x, y, team);
}
/** A tile of the standing gate: shut to everyone (its own side goes by the 쪽문). */
function shutGate(W, x, y, team = 0) {
  // (장안성: a 봉인석's tiles, shut to a guild until it broke that one, W.sealPass)
  if (W.gateCell) { const v = W.gateCell[y * W.map.cols + x]; return !!v && !(team >= 0 && W.sealPass && (W.sealPass[v - 1] >> team) & 1); }
  const g = W.gate;
  return !!(g && !W.gateDown && x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1);
}
/** The hero's sight for a blow (not a move): walls stop it, the shut gate only the side it shuts out (its own casters
 *  strike over it, as the AI's do). */
function seeOver(W, x0, y0, x1, y1) {
  const m = W.map, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3, g = W.gate;
  for (let i = 1; i <= n; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
    if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
    if (shutGate(W, x, y)) { if (!g || g.team !== 0) return false; continue; }
    if (!m.walk[y * m.cols + x] && !(W.postern && W.postern.has(y * m.cols + x))) return false;
  }
  return true;
}
/** A leap refused: counted (W.gateBlock, the tests) when it was the gate or a 쪽문 on its way that refused it. Always false. */
function gateBlocked(W, x0, y0, x1, y1) {
  if (!W.gate && !W.gateCell) return false;
  const n = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
    if (shutGate(W, x, y) || (W.postern && W.postern.has(y * W.map.cols + x))) { W.gateBlock = (W.gateBlock || 0) + 1; break; }
  }
  return false;
}
/** A tile a body may be carried over in one move (a leap, a dash, a blink): open, and neither the shut gate nor a 쪽문. */
function pass(W, x, y, team) {
  if (W.postern && W.postern.has(y * W.map.cols + x)) return false;
  return open(W, x, y, team);
}

/** The open tile nearest a point (spirals out). */
function snap(W, x, y) {
  x = clamp(Math.round(x), 0, W.map.cols - 1);
  y = clamp(Math.round(y), 0, W.map.rows - 1);
  for (let r = 0; r < 12; r++)
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && open(W, x + dx, y + dy)) return [x + dx, y + dy];
  return [x, y];
}

/** Steps from every open tile to (x, y): a breadth-first field, kept for reuse. */
let flowQ = new Int32Array(0);
function flowTo(W, x, y, team) {
  const key = x + ',' + y + ',' + (W.gate && (!W.gateDown || W.postern) ? (team === W.gate.team ? 'g' : 'n') + (W.gateDown ? 'd' : '') : '') + (W.gateCell ? W.gateKey + 't' + team : '');
  let f = W.flow.get(key);
  // (kept as the most recent: the oldest unused field goes first, not the oldest made — a camp's or a 거점's field, asked
  // for every step, was let go and made again every 97 new fields)
  if (f) { W.flow.delete(key); W.flow.set(key, f); return f; }
  const { cols, rows } = W.map, n = cols * rows;
  // (the field let go for room is filled again for this one: a new map-sized array a field was most of a march's garbage)
  let old = null;
  if (W.flow.size > 96) { const k0 = W.flow.keys().next().value; old = W.flow.get(k0); W.flow.delete(k0); }
  f = old && old.length === n ? old.fill(-1) : new Int16Array(n).fill(-1);
  // (성능 점검 2026-11-28: open() inlined and the four ways unrolled, in DIR4's order, the queue kept — the same field;
  // a siege's fields were a twentieth of its frame)
  if (flowQ.length < n) flowQ = new Int32Array(n);
  const q = flowQ, walk = W.map.walk, post = W.postern, g = W.gate, shut = !!(g && !W.gateDown), mine = !!(g && team === g.team), gc = W.gateCell, prt = W.portalRev, sp = W.sealPass, tb = team >= 0 ? 1 << team : 0;
  const pass = (nx, ny) => {
    const ni = ny * cols + nx;
    if (post && post.has(ni)) return mine;
    if (!walk[ni]) return false;
    if (gc && gc[ni] && !(sp && sp[gc[ni] - 1] & tb)) return false;
    return !(shut && nx >= g.x0 && nx <= g.x1 && ny >= g.y0 && ny <= g.y1);
  };
  let h = 0, t = 0;
  if (!open(W, x, y, team)) [x, y] = snap(W, x, y);
  f[y * cols + x] = 0;
  q[t++] = y * cols + x;
  while (h < t) {
    const c = q[h++], cx = c % cols, cy = (c - cx) / cols, dv = f[c] + 1;
    // DIR4: [0, 1], [-1, 0], [1, 0], [0, -1]
    if (cy + 1 < rows && f[c + cols] < 0 && pass(cx, cy + 1)) { f[c + cols] = dv; q[t++] = c + cols; }
    if (cx > 0 && f[c - 1] < 0 && pass(cx - 1, cy)) { f[c - 1] = dv; q[t++] = c - 1; }
    if (cx + 1 < cols && f[c + 1] < 0 && pass(cx + 1, cy)) { f[c + 1] = dv; q[t++] = c + 1; }
    if (cy > 0 && f[c - cols] < 0 && pass(cx, cy - 1)) { f[c - cols] = dv; q[t++] = c - cols; }
    // (통합 대항전: a portal's tile is a step from where it leads, the hall's door or a gate's front)
    const rv = prt && prt.get(c);
    if (rv) for (const a of rv) if (f[a] < 0) { const ax = a % cols, ay = (a - ax) / cols; if (pass(ax, ay)) { f[a] = dv; q[t++] = a; } }
  }
  W.flow.set(key, f);
  return f;
}

function pathCells(W, a, b) {
  const f = flowTo(W, b[0], b[1], -1), cols = W.map.cols, out = [a.slice()];
  let [x, y] = a;
  for (let i = 0; i < 400 && f[y * cols + x] > 0; i++) {
    const here = f[y * cols + x];
    let best = null;
    for (const [dx, dy] of DIR4) {
      const nx = x + dx, ny = y + dy, v = (nx >= 0 && ny >= 0 && nx < cols && ny < W.map.rows) ? f[ny * cols + nx] : -1;
      if (v >= 0 && v < here && (!best || Math.abs(nx - b[0]) < Math.abs(best[0] - b[0]))) best = [nx, ny];
    }
    if (!best) break;
    [x, y] = best;
    out.push([x, y]);
  }
  return out;
}

function placeBody(W, b, at) {
  const [x, y] = freeNear(W, at[0], at[1], b.team);
  A.leave(b);
  A.place(b, x, y);
  moved(b, 'place');
}
/** Who last moved a body, for the wall test (__wallCheck): war.js's own steps, or else game.js's. */
function moved(b, how) { b.mv = how; b.mvX = b.tx; b.mvY = b.ty; gridTouch(b); }
function freeNear(W, x, y, team) {
  for (let r = 0; r < 10; r++)
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = x + dx, ny = y + dy;
        if (open(W, nx, ny, team) && A.free(nx, ny)) return [nx, ny];
      }
  return snap(W, x, y);
}

function heroTo(x, y) {
  const G = A.G(), p = G.player, W = G.war;
  const [nx, ny] = freeNear(W, x, y, 0);
  p.tx = nx; p.ty = ny;
  p.x = nx * TILE + TILE / 2;
  p.y = ny * TILE + TILE - 6;
  p.stepping = false;
  if (W.hero) W.hero.__wc = null; // (set down, not carried: the wall test)
  p.moving = false;
}

// ---------------------------------------------------------------- per frame

export const War = {
  setup: () => setup(),
  /** Every piece of the war's screen let go (leaveWar, and game.js leaveHunt on any way out of a war). */
  exitUi: () => exitUi(),
  /** Android back over the war's own layers (game.js __appBack): true when one was closed. */
  backLayer: () => backLayer(),
  update: dt => update(dt),
  open: (x, y) => { const G = A.G(); return open(G.war, x, y, 0); },
  /** May body b stand on (x, y) (its own side's 쪽문, never the other's)? */
  openTo: (b, x, y) => { const W = A.G().war; return open(W, x, y, b.team === undefined ? 1 : b.team); },
  /** May fighter b step onto (x, y), taken already (game.js step)? Its own side's tile, yes. */
  share: (b, x, y) => share(b, x, y),
  /** Whether a body can be carried from (x0, y0) to (x1, y1) in one move (a leap, a dash, a pull):
   * the tile is open and no wall or shut gate stands on the straight line between. */
  clear: (x0, y0, x1, y1, sight = false) => {
    const W = A.G().war;
    if (W.raid) return true;
    if (sight) return seeOver(W, x0, y0, x1, y1);
    // (The shut gate and the 쪽문 stop every leap, its own side's too: the defence's hero leapt out through its own
    // gate and back, and a 돌진 at a foe beyond the wall carried it over — gate rule, 2026-11-28.)
    if (!pass(W, x1, y1, 0)) return gateBlocked(W, x0, y0, x1, y1);
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3;
    for (let i = 1; i < n; i++) if (!pass(W, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 0)) return gateBlocked(W, x0, y0, x1, y1);
    return true;
  },
  /** A tile the hero may be carried onto or over (a dash's steps, a blink's): not the shut gate nor a 쪽문. */
  pass: (x, y) => { const W = A.G().war; return W.raid ? open(W, x, y, 0) : pass(W, x, y, 0) || gateBlocked(W, x, y, x, y); },
  down: e => kill(A.G().war, e, A.G().war.hero),
  credit: (e, dmg) => heroHit(e, dmg),
  /** 전장 보정 for the hero's own blows: past about four fighters' blows a second (more for a
   * 공격수, and growing with the levels gained in the war) they are scaled down, so the war is the
   * guilds' and not one hero's, whatever its gear. */
  scale: (dmg, e) => {
    const G = A.G(), W = G.war;
    if (!W || !(dmg > 0)) return dmg;
    if (W.muhan && (!W.joined || G.dead)) return 0; // (무한장: a watcher strikes no one)
    // 「쟁」: no blow into or out of a camp.
    if (campSafe(W) && e && e.war && !e.gate && (e.team === 0 || inCamp(W, e) || inCamp(W, W.hero))) return 0;
    if (e && e.spawnG > G.t) return 0; // (쉼 없는 싸움: just up at its camp or raised) // (nor on its own guild: a status ticking on one; 「쟁」 and 통합 대항전) // (nor on its own guild: a status ticking on one)
    // (warrank: the first blows after a lull may fill WAR_FAIR.burst s of the cap at once — it was 3 s, a third of a fight's
    // damage at the first swing: a 3.2만 hero beat a 3.2만 AI 8 times in 8)
    const rate = heroRate(W, G.t, dmg, WAR_FAIR.burst);
    // (By its 전투력 as one of its guild (W.heroPw, applyPersonas): it was a fighter's worth whatever its 전투력 — a hero
    // of 1.5만 struck as hard as one of 7.5만 against the same guilds.)
    // (무한장: × the hero's 공격 buffs as they stand now, muhanBuffK — the same rule as a fighter's powK on its blows)
    const target = (W.muhan ? muhanBuffK() : W.raid ? 1 : warBuffK()) * W.U * 2.6 * clamp(W.heroPw || 1, 0.4, 2.4) * (1 + Math.min(WAR_FAIR.lvlMax, WAR_FAIR.lvlK * Math.max(0, G.player.lvl - W.startLvl))) * (W.role === 'dps' ? W.heroDmgK : 1) * (W.jaeng ? JAENG.heroK : 1);
    // (지존의 무게 2026-12-06: × WEAK_HIT on a fighter weaker than the hero, heroWeakK)
    const out = (rate > target * (W.grand ? JANGAN.heroCapK : 1) ? dmg * target * (W.grand ? JANGAN.heroCapK : 1) / rate : dmg) * (W.sbuff ? shrineK(W, W.hero, e) : 1) * heroWeakK(W, e) * (e && e.cmdr && W.mode === 'commander' ? (W.L ? 1 + perk('leaderDmg') : CMD_HERO_K) : 1); // (maps2b: no hidden ×2.5 on the 대장; the 백호 각인's own lift, shown on the gear)
    // (장안성: the cap a little higher, then every guild's weights and the hero's 전장 각인 after it)
    if (W.grand && W.jg) return out * grandDmgK(W, W.hero, e) * grandPerkK(W, e);
    if (W.L) return out * m2PerkK(W, e);
    if (!W.jaeng) return out;
    // 「쟁」: the guild's 역습 and the seals' gift count for the hero too; a hero away barely scratches.
    const j = out * (e && e.kind === 'boss' ? jaengBossK(W, 0) : W.comeback[0]) * (afk() ? JAENG.afkK : 1);
    return e && e.wb ? wbTake(W, e, j, false) : j;
  },
  heroDown: () => heroDown(),
  /** 무한장 (game.js mhChaseStep): the hero's next step on the way to a tile (the room's walls round), [0, 0] there. */
  heroWay: (tx, ty) => {
    const G = A.G(), W = G.war, p = G.player;
    if (!W || !W.map) return [0, 0];
    const f = flowTo(W, tx, ty, 0), cols = W.map.cols, rows = W.map.rows, h = f[p.ty * cols + p.tx];
    let best = null, bv = h < 0 ? 1e9 : h;
    for (const [dx, dy] of DIR4) {
      const nx = p.tx + dx, ny = p.ty + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const v = f[ny * cols + nx];
      if (v >= 0 && v < bv) { bv = v; best = [dx, dy]; }
    }
    return best || [0, 0];
  },
  // 무한장 (game.js): into the fight room, 전투 참여 / 관전으로, how it stands, the way out drawn
  startMuhan: (cls, opts) => startMuhan(cls, opts),
  muhanJoin: on => muhanJoin(on),
  /** 로비로 (the fight room's key): out to the lobby, not within MUHAN.calm s of a blow while fighting. */
  muhanLeave: (force = false) => {
    const G = A.G(), W = G && G.war;
    if (!W || !W.muhan || W.over) return false;
    if (!force && W.joined && !G.dead && G.t - (W.hero.lastHitT || -99) < MUHAN.calm) { A.say('싸우는 중에는 나갈 수 없습니다. 잠시 싸움에서 빠진 뒤에 나가세요.', 'warn'); return false; }
    muhanOut(W, G.dead ? 'down' : 'door');
    return true;
  },
  muhan: () => { const W = A.G() && A.G().war; return W && W.muhan ? W : null; },
  muhanOut: () => { const W = A.G() && A.G().war; return W && W.muhan && !MA.noDoor ? [(MA.out[0] + 0.5) * TILE, (MA.out[1] + 1) * TILE - 2] : null; },
  /**
   * The ground the hero is holding, if it stands on one: a 거점's circle, the cart's ring (pushing
   * or stopping it), a watch post not yet ours. game.js keeps the hero's leaps inside it (warHold).
   */
  anchor: () => {
    const G = A.G(), W = G.war;
    if (!W || W.raid || W.over || G.dead) return null;
    // (돌격 잠금: the same grounds as holdsZone — the 신단 and the ram's ring too, which a leap pulled the hero off)
    return holdsZone(W, { tx: G.player.tx, ty: G.player.ty, team: 0, hero: true });
  },
  /** 돌격 잠금: the ground the hero holds now (holdsZone; a raid's 모여라 and 정화 too), or null. */
  heroHolds: () => {
    const G = A.G(), W = G.war;
    return W && !G.dead ? holdsZone(W, { tx: G.player.tx, ty: G.player.ty, team: 0, hero: true }) : null;
  },
  /** The hero's pace in 통합 대항전 (game.js heroSpeed): slower while it carries the treasure. */
  speedK: () => {
    const W = A.G() && A.G().war;
    if (W && W.links && !A.G().dead) { const p = A.G().player; return W.flags.some(f => hypot(p.tx - f.x, p.ty - f.y) <= 3.2) ? 1 + perk('capMove') : 1; } // (청룡 2차: the 청룡 각인 on a 거점)
    if (!W || !W.grand || !W.jg) return 1;
    const p = A.G().player, onPost = W.jg.posts.some(q => hypot(p.tx - q.x, p.ty - q.y) <= JANGAN.capR + 1);
    return (W.hero && W.hero.relic ? GRAND.carrySlow : 1) * fxK(W, 0, 'stable', 'move') * (onPost ? 1 + perk('capMove') : 1);
  },
  grandPhase: () => grandPhase(),
  /** The player moved the hero (game.js input): not away. */
  moved: () => { const G = A.G(); if (G.war) G.war.movedT = G.t; },
  neediest: () => neediest(),
  heroHeal: (n, fx) => heroHeal(n, fx),
  healed: (m, n) => credit(A.G().war.hero, 'heal', n),
  drawBody: b => drawBody(b),
  drawMap: (cx, cy) => drawMap(cx, cy),
  drawGround: () => drawGround(),
  hud: () => hud(),
  /** True while the opening count runs: the field waits. */
  hold: dt => {
    const W = A.G().war;
    if (W && guideOpen()) return true; // (대항전 가이드: the war waits while it is open)
    if (!W || W.countdown <= 0) return false;
    const before = Math.ceil(W.countdown - 1);
    W.countdown -= dt;
    const now = Math.ceil(W.countdown - 1);
    if (now !== before && now >= 0) A.audio().play(now === 0 ? 'enter' : 'click');
    // (쟁·대항전의 막: 셋을 셀 때 전고, 0에 뿔나팔. 외부 CC0, docs/ext_assets.md)
    if (now !== before && !W.raid && !W.muhan) { if (now === 2) A.audio().play('ext_drums'); else if (now === 0) A.audio().play('ext_horn'); }
    if (W.countdown > 1) fidget(W, dt);
    return W.countdown > 1;
  },
  props: () => [],
  // 「쟁」 (game.js's hunt, calling in where marked 「쟁」)
  bossTick: dt => bossTick(dt),
  mobAct: (e, dt) => mobAct(e, dt),
  mobDown: e => mobDown(e),
  mobSpot: () => mobSpot(),
  jaengBodies: () => jaengBodies(),
  /** 「쟁」 월드 보스 (game.js draw loop): its form's sheet at its feet; false when not drawn (the sheet not in yet). */
  drawWb: (e, lx, ly) => wbDraw(A.ctx, e, A.G().t, e.x + (lx || 0) * 0.4, e.y + (ly || 0) * 0.4, { face: e.face || -1, k: e.wbK || 1 }),
  /** The bodies a raid mechanic (raidmech.js) falls on: the raid's party; in 「쟁」 every guild's fighters about the boss. */
  mechCrowd: () => { const G = A.G(), W = G.war; return W && W.jaeng ? (W.boss ? jaengBodies().filter(b => d2(b, W.boss) < WB.crowdR) : []) : G.party; },
  cam: (cx, cy) => {
    const G = A.G(), m = G.war.map, VW = A.VW(), VH = A.VH();
    // (test, the raid GIFs: window.__raidCam — the camera between the boss and the hero, the boss's side weighed more)
    if (G.war.raid && window.__raidCam && G.war.boss && G.war.boss.hp > 0) { const b = G.war.boss, p = G.player; return [Math.round(b.x * 0.75 + p.x * 0.25 - VW / 2), Math.round((b.y - 110) * 0.75 + p.y * 0.25 - VH / 2)]; }
    // (레이드 감사 2026-12-14: 영웅이 보스 남쪽에 서면 보스 발이 화면 위 밖이었다. 기믹을 시전하는 동안 카메라가 보스 쪽으로 35% 끌려가
    //  보스의 손과 장판의 모양이 함께 보이게, 부드럽게 오가며)
    if (G.war.raid) {
      const b = G.war.boss, M = G.mech, want = b && b.hp > 0 && M && M.list && M.list.length ? 0.35 : 0;
      G.camPull = (G.camPull || 0) + (want - (G.camPull || 0)) * 0.06;
      const p = G.player;
      if (b && G.camPull > 0.005) { const k = G.camPull; cx += Math.round((b.x - p.x) * k); cy += Math.round((b.y - 70 - p.y) * k); }
      // (보스 가시성 2026-12-15: game.js camBoss leans toward the boss as well; together never more than a fifth of the view
      //  off the hero, so the hero is not pushed under the HUD at the screen's edge)
      const bx = p.x - VW / 2, by = p.y - 30 - VH / 2;
      cx = Math.round(bx + clamp(cx - bx, -VW * 0.2, VW * 0.2));
      cy = Math.round(by + clamp(cy - by, -VH * 0.16, VH * 0.16));
      return [cx, cy];
    }
    // Test (__warCam = [x, y]): the camera on a spot of the field instead of the hero.
    if (window.__warCam) { cx = Math.round(window.__warCam[0] - VW / 2); cy = Math.round(window.__warCam[1] - VH / 2); }
    // 「쟁」 월드 보스: lifted while it is on screen, its head clear of the boss's bar (wbLift)
    else if (G.war.jaeng && G.war.wbBd) cy += wbLift(G, G.war, cx, cy, VW, VH);
    // 대항전 가이드: on the step's spot of the field.
    const gc = G.war.guideCam;
    if (gc && guideOpen()) { cx = Math.round(gc[0] - VW / 2); cy = Math.round(gc[1] - VH / 2); }
    // (장안성: 연 원본 그림 가장자리 네 칸은 검게 바래 있다. 화면이 그 띠를 비추지 않게 안쪽에서 멈춘다)
    const mg = G.war.grand ? 4 * TILE : 0;
    return [m.w > VW + 2 * mg ? clamp(cx, mg, m.w - VW - mg) : Math.round((m.w - VW) / 2), m.h > VH + 2 * mg ? clamp(cy, mg, m.h - VH - mg) : Math.round((m.h - VH) / 2)];
  },
  openBoard: () => openBoard(),
  // 레이드 (the raid of twenty-five on this file's fighters; game.js calls in where marked "공대")
  raidSetup: () => raidSetup(),
  // (레이드 기믹 2026-12-05, 탑 레이드의 층마다 제 땅: the new floor's map — its walk grid, the camp and the lair again, the raid set down at its camp)
  raidRefield: () => raidRefield(),
  raidAggro: () => raidAggro(),
  /** Whom the boss's floor and bolts aim at: the one it has turned on, else the nearest to it. */
  raidTarget: () => {
    const G = A.G(), W = G.war, ag = G.aggro;
    if (ag && (ag === G.player ? !G.dead : !ag.down)) return ag;
    let best = null, bd = 1e9;
    // (「쟁」: the guilds looked at from a turning first, so a tie falls on none in particular.)
    const off = W.jaeng ? (W.aimOff = ((W.aimOff || 0) + 1) % 3) : 0;
    for (const k of W.jaeng ? W.teamIds : [0]) for (const m of W.alive[(k + off) % (W.jaeng ? 3 : 1)]) { const d = W.boss ? d2(m, W.boss) : 0; if (d < bd) { bd = d; best = m; } }
    return best ? (best.hero ? G.player : best) : G.player;
  },
  raidSpot: (r0, r1) => raidSpot(r0, r1),
  raidLair: () => { const W = A.G().war; return freeNear(W, W.lair[0], W.lair[1], 1); },
  // 레이드 기믹 (raidmech.js): the lair's tile, the hero's blows a second, a raider carried (a pull, a knock)
  lairAt: () => A.G().war.lair.slice(),
  heroRate: () => raidHeroRate(A.G().war),
  // (the raid leader's call on a mechanic, and a raider's own word as it moves: the raid seen to read it)
  mechCall: (kind, lines) => { const W = A.G().war; if (W && W.calls) call(W, 'mech_' + kind, 5, lines); },
  mechTalk: (b, lines) => { const W = A.G().war; if (W && b && !b.dead && Math.random() < 0.5) talk(W, b, Math.random() < 0.6 ? '@raid.move' : lines); },
  mechPlace: (b, x, y) => { const W = A.G().war; if (W && !b.dead) placeBody(W, b, [x, y]); },
  raidOpen: (x, y) => { const W = A.G().war; return !W || open(W, x, y); }, // (game.js bossMove: a tile the raid's map walks)
  raidBossHp: () => raidBossHp(),
  hurt: (m, dmg, from) => raidHurt(m, dmg, from),
  raidScale: (dmg, e) => raidScale(dmg, e),
  raidCredit: (e, dmg, killed) => raidCredit(e, dmg, killed),
  raidCut: () => raidHeroCut(),
  // 엔드게임 3차: the boss's 무력화 gauge (game.js: a hold seen on it, its bar), the rage put off, the week's affix
  groggyHold: (e, add) => groggyHold(e, add, 'hero'),
  groHud: () => groHud(),
  groggyOn: e => !!(e && e.rg && e.rg.until > A.G().t),
  rageDelay: () => { const W = A.G().war; return (W && W.raid && W.rageDelay) || 0; },
  // 레이드 난이도 상향 (2026-11-29): how hard the boss hunts the hero (0 the raids up to 아이라바타 … 1 피의 제단), its rage the sooner
  heroThreat: () => heroThreat(),
  rageEarly: () => heroThreat() * HERO_THREAT_RAGE,
  diveHp: sec => { const W = A.G().war; return W.U * RAID.heroU * sec; },
  affix: () => { const W = A.G().war; return (W && W.raid && W.affix) || null; },
  get RAGE() { return RAID_RAGE; },
  rageBlast: bl => rageBlast(bl),
  rageBlastK: (x, bl) => rageBlastK(x, bl),
  raidHeroHurt: () => raidHeroHurtK(),
  /** 대항전·「쟁」: what mends the hero, at this share (game.js heal, its health coming back, 흡혈 buff): by its 전투력
   * over its guild's middle — a hero at or under it mends as before, a strong one at down to 0.55. A hero of 7.7만 lost
   * fourteen lives' worth of health in a war and mended it all as it came: 0 deaths in every war (balance runs). */
  heroHealK: () => {
    const W = A.G().war;
    if (!W || W.raid) return 1;
    // (warrank: one share for every 전투력 — the life it mends is its own, already as its 전투력's (heroWarShare); by 전투력
    // the strong mended at down to 0.55, which flattened the gap between a 3만 hero and a 7.5만 one.)
    // (대회 1:1: 받는 피해를 DUEL_LONG로 나눈 만큼 회복·흡혈·물약도 나눈다. 안 그러면 초당 회복과 흡혈이 피해에 비해 세 배가 되어
    //  회복 옵션을 두른 영웅은 한 번도 위험하지 않았음: 사용자 "혹시 뭐 흡혈 이런거 때문인가")
    return WAR_FAIR.heal / (W.duel ? DUEL_LONG : 1);
  },
  /** A hero's life at the raid's own level, for the servants' bites on a raider. */
  raidHeroHp: () => heroHpRef(A.G().war),
  /** The hero struck in a raid: its share of life, counted as a raider's. */
  // (Struck, as a fighter struck in hit() is: the healers' "being struck" — the tank first while
  // it is, the 보호 at the brink — saw the hero struck only by the guilds, never by the boss or its
  // servants, whose blows come here; a hero holding the 「쟁」 boss stood last in their eyes.)
  heroTaken: n => { const G = A.G(), W = G.war; if (n > 0) W.hero.lastHitT = G.t; credit(W.hero, 'taken', n / G.player.maxHp * W.refHp * (W.role === 'tank' ? 1.7 : 1)); },
  raidEnd: (win, title) => raidEnd(win, title),
  raidShow: () => showResult(A.G().war),
  raidRoles: cls => rolesFor(cls),
  raidRoleOf: cls => raidRoleOf(cls),
  ROLES,
};

function update(dt) {
  // (the look-arounds' grid is read only inside the frame's update: game.js asks between frames from lists as they stand)
  try { updateWar(dt); } finally { gridLive = null; }
}
/** The fallen's marks while they lie, the kill feed's last six seconds (in place: two new arrays a frame before). */
let gfT = 0;
const ghostOn = g => g.b.dead && gfT < g.until, feedOn = f => gfT - f.t < 6;
function ghostsFeed(W, t) { gfT = t; compact(W.ghosts, ghostOn); compact(W.feed, feedOn); }
/** The lists of the living by team, made again each frame into the same arrays (they are read within the frame only). */
function aliveLists(W, n) {
  const L = W.alive && W.alive.length === n && W.alive.reuse ? W.alive : (W.alive = Array.from({ length: n }, () => []));
  L.reuse = true;
  for (const l of L) l.length = 0;
  return L;
}
function updateWar(dt) {
  const G = A.G(), W = G.war;
  if (!W || W.over) return;
  nearKitFx(W);
  banterTick(W, dt); // (판 채팅)
  if (W.raid) return updateRaid(dt);
  if (W.muhan) return updateMuhan(dt);
  W.t += dt;
  W.left -= dt;
  // 대사 은행: the guild comes from behind (a kill-score war): one of them says so
  if (W.score && W.score.length === 2 && W.t >= (W.leadT || 0)) {
    W.leadT = W.t + 2;
    const lead = Math.sign(W.score[0] - W.score[1]);
    if (W.leadWas === -1 && lead === 1) { const b = W.bodies.find(x => x.team === 0 && !x.hero && x.cls && !x.dead && d2(x, W.hero) < 14); if (b) chat(W, b, 'comeback', '@war.comeback', { every: 30, must: true, gap: 1, emo: 'gains' }); }
    if (lead) W.leadWas = lead;
  }
  const p = G.player, h = W.hero;
  h.tx = p.tx; h.ty = p.ty; h.x = p.x; h.y = p.y; h.hp = p.hp; h.maxHp = p.maxHp; h.dead = G.dead;
  if (W.portal && !G.dead && portalStep(W, h)) { h.tx = p.tx; h.ty = p.ty; h.x = p.x; h.y = p.y; }
  // Lists of the living, by team, for every look-around this frame.
  const teams = teamsOf(W);
  aliveLists(W, teams.length);
  for (const b of W.bodies) if (!b.dead) W.alive[b.team].push(b);
  if (!h.dead) W.alive[0].push(h);
  if (W.gate && !W.gateDown) W.alive[W.gate.team].push(W.gate);
  if (W.teamIds) { jaengLists(W); dangerMap(W, G); }
  gridLive = gridBuild(W);
  // How many foes have each one as their target (pickFoe spreads the blows by it).
  for (const t of teams) for (const b of W.alive[t]) b.engaged = 0;
  for (const t of teams) for (const b of W.alive[t]) if (b.target && b.target.engaged !== undefined && !b.target.dead) b.target.engaged++;
  // Bodies: steps, statuses, timers every frame; thinking ~8 times a second, staggered.
  // (「쟁」: from a turning first body, so no guild steps first into the free tiles every frame.)
  const nb = W.bodies.length, off = W.teamIds ? (W.tickOff = ((W.tickOff || 0) + 7) % nb) : 0;
  for (let i = 0; i < nb; i++) {
    const b = W.bodies[(i + off) % nb];
    if (b.dead) {
      if (G.t >= b.respawnAt && b.respawnAt > 0) respawn(W, b);
      continue;
    }
    b.aliveT = (b.aliveT || 0) + dt;
    tickBody(W, b, dt);
  }
  if (!G.dead) h.aliveT = (h.aliveT || 0) + dt;
  if (afk()) W.afkT = (W.afkT || 0) + dt;
  heroRole(W, dt);
  warRoles(W);
  if (G.dead && W.heroBack && G.t >= W.heroBack) heroUp(W);
  if (W.pk) pkTick(W);
  if (W.jaeng) jaengTick(W, dt);
  else if (W.grand) grandTick(W, dt);
  else objectives(W, dt);
  W.cmdT = (W.cmdT || 0) - dt;
  if (W.cmdT <= 0) {
    W.cmdT = 1;
    rushTick(W);
    if (W.jaeng) { for (const t of W.teamIds) jaengPlan(W, t); jshrineOrders(W); }
    else if (W.grand) { for (const t of W.teamIds) grandPlan(W, t); }
    else {
      warPhase(W);
      orders(W, 0);
      orders(W, 1);
      commandOrders(W);
      shrineOrders(W);
      ramOrders(W);
      if (W.L) { m2Orders(W, 0); m2Orders(W, 1); }
    }
    for (const t of teamsOf(W)) squadTactics(W, t);
    heroLead(W);
  }
  if (!W.jaeng && !W.grand) warCommands(W, dt);
  endgameTick(W, dt);
  tacTick(W, dt);
  ghostsFeed(W, G.t);
  // Budgets for a field of fifty: numbers (each is several glyph pictures) and effects.
  // (화질 3차: roomFx() — as many again and half while the device keeps up)
  const nT = roomFx(30), nF = roomFx(45);
  if (G.texts.length > nT) G.texts.splice(0, G.texts.length - nT);
  if (G.fxs.length > nF) G.fxs.splice(0, G.fxs.length - nF);
  if (window.__dbgWar && window.__dbgWar.notext) G.texts.length = 0;
  if (window.__dbgWar && window.__dbgWar.nofx) G.fxs.length = 0;
  if (window.__wallCheck) wallCheck(W);
  if (W.jaeng) jaengShares(W);
  else if (!W.grand) checkEnd(W);
}

function tickBody(W, b, dt) {
  const G = A.G();
  if (!b.dead) stackOff(W, b, dt);
  A.advance(b, dt);
  if (W.portal && !b.moving && !b.dead) portalStep(W, b);
  if (b.moving) b.walkT += dt * 1000;
  b.flash = Math.max(0, b.flash - dt);
  holdCheck(W, b);
  b.stun = Math.max(0, b.stun - dt);
  b.stunPrev = b.stun;
  b.slow = Math.max(0, b.slow - dt);
  b.curse = Math.max(0, b.curse - dt);
  b.poseT = Math.max(0, b.poseT - dt);
  if (b.st) A.tickStatus(b);
  if (b.dead) return;
  for (const k in b.cd) b.cd[k] -= dt;
  // Health back slowly; quickly at the camp.
  const home = W.teams[b.team].spawn, atBase = Math.abs(b.tx - home[0]) + Math.abs(b.ty - home[1]) <= 4;
  // (not the 진영대장: 0.6%/s gave it back a 3% fall in two minutes while struck; it mends only out of a fight, thinkCmdr)
  if (!b.cmdr) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * (atBase ? 0.08 : 0.006) * dt);
  // (A raid's healers mend all the while: their mana comes back faster, or the raid's healing fell short.)
  if (b.mp < 1) b.mp = Math.min(1, b.mp + (atBase ? 0.1 : W.raid ? 0.06 : 0.022) * dt);
  if (W.diag && !W.raid && b.team === 0 && !b.troop && !b.cmdr) {
    // Standing about the camp more than five seconds after rising there, with no foe near and not
    // mending (the 1분대 that keeps a 거점 or the 진영대장 by the camp is at its post, not idle).
    const near = Math.abs(b.tx - home[0]) + Math.abs(b.ty - home[1]) <= 5;
    const post = b.squad && b.squad.order && Math.abs(b.squad.order.x - home[0]) + Math.abs(b.squad.order.y - home[1]) <= 6;
    if (near && !post && W.t - (b.upT || 0) > 5 && b.state !== 'retreat' && !nearest(W, b, 7)) {
      W.diag.campIdle += dt;
      const k = b.squad.id + ':' + b.role + ':' + b.cls.id;
      W.diag.stuck[k] = (W.diag.stuck[k] || 0) + dt;
      if (window.__warWhy) (W.diag.why = W.diag.why || {})[k] = [b.tx, b.ty, b.dest, b.state, b.moving, b.blocked, b.target && b.target.name, Math.round(hpk(b) * 100), b.squad.order && [b.squad.order.x, b.squad.order.y], b.carry ? 'carry' : '', b.kit.range];
    }
  }
  b.thinkT -= dt;
  if (b.thinkT <= 0) {
    b.thinkT += 0.125;
    if (b.thinkT < 0) b.thinkT = 0.125;
    // (Stepping apart from a spread spell's wind-up: that step is taken before the next thought;
    // it still strikes what is in reach.)
    if (b.scatterT > G.t && b.dest) { const t = b.target; if (t && t.team !== b.team && b.role !== 'healer' && alive(t) && d2(b, t) <= (b.kit.range > 1 ? b.kit.range + 0.5 : 1.5)) act(W, b, t); }
    else if (W.t < (b.goAt || 0) && !W.muhan && !nearest(W, b, 3)) { /* (출발: not yet — each its own moment, playStyle) */ }
    else if (b.stun <= 0 && !trollThink(W, b)) (W.jaeng ? thinkJaeng : W.grand ? thinkGrand : W.raid && !b.cmdr && !b.troop ? thinkRaid : think)(W, b);
    // Its own words now and then (its 급 and way: the server's best, a 뉴비, a 힐 집착 …).
    if (b.play && b.team === 0 && Math.random() < 0.006) personaTalk(W, b);
  }
  if (W.muhan && b.mhStyle && b.stun <= 0) muhanStyle(W, b);
  if (!b.moving && b.stun <= 0 && !b.dest && !b.troop && !b.cmdr) spread(W, b);
  if (!b.moving && b.stun <= 0 && b.dest && !(b.rootT > G.t)) walk(W, b);
}

// ------------------------------------------------ 플레이 스타일 (2026-12-10, 사용자 "플레이 스타일적인 부분에서는 없는지")
// Measured (style/probe.js, a war, a raid, a 쟁): the count stood everyone still as statues (97% of the bodies), then 51
// of 70 stepped off in the same frame; a red floor had 12~14 of the raid step off within one quarter second; a fallen one
// came back to whatever was nearest, its killer forgotten. So:
//  - the count: people mill about their camp (a turn, a step and back, a buff for show), and at the end each goes in its
//    own moment (startDelay); a red floor is seen at its own moment by each (dodgeJit: 0~0.35 s, most soon);
//  - 복수: a fallen one comes back for its killer two times in five, while it is near (20 s), and says so;
//  - the killer now and then shows off (an emoticon).
export const PLAY_STYLE = { dodgeJit: 0.35, revengeP: 0.4, revengeSec: 25, revengeR: 10, killEmo: 0.22, turn: 0.45, step: 0.3, buff: 0.06 };
function startDelay() {
  const r = Math.random();
  return r < 0.55 ? rnd(0, 0.7) : r < 0.9 ? rnd(0.7, 2) : rnd(2, 3.6);
}
/** The opening count: everyone at its camp turns, takes a step out and back, casts a buff for show. Cheap (a few a second). */
function fidget(W, dt) {
  const G = A.G();
  for (const b of W.bodies) {
    if (b.dead || !b.cls || b.troop || b.cmdr || b.gate || b.hero) continue;
    A.advance(b, dt);
    if (b.moving) { b.walkT += dt * 1000; continue; }
    b.poseT = Math.max(0, b.poseT - dt);
    if (!b.fid0) b.fid0 = [b.tx, b.ty];
    const r = Math.random();
    if (r < dt * PLAY_STYLE.turn) { const d = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); b.fdx = d[0]; b.fdy = d[1]; if (d[0]) b.face = d[0]; }
    else if (r < dt * (PLAY_STYLE.turn + PLAY_STYLE.step)) {
      const away = b.tx !== b.fid0[0] || b.ty !== b.fid0[1];
      const d = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const to = away ? b.fid0 : [b.tx + d[0], b.ty + d[1]];
      // (only onto a tile no one stands on or is bound for: a step out made the camp's shared tiles 0 → 1 in 5)
      if (open(W, to[0], to[1], b.team) && slotLoad(W, b, to[0], to[1]) === 0) { b.dest = to; walk(W, b); b.dest = null; }
    } else if (r < dt * (PLAY_STYLE.turn + PLAY_STYLE.step + PLAY_STYLE.buff) && onScreen(b)) {
      const id = b.party && b.party.buffs && b.party.buffs[0];
      if (id && SK[id] && fxOk()) { castFx(W, b, id, b); pose(b, 'cast'); }
    }
  }
}

/** One tile toward the body's destination along the field's paths; through its own side, round a foe. */
function walk(W, b) {
  const [dx0, dy0] = b.dest;
  if (b.tx === dx0 && b.ty === dy0) { b.dest = null; return; }
  const near = Math.abs(dx0 - b.tx) + Math.abs(dy0 - b.ty);
  const cols = W.map.cols;
  let opts;
  if (W.raid) {
    // A raid's field is open: straight on, the other way round when the first is taken.
    opts = A.towards(b, dx0, dy0);
    if (opts.length === 1) opts.push(opts[0][0] ? [0, pick([-1, 1])] : [pick([-1, 1]), 0]);
  } else if (near <= 3 && (opts = A.towards(b, dx0, dy0)).some(([dx, dy]) => open(W, b.tx + dx, b.ty + dy, b.team))) {
    // (Close by, straight on; round by the paths when a wall stands in the straight way.)
  } else {
    // (a far destination by a shared point on a 3-tile grid: a crowd marching to forty spots made forty fields a second;
    // within 9 tiles on a 2-tile grid — a chase's target moves a tile and its chasers' fields were all made again; the last
    // 4 tiles to the very tile, and to it too where the shared point is not reached from here or reached already)
    const g = near > 9 ? 3 : near > 4 ? 2 : 0;
    const [fx0, fy0] = g ? snap(W, Math.round(dx0 / g) * g, Math.round(dy0 / g) * g) : [dx0, dy0];
    let f = flowTo(W, fx0, fy0, b.team);
    if (f[b.ty * cols + b.tx] <= 0 && (fx0 !== dx0 || fy0 !== dy0)) f = flowTo(W, dx0, dy0, b.team);
    // A destination it cannot reach (behind the shut gate, in the castle's wall walk, across water): it stood on the spot
    // for good (엔드게임 점검 2026-11-28: the siege's fighters sent to roam or hunt inside the castle stood still before it,
    // 6~40 of them a war). Now to the nearest tile it can reach.
    if (f[b.ty * cols + b.tx] < 0) {
      const alt = reachNear(W, b, dx0, dy0);
      b.dest = alt && (alt[0] !== b.tx || alt[1] !== b.ty) ? alt : null;
      if (W.diag) W.diag.unreach = (W.diag.unreach || 0) + 1;
      return;
    }
    const here = f[b.ty * cols + b.tx];
    opts = [];
    for (const [dx, dy] of DIR4) {
      const nx = b.tx + dx, ny = b.ty + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= W.map.rows) continue;
      const v = f[ny * cols + nx];
      if (v >= 0 && (here < 0 || v < here)) opts.push([dx, dy, v]);
    }
    opts.sort((a, c) => a[2] - c[2]);
  }
  const dur = 0.25 * 70 / b.speed * (b.slow > 0 ? 1.6 : 1) * (surging(W, b) ? 1 / TACTICS.surge.speed : 1) * (b.carry && b.role !== 'support' ? 1.25 : 1) * (b.relic ? 1 / GRAND.carrySlow : 1) * (W.grand && W.jg ? 1 / fxK(W, b.team, 'stable', 'move') : 1) * (b.cmdr ? 1.3 : 1) / (1 + (W.sbuff ? shrineOn(W, b.team, 'speed') : 0));
  const safe = (W.raid || W.jaeng) && W.danger.size && !W.danger.has(dk(b.tx, b.ty));
  // A free tile first; else through one of its own side (연's players pass through each other and
  // stand on one another: the crowd at a gate or round a boss no longer jams). A foe's tile stays shut.
  for (let pass = 0; pass < 2; pass++)
    for (const [dx, dy] of opts) {
      const nx = b.tx + dx, ny = b.ty + dy;
      if (!open(W, nx, ny, b.team)) continue;
      // Not onto a red tile it has seen (a careless one walks in anyway).
      if (safe && W.danger.has(dk(nx, ny)) && b.dodge > 0.6) continue;
      if (pass === 0 && !A.free(nx, ny)) continue;
      if (A.step(b, dx, dy, dur)) { b.fdx = dx; b.fdy = dy; b.blocked = 0; b.side = 0; moved(b, 'walk'); return; }
    }
  // A tile full of its own side (three on it already): one standing there changes places (both step).
  if (opts.length) {
    const [dx, dy] = opts[0], o = A.occ.get(k2(b.tx + dx, b.ty + dy));
    if (o && o.war && o.team === b.team && !o.moving && !o.dead && !o.cmdr && !o.gate && !o.wprop && open(W, b.tx + dx, b.ty + dy, b.team) && open(W, b.tx, b.ty, o.team)) {
      A.leave(o);
      A.leave(b);
      const ox = o.tx, oy = o.ty;
      startStep(o, b.tx, b.ty, dur);
      startStep(b, ox, oy, dur);
      moved(o, 'swap'); moved(b, 'swap');
      b.fdx = dx; b.fdy = dy; b.blocked = 0;
      return;
    }
  }
  // Blocked by a foe: round it, to one side (kept, not a random step each time: the back and forth
  // of a jam), the side toward its goal first.
  b.blocked = (b.blocked || 0) + 1;
  if (b.blocked > 2 && opts.length) {
    const [fx] = opts[0];
    if (!b.side) { const along = fx ? Math.sign(dy0 - b.ty) : Math.sign(dx0 - b.tx); b.side = along || pick([-1, 1]); }
    for (const sgn of [b.side, -b.side]) {
      const dx = fx ? 0 : sgn, dy = fx ? sgn : 0;
      if (open(W, b.tx + dx, b.ty + dy, b.team) && A.step(b, dx, dy, dur)) { b.fdx = dx; b.fdy = dy; b.side = sgn; moved(b, 'side'); break; }
    }
    b.blocked = 0;
  }
}

/** The tile nearest (x, y) that body b can walk to from where it stands (by its side's open tiles), or null. */
let rnF = new Int16Array(0), rnQ = new Int32Array(0);
function reachNear(W, b, x, y) {
  // (kept for the body while its destination and the gate stand as they were: no new field a step)
  x = clamp(Math.round(x), 0, W.map.cols - 1); y = clamp(Math.round(y), 0, W.map.rows - 1);
  const key = x + ',' + y + ',' + (W.gateDown ? 1 : 0);
  if (b.rnKey === key) return b.rnAt;
  // (성능 점검 2026-11-28: the field and the queue kept between calls — two new arrays of the map's size for every body
  // whose destination moved were most of a siege's garbage — the field filled afresh each time, the same search)
  const { cols, rows } = W.map, n = cols * rows;
  if (rnF.length !== n) { rnF = new Int16Array(n); rnQ = new Int32Array(n); }
  const f = rnF.fill(-1), q = rnQ;
  let h = 0, t = 0;
  f[b.ty * cols + b.tx] = 0; q[t++] = b.ty * cols + b.tx;
  while (h < t) {
    const c = q[h++], cx = c % cols, cy = (c - cx) / cols;
    for (let k = 0; k < 4; k++) {
      const nx = cx + DIR4[k][0], ny = cy + DIR4[k][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (f[ni] >= 0 || !open(W, nx, ny, b.team)) continue;
      f[ni] = f[c] + 1; q[t++] = ni;
    }
  }
  b.rnKey = key;
  b.rnAt = null;
  for (let r = 0; r < 16 && !b.rnAt; r++) {
    let bd = 1e9;
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || f[ny * cols + nx] < 0) continue;
      if (f[ny * cols + nx] < bd) { bd = f[ny * cols + nx]; b.rnAt = [nx, ny]; }
    }
  }
  return b.rnAt;
}
/** A step to a tile already cleared for it (a swap in a crowd): as game.js's step, without the check. */
function startStep(b, nx, ny, dur) {
  b.fx = b.tx; b.fy = b.ty;
  b.tx = nx; b.ty = ny;
  b.mt = 0;
  b.dur = dur;
  b.moving = true;
  const dx = nx - b.fx, dy = ny - b.fy;
  if (dx) b.face = dx > 0 ? 1 : -1;
  b.mdx = dx; b.mdy = dy;
  enter(b, nx, ny);
}
/** Onto a tile in game.js's books: its holder when none holds it, else one sharing it. */
function enter(b, x, y) {
  const k = k2(x, y);
  if (!A.occ.has(k) && !A.crowd.has(k)) { A.occ.set(k, b); return; }
  const c = A.crowd.get(k);
  if (c) c.push(b); else A.crowd.set(k, [b]);
}

// ---------------------------------------------------------------- the crowd
//
// 바람의나라 연: players pass through each other and heap on a spot (its client sets unit collision
// apart for friends and for foes, by mode: COLLIDE_FRIENDLY_BY_MODE / COLLIDE_ENEMY_BY_MODE). Here a fighter may
// step onto a tile of its own side (up to SHARE_CAP on one, the hero counted), never onto a foe's,
// so a gate, a line of tanks or a boss's ring still holds against the other side. Bodies sharing a
// tile stand a little apart on it (stackOff), spread to a free tile beside when they have stood a
// while (spread), and are drawn see-through over the hero and over each other (overAlpha).
// A blade does not run at its target's own tile any more (taken, it left the blade circling): it
// takes a place round the target (meleeSlot: the nearest with room, kept a while, a tile another
// is bound for counted as taken), or turns to a foe with room round it, or waits in the second ring.
const SHARE_CAP = 3;

function share(b, x, y) {
  const G = A.G(), W = G.war;
  if (!W || !b.war || b.gate || b.wprop || b.cmdr) return false;
  const k = k2(x, y), h = A.occ.get(k), c = A.crowd.get(k), p = G.player;
  const hero = !G.dead && ((p.tx === x && p.ty === y) || (p.stepping && p.sfx === x && p.sfy === y));
  if (h && (!h.war || h.gate || h.wprop || h.cmdr || h.team !== b.team)) return false;
  if (hero && b.team !== 0) return false;
  if (!h && !hero && !(c && c.length)) return false;
  let n = (h ? 1 : 0) + (hero ? 1 : 0);
  if (c) for (const o of c) { if (o.team !== b.team) return false; n++; }
  return n < SHARE_CAP;
}

/** How many of b's side stand on (or are bound for) a tile; 99 when a foe holds it. */
function slotLoad(W, b, x, y) {
  const G = A.G(), k = k2(x, y), h = A.occ.get(k), c = A.crowd.get(k), p = G.player;
  let n = 0;
  if (h && h !== b) { if (!h.war || h.gate || h.wprop || h.team !== b.team) return 99; n++; }
  if (c) for (const o of c) if (o !== b) { if (o.team !== b.team) return 99; n++; }
  if (!G.dead && p.tx === x && p.ty === y) { if (b.team !== 0) return 99; n++; }
  const cl = W.claims && W.claims.get(y * 4096 + x);
  if (cl) for (const o of cl) {
    if (o === b) continue;
    if (o.dead || !o.slot || o.slot[0] !== x || o.slot[1] !== y || !alive(o.slotFor)) { cl.delete(o); continue; }
    if (!(o.tx === x && o.ty === y)) n++;
  }
  return n;
}
function claim(W, b, at, t) {
  const G = A.G(), claims = W.claims || (W.claims = new Map());
  // (keyed y·4096 + x: a string made for every claim and every look at one)
  if (b.slot) { const old = claims.get(b.slot[1] * 4096 + b.slot[0]); if (old) old.delete(b); }
  b.slot = at; b.slotFor = t; b.slotT = G.t + rnd(1.2, 2);
  if (at) { const k = at[1] * 4096 + at[0]; let set = claims.get(k); if (!set) claims.set(k, set = new Set()); set.add(b); }
}
/**
 * A place round t within reach for a blade (kept a while once taken), or null when none has room. The tiles from which b
 * reaches t — a gate: the row before it; a body: the ring round it — looked at in place, in the order they were listed
 * (slotTiles made an array of [x, y, d] arrays for each look, roomyFoe's a look for every foe near).
 */
function meleeSlot(W, b, t, reach, keep = true) {
  const G = A.G(), cur = b.slot;
  if (keep && cur && b.slotFor === t && G.t < b.slotT) {
    const d = t.gate ? gateDistXY(t, cur[0], cur[1]) : hypot(cur[0] - t.tx, cur[1] - t.ty);
    if (d <= reach && slotLoad(W, b, cur[0], cur[1]) < SHARE_CAP) return cur;
  }
  const danger = W.danger && W.danger.size ? W.danger : null;
  let bx = 0, by = 0, found = false, bc = 1e9;
  if (t.gate) {
    const y = b.team !== t.team ? t.y1 + 1 : t.y0 - 1;
    for (let x = t.x0 - 1; x <= t.x1 + 1; x++) {
      const d = gateDistXY(t, x, y);
      if (d > reach || !open(W, x, y, b.team) || (danger && danger.has(dk(x, y)))) continue;
      const load = slotLoad(W, b, x, y);
      if (load >= SHARE_CAP) continue;
      const c = Math.abs(x - b.tx) + Math.abs(y - b.ty) + load * 2.2 + d * 0.15;
      if (c < bc) { bc = c; bx = x; by = y; found = true; }
    }
  } else {
    const R = Math.ceil(reach), tx = t.tx, ty = t.ty;
    for (let dx = -R; dx <= R; dx++)
      for (let dy = -R; dy <= R; dy++) {
        const d = hypot(dx, dy), x = tx + dx, y = ty + dy;
        if (d < 0.9 || d > reach || !open(W, x, y, b.team) || (danger && danger.has(dk(x, y)))) continue;
        const load = slotLoad(W, b, x, y);
        if (load >= SHARE_CAP) continue;
        const c = Math.abs(x - b.tx) + Math.abs(y - b.ty) + load * 2.2 + d * 0.15;
        if (c < bc) { bc = c; bx = x; by = y; found = true; }
      }
  }
  const best = found ? [bx, by] : null;
  if (keep) claim(W, b, best, t);
  return best;
}
/** A foe near with room round it, for a blade whose own target is ringed full. */
function roomyFoe(W, b, r, not) {
  let best = null, bs = 1e9;
  const g = gridOf(W);
  if (g) {
    // (the scan keeps the first of the best with room it meets)
    let bk = 0;
    const safe = campSafe(W);
    gridSpan(g, b.tx, b.ty, r);
    const x0 = GR[0], y0 = GR[1], x1 = GR[2], y1 = GR[3];
    for (const ft of foeTeams(W, b.team)) {
      const c = g.cells[ft];
      if (!c || (b.only !== undefined && ft !== b.only)) continue;
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const ci = cy * g.gw + cx;
        for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) {
          const e = c.items[j];
          if (e === not || unseenHid(e) || (safe && inCamp(W, e))) continue;
          const d = d2(b, e);
          if (d > r || unseen(W, b, e, d)) continue;
          const s = d + 0.8 * Math.min(4, e.engaged || 0) + (e.troop || e.cmdr ? 1 : 0);
          if (s > bs) continue;
          const k = foeRank(W, b.team, e);
          if ((s < bs || k < bk) && meleeSlot(W, b, e, 1.5, false)) { bs = s; best = e; bk = k; }
        }
      }
    }
    return best;
  }
  for (const e of foesOf(W, b.team)) {
    if (e === not || e.gate || unseenHid(e) || (campSafe(W) && inCamp(W, e)) || (b.only !== undefined && e.team !== b.only)) continue;
    const d = d2(b, e);
    if (d > r || unseen(W, b, e, d)) continue;
    const s = d + 0.8 * Math.min(4, e.engaged || 0) + (e.troop || e.cmdr ? 1 : 0);
    if (s < bs && meleeSlot(W, b, e, 1.5, false)) { bs = s; best = e; }
  }
  return best;
}
/** Where a blade goes for t: its place round t, else a place in the second ring (waiting a step
 * back for room rather than pushing round the first), else t's tile as before. */
function bladeDest(W, b, t, reach) {
  return meleeSlot(W, b, t, reach) || meleeSlot(W, b, t, reach + 1.3, false) || [t.tx, t.ty];
}

const SPREAD_DIRS = DIR4.slice(); // (shuffled in place each time: a copy and a biased sort before)
/** game.js's key of the tile a body stands on (A.occ, A.crowd: 'x,y'), made again only when it moved — stackOff and overAlpha
 *  asked for it every frame for every body. */
function tkey(b) {
  if (b.kx0 !== b.tx || b.ky0 !== b.ty) { b.kx0 = b.tx; b.ky0 = b.ty; b.tk = b.tx + ',' + b.ty; }
  return b.tk;
}
/** Standing on a shared tile a while: to a free tile beside (still in reach of its target). */
function spread(W, b, now = false) {
  const G = A.G();
  if (!now && G.t < (b.spreadT || 0)) return;
  b.spreadT = G.t + rnd(0.7, 1.3);
  const k = tkey(b);
  const p = G.player, hero = !G.dead && p.tx === b.tx && p.ty === b.ty;
  if (!A.crowd.has(k) && !hero) return;
  const t = b.target && alive(b.target) ? b.target : null;
  const reach = t ? (W.raid || W.jaeng ? reachOf(b, t) : b.kit.range > 1 ? b.kit.range + 0.5 : 1.5) : 0;
  for (const [dx, dy] of shuffle(SPREAD_DIRS)) {
    const x = b.tx + dx, y = b.ty + dy;
    if (!open(W, x, y, b.team) || !A.free(x, y) || (W.danger && W.danger.size && W.danger.has(dk(x, y)))) continue;
    if (t && (t.gate ? gateDist(t, { tx: x, ty: y }) : hypot(x - t.tx, y - t.ty)) > reach) continue;
    b.dest = [x, y];
    return;
  }
}

/** Where on its tile a body stands: apart from the others sharing it (and off the hero's middle). */
function stackOff(W, b, dt) {
  const G = A.G(), k = tkey(b), h = A.occ.get(k), c = A.crowd.get(k), p = G.player;
  const hero = !G.dead && p.tx === b.tx && p.ty === b.ty;
  const n = (h ? 1 : 0) + (c ? c.length : 0) + (hero ? 1 : 0);
  let tx = 0, ty = 0;
  if (n > 1) {
    const i = (hero ? 1 : 0) + (h === b ? 0 : c ? c.indexOf(b) + (h ? 1 : 0) : 0);
    const a = (b.team === 0 ? 0.4 : 3.5) + (i / n) * Math.PI * 2;
    tx = Math.cos(a) * 13;
    ty = Math.sin(a) * 6;
  }
  const r = Math.min(1, dt * 8);
  b.jx = (b.jx || 0) + (tx - (b.jx || 0)) * r;
  b.jy = (b.jy || 0) + (ty - (b.jy || 0)) * r;
}

/** How solid a body is drawn (메뉴 「겹친 캐릭터 투명도」): see-through over the hero, or on a tile it
 * shares and does not hold; the hero itself never. */
function overAlpha(W, b) {
  const G = A.G(), p = G.player;
  const v = A.settings().overlapAlpha, k = typeof v === 'number' && v > 0 && v <= 1 ? v : 0.5;
  // (연출 점검 2026-12-14: 레이드 보스에 공격대원이 겹겹이 붙어 보스의 몸짓, 곧 패턴 예고가 가려졌다. 보스 몸 위에 선 대원은 반투명)
  const bo = W.raid && W.boss;
  if (bo && bo.hp > 0 && b !== bo && Math.abs(b.x - bo.x) < 60 && b.y < bo.y + 24 && b.y > bo.y - 120) return 0.45;
  if (k >= 1) return 1;
  if (!G.dead && Math.abs(b.x - p.x) < 26 && b.y >= p.y - 4 && b.y - p.y < 44) return k;
  const key = tkey(b);
  if (A.crowd.has(key) && A.occ.get(key) !== b) return k;
  return 1;
}


// ---------------------------------------------------------------- the look-arounds' grid
//
// (성능 2026-12-11: a war of 40~60 bodies asked "who is near" — nearest, pickFoe, enemiesNear, packNear, around, countAt,
// roomyFoe — by running down a whole side's list, a few thousand times a second.) Each frame, once the lists of the living are
// made (update, updateMuhan), every side's living are sorted into cells of GRID.cs × GRID.cs tiles, and a look-around reads
// only the cells its reach touches. The answers are the lists' own: the same filters, and ties broken by the place in the
// list the scan would have met first (e._ai, the body's index in its side's list, and for 「쟁」·통합 대항전·무한장 the order
// of the guilds in foesOf). A body steps at most a tile or two in a frame: the cells read reach GRID.m tiles further, and a
// body carried further (a portal, placeBody; a spell of the hero's code, aiCast) has the grid made again before the next
// look. Outside update (game.js asking between frames) the grid is off and the lists are scanned as before.
const GRID = { cs: 4, m: 2 };
let gridLive = null; // (the grid of the war being updated; null outside update)
function gridBuild(W) {
  const teams = teamsOf(W), cols = W.map.cols, rows = W.map.rows;
  const gw = Math.ceil(cols / GRID.cs), gh = Math.ceil(rows / GRID.cs), nc = gw * gh;
  let g = W.grid;
  if (!g || g.nc !== nc) g = W.grid = { W, gw, gh, nc, cells: [], pos: new Int32Array(nc), dirty: false, n: teams.length };
  g.n = teams.length;
  for (const t of teams) {
    let c = g.cells[t];
    if (!c) c = g.cells[t] = { start: new Int32Array(nc + 1), items: [] };
    const start = c.start, list = W.alive[t] || [];
    start.fill(0);
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      e._ai = i;
      if (e.gate) continue;
      const cx = clamp(Math.floor(e.tx / GRID.cs), 0, gw - 1), cy = clamp(Math.floor(e.ty / GRID.cs), 0, gh - 1);
      e._gx = e.tx; e._gy = e.ty; e._gc = cy * gw + cx;
      start[e._gc + 1]++;
      n++;
    }
    for (let i = 0; i < nc; i++) start[i + 1] += start[i];
    const pos = g.pos, items = c.items;
    pos.set(start.subarray(0, nc));
    items.length = n;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.gate) items[pos[e._gc]++] = e; }
  }
  g.dirty = false;
  return g;
}
/** The grid to read now, or null (outside update, a raid). Made again first when a body was carried past its margin. */
function gridOf(W) {
  const g = gridLive;
  if (!g || g.W !== W) return null;
  if (g.dirty) gridBuild(W);
  return g;
}
/** A body set on its tile by war.js (moved): past the grid's margin from where the grid has it, the grid is made again. */
function gridTouch(b) {
  const g = gridLive;
  if (g && !g.dirty && b._gx !== undefined && (Math.abs(b.tx - b._gx) > GRID.m || Math.abs(b.ty - b._gy) > GRID.m)) g.dirty = true;
}
/** After game.js's own code moved bodies (a spell cast with the hero's code): any carried past the margin, the grid made again. */
function gridCheck(W) {
  const g = gridLive;
  if (!g || g.W !== W || g.dirty) return;
  for (const t of teamsOf(W)) for (const e of W.alive[t]) if (!e.gate && (Math.abs(e.tx - e._gx) > GRID.m || Math.abs(e.ty - e._gy) > GRID.m)) { g.dirty = true; return; }
}
/** The place of e in foesOf(W, team) — the order the list scan meets it (its guild's turn after `team`, then its index). */
function foeRank(W, team, e) {
  return W.foes ? ((e.team - team + W.teamIds.length) % W.teamIds.length) * 65536 + e._ai : e._ai;
}
/** The cells round (x, y) out to r tiles and the margin: [cx0, cy0, cx1, cy1] in GR (no array made). */
const GR = new Int32Array(4);
function gridSpan(g, x, y, r) {
  const R = r + GRID.m;
  GR[0] = clamp(Math.floor((x - R) / GRID.cs), 0, g.gw - 1); GR[1] = clamp(Math.floor((y - R) / GRID.cs), 0, g.gh - 1);
  GR[2] = clamp(Math.floor((x + R) / GRID.cs), 0, g.gw - 1); GR[3] = clamp(Math.floor((y + R) / GRID.cs), 0, g.gh - 1);
}
/** The guilds whose living are `team`'s foes (foesOf): the other of two, else every other guild. */
function foeTeams(W, team) {
  if (!W.foes) return FOE1[team] || (FOE1[team] = [1 - team]);
  const ids = W.teamIds, k = W.teamIds.length;
  let l = FOEN[team];
  if (!l || l.k !== k) { l = FOEN[team] = []; l.k = k; for (const t of ids) if (t !== team) l.push(t); }
  return l;
}
const FOE1 = [], FOEN = [];
// (sorts a look-around's finds into the order the list scan made them: a few at most, insertion)
function sortByRank(out, W, team) {
  for (let i = 1; i < out.length; i++) {
    const v = out[i], k = foeRank(W, team, v[0]);
    let j = i - 1;
    while (j >= 0 && foeRank(W, team, out[j][0]) > k) { out[j + 1] = out[j]; j--; }
    out[j + 1] = v;
  }
  return out;
}

// ---------------------------------------------------------------- thinking

function enemiesNear(W, b, r) {
  const g = gridOf(W);
  if (g) return enemiesNearG(W, g, b, r);
  const out = [];
  for (const e of foesOf(W, b.team)) {
    if (e.gate) continue;
    if (campSafe(W) && inCamp(W, e)) continue;
    const d = d2(b, e);
    if (d <= r && !(e.lurk > A.G().t && d > AMBUSH_SEE)) out.push([e, d]);
  }
  if (W.mobs) for (const e of W.mobs) { const d = d2(b, e); if (d <= r) out.push([e, d]); }
  return out;
}
function enemiesNearG(W, g, b, r) {
  const out = [], safe = campSafe(W), now = A.G().t;
  gridSpan(g, b.tx, b.ty, r);
  const x0 = GR[0], y0 = GR[1], x1 = GR[2], y1 = GR[3];
  for (const ft of foeTeams(W, b.team)) {
    const c = g.cells[ft];
    if (!c) continue;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const ci = cy * g.gw + cx;
      for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) {
        const e = c.items[j];
        if (safe && inCamp(W, e)) continue;
        const d = d2(b, e);
        if (d <= r && !(e.lurk > now && d > AMBUSH_SEE)) out.push([e, d]);
      }
    }
  }
  if (out.length > 1) sortByRank(out, W, b.team);
  if (W.mobs) for (const e of W.mobs) { const d = d2(b, e); if (d <= r) out.push([e, d]); }
  return out;
}
/** The bodies of t's own side near t (a spread spell's victims round its target). A raid's
 * monsters have no team: they are side 1. Before, this asked for t's foes — the caster's own
 * side — and every spread spell of the war struck the caster's friends round its target. */
function packNear(W, t, r) {
  const out = [];
  if (t.gate && !(t.team >= 0)) return [[t, 0]]; // (통합 대항전: a gate is no guild's, alone in its blow)
  const g = t.team !== undefined && gridOf(W), c = g && g.cells[t.team];
  if (c) {
    gridSpan(g, t.tx, t.ty, r);
    for (let cy = GR[1], y1 = GR[3], x0 = GR[0], x1 = GR[2]; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const ci = cy * g.gw + cx;
      for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) { const e = c.items[j], d = d2(t, e); if (d <= r) out.push([e, d]); }
    }
    // (in its side's list order, as the scan gave them)
    for (let i = 1; i < out.length; i++) { const v = out[i]; let j = i - 1; while (j >= 0 && out[j][0]._ai > v[0]._ai) { out[j + 1] = out[j]; j--; } out[j + 1] = v; }
    return out;
  }
  for (const e of t.team !== undefined ? W.alive[t.team] : W.mobs || W.alive[1]) {
    if (e.gate) continue;
    const d = d2(t, e);
    if (d <= r) out.push([e, d]);
  }
  return out;
}
/**
 * A spread spell's blow, as 연's area spells strike: the struck and AOE_CAP-1 others' worth. Since a side's
 * fighters may share a tile (three to one), the same 1.5-tile spell found two and three times the bodies it
 * did and a side's deaths in a 현무전 rose from 4~25 to 36~67 a war (crowd A/B): the crowding's gain (more
 * of the crowd fighting) is kept, its price in one spell is not. 이펙트=판정: every one inside the drawn area is
 * struck (aoeAll), the others' worth shared among them (it was the nearest two struck, the rest left untouched).
 */
const AOE_CAP = 3;
// (a fighter's spell cast by the hero's code in a war or 「쟁」, aiCast: each other struck SPLASH of a blow, the
// whole cast AOE_BUDGET blows at most — the meant one and AOE_CAP-1 others' worth, as above)
const SPLASH = 0.6, AOE_BUDGET = 1 + SPLASH * (AOE_CAP - 1), RAID_CAST = 1.5;
/** Every foe within r of t (the whole drawn area), the struck first. */
function aoeAll(W, t, r) {
  if (t.team === undefined) return packNear(W, t, r);
  return packNear(W, t, r).sort((a, b) => (a[0] === t ? -1 : b[0] === t ? 1 : a[1] - b[1]));
}
/**
 * A spread spell seen coming (a 필살기's wind-up, a 광역 drawn on a crowd): those of t's side sharing
 * a tile round it step apart, each by its own knack (b.dodge, as for a raid's red floor), and the
 * healers near hear of the burst (W.burst) and mend the group sooner.
 */
function scatterFrom(W, t, r) {
  const G = A.G();
  if (t.team === undefined || t.hero) return;
  for (const [e] of packNear(W, t, r + 0.5)) {
    if (e.hero || e.cmdr || e.troop || e.dead) continue;
    const k = tkey(e);
    if (!A.crowd.has(k) && !(A.occ.get(k) === e && A.crowd.has(k))) continue;
    if (Math.random() > (e.dodge || 0.6)) continue;
    e.spreadT = 0;
    e.scatterT = G.t + 0.8;
    spread(W, e, true);
  }
}
function burstAt(W, t) {
  if (t.team === undefined) return;
  const B = W.burst || (W.burst = []);
  B[t.team] = { t: A.G().t, x: t.tx, y: t.ty };
}
function nearest(W, b, r) {
  const g = gridOf(W);
  if (g) return nearestG(W, g, b, r);
  let best = null, bd = r;
  for (const e of foesOf(W, b.team)) {
    if (e.gate) continue;
    if (unseenHid(e)) continue;
    if (campSafe(W) && inCamp(W, e)) continue;
    const d = d2(b, e);
    if (d <= bd && !unseen(W, b, e, d)) { bd = d; best = e; }
  }
  if (W.mobs) for (const e of W.mobs) { const d = d2(b, e); if (d <= bd && !(e.guardT > A.G().t)) { bd = d; best = e; } }
  return best;
}
// (the scan keeps the last of the nearest it meets: d <= bd)
function nearestG(W, g, b, r) {
  let best = null, bd = r, bk = -1;
  const safe = campSafe(W);
  gridSpan(g, b.tx, b.ty, r);
  const x0 = GR[0], y0 = GR[1], x1 = GR[2], y1 = GR[3];
  for (const ft of foeTeams(W, b.team)) {
    const c = g.cells[ft];
    if (!c) continue;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const ci = cy * g.gw + cx;
      for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) {
        const e = c.items[j];
        if (unseenHid(e) || (safe && inCamp(W, e))) continue;
        const d = d2(b, e);
        if (d > bd) continue;
        const k = foeRank(W, b.team, e);
        if ((d < bd || k > bk) && !unseen(W, b, e, d)) { bd = d; best = e; bk = k; }
      }
    }
  }
  if (W.mobs) for (const e of W.mobs) { const d = d2(b, e); if (d <= bd && !(e.guardT > A.G().t)) { bd = d; best = e; } }
  return best;
}
/**
 * Whom a fighter of the war turns on: the near first, but a tank draws the blows (it stands to be
 * struck), one that many already strike is passed over for another, and the hero is one of its
 * guild, not the one the whole field runs at. Before, every foe took the nearest, and a foe the
 * hero's spells touched turned on the hero (one in seven of its hits, and a hero's spells hit
 * many times a second): the whole enemy guild ended up on the hero.
 */
// 현무전 돌파 (2026-12-13 2차 점검 "현무전 공격 측이 이길 수 없음"): 성문이 무너지면 모든 분대가 수성대장을 노려도, 길드원은
// 늘 눈앞의 수성 측과 맞붙어 성문 앞에 묶였다 (수성대장 곁 0명, 체력 100% 그대로 판 끝). 성문을 넘어 수성대장 SIEGE_DIVE 칸
// 안에 든 공격 측은 그를 먼저 친다 — PK 게임의 공성처럼 문이 뚫리면 대장에게 몰린다.
const SIEGE_DIVE = 6;
const CMD_DIVE = 3;
function pickFoe(W, b, r) {
  const G = A.G();
  let best = null, bs = 1e9;
  const g = gridOf(W);
  if (g) {
    // (the scan keeps the first of the best it meets: s < bs)
    let bk = 0;
    const safe = campSafe(W);
    gridSpan(g, b.tx, b.ty, r);
    const x0 = GR[0], y0 = GR[1], x1 = GR[2], y1 = GR[3];
    for (const ft of foeTeams(W, b.team)) {
      const c = g.cells[ft];
      if (!c || (b.only !== undefined && ft !== b.only)) continue;
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const ci = cy * g.gw + cx;
        for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) {
          const e = c.items[j];
          if (unseenHid(e) || (safe && inCamp(W, e))) continue;
          const d = d2(b, e);
          if (d > r || unseen(W, b, e, d)) continue;
          if (e.pkDuel && e.pkDuel !== b) continue; // (PK 결투: not struck into)
          const s = d - (e.relic ? 4 : 0) - (e.role === 'tank' ? 1.6 : 0) + (e.hero ? 0 : 0.8 * Math.min(4, e.engaged || 0)) + (e.hero ? 0.8 - 0.8 * heroMark(W) - (W.pkHot || 0) - (W.jaeng && b.only === 0 ? 2 : 0) : 0) + (e.troop || e.cmdr ? 1 : 0) + (inDuel(W, b, e) ? 6 : 0) - (e.bounty ? 2 : 0) - (e === W.king ? KING.pull : 0) + (W.jg ? grandFoeS(W, b, e) : 0);
          if (s > bs) continue;
          const k = foeRank(W, b.team, e);
          if (s < bs || k < bk) { bs = s; best = e; bk = k; }
        }
      }
    }
  } else for (const e of foesOf(W, b.team)) {
    if (e.gate) continue;
    if (unseenHid(e)) continue;
    if (b.only !== undefined && e.team !== b.only) continue; // 「쟁」: a squad sent on one guild
    if (campSafe(W) && inCamp(W, e)) continue; // (none is struck in its own camp)
    const d = d2(b, e);
    if (d > r || unseen(W, b, e, d)) continue;
    if (e.pkDuel && e.pkDuel !== b) continue;
    const s = d - (e.relic ? 4 : 0) - (e.role === 'tank' ? 1.6 : 0) + (e.hero ? 0 : 0.8 * Math.min(4, e.engaged || 0)) + (e.hero ? 0.8 - 0.8 * heroMark(W) - (W.pkHot || 0) - (W.jaeng && b.only === 0 ? 2 : 0) : 0) + (e.troop || e.cmdr ? 1 : 0) + (inDuel(W, b, e) ? 6 : 0) - (e.bounty ? 2 : 0) - (e === W.king ? KING.pull : 0) + (W.jg ? grandFoeS(W, b, e) : 0);
    if (s < bs) { bs = s; best = e; }
  }
  // 「쟁」: a servant in the way is struck too (the boss is the 보스 order's, not a passing blow's).
  if (W.mobs && b.only === undefined) for (const e of W.mobs) {
    if (e.kind === 'boss') continue;
    const d = d2(b, e);
    if (d > r) continue;
    const s = d + 1.5;
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}
/**
 * How much the other guilds go for the hero (대항전·「쟁」): by its 전투력 over its guild's middle (W.heroPw against the
 * guild's, applyPersonas) — a hero at the middle as before (0 → still a little after the others), one well over it a
 * mark everyone goes for (up to 2.5), as a server's 랭커 is. A strong hero stood among the fighters struck as one of
 * them and never fell (0 deaths in every war at 7.7만, balance runs).
 */
function heroMark(W) {
  // (warrank: ×WAR_FAIR.mark — the strong hero falls as an AI of its 전투력 now (heroWarShare), the crowd's pull on it halved)
  if (W.markK === undefined) W.markK = clamp(2.2 * ((W.heroPw || 1) / Math.max(0.5, W.heroSideK || 1) - 1), 0, 2.5) * WAR_FAIR.mark;
  // (전쟁 점검 2026-12-14 무한장: 영웅의 연승이 AI 표적에 전혀 쓰이지 않았다. 3연승부터 방이 영웅을 노린다)
  if (W.muhan) return W.markK + 0.4 * Math.min(6, Math.max(0, ((W.run && W.run.streak) || 0) - 2));
  if (!W.jaeng) return W.markK;
  // 「쟁」 (2026-11-28): the hero is its guild's caller (the 보스·견제·봉인 keys), its name over its head — the other guilds'
  // blades go for it whatever its 전투력 (a floor, JAENG.heroMark), the more while its guild leads. By 전투력 alone the mark
  // was 0 for any hero at its guild's middle, and the hero fell 0~1 times a 「쟁」 (balance runs).
  const lead = W.score && W.score[0] >= Math.max(...W.score.filter((x, i) => i !== 0)) && W.t > JAENG.bossAt ? JAENG.heroLead : 0;
  // (warrank: its floor ×WAR_FAIR.mark too — the hero falls as an AI of its 전투력 now: a 3.4만 hero fell 8 times a 「쟁」 at 1.6)
  return Math.max(W.markK, JAENG.heroMark * WAR_FAIR.mark) + lead;
}
function hpk(b) { return b.hp / b.maxHp; }
// (백호전 진영 돌파, 2026-12-13: over 300 s no push came within 12 tiles of a 진영대장 — its side rose 9 tiles off it every 3~8 s —
//  and every war ended on kills. Now while CMD_BREACH.n foes stand within CMD_BREACH.r of it, its fallen lie CMD_BREACH.sec longer.)
const CMD_BREACH = { n: 4, r: 7, sec: 6 };
// (the hero beside a 진영대장 for 25 s took 2% off it — 13854, ten fighters' life — : none could ever fall. Now seven, and the
//  hero's blows on it count CMD_HERO_K: a push the hero leads can end the war, as the 백호전's line says)
const CMD_HP = 7, CMD_HERO_K = 2.5;
function cmdBreach(W, team) {
  const c = W.teams[team] && W.teams[team].cmd;
  if (!alive(c)) return 0;
  let n = 0;
  for (const e of W.alive[1 - team] || []) if (!e.troop && Math.hypot(e.tx - c.tx, e.ty - c.ty) <= CMD_BREACH.r && ++n >= CMD_BREACH.n) return CMD_BREACH.sec;
  return 0;
}
function alive(t) { return t && !t.dead && (t.seal || t.hp > 0) && !(t.gate && A.G().war.gateDown); }
/** Gone 투명: the hero under its buff, or a fighter of the 도적 in its 잠행 — not to be chosen. */
function unseenHid(e) { const G = A.G(); return e.hidden > G.t || (e.hero && G.buffs.stealth > G.t); }

function think(W, b) {
  const G = A.G();
  if (b.cmdr) return thinkCmdr(W, b);
  if (b.troop) return thinkTroop(W, b);
  const sq = b.squad, order = myOrder(W, b);
  const k = hpk(b);
  // Taunted: the taunter is the target for a while.
  if (b.taunt && b.taunt.until > G.t && alive(b.taunt.by)) b.target = b.taunt.by;
  // 전술 후퇴: falling back with the hero's call.
  if (b.team === 0 && tacThink(W, b)) return;
  // The timid: tucked behind a wall or in a corner while the odds are bad (hideThink).
  if (hideThink(W, b, order)) return;
  // Low: back to a healer or the camp; back in once mended.
  // (쉼 없는 싸움: a 방해 떼 does not fall back — it falls, rises and goes again)
  if (b.state !== 'retreat' && k < retreatAt(b, 0.2, 0.3) && !b.carry && b.wrole !== 'swarm' && !b.pkDuel) { // (PK 결투: fought out)
    b.state = 'retreat';
    chat(W, b, 'low', b.wrole === 'carry' ? '@war.needHeal' : '@war.heal', { every: 10, p: 0.5, emo: Math.random() < 0.3 ? 'dizzy' : null });
  }
  if (b.state === 'retreat') {
    if (k > 0.75) { b.state = 'go'; b.retreatTo = undefined; }
    else {
      // To a healer near (the same one until mended) or the camp: chosen once, not anew each
      // thought (the two in turns kept a hurt fighter stepping on the spot).
      if (b.retreatTo === undefined || (b.retreatTo && !alive(b.retreatTo))) {
        const healer = W.alive[b.team].find(m => m.role === 'healer' && !m.hero && !m.troop && d2(m, b) < 10 && m !== b);
        b.retreatTo = healer && Math.random() < 0.7 ? healer : null;
      }
      const sp = W.teams[b.team].spawn;
      b.dest = b.retreatTo ? [b.retreatTo.tx, b.retreatTo.ty] : sp;
      const t = nearest(W, b, b.kit.range + 0.5);
      if (t) act(W, b, t);
      return;
    }
  }
  // (PK 결투: the hero's duellist fights it out, its part and its squad's call left aside)
  if (b.pkDuel && alive(b.pkDuel)) return duelThink(W, b);
  // 그때그때의 역할 (쉼 없는 싸움): 방해 떼, 저주, 탱.
  if (order.kind !== 'rally' && roleThink(W, b, order)) return;
  // 전장의 역할 (warrank): the hold on the other side's ace, the focus on it held, the peel, the ace's own fight.
  if (partThink(W, b, order)) return;
  // 분대 전술: lying in wait (ambushThink), or falling back to gather (재집결: only what is in reach is struck).
  if (order.kind === 'ambush' && sq.tac && sq.tac.kind === 'ambush' && !sq.tac.sprung && ambushThink(W, b, order)) return;
  if (order.kind === 'rally') {
    if (b.role === 'healer') return thinkHealer(W, b, order);
    const t = nearest(W, b, b.kit.range + 0.5);
    if (t) act(W, b, t);
    b.dest = formation(W, b, order);
    return;
  }
  // The squad's focus: the leader picks, the members follow.
  if (b.leader) leaderPick(W, b, order);
  if (b.role === 'healer') return thinkHealer(W, b, order);
  // Following the hero and well behind it: on to it, striking only what is in reach on the way.
  if (order.kind === 'follow' && Math.abs(b.tx - order.x) + Math.abs(b.ty - order.y) > 5 && !b.carry) {
    const t = nearest(W, b, b.kit.range + 0.5);
    if (t) act(W, b, t);
    b.dest = [order.x, order.y];
    return;
  }
  if (b.role === 'support') supportBuffs(W, b);
  // Jobs: a free supporter (or any idle one near) carries a crate; the scout zones are taken.
  if (b.carry) { b.dest = dropPoint(W, b.team); const t = nearest(W, b, b.kit.range + 0.5); if (t) act(W, b, t); return; }
  if (b.role === 'support' && !sq.target) {
    const c = W.crates.find(c => !c.by && Math.abs(c.x - b.tx) + Math.abs(c.y - b.ty) < 14);
    if (c && !nearest(W, b, 4)) { b.dest = [c.x, c.y]; return; }
  }
  // Its own play over the field: a hunter's prey, a diver's healer, the cautious one's retreat.
  if (soloThink(W, b, order)) { gateHold(W, b, order); return; }
  // A target: a peel for the healers first (tanks), the squad's focus, else the nearest.
  let t = null;
  if (b.role === 'tank') {
    const mate = sq.members.find(m => m.role === 'healer' && !m.dead && m.lastHitBy && G.t - m.lastHitT < 2 && alive(m.lastHitBy));
    if (mate && d2(mate.lastHitBy, b) < 8) {
      t = mate.lastHitBy;
      if (b.cd.c <= 0) { taunt(W, b); if (Math.random() < 0.5) talk(W, b, '@war.taunt'); }
    }
  }
  // An assault: the objective first once it is near (the 진영대장 does not wait its turn).
  let why = t ? 'peel' : '';
  if (!t && order.kind === 'assault' && alive(order.obj) && d2(b, order.obj) < (W.mode === 'commander' ? 18 : 12) && (b.role !== 'tank' || !nearest(W, b, 2))) { t = order.obj; why = 'obj'; }
  // (백호전 대장 점사, 2026-12-13: six of ours beside a 3% 진영대장 struck the fighters round it and never it, and it stood up
  //  to full. Now the near ones go for it (CMD_DIVE tiles, half of them twice as far), and the whole field once it is low.)
  if (!t && W.mode === 'commander' && b.role !== 'healer' && b.team < 2) {
    const ec = W.teams[1 - b.team].cmd;
    if (alive(ec)) {
      const d = Math.hypot(ec.tx - b.tx, ec.ty - b.ty);
      if (d <= (b.id % 2 ? CMD_DIVE * 2 : CMD_DIVE) || (hpk(ec) < 0.4 && d <= 9)) { t = ec; why = 'obj'; }
    }
  }
  // (현무전 돌파 SIEGE_DIVE: 문이 뚫리면 수성대장 곁의 공격 측은 그를 먼저)
  if (!t && W.mode === 'siege' && W.gateDown && b.team === W.attacker && b.role !== 'healer') {
    const dc = W.teams[1 - W.attacker].cmd;
    if (alive(dc) && Math.hypot(dc.tx - b.tx, dc.ty - b.ty) <= (b.id % 2 ? SIEGE_DIVE : SIEGE_DIVE * 2 + 1)) { t = dc; why = 'obj'; }
  }
  // 공성: the squads sent to the gate strike it once they stand before it (their blades and casters; the tank and the
  // healer keep the defenders off them). Struck only when it was the one meant (aiCast), it was left standing while
  // the crowd before it fought on: the gate held to the end in every war (balance runs).
  if (!t && order.kind === 'gate' && (b.role === 'dps' || b.role === 'support') && alive(order.obj) && order.obj.gate && (!order.obj.seal || (W.jg.phase >= 2 && order.obj.hpT[b.team] > 0)) && gateDist(order.obj, b) <= Math.max(2, b.kit.range) + 2) { t = order.obj; why = 'obj'; }
  // (PK 결투: the hero's duellist on the hero, while it lasts)
  if (!t && b.pkDuel && alive(b.pkDuel)) { t = b.pkDuel; why = 'duel'; }
  // 전술 집중: the hero's called foe, while the call lasts.
  if (!t) { const f = tacFocus(W, b); if (f) { t = f; why = 'focus'; } }
  // Taunted: the taunter, while the taunt lasts.
  if (!t && b.taunt && b.taunt.until > G.t && alive(b.taunt.by) && d2(b, b.taunt.by) < 9) { t = b.taunt.by; why = 'taunt'; }
  // 복수: back from the camp, the one who felled it, if it is near (playStyle).
  if (!t && b.revenge && W.t < (b.revengeUntil || 0) && alive(b.revenge) && !unseenHid(b.revenge) && d2(b, b.revenge) < (b.revengeR || PLAY_STYLE.revengeR) && !duelOff(b, b.revenge) && !(campSafe(W) && inCamp(W, b.revenge))) { t = b.revenge; why = 'revenge'; }
  // A target is held a few seconds, then looked at again.
  if (!t && b.target && alive(b.target) && !unseenHid(b.target) && d2(b, b.target) < 9 && G.t < (b.retargetT || 0)) { t = b.target; why = b.tWhy || 'held'; }
  if (!t && sq.target && alive(sq.target) && !unseenHid(sq.target) && d2(b, sq.target) < 9) { t = sq.target; why = 'squad'; }
  if (t && duelOff(b, t)) t = null; // (PK 결투: another's 1:1 is left be)
  // (백호전 돌격: it was drawn into every fight within 7 tiles on its way and no push came within 12 of the 대장)
  const rush = W.mode === 'commander' && order.kind === 'assault' && alive(order.obj);
  if (!t) { t = pickFoe(W, b, rush ? 3 : b.role === 'tank' ? 6 : 7); why = 'pick'; }
  // The objective's own target: the gate, the commander, the cart's defenders.
  if (!t && order.obj && alive(order.obj) && order.obj.team !== b.team && !(order.obj.seal && (W.jg.phase < 2 || order.obj.hpT[b.team] <= 0))) { t = order.obj; why = 'order'; }
  b.tWhy = why;
  if (t !== b.target) b.retargetT = G.t + rnd(2, 3.5);
  b.target = t;
  if (t) {
    const dist = t.gate ? gateDist(t, b) : d2(b, t);
    const range = b.kit.range;
    if (b.role === 'tank' && b.cd.c <= 0 && enemiesNear(W, b, 2).length >= 2) taunt(W, b);
    if (range > 1) {
      // Casters keep three to four tiles off, and back away from a blade that comes close.
      if (dist < 2.2 && !t.gate && !t.cmdr) {
        const ax = Math.sign(b.tx - t.tx) || pick([-1, 1]), ay = Math.sign(b.ty - t.ty) || pick([-1, 1]);
        b.dest = [clamp(b.tx + ax * 3, 0, W.map.cols - 1), clamp(b.ty + ay * 2, 0, W.map.rows - 1)];
      } else if (dist > range) b.dest = [t.tx, t.ty];
      else b.dest = null;
    } else if (dist <= 1.5) b.dest = null; // (in reach, the corners too: it stepped on for the side tile while it struck)
    else if (t.gate) b.dest = (t.front ? null : meleeSlot(W, b, t, 1.5)) || gateFront(W, b, t);
    else {
      // A place round the target; ringed full, a foe near with room (not a peel, a taunt, an objective).
      let s = meleeSlot(W, b, t, 1.5);
      if (!s && (why === 'pick' || why === 'held' || why === 'squad')) {
        const alt = roomyFoe(W, b, b.role === 'tank' ? 6 : 7, t);
        if (alt) { t = b.target = alt; b.tWhy = 'room'; b.retargetT = G.t + rnd(2, 3.5); s = meleeSlot(W, b, t, 1.5); }
      }
      b.dest = s || bladeDest(W, b, t, 1.5);
    }
    // The timid keep to the edge of a fight: a blade goes in only on a foe its friends are on
    // already (else it waits a few tiles back), a caster strikes from its full reach.
    if (b.timid && !t.gate && !t.cmdr && W.phase !== 'final' && b.role !== 'healer') {
      const ax = Math.sign(b.tx - t.tx), ay = Math.sign(b.ty - t.ty);
      if (range <= 1 && !(t.engaged > 0) && dist > 1.5 && t.target !== b) b.dest = dist > 4 ? [t.tx + ax * 3, t.ty + ay * 3] : null;
      else if (range > 1 && dist < range - 1 && !t.gate) b.dest = [clamp(b.tx + (ax || pick([-1, 1])) * 2, 0, W.map.cols - 1), b.ty + ay];
    }
    if (dist <= range + 0.5) act(W, b, t);
    // A fighter does not chase far from its order.
    // (One that chases a kill goes further, and lags behind its squad.)
    if (Math.abs(b.tx - order.x) + Math.abs(b.ty - order.y) > (b.greedy && hpk(t) < 0.4 ? 20 : 14) && !t.gate && !t.cmdr) b.dest = [order.x, order.y];
    gateHold(W, b, order);
    return;
  }
  // Nothing to fight: to the order's spot, in a loose formation by role.
  b.dest = formation(W, b, order);
  gateHold(W, b, order);
}
/**
 * 현무전, the defence while its gate stands. Out on the field it came one by one from its camp far behind into the whole
 * attack (1 kill to 300 in a war); in the gate's own passage one side or the other was cut down in the crowd there
 * (125 : 0 one war, 19 : 86 the next): balance runs. So (gate rule, 2026-11-28) each by its part, as 연's 수성:
 * - the close-in (방패, 근접 공격수) go out by the 쪽문 and meet the siege before the gate, kept within a few tiles of it;
 * - the casters and archers stay behind the gate and strike over it;
 * - the healer goes with the close-in (the nearest of them outside), else stays in with the casters.
 * The hero's 지휘: 돌격 (출격) takes everyone out, 수비 keeps everyone in, 우회 (양옆) is the close-in's way as above.
 */
function gatePart(b) {
  if (b.role === 'healer') return 'healer';
  return b.role === 'tank' || (b.kit && b.kit.range <= 1) ? 'melee' : 'ranged';
}
function gateHold(W, b, order) {
  if (W.mode !== 'siege' || W.gateDown || b.team === W.attacker || b.cmdr || b.troop) return;
  const cmd = b.team === 0 && W.cmds && W.cmds.cur ? W.cmds.cur.kind : null;
  if (cmd === 'charge' || (order && order.kind === 'follow')) return; // (out with the hero or the 출격, by the 쪽문)
  if (order && order.kind !== 'hold' && order.kind !== 'defend' && order.kind !== 'patrol') return;
  const g = W.gate, part = gatePart(b);
  let out = part === 'melee' && cmd !== 'hold';
  let with_ = null;
  if (part === 'healer' && cmd !== 'hold') {
    // The nearest of its side's close-in outside the gate (its own squad's first).
    let bd = 1e9;
    for (const m of W.alive[b.team]) {
      if (m === b || m.hero || m.gate || m.cmdr || m.troop || gatePart(m) !== 'melee' || m.ty <= g.y1) continue;
      const d = d2(m, b) - (m.squad === b.squad ? 6 : 0);
      if (d < bd) { bd = d; with_ = m; }
    }
    out = !!with_;
  }
  b.gatePart = out ? 'out' : 'in';
  if (!out) {
    if (b.dest && b.dest[1] >= g.y0) b.dest = [b.dest[0], g.y0 - 1];
    return;
  }
  if (with_) {
    // The healer a step behind the one it follows (toward the wall), unless it is mending or fleeing in reach already.
    if ((b.dest && b.dest[1] <= g.y1) || b.ty <= g.y1 || d2(b, with_) > 3) b.dest = snap(W, with_.tx + (b.id % 3 - 1), Math.max(g.y1 + 1, with_.ty - 1));
    return;
  }
  // The close-in: out together, not one by one. Inside, it waits at its 쪽문's mouth until two more of its side's close-in
  // stand there or are out already (alone through the 쪽문 each met the whole siege: 14 kills to 310 in a war).
  // Out, it holds the ground before the gate, within the casters' reach over it, never far off.
  if (!b.dest && b.ty > g.y1) return;
  const ps = W.def.posterns || [], side = b.id % 2 ? 0 : ps.length - 1, px = ps.length ? ps[side][0] : g.tx;
  if (b.ty <= g.y1) {
    const outN = W.alive[b.team].filter(m => m.ty > g.y1 && !m.hero && !m.cmdr && !m.troop && gatePart(m) === 'melee').length;
    const atMouth = W.alive[b.team].filter(m => m !== b && !m.hero && gatePart(m) === 'melee' && Math.abs(m.tx - px) <= 2 && m.ty <= g.y1 && m.ty >= g.y0 - 2).length;
    if (outN < 2 && atMouth < 2 && b.state !== 'retreat') { b.dest = snap(W, px + (b.id % 3 - 1), g.y0 + (b.id % 2)); b.gatePart = 'wait'; return; }
  }
  if (!b.dest || b.dest[1] < g.y0) {
    const k = b.id % 3;
    b.dest = snap(W, px < g.tx ? g.x0 - 1 - k : g.x1 + 1 + k, g.y1 + 1 + (b.id % 2));
  } else b.dest = [clamp(b.dest[0], g.x0 - 7, g.x1 + 7), clamp(b.dest[1], g.y1 + 1, g.y1 + 4)];
}

function gateDist(g, b) { return gateDistXY(g, b.tx, b.ty); }
function gateDistXY(g, x, y) {
  const dx = x < g.x0 ? g.x0 - x : x > g.x1 ? x - g.x1 : 0;
  const dy = y < g.y0 ? g.y0 - y : y > g.y1 ? y - g.y1 : 0;
  return hypot(dx, dy);
}
function gateFront(W, b, t) {
  if (t && (t.beast || t.ring)) return snap(W, t.tx + ((b.id % 3) - 1) * 2, t.ty + (b.id % 2 ? 2 : -2)); // (장안성 영수: round it)
  // (통합 대항전: a gate's own outside face — the side away from the compound — the tile of it nearest the body)
  if (t && t.front) {
    const dx = Math.sign(t.front[0] - t.inner[0]), dy = Math.sign(t.front[1] - t.inner[1]);
    return dy ? [clamp(b.tx, t.x0, t.x1), dy < 0 ? t.y0 - 1 : t.y1 + 1] : [dx < 0 ? t.x0 - 1 : t.x1 + 1, clamp(b.ty, t.y0, t.y1)];
  }
  const g = W.gate, out = b.team !== g.team;
  const x = clamp(b.tx, g.x0, g.x1);
  return [x, out ? g.y1 + 1 : g.y0 - 1];
}

function formation(W, b, order) {
  // A crowd, not a file: each fighter keeps its own spot in a loose blob round the order, the
  // tanks at its front, the healers at its back.
  if (b.fjx === undefined) { const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 2.6; b.fjx = Math.round(Math.cos(a) * r); b.fjy = Math.round(Math.sin(a) * r * 0.8); }
  // 분대 이동 (2026-11-28): on the way to a far order the squad goes as one — its members a couple of steps behind its
  // leader, the leader waiting a moment (2 s in 6 at most) for two or more left behind. (On the wider fields each went
  // its own way there and came in one by one.)
  const ld = b.squad && b.squad.leader;
  if (ld && !ld.hero && !ld.dead && !b.troop && !b.cmdr && order.kind !== 'follow' && order.kind !== 'ambush') {
    const G = A.G(), farL = Math.abs(ld.tx - order.x) + Math.abs(ld.ty - order.y);
    if (ld !== b && farL > 9 && d2(b, ld) < 14) {
      const sx = Math.sign(b.tx - ld.tx) || Math.sign(b.fjx) || 1, sy = Math.sign(b.ty - ld.ty) || Math.sign(b.fjy);
      return linkedSnap(W, b, ld.tx + sx * 2 + Math.round(b.fjx / 2), ld.ty + sy * 2 + Math.round(b.fjy / 2), [order.x, order.y]);
    }
    if (ld === b && farL > 9) {
      if (G.t > (b.waitUntil || 0) + 4 && b.squad.members.filter(m => m !== b && !m.hero && !m.dead && d2(m, b) > 7 && d2(m, b) < 30).length >= 2) { b.waitUntil = G.t + 2; beh(W, 'wait'); }
      if (G.t < (b.waitUntil || 0)) return [b.tx, b.ty];
    }
  }
  const toward = order.face || [0, 0];
  let ox = 0, oy = 0;
  if (b.role === 'tank') { ox = toward[0] * 2; oy = toward[1] * 2; }
  else if (b.role === 'healer') { ox = -toward[0] * 2; oy = -toward[1] * 2; }
  return linkedSnap(W, b, order.x + ox + b.fjx, order.y + oy + b.fjy, [order.x, order.y]);
}
/** snap, but only onto a tile joined to `to` by the walk (장안성 위치 점검: 지붕이나 담 안쪽 외딴 칸에 붙으면 그 몸은 길이 없어
 *  제자리에 섰다, 한 판 3~9명): else `to` itself. A field the order's spot keeps already (flowTo's cache). */
function linkedSnap(W, b, x, y, to) {
  const s = snap(W, x, y);
  if (!(W.grand || W.sg) || !to) return s;
  const [tx, ty] = snap(W, to[0], to[1]), f = flowTo(W, tx, ty, b.team);
  return f[s[1] * W.map.cols + s[0]] >= 0 ? s : [tx, ty];
}

function leaderPick(W, b, order) {
  const G = A.G(), sq = b.squad;
  if (G.t < sq.focusT) return;
  sq.focusT = G.t + 1.5;
  const near = enemiesNear(W, b, 8);
  if (!near.length) { sq.target = null; return; }
  // Healers and casters first, the weakest first, the near first.
  let best = null, bs = -1e9;
  for (const [e, d] of near) {
    if (b.only !== undefined && e.team !== b.only) continue;
    const s = (e.role === 'healer' ? 3 : e.cls && (e.cls.id === 'mage' || e.cls.id === 'archer') ? 1.5 : 0) + (1 - hpk(e)) * 4 - d * 0.6
      + (e.carry ? 3 : 0) + (e.relic ? 6 : 0) + (e.hero ? heroMark(W) - 0.3 + (W.jaeng && b.only === 0 ? 2 : 0) : 0) - (e.cmdr ? 2 : 0) - (e.troop ? 1.5 : 0) - 0.4 * Math.min(5, e.engaged || 0);
    if (s > bs) { bs = s; best = e; }
  }
  if (best !== sq.target) {
    sq.target = best;
    // Called in the chat by a leader near the hero, now and then (five squads calling every focus
    // filled the four lines of the chat).
    if (best && b.team === 0 && G.t - sq.said > 7 && Math.random() < 0.6 && d2(b, W.hero) < 14 && G.t - (W.chatT || -99) >= 4 && G.t - ((W.chatK || {}).focus || -99) >= 10) {
      sq.said = G.t;
      W.chatT = G.t;
      (W.chatK = W.chatK || {}).focus = G.t;
      const who = best.relic ? '보물 운반자' : best.role === 'healer' ? '적 치유사' : best.carry ? '보급 든 놈' : best.hero ? best.name : best.cls ? `${best.cls.name} ${best.name}` : best.name || (best.m && best.m.name) || '몬스터';
      A.say(`[분대장] ${b.name}: ${who}부터 잡아요!`, 'party');
    }
  }
}

function thinkHealer(W, b, order) {
  const G = A.G(), sq = b.squad;
  // Dived: back off from what strikes it, and call for a peel.
  const recent = b.dmgIn.filter(x => G.t - x[0] < 2).reduce((a, x) => a + x[1], 0);
  const close = nearest(W, b, 2);
  if (close || recent > b.maxHp * 0.2) {
    const from = close || b.lastHitBy || nearest(W, b, 6);
    if (from) {
      const ax = Math.sign(b.tx - from.tx) || pick([-1, 1]), ay = Math.sign(b.ty - from.ty) || pick([-1, 1]);
      b.dest = snap(W, b.tx + ax * 3, b.ty + ay * 2);
    }
    if (G.t - (b.calledT || -9) > 6) { b.calledT = G.t; talk(W, b, '@war.peel'); }
  }
  // Revive a fallen mate close by (쉼 없는 싸움: walked to and raised over a moment — medicRevive).
  if (medicRevive(W, b)) return;
  // The hero raised, a buff on a mate, mana (see partyCasts).
  if (!close && partyCasts(W, b)) return;
  // Whom to mend: the most in need near, the tank first while it is being struck (the hero too,
  // as any of the guild). Before, the tank only came first by a twentieth of its life, and the
  // healers stood by their squad's leader — in the hero's squad, with the hero as its tank, the
  // healer itself: it walked out, saw a foe, stepped back three tiles from it, again and again,
  // at the camp, and the hero-tank was never in its reach.
  let low = null, lk = b.play === 'healbot' ? 0.97 : 0.92;
  for (const m of mendable(W, b)) {
    if (m.gate || m.cmdr) continue;
    const d = d2(m, b);
    if (d > 9) continue;
    const struck = G.t - (m.lastHitT || -9) < 2.5;
    const k = hpk(m) - (m.squad === sq ? 0.04 : 0) - (m.role === 'tank' ? (struck ? 0.2 : 0.06) : 0) - (struck ? 0.04 : 0) + (m.troop ? 0.15 : 0) + (d > 7 ? 0.05 : 0) - (m.hero ? (b.pocket ? 0.25 : 0.04) : 0) - (m.relic ? 0.3 : 0);
    if (k < lk) { lk = k; low = m; }
  }
  const hurt = mendsAll(b) ? W.alive[b.team].filter(m => !m.gate && d2(m, b) < 5 && hpk(m) < 0.7).length : 0;
  // A spread spell just fell on the crowd near (W.burst): the group's mend comes at two hurt, and
  // sooner again (a crowd that stands closer is struck together, so it is mended together).
  const bu = W.burst && W.burst[b.team], burst = bu && G.t - bu.t < 1.8 && hypot(bu.x - b.tx, bu.y - b.ty) < 6;
  if ((hurt >= 3 || (burst && hurt >= 2)) && b.cd.d <= 0 && b.mp >= 0.1) {
    b.cd.d = (burst ? 8 : 12) * MEND_TUNE.cd;
    tally(b, 'heal');
    b.mp -= 0.12;
    const gid = b.kit.group || b.kit.heal;
    // A field of light on the ground under the squad (연's 선인의영역), the heal falling on all in it.
    castFx(W, b, SK.p_realm ? 'p_realm' : gid, b);
    shout(W, b, gid ? SK[gid].name : '천공의희원');
    for (const m of W.alive[b.team]) if (!m.gate && !m.cmdr && d2(m, b) < 5) healBody(W, b, m, m.maxHp * 0.12 * MEND_TUNE.heal);
    pose(b, 'cast');
  } else if (low && b.cd.a <= 0 && d2(low, b) <= 7) {
    const hcd = healWait(b);
    b.cd.a = b.mp < 0.1 ? hcd * 1.4 : hcd;
    tally(b, 'heal');
    b.mp = Math.max(0, b.mp - 0.05 * hcd / 3.2);
    // Its class's own 기원 (누리의 기원's grade by its level, a poet's 천공·생명의 기원 …).
    const hid = b.party && b.party.heals.length ? pick(b.party.heals) : b.kit.heal || 'c_heal';
    const n = low.maxHp * (0.08 + 0.02 * b.pw) * hcd / MEND_TUNE.cd / 3.2 * MEND_TUNE.heal;
    if (low === b) healBody(W, b, b, n);
    else A.addShot(b, low, { color: '#58e868', glow: '#b8ffb0', size: 4, speed: 420, onHit: () => { healBody(W, b, low, n); if (low.hero && b.team === 0 && !A.G().dead) heroMended(W, b, hid); } });
    if (onScreen(b)) {
      const d = SK[hid];
      const fx = d && d.fxs ? d.fxs[Math.min(7, Math.floor(b.lv / 6))] : d && d.fx;
      if (fx && !low.hero && healFxOk() && aiCast(W, b, SK[hid] ? hid : 'c_heal', { by: low, on: low, lv: Math.min(8, 1 + Math.floor(b.lv / 6)) })) cue(b, 0.6);
      if (Math.random() < 0.25) shout(W, b, d ? (d.names ? d.names[Math.min(7, Math.floor(b.lv / 6))] : d.name) : '기원');
      sound(W, b, 'skill_c_heal', 'heal');
    }
    pose(b, 'cast');
  } else if (b.cd.b <= 0) {
    // 보호: the squad near takes less for a while.
    b.cd.b = 14;
    tally(b, 'buff');
    for (const m of W.alive[b.team]) if (!m.gate && d2(m, b) < 4) guard(W, m, 5);
    shout(W, b, '보호');
    pose(b, 'cast');
  } else {
    const t = nearest(W, b, 5);
    if (t && b.cd.e <= 0) act(W, b, t);
  }
  // Stand two tiles behind the tank it keeps (its squad's, the hero when the hero is that tank),
  // on the far side from the tank's nearest foe; walk up to one it must mend but cannot reach.
  if (!close) {
    const anchor = healerAnchor(W, b, sq, order);
    let at;
    if (low && d2(low, b) > 7) at = [low.tx, low.ty];
    else if (anchor) {
      const foe = nearest(W, anchor, 8);
      if (foe) {
        const dx = anchor.tx - foe.tx, dy = anchor.ty - foe.ty, n = hypot(dx, dy) || 1;
        at = [Math.round(anchor.tx + dx / n * 2.2), Math.round(anchor.ty + dy / n * 2.2)];
      } else at = d2(anchor, order) < 6 ? formation(W, b, order) : [anchor.tx + (b.fjx || 0), anchor.ty + 1];
    } else at = formation(W, b, order);
    const [sx, sy] = snap(W, at[0], at[1]);
    b.dest = Math.abs(sx - b.tx) + Math.abs(sy - b.ty) <= 1 ? null : [sx, sy];
    // 현무전's defence: with the close-in outside the gate, or behind it with the casters (gateHold).
    gateHold(W, b, order);
  }
}

/** The fighter a healer keeps: its squad's tank (the hero, when the hero is that tank), else the
 * guild's tank nearest its squad's order, else a mate of its squad. */
function healerAnchor(W, b, sq, order) {
  const G = A.G();
  // (통합 대항전: our carrier, when it is near — the healers keep to it)
  if (W.grand) { const c = carrierOf(W, b.team); if (c && (c.hero ? !G.dead : !c.dead) && d2(b, c.hero ? W.hero : c) < 12) return c.hero ? W.hero : c; }
  // (쉼 없는 싸움: a 치유 keeps to a 지존 of its side)
  const ward = medicWard(W, b);
  if (ward) return ward;
  if ((b.pocket || order.kind === 'follow') && !G.dead) return W.hero;
  let best = null, bd = 1e9;
  for (const m of W.alive[b.team]) {
    if (m.role !== 'tank' || m.cmdr || m.troop || m.gate || m === b) continue;
    if (m.squad === sq) return m;
    const d = hypot(m.tx - order.x, m.ty - order.y);
    if (d < bd && d < 10) { bd = d; best = m; }
  }
  return best || sq.members.find(m => m !== b && m.role !== 'healer' && (m.hero ? !G.dead : !m.dead)) || null;
}

/** A raid's healer, as it was before the war's healers were changed (the raids keep their own tuning). */
function thinkHealerRaid(W, b, order) {
  const G = A.G(), sq = b.squad;
  // Dived: back off from what strikes it, and call for a peel.
  const recent = b.dmgIn.filter(x => G.t - x[0] < 2).reduce((a, x) => a + x[1], 0);
  const close = nearest(W, b, 2);
  if (close || recent > b.maxHp * 0.2) {
    const from = close || b.lastHitBy || nearest(W, b, 6);
    if (from) {
      const ax = Math.sign(b.tx - from.tx) || pick([-1, 1]), ay = Math.sign(b.ty - from.ty) || pick([-1, 1]);
      b.dest = snap(W, b.tx + ax * 3, b.ty + ay * 2);
    }
    if (G.t - (b.calledT || -9) > 6) { b.calledT = G.t; talk(W, b, '@war.peel'); }
  }
  // Revive a fallen mate close by.
  const ghost = b.cd.r <= 0 && W.ghosts.find(g => g.b.team === b.team && !g.b.cmdr && !g.b.hero && d2(g, b) < (W.raid ? 7 : 5) && A.G().t - g.t < (W.raid ? 12 : 6));
  if (ghost) { revive(W, b, ghost); return; }
  // The hero raised, a buff on a mate, mana (see partyCasts).
  if (!close && partyCasts(W, b)) return;
  // The lowest of the near allies (the hero too).
  let low = null, lk = b.play === 'healbot' ? 0.93 : 0.85;
  for (const m of mendable(W, b)) {
    if (m.gate || m.cmdr || d2(m, b) > (m.hero ? 8.5 : 7)) continue;
    const k = hpk(m) - (m.squad === sq ? 0.05 : 0) - (m.role === 'tank' ? 0.05 : 0);
    if (k < lk) { lk = k; low = m; }
  }
  const hurt = mendsAll(b) ? W.alive[b.team].filter(m => !m.gate && d2(m, b) < 5 && hpk(m) < 0.7).length : 0;
  // A spread spell just fell on the crowd near (W.burst): the group's mend comes at two hurt, and
  // sooner again (a crowd that stands closer is struck together, so it is mended together).
  const bu = W.burst && W.burst[b.team], burst = bu && G.t - bu.t < 1.8 && hypot(bu.x - b.tx, bu.y - b.ty) < 6;
  if ((hurt >= 3 || (burst && hurt >= 2)) && b.cd.d <= 0 && b.mp >= 0.1) {
    b.cd.d = (burst ? 8 : 12) * MEND_TUNE.cd;
    tally(b, 'heal');
    b.mp -= 0.12;
    const gid = b.kit.group || b.kit.heal;
    // A field of light on the ground under the squad (연's 선인의영역), the heal falling on all in it.
    castFx(W, b, SK.p_realm ? 'p_realm' : gid, b);
    shout(W, b, gid ? SK[gid].name : '천공의희원');
    for (const m of W.alive[b.team]) if (!m.gate && !m.cmdr && d2(m, b) < 5) healBody(W, b, m, m.maxHp * 0.12 * MEND_TUNE.heal);
    pose(b, 'cast');
  } else if (low && b.cd.a <= 0) {
    const hcd = healWait(b);
    b.cd.a = b.mp < 0.1 ? hcd * 1.4 : hcd;
    tally(b, 'heal');
    b.mp = Math.max(0, b.mp - 0.05 * hcd / 3.2);
    // Its class's own 기원 (누리의 기원's grade by its level, a poet's 천공·생명의 기원 …).
    const hid = b.party && b.party.heals.length ? pick(b.party.heals) : b.kit.heal || 'c_heal';
    const n = low.maxHp * (0.08 + 0.02 * b.pw) * hcd / MEND_TUNE.cd / 3.2 * MEND_TUNE.heal;
    if (low === b) healBody(W, b, b, n);
    else A.addShot(b, low, { color: '#58e868', glow: '#b8ffb0', size: 4, speed: 420, onHit: () => { healBody(W, b, low, n); if (low.hero && b.team === 0 && !A.G().dead) heroMended(W, b, hid); } });
    if (onScreen(b)) {
      const d = SK[hid];
      const fx = d && d.fxs ? d.fxs[Math.min(7, Math.floor(b.lv / 6))] : d && d.fx;
      if (fx && !low.hero && healFxOk() && aiCast(W, b, SK[hid] ? hid : 'c_heal', { by: low, on: low, lv: Math.min(8, 1 + Math.floor(b.lv / 6)) })) cue(b, 0.6);
      if (Math.random() < 0.25) shout(W, b, d ? (d.names ? d.names[Math.min(7, Math.floor(b.lv / 6))] : d.name) : '기원');
      sound(W, b, 'skill_c_heal', 'heal');
    }
    pose(b, 'cast');
  } else if (b.cd.b <= 0) {
    // 보호: the squad near takes less for a while.
    b.cd.b = 14;
    tally(b, 'buff');
    for (const m of W.alive[b.team]) if (!m.gate && d2(m, b) < 4) guard(W, m, 5);
    shout(W, b, '보호');
    pose(b, 'cast');
  } else {
    const t = nearest(W, b, 5);
    if (t && b.cd.e <= 0) act(W, b, t);
  }
  // Stand behind the squad's front, three tiles back from the nearest foe (behind the hero when
  // it follows the hero).
  if (!b.dest || Math.random() < 0.3) {
    const front = order.kind === 'follow' && !G.dead ? W.hero : sq.members.find(m => m.role === 'tank' && !m.dead) || sq.leader;
    const foe = nearest(W, b, 9);
    let at = front && !front.dead ? [front.tx, front.ty] : [order.x, order.y];
    if (foe) {
      const ax = Math.sign(at[0] - foe.tx), ay = Math.sign(at[1] - foe.ty);
      at = [at[0] + ax * 3, at[1] + ay * 3];
    } else at = formation(W, b, order);
    if (!close) b.dest = snap(W, at[0], at[1]);
  }
}

function supportBuffs(W, b) {
  const G = A.G();
  if (partyCasts(W, b)) return;
  if (b.cd.b <= 0) {
    const mates = W.alive[b.team].filter(m => !m.gate && d2(m, b) < 4);
    if (mates.length >= 2 && nearest(W, b, 7)) {
      b.cd.b = 13;
      tally(b, 'buff');
      for (const m of mates) guard(W, m, 5);
      shout(W, b, pick(['보호', '무장', '의지의 외침']));
      // 차폐's ground ward round the supporter: the squad within takes less.
      castFx(W, b, SK.p_barrier ? 'p_barrier' : null, b);
      credit(b, 'obj', 4);
      pose(b, 'cast');
    }
  }
  if (b.cd.c <= 0) {
    const t = nearest(W, b, 6);
    if (t) {
      b.cd.c = 9;
      tally(b, 'aoe');
      const ids = b.kit.curse || 'm_curse';
      for (const [e] of packNear(W, t, 1.5)) { e.curse = Math.max(e.curse, 4); if (Math.random() < 0.35) e.slow = Math.max(e.slow, 2); }
      castFx(W, b, ids, t, [t]);
      shout(W, b, pick(['저주', '타락공포', '혼마술']));
      credit(b, 'obj', 3);
      pose(b, 'cast');
    }
  }
}

function thinkTroop(W, b) {
  const post = b.home;
  const t = nearest(W, b, 4.5);
  if (t && Math.abs(t.tx - post[0]) + Math.abs(t.ty - post[1]) < 9) {
    b.target = t;
    b.dest = d2(b, t) > 1.5 ? bladeDest(W, b, t, 1.5) : null;
    if (d2(b, t) <= 1.5) act(W, b, t);
  } else {
    b.target = null;
    b.dest = Math.abs(b.tx - post[0]) + Math.abs(b.ty - post[1]) > 1 ? post : null;
  }
}

function thinkCmdr(W, b) {
  const G = A.G();
  const near = enemiesNear(W, b, 2.5);
  if (near.length) {
    b.quietT = G.t;
    if (b.cd.a <= 0) {
      // A sweep of the great blade over everything beside it.
      b.cd.a = 1.6;
      b.atkAt = G.t;
      A.faceTo(b, near[0][0].tx, near[0][0].ty);
      for (const [e] of near) hit(W, b, e, W.U * 1.6 * (b.pw || 1));
      if (onScreen(b) && fxOk(true)) aiCast(W, b, 'w_tiger', { at: near[0][0], foes: near.map(x => x[0]), lv: 8, cls: WARRIOR() });
    }
    if (b.cd.d <= 0 && near.length >= 3 && !b.wind) {
      // The great one is wound up first: the floor round it flashes red (연's danger telegraph)
      // for a second, and whoever is still on it then is struck and stunned.
      b.cd.d = 12;
      b.wind = { at: G.t + 1.1, x: b.tx, y: b.ty, r: 3 };
      shout(W, b, '진영대장의 일갈');
    }
    if (b.wind && G.t >= b.wind.at) {
      const w = b.wind;
      b.wind = null;
      for (const e of foesOf(W, b.team)) {
        if (e.gate || hypot(e.tx - w.x, e.ty - w.y) > w.r) continue;
        hit(W, b, e, W.U * 3.5 * (b.pw || 1));
        if (!e.hero) e.stun = Math.max(e.stun, 1);
      }
      // (its own call, not a skill: drawn over the seven tiles across it strikes)
      if (onScreen(b) && fxOk(true)) A.fxOnArea(A.fxSquare(SK.w_roar.fx, w.r * 2 + 1, 'cmd'), b, { alpha: aiAlpha() });
      if (onScreen(b)) G.shake = Math.max(G.shake, 0.25);
    }
    b.dest = null;
  } else {
    const t = nearest(W, b, 5);
    b.dest = t && Math.abs(t.tx - b.home[0]) + Math.abs(t.ty - b.home[1]) < 4 ? [t.tx, t.ty]
      : (Math.abs(b.tx - b.home[0]) + Math.abs(b.ty - b.home[1]) > 0 ? b.home : null);
    // (it came back to full while foes stood round it unstruck, and from 3% in a minute: now only with none within 8 tiles for
    //  10 s, and up to half what it lost — a 대장 worn down stays worn)
    b.lowHp = Math.min(b.lowHp ?? b.maxHp, b.hp);
    const top = b.maxHp - (b.maxHp - b.lowHp) * 0.5;
    if (enemiesNear(W, b, 8).length) b.quietT = G.t;
    else if (G.t - b.quietT > 10 && G.t - (b.lastHitT || -9) > 10 && b.hp < top) b.hp = Math.min(top, b.hp + b.maxHp * 0.0015);
  }
}

/** A fighter's blow or spell at its target, by its class's kit. */
function act(W, b, t) {
  const G = A.G(), kit = b.kit || KITS.warrior;
  if (b.troop) {
    if (b.cd.a > 0) return;
    b.cd.a = 1.3;
    b.atkAt = G.t;
    A.faceTo(b, t.tx, t.ty);
    hit(W, b, t, W.U * 0.75 * b.pw);
    return;
  }
  if (b.play === 'afk' && W.t >= b.afkAt && W.t < b.afkUntil) return;
  face(b, t);
  // The 도적's 투명 and 암습 (game.js AMBUSH): it fades (foes pass it over), closes in a moment, and
  // its first blow out of hiding lands three times as hard, with 연's 암살 on the struck.
  if (kit.stealth && !t.gate) {
    if (b.hidden > G.t) {
      if (G.t < b.stalk) return;
      b.hidden = 0;
      b.cd.a = kit.basic[2] * rnd(0.9, 1.1);
      tally(b, 'single');
      hit(W, b, t, kit.basic[1] * W.U * 2.2 * b.pw * (W.muhan ? MUHAN.ambushK : 3));
      if (W.muhan) { b.mhFleeT = G.t + 1.6; W.mhStat.burst++; if (t.hero) W.mhStat.burstHero++; W.mhEvt = { k: 'ambush', t: G.t }; }
      if (onScreen(t) && fxOk(true) && SK.r_amsal) aiCast(W, b, 'r_amsal', { at: t, foes: [t] });
      if (Math.random() < 0.5) shout(W, b, '암습');
      sound(W, b, 'skill_r_amsal', 'strike');
      pose(b, 'attack');
      return;
    }
    if (G.t > (b.stealthAt || 0) && !t.cmdr) {
      b.stealthAt = G.t + rnd(12, 16);
      b.hidden = G.t + 4;
      b.stalk = G.t + 1.2;
      if (onScreen(b) && fxOk() && SK[kit.stealth]) aiCast(W, b, kit.stealth);
      sound(W, b, 'skill_' + kit.stealth, 'buff');
      return;
    }
  }
  // 무한장's 독술: its 중독 or 화상 on the prey, then away (muhanStyle).
  if (b.mhDotOf && G.t >= (b.mhDotT || 0) && !t.gate) { b.mhDotT = G.t + rnd(5.5, 7.5); return muhanDot(W, b, t); }
  const many = t.gate ? 0 : packNear(W, t, 1.5).length;
  const big = t.cmdr || t.gate || t.hero || t.kind === 'boss' || many >= 3;
  if (b.cd.d <= 0 && kit.ult[0] && (big || hpk(t) < 0.5 || (b.play === 'greedy' && b.role !== 'healer'))) {
    b.cd.d = (b.ultCd || kit.ult[2]) * rnd(0.9, 1.2);
    tally(b, 'ult');
    const id = kit.ult[0];
    if (b.cls.id === 'poet') {
      // 태양의희원 / its like: everyone near is mended and guarded.
      for (const m of W.alive[b.team]) if (!m.gate && !m.cmdr && d2(m, b) < 5) { healBody(W, b, m, m.maxHp * 0.3); guard(W, m, 4); }
      if (SK[id] && SK[id].kind === 'ult') ultFx(W, b, id, b, 2.5); else castFx(W, b, id, b);
    } else if (SK[id] && SK[id].kind !== 'ult') {
      // a skill (동귀어진, 조준 활쏘기): the hero's cast of it, its blow on what that strikes
      const fall = kit.ult[1] * W.U * b.pw, seen = (onScreen(b) || onScreen(t)) && fxOk(true);
      if (!W.raid) scatterFrom(W, t, 1.5);
      if (aiCast(W, b, id, { at: t, n: fall, draw: seen, onHit: (e, k) => { if (k === 1) burstAt(W, t); } }) && seen) cue(b, 1);
    } else {
      const cf = ultFx(W, b, id, t, 1.5);
      const fall = kit.ult[1] * W.U * b.pw;
      if (!W.raid) scatterFrom(W, t, 1.5);
      // (이펙트=판정: all in its drawn area struck, the two-others' half shared among them; spread over the picture)
      for (const [dt, k] of aiBeats(cf.life - 0.3)) A.later(0.3 + dt, () => {
        if (W.over) return;
        const vs = aoeAll(W, t, cf.r), m = Math.max(1, vs.length - 1);
        for (const [e] of vs) hit(W, b, e, (e === t ? fall : fall * Math.min(0.5, 1 / m)) * k);
        if (!dt) burstAt(W, t);
      });
    }
    shout(W, b, SK[id] ? SK[id].name : '필살');
    sound(W, b, 'skill_' + id, 'ult');
    pose(b, b.cls.id === 'poet' ? 'cast' : blowPose(b, true));
    return;
  }
  // The class's skills in turn (castSkills); the old spread spell only for a fighter with none.
  if (castSkills(W, b, t, many, big)) return;
  if (!(b.skills && b.skills.length) && b.cd.c <= 0 && kit.aoe[0] && (many >= 2 || t.gate || t.cmdr || t.kind === 'boss')) {
    b.cd.c = kit.aoe[2] * rnd(0.9, 1.15);
    tally(b, 'aoe');
    const id = kit.aoe[0];
    const n = kit.aoe[1] * W.U * 2 * b.pw, seen = (onScreen(b) || onScreen(t)) && fxOk(true);
    // the hero's cast of it (its area, its holds), the blow of three shared among what it strikes
    const went = aiCast(W, b, id, { at: t, n: n * (t.gate ? 1.2 : 1), draw: seen, onHit: (e, k) => { if (k === 3 && !W.raid) { scatterFrom(W, t, 1.5); burstAt(W, t); } } });
    if (!went) b.cd.c = 0.6;
    else if (seen) cue(b, 0.75);
    if (Math.random() < 0.5) shout(W, b, SK[id] ? SK[id].name : '광역');
    sound(W, b, 'skill_' + id, 'spell');
    pose(b, blowPose(b, true));
    return;
  }
  if (b.cd.a > 0) return;
  b.cd.a = kit.basic[2] * rnd(0.9, 1.1);
  tally(b, 'basic');
  const id = kit.basic[0], n = kit.basic[1] * W.U * 2.2 * b.pw * (t.gate ? 1.3 : 1) * (b.skills && b.skills.length ? BASIC_K : 1);
  if (kit.range > 1) {
    if ((onScreen(b) || onScreen(t)) && G.shots.length < 14) {
      // (A 궁사's shot was gold, game.js's 신령의기원 ring (131): a 기원 flying at the foe. An arrow now.)
      A.addShot(b, t, { color: b.cls.id === 'poet' ? '#5aa8ff' : b.cls.id === 'archer' ? '#e8c060' : '#ff8a20', fx: b.cls.id === 'archer' ? ARROW() : undefined, size: 3, speed: 460,
        onHit: () => { if (!W.over) { hit(W, b, t, n); if (fxOk() && onScreen(t)) A.plainLook(b.cls, t, aiAlpha(b.team)); } } });
    } else A.later(0.25, () => { if (!W.over) hit(W, b, t, n); });
    if (id) sound(W, b, 'skill_' + id, 'spell');
    pose(b, blowPose(b)); // a 궁사's shot is its bow's draw
  } else {
    hit(W, b, t, n);
    // (the hero's own plain blow's look: its class's slash on the struck, or the spark; not a skill's picture)
    if (onScreen(t) && hitFxOk()) A.plainLook(b.cls, t, aiAlpha(b.team), b);
    sound(W, b, 'hit', null);
    pose(b, 'attack');
  }
}

function face(b, t) {
  b.fdx = Math.abs(t.x - b.x) > Math.abs(t.y - b.y) ? Math.sign(t.x - b.x) : 0;
  b.fdy = b.fdx ? 0 : Math.sign(t.y - b.y) || 1;
  if (b.fdx) b.face = b.fdx;
}
function pose(b, kind) { b.pose = kind; b.poseT = kind === 'attack' ? 0.22 : 0.3; }

function taunt(W, b) {
  const G = A.G();
  b.cd.c = b.aggro ? 5.5 : 9;
  for (const [e] of enemiesNear(W, b, 3)) if (!e.hero && !e.cmdr) e.taunt = { by: b, until: G.t + 3 };
  shout(W, b, pick(['도발', '이리 와라', '덤벼라']));
  tauntFx(b);
  credit(b, 'obj', 2);
}
/** A tank's 도발 seen: 연's roar (w_roar) round it, small, and the swing of its weapon. */
function tauntFx(b) {
  const W = A.G().war;
  if (W && onScreen(b) && SK.w_roar && fxOk(true)) { const t = nearest(W, b, 2); if (t) aiCast(W, b, 'w_roar', { at: t, foes: [t] }); }
  pose(b, 'attack');
}
function guard(W, m, sec) {
  const G = A.G();
  if (m.hero) supCount(W, 'buff');
  if (m.hero) G.buffs.shield = Math.max(G.buffs.shield, G.t + sec);
  else m.shield = G.t + sec;
}

function onScreen(b) {
  // (the camera's own middle, as render() last set it: it is held at the field's edges, taken to a spot by the 대항전 가이드)
  const G = A.G(), c = window.__warCam, m = Array.isArray(G.camAt) ? G.camAt : null;
  const x = c ? c[0] : m ? m[0] + A.VW() / 2 : G.player.x, y = c ? c[1] : m ? m[1] + A.VH() / 2 : G.player.y;
  return Math.abs(b.x - x) < A.VW() / 2 + 60 && Math.abs(b.y - y) < A.VH() / 2 + 80;
}
// The fighters' skills are drawn by the hero's own cast (aiCast → game.js castAs): the same pictures at the same size
// as the hero's cast of the skill at the fighter's 단 (사용자 피드백: "같은 기술인데 왜 다르냐" — they had sizes of
// their own: aiFx 1.05~1.2, AI_FX_AREA, fitArea, the old routines' raw pictures × 1.1~1.4). What is an AI's own is
// only how many are drawn (the budgets below: the great ones (광역기·필살기) from a budget of their own so the blows of
// fifty never crowd them out), their see-through, and the caster lit under its feet as it casts (cue).
// The fighters' pictures see-through (메뉴 「AI 이펙트 투명도」, settings.aiFxAlpha: 0.8 opaque by default): every
// blow of the field can be drawn and still the field shows through; the hero's own stay solid.
// The budgets were 14 small and 9 great a 0.6 s for the whole field (in a fight they were spent
// all the time, most blows showed nothing): now 18 and 10 (more cost a phone a frame in two at
// CPU x4), and the 기원 a budget of their own.
const AI_ALPHA = 0.8;
// 레이드 가독성 (2026-12-05, 사용자 "레이드 보스 스킬이 … 안 보이는"): in a raid the raiders' pictures (only looks to the hero —
// what strikes the hero is the boss's) a step more see-through than the setting, so the boss and its telegraphs read through them.
const RAID_AI_ALPHA = 0.65;
// (연출 점검 2026-12-14: 투명도가 아군과 적을 가르지 않아, 설정 0.35면 나를 노리는 적 필살기도 35%로 유령처럼 보였다. 적의 것은 AI_FOE_ALPHA 아래로 안 흐려진다)
const AI_FOE_ALPHA = 0.85;
function aiAlpha(team) { const v = A.settings().aiFxAlpha, a = typeof v === 'number' && v > 0 && v <= 1 ? v : AI_ALPHA; const W = A.G() && A.G().war; if (W && W.raid) return a * RAID_AI_ALPHA; return team !== undefined && team !== 0 ? Math.max(a, AI_FOE_ALPHA) : a; }
/** An AI picture's options (what is not a skill's: a kill's mark, a stage's): its scale and the see-through. */
const aiO = (scale, o) => ({ scale, alpha: aiAlpha(), ...o });
// (화질 3차 2026-12-15, 사용자 폰 측정 "레이드 35명 그리기 2~4ms": the budgets set for a slowed phone, roomFx() times as many while
// the device keeps up — game.js gfxRoom, measured as it plays, back to these the moment frames are missed. The raid's great
// ones stay 5: that one is for the boss's telegraphs to read through, not for the frames.)
const roomFx = n => Math.round(n * A.gfxRoom());
function fxOk(big) { const r = A.G().war && A.G().war.raid ? 1 : 0; return !(window.__dbgWar && window.__dbgWar.nofx) && (big ? A.fxBudget('warBig', r ? AI_FX_BIG[r] : roomFx(AI_FX_BIG[r])) : A.fxBudget('war', roomFx(AI_FX[r]))); }
/** A plain blow's spark (a budget of its own, so the skills' pictures show first). */
function hitFxOk() { return !(window.__dbgWar && window.__dbgWar.nofx) && A.fxBudget('warHit', roomFx(A.G().war && A.G().war.raid ? 3 : 4)); }
// (2차 피드백: the skills cast together round the boss — 18 and 10 the 0.6 s before, the sparks among them.)
// [war, raid]: a raid's thirty-five on one boss, all on the screen at once, fewer (measured at CPU x4).
// (레이드 가독성: the great ones in a raid 8 → 5 a 0.6 s — measured, a raid's screen was a fifth to a third under the raiders'
// pictures at any time, over the boss; their blows still strike, unseen)
const AI_FX = [16, 14], AI_FX_BIG = [10, 5];
/** A 기원 on a fighter: never crowded out by the blows. */
function healFxOk() { return !(window.__dbgWar && window.__dbgWar.nofx) && A.fxBudget('warHeal', 10); }
/** A fighter's spell seen, its picture only (the fighter's own logic strikes): the hero's cast of it, drawn only
 *  (aiCast). A 기원 is drawn on the one it mends (at). foes: what it may land on (default the fighter's foes). */
function castFx(W, b, id, at, foes) {
  if (!id || !SK[id] || !(onScreen(b) || onScreen(at)) || !(SK[id].kind === 'heal' ? healFxOk() : fxOk(true))) return false;
  const mend = SK[id].kind === 'heal' || SK[id].kind === 'buff';
  if (!aiCast(W, b, id, mend && at ? { by: at, on: at } : { at, foes })) return false;
  cue(b, 1);
  return true;
}
/**
 * 같은 기술은 같은 그림: a fighter's skill cast by the hero's own code (game.js castAs) — the same pictures, size, anchor
 * and area struck as the hero's cast of it at the fighter's 단 (b.skl, or o.lv). n: its blow in the field's units for
 * one whole blow of the skill (none: drawn only, nothing struck) — the first AOE_CAP struck in full, more sharing;
 * draw: false strikes unseen (out of sight, over the budget); by: where it is cast from (a 기원 or buff: the one it
 * goes on), on: the body a picture over "the hero" goes on; foes; at (the one meant: it turns to it); cls (a
 * commander's: no class). Returns true when it went off (false: nothing in the hero's reach of it).
 */
function aiCast(W, b, id, o = {}) {
  const G = A.G(), pos = o.by || b, struck = new Set(), n = o.n;
  // (「쟁」: every guild's spells reach the boss and its monsters too, as ours do through the hunt's own list. The other
  // guilds' were cast at the other guilds only — on the boss, nothing in reach — and the hero's guild took
  // 41~71% of the boss and first place in 6 of 7 「쟁」 of the balance runs.)
  const foes = o.foes || (W.jaeng ? foesOf(W, b.team || 0).filter(e => alive(e)).concat(W.mobs || []) : b.team ? foesOf(W, b.team).filter(e => alive(e)) : null);
  // 대항전·「쟁」: one cast's blow as the fighters' own spells struck before they were cast by the hero's code — the
  // meant one a whole blow, each other struck SPLASH of one, the cast AOE_BUDGET blows at most, a body never more than
  // its part however many beats or hits the hero's version has, the gate only when it is the one meant. Cast by the
  // hero's code with AOE_CAP struck in full, every spell of the crowd struck three bodies and the gate behind them:
  // twice the deaths of a war, 현무 성문 down and 수성대장 felled in 0:30~1:40 of five minutes (balance runs).
  const field = !W.raid, got = new Map();
  let spent = 0, lead = o.at && o.at !== b ? o.at : null;
  const cast = A.castAs(pos, id, o.lv || b.skl || 1, {
    cls: o.cls || b.cls || pos.cls, foes: foes || undefined, team: b.team || 0, at: o.at, on: o.on || pos, alpha: aiAlpha(b.team || 0), draw: o.draw !== false,
    hit: n === undefined ? null : (e, share) => {
      if (W.over || !alive(e)) return 0;
      if (field) {
        if (e.gate && e !== o.at) return 0;
        if (!lead || !alive(lead)) lead = e;
        const room = Math.min((e === lead ? 1 : SPLASH) - (got.get(e) || 0), AOE_BUDGET - spent), s = Math.min(share, room);
        if (!(s > 0)) return 0;
        got.set(e, (got.get(e) || 0) + s);
        spent += s;
        struck.add(e);
        hit(W, b, e, n * s);
      } else {
        // (A raid: a body takes at most RAID_CAST of one blow from one cast, however many beats the hero's version of
        // it has — a 방패's eight-beat spell on the boss struck eight whole blows, and the kit, not the 전투력, said who
        // led the boss's board: a 이류 방패 at nine times the 공격수's middle, balance runs.)
        const room = RAID_CAST - (got.get(e) || 0), s = Math.min(share, room);
        if (!(s > 0)) return 0;
        got.set(e, (got.get(e) || 0) + s);
        struck.add(e);
        hit(W, b, e, n * s * (struck.size <= AOE_CAP ? 1 : AOE_CAP / struck.size));
      }
      if (o.onHit) o.onHit(e, struck.size);
      return 0;
    },
  });
  gridCheck(W); // (the hero's code may have carried bodies: a pull, a charge)
  return cast;
}
/** A 필살기 (kind ult: the hero's is a scene of its own, castUlt, not played by a fighter): its picture over the square it
 *  strikes, 2r tiles across (보이는 범위 = 맞는 범위). { life, r }. */
function ultFx(W, b, id, at, r) {
  const fx = id && SK[id] && SK[id].fx, out = { life: 0, r };
  if (!fx || !A.M().fx[fx] || !(onScreen(b) || onScreen(at)) || !fxOk(true)) return out;
  cue(b, 1);
  out.life = A.fxOnArea(A.fxSquare(fx, r * 2, 'ult'), at, { alpha: aiAlpha(b.team) });
  return out;
}
/** The caster's cue: a glow of its side's colour under its feet for a moment. */
function cue(b, k = 1) { b.cue = { t: A.G().t, k }; }
function sound(W, b, name, kind) {
  const G = A.G();
  if (!onScreen(b) || G.t < W.sndT) return;
  W.sndT = G.t + 0.09;
  A.audio().play(name, kind);
}
/** A spell's name over the caster, in 연's boxed callout; a few at a time on the screen. */
function shout(W, b, text) {
  const G = A.G();
  if (!onScreen(b) || G.t - (b.said || -9) < 2.5 || G.t < W.shoutT) return;
  b.said = G.t;
  W.shoutT = G.t + 0.25;
  A.floatText(b.x, b.y - (b.cmdr ? 110 : 62), text.endsWith('!') ? text : text + '!', '#fff', true);
}
/** 대사 은행: two of the guild (or raid) say a word as it ends, in the chat (and over their heads). */
function endTalk(W, key, ctx) {
  const ours = W.bodies.filter(b => b.team === 0 && !b.hero && b.cls && !b.troop && !b.cmdr);
  peopleEnd(W, key === '@war.win' || key === '@raid.clear'); // (사람 명부: remembered, and the quick 수고하셨습니다)
  for (let i = 0; i < 1 && ours.length; i++) {
    const b = ours.splice((Math.random() * ours.length) | 0, 1)[0], text = wline(b, i && key === '@raid.clear' ? '@raid.loot' : key, ctx);
    if (!text) continue;
    speak(W, b, text, { live: true, say: true });
  }
}
/** 대사 은행: a word from one of the hero's squad as the war opens (a few seconds in). */
function openTalk(W) {
  pkStart(W); // (PK 손맛: the sides, the 원수 — before peopleOpen, which leaves the 원수 to it)
  peopleOpen(W); // (사람 명부: ㅎㅇ, an old acquaintance, a foe that remembers)
  A.later(rnd(4.5, 6.5), () => {
    if (W.over || A.G().war !== W) return;
    const ours = W.bodies.filter(b => b.team === 0 && !b.hero && b.cls && !b.dead && b.squad === W.hero.squad);
    if (ours.length) chat(W, pick(ours), 'start', '@war.start', { every: 60, must: true, gap: 0, ctx: { guild: W.teams[1] && W.teams[1].name } });
  });
}
function talk(W, b, lines, ctx) {
  const G = A.G();
  if (G.t - (b.talked || -99) < 8) return;
  b.talked = G.t;
  const text = wline(b, lines, ctx);
  if (!text) return;
  // In the chat when near the hero and the guild's last line is a few seconds old (it keeps four).
  speak(W, b, text, { say: b.team === 0 && d2(b, W.hero) < 14 && G.t - (W.chatT || -99) >= 3, chatT: true, last: true, follow: true });
}
/**
 * A fighter's line shown: its bubble, and with `say` in the party chat (`tag` before its name). The copies each kept their
 * own marks, kept here as options: chatT (the guild's chat clock, talk's and chat's 3~3.5 s gap), last (W.lastLine, the
 * quiet people.js waits for), follow (people.js's answer to it), live (no bubble over one fallen meanwhile).
 */
function speak(W, b, text, o) {
  const t = A.G().t;
  if (!(o.live && b.dead)) b.bubble = { text: bubbleText(text), t };
  if (!o.say) return false;
  A.say(`${o.tag || ''}${b.name}: ${text}`, 'party');
  if (o.chatT) W.chatT = t;
  if (o.last) W.lastLine = t;
  if (o.follow) followUp(W, b, text);
  return true;
}

// ---------------------------------------------------------------- blows and deaths

/** An AI blow (in the field's units). On the hero it is turned into the hero's own life. */
function hit(W, src, t, dmg) {
  const G = A.G();
  if (!alive(t) || W.over) return;
  if (src && src.gearStyle === 'strike' && !src.hero) dmg *= AI_STYLE.strike.dmg; // (공격형 AI_STYLE)
  if (W.muhan && t.hero && !W.joined) return; // (무한장: the watcher is untouched)
  // (PK 결투: none strikes the hero's duellist, a stray sweep neither; the hero itself is only passed over — no shield to fight under)
  if (t.pkDuel && !t.hero && t.pkDuel !== src) return;
  // 「쟁」: no blow on one's own guild, none into or out of a camp; a guild behind strikes harder.
  if (W.jaeng && src.team !== undefined && t.team !== undefined) {
    if (src.team === t.team) { if (W.diag) W.diag.friendly++; return; }
    if (inCamp(W, t) || inCamp(W, src)) return;
    dmg *= (W.comeback[src.team] || 1) * JAENG.pkK;
    if (src.team === 0) dmg *= jaengMorale(W);
    else if (t.team === 0 && jaengMorale(W) > 1) dmg *= JAENG.moraleTaken;
    W.pkHeat[src.team][t.team] += dmg;
  }
  // 장안성: no blow on one's own guild, none into or out of a camp; morale, posts, 결집 and the mark, every guild alike (grandDmgK).
  if (W.grand && src.team !== undefined && t.team !== undefined && !t.gate) {
    if (src.team === t.team) { if (W.diag) W.diag.friendly++; return; }
    if (inCamp(W, t) || inCamp(W, src)) return;
  }
  if (W.grand) dmg *= grandDmgK(W, src, t);
  // (주작의 기운: the hero's aura on its side's AI; not in 장안성, where no guild has a hidden lift)
  else if (src.team === 0 && !src.hero && A.auraK) dmg *= A.auraK(src); // 주작의 기운 (game.js auraK): the hero's aura on its side
  if (W.cmds && W.cmds.cur && !W.raid && !W.jaeng) dmg *= commandK(W, src, t);
  if (W.tac && !W.raid) dmg *= tacK(W, src, t); // (전술: 집중 · 총공격 · 후퇴)
  if (W.sbuff && !W.raid) dmg *= shrineK(W, src, t); // (신단 · 역전의 기세)
  if (src.starLean) dmg *= 1 + src.starLean;
  if (src.sideK) { ougiFillAI(W, src); if (src.ougiT > G.t) dmg *= SIDE_OUGI[src.sideK].dmg; } // (진영 오의: AI)
  if (t.sideK && t.ougiT > G.t) dmg *= SIDE_OUGI[t.sideK].taken;
  if (src.ambushT > G.t) dmg *= AMBUSH_K; // (기습: a sprung 매복's first seconds) // (강화: the weapon's ★ over the armour's, aiStars)
  if ((W.raid || W.mobs) && !t.war && !t.hero) return raidHit(W, src, t, dmg);
  if (t.spawnG > G.t) return; // (쉼 없는 싸움: just up at its camp or raised)
  if (W.muhan && src.mhAlly === t && G.t < src.mhAllyT) return; // (무한장: a pair's truce, muhanAllyTick)
  if (W.muhan && t.hidden > G.t && !t.hero) t.hidden = 0; // (무한장: a 잠행 struck shows)
  if (src.despairT > G.t) dmg *= ROLE_ST.despair; // (절망: its blows weaker)
  if (src.dead && !src.cmdr) dmg *= 0.5;
  if (W.diag && src.team >= 1 && !t.gate) {
    W.diag.atk[t.hero ? 'hero' : t.role === 'tank' && !t.cmdr ? 'tank' : 'other']++;
    if (t.hero) { const w = W.diag.heroWhy = W.diag.heroWhy || {}, k = src.target === t ? src.tWhy || (src.troop ? 'troop' : src.cmdr ? 'cmdr' : '?') : 'splash'; w[k] = (w[k] || 0) + 1; }
  }
  dmg *= rnd(0.9, 1.1);
  if (src.powT > G.t) dmg *= src.powK || 1.15;
  if (t.curse > 0) dmg *= 1.25;
  if (t.shield > G.t) dmg *= 0.75;
  if (t.role === 'tank' && !t.hero) dmg *= 0.7;
  if (W.duel) { if (src.duelOut) dmg *= src.duelOut; if (t.hero) dmg /= DUEL_LONG; } // (대회 1:1의 세팅; 영웅이 받는 몫은 DUEL_LONG만큼 길게)
  if (src.team === 0 && W.scoutBuff && W.scoutBuff[0] > G.t) dmg *= 1.1;
  if (src.team === 1 && W.scoutBuff && W.scoutBuff[1] > G.t) dmg *= 1.1;
  if (t.hero) {
    if (G.dead) return;
    // (대항전·「쟁」: as on an AI of its strength, heroWarShare; what its own 방어·blink·보호막 cut kept to WAR_FAIR.cut, cutK.
    // It was heroHurtK · heroGearK by its 전투력 against its guild's: the same for a 1.5만 hero as for a 3만 one within a fifth.)
    // (레이드 점검 2026-12-14: 방어 몫을 곱해서 방어가 높을수록 더 아팠다. 이제 나눈다. 1.47은 방어 23 언저리를 예전 세기로 둔 것)
    let d = W.raid ? dmg / W.refHp * G.player.maxHp * 0.85 * (1.47 / (W.heroArmorK || 1)) : heroWarShare(W, dmg) * G.player.maxHp;
    if (!W.raid && !W.muhan) d *= topK(W); // (고수 견제: a hero over the field is hunted harder)
    if (W.muhan && W.run && !W.duel) d *= Math.min(1.4, 1 + 0.06 * (W.run.streak || 0)); // (무한장 연승: 한 번 이길 때마다 받는 피해 +6%, 최대 1.4배)
    // (warrank: many on it at once — a player steps out of a crowd as an AI falls back at its 20~30%: each blow while
    // n strike it within 2 s at 1 / (1 + WAR_FAIR.crowd × (n − 1)); one on one, the two alone, the fighter before it presses its
    // whole kit on it, ×WAR_FAIR.duel — the hero won every 1:1 of its own 전투력, 8 in 8, and fell twice an AI's count in a war.)
    if (!W.raid) {
      let n = 0;
      for (const [who, at] of W.hero.hitBy) if (G.t - at < 2 && who !== src) n++;
      // (a 1:1 is the two alone: no other of either side within 5 tiles of the hero)
      const alone = !n && !W.alive.some((l, team) => l.some(o => o !== src && !o.hero && !o.gate && (team === src.team || team === 0) && Math.abs(o.tx - t.tx) + Math.abs(o.ty - t.ty) <= 5));
      // (묶인 동안은 다굴 감쇠가 0.8 아래로 안 내려간다: "묶었다 집중!"이 한 번에 체력을 크게 깎게)
      // (둘러싸인 총량은 혼자 맞는 것의 WAR_FAIR.crowdTot배까지: 30명 덩어리에 들어가면 20초마다 쓰러지던 것, 사용자 세이브 백호전 15회)
      const crowdK = n ? Math.max(W.heroHeldUntil > G.t ? 0.8 : 0, Math.min(1 / (1 + WAR_FAIR.crowd * Math.min(WAR_FAIR.crowdN, n)), WAR_FAIR.crowdTot / (n + 1))) : 1;
      // (장안성: 영웅만 받던 다굴 감쇠와 1:1 보정을 걷어 AI와 같은 몸으로. 옥좌 난전에서 영웅 혼자 서른 명을 버티던 것)
      if (W.grand) d *= n ? 1 / (1 + JANGAN.heroCrowd * Math.min(3, n)) : 1;
      else d *= n ? crowdK : alone ? (W.duel ? WAR_FAIR.duelT : WAR_FAIR.duel) : 1;
    }
    const d0 = d;
    // (무한장: its 방어·보호막·blink keep their part past MUHAN.cutMax — a fighter's 보호막 cuts its blows as ever, hit())
    if (!W.raid) d *= W.cutK || 1;
    if (W.role === 'tank') d *= 0.8 / W.roleK;
    // (장안성 현무 각인: 옥좌 위에서 받는 피해)
    if (W.grand && W.jg && W.jg.phase >= 3 && heroIn(W, W.altar[0], W.altar[1], JANGAN.throneR)) d *= 1 - perk('throneDef');
    W.hero.lastHitBy = src;
    W.hero.lastHitT = G.t;
    t.hitBy.set(src, G.t);
    const before = G.player.hp, unhit = G.player.inv > 0 || G.buffs.guard > G.t; // (무적 틈·돌진 무적: 솜씨로 피한 것, 보정 셈 밖)
    A.hurtPlayer(d, src);
    const took = Math.max(0, before - Math.max(0, G.player.hp));
    if (!W.raid && before > 0 && !unhit) heroCutTrack(W, d0, took);
    // (in the blow's own measure: the share of its life taken, back in the life of an AI of its strength — heroWarShare)
    const eqHp = W.raid ? W.refHp : W.refHp / Math.max(1e-6, heroWarShare(W, W.refHp));
    credit(W.hero, 'taken', took / G.player.maxHp * eqHp);
    credit(src, 'dmg', took / G.player.maxHp * eqHp);
    return;
  }
  if (t.m2) return m2ObjHit(W, src, t, dmg); // (사신수 2차: 성문, 수호석, 봉인석, 석상, 영수)
  if (t.seal) return sealHit(W, src, t, dmg); // (장안성 봉인석: its life for the striker's guild)
  if (t.beast) return beastHit(W, src, t, dmg);
  if (t.gate) {
    // A gate gives way to a crowd only so fast (GATE_SEC: its life in no less than that many seconds of the
    // guild's blows; the hero's own, the 공성 화약 apart): a whole guild on it broke it in 0:20~0:50.
    const sec = Math.floor(G.t);
    if (t.capSec !== sec) { t.capSec = sec; t.capUsed = 0; }
    dmg = Math.min(dmg, t.maxHp / GATE_SEC - t.capUsed);
    if (!(dmg > 0)) return;
    t.capUsed += dmg;
    t.hp -= dmg;
    t.flash = 0.1;
    credit(src, 'dmg', dmg);
    credit(src, 'obj', dmg / W.refHp * 6);
    num(W, t, dmg, false);
    if (t.hp <= 0) gateBreak(W, src, t);
    return;
  }
  t.hp -= dmg;
  struck(G, W, t, src);
  t.lastHitBy = src;
  t.lastHitT = G.t;
  t.hitBy.set(src, G.t);
  (t.dmgBy || (t.dmgBy = new Map())).set(src, (t.dmgBy.get(src) || 0) + dmg);
  t.dmgIn.push([G.t, dmg]);
  if (t.dmgIn.length > 12) t.dmgIn.shift();
  credit(src, 'dmg', dmg);
  if (!src.floor) credit(t, 'taken', dmg);
  num(W, t, dmg, false);
  if (t.hp <= 0) kill(W, t, src);
}

// 피격 연출 (타격감 점검 2026-11-28): a fighter struck showed nothing but its bar (its flash was set and never drawn).
// Now a blink (a foe's white, ours red: drawFighter / drawUnit) no more than three times a second, a jolt of a few pixels
// away from the blow, and on the hero's screen 연's blow sound, soft (audio 'war_hit': no more than five a second, quieter
// as it repeats — audio.js).

function struck(G, W, t, src) {
  if (G.t - (t.flashAt ?? -9) < 0.34) return;
  t.flashAt = G.t;
  t.flash = 0.12;
  t.kickAt = G.t;
  const dx = src && src.x !== undefined ? t.x - src.x : 0, dy = src && src.y !== undefined ? t.y - src.y : 0, d = hypot(dx, dy);
  t.kdx = d ? dx / d : 0;
  t.kdy = d ? dy / d : 0;
  const p = G.player;
  if (Math.abs(t.x - p.x) < A.VW() / 2 && Math.abs(t.y - p.y) < A.VH() / 2) A.audio().play('war_hit');
}
/** The jolt of a struck body (pixels, x and y), easing back over a tenth of a second. */
// (written on the body, b.kx and b.ky: a new [x, y] a fighter a frame was garbage for nothing)
function kick(b) {
  const kt = b.kickAt !== undefined ? A.G().t - b.kickAt : 9;
  if (kt >= 0.12) { b.kx = b.ky = 0; return; }
  const k = 3 * (1 - kt / 0.12);
  b.kx = (b.kdx || 0) * k;
  b.ky = (b.kdy || 0) * k * 0.6;
}
/** A frame's tint for a blink (kept with the frame entry). */
function flashPic(e, color) {
  const key = color === '#ffffff' ? 'wh' : 'rd';
  if (!e[key]) {
    const c = document.createElement('canvas');
    c.width = e.w;
    c.height = e.h;
    const g = c.getContext('2d');
    g.drawImage(e.pic, e.sx, e.sy, e.w, e.h, 0, 0, e.w, e.h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, e.w, e.h);
    e[key] = c;
  }
  return e[key];
}
function blitFlash(ctx, b, e, x, y, alpha) {
  if (!(b.flash > 0) || b.dead) return;
  ctx.globalAlpha = alpha * Math.min(1, b.flash / 0.12) * (A.settings().calmFx ? 0.25 : 0.45);
  const R = e.R || 1;
  ctx.drawImage(flashPic(e, b.team === 0 ? '#ff3a24' : '#ffffff'), x + e.ox / R, y + e.oy / R, e.w / R, e.h / R);
}

function num(W, t, n, healing) {
  const G = A.G(), p = G.player;
  // Numbers for the fight round the hero only: a whole battlefield of them hid it and cost frames.
  if (G.texts.length > roomFx(45) || !A.settings().numbers || Math.abs(t.x - p.x) > 200 || Math.abs(t.y - p.y) > 130) return;
  // (4차 분석 #6) 피해는 짧은 단위로, 같은 대상에 잇단 타격은 한 숫자로, 한꺼번에 8개까지 (game.js tidyHit)
  if (!healing && A.tidyNums()) { A.tidyHit(t, n, false, true, t.y - (t.m ? t.m.h * (t.scale || 1) : 46) - 6); return; }
  t.numN = G.t - (t.numT || -9) < 0.7 ? ((t.numN || 0) + 1) % 5 : 0;
  t.numT = G.t;
  const y = t.y - (t.m ? t.m.h * (t.scale || 1) : 46) - 6 - t.numN * 12;
  if (healing) G.texts.push({ x: t.x + rnd(-3, 3), y, text: '+' + A.shownNum(n), t: 0, heal: true, color: '#58e868' });
  else G.texts.push({ x: t.x + rnd(-3, 3), y, text: A.shownNum(n), t: 0, num: true, ally: true, color: '#d8d8d8' });
}

function healBody(W, src, m, n) {
  const G = A.G();
  if (!alive(m)) return;
  if (m.hero) {
    // A healer's mend is a share of the mended one's life (m.maxHp, the hero's own life for the
    // hero): in a war it is the hero's share as it is. (It was turned from the field's units as
    // well, so the hero got its share times its life over a fighter's — about half a mend.)
    const hn = W.raid ? n / W.refHp * G.player.maxHp : n;
    if (!W.raid) (W.hero.healBy || (W.hero.healBy = new Map())).set(src, G.t);
    const before = G.player.hp;
    A.heal(hn, false, true);
    const got = (G.player.hp - before) / G.player.maxHp * W.refHp;
    if (!src.hero) supCount(W, 'heal', (G.player.hp - before) / G.player.maxHp);
    credit(src, 'heal', got);
    if (W.diag && !src.hero && m.team === 0 && !W.raid) W.diag.heal.hero += got / W.refHp;
    return;
  }
  // (The raider marked for the hero healer's 집중 치유 is mended by the others at a quarter.)
  if (m.mark && !src.hero) n *= 0.25;
  if (!W.raid) (m.healBy || (m.healBy = new Map())).set(src, G.t);
  n = Math.min(n, m.maxHp - m.hp);
  if (n <= 0) return;
  if (W.diag && !src.hero && m.team === 0 && !W.raid) W.diag.heal[m.role === 'tank' && !m.cmdr ? 'tank' : 'other'] += n / W.refHp;
  m.hp += n;
  credit(src, 'heal', n);
  num(W, m, n, true);
}

/** Test counters (__warState().sup): what the allies cast on the hero — heals (and how much of
 * its life), buffs, revives. */
function supOf(W) { return W.sup || (W.sup = { heal: 0, healAmt: 0, buff: 0, revive: 0, names: {} }); }
function supCount(W, kind, n = 0) {
  const s = supOf(W);
  s[kind]++;
  if (kind === 'heal') s.healAmt += n;
}
function credit(b, what, n) {
  if (!b || !b.stats || !(n > 0)) return;
  if (b.hero) {
    // In a war the hero's objectives (crates, circles, the cart) count as they come.
    // (warrank: its kills too, in a war and a 「쟁」 — a sweep's last hits; a raid's board does not count them.)
    if (A.G().war.raid ? CAPPED.has(what) && what !== 'kills' : CAPPED.has(what) && what !== 'obj') n = heroCap(what, n);
    if (afk()) n *= AFK_K;
  }
  b.stats[what] += n;
}
/** 대항전·「쟁」 (warrank): a blow on the hero as the share of its life it takes — as on an AI of its strength (its life
 *  W.refHp × its class's × W.heroPw), WAR_FAIR.hpK over it, and what hurtPlayer cuts off it
 *  again kept to WAR_FAIR.cut (heroCutTrack). It was dmg / refHp × 0.85 × √방어 × heroHurtK × heroGearK,
 *  the same share for a hero of 1.5만 and one of 3만 within a fifth: a 3.2만 hero beat a 7.6만 AI one to one 5 in 8. */
// ---- 고수 견제 (2026-12-08, 사용자 "7만 이상이면 긴장감이 하나도 없어, AI 공격은 아프지도 않고 상태이상도 잘 모르겠어"):
// a 13만 hero among guilds of about 8.5만 took 0.6 of an even fight's blows (its life as an AI of pw 1.3, lifeK, the foes at
// 0.5~1.1) and stood at 76% after two minutes of fighting. Over the field (its 전투력 / the guilds' middle, W.fieldCp) the
// other guilds go for it as a server's 랭커 is gone for: their blows on it ×gap^TOP.exp (at most TOP.max), their holds on it
// come back sooner (holdImm ÷ that, never under TOP.immMin s). At or under the field: as before.
const TOP = { exp: 0.8, max: 1.6, immMin: 2.2 };
function topK(W) {
  if (W.raid || W.muhan || !(W.fieldCp > 0) || !(W.heroCp > W.fieldCp)) return 1;
  return Math.min(TOP.max, Math.pow(W.heroCp / W.fieldCp, TOP.exp));
}
function heroWarShare(W, dmg) {
  const G = A.G();
  // (쉼 없는 싸움: its life as an AI's of its strength, lifeK)
  return dmg / (W.refHp * fighterHpK('dps', G.cls) * lifeK(Math.max(0.3, W.heroPw || 1))) * WAR_FAIR.hpK;
}
/**
 * What game.js hurtPlayer lets through of the share heroWarShare asks (its 방어 — gear, in its 전투력 already —, the
 * blink after a blow, its 보호막·결계·최종 방패·9차 기운), followed over the last blows (about ten seconds of them): past
 * WAR_FAIR.cut of them cut away on average, the share is raised to make it up (W.cutK, ×1 … ×CUT_MAX). Measured: a 3.2만
 * 전사 took 27% of what was asked of it (its 방어 3, the blink, its 보호막) and beat a 7.6만 AI one to one.
 */
// (2026-12-12 사용자 "8만 도적으로 쟁·무한장, 아예 죽질 않네" + "방어력 몰빵 장비면 그럴 수 있지, 장비 특성도 고려"): measured, an 8만 도적 kit
// took 3~5% of what was asked (its 방어 46 → ×0.3, 성향·9차 기운·최종 방패·보호막 on top: ×0.13 a blow), and the make-up was held to ×2.5
// (무한장 ×1.5): it stood two minutes under a fighter's whole kit. Now the make-up reaches CUT_MAX and the cut it may keep is
// WAR_FAIR.cut and its gear's own lean (방어 성향 STYLE_CUT.tank a point, 회피 STYLE_CUT.dodge, at most STYLE_CUT.max): a 방어 build
// stands longer than an even one, as it should, and none stands for ever. Blows its untouchable moments let by (a blink, a dash's 무적)
// are its own play and count neither way (the make-up was raised by them before, then fell on the next blow at ×5: why CUT_MAX was cut).
const CUT_MAX = 14, STYLE_CUT = { tank: 0.04, dodge: 0.03, max: 0.1 }; // (전쟁 점검 2026-12-14: 8 → 14, 방어 몰빵이 상한을 넘어 0.67배만 받던 것)
function heroCutTrack(W, asked, took) {
  const q = W.cut || (W.cut = { asked: 0, took: 0 }), p = A.G().player;
  q.asked = q.asked * 0.9 + asked;
  q.took = q.took * 0.9 + Math.min(took / Math.max(1e-6, W.cutK || 1), asked); // (in the asked blow's measure)
  if (q.asked < 0.05 * p.maxHp) return;
  const r = q.took / q.asked, st = p.style || {};
  // (전쟁 점검 2026-12-14: 사용자 세이브 도적이 쟁·백호전에서 요구 피해의 11~13%만 받았다 — 기본 0.45에 성향 0.15까지 지켜 AI가 받는 피해의 40%.
  //  들판에서는 cutField 0.25, 성향은 STYLE_CUT.max까지. 대회 1:1(W.duel)은 맞춰 둔 그대로 0.45)
  // (장안성: 영웅이 지키는 방어 몫을 0.2까지. 옥좌 위에서 다른 문파 모두의 집중을 맞고도 서 있던 것)
  const base = W.duel ? WAR_FAIR.cut : W.grand ? JANGAN.heroCut : WAR_FAIR.cutField;
  const keep = base + Math.min(STYLE_CUT.max, (st.tank || 0) * STYLE_CUT.tank + (st.dodge || 0) * STYLE_CUT.dodge);
  // (2026-12-13: both an even and a 방어 kit hit CUT_MAX and died alike at ~40 s in 무한장; the ceiling now shrinks with the
  //  build's lean too, so a 방어 kit keeps its edge: 방어 5 → ×5.1)
  W.cutK = clamp((1 - keep) / Math.max(0.02, r), 1, CUT_MAX * (1 - keep) / (1 - base));
}
// (장비의 몫 heroGearK (rel^-0.6) and heroHurtK (+0.35 over the guild's middle), 2026-11-28, gave way to heroWarShare:
//  the hero's life as an AI's of its 전투력, warrank 2026-11-29.)
// ---------------------------------------------------------------- 기여 공정성 (warrank 2026-11-29)
// "스펙이 중간인데 대규모 쟁에서 늘 1~2등" — measured ($S/warrank/RESULTS.md): a 3.4만 hero 2nd of 10 in 난투 and 1~3rd of
// 35 in 청룡전, over the 절정 of its guild; a 3.2만 hero beat a 7.6만 초절정 AI one to one 5 times in 8 (two 3.2만 AI beat it
// 0 in 8). Three things the hero alone had:
//  - its credit kept to CAP_OVER 1.3 × what a fighter of its 전투력 earns, plus a log share past it (its spells always fill
//    the cap: about 1.5× an AI of its 전투력 on the board), and its kills not kept at all (a sweep's last hits);
//  - its life: a blow on it was a share of its own life (0.85 / refHp), its 방어 (gear: already in its 전투력) cutting it again,
//    with its own mending, shields and 격 on top — a hero of any 전투력 stood like an AI of twice its own;
//  - its holds (기절·마비·빙결) on a fighter with no limit: a fighter it struck stood held a third to a half of a fight.
// WAR_FAIR: the hero's credit as a fighter of its 전투력 (over: × what the AI of about its strength earn — near: how near, in
// log pw —, share: the log share past it), its life as one's (hpK: its share of a blow against the life of an AI of its
// strength; cut: what its own 방어·blink·보호막 may cut off that on average, heroCutTrack; heal: its mending, every 전투력 alike),
// the holds on any war fighter (holdMax s at once, then holdImm s none takes), the levels gained in the war (lvlK each, at
// most lvlMax in all: it was 0.03 each without end), the crowd's pull on a strong hero (mark × heroMark's), the first blows
// after a lull (burst: s of the cap at once, War.scale), the blows while several strike it (crowd) or one alone (duel),
// the credit's strength curve (gamma: the strong earn more than their pw says) — tuned in 1:N bouts (window.__warArena)
// and 34~40 wars a build ($S/warrank). (2차, 2026-11-29 "1 2는 진행하고 3번은 좀 조정 항상 이길필요는 없음": a 3.4만 hero
//  won every 1:1 of its 전투력 and fell about twice an AI's count in a 청룡전 — hpK 1.25 → 1.45, cut 0.3 → 0.45 (CUT_MAX
//  5 → 2.5: the blink after a blow cuts most of a crowd's, made up ×5 it felled at a stroke), heal 0.8 → 0.45, holds 1.2 s /
//  3.5 s → 0.8 / 4, mark 0.5 → 0.2, burst 3 → 1.5, crowd 0.6, duel 2.1, gamma 1.3.)
// (전쟁 점검 2026-12-14, 사용자 "8만대인데 전장을 휩쓸고 다니고 죽지도 않음": 사용자 세이브(도적 8.6만)로 쟁 3분 반·백호전 4분, 평균 8~15명
//  최대 34명에게 둘러싸여도 체력이 70% 밑으로 안 떨어졌다. 다굴 감쇠 crowd 0.6이 열 명에게 맞아도 한 명의 세 배로 묶었고, mark 0.2로 적은
//  영웅을 다른 문파원보다 덜 노렸다. 이제 crowd 0.35(셋까지, 직업 11개 전수 측정 뒤 0.2에서 되돌림), mark 0.6, 들판 1:1은 1.3 (대회 1:1의 duelT 2.1은 그대로))
const WAR_FAIR = { over: 1.0, near: 0.25, share: 0.12, hpK: 1.45, cut: 0.45, cutField: 0.35, heal: 0.45, holdMax: 0.8, holdImm: 4, lvlK: 0.02, lvlMax: 0.12, mark: 0.6, burst: 1.5, crowd: 0.35, crowdN: 3, crowdTot: 5, duel: 1.3, duelT: 2.1, gamma: 1.3 };
/** A hold (기절·마비·빙결) newly put on a war fighter this frame (its stun risen — the hero's spells, game.js, set it
 *  in many places; the fighters' own here): WAR_FAIR.holdMax seconds at most, then WAR_FAIR.holdImm seconds in which a
 *  new one does not take. (대항전·「쟁」; the commanders and the guards apart.) */
function holdCheck(W, b) {
  const G = A.G(), was = b.stunPrev || 0;
  if (W.raid || b.cmdr || b.troop || !(b.stun > was + 0.05)) return;
  if (b.holdEnd > G.t) { b.stun = Math.min(b.stun, b.holdEnd - G.t); return; }
  if (G.t < (b.holdImm || 0)) { b.stun = was; return; }
  b.stun = Math.min(b.stun, WAR_FAIR.holdMax);
  b.holdEnd = G.t + b.stun;
  b.holdImm = b.holdEnd + WAR_FAIR.holdImm;
}
const CAPPED = new Set(['dmg', 'boss', 'heal', 'taken', 'obj', 'assists', 'kills']);
const CAP_WIN = 15;
// (레이드: over 1.3 · share 0.25 by its role's mean, 엔드게임 2차 → 2026-12-05 as the wars' WAR_FAIR: by the raiders of about its 전투력)
// (공격수: over 0.85, share 0.03, from 6 s — a raid's sweeps on twenty 권속 ran its raw blows 10~30 times its cap, and at 0.12 the
// log share kept 1.3~1.4 times a 공격수's credit, the first 20 s uncounted a quarter more: a 5.4만 hero, 13th of the raid by
// 전투력, 2nd~5th. The tank and the healer as the wars' kernel at 0.9 — at the 공격수's they fell under their 전투력's place.)
const RAID_CAP = { over: 0.9, share: 0.12, eff: 0.5, from: 20, legacy: false };
const RAID_CAP_DPS = { ...RAID_CAP, over: 0.85, share: 0.03, from: 6 };
// 치유사 (2026-12-05, 사용자 "힐러 기여도 상한 보정"): at 0.9 the healer came out 2 to 5 places under its 전투력 rank
const RAID_CAP_HEAL = { ...RAID_CAP, over: 1.0, share: 0.15 };
const RAID_CAP_OLD = { over: 1.3, share: 0.25 };
/**
 * The hero's contribution, kept within reach of the AI's: in each kind (blows, the boss's share,
 * healing, blows taken, objectives, a war's kills) past what an AI fighter of its role and its
 * 전투력 does a second — measured in this very war or raid; RAID_CAP · WAR_FAIR — a log share counts. A hero's spells
 * fire all the time and reach far (its 기원 mends everyone near, its sweeps touch every foe), so
 * without this a hero topped every board whatever its player did; with it the player's own part
 * (staying in the fight and alive, the red floor stepped off, the blasts cut, the role's work)
 * decides between S and B, and the AI's best are real rivals.
 */
function heroCap(what, n) {
  const G = A.G(), W = G.war;
  // (레이드 2026-12-05: from its 6th second — the first 20 s went uncounted, and a raid's opening sweeps over the 권속 were a
  // quarter of a 공격수 hero's whole board)
  const RC = W.role === 'dps' ? RAID_CAP_DPS : W.role === 'healer' ? RAID_CAP_HEAL : RAID_CAP;
  if (W.t < (W.raid && !(RAID_CAP.legacy || window.__raidCapLegacy) ? RC.from : 20)) return n;
  // The AI's rates, by role and overall, refreshed every two seconds.
  if (!W.rates || G.t - W.rates.at > 2) {
    const r = { at: G.t, role: {}, all: {} };
    const peers = W.bodies.filter(b => !b.troop && !b.cmdr && !b.hero);
    const mine = peers.filter(b => b.role === W.role);
    const ours = peers.filter(b => b.team === 0), oursRole = ours.filter(b => b.role === W.role);
    // The hero against its peers by the same rule of 전투력 (W.heroPw against their pw): its credit kept to what a
    // fighter of its 전투력 earns (RAID_CAP · WAR_FAIR over). (Without, any hero showed 1.6 times its role's middle — a
    // hero of 5천 second of thirty-five on a raid's boss, over the 절정 in the 최종 무기.)
    const pwOf = l => l.reduce((a, b) => a + (b.pw || 1), 0) / Math.max(1, l.length);
    // (warrank, 대항전·「쟁」: what the fighters of about the hero's own strength earn — each by how near its pw is to the
    // hero's (a bell of WAR_FAIR.near in log pw; twice as wide when few are near) — both sides', all their time: what an AI
    // of its 전투력 earns. By the role's mean times the pw over its guild's, the hero filled every kind at once at the
    // crowd's mean — over the middle of its guild whatever its 전투력 — and, the strong earning more than their pw says
    // (they live and finish), a strong hero under its peers. A raid as it was: its role's mean, by the pw against its own guild's.)
    // (레이드도 2026-12-05, 사용자 "기여도가 항상 1위": its role's mean × the hero's pw over its guild's let a 7.6만 hero top a raid of
    // 9.9만 초절정 every time — the raid now as the wars: what the raiders of about the hero's own 전투력 earn, raidCapPeers)
    if (W.raid && (RAID_CAP.legacy || window.__raidCapLegacy)) { // (test: window.__raidCapLegacy, the board before)
      r.rel = clamp((W.heroPw || 1) / Math.max(0.1, pwOf(oursRole.length ? oursRole : ours)), 0.25, 3);
      for (const k of CAPPED) {
        r.role[k] = mine.reduce((a, b) => a + b.stats[k], 0) / Math.max(1, mine.length) / W.t;
        r.all[k] = peers.reduce((a, b) => a + b.stats[k], 0) / Math.max(1, peers.length) / W.t;
      }
    } else {
      r.rel = 1;
      const hp = Math.max(0.2, (W.heroPw || 1) * (W.raid ? W.raidCrowdK || 1 : 1)); // (a raid: the hero at its pw on the raiders' measure, raidCrowdK)
      // (each fighter's earning brought to the hero's strength by (hero pw / its pw)^WAR_FAIR.gamma before it is weighed:
      // with none near a strong hero the bell widened onto the crowd's middle, and a 12만 hero — the strongest of its
      // guild — was kept to a 3만's kills, 4th~5th of 35 behind the 절정 it outstripped.)
      const near = (l, k) => {
        for (const sg of [WAR_FAIR.near, WAR_FAIR.near * 2, 9]) {
          let sw = 0, sv = 0;
          for (const b of l) { const pw = Math.max(0.2, b.pw || 1), z = Math.log(pw / hp) / sg, w = Math.exp(-0.5 * z * z); sw += w; sv += w * b.stats[k] * Math.pow(hp / pw, WAR_FAIR.gamma); }
          if (sw >= 2.5 || sg === 9) return sw > 0 ? sv / sw : 0;
        }
        return 0;
      };
      for (const k of CAPPED) {
        r.role[k] = near(mine.length >= 3 ? mine : peers, k) / W.t;
        r.all[k] = near(peers, k) / W.t;
      }
    }
    W.rates = r;
  }
  const win = (W.capWin = W.capWin || {})[what] = W.capWin[what] || { q: [], sum: 0 };
  win.q.push([G.t, n]);
  win.sum += n;
  while (win.q.length && G.t - win.q[0][0] > CAP_WIN) win.sum -= win.q.shift()[1];
  // Over the whole window, so a single big blow is not taken for a rate.
  const span = CAP_WIN;
  // (레이드: the blows' credit by the hero's 직업 효율 too, raidEff — the cap on its blows moved by it, its credit did not:
  // the results showed the same contribution whatever the class, gear or play.)
  // (2026-12-05: by the raiders of its 전투력 now, half of it — whole, with the hero's 생존 over theirs, a 7.2만 공격수 still
  // topped the raid at 1.35 times the 공격수 of its own 전투력)
  const effK = W.raid && (what === 'dmg' || what === 'boss') ? 1 + ((W.capEff || 1) - 1) * (RAID_CAP.legacy || window.__raidCapLegacy ? 1 : RAID_CAP.eff) : 1;
  const C = W.raid ? (RAID_CAP.legacy || window.__raidCapLegacy ? RAID_CAP_OLD : RC) : WAR_FAIR;
  const target = C.over * (W.rates.rel || 1) * Math.max(W.rates.role[what], 0.3 * W.rates.all[what]) * effK;
  const rate = win.sum / span;
  if (!(target > 0) || rate <= target) return n;
  // Past it, a little more for much more: at ten times the AI's rate, about 1.6 times its credit.
  const k = target / rate;
  return n * k * (1 + C.share * Math.log(1 / k));
}
/**
 * 자리비움: a hero whose player has not moved it for twenty seconds is away, as a battleground
 * marks it; while away its contribution counts at a fifth (its spells fire by themselves, so an
 * idle hero next to the fight would otherwise earn as if it played). Holding a 거점's circle or
 * walking by the cart is not being away. Shown on the screen.
 */
const AFK_AFTER = 20, AFK_K = 0.2;
function afk() {
  // (once a frame: it was asked for every blow of the hero's, and ran down the 거점 and 봉인석 each time)
  const G = A.G(), W = G.war;
  if (W.afkAt !== G.t) { W.afkAt = G.t; W.afkNow = afkNow(G, W); }
  return W.afkNow;
}
function afkNow(G, W) {
  if (G.dead || W.t <= AFK_AFTER || G.t - (W.movedT || 0) <= AFK_AFTER) return false;
  if (W.flags && W.flags.some(f => heroIn(W, f.x, f.y, 2.2))) return false;
  if (W.seals && W.seals.some(f => heroIn(W, f.x, f.y, 2.2))) return false;
  if (W.cart && heroIn(W, W.cart.tx, W.cart.ty, CART.ring)) return false;
  if (W.grand && (W.relic.by === W.hero || heroIn(W, W.altar[0], W.altar[1], GRAND.altarR))) return false;
  return true;
}

/** The hero's own blow on a fighter (hurtEnemy has dealt it): counted, and turns the struck. */
function heroHit(e, dmg) {
  const G = A.G(), W = G.war;
  if (!W || (campSafe(W) && e.team === 0)) return;
  e.hitBy && e.hitBy.set(W.hero, G.t);
  if (e.hitBy) (e.dmgBy || (e.dmgBy = new Map())).set(W.hero, (e.dmgBy.get(W.hero) || 0) + dmg);
  e.lastHitBy = W.hero;
  e.lastHitT = G.t;
  if (e.dmgIn) { e.dmgIn.push([G.t, dmg]); if (e.dmgIn.length > 12) e.dmgIn.shift(); }
  credit(W.hero, 'dmg', dmg);
  credit(e, 'taken', dmg);
  if (e.gate) {
    credit(W.hero, 'obj', dmg / W.refHp * 6);
    if (e.hp <= 0) gateBreak(W, W.hero, e);
  }
  // The struck turns on the hero now and then (tanks keep their own fight): when it has no one in
  // reach, or once in a while (a hero's spells strike many times a second; one in seven of its
  // hits used to turn every foe they touched).
  if (!e.cmdr && !e.gate && e.role !== 'tank' && e.target !== W.hero && G.t >= (e.retargetT || 0) && (!alive(e.target) || Math.random() < 0.03)) {
    e.target = W.hero;
    e.tWhy = 'struck';
    e.retargetT = G.t + rnd(2, 3);
  }
  if (e.cls && !e.cmdr && !e.gate && !e.troop && G.t >= (e.pkReactT || 0)) pkReact(W, e);
}

function kill(W, f, killer) {
  const G = A.G();
  if (f.dead || f.gate) { if (f.gate && f.hp <= 0) gateBreak(W, killer, f); return; }
  f.dead = true;
  f.hp = 0;
  f.down = true;
  f.stats.deaths++;
  A.leave(f);
  const list = listOf(f.team);
  const at = list.indexOf(f);
  if (at >= 0) list.splice(at, 1);
  // A raider lies longer (a healer can raise it meanwhile) and longer still once the boss rages.
  // (쉼 없는 싸움 2026-12-05: 대항전·「쟁」 every fighter back in RISE.sec — riseOf; the 진영대장 and the guards as before)
  // (PK 손맛: 「쟁」 first — jaengRise was never reached, the 대항전's branch took every 「쟁」 fighter before it)
  if (W.grand) { const by0 = killer && killer.team !== f.team ? killer : f.lastHitBy; grandFall(W, f, by0); f.diedAt = [f.tx, f.ty]; }
  const respawnK = W.grand ? grandRise(W, f) : W.jaeng && !f.cmdr && !f.troop ? jaengRise(W, f) : !W.raid && !f.cmdr && !f.troop ? riseOf(W, f) : W.raid ? 14 + Math.min(8, W.t / 40) + (G.enraged ? 12 : 0)
    : (f.cmdr ? 40 : f.troop ? 25 : 7 + Math.min(6, W.t / 60)) + (W.slowRise === f.team ? (W.mode === 'siege' ? 15 : 5) : 0) /* (현무전 돌파: 문이 뚫린 수성 측은 15초 늦게) */
      // 대장전 is scored in kills: a guild well ahead rises a little slower, one well behind a little
      // sooner (a lead fed itself — fewer foes up, more kills — to 180 : 90 either way).
      + (W.mode === 'commander' && !f.cmdr && !f.troop ? clamp((W.score[f.team] - W.score[1 - f.team]) / 12, -3, 3) + cmdBreach(W, f.team) : 0);
  f.respawnAt = W.mode === 'commander' && f.cmdr ? 0 : G.t + (!W.raid && !f.cmdr && !f.troop ? Math.max(RISE_MIN, respawnK - gk(W, 'rise', f.team)) /* (회생술: never reached the fighters before) */ : Math.max(3, respawnK - (!W.raid && !f.cmdr ? gk(W, 'rise', f.team) : 0)));
  f.dest = null;
  f.target = null;
  W.ghosts.push({ b: f, tx: f.tx, ty: f.ty, x: f.x, y: f.y, t: G.t, until: f.respawnAt || G.t + 3 });
  if (f.carry) dropCrate(W, f);
  if (f.relic) relicDrop(W, f, killer && killer.team !== f.team ? killer : f.lastHitBy);
  if (f.hide) endHide(W, f, 'died');
  // The killer and those who struck it within six seconds (for a tenth of its life at least, so
  // a sweep that grazed it does not count): kills and assists.
  let by = killer && killer.team !== f.team ? killer : f.lastHitBy;
  if (by && by.beast) by = null; // (영수에게 쓰러진 것: 누구의 처치도 아니다)
  const kv = killValue(W, f, by);
  if (by && by.stats) { credit(by, 'kills', kv); W.teams[by.team].kills++; }
  // (PK 손맛: 연속 처치, 현상금, 복수, 원수, 결투, 최후의 1분 — the score's share of this fall)
  const pkK = pkFall(W, f, by);
  if (W.diag && by) { const k = by.style === 'hunter' ? 'hunterKills' : by.style === 'diver' && f.role === 'healer' ? 'diverKills' : null; if (k) W.diag[k] = (W.diag[k] || 0) + 1; if (f.duel && f.duel.with === by && f.duel.until > G.t) W.diag.duelKills = (W.diag.duelKills || 0) + 1; }
  const dealt = f.dmgBy || new Map();
  for (const [who, t] of f.hitBy) if (who !== by && who.team !== f.team && G.t - t < 6 && (dealt.get(who) || 0) >= f.maxHp * 0.1) credit(who, 'assists', 1);
  if (!W.raid) helpAssists(W, f, by, dealt);
  if (window.__warLog) warLog(W, f, by);
  if (W.jaeng) { jaengPk(W, f, by, kv * pkK); if (G.aggro === f) G.aggro = raidAggro(); }
  if (!W.raid) roleFall(W, f, by);
  partFall(W, f, by);
  if (W.muhan) f.mhHitBy = [...f.hitBy.keys()]; // (무한장 막타: who struck it, kept past the clear for game.js muhanKo, muhanreward.js)
  const heroTook = f.hitBy.has(W.hero); // (the hero's assist, below: read before the clear — it was read after, and never held)
  f.hitBy.clear();
  dealt.clear();
  if (W.raid) raidDown(W, f, by);
  if (W.muhan) muhanFall(W, f, by);
  banterKill(W, f, by); // (판 채팅: the killer's taunt, the fallen's answer, an ace looked up to)
  // (playStyle: the fallen may come back for its killer; the killer now and then shows off)
  // (PK 손맛: one the hero felled always comes back for it, and says so; a 원수 hunts the hero all fight)
  f.revenge = !W.raid && !W.muhan && by && (by.cls || by.hero) && !f.troop && !f.cmdr && (by.hero || Math.random() < PLAY_STYLE.revengeP) ? by : null;
  f.revengeR = f.revenge && f.revenge.hero ? PK.revengeR : 0;
  if (f.nemesis) { f.revenge = W.hero; f.revengeR = PK.nemesisR; }
  if (by && by.cls && !by.hero && !by.troop && !by.cmdr && Math.random() < PLAY_STYLE.killEmo) emo(by, pick(['hehe', 'gains', 'godgame']));
  if (by && by.hero) { peopleEvent(W, 'heroKilled', f); peopleHeroKill(W); }
  if (f.play === 'suicide' && f.team === 0 && Math.random() < 0.6) A.later(rnd(0.8, 1.6), () => { if (!W.over) { f.talked = -99; chat(W, f, 'p' + f.id, '@war.died', { every: 10, must: true, emo: 'gone' }); } });
  if (f.cmdr) credit(by, 'obj', 60);
  else if (f.carry) credit(by, 'obj', 10);
  // The hero gains as from a kill.
  const heroIn = by === W.hero || (f.lastHitBy === W.hero);
  if (!W.muhan && (heroIn || (W.hero.stats && heroTook))) A.gainXp(Math.max(3, A.xpFor(G.player.lvl) / (W.role === 'dps' ? 6 : 9)));
  if (onScreen(f) && A.M().fx.h_kill && A.fxBudget('kill', 6)) A.fxOn('h_kill', f, { scale: f.cmdr ? 1.2 : 0.7 });
  if (!f.troop) W.feed.push({ t: G.t, a: by ? sideTagged(W, by.team, by.name || (by.m && by.m.name) || '몬스터') : '?', at: by && by.team !== undefined ? by.team : W.teamIds ? -1 : 1 - f.team, b: sideTagged(W, f.team, f.name), bt: f.team, big: !!f.cmdr, me: by === W.hero ? 1 : 0 });
  if (W.mode === 'commander' && !f.troop && by) W.score[by.team] += f.cmdr ? 0 : ((W.rule && W.rule.killPts) || 1) * kv * pkK * RISE.killPts;
  // 혈풍 (주간 규칙): the one who felled it gets back a part of its life.
  if (W.rule && W.rule.killHeal && by && !W.raid) {
    if (by === W.hero) { if (!G.dead) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * W.rule.killHeal * War.heroHealK()); }
    else if (by.war && !by.dead && !by.gate) by.hp = Math.min(by.maxHp, by.hp + by.maxHp * W.rule.killHeal);
  }
  // A streak of the hero's (three within six seconds) is one of the war's moments.
  if (by === W.hero && W.moments) {
    const ks = W.heroKs = (W.heroKs || []).filter(t => G.t - t < 6);
    ks.push(G.t);
    if (ks.length === 3) moment(W, `내 연속 처치 ×3`, 0, { hero: true, kind: 'streak' });
  }
  // 연살 (연출 점검 2026-12-14): 4초 안에 둘 이상을 쓰러뜨리면 화면 가운데 크게. 쌍살, 삼연살, 사연살, 그 위는 일기당천
  if (by === W.hero && !W.raid) {
    W.heroKo = (W.heroKo || 0) + 1;
    const mk = W.heroMk = (W.heroMk || []).filter(t => G.t - t < 4);
    mk.push(G.t);
    const n = mk.length;
    // (연출 점검 2차 2026-12-14: 한 판에 큰 알림 60번, 그중 쌍살이 절반이라 값이 떨어졌다. 큰 알림은 삼연살부터, 같은 이름은 8초에 한 번.
    //  쌍살은 처치 목소리만. 처치 하나는 승리 징글(win) 대신 치명타 소리: 진짜 승리에만 승리 소리가 나게)
    const mkName = n >= 5 ? '일기당천!' : ['', '', '쌍살!', '삼연살!', '사연살!'][n], hk = W.mkHeraldT || (W.mkHeraldT = {});
    if (n >= 3 && G.t - (hk[mkName] ?? -99) >= 8) { hk[mkName] = G.t; A.herald(mkName, `${n}명을 4초 만에`, 'gold', { pri: n, vox: n, shake: 0.1 + 0.05 * Math.min(4, n), ms: 1600 }); }
    else if (n >= 2 && A.audio) A.audio().play('combo', null, Math.min(8, n));
    else if (A.audio && G.t - (W.koSnd || -9) > 0.4) { W.koSnd = G.t; A.audio().play('crit'); }
    if (A.hitStop) A.hitStop(n >= 2 ? 0.08 : 0.05, 'warKill');
  }
  if (f.cmdr) {
    A.say(`${f.name}${f.team === 0 ? '이 쓰러졌습니다!' : '을 쓰러뜨렸습니다!'}`, f.team === 0 ? 'warn' : 'sys');
    A.banner(`${f.name} 격파!`);
    if (!W.raid && W.moments) moment(W, `${f.name} 격파`, 1 - f.team, { hero: by === W.hero, big: true, kind: 'cmdr' });
    if (W.mode === 'capture') W.score[1 - f.team] += 40;
    if (W.mode === 'escort' && W.cart && f.team !== W.attacker) W.cart.boost = G.t + 15;
  } else if (by && by.team === 0 && by.stats && by !== W.hero && Math.random() < 0.12) talk(W, by, '@war.kill', { foe: f.name });
  else if (f.team === 0 && f.squad && f.squad.leader === f && Math.random() < 0.5 && (f.squad === W.hero.squad || d2(f, W.hero) < 14) && G.t - (W.chatT || -99) >= 3) { W.chatT = G.t; A.say(`${f.name}(${W.raid ? '파티장' : '분대장'}) 쓰러짐! 다시 모여요!`, 'warn'); }
  else if (f.team === 0 && !f.hero && !f.troop && !W.raid && Math.random() < 0.3 && d2(f, W.hero) < 12) {
    // 대사 은행: one standing near says a word for the one who fell
    const mate = W.alive[0].find(b => b !== f && !b.dead && !b.hero && b.cls && d2(b, f) < 6);
    if (mate) chat(W, mate, 'allyDown', '@war.allyDown', { every: 14, p: 0.8, ctx: { name: f.name } });
  }
}

/** Test (balance runs): each fall — who, its 전투력, how long it stood, who felled it and how many foes struck it in six seconds. */
function warLog(W, f, by) {
  const G = A.G(), foes = new Set();
  for (const [who, t] of f.hitBy) if (who && who.team !== f.team && G.t - t < 6) foes.add(who);
  const cpOfB = b => b ? (b.hero ? W.heroCp : b.cp || 0) : 0;
  window.__warLog.push({ t: +W.t.toFixed(1), team: f.team, hero: !!f.hero, cp: cpOfB(f), life: +(W.t - (f.upT || 0)).toFixed(1), by: by ? (by.war || by.hero ? cpOfB(by) : -1) : 0, byHero: !!(by && by.hero), n: foes.size });
}
/**
 * A fallen fighter up again (respawn at its camp, revive where it lay): the same clean slate both ways — its statuses,
 * its taunt and its retreat gone. (revive kept the statuses, the taunt and a 'retreat' it fell in: a raised fighter
 * walked back to its camp at full stride and stood taunted by one long gone.) hpK: its life's share; guard: its
 * untouchable moment (대항전·「쟁」).
 */
function raiseBody(W, b, at, hpK, guard) {
  b.dead = false;
  b.down = false;
  b.respawnAt = 0;
  b.hp = b.maxHp * hpK;
  b.stun = b.slow = b.curse = 0;
  b.st = null;
  b.state = 'go';
  b.taunt = null;
  b.upT = W.t;
  b.rootT = b.despairT = 0;
  if (!W.raid) b.spawnG = A.G().t + guard;
  placeBody(W, b, at);
  listOf(b.team).push(b);
}
function respawn(W, b) {
  raiseBody(W, b, W.grand ? grandRiseAt(W, b, b.diedAt) : b.home || W.teams[b.team].spawn, 1, RISE.guard); // (쉼 없는 싸움: a moment untouchable at its camp)
  if (b.nemesis) { b.revenge = W.hero; b.revengeR = PK.nemesisR; b.revengeUntil = 1e9; }
  else if (b.revenge && alive(b.revenge) && !b.revenge.troop) { const foe = b.revenge; b.revengeUntil = W.t + PLAY_STYLE.revengeSec; A.later(rnd(0.5, 1.5), () => { if (!W.over && !b.dead) peopleRevenge(W, b, foe, !!foe.hero); }); }
  else b.revenge = null;
  if (onScreen(b) && A.M().fx.k_revive) A.addFx('k_revive', b.x, b.y + 2, { anchor: 'bottom', scale: 0.7 });
}

function revive(W, healer, g) {
  const G = A.G(), b = g.b;
  if (!b.dead) return;
  if (healer.cd) healer.cd.r = W.raid ? 18 : RISE.reviveCd;
  raiseBody(W, b, [g.tx, g.ty], W.raid ? 0.4 : 0.5, 1);
  W.ghosts = W.ghosts.filter(x => x !== g);
  // (쉼 없는 싸움: the same one raised again within half a minute counts half)
  credit(healer, 'revives', !W.raid && G.t - (b.raisedT || -99) < 30 ? 0.5 : 1);
  b.raisedT = G.t;
  if (!W.raid) { W.rstat = W.rstat || { rev: 0, revJz: 0 }; W.rstat.rev++; if (b.jz) W.rstat.revJz++; }
  shout(W, healer, '부활');
  if (onScreen(b)) A.addFx(A.FX.revive, b.x, b.y + 2, { anchor: 'bottom' });
  if (healer.team === 0) chat(W, healer, 'revive', '@war.revive', { every: 10, p: 0.6 });
  thanks(W, b, healer);
}

// ---------------------------------------------------------------- the hero in the war

function heroDown() {
  const G = A.G(), W = G.war, p = G.player;
  if (G.dead) return;
  if (W.muhan) { banterHeroDown(W, W.hero.lastHitBy); return muhanDown(W); } // (무한장: back in the lobby, nothing lost; no 성황령 spent)
  // The class's own revive (and 성황령) first, as on any ground.
  if (G.extraLives > 0 || (G.cls.revive && !G.revived)) return false;
  G.dead = true;
  p.hp = 0;
  W.hero.stats.deaths++;
  const by = W.hero.lastHitBy && W.hero.lastHitBy.beast ? null : W.hero.lastHitBy;
  banterHeroDown(W, by); // (판 채팅)
  peopleEvent(W, 'killedHero', by);
  const kv = killValue(W, W.hero, by);
  const rise = W.raid ? 0 : heroRise(W); // (PK 손맛: read before pkFall ends the hero's streak)
  const pkK = W.raid ? 1 : pkFall(W, W.hero, by);
  if (by && by.team >= 1) { credit(by, 'kills', kv); W.teams[by.team].kills++; if (W.mode === 'commander') W.score[1] += kv * pkK * RISE.killPts; }
  for (const [who, t] of W.hero.hitBy) if (who !== by && G.t - t < 6) credit(who, 'assists', 1);
  if (window.__warLog) warLog(W, W.hero, by);
  if (W.jaeng) jaengPk(W, W.hero, by, kv * pkK);
  if (!W.raid) { helpAssists(W, W.hero, by, new Map()); roleFall(W, W.hero, by); }
  if (W.grand && W.hero.relic) relicDrop(W, W.hero, by);
  if (W.grand) { grandFall(W, W.hero, by); W.heroDiedAt = [p.tx, p.ty]; }
  W.hero.hitBy.clear();
  if ((W.raid || W.jaeng) && G.aggro === p) G.aggro = raidAggro();
  if (W.raid && W.role === 'tank') rageDelay(G); // (the hero main tank down: as a raider tank's fall)
  W.feed.push({ t: G.t, a: by ? sideTagged(W, by.team, by.name) : '?', at: by && by.team >= 1 ? by.team : 1, b: sideTagged(W, 0, W.hero.name), bt: 0, me: 2 });
  // 레이드: the hero gets up a few times only (raidRevives); then it lies till the raid is over
  // and the raiders fight on (the result, rewards and the way back to town as always).
  if (W.raid && W.revivesLeft !== undefined) {
    if (W.revivesLeft <= 0) {
      W.heroOut = true;
      W.heroBack = 0;
      W.ghosts.push({ b: W.hero, tx: p.tx, ty: p.ty, x: p.x, y: p.y, t: G.t, until: G.t + 1e6 });
      A.say('부활 횟수를 모두 썼습니다. 레이드가 끝날 때까지 다시 일어날 수 없습니다. 공대원들이 싸움을 이어갑니다.', 'warn');
      A.banner('부활 횟수 소진');
      A.audio().play('lose');
      return true;
    }
    W.revivesLeft--;
  }
  // (쉼 없는 싸움: 대항전·「쟁」 back in RISE.sec, as every fighter)
  // (PK 손맛: a little longer for a hero that keeps falling, gentler than the AI's — heroRise)
  W.heroBack = G.t + (W.raid ? 9 + Math.min(8, W.t / 45) : W.grand ? grandRise(W, W.hero) : W.L ? rise * (1 - perk('respawnCut')) : rise);
  W.heroDownT = G.t;
  W.ghosts.push({ b: W.hero, tx: p.tx, ty: p.ty, x: p.x, y: p.y, t: G.t, until: W.heroBack });
  // (연출 점검 2026-12-14: 쓰러져도 채팅 한 줄뿐이었다. 누가 쓰러뜨렸는지 크게, 화면은 잠깐 잿빛으로)
  if (!W.raid) {
    const bcp = by && (by.cp || 0) > 0 ? `, 전투력 ${(by.cp / 10000).toFixed(1)}만` : '';
    A.herald(by && by.name ? `${by.name}에게 쓰러짐` : '쓰러짐', `${by && by.team >= 1 ? gname(W, by.team) : ''}${bcp}${bcp || (by && by.team >= 1) ? ', ' : ''}${Math.ceil(W.heroBack - G.t)}초 뒤 부활`, 'red', { pri: 9, ms: 2600 });
  } else A.herald('쓰러짐', `${Math.ceil(W.heroBack - G.t)}초 뒤 부활${W.revivesLeft !== undefined ? `, 남은 부활 ${W.revivesLeft}회` : ''}`, 'red', { pri: 9, ms: 2600 });
  if (A.dimFall) A.dimFall(1300);
  A.say(`쓰러졌습니다. ${Math.ceil(W.heroBack - G.t)}초 뒤 진영에서 다시 일어납니다.${W.raid && W.revivesLeft !== undefined ? ` (남은 부활 ${W.revivesLeft}회)` : ''}`, 'warn');
  A.audio().play('lose');
  return true;
}
function heroUp(W) {
  const G = A.G(), p = G.player;
  G.dead = false;
  W.heroBack = 0;
  p.hp = p.maxHp;
  p.mp = Math.max(p.mp, p.maxMp * 0.5);
  G.buffs.guard = G.t + 3;
  const sp = W.grand ? grandRiseAt(W, W.hero, W.heroDiedAt) : W.teams[0].spawn;
  heroTo(sp[0], sp[1]);
  W.hero.upT = W.t;
  A.addFx(A.FX.revive, 0, 2, { follow: true, anchor: 'bottom' });
  A.audio().play('revive');
  A.say('진영에서 다시 일어났습니다.', 'sys');
}

// ------------------------------------------------ PK 손맛 (2026-12-11, 「쟁」·대항전·통합 대항전)
// 판을 봐도 사람과 붙는 맛이 없었다: 죽어도 3초면 그대로 돌아오고, 몇 명을 연달아 잡아도 결과 창의 한 줄뿐이고, 나를 잡은 사람도
// 내가 잡은 사람도 다음 순간 잊혔다. 그래서 (모두 이벤트에서만 돌고, 매 프레임 하는 일은 그리기와 4번/초의 확인뿐):
//  - 연속 처치: 3·5·8연속을 배너와 채팅으로 알리고, 5연속부터 현상금 (머리 위 표식, 다들 노림). 끊으면 점수 ×PK.shutK와 보상.
//    영웅이 연달아 잡으면 적이 더 몰린다 (W.pkHot: pickFoe·heroHunt).
//  - 복수: 영웅을 잡은 자는 다시 일어난 영웅의 복수 대상 (표식, 잡으면 보상). 영웅에게 잡힌 AI는 반드시 복수하러 온다.
//  - 원수: 사람 명부에서 영웅을 가장 많이 잡은 사람 (2번 이상)이 이 판 내내 영웅을 노린다. 잡으면 빚 청산.
//  - 결투: 적의 지존·원수가 가까이서 1:1을 청하면 「결투 받기」, 받으면 남들은 끼지 않는다.
//  - 죽음의 값: 1분 안에 쓰러진 만큼 조금씩 늦게 일어난다 (현상금이 걸린 채 쓰러지면 더). 영웅은 더 너그럽게.
//  - 최후의 1분: 처치 점수 두 배. 큰 순간은 그 자리에서 화면 아래 띠로 보인다.
//  - 정파와 사파: 문파마다 편이 있고 (game.js __heroSide), 현황과 처치 기록에 [정]·[사], 서로 욕한다 (banter.js).
const PK = {
  bounty: 5, shutK: 1.5, finalK: 2, finalAt: 60, revengeR: 14, nemesisR: 16, revT: 90,
  duelR: 6, duelHp: 0.6, offer: 5, duelLen: 30, duelCd: 40, duelFar: 14, ringR: 3.2, bannerGap: 2.6, live: 2,
  rise: { per: 0.8, cap: 5, streak: 2, heroPer: 1.2, heroCap: 10, heroStreak: 1.5 }, // (전쟁 점검 2026-12-14: 영웅이 죽어도 잃는 게 없던 것, heroPer 0.6→1.2, heroCap 6→10)
  gold: { bounty: 300, revenge: 150, nemesis: 600, duel: 250 },
};
const SIDE_NAME = { jung: '정파', sa: '사파' };
const SIDE_TAG = { jung: '[정]', sa: '[사]' };
const GUILD_SIDE = { 청운: 'jung', 창천: 'jung', 흑월: 'sa' };
/** The hero's side as game.js tells it ('jung', 'sa', or '' when it has none yet). */
function heroSide() {
  try { const f = globalThis.__heroSide, v = typeof f === 'function' ? f() : ''; return v === 'jung' || v === 'sa' ? v : ''; } catch (e) { return ''; }
}
const otherSide = s => (s === 'jung' ? 'sa' : 'jung');
function sideTag(W, t) { const s = W.sides && t >= 0 && W.sides[t]; return s ? SIDE_TAG[s] : ''; }
function sideTagged(W, t, name) { const s = W.sides && t >= 0 && W.sides[t]; return s ? SIDE_TAG[s] + name : name; }
function sideWord(W, t) { const s = W.sides && W.sides[t]; return s ? ` (${SIDE_NAME[s]})` : ''; }
/** A kill-feed name without its [정]/[사] tag (the name's colour already says whose side). */
const feedName = (W, n) => (typeof n === 'string' ? n.replace(/^\[[정사]\]/, '') : n);
/** A guild as the announcements say it: [사]흑월 */
const gname = (W, t) => sideTagged(W, t, (W.teams[t] && W.teams[t].name) || '');

/** As the fight opens (openTalk, startJaeng): the sides, the 원수, the clocks. Before peopleOpen (it leaves the 원수 to this). */
function pkStart(W) {
  if (W.raid || W.muhan || W.arena || W.practiceRoom) return;
  const G = A.G();
  W.pk = { tick: 0, banT: -99, banPri: 0, live: null, line: '', sideKills: 0, gold: 0, golds: [], final: false, rev: null, lastBy: null, duel: null, duelCd: G.t + 25, wasDead: false, nem: null, nemPaid: false };
  W.pkHot = 0;
  globalThis.__warSideKills = 0;
  globalThis.__warSideWin = false;
  // 정파와 사파: 대항전은 우리 문파가 영웅의 편, 상대가 다른 편. 「쟁」·통합 대항전은 문파마다 (백야는 판마다), 우리는 영웅의 편.
  const hs = heroSide(), n = W.teams.length, sides = new Array(n).fill('');
  if (!W.jaeng && !W.grand) { sides[0] = hs || GUILD_SIDE[W.teams[0].name] || 'jung'; sides[1] = otherSide(sides[0]); }
  else {
    for (let t = 0; t < n; t++) sides[t] = GUILD_SIDE[W.teams[t].name] || (Math.random() < 0.5 ? 'jung' : 'sa');
    if (hs) sides[0] = hs;
    if (sides.every(x => x === sides[0])) sides[n - 1] = otherSide(sides[0]);
  }
  W.sides = sides;
  const of = s => W.teams.filter((x, i) => sides[i] === s).map(x => x.name).join(', ');
  A.say(`정파 ${of('jung')} 대 사파 ${of('sa')}. 우리 문파는 ${SIDE_NAME[sides[0]]}입니다`, 'sys');
  // 원수: the one of the other guilds who took the hero down most (people.js memory)
  const nem = peopleNemesis(W, 2);
  if (nem) {
    nem.nemesis = true;
    nem.revenge = W.hero;
    nem.revengeR = PK.nemesisR;
    nem.revengeUntil = 1e9;
    W.pk.nem = nem;
    A.later(rnd(2.5, 4), () => {
      if (W.over || A.G().war !== W) return;
      A.say(`원수 ${gname(W, nem.team)} ${nem.name}: 지금까지 나를 ${nem.person.kh}번 쓰러뜨린 사람입니다`, 'warn');
      pkBanner(W, `원수 등장: ${nem.name}`, 2);
      banterPk(W, nem, 'nemesisHi', { name: heroCallP(W) }, true);
    });
  }
}
/** A banner from the PK (one every PK.bannerGap s unless it matters more than the last). */
function pkBanner(W, text, pri = 1) {
  const P = W.pk, G = A.G();
  if (!P || W.over) return;
  if (G.t - P.banT < PK.bannerGap && pri <= P.banPri) return;
  P.banT = G.t;
  P.banPri = pri;
  A.banner(text);
}
/** The strip at the bottom of the screen for two seconds (a big or the hero's moment as it happens). */
function pkLive(W, text, col = '#ffffff') {
  const P = W.pk, G = A.G();
  if (!P || G.t - P.banT < 0.3) return; // (the banner just said it)
  P.live = { text, col, t: G.t };
}
function pkGold(W, why, n) {
  const P = W.pk;
  if (!P) return;
  P.gold += n;
  if (!P.golds.includes(why)) P.golds.push(why);
}

/** A fall in the PK's eyes (kill, heroDown): streaks, the bounty, 복수, 원수, 결투, the side's count. The score's share of it back. */
function pkFall(W, f, by) {
  const P = W.pk, G = A.G();
  if (!P || W.over || f.troop || f.cmdr || f.gate) return 1;
  let k = P.final ? PK.finalK : 1;
  const h = W.hero, ok = !!(by && by !== f && by.team !== f.team && (by.hero || (by.cls && by.stats && !by.troop && !by.cmdr)));
  const fs = f.pkStreak || 0;
  const hc = heroCallP(W);
  // 결투: its end by this fall
  const D = P.duel;
  if (D && D.state === 'on') {
    if (f === D.foe) pkDuelEnd(W, by === h ? 'win' : 'void');
    else if (f.hero) pkDuelEnd(W, by === D.foe ? 'lose' : 'void');
  }
  // 고수 사냥조 (jaengParty): one of the party felled by the hero
  if (ok && by.hero && f.hparty && W.t < f.hparty) { f.hparty = 0; pkGold(W, '사냥조 격퇴', PARTY.gold); pkLive(W, `사냥조 ${f.name} 격퇴`, '#ffd860'); }
  // 현상금 회수: a streak of five or more ended
  if (ok && fs >= PK.bounty) {
    k *= PK.shutK;
    credit(by, 'obj', 8);
    if (by.hero) {
      pkBanner(W, `척살 완수! ${f.name} 처단`, 3);
      A.herald('척살 완수', `${f.name} ${fs}연속 처치 끊음`, 'gold', { pri: 6, snd: 'promote', shake: 0.2 });
      A.say(`${gname(W, f.team)} ${f.name}의 ${fs}연속 처치를 끊었습니다. 척살 보상을 얻었습니다.`, 'sys');
      moment(W, `${f.name}의 ${fs}연속 처치를 끊음`, 0, { hero: true, big: true, kind: 'shutdown' });
      pkGold(W, '척살', PK.gold.bounty);
      if (Math.random() < 0.6) A.later(rnd(0.8, 1.6), () => banterPkAs(W, f, 'shutBack', { name: hc }));
    } else if (f.hero) {
      A.say(`${gname(W, by.team)} ${by.name}에게 내 ${fs}연속 처치가 끊겼습니다`, 'warn');
      pkLive(W, `${fs}연속 처치 끊김`, '#ff9a8a');
      banterPk(W, by, 'shutdown', { name: hc }, true);
    } else {
      const text = `${gname(W, by.team)} ${by.name}, ${gname(W, f.team)} ${f.name}의 ${fs}연속 처치를 끊었습니다`;
      const near = d2(f, h) < 16 || by.team === 0 || f.team === 0;
      if (near) A.say(text, by.team === 0 ? 'sys' : 'warn');
      if (d2(f, h) < 16) pkBanner(W, `${f.name} 제압!`, 1);
      moment(W, text, by.team, { kind: 'shutdown' });
      if (Math.random() < 0.4) banterPk(W, by, 'shutdown', { name: f.name });
    }
  }
  f.pkStreak = 0;
  f.bounty = false;
  if (f.hero) { W.pkHot = 0; if (ok) P.lastBy = by; }
  // 복수 성공, 빚 청산
  if (by === h) {
    if (P.rev && P.rev.b === f && G.t < P.rev.until) {
      P.rev = null;
      pkBanner(W, `복수 성공! ${f.name}`, 3);
      A.herald('복수 성공', f.name, 'gold', { pri: 5, snd: 'promote', shake: 0.15 });
      A.say(`복수했습니다! ${gname(W, f.team)} ${f.name}`, 'sys');
      moment(W, `복수 성공: ${f.name}`, 0, { hero: true, big: true, kind: 'revenge' });
      credit(h, 'obj', 6);
      pkGold(W, '복수', PK.gold.revenge);
      if (Math.random() < 0.5) A.later(rnd(0.8, 1.6), () => banterPkAs(W, f, 'revengeHit', { name: hc }));
    }
    if (f.nemesis && !P.nemPaid) {
      P.nemPaid = true;
      pkBanner(W, `빚 청산! ${f.name}`, 4);
      A.herald('빚 청산', `원수 ${f.name}`, 'gold', { pri: 6, snd: 'promote', shake: 0.2 });
      A.say(`원수 ${f.name}에게 진 빚을 갚았습니다. 빚 청산 보상은 판이 끝나면 받습니다`, 'sys');
      moment(W, `빚 청산: 원수 ${f.name}`, 0, { hero: true, big: true, kind: 'nemesis' });
      peopleNote(W, f, 'settle');
      pkGold(W, '빚 청산', PK.gold.nemesis);
      A.later(rnd(0.8, 1.6), () => banterPkAs(W, f, 'nemesisDown', { name: hc }));
    }
    if (W.sides && W.sides[f.team] && W.sides[f.team] !== W.sides[0]) globalThis.__warSideKills = ++P.sideKills;
  } else if (f.hero && by && by.nemesis) A.later(rnd(0.6, 1.2), () => banterPk(W, by, 'nemesisWin', { name: hc }, true));
  if (!ok) return k;
  // the killer's streak
  const n = by.pkStreak = (by.pkStreak || 0) + 1;
  if (n >= PK.bounty) by.bounty = true;
  if (by.hero && n >= 3) W.pkHot = Math.min(4, 0.5 * (n - 1));
  if (by.hero) W.heroBest = Math.max(W.heroBest || 0, n);
  if (by.hero && f.nemRival) { const r = rivalBook()[f.nemRival]; if (r) { r.w++; A.saveProgress(); } }
  if (f.hero && by.nemRival) { const r = rivalBook()[by.nemRival]; if (r) { r.l++; A.saveProgress(); } }
  if (by.hero && f.rival) {
    W.rivalKills = (W.rivalKills || 0) + 1;
    A.herald('맞수 격파', `${gname(W, f.team)} ${f.name}`, 'gold', { pri: 7, snd: 'promote', shake: 0.3 });
    moment(W, `맞수 ${f.name} 격파`, 0, { hero: true, big: true, kind: 'rival' });
  } else if (f.hero && by.rival) moment(W, `맞수 ${by.name}에게 쓰러짐`, 0, { hero: true, big: true, kind: 'rival' });
  if (n === 3 || n === 5 || n === 8 || n === 10 || n === 15 || n === 20 || n === 30 || n === 50) pkStreakSay(W, by, n); // (연출 점검: 75연속까지 5킬마다 떠서 무감각했다)
  return k;
}
function pkStreakSay(W, b, n) {
  const h = W.hero, bountyNew = n === PK.bounty, tw = n >= 15 ? '전설' : n >= 10 ? '무적' : n >= 8 ? '무인지경' : n >= 5 ? '학살' : '';
  if (b.hero) {
    const text = `${n}연속 처치${tw ? `, ${tw}` : ''}${bountyNew ? ', 척살령' : ''}`;
    if (n > 3 && n < 5) pkBanner(W, text, 3); // (큰 알림이 뜨는 것은 띠에 또 띄우지 않는다. 3연속은 위젯과 채팅만)
    A.say(text, 'sys');
    if (n >= 5) A.herald(tw, `${n}연속 처치${bountyNew ? ', 척살령' : ''}`, n >= 8 ? 'red' : 'gold', { pri: 4, snd: 'kill', shake: 0.12 });
    if (bountyNew) A.say('적 문파가 내 목을 노립니다', 'warn');
    moment(W, `내 ${n}연속 처치`, 0, { hero: true, big: n >= PK.bounty, kind: 'streak' });
    if (n >= PK.bounty) {
      // one of another guild near calls it to its own (its bubble)
      let e = null;
      for (const t of teamsOf(W)) if (t !== 0) for (const x of W.alive[t]) if (x.cls && !x.troop && !x.cmdr && !x.gate && d2(x, h) < 12) { e = x; break; }
      if (e) banterPk(W, e, 'bountyCall', { name: heroCallP(W) }, true);
    }
    return;
  }
  // (a field of forty: a three in the chat only by the hero, a five by it or ours, an eight for all)
  const near = d2(b, h) < 16;
  const text = `${gname(W, b.team)} ${b.name} ${n}연속 처치${tw ? `, ${tw}` : ''}${bountyNew ? ', 척살령' : ''}`;
  if (n >= 8 || near || (n >= PK.bounty && b.team === 0)) A.say(text, b.team === 0 ? 'sys' : 'warn');
  if (n === 8 || (n >= PK.bounty && near)) pkBanner(W, text, n >= 8 ? 2 : 1);
  if (n >= PK.bounty) moment(W, text, b.team, { big: n >= 8, kind: 'streak' });
  if (Math.random() < 0.5) banterPk(W, b, 'streakSelf', {});
  if (bountyNew && b.team !== 0) {
    const m = W.alive[0].find(x => !x.hero && x.cls && !x.troop && !x.cmdr && d2(x, b) < 14);
    if (m) chat(W, m, 'pkBounty', [`${b.name} 척살령 떴어요 잡아요!`, `${b.name} 다 같이 물어요`, `${b.name} 누가 좀 끊어요`], { every: 12, must: true, gap: 1 });
  }
}

/** The hero struck a fighter (heroHit, once in PK reaction s each): the aggressive turn on it with a word, the careful back off
 *  (a potion once in a while), the rest now and then. */
function pkReact(W, e) {
  const G = A.G(), P = W.pk;
  if (!P || W.over || G.dead) return;
  e.pkReactT = G.t + 4;
  if (e.pkDuel || (P.duel && P.duel.state === 'on')) return;
  const k = hpk(e);
  const aggro = e.play === 'aggro' || e.play === 'charger' || e.play === 'greedy' || e.style === 'hunter' || e.style === 'diver';
  const careful = e.play === 'careful' || e.timid || e.style === 'cautious';
  if (careful && k < 0.4 && e.state !== 'retreat' && e.role !== 'tank' && !e.carry && !e.relic) {
    e.state = 'retreat';
    e.retreatTo = undefined;
    if (G.t >= (e.potT || 0) && Math.random() < 0.6) pkPotion(W, e);
    else if (Math.random() < 0.5) banterPk(W, e, 'struckRun', {});
    return;
  }
  if (k < 0.3 && G.t >= (e.potT || 0) && Math.random() < 0.3) return pkPotion(W, e);
  if (e.role === 'healer' || (e.role === 'tank' && e.play !== 'aggro') || e.target === W.hero) return;
  if (Math.random() >= (aggro ? 0.25 : careful ? 0.04 : 0.1)) return;
  e.target = W.hero;
  e.tWhy = 'struck';
  e.retargetT = G.t + rnd(3, 5);
  if (Math.random() < 0.45) banterPk(W, e, 'struckAggro', { name: heroCallP(W) });
}
function pkPotion(W, e) {
  const G = A.G();
  e.potT = G.t + 20;
  e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3);
  if (onScreen(e) && A.FX.heal) A.addFx(A.FX.heal, e.x, e.y + 2, { anchor: 'bottom', scale: 0.7 });
  if (Math.random() < 0.5) banterPk(W, e, 'potion', {});
}

/** 죽음의 값: the fallen's deaths within a minute (this one counted after), each PK.rise.per s more, and more for a bounty lost. */
function deathCost(W, f, per, cap, streak) {
  const G = A.G(), ts = f.pkDeaths || (f.pkDeaths = []);
  let n = 0;
  for (let i = 0; i < ts.length; i++) if (G.t - ts[i] < 60) n++;
  ts.push(G.t);
  if (ts.length > 8) ts.shift();
  return Math.min(cap, per * n) + ((f.pkStreak || 0) >= PK.bounty ? streak : 0);
}
/** How long the hero lies (대항전·「쟁」): RISE.sec and its 죽음의 값, gentler than the AI's (at most PK.rise.heroCap). */
function heroRise(W) {
  if (!W.pk) return Math.max(RISE_MIN, RISE.sec - gk(W, 'rise', 0));
  const R = PK.rise;
  return Math.max(RISE_MIN, Math.min(R.heroCap, RISE.sec + deathCost(W, W.hero, R.heroPer, R.heroCap, R.heroStreak)) - gk(W, 'rise', 0));
}
/** 회생술 (league.js) takes its seconds off every rise, the hero's too, down to this. */
const RISE_MIN = 1.5;

// (2차 개편 PK, 2026-12-13: a hero fallen to three at once never saw it coming and none of its own came: now a warning and a
//  call — the nearest 방패 of ours takes one of them off it (taunt), the nearest 치유사 comes to it.)
const FOCUS_WARN = { n: 3, r: 7, every: 10, help: 12 };
function focusWarn(W) {
  const G = A.G(), h = W.hero;
  if (G.dead || W.raid || W.muhan || G.t < (W.focusWarnT || 0)) return;
  const on = [];
  for (const t of teamsOf(W)) if (t !== 0) for (const e of W.alive[t]) if (e.target === h && !e.troop && !e.cmdr && d2(e, h) <= FOCUS_WARN.r) on.push(e);
  if (on.length < FOCUS_WARN.n) return;
  // (연출 점검 2026-12-14: 체력이 거의 가득한데도 5초마다 떠서 위험 없는 경보였다. 2초 사이 20% 넘게 깎였거나 절반 아래일 때만)
  const hr = G.player.hp / G.player.maxHp, hist = W.fwHist || (W.fwHist = []);
  hist.push([G.t, hr]);
  while (hist.length && G.t - hist[0][0] > 2) hist.shift();
  if (!(hr < 0.5 || (hist.length && Math.max(...hist.map(x => x[1])) - hr >= 0.2))) return;
  W.focusWarnT = G.t + FOCUS_WARN.every;
  A.banner(`점사 경고! 적 ${on.length}명, 탈출이나 후퇴`, true);
  A.floatText(G.player.x, G.player.y - 96, '점사 주의!', '#ff6a5a', true);
  const mine = W.alive[0].filter(b => !b.hero && !b.troop && !b.cmdr && b.cls && d2(b, h) <= FOCUS_WARN.help);
  const tank = mine.filter(b => b.role === 'tank').sort((a, b) => d2(a, h) - d2(b, h))[0];
  const heal = mine.filter(b => b.role === 'healer').sort((a, b) => d2(a, h) - d2(b, h))[0];
  if (tank) { const e = on[0]; tank.target = e; tank.tWhy = 'peel'; tank.retargetT = G.t + 4; e.taunt = { by: tank, until: G.t + 3 }; chat(W, tank, 'peelHero', ['제가 받을게요! 빠지세요!', '이쪽 봐라!', '영웅님 뒤로!'], { every: 6, must: true }); }
  if (heal) { heal.dest = [h.tx, h.ty]; chat(W, heal, 'healHero', ['힐 갑니다 버티세요!', '피 채워드릴게요!'], { every: 6, p: 0.8 }); }
}
/** Four times a second (and the hero's rise each frame): 최후의 1분, 복수 대상, 결투, the HUD's line. */
function pkTick(W) {
  const P = W.pk, G = A.G();
  if (!P || W.over) return;
  if (G.dead) P.wasDead = true;
  else if (P.wasDead) { P.wasDead = false; pkHeroUp(W); }
  if (G.t < P.tick) return;
  P.tick = G.t + 0.25;
  focusWarn(W);
  // (통합 대항전 has its own last minute: GRAND.finalAt, the altar's points ×2)
  if (!P.final && !W.grand && W.left <= PK.finalAt && W.t > 90 && !(W.mode === 'escort' && W.round === 1)) {
    P.final = true;
    P.finalPts = !!(W.jaeng || W.mode === 'commander'); // (where a kill scores)
    pkBanner(W, P.finalPts ? '최후의 1분! 처치 점수 두 배' : '최후의 1분!', 5);
    A.say(P.finalPts ? '최후의 1분: 지금부터 처치 점수가 두 배입니다' : '최후의 1분', 'warn');
    moment(W, '최후의 1분', 0, { big: true, kind: 'final' });
    // (연출 점검 2026-12-14: 음악이 판 내내 한 곡이라 마지막 1분이 달라 보이지 않았다. 연 원본 지옥 보스 곡으로 바꾸고 화면 테두리가 금빛으로 뛴다)
    A.herald('최후의 1분', P.finalPts ? '처치 점수 두 배' : '', 'gold', { pri: 6, snd: 'boss', shake: 0.2, ms: 2600 });
    if (A.audio) A.audio().bgm('BGM_Raid_Hell_3rdBoss');
    document.body.classList.add('finalmin');
    if (P.finalPts) for (const t of teamsOf(W)) { const b = W.alive[t].find(x => x.cls && !x.hero && !x.troop && !x.cmdr); if (b) banterPk(W, b, 'finalMin', {}, true); }
  }
  if (P.rev && (G.t > P.rev.until || !W.bodies.includes(P.rev.b))) P.rev = null;
  pkDuelTick(W, G);
  pkLine(W, G);
}
/** The hero up again: its killer the 복수 대상 for PK.revT s. */
function pkHeroUp(W) {
  const P = W.pk, G = A.G(), b = P.lastBy;
  P.lastBy = null;
  if (!b || !b.cls || b.troop || b.cmdr || b.hero) return;
  P.rev = { b, until: G.t + PK.revT };
  pkBanner(W, `복수 대상: ${b.name}`, 2);
  A.say(`복수 대상: ${gname(W, b.team)} ${b.name}. 잡으면 추가 보상`, 'sys');
}
/** The line under the field (복수 대상, 원수, 결투, who hunts the hero), made again four times a second. */
function pkLine(W, G) {
  const P = W.pk, h = W.hero, parts = PK_PARTS;
  parts.length = 0;
  const D = P.duel;
  if (D && D.state === 'on') parts.push(`결투 중: ${D.foe.name} ${Math.max(0, Math.ceil(D.until - G.t))}초`);
  if (P.rev) parts.push(`복수 대상: ${P.rev.b.name}${P.rev.b.dead ? ' (쓰러짐)' : ''}`);
  if (P.nem && !P.nemPaid) parts.push(`원수: ${P.nem.name}`);
  if (!G.dead) {
    let n = 0;
    for (const t of teamsOf(W)) if (t !== 0) for (const e of W.alive[t]) if (e.target === h && d2(e, h) < 12) n++;
    if (n >= 3) parts.push(`나를 노리는 적 ${n}명`);
  }
  if ((h.pkStreak || 0) >= 3) parts.push(`${h.pkStreak}연속 처치 중`);
  if (P.final && P.finalPts) parts.push('처치 점수 ×2');
  if (parts.length > 3) parts.length = 3;
  P.line = parts.join('   ');
}
const PK_PARTS = [];

/** 결투: an ace, a 지존 or the 원수 of another guild near asks the hero 1:1 (both over PK.duelHp of their life). */
function pkDuelTick(W, G) {
  const P = W.pk, D = P.duel, h = W.hero;
  if (D) {
    if (D.state === 'offer') {
      if (G.t > D.until || !alive(D.foe) || G.dead) {
        pkDuelBtn(false);
        if (alive(D.foe) && !G.dead && Math.random() < 0.6) banterPk(W, D.foe, 'duelNo', { name: heroCallP(W) }, true);
        P.duel = null;
        P.duelCd = G.t + PK.duelCd;
      }
      return;
    }
    if (G.t > D.until || d2(D.foe, h) > PK.duelFar) pkDuelEnd(W, 'draw');
    return;
  }
  if (G.t < P.duelCd || G.dead || W.countdown > 0 || hpk(h) < PK.duelHp || inCamp(W, h)) return;
  P.duelCd = G.t + 3;
  // (a 1:1 is asked away from the crowd: two foes near the hero at most besides the one who asks)
  let crowd = 0;
  for (const t of teamsOf(W)) if (t !== 0) for (const e of W.alive[t]) if (!e.gate && d2(e, h) < 5) crowd++;
  if (crowd > 3) return;
  let best = null, bd = PK.duelR;
  for (const t of teamsOf(W)) if (t !== 0) for (const e of W.alive[t]) {
    if (!(e.ace || e.jz || e.nemesis) || !e.cls || e.troop || e.cmdr || e.gate || e.relic || e.carry) continue;
    const d = d2(e, h);
    if (d < bd && hpk(e) > PK.duelHp && !inCamp(W, e)) { bd = d; best = e; }
  }
  if (!best || Math.random() > (best.nemesis ? 0.7 : 0.35)) return;
  P.duel = { foe: best, state: 'offer', until: G.t + PK.offer };
  banterPk(W, best, 'duelAsk', { name: heroCallP(W) }, true);
  A.say(`${gname(W, best.team)} ${best.name} 님이 1:1 결투를 청합니다`, 'warn');
  pkDuelBtn(true);
}
function pkDuelBtn(on) {
  let b = document.getElementById('pk-duel');
  if (!b) {
    if (!on) return;
    b = document.createElement('button');
    b.id = 'pk-duel';
    b.className = 'btn';
    b.textContent = '결투 받기';
    b.onclick = ev => { ev.stopPropagation(); const G = A.G(); if (G && G.war && G.war.pk) pkDuelAccept(G.war); };
    document.body.append(b);
  }
  b.hidden = !on;
}
function pkDuelAccept(W) {
  const P = W.pk, D = P && P.duel, G = A.G(), h = W.hero;
  pkDuelBtn(false);
  if (!D || D.state !== 'offer' || W.over || G.dead || !alive(D.foe)) return;
  const f = D.foe;
  D.state = 'on';
  D.until = G.t + PK.duelLen;
  f.pkDuel = h;
  h.pkDuel = f;
  f.state = 'go';
  f.retreatTo = undefined;
  f.target = h;
  f.tWhy = 'duel';
  f.retargetT = G.t + 2;
  pkBanner(W, `1:1 결투: ${f.name}`, 3);
  A.say(`${f.name} 님과 1:1 결투를 시작합니다. 다른 사람은 끼어들지 않습니다`, 'sys');
  // the lookers-on
  const mate = W.alive[0].find(x => !x.hero && x.cls && !x.troop && !x.cmdr && d2(x, h) < 14);
  if (mate) A.later(rnd(0.6, 1.4), () => banterPk(W, mate, 'duelWatch', { name: heroCallP(W) }, true));
  const theirs = W.alive[f.team].find(x => x !== f && x.cls && !x.troop && !x.cmdr && d2(x, f) < 14);
  if (theirs) A.later(rnd(1.6, 2.6), () => banterPk(W, theirs, 'duelWatchFoe', { name: f.name }));
}
/** how: 'win' · 'lose' · 'draw' (time, or one walked off) · 'void' (another struck the last blow). */
function pkDuelEnd(W, how) {
  const P = W.pk, D = P && P.duel, G = A.G(), h = W.hero;
  if (!D) return;
  P.duel = null;
  P.duelCd = G.t + PK.duelCd;
  pkDuelBtn(false);
  const f = D.foe, hc = heroCallP(W);
  f.pkDuel = null;
  h.pkDuel = null;
  if (f.tWhy === 'duel') f.retargetT = 0;
  if (D.state !== 'on') return;
  if (W.grand) grandDuelEnd(W, how, f);
  if (how === 'win') {
    pkBanner(W, `결투 승리! ${f.name}`, 4);
    A.say(`1:1 결투에서 ${gname(W, f.team)} ${f.name} 님을 이겼습니다`, 'sys');
    moment(W, `1:1 결투 승리: ${f.name}`, 0, { hero: true, big: true, kind: 'duel' });
    peopleNote(W, f, 'duelLost');
    pkGold(W, '결투 승리', PK.gold.duel);
    A.later(rnd(0.8, 1.6), () => banterPkAs(W, f, 'duelLost', { name: hc }));
  } else if (how === 'lose') {
    pkBanner(W, `결투 패배: ${f.name}`, 4);
    A.say(`1:1 결투에서 ${gname(W, f.team)} ${f.name} 님에게 졌습니다`, 'warn');
    moment(W, `1:1 결투 패배: ${f.name}`, 0, { hero: true, big: true, kind: 'duel' });
    peopleNote(W, f, 'duelWon');
    A.later(rnd(0.6, 1.2), () => banterPk(W, f, 'duelWon', { name: hc }, true));
  } else if (how === 'draw') A.say('결투가 승부 없이 끝났습니다', 'sys');
  else A.say('누가 끼어들어 결투가 무효가 됐습니다', 'warn');
}
/** The hero's duellist (think, thinkJaeng): on the hero, at its reach, striking when it can. */
function duelThink(W, b) {
  const t = b.pkDuel;
  b.target = t;
  b.tWhy = 'duel';
  b.retargetT = A.G().t + 1;
  const dist = d2(b, t);
  if (dist <= reachOf(b, t) + 0.5) act(W, b, t);
  b.dest = dist > (b.kit.range > 1 ? b.kit.range : 1.5) ? [t.tx, t.ty] : null;
}
/** A duellist another should leave be (the hero's 결투: neither side strikes into it). */
const duelOff = (b, e) => !!(e && e.pkDuel && e.pkDuel !== b);

/** Under and over a fighter the PK marks (drawBody): 결투, 복수 대상, 원수, 현상금. */
function drawPkMark(W, b, ty) {
  const P = W.pk;
  let label = null, col = null;
  if (b.pkDuel) { label = '결투'; col = '#ffd040'; }
  else if (P.rev && P.rev.b === b) { label = '복수 대상'; col = '#ff6a4a'; }
  else if (b.nemesis && !P.nemPaid) { label = '원수'; col = '#ff3a2a'; }
  else if (b.bounty) { label = '척살령'; col = '#ffd040'; }
  else if (b.rival) { label = '맞수'; col = '#ff8a3a'; }
  if (!label) return;
  const G = A.G(), ctx = A.ctx;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.65 + 0.3 * Math.sin(G.t * 6);
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 2, TILE * 0.55, TILE * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawLabel(label, b.x, ty, col, 'bold 10px G11');
}
/** The PK on the HUD: the moment's strip (two seconds) and the standing line, at the bottom middle. */
function pkHud(G, W, ctx, cw, ch, u) {
  const P = W.pk;
  if (!P) return;
  ctx.textAlign = 'center';
  const L = P.live, y0 = ch - (W.jaeng ? 76 : W.grand ? 52 : 62) * u;
  if (L && G.t - L.t < PK.live) {
    ctx.font = `bold ${Math.round(13 * u)}px G11`;
    const w = ctx.measureText(L.text).width + 28 * u;
    ctx.globalAlpha = Math.min(1, (PK.live - (G.t - L.t)) * 3);
    ctx.fillStyle = 'rgba(16,8,4,0.72)';
    ctx.fillRect(cw / 2 - w / 2, y0 - 15 * u, w, 20 * u);
    ctx.fillStyle = L.col;
    ctx.fillRect(cw / 2 - w / 2, y0 - 15 * u, w, u);
    ctx.fillRect(cw / 2 - w / 2, y0 + 4 * u, w, u);
    hudText(L.text, cw / 2, y0, L.col);
    ctx.globalAlpha = 1;
  }
  if (P.line) {
    ctx.font = `${Math.round(10 * u)}px G9`;
    hudText(P.line, cw / 2, y0 + 17 * u, '#ffc8a0');
  }
}
/** As the fight ends (finish, finishJaeng): the side's count for game.js, and the PK's gold. */
function pkEnd(W, win) {
  pkDuelBtn(false);
  const P = W.pk;
  if (!P) return;
  globalThis.__warSideKills = P.sideKills;
  globalThis.__warSideWin = !!(W.sides && win >= 0 && W.sides[win] && W.sides[win] === W.sides[0]);
  if (P.gold > 0 && !W.practice) {
    const g = Math.round(P.gold * warPayLvK(A.G())), pr = A.progress();
    pr.gold = (pr.gold || 0) + g;
    A.say(`PK 보상 ${g.toLocaleString()}전 (${P.golds.join(', ')})`, 'sys');
    A.saveProgress();
  }
}
/** Test: the PK as it stands. */
function pkState() {
  const G = A.G(), W = G && G.war, P = W && W.pk;
  if (!P) return null;
  const nm = b => b ? b.name : null;
  return { sides: W.sides, heat: W.pkHot, final: P.final, rev: P.rev && nm(P.rev.b), nem: nm(P.nem), nemPaid: P.nemPaid, duel: P.duel && { foe: nm(P.duel.foe), state: P.duel.state }, line: P.line, gold: P.gold, sideKills: P.sideKills,
    heroStreak: W.hero.pkStreak || 0, bounties: W.bodies.filter(b => b.bounty).map(b => [b.name, b.pkStreak]), top: Math.max(0, ...W.bodies.map(b => b.pkStreak || 0)) };
}

/** The role's own work for the hero: a taunt, a 기원 now and then, a guard and a curse. */
function heroRole(W, dt) {
  const G = A.G(), p = G.player, h = W.hero;
  if (G.dead) return;
  W.roleT = (W.roleT || 0) - dt;
  // A fallen mate under the hero's feet is raised (anyone can, the healer quicker).
  const g = W.ghosts.find(x => x.b !== h && x.b.team === 0 && !x.b.cmdr && Math.abs(x.tx - p.tx) + Math.abs(x.ty - p.ty) <= 1);
  if (g) {
    g.raise = (g.raise || 0) + dt * (W.role === 'healer' ? 2 : 1);
    if (g.raise > 2) { revive(W, h, g); A.banner(`${g.b.name} 부활!`); }
  }
  if (W.roleT > 0) return;
  if (W.role === 'tank') {
    W.roleT = 6;
    // A raid's boss beside the hero is pulled onto it.
    const ag = G.aggro, held = ag && ag !== p && !ag.down && ag.role === 'tank';
    if ((W.raid || W.jaeng) && W.boss && d2(W.boss, h) < 4 && !held && G.t - (W.heroTauntT || -99) >= 10) {
      W.heroTauntT = G.t;
      W.taunted = { by: h, until: G.t + 6 };
      G.aggro = p;
      credit(h, 'obj', 4);
    }
    const near = enemiesNear(W, h, 3);
    if (near.length) {
      for (const [e] of near) if (!e.cmdr) e.taunt = { by: h, until: G.t + 3 };
      A.floatText(p.x, p.y - 80, '도발!', '#ffd27a', true);
      credit(h, 'obj', 2 + Math.min(2, near.length)); // as an AI tank's taunt counts
    }
  } else if (W.role === 'healer') {
    W.roleT = 4 * MEND_TUNE.cd;
    let low = null, lk = 0.8;
    // (warrank: a 도사's 기원 only mends the allies near; another class's its own self — game.js heal — MEND_TUNE as the hunt's)
    if (G.cls.id !== 'poet') { if (!G.dead && p.hp < p.maxHp * lk) A.heal(p.maxHp * 0.08 * W.roleK * MEND_TUNE.heal); }
    else for (const m of W.alive[0]) if (!m.hero && !m.gate && d2(m, h) < 5 && hpk(m) < lk) { lk = hpk(m); low = m; }
    if (low) {
      const fx = SK.c_heal.fxs ? SK.c_heal.fxs[Math.min(7, Math.floor(p.lvl / 5))] : SK.c_heal.fx;
      if (fx) A.addFx(fx, 0, -26, { scale: 0.9, self: true, on: low });
      healBody(W, h, low, low.maxHp * 0.08 * W.roleK);
      A.floatText(low.x, low.y - 70, '기원', '#fff', true);
      if (lk < 0.45) chat(W, low, 'thxHeal', '@war.thanks', { every: 25, p: 0.5, emo: Math.random() < 0.4 ? 'cute' : null });
    }
  } else if (W.role === 'support') {
    W.roleT = 8;
    const mates = W.alive[0].filter(m => !m.gate && d2(m, h) < 4);
    for (const m of mates) guard(W, m, 5);
    const foes = enemiesNear(W, h, 3);
    for (const [e] of foes) e.curse = Math.max(e.curse, 4);
    if (mates.length > 1 || foes.length) {
      A.addFx(A.FX.shield, 0, -26, { follow: true, self: true, scale: 0.8 });
      credit(h, 'obj', (mates.length > 1 ? 4 : 0) + (foes.length ? 3 : 0)); // as an AI supporter's 보호 and 저주 count
    }
  } else W.roleT = 5;
}

/** Whom the hero's 기원 goes to in a war: the hero if hurt, else the lowest ally near. */
function neediest() {
  const G = A.G(), W = G.war, p = G.player, hk = p.hp / p.maxHp;
  if (hk < 0.7) return [p, hk];
  let best = null, k = 0.75;
  for (const m of G.party) {
    if (m.dead || Math.abs(m.tx - p.tx) + Math.abs(m.ty - p.ty) > 6) continue;
    const r = m.hp / m.maxHp;
    if (r < k) { k = r; best = m; }
  }
  return [best || p, best ? k : hk];
}

/**
 * The hero's 기원 in a war, a raid or a 「쟁」 also mends the allies close by (a healer's or a 도사's
 * more, and five tiles round, not four). Its picture on each one it mends, solid (the hero's own
 * spell): it was drawn only for a hero in the healer role and from the blows' budget, so a 도사's
 * 기원 showed over the hero alone. (`skip`: the one game.js's cast() mended already, picture and all.)
 */
function heroHeal(n, fx, poet = false, skip = null) {
  const G = A.G(), W = G.war, p = G.player, healer = W.role === 'healer' || poet;
  const k = Math.min(healer ? 0.08 * W.roleK : 0.04, (healer ? 1.6 * W.roleK : 0.6) * n / p.maxHp);
  let shown = 0;
  for (const m of G.party) {
    if (m.dead || m === skip || d2(m, W.hero) > (healer ? 5 : 4)) continue;
    const hurt = m.hp < m.maxHp;
    healBody(W, W.hero, m, m.maxHp * k);
    if (fx && hurt && shown < 8 && onScreen(m)) { shown++; A.addFx(fx, 0, -26, { scale: 1.1, self: true, on: m }); }
  }
}

// ---------------------------------------------------------------- objectives

const crateLeft = c => !c.done;
function objectives(W, dt) {
  const G = A.G();
  // Supply crates: a few at a time at their spots; carried home, they help the guild.
  W.crateT = (W.crateT || 6) - dt;
  const spots = W.crateSpots || (W.crateSpots = W.mode === 'siege' ? W.def.cratesOut.concat(W.def.cratesIn) : W.def.crates); // (made once, not a frame)
  const crK = (W.rule && W.rule.crateK) || 1;
  if (W.crateT <= 0 && W.crates.length < 3 * crK) {
    W.crateT = 18 / crK;
    const s = snap(W, ...pick(spots));
    if (!W.crates.some(c => c.x === s[0] && c.y === s[1])) {
      W.crates.push({ x: s[0], y: s[1], by: null, t: G.t });
      if (Math.random() < 0.5) A.say('보급 상자가 나타났습니다. 목표 지점으로 운반하면 문파에 도움이 됩니다.', 'sys');
    }
  }
  for (const c of W.crates) {
    if (c.by) {
      if (c.by.dead || (c.by.hero && G.dead)) { c.by.carry = null; c.by = null; continue; }
      const cx = c.by.hero ? G.player.tx : c.by.tx, cy = c.by.hero ? G.player.ty : c.by.ty;
      c.x = cx; c.y = cy;
      const [dx, dy] = dropPoint(W, c.by.team);
      if (Math.abs(cx - dx) + Math.abs(cy - dy) <= 2) deliver(W, c);
      continue;
    }
    // Picked up by whoever steps on it (the hero too).
    const p = G.player;
    if (!G.dead && p.tx === c.x && p.ty === c.y && !W.hero.carry) { c.by = W.hero; W.hero.carry = c; A.banner('보급 상자 운반: 목표 지점으로'); continue; }
    const b = A.occ.get(k2(c.x, c.y));
    if (b && b.war && !b.troop && !b.cmdr && !b.carry && !b.dead) { c.by = b; b.carry = c; }
  }
  compact(W.crates, crateLeft);
  // 정찰: holding a watch post a few seconds shows the enemy to the guild (+10% blows, 30 s).
  for (const z of W.zones) {
    const [n0, n1] = countAt(W, z.x, z.y, 1.5);
    const who = n0 && !n1 ? 0 : n1 && !n0 ? 1 : -1;
    if (who < 0) { z.prog = Math.max(0, z.prog - dt); continue; }
    if (z.owner === who && G.t < z.until) continue;
    z.prog += dt * (1 + (who === 0 && W.role === 'support' && heroIn(W, z.x, z.y, 1.5) ? 1 : 0));
    if (z.prog >= 3) {
      z.prog = 0;
      z.owner = who;
      z.until = G.t + 40;
      W.scoutBuff = W.scoutBuff || [0, 0];
      W.scoutBuff[who] = G.t + 30;
      for (const b of W.alive[who]) if (Math.abs(b.tx - z.x) + Math.abs(b.ty - z.y) <= 2) credit(b, 'obj', 20);
      if (who === 0) A.say('정찰 성공! 적의 위치가 드러났습니다. (30초간 피해 +10%)', 'sys');
    }
  }
  if (W.mode === 'capture') capture(W, dt);
  else if (W.mode === 'escort') escort(W, dt);
  else if (W.mode === 'siege') siege(W, dt);
  else if (W.mode === 'commander') { /* kills and the commanders: counted where they fall */ }
  if (W.L) m2Tick(W, dt);
}

/**
 * 돌격 잠금 (docs/9cha_rules.md): the ground a body (the hero or a fighter: tx, ty, team) is holding, if it stands on one —
 * {x, y, r} — or null. What turns or moves only while someone stands there: a 거점's circle, a 「쟁」 seal or a watch post
 * not yet its side's, a 신단 (대항전·「쟁」) waking or up, the cart's ring, the ram's ring; in a raid the hero's own 모여라
 * circle and the cursed raider it is cleansing (정화: a second beside it). While it holds, its auto-cast techniques that
 * carry it (data.js movesSelf) wait (game.js dashLocked, castSkills below).
 */
function holdsZone(W, b) {
  const G = A.G();
  if (!W || W.over || !b || b.dead || b.gate || b.troop) return null;
  const x = b.tx, y = b.ty, team = b.team || 0, at = (zx, zy, r) => (hypot(x - zx, y - zy) <= r ? { x: zx, y: zy, r } : null);
  let z = null;
  if (W.raid) {
    if (b.hero && A.mechHolds && A.mechHolds()) return { x, y, r: 1 }; // (레이드 기믹: while a mechanic is on, the hero's own steps decide)
    const c = b.hero && W.tasks && W.tasks.cur;
    if (!c || G.t >= c.until) return null;
    if (c.kind === 'soak' && c.at) return at(c.at[0], c.at[1], 1.6);
    if (c.kind === 'cleanse') for (const m of c.list) if (m.curseMark && alive(m) && (z = at(m.tx, m.ty, 2.2))) return z;
    return null;
  }
  if (W.flags) for (const f of W.flags) if ((z = at(f.x, f.y, 2.2))) return z;
  if (W.seals) for (const f of W.seals) if (f.owner !== team && (z = at(f.x, f.y, 2.2))) return z;
  for (const zn of W.zones || []) if (zn.owner !== team && (z = at(zn.x, zn.y, 1.5))) return z;
  for (const [s, r] of [[W.shrine, SHRINE.r], [W.jshrine, JSHRINE.r]]) if (s && (s.state === 'up' || s.state === 'soon') && (z = at(s.x, s.y, r))) return z;
  if (W.mode === 'escort' && W.cart && (z = at(W.cart.tx, W.cart.ty, CART.ring))) return z;
  if (W.ram && W.ram.state === 'up' && (z = at(W.ram.tx, W.ram.ty, 2.5))) return z;
  if (W.grand) return grandHold(W, b);
  return null;
}
function heroIn(W, x, y, r) {
  const G = A.G(), p = G.player;
  return !G.dead && hypot(p.tx - x, p.ty - y) <= r;
}
function countAt(W, x, y, r) {
  const n = teamsOf(W).map(() => 0);
  const g = gridOf(W);
  if (g) {
    gridSpan(g, x, y, r);
    for (const t of teamsOf(W)) {
      const c = g.cells[t];
      if (!c) continue;
      for (let cy = GR[1]; cy <= GR[3]; cy++) for (let cx = GR[0]; cx <= GR[2]; cx++) {
        const ci = cy * g.gw + cx;
        for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) { const b = c.items[j]; if (!b.troop && hypot(b.tx - x, b.ty - y) <= r) n[t]++; }
      }
    }
    return n;
  }
  for (const t of teamsOf(W)) for (const b of W.alive[t]) if (!b.gate && !b.troop && hypot(b.tx - x, b.ty - y) <= r) n[t]++;
  return n;
}

function dropPoint(W, team) {
  if (W.mode === 'siege2') return W.teams[team].spawn;
  if (W.mode === 'capture') {
    const mine = W.flags.filter(f => f.owner === team), sp = W.teams[team].spawn;
    const f = (mine.length ? mine : W.flags).reduce((a, c) => (hypot(c.x - sp[0], c.y - sp[1]) < hypot(a.x - sp[0], a.y - sp[1]) ? c : a));
    return [f.x, f.y];
  }
  if (W.mode === 'escort') return [W.cart.tx, W.cart.ty]; // tiles (its x, y are pixels: carriers walked off the map)
  if (W.mode === 'siege') return team === W.attacker ? [W.gate.tx, W.gate.y1 + 1] : [W.gate.tx, W.gate.y0 - 1];
  return W.teams[team].cmd.home;
}

function deliver(W, c) {
  const G = A.G(), b = c.by, team = b.team;
  c.done = true;
  b.carry = null;
  credit(b, 'obj', 40);
  let what = '';
  const dk = ((W.rule && W.rule.deliverK) || 1) * (1 + gk(W, 'supply', team));
  if (W.mode === 'capture') { W.score[team] += Math.round(15 * dk); what = `거점 점수 +${Math.round(15 * dk)}`; }
  else if (W.mode === 'escort') { if (team === W.attacker) { W.cart.boost = G.t + 8 * dk; what = '수레 가속'; } else { W.cart.jam = G.t + 6 * dk; what = '수레 정지'; } }
  else if (W.mode === 'siege') {
    if (team === W.attacker && !W.gateDown) { W.gate.hp -= W.gate.maxHp * 0.07 * dk; what = `공성 화약: 성문 -${Math.round(7 * dk)}%`; if (W.gate.hp <= 0) gateBreak(W, b); }
    else if (!W.gateDown) { W.gate.hp = Math.min(W.gate.maxHp, W.gate.hp + W.gate.maxHp * 0.05 * dk); what = `성문 수리 +${Math.round(5 * dk)}%`; }
    else { const c2 = W.teams[team].cmd; healBody(W, b, c2, c2.maxHp * 0.08); what = '진영대장 회복'; }
  } else { const c2 = W.teams[team].cmd; healBody(W, b, c2, c2.maxHp * 0.1 * dk); W.score[team] += 2; what = `진영대장 회복 +${Math.round(10 * dk)}%`; }
  if (team === 0) A.say(`${b.name}: 보급 완료! (${what})`, b.hero ? 'sys' : 'party');
  if (b.hero) A.banner(`보급 완료! ${what}`);
}
function dropCrate(W, f) {
  const c = f.carry;
  f.carry = null;
  if (!c) return;
  c.by = null;
  c.x = f.tx; c.y = f.ty;
}

// 청룡전's pace: a 거점 turns at FLAG_TURN a second for each one in its circle (a crowd of five took a held 거점 in
// 3 s and a free one in 2 s), and the race is to 450 points (def.target): the three 거점 give three points a
// second between the guilds, so 300 came at 2:20~2:55 of five minutes even in an even war (balance runs) — now an
// even war runs to the time, one that holds two 거점 ends at about four minutes.
const FLAG_TURN = 0.07;
function capture(W, dt) {
  const G = A.G();
  for (const f of W.flags) {
    // (one pass a side: who stands in the circle, and how many of them are 책사 — countAt and two filtered copies before)
    let n0 = 0, n1 = 0, sup0 = 0, sup1 = 0;
    for (const b of W.alive[0]) { if (!(hypot(b.tx - f.x, b.ty - f.y) <= 2.2)) continue; if (b.role === 'support') sup0++; if (!b.gate && !b.troop) n0++; }
    for (const b of W.alive[1]) { if (!(hypot(b.tx - f.x, b.ty - f.y) <= 2.2)) continue; if (b.role === 'support') sup1++; if (!b.gate && !b.troop) n1++; }
    const heroSup = (W.role === 'support' && heroIn(W, f.x, f.y, 2.2) ? W.roleK : 0) + (W.links && heroIn(W, f.x, f.y, 2.2) ? perk('capSpeed') * 2 : 0); // (청룡 각인: the hero's hand on a 거점 as more of it)
    let push = (n0 + sup0 + heroSup) - (n1 + sup1);
    // Both guilds in the circle: it holds while they are about even; one two or more ahead turns it, slowly (by its
    // lead past one). (Any one body held it against a crowd: a hero that seldom falls kept a 거점 alone against
    // five and its guild won 9 of 10 청룡전 by the 거점 though behind in kills: balance runs.)
    f.contest = !!(n0 && n1);
    if (f.contest) { if (Math.abs(push) < 2) continue; push -= Math.sign(push); }
    if (!push) continue;
    const before = f.owner;
    // prog runs -1 (ours) .. 1 (theirs); a flag turns neutral at 0.
    f.prog = clamp(f.prog - push * dt * FLAG_TURN * (1 + 0.5 * gk(W, 'banner', push > 0 ? 0 : 1)) * m2CapK(W, f, push), -1, 1);
    if (f.prog <= -1 && f.owner !== 0) f.owner = 0;
    else if (f.prog >= 1 && f.owner !== 1) f.owner = 1;
    else if (Math.abs(f.prog) < 0.05 && f.owner !== -1 && Math.sign(-push) !== (f.owner === 0 ? -1 : 1)) f.owner = -1;
    // Standing in the circle is work: points for whoever holds it there.
    const who = push > 0 ? 0 : 1;
    for (const b of W.alive[who]) if (!b.gate && hypot(b.tx - f.x, b.ty - f.y) <= 2.2) credit(b, 'obj', dt * 2.5);
    if (before !== f.owner && f.owner >= 0) {
      rushNote(W, 'flag', f.x, f.y, f.owner);
      f.takenT = W.t;
      m2Captured(W, f);
      A.say(`${W.teams[f.owner].name} 문파가 ${f.name} 거점을 점령했습니다!`, f.owner === 0 ? 'sys' : 'warn');
      if (f.owner === 0) A.banner(`${f.name} 거점 점령!`);
      if (f.owner === 0) { const by = W.alive[0].find(b => !b.hero && !b.dead && b.cls && hypot(b.tx - f.x, b.ty - f.y) <= 3); if (by) chat(W, by, 'capture', '@war.capture', { every: 10, must: true, gap: 1.5, emo: 'ready', ctx: { point: f.name === '중' ? '중앙' : f.name } }); }
      moment(W, `${W.teams[f.owner].name}, ${f.name === '중' ? '중앙' : f.name} 거점 점령${heroIn(W, f.x, f.y, 2.5) && f.owner === 0 ? ' (내 참여)' : ''}`, f.owner, { hero: f.owner === 0 && heroIn(W, f.x, f.y, 2.5), kind: 'flag' });
      for (const b of W.alive[f.owner]) if (hypot(b.tx - f.x, b.ty - f.y) <= 2.5) credit(b, 'obj', 25);
    }
  }
  W.tickT = (W.tickT || 0) + dt;
  if (W.tickT >= 1) {
    W.tickT -= 1;
    if (W.links) m2CapScore(W);
    else for (const f of W.flags) if (f.owner >= 0) W.score[f.owner] += 1;
  }
}

function resetEscort(W) {
  const d = W.def, att = W.attacker;
  W.cart.i = 0;
  W.cart.boost = W.cart.jam = 0;
  W.teams[att].spawn = snap(W, ...d.spawnStart);
  W.teams[1 - att].spawn = snap(W, ...d.spawnEnd);
  const cs = [snap(W, ...d.cmdStart), snap(W, ...d.cmdEnd)];
  W.teams[att].cmd.home = cs[0];
  W.teams[1 - att].cmd.home = cs[1];
  for (const t of [0, 1]) for (const tr of W.teams[t].troops) tr.home = snap(W, W.teams[t].spawn[0] + (tr.id % 3 - 1) * 2, W.teams[t].spawn[1] + (t === att ? -2 : 2));
  cartPos(W);
}
function cartPos(W) {
  const c = W.cart, i = Math.floor(c.i), f = c.i - i, a = W.path[i], b = W.path[Math.min(W.path.length - 1, i + 1)];
  c.tx = Math.round(a[0] + (b[0] - a[0]) * f);
  c.ty = Math.round(a[1] + (b[1] - a[1]) * f);
  c.x = (a[0] + (b[0] - a[0]) * f) * TILE + TILE / 2;
  c.y = (a[1] + (b[1] - a[1]) * f) * TILE + TILE - 6;
  c.tx = c.x / TILE | 0; c.ty = (c.y - TILE / 2 + 6) / TILE | 0;
}
function escort(W, dt) {
  const G = A.G(), c = W.cart, att = W.attacker;
  const [n0, n1] = countAt(W, c.tx, c.ty, CART.ring);
  const na = att === 0 ? n0 : n1, nd = att === 0 ? n1 : n0;
  c.moving = false;
  // (Moved by the attack alone in its ring, or two or more ahead of the defence there, as a 거점 turns: one
  // defender that seldom falls held it against the whole attack.)
  const lead = nd ? na - nd - 1 : na;
  if (lead > 0 && !(c.jam > G.t)) {
    const v = c.speed * (c.boost > G.t ? 1.6 : 1) * (1 + 0.1 * Math.min(4, lead - 1)) * (nd ? 0.6 : 1);
    c.i = Math.min(W.path.length - 1, c.i + v * dt);
    c.moving = true;
    for (const b of W.alive[att]) if (!b.gate && hypot(b.tx - c.tx, b.ty - c.ty) <= CART.ring) credit(b, 'obj', dt * 2);
  } else if (nd) {
    for (const b of W.alive[1 - att]) if (!b.gate && hypot(b.tx - c.tx, b.ty - c.ty) <= CART.ring) credit(b, 'obj', dt * 1.5);
  }
  cartPos(W);
  // (the half's seconds when its furthest was reached: two carts held at the same spot — 75% : 75%, the 본당's steps — went
  // to the first half's side; now to the one that got there sooner)
  if (c.i > c.best[att] + 0.01) (c.bestAt = c.bestAt || [0, 0])[att] = (W.round === 1 ? W.def.time : W.def.half) - Math.max(0, W.left);
  c.best[att] = Math.max(c.best[att], c.i);
  // (the time each took to the end: two carts both at the 본당 went to the first half's side whatever the pace)
  // (엔드게임 2차: the first half's clock is the whole war's — W.left runs from time, not half — so its side's time came out
  // negative, "-20초 : 105초", and the first half's side won every race to the 본당: now the seconds of its own half.)
  if (c.i >= W.path.length - 1 && !(c.endAt = c.endAt || [null, null])[att]) c.endAt[att] = (W.round === 1 ? W.def.time : W.def.half) - Math.max(0, W.left);
  // Half time (or the end reached): the guilds change sides.
  const done = c.i >= W.path.length - 1;
  if (W.round === 1 && (W.left <= W.def.time - W.def.half || done)) {
    W.round = 2;
    W.left = W.def.half;
    A.say(`전반 종료: ${W.teams[att].name} 문파가 ${Math.round(c.best[att] / (W.path.length - 1) * 100)}%까지 밀었습니다. 공수 교대!`, 'sys');
    A.banner('공수 교대!');
    W.attacker = 1 - att;
    // (the squads' 매복 · 우회 · 재집결 were the half's: the field turns round)
    for (const q of W.squads) { q.tac = null; q.route = null; q.routeKey = null; for (const m of q.members) m.lurk = 0; }
    resetEscort(W);
    for (const b of W.bodies) if (!b.dead) placeBody(W, b, b.home || W.teams[b.team].spawn);
    if (!G.dead) heroTo(...W.teams[0].spawn);
    W.flow.clear();
    orders(W, 0, true);
    orders(W, 1, true);
  }
}

// 현무전: the gate gives way to the guild's blows in no less than GATE_SEC seconds (hit) — about three and a half
// minutes of a whole attack on it with the 공성 화약 carried in, longer when the defence holds them off it, a minute
// and a half left for the 수성대장 (at 160 the gate fell at 2:40~2:55 and the attack won 9 of 12 wars; at 200, at
// 3:15~3:30 and the attack won 17 of 24).
// (240 → 215, 2026-11-28: with the defence's close-in out by the 쪽문 on the siege's crowd the gate fell at 3:50~4:45 against
// 3:30~4:25 before, once not at all; 215 gives back the gate's old time.)
// (215 → 240, 2026-11-28 대규모 전투 맵 확장: the siege's squads now come to the gate as one (분대 이동) and fall back to gather
// rather than feed (재집결): the gate fell at its floor, 3:30, and the defence that only fought lost 4 of 4 — balance runs.)
// (240 → 300, 엔드게임 2026-11-28: the 충차 and the shrines' gifts came on top of the guild's blows — the gate fell at 2:50~3:20
// and the defence that fought lost 2 of 2; the guild's own blows alone now take five minutes, the ram and the 화약 make the rest.)
// (300 → 200, 2026-12-13 2차 점검 "현무전 공격 측이 이길 수 없음": 판이 300초인데 성문도 300초 — 공격 측 길드가 쉬지 않고 쳐도
//  판 끝에 성문이 32% 남았고 공격 측은 늘 졌다. 충차·화약을 더하고 3분 남짓에 무너져 수성대장 몫이 남게.)
const GATE_SEC = 200;
function siege(W, dt) {
  // The commander of the defence can be reached only once the gate is down.
  const def = 1 - W.attacker, c = W.teams[def].cmd;
  c.guardT = W.gateDown ? 0 : 1;
}
function gateBreak(W, by, g) {
  const G = A.G();
  if (g && g.m2) return m2ObjDown(W, by, g);
  if (W.grand) return grandGateBreak(W, by, g);
  if (W.gateDown) return;
  W.gateDown = true;
  W.gate.hp = 0;
  W.flow.clear();
  // The attackers' camp moves up to the broken gate; the defence, cut off, rises slower.
  W.teams[W.attacker].spawn = snap(W, W.gate.tx, W.gate.y1 + 4);
  W.slowRise = 1 - W.attacker;
  const at = G.enemies.indexOf(W.gate);
  if (at >= 0) G.enemies.splice(at, 1);
  const pt = G.party.indexOf(W.gate);
  if (pt >= 0) G.party.splice(pt, 1);
  credit(by, 'obj', 80);
  A.herald('현무 성문 붕괴', `${W.teams[W.attacker].name} 문파가 성 안으로`, W.attacker === 0 ? 'blue' : 'red', { pri: 8, snd: 'blast', shake: 0.3, ms: 2600 });
  moment(W, `현무 성문 붕괴${by === W.hero ? ' (내 일격)' : !by && W.ram ? ' (충차)' : ''}`, W.attacker, { hero: by === W.hero, big: true, kind: 'gate' });
  A.say(`${by ? by.name + '의 일격' : '충차의 마지막 일격'}에 성문이 무너졌습니다! ${W.teams[W.attacker].name} 문파가 성 안으로 들어갑니다.`, W.attacker === 0 ? 'sys' : 'warn');
  if (A.M().fx.h_kill) A.addFx('h_kill', W.gate.x, W.gate.y - 40, { scale: 2 });
  G.shake = 0.4;
  orders(W, 0, true);
  orders(W, 1, true);
}

// ---------------------------------------------------------------- commanders: orders to the squads

function orders(W, team, loud = false) {
  ordersMode(W, team, loud);
  // The war's pace over the plan: patrols over the field early, everyone on one point at the end.
  const set = (sq, x, y, kind, obj = null) => {
    const theirs = W.teams[1 - team].spawn, [sx, sy] = snap(W, x, y);
    sq.order = { x: sx, y: sy, kind, obj, face: [Math.sign(theirs[0] - sx), Math.sign(theirs[1] - sy)] };
  };
  if (W.phase === 'spread') spreadOrders(W, team, set, W.teams[team].squads);
  else if (W.phase === 'final') finalOrders(W, team, set, W.teams[team].squads);
  if (W.mode === 'capture' && W.phase !== 'plan') rushCapture(W, team, set, W.teams[team].squads);
}
/** 거점 쟁탈 (4차) in the 청룡전's opening spread and its final push too (capturePlan has it between): a point the other side has just
 *  taken draws all but the first squad in the spread (two in the final, whose point stays the guild's weight). */
function rushCapture(W, team, set, squads) {
  const them = 1 - team, took = rushOn() && W.flags.find(f => f.owner === them && f.takenT !== undefined && W.t - f.takenT <= RUSH.keep);
  if (!took) return;
  const P = (W.plans = W.plans || [null, null])[team];
  if (P && !(P.rushed === took && P.rushedT === took.takenT)) { P.rushed = took; P.rushedT = took.takenT; if (W.diag) W.diag.rushes = (W.diag.rushes || 0) + 1; }
  const qs = W.phase === 'final' ? squads.slice(1, 3) : squads.slice(1);
  qs.forEach((q, i) => { q.keep = false; set(q, took.x + ((i % 3) - 1) * 1.2, took.y + (i > 2 ? 1 : -1) * 0.8, 'capture'); });
}
function ordersMode(W, team, loud = false) {
  const G = A.G(), T = W.teams[team], foe = W.teams[1 - team];
  const squads = T.squads;
  const mine = T.spawn, theirs = foe.spawn;
  const set = (sq, x, y, kind, obj = null, say = null) => {
    const [sx, sy] = snap(W, x, y);
    const face = [Math.sign(theirs[0] - sx), Math.sign(theirs[1] - sy)];
    const changed = !sq.order || sq.order.kind !== kind || Math.abs(sq.order.x - sx) + Math.abs(sq.order.y - sy) > 3;
    sq.order = { x: sx, y: sy, kind, obj, face };
    if (changed && say && team === 0 && (loud || G.t - W.cmdSaid > 9)) {
      W.cmdSaid = G.t;
      W.chatT = G.t;
      A.say(`[${T.name} 지휘] ${say}`, 'party');
    }
  };
  const ahead = W.alive ? W.alive[team].length - W.alive[1 - team].length : 0;
  // The main body: every squad but the first goes where the guild's weight is needed.
  const blob = (x, y, kind, obj, text) => { for (let i = 1; i < squads.length; i++) set(squads[i], x + ((i % 3) - 1) * 1.5, y + (i > 2 ? 1 : -1), kind, obj, i === 1 ? text : null); };
  if (W.mode === 'capture') {
    // The guild's plan (capturePlan): keepers on our points, the rest gather and push a point.
    capturePlan(W, team, set, squads);
  } else if (W.mode === 'siege2') {
    m2SiegePlan(W, team, set, squads);
  } else if (W.mode === 'commander') {
    commanderPlan(W, team, set, squads, blob);
  } else if (W.mode === 'escort') {
    const c = W.cart, attack = team === W.attacker;
    const at = k => W.path[Math.min(W.path.length - 1, Math.floor(c.i) + k)];
    if (attack) {
      for (let i = 0; i < squads.length; i++) {
        const q = at(i < 2 ? 3 : 0);
        set(squads[i], q[0] + (i % 2 ? 1 : -1), q[1], 'escort', null, i === 0 ? '수레 붙어요, 다 같이 밀어요!' : null);
      }
    } else {
      for (let i = 0; i < squads.length; i++) {
        const q = i === squads.length - 1 ? at(6) : at(1);
        set(squads[i], q[0] + (i % 2 ? 1 : -1), q[1], i === squads.length - 1 ? 'hold' : 'intercept', null, i === 0 ? '수레 막아요! 전원 수레로!' : null);
      }
    }
  } else if (W.mode === 'siege') {
    const g = W.gate, attack = team === W.attacker, dc = W.teams[1 - W.attacker].cmd;
    if (attack) {
      if (!W.gateDown) {
        for (let i = 0; i < squads.length; i++) {
          set(squads[i], g.tx + (i % 3 - 1) * 1.5, g.y1 + 1 + (i > 2 ? 2 : 0), i < 3 ? 'gate' : 'hold', i < 3 ? g : null, i === 0 ? '성문에 다 붙어요! 부숴!' : null);
        }
      } else for (const sq of squads) set(sq, dc.tx, dc.ty, 'assault', dc, sq === squads[0] ? '성문 뚫렸다! 수성대장 잡으러!' : null);
    } else if (!W.gateDown) {
      // The defence holds behind its gate (gateHold): sent out before it (three of seven squads) it met the whole attack
      // in the open and lost it, 1 : 3 in kills, the gate after (balance runs). The hero's 돌격 still takes the guild out.
      for (let i = 0; i < squads.length; i++) set(squads[i], g.tx + (i % 3 - 1) * 1.5, g.y0 - 2 - (i > 2 ? 1 : 0) - (i > 4 ? 1 : 0), 'hold', null, i === 0 ? '성문 지켜요! 문 안에서 막아요!' : null);
    } else for (const sq of squads) set(sq, dc.home[0], dc.home[1] + 2, 'defend', null, sq === squads[0] ? '대장 지켜요! 전원 본진!' : null);
  }
}

// ---------------------------------------------------------------- the guild's people
// What makes the AI fighters play like people: each its own hand (quick or slow to follow an
// order, keen or not to follow the hero, one that chases a kill), the guild's plans that change
// over a war (capture: some squads push a point after gathering, some keep ours, more push when
// behind), the hero followed when it heads somewhere with purpose (or calls), the 기원 and
// buffs of the healers and supporters cast on the hero, and a few words in the chat at the
// moments that matter (rate-limited, the speech bubbles by the 말풍선 setting).

/** A fighter's own hand: set once when it is made. */
function persona(f) {
  f.skill = rnd(0.6, 1.15);
  f.heed = Math.random();                  // how readily it follows the hero
  f.lagK = rnd(0.2, 2.6) / f.skill;        // seconds it takes to act on a new order
  f.chatty = rnd(0.15, 1);
  f.greedy = Math.random() < 0.18;          // chases a kill further than it should
  f.mp = 1;                                 // a caster's mana (healers and supporters spend it)
  f.party = partyKit(f.cls, f.lv);
  // A good hand reads the red floor better and sooner, a poor one worse (on the whole as before).
  f.dodge = clamp(f.dodge + (f.skill - 0.875) * 0.3, 0.5, 0.98);
  f.react = clamp(f.react * 0.875 / f.skill, 0.08, 0.45);
}

// The buffs a class casts on others (바람's 보호·무장, the poet's 가호, the magus's 보호부 …):
// kind 'buff' spells of its class that make sense on another. 공력증강 gives its caster mana back.
const PARTY_BUFFS = {
  poet: ['p_protect', 'p_wargod', 'p_aegis', 'p_reflect', 'p_dragongod', 'p_guard'],
  mage: ['m_arm', 'm_hoche'],
  magus: ['md_enhance', 'md_amulet'],
  celestial: ['cl_yeorae'],
  reaper: ['rp_barrier'],
};
function partyKit(cls, lv) {
  if (!cls || !SK) return { heals: [], buffs: [] };
  // Its class's 기원 that are cast on another (누리의 기원 for anyone who has none: a 운공체식 or
  // 귀체 is the caster's own), the best few it knows by its level.
  const heals = skOfCls(cls.id).filter(([, d]) => d.kind === 'heal' && (d.req || 1) <= lv && !d.evolved && /기원|희원/.test(d.name))
    .sort((a, b) => (b[1].req || 1) - (a[1].req || 1)).slice(0, 2).map(([id]) => id);
  if (!heals.length || cls.id === 'poet') heals.push('c_heal');
  const buffs = (PARTY_BUFFS[cls.id] || []).filter(id => SK[id] && (SK[id].req || 1) <= lv + 6);
  return { heals, buffs, mana: cls.id === 'mage' && SK.m_gongryeok ? 'm_gongryeok' : null };
}
/** A spell's name as the caster knows it (누리의 기원's grades by level). */
function spellName(id, lv) {
  const d = SK[id];
  if (!d) return '기원';
  return d.names ? d.names[Math.min(d.names.length - 1, Math.floor((lv || 1) / 6))] : d.name;
}
function spellFx(id, lv) {
  const d = SK[id];
  if (!d) return null;
  const fx = d.fxs ? d.fxs[Math.min(d.fxs.length - 1, Math.floor((lv || 1) / 6))] : d.fx;
  return fx && A.M().fx[fx] ? fx : null;
}

// ================================================================ AI 동료: 급 · 성격 · 기술 (2차 피드백)
// Each fighter is a player of its own. Its 급 (절정고수 · 일류고수 · 이류고수 · 삼류무사 · 하수 · 입문자) is drawn round the
// hero's own 전투력 — one or two of the server's best on every side, some above the hero, most about
// it, some below — and sets its level, 승급, skill 단, life and blows, and the gear it wears from the
// game's own ladders (plain pieces for a 뉴비, raid sets and 전설 for the 상위, the 용무기·사신수·태초·
// 심연 with the 무신 갑옷·기운 or wings for the 서버급, drawn in their layers with a glow round them).
// Its 성격 sets how it plays (돌격형, 후방형, 힐 집착, 딜 욕심, 도발 방패), and a few a match play
// badly (잠수, 엉뚱한 곳, 혼자 돌격, 늦게 합류, 채팅만). Its kit is its class's own skills up to its
// 승급, read from SKILLS as they stand, cast in turn on their own waits (a little slower than the
// hero's) with plain blows between: everyone round a boss throws its spells together.
// cp: the least 전투력 of the 급; lv, promo, sl (skill 단), g (its gear's rank) drawn in the ranges;
// gcd: the wait after any skill; n: skills in its kit; ult: its 필살기's wait; heal: a healer's 기원 wait;
// dodge: how much better it reads a red floor; edge: its hand (how fast it acts on an order).
// The most 전투력 a class can have (game.js __maxPower at Lv 60): a fighter is never above its class's.
// (2026-11-28: 7.8만 with a shield, 7.22만 without, the 최종 무기 in — was 7.55만·6.88만.)
// (사흉수 확장 2026-11-28: 8.14만·7.58만 — 용무기 백(지금 불멸 용무기, 같은 자리·18.2)·마령흑월갑, 위 둘 다 그 전 꼭대기의 +4.4~4.9%)
// (불멸 용무기·백 특수 아이템 2026-11-29: 꼭대기 무기는 같은 아이디·등급·옵션이라 __maxPower 그대로 — 스페셜 백 17.0~★5 17.4는 꼭대기 아래)
// (무기 등급 재점검 2026-11-29: 7.72만·7.15만 — 사흉 1·2단·용무기 백·SG의 공격력 옵션 ×1.15가 빠져 백이 문서의 18.2(제십 위 1등급)로;
//  그 옵션이 전투력을 8.14만까지 부풀렸다. 레이드 세트 ★ 0.25(사흉수 이후)·심연 고유 ★ 0.1도. __maxPower Lv60 11직업 측정값)
// CAPE_CP_ALLOW: 망토 몫의 손잡이 — '화려한 망토' 작업이 망토를 더하면 그 꼭대기 망토의 전투력 몫(game.js __maxPower 전/후 차이)을 여기 넣는다.
// 초절정의 꼭대기(peak.top)와 AI_MAX_CP가 함께 움직이고, 그 아래 급은 그대로.
// (CAPE_CP_ALLOW and AI_MAX_CP's numbers now in aispread.js, the AI 분포's one place: muhanrank.js and game.js read them too)
// (전체 난이도 재조정 2, 2026-11-29 — 사용자 "전투력 새 성능 반영": 전투력이 장비 성능 곡선(items.js GEAR_PERF)을 셈. __maxPower Lv60
//  방패 직업 78,030 → 123,578, 방패 없는 직업 72,394 → 116,260(전사·주술사·무사 측정). 아래 급의 경계는 옛 눈금 그대로 적고 cpScale로 옮김.)
// (게임성 분석 2026-12-09: 20등급·신화 뒤 __maxPower Lv60 방패 162,429, 방패 없는 직업 150,245 — 엔드 장비에도 맞수가 남게)
// (10차 승급 2026-12-09에 168,100·155,600으로 올렸다가 2026-12-10 10차를 나중 콘텐츠로 미뤄 되돌림)
const aiMaxCp = cls => (cls && hasShield(cls.id || cls) ? AI_MAX_CP.shield : AI_MAX_CP.other) * rnd(0.97, 1);
const AI_TIERS = {
  // (사용자 2026-12-07 "현경 화경 이런 무림의 체계 … 정파 기준 무림 세계관 등급으로"): 일곱 급을 정파 무림의 경지로, 아래부터
  // 삼류, 이류, 일류, 절정, 초절정, 화경, 현경 (league.js LEAGUE_TIERS와 같은 이름, 같은 빛깔; 사용자 "간결하게": '~의 고수' 없이). 예전 이름: 입문자, 하수, 삼류무사,
  // 이류고수, 일류고수, 절정고수, 초절정고수.
  // 여섯 급, 무림식 이름. 상향평준화: 맨 아래(입문자)도 1만1천5백 이상, 맨 위(절정)와 4~6배.
  // The bands against the game's own ceiling, measured (game.js __maxPower: each slot's best piece at
  // full stars, every 승급, the card sets full, a Lv 60 record): 7.55만 for a class with a shield,
  // 6.88만 without (AI_MAX_CP; no fighter above its class's). Their levels likewise to the game's top,
  // Lv 60 (no cap: a whole hunt with every 승급 ends about Lv 55~58), the 절정 Lv 56~60. A hero half way through (청룡신검,
  // 4.7만) was the first of every 문파 against the old 4.2만 top.
  // 사흉수 확장 (2026-11-28): 사흉수 장비(귀문진혼·환영금성뇌·천마천사·용무기 백, 환웅·마령흑월)로 꼭대기가 넓어져, 절정 위에
  // 초절정 한 급 — 7.3만부터 새 천장(AI_MAX_CP 8.14만)까지. 절정은 그 아래로 내려옴.
  // (무기 등급 재점검 2026-11-29: 천장 8.14만 → 7.72만(AI_MAX_CP). 초절정 6.95만~7.72만 — 사흉 2·3단·용무기 백·청련지옥구겸에 마령흑월/환웅'9성,
  //  절정 5.6만~6.95만 — 용무기 제구·제십·사신수·악마 심판의낫·심연·태초. 넓이는 예전과 같은 결(초절정 약 10%, 절정 약 20%).)
  peak: { name: '현경', short: '현경', col: '#ffd040', cp: 69500, top: 77750 + CAPE_CP_ALLOW, lv: [58, 60], promo: [9, 9], sl: [8, 8], g: [16.2, 18.2], gcd: 0.6, n: 6, ult: 12, heal: 2.2, dodge: 0.14, edge: 0.3, step: 3, star: 4.6 },
  server: { name: '화경', short: '화경', col: '#ff7a6a', cp: 56000, top: 69500, lv: [56, 60], promo: [8, 9], sl: [8, 8], g: [14.5, 17], gcd: 0.62, n: 6, ult: 13, heal: 2.3, dodge: 0.12, edge: 0.25, step: 3, star: 4.3 },
  high: { name: '초절정', short: '초절정', col: '#ffb060', cp: 43000, top: 56000, lv: [50, 57], promo: [6, 8], sl: [7, 8], g: [11, 14], gcd: 0.7, n: 5, ult: 15, heal: 2.6, dodge: 0.08, edge: 0.16, step: 2, star: 3.8 },
  upper: { name: '절정', short: '절정', col: '#c89aff', cp: 34500, top: 43000, lv: [44, 51], promo: [4, 6], sl: [6, 7], g: [9, 11.5], gcd: 0.78, n: 5, ult: 17, heal: 2.85, dodge: 0.04, edge: 0.08, step: 2, star: 3.3 },
  mid: { name: '일류', short: '일류', col: '#8ac8ff', cp: 27000, top: 34500, lv: [37, 45], promo: [3, 5], sl: [5, 6], g: [6, 9], gcd: 0.86, n: 4, ult: 19, heal: 3.1, dodge: 0, edge: 0, step: 1, star: 2.8 },
  low: { name: '이류', short: '이류', col: '#9fd0a0', cp: 19500, top: 27000, lv: [30, 38], promo: [2, 3], sl: [3, 5], g: [4, 6.5], gcd: 0.96, n: 4, ult: 21, heal: 3.4, dodge: -0.03, edge: -0.06, step: 1, star: 2.3 },
  newbie: { name: '삼류', short: '삼류', col: '#b8a888', cp: 0, bot: 12500, top: 19500, lv: [22, 31], promo: [1, 2], sl: [2, 4], g: [2, 4.5], gcd: 1.08, n: 3, ult: 24, heal: 3.8, dodge: -0.06, edge: -0.12, step: 0, star: 1.8 },
};
// (전체 난이도 재조정 2: the bands written on the old 전투력 scale, moved onto the new — items.js cpScale; the ceiling is AI_MAX_CP's)
for (const T of Object.values(AI_TIERS)) { T.cp = cpScale(T.cp); T.top = cpScale(T.top); if (T.bot) T.bot = cpScale(T.bot); }
AI_TIERS.peak.top = AI_MAX_CP.shield;
const TIER_ORDER = ['peak', 'server', 'high', 'upper', 'mid', 'low', 'newbie'];
// (살펴보기 2026-12-07: the town's passers-by and the 무한장's players get their 레벨, 승급, ★ and 전투력 from the same 급, game.js whoInfo)
export const AI_TIER_INFO = { AI_TIERS, TIER_ORDER, AI_MAX_CP };
const topTier = t => t === 'server' || t === 'peak'; // (초절정도 절정처럼: 이름·말·꾸밈)
// The 전투력 of the best gear and 승급 there is (about a hero's at 9차 in the 용무기 제십 and the 사신수).
const CP_TOP = cpScale(60000);
// Its 전투력 as the game reckons a hero's (combatPower: the gear's ranks, the 승급, the level).
const cpOf = (g, promo, lv) => cpScale(Math.round((g * 1440 + promo * 800 + lv * 60) * (1 + 0.04 * promo))); // (on the new scale: cpScale)
const tierByCp = cp => TIER_ORDER.find(k => cp >= AI_TIERS[k].cp) || 'newbie';
const rint = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
// Ways of playing. retreat: the share of its life at which it backs off (its role's own when unset).
const PLAYS = {
  steady: { name: '무난형' },
  charger: { name: '공격적 돌격형', retreat: 0.15, greedy: true, timid: false },
  careful: { name: '신중한 후방형', retreat: 0.45, timid: true },
  healbot: { name: '치유 집착', retreat: 0.35 },
  greedy: { name: '공격 욕심', greedy: true },
  aggro: { name: '도발 방패', retreat: 0.12, timid: false },
  afk: { name: '잠수', troll: true },
  wander: { name: '엉뚱한 곳 공격', troll: true },
  suicide: { name: '혼자 돌격', troll: true, retreat: 0, timid: false },
  late: { name: '늦게 합류', troll: true },
  chatter: { name: '수다만 떪', troll: true },
};
const TROLLS = ['afk', 'wander', 'suicide', 'late', 'chatter'];
// Their words (the party chat and bubbles, our guild's only) and the emoticon that goes with them.
const P_LINES = {
  server: ['뒤로 빠져요 제가 잡음', '필살 들어갑니다', '딜 미터기 보세요 ㅋ', '이 정도야 뭐', '제 대상 같이 쳐요', '장비빨 ㅋㅋ', '쫄지 말고 들어와요'],
  high: ['광역 들어가요', '집중 공격!', '스킬 쿨 돌았다', '좋아 밀어요', '치유사님 감사요'],
  newbie: ['이거 어떻게 해요?', '스킬 뭐 눌러요?', '처음 와봤어요 ㅎㅎ', '저 죽으면 살려주세요 ㅠ', '와 다들 세다…', '저 따라가면 돼요?'],
  charger: ['돌격!!', '들어가요!', '앞으로!', '밀어붙여!'],
  careful: ['뒤에서 칠게요', '무리하지 마요', '피 조심요', '천천히 가요'],
  healbot: ['힐 걱정 마세요', '피 빠지면 말해요', '제 근처로 오세요!', '힐 들어갑니다~'],
  greedy: ['딜 1등 가즈아', '막타는 내꺼', '딜량 보셈 ㅋ', '내 딜 어때?'],
  aggro: ['다 나한테 와!', '어그로 제가 끕니다', '탱 믿고 딜해요', '내 뒤로!'],
  afk: ['ㅈㅅ 잠수였음', '아 밥 먹고 옴', '어 벌써 시작함?', '잠깐 자리 비움'],
  wander: ['어 보스 어딨음?', '이쪽 아님?', '이거 맞나?', '여기 몹 많은데요'],
  suicide: ['나만 믿어!!', '혼자 쓸어버림', '돌격!!!', '아 또 죽었네 ㅋㅋ'],
  late: ['늦었습니다!', '지금 갑니다 ㅈㅅ', '어디로 가요?'],
  chatter: ['ㅋㅋㅋㅋㅋ', '오늘 뭐 먹지', '길마님 저 옷 샀어요', '다들 레벨 몇?', '이번 주 이벤트 뭐임?', '아 졸리다', '이따 사냥 갈 사람?', 'ㅎㅇㅎㅇ', '방금 렉 걸림 ㅋㅋ'],
};
const P_EMO = { server: 'gains', high: 'ready', newbie: 'what', chatter: 'hehe', afk: 'gone', wander: 'look', suicide: 'rage', healbot: 'cute', greedy: 'godgame', aggro: 'rage', late: 'really', charger: 'ready', careful: 'look' };
/** A name in its 급's style (the server's best wear theirs as a title; a 뉴비 a number). */
function styledName(tier, base) {
  // 절정고수: 무림의 이름 (천하·무림 앞에, 검신·대협·천존·마제 뒤에); 고수: 검객·무사·협객이 붙기도.
  if (tier === 'peak' || (tier === 'server' && Math.random() < 0.45)) return pick([`${base}검신`, `천하${base}`, `${base}대협`, `무림${base}`, `${base}천존`, `${base}마제`, `${base}`]);
  if (tier === 'high') return Math.random() < 0.5 ? pick([`${base}검객`, `${base}무사`, `${base}협객`, `${base}대장`]) : base;
  // 입문자: 초보·꼬마·아기, 또는 뒤에 숫자 (이름이 먼저 잡혀 있던 새내기).
  // (사람 명부 2026-12-10: 판의 절반이 초보·꼬마·아기로 시작해 만든 이름 같았다 — 넷에 하나만)
  if (tier === 'newbie') { const r = Math.random(); return r < 0.25 ? pick([`초보${base}`, `꼬마${base}`, `아기${base}`]) : r < 0.55 ? `${base}${10 + Math.floor(Math.random() * 90)}` : base; }
  return base;
}
/** The 전투력 of every fighter: each 문파 (or the 공격대) drawn by a make-up of its own, as a server's
 *  문파 differ: one with a lone 절정 over a crowd of 삼류, one strong all through its top, one whose
 *  1위 방패 and 2위 공격수 stand close, one of steady middles. Each fighter's 전투력 lies within its 급's
 *  band (AI_TIERS cp … top), so the gaps stay those of six 급 a few thousand apart. team → its list. */
const SIDE_MAKES = [
  // w: the share of each 급 (절정, 일류, 이류, 삼류, 하수, 입문); lead: fixed heads (급 and how close).
  // top: the 절정 at the ceiling (AI_MAX_CP, 최종 무기 at full stars) — one or two of the server's very best.
  // (사흉수 확장: 맨 앞에 초절정의 몫 — 초절정이 머리인 문파, 초절정 둘이 이끄는 군단)
  // (전투력 분포 2026-12-05: m — the make's lean on the field's middle (FIELD); w is the old fixed shares, kept for the raid's
  //  measure of its old crowd, raidCrowdK)
  { name: '절정 하나', m: 0.88, w: [0, 0, 0.16, 0.22, 0.27, 0.21, 0.14], lead: [['server', 'top']] },
  { name: '상위권 탄탄', m: 1.1, w: [0.03, 0.18, 0.27, 0.22, 0.16, 0.09, 0.05], lead: [['peak']] },
  { name: '쌍두마차', m: 0.93, w: [0, 0.04, 0.14, 0.24, 0.28, 0.18, 0.12], lead: [['server', 'pair'], ['server', 'pair']] },
  { name: '고른 문파', m: 1, w: [0.02, 0.09, 0.18, 0.24, 0.23, 0.14, 0.1] },
  { name: '삼류 중심', m: 0.85, w: [0, 0, 0.1, 0.24, 0.38, 0.18, 0.1], lead: [['server']] },
  { name: '절정 군단', m: 1.12, w: [0.06, 0.26, 0.26, 0.16, 0.12, 0.08, 0.06], lead: [['peak', 'top'], ['server', 'top']] },
  { name: '초절정 문파', m: 1.18, w: [0.12, 0.2, 0.22, 0.18, 0.14, 0.08, 0.06], lead: [['peak', 'top'], ['peak', 'pair']] },
];
// How much a guild's make (SIDE_MAKES) shows in its strength: its mean 전투력 over the field's, to this power.
const FLAVOUR = 0.12;
// 전투력 → strength, one rule for the hero and every AI fighter: (전투력 / the side's middle) to CP_EXP. At the square
// root a 절정 of 7.8만 struck only 1.5 times a 삼류 of 3.4만 and the spread of the kits (a 마도사's spread spell, a
// 무사's lone blade) hid it; at 0.75 it is 1.85 times.
// (전투력 분포 2026-12-05: 0.75 → 1.05 — with every guild drawn about the hero's the 전투력 within a guild lie closer (the middle 7~9만
//  under a ceiling of 12.36만, where it was 3.7만), and at 0.75 a 12만 초절정 was 1.24 times its guild's middle where it had been
//  2.4 times: at 1.05 it is 1.35 times, 2.6 times a 5만 member (1:1, life and blows, about 6.6 times) — the 고수 who takes on several.)
const CP_EXP = 1.05;
const specPw = (cp, meanCp) => Math.pow(cp / meanCp, CP_EXP);
// A raid: every raider by its 전투력 against the raid's own (RAID_CP: its rung, 멧돼지왕 1.2만 … 백두선인 6.4만), the hero
// alike (W.heroPw) — not against the hero's: a weak hero's raid was carried by raiders made stronger for it (×1.35) and
// its own blows were lifted to a hero's measure whatever its gear (a hero of 5천 was second of thirty-five on the boss
// of 선계). The raiders are the same crowd whatever the raid (their 급 sets how often they cast as well — gcd, kit —
// so raiders pulled toward a hard raid's rung made up for it: 선계 fell as fast as 멧돼지왕, balance runs).
const RAID_CP = level => cpScale(8000 + 2000 * level), RAID_EXP = 0.75; // (cpScale: 전투력 on the new scale)
const raidPwOf = (W, cp) => clamp(Math.pow(cp / W.raidCp, RAID_EXP), 0.3, 2.2);
const bandCp = t => { const T = AI_TIERS[t], lo = T.bot || T.cp, hi = T.top; return Math.exp(rnd(Math.log(lo), Math.log(hi))); };
/** The heads of a make (its lead), then the rest: by the old fixed shares (old: the raid's measure of its old crowd) or about
 *  the field's middle `mid` (FIELD). */
function sidePlan(n, make, mid, old, headK = 1) {
  const out = [];
  let pairCp = 0;
  for (const [t, how] of make.lead || []) {
    if (out.length >= n) break;
    // 쌍두마차: the second head within a few percent of the first.
    const cp = how === 'pair' && pairCp ? clamp(pairCp * rnd(0.93, 1.05), AI_TIERS[t].cp, AI_TIERS[t].top)
      : how === 'top' ? AI_TIERS[t].top * rnd(0.93, 1) : bandCp(t);
    if (how === 'pair') pairCp = pairCp || cp;
    out.push({ cp: cp * headK });
  }
  const left = n - out.length;
  if (old) {
    const sum = make.w.reduce((x, y) => x + y, 0);
    // The rest by the shares, rounded so they add up (the largest remainders first).
    const raw = make.w.map(w => w / sum * left), cnt = raw.map(Math.floor);
    const order = raw.map((r, i) => [r - cnt[i], i]).sort((x, y) => y[0] - x[0]);
    for (let k = 0; cnt.reduce((x, y) => x + y, 0) < left; k++) cnt[order[k % order.length][1]]++;
    TIER_ORDER.forEach((t, i) => { for (let j = 0; j < cnt[i]; j++) out.push({ cp: bandCp(t) }); });
  } else {
    const c = mid * (make.m || 1), top = AI_MAX_CP.shield;
    for (let i = 0; i < left; i++) {
      let cp = top + 1;
      // (past the ceiling drawn again: the fighters at the very top are the makes' heads and a few of the tail — at a pile of all
      //  that drew past it (×0.94~1) a field about a 12만 hero held four or five at the ceiling a guild, and a hero at it was 5th~11th of 35)
      for (let k = 0; k < 6 && cp > top; k++) { const z = gauss(); cp = c * Math.exp(z * (z < 0 ? FIELD.lo : FIELD.hi)); }
      if (cp > top) cp = top * rnd(FIELD.pile, 1); // (one of the server's best, at the ceiling: setPersona keeps it to its class's)
      const floor = headK < 1 ? FIELD.pkMin : FIELD.min; // (쟁·대항전 under a field low enough: its own 초보 too, pkMin)
      if (cp < floor) cp = floor * rnd(1, 1.3);
      out.push({ cp });
    }
  }
  shuffle(out);
  return out;
}
const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };
/** The field's middle (FIELD): the server's and the hero's, in logs; a raid's about its 권장 (its rung's for the older raids). */
function fieldMid(W) {
  const base = W.raid ? (W.recCp || W.raidCp || FIELD.mid) * FIELD.raid : FIELD.mid;
  // 쟁·대항전 (장비, PK, 성장 진단 2026-12-10): about a lower middle (pkMid) and less of the hero's (pkK), so the hero's place in
  // its guild climbs with its 전투력 — under the field at 5천 (pw about 0.45), its middle at 2.7만, near its top at 9만 and more
  // (about 1.75); at 0.62 about 6.5만 it stood still from 3.5만 to 9만 (0.92 … 1.09).
  const pk = !W.raid && !window.__warOldField, k = pk ? FIELD.pkK : FIELD.heroK;
  return Math.pow(pk ? FIELD.pkMid : base, 1 - k) * Math.pow(Math.max(5000, W.heroCp || base), k);
}
/** The field's middle 전투력 as the chat weighs the strong and the weak (banter.js, through its helpers): the guilds' drawn
 *  mean (W.fieldCp, applyPersonas); 무한장, drawn without a plan, the mean of its fighters'. (banter.js kept its own copy
 *  under the same name as fieldMid above, which is the middle the guilds are drawn about — not this.) */
function fieldMidOf(W) {
  if (W.fieldCp > 0) return W.fieldCp;
  let s = 0, n = 0;
  for (const b of W.bodies) if (b.cp > 0 && !b.troop && !b.cmdr) { s += b.cp; n++; }
  return n ? s / n : W.heroCp || 1;
}
const RIVAL = { over: 1.3, lo: 1.0, hi: 1.12 };
/** 숙적의 장부: 문파 이름 → { name, w (내가 쓰러뜨린 수), l (내가 쓰러진 수) } */
function rivalBook() { const P = A.progress(); return P.rivals || (P.rivals = {}); }
function fieldPlan(W, sizes) {
  const out = {};
  W.makes = {};
  W.fieldMid = fieldMid(W);
  for (const t of Object.keys(sizes).map(Number)) {
    const make = pick(SIDE_MAKES);
    W.makes[t] = make.name;
    // (쟁·대항전: the heads down with a field under FIELD.headMid — two 12만 heads in a guild of 12 held a 5천 hero at a fifth
    //  of its guild's middle and a 3.5만 one no higher than a 2만, whatever the field)
    out[t] = sidePlan(sizes[t], make, W.fieldMid, false, W.raid || window.__warOldField ? 1 : clamp(W.fieldMid / FIELD.headMid, 0.3, 1));
    if (W.raid) W.raidCrowdK = raidCrowdK(W, sizes[t], make);
    // 맞수 (전쟁 점검 2026-12-14, 사용자 "8만대인데 그냥 전장을 휩쓸고 다니고 죽지도 않음"): 판이 영웅을 따라 그려져도 영웅이 판 가운데의 1.3배를
    // 넘으면 영웅이 언제나 가장 센 몸이었다(사용자 세이브 8.6만: 판 가운데 약 5만). 그때는 적 문파마다 영웅과 맞먹는 맞수를 (쟁·통합 대항전 하나,
    // 대항전 둘) 세운다. 그들이 암살조를 이끌고(warHuntParty는 센 순), 에이스 맞대결에 나선다.
    if (t !== 0 && !W.raid && !W.muhan && (W.grand || W.heroCp > W.fieldMid * RIVAL.over) && out[t].length >= 4) {
      // (장안성: 문파장과 정예 하나, 둘. 하나였을 때 영웅 문파가 옥좌 난전을 거의 늘 이겼다)
      const n = W.jaeng ? 1 : 2, by = out[t].slice().sort((a, c) => c.cp - a.cp);
      for (let i = 0; i < n; i++) { by[i].cp = Math.max(by[i].cp, W.heroCp * rnd(RIVAL.lo, W.grand ? 1.15 : RIVAL.hi) * (i ? 0.92 : 1)); by[i].rival = true; } // (장안성: 문파장은 늘 영웅과 맞먹거나 위)
    }
  }
  return out;
}
/** A raid's crowd drawn about its 권장 is stronger than the old crowd the raid's life and blows were measured against (the
 *  six 급 by fixed shares, about 3.7만, raidPwOf 0.4~0.6 on the end raids): each raider's strength is taken × this — the old crowd's
 *  mean raidPwOf over the new crowd's, both for this make (a make's lean still shows) — so the raid is as hard as it was, the
 *  raiders stand among themselves and the hero by their 전투력, and the hero's own blows and life are its 전투력's (raidPwOf) as
 *  before. The contribution cap (heroCap) weighs the hero at its pw × this among them. */
function raidCrowdK(W, n, make) {
  const meanPw = old => { let s = 0, k = 0; for (let i = 0; i < 24; i++) for (const q of sidePlan(n, make, W.fieldMid, old)) { s += raidPwOf(W, Math.min(q.cp, AI_MAX_CP.other)); k++; } return s / Math.max(1, k); };
  return clamp(meanPw(true) / Math.max(0.05, meanPw(false)), 0.25, 1.5);
}
/** Every fighter of the war, raid or 「쟁」 its 급, gear, kit and way (called once its squads are made). */
function applyPersonas(W) {
  const G = A.G();
  W.heroCp = heroCpNow(G);
  // As many play badly on every side (two or three in a field of twenty and more, one in a small guild).
  const per = W.raid ? W.bodies.length : W.bodies.filter(b => b.cls && b.team === 0).length + 1;
  if (W.nTroll === undefined) W.nTroll = per >= 20 ? 2 + (Math.random() < 0.35 ? 1 : 0) : 1;
  const sideOf = team => W.bodies.filter(b => b.team === team && b.cls && !b.cmdr && !b.troop);
  const sides = W.raid ? [0] : teamsOf(W);
  const plans = fieldPlan(W, Object.fromEntries(sides.map(t => [t, sideOf(t).filter(b => !b.alt).length])));
  // The field's middle: the mean 전투력 of the guilds' own means (each guild's strength is taken from it, below).
  const means = sides.map(t => plans[t].length ? plans[t].reduce((x, q) => x + q.cp, 0) / plans[t].length : 0).filter(x => x > 0);
  const fieldCp = means.length ? means.reduce((x, y) => x + y, 0) / means.length : W.heroCp;
  W.fieldCp = fieldCp; // (고수 견제: topK)
  for (const team of sides) {
    const list = sideOf(team);
    const own = list.filter(b => !b.alt);
    const plan = plans[team];
    own.forEach((b, i) => { setPersona(W, b, plan[i]); if (plan[i] && plan[i].rival) b.rival = true; });
    // 숙적 (신규 2026-12-14): 문파마다 맞수 첫째는 판을 넘어 같은 이름으로 돌아오고, 그와의 전적이 남는다 (progress.rivals[문파])
    if (team !== 0) {
      const R = rivalBook(), gn = W.teams[team] && W.teams[team].name, first = own.filter(b => b.rival).sort((a, c) => c.cp - a.cp)[0];
      if (first && gn) { const r = R[gn]; if (r && r.name) first.name = r.name; else R[gn] = { name: first.name, w: 0, l: 0 }; first.nemRival = gn; }
    }
    for (const b of list) if (b.alt) setPersona(W, b, { alt: true });
    // Strength: each by its 전투력 against its side's middle (to CP_EXP: 1.5만 against 3만 is 0.6×),
    // the side as a whole a little toward the hero's (a weak hero's 문파 carries it, a top hero's
    // leans on it; ×0.8 … ×1.35), as before the field's own balance (전장 보정) on the foe.
    if (own.length && W.raid) {
      // (A raid: each by its own 전투력 against the raid's, the hero the same way — raidPwOf.)
      for (const b of list) { b.pw = raidPwOf(W, b.cp) * (W.raidCrowdK || 1); b.maxHp = b.hp = W.refHp * fighterHpK(b.role, b.cls) * b.pw * (1 - (b.starLean || 0)) * aiStyleHp(b); }
      W.heroPw = raidPwOf(W, W.heroCp);
    } else if (own.length) {
      const meanCp = own.reduce((x, b) => x + b.cp, 0) / own.length;
      const ind = own.map(b => specPw(b.cp, meanCp)), mi = ind.reduce((x, y) => x + y, 0) / ind.length;
      // (The field as a whole toward the hero, as before; a guild's own make — 상위권 탄탄, 삼류 중심 … — only a
      // little over or under the field (FLAVOUR): each guild by its own mean against the hero, 상위권 탄탄
      // (4.1만) met 삼류 중심 (3.1만) 10% stronger in blows and life alike, the same make winning most wars.)
      // (Its floor 0.8 → 0.85 with the strong hero falling now: its guild no longer leaned on an untouchable hero.)
      const sideK = clamp(Math.pow(fieldCp / W.heroCp, 0.35), 0.85, 1.35) * Math.pow(meanCp / fieldCp, FLAVOUR) * (team !== 0 && !W.raid ? W.foeK || 1 : 1);
      // (쉼 없는 싸움 2026-12-05: the life by lifeK — steeper than the blows, the weak fall fast to the strong)
      own.forEach((b, i) => { b.pw = ind[i] / mi * sideK; b.maxHp = b.hp = W.refHp * fighterHpK(b.role, b.cls) * lifeK(b.pw) * (1 - (b.starLean || 0)) * aiStyleHp(b); });
      // The hero by the same rule, as one of its guild (heroCap: its credit kept to what a fighter of its 전투력 earns);
      // the player's other classes too.
      if (team === 0) {
        W.heroPw = specPw(W.heroCp, meanCp) / mi * sideK;
        W.heroSideK = sideK;
        for (const b of list) if (b.alt && b.cp) { b.pw = Math.pow(b.cp / meanCp, CP_EXP) / mi * sideK; b.maxHp = b.hp = W.refHp * fighterHpK(b.role, b.cls) * lifeK(b.pw); }
      }
    }
    warmKitFx(W);
    if (team !== 0 && own.some(b => b.rival)) {
      const rv = own.filter(b => b.rival);
      const R = rivalBook()[W.teams[team].name], rec = R && R.w + R.l ? `, 나와의 전적 ${R.w}승 ${R.l}패` : '';
      A.later(4 + team * 2.5, () => { if (!W.over) A.herald(rec ? `숙적 ${rv[0].name}` : `${W.teams[team].name}의 맞수`, rv.map(r => `${r.name} ${(r.cp / 10000).toFixed(1)}만`).join(', ') + rec, 'red', { pri: 5, snd: 'boss', ms: 2800 }); });
    }
    for (const b of own) setPlay(W, b, defaultPlay(b));
    // The ones who play badly: not a squad's leader nor the hero's own healer.
    const cand = own.filter(b => !b.leader && !b.pocket && b.role !== 'tank');
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    const kinds = shuffled(TROLLS);
    for (let i = 0; i < Math.min(W.nTroll, cand.length); i++) setPlay(W, cand[i], kinds[i]);
  }
  peopleBind(W); // (사람 명부: each fighter someone of its guild's roster, its name and voice)
  rankTitles(W);
  partsOf(W);
  titlesOf(W);
}
// 칭호 (titles.js AI_TITLES, 2026-12-01): every fighter may wear one by its 급 — the 초절정 always (their own, crimson), the 절정
// most often (the players' gold ones), the lower seldom and plainer; in 통합 대항전 a guild's first (초절정·절정) the 옥새 상점's
// two now and then. The 초절정·절정 titles are not worn twice on one field. The hero wears its own (game.js wornTitle).
// Over the head only the notable (drawBody: aceTitle); every one on the boards, the result and the moments (tn).
function titlesOf(W) {
  const used = new Set();
  const draw = (tier, b) => {
    const T = AI_TITLES[tier];
    if (!T || Math.random() >= T.p) return null;
    const rare = tier === 'peak' || tier === 'server', free = rare ? T.list.filter(t => !used.has(t)) : T.list;
    const t = pick(free.length ? free : T.list);
    if (rare) used.add(t);
    return t;
  };
  for (const b of W.bodies) if (b.cls && !b.cmdr && !b.troop) { b.title = b.alt ? null : draw(b.tier, b); b.titleSeal = false; }
  if (W.grand) {
    for (const team of teamsOf(W)) {
      const top = W.bodies.filter(b => b.team === team && b.cls && !b.cmdr && !b.troop && !b.alt && topTier(b.tier)).sort((a, b) => (b.cp || 0) - (a.cp || 0));
      const G1 = AI_GRAND_TITLES.first, G2 = AI_GRAND_TITLES.second, r = Math.random();
      if (top[0] && r < G1.tiger + G1.seal) {
        const tiger = r < G1.tiger && !used.has('백호성의 패자');
        top[0].title = tiger ? '백호성의 패자' : '옥새의 주인';
        top[0].titleSeal = true;
        if (tiger) used.add('백호성의 패자');
      }
      if (top[1] && Math.random() < G2.seal) { top[1].title = '옥새의 주인'; top[1].titleSeal = true; }
    }
  }
  if (W.hero) W.hero.title = A.heroTitle ? A.heroTitle() : null;
}
/** A name with its title before it, for the chat and the moments ("「검성」 천하무영"). */
const tn = b => (b && b.title ? `「${b.title}」 ${b.name}` : b ? b.name : '');
/** Whether a fighter's title is drawn over its head: the notable only (an ace, a 초절정·절정, an 옥새 title's wearer). */
// (전투력 분포 2026-12-05: with the field about the hero's, half a late field is 절정 — over the head the 초절정 and a guild's top three by 전투력 of them)
const aceTitle = b => !!(b.title && (b.ace || b.mhId || b.tier === 'peak' || (b.tier === 'server' && b.rank && b.rank <= 3) || b.titleSeal));
// 칭호: each guild's five strongest by 전투력 (the hero among them) wear a star by the name, coloured
// by rank (1 금, 2 은, 3 동, 4 보라, 5 하늘). In a raid the whole 공격대 is ranked as one.
const RANK_COL = ['#ffd040', '#e8eef8', '#e0904a', '#d08aff', '#7fd0ff'];
function rankTitles(W) {
  for (const team of W.raid ? [0] : teamsOf(W)) {
    const list = W.bodies.filter(b => b.team === team && b.cls && !b.cmdr && !b.troop && b.cp);
    if (team === 0 && W.hero) list.push(W.hero);
    const cpOfB = b => (b.hero ? W.heroCp : b.cp) || 0;
    list.sort((a, b) => cpOfB(b) - cpOfB(a));
    for (const b of list) b.rank = 0;
    list.slice(0, 5).forEach((b, i) => { b.rank = i + 1; });
  }
  // (전투력 분포 2026-12-05: the hero's place by 전투력 in its guild always, with the guild's spread — not only in its top five)
  const sp = spreadOf(W, 0);
  if (sp) A.say(`서열: ${W.raid ? '공격대' : '문파'} 전투력 ${sp.place}위/${sp.n}${W.hero.rank ? ' ★' : ''} (${manCp(sp.lo)}~${manCp(sp.hi)}, 중간 ${manCp(sp.mid)})`, 'sys');
}
/** 전투력 in 만, as the boards say it (7.6만, 12.3만). */
const manCp = cp => `${(Math.round(cp / 1000) / 10).toFixed(1)}만`;
/** A guild's (or the 공격대's) 전투력: least, middle, most, and the hero's place in it (team 0). */
function spreadOf(W, team) {
  const cps = W.bodies.filter(b => b.team === team && b.cls && !b.cmdr && !b.troop && b.cp).map(b => b.cp);
  if (team === 0 && W.hero && W.heroCp) cps.push(W.heroCp);
  if (!cps.length) return null;
  cps.sort((a, b) => b - a);
  return { lo: cps[cps.length - 1], hi: cps[0], mid: cps[Math.floor(cps.length / 2)], n: cps.length, place: team === 0 && W.heroCp ? 1 + cps.filter(c => c > W.heroCp).length : 0 };
}
/**
 * 강화: each fighter's pieces at a ★ of their own (1 … STAR_MAX, as the hero's), drawn about its 급's middle (AI_TIERS.star)
 * and tuned with its kit (game.js aiKitFor), so a 급 holds both a ★2 sword on a ★5 coat and the other way round. (장비 기준
 * 전투력 2026-12-07: its 전투력 is its kit's own, the ★ in it — no more a band moved by STAR_CP.) The weapon's ★ over the
 * armour's leans it to the blow, the other way to life (STAR_LEAN a ★).
 */
const STAR_LEAN = 0.04;
function aiStars(b) {
  b.starLean = (b.stars.weapon - b.stars.armor) * STAR_LEAN;
}
// ---- 장비 성향 (전체 난이도·수급·성능 재조정 2026-11-29, 사용자 "이러한 성향은 동료나 적의 스타일에도 녹여져 있어야") ----
// Each AI fighter (raid, 대항전, 쟁) leans one way, as the hero's gear does (game.js STYLE): by its role, then by chance. Its 전투력 is
// its 급's as before (AI_MAX_CP untouched); the way moves its life against its knack for stepping out of red (b.dodge) and its
// mending's wait, about even over a guild (the shares × the numbers ≈ 1 on life). Stats only — no targeting or way of play here
// (b.gearStyle is the tag for war AI behaviour to read: the 쟁 AI's roles are another work's).
//   방어: life ×1.12, dodge −0.04 (it stands in it) · 회피: life ×0.92, dodge +0.08 ·
//   서포트: healers' wait ×0.88 · 밸런스: as before.
export const AI_STYLE = {
  tank: { name: '방어형', hp: 1.12, dodge: -0.04 },
  dodge: { name: '회피형', hp: 0.92, dodge: 0.08 },
  support: { name: '서포트형', hp: 1, heal: 0.88 },
  balance: { name: '밸런스형', hp: 1 },
  // (2026-12-12 사용자 "방어·서포트·전투·유틸 장비 … 유저도 각각의 특색에 맞게 여러 타입이 나와야": 공격형은 몸을 내주고 세게 치고,
  //  유틸형은 기술이 빨리 돈다. 전투력은 그대로, 나눠 가질 뿐)
  strike: { name: '공격형', hp: 0.88, dmg: 1.12 },
  util: { name: '유틸형', hp: 0.96, cd: 0.86 },
  // the shares by role: [tank, dodge, support, balance, strike, util]
  by: { tank: [0.6, 0, 0, 0.25, 0, 0.15], healer: [0, 0, 0.6, 0.2, 0, 0.2], support: [0.1, 0.15, 0.35, 0.2, 0, 0.2], dps: [0.1, 0.25, 0, 0.25, 0.28, 0.12] },
};
const AI_STYLE_KEYS = ['tank', 'dodge', 'support', 'balance', 'strike', 'util'];
const aiStyleHp = b => (b.gearStyle && AI_STYLE[b.gearStyle] ? AI_STYLE[b.gearStyle].hp : 1);
function aiStyleOf(b) {
  const w = AI_STYLE.by[b.role] || AI_STYLE.by.dps, keys = AI_STYLE_KEYS;
  let r = Math.random();
  for (let i = 0; i < keys.length; i++) { if ((r -= w[i] || 0) < 0) return keys[i]; }
  return 'balance';
}
function setPersona(W, b, slot) {
  const heroCp = W.heroCp;
  let tier, promo, lv, kit = null;
  if (slot.alt) {
    // The player's own other class: its own level and 승급, its own gear as it is.
    promo = A.promo ? A.promo(b.cls.id) : 0;
    lv = b.lv;
    tier = tierByCp(cpOf(clamp(lv / 6, 1, 9), promo, lv));
  } else {
    // (장비 기준 전투력 2026-12-07, 사용자 "모든 AI들 장비 기준으로 전투력"): the curve's draw (fieldPlan) is the target; the
    // fighter wears a kit found for it (aiGear → game.js aiKitFor: gear, ★, 승급, level, cards) and its 전투력 is that kit's own
    // (cpOfKit, the hero's rule), what its gear and ★ say. A 무한장 player brings its own kit (slot.kit, its roster's).
    kit = slot.kit || aiGear(W, b.cls, Math.min(aiMaxCp(b.cls), slot.cp));
    tier = tierByCp(kit.cp);
    promo = kit.promo;
    lv = kit.lv;
  }
  const T = AI_TIERS[tier];
  // (The player's other class: the 전투력 the game shows for it, its gear and 승급 as they are.)
  const altCp = slot.alt && A.combatPower ? A.combatPower(b.cls) : 0;
  Object.assign(b, { tier, promo, lv, skl: rint(T.sl), cp: altCp || kit.cp, gcd: T.gcd, ultCd: T.ult, healCd: T.heal });
  if (!slot.alt) {
    b.gear = kit.gear;
    b.stars = { ...kit.stars };
    b.kit0 = { lv: kit.lv, promo: kit.promo, cards: kit.cards, stars: b.stars, gear: kit.gear, want: Math.round(slot.cp || 0) }; // (살펴보기, tests: the kit its 전투력 is)
    b.name = styledName(tier, b.name);
    aiStars(b);
    // Its strength against the hero's (전장 보정 keeps a little of the pull toward the field).
    const rel = clamp(Math.pow(b.cp / heroCp, CP_EXP), 0.45, 2.2);
    b.pw = (1 + (rel - 1) * 0.85) * (b.team !== 0 && !W.raid ? W.foeK || 1 : 1);
    b.maxHp = b.hp = W.refHp * fighterHpK(b.role, b.cls) * b.pw;
  }
  b.gearDesc = b.stars ? `${b.gear.wName}${b.gear.lookSt && b.gear.lookSt.weapon && !b.gear.weaponSp ? '' : ` ★${b.stars.weapon}`}, ${b.gear.aName} ★${b.stars.armor}` : b.gearDesc || (b.gear && b.gear.desc) || (slot.alt ? '내 장비' : '일반 장비');
  b.yvKey = null;
  b.dodge = clamp(b.dodge + T.dodge, 0.3, 0.98);
  if (!slot.alt) {
    const st = AI_STYLE[b.gearStyle = aiStyleOf(b)];
    b.dodge = clamp(b.dodge + (st.dodge || 0), 0.3, 0.98);
    if (st.hp !== 1 && b.maxHp) b.maxHp = b.hp = b.maxHp * st.hp; // (applyPersonas sets it again, aiStyleHp in)
    if (st.heal) b.healCd = (b.healCd || 3.2) * st.heal;
    b.gearDesc += `, ${st.name}`;
  }
  b.skill = clamp(b.skill + T.edge, 0.45, 1.4);
  b.lagK = rnd(0.2, 2.6) / b.skill;
  b.party = partyKit(b.cls, lv);
  b.skills = aiKit(b.cls, promo, lv, b.skl, T.n);
  b.style = warStyle(W, b);
  b.timid = timidOf(W, b);
}
function defaultPlay(b) {
  const r = Math.random(), ranged = b.kit.range > 1;
  if (b.role === 'tank') return r < 0.45 ? 'aggro' : r < 0.65 ? 'charger' : 'steady';
  if (b.role === 'healer') return r < 0.45 ? 'healbot' : r < 0.7 ? 'careful' : 'steady';
  if (b.role === 'support') return r < 0.35 ? 'careful' : r < 0.55 ? 'greedy' : 'steady';
  if (ranged) return r < 0.35 ? 'greedy' : r < 0.6 ? 'careful' : r < 0.72 ? 'charger' : 'steady';
  return r < 0.4 ? 'charger' : r < 0.6 ? 'greedy' : r < 0.7 ? 'careful' : 'steady';
}
function setPlay(W, b, play) {
  const P = PLAYS[play];
  b.play = play;
  b.greedy = P.greedy !== undefined ? P.greedy : b.greedy;
  if (P.timid !== undefined) b.timid = P.timid;
  b.retreatK = P.retreat;
  b.aggro = play === 'aggro';
  if (play === 'suicide') { b.dodge = 0.3; b.style = W.raid ? 'obj' : 'diver'; }
  if (play === 'late') b.lateT = rnd(35, 65);
  if (play === 'afk') { b.afkAt = rnd(8, 30); b.afkUntil = b.afkAt + rnd(25, 45); }
  if (play === 'chatter') b.chatty = 1;
}
/** The share of its life at which a fighter backs off (its way's, else its role's as before). */
function retreatAt(b, tank, other) { return b.retreatK !== undefined ? b.retreatK : b.role === 'tank' ? tank : other; }
/** A healer's 기원 wait: its 급's (3.2 s before), a 힐 집착 sooner. Each mends as much less, so the mending a minute holds. */
function healWait(b) { return (b.healCd || 3.2) * (b.play === 'healbot' ? 0.85 : 1) * MEND_TUNE.cd; }
// 기원 (사용자 "도사 외에는 본인만, 도사 치유만 범위적", healfx 2026-11-29 · warrank): a 도사's 기원 mends its allies (one, or the
// crowd near), any other class's its caster alone — the hero's (game.js) and the war's fighters' alike. The AI's healers are
// 도사 (makeBody), the player's other classes take no healer's place unless a 도사 (raidSetup); one left of another class
// (a tank's or a 책사's own 기원) mends itself. Its mending as the hunt's: MEND_TUNE (data.js) — each wait ×cd, each mend ×heal.
const mendsAll = b => !!(b && b.cls && b.cls.id === 'poet');
const mendable = (W, b) => (mendsAll(b) ? W.alive[b.team] : [b]);

/** A fighter's kit about a 전투력 (game.js aiKitFor: the gear, ★, 승급, level and cards whose 전투력 lands nearest it), its look
 *  out of the few its class and 급 share (W.looks: two a class and 급, three from the 이류 up — their frames made once): the 입문자
 *  the plainest, the 일류 up the 전설·조합 and the 초절정·절정 the 사신수·심연·태초·사흉수·불멸 용무기·용무기 단계 at high ★, as the
 *  ladder's rank of the target asks. Names, glow and 코디 are put on a look once. → the kit ({ gear, stars, lv, promo, cards, cp }). */
const AI_GLOW = { dragon: '#7fe8ff', taecho: '#ffd75a', abyss: '#ff3a1a', cheong: '#3f9dff', jujak: '#ff7a2a' };
function aiGear(W, cls, want) {
  const c = cls.id, tier = tierByCp(want), key = c + ':' + tier;
  const pool = (W.looks = W.looks || {})[key] = W.looks[key] || [];
  const top = topTier(tier), mid3 = top || tier === 'high' || tier === 'upper';
  // (the plainer 급 go bare-headed or cloakless now and then, as before)
  const skip = tier === 'newbie' ? 0.75 : tier === 'low' || tier === 'mid' ? 0.4 : 0;
  const wear = ['weapon', 'armor', 'shield', 'helmet', 'cape'].filter(k => !((k === 'helmet' || k === 'cape') && Math.random() < skip));
  const kit = A.aiKitFor(c, want, Math.random, { pool, poolMax: mid3 ? 3 : 2, top, grade: mid3 ? 2 : 0, cos: AI_TIERS[tier].step, wear, tier: A.kitTierOf(want) });
  const gear = kit.gear;
  if (gear.wName) return kit;
  // The look's names and glow, once (살펴보기, 명단: each with its wearer's own ★).
  const sp = gear.weaponSp && SPECIAL[gear.weaponSp], dragon = !sp && gear.lookSt && gear.lookSt.weapon;
  const nm = kind => (gear[kind + 'Sp'] && SPECIAL[gear[kind + 'Sp']] ? specialName(SPECIAL[gear[kind + 'Sp']], c) : gearName(c, kind, gear[kind])) || (kind === 'weapon' ? '무기' : '갑옷');
  gear.wName = dragon ? dragonName(c, dragon) : nm('weapon');
  gear.aName = nm('armor');
  if (top || tier === 'high') {
    // the top weapons glow round their bearer (서버 최강급: 용무기·태초·심연·사신수·심판의낫·사흉수·용무기 백)
    const fam = dragon ? 'dragon' : sp && sp.rarity ? (sp.taecho ? 'taecho' : 'abyss') : sp && sp.id === 'cr_sinsu_cheong' ? 'cheong' : sp && sp.id === 'cr_sinsu_jujak' ? 'jujak' : null;
    gear.glow = sp && sp.id === 'cr_sh_dragon' ? '#ff4a2a' : sp && sp.id === 'cr_baek_special' ? '#ffffff' : sp && sp.id === 'cr_judge_weapon4' ? '#1a0a20'
      : sp && sp.id === 'cr_judge_weapon3' ? '#b0100a' : sp && sp.craft && sp.craft.sahyung ? '#c08aff' : (top || dragon >= 8) && fam ? AI_GLOW[fam] : undefined;
    if (!gear.glow) delete gear.glow;
  }
  gear.desc = `${gear.wName}, ${gear.aName}`;
  return kit;
}
/** A fighter's layers: its gear's as the hero's are worn (yGearVariants), the top weapons' own laid over. */
function aiVariants(cls, gear) {
  const yv = A.yGearVariants(cls, gear || {});
  // (용무기 백, 2026-12-06: its paint — ★5 the white 제십, a class with no GM 백 its pearl 제구 — carried in the look and its key
  //  (a 제십 fighter's frames are not a 백 ★5's), laid on the weapon's sheets when its frames are made: composeFrame)
  const bz = yv && gear && gear.weaponSp && A.baekDress ? A.baekDress(cls, gear) : null;
  if (bz) yv.dz = { pal: bz.pal, tint: bz.tint };
  const L = gear && gear.aiLayer, H = A.M().yhero2 && A.M().yhero2[cls.id];
  if (!yv || !L || !H) return yv;
  for (const [kind, v] of Object.entries(L)) {
    if (!H.layers[kind] || !H.layers[kind][v]) continue;
    yv[kind] = v;
    if (kind === 'weapon') { if (H.layers.wback && H.layers.wback[v]) yv.wback = v; else delete yv.wback; }
  }
  return yv;
}

// The skills a fighter casts: its class's attacks up to its 승급 (the strongest few, of different
// kinds where it can), its power or haste and its guard. Each on its own wait (the hero's at its 단,
// AI_CD slower), AI_GCD between any two; plain blows between.
const AI_ATK = new Set(['spell', 'strike', 'spell4', 'nova', 'cleave', 'line', 'screen', 'slash', 'blink']);
const AOE_KINDS = new Set(['screen', 'nova', 'cleave', 'line', 'spell4']);
const AI_CD = 1.25;
// A skill's blow in the field's units: SK_K × its wait^0.7 (a long wait a heavy blow), less on
// each of a spread's victims; the plain blows between at BASIC_K of what they were (the skills
// take their place: the AI's damage a minute stays about as it was, measured).
const SK_K = 1.75, SK_AOE = 0.62, BASIC_K = 0.6;
function aiKit(cls, promo, lv, sl, n) {
  const def = id => (A.tierDef ? A.tierDef(id) : SK[id]);
  const mine = [];
  for (const [id] of skOfCls(cls.id)) {
    const d = def(id);
    if (!d || d.cls !== cls.id || (d.promo || 0) > promo || (d.req || 1) > lv + 4 || d.hpCost || d.kind === 'ult' || d.kind === 'none') continue;
    if (d.evolved && sl < 8) continue;
    mine.push([id, d]);
  }
  const atk = mine.filter(([, d]) => AI_ATK.has(d.kind) && !isMend(d) && (d.dmg || 0) > 0)
    .sort((a, b) => (b[1].promo || 0) - (a[1].promo || 0) || (b[1].dmg || 0) - (a[1].dmg || 0));
  const pickd = [], kinds = new Set();
  const nAtk = Math.max(1, n - 1);
  for (const e of atk) if (pickd.length < nAtk && !kinds.has(e[1].kind)) { kinds.add(e[1].kind); pickd.push(e); }
  for (const e of atk) if (pickd.length < nAtk && !pickd.includes(e)) pickd.push(e);
  const out = pickd.map(([id, d]) => {
    const aoe = AOE_KINDS.has(d.kind) || (d.radius || 0) >= 1 || (d.count || 1) >= 2;
    const cd = Math.max(1.3, (d.cd || 3) * Math.pow(0.93, sl - 1) * AI_CD);
    return { id, kind: aoe ? 'aoe' : 'single', cd, k: Math.pow(clamp(d.cd || 2, 1, 8), 0.7) * (aoe ? SK_AOE : 1), r: d.kind === 'screen' ? 2.2 : 1.5, d };
  });
  // Its own power (or haste), then its guard, if it has room.
  const buff = mine.filter(([, d]) => d.kind === 'buff' && (d.buff === 'power' || d.buff === 'haste')).sort((a, b) => (b[1].promo || 0) - (a[1].promo || 0))[0];
  if (buff && out.length < n) out.push({ id: buff[0], kind: 'buff', cd: Math.max(10, (buff[1].cd || 12) * AI_CD), d: buff[1] });
  const shield = mine.filter(([, d]) => d.kind === 'buff' && (d.buff === 'shield' || d.buff === 'guard'))[0];
  if (shield && out.length < n + 1) out.push({ id: shield[0], kind: 'shield', cd: Math.max(12, (shield[1].cd || 14) * AI_CD), d: shield[1] });
  return out;
}
/** The sheets a fighter's skill draws from (the hero's cast of it at the fighter's 단: game.js skillSheets). */
function aiSkillFx(b, id) {
  return SK[id] ? A.skillSheets(id, b.skl || 1) : [];
}
/** How many sheets the field's kits draw from (a test's count: they load as fighters come near, nearKitFx). */
function warmKitFx(W) {
  const seen = new Set();
  for (const b of W.bodies) for (const s of b.skills || []) for (const fx of aiSkillFx(b, s.id)) seen.add(A.M().fx[fx].src || fx);
  W.kitFx = seen.size;
  W.kitFxAt = 0;
}
/** Twice a second: the kits' pictures of the fighters in view or about to be loaded ahead (off
 *  the main thread) while the effects' budget has room — what is about to be cast in view is in when
 *  it is cast; one cast before it is in shows the caster's cue and its blow without the picture. */
function nearKitFx(W) {
  const G = A.G();
  if (G.t < (W.kitFxAt || 0)) return;
  W.kitFxAt = G.t + 0.5;
  const c = window.__warCam, x = c ? c[0] : G.player.x, y = c ? c[1] : G.player.y, mx = A.VW() / 2 + 120, my = A.VH() / 2 + 120;
  const ids = new Set();
  for (const b of W.bodies) {
    if (b.dead || !b.skills || Math.abs(b.x - x) > mx || Math.abs(b.y - y) > my) continue;
    for (const s of b.skills) for (const fx of aiSkillFx(b, s.id)) ids.add(fx);
  }
  if (ids.size && A.fxWarmRoom && !window.__fxAll) A.fxWarmRoom(ids); // (엔드게임 3차: only what fits the room)
  else if (ids.size && A.fxRoom()) A.fxWarm(ids);
}
/** One skill of the fighter's turn, if one is ready and it suits; true when it cast. */
/** 진영 무공 (2026-12-12 사용자 "AI들한테도 다 적용되는 사항이지?"): 4차 이상으로 문파가 정파·사파에 선 AI는 그 진영의 공격 무공 하나
 *  (천강진기·천뢰신공 / 흡성대법·혈마강림 가운데 차수가 닿는 가장 높은 것)와, 6차 이상이면 힘 무공 (금강불괴 / 천마해체대법) 을 기술 칸에 더 든다.
 *  그림은 영웅이 쓰는 것과 같은 계열별 그림 (castAs 안에서 G.cls 가 그 AI의 직업이라 game.js mugongFx 가 계열을 고른다). */
function sideKit(W, b) {
  const sd = b.sideWant !== undefined ? b.sideWant : W.sides && b.team >= 0 && !b.troop && !b.hero && (b.promo || 0) >= 4 ? W.sides[b.team] || '' : '';
  b.sideK = sd;
  // (진영 파생·문파 절기는 제 진영 것만: aiKit 는 진영을 모르고 정파·사파 파생을 다 넣었다)
  if (b.skills) b.skills = b.skills.filter(x => !x.d.derive || x.d.derive === sd);
  if (!sd || !b.skills) return;
  const sl = b.skl || 1, mine = Object.entries(SK).filter(([, d]) => d.side === sd && d.cls === 'all' && (d.promo || 0) <= b.promo);
  const atk = mine.filter(([, d]) => AI_ATK.has(d.kind) && (d.dmg || 0) > 0).sort((x, y) => (y[1].promo || 0) - (x[1].promo || 0))[0];
  if (atk) {
    const [id, d] = atk, aoe = AOE_KINDS.has(d.kind) || (d.radius || 0) >= 1 || (d.count || 1) >= 2;
    b.skills.push({ id, kind: aoe ? 'aoe' : 'single', cd: Math.max(1.3, (d.cd || 3) * Math.pow(0.93, sl - 1) * AI_CD), k: Math.pow(clamp(d.cd || 2, 1, 8), 0.7) * (aoe ? SK_AOE : 1), r: d.kind === 'screen' ? 2.2 : 1.5, d });
  }
  const pw = mine.find(([, d]) => d.kind === 'buff' && d.buff === 'power');
  if (pw && !b.skills.some(x => x.kind === 'buff')) b.skills.push({ id: pw[0], kind: 'buff', cd: Math.max(10, (pw[1].cd || 12) * AI_CD), d: pw[1] });
}
/** 진영 오의 (game.js ougiFill 과 같은 셈): 때릴 때마다 0.25초에 한 칸, SIDE_OUGI.max 칸이 차면 dur 초 동안 오의 (주는 피해 ×dmg, 받는 피해 ×taken),
 *  끝나고 cool 초는 차지 않는다. 그림은 원수에게만 (drawBody: 모두에게 그리면 눈이 아프다). */
function ougiFillAI(W, b) {
  const G = A.G(), O = SIDE_OUGI[b.sideK];
  if (!O || b.ougiT > G.t || (b.ougiCool || 0) > G.t || G.t - (b.ougiF || 0) < 0.25) return;
  b.ougiF = G.t;
  b.ougiG = (b.ougiG || 0) + 2; // (AI는 영웅보다 드물게 친다: 한 대에 두 칸, 40칸이면 스무 대쯤)
  if (b.ougiG < O.max) return;
  b.ougiG = 0;
  b.ougiT0 = G.t;
  b.ougiT = G.t + O.dur;
  b.ougiCool = b.ougiT + O.cool;
  if (onScreen(b) && Math.random() < 0.6) shout(W, b, O.name);
}
function castSkills(W, b, t, many, big) {
  const G = A.G();
  if (b.sideK === undefined) sideKit(W, b);
  if (!b.skills || !b.skills.length || G.t < (b.gcdT || 0)) return false;
  if (b.role === 'healer' && (b.play === 'healbot' || (t && t.kind === 'boss' && Math.random() < 0.4))) return false;
  const sk = b.sk || (b.sk = {});
  const haste = b.hasteT > G.t ? 0.65 : 1;
  for (const s of b.skills) {
    if (G.t < (sk[s.id] || 0)) continue;
    if (s.kind === 'shield' && hpk(b) > 0.6) continue;
    if (s.kind === 'buff' && (b.powT > G.t || b.hasteT > G.t)) continue;
    // A spread spell where it spreads (a crowd, the gate, a boss), else the single blows.
    if (s.kind === 'aoe' && !(many >= 2 || big) && b.skills.some(x => x.kind === 'single' && G.t >= (sk[x.id] || 0))) continue;
    if (movesSelf(s.d) && holdsZone(W, b)) continue; // (돌격 잠금: one holding a point keeps to it — the next one tried)
    sk[s.id] = G.t + s.cd * rnd(0.9, 1.15) * haste * (b.gearStyle === 'util' ? AI_STYLE.util.cd : 1) * (b.cdK || 1);
    b.gcdT = G.t + b.gcd * (b.role === 'healer' ? 1.7 : 1) * (b.play === 'chatter' ? 2 : 1) * rnd(0.85, 1.2) * haste;
    // (nothing in the hero's reach of it — a blink with no foe ahead —: not cast, the next one tried)
    if (castSkill(W, b, t, s)) return true;
    sk[s.id] = G.t + 0.5;
    b.gcdT = G.t;
  }
  return false;
}
function castSkill(W, b, t, s) {
  const G = A.G(), d = s.d, name = spellName(s.id, b.lv);
  const CS = W.castStat || (W.castStat = { cast: 0, vis: 0, shown: 0, nofx: 0 });
  if (s.kind === 'buff' || s.kind === 'shield') {
    if (s.kind === 'shield') b.shield = Math.max(b.shield || 0, G.t + 3);
    else if (d.buff === 'haste') b.hasteT = G.t + Math.min(5, d.duration || 4);
    else { b.powT = G.t + Math.min(5, d.duration || 4); b.powK = 1 + Math.min(0.3, (d.power || 0.4) * 0.4); }
    if (onScreen(b) && fxOk() && aiCast(W, b, s.id, { at: t })) { cue(b, 0.75); CS.shown++; }
    tally(b, s.kind === 'shield' ? 'buff' : s.kind);
    CS.cast++;
    if (Math.random() < 0.4) shout(W, b, name);
    sound(W, b, 'skill_' + s.id, 'buff');
    pose(b, 'cast');
    return true;
  }
  const n = W.U * b.pw * SK_K * s.k * (t.gate ? (s.kind === 'aoe' ? 1.6 : 1.1) : 1) * (b.skK || 1);
  // 같은 기술은 같은 그림 · 이펙트=판정: the hero's own cast of the skill at the fighter's 단 (aiCast) — its pictures, their
  // size and place, and what it strikes (a spread one: the first three struck in full, more sharing their blow).
  // (On a boss the pictures of a whole raid land on the same few tiles: a few at a time there, the
  // rest struck unseen with the caster's cue; drawn over each other they were most of a phone's frame.)
  const seen = W.duel ? true : (onScreen(b) || onScreen(t)) && (t.kind !== 'boss' || A.fxBudget('aiBoss', roomFx(8))) && fxOk(s.kind === 'aoe'); // (대회 1:1: 상대의 기술은 늘 보인다)
  const went = aiCast(W, b, s.id, { at: t, n, draw: seen, onHit: (e, k) => { if (k === 3 && !W.raid && Math.random() < 0.5) { scatterFrom(W, t, s.r); burstAt(W, t); } } });
  if (!went) return false;
  tally(b, s.kind);
  CS.cast++;
  if (onScreen(b) || onScreen(t)) CS.vis++;
  if (seen) { cue(b, s.kind === 'aoe' ? 1 : 0.75); CS.shown++; } else CS.nofx++;
  if (window.__aiProbe) window.__aiProbe({ id: s.id, kind: s.kind, by: b, seen }); // test
  if (Math.random() < (W.duel ? 0.55 : topTier(b.tier) ? 0.5 : 0.3)) shout(W, b, name);
  sound(W, b, 'skill_' + s.id, 'spell');
  pose(b, blowPose(b, true));
  return true;
}
/** A blow under an AI picture that stays `life` s: [[delay, share], …] — at once when it is soon gone, else half at
 *  once and the rest in beats about every 0.4 s while it stays (a phone's worth: never more than four). */
function aiBeats(life) {
  const span = life - 0.25;
  if (!(span > 0.9)) return [[0, 1]];
  const m = Math.min(4, Math.max(2, Math.round(span / 0.4))), out = [[0, 0.5]];
  for (let i = 1; i <= m; i++) out.push([(i * span) / m, 0.5 / m]);
  return out;
}
/** Test counters: what each fighter cast (kinds as the 'before' build counted them). */
function tally(b, k) { const T = b.tally || (b.tally = {}); T[k] = (T[k] || 0) + 1; }

/** The ones who play badly, before they think as the rest: true when this thought was theirs. */
function trollThink(W, b) {
  const pl = b.play;
  if (!pl || !PLAYS[pl].troll) return false;
  const G = A.G();
  if (pl === 'late') {
    if (W.t < b.lateT) { b.dest = W.raid ? W.camp : W.teams[b.team].spawn; b.target = null; return true; }
    if (!b.joined) { b.joined = true; personaTalk(W, b, true); }
    return false;
  }
  if (pl === 'afk') {
    if (W.t >= b.afkAt && W.t < b.afkUntil && b.state !== 'retreat') {
      b.dest = null;
      b.target = null;
      if (!b.afkSaid) { b.afkSaid = true; emo(b, 'gone'); }
      return true;
    }
    if (W.t >= b.afkUntil) {
      b.afkAt = W.t + rnd(30, 60);
      b.afkUntil = b.afkAt + rnd(20, 40);
      b.afkSaid = false;
      personaTalk(W, b, true);
    }
    return false;
  }
  if (pl === 'chatter') {
    if (Math.random() < 0.04) personaTalk(W, b);
    return Math.random() < 0.4;
  }
  if (pl === 'wander') {
    if (W.t > (b.wanderUntil || 0)) {
      b.wanderUntil = W.t + rnd(6, 11);
      b.wanderTo = Math.random() < 0.55 ? snap(W, rnd(2, W.map.cols - 3), rnd(2, W.map.rows - 3)) : null;
      if (b.wanderTo && Math.random() < 0.3) personaTalk(W, b);
    }
    if (!b.wanderTo) return false;
    b.dest = Math.abs(b.wanderTo[0] - b.tx) + Math.abs(b.wanderTo[1] - b.ty) > 1 ? b.wanderTo : null;
    const t = nearest(W, b, b.kit.range + 0.5);
    if (t) act(W, b, t);
    else if (!b.dest && Math.random() < 0.15) pose(b, blowPose(b, true)); // swinging at the air
    return true;
  }
  if (pl === 'suicide') {
    b.state = 'go';
    if (W.raid) return false; // (it stands in front of the boss and never steps back)
    const foes = teamsOf(W).filter(x => x !== b.team), ft = W.teams[b.goTeam !== undefined ? b.goTeam : (b.goTeam = pick(foes))];
    const goal = ft.cmd && !ft.cmd.dead ? ft.cmd : { tx: ft.spawn[0], ty: ft.spawn[1] };
    if (Math.abs(goal.tx - b.tx) + Math.abs(goal.ty - b.ty) > 3) {
      b.dest = [goal.tx, goal.ty];
      const t = nearest(W, b, b.kit.range + 0.5);
      if (t) act(W, b, t);
      return true;
    }
    return false;
  }
  return false;
}
/** A fighter's own words by its 급 and way (our guild's only; bubbles near the hero, a line in the chat). */
function personaTalk(W, b, must = false) {
  if (!b.play || b.team !== 0) return;
  const P = PLAYS[b.play];
  // (대사 은행: the troll ways their own rows, everyone else the bank's by persona and class; P_LINES kept for a way the bank lacks)
  const pool = P.troll ? (Ln.has('war.play.' + b.play) ? '@war.play.' + b.play : P_LINES[b.play]) : '@war.idle';
  if (!pool) return;
  const key = P.troll ? b.play : b.tier;
  chat(W, b, 'p' + b.id, pool, { every: b.play === 'chatter' ? 7 : 26, p: must ? 1 : 0.7, must, gap: 6, filler: !must, emo: Math.random() < 0.45 ? P_EMO[b.play] || P_EMO[key] : null });
}
/** A glow round the best weapons (태초 gold, 심연 red, 사신수 blue/fire, 용무기 cyan): one kept picture a colour. */
const glowPics = new Map();
function drawGlow(ctx, b, col) {
  let pic = glowPics.get(col);
  if (!pic) {
    pic = document.createElement('canvas');
    pic.width = pic.height = 64;
    const g = pic.getContext('2d'), gr = g.createRadialGradient(32, 32, 3, 32, 32, 32);
    gr.addColorStop(0, col + 'cc');
    gr.addColorStop(0.5, col + '55');
    gr.addColorStop(1, col + '00');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    glowPics.set(col, pic);
  }
  const G = A.G(), a = 0.7 + 0.25 * Math.sin(G.t * 4 + b.id);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  ctx.drawImage(pic, Math.round(b.x - 34), Math.round(b.y - 62), 68, 68);
  ctx.restore();
}
/** The 급 and spec of a body for the boards (the hero's from its own 전투력 and 승급). */
function specOf(W, b) {
  if (b.hero) {
    const cp = W.heroCp || (A.combatPower ? A.combatPower(A.G().cls) : 0), tier = tierByCp(cp);
    return { tier, cp, promo: W.tier !== undefined ? W.tier : A.promo ? A.promo(A.G().cls.id) : 0, lv: A.G().player.lvl, play: '나', gear: '내 장비' };
  }
  if (!b.tier) return null;
  return { tier: b.tier, cp: b.cp, promo: b.promo, lv: b.lv, sl: b.skl, play: PLAYS[b.play] ? PLAYS[b.play].name : '', gear: b.gearDesc || '' };
}
/** Test: every fighter's persona and spec (and, at the end, what it did). */
function aiPersonas() {
  const G = A.G(), W = G && G.war;
  if (!W) return null;
  return W.bodies.filter(b => b.cls).map(b => ({
    name: b.name, team: b.team, cls: b.cls.name, role: b.role, tier: b.tier, play: b.play, lv: b.lv, promo: b.promo, sl: b.skl, cp: b.cp, pw: +(b.pw || 1).toFixed(2),
    hp: Math.round(b.maxHp / W.refHp * 100) / 100, kit: (b.skills || []).map(s => SK[s.id] ? SK[s.id].name : s.id), gear: b.gearDesc, glow: b.gear && b.gear.glow || null,
    dmg: Math.round(b.stats.dmg / (W.refHp / 22)), heal: Math.round(b.stats.heal / (W.refHp / 22)), deaths: b.stats.deaths, alive: Math.round(b.aliveT || 0), tally: b.tally || {},
  })).concat([{ hero: true, cp: W.heroCp, t: W.t, refU: W.refHp / 22, heroDmg: Math.round(W.hero.stats.dmg / (W.refHp / 22)), heroBoss: Math.round((W.hero.stats.boss || 0) / (W.refHp / 22)) }]);
}

// ------------------------------------------------ words: the chat and the bubbles

/**
 * A fighter speaks: a bubble over its head (drawn near the hero, by the 말풍선 setting) and, when
 * it is near the hero or in its squad and the chat is not busy, a line in the party chat. Each
 * kind of line has its own wait, the guild's lines are a few seconds apart, and a quiet one
 * speaks less.
 */
function chat(W, b, kind, lines, o = {}) {
  const G = A.G();
  if (!b || b.dead || b.team !== 0 || !lines.length) return false;
  const kinds = W.chatK || (W.chatK = {});
  if (G.t - (kinds[kind] || -99) < (o.every || 14)) return false;
  if (!o.must && Math.random() > (o.p === undefined ? 1 : o.p) * (0.4 + 0.6 * (b.chatty || 0.5))) return false;
  if (G.t - (b.talked || -99) < 6) return false;
  // (사람 명부: small talk waits for a quiet moment — the chat ran a line every 1.3 s, people talk in bursts round what happens)
  if (o.filler && G.t - (W.lastLine || -99) < FILLER_GAP) return false;
  kinds[kind] = G.t;
  b.talked = G.t;
  const text = wline(b, lines, o.ctx);
  if (!text) return false;
  const near = d2(b, W.hero) < 14 || b.squad === W.hero.squad;
  if (o.emo) emo(b, o.emo);
  if (speak(W, b, text, { say: near && G.t - (W.chatT || -99) >= (o.gap || 3.5), chatT: true, last: true, follow: true }) && W.diag) W.diag.lines = (W.diag.lines || 0) + 1;
  return true;
}
const FILLER_GAP = 7;
/** One of the official emoticons over a fighter (the 말풍선 setting hides them). */
function emo(b, key) {
  const G = A.G();
  if (!A.settings().bubbles || !A.M().emote || !A.M().emote[key]) return;
  if (b.emo && G.t - b.emo.t < 2.2) return;
  b.emo = { key, t: G.t };
}
function drawEmo(b, y) {
  const G = A.G(), e = b.emo;
  if (!e || !A.settings().bubbles) return;
  const age = G.t - e.t, def = A.M().emote && A.M().emote[e.key], im = A.images[`emote/${e.key}.png`];
  if (age > 2.2 || !def || !im || !im.width) return;
  const ctx = A.ctx, f = Math.floor((age * 1000) / def.dur) % def.n, s = 40 * (0.6 + 0.4 * Math.min(1, age / 0.12));
  ctx.save();
  ctx.globalAlpha = age < 1.9 ? 1 : Math.max(0, 1 - (age - 1.9) / 0.3);
  ctx.drawImage(im, f * 64, 0, 64, 64, Math.round(b.x - s / 2), Math.round(y - s), Math.round(s), Math.round(s));
  ctx.restore();
}
/** A few of the guild answer the hero's call, one after another. */
function answers(W, who, lines, n) {
  const G = A.G();
  const pool = shuffle(who.filter(b => !b.dead)).slice(0, n);
  pool.forEach((b, i) => A.later(rnd(0.5, 1.2) + i * rnd(0.6, 1.4), () => {
    if (W.over || b.dead) return;
    b.talked = -99;
    speak(W, b, wline(b, lines), { say: i === 0 || Math.random() < 0.5, chatT: true });
    if (Math.random() < 0.4) emo(b, pick(['ready', 'bros', 'gains']));
  }));
}

// ------------------------------------------------ orders as each one hears them

/**
 * The order a fighter acts on: its squad's, or the hero's lead when it follows the hero; a new
 * one heard after its own moment (some at once, some seconds late), so a squad does not turn in
 * lockstep.
 */
function myOrder(W, b) {
  const G = A.G(), sq = b.squad;
  let o = sq.order || { x: W.teams[b.team].spawn[0], y: W.teams[b.team].spawn[1], kind: 'hold' };
  if (b.team === 0 && following(W, b)) o = W.lead.order;
  if (!b.ord) { b.ord = o; return o; }
  // (Once it follows the hero, it keeps up with it.)
  const far = b.ord.kind !== o.kind || (o.kind !== 'follow' && Math.abs(b.ord.x - o.x) + Math.abs(b.ord.y - o.y) > 6);
  if (far) {
    const p = b.pend;
    if (!p || p.kind !== o.kind || Math.abs(p.x - o.x) + Math.abs(p.y - o.y) > 6) { b.pend = o; b.ordAt = G.t + (b.lagK || 0.5) * rnd(0.4, 1) * (o.kind === 'follow' ? 0.6 : 1); }
    // A call of the hero's is heard sooner.
    if (G.t < b.ordAt && !(o.kind === 'follow' && W.callUntil > G.t && G.t > b.ordAt - 1.2)) return b.ord;
  }
  b.pend = null;
  b.ord = o;
  return o;
}
function following(W, b) {
  const G = A.G(), L = W.lead;
  if (!L || !L.on || !L.order) return false;
  if (b.squad === W.hero.squad) return b.heed > 0.12 || W.callUntil > G.t;
  return b.followT > G.t;
}

// ------------------------------------------------ the hero leads

/** Where the hero is heading with purpose: a point not ours, the cart, the enemy's 진영대장 or gate, the boss. */
function heroObjective(W) {
  const G = A.G(), p = G.player;
  const near = (x, y, r) => hypot(p.tx - x, p.ty - y) <= r;
  if (W.grand) return grandObjective(W);
  if (W.raid || W.jaeng) {
    const bs = W.boss;
    if (bs && near(bs.tx, bs.ty, 7)) return { x: bs.tx, y: bs.ty, kind: 'boss' };
    if (W.seals) for (const f of W.seals) if (f.owner !== 0 && near(f.x, f.y, 4)) return { x: f.x, y: f.y, kind: 'flag', f };
    return null;
  }
  if (W.flags) for (const f of W.flags) if (f.owner !== 0 && near(f.x, f.y, 4)) return { x: f.x, y: f.y, kind: 'flag', f };
  if (W.mode === 'escort' && W.cart && near(W.cart.tx, W.cart.ty, 4)) return { x: W.cart.tx, y: W.cart.ty, kind: 'cart' };
  const ec = W.teams[1].cmd;
  if (ec && !ec.dead && near(ec.tx, ec.ty, 7)) return { x: ec.tx, y: ec.ty, kind: 'cmdr' };
  if (W.gate && !W.gateDown && W.gate.team === 1 && near(W.gate.tx, W.gate.y1 + 1, 4)) return { x: W.gate.tx, y: W.gate.y1 + 1, kind: 'gate' };
  const es = W.teams[1].spawn;
  if (near(es[0], es[1], 12)) return { x: p.tx, y: p.ty, kind: 'deep' };
  return null;
}

/**
 * Once a second: is the hero leading? It is when it calls (집결), when it stands on an objective
 * of the enemy's or walks off with purpose away from where its squad was sent (not when it walks
 * home). Its squad follows (bar one now and then), allies near join in by their own will; a
 * squad keeping a point stays unless called.
 */
function heroLead(W) {
  const G = A.G(), p = G.player, h = W.hero, sq = h.squad;
  const L = W.lead || (W.lead = { on: false, trail: [], order: null, onT: 0, pend: 0, stillT: 0, lastWant: 0, n: 0 });
  L.trail.push([p.tx, p.ty]);
  if (L.trail.length > 5) L.trail.shift();
  // The hero fallen on the way: those following go on to where it was heading a while.
  if (G.dead && L.on && !W.over) {
    if (!L.deadT) L.deadT = G.t + (L.objKind === 'move' ? 4 : 10);
    if (G.t < L.deadT) return;
  }
  L.deadT = 0;
  if (G.dead || W.over || (W.countdown || 0) > 0) { if (L.on) { L.on = false; L.off = 'dead'; } L.pend = 0; return; }
  const called = W.callUntil > G.t;
  const base = sq.order;
  const sp = W.teams[0].spawn;
  const dBase = base ? Math.abs(p.tx - base.x) + Math.abs(p.ty - base.y) : 0;
  const dHome = Math.abs(p.tx - sp[0]) + Math.abs(p.ty - sp[1]);
  const t0 = L.trail[0];
  const moved = Math.abs(p.tx - t0[0]) + Math.abs(p.ty - t0[1]);
  const homeward = dHome < Math.abs(t0[0] - sp[0]) + Math.abs(t0[1] - sp[1]) - 2;
  const obj = heroObjective(W);
  if (moved > 0) L.stillT = G.t;
  const lazy = G.t - L.stillT > 25 && !obj;     // stood about long, nowhere in particular
  const want = called || (!W.raid && dHome > 7 && !homeward && !lazy && (obj ? dBase > 3 : dBase > 7 && (moved >= 4 || (L.on && dBase > 5))))
    || (W.raid && !homeward && !lazy && dBase > 6 && (moved >= 4 || (L.on && dBase > 4)) && (!W.boss || d2(h, W.boss) > 5));
  if (want) { L.lastWant = G.t; if (!L.pend) L.pend = G.t; } else L.pend = 0;
  const go = want && (called || obj || G.t - L.pend >= 1);
  const face = [Math.sign(W.teams[1].spawn[0] - p.tx), Math.sign(W.teams[1].spawn[1] - p.ty)];
  if (L.on && !go && (homeward || dBase <= 3 || lazy || G.t - L.lastWant > 4)) { L.on = false; L.off = homeward ? 'home' : dBase <= 3 ? 'base' : lazy ? 'lazy' : 'want'; }
  if (go || L.on) {
    if (L.on && obj) L.objKind = obj.kind;
    const at = obj && obj.kind === 'flag' ? [obj.x, obj.y] : [p.tx, p.ty];
    const prev = L.order;
    // Kept still while the hero is within a few tiles of it (a new spot each step was a new
    // path for every follower).
    if (!prev || !L.on || Math.abs(prev.x - at[0]) + Math.abs(prev.y - at[1]) > 2) L.order = { x: at[0], y: at[1], kind: 'follow', obj: null, face };
  }
  if (go) {
    if (!L.on) {
      L.on = true;
      L.onT = G.t;
      L.n++;
      L.objKind = obj ? obj.kind : called ? 'call' : 'move';
      const mates = sq.members.filter(m => !m.hero && !m.dead);
      const lines = W.raid ? ['같이 가요!', '따라갈게요', 'ㄱㄱ'] : !obj ? ['어디 가요? 따라감', '같이 가요!', 'ㄱㄱ 따라갑니다'] : obj.kind === 'flag' ? ['거점 먹으러 가요!', '같이 먹어요 ㄱㄱ', '따라갈게요!']
        : obj.kind === 'cmdr' ? ['대장 잡으러 가요?', '따라갑니다!'] : obj.kind === 'cart' ? ['수레 붙어요!', '같이 밀어요'] : ['같이 가요!', '따라갈게요'];
      if (!called && mates.length) chat(W, pick(mates), 'follow', lines, { every: 20, p: 0.8, emo: Math.random() < 0.5 ? 'ready' : null });
    }
    // Allies near (not those keeping a point) join by their own will, each asked once a lead.
    const r = called ? 14 : obj ? 9 : 6;
    for (const b of W.alive[0]) {
      const ask = L.n * 1000 + Math.floor(G.t / 10) + (called ? 0.5 : 0);
      if (b.hero || b.troop || b.cmdr || b.gate || b.squad === sq || b.leadAsk === ask || b.followT > G.t) continue;
      if (Math.abs(b.tx - p.tx) + Math.abs(b.ty - p.ty) > r) continue;
      if (b.squad.keep && !called) continue;
      b.leadAsk = ask;
      if (Math.random() < b.heed * (called ? 1.2 : obj ? 0.8 : 0.5)) b.followT = G.t + rnd(14, 26);
    }
  }
  if (W.diag) W.diag.leadT = (W.diag.leadT || 0) + (L.on ? 1 : 0);
}

/** The 집결 key (대항전·레이드): the hero calls those near to follow it. */
function heroCall() {
  const G = A.G(), W = G && G.war;
  if (!W || W.over || G.dead || (W.countdown || 0) > 1) return;
  if (G.t - (W.callT || -99) < 6) return;
  W.callT = G.t;
  W.callUntil = G.t + 22;
  const p = G.player;
  const text = pick(W.raid ? ['다들 이쪽으로 모여요!', '모여요!'] : ['따라와요!', '모여요! 같이 가요', '여기로 모여요!']);
  G.bubble = { text, t: G.t };
  A.say(`${W.hero.name}: ${text}`, 'party');
  W.chatT = G.t;
  heroLead(W);
  const near = W.alive[0].filter(b => !b.hero && !b.troop && !b.cmdr && !b.gate && Math.abs(b.tx - p.tx) + Math.abs(b.ty - p.ty) <= 14);
  answers(W, near.filter(b => following(W, b)), '@war.follow', 2);
  if (W.diag) W.diag.calls = (W.diag.calls || 0) + 1;
}

// ------------------------------------------------ 대항전 지휘 선택 (data.js WAR_COMMANDS)
// Once a minute (from 0:20) the hero is asked how the guild fights the next minute: 돌격 (every
// squad on the enemy's objective), 수비 (half of them on ours), 우회 (two squads round the side) or
// 집결 (everyone to the hero). The panel does not stop the war; left unanswered for twelve seconds
// the guild's commander goes on as it was. What the minute brought (kills and the score) is told in
// the chat and shown on the results.

/** The commands of this war (통합 대항전 its own: GRAND_COMMANDS; 수문 집중 only while a gate stands). */
function cmdTable(W) { return W && W.grand ? GRAND_COMMANDS : WAR_COMMANDS; }
function cmdChoices(W) {
  const T = cmdTable(W);
  return Object.entries(T).filter(([, c]) => !(c.gateOnly && W.grand && gateFallen(W)));
}
/** What a command means in this war's mode (the panel's small line). */
function cmdDesc(W, kind) {
  if (W.grand) return grandCmdDesc(W, kind);
  const att = W.mode === 'siege' ? W.attacker === 0 : W.mode === 'escort' ? W.attacker === 0 : true;
  const m = {
    capture: { charge: '내 곁(12칸)의 적 거점에 전원', hold: '우리 거점 지키기, 한 분대 길목 매복', flank: '두 분대가 옆길로 돌아 다른 거점', rally: '나를 따라' },
    commander: { charge: '적 진영대장 돌격', hold: '우리 대장 곁 수비, 한 분대 매복', flank: '옆길로 돌아 대장 기습', rally: '나를 따라' },
    escort: att ? { charge: '수레 앞으로 밀기', hold: '수레 곁 지키기', flank: '앞길 미리 정리', rally: '나를 따라' } : { charge: '수레로 요격', hold: '길목에서 막기', flank: '앞길 매복', rally: '나를 따라' },
    siege: att ? { charge: '성문 총공격', hold: '물러나 정비', flank: '성문 양옆 공격', rally: '나를 따라' } : { charge: '쪽문으로 전원 출격', hold: '전원 성문 안 수비', flank: '근접만 쪽문 출격, 양옆 막기', rally: '나를 따라' },
  }[W.mode] || {};
  return m[kind] || cmdTable(W)[kind].desc;
}
function warCommands(W, dt) {
  const G = A.G();
  const C = W.cmds || (W.cmds = { next: 20, ask: null, cur: null, log: [] });
  if ((W.countdown || 0) > 0 || W.over) return;
  if (C.cur && W.t >= C.cur.until) cmdEnd(W, C);
  // (2026-12-13 2차 점검: "문파 지휘관이 판단합니다" 하고는 아무 지휘도 하지 않아, 고르지 않은 1분 동안 우리 문파만 손을 놓았다 —
  //  현무전 공성에서 우리 쪽 성문 공격이 판 끝까지 32% 남던 까닭 하나. 이제 지휘관이 정말 고른다: autoCmd)
  if (C.ask && W.t >= C.ask.until) { C.ask = null; cmdPanel(W); const k = autoCmd(W); if (k && warCommand(k) && (W.cmds.cur.auto = true)) A.say(`[지휘] 선택이 없어 문파 지휘관이 「${cmdTable(W)[k].name}」${particle(cmdTable(W)[k].name, '을')} 골랐습니다 (자동: 대열, 지휘 사기 없음)`, 'sys'); else A.say('[지휘] 선택이 없어 문파 지휘관이 판단합니다', 'sys'); }
  if (!C.ask && !C.cur && W.t >= C.next && W.left > 25) {
    C.ask = { at: W.t, until: W.t + WAR_COMMAND_PICK };
    C.next = W.t + WAR_COMMAND_EVERY;
    cmdPanel(W);
    A.say(`[지휘] 다음 1분, 문파를 어떻게 움직일까요? (${cmdChoices(W).map(([, c]) => c.name).join(', ')})`, 'sys');
  }
  if (C.ask) {
    const el = document.getElementById('wc-left');
    const n = Math.max(0, Math.ceil(C.ask.until - W.t));
    if (el && el.textContent !== String(n)) el.textContent = n;
  }
}
/** What the guild's own commander picks when the hero does not: the push the moment calls for. */
function autoCmd(W) {
  const ks = cmdChoices(W).map(([k]) => k), has = k => ks.includes(k);
  let k = 'charge';
  if (W.mode === 'siege' && W.attacker !== 0 && !W.gateDown) k = 'flank'; // (수성: 근접만 쪽문으로 나가 막기)
  else if (W.mode === 'siege' && W.attacker !== 0 && W.gateDown) k = 'hold';
  else if (W.mode === 'capture' && W.score[0] > W.score[1] + 20) k = 'hold';
  return has(k) ? k : ks[0];
}
function cmdPanel(W) {
  const el = document.getElementById('war-cmd'), C = W.cmds;
  if (!el) return;
  if (!C || !C.ask || W.over) { el.hidden = true; el.innerHTML = ''; return; }
  el.innerHTML = `<div class="wc-h">지휘 선택: 다음 1분 (<span id="wc-left">${WAR_COMMAND_PICK}</span>초)</div><div class="wc-row">${cmdChoices(W)
    .map(([k, c]) => `<button data-wcmd="${k}" title="${c.desc}">${c.name}<small>${cmdDesc(W, k)}</small></button>`).join('')}</div>`;
  el.querySelectorAll('[data-wcmd]').forEach(b => { b.onclick = e => { e.stopPropagation(); warCommand(b.dataset.wcmd); }; });
  // (4차 분석 #5: 1분마다 12초씩 화면 한가운데를 가렸다. 처음 본 한 번만 가운데, 그다음은 전술 키(#war-tac) 왼쪽의 세로 칸)
  const st = A.settings(), side = !!st.warCmdSeen;
  el.classList.toggle('side', side);
  el.style.left = el.style.right = el.style.top = '';
  el.hidden = false;
  if (!side) { st.warCmdSeen = true; A.saveSettings(); return; }
  const tac = document.getElementById('war-tac'), r = tac && !tac.hidden ? tac.getBoundingClientRect() : null;
  const vw = innerWidth, vh = innerHeight, h = el.offsetHeight;
  const right = r && r.width ? vw - r.left + 6 : 8;
  const top = Math.max(48, Math.min(r && r.width ? r.top : vh * 0.3, vh - h - 96));
  el.style.right = right + 'px';
  el.style.top = top + 'px';
}
/** The hero's choice (the panel's keys, or window.__warCmd(kind)). */
function warCommand(kind) {
  const G = A.G(), W = G && G.war;
  if (!W || W.raid || W.jaeng || W.over || !cmdTable(W)[kind] || (W.grand && !cmdChoices(W).some(([k]) => k === kind))) return false;
  const C = W.cmds || (W.cmds = { next: 20, ask: null, cur: null, log: [] });
  if (C.cur) cmdEnd(W, C);
  C.ask = null;
  cmdPanel(W);
  const def = cmdTable(W)[kind];
  C.cur = { kind, at: W.t, until: W.t + WAR_COMMAND_EVERY - 6, kills: W.teams.map(t => t.kills), score: W.score.slice(), prog: progressNow(W) };
  C.next = C.cur.until + 4;
  const sq = W.teams[0].squads;
  // 우회: the last two squads (not the hero's) go round; 집결: all follow the hero.
  for (const q of sq) q.flank = false;
  if (kind === 'flank') sq.filter(q => q !== W.hero.squad).slice(-2).forEach(q => { q.flank = true; });
  // 수비 (2026-11-28): one of the squads kept back lies in wait on the enemy's way in (squadTactics' 매복, asked at once).
  for (const q of sq) q.ambushAsk = false;
  if (kind === 'hold' && W.mode !== 'siege') {
    const a = sq.filter((q, i) => q !== W.hero.squad && i % 2 === 0).pop();
    if (a) { a.ambushAsk = true; if (W.sqs && W.sqs[0]) W.sqs[0].ambushT = 0; }
  }
  // (주작전 수비의 우회 '앞길 매복': the first flanker lies in wait on the road ahead of the cart.)
  if (kind === 'flank' && W.mode === 'escort' && W.attacker !== 0) {
    const a = sq.find(q => q.flank);
    if (a) { a.ambushAsk = true; if (W.sqs && W.sqs[0]) W.sqs[0].ambushT = 0; }
  }
  if (kind === 'rally') {
    W.callUntil = G.t + (C.cur.until - W.t);
    W.callT = G.t;
    for (const b of W.alive[0]) if (!b.hero && !b.troop && !b.cmdr && !b.gate && !b.carry) b.followT = G.t + (C.cur.until - W.t);
    heroLead(W);
  }
  if (W.grand) grandCmdStart(W, C.cur);
  else commandOrders(W);
  const text = { charge: '전원 돌격! 밀어붙여요!', hold: '수비! 우리 쪽 지켜요!', flank: '두 분대 옆으로 돌아요! 기습!', rally: '전원 나한테 모여요!',
    gate: '전원 우리 문으로! 부숴요!', relic: '보물 먼저! 다 보물로!', altar: '전원 단상으로! 원 안에 서요!', check: '앞선 문파 끊어요!' }[kind];
  G.bubble = { text, t: G.t };
  A.say(`[지휘] ${def.name}: ${cmdDesc(W, kind)}. ${def.desc}`, 'party');
  A.banner(`지휘: ${def.name}`);
  const near = W.alive[0].filter(b => !b.hero && b.squad && b.squad.leader === b);
  answers(W, near, '@war.follow', 2);
  return true;
}
// ------------------------------------------------ 전술: the hero's own keys in a war (집중 · 총공격 · 후퇴)
// (2026-11-28) A war fought by itself was won or lost by the dice whatever the player did: the minute's command was
// worth a tenth either way and nothing else the hero did reached its guild. Three keys of the hero's own, each with its
// cooldown, each worth something only when used at the right moment:
// - 집중: the foe the hero picks (its healer, the weakest, the 진영대장 near it) is the target of every ally near it for
//   8 s, struck 50% harder — a fight's numbers turned by a kill made at once rather than blows spread over five;
// - 총공격: the allies about the hero strike 35% harder, take 25% less and walk a fifth quicker for 12 s — wasted on an
//   empty field, decisive when both sides are in;
// - 후퇴: the allies about the hero fall back (toward our camp) for 8 s, taking 35% less and mending 4% a second —
//   a lost fight left alive rather than fed one by one.
// Shown: the keys' seconds, the focus ring over the foe, a ring under each ally in a 총공격 or 후퇴, the HUD's line;
// and the results (what each brought: kills for and against while it lasted).
const TACTICS = {
  focus: { name: '집중', cd: 8, sec: 8, k: 1.5, r: 12, tip: '내 곁의 적 하나(치유사, 약한 적, 대장 우선)를 주변 12칸 아군 모두가 8초 동안 노린다 (그 적에게 피해 +50%)' },
  surge: { name: '총공격', cd: 30, sec: 12, k: 1.35, taken: 0.75, speed: 1.2, r: 12, tip: '내 주변 12칸 아군: 12초 동안 공격 +35%, 받는 피해 −25%, 이동 +20%' },
  regroup: { name: '후퇴', cd: 40, sec: 8, taken: 0.65, mend: 0.04, r: 14, tip: '내 주변 14칸 아군이 우리 쪽으로 물러나 8초 동안 받는 피해 −35%, 초당 체력 4% 회복' },
  // (2차 개편 PK, 2026-12-13: a hold chained on the hero was waited out; PK games give one key that breaks it)
  escape: { name: '탈출', cd: 40, sec: 2, r: 0, tip: '기절, 마비, 빙결, 둔화를 바로 풀고 2초 동안 상태이상에 걸리지 않는다' },
};
const ESCAPE_STS = ['stun', 'para', 'freeze', 'slow', 'silence'];
function tacOf(W) { return W.tac || (W.tac = { at: {}, focus: null, surge: null, regroup: null, log: [], uiT: 0 }); }
function tacWait(W, kind) { const T = tacOf(W), at = T.at[kind]; return at === undefined ? 0 : Math.max(0, TACTICS[kind].cd * (1 - gk(W, 'tactic')) - (A.G().t - at)); }
/** A guild's 문파 기술 (ours: league.js guildK, read at the war's start: W.gk; the others': foeGuildK by our 경지, W.gkT). */
function gk(W, id, team = 0) { const t = team === 0 ? W.gk : W.gkT && W.gkT[team]; return (t && t[id]) || 0; }
function foeKills(W) { return W.teams.reduce((a, t, i) => a + (i === 0 ? 0 : t.kills), 0); }
/** The foe the hero would call: near it, its healer and the weakest and a 대장 first. */
function tacPick(W) {
  const G = A.G(), p = G.player;
  let best = null, bs = 1e9;
  for (const e of foesOf(W, 0)) {
    if (e.gate || e.dead || !(e.hp > 0) || unseenHid(e) || e.troop || (campSafe(W) && inCamp(W, e))) continue;
    const d = hypot(e.tx - p.tx, e.ty - p.ty);
    if (d > 7) continue;
    const s = d - (e.role === 'healer' ? 2.5 : 0) - (1 - hpk(e)) * 4 - (e.cmdr ? 4 : 0) - (e.carry ? 2 : 0) - (e.relic ? 5 : 0) - (e.hero ? 1 : 0);
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}
/** The hero's tactic (the keys, or window.__warTac(kind)); false when it cannot be used now. */
function warTactic(kind) {
  const G = A.G(), W = G && G.war;
  const def = TACTICS[kind];
  if (!W || W.raid || W.over || !def || G.dead || (W.countdown || 0) > 1 || W.aiOnly) return false;
  if (tacWait(W, kind) > 0) return false;
  const T = tacOf(W), p = G.player, now = G.t;
  if (kind === 'escape') {
    const held = ESCAPE_STS.filter(k => p.sts && p.sts[k] && p.sts[k].until > now);
    if (!held.length) { A.say('[전술] 탈출: 걸린 상태이상이 없습니다', 'warn'); return false; }
    for (const k of held) delete p.sts[k];
    W.heroHoldImm = Math.max(W.heroHoldImm || 0, now + def.sec);
    W.escapeT = now + def.sec;
    T.at[kind] = now;
    A.floatText(p.x, p.y - 78, '탈출!', '#9ad8ff', true);
    A.say('[전술] 탈출: 상태이상을 풀었습니다', 'party');
    if (W.diag) (W.diag.tac = W.diag.tac || {})[kind] = (W.diag.tac[kind] || 0) + 1;
    tacKeys(W, true);
    return true;
  }
  const who = new Set(W.alive[0].filter(b => !b.troop && !b.gate && !b.cmdr && !b.dead && hypot(b.tx - p.tx, b.ty - p.ty) <= def.r));
  let text, what;
  if (kind === 'focus') {
    const e = tacPick(W);
    if (!e) { A.say('[전술] 집중: 7칸 안에 노릴 적이 없습니다', 'warn'); return false; }
    T.focus = { e, until: now + def.sec, k0: W.teams[0].kills, k1: foeKills(W) };
    for (const b of W.alive[0]) if (!b.hero && !b.troop && !b.gate && b.role !== 'healer' && d2(b, e) <= def.r) { b.target = e; b.tWhy = 'focus'; b.retargetT = now + def.sec; }
    what = e.cmdr ? e.name : e.cls ? `${e.cls.name} ${e.name}` : e.name;
    text = pick([`${what} 집중!`, `${what}부터 잡아요!`, `${what} 다 같이 쳐요!`]);
  } else if (kind === 'surge') {
    if (who.size < 3) { A.say('[전술] 총공격: 주변에 아군이 너무 적습니다', 'warn'); return false; }
    T.surge = { who, until: now + def.sec, k0: W.teams[0].kills, k1: foeKills(W) };
    text = pick(['총공격! 지금 밀어요!', '전원 돌격!! 지금이에요!', '다 같이 들어가요!']);
  } else {
    if (who.size < 2) { A.say('[전술] 후퇴: 주변에 아군이 없습니다', 'warn'); return false; }
    const sp = W.teams[0].spawn, dx = sp[0] - p.tx, dy = sp[1] - p.ty, n = hypot(dx, dy) || 1;
    const at = snap(W, p.tx + dx / n * Math.min(7, n), p.ty + dy / n * Math.min(7, n));
    T.regroup = { who, at, until: now + def.sec, k0: W.teams[0].kills, k1: foeKills(W) };
    text = pick(['다들 빠져요! 뒤에서 정비!', '후퇴! 모여서 다시 가요!', '빠져요 빠져! 정비하고 다시!']);
  }
  T.at[kind] = now;
  G.bubble = { text, t: now };
  A.say(`[전술] ${def.name}: ${text}`, 'party');
  A.banner(`전술: ${def.name}${kind === 'focus' ? ` → ${what}` : ` (${who.size}명)`}`);
  W.chatT = now;
  if (kind !== 'focus') answers(W, [...who].filter(b => !b.hero), kind === 'surge' ? '@war.charge' : '@war.retreat', 2);
  if (W.diag) (W.diag.tac = W.diag.tac || {})[kind] = (W.diag.tac[kind] || 0) + 1;
  tacKeys(W, true);
  return true;
}
/** Per frame: the ends (what each brought, told and logged), the mending of a 후퇴, the keys' seconds. */
function tacTick(W, dt) {
  const T = tacOf(W), G = A.G();
  for (const kind of ['focus', 'surge', 'regroup']) {
    const c = T[kind];
    if (!c) continue;
    if (kind === 'focus' && !alive(c.e) && !c.killedT) c.killedT = G.t;
    if (kind === 'regroup') for (const b of c.who) if (!b.hero && !b.dead && b.hp > 0) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * TACTICS.regroup.mend * dt);
    if (G.t >= c.until || (kind === 'focus' && c.killedT && G.t - c.killedT > 0.5)) {
      T[kind] = null;
      const k0 = W.teams[0].kills - c.k0, k1 = foeKills(W) - c.k1;
      T.log.push({ kind, t: Math.round(W.t), kills: [k0, k1], got: kind === 'focus' ? !!c.killedT : undefined });
      const ok = kind === 'focus' ? !!c.killedT : k0 >= k1;
      if (kind === 'focus' && c.killedT && c.e && (c.e.cmdr || c.e.role === 'healer')) moment(W, `집중으로 ${c.e.name} 처치`, 0, { hero: true, kind: 'focus' });
      else if (kind !== 'focus' && k0 - k1 >= 4) moment(W, `${TACTICS[kind].name}: 처치 ${k0} : ${k1}`, 0, { hero: true, kind: 'tac' });
      A.say(kind === 'focus' ? `[전술] 집중 ${c.killedT ? '성공! 처치했습니다' : '실패, 놓쳤습니다'} (그동안 처치 ${k0} : ${k1})` : `[전술] ${TACTICS[kind].name} 끝. 그동안 처치 ${k0} : ${k1}`, ok ? 'sys' : 'warn');
    }
  }
  T.uiT -= dt;
  if (T.uiT <= 0) { T.uiT = 0.25; tacKeys(W); }
}
function tacKeys(W, now = false) {
  const col = document.getElementById('war-tac');
  if (!col) return;
  if (col.hidden) col.hidden = false;
  for (const k of col.querySelectorAll('[data-tac]')) {
    const kind = k.dataset.tac, w = Math.ceil(tacWait(W, kind)), on = !!tacOf(W)[kind];
    const label = TACTICS[kind].name + (on ? ' ●' : w > 0 ? ` ${w}` : '');
    if (k.textContent !== label || now) { k.textContent = label; k.classList.toggle('cool', w > 0 && !on); k.classList.toggle('on', on); }
  }
}
/** In a 후퇴: back to the spot, striking only what is in reach on the way. True when it took the fighter's thought. */
function tacThink(W, b) {
  const c = W.tac && W.tac.regroup;
  if (!c || !c.who.has(b) || A.G().t >= c.until) return false;
  b.dest = snap(W, c.at[0] + (b.id % 5) - 2, c.at[1] + ((b.id >> 2) % 3) - 1);
  const t = nearest(W, b, b.kit.range + 0.5);
  if (t) act(W, b, t);
  return true;
}
/** The foe a 집중 has this fighter on (alive, near enough), else null. */
function tacFocus(W, b) {
  const c = W.tac && W.tac.focus;
  if (!c || b.team !== 0 || A.G().t >= c.until || !alive(c.e) || unseenHid(c.e) || d2(b, c.e) > TACTICS.focus.r) return null;
  return c.e;
}
/** The tactics' weight on a blow (hit). */
function tacK(W, src, t) {
  const T = W.tac, now = A.G().t;
  let k = 1;
  if (src.team === 0) {
    if (T.focus && T.focus.e === t && now < T.focus.until) k *= TACTICS.focus.k + 0.5 * gk(W, 'tactic');
    if (T.surge && now < T.surge.until && T.surge.who.has(src)) k *= TACTICS.surge.k;
  }
  if (t.team === 0) {
    if (T.surge && now < T.surge.until && T.surge.who.has(t)) k *= TACTICS.surge.taken;
    if (T.regroup && now < T.regroup.until && T.regroup.who.has(t)) k *= TACTICS.regroup.taken;
  }
  return k;
}
function surging(W, b) { const c = W.tac && W.tac.surge; return !!(c && A.G().t < c.until && c.who.has(b)); }
/** The HUD's line for a tactic under way. */
function drawTacHud(G, W, ctx, cw, ch, u, y) {
  const T = W.tac;
  if (!T) return;
  const parts = [];
  if (T.focus && G.t < T.focus.until) parts.push(`집중: ${T.focus.e.name}${alive(T.focus.e) ? ` ${Math.round(hpk(T.focus.e) * 100)}%` : ' 처치!'}, ${Math.ceil(T.focus.until - G.t)}초`);
  if (T.surge && G.t < T.surge.until) parts.push(`총공격 ${[...T.surge.who].filter(b => !b.dead).length}명, ${Math.ceil(T.surge.until - G.t)}초`);
  if (T.regroup && G.t < T.regroup.until) parts.push(`후퇴와 정비  ${[...T.regroup.who].filter(b => !b.dead).length}명, ${Math.ceil(T.regroup.until - G.t)}초`);
  if (!parts.length) return;
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(10 * u)}px G11`;
  hudText(`전술: ${parts.join(' / ')}`, cw / 2, y, '#ff9a6a');
}
/** Under a body: the 집중's ring on its foe, a 총공격's under each ally in it, a 후퇴's under each falling back. */
function drawTacMark(W, b) {
  const T = W.tac, G = A.G(), ctx = A.ctx;
  if (!T || b.dead) return;
  let col = null, label = null;
  if (T.focus && T.focus.e === b && G.t < T.focus.until) { col = '#ff3a2a'; label = '집중'; }
  else if (b.team === 0 && T.surge && G.t < T.surge.until && T.surge.who.has(b)) col = '#ffc040';
  else if (b.team === 0 && T.regroup && G.t < T.regroup.until && T.regroup.who.has(b)) col = '#7ad8ff';
  if (!col) return;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = label ? 3 : 2;
  ctx.globalAlpha = label ? 0.75 + 0.25 * Math.sin(G.t * 8) : 0.7;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 2, TILE * (label ? 0.62 : 0.45), TILE * (label ? 0.34 : 0.24), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (label) drawLabel(label, b.x, b.y - 72, '#ff8a7a', 'bold 10px G11');
}
/** 무한장's 표적 (game.js mhTap): a red ring under its feet with a second one closing in on it, and a red arrow over its head
 *  (held to a size a thumb sees on a zoomed-out phone: s, by the screen's zoom). */
function drawLockMark(G, b) {
  const ctx = A.ctx, k = (G.t * 1.6) % 1, css = (A.Z() || 1) / (A.canvas.width / Math.max(1, A.canvas.clientWidth)), s = clamp(0.8 / css, 1, 1.8);
  const rx = TILE * 0.6 * s, ry = TILE * 0.32 * s;
  ctx.save();
  ctx.strokeStyle = '#ff4a3a';
  ctx.lineWidth = 3 * s;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2 * s;
  ctx.globalAlpha = 0.8 * (1 - k);
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 2, rx * (1 + 0.6 * (1 - k)), ry * (1 + 0.6 * (1 - k)), 0, 0, Math.PI * 2);
  ctx.stroke();
  // the arrow over the head, bobbing
  const ay = b.y - 64 - 10 * s + Math.sin(G.t * 6) * 3 * s, aw = 8 * s, ah = 10 * s;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ff3a2a';
  ctx.strokeStyle = '#2a0804';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(b.x - aw, ay - ah);
  ctx.lineTo(b.x + aw, ay - ah);
  ctx.lineTo(b.x, ay);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
/** Test: what the keys offer now, and where the hero's objective is (a directing bot's eye). */
function tacState() {
  const G = A.G(), W = G && G.war;
  if (!W || W.raid) return null;
  const p = G.player, foes = foesOf(W, 0).filter(e => !e.gate && !e.dead && !(campSafe(W) && inCamp(W, e)) && hypot(e.tx - p.tx, e.ty - p.ty) <= 8);
  const mates = W.alive[0].filter(b => !b.hero && !b.troop && !b.gate && hypot(b.tx - p.tx, b.ty - p.ty) <= 8);
  return {
    ready: Object.fromEntries(Object.keys(TACTICS).map(k => [k, tacWait(W, k) <= 0 && !G.dead])),
    near: { foes: foes.length, mates: mates.length, hurt: mates.filter(b => hpk(b) < 0.5).length },
    goal: heroGoal(W), log: tacOf(W).log,
  };
}
/** Where the guild's objective is for the hero (a bot's way): the point to take, the cart, the gate, the 대장, the boss. */
function heroGoal(W) {
  const G = A.G(), p = G.player;
  const nearOf = l => l.slice().sort((a, b) => hypot(a.x - p.tx, a.y - p.ty) - hypot(b.x - p.tx, b.y - p.ty))[0];
  if (W.grand) return grandGoal(W);
  if (W.jaeng) {
    if (W.boss && W.boss.hp > 0) return [W.boss.tx, W.boss.ty + 2];
    const s = W.seals && nearOf(W.seals.filter(f => f.owner !== 0));
    return s ? [s.x, s.y] : null;
  }
  if (W.mode === 'capture') {
    const P = W.plans && W.plans[0], t = P && P.target && P.target.owner !== 0 ? P.target : nearOf(W.flags.filter(f => f.owner !== 0));
    return t ? [t.x, t.y] : null;
  }
  if (W.mode === 'commander') return null; // (with its squad: the 대장 is the 돌격's, not one hero's)
  if (W.mode === 'escort') return W.cart ? [W.cart.tx, W.cart.ty] : null;
  if (W.mode === 'siege') {
    const g = W.gate;
    if (W.gateDown) { const c = W.teams[1 - W.attacker].cmd; return [c.tx, c.ty + 1]; }
    // (the defence: a close-in hero out before the gate by the 쪽문, a caster behind it)
    return W.attacker === 0 ? [g.tx, g.y1 + 1] : ['warrior', 'rogue', 'lancer', 'monk', 'dokkaebi', 'reaper', 'celestial'].includes(G.cls.id) ? [g.tx, g.y1 + 2] : [g.tx, g.y0 - 1];
  }
  return null;
}

/** A measure of how the war stands for us (for what a minute's command brought). */
function progressNow(W) {
  // (통합 대항전: our 봉헌 points against the best of the other three)
  if (W.grand) return Math.round(W.score[0] - Math.max(...W.teamIds.filter(t => t !== 0).map(t => W.score[t])));
  const p = sideProgress(W);
  return Math.round((p[0].k - p[1].k) * 100);
}
function cmdEnd(W, C) {
  const c = C.cur;
  if (!c) return;
  C.cur = null;
  for (const q of W.teams[0].squads) q.flank = false;
  const k0 = W.teams[0].kills - c.kills[0], k1 = W.grand ? Math.round(W.teams.reduce((a, t, i) => a + (i ? t.kills - c.kills[i] : 0), 0) / 3) : W.teams[1].kills - c.kills[1]; // (통합 대항전: against the other three's mean)
  const dp = progressNow(W) - c.prog;
  const gain = k0 - k1 + Math.round(dp / 5);
  C.log.push({ kind: c.kind, t: Math.round(c.at), kills: [k0, k1], prog: dp, gain });
  A.say(`[지휘] ${cmdTable(W)[c.kind].name} 결과: 처치 ${k0} : ${k1}, 전황 ${dp >= 0 ? '+' : ''}${dp}`, gain >= 0 ? 'sys' : 'warn');
}
/** The command's weight on a blow (hit): the side's attack and guard, the flankers', the hero's crowd. */
function commandK(W, src, t) {
  const c = W.cmds.cur, def = cmdTable(W)[c.kind];
  // (maps2b 자동 균형: the commander's own pick moves the squads and no more; the 지휘 사기 and the command's lift are the
  //  hero's call only, as the HUD's 「자동: 대열」 says. The other guild has no commands: a pick by itself was ours alone.)
  if (c.auto) return 1;
  // (지휘 사기, 2026-11-28: a guild under its hero's call — any of the four — fights as one: +8% · −5% taken. Left to its
  // commander, none: the minute's choice was worth a tenth either way and a war left alone was the dice's.)
  let k = 1;
  if (src.team === 0) {
    k *= (def.dmg || 1) * 1.08;
    if (def.flankDmg && src.squad && src.squad.flank) k *= def.flankDmg;
    if (def.nearDmg && !src.hero && d2(src, W.hero) <= 5 && !A.G().dead) k *= def.nearDmg;
  }
  if (W.grand) k *= grandCmdK(W, c, def, src, t);
  if (t.team === 0) {
    k *= (def.taken || 1) * 0.95;
    if (c.kind === 'rally' && !t.hero && d2(t, W.hero) <= 5 && !A.G().dead) k *= 0.9;
  }
  return k;
}
/** The squads' orders under the hero's command (after the commander's: ordersMode). */
function commandOrders(W) {
  const C = W.cmds, c = C && C.cur;
  if (!c || W.over || c.kind === 'rally') return;
  const G = A.G(), T = W.teams[0], squads = T.squads, theirs = W.teams[1].spawn, mine = T.spawn;
  const set = (sq, x, y, kind, obj = null) => {
    const [sx, sy] = snap(W, x, y);
    sq.order = { x: sx, y: sy, kind, obj, face: [Math.sign(theirs[0] - sx), Math.sign(theirs[1] - sy)] };
  };
  const spreadOn = (qs, x, y, kind, obj) => qs.forEach((q, i) => set(q, x + ((i % 3) - 1) * 1.4, y + (i > 2 ? 1 : -1) * 0.8, kind, obj));
  const all = squads.slice(), half = squads.filter((q, i) => i % 2 === 0), flankers = squads.filter(q => q.flank), rest = squads.filter(q => !q.flank);
  if (W.mode === 'capture') {
    const P = W.plans && W.plans[0], byNear = W.flags.slice().sort((a, b) => hypot(a.x - mine[0], a.y - mine[1]) - hypot(b.x - mine[0], b.y - mine[1]));
    // 돌격's point is the hero's to choose (2026-11-28): the one not ours it stands nearest (within 12 tiles), else the plan's.
    const hp = A.G().player, heroAt = !A.G().dead && W.flags.filter(f => f.owner !== 0 && hypot(f.x - hp.tx, f.y - hp.ty) <= 12)
      .sort((a, b) => hypot(a.x - hp.tx, a.y - hp.ty) - hypot(b.x - hp.tx, b.y - hp.ty))[0];
    const target = heroAt || (P && P.target && P.target.owner !== 0 && P.target) || byNear.find(f => f.owner !== 0) || byNear[byNear.length - 1];
    const owned = byNear.filter(f => f.owner === 0);
    if (c.kind === 'charge') spreadOn(all, target.x, target.y, 'capture');
    else if (c.kind === 'hold') {
      const keep = owned.length ? owned : [byNear[0]];
      half.forEach((q, i) => { q.keep = true; const f = keep[i % keep.length]; set(q, f.x, f.y, 'capture'); });
    } else if (c.kind === 'flank') {
      const other = byNear.filter(f => f.owner !== 0 && f !== target)[0];
      const f = other || target;
      flankers.forEach((q, i) => set(q, f.x + (other ? 0 : (i ? 3 : -3)), f.y + (other ? 0 : 2), 'capture'));
    }
  } else if (W.mode === 'commander') {
    const myC = T.cmd, thC = W.teams[1].cmd;
    if (c.kind === 'charge' && !thC.dead) spreadOn(all.filter(q => q !== squads[0]), thC.tx, thC.ty, 'assault', thC);
    else if (c.kind === 'hold') spreadOn(half, myC.home[0] + Math.sign(W.def.mid[0] - myC.home[0]) * 3, myC.home[1], 'defend');
    else if (c.kind === 'flank' && !thC.dead) {
      // Round the side: a point five tiles off the line from the middle to their 대장, then in.
      const mx = W.def.mid[0], my = W.def.mid[1], dx = thC.tx - mx, dy = thC.ty - my, L = hypot(dx, dy) || 1;
      flankers.forEach((q, i) => {
        const near = hypot(q.leader ? q.leader.tx - thC.tx : 99, q.leader ? q.leader.ty - thC.ty : 99) < 7;
        const s = i % 2 ? 1 : -1;
        if (near) set(q, thC.tx, thC.ty, 'assault', thC);
        else set(q, thC.tx - dx / L * 3 + (-dy / L) * 5 * s, thC.ty - dy / L * 3 + (dx / L) * 5 * s, 'assault', thC);
      });
    }
  } else if (W.mode === 'escort') {
    const att = W.attacker === 0, at = k => W.path[Math.min(W.path.length - 1, Math.max(0, Math.floor(W.cart.i) + k))];
    if (c.kind === 'charge') { const q = at(att ? 2 : 1); spreadOn(all, q[0], q[1], att ? 'escort' : 'intercept'); }
    else if (c.kind === 'hold') { const q = at(att ? 0 : 4); spreadOn(half, q[0], q[1], att ? 'escort' : 'hold'); }
    else if (c.kind === 'flank') { const q = at(7); flankers.forEach((s, i) => set(s, q[0] + (i ? 2 : -2), q[1], att ? 'escort' : 'intercept')); }
  } else if (W.mode === 'siege') {
    const g = W.gate, att = W.attacker === 0, dc = W.teams[1 - W.attacker].cmd;
    if (W.gateDown) {
      if (att && c.kind !== 'hold') spreadOn(c.kind === 'flank' ? flankers : all, dc.tx, dc.ty, 'assault', dc);
      else if (!att) spreadOn(c.kind === 'charge' ? all : half, dc.home[0], dc.home[1] + 2, 'defend');
      return;
    }
    if (att) {
      if (c.kind === 'charge') spreadOn(all, g.tx, g.y1 + 1, 'gate', g);
      else if (c.kind === 'hold') spreadOn(half, g.tx, g.y1 + 6, 'hold');
      else if (c.kind === 'flank') flankers.forEach((q, i) => set(q, i ? g.x1 + 1 : g.x0 - 1, g.y1 + 1, 'gate', g));
    } else {
      if (c.kind === 'charge') spreadOn(all, g.tx, g.y1 + 3, 'hold');
      else if (c.kind === 'hold') spreadOn(half, g.tx, g.y0 - 2, 'hold');
      else if (c.kind === 'flank') flankers.forEach((q, i) => set(q, i ? g.x1 + 1 : g.x0 - 1, g.y1 + 2, 'hold'));
    }
  }
}
/** The command at the top: what the guild does this minute, and its seconds; the objective line. */
function drawCmdHud(G, W, ctx, cw, ch, u) {
  const C = W.cmds;
  const goal = warGoal(W);
  ctx.textAlign = 'center';
  ctx.font = `${Math.round(9 * u)}px G9`;
  let y = 45 * u;
  // (maps2b: two lines at most under the bars, the mode's line and then the command while it runs, else the goal)
  const one = W.L && C && C.cur;
  if (goal && !one) { hudText(goal, cw / 2, y, '#fff4c8'); y += 12 * u; if (W.L) return; }
  if (C && C.cur) {
    ctx.font = `bold ${Math.round(10 * u)}px G11`;
    hudText(`지휘: ${cmdTable(W)[C.cur.kind].name}, ${cmdDesc(W, C.cur.kind)} (${Math.max(0, Math.ceil(C.cur.until - W.t))}초)`, cw / 2, y, '#ffd040');
  } else if (C && !C.ask && C.next > W.t && W.left > 25) {
    ctx.font = `${Math.round(9 * u)}px G9`;
    hudText(`다음 지휘 선택 ${Math.ceil(C.next - W.t)}초`, cw / 2, y, '#d8c8a0');
  }
}
/** The war's objective now, for the HUD (what to do, not only the score). */
function warGoal(W) {
  const G = A.G();
  if (W.mode === 'capture') {
    const P = W.plans && W.plans[0], t = P && P.target;
    const mine = W.flags.filter(f => f.owner === 0).length;
    return `목표: 거점 ${mine}/${W.flags.length}, ${t && t.owner !== 0 ? `${t.name} 거점 점령` : '거점 지키기'}, ${W.def.target}점 먼저`;
  }
  if (W.mode === 'commander') {
    const c0 = W.teams[0].cmd, c1 = W.teams[1].cmd;
    return `목표: 적 진영대장(${Math.round(hpk(c1) * 100)}%) 쓰러뜨리기, 우리 대장 ${Math.round(hpk(c0) * 100)}% 지키기`;
  }
  if (W.mode === 'escort') {
    const pct = Math.round(W.cart.i / (W.path.length - 1) * 100);
    return W.attacker === 0 ? `목표: 수레 곁에 서서 밀기 (${pct}%), 수레 곁에 적이 많으면 멈춘다` : `목표: 수레 곁의 적을 쓰러뜨려 멈추기 (${pct}%), 우리 차례에 더 멀리`;
  }
  if (W.mode === 'siege') {
    const att = W.attacker === 0, dc = W.teams[1 - W.attacker].cmd;
    if (W.gateDown) return att ? `목표: 성문 돌파, 이대로 시간이 끝나면 승리. 수성대장(${Math.round(hpk(dc) * 100)}%)을 쓰러뜨리면 바로 승리` : `목표: 성문이 뚫렸다. 수성대장(${Math.round(hpk(dc) * 100)}%)이 쓰러지면 바로 패배`;
    return att ? `목표: 현무 성문 부수기 (${Math.ceil(W.gate.hp / W.gate.maxHp * 100)}%), 시간 안에 부수면 승리` : `목표: 성문(${Math.ceil(W.gate.hp / W.gate.maxHp * 100)}%) 지키기. 근접은 쪽문으로 나가 막고 원거리는 문 안에서`;
  }
  return '';
}

// ------------------------------------------------ the guild's plans (wars)

/** How hard a guild pushes: more when behind, less when well ahead (0.15 .. 0.95). */
function aggression(W, team) {
  const lead = W.score[team] - W.score[1 - team];
  const scale = W.mode === 'capture' ? 70 : 8;
  let a = 0.55 - lead / scale;
  if (W.left < 90 && lead < 0) a += 0.25;
  if (W.left < 60 && lead > (W.mode === 'capture' ? 25 : 4)) a -= 0.2;
  return clamp(a, 0.15, 0.95);
}

/**
 * 거점 점령: the guild's plan, made again every twenty seconds or so and when its point falls:
 * how many squads keep our points (none when far behind, two when well ahead), which point the
 * rest take (the neutral or the weakly held first), gathered first a few tiles short of it and
 * then pushed together, a squad sometimes sent round to another; a push that is broken falls
 * back to gather again.
 */
function capturePlan(W, team, set, squads) {
  const G = A.G(), T = W.teams[team], mine = T.spawn, them = 1 - team;
  const P = (W.plans = W.plans || [null, null])[team] || (W.plans[team] = { t: 0, target: null, flank: null, pushing: false, stagedAt: 0, nDef: 1, brokeT: 0, a: 0.5 });
  const a = P.a = aggression(W, team);
  const byNear = W.flags.slice().sort((x, y) => hypot(x.x - mine[0], x.y - mine[1]) - hypot(y.x - mine[0], y.y - mine[1]));
  const owned = byNear.filter(f => f.owner === team), notMine = byNear.filter(f => f.owner !== team);
  const foesAt = (f, r = 5) => countAt(W, f.x, f.y, r)[them];
  const friendsAt = (f, r = 5) => countAt(W, f.x, f.y, r)[team];
  if (G.t >= P.t || !P.target || P.target.owner === team || (P.flank && P.flank.owner === team)) {
    P.t = G.t + rnd(16, 26);
    P.nDef = !owned.length ? 0 : a > 0.75 ? 0 : a > 0.42 ? 1 : 2;
    let best = null, bs = 1e9;
    for (const f of notMine) {
      const s = hypot(f.x - mine[0], f.y - mine[1]) * 0.25 + foesAt(f, 6) * 1.5 - (f.owner === -1 ? 4 : 0) + (f === P.target ? -1 : 0);
      if (s < bs) { bs = s; best = f; }
    }
    if (!best) best = byNear.slice().sort((x, y) => foesAt(y, 7) - foesAt(x, 7))[0] || byNear[byNear.length - 1];
    if (best !== P.target) { P.target = best; P.pushing = false; P.stagedAt = G.t; P.called = false; }
    const other = notMine.filter(f => f !== best);
    P.flank = other.length && a > 0.5 && Math.random() < 0.35 ? other[0] : null;
  }
  // The hero on a point not ours with its squad behind it: the guild makes it its target (most
  // of the time; a guild far ahead may keep to its own plan).
  const L = W.lead;
  if (team === 0 && L && L.on && L.objKind === 'flag' && !A.G().dead) {
    const hf = W.flags.find(f => f.owner !== 0 && hypot(f.x - G.player.tx, f.y - G.player.ty) <= 4);
    if (hf && hf !== P.target && G.t - (P.heroT || -99) > 15 && Math.random() < 0.4 + 0.6 * a) {
      P.heroT = G.t;
      P.target = hf;
      P.flank = null;
      P.pushing = true;
      P.pushT = G.t;
      P.t = G.t + rnd(20, 30);
      const ld = squads.map(q => q.leader).find(l => l && !l.dead && !l.hero && l.squad !== W.hero.squad);
      chat(W, ld, 'heroPoint', [`${W.hero.name.replace('(나)', '')}님 ${hf.name} 거점 갔어요! 다 같이 가요!`, `${hf.name} 거점 지원 갑니다!`, `${hf.name} 쪽으로 다 붙어요!`], { every: 15, must: true, gap: 1.5, emo: 'ready' });
    }
  }
  // 거점 쟁탈 (4차): a point the other side has just taken (within RUSH.keep s): the guild turns on it at once, all its pushers,
  // straight in (no gathering short of it); its keepers stay on its own points.
  const took = rushOn() && W.flags.find(f => f.owner === them && f.takenT !== undefined && W.t - f.takenT <= RUSH.keep);
  if (took && !(P.rushed === took && P.rushedT === took.takenT)) {
    P.rushed = took; P.rushedT = took.takenT;
    P.target = took; P.flank = null; P.pushing = true; P.pushT = G.t; P.t = G.t + rnd(16, 22);
    if (W.diag) W.diag.rushes = (W.diag.rushes || 0) + 1;
    if (team === 0) {
      const ld = squads.map(q => q.leader).find(l => l && !l.dead && !l.hero);
      chat(W, ld, 'rushFlag', Math.random() < 0.5 ? '@war.lostPoint' : [`${took.name} 거점 뺏겼어요! 다 같이 바로 가요!`, `${took.name} 다시 먹어요! 전원!`, `적이 ${took.name} 먹었다! 몰려가요!`], { every: 12, must: true, gap: 1, emo: 'rage', ctx: { point: took.name } });
    }
  }
  const target = P.target;
  // Squads: those keeping a point (the first, then the last ones), and the rest pushing. The
  // hero's squad (team 0's second) pushes with the main body unless the hero leads it elsewhere.
  // Our points by need: under attack first, then nearest the enemy; the point by our own camp
  // only when it is our last or foes are about it (a squad kept there idle was the guild
  // "standing about its camp").
  const es = W.teams[them].spawn;
  const guard = owned.filter(f => f !== byNear[0] || owned.length === 1 || foesAt(f, 9) > 0)
    .sort((x, y) => (foesAt(y, 6) - foesAt(x, 6)) || (hypot(x.x - es[0], x.y - es[1]) - hypot(y.x - es[0], y.y - es[1])));
  const order = [0, 4, 3, 2, 1].map(i => squads[i]).filter(Boolean);
  const keepers = order.slice(0, Math.min(P.nDef, guard.length));
  const pushers = squads.filter(q => !keepers.includes(q));
  keepers.forEach((q, i) => { q.keep = true; const f = guard[i]; set(q, f.x, f.y, 'capture', null, null); });
  for (const q of pushers) q.keep = false;
  // A point of ours falling with nobody on it: the nearest pushers turn back when we cannot spare it.
  const falling = owned.find(f => foesAt(f, 3) >= 2 && friendsAt(f, 4) < foesAt(f, 3));
  if (falling && (a < 0.6 || owned.length === 1) && pushers.length > 1) {
    const back = pushers.filter(q => q !== W.hero.squad).slice(0, 2);
    back.forEach((q, i) => set(q, falling.x, falling.y, 'capture', null, i === 0 ? `${falling.name} 거점 뺏겨요! 돌아가서 막아요!` : null));
    pushers.splice(0, pushers.length, ...pushers.filter(q => !back.includes(q)));
  }
  // Gather a few tiles short of the target, then go in together.
  const [sx, sy] = stagePoint(W, target, pushers, mine);
  const alivePush = pushers.flatMap(q => q.members.filter(m => (m.hero ? !G.dead : !m.dead)));
  const close = alivePush.filter(m => hypot(m.tx - target.x, m.ty - target.y) < 7).length;
  if (!P.pushing) {
    const gathered = alivePush.filter(m => hypot(m.tx - sx, m.ty - sy) <= 4.5 || hypot(m.tx - target.x, m.ty - target.y) <= 5).length;
    if (gathered >= Math.max(3, alivePush.length * (0.75 - 0.25 * a)) || G.t - P.stagedAt > 6 + 6 * (1 - a) || close >= alivePush.length * 0.6) {
      P.pushing = true;
      P.pushT = G.t;
      if (team === 0) pushCall(W, pushers, target, P);
    }
  } else if (G.t - P.pushT > 8) {
    // Broken: few of ours left by the point, many of theirs: back to gather.
    const foes = foesAt(target, 5), ours = alivePush.filter(m => hypot(m.tx - target.x, m.ty - target.y) <= 5).length;
    if (ours <= 2 && foes >= 5 && target.owner !== team) {
      if (!P.brokeT) P.brokeT = G.t;
      if (G.t - P.brokeT > 3) {
        P.pushing = false;
        P.stagedAt = G.t;
        P.brokeT = 0;
        if (team === 0) {
          const ld = pushers.map(q => q.leader).find(l => l && !l.dead && !l.hero);
          chat(W, ld, 'fallback', '@war.retreat', { every: 25, must: true, emo: 'gone' });
        }
      }
    } else P.brokeT = 0;
  }
  const flank = P.flank && pushers.length >= 3 ? pushers[pushers.length - 1] : null;
  pushers.forEach((q, i) => {
    if (q === flank) { set(q, P.flank.x, P.flank.y, 'capture', null, null); return; }
    if (P.pushing) set(q, target.x + ((i % 3) - 1) * 1.2, target.y + (i > 2 ? 1 : -1) * 0.8, 'capture', null, null);
    else set(q, sx + ((i % 3) - 1) * 1.5, sy + (i > 2 ? 1 : -1), 'stage', null, null);
  });
}
/** A spot about six tiles short of a point, on the side the pushers come from. */
function stagePoint(W, f, pushers, mine) {
  const G = A.G();
  let cx = 0, cy = 0, n = 0;
  for (const q of pushers) for (const m of q.members) if (m.hero ? !G.dead : !m.dead) { cx += m.tx; cy += m.ty; n++; }
  if (!n) { cx = mine[0]; cy = mine[1]; n = 1; }
  cx /= n; cy /= n;
  const dx = cx - f.x, dy = cy - f.y, L = hypot(dx, dy) || 1, r = Math.min(6, L);
  return snap(W, f.x + dx / L * r, f.y + dy / L * r);
}
function pushCall(W, pushers, target, P) {
  const G = A.G(), ld = pushers.map(q => q.leader).find(l => l && !l.dead && !l.hero) || pushers.flatMap(q => q.members).find(m => !m.dead && !m.hero);
  if (!ld || G.t - (W.cmdSaid || -99) < 6) return;
  const lines = target.owner === -1 ? [`${target.name} 거점 비었어요! 먹어요!`, `다 모였죠? ${target.name} 갑니다!`] : [`다 모였죠? ${target.name} 거점 칩니다!`, `${target.name} 거점 들어가요! 붙어요!`, `하나 둘 셋 ${target.name} 가요!`];
  if (chat(W, ld, 'push', lines, { every: 12, must: true, gap: 1.5, emo: 'ready' })) W.cmdSaid = G.t;
}

/**
 * 대장전: gather at the middle, then go for the enemy's 진영대장 together; a broken assault falls
 * back to the middle; more stay by our own 대장 when ahead, all come back when it is struck.
 */
function commanderPlan(W, team, set, squads, blob) {
  const G = A.G(), T = W.teams[team], foe = W.teams[1 - team], myC = T.cmd, theirC = foe.cmd, mid = W.def.mid;
  const P = (W.plans = W.plans || [null, null])[team] || (W.plans[team] = { phase: 'gather', at: 0, t: 0 });
  const a = P.a = aggression(W, team);
  const underAttack = W.alive[1 - team].filter(e => d2(e, myC) < 7).length >= 3;
  // (백호 난투: ten a side, no one kept back by the 대장 — its camp is at the court's edge)
  if (!W.def.short) {
  squads[0].keep = true;
  set(squads[0], myC.home[0] + Math.sign(mid[0] - myC.home[0]) * 3, myC.home[1], 'defend', null, '대장 곁을 지킵니다');
  } else squads[0].keep = false;
  if (a < 0.3 && squads[4]) { squads[4].keep = true; set(squads[4], myC.home[0] + Math.sign(mid[0] - myC.home[0]) * 5, myC.home[1] + 2, 'defend'); }
  else if (squads[4]) squads[4].keep = false;
  const main = squads.filter(q => !q.keep);
  const blobOn = (x, y, kind, obj, text) => main.forEach((q, i) => set(q, x + ((i % 3) - 1) * 1.5, y + (i > 1 ? 1 : -1), kind, obj, i === 0 ? text : null));
  if (underAttack) { P.phase = 'gather'; P.at = G.t; return blobOn(myC.tx, myC.ty, 'defend', null, '대장이 공격받아요! 전원 복귀!'); }
  if (theirC.dead) return blobOn(mid[0], mid[1], 'hold', null, null);
  const alive = main.flatMap(q => q.members.filter(m => (m.hero ? !G.dead : !m.dead)));
  const L = W.lead;
  if (team === 0 && P.phase === 'gather' && L && L.on && L.objKind === 'cmdr' && !G.dead && Math.random() < 0.4 + 0.6 * a) {
    P.phase = 'assault';
    P.at = G.t;
    const ld = main.map(q => q.leader).find(l => l && !l.dead && !l.hero && l.squad !== W.hero.squad);
    chat(W, ld, 'heroPoint', ['대장 쪽으로 갔어요! 다 같이 들어가요!', '지원 갑니다! 대장 점사!'], { every: 15, must: true, gap: 1.5, emo: 'ready' });
  }
  if (P.phase === 'gather') {
    const there = alive.filter(m => hypot(m.tx - mid[0], m.ty - mid[1]) < 6).length;
    // Into their court only with the numbers or once the clock runs (a guild that went in
    // short-handed fed the other its kills).
    const up = W.alive[team].length - W.alive[1 - team].length;
    const ready = W.t > 25 + 25 * (1 - a) && (there >= alive.length * (0.7 - 0.2 * a) || G.t - P.at > 14) && (up >= 2 || W.left < 200);
    if (ready) {
      P.phase = 'assault';
      P.at = G.t;
      const ld = main.map(q => q.leader).find(l => l && !l.dead && !l.hero);
      if (team === 0) chat(W, ld, 'push', ['다 모였죠? 적 대장 갑니다!', '대장 잡으러 들어가요! 붙어요!', '지금 들어가요! 대장 점사!'], { every: 15, must: true, gap: 1.5, emo: 'ready' });
    }
    return blobOn(mid[0], mid[1], 'hold', null, '중앙에 모여요');
  }
  // The assault: broken (few of ours near their 대장, many of theirs) or too long: back to the middle.
  const near = alive.filter(m => d2(m, theirC) < 8).length, foes = W.alive[1 - team].filter(e => d2(e, theirC) < 8).length;
  if ((G.t - P.at > 15 && near <= 1 && foes >= 6) || G.t - P.at > 60) {
    P.phase = 'gather';
    P.at = G.t;
    const ld = main.map(q => q.leader).find(l => l && !l.dead && !l.hero);
    if (team === 0) chat(W, ld, 'fallback', ['밀려요! 중앙으로 빠져서 다시!', '빠져요 빠져! 중앙 집결!'], { every: 25, must: true, emo: 'gone' });
    return blobOn(mid[0], mid[1], 'hold', null, null);
  }
  // (백호 2차: an unseen 대장 is looked for, its last seen spot, the 봉화대, its 은신처 in turn)
  if (W.hide && !m2Seen(W, team)) { const q = m2Guess(W, team); return blobOn(q[0], q[1], 'hold', null, '적 대장 찾아요'); }
  blobOn(theirC.tx, theirC.ty, 'assault', theirC, '적 진영대장 돌격! 다 같이!');
}

// ------------------------------------------------ 거점 쟁탈: a point taken draws the others (4차, 2026-12-04)
// (사용자 "거점 점령하면 다른 문파에서 한번에 몰려들고 해야 하는데 뭐 오지를 않네"): a 청룡전 거점, a 신단 being taken, a 「쟁」 seal, the
// 통합 대항전 단상 taken (an offer or a steal) is noted here (rushNote); the guilds that did not take it answer in their own plans,
// two squads or more at once and straight in (capturePlan, shrineOrders, jaengPlan; grandPlan sends everyone already), their
// own points kept. Measured here too: how soon the first rival stands by it and how many by 10 and 20 s (W.rush, warState().rush).
// window.__noRush: the answers off (the plans as before), the measure kept: the before and after of the same build.
const RUSH = { r: 4, keep: 18, meas: [10, 20, 30] };
function rushOn() { return !window.__noRush; }
function rushNote(W, kind, x, y, team) {
  const R = W.rush || (W.rush = { log: [], open: [], last: {} });
  const e = { kind, x, y, team, t: W.t, first: null, seen: new Set(), at: {} };
  R.open.push(e);
  R.log.push(e);
  if (R.log.length > 60) R.log.shift();
  R.last[kind] = e;
}
/** The last point of this kind taken by another guild than `team` within RUSH.keep s, or null. */
function rushFor(W, kind, team) {
  const e = W.rush && W.rush.last[kind];
  return e && e.team !== team && W.t - e.t <= RUSH.keep && rushOn() ? e : null;
}
function rushTick(W) {
  const R = W.rush;
  if (!R || !R.open.length) return;
  for (const e of R.open) {
    for (const t of teamsOf(W)) {
      if (t === e.team) continue;
      for (const b of W.alive[t]) if (!b.gate && !b.troop && hypot(b.tx - e.x, b.ty - e.y) <= RUSH.r) { e.seen.add(b); if (e.first === null) e.first = Math.round(W.t - e.t); }
    }
    for (const s of RUSH.meas) if (e.at[s] === undefined && W.t - e.t >= s) e.at[s] = e.seen.size;
  }
  R.open = R.open.filter(e => W.t - e.t < RUSH.meas[RUSH.meas.length - 1] + 1);
}
function rushState(W) {
  const R = W.rush;
  if (!R) return null;
  return R.log.filter(e => e.at[30] !== undefined).map(e => ({ kind: e.kind, t: Math.round(e.t), first: e.first, n10: e.at[10], n20: e.at[20], n30: e.at[30] }));
}

// ------------------------------------------------ 분대 전술 (대규모 전투 맵 확장, 2026-11-28)
// On the wider fields the plans' squads went each straight at its point, one stream of fighters a war: no squad went
// round, none lay in wait, a squad cut down to one or two fed itself in one by one. Now, over every plan (both sides, the
// 대항전 and 「쟁」 alike; the hero's own squad is the hero's):
// - 분대 이동: a squad far from its order goes as one — its members a few steps behind its leader, the leader waiting for
//   stragglers (formation);
// - 우회: a squad sent far (18+ tiles) goes round now and then — by a point off the straight way on the field's own paths,
//   no more than 1.7 times as long (flankVia), then in on its point from the side (the hero's 우회 sends its flankers always);
// - 매복: a squad keeping a point (a 거점, a seal, its 대장, the cart's road) lies in wait a few tiles off the way the enemy
//   comes, half seen (foes beyond 3.5 tiles pass it over), and springs on the first that comes near: 4 s of +30% (기습);
// - 재집결: a squad down to two of five (or worse, outnumbered) falls back toward its camp, fights only what is in reach,
//   and goes in again once its risen and mended are back (the guild's 후퇴·재집결 as a squad's).
// Shown: the tag over a squad leader's head (ours always, theirs once seen), the minimap's squads, the 매복 half seen.
const SQ_TAC = {
  flank: { name: '우회', col: '#9ad8ff' }, ambush: { name: '매복', col: '#c8ff8a' }, sprung: { name: '기습!', col: '#ffd040' },
  rally: { name: '재집결', col: '#ffb07a' },
};
const AMBUSH_K = 1.3, AMBUSH_SEE = 3.5, FLANK_FAR = 18, FLANK_FAR_CALLED = 11;
function beh(W, k) { if (W.diag) { const B = W.diag.beh || (W.diag.beh = {}); B[k] = (B[k] || 0) + 1; } }
function livingOf(q) { const G = A.G(); return q.members.filter(m => (m.hero ? !G.dead : !m.dead)); }
function squadCentre(W, q) {
  let x = 0, y = 0, n = 0;
  for (const m of livingOf(q)) { if (m.hero) { x += A.G().player.tx; y += A.G().player.ty; } else { x += m.tx; y += m.ty; } n++; }
  return n ? [x / n, y / n, n] : null;
}
/** The tag over a squad (its 전술), or null. */
function sqTag(q) {
  const T = q && q.tac;
  if (!T) return q && q.route && !q.route.done ? SQ_TAC.flank : null;
  return T.kind === 'ambush' ? (T.sprung ? SQ_TAC.sprung : SQ_TAC.ambush) : SQ_TAC[T.kind] || null;
}

/** A way round from a to b: a point off the straight line, on the field's paths no more than 1.7 times the straight way. */
function flankVia(W, a, b, team, side = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = hypot(dx, dy);
  if (L < 12) return null;
  const cols = W.map.cols, fb = flowTo(W, b[0], b[1], team), ai = Math.round(a[1]) * cols + Math.round(a[0]), direct = fb[ai];
  if (!(direct > 0)) return null;
  let best = null, bs = 1e9;
  for (const s of side ? [side] : (Math.random() < 0.5 ? [-1, 1] : [1, -1]))
    for (const off of [0.42, 0.3]) {
      const p = snap(W, a[0] + dx * 0.55 - dy / L * s * L * off, a[1] + dy * 0.55 + dx / L * s * L * off);
      const perp = Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L;
      const toB = fb[p[1] * cols + p[0]];
      if (perp < 4 || !(toB > 0)) continue;
      const fromA = flowTo(W, p[0], p[1], team)[ai];
      if (!(fromA > 0) || fromA + toB > direct * 1.7) continue;
      const sc = Math.abs((fromA + toB) / direct - 1.3) - perp * 0.02;
      if (sc < bs) { bs = sc; best = { via: p, side: s, len: fromA + toB, direct }; }
    }
  return best;
}

/**
 * Where to lie in wait for the foe coming at `at` from `from`: a few tiles short of it, beside the way it comes (not on it),
 * by a wall if there is one (cover); null when the way is too short.
 */
function ambushSpot(W, from, at, team) {
  const path = pathCells(W, snap(W, from[0], from[1]), snap(W, at[0], at[1]));
  if (path.length < 12) return null;
  const on = new Set(path.map(([x, y]) => y * W.map.cols + x));
  const k = Math.max(0, path.length - 1 - Math.round(rnd(6, 9)));
  const [cx, cy] = path[k], [nx, ny] = path[Math.min(path.length - 1, k + 2)];
  const dx = nx - cx, dy = ny - cy, L = hypot(dx, dy) || 1;
  let best = null, bs = -1e9;
  for (const s of [-1, 1]) for (const r of [2, 3, 4]) {
    const x = Math.round(cx - dy / L * s * r), y = Math.round(cy + dx / L * s * r);
    if (!open(W, x, y, team) || on.has(y * W.map.cols + x)) continue;
    let cover = 0;
    for (let ox = -2; ox <= 2; ox++) for (let oy = -2; oy <= 2; oy++) if (!open(W, x + ox, y + oy)) cover++;
    const sc = cover - Math.abs(r - 3) * 0.5 + Math.random();
    if (sc > bs) { bs = sc; best = [x, y]; }
  }
  return best && { x: best[0], y: best[1], from: path[Math.max(0, k - 6)] };
}

/** Every second, after the plans: each squad's way there and its 전술 (both sides). */
function squadTactics(W, team) {
  const G = A.G(), T = W.teams[team], squads = T.squads, sp = T.spawn;
  if (!squads || (W.countdown || 0) > 0) return;
  const heroSq = team === 0 ? W.hero.squad : null;
  const S = (W.sqs = W.sqs || [])[team] || (W.sqs[team] = { ambushT: 30 + rnd(0, 20) });
  const foeTeams = teamsOf(W).filter(t => t !== team);
  const foeSpawn = () => { const t = pick(foeTeams); return W.teams[t].spawn; };
  for (const q of squads) {
    // (the true order back from under a way round's point: 「쟁」's plan keeps its orders between plans)
    if (q.order && q.order.via) q.order = { ...q.order, x: q.order.to[0], y: q.order.to[1], via: false, to: null };
    const live = livingOf(q), n = q.members.length;
    const c = squadCentre(W, q);
    const tac = q.tac;
    // ---- 재집결: ended once back to strength and mended about its point, or after half a minute
    if (tac && tac.kind === 'rally') {
      const back = live.filter(m => !m.hero && hypot(m.tx - tac.x, m.ty - tac.y) <= 5);
      const hp = back.length ? back.reduce((a, m) => a + hpk(m), 0) / back.length : 0;
      if ((back.length >= Math.ceil(n * 0.75) && hp >= 0.65) || G.t > tac.until) {
        q.tac = null;
        S.rallyT = G.t;
        q.rallyCd = G.t + 25;
        if (W.jaeng && W.plans && W.plans[team]) W.plans[team].t = 0;
        beh(W, G.t > tac.until ? 'rallyTimeout' : 'rallyDone');
        if (team === 0 && q.leader && !q.leader.dead) chat(W, q.leader, 'rallied', '@war.rallied', { every: 12, must: true, emo: 'ready' });
      } else { q.order = { ...(q.order || {}), x: tac.x, y: tac.y, kind: 'rally', obj: null }; continue; }
    }
    if (q === heroSq) { q.tac = null; q.route = null; continue; }
    // ---- 재집결: begun when the squad is cut down (two of five), or three of five with more foes about it
    const foesBy = () => foeTeams.reduce((a, t) => a + countNear(W, t, Math.round(c[0]), Math.round(c[1]), 6), 0);
    // (not a siege's defence behind its standing gate: its casters strike over the gate from where they stand, and a
    // defence that fell back to gather left the gate to the siege half a minute sooner — balance runs)
    const behindGate = W.mode === 'siege' && team !== W.attacker && !W.gateDown;
    if (!q.tac && c && !behindGate && W.t > 25 && W.phase !== 'final' && G.t >= (q.rallyCd || 0) && (live.length <= 1 ||
      (live.length <= Math.floor(n * 0.4) && foesBy() >= live.length + 1) || (live.length <= Math.ceil(n * 0.6) && foesBy() >= live.length + 3))) {
      const L = hypot(sp[0] - c[0], sp[1] - c[1]);
      if (L > 12) {
        const k = Math.min(10, L - 6) / L, at = snap(W, c[0] + (sp[0] - c[0]) * k, c[1] + (sp[1] - c[1]) * k);
        q.tac = { kind: 'rally', x: at[0], y: at[1], at: G.t, until: G.t + 30 };
        q.route = null;
        beh(W, 'rally');
        if (team === 0 && q.leader) chat(W, q.leader.dead ? live[0] : q.leader, 'rally', Math.random() < 0.5 ? '@war.rally' : [`${q.name} 많이 누웠어요! 뒤로 빠져서 모여요!`, '둘 남았어요, 재집결!'], { every: 15, must: true, emo: 'gone' });
        q.order = { ...(q.order || {}), x: at[0], y: at[1], kind: 'rally', obj: null };
        continue;
      }
    }
    // ---- 매복: sprung or lapsed
    if (q.tac && q.tac.kind === 'ambush') {
      const A2 = q.tac;
      if ((A2.sprung && G.t > A2.sprung + 8) || (!A2.sprung && G.t > A2.until) || (q.order && q.order.kind === 'rally')) {
        q.tac = null;
        S.ambushT = G.t + rnd(20, 35);
        if (W.jaeng && W.plans && W.plans[team]) W.plans[team].t = 0;
        for (const m of q.members) m.lurk = 0;
        if (!A2.sprung) beh(W, 'ambushLapsed');
      } else { q.order = { ...(q.order || {}), x: A2.x, y: A2.y, kind: 'ambush', obj: null, face: A2.face }; continue; }
    }
    const o = q.order;
    if (!o || !c) { q.route = null; continue; }
    // ---- 우회: a far order is gone to round the side now and then (the hero's 우회: always)
    const far = hypot(o.x - c[0], o.y - c[1]);
    const key = o.kind + ':' + (o.kind === 'pk' ? 't' + o.team : o.kind === 'boss' ? 'boss' : Math.round(o.x / 4) + ',' + Math.round(o.y / 4));
    if (q.route && (q.route.key !== key || G.t > q.route.until)) q.route = null;
    if (!q.route && far >= (q.flank === true ? FLANK_FAR_CALLED : FLANK_FAR) && q.routeKey !== key && o.kind !== 'follow' && o.kind !== 'defend' && !(W.mode === 'siege' && o.kind === 'gate') && !(W.grand && (o.kind === 'escort' || o.kind === 'altar' || o.kind === 'hunt'))) {
      q.routeKey = key;
      const want = q.flank || (W.jaeng ? 0.4 : 0.3) * (team === 0 && W.cmds && W.cmds.cur && W.cmds.cur.kind === 'rally' ? 0 : 1);
      const ld = q.leader && !q.leader.dead ? [q.leader.tx, q.leader.ty] : [Math.round(c[0]), Math.round(c[1])];
      if (q.flank === true || Math.random() < want) {
        const r = flankVia(W, ld, [o.x, o.y], team);
        if (r) {
          q.route = { key, via: r.via, done: false, until: G.t + 40, side: r.side };
          beh(W, 'flank');
          if (team === 0 && q.leader && !q.leader.dead && d2(q.leader, W.hero) < 16) chat(W, q.leader, 'flank', [`${q.name} 옆으로 돌아서 갑니다!`, '우회해서 칠게요!', '뒤로 돌아 들어가요!'], { every: 20, p: 0.7 });
        }
      }
    }
    if (q.route && !q.route.done) {
      const R = q.route, ld = q.leader && !q.leader.dead ? q.leader : null;
      const at = ld ? [ld.tx, ld.ty] : c;
      if (hypot(at[0] - R.via[0], at[1] - R.via[1]) <= 3.5) { R.done = true; beh(W, 'flankIn'); }
      else q.order = { ...o, x: R.via[0], y: R.via[1], via: true, to: [o.x, o.y], face: [Math.sign(o.x - R.via[0]), Math.sign(o.y - R.via[1])] };
    }
  }
  // ---- 매복: one squad of the keepers at a time, now and then
  if (G.t >= S.ambushT && W.phase !== 'final' && W.t > 35) {
    S.ambushT = G.t + rnd(8, 14);
    const cand = squads.filter(q => q !== heroSq && !q.tac && q.order && livingOf(q).length >= Math.min(3, q.members.length) &&
      (q.ambushAsk || q.keep || (W.jaeng && q.order.kind === 'seal' && W.seals[q.order.seal] && W.seals[q.order.seal].owner === team) ||
        (W.mode === 'escort' && team !== W.attacker && q.order.kind === 'hold') || (W.mode === 'commander' && q.order.kind === 'defend')));
    const q = cand.find(x => x.ambushAsk) || (Math.random() < (team === 0 && W.cmds && W.cmds.cur && W.cmds.cur.kind === 'hold' ? 0.9 : 0.45) ? pick(cand) : null);
    if (q) {
      // From where the foe comes: its nearest group of fighters about, else its camp.
      const o = q.order, guard = [o.x, o.y];
      let from = foeSpawn();
      let bd = 1e9;
      for (const t of foeTeams) { const cc = centroid(W, t, null); if (cc) { const d = hypot(cc[0] - guard[0], cc[1] - guard[1]); if (d > 8 && d < bd) { bd = d; from = cc; } } }
      const s = ambushSpot(W, from, guard, team);
      if (s) {
        q.tac = { kind: 'ambush', x: s.x, y: s.y, guard, at: G.t, until: G.t + 32, sprung: 0, face: [Math.sign(s.from[0] - s.x), Math.sign(s.from[1] - s.y)] };
        q.route = null;
        q.ambushAsk = false;
        beh(W, 'ambush');
        if (team === 0 && q.leader && !q.leader.dead) chat(W, q.leader, 'ambush', [`${q.name} 길목에 숨어 있을게요`, '여기서 매복합니다, 오면 덮쳐요', '숨어서 기다려요 쉿'], { every: 20, must: true, emo: 'look' });
      }
    }
  }
}

/** A squad lying in wait: still, half seen; sprung on the first foe that comes within reach or a blow that finds it. */
function ambushThink(W, b, order) {
  const G = A.G(), q = b.squad, T = q.tac;
  b.lurk = G.t + 0.5;
  const f = nearest(W, b, AMBUSH_SEE + 0.5);
  if (f || (b.lastHitT && G.t - b.lastHitT < 0.6)) { springAmbush(W, q, f || (alive(b.lastHitBy) ? b.lastHitBy : null)); return false; }
  b.target = null;
  // Close about the spot (a step or two), still.
  if (b.amb === undefined) b.amb = [b.id % 3 - 1, (b.id >> 1) % 3 - 1];
  const at = snap(W, T.x + b.amb[0], T.y + b.amb[1]);
  b.dest = b.tx === at[0] && b.ty === at[1] ? null : at;
  if (!b.dest && T.face) { b.fdx = T.face[0]; b.fdy = T.face[1]; }
  return true;
}
function springAmbush(W, q, f) {
  const G = A.G(), T = q.tac;
  if (!T || T.sprung) return;
  T.sprung = G.t;
  beh(W, 'sprung');
  for (const m of q.members) {
    if (m.dead || m.hero) continue;
    m.lurk = 0;
    m.ambushT = G.t + 4;
    if (f && alive(f) && m.role !== 'healer') { m.target = f; m.tWhy = 'ambush'; m.retargetT = G.t + 2.5; }
  }
  const ld = q.leader && !q.leader.dead ? q.leader : q.members.find(m => !m.dead && !m.hero);
  if (ld) shout(W, ld, '기습');
  if (q.team === 0) { if (ld) chat(W, ld, 'sprung', ['지금이에요! 덮쳐요!', '매복 성공! 쳐요 쳐!', '걸렸다! 다 나와요!'], { every: 8, must: true, emo: 'rage' }); }
  else if (f && (f.hero || f.team === 0) && d2(f, W.hero) < 10) { A.banner('적 매복!'); A.say(`[${W.teams[q.team].name}] ${q.name} 매복`, 'warn'); }
}

// ------------------------------------------------ support casts: 기원, buffs, revives

/**
 * A healer's or supporter's casts besides its mends: a buff of its class on a mate near that
 * lacks it (the hero first, as one would for the party one sees), its mana back with
 * 공력증강, the fallen hero raised where it lies. True when it cast (its turn is spent).
 */
function partyCasts(W, b) {
  const G = A.G(), pk = b.party;
  if (!pk) return false;
  // The hero lying near: raised where it fell (a healer only, after a moment's notice).
  // (Not a raid hero whose revives are spent: it lies till the raid is over.)
  if (b.team === 0 && b.role === 'healer' && G.dead && b.cd.r <= 0 && !W.heroOut) {
    const g = W.ghosts.find(x => x.b === W.hero);
    if (g && hypot(g.tx - b.tx, g.ty - b.ty) < (W.raid ? 7 : 6) && G.t - g.t > 1 + (b.lagK || 1) * 0.6 && (!W.raid || !G.over)) {
      if (hypot(g.tx - b.tx, g.ty - b.ty) > 3) { b.dest = snap(W, g.tx, g.ty); return true; }
      reviveHero(W, b, g);
      return true;
    }
  }
  // Mana: low, it says so (now and then) and takes its time; 공력증강 brings it back.
  if (b.mp < 0.22) {
    chat(W, b, 'mana', '@war.mana', { every: 35, p: 0.6, emo: Math.random() < 0.4 ? 'dizzy' : null });
    if (pk.mana && b.cd.m === undefined) b.cd.m = 0;
    if (pk.mana && b.cd.m <= 0) {
      b.cd.m = 30;
      b.mp = Math.min(1, b.mp + 0.5);
      shout(W, b, spellName(pk.mana, b.lv));
      pose(b, 'cast');
      return true;
    }
  }
  if (!pk.buffs.length || b.mp < 0.15) return false;
  if (b.cd.f === undefined) b.cd.f = rnd(3, 8);
  if (b.cd.f > 0) return false;
  // A mate near that lacks it; the hero first while it is in reach.
  const id = pick(pk.buffs), d = SK[id], kind = d.buff;
  if (kind === 'guard' && (b.team !== 0 || !(G.player.hp / G.player.maxHp < 0.35 && G.t - (W.hero.lastHitT || -9) < 2))) return false;
  let to = null;
  const has = m => m.hero ? G.buffs[kind === 'guard' ? 'guard' : kind] > G.t + 1 : (kind === 'power' ? m.powT > G.t + 1 : m.shield > G.t + 1);
  if (b.team === 0 && !G.dead && d2(W.hero, b) <= 6 && !has(W.hero) && (Math.random() < 0.7 || W.raid)) to = W.hero;
  // The enemy guild's buffs go first to its own leaders, as ours go to the hero.
  // (「쟁」: every guild's alike, ours too while the hero sits out.)
  else if ((b.team === 1 || (W.jaeng && (b.team === 2 || G.dead))) && Math.random() < 0.7) { for (const m of W.alive[b.team]) if (m.leader && !m.cmdr && m !== b && d2(m, b) <= 6 && !has(m)) { to = m; break; } }
  if (!to) for (const m of W.alive[b.team]) if (!m.gate && !m.cmdr && !m.troop && !m.hero && d2(m, b) <= 5 && !has(m) && (!to || (m.lastHitT || 0) > (to.lastHitT || 0))) to = m;
  if (!to) { b.cd.f = 2; return false; }
  b.cd.f = rnd(9, 15) / Math.max(0.7, b.skill || 1);
  b.mp -= 0.07;
  castBuff(W, b, to, id);
  return true;
}

/** A buff of the caster's class on a mate: its real effect (the hero's own buffs), its picture, its name. */
function castBuff(W, b, to, id) {
  const G = A.G(), d = SK[id], name = spellName(id, b.lv), fx = spellFx(id, b.lv);
  const dur = Math.min(6, d.duration || 4);
  tally(b, 'buff');
  if (to.hero) {
    const p = G.player;
    if (d.buff === 'power') {
      // Not over a stronger one of the hero's own.
      if (!(G.buffs.power > G.t) || (G.buffs.powerK || 0) <= (d.power || 0.4)) G.buffs.powerK = Math.min(0.6, d.power || 0.4);
      G.buffs.power = Math.max(G.buffs.power, G.t + dur);
    } else if (d.buff === 'guard') G.buffs.guard = Math.max(G.buffs.guard, G.t + Math.min(1.5, d.duration || 1.5));
    else G.buffs[d.buff] = Math.max(G.buffs[d.buff] || 0, G.t + dur);
    if (fx && healFxOk()) aiCast(W, b, id, { by: p, on: p, lv: Math.min(8, 1 + Math.floor(b.lv / 6)) });
    A.floatText(p.x, p.y - 84, name, '#bfe8ff', true);
    supCount(W, 'buff');
    (W.sup.names[name] = (W.sup.names[name] || 0) + 1);
    chat(W, b, 'buffHero', [`${name} 걸어드림`, `${name} 드려요~`, `${name}!`, '버프 받으세요'], { every: 18, p: 0.7 });
  } else {
    if (d.buff === 'power') { to.powT = G.t + dur; to.powK = 1.15; }
    else to.shield = Math.max(to.shield || 0, G.t + dur);
    if (fx && fxOk() && onScreen(to)) aiCast(W, b, id, { by: to, on: to, lv: Math.min(8, 1 + Math.floor(b.lv / 6)) });
  }
  shout(W, b, name);
  pose(b, 'cast');
  face(b, to);
}

/** A healer's mend has reached the hero: the 기원's picture over it, its name, a word now and then. */
function heroMended(W, b, hid) {
  const G = A.G(), p = G.player, name = spellName(hid, b.lv), fx = spellFx(hid, b.lv);
  if (fx && healFxOk()) aiCast(W, b, SK[hid] ? hid : 'c_heal', { by: p, on: p, lv: Math.min(8, 1 + Math.floor(b.lv / 6)) });
  if (G.t - (W.mendSaidT || -99) > 2.5) { W.mendSaidT = G.t; A.floatText(p.x, p.y - 84, name, '#c8ffc0', true); }
  const names = supOf(W).names;
  names[name] = (names[name] || 0) + 1;
  const low = p.hp / p.maxHp < 0.45;
  chat(W, b, low ? 'mendLow' : 'mendHero', low ? ['힐 갑니다! 버텨요!', '피 채워 드릴게요!', `${name}!`] : [`${name} 들어가요`, '힐 갑니다~', `${name} 드림`, '기원 걸어드림'], { every: low ? 12 : 20, p: low ? 0.8 : 0.45 });
}

/** The hero raised by a healer where it fell. */
function reviveHero(W, healer, g) {
  const G = A.G(), p = G.player;
  healer.cd.r = 18;
  G.dead = false;
  W.heroBack = 0;
  W.hero.dead = false;
  W.hero.upT = W.t; // (as heroUp: the time it stands counts from here)
  p.hp = Math.max(1, p.maxHp * 0.4);
  G.buffs.guard = Math.max(G.buffs.guard, G.t + 1.5);
  W.ghosts = W.ghosts.filter(x => x !== g);
  credit(healer, 'revives', 1);
  if (W.raid && W.stat) W.stat.revives++;
  supCount(W, 'revive');
  shout(W, healer, '부활');
  A.addFx(A.FX.revive, 0, 2, { follow: true, anchor: 'bottom' });
  A.say(`${healer.name}님이 부활시켜 주었습니다.`, 'sys');
  chat(W, healer, 'reviveHero', '@war.revive', { every: 6, must: true });
  peopleEvent(W, 'revive', healer);
  G.bubble = { text: pick(['감사합니다!', '고마워요!', '살았다 ㅠ']), t: G.t + 0.6 };
}

/** A fighter raised by an ally: thanks, now and then. */
function thanks(W, b, by) {
  if (b.team !== 0 || !by) return;
  const G = A.G();
  A.later(rnd(0.6, 1.4), () => {
    if (W.over || b.dead) return;
    b.talked = -99;
    chat(W, b, 'thanks', by.hero ? ['감사합니다!', '부활 감사요 ㅠ', '고마워요!!'] : '@war.thanks', { every: by.hero ? 4 : 16, p: by.hero ? 1 : 0.5, emo: Math.random() < 0.5 ? 'cute' : 'gains', must: !!by.hero });
  });
}


/**
 * 레이드: the raiders' own words between the raid leader's calls — the boss turned on the hero,
 * the floor under the hero's party, healers lying, the boss's great blow coming.
 */
function raidBanter(W) {
  const G = A.G(), boss = W.boss;
  if (!boss || G.over) return;
  const near = W.alive[0].filter(m => !m.hero && d2(m, W.hero) < 9);
  if (!near.length) return;
  const by = role => near.filter(m => m.role === role)[0] || pick(near);
  if (G.aggro === G.player && W.role !== 'tank' && W.lastAggro !== G.player) chat(W, by('tank'), 'aggroHero', ['보스 그쪽 봐요! 도발 갑니다', '어그로 튀었어요! 잡을게요', '딜 조금만 쉬어요 어그로!'], { every: 20, p: 0.8 });
  W.lastAggro = G.aggro;
  const last = G.marks.length ? G.marks[G.marks.length - 1] : null;
  if (last && last !== W.lastMark && !last.done) {
    W.lastMark = last;
    if (last.tiles.some(([x, y]) => Math.abs(x - G.player.tx) + Math.abs(y - G.player.ty) <= 2)) chat(W, pick(near), 'markHero', ['발밑 장판!', '피해요 피해!', '빨간 데 나와요!'], { every: 12, p: 0.5, gap: 2 });
  }
  if (G.blast && W.lastBlast !== G.blast) { W.lastBlast = G.blast; chat(W, pick(near), 'blastBanter', ['광역 온다! 뭉쳐서 힐 받아요', '치유사님 광역 대비요!', '마비 누가 좀!'], { every: 25, p: 0.6, emo: Math.random() < 0.4 ? 'surprise' : null }); }
  const downH = W.bodies.filter(b => b.role === 'healer' && b.dead).length;
  if (downH >= 3) chat(W, pick(near), 'healersDown', ['치유사 다 누웠어요!! 부활 좀!', '치유사가 없어요 ㅠㅠ', '힐 없음 버텨요!'], { every: 30, p: 0.8, emo: 'gone' });
}

// ---------------------------------------------------------------- the war across the field (쟁)
// A guild war is not one blob round the points: early on the guilds spread over the field —
// patrols to the side paths, crates and watch posts, a squad or two on the points — and the
// players play by their own kind: hunters (자객·사신 and the strong) seek out the strong or the
// lone and kill them, divers go for the enemy's healers, the weak keep to their friends and run
// from bad odds, two who meet alone fight it out while the rest let them be. Toward the end the
// guilds gather on one decisive point (결전), called in the chat and on the screen.

/** A fighter's way of playing the war, from its class, its strength and chance. */
function warStyle(W, f) {
  if (W.raid || f.role === 'tank' || f.role === 'healer') return 'obj';
  const burst = ['rogue', 'reaper', 'dokkaebi', 'monk'].includes(f.cls.id);
  const strong = f.pw > 1.04 || f.lv >= 36;
  const weak = f.pw < 0.94 || f.lv <= 22;
  const r = Math.random();
  if (f.role === 'dps' && (burst ? r < 0.6 : strong && r < 0.3)) return 'hunter';
  if (weak && r < 0.6) return 'cautious';
  if (f.role === 'dps' && r < 0.5) return 'diver';
  if (f.role === 'support' && r < 0.3) return 'diver';
  return r < 0.75 ? 'skirm' : 'obj';
}

/** Spots over the whole field for patrols and flanks: points, crates, watch posts, and open ground between. */
function roamSpots(W) {
  if (W.roam) return W.roam;
  const d = W.def, out = [];
  const add = p => { if (p) out.push(snap(W, p[0], p[1])); };
  for (const p of (d.flags || []).concat(d.crates || [], d.cratesOut || [], d.scouts || [])) add(p);
  if (d.mid) add(d.mid);
  // Open ground on a coarse grid, away from both camps.
  const { cols, rows } = W.map, step = Math.max(6, Math.round(Math.min(cols, rows) / 5));
  for (let y = 3; y < rows - 2; y += step)
    for (let x = 3; x < cols - 2; x += step) {
      if (!open(W, x, y)) continue;
      if (W.teams.some(t => Math.abs(t.spawn[0] - x) + Math.abs(t.spawn[1] - y) < 8)) continue;
      out.push([x, y]);
    }
  return (W.roam = out);
}

/** The war's pace: spread (skirmishes), then the guilds' plans, then the 결전 on one point. */
function warPhase(W) {
  const G = A.G(), T = W.def.time || 300, k = W.t / T;
  let ph = k < 0.28 ? 'spread' : 'plan';
  if (W.mode === 'capture' && (k >= 0.62 || Math.max(...W.score) >= W.def.target * 0.72)) ph = 'final';
  else if (W.mode === 'commander' && k >= 0.62 && !W.hide) ph = 'final';
  else if (W.mode === 'siege2') ph = 'plan';
  else if (W.mode === 'escort' && W.cart && (W.cart.i >= (W.path.length - 1) * 0.65 || (W.round === 2 && W.left < 45))) ph = 'final';
  else if (W.mode === 'siege') ph = W.gateDown ? 'final' : k < 0.2 ? 'spread' : 'plan';
  if (W.phase === 'final' && ph !== 'final' && W.mode === 'escort' && W.finalRound === W.round) ph = 'final';
  if (ph !== W.phase) {
    W.phase = ph;
    (W.phaseLog = W.phaseLog || []).push([Math.round(W.t), ph]);
    if (ph === 'final') {
      W.finalRound = W.round;
      const at = finalPoint(W);
      W.final = at;
      const where = at.name || '';
      if (W.mode !== 'siege') A.banner(`결전! ${where}`);
      A.say(`[결전] ${where}에 양 문파가 모두 모입니다!`, 'warn');
      const ld = W.teams[0].squads.map(q => q.leader).find(l => l && !l.dead);
      if (ld) A.later(1.2, () => chat(W, ld, 'final', [`결전입니다! 전원 ${where}로!`, `다 모여요! ${where} 총력전!`], { every: 5, must: true, gap: 0, emo: 'ready' }));
    }
  }
  if (ph === 'final') W.final = finalPoint(W, W.final);
}
/** The decisive point: capture — the point the guilds fight over (the middle one, else the most fought); commander — the leading side's 대장; escort — the cart; siege — the 수성대장. */
function finalPoint(W, prev) {
  if (W.mode === 'capture') {
    if (prev && prev.f) return prev;
    const mid = W.flags.slice().sort((a, b) => hypot(a.x - (W.teams[0].spawn[0] + W.teams[1].spawn[0]) / 2, a.y - (W.teams[0].spawn[1] + W.teams[1].spawn[1]) / 2)
      - hypot(b.x - (W.teams[0].spawn[0] + W.teams[1].spawn[0]) / 2, b.y - (W.teams[0].spawn[1] + W.teams[1].spawn[1]) / 2))[0];
    return { x: mid.x, y: mid.y, f: mid, name: `${mid.name} 거점` };
  }
  // 대장전: the middle of the court (at the leading side's 대장 the trailing guild ran into its
  // camp, its guards and its risen, and fed it kills: 180 : 90 either way).
  if (W.mode === 'commander') return { x: W.def.mid[0], y: W.def.mid[1], name: W.ring ? '왜성 마당 한가운데' : '백호성 안뜰 중앙' };
  if (W.mode === 'escort') return { x: W.cart.tx, y: W.cart.ty, name: '수레 마지막 길목' };
  const c = W.teams[1 - W.attacker].cmd;
  return { x: c.tx, y: c.ty, name: '수성대장' };
}

/**
 * Squads' orders while the field is spread: a squad or two on the war's objective as planned,
 * the others on patrols to spots over the field (a new one every twenty seconds or so, the side
 * paths among them). Called after the plan, so the plan's keepers stay.
 */
function spreadOrders(W, team, set, squads) {
  const G = A.G(), spots = roamSpots(W);
  if (!spots.length) return;
  const T = W.teams[team], es = W.teams[1 - team].spawn, ms = T.spawn;
  const L = hypot(es[0] - ms[0], es[1] - ms[1]) || 1;
  // Spots on our half and the middle, more forward for the bold.
  const fwd = s => ((s[0] - ms[0]) * (es[0] - ms[0]) + (s[1] - ms[1]) * (es[1] - ms[1])) / L / L;
  const ok = spots.filter(s => fwd(s) > 0.1 && fwd(s) < 0.75);
  squads.forEach((q, i) => {
    if (q.keep || i === 1 && team === 0 && W.lead && W.lead.on) return;
    // Half the squads keep to the plan (in an escort or a siege all but the last).
    if ((W.mode === 'escort' || W.mode === 'siege') ? i !== squads.length - 1 : i % 2 === 0) return;
    if (!q.patrol || G.t > q.patrolT || Math.abs(q.patrol[0] - (q.order ? q.order.x : 0)) > 99) {
      q.patrol = pick(ok.length ? ok : spots);
      q.patrolT = G.t + rnd(16, 28);
    }
    set(q, q.patrol[0], q.patrol[1], 'patrol', null, null);
  });
}

/** The 결전: every squad (keepers too, all but one) onto the decisive point. */
function finalOrders(W, team, set, squads) {
  const f = W.final;
  if (!f) return;
  squads.forEach((q, i) => {
    q.keep = false;
    let x = f.x, y = f.y, kind = 'capture', obj = null;
    if (W.mode === 'commander') kind = 'hold';
    else if (W.mode === 'escort') kind = team === W.attacker ? 'escort' : 'intercept';
    else if (W.mode === 'siege') { kind = team === W.attacker ? 'assault' : 'defend'; obj = team === W.attacker ? W.teams[1 - W.attacker].cmd : null; }
    set(q, x + ((i % 3) - 1) * 1.3, y + (i > 2 ? 1 : -1) * 0.9, kind, obj, null);
  });
}

/** How many of list stand within r tiles (steps across and down) of who, who and gates aside. */
function around(who, list, r) {
  const g = gridLive && gridOf(gridLive.W);
  if (g) {
    // (the list is a side's living, or a side's foes: counted from the cells of the side or sides)
    const W = g.W;
    let only = -1, not = -1;
    for (const t of teamsOf(W)) {
      if (list === W.alive[t]) { only = t; break; }
      if (W.foes && list === W.foes[t]) { not = t; break; }
    }
    if (only >= 0 || not >= 0) {
      let n = 0;
      gridSpan(g, who.tx, who.ty, r);
      for (const t of teamsOf(W)) {
        if (only >= 0 ? t !== only : t === not) continue;
        const c = g.cells[t];
        if (!c) continue;
        for (let cy = GR[1]; cy <= GR[3]; cy++) for (let cx = GR[0]; cx <= GR[2]; cx++) {
          const ci = cy * g.gw + cx;
          for (let j = c.start[ci], je = c.start[ci + 1]; j < je; j++) { const o = c.items[j]; if (o !== who && Math.abs(o.tx - who.tx) + Math.abs(o.ty - who.ty) <= r) n++; }
        }
      }
      return n;
    }
  }
  let n = 0;
  for (let i = 0; i < list.length; i++) { const o = list[i]; if (o !== who && !o.gate && Math.abs(o.tx - who.tx) + Math.abs(o.ty - who.ty) <= r) n++; }
  return n;
}
/**
 * A fighter's own play, by its style, when it is not following the hero or carrying: true when
 * it acted (its target and its way chosen). Hunters roam for the strong and the lone, divers for
 * the healers, the cautious keep to friends and run from bad odds; in the 결전 they all fight
 * at the point.
 */
function soloThink(W, b, order) {
  const G = A.G(), st = b.style;
  if (!st || st === 'obj' || order.kind === 'follow' || W.phase === 'final' || (W.jaeng && order.kind !== 'pk') || (W.grand && (b.relic || order.kind === 'altar' || order.kind === 'escort'))) return false;
  const foes = foesOf(W, b.team), mates = W.alive[b.team];
  // The cautious: outnumbered near, back to the nearest group of friends.
  if (st === 'cautious') {
    const nf = around(b, foes, 5), nm = around(b, mates, 5);
    if (nf >= 2 && nf > nm + 1) {
      let best = null, bd = 1e9;
      for (const m of mates) { if (m === b || m.gate || m.troop) continue; const d = d2(m, b); if (d > 3 && d < bd && around(m, mates, 3) >= 2) { bd = d; best = m; } }
      const t = nearest(W, b, b.kit.range + 0.5);
      if (t) act(W, b, t);
      b.dest = best ? [best.tx, best.ty] : [W.teams[b.team].spawn[0], W.teams[b.team].spawn[1]];
      b.hiding = G.t;
      return true;
    }
    return false;
  }
  if (st !== 'hunter' && st !== 'diver') return false;
  // Its prey, looked for every few seconds.
  if (!b.prey || !alive(b.prey) || G.t > (b.preyT || 0) || (b.prey.hero && G.buffs.stealth > G.t)) {
    b.preyT = G.t + rnd(3, 5);
    let best = null, bs = -1e9;
    const R = st === 'hunter' ? 22 : 18;
    for (const e of foes) {
      // The hero too: the strongest of its guild, hunted when it walks alone or is hurt (the enemy's
      // hunters passed it over, and the hero's side alone had a star its guild rallied round).
      if (e.gate || e.troop || e.cmdr || (b.only !== undefined && e.team !== b.only) || (e.hero && (G.buffs.stealth > G.t || (G.player.hp / G.player.maxHp > 0.6 && around(e, W.alive[0], 4) > 1)))) continue;
      const d = d2(b, e);
      if (d > R) continue;
      let s = -d * 0.25;
      // (warrank: the healers, the 책사 and the holders first — PARTS.prey — for the divers and, less, the hunters)
      const prey = e.role === 'healer' ? PARTS.prey.healer : e.role === 'support' ? PARTS.prey.support : e.cc ? PARTS.prey.cc : 0;
      if (st === 'diver') s += prey || -4;
      else s += prey * 0.5 + (around(e, W.alive[e.team], 4) === 0 ? 4 : 0) + (e.pw > 1.04 || e.leader || e.hero ? 2 : 0) + (1 - hpk(e)) * 3 + (e.role === 'healer' ? 1.5 : 0) - (e.role === 'tank' ? 2 : 0)
        // One seen running off to hide (or hiding where it was seen go): easy prey, sought out.
        + (e.hide ? (e.hide.seenBy === b.team ? 6 : d < 10 ? 3 : 0) : 0);
      // Not into a crowd of theirs.
      s -= Math.max(0, around(e, W.alive[e.team], 4) - 1) * 1.5;
      if (s > bs) { bs = s; best = e; }
    }
    if (best && bs < (st === 'diver' ? 0 : -2)) best = null;
    if (best !== b.prey) {
      b.prey = best;
      if (best && st === 'diver' && best.role === 'healer') {
        if (b.team === 1 && best.team === 0) {
          const near = W.alive[0].filter(m => !m.hero && !m.troop && !m.cmdr && d2(m, best) < 8);
          if (near.length) chat(W, pick(near), 'dive', [`${b.name}${particle(b.name, '가')} 우리 치유사 노리는 중!`, `치유사 쪽에 ${b.cls.name} 붙었어요!`, '치유사 지켜요!!'], { every: 25, p: 0.7, emo: Math.random() < 0.4 ? 'surprise' : null });
        } else if (b.team === 0) chat(W, b, 'diveGo', ['적 치유사 끊으러 갑니다', `${best.name} 치유사 잡으러 감`], { every: 30, p: 0.35 });
      }
      if (best && st === 'hunter' && b.team === 0) chat(W, b, 'hunt', [`${best.name} 혼자 있네 ㅋㅋ 잡으러 감`, '사냥 갑니다', `${best.cls ? best.cls.name : ''} 하나 따러 감`], { every: 30, p: 0.3 });
    }
  }
  const t = b.prey;
  if (!t) return false;
  // Bad odds where the prey stands: give it up for now.
  if (d2(b, t) < 7 && around(t, W.alive[t.team], 4) >= 3 + (st === 'hunter' && b.pw > 1.04 ? 1 : 0)) { b.prey = null; b.preyT = G.t + rnd(4, 7); return false; }
  b.target = t;
  b.tWhy = st;
  const dist = d2(b, t), range = b.kit.range;
  // A hider found in its corner.
  if (t.hide && t.hide.phase === 'wait' && dist <= 2.5 && !t.hide.found) found(W, t, b);
  if (range > 1) b.dest = dist > range ? [t.tx, t.ty] : dist < 2 ? [clamp(b.tx + (Math.sign(b.tx - t.tx) || 1) * 2, 0, W.map.cols - 1), b.ty] : null;
  else b.dest = dist > 1.5 ? bladeDest(W, b, t, 1.5) : null;
  if (dist <= range + 0.5) {
    act(W, b, t);
    duelCheck(W, b, t);
    // A dive that reached its healer (counted once a dive).
    if (st === 'diver' && t.role === 'healer' && b.diveOn !== t) { b.diveOn = t; if (W.diag) W.diag.dives = (W.diag.dives || 0) + 1; }
  }
  return true;
}

// ------------------------------------------------ 쉼 없는 싸움: 3초 부활, 전투력만큼의 몸, 그때그때의 역할 (2026-12-05)
// 사용자 "대항전에서는 가장 약한 캐릭도 탱탱해서 잘 안 죽는 거 같고 … 쟁하고 대항전에서는 부활 제한 없이, 부활 쿨도 3초 정도로 짧게 해서 모두 쉼 없이
// 싸우고 … 약한 캐릭들은 몰래 돌아다니거나 떼로 다니면서 상태이상 걸어서 지존 캐릭을 방해하고 죽고 반복하면서 지원하고, 도사는 지존 캐릭 힐해주고
// 부활시켜주고, 마도사나 주술사는 디버프 걸고, 탱커는 격투가 … 직업으로 딱 정할 필요는 없고. 상황 연출이 좀 부족함."
//  - RISE: every fighter of a war or a 「쟁」 (the hero too) up again at its camp in RISE.sec, as often as it falls, untouchable RISE.guard s
//    there; a 지존 that falls with a 치유 of its side near lies RISE.wait s for the 부활 (raised where it fell, at half its life).
//  - LIFE: the life by the strength to LIFE.exp (the blows stay as the strength): a 1.3만 among 7만 lies at a fifth of the life it had,
//    a 12만 at about its own — the weak fall in a few blows of a 지존, five of them on it with their holds bring it down.
//  - KILLV: a kill's worth by the felled one's strength over the killer's (KILLV.exp), less for felling the same one again within
//    KILLV.repT s; the help (a status put on it, a mend on its killer) is an assist (helpAssists).
//  - WROLE (warRoles every WROLE.every s): each fighter's part now, by its 전투력 among its side, its class and the moment:
//    지존 (carry: the side's top), 탱 (guard: 격투가·전사·도깨비 and the shields, by its 지존: peels, stands in the way), 치유 (medic: follows
//    a 지존, mends it, raises the fallen — 부활 갑니다), 저주 (hex: 마도사·주술사·책사, slows, curses and saps the foe's 지존), and the weak of
//    any class in 방해 떼 (packs of 3~6: gather, go round by a side way, swarm a 지존 with their holds, fall, rise, go again).
const RISE = { sec: 4, wait: 6, guard: 1.5, raise: 1.2, reviveCd: 7, killPts: 1 };
const LIFE = { exp: 1.35, k: 0.92 };
const lifeK = pw => LIFE.k * Math.pow(Math.max(0.05, pw || 1), LIFE.exp);
const KILLV = { lo: 0.4, hi: 1.6, exp: 0.5, rep: 0.6, repT: 60 };
const WROLE = {
  every: 1.5, jzTop: 0.15, jzOver: 1.12, weakQ: 0.4, weakUnder: 0.85,
  pack: { min: 3, max: 6, seek: 24, near: 6, gather: 5, hex: [3.5, 5.5], rootN: 3, rootSec: 1.2, rootImm: 3.5 },
  guardR: 9, hexR: 9, hexEvery: [4.5, 6.5], medicR: 14, reviveR: 9,
  tank: ['warrior', 'monk', 'dokkaebi'], hex: ['mage', 'magus'],
};
// 지존의 무게 (WEAK_HIT, 2026-12-06, 사용자 "쟁이나 대항전에 전투력이 5배정도 차이나는애를 죽이려고 하는데 피가 잘 안달아"): the hero's blows
// are one budget a second (War.scale: 2.6 U × its pw, all it strikes together — measured at 1~4% of its raw blows for a 10만 hero),
// and its spells strike five or six at once: on each it struck about 0.4~0.66 U a second whatever the one's strength, where an AI of its
// pw strikes its one foe whole. A 2만 among 10만 (life 2~4 U) took the hero alone 5.7 s (난투) and 8.2 s (쟁), each blow 4% of its bar.
// Now a blow on a fighter well under the hero lands × ((hero pw ÷ its pw) ÷ from)^exp, at most max; within `from` of the hero's pw (the
// most of a field drawn about the hero) as it was. A fifth of its 전투력 (pw ratio 5~6) ×5, a half (2~2.5) ×1.5~1.8, 1.6 and under ×1.
// (At (ratio)^0.85 from 1 the hero's blows in a field about it came to ×1.27 on the whole and its guild won 8 of 8 「쟁」 (4 of 8 before);
//  with the floor at 1.6 ×1.07.)
const WEAK_HIT = { from: 1.6, exp: 1.3, max: 3 }; // (전쟁 점검 2026-12-14: 5 → 3, 방해 떼가 몇 대 만에 쓰러져 휩쓸고 다니던 것)
function heroWeakK(W, e) {
  if (!e || !e.cls || W.raid || e.cmdr || e.troop || e.gate || e.wb || !(e.pw > 0)) return 1;
  return clamp(Math.pow((W.heroPw || 1) / e.pw / WEAK_HIT.from, WEAK_HIT.exp), 1, WEAK_HIT.max);
}
// The holds and the hexes the roles put on (ROLE_ST): seconds, and 절망's cut of the blows.
const ROLE_ST = { slow: 2.5, curse: 4, despairSec: 4, despair: 0.8, stun: 0.8 };

function riseOf(W, f) {
  const G = A.G();
  // (PK 손맛: 죽음의 값 — each fall within a minute PK.rise.per s more, at most cap; a bounty lost PK.rise.streak more)
  const cost = W.pk ? deathCost(W, f, PK.rise.per, PK.rise.cap, PK.rise.streak) : 0;
  // A 지존 felled near a 치유 of its side waits for the 부활 (the 치유 sees it lie and comes).
  if (f.jz && W.alive[f.team].some(m => m.wrole === 'medic' && !m.hero && d2(m, f) <= WROLE.reviveR)) {
    if (f.team === 0) A.later(0.5, () => { if (!W.over && f.dead) chat(W, f, 'needRez', '@war.needRez', { every: 10, p: 0.8 }); });
    return Math.max(RISE.wait, RISE.sec + cost);
  }
  return RISE.sec + rnd(0, 0.4) + (G.enraged && W.jaeng ? 1 : 0) + cost;
}
/** A kill's worth (KILLV): the felled one's strength over the killer's, less again for the same one within a minute. */
function killValue(W, f, by) {
  const G = A.G();
  if (W.raid || !by || !by.stats || by.team === f.team) return 1;
  const pw = x => Math.max(0.15, x.hero ? W.heroPw || 1 : x.pw || 1);
  const rel = clamp(Math.pow(pw(f) / pw(by), KILLV.exp), KILLV.lo, KILLV.hi);
  const log = by.killLog || (by.killLog = new Map());
  const was = (log.get(f) || []).filter(t => G.t - t < KILLV.repT);
  was.push(G.t);
  log.set(f, was);
  return rel / (1 + KILLV.rep * (was.length - 1));
}
/** The help in a fall: who put a status on the felled within six seconds, who mended its killer within five — an assist each. */
function helpAssists(W, f, by, dealt) {
  const G = A.G(), done = new Set([by]);
  for (const [who] of f.hitBy) if (who !== by && G.t - (f.hitBy.get(who) || -9) < 6 && (dealt.get(who) || 0) >= f.maxHp * 0.1) done.add(who);
  if (f.debBy) for (const [who, t] of f.debBy) if (!done.has(who) && who.team !== f.team && G.t - t < 6 && who.stats) { done.add(who); credit(who, 'assists', 1); }
  if (by && by.healBy) for (const [who, t] of by.healBy) if (!done.has(who) && G.t - t < 5 && who.stats && who.team === by.team) { done.add(who); credit(who, 'assists', 0.5); }
  if (f.debBy) f.debBy.clear();
}

/** Every WROLE.every s: who is a 지존 on each side, each fighter's part, and the 방해 떼. */
function warRoles(W) {
  const G = A.G();
  if (W.raid || G.t < (W.wroleT || 0)) return;
  W.wroleT = G.t + WROLE.every;
  W.jz = W.jz || {};
  W.packs = W.packs || [];
  for (const team of teamsOf(W)) {
    const own = W.bodies.filter(b => b.team === team && b.cls && !b.cmdr && !b.troop);
    if (!own.length) continue;
    const cps = own.map(b => b.cp || 0).concat(team === 0 ? [W.heroCp || 0] : []).sort((a, b) => b - a), n = cps.length;
    const med = cps[Math.floor(n / 2)];
    const jzCut = Math.max(cps[Math.max(0, Math.round(n * WROLE.jzTop) - 1)], med * WROLE.jzOver);
    const weakCut = Math.min(cps[Math.min(n - 1, Math.floor(n * (1 - WROLE.weakQ)))], med * WROLE.weakUnder);
    const jzs = [];
    for (const b of own) {
      b.jz = (b.cp || 0) >= jzCut;
      if (b.jz) jzs.push(b);
      const weak = !b.jz && (b.cp || 0) <= weakCut;
      const tend = b.role === 'healer' ? 'medic' : b.role === 'tank' || (WROLE.tank.includes(b.cls.id) && !weak) ? 'guard' : b.role === 'support' || WROLE.hex.includes(b.cls.id) ? 'hex' : 'fight';
      const was = b.wrole;
      b.wrole = b.jz ? 'carry' : weak && b.role !== 'healer' && b.role !== 'tank' && !b.relic && !b.carry ? 'swarm' : tend;
      if (was === 'swarm' && b.wrole !== 'swarm' && b.pack) packLeave(W, b);
    }
    if (team === 0) { W.heroJz = (W.heroCp || 0) >= jzCut; if (W.heroJz) jzs.push(W.hero); }
    W.jz[team] = jzs;
    // The 방해 떼: the weak not yet in one join the nearest with room, else make one.
    const free = own.filter(b => b.wrole === 'swarm' && !b.pack);
    for (const b of free) {
      let best = null, bd = 1e9;
      for (const pk of W.packs) {
        if (pk.team !== team || pk.members.length >= WROLE.pack.max) continue;
        const c = pk.c || [b.tx, b.ty], d = hypot(c[0] - b.tx, c[1] - b.ty);
        if (d < bd) { bd = d; best = pk; }
      }
      const loose = free.filter(x => x.wrole === 'swarm' && !x.pack).length;
      if (!best && loose >= WROLE.pack.min) best = packMake(W, team);
      if (!best) best = W.packs.filter(pk => pk.team === team).sort((a, c) => a.members.length - c.members.length)[0];
      if (best) { best.members.push(b); b.pack = best; }
    }
  }
  W.packs = W.packs.filter(pk => pk.members.length);
  for (const pk of W.packs) packTick(W, pk);
  // Who is swarmed (the 집중 mark): a 지존 two or more of a pack strike.
  for (const team of teamsOf(W)) for (const b of W.jz[team] || []) b.swarmN = 0;
  for (const pk of W.packs) if (pk.target && pk.phase === 'swarm') { const tt = pk.target; pk.target.swarmN = (pk.target.swarmN || 0) + pk.members.filter(m => !m.dead && d2(m, tt) <= 3).length; }
}
function packMake(W, team) {
  const pk = { id: (W.packN = (W.packN || 0) + 1), team, members: [], phase: 'gather', t: A.G().t, target: null, via: null, c: null };
  W.packs.push(pk);
  return pk;
}
function packLeave(W, b) {
  const pk = b.pack;
  b.pack = null;
  if (pk) pk.members = pk.members.filter(m => m !== b);
}
const packFoe = (W, pk) => { const t = pk.target; return t && (t.hero ? !A.G().dead : alive(t)) && !unseenHid(t) && !(campSafe(W) && inCamp(W, t)) ? t : null; };
/** A pack's turn: its middle, its 지존 to go for, the way round, the swarm. */
function packTick(W, pk) {
  const G = A.G(), P = WROLE.pack, live = pk.members.filter(m => !m.dead);
  pk.c = live.length ? [live.reduce((a, m) => a + m.tx, 0) / live.length, live.reduce((a, m) => a + m.ty, 0) / live.length] : null;
  if (!pk.c) { pk.phase = 'gather'; pk.t = G.t; return; }
  let t = packFoe(W, pk);
  if (!t || hypot(t.tx - pk.c[0], t.ty - pk.c[1]) > P.seek * 1.3) {
    // The nearest 지존 of the other sides, one no other pack of ours is on if there is one.
    let best = null, bs = 1e9;
    for (const ft of teamsOf(W)) if (ft !== pk.team) for (const j of W.jz[ft] || []) {
      if (j.hero ? G.dead : !alive(j)) continue;
      if (unseenHid(j) || (campSafe(W) && inCamp(W, j))) continue;
      const jj = j.hero ? W.hero : j, d = hypot(jj.tx - pk.c[0], jj.ty - pk.c[1]);
      if (d > P.seek) continue;
      const s = d + (W.packs.some(o => o !== pk && o.team === pk.team && o.target === j) ? 8 : 0);
      if (s < bs) { bs = s; best = j; }
    }
    if (best !== pk.target) { pk.target = best; pk.via = null; if (best && pk.phase === 'swarm') pk.phase = 'sneak'; }
    t = best;
  }
  if (!t) { pk.phase = 'gather'; return; }
  const tt = t.hero ? W.hero : t, dc = hypot(tt.tx - pk.c[0], tt.ty - pk.c[1]);
  const spread = live.reduce((a, m) => Math.max(a, hypot(m.tx - pk.c[0], m.ty - pk.c[1])), 0);
  if (pk.phase === 'gather') {
    if ((live.length >= P.min && spread <= 4) || G.t - pk.t > P.gather || dc <= P.near) {
      pk.phase = dc <= P.near ? 'swarm' : 'sneak';
      pk.t = G.t;
      // The way round: by a side way when the straight one is long (flankVia), else straight on.
      const fv = dc > 12 ? flankVia(W, [Math.round(pk.c[0]), Math.round(pk.c[1])], [tt.tx, tt.ty], pk.team) : null;
      pk.via = fv ? fv.via : null;
      packSay(W, pk, pk.via ? '@war.sneak' : '@war.swarm', t);
    }
  } else if (pk.phase === 'sneak') {
    if (pk.via && hypot(pk.via[0] - pk.c[0], pk.via[1] - pk.c[1]) < 3) pk.via = null;
    if (dc <= P.near) { pk.phase = 'swarm'; pk.t = G.t; packSay(W, pk, '@war.pin', t); }
  } else if (pk.phase === 'swarm') {
    if (dc > P.seek * 0.6) { pk.phase = 'sneak'; pk.via = null; }
    else if (live.length < 2 && pk.members.length >= P.min) { pk.phase = 'gather'; pk.t = G.t; }
    // 묶기: enough of the pack at it and it slowed — rooted a moment (then a while it does not take).
    const on = live.filter(m => d2(m, tt) <= 1.8).length;
    if (on >= P.rootN && (t.hero ? true : t.slow > 0) && G.t >= (t.rootImm || 0)) {
      t.rootImm = G.t + P.rootSec + P.rootImm;
      afflict(W, live.find(m => d2(m, tt) <= 1.8), t, 'root', P.rootSec);
      if (W.rstat) W.rstat.roots = (W.rstat.roots || 0) + 1;
      if (onScreen(tt)) shout(W, live[0], '묶었다');
    }
  }
}
/** A pack's word: over a member's head, in the chat when it is ours. */
function packSay(W, pk, key, t) {
  const live = pk.members.filter(m => !m.dead);
  if (!live.length) return;
  const b = pick(live), ctx = { name: t ? (t.hero ? W.hero.name : t.name) : '' };
  if (pk.team === 0) chat(W, b, 'pack' + key, key, { every: 9, p: 0.85, ctx });
  else if (d2(b, W.hero) < 12) talk(W, b, key, ctx);
}
/** A status put on by a role: on a fighter its own fields (the holds by holdCheck's limits), on the hero its statuses (game.js). */
function afflict(W, src, t, kind, sec) {
  const G = A.G();
  if (!t || !src) return false;
  if (t.hero) {
    if (G.dead) return false;
    if (G.t < (W.escapeT || 0) && (ESCAPE_STS.includes(kind) || kind === 'root')) return false; // (탈출's 2 s)
    if (kind === 'stun' || kind === 'root') {
      if (G.t < (W.heroHoldImm || 0)) return false;
      W.heroHoldImm = G.t + (kind === 'root' ? 1.2 : 0.8) + Math.max(TOP.immMin, WAR_FAIR.holdImm / topK(W));
    }
    A.heroStatus(kind === 'root' ? 'freeze' : kind, src);
  } else {
    if (kind === 'slow') t.slow = Math.max(t.slow || 0, sec);
    else if (kind === 'curse') t.curse = Math.max(t.curse || 0, sec);
    else if (kind === 'despair') t.despairT = Math.max(t.despairT || 0, G.t + sec);
    else if (kind === 'root') t.rootT = Math.max(t.rootT || 0, G.t + sec);
    else if (kind === 'stun') {
      const was = t.stun || 0;
      t.stun = Math.max(was, sec);
      holdCheck(W, t);
      t.stunPrev = t.stun;
      if (!(t.stun > was + 0.05)) return false;
    }
  }
  (t.debBy || (t.debBy = new Map())).set(src, G.t);
  if (W.rstat) W.rstat.deb = (W.rstat.deb || 0) + 1;
  return true;
}
/** What it puts on, by its kit: a hold where its kit holds, else in turn a slow, a curse, 절망. */
function hexOf(b) {
  if (b.ccKit === undefined) b.ccKit = (b.skills || []).find(sk => sk.d && (sk.d.stun || sk.d.hold || sk.d.freeze || sk.d.para)) || null;
  b.hexI = ((b.hexI || 0) + 1) % 4;
  if (b.ccKit && b.hexI === 0) return 'stun';
  return ['slow', 'curse', 'despair', 'slow'][b.hexI];
}
function hexCast(W, b, t, kind) {
  const tt = t.hero ? W.hero : t;
  const ok = afflict(W, b, t, kind, kind === 'stun' ? ROLE_ST.stun : kind === 'despair' ? ROLE_ST.despairSec : ROLE_ST[kind]);
  if (!ok) return false;
  // its look: its holding skill, or its first spell, on the struck (a few at a time)
  const sk = kind === 'stun' && b.ccKit ? b.ccKit : (b.skills || [])[0];
  if (sk && (onScreen(b) || onScreen(tt)) && fxOk()) aiCast(W, b, sk.id, { at: tt, foes: [tt] });
  if (onScreen(tt)) shout(W, b, { slow: '둔화', curse: '저주', despair: '절망', stun: '기절' }[kind]);
  pose(b, 'cast');
  face(b, tt);
  return true;
}

/** A fighter's part this thought (think, before the war's own): true when it acted. */
function roleThink(W, b, order) {
  const G = A.G();
  if (W.raid || !b.wrole || b.carry || b.relic || b.cmdr || b.troop) return false;
  if (b.wrole === 'swarm') return swarmThink(W, b, order);
  if (b.wrole === 'hex') return hexThink(W, b);
  if (b.wrole === 'guard') return guardThink(W, b);
  return false;
}
const jzAlive = j => j && (j.hero ? !A.G().dead : alive(j));
function foeJzNear(W, b, r) {
  let best = null, bd = r;
  for (const ft of teamsOf(W)) if (ft !== b.team) for (const j of W.jz[ft] || []) {
    if (!jzAlive(j) || unseenHid(j) || (campSafe(W) && inCamp(W, j))) continue;
    const d = d2(b, j.hero ? W.hero : j);
    if (d < bd) { bd = d; best = j; }
  }
  return best;
}
function swarmThink(W, b, order) {
  const G = A.G(), pk = b.pack;
  if (!pk || !pk.c) return false;
  const t = packFoe(W, pk);
  if (!t) return false;
  const tt = t.hero ? W.hero : t;
  const near = nearest(W, b, b.kit.range + 0.5);
  if (pk.phase === 'gather' || (pk.phase !== 'swarm' && hypot(b.tx - pk.c[0], b.ty - pk.c[1]) > 7)) {
    // to the pack (one risen at its camp walks back to it), striking only what is in reach
    if (near) act(W, b, near);
    b.dest = snap(W, Math.round(pk.c[0] + (b.fjx || 0)), Math.round(pk.c[1] + (b.fjy || 0)));
    return true;
  }
  if (pk.phase === 'sneak') {
    if (near && near !== tt && d2(b, near) <= 1.5) act(W, b, near);
    const to = pk.via || [tt.tx, tt.ty], k = pk.members.indexOf(b);
    b.dest = snap(W, to[0] + ((k % 3) - 1), to[1] + (Math.floor(k / 3) - 0.5 > 0 ? 1 : 0));
    return true;
  }
  // swarm: on it, the holds in turn
  if (G.t >= (b.hexT || 0) && d2(b, tt) <= Math.max(2, b.kit.range + 0.5)) {
    b.hexT = G.t + rnd(...WROLE.pack.hex);
    hexCast(W, b, t, hexOf(b));
  }
  return partStrike(W, b, tt, 'pack');
}
function hexThink(W, b) {
  const G = A.G(), t = foeJzNear(W, b, WROLE.hexR);
  if (!t || hpk(b) < 0.3) return false;
  const tt = t.hero ? W.hero : t;
  if (G.t >= (b.hexT || 0) && d2(b, tt) <= Math.max(4.5, b.kit.range + 0.5)) {
    b.hexT = G.t + rnd(...WROLE.hexEvery);
    if (hexCast(W, b, t, hexOf(b)) && b.team === 0) chat(W, b, 'hex', '@war.hex', { every: 14, p: 0.5, ctx: { name: tt.name } });
  }
  return partStrike(W, b, tt, 'hex');
}
function guardThink(W, b) {
  const G = A.G();
  let ca = null, cd = WROLE.guardR;
  for (const j of W.jz[b.team] || []) { if (!jzAlive(j)) continue; const d = d2(b, j.hero ? W.hero : j); if (d < cd) { cd = d; ca = j.hero ? W.hero : j; } }
  if (!ca) return false;
  // peel: whoever struck our 지존 these two seconds, or one of a pack on it
  let foe = ca.lastHitBy && ca.lastHitBy.war && alive(ca.lastHitBy) && ca.lastHitBy.team !== b.team && G.t - (ca.lastHitT || -9) < 2 && d2(ca.lastHitBy, ca) < 6 ? ca.lastHitBy : null;
  if (!foe || !foe.pack) for (const e of foesOf(W, b.team)) if (e.pack && e.wrole === 'swarm' && !e.dead && d2(e, ca) <= 2.5) { foe = e; break; }
  if (foe) {
    if (b.cd.c <= 0 && d2(b, foe) < 3) { taunt(W, b); if (b.team === 0) chat(W, b, 'peelJz', '@war.peelJz', { every: 12, p: 0.6, ctx: { name: ca.name } }); }
    if (W.rstat) W.rstat.peel = (W.rstat.peel || 0) + 1;
    return partStrike(W, b, foe, 'guard');
  }
  // by it: a step or two toward the nearest foe of it
  if (cd > 3.5) {
    const n = nearest(W, b, b.kit.range + 0.5);
    if (n) act(W, b, n);
    b.dest = snap(W, ca.tx + (b.fjx || 0), ca.ty + (b.fjy || 0) + 1);
    return true;
  }
  return false;
}
/** A 치유's 지존: the nearest of its side's (the hero first when it is one), within WROLE.medicR. */
function medicWard(W, b) {
  const G = A.G();
  if (b.wrole !== 'medic' || W.raid) return null;
  if (b.team === 0 && W.heroJz && !G.dead && d2(b, W.hero) < WROLE.medicR) return W.hero;
  let best = null, bd = WROLE.medicR;
  for (const j of W.jz[b.team] || []) { if (j.hero || !alive(j)) continue; const d = d2(b, j); if (d < bd) { bd = d; best = j; } }
  return best;
}
/** A 치유's 부활: the fallen of its side near (a 지존 first; the hero too), walked to and raised over RISE.raise s. True while at it. */
function medicRevive(W, b) {
  const G = A.G();
  if (W.raid || b.cd.r > 0) return false;
  let g = b.rez && W.ghosts.includes(b.rez) && b.rez.b.dead ? b.rez : null;
  if (!g) {
    let bs = 1e9;
    for (const x of W.ghosts) {
      const f = x.b;
      if (f.team !== b.team || f.cmdr || f.troop || (x.raiser && x.raiser !== b && !x.raiser.dead)) continue;
      if (f.hero ? !G.dead || W.heroOut : !f.dead) continue;
      const left = (f.hero ? W.heroBack : f.respawnAt) - G.t, d = hypot(x.tx - b.tx, x.ty - b.ty);
      if (d > WROLE.reviveR || left < d * 0.3 + 0.4) continue;
      const s = d - (f.jz || f.hero ? 6 : 0);
      if (s < bs) { bs = s; g = x; }
    }
    if (!g) return false;
    b.rez = g;
    g.raiser = b;
    g.raise = 0;
    if (b.team === 0) chat(W, b, 'rezGo', '@war.rezGo', { every: 8, p: 0.8, ctx: { name: g.b.hero ? W.hero.name : g.b.name } });
    else if (d2(b, W.hero) < 12) talk(W, b, '@war.rezGo', { name: g.b.name });
  }
  const f = g.b, d = hypot(g.tx - b.tx, g.ty - b.ty);
  // (the fallen lies while it is being raised)
  const hold = G.t + RISE.raise + 0.6;
  if (f.hero) W.heroBack = Math.max(W.heroBack, Math.min(hold, G.t + 4)); else f.respawnAt = Math.max(f.respawnAt, hold);
  if (d > 1.5) { b.dest = snap(W, g.tx, g.ty); g.raise = 0; return true; }
  b.dest = null;
  g.raise = (g.raise || 0) + 0.125;
  g.raiser = b;
  pose(b, 'cast');
  if (g.raise === 0.125) { cue(b, 1); shout(W, b, '부활'); }
  if (g.raise < RISE.raise) return true;
  b.rez = null;
  g.raiser = null;
  if (f.hero) reviveHero(W, b, g);
  else { revive(W, b, g); if (f.team === 0 && f.jz && d2(f, W.hero) < 12) A.banner(`${f.name} 부활!`); }
  b.cd.r = RISE.reviveCd;
  return true;
}
/** A fall, for the roles: a 지존 felled by a pack, a pack's own fall (it rises and goes again). */
function roleFall(W, f, by) {
  const G = A.G();
  const st = W.rstat || (W.rstat = { rev: 0, revJz: 0 });
  if (f.jz || (f.hero && W.heroJz)) {
    const pk = by && by.pack;
    const n = [...f.hitBy].filter(([who, t]) => who && who.team !== f.team && G.t - t < 6).length;
    if (pk || n >= 3) st.jzPack = (st.jzPack || 0) + 1;
    st.jzDown = (st.jzDown || 0) + 1;
    if (pk && pk.target === f) {
      packSay(W, pk, '@war.jzDown', f);
      const bt = by.team;
      partSay(W, 'jzPack' + bt, bt, `${W.teams[bt].name} 방해 떼, ${W.teams[f.team].name} 지존 ${tn(f.hero ? W.hero : f)} 격파`, { say: f.hero || d2(f.hero ? W.hero : f, W.hero) < 14, banner: bt === 0 && d2(f.hero ? W.hero : f, W.hero) < 14, every: 20 });
    }
  }
  if (f.pack && f.team === 0 && Math.random() < 0.35) A.later(rnd(0.6, 1.2), () => { if (!W.over) chat(W, f, 'again', '@war.again', { every: 12, p: 0.7 }); });
}

// ------------------------------------------------ 전장의 역할: 최강자·묶기·암살·보호 (warrank 2026-11-29)
// "엔드스펙 장비를 낀 적이면 혼자서도 여럿을 상대할 만큼 강해야 하고, 그런 적에게 상태이상을 걸고 우리 팀 최강자와 맞대결로 잡고,
// 서포터를 쳐내고 상태이상을 거는 자를 찾아 암살하는 포지션" — each fighter's part on the field, by its 전투력, kit and way:
//  - 최강자 (ace): each guild's strongest (its 전투력 at least PARTS.aceCp — 5.2만 on the old scale, cpScale — and PARTS.aceOver over its guild's middle; the hero
//    too, when it is that one): it seeks the other guild's ace within PARTS.aceSeek tiles (에이스 맞대결) and, unmet, presses on
//    the crowd — at the 초절정's strength it beats one 삼류 always, two most times, three now and then (1:N bouts).
//  - 묶기 (cc): a fighter whose kit holds (기절·마비·빙결) or a 책사: every PARTS.ccEvery s it puts a hold of PARTS.ccSec on the
//    other side's ace within PARTS.ccRange (as every hold, WAR_FAIR holdMax · holdImm), and those of its side near the held
//    ace strike it while it is held (집중).
//  - 암살 (assassin): the hunters and divers (warStyle) — their prey the healers, 책사 and 묶기 first (PARTS.prey).
//  - 보호 (peel): a tank or 책사 near its side's healer, 책사 or 묶기 struck by an assassin turns on the assassin.
// The tags (b.ace, b.cc, b.assassin) are this file's own; the balance work's style archetypes (탱·회피·균형·지원) can feed them
// (partsOf) when they come. Every turn of it is a moment of the war (결정적 순간) and, near the hero or ours, a line in the chat.
const PARTS = { aceCp: cpScale(52000), aceOver: 1.35, aceSeek: 12, ccEvery: 10, ccSec: 1.2, ccRange: 5.5, focusR: 6, prey: { healer: 6, support: 4, cc: 3 }, peelR: 7, streakN: 3, streakT: 12, sayEvery: 18 };
/** Each fighter's part (after its 전투력, kit and way are set): the aces of each side, the holders, the assassins. */
function partsOf(W) {
  if (W.raid) return;
  W.aces = {};
  for (const team of teamsOf(W)) {
    const own = W.bodies.filter(b => b.team === team && b.cls && !b.cmdr && !b.troop);
    const mean = own.reduce((a, b) => a + (b.cp || 0), 0) / Math.max(1, own.length);
    for (const b of own) {
      b.ace = false;
      b.cc = b.role === 'support' || (b.skills || []).some(sk => sk.d && (sk.d.stun || sk.d.hold || sk.d.freeze || sk.d.para));
      b.assassin = b.style === 'hunter' || b.style === 'diver';
    }
    const top = own.slice().sort((a, b) => (b.cp || 0) - (a.cp || 0))[0];
    let ace = top && top.cp >= PARTS.aceCp && top.cp >= mean * PARTS.aceOver ? top : null;
    // The hero is its guild's ace when it is stronger than its best (its blows and life as its 전투력's: heroWarShare).
    if (team === 0 && W.heroCp >= PARTS.aceCp && W.heroCp >= mean * PARTS.aceOver && (!top || W.heroCp > top.cp * 0.9)) ace = W.hero;
    if (ace && !ace.hero) ace.ace = true;
    W.aces[team] = ace;
  }
}
function aceOf(W, team) { const a = W.aces && W.aces[team]; return a && (a.hero ? !A.G().dead : alive(a)) ? a : null; }
function partSay(W, key, team, text, o = {}) {
  const G = A.G(), k = (W.partSaid = W.partSaid || {});
  if (G.t - (k[key] || -99) < (o.every || PARTS.sayEvery)) return false;
  k[key] = G.t;
  moment(W, text, team, { kind: key, hero: !!o.hero, big: !!o.big });
  if (o.say !== false) A.say(text, team === 0 ? 'sys' : 'warn');
  if (o.banner) A.banner(text);
  return true;
}
/** A fighter's part this thought (think, after its own retreat): true when it acted. */
function partThink(W, b, order) {
  const G = A.G();
  if (W.raid || W.jaeng || W.muhan || b.carry || b.role === 'healer') return false;
  warHuntParty(W);
  // (사냥조: 영웅을 쫓는 동안은 명령보다 먼저, 들판을 가로질러)
  if (b.hparty > W.t && !G.dead && !unseenHid(W.hero) && !inCamp(W, W.hero) && b.state !== 'retreat') return partStrike(W, b, W.hero, 'hunt');
  if (order.kind === 'follow' || order.kind === 'rally') return false;
  // (통합 대항전: the treasure's focus and peel come first, thinkGrand; the other side's ace is the nearest of the three)
  if (W.grand && b.relic) return false;
  let foeT = 1 - b.team, foeAce = aceOf(W, foeT);
  if (W.grand) { foeAce = null; for (const t of W.teamIds) { const a = t !== b.team && aceOf(W, t); if (a && (!foeAce || d2(b, a) < d2(b, foeAce))) { foeAce = a; foeT = t; } } }
  // 묶기: the hold on the other side's ace.
  if (b.cc && foeAce && G.t >= (b.ccT || 0) && d2(b, foeAce) <= PARTS.ccRange) {
    const held = foeAce.hero ? bindHero(W, b) : bindAce(W, b, foeAce);
    b.ccT = G.t + PARTS.ccEvery * rnd(0.85, 1.15);
    if (held) {
      partSay(W, 'bind' + b.team, b.team, `${W.teams[b.team].name} ${tn(b)}, 상대 최강자 ${tn(foeAce)} 묶음`, { say: foeAce.hero || d2(b, W.hero) < 14, every: 30 });
      if (b.team === 0) chat(W, b, 'bind', [`${foeAce.name} 묶었어요! 다 같이!`, '최강자 묶음! 지금 쳐요!', '묶었다 집중!!'], { every: 12, must: true, emo: 'ready' });
    }
  }
  // 집중: the held ace, by those of its foes near it.
  // (전쟁 점검 2026-12-14: 영웅이 묶였을 때는 집중이 꺼져 있었다. 이제 영웅도 묶이면 곁의 적이 달려든다)
  if (foeAce && (foeAce.hero ? W.heroHeldUntil > G.t : foeAce.holdEnd > G.t) && d2(b, foeAce) <= PARTS.focusR && !b.timid) return partStrike(W, b, foeAce, 'focus');
  // 보호: an assassin on one of ours who keeps the side up.
  if (b.role === 'tank' || b.role === 'support') {
    for (const m of W.alive[b.team]) {
      if (m === b || m.hero || m.troop || m.cmdr || !(m.role === 'healer' || m.role === 'support' || m.cc)) continue;
      const by = m.lastHitBy;
      if (!by || !by.assassin || !alive(by) || G.t - (m.lastHitT || -9) > 2 || d2(b, m) > PARTS.peelR) continue;
      if (b.target !== by) { b.peelOn = by; if (b.team === 0) chat(W, b, 'peel', [`${m.name} 지켜요! ${by.name} 붙었어요`, '치유사 건드리지 마!', '암살 막는다!'], { every: 15, p: 0.6 }); }
      return partStrike(W, b, by, 'peel');
    }
  }
  // 에이스 맞대결: the ace goes for the other side's ace.
  if (b.ace && foeAce && d2(b, foeAce) <= PARTS.aceSeek && hpk(b) > 0.35 && Math.abs(b.tx - order.x) + Math.abs(b.ty - order.y) <= 16) {
    const key = [b.id, foeAce.hero ? 'h' : foeAce.id].sort().join(':');
    if (d2(b, foeAce) <= b.kit.range + 1.5 && W.duelAce !== key) {
      W.duelAce = key;
      partSay(W, 'aceDuel', b.team, `으뜸 맞대결: ${W.teams[b.team].name} ${tn(b)} 대 ${W.teams[foeT].name} ${tn(foeAce)}`, { hero: foeAce.hero, big: foeAce.hero, say: foeAce.hero || d2(b, W.hero) < 14, banner: foeAce.hero || d2(b, W.hero) < 12, every: 30 });
    }
    return partStrike(W, b, foeAce, 'ace');
  }
  return false;
}
/** 대항전·통합 대항전 사냥조 (전쟁 점검 2026-12-14): 「쟁」에만 있던 고수 사냥조를 대항전에도. 영웅이 판보다 PARTY.over배 넘게 세면 PARTY.every초마다
 *  적 문파의 센 몇이 묶기 하나를 끼워 영웅만 쫓는다. 사용자 "8만대인데 전장을 휩쓸고 다니고 죽지도 않음": 대항전에서 영웅을 노리는 장치가 연속 처치 하나뿐이었다. */
function warHuntParty(W) {
  const G = A.G();
  if (W.aiOnly || W.duel || G.dead || !(W.fieldCp > 0) || W.t < (W.partyAt ??= PARTY.first + 15)) return;
  W.partyAt = W.t + PARTY.every - 5;
  const gap = W.heroCp / W.fieldCp;
  if (gap < PARTY.over) return;
  const foes = (W.grand && W.teamIds ? W.teamIds : [0, 1]).filter(t => t !== 0 && W.alive[t] && W.alive[t].length >= 3);
  if (!foes.length) return;
  const t = foes[(W.partyN = (W.partyN || 0) + 1) % foes.length];
  const n = Math.min(PARTY.max, PARTY.n + 1 + Math.floor((gap - PARTY.over) / PARTY.step));
  const live = W.alive[t].filter(b => b.cls && !b.carry && !b.relic && b.role !== 'healer' && !b.dead && !b.troop && !b.cmdr);
  const cc = live.filter(b => b.cc).sort((a, c) => (c.cp || 0) - (a.cp || 0))[0];
  const pool = [...(cc ? [cc] : []), ...live.filter(b => b !== cc).sort((a, c) => (c.cp || 0) - (a.cp || 0))].slice(0, n);
  if (pool.length < 2) return;
  for (const b of pool) b.hparty = W.t + PARTY.sec;
  const lead = pool[0];
  A.herald('암살조 출격', `${W.teams[t].name} ${lead.name} 외 ${pool.length - 1}명`, 'red', { pri: 5, snd: 'boss', shake: 0.1 });
  A.say(`[대항전] ${W.teams[t].name}의 ${lead.name} 외 ${pool.length - 1}명이 암살조를 꾸려 나를 쫓습니다.`, 'warn');
  lead.bubble = { text: pick(['저 녀석부터 눕힌다', '최강자 사냥 간다 따라와', '묶고 다 같이 친다', '오늘은 네 차례다']), t: G.t };
  if (W.diag) W.diag.party = (W.diag.party || 0) + 1;
}
function partStrike(W, b, t, why) {
  const G = A.G();
  if (b.target !== t) b.retargetT = G.t + rnd(2, 3.5);
  b.target = t;
  b.tWhy = why;
  const dist = d2(b, t), range = b.kit.range;
  if (range > 1) b.dest = dist > range ? [t.tx, t.ty] : dist < 2 ? [clamp(b.tx + (Math.sign(b.tx - t.tx) || 1) * 2, 0, W.map.cols - 1), b.ty] : null;
  else b.dest = dist > 1.5 ? meleeSlot(W, b, t, 1.5) || bladeDest(W, b, t, 1.5) : null;
  if (dist <= range + 0.5) act(W, b, t);
  return true;
}
/** The hold on an AI ace (its kit's own hold drawn when it has one); false when the ace shook it off (WAR_FAIR.holdImm). */
function bindAce(W, b, t) {
  const G = A.G();
  const was = t.stun || 0;
  t.stun = Math.max(was, PARTS.ccSec);
  holdCheck(W, t);
  t.stunPrev = t.stun;
  if (!(t.stun > was + 0.05)) return false;
  t.boundBy = b; t.boundT = G.t;
  const sk = (b.skills || []).find(x => x.d && (x.d.stun || x.d.hold || x.d.freeze || x.d.para));
  if (sk && (onScreen(b) || onScreen(t)) && fxOk()) aiCast(W, b, sk.id, { at: t, foes: [t] });
  shout(W, b, '묶기');
  return true;
}
/** The hold on the hero, when it is the other side's ace (its own wards, game.js heroStatus, as a boss's). */
function bindHero(W, b) {
  const G = A.G();
  if (G.dead || G.t < (W.heroHoldImm || 0)) return false;
  W.heroHoldImm = G.t + 0.8 + Math.max(TOP.immMin, WAR_FAIR.holdImm / topK(W));
  W.heroHeldUntil = G.t + 1.6; // (묶기 뒤 1.6초: 곁의 적이 몰려와 친다, partThink 집중)
  if (A.G().t >= (W.escapeT || 0)) A.heroStatus('stun', b);
  shout(W, b, '묶기');
  return true;
}
/** What a fall means for the parts: an assassin's prey, an ace's streak, an ace brought down while held. */
function partFall(W, f, by) {
  const G = A.G();
  if (W.raid || W.jaeng || W.muhan || !by || by.team === f.team) return;
  const bt = by.team, name = x => tn(x);
  if (by.assassin && (f.role === 'healer' || f.role === 'support' || f.cc))
    partSay(W, 'assassin' + bt, bt, `책사 암살: ${W.teams[bt].name} ${name(by)}, ${W.teams[f.team].name} ${f.role === 'healer' ? '치유사' : f.cc && f.role !== 'support' ? '묶기 담당' : '책사'} ${f.name} 처치`, { say: d2(f, W.hero) < 16, every: 20 });
  const isAce = x => x && (x.hero ? W.aces && W.aces[0] === W.hero : x.ace);
  if (isAce(by)) {
    const ks = by.aceKs = (by.aceKs || []).filter(t => G.t - t < PARTS.streakT);
    ks.push(G.t);
    if (ks.length === PARTS.streakN) partSay(W, 'aceRun' + bt, bt, `${W.teams[bt].name} 최강자 ${name(by)}, 연달아 ${PARTS.streakN}명 처치`, { big: true, hero: !!by.hero, banner: bt !== 0 && d2(by, W.hero) < 16, every: 40 });
  }
  if (f.ace && f.boundT && G.t - f.boundT < 5 && f.boundBy)
    partSay(W, 'aceDown' + bt, bt, `${W.teams[bt].name}, ${f.boundBy.name}의 묶기로 최강자 ${tn(f)} 격파`, { big: bt === 0, banner: bt === 0 && d2(f, W.hero) < 16, every: 20 });
  else if (f.ace && by.hero) partSay(W, 'aceDown0', 0, `내가 ${W.teams[f.team].name} 최강자 ${tn(f)} 격파`, { hero: true, big: true, banner: true, every: 20 });
}
/**
 * Two who meet alone (no friend of either within four tiles) fight it out: the others near let
 * them be a few seconds (pickFoe passes a duellist over), and someone calls it now and then.
 */
function duelCheck(W, b, t) {
  const G = A.G();
  if (b.duel && b.duel.until > G.t) return;
  if (t.gate || t.cmdr || t.troop || (t.duel && t.duel.until > G.t)) return;
  const alone = (x, list) => !list.some(o => o !== x && !o.gate && !o.troop && Math.abs(o.tx - x.tx) + Math.abs(o.ty - x.ty) <= 4);
  if (!alone(b, W.alive[b.team]) || !alone(t, W.alive[t.team])) return;
  const until = G.t + rnd(6, 10);
  b.duel = { with: t, until };
  t.duel = { with: b, until };
  if (W.diag) W.diag.duels = (W.diag.duels || 0) + 1;
  const ours = b.team === 0 ? b : t.team === 0 ? t : null;
  if (ours) {
    const near = W.alive[0].filter(m => m !== ours && !m.troop && !m.cmdr && !m.hero && d2(m, ours) < 12);
    if (ours.hero) chat(W, pick(near.length ? near : [ours]), 'duel', ['1:1 붙었다! 구경 ㄱㄱ', '오 1:1 ㅋㅋ', '이겨라!!'], { every: 30, p: 0.8 });
    else if (near.length) chat(W, pick(near), 'duel', [`${ours.name} 1:1 붙었다!`, '1:1 떴다 ㅋㅋ', '저기 1:1 중'], { every: 25, p: 0.6, emo: Math.random() < 0.5 ? 'popcorn' : null });
    else if (d2(ours, W.hero) < 14) chat(W, ours, 'duel', ['1:1 하자 ㅋ', '덤벼!'], { every: 25, p: 0.5 });
  }
}
/** A duellist the fighter should pass over (another's fight), true when so. */
function inDuel(W, b, e) {
  const d = e.duel;
  return !!(d && d.until > A.G().t && d.with !== b && alive(d.with));
}

// ------------------------------------------------ the weak hide (숨기)
// A weak player in a guild war does not stand in the middle of it: it keeps to the edge, and when
// the odds turn (outnumbered, its life low, a healer jumped with no tank by) it runs behind a
// wall or into a corner out of the enemy's sight, waits there, peeks out, and comes back in when
// its friends are winning; caught there, it runs to them shouting for help. A few of each guild
// at most, and never the one carrying a crate: the objectives go on. Hunters look in the corners.

const HIDE_MAX = 3;

/** Whether a fighter is one of the timid: the cautious, some weak healers, a few other weak ones. */
function timidOf(W, f) {
  if (W.raid || f.role === 'tank') return false;
  const weak = f.pw < 0.94 || f.lv <= 22;
  if (f.style === 'cautious') return true;
  if (f.role === 'healer') return weak && Math.random() < 0.5;
  return weak && Math.random() < 0.15;
}

/** Whether the walk grid lets one see from (ax, ay) to (bx, by): no closed tile on the line between. */
function los(W, ax, ay, bx, by) {
  const m = W.map, n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
  for (let i = 1; i < n; i++) {
    const x = Math.round(ax + (bx - ax) * i / n), y = Math.round(ay + (by - ay) * i / n);
    if ((x !== ax || y !== ay) && (x !== bx || y !== by) && !m.walk[y * m.cols + x]) return false;
  }
  return true;
}

/** A hider in its corner, out of b's sight: passed over (the war's look-arounds) unless right by it. */
function unseen(W, b, e, d) {
  if (e.lurk > A.G().t && d > AMBUSH_SEE) return true; // (매복: half seen, passed over beyond 3.5 tiles)
  return !!(e.hide && e.hide.phase === 'wait' && d > 2.5 && !los(W, b.tx, b.ty, e.tx, e.ty));
}

/**
 * A place to hide from the foes near (walking distance up to nine): out of their sight lines (a
 * wall between), tucked against walls (a corner, a nook, a side yard), away from them and not
 * through them. Null when there is none worth it.
 */
function hideSpot(W, b, foes) {
  const m = W.map, cols = m.cols, rows = m.rows, seen = new Set();
  const q = [[b.tx, b.ty, 0]];
  foes = foes.filter(e => Math.abs(e.tx - b.tx) + Math.abs(e.ty - b.ty) <= 18);
  seen.add(b.ty * cols + b.tx);
  let best = null, bs = -1e9;
  const fx = foes.reduce((a, e) => a + e.tx, 0) / foes.length, fy = foes.reduce((a, e) => a + e.ty, 0) / foes.length;
  for (let h = 0; h < q.length; h++) {
    const [x, y, st] = q[h];
    if (st >= 2) {
      let near = 1e9, sees = 0;
      for (const e of foes) {
        const d = Math.abs(e.tx - x) + Math.abs(e.ty - y);
        near = Math.min(near, d);
        if (d <= 16 && los(W, e.tx, e.ty, x, y)) { sees++; break; }
      }
      if (!sees && near >= 4) {
        let wall = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((dx || dy) && (nx < 0 || ny < 0 || nx >= cols || ny >= rows || !m.walk[ny * cols + nx])) wall++;
        }
        if (wall >= 2) {
          // Away from the foes (not round them to the far side of the fight).
          const away = (Math.abs(x - fx) + Math.abs(y - fy)) - (Math.abs(b.tx - fx) + Math.abs(b.ty - fy));
          // (A corner or a nook, three sides walled or more, well before a wall's foot.)
          const sc = (wall >= 3 ? 3 : 0) + Math.min(5, wall) * 1.2 + Math.min(near, 9) * 0.5 + clamp(away, -4, 4) * 0.6 - st * 0.3 - (A.occ.has(k2(x, y)) ? 4 : 0);
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
      }
    }
    if (st >= 9) continue;
    for (const [dx, dy] of DIR4) {
      const nx = x + dx, ny = y + dy, ni = ny * cols + nx;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(ni) || !open(W, nx, ny, b.team)) continue;
      // Not past a foe to get there.
      if (foes.some(e => Math.abs(e.tx - nx) + Math.abs(e.ty - ny) <= 1)) continue;
      seen.add(ni);
      q.push([nx, ny, st + 1]);
    }
  }
  return best;
}

/** Test counters (__warState().diag.hide): how often the timid hide, why, how it ends, for how long. */
function hideDiag(W) {
  return W.diag && (W.diag.hide = W.diag.hide || { starts: 0, team: [0, 0], why: {}, found: 0, fled: 0, peeks: 0, back: 0, timeout: 0, time: 0, n: 0, max: 0 });
}

/** The hider stops hiding (how: back in, fled, …); its time hidden counted. */
function endHide(W, b, how) {
  const G = A.G(), h = b.hide;
  if (!h) return;
  b.hide = null;
  b.hideCd = G.t + rnd(10, 20);
  const D = hideDiag(W);
  if (D) {
    const t = G.t - h.at0;
    D.time += t; D.n++; D.max = Math.max(D.max, t);
    D[how] = (D[how] || 0) + 1;
  }
}

/** A hider come upon in its corner. */
function found(W, t, by) {
  t.hide.found = true;
  t.hide.by = by;
  const D = hideDiag(W);
  if (D) {
    D.found++;
    if (by.style === 'hunter') D.byHunter = (D.byHunter || 0) + 1;
    (D.log = D.log || []).length < 12 && D.log.push([Math.round(W.t), t.team, t.name, t.tx, t.ty, by.name, by.style || '']);
  }
  if (t.team === 0) chat(W, t, 'found', ['살려줘요!!', '들켰다 ㅠㅠ', '저 좀 살려줘요!', '헉 찾아왔어'], { every: 8, p: 0.9, emo: Math.random() < 0.5 ? 'surprise' : null });
  else if (by.team === 0) chat(W, by, 'found', ['숨어 있는 거 찾았다 ㅋㅋ', '거기 숨어 있었네?', '구석에 하나 있다 ㅋ'], { every: 12, p: 0.8 });
}

/**
 * The timid's play: true when it acted. Out of a fight going badly into a hiding place, there a
 * while, a peek, back in when the odds are good; caught, away to its friends.
 */
function hideThink(W, b, order) {
  const G = A.G();
  if (!b.timid || b.carry || W.raid) return false;
  const h = b.hide;
  const foes = foesOf(W, b.team), mates = W.alive[b.team];
  const count = (list, x, y, r) => { let n = 0; for (const o of list) if (o !== b && !o.gate && Math.abs(o.tx - x) + Math.abs(o.ty - y) <= r) n++; return n; };
  const k = hpk(b);
  if (!h) {
    if (G.t < (b.hideCd || 0)) return false;
    const near = foes.filter(e => !e.gate && !e.troop && Math.abs(e.tx - b.tx) + Math.abs(e.ty - b.ty) <= 6);
    if (!near.length) return false;
    const nf = near.length, nm = count(mates, b.tx, b.ty, 5);
    const struck = G.t - (b.lastHitT || -9) < 1.5;
    // In the 결전 only the hurt hide: the rest come to the point.
    let why = null;
    if (k < 0.4) why = 'low';
    else if (W.phase !== 'final' && b.role === 'healer' && struck && !mates.some(m => m.role === 'tank' && d2(m, b) < 3)) why = 'healer';
    else if (W.phase !== 'final' && nf >= 2 && nf > nm + 1) why = 'odds';
    if (!why) return false;
    let n = 0;
    for (const m of mates) if (m.hide) n++;
    if (n >= HIDE_MAX) return false;
    b.hideCd = G.t + 2; // (looked, and found no place: not again at once)
    const spot = hideSpot(W, b, foes.filter(e => !e.gate));
    if (!spot) return false;
    // Seen going: the hunters of the other side know where to look.
    const seer = Math.random() < 0.8 ? near.find(e => los(W, e.tx, e.ty, b.tx, b.ty)) : null;
    const seenBy = seer ? seer.team : -1;
    b.hide = { spot, phase: 'go', at0: G.t, until: G.t + rnd(8, 16), why, seenBy, found: false, fight: [b.tx, b.ty] };
    b.state = 'go';
    b.retreatTo = undefined;
    const D = hideDiag(W);
    if (D) { D.starts++; D.team[b.team]++; D.why[why] = (D.why[why] || 0) + 1; }
    chat(W, b, 'hide', why === 'healer' ? ['치유사 물려서 숨어요!', '살려줘요 저 숨을게요', '탱님 저 좀요 ㅠ'] : '@war.hide', { every: 12, p: 0.55, emo: Math.random() < 0.3 ? 'sweat' : null });
    b.dest = spot;
    b.target = null;
    return true;
  }
  const D = hideDiag(W);
  // Not for ever: half a minute at most, then back to the war whatever the odds.
  if (G.t - h.at0 > 30) { endHide(W, b, 'timeout'); return false; }
  const closest = nearest(W, b, 4);
  // Caught (a foe on it, or at it with a clear line): away to its friends, calling for help.
  if (h.phase !== 'flee' && closest && (d2(closest, b) <= 2 || (h.phase === 'wait' && los(W, closest.tx, closest.ty, b.tx, b.ty)))) {
    if (h.phase === 'wait' && !h.found) found(W, b, closest);
    h.phase = 'flee';
    h.fleeT = G.t + rnd(3, 5);
    if (b.team === 0) chat(W, b, 'help', '@war.help', { every: 6, p: 0.8, emo: Math.random() < 0.4 ? 'dizzy' : null });
  }
  if (h.phase === 'flee') {
    let best = null, bd = 1e9;
    for (const m of mates) { if (m === b || m.gate || m.hide) continue; const d = d2(m, b); if (d > 2 && d < bd && count(mates, m.tx, m.ty, 3) >= 2) { bd = d; best = m; } }
    const sp = W.teams[b.team].spawn;
    b.dest = best ? [best.tx, best.ty] : [sp[0], sp[1]];
    const t = nearest(W, b, b.kit.range + 0.5);
    if (t) act(W, b, t);
    if (G.t > h.fleeT || (best && bd <= 3) || !nearest(W, b, 6)) endHide(W, b, 'fled');
    return true;
  }
  if (h.phase === 'go') {
    if (b.tx !== h.spot[0] || b.ty !== h.spot[1]) {
      b.dest = h.spot;
      if (G.t - h.at0 > 9 && !h.waitAt) endHide(W, b, 'timeout');
      return true;
    }
    h.phase = 'wait';
    h.waitAt = h.waitAt || G.t;
    h.peekT = G.t + rnd(3, 6);
  }
  if (h.phase === 'wait') {
    b.dest = null;
    b.target = null;
    // A potion or two while it waits (thinking eight times a second).
    b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.025 * 0.125);
    if (G.t > h.peekT || (G.t > h.until && k > 0.5)) {
      h.phase = 'peek';
      h.peekUntil = G.t + rnd(1.2, 2.2);
      // A step or two out of the corner, toward where the fight was.
      const dx = Math.sign(h.fight[0] - b.tx), dy = Math.sign(h.fight[1] - b.ty);
      h.peekAt = dx && open(W, b.tx + dx * 2, b.ty, b.team) ? [b.tx + dx * 2, b.ty] : dy && open(W, b.tx, b.ty + dy * 2, b.team) ? [b.tx, b.ty + dy * 2] : [b.tx + dx, b.ty + dy];
      if (D) D.peeks++;
    }
    return true;
  }
  if (h.phase === 'peek') {
    b.dest = open(W, h.peekAt[0], h.peekAt[1], b.team) ? h.peekAt : null;
    // A caster pokes from the corner.
    const t = nearest(W, b, b.kit.range + 0.5);
    if (t && b.kit.range > 1) act(W, b, t);
    if (G.t < h.peekUntil) return true;
    const near = foes.filter(e => !e.gate && Math.abs(e.tx - b.tx) + Math.abs(e.ty - b.ty) <= 9);
    const good = k > 0.65 && (near.length === 0 || count(mates, b.tx, b.ty, 8) >= near.length + 1);
    if (good || G.t > h.until + 10 || W.phase === 'final' && k > 0.5) {
      chat(W, b, 'back', '@war.back', { every: 14, p: 0.5 });
      endHide(W, b, 'back');
      return false;
    }
    h.phase = 'go';
    b.dest = h.spot;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- the end

/**
 * Test (1:N 측정, window.__warArena): in a running war, everyone else taken off the field and a few fighters set down
 * face to face at `at`, each at the 전투력 asked (its 급, kit and strength as applyPersonas gives them, against a field of
 * FIELD_CP), fighting to the end (no retreat, no rising). o = { at: [x, y], a: [{ cp, role, cls }], b: [...], hero: true
 * (the hero with side a, at window.__warHeroCp) }. Returns the bodies; window.__warArenaRead() reads how it stands.
 */
function warArena(o) {
  const G = A.G(), W = G && G.war;
  if (!W || W.raid) return null;
  const used = new Set();
  const take = (team, s) => {
    const ok = x => x.cls && !x.cmdr && !x.troop && !x.alt && x.team === team && !used.has(x);
    const pool = shuffled(W.bodies);
    const b = pool.find(x => ok(x) && (!s.role || x.role === s.role) && (!s.cls || x.cls.id === s.cls)) || pool.find(x => ok(x) && (!s.role || x.role === s.role)) || pool.find(ok);
    used.add(b);
    return b;
  };
  const sides = [o.a.map(s => [take(0, s), s]), o.b.map(s => [take(1, s), s])];
  for (const b of W.bodies) {
    if (used.has(b)) continue;
    if (!b.dead) { A.leave(b); const l = listOf(b.team), i = l.indexOf(b); if (i >= 0) l.splice(i, 1); }
    b.dead = true; b.down = true; b.respawnAt = 1e9;
  }
  const at = o.at || (W.def.mid || (W.def.flags && W.def.flags[1]) || W.teams[0].spawn);
  W.arena = { t0: G.t, sides: sides.map(l => l.map(([b]) => b)), hero: !!o.hero, d0: W.hero.stats.deaths };
  sides.forEach((l, team) => {
    const sq = { id: 90 + team, team, members: l.map(([b]) => b), order: { kind: 'hold', x: at[0], y: at[1], face: [0, 0] }, leader: null, target: null };
    l.forEach(([b, s], i) => {
      b.dodge = 0.8; b.skill = 1;
      setPersona(W, b, { cp: s.cp });
      setPlay(W, b, 'steady');
      b.style = null; b.timid = false; b.retreatK = 0; b.hide = null;
      b.pw = specPw(b.cp, FIELD_CP);
      b.maxHp = b.hp = W.refHp * fighterHpK(b.role, b.cls) * b.pw * (1 - (b.starLean || 0));
      b.squad = sq; b.leader = false; b.ord = null; b.pend = null; b.target = null; b.prey = null; b.state = 'go'; b.taunt = null; b.duel = null;
      b.stats = blankStats(); b.aliveT = 0;
      if (b.dead) { b.dead = false; b.down = false; listOf(b.team).push(b); }
      b.respawnAt = 1e9;
      placeBody(W, b, [at[0] + (team ? 3 : -3), at[1] + i - (l.length >> 1)]);
    });
  });
  const p = G.player;
  if (o.hero) {
    W.heroPw = specPw(W.heroCp, FIELD_CP); W.heroSideK = 1; W.markK = undefined;
    A.leave(p); A.place(p, at[0] - 3, at[1] + sides[0].length);
    p.hp = p.maxHp; G.dead = false;
  } else { G.dead = true; W.heroOut = true; W.heroBack = 0; A.leave(p); p.tx = p.ty = -20; p.x = p.y = -20 * TILE; }
  return W.arena;
}
function arenaRead() {
  const G = A.G(), W = G && G.war, R = W && W.arena;
  if (!R) return null;
  const side = l => l.map(b => ({ cp: b.cp, tier: b.tier, role: b.role, cls: b.cls.id, pw: +b.pw.toFixed(2), hp: b.dead ? 0 : +(b.hp / b.maxHp).toFixed(2), dmg: Math.round(b.stats.dmg / (W.refHp / 22)) }));
  const a = side(R.sides[0]), b = side(R.sides[1]);
  const heroUp = R.hero && !G.dead && W.hero.stats.deaths === R.d0, upA = a.filter(x => x.hp > 0).length + (heroUp ? 1 : 0), upB = b.filter(x => x.hp > 0).length;
  return { t: +(G.t - R.t0).toFixed(1), a, b, hero: R.hero ? { up: heroUp, hp: +(G.player.hp / G.player.maxHp).toFixed(2), deaths: W.hero.stats.deaths, dmg: Math.round(W.hero.stats.dmg / (W.refHp / 22)) } : null, upA, upB, over: !upA || !upB };
}

function checkEnd(W) {
  const G = A.G();
  if (W.arena) return; // (test: a 1:N bout, __warArena)
  let win = -1, why = '';
  const left = W.left <= 0;
  if (W.mode === 'capture') {
    if (W.score[0] >= W.def.target || W.score[1] >= W.def.target) { win = W.score[0] >= W.score[1] ? 0 : 1; why = `${W.def.target}점 선취`; }
    else if (left) {
      // (a tie went to our guild: score[0] >= score[1]. Now the 거점 held at the end, then the kills, then the defender's luck
      // of the first-taken centre is not ours by default)
      const held = t => W.flags.filter(f => f.owner === t).length;
      win = W.score[0] !== W.score[1] ? (W.score[0] > W.score[1] ? 0 : 1) : held(0) !== held(1) ? (held(0) > held(1) ? 0 : 1) : W.teams[0].kills !== W.teams[1].kills ? (W.teams[0].kills > W.teams[1].kills ? 0 : 1) : (Math.random() < 0.5 ? 0 : 1);
      why = `시간 종료 ${Math.floor(W.score[0])} : ${Math.floor(W.score[1])}${W.score[0] === W.score[1] ? ' (동점, 쥔 거점과 처치로 가림)' : ''}`;
    }
  } else if (W.mode === 'commander') {
    for (const t of [0, 1]) if (W.teams[t].cmd.dead) { win = 1 - t; why = `${W.teams[t].name} 진영대장 격파`; }
    if (win < 0 && W.def.kills) for (const t of [0, 1]) if (W.score[t] >= W.def.kills) { win = t; why = `${W.def.kills}점 선취 ${Math.floor(W.score[0])} : ${Math.floor(W.score[1])}`; }
    if (win < 0 && left) {
      const s = t => W.score[t] + 30 * hpk(W.teams[t].cmd);
      win = s(0) !== s(1) ? (s(0) > s(1) ? 0 : 1) : W.teams[0].kills !== W.teams[1].kills ? (W.teams[0].kills > W.teams[1].kills ? 0 : 1) : (Math.random() < 0.5 ? 0 : 1); // (a tie was ours)
      why = `시간 종료: 처치 ${Math.floor(W.score[0])} : ${Math.floor(W.score[1])}`;
    }
  } else if (W.mode === 'escort') {
    const c = W.cart;
    if (W.round === 2) {
      const first = 1 - W.attacker;
      if (c.best[W.attacker] > c.best[first] + 0.01) { win = W.attacker; why = '더 멀리 호위'; }
      else if (left || c.i >= W.path.length - 1) {
        const e = c.endAt || [];
        // both to the end: the quicker (it went to the first half's side whatever the pace)
        if (c.best[W.attacker] >= c.best[first] - 0.01 && e[W.attacker] != null && e[first] != null) { win = e[W.attacker] < e[first] ? W.attacker : first; why = `둘 다 본당까지, 더 빨리 닿은 쪽 (${Math.round(e[0] ?? 0)}초 : ${Math.round(e[1] ?? 0)}초)`; }
        else if (Math.abs(c.best[W.attacker] - c.best[first]) <= 0.01 && c.bestAt) { const b = c.bestAt; win = b[W.attacker] < b[first] ? W.attacker : first; why = `같은 곳까지, 먼저 닿은 쪽 (${Math.round(b[0])}초 : ${Math.round(b[1])}초)`; }
        else { win = c.best[W.attacker] > c.best[first] ? W.attacker : first; why = '더 멀리 호위'; }
      }
    }
    if (win >= 0) {
      const raw = t => c.best[t] / (W.path.length - 1) * 100, same = Math.round(raw(0)) === Math.round(raw(1));
      const pct = t => (same ? raw(t).toFixed(1) : Math.round(raw(t)));
      why += ` (${W.teams[0].name} ${pct(0)}% : ${W.teams[1].name} ${pct(1)}%)`;
    }
  } else if (W.mode === 'siege2') {
    const S = W.sg, a = W.attacker, f = 1 - a, ra = S.res[a], rf = S.res[f];
    if (S.stage >= 4) { win = a; why = '현무 석상 파괴'; }
    const st = k => `${S.res[0] ? S.res[0][k] : 0} : ${S.res[1] ? S.res[1][k] : 0}`;
    if (S.stage >= 4) { /* (above) */ }
    else if (W.round === 2 && ra && rf && ra.stage > rf.stage) { win = a; why = `더 깊이 돌파 (${st('stage')}단계)`; }
    else if (W.round === 2 && left) {
      if (ra.stage !== rf.stage) { win = ra.stage > rf.stage ? a : f; why = `더 깊이 돌파 (${st('stage')}단계)`; }
      else if (ra.stage > 0 && ra.t !== rf.t) { win = ra.t < rf.t ? a : f; why = `같은 ${ra.stage}단계, 더 빨리 닿은 쪽 (${Math.round(S.res[0].t)}초 : ${Math.round(S.res[1].t)}초)`; }
      else { win = ra.depth !== rf.depth ? (ra.depth > rf.depth ? a : f) : W.teams[0].kills >= W.teams[1].kills ? 0 : 1; why = `같은 ${ra.stage}단계, 더 많이 부순 쪽`; }
    }
  } else if (W.mode === 'siege') {
    const dc = W.teams[1 - W.attacker].cmd;
    if (dc.dead) { win = W.attacker; why = '수성대장 격파'; }
    // (2026-12-13 "현무전 공격 측이 이길 수 없음": 성문이 무너져도 수성대장은 본진 곁에서 되살아나는 수성 측 뒤라 한 번도 쓰러지지
    //  않았다 — 공격 측은 성문을 부수고도 늘 졌다. PK 게임의 공성처럼 성문을 부순 채 시간이 끝나면 공성 성공, 수성대장을
    //  쓰러뜨리면 그 자리에서 끝)
    else if (left) { win = W.gateDown ? W.attacker : 1 - W.attacker; why = W.gateDown ? '성문 돌파 (공성 성공)' : '성문 사수'; }
  }
  if (win >= 0) finish(W, win, why);
}

/**
 * Contribution, normalized by role (a healer or a tank can top the board). It is counted per
 * time on one's feet (half of it: a death still costs), so a fighter is not behind only for the
 * seconds it lay dead, and a kill or an assist weighs less than the blows that made it (a hero's
 * sweep used to collect an assist from every fall around it). In a raid the boss's damage
 * counts in full, its servants' at 0.6, and a servant felled is not counted apart (a hero's sweep
 * fells them by the hundred).
 */
function scoreOf(W, b) {
  const U = W.refHp / 22, s = b.stats;
  const w = { tank: [0.5, 0.3, 1.0], healer: [0.4, 1.2, 0.3], dps: [1.0, 0.4, 0.3], support: [0.6, 0.8, 0.5] }[b.role] || [1, 1, 0.5];
  const dmg = W.raid || W.jaeng ? s.boss + 0.6 * (s.dmg - s.boss) : s.dmg;
  const raw = (dmg / U) * w[0] + (s.heal / U) * w[1] + (s.taken / U) * w[2] + s.obj * 1.2 + (W.raid ? 0 : s.kills * 8 + s.assists * 3) + s.revives * 12;
  const up = clamp((b.aliveT || 0) / Math.max(1, W.t), 0, 1);
  return { raw: raw / (0.5 + 0.5 * up), s, up };
}
/** The hero's tier: its contribution against the middle of the AI of its role (all the AI when
 * there are few of the role) — S 1.3×, A 1.1×, B 0.75× and over, else C. (warrank: in a war and a 「쟁」 by its place on its
 * guild's board — TIER_PLACE, the share of the guild at or above it: S the top 15% (or 1st), A 35%, B 75% — and ×k shown
 * against the middle of the whole guild: by its role's middle, the 공격수 of a guild being its weakest and most of its idlers,
 * a hero 10th of 35 was S, ×1.84, and the league's 기여 S +14 came every war. A raid as it was.) */
const TIERS = { S: 1.3, A: 1.1, B: 0.75 };
const TIER_PLACE = { S: 0.15, A: 0.35, B: 0.75 };
function tierOf(W, rows) {
  const mine = rows.filter(x => x.b.team === 0), me = mine.find(x => x.b === W.hero);
  const peers = W.raid ? mine.filter(x => x.b !== W.hero && x.b.role === W.role) : [];
  const pool = (peers.length >= 3 ? peers : mine.filter(x => x.b !== W.hero)).map(x => x.score).sort((a, b) => a - b);
  const mid = pool.length ? (pool[(pool.length - 1) >> 1] + pool[pool.length >> 1]) / 2 : 1;
  const k = me ? me.score / Math.max(1, mid) : 0;
  if (!W.raid && me) {
    const at = (mine.indexOf(me) + 1) / mine.length;
    return { tier: at <= TIER_PLACE.S || mine[0] === me ? 'S' : at <= TIER_PLACE.A ? 'A' : at <= TIER_PLACE.B ? 'B' : 'C', k };
  }
  return { tier: k >= TIERS.S ? 'S' : k >= TIERS.A ? 'A' : k >= TIERS.B ? 'B' : 'C', k };
}
function board(W) {
  const rows = (W.raid ? W.bodies : W.bodies.filter(b => !b.troop && !b.cmdr)).concat([W.hero]).map(b => ({ b, ...scoreOf(W, b) }));
  const mean = {};
  for (const r of ['tank', 'healer', 'dps', 'support']) {
    const xs = rows.filter(x => x.b.role === r);
    mean[r] = xs.length ? Math.max(1, xs.reduce((a, x) => a + x.raw, 0) / xs.length) : 1;
  }
  const all = Math.max(1, rows.reduce((a, x) => a + x.raw, 0) / rows.length);
  for (const x of rows) x.score = Math.round(500 * x.raw / mean[x.b.role] + 500 * x.raw / all);
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

/** 대항전 pay: 전 × the level's (0.65 at Lv 10, 1 at 24, 1.4 at 40, 1.9 at 60), the tiers apart in 전 and 성물. */
const WAR_PAY = { lv: [0.4, 40, 0.6, 1.9], tierGold: { S: 3000, A: 1800, B: 900, C: 300 }, tierMat: { S: 5, A: 3, B: 2, C: 1 } };
const warPayLvK = G => clamp(WAR_PAY.lv[0] + G.player.lvl / WAR_PAY.lv[1], WAR_PAY.lv[2], WAR_PAY.lv[3]);
function finish(W, win, why) {
  const G = A.G();
  if (W.over) return;
  W.over = true;
  document.body.classList.remove('finalmin');
  W.win = win;
  W.why = why;
  pkEnd(W, win); // (PK 손맛: game.js's side count, the PK's gold)
  if (W.cmds) { if (W.cmds.cur) cmdEnd(W, W.cmds); W.cmds.ask = null; cmdPanel(W); }
  const rows = board(W);
  const mine = rows.filter(x => x.b.team === 0);
  const rank = mine.findIndex(x => x.b === W.hero);
  const { tier, k: tierK } = tierOf(W, rows);
  const won = win === 0;
  const tierN = { S: 4, A: 3, B: 2, C: 1 }[tier];
  const shortK = W.def.short ? 0.6 : W.def.payK || 1; // (백호 난투: three minutes, 0.6 of a war's pay; 통합 대항전: six, 1.2)
  // (통합 대항전: a war's pay for the first; the second of four a little of the win's — a 성물 and 800 전)
  if (W.grand && W.jg && (!W.rank || W.rank.length !== 4)) W.rank = [win].concat(rankOf(W).filter(t => t !== win)); // (every way out: the places by points)
  const place = W.grand && W.rank ? W.rank.indexOf(0) + 1 : 0, second = place === 2;
  // (장비, PK, 성장 진단 2026-12-10, 사용자 "대항전 레벨 비례 보상"): 전 × the hero's level (WAR_PAY.lv), and the tiers further
  // apart (WAR_PAY.tierGold, .tierMat) — it was 1500 + 700 a tier whatever the level, S and C 2100 전 and three 성물 apart.
  const lvK = warPayLvK(G);
  const mats = Math.max(1, Math.round((2 + (won ? 3 : second ? 1 : 0) + WAR_PAY.tierMat[tier]) * shortK));
  const gold = Math.round((1500 + (won ? 2500 : second ? 800 : 0) + WAR_PAY.tierGold[tier]) * shortK * lvK);
  const pr = A.progress();
  pr.mats = pr.mats || {};
  // The 신수's 성물 only once its own raid has fallen (items.js SINSU_GATE: 바루나, 아그니,
  // 아이라바타): before, the war pays 겁화의 파편 instead, so the 사신수 waits for the 대격변's end.
  const gate = (A.SINSU_GATE[W.def.mat] || [])[0];
  const matId = !gate || (pr.raids || {})[gate] ? W.def.mat : 'kalpa';
  // (통합 대항전 3차, 사용자 "보상이 청룡전이랑 똑같아서 좀 아쉽네": no 성물 here; its own 사신 옥새 조각 instead (grandSeals), for the
  // 옥새 상점 at the smith's: the 성물 of one's choosing, 은나무 가지, 겁화의 파편, its own two 칭호)
  // (성주: 1위면 다음 판까지 장안성주; 내 판 기여 = W.jg.heroPts. 아래 grandSeals, leagueAfter, warResult로)
  const lord = W.grand ? { lord: place === 1, contrib: W.jg ? Math.round(W.jg.heroPts) : 0 } : null;
  const seals = W.grand ? grandSeals(W, place, tier, lord) : 0;
  if (W.grand) pr.seals = (pr.seals || 0) + seals;
  else pr.mats[matId] = (pr.mats[matId] || 0) + mats;
  if (W.grand && won) pr.grandWins = (pr.grandWins || 0) + 1;
  pr.gold = (pr.gold || 0) + gold;
  pr.war = pr.war || { played: 0, won: 0, best: {} };
  pr.war.played++;
  if (won) pr.war.won++;
  const bt = pr.war.best[W.def.id];
  if (!bt || 'SABC'.indexOf(tier) < 'SABC'.indexOf(bt)) pr.war.best[W.def.id] = tier;
  // 코디: a war won gives a costume (S and A tiers a rarer one).
  if (won) dropCostume(tierN >= 3 ? [1, 2] : [0, 1, 2], '대항전 승리');
  A.saveProgress();
  // 주간 규칙으로 이긴 판: 성물 +1 (league.js WAR_RULES).
  if (won && W.rule && !W.grand) { pr.mats[matId] = (pr.mats[matId] || 0) + 1; }
  W.result = { lord: lord && lord.lord, contrib: lord && lord.contrib, lvK, win, why, tier, tierK, mats: W.grand ? 0 : mats + (won && W.rule ? 1 : 0), matId, gold, rank: rank + 1, rows, place, seals, sealsHave: pr.seals || 0 };
  W.result.perk = warResult({ rank: place || (won ? 1 : 2), score: (mine[rank] || {}).score || 0, contrib: ((mine[rank] || {}).score || 0) / Math.max(1, mine.reduce((n, x) => n + (x.score || 0), 0)), mode: W.def.id, tier, pr, say: A.say }); // 전장 각인 (warperks.js)
  if (A.socialAfter) A.socialAfter(W); // 함께 사는 세상 (game.js social.js): 귓속말
  A.saveProgress();
  W.result.league = leagueAfter(W, place ? { place, placePts: GRAND_PLACE, label: W.def.name, tier, lord: lord && lord.lord, contrib: lord && lord.contrib } : { win: won, tier, short: !!W.def.short });
  G.over = true;
  document.getElementById('levelup').hidden = true;
  G.choosing = false;
  A.audio().play(won ? 'win' : 'lose');
  // (연출 점검 2차: 결과창이 뜨기 전 1.4초가 조용했다. 그 자리에서 결판을 크게)
  A.herald(won ? '승리' : place === 2 ? '석패' : '패배', why, won ? 'gold' : place === 2 ? 'blue' : 'red', { pri: 10, ms: 1500, end: true });
  if (!won) A.dimFall(1400);
  A.say(`${W.def.name} ${won ? '승리' : second ? '석패' : '패배'}! ${why}${place ? `. 우리 문파 ${place}위` : ''}`, won ? 'sys' : 'warn');
  endTalk(W, won ? '@war.win' : '@war.lose');
  setTimeout(() => showResult(W), 1400);
}

function rowHtml(W, x, i) {
  const s = x.s, me = x.b === W.hero, sp = specOf(W, x.b), T = sp && AI_TIERS[sp.tier];
  // Its 급 as a badge; the spec on hover (전투력, level, 승급, 단, way, gear).
  const tip = sp ? `${T.name}, 전투력 ${sp.cp.toLocaleString()}, Lv${sp.lv}, ${sp.promo}차 승급${sp.sl ? `, 기술 ${sp.sl}단` : ''}${sp.play ? `, ${sp.play}` : ''}${sp.gear ? `, ${sp.gear}` : ''}` : '';
  const badge = sp ? `<span class="ai-tier" style="color:${T.col};font-weight:bold" title="${tip}">${T.short}</span>` : '';
  return `<tr class="t${x.b.team}${me ? ' me' : ''}"><td>${i + 1}</td><td title="${tip}" data-who="${me ? -1 : x.b.id}" style="cursor:pointer">${x.b.title ? titleHtml(x.b.title, true) : ''}${x.b.name}${x.b.rank ? `<b style="color:${RANK_COL[x.b.rank - 1]};text-shadow:0 0 2px #000" title="${W.raid ? '공격대' : '문파'} 전투력 ${x.b.rank}위">★${x.b.rank}</b>` : ''}${x.b.leader ? ' <small>(분대장)</small>' : ''}${x.b.alt ? ' <small>(분신)</small>' : ''}</td><td>${badge}</td><td>${sp ? sp.cp.toLocaleString() : ''}</td><td>${sp ? sp.promo + '차' : ''}</td><td>${x.b.cls ? x.b.cls.name : ''}</td><td>${ROLES[x.b.role].name}</td>
    <td>${x.score}</td><td>${A.shownNum(s.dmg)}</td><td>${A.shownNum(s.heal)}</td><td>${A.shownNum(s.taken)}</td><td>${Math.round(s.obj)}</td><td>${Math.round(s.kills)}/${s.deaths}/${Math.round(s.assists)}</td><td>${s.revives}</td></tr>`;
}
function tables(W, rows) {
  const head = '<tr><th>#</th><th>이름</th><th>급</th><th>전투력</th><th>승급</th><th>직업</th><th>역할</th><th>기여</th><th>피해</th><th>회복</th><th>받은</th><th>목표</th><th>K/D/A</th><th>부활</th></tr>';
  return `<div class="wr-cols">${(W.raid ? [0] : teamsOf(W)).map(t => `<table><caption style="color:${W.teams[t].color}">${W.teams[t].name}${W.raid ? '' : ' 문파' + sideWord(W, t)}${W.over ? (W.grand && W.rank ? ` (${W.rank.indexOf(t) + 1}위)` : W.win === t ? ' (승리)' : ' (패배)') : ''}</caption>${head}${rows.filter(x => x.b.team === t).map((x, i) => rowHtml(W, x, i)).join('')}</table>`).join('')}</div>`;
}

/** The hero as it stood in the war, in 연's layers and its own gear, for the result's spotlight. */
function heroShot(G) {
  const b = { cls: G.cls, gear: G.player.gear, fdx: 0, fdy: 1, walkT: 0, poseT: 0 };
  if (!drawFighterKey(b, 'idle')) return '';
  const e = frames.get(b.lastKey);
  if (!e) return '';
  const c = document.createElement('canvas');
  c.width = e.w;
  c.height = e.h;
  c.getContext('2d').drawImage(e.pic, e.sx, e.sy, e.w, e.h, 0, 0, e.w, e.h);
  try { return c.toDataURL(); } catch (err) { return ''; }
}
/** (사용자 2026-11-24: 레이드 결과 창의 캐릭터가 장비·코디 없는 모습) The result's figure as play draws the hero
 *  (game.js heroShotPic: its pieces, 코디, a weapon's dress), put in once made; the quick shot above until then. */
function heroLookShot(G, box) {
  if (!A.heroShotPic || !G.player) return;
  const gear = G.player.gear || {};
  A.heroShotPic(G.cls, gear).then(url => { const el = url && box.querySelector('.wr-hero'); if (el) el.src = url; });
}

/** 레이드 결과: this week's affix and the boss's 무력화 (엔드게임 3차). */
function raidExtraHtml(W, r) {
  const st = W.stat || {}, a = W.affix;
  const parts = [];
  if (a) parts.push(`주간 변주 <b>${a.name}</b>${r.win === 0 ? `: 레이드주화 +${Math.round(a.rew * 100)}%` : ' (이기면 레이드주화 +' + Math.round(a.rew * 100) + '%)'}`);
  parts.push(`무력화 <b>${st.groggy || 0}번</b> (내 제어로 ${st.heroGroggy || 0}번, 내 제어 기술 ${st.heroHolds || 0}번)${st.ritualBreaks ? `, 광폭화 의식 끊음 ${st.ritualBreaks}번` : ''}`);
  // 술수 리포트 (레이드 감사 E-5): 몇 번 보았고, 몇 번 피했고, 무엇에 맞았나
  const ms = A.G().mech && A.G().mech.stat;
  if (ms && ms.n) {
    const KN = { zone: '장판', spread: '산개', stack: '모이기', tower: '탑', buster: '강타', knock: '밀치기', pull: '끌어당김', devour: '삼키기', tether: '사슬', counter: '카운터', soak: '분담', memory: '기억 순서', pass: '낙인 넘기기', weapon: '무기 읽기', cross: '엇갈린 표식', light: '빛 운반', collapse: '바닥 붕괴', burn: '낙인 화상' };
    const hh = Object.entries(ms.heroHit || {}).filter(([k]) => k !== 'pool').sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${KN[k] || k} ${v}`).join(', ');
    parts.push(`술수 <b>${ms.n}번</b>, 내가 피함 <b>${ms.dodged || 0}</b>, 맞음 <b>${ms.missed || 0}</b>${ms.bestClean >= 3 ? `, 연속 완벽 ${ms.bestClean}` : ''}${ms.counters ? `, 카운터 ${ms.counters}번` : ''}${hh ? ` <small>(맞은 것: ${hh})</small>` : ''}`);
  }
  return `<div class="wr-sub">${parts.join('<br>')}</div>`;
}
/** 결과창의 메달: 하나씩 떨어져 박히고 하나마다 동전 소리, 등급 S면 그 메달에 연 ui_Light 빛기둥. */
function medalReveal(box, tier) {
  const ms = [...box.querySelectorAll('.wr-medal')];
  ms.forEach(m => m.classList.add('mr'));
  ms.forEach((m, i) => setTimeout(() => {
    if (!m.isConnected) return;
    m.classList.add('on');
    const last = i === ms.length - 1;
    if (A.audio) A.audio().play(last && tier === 'S' ? 'quest' : 'pickup');
    if (last && tier === 'S') m.classList.add('sgrade');
  }, 450 + i * 280));
}

/** The picture in the result's middle, the same word as its title: 승리 the win flag, 석패 (2위) 연's silver laurel, 3위 the
 *  bronze one, 패배 the lose flag. When the laurel is not in the pack, no picture rather than a 敗 under a 2위. */
function resultArt(won, place) {
  if (won) return 'ui_attack_result_win';
  if (place === 2) return img('ui_img_rank2nd') ? 'ui_img_rank2nd' : '';
  if (place === 3) return img('ui_img_rank3rd') ? 'ui_img_rank3rd' : '';
  return 'ui_attack_result_lose';
}

function showResult(W) {
  const G = A.G();
  if (!G || G.war !== W) return;
  if (W.jaeng) return showJaengResult(W);
  const r = W.result, won = r.win === 0, box = document.getElementById('war-result');
  const artName = W.raid ? (won ? 'ui_attack_result_win' : 'ui_attack_result_lose') : resultArt(won, r.place === 2 ? 2 : 0), art = artName && img(artName);
  const mat = W.raid ? { name: '레이드주화' } : A.MATS[r.matId || W.def.mat];
  // 연's duel result: the word on a brush stroke, the hero in a spotlight, the rewards as medallions.
  const hud = n => (img(n) ? `assets/hud/${n}.png` : '');
  const medal = (label, value, icon) => `<div class="wr-medal">${hud('ui_icon_medal01') ? `<img class="wr-mbg" src="${hud('ui_icon_medal01')}" alt="">` : ''}
    ${icon ? `<img class="wr-mic" src="${icon}" alt="">` : ''}<b>${label}</b><span>${value}</span></div>`;
  const matIcon = W.raid ? '' : A.matPicture ? A.matPicture(r.matId || W.def.mat) : '';
  const tierLine = W.raid
    ? `레이드주화 ${10 * G.level + (G.stage.gwoe ? 30 : 0)} × 등급 (S 1.5, A 1.25, B 1, C 0.7)${won ? '' : ' × 실패 0.3'}${r.affK > 1 ? ` × 주간 변주 ${r.affK.toFixed(2)}` : ''}, 전 ${won ? 60 : 30}×${G.level}×등급`
    : W.grand ? `사신 옥새 조각: ${r.place}위 ${GRAND_SEALS.place[r.place]} + 등급 ${GRAND_SEALS.tier[r.tier] || 0} + 내 손 (최대 ${GRAND_SEALS.handMax})${r.win === 0 && W.rule ? ` + 주간 규칙 ${GRAND_SEALS.rule}` : ''}, 보유 ${r.sealsHave}개`
      : `참여 2 + ${won ? '승리 3 + 주간 규칙 1 + ' : r.place === 2 ? '2위 1 + ' : ''}등급 덤 ${WAR_PAY.tierMat[r.tier]}${W.def.payK ? ` (6분 판 ×${W.def.payK})` : ''}, 전 등급 덤 ${WAR_PAY.tierGold[r.tier]} × 레벨 ${(r.lvK || 1).toFixed(2)}`;
  box.innerHTML = `<div class="wr-title${!won && r.place === 2 ? ' silver' : ''}" style="${hud('ui_ink_nine') ? `background-image:url(${hud('ui_ink_nine')})` : ''}">${W.raid ? (won ? '레이드 성공' : '레이드 실패') : won ? '승리' : r.place === 2 ? '석패' : '패배'}</div>
    <div class="wr-stage" style="${hud('ui_light02') ? `background-image:url(${hud('ui_light02')})` : ''}">
      <img class="wr-hero" src="${heroShot(G) || A.heroPicture(G.cls)}" alt="">
      ${art ? `<img class="wr-flag${artName.startsWith('ui_img_rank') ? ' rank' : ''}" src="${hud(artName)}" alt="">` : ''}</div>
    <div class="wr-sub">${W.def.name}: ${W.def.title}<br>${r.why}<br>${r.place ? `우리 문파 <b>${r.place}위</b> (${W.rank.map((t, i) => `${i + 1}위 ${W.teams[t].name}`).join(', ')})</div><div class="wr-sub wr-score">${grandResultLine(W)}</div><div class="wr-sub">` : ''}${W.hero.title ? `${titleHtml(W.hero.title, true)} ` : ''}내 기여: ${W.raid ? '공격대' : '문파'} ${r.rank}위, ${ROLES[W.role].name}, 등급 <b class="wr-tier">${r.tier}</b> <small>(${W.raid ? '같은 역할' : '문파'} 중간의 ×${r.tierK.toFixed(2)}${W.afkT > 1 ? `, 자리비움 ${Math.round(W.afkT)}초` : ''})</small></div>
    ${W.raid ? raidExtraHtml(W, r) : ''}
    ${W.raid && r.tasks && r.tasks.n ? `<div class="wr-sub">역할 임무 <b>${r.tasks.ok}/${r.tasks.n}</b> 성공${(W.tasks.log || []).length ? ` <small>(${W.tasks.log.map(([k, ok]) => `${RAID_TASK_DEF[k].name} ${ok ? '○' : '×'}`).join(', ')})</small>` : ''}</div>` : ''}
    ${!W.raid && W.cmds && W.cmds.log.length ? `<div class="wr-sub">지휘 선택 <b>${W.cmds.log.length}번</b> <small>(${W.cmds.log.map(c => `${cmdTable(W)[c.kind].name} ${c.gain >= 0 ? '+' : ''}${c.gain}`).join(', ')})</small></div>` : ''}
    ${W.raid ? '' : momentsHtml(W) + leagueHtml(r.league)}
    <div class="wr-medals">${W.grand ? medal('옥새 조각', `+${r.seals}`, 'assets/prop/war_seal.png') + (r.perk && r.perk.sinsu ? medal(A.MATS[r.perk.matId] ? A.MATS[r.perk.matId].name : '성물', `+${r.perk.sinsu}`, A.matPicture ? A.matPicture(r.perk.matId) : '') : '') + (r.perk && r.perk.castle ? medal('성주', { gain: '획득', keep: '수성', lost: '잃음' }[r.perk.castle], '') : '') : medal(mat.name, '+' + (W.raid ? r.coins : r.mats), matIcon)}${medal('전', '+' + r.gold.toLocaleString(), '')}${medal('등급', r.tier, '')}</div>
    <div class="wr-sub"><small>${tierLine}, 기여는 역할별로, 쓰러져 있던 시간은 절반만 뺍니다 (치유사, 방패도 1위가 될 수 있습니다)</small></div>
    ${tables(W, r.rows)}
    <div class="row wr-acts" style="justify-content:center;display:flex;gap:8px"><button class="btn" id="wr-again">${W.raid ? '다시 도전' : '다시 출전'}</button><button class="btn" id="wr-town">마을로</button></div>`;
  heroLookShot(G, box);
  document.getElementById('wr-town').onclick = () => leaveWar(false);
  document.getElementById('wr-again').onclick = () => leaveWar(true);
  A.showScreen('war-result');
  medalReveal(box, r.tier);
}

/**
 * Every piece of the war's screen put away: the guide, the 현황 board and its key, the commands and tactics, the 「쟁」
 * shares under the boss's bar, 통합 대항전's panel, the result and the board, the body's mode classes; a start that was
 * waiting (pendingWar) dropped. One list for every way out (leaveWar; game.js leaveHunt — the pause menu's 마을로 left
 * the 현황 board, the tactics and the 「쟁」 shares standing over the town).
 */
function exitUi() {
  closeGuide();
  const hide = id => { const e = document.getElementById(id); if (e) e.hidden = true; };
  for (const id of ['war-guide-open', 'war-sb-btn', 'war-sb', 'war-cmd', 'war-tac', 'jaeng-share', 'grand-hud', 'jg-act', 'war-result', 'war-board']) hide(id);
  const bar = document.getElementById('bossbar');
  if (bar) bar.classList.remove('wbb');
  document.body.classList.remove('war', 'jaeng', 'grand', 'raidfight');
  pendingWar = null;
}
/** Android back over the war's layers, the top-most first: the 현황 board, the guide, the result (to the town), the board (as its 마을로). */
function backLayer() {
  const shown = id => { const e = document.getElementById(id); return e && !e.hidden ? e : null; };
  const sb = shown('war-sb');
  if (sb) { sb.hidden = true; return true; }
  if (guideOpen()) { closeGuide(); return true; }
  if (shown('war-result')) { leaveWar(false); return true; }
  if (shown('war-board')) { const back = document.getElementById('wb-back'); if (back) back.click(); return true; }
  return false;
}
function leaveWar(again) {
  const G = A.G();
  const cls = G ? G.cls : A.chosenClass(), raid = G && G.war && G.war.raid ? G.stage : null;
  exitUi();
  if (A.bankGold) A.bankGold(); // (game.js: the war's gold to the purse once, as a hunt's — leaveHunt does it)
  A.setG(null);
  if (raid && again) A.startRun(cls, raid);
  else if (again) openBoard();
  else A.enterTown(cls);
}

// 현황 overlay: 현황 (the score tables), 문파원 (each guild's members as cards) and a member's 상태창.
let sbTab = 'board', sbTeam = 0, sbWho = null;
function toggleBoard() {
  const G = A.G(), sb = document.getElementById('war-sb');
  if (!G || !G.war) return;
  if (!sb.hidden) { sb.hidden = true; return; }
  sbTab = 'board'; sbTeam = 0; sbWho = null;
  renderBoard();
  sb.hidden = false;
}
function renderBoard() {
  const G = A.G(), W = G && G.war, sb = document.getElementById('war-sb');
  if (!W) return;
  const mem = W.raid ? '공격대원' : '문파원';
  const tab = (id, label) => `<button class="sb-tab${sbTab === id ? ' on' : ''}" data-tab="${id}">${label}</button>`;
  let body;
  if (sbWho) body = statusHtml(W, sbWho);
  else if (sbTab === 'members') body = membersHtml(W);
  else body = tables(W, board(W));
  sb.innerHTML = `<div class="sb-head">${tab('board', '현황')}${tab('members', mem)}<b>${W.def.name}</b><button class="sb-x" data-x="1">닫기</button></div>${body}`;
  sb.querySelectorAll('[data-tab]').forEach(b => { b.onclick = e => { e.stopPropagation(); sbTab = b.dataset.tab; sbWho = null; renderBoard(); }; });
  sb.querySelectorAll('[data-team]').forEach(b => { b.onclick = e => { e.stopPropagation(); sbTeam = +b.dataset.team; renderBoard(); }; });
  sb.querySelectorAll('[data-who]').forEach(b => {
    b.onclick = e => { e.stopPropagation(); const id = +b.dataset.who; sbWho = id < 0 ? W.hero : W.bodies.find(x => x.id === id) || null; renderBoard(); };
  });
  sb.querySelectorAll('[data-back]').forEach(b => { b.onclick = e => { e.stopPropagation(); sbWho = null; renderBoard(); }; });
  const x = sb.querySelector('[data-x]');
  if (x) x.onclick = e => { e.stopPropagation(); sb.hidden = true; };
}
/** A member's picture: its first standing frame (the same picture the field draws), as a data URL. */
const portraits = new Map();
function portraitOf(W, b) {
  const H = A.M().yhero2 && A.M().yhero2[b.cls.id];
  if (!H) return '';
  const body = b.hero ? { cls: b.cls, gear: A.savedGear(b.cls) } : b;
  if (!body.yvKey) { body.yv2 = aiVariants(body.cls, body.gear || {}); if (!body.yv2) return ''; body.yvKey = body.cls.id + JSON.stringify(body.yv2); }
  if (portraits.has(body.yvKey)) return portraits.get(body.yvKey);
  const a = H.anims.idle_down || H.anims.walk_down;
  // (화질 3차: the card's picture at the game's own pixels, as before — not the field's look at R, hdSuffix)
  const pb = lookR(body.yvKey) > 1 ? { cls: body.cls, yv2: body.yv2, yvKey: body.yvKey.slice(0, body.yvKey.lastIndexOf('#R')) } : body;
  const c = a && composeFrame(H, pb, a, 0, false, true);
  if (!c) return '';
  // (A kept frame may be an ImageBitmap: copied onto a canvas for its picture.)
  // (A kept frame is { pic, sx, sy, w, h }: its drawn box out of a canvas or bitmap.)
  const cv = document.createElement('canvas');
  const sw = c.w || c.width, sh = c.h || c.height;
  cv.width = sw; cv.height = sh;
  cv.getContext('2d').drawImage(c.pic || c, c.sx || 0, c.sy || 0, sw, sh, 0, 0, sw, sh);
  const url = cv.toDataURL();
  if (portraits.size > 200) portraits.clear();
  portraits.set(body.yvKey, url);
  return url;
}
function membersOf(W, team) {
  const list = (W.raid ? W.bodies : W.bodies.filter(b => b.team === team && !b.troop && !b.cmdr)).filter(b => b.cls);
  if (team === 0) list.push(W.hero);
  const cp = b => { const sp = specOf(W, b); return sp ? sp.cp : 0; };
  return list.sort((a, b) => (b.rank ? 6 - b.rank : 0) - (a.rank ? 6 - a.rank : 0) || cp(b) - cp(a));
}
function starHtml(W, b) {
  return b.rank ? `<b class="sb-star" style="color:${RANK_COL[b.rank - 1]}" title="${W.raid ? '공격대' : '문파'} 전투력 ${b.rank}위">★${b.rank}</b>` : '';
}
function membersHtml(W) {
  const teams = W.raid ? [0] : teamsOf(W);
  if (!teams.includes(sbTeam)) sbTeam = 0;
  const pick = teams.length > 1 ? `<div class="sb-teams">${teams.map(t => `<button data-team="${t}" class="${t === sbTeam ? 'on' : ''}" style="color:${W.teams[t].color}">${W.teams[t].name}${W.raid ? '' : ' 문파'}${t === 0 ? ' (우리)' : ''}</button>`).join('')}</div>` : '';
  const cards = membersOf(W, sbTeam).map(b => {
    const sp = specOf(W, b), T = sp && AI_TIERS[sp.tier], dead = b.hero ? A.G().dead : b.dead;
    const hp = b.hero ? A.G().player.hp / A.G().player.maxHp : b.hp / b.maxHp;
    const src = portraitOf(W, b);
    return `<div class="sb-card${b.hero ? ' me' : ''}${dead ? ' dead' : ''}" data-who="${b.hero ? -1 : b.id}">
      ${src ? `<img src="${src}">` : '<i></i>'}
      <div class="nm">${b.name}${starHtml(W, b)}</div>
      ${b.title ? `<div class="sb-ttl">${titleHtml(b.title, true)}</div>` : ''}
      <div>${T ? `<span style="color:${T.col}">${T.short}</span>, ` : ''}${b.cls.name}, ${ROLES[b.role] ? ROLES[b.role].name : ''}</div>
      <div>Lv${sp ? sp.lv : '?'}, ${sp ? sp.promo : 0}차</div>
      <div>전투력 ${sp ? sp.cp.toLocaleString() : ''}</div>
      ${b.stars ? `<div title="${b.gearDesc}">무기 ★${b.stars.weapon}, 갑옷 ★${b.stars.armor}</div>` : ''}
      <div class="hp"><span style="width:${Math.round(clamp(hp, 0, 1) * 100)}%"></span></div>
      <div class="st">${dead ? '전사' : b.leader ? '분대장' : ''}</div>
    </div>`;
  }).join('');
  // (전투력 분포 2026-12-05: the guild's spread of 전투력 by its make, and the hero's place in its own)
  const spr = spreadOf(W, sbTeam);
  const make = W.makes && W.makes[sbTeam] ? `<div class="sb-tip">${W.raid ? '공격대' : '문파'} 구성: ${W.makes[sbTeam]}${spr ? `, 전투력 ${manCp(spr.lo)}~${manCp(spr.hi)} (중간 ${manCp(spr.mid)})${spr.place ? `, 나 ${spr.place}위/${spr.n}` : ''}` : ''}</div>` : '';
  return `${pick}${make}<div class="sb-cards">${cards}</div><div class="sb-tip">카드를 누르면 상태창이 열립니다.</div>`;
}
function statusHtml(W, b) {
  const G = A.G(), sp = specOf(W, b), T = sp && AI_TIERS[sp.tier], s = scoreOf(W, b).s || {};
  const hp = b.hero ? [G.player.hp, G.player.maxHp] : [b.hp, b.maxHp];
  const dead = b.hero ? G.dead : b.dead;
  const src = portraitOf(W, b);
  const rows = [
    ['등급', T ? `<span style="color:${T.col}">${T.name}</span>` : '-'],
    ['칭호', b.title ? titleHtml(b.title) : '-'],
    ['서열', b.rank ? `${W.raid ? '공격대' : (W.teams[b.team] ? W.teams[b.team].name + ' 문파' : '문파')} 전투력 ${b.rank}위 ${starHtml(W, b)}` : '-'],
    ['직업', `${b.cls.name}, ${ROLES[b.role] ? ROLES[b.role].name : ''}${b.leader ? ', 분대장' : ''}`],
    ['레벨', `Lv${sp ? sp.lv : '?'}, ${sp ? sp.promo : 0}차 승급${sp && sp.sl ? `, 기술 ${sp.sl}단` : ''}`],
    ['전투력', sp ? sp.cp.toLocaleString() : '-'],
    ['체력', dead ? '<span style="color:#ff7a6a">전사</span>' : `${A.shownNum(Math.max(0, hp[0]))} / ${A.shownNum(hp[1])}`],
    ['성향', sp && sp.play ? sp.play : '-'],
    ['장비', sp && sp.gear ? sp.gear : '-'],
  ];
  const kit = (b.hero ? [] : b.skills || []).map(k => {
    const d = k.d || SKILLS[k.id] || {};
    const kind = { aoe: '광역', single: '단일', buff: '강화', shield: '보호' }[k.kind] || '';
    return `<span class="sk">${d.name || k.id}<small>${kind}</small></span>`;
  }).join('');
  const rec = `피해 ${A.shownNum(s.dmg || 0)}, 회복 ${A.shownNum(s.heal || 0)}, 받은 피해 ${A.shownNum(s.taken || 0)}, 처치/사망/도움 ${Math.round(s.kills || 0)}/${s.deaths || 0}/${Math.round(s.assists || 0)}`;
  return `<div class="sb-stat">
    <div class="pic">${src ? `<img src="${src}">` : ''}<div class="nm">${b.name}${starHtml(W, b)}</div></div>
    <div class="info"><table>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
      ${kit ? `<div class="kit"><b>쓰는 기술</b>${kit}</div>` : ''}
      <div class="rec"><b>이번 전투</b> ${rec}</div>
      <button data-back="1">← 목록</button></div>
  </div>`;
}

/**
 * Test (window.__wallCheck = { truth?: { <war>: walk rows } }): every update, every body's tile
 * (fighters, guards, commanders, the hero, its summons, the cart) against the walk grid (or a
 * given one), and each move of more than one tile checked along its line for a wall crossed.
 * Counts by kind and cause (the last mover: walk, swap, side, place; the hero's step or leap; a
 * pull) in __wallCheck.v; the first few in __wallCheck.log.
 */
function wallCheck(W) {
  const wc = window.__wallCheck, G = A.G(), m = W.map, truth = wc.truth && wc.truth[W.def.map || W.def.id];
  // (a 쪽문 is open to the gate's own side only; the standing gate to no one)
  const closed = (x, y, team = 0) => x < 0 || y < 0 || x >= m.cols || y >= m.rows || shutGate(W, x, y)
    || (W.postern && W.postern.has(y * m.cols + x) ? team !== W.gate.team : (truth ? truth[y][x] !== '.' : !m.walk[y * m.cols + x]));
  const v = wc.v = wc.v || {};
  wc.frames = (wc.frames || 0) + 1;
  const p = G.player;
  const look = (b, kind, x, y, cause) => {
    wc.samples = (wc.samples || 0) + 1;
    const prev = b.__wc;
    b.__wc = [x, y];
    const grid = truth && x >= 0 && y >= 0 && x < m.cols && y < m.rows && m.walk[y * m.cols + x] ? 'grid:' : '';
    const add = what => {
      const k = kind + ' ' + what;
      // Frames on a closed tile (wc.f), and the times one came onto one (v).
      wc.f = (wc.f || 0) + 1;
      const at = what[0] + x + ',' + y;
      if (b.__wcBad === at) return;
      b.__wcBad = at;
      v[k] = (v[k] || 0) + 1;
      if ((wc.log = wc.log || []).length < 40) wc.log.push([W.def.id, Math.round(W.t * 10) / 10, k, b.name, x, y, prev]);
    };
    if (closed(x, y, b.team)) add('on:' + grid + cause);
    else b.__wcBad = null;
    // (A body set down at its camp or by a revive is not carried through what lies between.)
    if (prev && cause !== 'place' && Math.abs(prev[0] - x) + Math.abs(prev[1] - y) > 1) {
      const n = Math.max(Math.abs(prev[0] - x), Math.abs(prev[1] - y)) * 3;
      for (let i = 1; i < n; i++) {
        const cx = Math.round(prev[0] + (x - prev[0]) * i / n), cy = Math.round(prev[1] + (y - prev[1]) * i / n);
        if (closed(cx, cy, b.team) && !(b.team === (W.gate && W.gate.team) && W.postern && W.postern.has(cy * m.cols + cx) && cause === 'walk')) { add('cross:' + cause); break; }
      }
    }
  };
  for (const b of W.bodies) if (b.dead) b.__wc = null; else look(b, b.cmdr ? 'cmdr' : b.troop ? 'troop' : 'fighter', b.tx, b.ty, b.mvX === b.tx && b.mvY === b.ty ? b.mv : 'pull');
  if (!G.dead) look(W.hero, 'hero', p.tx, p.ty, p.slide && G.t - p.slide.t < 0.3 ? 'leap' : 'step');
  else W.hero.__wc = null;
  for (const a of G.allies) look(a, 'summon', a.tx, a.ty, 'summon');
  if (W.cart) look(W.cart, 'cart', W.cart.tx, W.cart.ty, 'cart');
}

function warState() {
  const G = A.G();
  if (!G || !G.war) return null;
  const W = G.war;
  if (W.jaeng) {
    const b = W.boss, all = W.bossMax || 1;
    return {
      id: W.def.id, mode: 'bosspk', t: W.t, gt: G.t, left: W.left, over: W.over, win: W.win, why: W.why, role: W.role, phase: W.jphase, raid: W.raidId,
      score: W.score.map(x => Math.round(x)), pts: W.pts.map(q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Math.round(v)]))),
      share: W.bossDmg.map(x => Math.round(x / all * 1000) / 10), boss: b ? { hp: Math.round(hpk(b) * 1000) / 10, phase: G.phase, enraged: !!G.enraged } : null,
      bossDead: !!W.bossDead, fled: !!W.bossFled, killT: W.killT, last: W.lastTeam, seals: W.seals.map(s => s.owner), rank: W.rank, comeback: W.comeback.slice(),
      alive: W.alive ? W.alive.map(a => a.length) : null, mobs: W.mobs ? W.mobs.length : 0, kills: W.teams.map(t => t.kills), dead: W.bodies.filter(x => x.dead).length,
      hero: { ...W.hero.stats, role: W.role, dead: G.dead, afk: W.afkT || 0 }, aggro: G.aggro ? (G.aggro === G.player ? 'hero' : G.aggro.team + ':' + G.aggro.role) : null,
      orders: W.teams.map(t => t.squads.map(q => q.order && (q.order.kind + (q.order.team !== undefined ? q.order.team : '')))),
      result: W.result && { tier: W.result.tier, k: W.result.tierK, rank: W.result.rank, place: W.result.place, rewards: W.result.rewards },
      bodies: W.bodies.length, diag: W.diag, stat: W.stat, sup: W.sup, week: W.week, rush: rushState(W),
    };
  }
  if (W.raid) {
    const b = W.boss;
    return {
      id: W.def.id, mode: 'raid', t: W.t, gt: G.t, left: W.left, over: W.over, win: W.win, why: W.why, role: W.role,
      boss: b ? { hp: Math.round(hpk(b) * 1000) / 10, phase: G.phase, enraged: !!G.enraged } : null, cleared: !!G.cleared,
      alive: W.alive ? W.alive.map(a => a.length) : null, dead: W.bodies.filter(x => x.dead).length, adds: W.alive ? W.alive[1].length - (b ? 1 : 0) : 0,
      hero: { ...W.hero.stats, dead: G.dead, up: W.hero.aliveT / Math.max(1, W.t), afk: W.afkT || 0 }, stat: { ...W.stat }, U: W.U, Uh: W.Uh,
      heroRate: W.rawAll ? W.rawAll / Math.max(1, W.t) / W.Uh : 0, aggro: G.aggro ? (G.aggro === G.player ? 'hero' : G.aggro.role + ':' + G.aggro.name) : null,
      result: W.result && { tier: W.result.tier, k: W.result.tierK, coins: W.result.coins, gold: W.result.gold, rank: W.result.rank },
      bodies: W.bodies.length, sup: W.sup, shield: W.shield ? Math.round(W.shield.hp / W.shield.max * 100) : null,
      tasks: W.tasks ? { ok: W.tasks.ok, fail: W.tasks.fail, log: W.tasks.log, cur: W.tasks.cur && { kind: W.tasks.cur.kind, left: Math.round((W.tasks.cur.until - G.t) * 10) / 10, prog: W.tasks.cur.prog,
        at: W.tasks.cur.at || null, on: W.tasks.cur.on ? [W.tasks.cur.on.tx, W.tasks.cur.on.ty] : null,
        list: W.tasks.cur.list.filter(m => (m.curseMark || m.hp > 0)).map(m => [m.tx, m.ty]) } } : null,
    };
  }
  if (W.grand) {
    return {
      id: W.def.id, mode: 'grand', t: W.t, gt: G.t, left: W.left, over: W.over, win: W.win, why: W.why, role: W.role, grand: grandStateOf(W),
      alive: W.alive ? W.alive.map(a => a.length) : null, kills: W.teams.map(t => t.kills), dead: W.bodies.filter(x => x.dead).length, rush: rushState(W),
      hero: { ...W.hero.stats, role: W.role, dead: G.dead, afk: W.afkT || 0 }, orders: W.teams.map(t => t.squads.map(q => q.order && q.order.kind)),
      result: W.result && { tier: W.result.tier, k: W.result.tierK, rank: W.result.rank, place: W.result.place, mats: W.result.mats, gold: W.result.gold, seals: W.result.seals, league: W.result.league && W.result.league.delta },
      bodies: W.bodies.length, diag: W.diag, sup: W.sup, foeK: W.foeK, hlvl: G.player.lvl,
    };
  }
  return {
    id: W.def.id, mode: W.mode, t: W.t, left: W.left, score: W.score.slice(), over: W.over, win: W.win, why: W.why, round: W.round,
    flags: W.flags && W.flags.map(f => f.owner), cart: W.cart && { i: W.cart.i, best: W.cart.best.slice(), len: W.path.length, attacker: W.attacker },
    gate: W.gate && { hp: Math.round(W.gate.hp / W.gate.maxHp * 100), down: W.gateDown },
    cmd: W.teams.map(t => Math.round(hpk(t.cmd) * 100)), alive: W.alive ? W.alive.map(a => a.length) : null,
    kills: W.teams.map(t => t.kills), hero: { ...W.hero.stats, role: W.role, dead: G.dead, afk: W.afkT || 0 }, result: W.result && { tier: W.result.tier, mats: W.result.mats, gold: W.result.gold, rank: W.result.rank },
    bodies: W.bodies.length, dead: W.bodies.filter(b => b.dead).length, diag: W.diag, sup: W.sup, hlvl: G.player.lvl, startLvl: W.startLvl, tier: W.tier, foeK: W.foeK,
    cmds: W.cmds ? { log: W.cmds.log, cur: W.cmds.cur && W.cmds.cur.kind, ask: !!W.cmds.ask } : null, rush: rushState(W),
  };
}

// ---------------------------------------------------------------- 레이드: a raid of twenty-five
// A raid is fought on the war's framework: the hero and twenty-four raiders of every class (the
// player's own other grown classes among them) against the raid's boss and its servants, which
// stay game.js's monsters (its phases, lines, red tiles, waves, enrage and spoils as before). The
// same fighters, roles, squads, kept frames, contribution, ink countdown and spotlight result as
// the guild war. The raid stands in an arena on the raid's own floor; the camp, where the fallen
// get up, is at its south end and the boss's lair at its north.

// heroK: the hero's blows a second, in its own measure, before they are scaled down (an AI
// raider deals about 2.8 of its blows a second while it fights: a hero at the raid's own level
// and gear deals about three or four raiders' worth — an eighth of the raid's blows, the
// difference between beating the boss's rage and not; what it counts for in the contribution is
// capped apart, see heroCap). hurtLo/Hi: the boss's blows on
// a raider (see raidHurt). cut: how often a raider with a hold cuts the boss's blast.
// heroU: (2026-11-28) the hero's blows a second in the raid's unit at its own strength (W.heroPw: its 전투력 against the
// raid's, as every raider's) — an AI raider of pw 1 deals about 2.9, so a hero that fights is worth about three raiders
// of its own 전투력: a hero of 5천 on 선계 a third of one, one of 7.7만 there four. (It was heroK × the hero's own unit —
// about ten raiders' worth whatever the hero's 전투력 against the raid's.)
const RAID = { cols: 64, rows: 46, camp: [32, 37], lair: [32, 16], heroU: 11.0, hurtLo: 1.3, hurtHi: 1.35, cut: 0.25 };
/** The hero's blows a second in a raid (its unit at its 전투력, see RAID.heroU). */
const raidHeroRate = W => W.U * RAID.heroU * (W.heroPw || 1);
/** How many times the hero gets up in a raid of this rung (멧돼지왕 2 … 아이라바타 18). */
/**
 * The raid role of a class (settings.raidRoles, by class). One choice for every class (settings.raidRole) carried a 전사's
 * 방패 over to the 무사 and the 차사 that never chose it: a light tank at the boss, down at once, the raid after it
 * (엔드게임 점검 2026-11-28). The old single choice still counts for a class whose own roles hold it.
 */
function raidRoleOf(cls) {
  const set = A.settings(), own = set.raidRoles && set.raidRoles[cls.id];
  if (ROLES[own]) return own;
  if (ROLES[set.raidRole] && rolesFor(cls).includes(set.raidRole) && (set.raidRole !== 'tank' || cls.id === 'warrior')) return set.raidRole;
  return cls.id === 'poet' ? 'healer' : cls.id === 'warrior' ? 'tank' : 'dps';
}
export function raidRevives(level) {
  return level <= 7 ? 5 : level <= 13 ? 4 : 3;
}
// Red-floor tiles by a number key (tiles of a raid can lie a little outside the arena).
const dk = (x, y) => (x + 1000) * 10000 + (y + 1000);

function raidRefield() {
  const G = A.G(), W = G.war, fld = W && raidField(G);
  if (!fld) return;
  Object.assign(W.map, { cols: fld.cols, rows: fld.rows, w: fld.cols * TILE, h: fld.rows * TILE, walk: fld.walk });
  W.camp = fld.camp.slice();
  W.lair = fld.lair.slice();
  W.teams[0].spawn = W.camp.slice();
  W.teams[1].spawn = W.lair.slice();
  W.flow = new Map();
  W.danger.clear();
  W.dangerSig = '';
  W.mechDanger = null;
  if (W.pools) W.pools.length = 0;
  for (const b of W.alive[0]) if (!b.hero && !b.dead) { placeBody(W, b, [W.camp[0] + rint([-3, 3]), W.camp[1] + rint([-2, 2])]); b.dest = null; b.taskGo = null; }
  if (!G.dead) heroTo(...W.camp);
  G.camAt = null;
}
function raidSetup() {
  { const gk = document.getElementById('war-guide-open'); if (gk) gk.hidden = true; } // (대항전 가이드: the wars only)
  const G = A.G(), st = G.stage, p = G.player, set = A.settings();
  const roles = rolesFor(G.cls);
  const role = raidRoleOf(G.cls);
  // (심연 개편: 피의 제단 — 그 땅의 걷는 칸을 함께 씀, 허공 = 벽; 진영·보스 자리도 그 그림의 것)
  const fld = raidField(G);
  const { cols, rows } = fld || RAID;
  const W = G.war = newWar(null, {
    raid: true, def: { id: st.id, name: st.name, title: st.title || '레이드' }, mode: 'raid', role, side: 'atk', left: A.RAID_LIMIT,
    score: [0, 0], lastCmd: [0, 0], cmdSaid: -99,
    calls: {}, stat: { markHits: 0, dodges: 0, cuts: 0, heroCuts: 0, deaths: 0, revives: 0 }, fit: 0,
    map: { cols, rows, w: cols * TILE, h: rows * TILE, chunk: 1024, walk: fld ? fld.walk : new Uint8Array(cols * rows).fill(1) },
  });
  W.countdown = 4;
  // The hero's revives: five in the first raids, four in the middle ones, three in the hardest
  // (아그니, 아이라바타 …). Before, it got up as often as it fell.
  W.revivesLeft = W.reviveMax = raidRevives(G.level);
  W.camp = fld ? fld.camp : RAID.camp.slice();
  W.lair = fld ? fld.lair : RAID.lair.slice();
  // 격 that suit the role, and the role's own bonus, as in the war.
  const fit = (p.gyeoks || []).filter(g => gyeokRoles(g).has(role)).length;
  W.roleK = 1 + 0.08 * Math.min(3, fit);
  W.fit = fit;
  if (role === 'tank') { p.maxHp = Math.round(p.maxHp * 1.35 * W.roleK); p.hp = p.maxHp; }
  if (role === 'dps') W.heroDmgK = 1.15 * W.roleK;
  // The hero's own measure (its blow at its level and gear), and the raid's: the crowd is as
  // strong as the raid asks, so a hero under the raid's power is a small part of it, a strong
  // one a big part (its blows past about two raiders' worth are scaled down).
  W.startLvl = p.lvl;
  W.Uh = (6 + 1.2 * p.lvl) * Math.sqrt(Math.max(1, p.gearPower || 1));
  const lvRec = W.lvRec = clamp(Math.round(12 + 1.4 * G.level), 14, 33);
  W.U = (6 + 1.2 * lvRec) * Math.sqrt(1 + 0.12 * Math.max(0, A.raidPow(st.id) - 2));
  W.refHp = W.U * 22;
  // The raid's rung as a 전투력 (RAID_CP): every raider's strength and the hero's are taken against it (applyPersonas).
  W.raidCp = RAID_CP(G.level);
  // (2026-11-30: the end raids' 권장 전투력, items.js RAID_REC — the boss's life by the hero's 전투력 against it: raidRecHpK. The raiders and
  //  the hero's own blow stay on the rung above: taking every raider against the 권장 made the crowd weaker and the raid a coin toss, 21% at the 권장)
  W.recCp = raidRecOn(G.stage) ? raidRec(G.stage) : 0;
  W.teams = [
    { id: 0, name: '공격대', color: '#7cf08a', cmd: null, squads: [], spawn: W.camp.slice(), kills: 0, troops: [] },
    { id: 1, name: (G.boss && G.boss.name) || (st.boss && st.boss.name) || '보스', color: '#ff7a6a', cmd: null, squads: [], spawn: W.lair.slice(), kills: 0, troops: [] }, // (신 용궁 탑: the floor's guardian first)
  ];
  W.hero = {
    id: 0, hero: true, team: 0, name: meName(G.cls.name), role, cls: G.cls, tx: 0, ty: 0, x: 0, y: 0, hp: 1, maxHp: 1, dead: false,
    stats: blankStats(), hitBy: new Map(), m: { h: 46 }, scale: 1, aliveT: 0,
  };
  heroTo(...W.camp);
  // Five parties of five, as a 연 raid is gathered (the hero's party has four besides it).
  for (let s = 0; s < squadsOf('raid'); s++) {
    const sq = { id: s, team: 0, name: `${s + 1}파티`, members: [], leader: null, order: null, target: null, said: -9, focusT: 0 };
    W.squads.push(sq);
    W.teams[0].squads.push(sq);
    // Five tanks and five healers whatever the hero is: the hero takes a 공격수's place, so a
    // hero 치유사 is a sixth healer, not the raid's only fifth.
    const plan = ['tank', 'healer', 'dps', 'dps', s % 2 ? 'support' : 'dps'];
    if (s === 0) plan.splice(plan.lastIndexOf('dps'), 1);
    for (const r of plan) sq.members.push(mkFighter(W, 0, r, sq));
    sq.leader = sq.members.find(m => m.role === 'tank') || sq.members[0];
    sq.leader.leader = true;
  }
  W.squads[0].members.push(W.hero);
  W.hero.squad = W.squads[0];
  // The boss's life by the raid's size (the hero counts about three raiders: RAID.heroU).
  W.crowdK = (W.bodies.length + 2.8) / (24 + 2.8);
  // The player's own other grown classes come along, by their names and gear, among the crowd.
  const best = A.best();
  const alts = shuffle(A.CLASSES.filter(c => c.id !== G.cls.id && best[c.id] && best[c.id].lvl >= 8)).slice(0, 4);
  const altNames = [];
  for (const c of alts) {
    const fits = rolesFor(c);
    const f = W.bodies.find(b => !b.alt && b.cls.id !== c.id && fits.includes(b.role) && (b.role !== 'healer' || mendsAll({ cls: c })) && !b.leader);
    if (!f) continue;
    const lv = best[c.id].lvl;
    f.cls = c; f.kit = kitFor(c); f.gear = A.savedGear(c); f.yvKey = null; f.speed = c.speed || 70; f.alt = true;
    f.name = A.altName(c); f.lv = lv; f.pw = 0.9 + 0.22 * Math.min(1, lv / 36);
    f.party = partyKit(c, lv);
    f.maxHp = f.hp = W.refHp * fighterHpK(f.role, c) * f.pw;
    altNames.push(`${f.name}(${c.name})`);
  }
  applyPersonas(W);
  // (사람 명부: the 공대장 is the raid's strongest, not whoever led the 1st party — a 삼류 「꼬마」 called the raid and asked 「이거 어떻게 해요?」)
  W.leaderBody = W.bodies.filter(b => b.cls && !b.alt && !b.hero && b.role !== 'healer').sort((a, b) => (b.cp || 0) - (a.cp || 0))[0] || W.squads[1].leader;
  for (const b of W.bodies) {
    placeBody(W, b, W.camp);
    G.party.push(b);
  }
  W.alive = [W.bodies.slice(), []];
  raidOrders(W, true);
  A.say(`[${st.name}] 공격대 25명이 모였습니다. 역할: ${ROLES[role].name}`, 'sys');
  peopleOpen(W); // (사람 명부: ㅎㅇ, and the raid's old acquaintances)
  // 레이드 주간 변주 (league.js RAID_AFFIXES): this week's, on every raid of the week.
  W.affix = raidAffix();
  if (W.affix) A.say(`[이번 주 레이드 변주] ${W.affix.name}: ${W.affix.desc}. 이기면 레이드주화 +${Math.round(W.affix.rew * 100)}%`, 'warn');
  A.say(`[무력화] 보스 체력 막대 아래 게이지를 기절, 마비, 빙결, 밀치기로 깎아 비우면 ${RAID_GRO.sec}초 무력화(받는 피해 +${Math.round((((W.affix && W.affix.groTake) || RAID_GRO.take) - 1) * 100)}%), 광폭화 의식도 끊는다`, 'sys');
  if (altNames.length) A.say(`내 다른 직업도 함께합니다: ${altNames.join(', ')}`, 'party');
  if (fit) A.say(`역할에 맞는 격 ${fit}개: ${ROLES[role].name} 효과 +${Math.round((W.roleK - 1) * 100)}%`, 'sys');
  // Spells keep to their reach: a caster fighting the adds at the edge never touches the boss.
  if (['mage', 'poet', 'magus', 'celestial'].includes(G.cls.id)) A.say('마법은 사거리 안에만 닿습니다. 보스 가까이(4~5칸)에서 싸우세요.', 'sys');
  const btn = document.getElementById('war-sb-btn');
  if (btn) btn.hidden = false;
  document.body.classList.remove('jaeng', 'grand'); // (QA 2026-12-05: 앞 싸움의 꼬리표가 남지 않게)
  document.body.classList.add('war', 'raidfight');
  warmLooks(W);
}

function updateRaid(dt) {
  const G = A.G(), W = G.war;
  W.t += dt;
  W.left = A.RAID_LIMIT - G.t;
  const p = G.player, h = W.hero;
  h.tx = p.tx; h.ty = p.ty; h.x = p.x; h.y = p.y; h.hp = p.hp; h.maxHp = p.maxHp; h.dead = G.dead;
  W.boss = null;
  W.alive = [[], []];
  for (const e of G.enemies) {
    if (!(e.hp > 0)) continue;
    W.alive[1].push(e);
    if (e.kind === 'boss') W.boss = e;
  }
  if (W.boss) W.teams[1].spawn = [W.boss.tx, W.boss.ty];
  if (G.cleared && !W.killT) W.killT = G.t;
  for (const b of W.bodies) if (!b.dead) W.alive[0].push(b);
  if (!h.dead) W.alive[0].push(h);
  // (엔드게임 3차: 주간 변주 — 원소 장판, 결속 — and the boss's 무력화 gauge)
  poolTick(W, dt);
  bondTick(W);
  groTick(W, dt);
  dangerMap(W, G);
  for (const b of W.bodies) {
    if (b.dead) {
      if (G.t >= b.respawnAt && b.respawnAt > 0) respawn(W, b);
      continue;
    }
    b.aliveT += dt;
    tickBody(W, b, dt);
  }
  if (!G.dead) h.aliveT += dt;
  if (!G.dead && W.boss && !W.boss.dying) W.capInt = (W.capInt || 0) + dt; // 직업 효율 (raidEff): the seconds of the boss fight
  if (afk()) W.afkT = (W.afkT || 0) + dt;
  // 공대: the time the hero was in the fight (moved in the last three seconds, or by the boss,
  // where its spells reach), for its tier. Standing back at the camp is not.
  const pl = G.player, bs = W.boss;
  if (!G.dead && (G.t - (W.movedT || 0) < 3 || (bs && !bs.dying && hypot(bs.tx - pl.tx, bs.ty - pl.ty) <= 7))) W.activeT = (W.activeT || 0) + dt;
  heroRole(W, dt);
  if (G.dead && W.heroBack && G.t >= W.heroBack) heroUp(W);
  W.cmdT = (W.cmdT || 0) - dt;
  if (W.cmdT <= 0) {
    W.cmdT = 1;
    raidOrders(W);
    heroLead(W);
  }
  raidCalls(W, dt);
  raidTasks(W, dt);
  if (W.map.walk.length && G.arena) raidSeals(G, W, { addEnemy: A.addEnemy, kill: A.killEnemy, pickMonster: A.pickMonster, rate: raidHeroRate(W), banner: A.banner, say: A.say,
    bubble: text => { if (W.boss) W.boss.bubble = { text, t: G.t }; } }); // 심연 개편: 피의 제단의 봉인
  raidBanter(W);
  ghostsFeed(W, G.t);
  if (G.texts.length > 40) G.texts.splice(0, G.texts.length - 40);
  if (G.fxs.length > 45) G.fxs.splice(0, G.fxs.length - 45);
  if (window.__dbgWar && window.__dbgWar.notext) G.texts.length = 0;
  if (window.__dbgWar && window.__dbgWar.nofx) G.fxs.length = 0;
  // Everyone down at once while the boss stands: the raid is wiped.
  // (레이드 점검 2026-12-14: 26명이 한꺼번에 2초 누워야 전멸이라 공대원이 14~22초마다 일어나는 동안 사실상 지지 않았다.
  //  이제 영웅이 누워 있고 서 있는 공대원이 넷에 하나 아래로 8초 이어지면 전멸)
  const raidN = W.bodies ? W.bodies.filter(b => b.team === 0).length : 0;
  const broken = !W.alive[0].length || ((G.dead || W.heroOut) && raidN && W.alive[0].length <= raidN * 0.25);
  if (W.boss && broken) {
    W.wipeT = (W.wipeT || 0) + dt;
    if (W.wipeT > 1.5 && W.wipeT - dt <= 1.5 && W.alive[0].length) { A.say('공격대 전멸 위기입니다. 버티세요.', 'warn'); A.herald('공격대 붕괴 직전', '공대원 넷 중 셋 이상 쓰러짐', 'red', { pri: 8 }); }
    if (W.wipeT > (W.alive[0].length ? 8 : 2) && !G.over) { W.wiped = true; A.say('공격대가 전멸했습니다.', 'warn'); A.raidFail(`${W.def.name} 실패: 전멸`); }
  } else W.wipeT = 0;
}

/** The boss's red tiles as a lookup, rebuilt when they change. */
function dangerMap(W, G) {
  const last = G.marks.length ? G.marks[G.marks.length - 1] : null;
  const pl = W.pools && W.pools.length ? W.pools[W.pools.length - 1] : null;
  // (what the red floor stands on, as six numbers: a string of them and a filtered copy of the marks made every frame before;
  // W.dangerSig '' still says "made anew")
  let done = 0;
  for (let i = 0; i < G.marks.length; i++) if (G.marks[i].done) done++;
  const S = W.dangerS || (W.dangerS = new Float64Array(6));
  const v0 = G.marks.length, v1 = last ? last.made : 0, v2 = W.pools ? W.pools.length : 0, v3 = pl ? pl.made : 0, v4 = W.mechSig || 0;
  if (W.dangerSig && S[0] === v0 && S[1] === v1 && S[2] === done && S[3] === v2 && S[4] === v3 && S[5] === v4) return;
  W.dangerSig = 'on';
  S[0] = v0; S[1] = v1; S[2] = done; S[3] = v2; S[4] = v3; S[5] = v4;
  W.danger.clear();
  for (const mk of G.marks) {
    if (mk.done) continue;
    for (const [x, y] of mk.tiles) { const k = dk(x, y); if (!W.danger.has(k)) W.danger.set(k, mk); }
  }
  // 원소 장판 (주간 변주): the raiders step off them as off the red floor (a pool has its own `made`).
  for (const q of W.pools || []) for (const [x, y] of q.tiles) { const k = dk(x, y); if (!W.danger.has(k)) W.danger.set(k, q); }
  // 레이드 기믹's lasting hazards (pools of blood, the closing dark): stepped off as the red floor
  if (W.mechDanger) for (const [k, v] of W.mechDanger) if (!W.danger.has(k)) W.danger.set(k, v);
}

/** How close a fighter must stand to strike: a big boss can be struck from two tiles. */
function reachOf(b, t) {
  // (레이드 기믹: a raid boss's body, t.foot tiles about its own, is struck from its edge)
  if (b.kit.range > 1) return b.kit.range + (t.kind === 'boss' ? 0.5 + (t.foot || 0) : 0);
  return t.kind === 'boss' ? (t.foot !== undefined ? t.foot + 1.4 : 1.3 + 0.6 * (t.baseScale || t.scale || 1)) : 1.5;
}

/** The nearest tile off the red floor (a melee fighter keeps within reach of its foe if it can). */
function safeNear(W, b) {
  const t = b.target && alive(b.target) ? b.target : null, reach = t ? reachOf(b, t) : 0;
  for (let r = 1; r <= 6; r++) {
    let best = null, bs = 1e9;
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        if (Math.abs(dx) + Math.abs(dy) !== r) continue;
        const x = b.tx + dx, y = b.ty + dy;
        if (!open(W, x, y) || W.danger.has(dk(x, y)) || !A.free(x, y)) continue;
        const s = t ? Math.abs(hypot(x - t.tx, y - t.ty) - reach * 0.8) : 0;
        if (s < bs) { bs = s; best = [x, y]; }
      }
    if (best) return best;
  }
  return null;
}

/**
 * The red floor under a raider: it steps off — once it has seen it (a quarter to half a second),
 * and only if it reads this one right (its own knack, half to nine in ten). Busy dodging, it
 * still strikes what is in reach.
 */
function dodge(W, b) {
  const G = A.G();
  if (!W.danger.size) return false;
  const mk = W.danger.get(dk(b.tx, b.ty));
  if (!mk) return false;
  // (each red floor seen at its own moment: 12~14 of the raid stepped off within a quarter second, one body)
  if (b.seeFor !== mk) { b.seeFor = mk; b.seeJit = Math.random() * Math.random() * PLAY_STYLE.dodgeJit; }
  if (G.t - mk.made < b.react + b.seeJit) return false;
  if (b.dodgeFor !== mk) {
    b.dodgeFor = mk;
    b.dodgeOk = Math.random() < b.dodge;
    if (b.dodgeOk) W.stat.dodges++;
  }
  if (!b.dodgeOk) return false;
  const spot = safeNear(W, b);
  if (spot) b.dest = spot;
  const t = b.target;
  if (t && alive(t) && b.role !== 'healer' && d2(b, t) <= reachOf(b, t) + 0.5) act(W, b, t);
  if (Math.random() < 0.04) talk(W, b, Math.random() < 0.5 ? '@raid.floor' : ['바닥 피해요!', '빨간 데 빠져!', '으악 바닥!']);
  return true;
}

function thinkRaid(W, b) {
  const G = A.G(), sq = b.squad, boss = W.boss;
  const order = myOrder(W, b);
  if (dodge(W, b)) return;
  // A task's own step (to the soak, off the hero's bomb): taken, striking what is in reach.
  if (b.taskGo && b.taskGo.until > G.t) {
    b.dest = Math.abs(b.taskGo.at[0] - b.tx) + Math.abs(b.taskGo.at[1] - b.ty) ? b.taskGo.at : null;
    const t = b.target;
    if (t && alive(t) && b.role !== 'healer' && d2(b, t) <= reachOf(b, t) + 0.5) act(W, b, t);
    return;
  }
  const k = hpk(b);
  // Low: back to the healers (to the camp when none is near); in again once mended.
  if (b.state !== 'retreat' && b.role !== 'healer' && k < retreatAt(b, 0.18, 0.28)) {
    b.state = 'retreat';
    if (Math.random() < 0.4) talk(W, b, '@raid.low');
  }
  if (b.state === 'retreat') {
    if (k > 0.65) b.state = 'go';
    else {
      let healer = null, hd = 14;
      for (const m of W.alive[0]) if (m.role === 'healer' && m !== b && !m.hero && d2(m, b) < hd) { hd = d2(m, b); healer = m; }
      b.dest = healer ? snap(W, healer.tx + (healer.tx - (boss ? boss.tx : healer.tx) > 0 ? 1 : -1), healer.ty + 1) : W.camp;
      const t = nearest(W, b, b.kit.range + 0.5);
      if (t) act(W, b, t);
      return;
    }
  }
  if (b.role === 'healer') return thinkHealerRaid(W, b, order);
  if (b.role === 'support') supportBuffs(W, b);
  let t = null;
  // Tanks hold the boss: when it turns from the tanks one of them pulls it back.
  if (b.role === 'tank' && boss && order.kind !== 'adds') {
    const ag = G.aggro;
    const held = ag && (ag === G.player ? W.role === 'tank' && !G.dead : !ag.down && ag.role === 'tank');
    // (Not while the hero tank's task is to take it back from a healer: that is the hero's.)
    const heroJob = W.tasks && W.tasks.cur && W.tasks.cur.kind === 'hold';
    if (!held && !heroJob && b.cd.c <= 0 && d2(b, boss) < 6) raidTaunt(W, b);
    // 탱커 교대: 보스를 잡은 탱커(영웅 포함)의 약화가 두 겹이면, 약화 없는 탱커가 도발해 받아간다
    else if (held && ag !== b && (ag.mVuln || 0) >= 2 && ag.mVulnT > G.t && !(b.mVulnT > G.t && b.mVuln >= 1) && b.cd.c <= 0 && d2(b, boss) < 7) {
      raidTaunt(W, b);
      talk(W, b, ['교대합니다!', '제가 받을게요!', '약화 빠질 때까지 쉬세요']);
    }
    t = boss;
  }
  if (!t && order.kind === 'adds') {
    let best = null, bd = 1e9;
    for (const e of W.alive[1]) {
      if (e.kind === 'boss') continue;
      const d = hypot(e.tx - order.x, e.ty - order.y) * 0.6 + d2(b, e);
      if (d < bd) { bd = d; best = e; }
    }
    t = best;
  }
  if (!t && b.target && b.target.kind !== 'boss' && alive(b.target) && d2(b, b.target) < 3) t = b.target;
  if (!t && boss && order.kind === 'assault') {
    // A servant biting at it is swatted first; the boss otherwise.
    const close = nearest(W, b, 1.5);
    t = close && close !== boss && Math.random() < 0.7 ? close : boss;
  }
  if (!t) t = nearest(W, b, 8);
  b.target = t;
  if (!t) { b.dest = formation(W, b, order); return; }
  const dist = d2(b, t), reach = reachOf(b, t);
  if (b.kit.range > 1) {
    // Casters keep off the boss's swing and away from a blade that comes close.
    if (dist < (t.kind === 'boss' ? 2.8 : 2)) {
      const ax = Math.sign(b.tx - t.tx) || pick([-1, 1]), ay = Math.sign(b.ty - t.ty) || pick([-1, 1]);
      b.dest = snap(W, b.tx + ax * 3, b.ty + ay * 2);
    } else if (dist > reach) b.dest = snap(W, t.tx + Math.round((b.tx - t.tx) / dist * (reach - 1)), t.ty + Math.round((b.ty - t.ty) / dist * (reach - 1)));
    else b.dest = null;
  } else if (dist > reach) b.dest = bladeDest(W, b, t, reach);
  else b.dest = null;
  if (dist <= reach + 0.5) act(W, b, t);
}

function raidTaunt(W, b) {
  const G = A.G();
  b.cd.c = b.aggro ? 6.5 : 10;
  W.taunted = { by: b, until: G.t + 6 };
  G.aggro = b;
  shout(W, b, pick(['도발', '이리 와라', '덤벼라']));
  tauntFx(b);
  credit(b, 'obj', 4);
  if (Math.random() < 0.3) talk(W, b, ['어그로 잡았어요!', '보스 제가 잡아요!', '탱 갑니다!']);
}

/** Whom the boss turns on (every six seconds, game.js): a taunt holds; else the tanks mostly. */
function raidAggro() {
  const G = A.G(), W = G.war;
  if (W.jaeng) return bossAggro(W);
  if (W.taunted && W.taunted.until > G.t) {
    const by = W.taunted.by;
    if (by.hero ? !G.dead : alive(by)) return by.hero ? G.player : by;
  }
  const pool = [];
  for (const m of W.alive[0]) {
    if (m.hero) continue;
    const worn = m.mVulnT > G.t && (m.mVuln || 0) >= 2; // (약화 두 겹인 탱커는 다음 차례에서 빠진다)
    for (let i = 0; i < (m.role === 'tank' && !worn ? 6 : 1); i++) pool.push(m);
  }
  if (!G.dead && !(G.buffs.stealth > G.t)) for (let i = 0; i < (W.role === 'tank' ? 6 : 1); i++) pool.push(G.player);
  return pool.length ? pick(pool) : null;
}

/** An AI raider's blow on a monster: it takes it as from a companion (not with the hero's might). */
function raidHit(W, src, t, dmg) {
  const before = t.hp;
  if (W.jaeng) {
    // 「쟁」: whose blow it was (the last blow's guild), the boss's share by guild.
    t.lastTeam = src.team;
    t.lastHero = false;
    if (t.kind === 'boss') dmg *= jaengBossK(W, src.team);
    // (월드 보스: untouchable while it changes form; a DPS check's shield takes the blows; no form skipped by one blow)
    if (t.wb) { dmg = wbTake(W, t, dmg, true); if (!(dmg > 0)) return; }
  }
  if (W.raid) {
    // A task's foe is the hero's to break: the raiders chip at a totem or the 광전사.
    if (t.totem || t.berserk || t.shade || t.mechAdd) dmg *= 0.2; // (그림자 자객: the hero's to break, too — game.js HERO_HUNT; 레이드 기믹's adds too)
    if (t.kind === 'boss') dmg = raidGuarded(W, dmg, 0.25);
    // 자리비움: a raid whose hero is away (its spells still firing by themselves) is a raid short of its leader's part —
    // the raiders' blows on the boss at half. With the hero now worth about three raiders of its 전투력 (RAID.heroU), the
    // raiders alone took 바루나 at 4:52 while the hero stood idle (balance runs); the raid stays the player's to win.
    if (t.kind === 'boss' && afk()) dmg *= 0.5;
    dmg *= bondDmg(W, src); // (결속)
  }
  if (!(dmg > 0)) return;
  const n = A.strike(t, dmg, onScreen(t));
  if (!(n > 0)) return;
  credit(src, 'dmg', n);
  if (t.kind === 'boss') credit(src, 'boss', n);
  if (W.jaeng && t.kind === 'boss') bossShare(W, src, src.team, n);
  if (before > 0 && t.hp <= 0) credit(src, t.kind === 'boss' ? 'obj' : 'kills', t.kind === 'boss' ? 30 : 1);
}

/** A raider struck by the boss or a servant (game.js's hurtMember): its share of life. */
function raidHurt(m, dmg, from) {
  const W = A.G().war;
  if (!W || m.dead) return;
  // The boss's own blows (its swing, bolts, blasts, red tiles) come in shares of the raider's life
  // already weighed by the raid's rung (raidK); a raid of twenty-five with five healers takes
  // them 1.6 times (the first raid) to 2 times (화령 and up) as hard as the old party did.
  // (A raider under the raid's rung takes its blows harder, one over it less: RAID_CP — the boss's blows came as the
  // same share of every raider's life, so a raid of 선계 was as safe as one of 멧돼지왕.)
  const boss = !from || from.kind === 'boss';
  hit(W, from || { name: W.teams[1].name }, m, dmg * (boss ? raidHurtK() * clamp(Math.pow(m.pw || 1, -0.8), 0.8, 1.8) : 1) * bondTaken(W, m));
}
/** The boss's blows on the hero, as on a raider of its 전투력 (the hero's own life, its 전투력 against the raid's). */
function raidHeroHurtK() {
  const W = A.G().war;
  return 0.75 * raidHurtK() * clamp(Math.pow(W.heroPw || 1, -0.8), 0.85, 2.2) * (W.raid ? bondTaken(W, W.hero) : 1);
}
function raidHurtK() {
  // (레이드 점검 2026-12-14: 난이도(영웅 ×1.3, 신화 ×1.6)와 신화 최후의 격노(×1.5)까지 k에 들어 있어 /k가 그것을 그대로 지웠다.
  //  난이도를 바꿔도 받는 피해는 같았음. 이제 단계 몫만 나누고, 난이도와 격노는 살린다)
  const G = A.G(), dk = (A.raidDiff ? A.raidDiff().dmg : 1) * (G.mythFury ? 1.5 : 1), k = A.raidK() / dk;
  return (RAID.hurtLo + (RAID.hurtHi - RAID.hurtLo) * clamp((k - 0.58) / 0.42, 0, 1)) / k * dk;
}

/** The hero's blows in a raid: past about two raiders' worth a second they are scaled down. */
/**
 * The boss's guard against a blow (its tasks): the totems standing — 30% gets through; its shield —
 * the blow goes into it (the raiders' at `ai` of their weight); the shield broken — +30% a while.
 */
function raidGuarded(W, dmg, ai = 1) {
  const G = A.G();
  // (레이드 기믹's DPS check: its shield takes the blow whole, before any seal or totem; the raiders' at 0.4 of their weight)
  if (W.shield && W.shield.kind === 'mech' && W.shield.hp > 0) { W.shield.hp -= Math.min(W.shield.hp, dmg * ai * (ai < 1 ? 0.4 : 1)); return 0; }
  if (W.tasks && W.tasks.cur && W.tasks.cur.kind === 'totem' && W.tasks.cur.list.some(e => e.hp > 0)) dmg *= 0.6;
  dmg *= sealGuard(W); // (심연 개편: 심연의 봉인이 서 있는 동안)
  if (A.mechGuard) dmg *= A.mechGuard(); // (레이드 기믹: its shield adds standing)
  const sh = W.shield;
  if (sh && sh.hp > 0) {
    const take = Math.min(sh.hp, dmg * ai);
    sh.hp -= take;
    return 0;
  }
  if (W.exposed > G.t) dmg *= 1.3;
  // 무력화 (엔드게임 3차): ×1.5 while it lasts (철갑 ×2); 철갑 otherwise ×0.8.
  const b = W.boss, gt = groTake(W, b);
  if (gt > 1) dmg *= gt;
  else if (W.affix && W.affix.bossTaken) dmg *= W.affix.bossTaken;
  return dmg;
}
function raidScale(dmg, e = null) {
  const G = A.G(), W = G.war;
  if (!(dmg > 0)) return dmg;
  if (e && e.kind === 'boss') {
    dmg = raidGuarded(W, raidScaleRaw(dmg, true)) * bondDmg(W, W.hero);
    W.heroBoss = (W.heroBoss || 0) + dmg; // (the hero's blows on the boss as they land, for the balance runs)
    // (무력화: the hero's blows wear the gauge a little — dmgK of the share of the boss's life)
    if (W.raid && e.maxHp && !afk()) { const g = groOf(e); if (!(g.until > G.t)) { g.dmgAcc = (g.dmgAcc || 0) + dmg / e.maxHp * 100 * RAID_GRO.dmgK; if (g.dmgAcc >= 1) { const n = g.dmgAcc; g.dmgAcc = 0; groChip(W, e, n, true); } } }
    return dmg;
  }
  return raidScaleRaw(dmg) * bondDmg(W, W.hero);
}
/**
 * The hero's raw blows a second over the last RATE.win s (War.scale's cap, raidScaleRaw's): `dmg` added at `t`, the sum over
 * the span from the oldest blow still in it (at least minSpan, at most RATE.win s). Kept in a ring of RATE.step s buckets —
 * it was a list of every blow, an array made for each and shift()ed out, a hero's spells landing many times a second.
 */
const RATE = { win: 8, step: 0.25 }, RATE_N = Math.round(RATE.win / RATE.step) + 1;
function heroRate(W, t, dmg, minSpan) {
  let r = W.rawRate;
  if (!r) r = W.rawRate = { k: new Float64Array(RATE_N).fill(-1e9), sum: new Float64Array(RATE_N), first: new Float64Array(RATE_N) };
  const k = Math.floor(t / RATE.step), i = k % RATE_N;
  if (r.k[i] !== k) { r.k[i] = k; r.sum[i] = 0; r.first[i] = t; }
  r.sum[i] += dmg;
  let total = 0, oldest = t;
  for (let j = 0; j < RATE_N; j++) if (r.k[j] > k - RATE_N) { total += r.sum[j]; if (r.first[j] < oldest) oldest = r.first[j]; }
  return total / Math.max(minSpan, Math.min(RATE.win, t - oldest));
}
function raidScaleRaw(dmg, onBoss = false) {
  const G = A.G(), W = G.war;
  // 자리비움: a hero away from the controls (its spells still fire by themselves) barely scratches
  // the boss, so the raid is the player's to win: the raiders alone run out of time. At 0.15 an
  // idle 전사 (tough, its swings landing whenever the boss walked up) still won 멧돼지왕 at 7:13.
  if (afk()) dmg *= 0.05;
  W.rawAll = (W.rawAll || 0) + dmg;
  if (onBoss) W.rawBoss = (W.rawBoss || 0) + dmg;
  const rate = heroRate(W, G.t, dmg, 3);
  const target = raidHeroRate(W) * (1 + 0.03 * Math.max(0, G.player.lvl - W.startLvl)) * (W.role === 'dps' ? W.heroDmgK : 1) * raidEff(W);
  if (rate > target) return dmg * target / rate;
  // Below it (a caster's spells, which keep to their own reach, reached about 40% of a 도적's capped
  // blows at the boss and its raids ran out of time): lifted toward it, at most 1.6 times.
  return afk() ? dmg : dmg * Math.min(1.6, Math.sqrt(target / Math.max(rate, 1)));
}
/**
 * 직업 효율 (엔드게임 2차, 2026-11-28): the cap above is the hero's 전투력 against the raid's, and its own blows were 24 to 81
 * times it — 96~99% thrown away, so a class's knack, its gear past 전투력 and how it was played never showed in a raid.
 * Now the cap is lifted or lowered by what the hero has dealt the boss so far in its own measure (W.Uh: its level and gear)
 * a second of the boss fight (W.capInt: the seconds it stood alive with the boss up), against its role's middle (ref: the
 * classes' middle on 신 용궁 탑 with the gear of its ground, raidbot — 공격수 25~314, the middle about 85), on a gentle log:
 * half of it → about 0.86, twice → about 1.14, at most 0.78~1.3 (a 30% stronger class: about +5% of the cap). The boss only:
 * blows on the servants (a 전사's sweep over twenty adds) said little of the raid. It comes in over the first 20 s of the fight;
 * a hero away from the controls (its blows at 0.05) falls to the floor.
 */
const RAID_EFF = { ref: { dps: 85, tank: 300, healer: 30, support: 60 }, k: 0.25, lo: 0.75, hi: 1.35, warm: 20 };
function raidEff(W) {
  const tt = W.capInt || 0;
  if (tt < 3 || !(W.rawBoss > 0)) return W.capEff || 1;
  const rh = W.rawBoss / tt / (W.Uh || 1);
  const e = clamp(1 + RAID_EFF.k * Math.log(rh / (RAID_EFF.ref[W.role] || RAID_EFF.ref.dps)), RAID_EFF.lo, RAID_EFF.hi);
  return (W.capEff = 1 + (e - 1) * Math.min(1, tt / RAID_EFF.warm));
}
function raidCredit(e, dmg, killed) {
  const W = A.G().war, h = W.hero;
  if (W.jaeng) {
    e.lastTeam = 0;
    e.lastHero = true;
    if (e.kind === 'boss') bossShare(W, h, 0, dmg);
  }
  credit(h, 'dmg', dmg);
  if (e.kind === 'boss') credit(h, 'boss', dmg);
  if (killed) credit(h, e.kind === 'boss' ? 'obj' : 'kills', e.kind === 'boss' ? 30 : 1);
}

/** A raider down: the boss gloats now and then; the raid leader calls a tank's fall. */
function raidDown(W, f, by) {
  const G = A.G();
  W.stat.deaths++;
  if (G.aggro === f) G.aggro = raidAggro();
  if (W.boss && Math.random() < 0.35) A.bossSay(f.role === 'healer' && !G.saidHealer && G.stage.lines && G.stage.lines.killHealer ? (G.saidHealer = 'killHealer') : 'kill');
  if (f.role === 'tank' && W.boss) call(W, 'tankdown', 10, '@raid.tankDown');
  if (f.role === 'tank' && W.raid) rageDelay(G);
}
/** A tank down while the boss rages: its next blast (or the one gathering, once) two seconds later. */
function rageDelay(G) {
  if (!G.enraged) return;
  if (G.blast && !G.blast.delayed) { G.blast.delayed = true; G.blast.at += RAID_RAGE.tankDelay; G.blast.warn = (G.blast.warn || 1.6) + RAID_RAGE.tankDelay; }
  else if (!G.blast) G.blastT = Math.max(G.blastT || 0, RAID_RAGE.tankDelay + 1);
}

// ------------------------------------------------ 무력화 (그로기) 게이지 (엔드게임 3차, 2026-11-28)
// A raid's boss shook a hold off in 1.2 s and could not be held for four more (twenty-five can hold a boss for ever): a
// hero's 기절·마비·빙결 and its knocks (a boss that cannot be shoved is held) cut a blast now and then and were worth little
// else. Now every hold that lands on the boss — held or shaken off — wears down its 무력화 gauge under the boss's bar: the
// hero's by `hero` + `perSec` a second of the hold (at most once in `gap` s), a raider's cut of a blast by `ai`, the hero's
// blows on the boss a little (`dmgK` of the share of its life). Emptied, the boss is 무력화 for `sec` s: it stands, its blast
// gathering is broken, its next pattern and blast wait, it takes ×`take`; then the gauge is full again and `grow` times as
// long. Left alone `idle` s the gauge creeps back (`regen` of it a second). 광폭화 의식: `ritual` s before its rage the boss
// gathers it (banner, the gauge's own line) and the gauge wears ×`ritualK`; emptied then, the rage comes `delay` s later.
const RAID_GRO = { max: 100, grow: 2, sec: 6, take: 1.5, hero: 3, perSec: 5, gap: 1.0, ai: 10, task: 25, dmgK: 0.5, idle: 8, regen: 2, ritual: 15, ritualK: 1.6, delay: 30 };
/** The boss's gauge (on the boss itself: a floor's guardian of 신 용궁 탑 has its own). */
function groOf(e) {
  return e.rg || (e.rg = { v: RAID_GRO.max, max: RAID_GRO.max, until: 0, n: 0, hero: 0, last: -99, heroT: -99 });
}
const groK = W => (W.affix && W.affix.groK) || 1;
/** A hold on the raid's boss (game.js, as its stun rises: the hero's; war.js: a raider's). */
function groggyHold(e, add, who = 'hero') {
  const G = A.G(), W = G.war;
  if (!W || !W.raid || !e || e.kind !== 'boss' || e.dying || !(e.hp > 0)) return;
  const g = groOf(e);
  if (g.until > G.t) return;
  if (who === 'hero') {
    if (G.t - g.heroT < RAID_GRO.gap || afk()) return;
    g.heroT = G.t;
    W.stat.heroHolds = (W.stat.heroHolds || 0) + 1;
    groChip(W, e, RAID_GRO.hero + RAID_GRO.perSec * Math.min(1.5, add), true);
  } else groChip(W, e, who === 'task' ? RAID_GRO.task : RAID_GRO.ai, false);
}
function groChip(W, e, n, hero) {
  const G = A.G(), g = groOf(e);
  if (g.until > G.t) return;
  n *= groK(W) * (W.ritual && W.ritual.on ? RAID_GRO.ritualK : 1);
  g.v -= n;
  g.last = G.t;
  if (hero) g.heroPart = (g.heroPart || 0) + n;
  else g.aiPart = (g.aiPart || 0) + n;
  if (g.v <= 0) groggyBreak(W, e);
}
function groggyBreak(W, e) {
  const G = A.G(), g = groOf(e), p = G.player;
  const heroK = (g.heroPart || 0) / Math.max(1, (g.heroPart || 0) + (g.aiPart || 0));
  g.until = G.t + RAID_GRO.sec;
  g.n++;
  if (heroK >= 0.5) g.hero++;
  g.heroPart = g.aiPart = 0;
  W.stat.groggy = (W.stat.groggy || 0) + 1;
  if (heroK >= 0.5) { W.stat.heroGroggy = (W.stat.heroGroggy || 0) + 1; credit(W.hero, 'obj', 20); }
  e.stun = Math.max(e.stun || 0, RAID_GRO.sec);
  e.stPrev = e.stun;
  // Its blast and its next blows wait out the 무력화.
  if (G.blast) { G.blast = null; W.stat.cuts++; }
  G.blastT = Math.max(G.blastT || 0, RAID_GRO.sec + 3);
  G.raidT = Math.max(G.raidT || 0, RAID_GRO.sec);
  G.volleyT = Math.max(G.volleyT || 0, RAID_GRO.sec);
  const take = Math.round((((W.affix && W.affix.groTake) || RAID_GRO.take) - 1) * 100);
  let ritual = '';
  if (W.ritual && W.ritual.on) {
    W.ritual.on = false;
    W.ritual.broken = (W.ritual.broken || 0) + 1;
    W.rageDelay = (W.rageDelay || 0) + RAID_GRO.delay;
    W.stat.ritualBreaks = (W.stat.ritualBreaks || 0) + 1;
    ritual = `, 광폭화 의식을 끊었다! 광폭화 ${RAID_GRO.delay}초 늦춤`;
    call(W, 'ritualCut', 0, ['의식 끊었어요!! 광폭 늦췄다!', '나이스 무력화! 광폭 밀렸어요!']);
  }
  A.banner(`${W.teams[1].name} 무력화! ${RAID_GRO.sec}초 동안 받는 피해 +${take}%${ritual}`);
  A.floatText(e.x, e.y - 90, '무력화!', '#ffd84a', true);
  A.say(`${W.teams[1].name}${particle(W.teams[1].name, '이')} 무력화되었습니다 (${heroK >= 0.5 ? '내 제어 기술' : '공격대의 제어'}). ${RAID_GRO.sec}초 동안 받는 피해 +${take}%${ritual}`, 'sys');
  if (heroK >= 0.5) A.floatText(p.x, p.y - 80, '무력화 성공!', '#ffd84a', true);
  if (Math.random() < 0.5 || ritual) call(W, 'groggy', 6, '@raid.groggy');
  G.shake = Math.max(G.shake || 0, 0.4);
  A.audio().play('boss');
}
/** Once a frame (updateRaid): the gauge's end and regrowth, the 광폭화 의식, the hero's blows. */
function groTick(W, dt) {
  const G = A.G(), e = W.boss;
  if (!e || e.dying) return;
  const g = groOf(e);
  if (g.until && G.t >= g.until && g.v <= 0) {
    g.max = Math.round(g.max * RAID_GRO.grow);
    g.v = g.max;
    g.last = G.t;
    A.say(`${W.teams[1].name}${particle(W.teams[1].name, '이')} 정신을 차렸습니다. 다음 무력화는 게이지 ${g.max}`, 'sys');
  }
  if (g.until > G.t) return;
  if (G.t - g.last > RAID_GRO.idle && g.v < g.max) g.v = Math.min(g.max, g.v + g.max * RAID_GRO.regen / 100 * dt);
  // 광폭화 의식: the last seconds before its rage.
  const rageAt = A.RAID_LIMIT - 60 + (W.rageDelay || 0) - heroThreat() * HERO_THREAT_RAGE;
  const R = W.ritual || (W.ritual = { on: false, n: 0 });
  if (!G.enraged && !R.on && G.t >= rageAt - RAID_GRO.ritual && G.t < rageAt && R.n < 1 + Math.min(1, R.broken || 0)) {
    R.on = true;
    R.n++;
    R.until = rageAt;
    A.banner(`${W.teams[1].name} 광폭화 의식: 무력화로 끊기`);
    A.say(`${W.teams[1].name}${particle(W.teams[1].name, '이')} 광폭화 의식을 시작합니다. ${RAID_GRO.ritual}초 안에 무력화 막대를 비우면 광폭화가 ${RAID_GRO.delay}초 늦춰집니다 (막대가 ${RAID_GRO.ritualK}배 빨리 깎임)`, 'warn');
    call(W, 'ritual', 0, ['광폭 의식이에요! 기절, 마비 다 넣어요!', '의식 끊어야 돼요!! 제어기 아끼지 마요!']);
  }
  if (R.on && G.t >= R.until) R.on = false;
}
/** The blow taken by the boss in its 무력화 (raidGuarded). */
function groTake(W, e) {
  const G = A.G();
  return e && e.rg && e.rg.until > G.t ? (W.affix && W.affix.groTake) || RAID_GRO.take : 1;
}
/** The gauge for the boss's bar (game.js syncUlt): { k, text, state } or null. */
function groHud() {
  const G = A.G(), W = G && G.war;
  if (!W || !W.raid || !W.boss || W.boss.dying) return null;
  const g = groOf(W.boss);
  if (g.until > G.t) return { k: (g.until - G.t) / RAID_GRO.sec, text: `무력화! ${Math.ceil(g.until - G.t)}초, 받는 피해 +${Math.round((groTake(W, W.boss) - 1) * 100)}%`, state: 'down' };
  const R = W.ritual;
  if (R && R.on) return { k: g.v / g.max, text: `광폭화 의식 ${Math.ceil(R.until - G.t)}초! 무력화로 끊어라 (${Math.round(g.v / g.max * 100)}%)`, state: 'ritual' };
  return { k: g.v / g.max, text: `무력화 ${Math.round(g.v / g.max * 100)}%${g.n ? `, ${g.n}번 (내가 ${g.hero})` : ''}`, state: 'up' };
}

// ------------------------------------------------ 레이드 주간 변주 (엔드게임 3차; league.js RAID_AFFIXES)
/** 결속: who stands with three of the raid within two tiles (×dmg, ×taken) and who stands alone (×alone), every half second. */
function bondTick(W) {
  const G = A.G(), B = W.affix && W.affix.bond;
  if (!B || G.t < (W.bondT || 0)) return;
  W.bondT = G.t + 0.5;
  const list = W.alive[0], p = G.player, pos = m => (m.hero ? [p.tx, p.ty] : [m.tx, m.ty]);
  const m2 = W.bondOf || (W.bondOf = new Map());
  m2.clear();
  for (const a of list) {
    const [ax, ay] = pos(a);
    let n = 0;
    for (const b of list) { if (b === a) continue; const [bx, by] = pos(b); if (Math.abs(bx - ax) <= B.r && Math.abs(by - ay) <= B.r) n++; }
    m2.set(a, n >= B.n ? 'bond' : n === 0 ? 'alone' : '');
  }
}
const bondState = (W, m) => (W.bondOf && W.bondOf.get(m)) || '';
function bondDmg(W, m) { return W.affix && W.affix.bond && bondState(W, m) === 'bond' ? W.affix.bond.dmg : 1; }
function bondTaken(W, m) {
  const B = W.affix && W.affix.bond, s = B && bondState(W, m);
  return s === 'bond' ? B.taken : s === 'alone' ? B.alone : 1;
}
/** 원소: every few seconds pools under some of the raid (a second's outline, then they burn while they last). */
const POOL_EL = [['불', '255,110,40'], ['독', '120,220,60'], ['냉기', '110,200,255'], ['번개', '230,200,255']];
function poolTick(W, dt) {
  const G = A.G(), P = W.affix && W.affix.pool, boss = W.boss;
  if (!P) return;
  W.pools = (W.pools || []).filter(q => G.t < q.until);
  if (boss && !boss.dying && !(boss.rg && boss.rg.until > G.t) && G.t >= (W.poolAt || (W.poolAt = G.t + 6))) {
    W.poolAt = G.t + P.every;
    const raiders = shuffled(W.alive[0]);
    const el = pick(POOL_EL);
    // (the hero among those it falls under now and then, as any raider)
    for (const m of raiders.slice(0, P.n)) {
      const cx = m.hero ? G.player.tx : m.tx, cy = m.hero ? G.player.ty : m.ty, tiles = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (open(W, cx + dx, cy + dy)) tiles.push([cx + dx, cy + dy]);
      W.pools.push({ tiles, set: new Set(tiles.map(([x, y]) => dk(x, y))), made: G.t, live: G.t + 1, until: G.t + 1 + P.life, el });
    }
    W.stat.pools = (W.stat.pools || 0) + P.n;
  }
  if (G.t < (W.poolHitT || 0)) return;
  W.poolHitT = G.t + 0.5;
  const p = G.player;
  for (const q of W.pools) {
    if (G.t < q.live) continue;
    for (const m of W.alive[0]) {
      const k = m.hero ? dk(p.tx, p.ty) : dk(m.tx, m.ty);
      if (!q.set.has(k)) continue;
      if (m.hero) { if (!G.dead) { A.hurtPlayer(p.maxHp * P.k * 0.5 * 0.8, boss || null, true); W.stat.poolHero = (W.stat.poolHero || 0) + 1; } }
      else { hit(W, boss || { name: W.teams[1].name }, m, m.maxHp * P.k * 0.5); W.stat.poolHits = (W.stat.poolHits || 0) + 1; }
    }
  }
}
function drawPools(G, W, ctx) {
  if (!W.pools || !W.pools.length) return;
  ctx.save();
  for (const q of W.pools) {
    const [, rgb] = q.el, warm = G.t < q.live, fade = Math.min(1, (q.until - G.t) / 0.6);
    const pulse = A.settings().calmFx ? 0.5 : 0.5 + 0.5 * Math.sin((G.t - q.made) * 7);
    // (the drawn tiles are the tiles that burn: an outline its first second, filled while it burns)
    for (const [x, y] of q.tiles) {
      if (warm) { ctx.strokeStyle = `rgba(${rgb},0.85)`; ctx.lineWidth = 2; ctx.strokeRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4); }
      else { ctx.fillStyle = `rgba(${rgb},${((0.3 + 0.14 * pulse) * fade).toFixed(3)})`; ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2); }
    }
  }
  ctx.restore();
}
function drawBond(G, W, ctx) {
  const B = W.affix && W.affix.bond;
  if (!B || G.dead) return;
  const p = G.player, s = bondState(W, W.hero);
  // (the square the count is taken over: two tiles each way of the hero's tile)
  ctx.save();
  ctx.strokeStyle = s === 'bond' ? 'rgba(124,240,138,0.8)' : s === 'alone' ? 'rgba(255,106,74,0.7)' : 'rgba(255,240,200,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect((p.tx - B.r) * TILE, (p.ty - B.r) * TILE, (2 * B.r + 1) * TILE, (2 * B.r + 1) * TILE);
  ctx.restore();
}

const heroCallW = W => heroCallP(W, '탱');
/** The raid leader's word in the party chat, each kind not too often. */
function call(W, kind, every, lines, ctx) {
  const G = A.G();
  if (G.t - (W.calls[kind] || -99) < every) return false;
  W.calls[kind] = G.t;
  const who = W.leaderBody && !W.leaderBody.dead ? W.leaderBody : W.bodies.find(b => b.leader && !b.dead) || W.leaderBody;
  const text = wline(who, lines, ctx);
  if (!text) return true;
  // (사람 명부: the call comes a moment after the sign, as a person sees it and types — it came the same instant before)
  A.later(rnd(0.35, 1.1), () => {
    if (W.over || A.G().war !== W) return;
    speak(W, who, text, { live: true, say: true, tag: '[공대장] ', last: true });
  });
  return true;
}

/** Orders to the parties: before the boss, the servants together; then the boss, a party on the
 * servants when many come (the one nearest them). */
function raidOrders(W, loud = false) {
  const G = A.G(), sqs = W.teams[0].squads, boss = W.boss;
  const adds = W.alive[1].filter(e => e.kind !== 'boss');
  const set = (sq, x, y, kind, obj = null) => {
    const [sx, sy] = snap(W, x, y);
    const at = boss || { tx: W.lair[0], ty: W.lair[1] };
    sq.order = { x: sx, y: sy, kind, obj, face: [Math.sign(at.tx - sx), Math.sign(at.ty - sy)] };
  };
  // The servants' heart: the five of them nearest the camp's side of the raid.
  const heart = () => {
    const near = adds.slice().sort((a, b) => (Math.abs(a.tx - W.camp[0]) + Math.abs(a.ty - W.camp[1])) - (Math.abs(b.tx - W.camp[0]) + Math.abs(b.ty - W.camp[1]))).slice(0, 5);
    return [near.reduce((a, e) => a + e.tx, 0) / near.length, near.reduce((a, e) => a + e.ty, 0) / near.length];
  };
  if (!boss) {
    const [x, y] = adds.length ? heart() : [(W.camp[0] + W.lair[0]) / 2, (W.camp[1] + W.lair[1]) / 2 + 3];
    sqs.forEach((sq, i) => set(sq, x + (i % 3 - 1) * 2, y + (i > 2 ? 1 : -1), adds.length ? 'adds' : 'hold'));
    if (loud || adds.length > 6) call(W, 'open', 60, ['쫄 먼저 정리해요! 보스 곧 나옵니다', '보스 나오기 전에 잡몹 정리!']);
    return;
  }
  const many = adds.length >= 6, lots = adds.length >= 14;
  sqs.forEach((sq, i) => {
    if ((i === sqs.length - 1 && many) || (i === sqs.length - 2 && lots)) {
      const [x, y] = heart();
      set(sq, x, y, 'adds');
      call(W, 'adds' + i, 20, [`쫄 몰려와요! ${i + 1}파티 쫄 정리!`, `${i + 1}파티는 쫄 잡아 주세요!`]);
    } else set(sq, boss.tx, boss.ty, 'assault', boss);
  });
}

/** The raid's moments: the boss's coming, a blast to cut, the phases, the last of its life. */
function raidCalls(W, dt) {
  const G = A.G(), boss = W.boss;
  if (!boss) return;
  if (!W.calls.boss) { W.calls.boss = G.t; call(W, 'b0', 0, '@raid.pull', { boss: boss.name || W.teams[1].name }); }
  const k = hpk(boss);
  for (const [at, line] of [[0.5, '반피! 이대로만 가요!'], [0.2, '20%! 조금만 더!'], [0.08, '보스 피 얼마 없어요!!! 다 쏟아요!']])
    if (k < at && !W.calls['hp' + at]) { W.calls['hp' + at] = G.t; call(W, 'hp', 0, [line]); }
  if (G.phase && W.calls.phase !== G.phase) { W.calls.phase = G.phase; call(W, 'ph', 0, [`${G.phase + 1}단계! 쫄 나옵니다, 치유사 정신 차려요!`]); }
  if (G.enraged && !W.calls.rage) { W.calls.rage = G.t; call(W, 'rg', 0, '@raid.enrage'); }
  if (G.marks.length) call(W, 'floor', 14, '@raid.floor');
  // A blast gathering: someone with a hold (주술사·마도사의 마비, a 책사) may cut it — not always.
  if (G.blast && !W.blastPlan) {
    call(W, 'blast', 0, ['광역기 온다!! 마비 있는 분 끊어요!', '광역기 모은다! 마비! 마비!']);
    const cutters = W.alive[0].filter(m => !m.hero && (m.role === 'support' || m.cls.id === 'mage' || m.cls.id === 'magus') && d2(m, boss) < 7);
    W.blastPlan = { at: G.t + rnd(0.6, 1.4), by: cutters.length && !G.enraged && Math.random() < RAID.cut ? pick(cutters) : null };
  }
  if (!G.blast) W.blastPlan = null;
  else if (W.blastPlan.by && G.t >= W.blastPlan.at) {
    const c = W.blastPlan.by;
    W.blastPlan.by = null;
    if (alive(c) && d2(c, boss) < 8) {
      G.blast = null;
      boss.stun = Math.max(boss.stun || 0, 1.2);
      boss.aiHold = true;
      groggyHold(boss, 1.2, 'ai');
      castFx(W, c, SK.m_para ? 'm_para' : null, boss, [boss]);
      shout(W, c, '마비');
      credit(c, 'obj', 8);
      W.stat.cuts++;
      A.say(`${c.name}: 마비! 광역기 끊었어요!`, 'party');
      A.banner(`${c.name} 마비: 광역기 끊음`);
    }
  }
}

// ------------------------------------------------ 레이드 역할 임무 (data.js RAID_TASKS)
// In each of the boss's three phases the hero has one task of its role, at the top of the screen
// with its seconds and a mark on what it is about (방패: the boss turned on a healer — come and
// taunt it; a 광전사 at the back — hold it; 치유사: the marked raider — mend it, the cursed — cleanse
// them; 공격수: the totems — break them, the shield — break it; 책사: the big blast — stand by four
// and guard them). From the second phase the boss's 「모여라」 and 「흩어져」 marks come between them
// for all. The raid's AI helps (it walks to a soak, steps off the bomb, chips at a totem) but the
// hero's own part decides them: an idle hero fails them all and its raid runs out of time.

/** A free tile about (x, y), r0..r1 away, off the red floor. */
function spotAbout(W, x, y, r0, r1) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, r = rnd(r0, r1);
    const tx = Math.round(x + Math.cos(a) * r), ty = Math.round(y + Math.sin(a) * r * 0.8);
    if (open(W, tx, ty) && A.free(tx, ty) && !W.danger.has(dk(tx, ty))) return [tx, ty];
  }
  return null;
}
/** The boss's blow on the whole raid (a failed task): k of each one's life (the hero's a little less). */
function raidPulse(W, k, only = null) {
  const G = A.G(), boss = W.boss || { name: W.teams[1].name };
  let shown = 0;
  for (const m of only || W.alive[0]) {
    if (m.hero) { if (!G.dead) A.hurtPlayer(G.player.maxHp * k * 0.8, W.boss, true); continue; }
    if (m.dead) continue;
    hit(W, boss, m, m.maxHp * k);
    if (shown < 6 && onScreen(m) && fxOk()) { shown++; A.addFx(A.G().stage.fx, m.x, m.y - 20, { scale: 0.5 }); }
  }
  G.shake = Math.max(G.shake || 0, 0.3);
}
function raidTasks(W, dt) {
  const G = A.G(), boss = W.boss;
  const T = W.tasks || (W.tasks = { ok: 0, fail: 0, n: 0, log: [], next: 0, cur: null, alt: 0, phaseSeen: -1 });
  if (!boss || boss.dying || W.over) { if (T.cur) taskClear(W, T); return; }
  const role = RAID_TASKS[W.role] ? W.role : 'dps';
  if (G.phase !== T.phaseSeen) {
    T.phaseSeen = G.phase;
    T.alt = 0;
    const kind = RAID_TASKS[role][Math.min(2, G.phase || 0)];
    A.say(`[${(G.phase || 0) + 1}단계] ${ROLES[role].name}의 임무: ${RAID_TASK_DEF[kind].name}. ${RAID_TASK_DEF[kind].how}${G.phase ? '. 보스의 「모여라」「흩어져」도 함께 옵니다' : ''}`, 'sys');
    if (!T.cur) T.next = G.t + (T.n ? 2.5 : 4);
  }
  if (T.cur) return taskTick(W, T, dt);
  if (G.t < T.next) return;
  if (A.mechBusy && A.mechBusy()) { T.next = G.t + 2; return; } // (레이드 기믹: no role task begun over the boss's mechanic)
  if (G.dead) { T.next = G.t + 1; return; }
  let kind = RAID_TASKS[role][Math.min(2, G.phase || 0)];
  if (G.phase >= 1 && T.alt % 2 === 1) kind = (T.alt >> 1) % 2 ? 'spread' : 'soak';
  T.alt++;
  taskStart(W, T, kind);
}
function taskStart(W, T, kind) {
  const G = A.G(), boss = W.boss, def = RAID_TASK_DEF[kind], h = W.hero, p = G.player;
  const c = { kind, def, t0: G.t, until: G.t + def.sec, prog: 0, need: 1, list: [], tick: 0 };
  const raiders = W.alive[0].filter(m => !m.hero && !m.dead);
  if (kind === 'hold') {
    const heal = raiders.filter(m => m.role === 'healer').sort((a, b) => d2(b, boss) - d2(a, boss))[0] || raiders[0];
    if (!heal) return;
    c.on = heal;
    G.aggro = heal;
    W.taunted = { by: heal, until: c.until };
    boss.bubble = { text: `${heal.name}!`, t: G.t };
  } else if (kind === 'berserk') {
    const hs = raiders.filter(m => m.role === 'healer');
    const cx = hs.length ? hs.reduce((a, m) => a + m.tx, 0) / hs.length : W.camp[0], cy = hs.length ? hs.reduce((a, m) => a + m.ty, 0) / hs.length : W.camp[1];
    const at = spotAbout(W, cx, cy, 2, 4) || raidSpot(3, 6);
    const e = at && A.addEnemy(A.pickMonster(true), 'champ', { name: '광전사', scale: 1.3 }, 0, at);
    if (!e) return;
    e.hp = e.maxHp = W.U * 30;
    e.dmg *= 1.6;
    e.berserk = true;
    c.on = e;
  } else if (kind === 'focus') {
    // (One the hero must go to: the farthest of the raid within ten tiles, not a tank.)
    const far = raiders.filter(x => x.role !== 'tank' && d2(x, h) <= 10).sort((a, b) => d2(b, h) - d2(a, h));
    const m = far[0] || pick(raiders);
    if (!m) return;
    m.hp = Math.min(m.hp, m.maxHp * 0.35);
    m.mark = c;
    c.on = m;
  } else if (kind === 'cleanse') {
    const pool = shuffle(raiders.filter(x => x.role !== 'tank')).slice(0, 2);
    if (!pool.length) return;
    for (const m of pool) { m.curseMark = c; c.list.push(m); }
    c.need = pool.length;
    c.stand = new Map();
  } else if (kind === 'totem') {
    // (A totem stands and strikes nobody; the raiders chip at it, the hero breaks it.)
    for (let i = 0; i < 3; i++) {
      const at = raidSpot(2, 4);
      const e = at && A.addEnemy(A.pickMonster(true), 'champ', { name: '토템', scale: 1.1 }, 0, at);
      if (!e) continue;
      e.hp = e.maxHp = raidHeroRate(W) * 1.3;
      e.stun = 1e9;
      e.dmg = 0;
      e.totem = true;
      c.list.push(e);
    }
    if (!c.list.length) return;
    c.need = c.list.length;
  } else if (kind === 'shield') {
    c.hp = c.max = raidHeroRate(W) * 5.5;
    W.shield = c;
    boss.bubble = { text: '보호막!', t: G.t };
  } else if (kind === 'guard') {
    boss.bubble = { text: '모두 쓸어 주마!', t: G.t };
    c.need = 4;
  } else if (kind === 'soak') {
    const at = spotAbout(W, boss.tx, boss.ty, 4, 6) || spotAbout(W, p.tx, p.ty, 2, 4);
    if (!at) return;
    c.at = at;
    c.need = 4;
    // Five of the raid go to it (three must make it; the hero is the fourth).
    const go = raiders.filter(m => m.role !== 'tank').sort((a, b) => hypot(a.tx - at[0], a.ty - at[1]) - hypot(b.tx - at[0], b.ty - at[1])).slice(0, 5);
    for (const m of go) m.taskGo = { at: snap(W, at[0] + pick([-1, 0, 1]), at[1] + pick([-1, 0, 1])), until: c.until };
  } else if (kind === 'spread') {
    c.need = 1;
  }
  T.cur = c;
  T.n++;
  // (The box at the top is its announcement: a banner there covered it for its first seconds.)
  A.floatText(G.player.x, G.player.y - 96, `임무: ${def.name}`, def.all ? '#ffe08a' : '#ffd040', true);
  A.say(`[임무] ${def.name}: ${def.how} (${def.sec}초)`, 'sys');
  if (W.diag) W.diag.tasks = (W.diag.tasks || 0) + 1;
}
function taskTick(W, T, dt) {
  const G = A.G(), c = T.cur, boss = W.boss, h = W.hero, p = G.player, up = !G.dead;
  const left = c.until - G.t;
  const k = c.kind;
  if (k === 'hold') {
    // (It walks off after the healer: kept close for two seconds and a half, the taunt holds it.)
    if (up && d2(h, boss) <= 3.2) c.prog += dt;
    if (c.prog >= 2.5) {
      G.aggro = p;
      W.taunted = { by: h, until: G.t + 6 };
      W.heroTauntT = G.t;
      A.floatText(p.x, p.y - 80, '도발!', '#ffd27a', true);
      tauntFx(h);
      return taskEnd(W, T, true);
    }
    if (left <= 0) {
      const m = c.on;
      if (alive(m)) hit(W, boss, m, m.maxHp * 0.6);
      raidPulse(W, 0.08, W.alive[0].filter(x => !x.hero && x.role === 'healer'));
      W.taunted = null;
      return taskEnd(W, T, false);
    }
  } else if (k === 'berserk') {
    const e = c.on;
    if (!(e.hp > 0)) return taskEnd(W, T, true);
    if (up && hypot(e.tx - p.tx, e.ty - p.ty) <= 2.2) {
      c.prog += dt;
      if (c.prog >= 2) {
        e.stun = Math.max(e.stun, 3);
        e.dmg *= 0.4;
        A.floatText(p.x, p.y - 80, '도발!', '#ffd27a', true);
        tauntFx(h);
        return taskEnd(W, T, true);
      }
    }
    if (left <= 0) {
      raidPulse(W, 0.3, W.alive[0].filter(x => !x.hero && x.role === 'healer' && hypot(x.tx - e.tx, x.ty - e.ty) <= 4));
      return taskEnd(W, T, false);
    }
  } else if (k === 'focus') {
    const m = c.on;
    if (!alive(m)) return taskEnd(W, T, false);
    m.hp -= m.maxHp * 0.03 * dt;
    if (up && d2(h, m) <= 4) {
      c.tick -= dt;
      if (c.tick <= 0) {
        c.tick = 0.5;
        healBody(W, h, m, m.maxHp * 0.045 * W.roleK);
        const fx = SK.c_heal && (SK.c_heal.fxs ? SK.c_heal.fxs[Math.min(7, Math.floor(p.lvl / 5))] : SK.c_heal.fx);
        if (fx && healFxOk()) A.addFx(fx, 0, -26, { scale: 0.9, self: true, on: m });
      }
    }
    c.prog = hpk(m);
    if (hpk(m) >= 0.8) { m.mark = null; return taskEnd(W, T, true); }
    if (m.hp <= 0 || left <= 0) { m.mark = null; m.hp = Math.max(1, m.hp); kill(W, m, boss); return taskEnd(W, T, false); }
  } else if (k === 'cleanse') {
    let done = 0;
    for (const m of c.list) {
      if (!m.curseMark) { done++; continue; }
      if (!alive(m)) { m.curseMark = null; continue; }
      m.hp = Math.max(1, m.hp - m.maxHp * 0.02 * dt);
      if (up && d2(h, m) <= 2.2) {
        const n = (c.stand.get(m) || 0) + dt;
        c.stand.set(m, n);
        if (n >= 1) {
          m.curseMark = null;
          done++;
          if (SK.c_heal && healFxOk()) A.addFx(A.FX.shield, 0, -26, { scale: 0.8, self: true, on: m });
          A.floatText(m.x, m.y - 70, '정화', '#c8f0ff', true);
        }
      }
    }
    c.prog = done;
    if (done >= c.need) return taskEnd(W, T, true);
    if (left <= 0) {
      for (const m of c.list) if (m.curseMark && alive(m)) {
        m.curseMark = null;
        raidPulse(W, 0.25, W.alive[0].filter(x => !x.hero && d2(x, m) <= 2));
      }
      return taskEnd(W, T, false);
    }
  } else if (k === 'totem') {
    const live = c.list.filter(e => e.hp > 0);
    c.prog = c.need - live.length;
    if (!live.length) return taskEnd(W, T, true);
    if (left <= 0) {
      for (const e of live) A.strike(e, e.hp * 2 + 1, false);
      boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.04);
      raidPulse(W, 0.15);
      return taskEnd(W, T, false);
    }
  } else if (k === 'shield') {
    c.prog = 1 - c.hp / c.max;
    if (c.hp <= 0) {
      W.shield = null;
      W.exposed = G.t + 6;
      boss.stun = Math.max(boss.stun || 0, 2);
      boss.aiHold = true;
      groggyHold(boss, 2, 'task');
      A.banner('보호막 파괴: 6초간 피해 +30%');
      return taskEnd(W, T, true);
    }
    if (left <= 0) { W.shield = null; raidPulse(W, 0.2); return taskEnd(W, T, false); }
  } else if (k === 'guard') {
    const near = up ? W.alive[0].filter(m => !m.hero && d2(m, h) <= 3) : [];
    c.prog = near.length;
    if (left <= 0) {
      const ok = near.length >= c.need;
      if (ok) { for (const m of near) guard(W, m, 4); A.addFx(A.FX.shield, 0, -26, { follow: true, self: true, scale: 1 }); }
      raidPulse(W, ok ? 0.08 : 0.22);
      return taskEnd(W, T, ok);
    }
  } else if (k === 'soak') {
    const [x, y] = c.at, inside = m => hypot(m.tx - x, m.ty - y) <= 1.6;
    const heroIn = up && inside(p);
    const n = W.alive[0].filter(m => !m.hero && inside(m)).length + (heroIn ? 1 : 0);
    c.prog = n;
    c.heroIn = heroIn;
    if (left <= 0) {
      const ok = n >= (up ? c.need : c.need - 1) && (heroIn || !up);
      if (!ok) raidPulse(W, 0.18);
      return taskEnd(W, T, ok);
    }
  } else if (k === 'spread') {
    const close = up ? W.alive[0].filter(m => !m.hero && d2(m, h) <= 2.5) : [];
    c.prog = close.length;
    // The raiders step off the hero's bomb (by their own knack).
    c.tick -= dt;
    if (c.tick <= 0 && up) {
      c.tick = 0.5;
      for (const m of W.alive[0]) {
        if (m.hero || d2(m, h) > 3.5 || (m.taskGo && m.taskGo.until > G.t) || Math.random() > m.dodge) continue;
        const dx = Math.sign(m.tx - p.tx) || pick([-1, 1]), dy = Math.sign(m.ty - p.ty) || pick([-1, 1]);
        m.taskGo = { at: snap(W, m.tx + dx * 3, m.ty + dy * 3), until: Math.min(c.until + 0.5, G.t + 2) };
      }
    }
    if (left <= 0) {
      const ok = close.length <= 1;
      if (!ok) { raidPulse(W, 0.25, close); if (up) A.hurtPlayer(p.maxHp * 0.15, boss, true); }
      return taskEnd(W, T, ok);
    }
  }
}
function taskClear(W, T) {
  const c = T.cur;
  if (!c) return;
  for (const m of c.list) { m.curseMark = null; }
  if (c.on) c.on.mark = null;
  if (W.shield === c) W.shield = null;
  if (c.kind === 'hold' && W.taunted && W.taunted.by === c.on) W.taunted = null;
  T.cur = null;
}
function taskEnd(W, T, ok) {
  const G = A.G(), c = T.cur, p = G.player;
  taskClear(W, T);
  T.next = G.t + rnd(9, 13);
  T.log.push([c.kind, ok ? 1 : 0, Math.round((G.t - c.t0) * 10) / 10, G.phase || 0]);
  if (ok) {
    T.ok++;
    // (Its own share, past the cap on the hero's objectives: the task is the player's.)
    W.hero.stats.obj += c.def.obj * (afk() ? AFK_K : 1);
    A.banner(`임무 성공: ${c.def.name}`);
    A.floatText(p.x, p.y - 96, '임무 성공!', '#ffd040', true);
    const h = heroCallW(W);
    if (T.ok >= 2 && Math.random() < 0.45) call(W, 'taskOk', 12, [`${h}님 나이스`, `${h}님 굿굿`, `역시 ${h}님`, `${h}님 잘하시네`]);
    else if (Math.random() < 0.5) call(W, 'taskOk', 12, '@raid.taskOk');
  } else {
    T.fail++;
    A.banner(`임무 실패: ${c.def.name}`);
    // (사람 명부: a second miss is the hero's, and the 공대장 says so by its name)
    const h = heroCallW(W);
    if (T.fail >= 2 && Math.random() < 0.6) call(W, 'taskFail', 12, [`${h}님 ${c.def.name} 부탁해요 ㅠ`, `${h}님 임무 표시 보세요!`, `${h}님 다음엔 꼭요`, `${h}님 ${c.def.name} 한 번만요`]);
    else if (Math.random() < 0.6) call(W, 'taskFail', 12, '@raid.taskFail');
  }
  A.say(`[임무] ${c.def.name} ${ok ? '성공' : '실패'} (성공 ${T.ok}/${T.ok + T.fail})`, ok ? 'sys' : 'warn');
}
/** The task's world marks under the bodies (drawRaidGround): its target ringed, the soak, the bomb. */
function drawTaskMarks(G, W, ctx) {
  const c = W.tasks && W.tasks.cur;
  if (!c) return;
  const pulse = 0.55 + 0.35 * Math.sin(G.t * 8);
  const ring = (b, r, col, fill) => {
    const x = (b.x !== undefined ? b.x : b[0] * TILE + TILE / 2), y = (b.y !== undefined ? b.y : b[1] * TILE + TILE / 2);
    ctx.beginPath();
    ctx.ellipse(x, y, r * TILE, r * TILE * 0.62, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = col;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineWidth = 3;
  ctx.globalAlpha = pulse;
  const k = c.kind;
  if (k === 'hold' && W.boss) ring(W.boss, 3.2, '#ffd040', 'rgba(255,208,64,0.10)');
  else if (k === 'berserk' && c.on.hp > 0) ring(c.on, 2.2, '#ff8a3a', 'rgba(255,138,58,0.12)');
  else if (k === 'focus' && alive(c.on)) { ring(c.on, 4, '#7cf08a', 'rgba(124,240,138,0.08)'); ring(c.on, 0.6, '#7cf08a'); }
  else if (k === 'cleanse') for (const m of c.list) { if (m.curseMark && alive(m)) { ring(m, 2.2, '#c88aff', 'rgba(200,138,255,0.12)'); ring(m, 0.6, '#c88aff'); } }
  else if (k === 'totem') for (const e of c.list) { if (e.hp > 0) ring(e, 0.9, '#ff4a3a', 'rgba(255,74,58,0.15)'); }
  else if (k === 'shield' && W.boss) { ctx.globalAlpha = 0.35 + 0.4 * (c.hp / c.max); ring(W.boss, 1.8, '#7ad0ff', 'rgba(122,208,255,0.18)'); }
  else if (k === 'guard') ring(G.player, 3, '#9ad8ff', 'rgba(154,216,255,0.08)');
  else if (k === 'soak') ring(c.at, 1.6, '#ffd040', `rgba(255,208,64,${0.18 + 0.12 * pulse})`);
  else if (k === 'spread' && !G.dead) ring(G.player, 2.5, '#ff4a3a', 'rgba(255,60,40,0.12)');
  ctx.restore();
}
/** The task at the top of the screen: role, name, seconds, how, its progress; an arrow to its mark. */
function drawTaskHud(G, W, ctx, cw, ch, u) {
  const T = W.tasks, c = T && T.cur;
  if (!c || G.heraldBig > G.t) return; // (큰 알림이 뜬 동안은 쉰다: 단계 전환 글씨와 겹치지 않게)
  const left = Math.max(0, Math.ceil(c.until - G.t));
  const prog = { hold: `${Math.min(2.5, c.prog).toFixed(1)}/2.5초`, berserk: `${Math.min(2, c.prog).toFixed(1)}/2초`, focus: `${Math.round(c.prog * 100)}%/80%`, cleanse: `${c.prog}/${c.need}`, totem: `${c.prog}/${c.need}`,
    shield: `${Math.round(c.prog * 100)}%`, guard: `${c.prog}/${c.need}명`, soak: `${c.prog}/${c.need}${c.heroIn ? '' : ' (나 밖)'}`, spread: `곁에 ${c.prog}명` }[c.kind];
  // (Under the boss's bar, #bossbar: 44 CSS px from the top and some 42 tall, and under the
  // banners, #banner at 22% of the height.)
  const d = cw / (A.boxOf(A.canvas).width || cw);
  // (레이드 HUD 정리 2026-12-05: under the boss panel as it stands now — its cast bar comes and goes — and the banner line under it)
  const bbB = W.boss && G.bbBottom, cr = bbB ? A.boxOf(A.canvas) : null;
  const w = Math.min(cw - 16 * u, 330 * u), x = cw / 2 - w / 2, y = (bbB ? bbB - cr.top + 24 : W.boss ? Math.max(118, 0.29 * ch / d) : 44) * d, hgt = 30 * u;
  ctx.fillStyle = c.def.all ? 'rgba(60,40,0,0.72)' : 'rgba(20,24,40,0.72)';
  ctx.fillRect(x, y, w, hgt);
  ctx.fillStyle = left <= 2 ? '#ff6a4a' : '#ffd040';
  ctx.fillRect(x, y + hgt - 3 * u, w * Math.max(0, (c.until - G.t) / c.def.sec), 3 * u);
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(11 * u)}px G11`;
  hudText(`${c.def.all ? '공대' : ROLES[W.role] ? ROLES[W.role].name : ''} 임무: ${c.def.name}  ${left}초${prog ? '  ' + prog : ''}`, cw / 2, y + 12 * u, c.def.all ? '#ffe08a' : '#ffd040');
  ctx.font = `${Math.round(9 * u)}px G9`;
  hudText(c.def.how, cw / 2, y + 24 * u, '#fff');
  // Off screen: an arrow at the edge toward the task's mark.
  const tg = c.kind === 'hold' || c.kind === 'shield' ? W.boss : c.kind === 'focus' || c.kind === 'berserk' ? c.on
    : c.kind === 'cleanse' ? c.list.find(m => m.curseMark) : c.kind === 'totem' ? c.list.find(e => e.hp > 0) : c.kind === 'soak' ? { x: c.at[0] * TILE + TILE / 2, y: c.at[1] * TILE + TILE / 2 } : null;
  const p = G.player;
  if (tg && !G.dead) {
    const ox = tg.x - p.x, oy = tg.y - p.y;
    if (Math.abs(ox) > A.VW() / 2 - 20 || Math.abs(oy) > A.VH() / 2 - 20) {
      const ang = Math.atan2(oy, ox), r = Math.min(cw, ch) * 0.34;
      const ax = cw / 2 + Math.cos(ang) * r, ay = ch / 2 + Math.sin(ang) * r * 0.8;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255,208,64,0.95)';
      ctx.beginPath();
      ctx.moveTo(12 * u, 0);
      ctx.lineTo(-7 * u, -8 * u);
      ctx.lineTo(-7 * u, 8 * u);
      ctx.fill();
      ctx.restore();
      hudText('임무', ax, ay - 11 * u, '#ffd040');
    }
  }
}

/** The hero's own stun cut the blast (game.js cutBlast). */
function raidHeroCut() {
  const W = A.G().war;
  credit(W.hero, 'obj', 8);
  W.stat.heroCuts++;
  if (W.jaeng) jaengHeroCut(W);
}

// ------------------------------------------------ 광폭화 광역기 (엔드게임 2차, 2026-11-28)
// After 4:00 the boss's blast came every five seconds, uncut (the raiders no longer cut it enraged) and over everyone:
// 17 raiders fell at once at 4:11 (raidbot, 신 용궁 탑) — a cliff, not pressure. Now enraged it comes every eight seconds
// (every: of its phase's 15/12/10), 2.8 seconds' warning, and four rings of shelter lie on the floor about the boss
// (반지름 2.4칸, the drawn ellipse is what counts): inside, a fifth of the blow; outside, the blow at 0.85. The raiders run to
// the nearest by their own knack (b.dodge); the hero must walk in (or cut it with a stun). A tank's fall puts the next
// blast off two seconds (the boss turns while another tank takes it up), once a blast.
const RAID_RAGE = { every: 0.8, warn: 2.8, r: 2.4, inside: 0.2, outside: 0.85, tankDelay: 2 };
function rageBlast(bl) {
  const G = A.G(), W = G.war, boss = W && W.boss;
  if (!W || !boss) return;
  const spots = [];
  for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    let at = null;
    for (let i = 0; i < 30 && !at; i++) {
      const r = rnd(3.5, 5.5), a = Math.atan2(ay, ax) + rnd(-0.5, 0.5);
      const tx = Math.round(boss.tx + Math.cos(a) * r), ty = Math.round(boss.ty + Math.sin(a) * r * 0.8);
      if (open(W, tx, ty) && !spots.some(q => Math.abs(q[0] - tx) + Math.abs(q[1] - ty) < 4)) at = [tx, ty];
    }
    if (at) spots.push(at);
  }
  if (!spots.length) return;
  bl.safe = spots;
  W.rageBlasts = (W.rageBlasts || 0) + 1;
  const near = m => spots.reduce((b, q) => (hypot(q[0] - m.tx, q[1] - m.ty) < hypot(b[0] - m.tx, b[1] - m.ty) ? q : b), spots[0]);
  for (const m of W.alive[0]) {
    if (m.hero || m.dead || Math.random() > Math.min(0.95, (m.dodge || 0.6) + 0.15)) continue;
    const q = near(m);
    m.taskGo = { at: snap(W, q[0] + pick([-1, 0, 0, 1]), q[1]), until: bl.at + 0.3 };
  }
  A.say(`${W.teams[1].name}${particle(W.teams[1].name, '이')} 힘을 모읍니다! (광폭 광역기) 바닥의 흰 원 안으로!`, 'warn');
  A.banner('광폭 광역기: 흰 원 안으로');
  call(W, 'rageBlast', 12, ['원 안으로!! 다 원으로 모여요!', '광역 온다 원 들어가요!', '흰 원! 흰 원!']);
}
// ------------------------------------------------ 레이드 난이도 상향 (2026-11-29, 사용자 "레이드 난이도 올리고")
// With the top gear the late raids were a race of damage: 22/22 won at 2:25~4:35, the hero never under 46% (단계별 장비 검토 2).
// Now the boss hunts the hero itself (game.js HERO_HUNT: 노림수, 추적 낙인, 그림자 자객) by the raid's rung — none on the
// raids up to 아이라바타, a little on 신 용궁 탑·지하국·선계, the most on 사흉수 → 아수라 → 암흑왕 → 피의 제단 — and rages
// HERO_THREAT_RAGE × that sooner (피의 제단: 3:30, not 4:00). 사냥터 위험도 is not touched.
const HERO_THREAT = { raid_yonggung: 0.25, raid_hell: 0.35, raid_heaven: 0.4, raid_igye: 0.5, raid_sahyung: 0.65, raid_asura: 0.75, raid_amheuk: 0.85, raid_abyss: 1, raid_otake: 1, raid_gumiho: 1, raid_choou: 1, raid_vasuki: 1 };
const HERO_THREAT_RAGE = 30;
function heroThreat() {
  const G = A.G(), W = G && G.war;
  return W && W.raid ? HERO_THREAT[G.stage.id] || 0 : 0;
}
/** The share of the enraged blast on one body: in a ring of shelter (as drawn: its ellipse) a fifth. */
function rageBlastK(x, bl) {
  const W = A.G().war;
  const inside = bl.safe.some(([tx, ty]) => {
    const dx = (x.x - (tx * TILE + TILE / 2)) / (RAID_RAGE.r * TILE), dy = (x.y - (ty * TILE + TILE / 2)) / (RAID_RAGE.r * TILE * 0.62);
    return dx * dx + dy * dy <= 1;
  });
  if (W) { if (inside) W.rageSafe = (W.rageSafe || 0) + 1; else W.rageHit = (W.rageHit || 0) + 1; }
  return inside ? RAID_RAGE.inside : RAID_RAGE.outside;
}
function drawRageRings(G, ctx) {
  const bl = G.blast;
  if (!bl || !bl.safe) return;
  const k = Math.max(0, 1 - (bl.at - G.t) / (bl.warn || 1.6));
  ctx.save();
  ctx.lineWidth = 5;
  for (const [tx, ty] of bl.safe) {
    const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2, R = RAID_RAGE.r * TILE;
    ctx.beginPath();
    ctx.ellipse(x, y, R, R * 0.62, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,250,230,${(0.22 + 0.14 * k).toFixed(3)})`;
    ctx.fill();
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(G.t * 6);
    ctx.strokeStyle = '#fff6d8';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** A spot for a servant: about the boss (the lair before it comes), inside the arena. */
function raidSpot(r0 = 4, r1 = 9) {
  const G = A.G(), W = G.war, c = W.boss ? [W.boss.tx, W.boss.ty] : W.lair;
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, r = rnd(r0, r1);
    const x = Math.round(c[0] + Math.cos(a) * r), y = Math.round(c[1] + Math.sin(a) * r * 0.8);
    if (open(W, x, y) && A.free(x, y)) return [x, y];
  }
  return null;
}
/** The boss's life, in the raid's own measure: a fight of several minutes for twenty-five. */
function raidBossHp() {
  const G = A.G(), W = G.war;
  // (심연 개편: 피의 제단은 곁 섬을 오가는 만큼 덜; QA 2026-11-28: 사흉수·아수라·암흑왕은 최고 장비로도 절반이 시간 초과라 0.85 — data.js bossHpK)
  return W.U * RAID_BOSS_U * (W.crowdK || 1) * (G.stage.bossHpK || 1) * raidRecHpK(W) * (A.mechHpK ? A.mechHpK() : 1) * (A.raidDiff ? A.raidDiff().hp : 1);
}
// (2026-11-30 권장 전투력: the boss's life by the hero's 전투력 against the raid's 권장 (items.js RAID_REC) — ×((권장 × at) / cp)^exp within lo…hi:
//  at the 권장 ×0.75 (the floor), 10% under ×0.97, 20% under ×1.3, 30% under ×1.8. (exp 1.5·at 0.93 left the bots no gradient: 67% at the 권장
//  and 67% 10% under.) The raid's 노림수·낙인·자객 as they were.
// (레이드 점검 2026-12-14: 권장을 한참 넘으면 보스 체력이 ×0.75까지 줄어 빨리 녹았다 → 하한 0.9)
const RAID_REC_HP = { exp: 2.5, lo: 0.9, hi: 1.25, at: 0.88 }; // (hi 1.8 → 1.25, 레이드 기믹 2026-12-05 사용자 "−30%도 기믹을 잘하면 가끔": 30% 아래의 벽이 보스 체력이던 것) // (lo: the 권장 and over — at the 권장 the bots won 14/16 at 0.75, 11/16 at 0.8, 10/16 at 0.78: batch to batch more than the knob; 0.75)
// (태염무신~아이라바타, 권장에 따라 세기를 넣은 1·2차 전설의 레이드: 권장 장비로 2:20~2:26에 8/8, 10% 아래도 8/8 — 보스 체력 ×1.5)
const RAID_REC_LIFE = { raid_musin: 1.75, raid_gwoe: 1.75, raid_varuna: 1.75, raid_brit: 1.75, raid_agni: 1.75, raid_airavata: 1.75 }; // (×1.5: still 8/8 at the 권장 and 10% under, 3:17~3:35)
function raidRecHpK(W) {
  if (!W.raid || !W.recCp) return 1;
  const cp = W.heroCp || (A.combatPower ? A.combatPower(A.G().cls) : W.recCp);
  // (게임성 분석 2026-12-09: 방패 없는 직업은 같은 장비가 전투력 6% 낮게 읽힘 — 사냥터 권장처럼 레이드 권장도 ×0.94)
  const cls = A.G().cls, rec = W.recCp * (cls && !hasShield(cls.id || cls) ? 0.94 : 1);
  return clamp(Math.pow(rec * RAID_REC_HP.at / Math.max(1, cp), RAID_REC_HP.exp), RAID_REC_HP.lo, RAID_REC_HP.hi) * (RAID_REC_LIFE[A.G().stage.id] || 1);
}
// (3~4 minutes now, 5 at most: at 23500 the raids of an active hero fell at 4:50~6:40.)
const RAID_BOSS_U = 13000; // with the hero's larger share (heroK): the raiders alone no longer finish an easy raid in time (at 21500 they did at 7:19 now and then)

/** The raid's end (game.js showResults): the tier, the coins and gold by it, the spotlight. */
function raidEnd(win, title) {
  const G = A.G(), W = G.war;
  if (!W || W.result) return W && W.result;
  W.over = true;
  document.body.classList.remove('finalmin');
  W.win = win ? 0 : 1;
  W.why = win ? `${W.teams[1].name} 처치 (${clock(W.killT || G.t)})` : W.wiped ? '공격대 전멸' : '시간 초과';
  const rows = board(W);
  const rank = rows.findIndex(x => x.b === W.hero);
  // A hero's spells fire by themselves, so one left standing at the camp still earned a share:
  // the tier also weighs how much of the raid the hero spent in the fight.
  const raw = tierOf(W, rows), act = Math.min(1, (W.activeT || 0) / Math.max(1, W.hero.aliveT * 0.9));
  const k = Math.min(raw.k, 1.6) * Math.pow(act, 1.3);
  const tier = k >= TIERS.S ? 'S' : k >= TIERS.A ? 'A' : k >= TIERS.B ? 'B' : 'C';
  W.act = act;
  const tierN = { S: 4, A: 3, B: 2, C: 1 }[tier], tierK = { S: 1.5, A: 1.25, B: 1, C: 0.7 }[tier];
  const base = 10 * G.level + (G.stage.gwoe ? 30 : 0);
  const affK = win && W.affix ? 1 + W.affix.rew : 1; // (레이드 주간 변주: a win under it pays more)
  const coins = Math.max(1, Math.round(base * tierK * (win ? 1 : 0.3) * affK));
  const gold = (win ? 60 : 30) * G.level * tierN;
  const pr = A.progress();
  pr.coins = (pr.coins || 0) + coins;
  G.gold += gold;
  pr.raidTier = pr.raidTier || {};
  const bt = pr.raidTier[G.stage.id];
  if (win && (!bt || 'SABC'.indexOf(tier) < 'SABC'.indexOf(bt))) pr.raidTier[G.stage.id] = tier;
  const T = W.tasks || { ok: 0, fail: 0, n: 0, log: [] };
  W.result = { win: W.win, why: W.why, title, tier, tierK: k, coins, gold, rank: rank + 1, rows, tasks: { ok: T.ok, n: T.ok + T.fail }, affK };
  A.say(`${W.def.name} ${win ? '성공' : '실패'}! 기여 ${rank + 1}위, 등급 ${tier}, 레이드주화 ${coins}개`, win ? 'sys' : 'warn');
  endTalk(W, win ? '@raid.clear' : '@raid.wipe', { boss: W.teams[1] && W.teams[1].name });
  return W.result;
}
/** 70 → '1분 10초', 360 → '6분'. */
function clockWords(t) {
  const m = Math.floor(t / 60), s = Math.round(t % 60);
  return m ? `${m}분${s ? ` ${s}초` : ''}` : `${s}초`;
}
function clock(t) {
  t = Math.max(0, Math.floor(t));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- 「쟁」: three guilds and a world boss
// 월드 보스 쟁탈전: three guilds of twelve on one of 연's world-boss arenas, fighting the week's raid
// boss (its phases, red floor, blasts and servants, as in a raid — game.js bossBrain) and each other.
// The boss is sealed for the first two minutes (the 봉인전: three 봉인석 to hold, the servants
// about the field); then it wakes, strikes whoever is near whatever their guild, and the guild
// that dealt the most of its life (a thousand points between them), struck its last blow (+100),
// held the seals and won the fights in between comes first. It flees at nine minutes.
// Everything else is the war's: the fighters, roles, squads, the hero, the countdown and results.

// The three arenas (tools/yeon_war.py bosspk_*): the boss's altar, the three camps (each guild draws
// one at random), the three 봉인석 (each between two camps).
// (2026-11-28 대규모 전투 맵 확장: 연's world-boss arenas — 28x20 tiles of ground for three guilds — gave way to 연's own
// PK fields of the same lands, 88x44 · 60x48 · 90x60 tiles: the camps 40~50 steps from the boss, a seal by each pair of
// camps, side ways round between them. tools/yeon_war.py WARS.)
export const JAENG_MAPS = {
  bosspk_jp: { id: 'bosspk_jp', name: '왜국 성 앞 들판', lair: [46, 21], camps: [[8, 26], [84, 32], [76, 6]], seals: [[24, 8], [80, 20], [44, 36]] },
  bosspk_sea: { id: 'bosspk_sea', name: '용궁 바닷속 성터', lair: [31, 22], camps: [[4, 28], [56, 22], [36, 45]], seals: [[30, 5], [8, 42], [50, 38]] },
  bosspk_sky: { id: 'bosspk_sky', name: '하늘 아래 집결지', lair: [45, 14], camps: [[9, 14], [80, 14], [45, 51]], seals: [[9, 46], [79, 47], [62, 14]] },
};
// 쟁 신단 (엔드게임 2차): side ways between two camps, 9+ tiles from every seal, camp and the boss's altar (on the walk grids):
// 왜국 the north road between the first and third camps, the south field, the east's lower road; 용궁 the north hall, the
// west's middle, the east's south; 하늘 아래 the east corridor, the west and east stairs down to the seals.
const JSHRINE_SPOTS = { bosspk_jp: [[39, 5], [30, 38], [68, 29]], bosspk_sea: [[44, 7], [20, 30], [46, 30]], bosspk_sky: [[63, 28], [12, 30], [80, 31]],
  wb_hwatang: [[30, 4], [6, 19], [38, 36]], wb_altar: [[8, 17], [29, 54], [51, 17]] };
// 「쟁」 월드 보스의 땅 (2026-12-06, 사용자 "쟁 맵도 뭐 새로 그려봐 화탕지옥이랑 안 어울려"): 네 모습의 재앙(worldboss.js)이 서는 「쟁」은
// 그를 위해 새로 그린 '봉인된 재앙의 제단'(tools/wb_field.py → GEAR_DIR/ywbfield_add, 빌드가 assets/ywar/wb_altar_*.webp와 매니페스트
// ywar.wb_altar로): 검은 허공에 뜬 돌 고원. 가운데 흑금룡의 제단(검은 돌에 금빛 문양, 용 문양 셋, 화로 셋, 불씨 가시), 그 둘레 낭떠러지와
// 고리 길(봉인석 셋이 120도마다), 세 진영으로 뻗은 세 팔(120도 돌림으로 같은 꼴: 보스까지 걸음 21~22칸, 가까운 봉인석 19~21칸, 가까운
// 신단 24~27칸), 바깥 고리 옆길(진영과 진영 사이, 그 가운데 신단 섬). 세 길마다 한 모습: 위 흑창(쇳빛 땅, 무사 석상, 꽂힌 창칼과 화살),
// 왼쪽 아래 모래무덤(모래빛 땅, 짐승 해골, 갈비뼈, 뿔, 비석), 오른쪽 아래 핏날개(핏빛 땅, 뼈 가시 둥지, 가시나무). 모두 연 그림(거해지옥의
// 타일로 짠 땅, 연 지도의 장식, MapObjects), 걷는 칸은 연의 것을 타일과 함께 옮겨 와 보이는 벽 = 막는 벽. 60x60칸에 열린 칸 약 1270.
// 그림이 빌드에 없으면 예전의 화탕지옥(WB_FIELD_OLD), 그것도 없으면 그 주의 들판. 옛 보스의 「쟁」은 제 들판 그대로.
// 음악은 지옥 레이드의 마지막 보스 곡(raid_abyss의 것). 땅은 이미 어두워 dim 없음.
export const WB_FIELD = { id: 'wb_altar', name: '봉인된 재앙의 제단', lair: [30, 30], camps: [[30, 9], [12, 40], [47, 40]],
  seals: [[17, 22], [29, 45], [42, 22]], music: 'raid_raid_abyss' };
// (2026-12-05의 땅: 연의 화탕지옥 사냥터(yhunt hwatang)를 그대로, 검붉게 한 겹 dim을 땅 버퍼에 한 번)
const WB_FIELD_OLD = { id: 'wb_hwatang', dir: 'yhunt', map: 'hwatang', name: '화탕지옥 불구덩이', lair: [26, 16], camps: [[4, 8], [8, 46], [39, 51]],
  seals: [[4, 31], [22, 50], [39, 13]], music: 'raid_raid_abyss', dim: 'rgba(14,4,10,0.26)' };
/** A field's picture and walk grid in the manifest (the wars' and the 「쟁」's are ywar/; the world boss's 「쟁」 a hunting ground's, yhunt/). */
const fieldOf = def => (A.M()[def.dir || 'ywar'] || {})[def.map || def.id];
/** The prefix of a field's picture pieces (<dir>/<map>_<cx>_<cy>.<ext>). */
const fieldPre = def => `${def.dir || 'ywar'}/${def.map || def.id}_`;
/** The world boss's field in this build: its own, else 화탕지옥, else none (the week's field). */
const wbField = () => [WB_FIELD, WB_FIELD_OLD].find(d => fieldOf(d)) || null;
// first: its first waking (after the seals have begun, before the boss); every: then; buff: its gift (the war's shrine kinds);
// pts: its points to the guild that takes it (a seal held is 1 a second).
const JSHRINE = { first: 50, every: 70, warn: 8, take: 5, r: 1.8, buff: 25, pts: 25 };
const JAENG_GUILDS = [['청운', '#7cf08a'], ['흑월', '#ff7a6a'], ['백야', '#c88aff']];
// gather: the count and the first orders; bossAt: the seals break; rage: 광폭화; time: it flees.
// bossU: its life in the field's units (the design's 21000 left a boss that fled nine times in ten:
// a third of the crowd is always at a seal or another guild; 7000 falls at 6~7 minutes).
// Points: the boss's life 1000 between the guilds, the last blow 100, a cut blast 15 (a guild once
// in 25 s), a seal 1 a second (0.5 once the boss is up), a kill 3, an assist 1, a servant 0.2 (60
// at most). The design's 150 / 30 / 8 / 3 made the last blow decide 89% of the 「쟁」 and the PK
// outweigh the boss (balance runs, README); pkK: the guilds' blows on each other at 0.45 of a war's
// (the arena is small and every fight is close: at 1, 220 kills a 「쟁」 against 40~90 wanted).
// heroK: the hero's blows' cap (War.scale) at 0.85 of a war's; afkK: a hero away barely scratches.
const JAENG = {
  // (9 minutes was long for a phone's sitting, and its last two or three dragged: the boss fell at
  // 6~7 minutes. Now 6: the seals from 0:20, the boss at 1:10, its rage at 5:00; its life about half: it falls at 4~5 minutes.)
  // (bossU 3900 → 6600: with every guild's spells on the boss — only ours reached it — and the fighters' spells cast
  // by the hero's code, it fell at 2:25~2:55, the seals' and the PK's part of the 「쟁」 cut short: balance runs.)
  gather: 20, bossAt: 70, rage: 300, time: 360, bossU: 6600, campR: 3, pkK: 0.45,
  // (지휘가 승패에, 2026-11-28: the boss's share decided the 「쟁」 — 1000 of some 1700 points — whatever the hero called: a bot
  // that only fought and one that called and used its keys won 3 of 8 alike. Now the field counts more and the hero's call
  // has its own weight: the boss 750 / the last blow 80; a seal held through the boss fight 1 a second (was 0.5) and its
  // guild's blows on the boss +6% for each held (sealHold, on top of the waking's +15% for 30 s); while the hero's call
  // (보스 · 견제 · 봉인) stands, its guild fights as one — +8% blows (the boss's too), −5% taken (morale).)
  pts: { boss: 750, last: 80, cut: 15, seal: 1, sealBoss: 1, kill: 3, assist: 1, mob: 0.2, mobCap: 60 },
  sealBuff: 0.15, sealBuffT: 30, sealHold: 0.06, morale: 1.08, moraleTaken: 0.95, heroK: 0.85, afkK: 0.05, bossPw: 1.3,
  // The other guilds' mark on the hero (heroMark): its floor, and more while our guild leads the scores.
  heroMark: 1.6, heroLead: 0.4, hunters: 3,
  // 잡몹 (jaengMob): life × the hero's unit W.U, a 정예 one in `champ` (life ×champK, bite ×champBite); a bite on the hero
  // a share of its life (its 방어 still cuts it).
  mob: { hp: 5, bite: 0.022, champ: 0.12, champK: 5, champBite: 1.6 },
};
/** The week's 「쟁」: its boss by the hero's 승급 (하급 ~6차, 중급 7~8차, 상급 9차), its arena by the boss. */
export function jaengWeek(tier, week = gwoeWeek()) {
  const pools = [['raid_sea', 'raid_fire', 'raid_wukong'], ['raid_varuna', 'raid_brit', 'raid_musin'], ['raid_agni', 'raid_airavata']];
  const rung = tier >= 9 ? 2 : tier >= 7 ? 1 : 0;
  let pool = pools[rung];
  // 상급: the week's 괴력난신 every other week.
  if (rung === 2 && week % 2) pool = ['raid_gwoe'];
  const raid = pool[week % pool.length];
  const map = ['raid_sea', 'raid_varuna'].includes(raid) ? 'bosspk_sea' : ['raid_wukong', 'raid_airavata'].includes(raid) ? 'bosspk_sky' : 'bosspk_jp';
  const sinsu = ['sinsu_jujak', 'sinsu_hyeonmu', 'sinsu_cheong', 'sinsu_baekho'][week % 4];
  return { raid, map, rung, sinsu, week };
}

/** Into a 「쟁」 (the board's 출전, or window.__jaeng): the arena's pieces, then the run. */
async function startJaeng(cls, role, opts = {}) {
  const tier = A.promo ? A.promo(cls.id) : 0;
  const wk = jaengWeek(tier, opts.week);
  const raid = A.RAIDS.find(r => r.id === (opts.raid || wk.raid));
  // (월드 보스: 제 땅 WB_FIELD(없으면 화탕지옥); a field asked for by its id (opts.map, the tests) or none in the build: the week's field as before)
  const wf = opts.map ? [WB_FIELD, WB_FIELD_OLD].find(d => d.id === opts.map && fieldOf(d)) : wbOn() && wbField();
  const def = wf || JAENG_MAPS[opts.map || wk.map];
  const map = fieldOf(def), pre = fieldPre(def);
  if (!raid || !map) return false;
  A.setChosenClass(cls);
  const seq = ++startSeq;
  const loads = loadField(pre, map, seq);
  for (const n of ['war_sealstone1', 'war_sealstone2', 'war_sealstone3', 'war_sealring', 'war_bossmark', 'war_bossaltar', 'war_totem', 'war_totem_r', 'war_brazier'])
    if (!A.images[`prop/${n}.png`] && (A.M().prop || {})[n]) loads.push(A.loadImage(`prop/${n}.png`));
  await aiLooksReady();
  if (seq !== startSeq) return true;
  await Promise.all(loads);
  if (seq !== startSeq) return true;
  const boss = raid.boss || {}, bossName = wbOn() ? WB_NAME : boss.name || raid.name; // (월드 보스: 그 이름으로 띠와 소개도)
  const stage = {
    ...raid, raid: false, jaeng: true, id: 'jaeng_' + raid.id, raidId: raid.id, name: `쟁: ${bossName}`, war: def, terrain: 'war',
    music: def.music || 'raid_' + raid.id, intro: `${def.name}에 ${bossName}${particle(bossName, '이')} 봉인되어 있다. 세 문파가 보스를 두고 다툰다.`, pages: raid.pages || [],
  };
  pendingWar = { def, role: ROLES[role] ? role : 'dps', side: 'atk', idle: !!opts.idle, looks: sessionLooks, jaeng: { wk, raid, practice: !!opts.practice, aiOnly: !!opts.aiOnly } };
  A.startRun(cls, stage);
  return true;
}

function jaengSetup() {
  { const gk = document.getElementById('war-guide-open'); if (gk) gk.hidden = true; } // (대항전 가이드: the wars only)
  const G = A.G();
  const { def, role, jaeng } = pendingWar;
  const mp = fieldOf(def);
  const W = G.war = newWar(mp, {
    def: { ...def, name: '쟁', title: G.stage.name.replace('쟁: ', '') + ' 쟁탈전', time: JAENG.time },
    mode: 'bosspk', jaeng: true, teamIds: [0, 1, 2], role, side: 'atk', left: JAENG.time,
    score: [0, 0, 0], pts: [0, 1, 2].map(() => ({ boss: 0, last: 0, cut: 0, seal: 0, pk: 0, mob: 0, shrine: 0 })), mobKills: [0, 0, 0],
    bossDmg: [0, 0, 0], bossWin: [[], [], []], pkHeat: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], comeback: [1, 1, 1], sealN: [0, 0, 0], sealUntil: 0,
    lastCmd: [0, 0, 0], cmdSaid: 0, calls: {},
    stat: { markHits: 0, dodges: 0, cuts: 0, heroCuts: 0, deaths: 0, revives: 0 }, jphase: 'gather', week: jaeng.wk, raidId: jaeng.raid.id, practice: jaeng.practice,
    diag: warDiag({ friendly: 0, mobHits: [0, 0, 0], pkKills: 0, check: 0, vulture: 0, regroup: 0, orders: {} }),
    looks: pendingWar.looks || {},
  });
  G.bossDue = false;
  // (hunt.js's 토벌도 is set up before the war is: not a hunt's here.)
  G.hunt = null;
  const dash = document.getElementById('dash-btn');
  if (dash) dash.hidden = true;
  G.phase = 0;
  G.raidT = 4;
  W.countdown = 4;
  G.events = [];
  const p = G.player, best = A.best()[G.cls.id];
  const start = Math.max(A.raidStart(best), 22);
  p.lvl = start;
  W.startLvl = start;
  p.next = A.xpFor(start);
  G.pendingLevels = 0;
  G.firstCard = false;
  A.applyBuild(start);
  const fit = (p.gyeoks || []).filter(g => gyeokRoles(g).has(role)).length;
  W.roleK = 1 + 0.08 * Math.min(3, fit);
  W.fit = fit;
  if (role === 'tank') { p.maxHp = Math.round(p.maxHp * 1.35 * W.roleK); p.hp = p.maxHp; }
  if (role === 'dps') W.heroDmgK = 1.15 * W.roleK;
  // 전장 보정 as in a war: the field's unit is the hero's own blow; all three guilds alike.
  W.U = (6 + 1.2 * p.lvl) * Math.sqrt(Math.max(1, p.gearPower || 1));
  W.Uh = W.U;
  W.refHp = W.U * 22;
  W.tier = A.promo ? A.promo(G.cls.id) : 0;
  // The other two guilds by the hero's 전투력 as a war's enemy (foeKOf; not while the hero sits out): at 1 the guild of
  // a hero of 7.5만 took the most points in 4 of 6 「쟁」, by 1.8~2.8 times the next (balance runs).
  W.foeK = jaeng.aiOnly ? 1 : window.__warFoeK || foeKOf(heroCpNow(G), 'bosspk');
  W.lvRec = clamp(Math.round(12 + 1.4 * G.level), 14, 33);
  W.heroArmorK = Math.sqrt((20 + Math.min(46.7, Math.max(0, (p.armor || 0) + 2 * ((G.passives && G.passives.armor) || 0)))) / 20);
    // The camps drawn by lot: no guild has the near seal or the short way every time.
  const camps = def.camps.slice();
  for (let i = camps.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [camps[i], camps[j]] = [camps[j], camps[i]]; } // (a fair shuffle: sort by chance is not)
  W.teams = [0, 1, 2].map(i => ({ id: i, name: JAENG_GUILDS[i][0], color: JAENG_GUILDS[i][1], cmd: null, squads: [], spawn: snap(W, ...camps[i]), kills: 0, troops: [] }));
  W.lair = snap(W, ...def.lair);
  // 「쟁」 월드 보스 (worldboss.js, 2026-12-05): 네 모습의 재앙 in the boss's place when the build has its sheets (else the week's boss as before)
  W.wb = wbOn();
  if (W.wb) { G.boss = { ...G.boss, name: WB_NAME }; W.wbLog = []; wbWarm(0); }
  W.seals = def.seals.map((at, i) => { const s = snap(W, at[0], at[1]); return { x: s[0], y: s[1], owner: -1, cap: -1, prog: 0, name: ['비석', '구슬', '돌무지'][i], stone: `war_sealstone${i + 1}`, i }; });
  W.hero = {
    id: 0, hero: true, team: 0, name: meName(G.cls.name), role, cls: G.cls, tx: 0, ty: 0, x: 0, y: 0, hp: 1, maxHp: 1, dead: false,
    stats: blankStats(), hitBy: new Map(), m: { h: 46 }, scale: 1, aliveT: 0, bthr: 0,
  };
  heroTo(...W.teams[0].spawn);
  // Three squads of four a guild (the hero's in the second, with every role: it takes one's place).
  for (const team of [0, 1, 2]) {
    for (let s = 0; s < squadsOf('jaeng'); s++) {
      const sq = { id: s, team, name: `${s + 1}분대`, members: [], leader: null, order: null, target: null, said: -9, focusT: 0 };
      W.squads.push(sq);
      W.teams[team].squads.push(sq);
      const plan = s === 1 ? ['tank', 'healer', 'dps', 'support'] : ['tank', 'healer', 'dps', s === 0 ? 'support' : 'dps'];
      if (team === 0 && s === 1 && !jaeng.aiOnly) plan.splice(plan.indexOf(role), 1);
      for (const r of plan) sq.members.push(mkFighter(W, team, r, sq));
      sq.leader = sq.members.find(m => m.role === 'tank') || sq.members[0];
      sq.leader.leader = true;
    }
  }
  // Test (opts.aiOnly): the hero's place an AI fighter's; the hero sits it out (the balance runs).
  // (Off the field: standing in its camp's mouth it held its own guild's way out.)
  if (jaeng.aiOnly) { G.dead = true; W.heroOut = true; W.heroBack = 0; W.aiOnly = true; const p = G.player; p.tx = p.ty = -20; p.x = p.y = -20 * TILE; }
  W.squads[1].members.push(W.hero);
  W.hero.squad = W.squads[1];
  // The boss's life and a kill's points by the crowd's size (35 fighters and the hero at the design's).
  W.crowdK = (W.bodies.length + 1) / 36;
  const pocket = (role === 'dps' || role === 'support') && W.squads[1].members.find(m => m.role === 'healer');
  if (pocket) pocket.pocket = true;
  applyPersonas(W);
  for (const b of W.bodies) {
    b.bthr = 0;
    placeBody(W, b, W.teams[b.team].spawn);
    listOf(b.team).push(b);
  }
  W.alive = [0, 1, 2].map(t => W.bodies.filter(b => b.team === t));
  jaengLists(W);
  for (const t of [0, 1, 2]) jaengPlan(W, t, true);
  endgameSetup(W);
  A.say(`[쟁] ${W.teams[0].name}, ${W.teams[1].name}, ${W.teams[2].name} 문파, ${G.stage.name}. ${clockWords(JAENG.bossAt)} 뒤 봉인이 풀립니다. 역할: ${ROLES[role].name}`, 'sys');
  if (W.practice) A.say('이번 주 보상 횟수를 모두 썼습니다. 연습전(보상 없음)', 'warn');
  if (fit) A.say(`역할에 맞는 격 ${fit}개: ${ROLES[role].name} 효과 +${Math.round((W.roleK - 1) * 100)}%`, 'sys');
  if (pocket) A.say(`${pocket.name}(${pocket.cls.name})${particle(pocket.name, '이')} 나를 맡아 치유합니다`, 'sys');
  // (연출 전수 점검 2026-12-13: 이 띠가 먹물 3, 2, 1 숫자 위에 겹쳐 떴다 — 숫자가 끝나고 「시작」이 걷힌 뒤에. later는 판의 시계라 셈 동안 멈춰 있다)
  A.later(1.1, () => { if (A.G() && A.G().war === W && !W.over) A.banner(`쟁: ${G.stage.name.replace('쟁: ', '')}`); });
  pkStart(W); // (PK 손맛)
  peopleOpen(W); // (사람 명부)
  const btn = document.getElementById('war-sb-btn');
  if (btn) btn.hidden = false;
  document.body.classList.remove('grand');
  document.body.classList.remove('raidfight'); document.body.classList.add('war', 'jaeng');
  W.idle = pendingWar.idle;
  warmLooks(W);
}

/** In a body's own camp (three tiles): no PK there, either way. */
function inCamp(W, b) {
  if (b.relic) return false; // (통합 대항전: the treasure's carrier has no camp to hide in)
  const sp = W.teams[b.team] && W.teams[b.team].spawn;
  return !!sp && Math.abs(b.tx - sp[0]) + Math.abs(b.ty - sp[1]) <= JAENG.campR;
}
/** Every guild's fighters standing (not the hero): the boss's floor and blasts fall on them. */
function jaengBodies() {
  const W = A.G().war, out = [];
  for (const b of W.bodies) if (!b.dead) out.push(b);
  return out;
}
/** A guild's share of the boss's life struck in the last fifteen seconds (0..1). */
function share15(W, team) {
  let all = 0, mine = 0;
  for (const t of W.teamIds) for (const [, n] of W.bossWin[t]) { all += n; if (t === team) mine += n; }
  return all > 0 ? mine / all : 1 / 3;
}
/** The boss's life struck by a guild, counted for its points and for whom the boss turns on. */
function bossShare(W, src, team, n) {
  const G = A.G();
  if (!(team >= 0) || !(n > 0)) return;
  W.bossDmg[team] += n;
  W.bossWin[team].push([G.t, n]);
  if (src) src.bthr = (src.bthr || 0) + n;
}
/** What a guild's blow on the boss is worth: behind, a little more (역습); the seals' gift at its waking. */
function jaengBossK(W, team) {
  let held = 0;
  for (const s of W.seals || []) if (s.owner === team) held++;
  return (W.comeback[team] || 1) * (W.t < W.sealUntil ? 1 + JAENG.sealBuff * (W.sealN[team] || 0) : 1) * (1 + JAENG.sealHold * held) * (team === 0 ? jaengMorale(W) : 1);
}
/** The hero's call standing (W.heroCmd, not while away): its guild's blows +8%. */
function jaengMorale(W) {
  const G = A.G();
  return W.heroCmd && W.heroCmd.until > G.t && !afk() ? JAENG.morale : 1;
}

/** The hunt's update (spawn, game.js) in 「쟁」: the servants, the boss's coming, its fight and floor. */
function bossTick(dt) {
  const G = A.G(), W = G.war;
  if (!W || !W.jaeng || W.over || W.countdown > 1) return;
  const b = W.boss;
  W.spawnT = (W.spawnT || 2) - dt;
  if (W.t >= JAENG.gather && W.spawnT <= 0 && !W.bossDead) {
    W.spawnT = 1.6;
    const cap = b ? 6 + 3 * (G.phase || 0) : 12;
    if (W.mobs.length - (b ? 1 : 0) < cap) {
      const at = mobSpot();
      // (쟁 잡몹 2026-12-08: one in JAENG.mob.champ a 정예)
      const champ = Math.random() < JAENG.mob.champ;
      if (at) jaengMob(W, A.addEnemy(A.pickMonster(champ), champ ? 'champ' : null, champ ? { name: '정예', scale: 1.15 } : null, 0, at));
    }
  }
  if (!b && !W.bossDead && !W.bossFled && W.t >= JAENG.bossAt) bossEnter(W);
  if (b && b.hp > 0 && b.wb) wbFrame(W, b);
  if (b && b.hp > 0) {
    A.bossBrain(b, dt, { rageAt: G.t - W.t + JAENG.rage, bodies: () => [G.player].concat(jaengBodies()) });
    if (G.blast && !W.blastPlan) jaengBlastPlan(W, b);
    if (!G.blast) W.blastPlan = null;
    else if (W.blastPlan && W.blastPlan.by && G.t >= W.blastPlan.at) jaengCut(W, b);
    if (W.t >= JAENG.time && !W.over) bossFlee(W, b);
  }
  A.raidMarks();
}

/** A servant of the 「쟁」 at the field's strength: its life in the hero's unit (W.U), its bite on the hero a share of the
 *  hero's life (it was the hunt's: 78 of life, 0.7% a bite — a 13만 hero's sweep felled one in 1.2 s, its bite unfelt). */
function jaengMob(W, e) {
  if (!e) return;
  const M = JAENG.mob, k = e.kind === 'champ' || e.kind === 'mini' ? M.champK : e.kind === 'minion' ? 0.6 : 1;
  e.jm = true;
  e.hp = e.maxHp = W.U * M.hp * k * (0.85 + Math.random() * 0.3);
  e.jbite = M.bite * (e.kind === 'champ' || e.kind === 'mini' ? M.champBite : 1);
}
/** A spot for a servant: about the boss's altar, on open ground, away from the camps. */
function mobSpot() {
  const G = A.G(), W = G.war;
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2, r = rnd(3, 9);
    const x = Math.round(W.lair[0] + Math.cos(a) * r), y = Math.round(W.lair[1] + Math.sin(a) * r * 0.8);
    if (!open(W, x, y) || !A.free(x, y)) continue;
    if (W.teams.some(t => Math.abs(t.spawn[0] - x) + Math.abs(t.spawn[1] - y) < 6)) continue;
    return [x, y];
  }
  return null;
}

function bossEnter(W) {
  const G = A.G(), p = G.player;
  const at = freeNear(W, W.lair[0], W.lair[1], -1);
  const e = A.addEnemy(G.boss.m, 'boss', G.boss, 0, at);
  if (!e) return;
  // (a larger crowd fells it faster than by its size: more of it reaches the boss while the seals
  // and the other guilds hold the same few; at 16 a guild its life x1.5 keeps the fall at 6~7 minutes)
  // (and by the field's strength against the hero's unit, JAENG.bossPw at the field of a hero of about half its
  // 전투력: a top hero's field, at 0.8 of its unit, let it flee at 6:00 where a middling hero's felled it at 4:15)
  const fieldPw = W.bodies.reduce((a, b) => a + (b.pw || 1), 0) / Math.max(1, W.bodies.length);
  e.hp = e.maxHp = W.U * JAENG.bossU * (W.crowdK || 1) ** 1.4 * clamp(fieldPw / JAENG.bossPw, 0.55, 1.2) * (W.wb ? WB.hpK : 1);
  const yu = A.M().yunit && A.M().yunit[e.m.id], tall = (yu ? yu.foot[1] - 4 : e.m.h) * e.scale;
  e.baseScale = e.scale;
  e.scale *= clamp(150 / Math.max(1, tall), 1, 2.2);
  if (W.wb) wbEnter(W, e);
  e.dmg = p.maxHp * 0.16 * A.raidK();
  e.guardT = G.t + 2.5;
  G.aggroT = 0;
  G.bossT = G.t;
  G.raidT = 4;
  G.waveT = G.t + 30;
  G.phase = 0;
  W.bossMax = e.maxHp;
  // The seals' gift: each held 봉인석 strikes the waking boss 15% harder for half a minute.
  for (const t of W.teamIds) W.sealN[t] = W.seals.filter(s => s.owner === t).length;
  W.sealUntil = W.t + JAENG.sealBuffT;
  W.jphase = 'boss';
  W.boss = e;
  if (!W.wb) A.bossSay('enter');
  A.audio().play('boss');
  G.shake = 0.6;
  const held = W.teamIds.filter(t => W.sealN[t]).map(t => `${W.teams[t].name} ${W.sealN[t]}`).join(', ');
  A.say(`봉인이 풀렸습니다! ${G.boss.name}${particle(G.boss.name, '이')} 깨어났습니다.${held ? ` 봉인석 해제권: ${held} (30초간 보스 피해 +15%씩)` : ''}`, 'warn');
  A.herald(`${G.boss.name} 각성`, held ? `봉인석 해제권: ${held}` : W.wb ? '봉인이 풀렸다' : bossLine(G.boss.name, 'p1'), 'purple', { pri: 8, shake: 0.3, ms: 2600 });
  if (A.audio) A.audio().bgm(W.wb ? 'bgm_boss03_48' : 'BGM_Raid_Hell_3rdBoss');
  for (const t of W.teamIds) jaengPlan(W, t, true);
}

function bossFlee(W, b) {
  const G = A.G();
  const at = G.enemies.indexOf(b);
  if (at >= 0) G.enemies.splice(at, 1);
  A.leave(b);
  W.bossFled = true;
  W.boss = null;
  G.marks.length = 0;
  G.blast = null;
  A.say(`${G.boss.name}${particle(G.boss.name, '이')} 달아났습니다. 보스 상자는 없습니다.`, 'warn');
  A.herald(`${G.boss.name} 도주`, '막타 없음', 'purple', { pri: 8, snd: 'boss', ms: 2400 });
  jaengEnd(W, '보스 도주');
}

/** A servant or the boss falls (game.js killEnemy): no spoils; the boss's fall ends the 「쟁」. */
function mobDown(e) {
  const G = A.G(), W = G.war;
  // (월드 보스: no form is skipped — felled short of its last form it holds at its threshold, the change comes)
  if (e.wb && !e.wb.dead && (e.wb.ph < WB_PHASES.length - 1 || e.wb.cine)) { e.hp = Math.max(1, wbClampHp(e, 1)); return; }
  const at = G.enemies.indexOf(e);
  if (at < 0) return;
  G.enemies.splice(at, 1);
  A.leave(e);
  e.hp = 0;
  if (A.M().fx.h_kill && onScreen(e) && A.fxBudget('kill', 6)) A.fxOn('h_kill', e, { scale: e.kind ? 0.8 : 0.55 });
  if (e.wb) { wbDie(e, G.t); W.wbCorpse = { e, t: G.t }; } // (its own fall, drawn by warProps)
  else G.dying.push({ e, t: 0, kx: 0, ky: 0, fly: false });
  const team = e.lastTeam;
  if (e.kind === 'boss') return bossDown(W, e, team);
  if (team >= 0) {
    W.mobKills[team]++;
    W.pts[team].mob = Math.min(JAENG.pts.mobCap, W.mobKills[team]) * JAENG.pts.mob;
  }
  if (team === 0 && e.lastHero) A.gainXp(e.xp || 2);
}

function bossDown(W, e, team) {
  const G = A.G();
  W.bossDead = true;
  W.boss = null;
  W.killT = W.t;
  W.lastTeam = team;
  if (team >= 0) W.pts[team].last += JAENG.pts.last;
  G.marks.length = 0;
  G.blast = null;
  G.slowmo = 1.2;
  G.shake = 0.8;
  if (W.wb) wbSay(W, e, '크윽, 이것으로 끝이 아니다!', true); else A.bossSay('death');
  if (A.hitStop) A.hitStop(0.15, 'bossKill');
  A.audio().play('boss_dead');
  const who = team >= 0 ? W.teams[team].name : '?';
  W.feed.push({ t: G.t, a: who + ' 문파', at: team, b: G.boss.name, bt: -1, big: true, gold: true });
  A.herald(killTitle(G.boss.name), `${who} 문파 막타`, team === 0 ? 'gold' : 'red', { pri: 9, shake: 0.35, ms: 2600 });
  A.say(`${who} 문파가 ${G.boss.name}에게 마지막 일격을 넣었습니다! (+${JAENG.pts.last})`, team === 0 ? 'sys' : 'warn');
  // The rest of the field falls with it.
  for (const o of G.enemies.slice()) if (!o.war && o.hp > 0) { o.hp = 0; mobDown(o); }
  A.later(2.4, () => jaengEnd(W, `${G.boss.name} 처치 (${clock(W.killT)})`));
}

/** A servant's or the boss's turn (game.js moveEnemies): the nearest of any guild, round the walls. */
const MOB_ATK = { timid: 2.4, normal: 1.6, fierce: 1.1 };
function mobAct(e, dt) {
  const G = A.G(), W = G.war, p = G.player;
  if (W.jaeng && !e.jm && e.kind !== 'boss' && !e.war) jaengMob(W, e); // (the boss's waves and 정예 too, not only bossTick's)
  e.cd -= dt;
  e.atk -= dt;
  if (W.over || e.guardT > G.t) return;
  let tgt = null;
  if (e.kind === 'boss') {
    const ag = G.aggro;
    if (ag && (ag === p ? !G.dead : !ag.dead && !ag.down)) tgt = ag;
  }
  if (!tgt) {
    const ok = x => x && (x === p ? !G.dead && !(G.buffs.stealth > G.t) : !x.dead && !(x.hidden > G.t));
    if (!ok(e.mt) || G.t > (e.mtT || 0)) {
      e.mtT = G.t + 0.6;
      let best = null, bd = e.kind === 'boss' ? 30 : 8;
      if (e.toff === undefined) e.toff = Math.floor(Math.random() * 3); // (ties on no guild in particular)
      for (let k = 0; k < 3; k++) for (const b of W.alive[(k + e.toff) % 3]) {
        const x = b.hero ? p : b;
        if (!ok(x) || inCamp(W, b)) continue;
        const d = Math.abs(b.tx - e.tx) + Math.abs(b.ty - e.ty);
        if (d < bd) { bd = d; best = x; }
      }
      e.mt = best;
    }
    tgt = e.mt;
  }
  if (!tgt) return;
  const d = Math.abs(tgt.tx - e.tx) + Math.abs(tgt.ty - e.ty);
  if (d <= 1) {
    A.faceTo(e, tgt.tx, tgt.ty);
    if (e.atk <= 0) {
      e.atk = MOB_ATK[e.temper] || 1.6;
      e.lunge = 0.15;
      e.atkAt = G.t;
      const boss = e.kind === 'boss';
      if (tgt === p) A.hurtPlayer(boss ? e.dmg : e.jbite ? p.maxHp * e.jbite : e.dmg * 0.6, e, boss);
      else {
        if (W.diag) W.diag.mobHits[tgt.team]++;
        raidHurt(tgt, boss ? tgt.maxHp * 0.16 * A.raidK() : tgt.maxHp * e.dmg * 0.6 * 0.8 / heroHpRef(W), e);
      }
    }
    return;
  }
  if (e.cd > 0 || e.stun > 0) return;
  const st = e.stepTime * (e.slow > 0 ? 2 : 1);
  e.cd = st * (0.85 + Math.random() * 0.35);
  const f = flowTo(W, tgt.tx, tgt.ty, -1), cols = W.map.cols, here = f[e.ty * cols + e.tx];
  const opts = [];
  for (const [dx, dy] of DIR4) {
    const nx = e.tx + dx, ny = e.ty + dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= W.map.rows) continue;
    const v = f[ny * cols + nx];
    if (v >= 0 && (here < 0 || v < here)) opts.push([dx, dy, v]);
  }
  opts.sort((a, c) => a[2] - c[2]);
  for (const [dx, dy] of opts) if (open(W, e.tx + dx, e.ty + dy) && A.step(e, dx, dy, st)) return;
  if (opts.length && Math.random() < 0.3) { const [dx, dy] = pick(DIR4); if (open(W, e.tx + dx, e.ty + dy)) A.step(e, dx, dy, st); }
}
/** A hero's life at the field's level, for a servant's bite on a fighter (as a raid's). */
/** A hero's life at the raid's own level (the servants' bites on a raider are in its shares; War.raidHeroHp for game.js). */
function heroHpRef(W) { return (150 + 20 * Math.floor(W.lvRec / 4)) * (1 + 0.08 * A.G().level); }

/**
 * Whom the boss turns on (every six seconds): threat, whatever the guild — a tank six times as
 * likely, more for who struck it lately (×(1 + 3·share)), half again for the guild ahead on it in
 * the last fifteen seconds (the leader draws the boss), a fifth beyond seven tiles. A taunt holds.
 */
function bossAggro(W) {
  const G = A.G(), boss = W.boss;
  if (W.taunted && W.taunted.until > G.t) {
    const by = W.taunted.by;
    if (by.hero ? !G.dead : alive(by)) return by.hero ? G.player : by;
  }
  const top = W.teamIds.reduce((a, t) => (share15(W, t) > share15(W, a) ? t : a), 0);
  const cand = [];
  let sum = 0, thr = 0;
  for (const t of W.teamIds) for (const b of W.alive[t]) thr += b.bthr || 0;
  for (const t of W.teamIds) for (const b of W.alive[t]) {
    if (b.hero && (G.dead || G.buffs.stealth > G.t)) continue;
    if (inCamp(W, b)) continue;
    const role = b.hero ? W.role : b.role;
    let w = (role === 'tank' ? 6 : 1) * (1 + 3 * (thr > 0 ? (b.bthr || 0) / thr : 0)) * (t === top && share15(W, t) > 0.4 ? 1.5 : 1);
    if (boss && d2(b, boss) > 7) w *= 0.2;
    cand.push([b, w]);
    sum += w;
  }
  let r = Math.random() * sum;
  for (const [b, w] of cand) { r -= w; if (r <= 0) return b.hero ? G.player : b; }
  return cand.length ? (cand[0][0].hero ? G.player : cand[0][0]) : null;
}

/** A blast gathering: a guild's supporter or caster with a hold near may cut it (+30 for its guild). */
function jaengBlastPlan(W, b) {
  const G = A.G();
  const cutters = jaengBodies().filter(m => (m.role === 'support' || m.cls.id === 'mage' || m.cls.id === 'magus') && d2(m, b) < 7);
  W.blastPlan = { at: G.t + rnd(0.6, 1.4), by: cutters.length && !G.enraged && Math.random() < 0.3 ? pick(cutters) : null };
  if (W.blastPlan.by) jaengCall(W, W.blastPlan.by.team, 'blast', ['광역기 온다!! 마비!', '광역 모은다! 끊어요!']);
}
function jaengCut(W, b) {
  const G = A.G(), c = W.blastPlan.by;
  W.blastPlan.by = null;
  if (!alive(c) || d2(c, b) >= 8) return;
  G.blast = null;
  b.stun = Math.max(b.stun || 0, 1.2);
  castFx(W, c, SK.m_para ? 'm_para' : null, b, [b]);
  shout(W, c, '마비');
  credit(c, 'obj', 8);
  W.stat.cuts++;
  if (cutOk(W, c.team)) W.pts[c.team].cut += JAENG.pts.cut;
  W.feed.push({ t: G.t, a: c.name, at: c.team, b: '광역기 끊기', bt: -1, gold: true });
  if (c.team === 0) A.say(`${c.name}: 마비! 광역기 끊었어요! (+${JAENG.pts.cut})`, 'party');
}
/** A guild's cut scores once in 25 seconds at most (a hero's holds cut nearly every blast). */
function cutOk(W, team) {
  const at = (W.cutAt = W.cutAt || [-99, -99, -99]);
  if (W.t - at[team] < 25) return false;
  at[team] = W.t;
  return true;
}
/** The hero's own hold cut the blast (game.js cutBlast → raidCut). */
function jaengHeroCut(W) {
  const G = A.G();
  if (afk()) return; // (a hero away cut it by its spells alone: no points)
  if (!cutOk(W, 0)) return;
  W.pts[0].cut += JAENG.pts.cut;
  W.feed.push({ t: G.t, a: W.hero.name, at: 0, b: '광역기 끊기', bt: -1, gold: true });
}

/** A guild leader's word in the guild chat (the hero's guild only, each kind not too often). */
function jaengCall(W, team, kind, lines) {
  if (team !== 0) return false;
  const G = A.G();
  if (G.t - (W.calls[kind] || -99) < 12) return false;
  W.calls[kind] = G.t;
  const who = W.teams[0].squads.map(q => q.leader).find(l => l && !l.dead && !l.hero);
  if (!who) return false;
  speak(W, who, wline(who, lines), { say: true, tag: `[${W.teams[0].name} 지휘] `, chatT: true });
  return true;
}

/** Every second: the phases, the seals, the points, the comeback, the boss's threat cooling. */
function jaengTick(W, dt) {
  const G = A.G();
  jaengParty(W);
  const old = W.jphase;
  if (W.jphase === 'gather' && W.t >= JAENG.gather) W.jphase = 'seal';
  if (W.jphase === 'boss' && W.t >= JAENG.rage) W.jphase = 'rage';
  if (old !== W.jphase) {
    if (W.jphase === 'seal') { A.banner('봉인전: 봉인석 쟁탈'); A.say('[쟁] 봉인전: 봉인석 셋을 차지하면 점수와, 보스가 깨어날 때 피해 +15%(봉인석마다, 30초), 쥐고 있는 동안 보스 피해 +6%(봉인석마다)를 얻습니다. 내 명령(보스, 견제, 봉인)이 서 있는 동안 문파 사기 +8%.', 'sys'); }
    if (W.jphase === 'rage') { A.banner('광폭화'); A.say('[쟁] 광폭화: 보스가 더 세게, 더 자주 광역기를 씁니다. 부활이 10초 늦어집니다.', 'warn'); }
    for (const t of W.teamIds) jaengPlan(W, t, true);
  }
  // The seals: one guild alone in the ring turns it (two at once hold it as it is); a supporter
  // turns it twice as fast.
  if (W.jphase !== 'gather') for (const s of W.seals) {
    const n = W.teamIds.map(() => 0);
    for (const t of W.teamIds) for (const b of W.alive[t]) if (hypot(b.tx - s.x, b.ty - s.y) <= 2.2) n[t] += (b.hero ? W.role : b.role) === 'support' ? 2 : 1;
    const here = W.teamIds.filter(t => n[t] > 0);
    s.contest = here.length > 1;
    if (here.length !== 1) continue;
    const t = here[0];
    if (s.owner === t) { s.prog = 1; s.cap = t; continue; }
    if (s.cap !== t) { s.prog = Math.max(0, s.prog - dt * 0.25 * n[t]); if (s.prog <= 0) { s.cap = t; if (s.owner >= 0) { s.owner = -1; } } continue; }
    s.prog = Math.min(1, s.prog + dt * 0.12 * n[t]);
    for (const b of W.alive[t]) if (hypot(b.tx - s.x, b.ty - s.y) <= 2.2) credit(b.hero ? W.hero : b, 'obj', dt * 2.5);
    if (s.prog >= 1) {
      const lost = s.owner;
      s.owner = t;
      rushNote(W, 'seal', s.x, s.y, t);
      s.takenT = W.t;
      s.takenBy = t;
      for (const b of W.alive[t]) if (hypot(b.tx - s.x, b.ty - s.y) <= 2.5) credit(b, 'obj', 25);
      W.feed.push({ t: G.t, a: W.teams[t].name, at: t, b: `봉인석(${s.name}) 점령`, bt: -1, gold: true });
      if (t === 0) A.banner(`봉인석(${s.name}) 점령!`);
      if (lost === 0) jaengCall(W, 0, 'sealLost', ['봉인 뺏겼어요ㅠ', `${s.name} 뺏김! 다시 가요`]);
    }
  }
  jshrineTick(W, dt);
  W.tickT = (W.tickT || 0) + dt;
  if (W.tickT >= 1) {
    W.tickT -= 1;
    const per = W.jphase === 'seal' ? JAENG.pts.seal : W.jphase === 'gather' ? 0 : JAENG.pts.sealBoss;
    for (const s of W.seals) if (s.owner >= 0) W.pts[s.owner].seal += per;
    // 역습: a guild behind by a tenth of the leader's points strikes 5% harder, up to 15%.
    const lead = Math.max(...W.score);
    for (const t of W.teamIds) W.comeback[t] = lead > 50 ? 1 + 0.05 * Math.min(3, Math.floor((lead - W.score[t]) / lead * 10)) : 1;
    for (const t of W.teamIds) { const q = W.bossWin[t]; while (q.length && G.t - q[0][0] > 15) q.shift(); }
    // The guilds' blows on each other, cooling over about ten seconds (어부지리).
    for (const r of W.pkHeat) for (let i = 0; i < r.length; i++) r[i] *= 0.9;
  }
  const k = Math.exp(-dt / 4);
  for (const b of W.bodies) b.bthr = (b.bthr || 0) * k;
  W.hero.bthr = (W.hero.bthr || 0) * k;
  const all = W.bossMax || 1;
  for (const t of W.teamIds) {
    W.pts[t].boss = Math.min(JAENG.pts.boss, W.bossDmg[t] / all * JAENG.pts.boss);
    const q = W.pts[t];
    W.score[t] = q.boss + q.last + q.cut + q.seal + q.pk + q.mob + (q.shrine || 0);
  }
}

/** The PK points of a fall: the killer's guild 8, each other guild that helped 3. */
function jaengPk(W, f, by, kv = 1) {
  const G = A.G();
  if (!by || !(by.team >= 0) || by.team === f.team) return;
  W.pts[by.team].pk += JAENG.pts.kill * ((W.rule && W.rule.killPts) || 1) / (W.crowdK || 1) * kv * RISE.killPts;
  if (W.diag) W.diag.pkKills++;
  const dealt = f.dmgBy || new Map(), seen = new Set([by.team]);
  for (const [who, t] of f.hitBy) if (who.team >= 0 && who.team !== f.team && !seen.has(who.team) && G.t - t < 6 && (dealt.get(who) || 0) >= f.maxHp * 0.1) { seen.add(who.team); W.pts[who.team].pk += JAENG.pts.assist / (W.crowdK || 1); }
}
/** How long a fallen one lies in a 「쟁」: as in a war (riseOf: RISE.sec and the 죽음의 값), a guild ahead a second longer, one
 *  behind a second sooner. (It was ten seconds and two a fall and never reached: kill's 대항전 branch came first.) */
function jaengRise(W, f) {
  const team = f.team, others = W.teamIds.filter(t => t !== team), mean = others.reduce((a, t) => a + W.score[t], 0) / others.length;
  return Math.max(RISE.sec, riseOf(W, f) + clamp((W.score[team] - mean) / 120, -1, 1));
}


// ------------------------------------------------ 「쟁」 월드 보스: 네 모습의 재앙 (worldboss.js, 2026-12-05)
// The boss of the 「쟁」 in four forms (100~75% 모래무덤 가면뱀, 75~50% 흑창 기사, 50~25% 핏날개 마수, 25~0% 흑금룡) where the build has
// their sheets (wbReady; else the week's raid boss as before). Its life is the old boss's (WB.hpK); its forms are its phases (G.phase,
// bossBrain): at each threshold the form falls (its death), it is untouchable (WB_PHASES inv) while the next comes (banner, its line,
// the screen shaken), and each form casts its own named blows on raidmech.js's timeline (wbTimeline) on every guild about it
// (mechCrowd). Its body is its form's (wbBody: foot tiles, the name over its head); the three guilds still race for its last blow.
// Memory: one form's sheets at a time (the dragon's decode to some 75 MB) — the next warmed as the threshold nears, the last let go
// once the new one stands; ywboss/ decoded off the thread (game.js PIC_BITMAP).
// 머리가 보스 막대 밑에 (2026-12-05, 사용자 "보스 머리가 보스 HP 막대 밑에 깔린다"): the forms are 230~430 game px tall and a phone's
// screen some 410~480, the bar's lower edge about a hundred CSS px down. Three things together (wbFitK, wbLift, the bar's .wbb):
// each form drawn at most so tall that it stands whole between the bar and a hero a step below it (the dragon at about 0.55~0.62
// of its sheet on 915x412 · 780x360, the knight and the beast a little less, the serpent whole; its struck body (wbBody) the same);
// the camera lifted, eased, while the boss is on screen so its head clears the bar (the hero kept above the lowest `low` CSS px);
// the bar a row lower (the name and its life on one line, the guilds' shares on their strip).
// barB: the bar's lower edge (CSS px, with a cast showing) reserved; heroRoom: game px under the boss's feet for a hero; headGap:
// game px between its head and the bar; liftT: the camera's easing (s).
// heroMaxY (2026-12-06, 사용자 "쟁할 때 보스 기준으로 카메라가 잡혀 내 캐릭터 포커싱이 안 되는 느낌"): the lift never puts the hero lower than
// 60% down the screen (it was let down to the bottom edge); the boss's head may then touch the bar rather than the hero leave the middle.
const WB = { hpK: 0.7, warmAt: 0.07, crowdR: 14, barB: 98, low: 26, heroRoom: 40, headGap: 6, minK: 0.5, liftT: 0.3, heroMaxY: 0.6 };
let wbInited = false;
function wbOn() {
  if (window.__noWb) return false;
  if (!wbInited) { wbInited = true; wbInit({ M: A.M(), pic: A.pic }); }
  return wbReady();
}
function wbWarm(ph) { const l = wbSheets(ph); if (l.length && A.picWarm) A.picWarm(l); }
function wbFree(ph) { if (A.picDrop) for (const p of wbSheets(ph)) A.picDrop(p); }
/** Its form's body: the tiles it stands on (foot), its height for the name and the bubble — at the scale it is drawn at (wbFitK). */
function wbShape(W, e, ph) {
  const G = A.G(), k = wbFitK(W, ph), bd = wbBody(ph, k);
  e.wbK = k;
  W.wbBd = bd;
  W.wbFitVH = A.VH();
  e.foot = clamp(Math.round(bd.tw / 4), 1, 2);
  e.scale = Math.max(0.5, bd.h / Math.max(1, e.m.h || 48));
  G.bigBoss = e;
  G.phase = Math.min(2, ph);
}
/** The scale a form is drawn at on this screen: whole between the boss's bar and a hero a step below its feet (WB). */
function wbFitK(W, ph) {
  const VH = A.VH(), cv = A.boxOf(A.canvas), px = VH / Math.max(1, cv.height || VH); // (game px a CSS px)
  const bar = document.getElementById('bossbar'), r = bar && A.boxOf(bar);
  W.wbBarB = Math.max(WB.barB, r && r.height > 0 ? r.bottom - (cv.top || 0) : 0);
  const room = VH - (W.wbBarB + WB.low) * px - WB.headGap - WB.heroRoom;
  return clamp(room / wbBody(ph).h, WB.minK, 1);
}
/** The camera's lift (game px, ≤ 0) while the world boss is on screen: its head under the bar's lower edge, the hero kept in view; eased. */
function wbLift(G, W, cx, cy, VW, VH) {
  const b = W.boss, now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - (W.liftAt || now)) / 1000));
  W.liftAt = now;
  let want = 0;
  const bd = W.wbBd;
  if (bd && b && b.wb && b.hp > 0 && !b.wb.dead && !G.dead) {
    const px = VH / Math.max(1, A.boxOf(A.canvas).height || VH), top = (W.wbBarB || WB.barB) * px, head = b.y - bd.h - WB.headGap;
    if (Math.abs(b.x - (cx + VW / 2)) < VW / 2 + bd.w * 0.25 && b.y > cy && b.y < cy + VH + TILE && head < cy + top)
      want = Math.min(0, Math.max(head - top - cy, G.player.y - VH * WB.heroMaxY - cy));
  }
  const l = W.wbLift || 0;
  W.wbLift = Math.abs(want - l) < 0.5 ? want : l + (want - l) * (1 - Math.exp(-dt / WB.liftT));
  return Math.round(W.wbLift);
}
function wbEnter(W, e) {
  const G = A.G();
  e.name = WB_NAME;
  const ev = wbStart(e, G.t);
  wbShape(W, e, 0);
  e.guardT = Math.max(e.guardT || 0, G.t + ev.inv);
  W.wbWarmed = 0; // (the next form's sheets only as its threshold nears: wbFrame)
  wbEvent(W, e, ev);
}
/** A line of the boss's: its bubble, the chat. */
function wbSay(W, e, text, must) {
  const G = A.G();
  if (!text) return;
  e.bubble = { text: text.length > 14 ? text.slice(0, 13) + '…' : text, t: G.t };
  if (must || G.t - (W.wbSaidT || -99) > 4) { W.wbSaidT = G.t; A.say(`${WB_NAME}: ${text}`, 'warn'); }
}
function wbEvent(W, e, ev) {
  const G = A.G();
  if (W.wbLog) W.wbLog.push({ kind: ev.kind, to: ev.to, t: +W.t.toFixed(1), hp: +(e.hp / e.maxHp).toFixed(3) });
  if (ev.kind === 'phase') {
    if (ev.from >= 0) {
      // the old form falls: what it was casting is gone with it, the floor cleared
      G.marks.length = 0;
      G.blast = null;
      W.blastPlan = null;
      A.herald(`${ev.name} 등장`, killTitle(WB_PHASES[ev.from].name), 'purple', { pri: 8, shake: 0.3 });
      W.feed.push({ t: G.t, a: WB_PHASES[ev.from].name, at: -1, b: `${ev.name}${particle(ev.name, '으로')}`, bt: -1, big: true, gold: true });
      jaengCall(W, 0, 'wbPhase', ['모습 바뀐다! 무적이에요 잠깐 빠져요', '다음 모습 나온다! 자리 잡아요', '보스 변신! 딜 멈춰요']);
    } else A.banner(ev.banner);
    if (ev.from >= 0) A.later(0.9, () => { if (!W.over) A.banner(ev.banner); });
    wbSay(W, e, ev.line, true);
    e.guardT = Math.max(e.guardT || 0, G.t + (ev.inv || 3));
    G.shake = Math.max(G.shake || 0, ev.shake || 0.6);
    A.audio().play('boss');
  } else if (ev.kind === 'form') {
    // the new form stands: its body, its timeline (raidmech restarts on it); the last form's sheets let go
    wbShape(W, e, ev.to);
    const old = ev.to - 1;
    A.later(1.5, () => { if (old >= 0 && e.wb && e.wb.ph > old) wbFree(old); });
    if (ev.line) wbSay(W, e, ev.line, false);
    A.roar && A.roar(e);
  }
}
/** Each frame: its form's turn (a change at a threshold), untouchable while it changes, the next form's sheets warmed in time. */
function wbFrame(W, e) {
  const G = A.G();
  const ev = wbTick(e, G.t);
  if (ev) wbEvent(W, e, ev);
  if (wbInvuln(e, G.t)) e.guardT = Math.max(e.guardT || 0, G.t + 0.1);
  else if (e.hp > 0) { const c = wbClampHp(e, e.hp); if (c > e.hp) e.hp = c; }
  const ph = e.wb.ph;
  if (W.wbFitVH !== A.VH() && !e.wb.cine) wbShape(W, e, ph); // (the screen turned or resized: the form fitted again)
  if (ph < WB_PHASES.length - 1 && W.wbWarmed < ph + 1 && e.hp / e.maxHp < WB_PHASES[ph].to + WB.warmAt) { W.wbWarmed = ph + 1; wbWarm(ph + 1); }
}
/** A blow on it (an AI's, raidHit; the hero's, War.scale): none while untouchable, into a DPS check's shield, never past a threshold. */
function wbTake(W, e, dmg, ai) {
  const G = A.G();
  if (!(dmg > 0) || wbInvuln(e, G.t) || e.guardT > G.t) return 0;
  const sh = W.shield;
  if (sh && sh.kind === 'mech' && sh.hp > 0) { sh.hp -= Math.min(sh.hp, dmg * (ai ? 0.1 : 1)); return 0; }
  if (!ai) W.heroBoss = (W.heroBoss || 0) + dmg;
  return Math.min(dmg, Math.max(0, e.hp - wbClampHp(e, e.hp - dmg)));
}

// ------------------------------------------------ 쟁 신단 (엔드게임 2차, 2026-11-28)
// The 「쟁」 had one middle aim, the seals (and the boss): a fourth now wakes on a side way between two camps every 70 seconds
// from 0:50 (8 s warned in the chat, the banner, a white ◆ on the minimap and its ring blinking), the war's 신단 for three:
// one guild alone in its ring takes it in five seconds (more of it faster, the hero ×1.4 — its 책사 ×1.8; two guilds in it
// hold it as it is; a guild that steps in on another's progress first wears it down), and the guild that takes it has
// 25 points and its gift (투신·금강·청풍, the war's kinds) for 25 seconds. Each guild's commander sends the squad nearest it
// (not the hero's, not those the hero's call holds) from its warning; the hero decides whether its own goes.
function jshrineTick(W, dt) {
  const G = A.G(), s = W.jshrine;
  if (!s || W.over) return;
  for (const t of W.teamIds) {
    const rg = shrineOn(W, t, 'regen');
    if (rg) for (const b of W.alive[t]) if (!b.hero && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * rg * dt);
  }
  const rg0 = shrineOn(W, 0, 'regen');
  if (rg0 && !G.dead) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * rg0 * dt * War.heroHealK());
  if (s.state === 'wait' && W.t >= s.at - JSHRINE.warn) {
    if (W.left < 30 || W.jphase === 'gather') return;
    const pool = s.spots.filter(q => !(s.last && q[0] === s.last[0] && q[1] === s.last[1]));
    [s.x, s.y] = pick(pool.length ? pool : s.spots);
    s.kind = pick(Object.keys(SHRINE_KINDS));
    s.state = 'soon';
    s.prog = 0;
    s.capT = -1;
    const K = SHRINE_KINDS[s.kind];
    A.say(`[쟁 신단] ${JSHRINE.warn}초 뒤 ${K.name}${particle(K.name, '이')} 깨어납니다. 차지한 문파는 ${JSHRINE.pts}점과 ${JSHRINE.buff}초 동안 ${K.desc} (지도의 ◆)`, 'sys');
    A.banner(`쟁 신단: ${K.name} (${JSHRINE.warn}초 뒤)`);
  }
  if (s.state === 'soon' && W.t >= s.at) { s.state = 'up'; moment(W, `${SHRINE_KINDS[s.kind].name} 깨어남`, -1, { kind: 'shrineUp' }); }
  if (s.state !== 'up') return;
  if (W.left < 5) { s.state = 'gone'; return; }
  const n = W.teamIds.map(() => 0);
  for (const t of W.teamIds) for (const b of W.alive[t]) if (hypot(b.tx - s.x, b.ty - s.y) <= JSHRINE.r) n[t] += 1;
  const here = W.teamIds.filter(t => n[t] > 0);
  s.contest = here.length > 1;
  if (s.contest) return;
  if (!here.length) { s.prog *= Math.max(0, 1 - dt * 0.5); return; }
  const t = here[0];
  if (s.capT !== t) { s.prog -= dt * 0.5; if (s.prog <= 0) { s.prog = 0; s.capT = t; } return; }
  const heroK = t === 0 && heroIn(W, s.x, s.y, JSHRINE.r) ? (W.role === 'support' ? 1.8 : 1.4) : 1;
  s.prog += dt / JSHRINE.take * (1 + 0.15 * Math.min(4, n[t] - 1)) * heroK * (1 + gk(W, 'banner', t));
  if (s.prog >= 1) jshrineTaken(W, t);
}
function jshrineTaken(W, team) {
  const G = A.G(), s = W.jshrine, K = SHRINE_KINDS[s.kind], k = W.rule.shrineK || 1;
  W.sbuff[team] = { kind: s.kind, until: G.t + JSHRINE.buff * k + gk(W, 'shrine', team), k };
  W.pts[team].shrine = (W.pts[team].shrine || 0) + JSHRINE.pts;
  s.state = 'wait';
  s.last = [s.x, s.y];
  s.n++;
  s.at = W.t + s.every;
  s.taken[team]++;
  const heroThere = team === 0 && heroIn(W, s.x, s.y, JSHRINE.r + 0.5);
  for (const b of W.alive[team]) if (hypot(b.tx - s.x, b.ty - s.y) <= JSHRINE.r + 0.5) credit(b.hero ? W.hero : b, 'obj', 25);
  W.feed.push({ t: G.t, a: W.teams[team].name, at: team, b: `${K.short} 신단 차지`, bt: -1, gold: true });
  A.say(`${W.teams[team].name} 문파가 ${K.name}${particle(K.name, '을')} 차지했습니다! (+${JSHRINE.pts}점, ${Math.round(JSHRINE.buff * k)}초 ${K.desc})`, team === 0 ? 'sys' : 'warn');
  if (team === 0) A.banner(`${K.name} 획득! +${JSHRINE.pts}점, ${K.desc}`);
  A.audio().play(team === 0 ? 'levelup' : 'click');
  moment(W, `${W.teams[team].name}, ${K.short} 신단 차지${heroThere ? ' (내 참여)' : ''}`, team, { hero: heroThere, kind: 'shrine' });
}
/** Each guild's nearest free squad to the 쟁 신단 from its warning (not the hero's, not one the hero's call holds). */
function jshrineOrders(W) {
  const G = A.G(), s = W.jshrine;
  if (!s || (s.state !== 'up' && s.state !== 'soon') || !W.plans) return;
  for (const team of W.teamIds) {
    const P = W.plans[team];
    if (P && P.regroup) continue;
    const T = W.teams[team], hc = team === 0 && W.heroCmd && W.heroCmd.until > G.t;
    const held = hc ? [T.squads[1], T.squads[0]] : [];
    const pool = T.squads.filter(q => q !== W.hero.squad && !held.includes(q) && livingOf(q).length >= 2 && !(q.order && q.order.kind === 'regroup'));
    if (!pool.length) continue;
    const at = q => squadCentre(W, q) || T.spawn;
    pool.sort((a, b) => hypot(at(a)[0] - s.x, at(a)[1] - s.y) - hypot(at(b)[0] - s.x, at(b)[1] - s.y));
    jaengSet(W, team, pool[0], s.x, s.y, 'jshrine', {}, team === 0 && s.state === 'soon' ? `${pool[0].name || '한 분대'} 신단 먹으러 가요!` : null);
  }
}

/** The guilds' orders (B2: the plain plan; jaengPlan is the commander). */
function jaengEnd(W, why) {
  if (W.over) return;
  // (a tie in points went to our guild, the first in teamIds: now the boss's share, then the kills)
  const order = W.teamIds.slice().sort((a, b) => (Math.round(W.score[b]) - Math.round(W.score[a])) || (W.bossDmg[b] - W.bossDmg[a]) || (W.teams[b].kills - W.teams[a].kills));
  W.rank = order;
  finishJaeng(W, order[0], why);
}

/** A squad's order in 「쟁」 (kind: seal, hunt, boss, pk, regroup), said in the chat when ours changes. */
function jaengSet(W, team, sq, x, y, kind, extra = {}, say = null, loud = false) {
  const G = A.G(), [sx, sy] = snap(W, x, y);
  const changed = !sq.order || sq.order.kind !== kind || sq.order.team !== extra.team || Math.abs(sq.order.x - sx) + Math.abs(sq.order.y - sy) > 3;
  const at = W.boss || { tx: W.lair[0], ty: W.lair[1] };
  sq.order = { x: sx, y: sy, kind, obj: extra.obj || null, team: extra.team, seal: extra.seal, face: [Math.sign(at.tx - sx), Math.sign(at.ty - sy)] };
  if (W.diag) W.diag.orders[kind] = (W.diag.orders[kind] || 0) + 1;
  if (changed && say && team === 0 && (loud || G.t - W.cmdSaid > 8)) {
    W.cmdSaid = G.t;
    W.chatT = G.t;
    A.say(`[${W.teams[0].name} 지휘] ${say}`, 'party');
  }
}

/**
 * A guild's commander (design §6.1): once a second the squads on the boss follow it; every ten
 * seconds (and at each turn of the fight) a plan from the boss, the guilds' last fifteen seconds
 * on it, the points, the seals and its own living:
 *   봉인전 — two squads to the nearest seals, one on the servants; a squad sent at a guild on our seal;
 *   보스전 — two on the boss, one keeping a seal; 견제: a guild with 45% of the boss lately while we
 *   are not first — a squad on its dealers and healers; 어부지리: the other two fighting each other
 *   — everyone on the boss; the boss below 8% — everyone on it (the last blow); four or fewer
 *   standing — back to the camp to gather; 광폭화 — the first guild keeps one squad on the boss and
 *   sends the others at the second, the rest go all in.
 * The hero's command (보스 집중 / 견제 / 봉인, W.heroCmd) holds the hero's squad and the first for 20 s.
 */
function jaengPlan(W, team, loud = false) {
  const G = A.G(), T = W.teams[team], sqs = T.squads, sp = T.spawn;
  const P = (W.plans = W.plans || [])[team] || (W.plans[team] = { t: 0, regroup: false });
  const boss = W.boss;
  // A seal just taken by another guild (4차 거점 쟁탈): plan now, not at the next plan's turn (up to 12 s late).
  const fresh = rushOn() && W.seals.some(x => x.owner >= 0 && x.owner !== team && x.takenT !== undefined && x.takenT > (P.rushT ?? -1));
  if (fresh) P.rushT = W.t;
  // Between plans: squads on the boss follow it, squads on a guild follow that guild.
  if (!loud && G.t < P.t && !fresh) {
    for (const q of sqs) {
      const o = q.order;
      if (!o) continue;
      if (o.kind === 'boss' && boss) q.order = { ...o, x: boss.tx, y: boss.ty, obj: boss, via: false };
      else if (o.kind === 'pk') { const c = centroid(W, o.team, boss); if (c) q.order = { ...o, x: c[0], y: c[1], via: false }; }
    }
    return;
  }
  P.t = G.t + rnd(8, 12);
  const set = (q, x, y, kind, extra, say) => jaengSet(W, team, q, x, y, kind, extra, say, loud);
  const toBoss = (q, say) => set(q, boss.tx, boss.ty, 'boss', { obj: boss }, say);
  const toSeal = (q, s, say) => set(q, s.x, s.y, 'seal', { seal: s.i }, say);
  const toPk = (q, t, say) => { const c = centroid(W, t, boss) || W.teams[t].spawn; set(q, c[0], c[1], 'pk', { team: t }, say); };
  const others = W.teamIds.filter(t => t !== team);
  const name = t => W.teams[t].name;
  const nearSeals = W.seals.slice().sort((a, b) => hypot(a.x - sp[0], a.y - sp[1]) - hypot(b.x - sp[0], b.y - sp[1]));
  const standing = W.alive[team].length;
  // The hero's own call holds its squad (and the first) while it lasts.
  const hc = team === 0 && W.heroCmd && W.heroCmd.until > G.t ? W.heroCmd : null;
  const held = hc ? [sqs[1], sqs[0]] : [];
  const free = sqs.filter(q => !held.includes(q));
  if (hc) {
    for (const q of held) {
      if (hc.kind === 'boss' && boss) toBoss(q);
      else if (hc.kind === 'pk') toPk(q, hc.team);
      else if (hc.kind === 'seal') toSeal(q, hc.seal ? W.seals[hc.seal.i] : nearSeals.find(s => s.owner !== 0) || nearSeals[0]);
      else if (hc.kind === 'shrine') {
        // (엔드게임 3차 '신단 가자': to the 쟁 신단 while it is up or waking; once it is taken, to the nearest seal)
        const js = W.jshrine;
        if (js && (js.state === 'up' || js.state === 'soon')) set(q, js.x, js.y, 'jshrine', {}, null);
        else toSeal(q, nearSeals.find(s => s.owner !== 0) || nearSeals[0]);
      }
      else if (hc.kind === 'boss') toSeal(q, nearSeals[0]);
    }
  }
  // Few left standing: back to the camp, gather, go again.
  if (P.regroup ? standing < 8 : standing <= 4 && W.t > JAENG.gather) {
    if (!P.regroup && W.diag) W.diag.regroup++;
    P.regroup = true;
    for (const q of free) set(q, sp[0], sp[1], 'regroup', {}, q === free[0] ? '다 누웠어요, 진영에서 모였다 다시 가요!' : null);
    P.t = G.t + 4;
    return;
  }
  P.regroup = false;
  if (!boss) {
    // 봉인전: two seals, the servants; a guild come for a seal we hold is driven off.
    const raid = W.seals.find(s => s.owner === team && W.teamIds.some(t => t !== team && countNear(W, t, s.x, s.y, 4) >= 2));
    const slots = free.slice();
    // 거점 쟁탈 (4차): a seal another guild has just taken: two squads at it at once (the nearest guilds first in time, by the way).
    const took = rushOn() && W.seals.find(x => x.owner >= 0 && x.owner !== team && x.takenT !== undefined && W.t - x.takenT <= RUSH.keep);
    if (took && slots.length >= 2) {
      if (W.diag) W.diag.rushes = (W.diag.rushes || 0) + 1;
      toSeal(slots.shift(), took, `${name(took.owner)}${particle(name(took.owner), '이')} ${took.name} 먹었어요! 바로 뺏으러 가요!`);
      toSeal(slots.shift(), took, null);
    }
    if (raid) {
      const by = others.reduce((a, t) => (countNear(W, t, raid.x, raid.y, 4) > countNear(W, a, raid.x, raid.y, 4) ? t : a));
      toPk(slots.shift(), by, `${name(by)}${particle(name(by), '이')} ${raid.name} 노려요! 막아요!`);
    }
    const want = nearSeals.filter(s => s.owner !== team).concat(nearSeals.filter(s => s.owner === team));
    for (const s of want.slice(0, Math.max(0, slots.length - 1))) toSeal(slots.shift(), s, s === want[0] ? `${s.name} 봉인석 먹어요!` : null);
    for (const q of slots) set(q, (W.lair[0] + sp[0]) / 2, (W.lair[1] + sp[1]) / 2, 'hunt', {}, null);
    return;
  }
  const bk = hpk(boss);
  const order = W.teamIds.slice().sort((a, b) => W.score[b] - W.score[a]);
  const first = order[0] === team, second = order[1];
  // The last of its life: everyone on it.
  if (bk <= 0.08) {
    for (const q of free) toBoss(q, q === free[0] ? '보스 딸피! 다 모여요!' : null);
    return;
  }
  // 광폭화: ahead, keep the lead (one on the boss, the rest at the second guild); behind, all in.
  if (G.enraged) {
    if (first && W.score[team] - W.score[second] > 60) {
      free.forEach((q, i) => (i === 0 ? toBoss(q) : toPk(q, second, i === 1 ? `1등 지켜요! ${name(second)} 막아요!` : null)));
    } else for (const q of free) toBoss(q, q === free[0] ? '광폭화! 끝까지 딜 넣어요!' : null);
    return;
  }
  // 어부지리: the other two at each other — all on the boss.
  const [o1, o2] = others;
  const feud = (W.pkHeat[o1][o2] || 0) + (W.pkHeat[o2][o1] || 0);
  if (feud > W.refHp * 5) {
    if (W.diag) W.diag.vulture++;
    for (const q of free) toBoss(q, q === free[0] ? `${name(o1)}${particle(name(o1), '와')} ${name(o2)}${particle(name(o2), '가')} 싸운다! 그 틈에 보스 몰아요!` : null);
    return;
  }
  // 견제: one guild taking the boss (45% of it lately) while we are not first — a squad on it.
  const hog = others.find(t => share15(W, t) >= 0.5);
  const slots = free.slice();
  if (hog !== undefined && !first) {
    if (W.diag) W.diag.check++;
    toPk(slots.pop(), hog, `${name(hog)} 공격수 끊어요!`);
  } else if (slots.length > 2 || (slots.length === 2 && !hc)) {
    // A seal kept (its points and next waking's gift): one just taken by another guild first (4차), else the nearest not ours, or ours.
    const took = rushOn() && W.seals.find(x => x.owner >= 0 && x.owner !== team && x.takenT !== undefined && W.t - x.takenT <= RUSH.keep);
    const s = took || nearSeals.find(x => x.owner !== team) || nearSeals[0];
    toSeal(slots.pop(), s, null);
  }
  for (const q of slots) toBoss(q, q === slots[0] ? '보스 잡아요! 탱 먼저!' : null);
}

/** Where a guild's fighters stand (those about the boss first), or null. */
function centroid(W, t, boss) {
  let n = 0, x = 0, y = 0;
  const list = W.alive[t].filter(b => !boss || d2(b, boss) < 8);
  for (const b of (list.length >= 2 ? list : W.alive[t])) { if (inCamp(W, b)) continue; x += b.tx; y += b.ty; n++; }
  return n ? [Math.round(x / n), Math.round(y / n)] : null;
}
function countNear(W, t, x, y, r) {
  let n = 0;
  for (const b of W.alive[t]) if (Math.abs(b.tx - x) + Math.abs(b.ty - y) <= r) n++;
  return n;
}

/**
 * A fighter's thought in 「쟁」 (§6.2): the red floor first; then by its squad's order — at the boss
 * as a raider (thinkJaengBoss), striking back only at one of another guild that is on it; sent at a
 * guild, the war's fight limited to that guild (its dealers dive the healers); on a seal or the
 * servants, the war's fight about the spot.
 */
function thinkJaeng(W, b) {
  const order = myOrder(W, b);
  if (dodge(W, b)) return;
  if (b.pkDuel && alive(b.pkDuel)) { b.only = undefined; return duelThink(W, b); } // (PK 결투)
  b.only = order.kind === 'pk' ? order.team : undefined;
  // (월드 보스: a named blow read — its step out of the blow, to the tower, into the stack — taken first, striking what is in reach)
  if (b.taskGo && b.taskGo.mech && b.taskGo.until > A.G().t) {
    b.dest = Math.abs(b.taskGo.at[0] - b.tx) + Math.abs(b.taskGo.at[1] - b.ty) ? b.taskGo.at : null;
    const t = b.target;
    if (t && alive(t) && b.role !== 'healer' && d2(b, t) <= reachOf(b, t) + 0.5) act(W, b, t);
    b.only = undefined;
    return;
  }
  // (쉼 없는 싸움: a 방해 떼, a 저주 or a 탱 at its part first — roleThink, false when it has none here)
  if (b.state !== 'retreat' && (b.wrole === 'swarm' || b.wrole === 'hex' || b.wrole === 'guard') && roleThink(W, b, order)) { b.only = undefined; return; }
  // (전술: a 후퇴 or a 집중 of the hero's takes its fighters off the boss — think.)
  const tac = b.team === 0 && W.tac && ((W.tac.regroup && W.tac.regroup.who.has(b)) || tacFocus(W, b));
  // The hero hunted: a few of each other guild's blades go for it wherever it is out of its camp (think holds the target).
  if (heroHunt(W, b)) { think(W, b); b.only = undefined; return; }
  if (b.role !== 'healer' && order.kind === 'boss' && W.boss && W.boss.hp > 0 && b.state !== 'retreat' && !tac) {
    // At the boss: one of another guild on it (or on its healer, for a tank) is struck first;
    // the rest of the crowd is left be, or the boss is never struck.
    let close = nearestFighter(W, b, 2);
    let onMe = close && (close.target === b || (b.role === 'tank' && close.target && close.target.team === b.team && close.target.role === 'healer'));
    // A strong hero (heroMark) by the boss is gone for by the other guilds' blades near it, now and then — as a server's
    // 랭커 is (it stood among them at the boss untouched: 0 deaths in every 「쟁」, balance runs).
    const G = A.G(), hm = heroMark(W);
    if (!onMe && hm > 0 && b.team !== 0 && !G.dead && !W.hero.pkDuel && !unseenHid(W.hero) && !inCamp(W, W.hero) && d2(b, W.hero) <= 6 && G.t >= (b.markT || 0)) {
      b.markT = G.t + 2.5;
      if (Math.random() < 0.45 * hm) { close = W.hero; onMe = true; b.tWhy = 'mark'; }
    }
    if (!onMe) { thinkJaengBoss(W, b, order); b.only = undefined; return; }
    b.target = close;
    b.retargetT = A.G().t + 2;
  }
  think(W, b);
  b.only = undefined;
}
/**
 * 「쟁」's hunters (2026-11-28): each other guild keeps JAENG.hunters of its blades (one more while our guild leads, more
 * by heroMark) on the hero while it is out of its camp within 10 tiles of them, for six seconds at a time. The mark alone
 * turned a blade near the boss now and then: the hero was struck 0~400 times in a 「쟁」 against the others' 2~3천
 * and fell 0~1 times, hiding among the boss's crowd (balance runs).
 */
// 고수 사냥조 (2026-12-13 사용자 "8만 캐릭으로 여전히 안죽음"): measured, an 8.8만 hero in a 「쟁」 of 6~6.7만 guilds fell once in three
// minutes, its life 84~88% on average, 1~3 foes near it (heroHunt asks only those within 10 tiles). Now a hero over the field
// (heroCp / fieldCp ≥ PARTY.over) is hunted as a server's 랭커 is: every PARTY.every s one guild sends its strongest PARTY.n (more
// the further over: +1 a PARTY.step of the gap, at most PARTY.max) across the field after it for PARTY.sec s, called out
// in the chat and over the screen; felling one of them is worth PARTY.gold. At or under the field: none.
const PARTY = { over: 1.1, every: 40, first: 30, sec: 28, n: 3, step: 0.2, max: 5, gold: 120 };
function jaengParty(W) {
  const G = A.G(), h = W.hero;
  if (W.aiOnly || G.dead || W.t < (W.partyAt ??= PARTY.first) || !(W.fieldCp > 0)) return;
  W.partyAt = W.t + PARTY.every;
  const gap = W.heroCp / W.fieldCp;
  if (gap < PARTY.over) return;
  const teams = W.teamIds.filter(t => t !== 0 && W.alive[t].length >= 3);
  if (!teams.length) return;
  const t = teams[(W.partyN = (W.partyN || 0) + 1) % teams.length];
  const n = Math.min(PARTY.max, PARTY.n + Math.floor((gap - PARTY.over) / PARTY.step));
  const pool = W.alive[t].filter(b => b.cls && b.role !== 'healer' && !b.dead).sort((a, c) => (c.cp || 0) - (a.cp || 0)).slice(0, n);
  if (pool.length < 2) return;
  for (const b of pool) b.hparty = W.t + PARTY.sec;
  const lead = pool[0];
  A.herald('사냥조 출격', `${gname(W, t)} ${lead.name} 외 ${pool.length - 1}명`, 'red', { pri: 5, snd: 'boss', shake: 0.1 });
  A.say(`[쟁] ${gname(W, t)}의 ${lead.name} 외 ${pool.length - 1}명이 사냥조를 꾸려 나를 쫓습니다. 하나 쓰러뜨릴 때마다 ${PARTY.gold}전.`, 'warn');
  lead.bubble = { text: pick([`${heroCallP(W)} 잡으러 간다`, '랭커 사냥 간다 따라와', `${heroCallP(W)} 어디 있냐`, '오늘은 저놈부터 눕힌다']), t: G.t };
  if (W.diag) W.diag.party = (W.diag.party || 0) + 1;
}
function heroHunt(W, b) {
  const G = A.G(), h = W.hero;
  if (b.team === 0 || b.role === 'healer' || b.state === 'retreat' || G.dead || W.aiOnly || W.t < JAENG.gather || inCamp(W, h) || unseenHid(h)) return false;
  // (PK 손맛: its duellist on it; none other while the 1:1 lasts; one come back for it, a 원수, after it)
  if (b.pkDuel === h) { b.target = h; b.tWhy = 'duel'; b.retargetT = G.t + 2; return true; }
  if (h.pkDuel) return false;
  if (b.revenge === h && W.t < (b.revengeUntil || 0) && d2(b, h) <= (b.revengeR || PLAY_STYLE.revengeR)) { b.target = h; b.tWhy = 'revenge'; b.retargetT = G.t + 3; return true; }
  // (고수 사냥조, jaengParty: across the field after it while the party lasts)
  if (b.hparty && W.t < b.hparty) { b.target = h; b.tWhy = 'hunt'; b.retargetT = G.t + 2; if (d2(b, h) > b.kit.range + 0.5) b.dest = [h.tx, h.ty]; return true; }
  if (b.target === h && b.tWhy === 'hunt' && G.t < (b.retargetT || 0) && d2(b, h) <= 12) return true;
  if (d2(b, h) > 10 || G.t < (b.huntAskT || 0)) return false;
  b.huntAskT = G.t + 1.5;
  const lead = W.score[0] >= Math.max(...W.score.filter((x, i) => i !== 0)) && W.t > JAENG.bossAt;
  const want = JAENG.hunters + (lead ? 1 : 0) + Math.floor(Math.max(0, heroMark(W) - JAENG.heroMark - (lead ? JAENG.heroLead : 0))) + Math.floor((W.pkHot || 0) / 1.5);
  const n = W.alive[b.team].filter(m => m.target === h && m.tWhy === 'hunt' && G.t < (m.retargetT || 0)).length;
  if (n >= want) return false;
  b.target = h;
  b.tWhy = 'hunt';
  b.retargetT = G.t + 6;
  if (W.diag) W.diag.hunt = (W.diag.hunt || 0) + 1;
  return true;
}
function nearestFighter(W, b, r) {
  let best = null, bd = r;
  for (const e of foesOf(W, b.team)) {
    if (unseenHid(e)) continue;
    const d = d2(b, e);
    if (d <= bd && !inCamp(W, e)) { bd = d; best = e; }
  }
  return best;
}

/** At the boss (as a raider: thinkRaid), its tanks taking the boss from another guild's. */
function thinkJaengBoss(W, b, order) {
  const G = A.G(), boss = W.boss;
  const k = hpk(b);
  if (b.state !== 'retreat' && k < retreatAt(b, 0.2, 0.3)) {
    b.state = 'retreat';
    chat(W, b, 'low', '@war.heal', { every: 10, p: 0.5 });
  }
  if (b.state === 'retreat') {
    if (k > 0.7) b.state = 'go';
    else {
      let healer = null, hd = 12;
      for (const m of W.alive[b.team]) if (m.role === 'healer' && m !== b && !m.hero && d2(m, b) < hd) { hd = d2(m, b); healer = m; }
      b.dest = healer ? snap(W, healer.tx, healer.ty + 1) : W.teams[b.team].spawn;
      const t = nearest(W, b, b.kit.range + 0.5);
      if (t) act(W, b, t);
      return;
    }
  }
  if (b.role === 'support') supportBuffs(W, b);
  let t = boss;
  if (b.role === 'tank') {
    // The boss on another guild's tank (or on no tank of ours): ours takes it back.
    const ag = G.aggro;
    const ours = ag && (ag === G.player ? b.team === 0 && W.role === 'tank' && !G.dead : !ag.dead && ag.team === b.team && ag.role === 'tank');
    if (!ours && b.cd.c <= 0 && d2(b, boss) < 6) raidTaunt(W, b);
  }
  const close = nearest(W, b, 1.5);
  if (close && close !== boss && !close.war && Math.random() < 0.7) t = close;
  b.target = t;
  // 막타: below an eighth of its life a dealer holds its great blow for the last of it.
  if (b.role === 'dps' && t === boss && hpk(boss) < 0.12 && hpk(boss) > 0.05 && b.cd.d < 1) b.cd.d = 1;
  const dist = d2(b, t), reach = reachOf(b, t);
  if (b.kit.range > 1) {
    if (dist < (t.kind === 'boss' ? 2.8 : 2)) {
      const ax = Math.sign(b.tx - t.tx) || pick([-1, 1]), ay = Math.sign(b.ty - t.ty) || pick([-1, 1]);
      b.dest = snap(W, b.tx + ax * 3, b.ty + ay * 2);
    } else if (dist > reach) b.dest = snap(W, t.tx + Math.round((b.tx - t.tx) / dist * (reach - 1)), t.ty + Math.round((b.ty - t.ty) / dist * (reach - 1)));
    else b.dest = null;
  } else if (dist > reach) b.dest = bladeDest(W, b, t, reach);
  else b.dest = null;
  if (dist <= reach + 0.5) act(W, b, t);
}

/** The end of a 「쟁」: the guilds ranked; rewards (finishJaeng). */
function finishJaeng(W, win, why) {
  const G = A.G();
  if (W.over) return;
  W.over = true;
  document.body.classList.remove('finalmin');
  W.win = win;
  W.why = why;
  if (W.cmds) { if (W.cmds.cur) cmdEnd(W, W.cmds); W.cmds.ask = null; cmdPanel(W); }
  const rows = board(W);
  const mine = rows.filter(x => x.b.team === 0);
  const rank = mine.findIndex(x => x.b === W.hero);
  const { tier, k: tierK } = tierOf(W, rows);
  const place = W.rank.indexOf(0);
  pkEnd(W, win); // (PK 손맛)
  W.result = { win, why, tier, tierK, rank: rank + 1, rows, place, rewards: jaengRewards(W, place, tier) };
  if (A.socialAfter) A.socialAfter(W); // 함께 사는 세상 (game.js social.js): 귓속말
  W.result.league = leagueAfter(W, { place: place + 1, tier });
  G.over = true;
  document.getElementById('levelup').hidden = true;
  G.choosing = false;
  A.audio().play(place === 0 ? 'win' : place === 1 ? 'quest' : 'lose');
  A.herald(place === 0 ? '1위' : `${place + 1}위`, `${W.teams[win].name} 문파 1위, ${why}`, place === 0 ? 'gold' : place === 1 ? 'blue' : 'red', { pri: 10, ms: 1500, end: true });
  if (place === 2) A.dimFall(1400);
  A.say(`쟁 종료! ${W.teams[win].name} 문파 1위 (${why}). 우리 문파 ${place + 1}위`, place === 0 ? 'sys' : 'warn');
  endTalk(W, place === 0 ? '@war.win' : '@war.lose');
  setTimeout(() => showResult(W), 1400);
}

// ------------------------------------------------ 「쟁」 on the screen

/** The seals' rings and 연's blue progress ring, the camps' rings (under the bodies). */
function drawJaengGround(G, W, ctx) {
  const ring = (x, y, r, color, a = 0.85) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = a;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x * TILE + TILE / 2, y * TILE + TILE / 2, r * TILE, r * TILE * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  for (const t of W.teams) ring(t.spawn[0], t.spawn[1], JAENG.campR, t.color, 0.5);
  const js = W.jshrine;
  if (js && (js.state === 'up' || js.state === 'soon')) {
    const K = SHRINE_KINDS[js.kind];
    ring(js.x, js.y, JSHRINE.r, js.state === 'soon' ? '#ffffff' : js.contest ? (Math.floor(G.t * 6) % 2 ? '#ffd040' : K.col) : K.col, js.state === 'soon' ? 0.4 + 0.3 * Math.sin(G.t * 8) : 0.85);
  }
  const ringPic = A.pic('prop/war_sealring.png');
  for (const s of W.seals) {
    const col = s.owner >= 0 ? W.teams[s.owner].color : '#d8d8d8';
    ring(s.x, s.y, 2.2, s.contest ? (Math.floor(G.t * 6) % 2 ? '#ffd040' : col) : col);
    // 연's own ring round what is being taken, swept as far as it has turned.
    if (s.cap >= 0 && s.prog > 0 && s.prog < 1 && ringPic && ringPic.width) {
      const cx = s.x * TILE + TILE / 2, cy = s.y * TILE + TILE / 2 + 4, R = 30;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.prog);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(ringPic, cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
    }
  }
}

/** The props of a 「쟁」: the boss's altar, its seal and chained totems while it sleeps, the 봉인석. */
function jaengProps(W, out) {
  const L = W.lair, x = L[0] * TILE + TILE / 2, y = L[1] * TILE + TILE - 6;
  out.push({ war: true, wprop: 'jp', name: 'war_bossaltar', x, y: y - 8, flat: true });
  if (!W.boss && !W.bossDead && !W.bossFled) {
    out.push({ war: true, wprop: 'jp', name: 'war_bossmark', x, y: y - 6, flat: true, k: 0.8 });
    out.push({ war: true, wprop: 'jp', name: 'war_totem', x: x - TILE * 1.6, y });
    out.push({ war: true, wprop: 'jp', name: 'war_totem_r', x: x + TILE * 1.6, y });
  }
  for (const s of W.seals) out.push({ war: true, wprop: 'jp', name: s.stone, x: s.x * TILE + TILE / 2, y: s.y * TILE + TILE - 6, label: `봉인석 ${s.name}`, s });
  for (const t of W.teams) out.push({ war: true, wprop: 'jp', name: 'war_brazier', x: t.spawn[0] * TILE + TILE / 2 + TILE * 1.5, y: t.spawn[1] * TILE + TILE - 10, k: 0.7, label: `${t.name} 진영`, team: t.id });
}
function drawJaengProp(W, b) {
  const ctx = A.ctx, im = A.pic(`prop/${b.name}.png`);
  if (im && im.width) {
    const k = b.k || 1, w = Math.round(im.width * k), h = Math.round(im.height * k);
    ctx.drawImage(im, Math.round(b.x - w / 2), Math.round(b.flat ? b.y - h / 2 : b.y - h), w, h);
  }
  if (b.label) drawLabel(b.label, b.x, b.y + 12, b.s ? (b.s.owner >= 0 ? teamCol('name', b.s.owner) : '#efe3c2') : teamCol('name', b.team), '10px G9');
}

/** The top of the screen in 「쟁」: three guilds' points in one bar, the clock and the phase under it. */
function jaengHud(G, W, ctx, cw, ch, u, d) {
  const left = Math.max(0, Math.ceil(W.left));
  const boxW = 54 * u, boxH = 18 * u, bx = cw / 2 - boxW / 2, by0 = 4 * u;
  const room = cw / 2 - 27 * u - 4 * u - 196 * d;
  const barW = Math.min(190 * u, cw / 2 - boxW / 2 - 12 * u, Math.max(room, 60 * d));
  // The three guilds side by side on both sides of the clock: ours on the left, the two others on
  // the right, each a third of the bar by its share of the points.
  const tot = Math.max(1, W.score.reduce((a, s) => a + s, 0));
  const xL = bx - 4 * u - barW, xR = bx + boxW + 4 * u;
  const bar = (x, w, t) => {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - u, by0 - u, w + 2 * u, 16 * u);
    ctx.fillStyle = 'rgba(60,60,60,0.8)';
    ctx.fillRect(x, by0, w, 7 * u);
    ctx.fillStyle = teamCol('bar', t);
    ctx.fillRect(x, by0, w * clamp(W.score[t] / Math.max(tot, 300), 0, 1), 7 * u);
  };
  bar(xL, barW, 0);
  const half = (barW - 3 * u) / 2;
  bar(xR, half, 1);
  bar(xR + half + 3 * u, half, 2);
  ctx.font = `${Math.round(9 * u)}px G9`;
  const lead = W.score.indexOf(Math.max(...W.score));
  const tag = t => `${lead === t && W.score[t] > 0 ? '♛' : ''}${sideTag(W, t)}${W.teams[t].name} ${Math.round(W.score[t])}`;
  ctx.textAlign = 'left';
  hudText(tag(0), xL + 2 * u, by0 + 14 * u, teamCol('name', 0));
  hudText(tag(1), xR + 2 * u, by0 + 14 * u, teamCol('name', 1));
  hudText(tag(2), xR + half + 5 * u, by0 + 14 * u, teamCol('name', 2));
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(bx, by0 - 2 * u, boxW, boxH);
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(bx + u, by0 - u, boxW - 2 * u, boxH - 2 * u);
  ctx.fillStyle = '#f4ead2';
  ctx.fillRect(bx + 2 * u, by0, boxW - 4 * u, boxH - 4 * u);
  ctx.font = `bold ${Math.round(12 * u)}px G11`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1a0a';
  ctx.fillText(`${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`, cw / 2, by0 + 11 * u);
  const ph = { gather: '집결', seal: `봉인전 (각성까지 ${Math.max(0, Math.ceil(JAENG.bossAt - W.t))}초)`, boss: '보스전', rage: '광폭화' }[W.jphase] || '';
  const seals = W.seals.map(s => (s.owner >= 0 ? ['●', '◆', '▲'][s.owner] : '◌') + s.name).join(' ');
  ctx.font = `${Math.round(10 * u)}px G9`;
  const lowY = W.boss ? ch - 10 * u : 32 * u;
  const js = W.jshrine, jb = W.sbuff && W.sbuff[0];
  const jsl = js && js.state === 'soon' ? `, ◆ 신단 ${Math.max(0, Math.ceil(js.at - W.t))}초 뒤` : js && js.state === 'up' ? `, ◆ ${SHRINE_KINDS[js.kind].short} 신단${js.contest ? ' 다툼!' : js.capT >= 0 && js.prog > 0.02 ? ` ${js.capT === 0 ? '우리' : W.teams[js.capT].name} ${Math.round(js.prog * 100)}%` : ''}` : '';
  const jbl = jb && jb.until > G.t ? `, 우리 ${SHRINE_KINDS[jb.kind].short} ${Math.ceil(jb.until - G.t)}초` : '';
  hudText(`${ph}, 봉인석 ${seals}${jsl}${jbl}${W.comeback[0] > 1 ? `, 역습 +${Math.round((W.comeback[0] - 1) * 100)}%` : ''}${W.heroCmd && W.heroCmd.until > G.t ? `, 명령: ${W.heroCmd.label} ${Math.ceil(W.heroCmd.until - G.t)}초${jaengMorale(W) > 1 ? ` (사기 +${Math.round((JAENG.morale - 1) * 100)}%)` : ''}` : ''}`, cw / 2, lowY, '#ffd27a');
  // What to do now, one line (the phase's objective and what it is worth): the seals before the
  // boss wakes, then the boss's share and the PK on the guild ahead.
  const goal = jaengGoal(W);
  if (goal) { ctx.font = `${Math.round(9 * u)}px G9`; hudText(goal, cw / 2, W.boss ? lowY - 13 * u : lowY + 13 * u, '#fff4c8'); }
}

/** The 「쟁」's objective now, for the HUD. */
function jaengGoal(W) {
  const mine = W.seals.filter(s => s.owner === 0).length, lead = W.teamIds.filter(t => t !== 0).reduce((a, t) => (W.score[t] > W.score[a] ? t : a), 1);
  const pk = `대인 처치 ${Math.round(W.pts[0].pk)}점`;
  if (W.jphase === 'gather') return `목표: ${clockWords(Math.max(0, Math.ceil(JAENG.gather - W.t)))} 뒤 봉인석으로. 봉인석 하나마다 보스 피해 +${Math.round(JAENG.sealBuff * 100)}%`;
  if (W.jphase === 'seal') return `목표: 봉인석 차지 (우리 ${mine}/3, 초당 ${JAENG.pts.seal}점), 다른 문파를 끊으면 처치 +${JAENG.pts.kill}, ${pk}`;
  const share = Math.round(W.bossDmg[0] / (W.bossMax || 1) * 100);
  const ahead = W.score[lead] > W.score[0];
  return `목표: 보스 피해 몫 ${share}% (합 ${JAENG.pts.boss}점), 봉인석 ${mine}/3(+${Math.round(mine * JAENG.sealHold * 100)}%), 막타 +${JAENG.pts.last}${ahead ? `, ${W.teams[lead].name} 견제(앞섬 +${Math.round(W.score[lead] - W.score[0])})` : ''}, ${pk}`;
}

/** Under the boss's bar (game.js #bossbar): each guild's share of its life struck, in its colour. */
function jaengShares(W) {
  const G = A.G();
  // (four times a second, the bar's DOM looked up and set then; every frame before, its words only four times)
  if (W && G.t - (W.shareT || -9) < 0.25 && G.t >= (W.shareT || -9)) return;
  if (W) W.shareT = G.t;
  let el = document.getElementById('jaeng-share');
  const bar = document.getElementById('bossbar');
  if (!bar) return;
  if (!el) {
    el = document.createElement('div');
    el.id = 'jaeng-share';
    (bar.querySelector('.bb-main') || bar).append(el); // (2026-12-14: under the life, beside the boss's face)
  }
  const wbb = !!(W && W.jaeng && W.wb && W.boss);
  if (bar.classList.contains('wbb') !== wbb) bar.classList.toggle('wbb', wbb);
  if (!W || !W.jaeng || !W.boss) { el.hidden = true; return; }
  el.hidden = false;
  const all = W.bossMax || 1;
  el.innerHTML = W.teamIds.map(t => `<i style="width:${(W.bossDmg[t] / all * 100).toFixed(1)}%;background:${teamCol('bar', t)}"></i>`).join('')
    + `<span>${W.teamIds.map(t => `${W.teams[t].name} ${Math.round(W.bossDmg[t] / all * 100)}%`).join(', ')}</span>`;
}


// ------------------------------------------------ 「쟁」 from the board, the hero's commands

/** The board's 「쟁」 card: this week's boss and arena, the paid ones left, what opens it. */
function jaengCard(cls, pr) {
  const tier = A.promo ? A.promo(cls.id) : 0, wk = jaengWeek(tier);
  const raid = A.RAIDS.find(r => r.id === wk.raid) || {}, boss = (raid.boss || {}).name || raid.name;
  const wbf = wbOn() && wbField(); // (월드 보스의 「쟁」: 제 땅에서)
  const st = jaengState(pr), left = Math.max(0, JAENG_PAID - st.paid);
  const all = new URLSearchParams(location.search).has('all');
  const locked = !all && !((pr.cleared || {}).royal && (pr.war || {}).won >= 1);
  const gate = (A.SINSU_GATE[wk.sinsu] || [])[0], open = !gate || (pr.raids || {})[gate];
  return {
    jaeng: true, id: 'jaeng', name: '쟁', title: `월드 보스: ${wbf ? WB_NAME : boss}`, locked, practice: !left, wk,
    desc: `${wbf ? wbf.name : JAENG_MAPS[wk.map].name}에 봉인된 ${wbf ? WB_NAME : boss}을(를) 세 문파(${bigOn('jaeng') ? 16 : 12}명씩)가 다툰다. ${clockWords(JAENG.bossAt)} 봉인전(봉인석 셋) 뒤 보스가 깨어나고, 보스에 넣은 피해 몫(합 ${JAENG.pts.boss}점), 막타(+${JAENG.pts.last}), 봉인석, 다른 문파 처치( ${JAENG.pts.kill}, 도움 ${JAENG.pts.assist}), 광역기 끊기(+${JAENG.pts.cut})로 순위를 가린다. ${clockWords(JAENG.time)}이면 보스가 달아난다.`,
    more: `이번 주 보상 ${left}/${JAENG_PAID}회 남음 (월요일 초기화). 보상: 레이드주화, ${open ? A.MATS[wk.sinsu].name : `겁화의 파편 (${A.raidName(gate)}${particle(A.raidName(gate), '을')} 깨면 ${A.MATS[wk.sinsu].name})`}, 전, 1위 보스 상자(${boss} 세트 한 부위 50%, 코디 30%), 막타 상자`
      + (locked ? '<br><b style="color:#ff9a8a">왕궁 정복 + 문파대항전 1승 시 해금</b>' : ''),
  };
}
function jaengCardHtml(cls, pr) {
  const c = jaengCard(cls, pr), pic = img('ui_img_sinsu_4') ? 'assets/hud/ui_img_sinsu_4.png' : '';
  return `<button class="wb-card${pickWar === 'jaeng' ? ' on' : ''}" data-war="jaeng">${pic ? `<img src="${pic}" alt="" style="filter:hue-rotate(250deg)">` : ''}<b>쟁: 월드 보스</b>${c.title.replace('월드 보스: ', '')}<br><small>${c.locked ? '잠김 (필요: 왕궁 정복, 대항전 1승)' : `이번 주 보상 ${Math.max(0, JAENG_PAID - jaengState(pr).paid)}/${JAENG_PAID}회`}</small></button>`;
}

/** The hero's command (the 보스 / 견제 / 봉인 keys): its squad and the first follow it for 20 seconds. */
function heroCommand(kind) {
  const G = A.G(), W = G && G.war;
  if (!W || !W.jaeng || W.over || G.dead || (W.countdown || 0) > 1) return;
  if (G.t - (W.heroCmdT || -99) < 10) return;
  // 신단 (엔드게임 3차): only while the 쟁 신단 is up or waking (it is not used up otherwise).
  const js = W.jshrine;
  if (kind === 'shrine' && !(js && (js.state === 'up' || js.state === 'soon'))) {
    A.floatText(G.player.x, G.player.y - 80, js && js.state === 'wait' ? `신단 ${Math.max(0, Math.ceil(js.at - JSHRINE.warn - W.t))}초 뒤 예고` : '신단 없음', '#ffd27a', true);
    return;
  }
  W.heroCmdT = G.t;
  const others = W.teamIds.filter(t => t !== 0);
  const target = others.reduce((a, t) => (share15(W, t) + W.score[t] / 5000 > share15(W, a) + W.score[a] / 5000 ? t : a));
  const p = G.player;
  const seal = W.seals.filter(s => s.owner !== 0).sort((a, b) => hypot(a.x - p.tx, a.y - p.ty) - hypot(b.x - p.tx, b.y - p.ty))[0];
  const label = { boss: '보스 집중', pk: `견제(${W.teams[target].name})`, seal: '봉인', shrine: `신단(${kind === 'shrine' ? SHRINE_KINDS[js.kind].short : ''})` }[kind];
  W.heroCmd = { kind: kind === 'boss' && !W.boss ? 'seal' : kind, team: target, seal, until: G.t + 20, label };
  if (W.diag) W.diag.heroCmds = (W.diag.heroCmds || 0) + 1;
  if (kind === 'shrine' && W.diag) W.diag.shrineCmds = (W.diag.shrineCmds || 0) + 1;
  const text = { boss: '다들 보스 쳐요!', pk: `${W.teams[target].name} 공격수 끊으러 가요!`, seal: `${seal ? seal.name : ''} 봉인석 먹으러 가요!`, shrine: '신단 가자! 우리가 먹어요!' }[kind];
  G.bubble = { text, t: G.t };
  A.say(`${W.hero.name}: ${text}`, 'party');
  W.chatT = G.t;
  jaengPlan(W, 0, true);
  const near = W.alive[0].filter(b => !b.hero && (b.squad === W.squads[1] || b.squad === W.squads[0]));
  answers(W, near, '@war.follow', 2);
  document.querySelectorAll('.jaeng-cmd').forEach(k => { k.classList.add('cool'); setTimeout(() => k.classList.remove('cool'), 10000 / Math.max(1, A.settings().speed || 1)); });
}

// ------------------------------------------------ 「쟁」's spoils

/** This week's 「쟁」 for the progress: three paid a week (from Monday, as the 괴력난신), then practice. */
export function jaengState(pr, week = gwoeWeek()) {
  const s = pr.bosspk = pr.bosspk || { week, played: 0, paid: 0, won: 0, last: 0, best: null, total: 0 };
  if (s.week !== week) { s.week = week; s.paid = 0; }
  return s;
}
export const JAENG_PAID = 3;

/**
 * The spoils (design §8), by the guild's place and the hero's own tier (S..C, its contribution
 * against its role's middle, whatever the place): 레이드주화 10 × the boss's rung × 1 / 0.6 / 0.4, the
 * week's 사신수 성물 3 / 2 / 1 + tier (겁화의 파편 until its own raid is won, as the 대항전), gold
 * 2500 / 1500 / 1000 + 700 a tier; the first guild's boss chest (a piece of the boss's raid set
 * half the time, a costume a third) when the boss fell; the last blow's chest (+20 coins and a
 * 성물). Practice past three a week pays nothing.
 */
function jaengRewards(W, place, tier) {
  const G = A.G(), pr = A.progress();
  const st = jaengState(pr);
  st.played = (st.played || 0) + 1;
  st.total = (st.total || 0) + 1;
  if (place === 0) st.won = (st.won || 0) + 1;
  if (W.lastTeam === 0) st.last = (st.last || 0) + 1;
  if (!st.best || 'SABC'.indexOf(tier) < 'SABC'.indexOf(st.best)) st.best = tier;
  if (W.practice || st.paid >= JAENG_PAID) { A.saveProgress(); return { practice: true }; }
  st.paid++;
  const tierN = { S: 4, A: 3, B: 2, C: 1 }[tier];
  const lv = G.level;
  const out = { coins: Math.round(10 * lv * [1, 0.6, 0.4][place]), gold: [2500, 1500, 1000][place] + tierN * 700, items: [] };
  const sinsu = W.week.sinsu, gate = (A.SINSU_GATE[sinsu] || [])[0];
  out.matId = !gate || (pr.raids || {})[gate] ? sinsu : 'kalpa';
  out.mats = [3, 2, 1][place] + tierN;
  if (W.lastTeam === 0) { out.coins += 20; out.mats += 1; out.lastChest = true; }
  pr.coins = (pr.coins || 0) + out.coins;
  pr.gold = (pr.gold || 0) + out.gold;
  pr.mats = pr.mats || {};
  pr.mats[out.matId] = (pr.mats[out.matId] || 0) + out.mats;
  if (place === 0 && W.bossDead) {
    out.chest = true;
    // A piece of the raid's set the hero lacks (any when it has all), half the time.
    if (Math.random() < 0.5) {
      const b = A.bag(G.cls);
      const set = A.raidSet(W.raidId, G.cls.id).map(([kind, name]) => ({ kind, name, tier: A.raidTier(W.raidId, G.cls.id, kind) }));
      const missing = set.filter(g => !b.includes(`${g.kind}:${g.tier}`));
      const pool = missing.length ? missing : set;
      if (pool.length) {
        const g = pick(pool);
        A.pickGear({ kind: g.kind, tier: g.tier });
        out.items.push(g.name);
      }
    }
    if (Math.random() < 0.3) { dropCostume([1, 2], '쟁 보스 상자'); out.items.push('코디'); }
  }
  A.saveProgress();
  return out;
}

function showJaengResult(W) {
  const G = A.G(), r = W.result, box = document.getElementById('war-result');
  document.body.classList.remove('jaeng'); // (the command keys go with the fight)
  const won = r.place === 0;
  const hud = n => (img(n) ? `assets/hud/${n}.png` : '');
  const medal = (label, value, icon) => `<div class="wr-medal">${hud('ui_icon_medal01') ? `<img class="wr-mbg" src="${hud('ui_icon_medal01')}" alt="">` : ''}
    ${icon ? `<img class="wr-mic" src="${icon}" alt="">` : ''}<b>${label}</b><span>${value}</span></div>`;
  const rw = r.rewards || {};
  const all = W.bossMax || 1;
  const rows = W.rank.map((t, i) => {
    const q = W.pts[t];
    return `<tr class="t${t}${t === 0 ? ' me' : ''}"><td>${i + 1}위</td><td>${W.teams[t].name}${W.lastTeam === t ? ' ⚔막타' : ''}</td><td>${Math.round(W.score[t])}</td>
      <td>${Math.round(W.bossDmg[t] / all * 100)}%</td><td>${Math.round(q.boss)}</td><td>${Math.round(q.last)}</td><td>${Math.round(q.seal)}</td><td>${Math.round(q.pk)}</td><td>${Math.round(q.cut)}</td><td>${Math.round(q.mob)}</td></tr>`;
  }).join('');
  const medals = rw.practice ? '<div class="wr-sub">연습전: 이번 주 보상 3회를 모두 받았습니다 (월요일에 초기화)</div>'
    : `<div class="wr-medals">${medal('레이드주화', '+' + rw.coins, '')}${medal(A.MATS[rw.matId] ? A.MATS[rw.matId].name : '성물', '+' + rw.mats, A.matPicture ? A.matPicture(rw.matId) : '')}${medal('전', '+' + (rw.gold || 0).toLocaleString(), '')}${medal('등급', r.tier, '')}</div>
      <div class="wr-sub">${rw.chest ? `보스 상자: ${rw.items.length ? rw.items.join(', ') : '꽝 (다음 기회에)'}, ` : ''}${rw.lastChest ? '막타 상자: 레이드주화 +20, 성물 +1, ' : ''}<small>주화 10×${G.level}×${[1, 0.6, 0.4][r.place]}, 성물 ${[3, 2, 1][r.place]}+등급, 전 ${[2500, 1500, 1000][r.place]}+등급×700</small></div>`;
  box.innerHTML = `<div class="wr-title${r.place === 1 ? ' silver' : ''}" style="${hud('ui_ink_nine') ? `background-image:url(${hud('ui_ink_nine')})` : ''}">${won ? '쟁탈 1위' : `${r.place + 1}위`}</div>
    <div class="wr-stage" style="${hud('ui_light02') ? `background-image:url(${hud('ui_light02')})` : ''}">
      <img class="wr-hero" src="${heroShot(G) || A.heroPicture(G.cls)}" alt="">
      ${(jArt => (jArt && hud(jArt) ? `<img class="wr-flag${jArt.startsWith('ui_img_rank') ? ' rank' : ''}" src="${hud(jArt)}" alt="">` : ''))(resultArt(won, r.place + 1))}</div>
    <div class="wr-sub">${W.def.title}<br>${r.why}<br>${W.hero.title ? `${titleHtml(W.hero.title, true)} ` : ''}내 기여: 문파 ${r.rank}위, ${ROLES[W.role].name}, 등급 <b class="wr-tier">${r.tier}</b> <small>(문파 중간의 ×${r.tierK.toFixed(2)}${W.afkT > 1 ? `, 자리비움 ${Math.round(W.afkT)}초` : ''})</small></div>
    <table class="jr-guilds"><tr><th>순위</th><th>문파</th><th>점수</th><th>보스 몫</th><th>보스</th><th>막타</th><th>봉인</th><th>대인</th><th>끊기</th><th>부하</th></tr>${rows}</table>
    ${momentsHtml(W)}${leagueHtml(r.league)}
    ${medals}
    ${tables(W, r.rows)}
    <div class="row wr-acts" style="justify-content:center;display:flex;gap:8px"><button class="btn" id="wr-again">다시 출전</button><button class="btn" id="wr-town">마을로</button></div>`;
  heroLookShot(G, box);
  document.getElementById('wr-town').onclick = () => leaveWar(false);
  document.getElementById('wr-again').onclick = () => leaveWar(true);
  A.showScreen('war-result');
  medalReveal(box, r.tier);
}

// ---------------------------------------------------------------- 장안성 쟁탈전 (2026-12-16, 통합 대항전 자리)
// (사용자 2026-12-16 "자동만 켜도 1~2위, AI랑 싸우는 느낌, 맵 비좁음": scratchpad warplan/design.md)
// 연의 장안성(tools/yeon_war.py 'jangan', 156x156): 네 문파가 동서남북 성문 밖 진영에서 시작한다(우리 자리는 매판 추첨).
//  1국면 외성 보급지: 성벽과 해자 사이 보급지 여섯 곳, 곳마다 효과가 다르다. 자기 진영에서 보급지로 이어져야 효과가 온전하고(이어짐),
//        끊기면 고립(효과와 점수 절반). 150초가 지나거나 한 문파가 넷을 쥐면 2국면.
//  2국면 해자 다리: 내궁으로 드는 다리 넷에 봉인석. 봉인석은 문파마다 따로 깨야 그 문파만 그 다리로 들어간다(W.sealPass).
//        중립 영수가 예고 10초 뒤 나타나고, 잡은 문파가 여의주를 든다.
//  3국면 옥좌: 처음 내궁에 든 문파가 나오면 시작. 옥좌의 원을 혼자 3초 서면 차지, 적 없이 내리 지키면 승리(60초, 5분부터 줄어 7분 반에 30초).
//        여의주를 옥좌 앞 제단에 바치면 큰 점수. 90초 뒤 남은 봉인이 모두 풀린다.
//  시간이 끝나면 점수(보급지 비선형, 처치, 봉인석, 봉헌, 옥좌)로 순위.
// 모든 문파가 같은 규칙: 사기, 부활(이어진 보급지, 죽을수록 길게, 부활권), 패왕의 표식(연합은 둘까지), 역전 현상금. 숨긴 영웅 배율 없음.
const GRAND = { time: 480, campR: 3, carrySlow: 0.8, gateSec: 28, altarR: 2.8 };
const GRAND_GUILDS = [['청운', '#7cf08a'], ['흑월', '#ff7a6a'], ['백야', '#c88aff'], ['창천', '#6ab8ff']];
const JANGAN = {
  // (camps: the road before each of the four outer gates, tools/yeon_war.py SHUT keeps only it outside the wall)
  // (북문 진영은 성문 바로 앞이 아니라 서쪽 해자길로 18칸 비켜: 문 앞이면 옥좌까지 73칸, 남문 98칸과 34% 차이였다. 이제 87 · 94 · 98 · 89칸)
  camps: [[56, 8], [147, 68], [74, 143], [8, 68]], campName: ['북문', '동문', '남문', '서문'], campDir: ['북쪽', '동쪽', '남쪽', '서쪽'],
  posts: [
    { id: 'nm', name: '북쪽 망루', short: '망루', at: [74, 29], fx: 'watch' },
    { id: 'nw', name: '서북 대장간', short: '대장간', at: [37, 25], fx: 'forge' },
    { id: 'wm', name: '서쪽 병영', short: '병영', at: [30, 67], fx: 'barracks' },
    { id: 'sm', name: '남쪽 창고', short: '창고', at: [76, 95], fx: 'store' },
    { id: 'se', name: '동남 약방', short: '약방', at: [109, 106], fx: 'herb' },
    { id: 'em', name: '동쪽 마구간', short: '마구간', at: [115, 57], fx: 'stable' },
  ],
  // (the ring of the outer yard, and each camp's two posts: a post holds on while a chain of ours runs to it from the camp)
  ring: ['nm', 'nw', 'wm', 'sm', 'se', 'em'],
  campLinks: [['nm', 'nw'], ['em', 'se'], ['sm', 'se'], ['wm', 'nw']],
  // (the moat's four bridges into the palace: every open tile of the wall's gap in rect is the 봉인석's; front outside, inner inside)
  seals: [
    { id: 'n', name: '북쪽 다리', rect: [51, 36, 97, 37], front: [74, 32], inner: [74, 40] },
    { id: 'e', name: '동쪽 다리', rect: [98, 38, 98, 73], front: [101, 56], inner: [95, 56] },
    { id: 's', name: '남쪽 다리', rect: [51, 74, 97, 75], front: [74, 78], inner: [74, 71] },
    { id: 'w', name: '서쪽 다리', rect: [50, 38, 50, 73], front: [47, 57], inner: [53, 57] },
  ],
  palace: [51, 38, 97, 73],
  throne: [74, 55], altar: [74, 64], beastSpots: [[37, 102], [124, 88], [123, 37], [39, 52]],
  capR: 2.4, capSec: 6, p1: 150, p1Posts: 4, sealHp: 9, allOpen: 90,
  throneR: 2.8, takeSec: 3, leaveSec: 3, holdNeed: 60, holdMin: 30, shrink: [300, 450], thronePts: 2,
  offerR: 1.6, offerSec: 3, offerPts: 130, pickSec: 1, beastAt: [20, 60], beastWarn: 10, beastHp: 34, beastHit: 0.06,
  postPts: 0.25, postExp: 1.5, killPts: 1, sealPts: 40, bossPts: 6, bounty: 3, bountyPost: 15,
  morale: { start: 50, atk: 0.15, taken: 0.08, low: 15 },
  rise: { base: 4, per: 0.8, cap: 15, barracks: 0.7, tickets: 3 },
  mark: { lead: 1.1, gap: 20, from: 90, k: 1.2, off: 10 },
  heroCapK: 1, heroCrowd: 0, heroCut: 0.2, throneFocus: 4, bossFocus: 2.5, regroup: 0.35,
};
// 보급지의 효과 (이어진 곳만 온전하게, 고립되면 절반): 모든 문파 같다.
const POST_FX = {
  watch: { name: '망루', desc: '받는 피해 -6%, 적 위치 보임', taken: 0.94 },
  forge: { name: '대장간', desc: '공격 +8%', atk: 1.08 },
  barracks: { name: '병영', desc: '부활 시간 -30%', rise: 0.7 },
  store: { name: '창고', desc: '봉인석 피해 +25%', seal: 1.25 },
  herb: { name: '약방', desc: '초마다 체력 1% 회복', heal: 0.01 },
  stable: { name: '마구간', desc: '이동 +8%', move: 1.08 },
};
// 성격 (AI 문파마다 하나; 우리 문파의 자동 지휘는 plain: 책략을 쓰지 않는 평범한 지휘관).
const PERSONAS = {
  assault: { name: '맹공', ploys: 2, retreat: 0.14, beast: 0.4 },
  gain: { name: '실리', ploys: 2, retreat: 0.3, beast: 0.9 },
  scheme: { name: '책사', ploys: 3, retreat: 0.22, beast: 0.6 },
  plain: { name: '평범', ploys: 0, retreat: 0.22, beast: 0.5 },
};
// 대책략: 준비하는 동안 머리 위와 미니맵에 보이고, 시전자를 쓰러뜨리거나 그 곁을 수로 누르면 끊긴다.
const PLOYS = {
  fire: { name: '화공', prep: 16, r: 3, sec: 8, dps: 0.07 },
  raid: { name: '기습', prep: 15 },
  smash: { name: '성문 파쇄', prep: 18, cut: 0.35 },
  rally: { name: '결집', prep: 15, sec: 20, atk: 1.15, taken: 0.9 },
};
const PLOY = { r: 3, press: 3, heroMove: 4, heroN: 2, cd: 25, breakPts: 10, donePts: 8 };
const GRAND_MATS = ['sinsu_cheong', 'sinsu_baekho', 'sinsu_jujak', 'sinsu_hyeonmu'];
/** 사신 옥새 조각 (장안성 쟁탈전의 보상): 순위, 등급, 내 손(봉헌, 봉인석, 책략 끊기 3까지), 성주(1위)면 규칙 보너스. */
const GRAND_SEALS = { place: [0, 12, 7, 4, 2], tier: { S: 3, A: 2, B: 1, C: 0 }, handMax: 3, rule: 2 };
function grandSeals(W, place, tier, lord = null) {
  const S = W.stat, hand = S.offers.filter(x => x.hero).length + S.gates.filter(x => x.hero).length + (S.ployBreaks || []).filter(x => x.hero).length;
  return (GRAND_SEALS.place[place] || 0) + (GRAND_SEALS.tier[tier] || 0) + Math.min(GRAND_SEALS.handMax, hand) + (place === 1 && W.rule ? GRAND_SEALS.rule : 0);
}
/** 리그 점수, 순위대로. */
const GRAND_PLACE = [0, 40, 12, -8, -20];
const GRAND_MAP = JANGAN; // (가이드가 읽는 이름)
/** The hero's 전장 각인 value (warperks.js; 0 when the gear has none). */
const perk = key => { const G = A.G(); return clamp(warPerk(G && G.player && G.player.gear, key) || 0, 0, 1); };

function portalStep() { return false; }
function portalWay(W, o) { return o; }
/** 「쟁」 and 장안성: no blow into or out of a camp. */
function campSafe(W) { return !!(W && (W.jaeng || W.grand)); }
function grandCmdOn() { return 1; }
/** The hero's 전장 각인 on a blow (War.scale, after the cap): a cut-off post's guard, a 문파장 or 맞수, a 봉인석. */
function grandPerkK(W, e) {
  if (!e) return 1;
  let k = 1;
  if (e.seal) return 1 + perk('gateDmg');
  if (e.boss || e.rival) k *= 1 + perk('leaderDmg');
  if (e.team >= 0 && W.jg.posts.some(q => q.owner === e.team && !q.link && hypot(q.x - e.tx, q.y - e.ty) <= 6)) k *= 1 + perk('isoDmg');
  return k;
}
/** The AI's eye on a foe in 장안성 (pickFoe): the low first, the mark for its union, the leader's guild, the hero for the 맹공. */
function grandFoeS(W, b, e) {
  const J = W.jg, k = e.hero ? A.G().player.hp / Math.max(1, A.G().player.maxHp) : hpk(e);
  let s = -(1 - k) * 2;
  if (J.mark >= 0 && e.team === J.mark && J.union.includes(b.team)) s -= 2.5;
  if (J.lastLead >= 0 && e.team === J.lastLead && e.team !== b.team) s -= 0.6;
  if (e.hero && W.teams[b.team].persona === 'assault') s -= 1;
  // (문파장 견제: 어느 문파든 문파장은 다른 문파가 먼저 노린다. 영웅은 우리 문파의 문파장. 하나였던 0.5로는 영웅 문파가 자동으로도 열에 일곱 1위)
  if (e.boss || (e.hero && !W.aiOnly)) s -= JANGAN.bossFocus;
  // (옥좌 주인 견제: 옥좌 위의 그 문파를 다른 문파 모두가 먼저 친다. 어느 문파든 같다)
  if (J.throne.owner === e.team && e.team !== b.team && hypot(e.tx - W.altar[0], e.ty - W.altar[1]) <= JANGAN.throneR + 3) s -= JANGAN.throneFocus;
  return s;
}

function grandSetup() {
  const G = A.G();
  const { def, role } = pendingWar;
  const M = A.M(), mp = M.ywar[def.map || def.id];
  const ids = [0, 1, 2, 3];
  const W = G.war = newWar(mp, {
    def, mode: 'grand', grand: true, teamIds: ids, role, side: 'atk', left: def.time, score: [0, 0, 0, 0],
    gphase: 'post', holdT: [0, 0, 0, 0], holdBest: [0, 0, 0, 0], overtime: 0, portal: null,
    stat: { gates: [], picks: [], drops: [], offers: [], steals: [], posts: [], ploys: [], ployBreaks: [], duels: [], tickets: [], returns: 0, carrierKills: [0, 0, 0, 0], heroCarry: 0, heroPicks: 0, heroOffers: 0, focus: 0, peel: 0, dives: 0, vulture: 0 },
    diag: warDiag({ friendly: 0, orders: {} }),
    looks: pendingWar.looks || {},
  });
  G.bossDue = false;
  G.hunt = null;
  W.countdown = 4;
  G.events = [];
  const p = G.player, best = A.best()[G.cls.id];
  const start = Math.max(A.raidStart(best), 22);
  p.lvl = start;
  W.startLvl = start;
  p.next = A.xpFor(start);
  G.pendingLevels = 0;
  G.firstCard = false;
  A.applyBuild(start);
  const fit = (p.gyeoks || []).filter(g => gyeokRoles(g).has(role)).length;
  W.roleK = 1 + 0.08 * Math.min(3, fit);
  W.fit = fit;
  if (role === 'tank') { p.maxHp = Math.round(p.maxHp * 1.35 * W.roleK); p.hp = p.maxHp; }
  if (role === 'dps') W.heroDmgK = 1.15 * W.roleK;
  W.U = (6 + 1.2 * p.lvl) * Math.sqrt(Math.max(1, p.gearPower || 1));
  W.refHp = W.U * 22;
  W.tier = A.promo ? A.promo(G.cls.id) : 0;
  W.foeK = window.__warFoeK || foeKOf(heroCpNow(G), 'grand');
  W.heroArmorK = Math.sqrt((20 + Math.min(46.7, Math.max(0, (p.armor || 0) + 2 * ((G.passives && G.passives.armor) || 0)))) / 20);
  // The camps by lot (ours drawn already at the start, for its pieces: pendingWar.camp).
  const order = shuffled([0, 1, 2, 3]);
  const mine = window.__grandCamp !== undefined ? window.__grandCamp : pendingWar.camp;
  if (mine >= 0) { order.splice(order.indexOf(mine), 1); order.unshift(mine); }
  const pers = shuffled(['assault', 'gain', 'scheme']);
  if (window.__jgTune) for (const k in window.__jgTune) JANGAN[k] = window.__jgTune[k]; // (test: balance runs)
  if (window.__jgPers) for (const k in window.__jgPers) Object.assign(PERSONAS[k], window.__jgPers[k]);
  W.teams = ids.map(i => ({ id: i, name: GRAND_GUILDS[i][0], color: GRAND_GUILDS[i][1], cmd: null, squads: [], spawn: snap(W, ...JANGAN.camps[order[i]]), camp: order[i], kills: 0, troops: [], persona: i === 0 ? (window.__grandMine || pick(pers)) : (window.__grandPersonas || pers)[i - 1] }));
  W.altar = snap(W, ...JANGAN.throne);
  const J = W.jg = {
    phase: 1, phaseT: 0, sec: 0, posts: [], throne: { owner: -1, holdT: 0, prog: 0, progTeam: -1, emptyT: 0, contest: false },
    altar: snap(W, ...JANGAN.altar), pearl: { state: 'none', x: 0, y: 0, by: null, prog: 0, progTeam: -1, offer: 0 }, beast: null, beastDue: 0,
    morale: [50, 50, 50, 50], tickets: ids.map(() => JANGAN.rise.tickets), mark: -1, union: [], markOff: 0, markT: 0,
    ploys: [], ployLeft: ids.map(t => (t === 0 ? 2 : PERSONAS[W.teams[t].persona].ploys)), ployCd: [30, 40, 40, 40], fires: [], rally: [0, 0, 0, 0],
    sc: ids.map(() => ({ post: 0, kill: 0, seal: 0, offer: 0, throne: 0, bounty: 0, ploy: 0 })), heroPts: 0, heroStreak: 0, heroStreakT: -9,
    cmd: null, calls: ids.map(() => null), deaths: new Map(), inside: [false, false, false, false], allOpenAt: 0, lastLead: -1,
  };
  W.morale = J.morale;
  J.posts = JANGAN.posts.map(q => ({ ...q, x: snap(W, ...q.at)[0], y: snap(W, ...q.at)[1], owner: -1, prog: 0, progTeam: -1, link: false, contest: false, since: 0 }));
  // 봉인석: a body each, its own life for each guild (hpT), shut to a guild until it breaks it (W.gateCell, W.sealPass).
  W.gateCell = new Uint8Array(W.map.cols * W.map.rows);
  W.sealPass = new Uint8Array(JANGAN.seals.length);
  W.gates = JANGAN.seals.map((s, i) => {
    const cells = [], [rx0, ry0, rx1, ry1] = s.rect;
    for (let y = ry0; y <= ry1; y++) for (let x = rx0; x <= rx1; x++) if (W.map.walk[y * W.map.cols + x]) cells.push([x, y]);
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const hp = W.refHp * JANGAN.sealHp;
    const front = snap(W, ...s.front), inner = snap(W, ...s.inner);
    const b = {
      war: true, gate: true, seal: true, team: -1, i, id: s.id, name: s.name, hpT: [hp, hp, hp, hp], maxHp: hp, cells,
      x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), front, inner, doors: 1,
      tx: front[0], ty: front[1], m: { h: 60 }, scale: 1, stats: blankStats(), hitBy: new Map(), flash: 0, dead: false, downT: 0, capSecT: [-1, -1, -1, -1], capUsedT: [0, 0, 0, 0], passT: [0, 0, 0, 0],
    };
    // (the hero's spells strike it as any foe: game.js takes from its hp, which is ours)
    // (영웅의 기술은 game.js가 hp에서 바로 뺀다: 그 몫도 sealHit의 초당 상한을 거치게. 상한 없이 깎여 우리 문파만 다리를 먼저 열던 것)
    Object.defineProperty(b, 'hp', { get() { return this.hpT[0]; }, set(v) { const d = this.hpT[0] - v; if (d > 0) sealHit(W, W.hero, this, d); else this.hpT[0] = v; }, enumerable: true });
    b.x = (b.x0 + b.x1 + 1) / 2 * TILE; b.y = (b.y0 + b.y1 + 1) / 2 * TILE + TILE / 2 - 6;
    for (const [x, y] of cells) W.gateCell[y * W.map.cols + x] = i + 1;
    return b;
  });
  W.gateKey = '0000';
  W.relic = { state: 'none', by: null, team: -1, owner: -1 }; // (the 여의주 as the old treasure for the outside readers: carrier, focus)
  W.hero = {
    id: 0, hero: true, team: 0, name: meName(G.cls.name), role, cls: G.cls, tx: 0, ty: 0, x: 0, y: 0, hp: 1, maxHp: 1, dead: false,
    stats: blankStats(), hitBy: new Map(), m: { h: 46 }, scale: 1, aliveT: 0,
  };
  heroTo(...W.teams[0].spawn);
  const size = window.__grandSize || def.size;
  const aiOnly = !!window.__grandAiOnly;
  for (const team of ids) {
    for (let s = 0; s < def.squads; s++) {
      const sq = { id: s, team, name: `${s + 1}분대`, members: [], leader: null, order: null, target: null, said: -9, focusT: 0 };
      W.squads.push(sq);
      W.teams[team].squads.push(sq);
      const plan = ['tank', 'healer', 'dps', s === 1 ? 'support' : 'dps', s === 0 ? 'support' : 'dps'].slice(0, size);
      if (team === 0 && s === 1 && !aiOnly) plan.splice(plan.indexOf(role) >= 0 ? plan.indexOf(role) : plan.length - 1, 1);
      for (const r of plan) sq.members.push(mkFighter(W, team, r, sq));
      sq.leader = sq.members.find(m => m.role === 'tank') || sq.members[0];
      sq.leader.leader = true;
    }
  }
  if (aiOnly) { G.dead = true; W.heroOut = true; W.heroBack = 0; W.aiOnly = true; p.tx = p.ty = -20; p.x = p.y = -20 * TILE; }
  W.squads[1].members.push(W.hero);
  W.hero.squad = W.squads[1];
  applyPersonas(W);
  // 문파장: each guild's strongest (its 맞수, fieldPlan: about the hero's 전투력 or over); ours is the hero (or its strongest, aiOnly).
  for (const t of ids) {
    const T = W.teams[t], own = W.bodies.filter(b => b.team === t && b.cls && !b.hero);
    const top = t === 0 && !aiOnly ? W.hero : own.slice().sort((a, c) => (c.cp || 0) - (a.cp || 0))[0];
    T.boss = top;
    if (top && !top.hero) top.boss = true;
    // 후퇴 임계값: each by its guild's way and its own nerve (a few 광전사, a few 겁쟁이).
    const base = PERSONAS[T.persona].retreat;
    for (const b of own) { const r = Math.random(); b.retreatK = r < 0.08 ? 0.04 : r > 0.92 ? 0.45 : clamp(base + rnd(-0.1, 0.12), 0.05, 0.45); }
  }
  for (const b of W.bodies) {
    placeBody(W, b, W.teams[b.team].spawn);
    listOf(b.team).push(b);
  }
  W.alive = ids.map(t => W.bodies.filter(b => b.team === t));
  jaengLists(W);
  for (const t of ids) grandPlan(W, t, true);
  endgameSetup(W);
  const T0 = W.teams[0];
  A.say(`[${def.name}] ${W.teams.map(t => `${t.name}(${JANGAN.campName[t.camp]})`).join(', ')}. 우리는 ${JANGAN.campName[T0.camp]} 밖 진영. 역할: ${ROLES[role].name}`, 'sys');
  A.say(`[장안성] 보급지 잇기, 다리 봉인석 파쇄, 내궁 옥좌 수호. 문파장은 모두의 표적, 쓰러뜨리면 +${JANGAN.bossPts}점.`, 'sys');
  if (fit) A.say(`역할에 맞는 격 ${fit}개: ${ROLES[role].name} 효과 +${Math.round((W.roleK - 1) * 100)}%`, 'sys');
  A.later(1.1, () => { if (A.G() && A.G().war === W && !W.over) A.banner(`${def.name}: ${JANGAN.campName[T0.camp]}에서`); });
  openTalk(W);
  const btn = document.getElementById('war-sb-btn');
  if (btn) btn.hidden = false;
  document.body.classList.remove('jaeng');
  document.body.classList.remove('raidfight'); document.body.classList.add('war', 'grand');
  W.idle = pendingWar.idle;
  warmLooks(W);
  guideReady(W);
}

// ------------------------------------------------ 보급지
const postOf = (W, id) => W.jg.posts.find(q => q.id === id);
/** Which posts of each guild run to its camp by a chain of its own (이어짐); the rest are cut off (고립). */
function postLinks(W) {
  const J = W.jg, ring = JANGAN.ring;
  for (const q of J.posts) q.link = false;
  for (const t of W.teamIds) {
    const seen = new Set(), todo = JANGAN.campLinks[W.teams[t].camp].filter(id => postOf(W, id).owner === t);
    while (todo.length) {
      const id = todo.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      postOf(W, id).link = true;
      const i = ring.indexOf(id);
      for (const n of [ring[(i + 1) % ring.length], ring[(i + ring.length - 1) % ring.length]]) if (postOf(W, n).owner === t && !seen.has(n)) todo.push(n);
    }
  }
}
/** The strength of a post effect for a guild: 1 linked, 0.5 cut off, 0 not held (the most of any of its posts of that kind). */
function fxOf(W, team, fx) {
  if (!W.jg) return 0;
  let k = 0;
  for (const q of W.jg.posts) if (q.owner === team && q.fx === fx) k = Math.max(k, q.link ? 1 : 0.5);
  return k;
}
const fxK = (W, team, fx, key) => 1 + ((POST_FX[fx][key] || 1) - 1) * fxOf(W, team, fx);
function postTick(W, dt) {
  const J = W.jg;
  for (const q of J.posts) {
    const n = grandNear(W, q.x, q.y, JANGAN.capR), here = W.teamIds.filter(t => n[t] > 0);
    q.contest = here.length > 1;
    if (here.length !== 1) { if (!here.length) q.prog = Math.max(0, q.prog - dt * 0.15); continue; }
    const t = here[0];
    if (q.owner === t) { q.prog = 0; q.progTeam = -1; continue; }
    if (q.progTeam !== t) { q.progTeam = t; q.prog = 0; }
    // (more of the guild in the ring, quicker, twice at most; a cut-off post falls quicker; the hero's 청룡 각인)
    const heroOn = t === 0 && heroIn(W, q.x, q.y, JANGAN.capR);
    q.prog += dt / JANGAN.capSec * Math.min(2, 1 + 0.25 * (n[t] - 1)) * (q.owner >= 0 && !q.link ? 1.5 : 1) * (q.owner >= 0 ? 0.6 : 1) * (heroOn ? 1 + perk('capSpeed') : 1);
    if (q.prog >= 1) postTake(W, q, t, heroOn);
  }
}
function postTake(W, q, t, heroOn) {
  const J = W.jg, was = q.owner, name = W.teams[t].name;
  q.owner = t; q.prog = 0; q.progTeam = -1; q.since = W.t;
  postLinks(W);
  W.stat.posts.push({ t: Math.round(W.t), id: q.id, team: t, from: was, hero: !!heroOn });
  moraleAdd(W, t, 8, null);
  if (was >= 0) moraleAdd(W, was, -6, null);
  for (const b of W.alive[t]) if (!b.gate && hypot(b.tx - q.x, b.ty - q.y) <= JANGAN.capR + 1) credit(b, 'obj', 25);
  if (heroOn) J.heroPts += 10;
  // 역전 현상금: the last guild takes a post of the first's.
  const ord = W.teamIds.slice().sort((a, c) => W.score[c] - W.score[a]);
  if (was >= 0 && was === ord[0] && t === ord[3] && W.t > 60) bountyPay(W, t, JANGAN.bountyPost, `${q.short} 탈환`);
  moment(W, `${name}, ${q.name} 점령`, t, { kind: 'post', hero: !!heroOn });
  if (t === 0) A.banner(`${q.name} 점령`);
  else if (was === 0) A.banner(`${q.name} 빼앗김`);
  A.say(`[보급지] ${name} ${q.name} 점령 (${POST_FX[q.fx].desc})${was >= 0 ? `, ${W.teams[was].name}에게서` : ''}`, t === 0 ? 'sys' : was === 0 ? 'warn' : 'sys');
  for (const tt of W.teamIds) if (tt !== t) grandPlan(W, tt, false);
}

// ------------------------------------------------ 봉인석
/** A guild may go through a bridge (its 봉인석 broken by it, or all seals gone). */
const sealOpen = (W, g, team) => !!(W.sealPass && (W.sealPass[g.i] >> team) & 1);
function grandGatesChanged(W) {
  W.gateKey = Array.from(W.sealPass).join('.');
  W.flow.clear();
}
function gateFallen(W) { return W.jg && W.jg.phase >= 2; }
/** The bridge a guild goes for: its plan's, else the nearest by the paths from its camp it has not broken. */
function grandGateOf(W, team) {
  const P = W.gplans && W.gplans[team];
  if (P && P.gate && !sealOpen(W, P.gate, team)) return P.gate;
  const sp = W.teams[team].spawn;
  let best = null, bd = 1e9;
  for (const g of W.gates) {
    if (sealOpen(W, g, team)) continue;
    const f = flowTo(W, g.front[0], g.front[1], team), v = f[sp[1] * W.map.cols + sp[0]];
    const d = (v < 0 ? 999 : v) + 10 * W.teamIds.filter(t => t !== team && W.gplans && W.gplans[t] && W.gplans[t].gate === g).length;
    if (d < bd) { bd = d; best = g; }
  }
  return best;
}
/** A blow on a 봉인석 (hit): its life for the striker's guild only, and no faster than GRAND.gateSec of one guild's blows. */
function sealHit(W, src, g, dmg) {
  const G = A.G(), t = src.team;
  if (!(t >= 0) || W.jg.phase < 2 || sealOpen(W, g, t)) return;
  const sec = Math.floor(G.t);
  if (g.capSecT[t] !== sec) { g.capSecT[t] = sec; g.capUsedT[t] = 0; }
  const k = fxK(W, t, 'store', 'seal');
  dmg = Math.min(dmg * k, g.maxHp / GRAND.gateSec * k - g.capUsedT[t]);
  if (!(dmg > 0)) return;
  g.capUsedT[t] += dmg;
  g.hpT[t] -= dmg;
  g.flash = 0.1;
  credit(src, 'dmg', dmg);
  credit(src, 'obj', dmg / W.refHp * 6);
  if (onScreen(g)) num(W, g, dmg, false);
  if (g.hpT[t] <= 0) grandGateBreak(W, src, g);
}
/** A guild through a bridge: its own passage opens, its 봉인석 points and morale. (by: who broke it; null: the seals fall of themselves) */
function grandGateBreak(W, by, g, quiet = false, team = -1) {
  const G = A.G(), J = W.jg;
  if (!g || g.beast) return g && g.beast ? beastDown(W, by, g) : undefined;
  const t = team >= 0 ? team : by && by.team >= 0 ? by.team : -1;
  if (t < 0 || sealOpen(W, g, t)) return;
  W.sealPass[g.i] |= 1 << t;
  g.hpT[t] = 0;
  g.passT[t] = W.t;
  grandGatesChanged(W);
  if (t === 0) { const at = G.enemies.indexOf(g); if (at >= 0) G.enemies.splice(at, 1); }
  if (quiet) return;
  score(W, t, 'seal', JANGAN.sealPts);
  moraleAdd(W, t, 12, null);
  if (by) credit(by, 'obj', 60);
  if (by === W.hero) J.heroPts += 20;
  W.stat.gates.push({ name: g.name, t: Math.round(W.t), team: t, hero: by === W.hero });
  const who = W.teams[t].name;
  A.herald(`${g.name} 봉인 파쇄`, `${who} 내궁으로`, t === 0 ? 'blue' : 'red', { pri: 8, snd: 'blast', shake: t === 0 ? 0.3 : 0, ms: 2200 });
  moment(W, `${who}, ${g.name} 봉인 파쇄${by === W.hero ? ' (내 일격)' : ''}`, t, { hero: by === W.hero, big: true, kind: 'gate' });
  A.say(`[봉인석] ${who} ${g.name} 봉인을 깼다. 이 다리는 ${who}에게 열렸다.`, t === 0 ? 'sys' : 'warn');
  if (A.M().fx.h_kill && onScreen(g)) A.addFx('h_kill', (g.front[0] + 0.5) * TILE, g.front[1] * TILE, { scale: 1.4 });
  grandPlan(W, t, true);
}

// ------------------------------------------------ 영수와 여의주
/** The 여의주's carrier (W.hero for the hero), or null. */
function relicBy(W) { const P = W.jg && W.jg.pearl; return P && P.state === 'carried' && P.by ? P.by : null; }
function relicAt(W) {
  const P = W.jg.pearl, b = relicBy(W);
  if (b) return b.hero ? [A.G().player.tx, A.G().player.ty] : [b.tx, b.ty];
  return [P.x, P.y];
}
function carrierOf(W, team) { const b = relicBy(W); return b && b.team === team ? b : null; }
function inAltar(W, x, y, r = GRAND.altarR) { return hypot(x - W.altar[0], y - W.altar[1]) <= r; }
function beastWarn(W) {
  const J = W.jg, spots = JANGAN.beastSpots.map(s => snap(W, ...s)), at = pick(spots);
  J.beast = { warn: W.t + JANGAN.beastWarn, x: at[0], y: at[1], body: null };
  A.herald('영수 출현 예고', `${JANGAN.beastWarn}초 뒤, 지도의 금빛 표시`, 'purple', { pri: 6, ms: 2000 });
  A.say(`[영수] ${JANGAN.beastWarn}초 뒤 가루다가 나타난다. 잡은 문파가 여의주를 든다. 옥좌 앞 제단에 바치면 ${JANGAN.offerPts}점.`, 'sys');
  moment(W, '영수 출현 예고', -1, { kind: 'beast' });
}
function beastSpawn(W) {
  const G = A.G(), J = W.jg, B = J.beast, hp = W.refHp * JANGAN.beastHp;
  const b = {
    war: true, gate: true, beast: true, team: -1, name: '가루다', tx: B.x, ty: B.y, x: (B.x + 0.5) * TILE, y: (B.y + 1) * TILE - 6, _hp: hp, maxHp: hp,
    x0: B.x, x1: B.x, y0: B.y, y1: B.y, m: { h: 110 }, scale: 1, stats: blankStats(), hitBy: new Map(), flash: 0, dead: false, atkT: 2, dmgBy: new Map(), capSec: -1, capUsed: 0,
  };
  // (영웅의 기술도 beastHit의 초당 상한을 거치게: game.js가 hp에서 바로 빼면 영웅 문파만 영수를 몇 초 만에 잡았다)
  Object.defineProperty(b, 'hp', { get() { return this._hp; }, set(v) { const d = this._hp - v; if (d > 0) beastHit(W, W.hero, this, d); else this._hp = v; }, enumerable: true });
  B.body = b;
  G.enemies.push(b);
  A.banner('영수 가루다 출현');
  A.say('[영수] 가루다 출현. 쓰러뜨리면 여의주.', 'sys');
  for (const t of W.teamIds) grandPlan(W, t, true);
}
/** A blow on the beast (hit): kept to about 25 s of one guild's whole blows; the guild that struck it most lately is in it. */
function beastHit(W, src, b, dmg) {
  const G = A.G(), sec = Math.floor(G.t);
  if (b.capSec !== sec) { b.capSec = sec; b.capUsed = 0; }
  dmg = Math.min(dmg, b.maxHp / 25 - b.capUsed);
  if (!(dmg > 0)) return;
  b.capUsed += dmg;
  b._hp -= dmg;
  b.flash = 0.1;
  b.lastHitBy = src;
  credit(src, 'dmg', dmg);
  if (onScreen(b)) num(W, b, dmg, false);
  if (b.hp <= 0) beastDown(W, src, b);
}
function beastTick(W, dt) {
  const G = A.G(), J = W.jg, B = J.beast;
  if (!B) { if (J.phase >= 2 && J.beastDue && W.t >= J.beastDue) { J.beastDue = 0; beastWarn(W); } return; }
  if (!B.body) { if (W.t >= B.warn) beastSpawn(W); return; }
  const b = B.body;
  if (b.dead) return;
  // (it strikes round itself every 2 s: those within 3 tiles)
  b.atkT -= dt;
  if (b.atkT <= 0) {
    b.atkT = 2;
    for (const t of W.teamIds) for (const e of W.alive[t]) if (!e.gate && hypot(e.tx - b.tx, e.ty - b.ty) <= 3) hit(W, b, e, W.refHp * JANGAN.beastHit * rnd(0.8, 1.2));
    if (!G.dead && heroIn(W, b.tx, b.ty, 3)) hit(W, b, W.hero, W.refHp * JANGAN.beastHit);
    if (onScreen(b) && A.M().fx.k_m_quake && fxOk()) A.addFx('k_m_quake', b.x, b.y - 10, { scale: 0.9 });
  }
}
function beastDown(W, by, b) {
  const G = A.G(), J = W.jg, P = J.pearl;
  if (b.dead) return;
  b.dead = true; b.hp = 0;
  const at = G.enemies.indexOf(b);
  if (at >= 0) G.enemies.splice(at, 1);
  const killer = by && by.team >= 0 ? by : b.lastHitBy;
  const t = killer && killer.team >= 0 ? killer.team : -1;
  if (t >= 0) { moraleAdd(W, t, 10, null); credit(killer, 'obj', 50); }
  A.herald('영수 쓰러짐', t >= 0 ? `${W.teams[t].name} 여의주` : '여의주가 떨어졌다', t === 0 ? 'gold' : 'red', { pri: 7, ms: 2000 });
  moment(W, `${t >= 0 ? W.teams[t].name + ', ' : ''}영수 처치${killer === W.hero ? ' (내 일격)' : ''}`, t, { kind: 'beast', big: true, hero: killer === W.hero });
  [P.x, P.y] = [b.tx, b.ty];
  P.state = 'ground';
  if (killer && (killer.hero ? !G.dead : !killer.dead)) pearlTake(W, killer.hero ? W.hero : killer);
  for (const tt of W.teamIds) grandPlan(W, tt, true);
}
function pearlTake(W, b) {
  const J = W.jg, P = J.pearl, t = b.team;
  P.state = 'carried'; P.by = b; P.prog = 0; P.progTeam = -1; P.offer = 0;
  b.relic = true;
  W.relic.state = 'carried'; W.relic.by = b; W.relic.team = t;
  if (b.hero) W.stat.heroPicks++;
  W.stat.picks.push({ t: Math.round(W.t), team: t, hero: !!b.hero });
  A.say(`[여의주] ${W.teams[t].name} ${b.name}${particle(b.name, '이')} 여의주를 들었다. 옥좌 앞 제단으로.`, t === 0 ? 'sys' : 'warn');
  if (b.hero) A.banner('여의주: 제단으로');
  for (const tt of W.teamIds) grandPlan(W, tt, true);
}
/** The carrier fell: the 여의주 lies where it fell. */
function relicDrop(W, f, by) {
  const G = A.G(), J = W.jg, P = J && J.pearl;
  if (!P || P.state !== 'carried' || P.by !== f) return;
  const at = f.hero ? [G.player.tx, G.player.ty] : [f.tx, f.ty];
  [P.x, P.y] = snap(W, at[0], at[1]);
  P.state = 'ground'; P.by = null; P.offer = 0; P.at = W.t;
  f.relic = false;
  W.relic.state = 'ground'; W.relic.by = null; W.relic.team = -1;
  const bt = by && by.team >= 0 ? by.team : -1;
  W.stat.drops.push({ t: Math.round(W.t), team: f.team, by: bt, hero: !!(by && by.hero) });
  if (bt >= 0) W.stat.carrierKills[bt]++;
  moment(W, `${W.teams[f.team].name} 여의주 떨어뜨림`, bt, { kind: 'drop', hero: !!(by && by.hero) || !!f.hero });
  A.say(`[여의주] ${W.teams[f.team].name} ${f.name} 쓰러짐. 여의주가 바닥에.`, f.team === 0 ? 'warn' : 'sys');
  for (const t of W.teamIds) grandPlan(W, t, true);
}
function pearlTick(W, dt) {
  const J = W.jg, P = J.pearl, G = A.G();
  if (P.state === 'ground') {
    const n = grandNear(W, P.x, P.y, 1.2), here = W.teamIds.filter(t => n[t] > 0);
    if (here.length === 1) {
      const t = here[0];
      if (P.progTeam !== t) { P.progTeam = t; P.prog = 0; }
      P.prog += dt / JANGAN.pickSec;
      if (P.prog >= 1) {
        let by = t === 0 && heroIn(W, P.x, P.y, 1.2) ? W.hero : null, bd = 9;
        if (!by) for (const b of W.alive[t]) { if (b.gate || b.hero) continue; const d = hypot(b.tx - P.x, b.ty - P.y); if (d <= 1.2 && d < bd) { bd = d; by = b; } }
        if (by) pearlTake(W, by);
      }
    } else P.prog = Math.max(0, P.prog - dt);
  } else if (P.state === 'carried') {
    const b = P.by, at = relicAt(W);
    if (b.hero ? G.dead : b.dead) return relicDrop(W, b, b.hero ? W.hero.lastHitBy : b.lastHitBy);
    if (b.hero) W.stat.heroCarry += dt;
    if (hypot(at[0] - J.altar[0], at[1] - J.altar[1]) <= JANGAN.offerR) {
      const n = grandNear(W, J.altar[0], J.altar[1], JANGAN.offerR + 1), them = W.teamIds.filter(t => t !== b.team).reduce((a, t) => a + n[t], 0);
      P.offer += dt / JANGAN.offerSec * (them ? n[b.team] / (n[b.team] + 1.5 * them) : 1);
      if (P.offer >= 1) pearlOffer(W, b);
    } else P.offer = Math.max(0, P.offer - dt);
  }
}
function pearlOffer(W, b) {
  const J = W.jg, P = J.pearl, t = b.team;
  P.state = 'offered'; P.by = null; P.offer = 0;
  b.relic = false;
  W.relic.state = 'none'; W.relic.by = null; W.relic.team = -1;
  score(W, t, 'offer', JANGAN.offerPts);
  moraleAdd(W, t, 15, null);
  credit(b, 'obj', 80);
  if (b.hero) { W.stat.heroOffers++; J.heroPts += 40; }
  W.stat.offers.push({ t: Math.round(W.t), team: t, hero: !!b.hero });
  A.herald('여의주 봉헌', `${W.teams[t].name} +${JANGAN.offerPts}점`, t === 0 ? 'gold' : 'red', { pri: 8, ms: 2400, shake: t === 0 ? 0.2 : 0 });
  moment(W, `${W.teams[t].name}, 여의주 봉헌${b.hero ? ' (내가 바침)' : ''}`, t, { kind: 'offer', big: true, hero: !!b.hero });
  for (const tt of W.teamIds) grandPlan(W, tt, true);
}

// ------------------------------------------------ 옥좌
/** The unbroken hold the throne asks now: 60 s, falling from 5:00 to 30 s at 7:30. */
function throneNeed(W) {
  const [a, b] = JANGAN.shrink;
  return JANGAN.holdNeed - (JANGAN.holdNeed - JANGAN.holdMin) * clamp((W.t - a) / (b - a), 0, 1);
}
function throneTick(W, dt) {
  const J = W.jg, T = J.throne, [x, y] = W.altar;
  if (J.phase < 3) return;
  const n = grandNear(W, x, y, JANGAN.throneR), here = W.teamIds.filter(t => n[t] > 0), o = T.owner;
  T.contest = here.length > 1;
  if (o >= 0 && n[o] > 0) {
    T.emptyT = 0;
    // (연속 유지: 다른 문파가 옥좌 위에 서 있으면 쌓인 시간이 깎인다)
    if (here.length > 1) { T.holdT = Math.max(0, T.holdT - dt); W.holdT[o] = T.holdT; }
    if (here.length === 1) {
      T.holdT += dt;
      W.holdT[o] = T.holdT;
      W.holdBest[o] = Math.max(W.holdBest[o], T.holdT);
      score(W, o, 'throne', dt * JANGAN.thronePts);
      for (const b of W.alive[o]) if (!b.gate && hypot(b.tx - x, b.ty - y) <= JANGAN.throneR) credit(b, 'obj', dt * 1.2);
      if (o === 0 && heroIn(W, x, y, JANGAN.throneR)) J.heroPts += dt;
      if (T.holdT >= throneNeed(W)) return grandEnd(W, o, `옥좌 수호 ${Math.round(T.holdT)}초`);
    }
    return;
  }
  if (o >= 0) {
    T.emptyT += dt;
    if (T.emptyT >= JANGAN.leaveSec) { A.say(`[옥좌] ${W.teams[o].name}${particle(W.teams[o].name, '이')} 옥좌를 비웠다.`, o === 0 ? 'warn' : 'sys'); T.owner = -1; T.holdT = 0; W.holdT[o] = 0; for (const t of W.teamIds) grandPlan(W, t, true); }
  }
  if (here.length === 1 && T.owner < 0) {
    const t = here[0];
    if (T.progTeam !== t) { T.progTeam = t; T.prog = 0; }
    T.prog += dt / JANGAN.takeSec * Math.min(1.6, 1 + 0.15 * (n[t] - 1));
    if (T.prog >= 1) {
      T.owner = t; T.prog = 0; T.progTeam = -1; T.holdT = 0; T.emptyT = 0;
      moraleAdd(W, t, 10, null);
      W.stat.steals.push({ t: Math.round(W.t), team: t, hero: t === 0 && heroIn(W, x, y, JANGAN.throneR) });
      A.herald('옥좌 차지', `${W.teams[t].name}, ${Math.round(throneNeed(W))}초 버티면 승리`, t === 0 ? 'gold' : 'red', { pri: 8, ms: 2200 });
      moment(W, `${W.teams[t].name}, 옥좌 차지`, t, { kind: 'throne', big: true });
      A.say(`[옥좌] ${W.teams[t].name} 옥좌 차지. 옥좌 위의 ${W.teams[t].name}${particle(W.teams[t].name, "은")} 다른 문파 모두가 먼저 노린다.`, t === 0 ? 'warn' : 'sys');
      for (const tt of W.teamIds) grandPlan(W, tt, true);
    }
  } else if (!here.length) T.prog = Math.max(0, T.prog - dt);
}

// ------------------------------------------------ 점수, 사기, 표식, 현상금
function score(W, t, what, n) {
  if (!(n > 0) || !(t >= 0)) return;
  W.score[t] += n;
  W.jg.sc[t][what] += n;
}
function moraleAdd(W, t, n, why) {
  const J = W.jg;
  if (!J || !(t >= 0)) return;
  J.morale[t] = clamp(J.morale[t] + n, 0, 100);
  if (why && t === 0) A.say(`[사기] ${why} ${n > 0 ? '+' : ''}${Math.round(n)}`, n > 0 ? 'sys' : 'warn');
}
const moraleAtk = (W, t) => 1 + JANGAN.morale.atk * (W.jg.morale[t] - 50) / 50;
const moraleTaken = (W, t) => 1 - JANGAN.morale.taken * (W.jg.morale[t] - 50) / 50;
function bountyPay(W, t, n, what) {
  score(W, t, 'bounty', n);
  const name = W.teams[t].name;
  if (W.t - (W.jg.bountySaid || -99) > 6) { W.jg.bountySaid = W.t; A.say(`[역전 현상금] ${name} ${what} +${n}점`, t === 0 ? 'sys' : 'warn'); }
}
/** The weight every blow carries in 장안성 (hit, and War.scale for the hero's): morale both ways, the posts, the 결집, the mark. */
function grandDmgK(W, src, t) {
  const J = W.jg;
  if (!J || !(src && src.team >= 0)) return 1;
  let k = moraleAtk(W, src.team) * fxK(W, src.team, 'forge', 'atk') * (J.rally[src.team] > W.t ? PLOYS.rally.atk : 1);
  if (t && t.team >= 0 && !t.gate) {
    k *= moraleTaken(W, t.team) * fxK(W, t.team, 'watch', 'taken') * (J.rally[t.team] > W.t ? PLOYS.rally.taken : 1);
    if (J.mark >= 0 && t.team === J.mark && J.union.includes(src.team)) k *= JANGAN.mark.k;
  }
  return k;
}
/** Once a second: the posts' points (by how many, not plainly), the herbs, the morale's drift, the mark, the rise tickets. */
function grandSecond(W) {
  const G = A.G(), J = W.jg;
  kingTick(W);
  // (큰 지도: 쓰러진 동안 부활할 곳의 조각을 미리 읽는다. 순간이동처럼 옮겨져 검은 칸이 잠깐 보이던 것)
  if (G.dead && !W.aiOnly && W.heroBack - G.t < 4 && bigField(W.map)) {
    const m = W.map, c = m.chunk, at = grandRiseAt(W, W.hero, W.heroDiedAt), px = (at[0] + 0.5) * TILE, py = (at[1] + 0.5) * TILE, pre = fieldPre(W.def);
    const vx = G.player.x, vy = G.player.y;
    for (const dy of [-0.5, 0.5]) for (const dx of [-0.5, 0.5]) {
      const cx = Math.floor((px + dx * c) / c), cy = Math.floor((py + dy * c) / c);
      if (cx >= 0 && cy >= 0 && cx * c < m.w && cy * c < m.h) fieldNeed(`${pre}${cx}_${cy}.${m.ext || 'png'}`, m, vx, vy);
    }
  }
  for (const t of W.teamIds) {
    let n = 0;
    for (const q of J.posts) if (q.owner === t) n += q.link ? 1 : 0.5;
    if (n > 0) score(W, t, 'post', JANGAN.postPts * Math.pow(n, JANGAN.postExp));
    // 약방: life back a second, for its guild
    const herb = fxOf(W, t, 'herb') * POST_FX.herb.heal;
    if (herb) {
      for (const b of W.alive[t]) if (!b.gate && !b.dead) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * herb);
      if (t === 0 && !G.dead) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * herb);
    }
    // morale: back toward the middle slowly; cut-off posts weigh it down
    const cut = J.posts.filter(q => q.owner === t && !q.link).length;
    if (J.sec % 5 === 0) moraleAdd(W, t, (50 - J.morale[t]) * 0.04 - cut, null);
    // 바닥난 사기: some of the guild's hurt fall back
    if (J.morale[t] < JANGAN.morale.low && J.sec % 4 === 0) for (const b of W.alive[t]) if (!b.hero && !b.gate && b.state !== 'retreat' && hpk(b) < 0.5 && Math.random() < 0.3) b.state = 'retreat';
  }
  // 패왕의 표식: the first well ahead of the second (×1.15 and 30 points) from 1:30; the last two guilds its union (two at most).
  const ord = W.teamIds.slice().sort((a, c) => W.score[c] - W.score[a]), M = JANGAN.mark;
  const s0 = W.score[ord[0]], s1 = W.score[ord[1]];
  const on = W.t >= M.from && s0 >= s1 * M.lead && s0 - s1 >= M.gap;
  if (on && J.mark !== ord[0]) {
    J.mark = ord[0]; J.union = [ord[2], ord[3]]; J.markT = W.t; J.markOff = 0;
    const nm = W.teams[J.mark].name;
    A.herald('패왕의 표식', `${nm}. ${J.union.map(t => W.teams[t].name).join(', ')} 연합`, J.mark === 0 ? 'red' : 'gold', { pri: 7, ms: 2400 });
    A.say(`[표식] ${nm}에 패왕의 표식. ${J.union.map(t => W.teams[t].name).join(', ')} 연합이 ${nm}에게 피해 +${Math.round((M.k - 1) * 100)}%, 먼저 노린다.`, J.mark === 0 ? 'warn' : 'sys');
    moment(W, `패왕의 표식: ${nm}`, J.mark, { kind: 'mark', big: true });
    for (const t of W.teamIds) grandPlan(W, t, true);
  } else if (J.mark >= 0 && !(s0 - s1 >= M.gap / 2 && ord[0] === J.mark)) {
    J.markOff++;
    if (J.markOff >= M.off) { A.say(`[표식] ${W.teams[J.mark].name}의 표식이 걷혔다.`, 'sys'); J.mark = -1; J.union = []; }
  } else J.markOff = 0;
  if (J.mark >= 0) J.union = [ord[2], ord[3]].filter(t => t !== J.mark).slice(0, 2);
  // the lead turning over
  if (ord[0] !== J.lastLead && s0 - s1 > 5) { if (J.lastLead >= 0) moment(W, `${W.teams[ord[0]].name} 선두 (${Math.round(s0)}점)`, ord[0], { kind: 'lead' }); J.lastLead = ord[0]; }
  // 부활권 (AI): a guild's 문파장 down with long to lie, raised at once.
  for (const t of W.teamIds) {
    if (t === 0 && !W.aiOnly) continue;
    const bs = W.teams[t].boss;
    if (bs && !bs.hero && bs.dead && J.tickets[t] > 0 && bs.respawnAt - G.t > 5) useTicket(W, t, bs);
  }
}
/** A fall in 장안성 (kill, heroDown): the kill's points, the 문파장's, the bounty and the mark's, morale; how long it lies. */
function grandFall(W, f, by) {
  const G = A.G(), J = W.jg;
  if (!J) return;
  const n = (J.deaths.get(f) || 0) + 1;
  J.deaths.set(f, n);
  const ft = f.team, bt = by && by.team >= 0 && by.team !== ft ? by.team : -1;
  if (bt >= 0) {
    let pts = JANGAN.killPts;
    if (f.boss || (f.hero && !W.aiOnly)) { pts += JANGAN.bossPts; moraleAdd(W, bt, 10, null); moraleAdd(W, ft, -10, null); if (f.boss) A.say(`[문파장] ${W.teams[ft].name} 문파장 ${f.name} 쓰러짐 (${W.teams[bt].name})`, ft === 0 ? 'warn' : 'sys'); }
    else moraleAdd(W, bt, 0.6, null);
    score(W, bt, 'kill', pts);
    const ord = W.teamIds.slice().sort((a, c) => W.score[c] - W.score[a]);
    if (J.mark >= 0 && ft === J.mark && J.union.includes(bt)) bountyPay(W, bt, JANGAN.bounty, '표식 처치');
    else if (bt === ord[3] && ft === ord[0] && W.t > 60) bountyPay(W, bt, JANGAN.bounty, '선두 처치');
    if (by && by.hero) {
      J.heroStreak = W.t - J.heroStreakT < 12 ? J.heroStreak + 1 : 1;
      J.heroStreakT = W.t;
      J.heroPts += pts;
      // (백호 각인 연속 처치: 둘째부터 점수 더)
      const s = perk('streak');
      if (s && J.heroStreak >= 2) score(W, 0, 'kill', JANGAN.killPts * s * Math.min(5, J.heroStreak - 1));
    }
  }
  if (f.hero && J.ployHero) ployBreak(W, J.ployHero, -1, '시전자 쓰러짐');
}
/** How long one lies (every guild alike): 4 s, 0.8 more for each fall, 15 at most; the 병영 cuts it; the hero's 현무 각인 too. */
function grandRise(W, f) {
  const J = W.jg, R = JANGAN.rise, n = J.deaths.get(f) || 0;
  let s = Math.min(R.cap, R.base + R.per * Math.max(0, n - 1)) * fxK(W, f.team, 'barracks', 'rise');
  if (f.hero) s *= 1 - perk('respawnCut');
  return Math.max(RISE_MIN, s - gk(W, 'rise', f.team));
}
/** Where one gets up: its camp, or the post of its guild's (linked, no fight on it) nearest where it fell. */
function grandRiseAt(W, f, at) {
  const J = W.jg, sp = W.teams[f.team].spawn;
  if (!J || !at) return sp;
  let best = sp, bd = hypot(at[0] - sp[0], at[1] - sp[1]);
  for (const q of J.posts) {
    if (q.owner !== f.team || !q.link) continue;
    const foes = grandNear(W, q.x, q.y, 6).reduce((a, n, t) => a + (t === f.team ? 0 : n), 0);
    if (foes >= 2) continue;
    const d = hypot(at[0] - q.x, at[1] - q.y);
    if (d < bd) { bd = d; best = [q.x, q.y]; }
  }
  return best;
}
function useTicket(W, t, b) {
  const G = A.G(), J = W.jg;
  if (!(J.tickets[t] > 0)) return false;
  J.tickets[t]--;
  W.stat.tickets.push({ t: Math.round(W.t), team: t, hero: !!b.hero });
  if (b.hero) { W.heroBack = G.t; A.say(`[부활권] 남은 ${J.tickets[0]}장`, 'sys'); }
  else { b.respawnAt = G.t; if (t !== 0) A.say(`[부활권] ${W.teams[t].name} 문파장 ${b.name} 즉시 부활 (남은 ${J.tickets[t]})`, 'sys'); }
  return true;
}

/** Who stands within r of (x, y), counted by guild (the hero with its own). */
function grandNear(W, x, y, r) {
  const n = W.teamIds.map(() => 0);
  for (const t of W.teamIds) for (const b of W.alive[t]) if (!b.gate && hypot(b.tx - x, b.ty - y) <= r) n[t]++;
  return n;
}
const inPalace = (x, y) => { const [x0, y0, x1, y1] = JANGAN.palace; return x >= x0 && x <= x1 && y >= y0 && y <= y1; };

/** Every frame of 장안성: the phases, the posts, the seals, the beast and its pearl, the throne, the ploys, the end. */
function grandTick(W, dt) {
  const G = A.G(), J = W.jg;
  if ((W.countdown || 0) > 0 || W.over) return;
  J.phaseT += dt;
  // 1국면 → 2국면: 2:30, or a guild holding four posts.
  if (J.phase === 1 && (W.t >= JANGAN.p1 || W.teamIds.some(t => J.posts.filter(q => q.owner === t).length >= JANGAN.p1Posts))) {
    J.phase = 2; J.phaseT = 0; W.gphase = 'seal';
    J.beastDue = W.t + rnd(...JANGAN.beastAt);
    for (const g of W.gates) G.enemies.push(g);
    A.herald('2국면: 해자 다리', '봉인석을 깨면 그 다리가 열림', 'gold', { pri: 8, ms: 2600 });
    A.say('[2국면] 해자 다리 넷의 봉인석이 풀렸다. 우리 문파가 깬 다리로만 내궁에 든다.', 'sys');
    moment(W, '2국면: 해자 다리', -1, { kind: 'phase', big: true });
    for (const t of W.teamIds) grandPlan(W, t, true);
  }
  // 2국면 → 3국면: the first guild inside the palace.
  if (J.phase >= 2) {
    for (const t of W.teamIds) {
      if (J.inside[t]) continue;
      if (W.alive[t].some(b => !b.gate && inPalace(b.tx, b.ty)) || (t === 0 && !G.dead && inPalace(G.player.tx, G.player.ty))) {
        J.inside[t] = true;
        if (J.phase === 2) {
          J.phase = 3; J.phaseT = 0; W.gphase = 'throne'; J.allOpenAt = W.t + JANGAN.allOpen;
          A.herald('3국면: 옥좌', `${W.teams[t].name} 내궁 진입`, t === 0 ? 'blue' : 'red', { pri: 8, ms: 2600 });
          A.say(`[3국면] ${W.teams[t].name}${particle(W.teams[t].name, '이')} 내궁에 들었다. 옥좌를 혼자 3초 서면 차지, 내리 지키면 승리. ${JANGAN.allOpen}초 뒤 봉인이 모두 풀린다.`, 'sys');
          moment(W, `3국면: ${W.teams[t].name} 내궁 진입`, t, { kind: 'phase', big: true });
          for (const tt of W.teamIds) grandPlan(W, tt, true);
        }
      }
    }
  }
  if (J.allOpenAt && W.t >= J.allOpenAt) {
    J.allOpenAt = 0;
    for (const g of W.gates) for (const t of W.teamIds) if (!sealOpen(W, g, t)) grandGateBreak(W, null, g, true, t);
    A.banner('봉인 해제');
    A.say('[봉인] 남은 봉인이 모두 풀렸다. 모든 다리가 열렸다.', 'sys');
    for (const t of W.teamIds) grandPlan(W, t, true);
  }
  postTick(W, dt);
  beastTick(W, dt);
  pearlTick(W, dt);
  throneTick(W, dt);
  if (W.over) return;
  ployTick(W, dt);
  if (W.idle !== true) jgCmdTick(W);
  J.secT = (J.secT || 0) + dt;
  if (J.secT >= 1) { J.secT -= 1; J.sec++; grandSecond(W); }
  if (W.left <= 0) {
    const T = J.throne;
    const busy = (T.owner >= 0 && T.contest) || (J.pearl.state === 'carried' && J.pearl.offer > 0.05);
    if (busy && W.overtime < 20) {
      if (!W.otSaid) { W.otSaid = true; A.banner('연장전'); A.say('[연장] 옥좌와 제단을 두고 다투는 중이라 최대 20초 연장.', 'sys'); }
      W.overtime += dt;
      return;
    }
    const ord = rankOf(W);
    grandEnd(W, ord[0], `시간 종료, 점수 ${ord.map(t => `${W.teams[t].name} ${Math.round(W.score[t])}`).join(' : ')}`);
  }
}
/** The places by points (then the throne's holder, then kills). */
function rankOf(W) {
  const o = W.jg ? W.jg.throne.owner : -1;
  return W.teamIds.slice().sort((a, c) => (Math.round(W.score[c]) - Math.round(W.score[a])) || ((o === c ? 1 : 0) - (o === a ? 1 : 0)) || (W.teams[c].kills - W.teams[a].kills));
}
function grandEnd(W, win, why) {
  if (W.over) return;
  W.rank = [win].concat(rankOf(W).filter(t => t !== win));
  W.gphase = 'end';
  for (const P of W.jg.ploys) P.done = true;
  moment(W, `${W.teams[win].name} 우승 (${why})`, win, { big: true, kind: 'end' });
  finish(W, win, why);
}

// ------------------------------------------------ 문파의 계획 (성격마다)
/** A squad's order (kind: post, gate, throne, beast, pearl, escort, hunt, guard, regroup). */
function grandSet(W, team, q, x, y, kind, extra = {}) {
  const [sx, sy] = snap(W, x, y);
  q.order = { x: sx, y: sy, kind, obj: extra.obj || null, team: extra.team, face: extra.face || [Math.sign(W.altar[0] - sx), Math.sign(W.altar[1] - sy)], id: extra.id };
  if (W.diag) W.diag.orders[kind] = (W.diag.orders[kind] || 0) + 1;
}
/** Where a guild's fighters stand (out of camp; near a point first), or null. */
function grandCentroid(W, t, near = null, r = 12) {
  let n = 0, x = 0, y = 0;
  for (const b of W.alive[t]) {
    if (b.gate || inCamp(W, b)) continue;
    if (near && hypot(b.tx - near[0], b.ty - near[1]) > r) continue;
    x += b.tx; y += b.ty; n++;
  }
  return n ? [Math.round(x / n), Math.round(y / n), n] : null;
}
/** Steps from a guild's camp to a point (its own paths; a field kept per point and guild). */
function stepsFrom(W, team, x, y) {
  const sp = W.teams[team].spawn, f = flowTo(W, x, y, team), v = f[sp[1] * W.map.cols + sp[0]];
  return v < 0 ? 999 : v;
}
/** How much a post is worth to a guild now (its persona's eye: empty ones, cut-off ones, the leader's, the weak's, its chain). */
function postWant(W, team, q) {
  const J = W.jg, per = W.teams[team].persona, ord = W.teamIds.slice().sort((a, c) => W.score[c] - W.score[a]);
  const foes = grandNear(W, q.x, q.y, 7).reduce((a, n, t) => a + (t === team ? 0 : n), 0);
  let v;
  if (q.owner === team) v = q.contest || foes >= 2 ? 3 : 0;
  else if (q.owner < 0) v = 3;
  else {
    v = 2;
    if (!q.link) v += per === 'gain' ? 1.6 : 0.8;
    if (J.mark >= 0 && q.owner === J.mark && J.union.includes(team)) v += 1.5;
    if (per === 'scheme' && q.owner === ord[0]) v += 1.2;
    if (per === 'assault' && (q.owner === ord[3] || q.owner === 0)) v += 1;
  }
  if (!v) return 0;
  // (on its chain: next to its camp or a linked post of its own)
  const ring = JANGAN.ring, i = ring.indexOf(q.id);
  const chain = JANGAN.campLinks[W.teams[team].camp].includes(q.id) || [ring[(i + 1) % 6], ring[(i + 5) % 6]].some(id => { const o = postOf(W, id); return o.owner === team && o.link; });
  if (chain) v += 1.5;
  if (per === 'gain' && foes >= 4) v -= 2;
  return v - stepsFrom(W, team, q.x, q.y) / 30 - foes * (per === 'assault' ? 0.15 : 0.4);
}
/** A guild's leader's short call (over its head, in the chat with its name; ours in the party's line), and the arrow on the minimap. */
function teamCall(W, team, text, to, loud = false) {
  const G = A.G(), J = W.jg, prev = J.calls[team];
  if (prev && prev.text === text && G.t - prev.t < 25) { prev.to = to; return; }
  J.calls[team] = { text, to, t: G.t };
  const T = W.teams[team], bs = T.boss && !T.boss.hero && !T.boss.dead ? T.boss : (T.squads[0].leader && !T.squads[0].leader.dead ? T.squads[0].leader : null);
  if (bs) { bs.said = -9; shout(W, bs, text); }
  if (team === 0) { if (loud || G.t - (W.cmdSaid || -9) > 6) { W.cmdSaid = G.t; A.say(`[${T.name}] ${text}`, 'party'); } }
  else if (G.t - (J.foeSaid || -9) > 4) { J.foeSaid = G.t; A.say(`[${T.name}] ${text}`, 'sys'); }
}
/**
 * A guild's commander, once a second (a new plan every 6~9 s and at each turn). Its persona weighs where it goes:
 *  맹공 everyone on one point at a time, the weakest guild's and the hero's first; 실리 spread over the empty and cut-off posts,
 *  the beast and the pearl, a fight it does not need avoided; 책사 the leader's posts and its ploys; 평범 (ours, auto) between.
 * Few left standing: back to gather at its nearest linked post or camp.
 */
function grandPlan(W, team, loud = false) {
  const G = A.G(), J = W.jg, T = W.teams[team], sqs = T.squads;
  const P = (W.gplans = W.gplans || [])[team] || (W.gplans[team] = { t: 0, key: '', gate: null });
  const key = `${J.phase}:${J.pearl.state}:${J.throne.owner}:${J.mark}:${team === 0 && J.cmd ? J.cmd.kind + J.cmd.id : ''}:${J.beast && J.beast.body && !J.beast.body.dead ? 1 : 0}`;
  if (!loud && G.t < P.t && key === P.key) {
    // (between plans the pearl's escort and hunt follow it)
    const at = J.pearl.state !== 'none' && J.pearl.state !== 'offered' ? relicAt(W) : null;
    if (at) for (const q of sqs) if (q.order && (q.order.kind === 'escort' || q.order.kind === 'hunt' || q.order.kind === 'pearl')) q.order = { ...q.order, x: at[0], y: at[1] };
    return;
  }
  P.t = G.t + rnd(6, 9);
  P.key = key;
  const set = (q, x, y, kind, extra) => grandSet(W, team, q, x, y, kind, extra);
  const standing = W.alive[team].filter(b => !b.gate).length, all = sqs.reduce((a, q) => a + q.members.length, 0);
  if (standing <= all * JANGAN.regroup && W.t > 30) {
    const at = grandRiseAt(W, { team }, (grandCentroid(W, team) || T.spawn));
    for (const q of sqs) set(q, at[0], at[1], 'regroup');
    teamCall(W, team, '다 누웠다, 모여서 간다', at, loud);
    P.t = G.t + 5;
    return;
  }
  if (team === 0 && J.cmd && !W.aiOnly) return cmdPlan(W, sqs, set);
  planFree(W, team, P, set, loud);
  if (team !== 0 || W.aiOnly) ployThink(W, team);
}
function planFree(W, team, P, set, loud) {
  const J = W.jg, T = W.teams[team], sqs = T.squads, per = T.persona, A2 = W.altar;
  const posts = J.posts.map(q => [q, postWant(W, team, q)]).filter(x => x[1] > 0).sort((a, c) => c[1] - a[1]);
  const goPost = (q, list) => { for (const s of list) set(s, q.x, q.y, 'post', { id: q.id }); };
  const call = (text, to) => teamCall(W, team, text, to, loud);
  const beast = J.beast && J.beast.body && !J.beast.body.dead ? J.beast.body : null;
  const pearlC = relicBy(W), pearlG = J.pearl.state === 'ground';
  const free = sqs.slice();
  const take = n => free.splice(0, n);
  // ---- 책략 준비 중: 시전자의 분대는 그 곁을 지킨다 (홀로 서 있다 끊기고 문파장까지 잃던 것)
  const cast = J.ploys.find(x => x.team === team && !x.done && x.by && !x.hero && !x.by.dead);
  if (cast && cast.by.squad && free.includes(cast.by.squad)) { free.splice(free.indexOf(cast.by.squad), 1); set(cast.by.squad, cast.by.tx, cast.by.ty, 'guard'); }
  // ---- the pearl: ours escorted to the altar, another's hunted, one on the ground lifted
  if (pearlC && pearlC.team === team) { const at = relicAt(W); set(free.shift(), at[0], at[1], 'escort'); if (per !== 'assault') set(free.shift(), at[0], at[1], 'escort'); call('여의주 호위, 제단으로', J.altar); }
  else if (pearlC || pearlG) {
    const at = relicAt(W), d = stepsFrom(W, team, at[0], at[1]);
    if (d < 70 || per === 'gain') { for (const s of take(per === 'gain' ? 2 : 1)) set(s, at[0], at[1], pearlC ? 'hunt' : 'pearl', { obj: pearlC }); call(pearlC ? `${W.teams[pearlC.team].name} 여의주 끊어` : '여의주 줍자', at); }
  }
  // ---- the beast: by the persona's appetite and the way to it
  if (beast && free.length && Math.random() < PERSONAS[per].beast + 0.3) {
    const n = per === 'gain' ? 2 : 1;
    for (const s of take(n)) set(s, beast.tx, beast.ty, 'beast', { obj: beast });
    call('영수 잡자', [beast.tx, beast.ty]);
  }
  if (!free.length) return;
  // ---- phase 3 (inside already, or its bridge open): the throne
  const canIn = W.gates.some(g => sealOpen(W, g, team));
  if (J.phase === 3 && canIn) {
    const o = J.throne.owner;
    const keep = per === 'gain' && (o < 0 || o === team) ? 1 : 0;
    const rest = free.slice(0, free.length - keep), side = free.slice(free.length - keep);
    for (const s of rest) set(s, A2[0], A2[1], 'throne');
    if (side.length && posts[0]) goPost(posts[0][0], side);
    else for (const s of side) set(s, A2[0], A2[1], 'throne');
    call(o === team ? '옥좌 지켜' : o >= 0 ? `${W.teams[o].name} 옥좌 뺏어` : '옥좌로', A2);
    return;
  }
  // ---- phase 2 and 3 locked out: its bridge
  if (J.phase >= 2) {
    if (!P.gate || sealOpen(W, P.gate, team)) P.gate = grandGateOf(W, team);
    const g = P.gate;
    if (g) {
      const n = per === 'assault' ? free.length : per === 'gain' ? Math.max(1, free.length - 2) : Math.max(1, free.length - 1);
      const face = [Math.sign(g.inner[0] - g.front[0]), Math.sign(g.inner[1] - g.front[1])];
      for (const s of take(n)) set(s, g.front[0], g.front[1], 'gate', { obj: g, face });
      call(`${g.name} 집결`, g.front);
    }
  }
  // ---- the posts (phase 1 all of it; later the leftovers)
  if (!free.length) return;
  if (!posts.length) { for (const s of free) set(s, T.spawn[0], T.spawn[1], 'guard'); return; }
  if (per === 'assault') { goPost(posts[0][0], free); call(`${posts[0][0].name} 친다`, [posts[0][0].x, posts[0][0].y]); return; }
  if (per === 'gain') { free.forEach((s, i) => goPost((posts[i] || posts[0])[0], [s])); if (J.phase === 1) call(`${posts[0][0].short}, ${(posts[1] || posts[0])[0].short} 나눠 먹자`, [posts[0][0].x, posts[0][0].y]); return; }
  // 책사 and 평범: two on the best, the rest on the next
  goPost(posts[0][0], free.slice(0, 2));
  if (free.length > 2) goPost((posts[1] || posts[0])[0], free.slice(2));
  if (J.phase === 1) call(`${posts[0][0].name} 간다`, [posts[0][0].x, posts[0][0].y]);
}

// ------------------------------------------------ 우리 문파에 내리는 명령 (보급지 지정 점령, 다리 지정 공성, 옥좌)
function cmdPlan(W, sqs, set) {
  const J = W.jg, c = J.cmd;
  if (c.kind === 'post') { const q = postOf(W, c.id); for (const s of sqs) set(s, q.x, q.y, 'post', { id: q.id }); teamCall(W, 0, `${q.name} 점령`, [q.x, q.y], true); return; }
  if (c.kind === 'seal') {
    const g = W.gates[c.id], face = [Math.sign(g.inner[0] - g.front[0]), Math.sign(g.inner[1] - g.front[1])];
    for (const s of sqs) set(s, g.front[0], g.front[1], 'gate', { obj: g, face });
    teamCall(W, 0, `${g.name} 집결`, g.front, true);
    return;
  }
  if (c.kind === 'throne') { for (const s of sqs) set(s, W.altar[0], W.altar[1], 'throne'); teamCall(W, 0, '옥좌로', W.altar, true); }
}
/** The hero's command (the panel's keys, or window.__jgCmd(kind, id)). */
function jgCommand(kind, id) {
  const G = A.G(), W = G && G.war, J = W && W.jg;
  if (!J || W.over || (W.countdown || 0) > 0) return false;
  if (kind === 'free') { J.cmd = null; A.say('[명령] 해제. 문파장 판단대로.', 'sys'); grandPlan(W, 0, true); jgPanelDirty(W); return true; }
  if (kind === 'seal' && (J.phase < 2 || !W.gates[id] || sealOpen(W, W.gates[id], 0))) { A.say(J.phase < 2 ? '봉인석은 2국면부터' : '그 다리는 이미 열렸다', 'warn'); return false; }
  if (kind === 'throne' && J.phase < 3) { A.say('옥좌는 3국면부터', 'warn'); return false; }
  if (kind === 'post' && !postOf(W, id)) return false;
  J.cmd = { kind, id, at: W.t, until: W.t + 60 };
  W.stat.cmds = (W.stat.cmds || 0) + 1;
  const what = kind === 'post' ? postOf(W, id).name : kind === 'seal' ? W.gates[id].name : '옥좌';
  A.banner(`명령: ${what}`);
  G.bubble = { text: `${what}${kind === 'post' ? ' 점령' : kind === 'seal' ? ' 집결' : '로'}!`, t: G.t };
  moment(W, `명령: ${what}`, 0, { kind: 'cmd' });
  grandPlan(W, 0, true);
  jgPanelDirty(W);
  return true;
}
function jgCmdTick(W) {
  const J = W.jg, c = J.cmd;
  if (!c) return;
  const done = W.t >= c.until || (c.kind === 'post' && postOf(W, c.id).owner === 0 && W.t - postOf(W, c.id).since > 5)
    || (c.kind === 'seal' && sealOpen(W, W.gates[c.id], 0)) || (c.kind === 'throne' && J.phase < 3);
  if (done) { J.cmd = null; grandPlan(W, 0, true); jgPanelDirty(W); }
}

// ------------------------------------------------ 대책략
/** A guild's leader weighs a ploy (its persona's moments): 성문 파쇄 at its bridge, 화공 on a crowd, 기습 on a far weak post, 결집 before a push. */
function ployThink(W, team) {
  const G = A.G(), J = W.jg, T = W.teams[team], bs = T.boss, per = T.persona;
  if (!(J.ployLeft[team] > 0) || W.t < J.ployCd[team] || J.ploys.some(p => p.team === team && !p.done) || !bs || bs.hero || bs.dead || inCamp(W, bs)) return;
  if (per === 'plain') return;
  const P = W.gplans[team];
  const near = (x, y, r) => hypot(bs.tx - x, bs.ty - y) <= r;
  // 성문 파쇄: at its bridge, its 봉인석 still stout
  if (J.phase === 2 && P.gate && !sealOpen(W, P.gate, team) && P.gate.hpT[team] > P.gate.maxHp * 0.5 && near(P.gate.front[0], P.gate.front[1], 8) && per !== 'gain')
    return ployStart(W, team, bs, 'smash', { gate: P.gate });
  // 화공: five or more foes of one guild within 9 of the leader
  for (const t of W.teamIds) {
    if (t === team) continue;
    const c = grandCentroid(W, t, [bs.tx, bs.ty], 9);
    if (c && c[2] >= 5 && (per === 'scheme' || Math.random() < 0.5)) return ployStart(W, team, bs, 'fire', { x: c[0], y: c[1] });
  }
  // 기습: a far post of another guild, cut off or thin (실리, 책사)
  if (J.phase <= 2 && per !== 'assault') {
    const far = J.posts.filter(q => q.owner >= 0 && q.owner !== team && (!q.link || grandNear(W, q.x, q.y, 7)[q.owner] <= 1) && hypot(q.x - bs.tx, q.y - bs.ty) > 25);
    if (far.length) return ployStart(W, team, bs, 'raid', { post: pick(far) });
  }
  // 결집: the throne fought over, or a push at the bridge
  if ((J.phase === 3 && near(W.altar[0], W.altar[1], 12)) || (per === 'assault' && J.phase >= 2 && Math.random() < 0.4)) return ployStart(W, team, bs, 'rally', {});
}
function ployStart(W, team, by, kind, o) {
  const G = A.G(), J = W.jg, D = PLOYS[kind];
  const prep = D.prep * (by.hero ? 1 - perk('ployCd') : team !== 0 && W.teams[team].persona === 'scheme' ? 0.9 : 1);
  const at = by.hero ? [G.player.tx, G.player.ty] : [by.tx, by.ty];
  const P = { team, by, kind, o, at, t0: W.t, until: W.t + prep, press: 0, done: false, hero: !!by.hero };
  J.ploys.push(P);
  J.ployLeft[team]--;
  J.ployCd[team] = W.t + PLOY.cd + prep;
  if (by.hero) J.ployHero = P;
  else { by.ployCast = P; by.dest = null; if (W.gplans && W.gplans[team]) W.gplans[team].t = 0; }
  const where = kind === 'fire' ? '' : kind === 'raid' ? ` ${o.post.short}` : kind === 'smash' ? ` ${o.gate.name}` : '';
  const text = `${W.teams[team].name} ${D.name}${where} 준비`;
  W.stat.ploys.push({ t: Math.round(W.t), team, kind, hero: !!by.hero });
  A.say(`[책략] ${text} (${Math.round(prep)}초, 시전자 ${by.name}${team === 0 ? '' : ', 시전자를 치면 끊긴다'})`, team === 0 ? 'sys' : 'warn');
  if (team !== 0) A.banner(text);
  moment(W, text, team, { kind: 'ploy', hero: !!by.hero });
  if (!by.hero) shout(W, by, `${D.name} 준비`);
  return P;
}
function ployBreak(W, P, byTeam, why) {
  const J = W.jg;
  if (P.done) return;
  P.done = true; P.broken = true;
  if (P.by) P.by.ployCast = null;
  if (J.ployHero === P) J.ployHero = null;
  moraleAdd(W, P.team, -8, null);
  if (byTeam >= 0) {
    moraleAdd(W, byTeam, 8, null);
    const heroNear = byTeam === 0 && !A.G().dead && hypot(A.G().player.tx - P.at[0], A.G().player.ty - P.at[1]) <= 6;
    score(W, byTeam, 'ploy', PLOY.breakPts * (heroNear ? 1 + perk('ployBreak') : 1));
    W.stat.ployBreaks.push({ t: Math.round(W.t), team: byTeam, from: P.team, hero: heroNear });
    if (heroNear) W.jg.heroPts += 10;
  }
  const text = `${W.teams[P.team].name} ${PLOYS[P.kind].name} 끊김`;
  A.say(`[책략] ${text}${why ? ` (${why})` : ''}${byTeam >= 0 ? `, ${W.teams[byTeam].name} +${PLOY.breakPts}점` : ''}`, P.team === 0 ? 'warn' : 'sys');
  A.banner(text);
  moment(W, text, byTeam, { kind: 'ployBreak' });
}
function ployTick(W, dt) {
  const G = A.G(), J = W.jg;
  for (const P of J.ploys) {
    if (P.done) continue;
    const by = P.by, pos = P.hero ? [G.player.tx, G.player.ty] : [by.tx, by.ty];
    if (P.hero ? G.dead : by.dead) { ployBreak(W, P, by.lastHitBy && by.lastHitBy.team >= 0 ? by.lastHitBy.team : -1, '시전자 쓰러짐'); continue; }
    if (P.hero && hypot(pos[0] - P.at[0], pos[1] - P.at[1]) > PLOY.heroMove) { ployBreak(W, P, -1, '자리를 떠났다'); continue; }
    if (!P.hero) by.dest = null;
    // 눌림: more foes than friends within PLOY.r of the caster for PLOY.press s
    const n = grandNear(W, pos[0], pos[1], PLOY.r);
    const foes = W.teamIds.filter(t => t !== P.team).reduce((a, t) => a + n[t], 0);
    if (foes > n[P.team]) { P.press += dt; if (P.press >= PLOY.press) { const bt = W.teamIds.filter(t => t !== P.team).sort((a, c) => n[c] - n[a])[0]; ployBreak(W, P, bt, '시전자 곁을 눌렀다'); continue; } }
    else P.press = Math.max(0, P.press - dt);
    if (W.t >= P.until) ployFire(W, P);
  }
  // 화공의 불: a tick each half second on every other guild's in it
  for (const F of J.fires) {
    if (W.t >= F.until) continue;
    F.tick = (F.tick || 0) + dt;
    if (F.tick < 0.5) continue;
    F.tick -= 0.5;
    const dmg = W.refHp * PLOYS.fire.dps * 0.5 * F.k;
    for (const t of W.teamIds) if (t !== F.team) for (const e of W.alive[t]) if (!e.gate && hypot(e.tx - F.x, e.ty - F.y) <= PLOYS.fire.r) hit(W, F.src, e, dmg);
    if (F.team !== 0 && heroIn(W, F.x, F.y, PLOYS.fire.r)) hit(W, F.src, W.hero, dmg);
  }
  if (J.fires.length > 8) J.fires = J.fires.filter(F => W.t < F.until);
}
function ployFire(W, P) {
  const G = A.G(), J = W.jg, t = P.team, name = W.teams[t].name;
  P.done = true;
  if (P.by) P.by.ployCast = null;
  if (J.ployHero === P) J.ployHero = null;
  moraleAdd(W, t, PLOY.donePts, null);
  score(W, t, 'ploy', PLOY.donePts);
  let line = '';
  if (P.kind === 'fire') {
    const x = P.o.x, y = P.o.y;
    J.fires.push({ team: t, src: P.hero ? W.hero : P.by, x, y, until: W.t + PLOYS.fire.sec, k: P.hero ? 1 + perk('fireUp') : 1 });
    line = '화공';
    if (A.M().fx.m_ult && fxOk(true)) A.addFx('m_ult', (x + 0.5) * TILE, (y + 0.5) * TILE, { scale: 1.2 });
  } else if (P.kind === 'raid') {
    const q = P.o.post, sq = P.hero ? W.hero.squad : P.by.squad;
    for (const m of sq.members) if (!m.hero && !m.dead) placeBody(W, m, [q.x + Math.round(rnd(-2, 2)), q.y + Math.round(rnd(-2, 2))]);
    for (const s of [sq]) grandSet(W, t, s, q.x, q.y, 'post', { id: q.id });
    line = `기습, ${q.name}`;
  } else if (P.kind === 'smash') {
    const g = P.o.gate;
    if (!sealOpen(W, g, t)) { g.hpT[t] -= g.maxHp * PLOYS.smash.cut; g.flash = 0.3; if (g.hpT[t] <= 0) grandGateBreak(W, P.hero ? W.hero : P.by, g); }
    line = `성문 파쇄, ${g.name}`;
  } else if (P.kind === 'rally') {
    J.rally[t] = W.t + PLOYS.rally.sec;
    moraleAdd(W, t, 8, null);
    line = '결집';
  }
  A.herald(`${name} ${line}`, P.kind === 'rally' ? `${PLOYS.rally.sec}초 공격 +15%` : '', t === 0 ? 'blue' : 'red', { pri: 7, ms: 1800 });
  moment(W, `${name} ${line}`, t, { kind: 'ployDone', hero: P.hero });
}
/** The hero's ploy (the panel's keys, window.__jgPloy(kind)): fire on the foes about it, raid a thin post, smash our bridge, rally. */
function jgPloy(kind) {
  const G = A.G(), W = G && G.war, J = W && W.jg;
  if (!J || W.over || G.dead || !PLOYS[kind] || W.aiOnly) return false;
  if (!(J.ployLeft[0] > 0)) { A.say('책략을 다 썼다', 'warn'); return false; }
  if (J.ploys.some(p => p.team === 0 && !p.done)) { A.say('책략 준비 중', 'warn'); return false; }
  const p = G.player;
  let o = {};
  if (kind === 'fire') {
    let best = null;
    for (const t of W.teamIds) if (t) { const c = grandCentroid(W, t, [p.tx, p.ty], 10); if (c && (!best || c[2] > best[2])) best = c; }
    if (!best) { A.say('곁에 적이 없다', 'warn'); return false; }
    o = { x: best[0], y: best[1] };
  } else if (kind === 'raid') {
    const qs = J.posts.filter(q => q.owner !== 0).sort((a, c) => grandNear(W, a.x, a.y, 7).reduce((s, n, t) => s + (t ? n : 0), 0) - grandNear(W, c.x, c.y, 7).reduce((s, n, t) => s + (t ? n : 0), 0));
    const pick0 = J.cmd && J.cmd.kind === 'post' && postOf(W, J.cmd.id).owner !== 0 ? postOf(W, J.cmd.id) : qs[0];
    if (!pick0) { A.say('기습할 보급지가 없다', 'warn'); return false; }
    o = { post: pick0 };
  } else if (kind === 'smash') {
    const g = J.cmd && J.cmd.kind === 'seal' ? W.gates[J.cmd.id] : W.gates.filter(x => !sealOpen(W, x, 0)).sort((a, c) => hypot(a.front[0] - p.tx, a.front[1] - p.ty) - hypot(c.front[0] - p.tx, c.front[1] - p.ty))[0];
    if (J.phase < 2 || !g || sealOpen(W, g, 0)) { A.say('성문 파쇄는 2국면, 열리지 않은 다리에', 'warn'); return false; }
    o = { gate: g };
  }
  ployStart(W, 0, W.hero, kind, o);
  jgPanelDirty(W);
  return true;
}

// ------------------------------------------------ 일기토 (문파장끼리: 신청, 수락, 둘만의 원)
/** An enemy 문파장 within reach of the hero, or null. */
function duelFoe(W) {
  const G = A.G(), p = G.player;
  if (G.dead || !W.pk || W.pk.duel) return null;
  let best = null, bd = 9;
  for (const t of W.teamIds) { if (!t) continue; const b = W.teams[t].boss; if (b && !b.hero && !b.dead && !inCamp(W, b) && !b.ployCast) { const d = hypot(b.tx - p.tx, b.ty - p.ty); if (d < bd) { bd = d; best = b; } } }
  return best;
}
function jgDuel() {
  const G = A.G(), W = G && G.war;
  if (!W || !W.jg || W.over) return false;
  const f = duelFoe(W);
  if (!f) { A.say('곁에 적 문파장이 없다', 'warn'); return false; }
  const per = W.teams[f.team].persona, yes = Math.random() < ({ assault: 0.9, gain: 0.5, scheme: 0.4 }[per] || 0.5);
  A.say(`[일기토] ${gname(W, f.team)} 문파장 ${f.name}에게 일기토 신청`, 'sys');
  W.pk.duel = { foe: f, state: 'offer', until: G.t + 4, jg: true };
  A.later(1.5, () => {
    if (!W.pk || !W.pk.duel || W.pk.duel.foe !== f || W.over) return;
    if (yes && !f.dead && !A.G().dead) { pkDuelAccept(W); W.stat.duels.push({ t: Math.round(W.t), foe: f.name, team: f.team }); }
    else { W.pk.duel = null; W.pk.duelCd = A.G().t + 10; A.say(`[일기토] ${f.name} 거절`, 'sys'); shout(W, f, '안 받는다'); }
  });
  jgPanelDirty(W);
  return true;
}
/** pkDuelEnd's turn in 장안성: the winner's guild's morale up, the loser's down. */
function grandDuelEnd(W, how, f) {
  if (!W.jg || !f) return;
  if (how === 'win') { moraleAdd(W, 0, 20 * (1 + perk('duelMorale')), '일기토 승리'); moraleAdd(W, f.team, -15, null); score(W, 0, 'kill', JANGAN.bossPts); }
  else if (how === 'lose') { moraleAdd(W, f.team, 20, null); moraleAdd(W, 0, -15, '일기토 패배'); }
}

// ------------------------------------------------ 몸 하나의 생각
/**
 * thinkGrand: a caster stands its ploy out; the pearl's carrier walks to the altar; peel and focus about the pearl;
 * those sent to a post or the throne stand inside its ring; else the war's own thought.
 */
function thinkGrand(W, b) {
  const G = A.G(), J = W.jg;
  if (b.ployCast && !b.ployCast.done) { b.dest = null; const t = nearest(W, b, b.kit.range + 0.5); if (t) act(W, b, t); return; }
  if (b.relic) return thinkCarrier(W, b);
  if (b.pkDuel || b.state === 'retreat' || hpk(b) < retreatAt(b, 0.2, 0.3)) return think(W, b);
  const order = myOrder(W, b), by = relicBy(W);
  if (b.role !== 'healer' && by) {
    const bat = by.hero ? W.hero : by;
    if (by.team === b.team) {
      const foe = bat.lastHitBy;
      if (foe && foe.team !== b.team && alive(foe) && !foe.gate && G.t - (bat.lastHitT || -9) < 2 && d2(b, foe) <= 7) { W.stat.peel++; if (b.role === 'tank' && b.cd.c <= 0) taunt(W, b); return partStrike(W, b, foe, 'peel'); }
    } else if (!(by.hero && unseenHid(W.hero)) && d2(b, bat) <= (b.assassin ? 16 : 9)) { W.stat.focus++; return partStrike(W, b, bat, 'carrier'); }
  }
  // an enemy caster near: on it (끊기)
  if (b.role !== 'healer') for (const P of J.ploys) {
    if (P.done || P.team === b.team) continue;
    const c = P.hero ? W.hero : P.by;
    if (c && d2(b, c) <= 8 && !(P.hero && G.dead)) return partStrike(W, b, c, 'ploy');
  }
  // the pearl on the ground near: on to it (two at most)
  if (J.pearl.state === 'ground' && b.role !== 'healer' && hypot(b.tx - J.pearl.x, b.ty - J.pearl.y) <= (order.kind === 'pearl' ? 8 : 3)) {
    const mine = W.alive[b.team].filter(m => !m.hero && m !== b && hypot(m.tx - J.pearl.x, m.ty - J.pearl.y) <= 1.2).length;
    if (mine < 2) { b.dest = [J.pearl.x, J.pearl.y]; const t = nearest(W, b, b.kit.range + 0.5); if (t) act(W, b, t); return; }
  }
  // the beast: those sent strike it once near
  if (order.kind === 'beast' && order.obj && !order.obj.dead && b.role !== 'healer' && d2(b, order.obj) <= 8) return partStrike(W, b, order.obj, 'obj');
  think(W, b);
  // a post's ring and the throne's: those sent stand inside it (not chasing far off it)
  const ringOf = order.kind === 'post' ? [order.x, order.y, JANGAN.capR - 0.4] : order.kind === 'throne' && J.phase === 3 && W.gates.some(g => sealOpen(W, g, b.team)) ? [W.altar[0], W.altar[1], JANGAN.throneR - 0.4] : null;
  if (ringOf && hypot(b.tx - ringOf[0], b.ty - ringOf[1]) < 10 && b.dest && hypot(b.dest[0] - ringOf[0], b.dest[1] - ringOf[1]) > ringOf[2] + 2.5 && !(b.target && alive(b.target) && d2(b, b.target) <= b.kit.range + 0.5)) {
    const a = (b.id * 2.4) % (Math.PI * 2), r = 0.5 + (b.id % 3) * 0.6;
    b.dest = snap(W, Math.round(ringOf[0] + Math.cos(a) * r), Math.round(ringOf[1] + Math.sin(a) * r));
  }
}
function thinkCarrier(W, b) {
  const t = nearest(W, b, b.kit.range + 0.5), J = W.jg;
  if (t) act(W, b, t);
  if (hypot(b.tx - J.altar[0], b.ty - J.altar[1]) <= JANGAN.offerR - 0.4) { b.dest = null; return; }
  // (the altar inside the palace: through a bridge of its guild's; until then by its own way to the nearest open one)
  b.dest = W.gates.some(g => sealOpen(W, g, b.team)) ? [J.altar[0], J.altar[1]] : (() => { const g = grandGateOf(W, b.team); return g ? g.front : W.teams[b.team].spawn; })();
}

// ------------------------------------------------ 영웅의 길 (봇, 이끄는 영웅, HUD 화살표)
function grandGoal(W) {
  const J = W.jg, G = A.G();
  if (relicBy(W) === W.hero) return J.altar;
  if (J.cmd) return J.cmd.kind === 'post' ? [postOf(W, J.cmd.id).x, postOf(W, J.cmd.id).y] : J.cmd.kind === 'seal' ? W.gates[J.cmd.id].front : W.altar;
  const o = W.hero.squad && W.hero.squad.order;
  return o ? [o.x, o.y] : [G.player.tx, G.player.ty];
}
function grandObjective(W) {
  const G = A.G(), p = G.player, J = W.jg, near = (x, y, r) => hypot(p.tx - x, p.ty - y) <= r;
  for (const q of J.posts) if (q.owner !== 0 && near(q.x, q.y, 4)) return { x: q.x, y: q.y, kind: 'flag' };
  if (J.phase === 3 && J.throne.owner !== 0 && near(W.altar[0], W.altar[1], 5)) return { x: W.altar[0], y: W.altar[1], kind: 'flag' };
  if (relicBy(W) === W.hero) return { x: J.altar[0], y: J.altar[1], kind: 'flag' };
  for (const g of W.gates) if (J.phase >= 2 && !sealOpen(W, g, 0) && near(g.front[0], g.front[1], 4)) return { x: g.front[0], y: g.front[1], kind: 'gate' };
  return null;
}
/** The ground one holds (돌격 잠금, holdsZone): a post's ring, the throne's, the altar with the pearl. */
function grandHold(W, b) {
  const J = W.jg, x = b.tx, y = b.ty;
  for (const q of J.posts) if (hypot(x - q.x, y - q.y) <= JANGAN.capR && q.owner !== b.team) return { x: q.x, y: q.y, r: JANGAN.capR };
  if (J.phase === 3 && hypot(x - W.altar[0], y - W.altar[1]) <= JANGAN.throneR) return { x: W.altar[0], y: W.altar[1], r: JANGAN.throneR };
  if (relicBy(W) === (b.hero ? W.hero : b)) return { x, y, r: 0.5 };
  return null;
}
/** The phase for the HUD and the guide (window.__grandPhase). */
function grandPhase() {
  const W = A.G() && A.G().war;
  if (!W || !W.grand || !W.jg) return null;
  const J = W.jg;
  return {
    phase: W.gphase, n: J.phase, t: Math.round(W.t), left: Math.max(0, Math.round(W.left)),
    posts: J.posts.map(q => ({ id: q.id, name: q.name, owner: q.owner, link: q.link, prog: Math.round(q.prog * 100) })),
    gates: W.gates.map(g => ({ name: g.name, hp: Math.round(Math.max(0, g.hpT[0]) / g.maxHp * 100), pass: W.teamIds.map(t => sealOpen(W, g, t)) })),
    throne: { owner: J.throne.owner, hold: Math.round(J.throne.holdT), need: Math.round(throneNeed(W)) },
    pearl: J.pearl.state, morale: J.morale.map(Math.round), mark: J.mark, union: J.union, tickets: J.tickets.slice(), ploys: J.ployLeft.slice(),
    score: W.score.map(Math.round), names: W.teams.map(t => t.name), personas: W.teams.map(t => t.persona), cmd: J.cmd ? J.cmd.kind + ':' + J.cmd.id : null,
    ids: { hud: 'grand-hud', phase: 'grand-phase', cmd: 'jg-act', posts: 'grand-posts', gates: 'grand-gates', throne: 'grand-altar', score: 'grand-score' },
  };
}
function grandCmdDesc() { return ''; }
function grandCmdStart() {}
function grandCmdK() { return 1; }
function grandResultLine(W) {
  // (결과창 점검: 한 줄이 화면 폭을 넘었다) 문파 점수, 내 몫, 최장 옥좌를 세 줄로. 0인 점수 항목은 뺀다
  const J = W.jg, S = W.stat, sc = J.sc[0];
  const pts = [['보급지', sc.post], ['처치', sc.kill], ['봉인석', sc.seal], ['봉헌', sc.offer], ['옥좌', sc.throne], ['현상금', sc.bounty], ['책략', sc.ploy]]
    .map(([k, n]) => [k, Math.round(n)]).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') || '없음';
  const mine = `보급지 ${S.posts.filter(x => x.hero).length}, 봉인석 ${S.gates.filter(x => x.hero).length}, 끊기 ${S.ployBreaks.filter(x => x.hero).length}, 봉헌 ${S.heroOffers}`;
  return `<b>문파 점수</b> ${pts}<br><b>내 몫</b> ${mine}<br><b>최장 옥좌</b> ${W.teams.map(t => `${t.name} ${Math.round(W.holdBest[t.id])}초`).join(', ')}`;
}

function grandStateOf(W) {
  const J = W.jg;
  return {
    phase: W.gphase, n: J.phase, score: W.score.map(x => Math.round(x)), sc: J.sc.map(s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(v)]))),
    holdBest: W.holdBest.map(Math.round), kills: W.teams.map(t => t.kills), morale: J.morale.map(Math.round), mark: J.mark,
    posts: J.posts.map(q => [q.id, q.owner, q.link]), pass: Array.from(W.sealPass), throne: J.throne.owner, pearl: J.pearl.state,
    personas: W.teams.map(t => t.persona), camps: W.teams.map(t => t.camp), stat: W.stat, overtime: Math.round(W.overtime), rank: W.rank || null,
    ployLeft: J.ployLeft.slice(), tickets: J.tickets.slice(), heroPts: Math.round(J.heroPts), cmds: W.stat.cmds || 0,
  };
}

// ------------------------------------------------ 장안성 쟁탈전 on the screen
function drawGrandGround(G, W, ctx) {
  const J = W.jg;
  const ring = (x, y, r, color, a = 0.85, fill = 0.14) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = a;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x * TILE + TILE / 2, y * TILE + TILE / 2, r * TILE, r * TILE * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = fill;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  const arc = (x, y, r, k, color) => {
    if (!(k > 0.01)) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x * TILE + TILE / 2, y * TILE + TILE / 2, r * TILE + 3, r * TILE * 0.62 + 3, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, k));
    ctx.stroke();
    ctx.restore();
  };
  const blink = Math.floor(G.t * 6) % 2;
  for (const t of W.teams) ring(t.spawn[0], t.spawn[1], GRAND.campR, t.color, 0.5);
  for (const q of J.posts) {
    ring(q.x, q.y, JANGAN.capR, q.contest && blink ? '#ffd040' : q.owner >= 0 ? teamCol('bar', q.owner) : '#f4ead2', 0.9, q.owner >= 0 ? (q.link ? 0.2 : 0.07) : 0.08);
    if (q.progTeam >= 0) arc(q.x, q.y, JANGAN.capR, q.prog, teamCol('bar', q.progTeam));
  }
  if (J.phase >= 3) {
    const T = J.throne;
    ring(W.altar[0], W.altar[1], JANGAN.throneR, T.contest && blink ? '#ffd040' : T.owner >= 0 ? teamCol('bar', T.owner) : '#ffffff', 0.95, 0.18);
    if (T.progTeam >= 0) arc(W.altar[0], W.altar[1], JANGAN.throneR, T.prog, teamCol('bar', T.progTeam));
    if (T.owner >= 0) arc(W.altar[0], W.altar[1], JANGAN.throneR - 0.3, T.holdT / throneNeed(W), '#ffd040');
  }
  if (J.pearl.state === 'carried' || J.pearl.state === 'ground') {
    ring(J.altar[0], J.altar[1], JANGAN.offerR, '#ffe08a', 0.7, 0.1);
    if (J.pearl.offer > 0) arc(J.altar[0], J.altar[1], JANGAN.offerR, J.pearl.offer, teamCol('bar', J.pearl.by ? J.pearl.by.team : 0));
  }
  if (J.beast && !J.beast.body && W.t < J.beast.warn) ring(J.beast.x, J.beast.y, 2, blink ? '#ffe08a' : '#c88aff', 0.9, 0.12);
  // 화공의 불, 책략 시전자의 원
  for (const F of J.fires) if (W.t < F.until) ring(F.x, F.y, PLOYS.fire.r, blink ? '#ff6a2a' : '#ffb040', 0.9, 0.22);
  for (const P of J.ploys) {
    if (P.done) continue;
    const at = P.hero ? [G.player.tx, G.player.ty] : [P.by.tx, P.by.ty];
    ring(at[0], at[1], PLOY.r, teamCol('bar', P.team), 0.7, 0.06);
    arc(at[0], at[1], PLOY.r, (W.t - P.t0) / (P.until - P.t0), '#ffd040');
    if (P.kind === 'fire') ring(P.o.x, P.o.y, PLOYS.fire.r, '#ff6a2a', 0.5 + 0.3 * blink, 0.05);
  }
}
function grandProps(W, out) {
  const G = A.G(), J = W.jg;
  for (const g of W.gates) out.push({ war: true, wprop: 'gdoor', g, x: g.x, y: g.y + 12 });
  for (const q of J.posts) out.push({ war: true, wprop: 'post', q, x: q.x * TILE + TILE / 2 + TILE * 1.2, y: q.y * TILE + TILE - 8 });
  out.push({ war: true, wprop: 'throne', x: W.altar[0] * TILE + TILE / 2, y: W.altar[1] * TILE + TILE - 4 });
  out.push({ war: true, wprop: 'jp', name: 'war_bossaltar', x: J.altar[0] * TILE + TILE / 2, y: J.altar[1] * TILE + TILE - 10, flat: true, k: 0.8 });
  const P = J.pearl;
  if (P.state === 'ground') out.push({ war: true, wprop: 'relic', x: P.x * TILE + TILE / 2, y: P.y * TILE + TILE - 6, lift: 6, label: '여의주' });
  else if (P.state === 'carried') { const b = P.by, bx = b.hero ? G.player.x : b.x, by = b.hero ? G.player.y : b.y; out.push({ war: true, wprop: 'relic', x: bx, y: by + 2, lift: 74, small: true, team: b.team }); }
  const B = J.beast;
  if (B && B.body && !B.body.dead) out.push({ war: true, wprop: 'beast', b: B.body, x: B.body.x, y: B.body.y });
  for (const Pl of J.ploys) if (!Pl.done) { const c = Pl.hero ? null : Pl.by; out.push({ war: true, wprop: 'ploy', P: Pl, x: c ? c.x : G.player.x, y: (c ? c.y : G.player.y) + 1 }); }
  for (const t of W.teams) out.push({ war: true, wprop: 'jp', name: 'war_brazier', x: t.spawn[0] * TILE + TILE / 2 + TILE * 1.5, y: t.spawn[1] * TILE + TILE - 10, k: 0.7, label: `${t.name} 진영`, team: t.id });
}
function drawGrandProp(W, b) {
  const G = A.G(), ctx = A.ctx, J = W.jg;
  ctx.textAlign = 'center';
  if (b.wprop === 'gdoor') return drawSeal(W, b.g);
  if (b.wprop === 'post') {
    const q = b.q, im = A.pic(q.owner >= 0 ? 'prop/war_totem.png' : 'prop/war_totem_r.png');
    if (im && im.width) { const k = 0.55; ctx.drawImage(im, Math.round(b.x - im.width * k / 2), Math.round(b.y - im.height * k), Math.round(im.width * k), Math.round(im.height * k)); }
    const col = q.owner >= 0 ? teamCol('name', q.owner) : '#f4ead2';
    drawLabel(`${q.name}`, b.x, b.y - 70, col, 'bold 11px G11');
    drawLabel(q.owner >= 0 ? `${W.teams[q.owner].name}${q.link ? '' : ' 고립'}` : POST_FX[q.fx].desc, b.x, b.y - 58, q.owner >= 0 && !q.link ? '#ffb070' : '#e8dcc0', '9px G9');
    return;
  }
  if (b.wprop === 'throne') {
    const T = J.throne;
    drawLabel(J.phase < 3 ? '옥좌 (3국면)' : T.owner >= 0 ? `${W.teams[T.owner].name} 옥좌 ${Math.floor(T.holdT)}/${Math.round(throneNeed(W))}` : '옥좌', b.x, b.y - 54, T.owner >= 0 ? teamCol('name', T.owner) : '#ffe08a', 'bold 12px G11');
    return;
  }
  if (b.wprop === 'beast') {
    const e = b.b, M = A.M(), d = M.beast && M.beast.garuda, im = A.pic('beast/garuda.png');
    if (d && im && im.width) {
      const k = 0.7, f = Math.floor(G.t * 6) % (d.cols || 1);
      if (e.flash > 0) { e.flash -= 0.016; ctx.globalAlpha = 0.7; }
      ctx.drawImage(im, f * d.cell[0], 0, d.cell[0], d.cell[1], Math.round(e.x - d.feet[0] * k), Math.round(e.y - d.feet[1] * k), Math.round(d.cell[0] * k), Math.round(d.cell[1] * k));
      ctx.globalAlpha = 1;
    }
    A.bar(e.x - 40, e.y - 120, 80, 5, e.hp / e.maxHp, '#c88aff');
    drawLabel('영수 가루다', e.x, e.y - 124, '#e8c8ff', 'bold 11px G11');
    return;
  }
  if (b.wprop === 'ploy') {
    const P = b.P, left = Math.max(0, Math.ceil(P.until - W.t));
    drawLabel(`${PLOYS[P.kind].name} 준비 ${left}`, b.x, b.y - 92, teamCol('name', P.team), 'bold 12px G11');
    A.bar(b.x - 30, b.y - 88, 60, 4, (W.t - P.t0) / (P.until - P.t0), '#ffd040');
    return;
  }
  if (b.wprop === 'relic') {
    const im = A.pic('prop/war_seal.png'), bob = Math.sin(G.t * 3) * 3, k = b.small ? 0.42 : 0.62;
    if (im && im.width) {
      const w = im.width * k, h = im.height * k;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(G.t * 5);
      ctx.drawImage(im, Math.round(b.x - w * 0.7), Math.round(b.y - b.lift - h * 1.2 + bob), Math.round(w * 1.4), Math.round(h * 1.4));
      ctx.restore();
      ctx.drawImage(im, Math.round(b.x - w / 2), Math.round(b.y - b.lift - h + bob), Math.round(w), Math.round(h));
    }
    if (b.label) drawLabel(b.label, b.x, b.y + 12, '#ffe08a', 'bold 11px G11');
    else if (b.small) drawLabel('여의주', b.x, b.y - b.lift - (im && im.width ? im.height * k : 30) - 2 + bob, '#ffe08a', 'bold 9px G9');
  }
}
/** A 봉인석: 연's seal stones along the bridge's gap, its outline throbbing while it is ours to break; our life of it on a plate. */
function drawSeal(W, g) {
  const G = A.G(), ctx = A.ctx, J = W.jg, mine = sealOpen(W, g, 0), n = W.teamIds.filter(t => sealOpen(W, g, t)).length;
  const ims = [1, 2, 3].map(i => A.pic(`prop/war_sealstone${i}.png`));
  if (!mine) {
    if (g.flash > 0) { g.flash -= 0.016; ctx.globalAlpha = 0.7; }
    g.cells.forEach(([x, y], i) => {
      if (i % 2) return;
      const im = ims[i % 3];
      if (im && im.width) ctx.drawImage(im, Math.round(x * TILE + TILE / 2 - im.width * 0.45), Math.round((y + 1) * TILE - im.height * 0.9 - 4), Math.round(im.width * 0.9), Math.round(im.height * 0.9));
    });
    ctx.globalAlpha = 1;
    if (J.phase >= 2) {
      ctx.save();
      ctx.strokeStyle = '#ffb040';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.5 + 0.35 * Math.sin(G.t * 5);
      ctx.strokeRect(g.x0 * TILE + 1, g.y0 * TILE + 1, (g.x1 - g.x0 + 1) * TILE - 2, (g.y1 - g.y0 + 1) * TILE - 2);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.1 * Math.sin(G.t * 4);
    ctx.fillStyle = '#ffd860';
    for (const [x, y] of g.cells) ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    ctx.restore();
  }
  const fx = (g.front[0] + 0.5) * TILE, fy = (g.front[1] + 1) * TILE + 20;
  gatePlate(fx, fy, `${g.name}${mine ? ' 열림' : ''}`, J.phase < 2 ? '2국면부터' : mine ? `${n}개 문파 통과` : `우리 봉인 ${Math.ceil(Math.max(0, g.hpT[0]) / g.maxHp * 100)}%`, mine || J.phase < 2 ? null : Math.max(0, g.hpT[0]) / g.maxHp, mine ? '#ffe08a' : '#ffd27a');
}
/** A plate by a bridge: a dark box with a bright edge, its name, our life of it. */
function gatePlate(cx, y, title, sub, k, col) {
  const ctx = A.ctx, pw = 128, ph = k === null ? 34 : 42, px = Math.round(cx - pw / 2), py = Math.round(y - ph / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.78)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
  ctx.textAlign = 'center';
  drawLabel(title, cx, py + 16, col, 'bold 13px G11');
  if (k !== null) A.bar(px + 8, py + 21, pw - 16, 7, k, '#e8a040');
  drawLabel(sub, cx, py + ph - 4, '#ffffff', 'bold 10px G9');
}
function grandMinimap(W, dot, d, X, Y, ts, ctx) {
  const G = A.G(), J = W.jg, blink = Math.floor(G.t * 4) % 2;
  // 보급지: its owner's colour (hollow when cut off), a ring while it turns
  for (const q of J.posts) {
    const col = q.owner >= 0 ? teamCol('bar', q.owner) : '#e8dcc0', s = 5 * d;
    ctx.lineWidth = 1.5 * d;
    if (q.owner < 0 || q.link) { ctx.fillStyle = col; ctx.fillRect(X(q.x) - s, Y(q.y) - s, s * 2, s * 2); }
    ctx.strokeStyle = q.contest && blink ? '#ffd040' : q.owner >= 0 && !q.link ? col : '#000';
    ctx.strokeRect(X(q.x) - s, Y(q.y) - s, s * 2, s * 2);
  }
  // 봉인석: orange while shut to us, gold once we went through
  for (const g of W.gates) { ctx.fillStyle = sealOpen(W, g, 0) ? '#ffe08a' : J.phase >= 2 ? '#ff9a30' : '#8a7a6a'; ctx.fillRect(X(g.x0) - ts / 2, Y(g.y0) - ts / 2, Math.max(2 * d, (g.x1 - g.x0 + 1) * ts), Math.max(2 * d, (g.y1 - g.y0 + 1) * ts)); }
  // 옥좌
  ctx.strokeStyle = J.throne.owner >= 0 ? teamCol('bar', J.throne.owner) : J.phase >= 3 ? '#ffffff' : '#888';
  ctx.lineWidth = 2 * d;
  ctx.beginPath();
  ctx.arc(X(W.altar[0]), Y(W.altar[1]), Math.max(4 * d, JANGAN.throneR * ts), 0, Math.PI * 2);
  ctx.stroke();
  // 영수, 여의주
  const B = J.beast;
  if (B && (!B.body || !B.body.dead)) dot(B.x, B.y, blink ? '#c88aff' : '#ffffff', 5 * d, 'diamond');
  if (J.pearl.state === 'ground' || J.pearl.state === 'carried') { const at = relicAt(W); dot(at[0], at[1], blink ? '#ffe08a' : J.pearl.by ? teamCol('bar', J.pearl.by.team) : '#fff', 5 * d, 'diamond'); }
  // 책략 준비: a pulse at the caster
  for (const P of J.ploys) {
    if (P.done) continue;
    const at = P.hero ? [G.player.tx, G.player.ty] : [P.by.tx, P.by.ty];
    ctx.strokeStyle = teamCol('bar', P.team);
    ctx.lineWidth = 2 * d;
    ctx.beginPath();
    ctx.arc(X(at[0]), Y(at[1]), (5 + 4 * ((G.t * 2) % 1)) * d, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const F of J.fires) if (W.t < F.until) { ctx.fillStyle = 'rgba(255,110,40,0.5)'; ctx.beginPath(); ctx.arc(X(F.x), Y(F.y), PLOYS.fire.r * ts, 0, Math.PI * 2); ctx.fill(); }
  // 문파장 콜: an arrow from the guild's crowd to where it said it goes (the last 20 s)
  for (const t of W.teamIds) {
    const c = J.calls[t], at = c && G.t - c.t < 20 && c.to ? grandCentroid(W, t) : null;
    if (!at) continue;
    const x0 = X(at[0]), y0 = Y(at[1]), x1 = X(c.to[0]), y1 = Y(c.to[1]), a = Math.atan2(y1 - y0, x1 - x0);
    if (Math.hypot(x1 - x0, y1 - y0) < 8 * d) continue;
    ctx.strokeStyle = teamCol('bar', t);
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.5 * d;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.lineTo(x1 - Math.cos(a - 0.5) * 5 * d, y1 - Math.sin(a - 0.5) * 5 * d); ctx.moveTo(x1, y1); ctx.lineTo(x1 - Math.cos(a + 0.5) * 5 * d, y1 - Math.sin(a + 0.5) * 5 * d);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // 국면 표시
  ctx.font = `bold ${Math.round(9 * d)}px G9`;
  ctx.textAlign = 'left';
  hudText(`${J.phase}국면 ${['', '보급지', '해자 다리', '옥좌'][J.phase]}`, X(0) + 3 * d, Y(0) + 10 * d, '#ffe08a');
}
/** The top of the screen: four guilds' points and morale about the clock (marks: ♛ throne, ✦ 표식, ⚑ 연합). */
function grandHud(G, W, ctx, cw, ch, u, d) {
  const J = W.jg, left = Math.max(0, Math.ceil(W.left));
  const boxW = 54 * u, boxH = 18 * u, bx = cw / 2 - boxW / 2, by0 = 4 * u;
  const room = cw / 2 - 27 * u - 4 * u - 196 * d;
  const barW = Math.min(190 * u, cw / 2 - boxW / 2 - 12 * u, Math.max(room, 60 * d));
  const goal = Math.max(150, ...W.score);
  const half = (barW - 3 * u) / 2;
  const slots = [[bx - 4 * u - barW, half], [bx - 4 * u - barW + half + 3 * u, half], [bx + boxW + 4 * u, half], [bx + boxW + 4 * u + half + 3 * u, half]];
  W.hudBox = { bars: [bx - 5 * u - barW, by0 - 2 * u, barW * 2 + boxW + 10 * u, boxH + 4 * u], timer: [bx, by0 - 2 * u, boxW, boxH] };
  W.teamIds.forEach((t, i) => {
    const [x, w] = slots[i];
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - u, by0 - u, w + 2 * u, 20 * u);
    ctx.fillStyle = 'rgba(60,60,60,0.8)';
    ctx.fillRect(x, by0, w, 7 * u);
    ctx.fillStyle = teamCol('bar', t);
    ctx.fillRect(x, by0, w * clamp(W.score[t] / goal, 0, 1), 7 * u);
    // 사기
    ctx.fillStyle = 'rgba(60,60,60,0.8)';
    ctx.fillRect(x, by0 + 16 * u, w, 2.5 * u);
    ctx.fillStyle = J.morale[t] < JANGAN.morale.low ? '#ff5a3a' : '#ffd040';
    ctx.fillRect(x, by0 + 16 * u, w * J.morale[t] / 100, 2.5 * u);
    ctx.font = `${Math.round(9 * u)}px G9`;
    ctx.textAlign = 'left';
    const mark = (J.throne.owner === t ? '♛' : '') + (J.mark === t ? '✦' : '') + (J.union.includes(t) ? '⚑' : '');
    hudText(`${mark}${W.teams[t].name} ${Math.round(W.score[t])}`, x + 2 * u, by0 + 14 * u, teamCol('name', t));
  });
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(bx, by0 - 2 * u, boxW, boxH);
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(bx + u, by0 - u, boxW - 2 * u, boxH - 2 * u);
  ctx.fillStyle = W.left <= 60 ? '#ffe0c0' : '#f4ead2';
  ctx.fillRect(bx + 2 * u, by0, boxW - 4 * u, boxH - 4 * u);
  ctx.font = `bold ${Math.round(12 * u)}px G11`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1a0a';
  ctx.fillText(W.left <= 0 && W.overtime > 0 ? '연장' : `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`, cw / 2, by0 + 11 * u);
  grandPanel(G, W);
}
function jgPanelDirty(W) { W.panelT = -9; W.actKey = ''; }
/** The DOM panel under the top bar: the phase, posts, bridges, throne, the mark; and the hero's keys (명령, 책략, 부활권, 일기토). */
function grandPanel(G, W) {
  const J = W.jg;
  let el = document.getElementById('grand-hud');
  if (!el) {
    el = document.createElement('div');
    el.id = 'grand-hud';
    el.innerHTML = '<div id="grand-phase"></div><div id="grand-posts"></div><div id="grand-gates"></div><div id="grand-relic"></div><div id="grand-altar"><i></i><span></span></div><div id="grand-score" hidden></div>';
    document.body.append(el);
  }
  el.hidden = !!W.over;
  jgActs(G, W);
  if (W.over || G.t - (W.panelT || -9) < 0.25) return;
  W.panelT = G.t;
  const name = t => W.teams[t].name;
  const ph = J.phase === 1 ? `1국면 보급지 (${Math.max(0, Math.ceil(JANGAN.p1 - W.t))}초, 넷이면 즉시)` : J.phase === 2 ? '2국면 해자 다리: 봉인석 파쇄' : `3국면 옥좌${J.allOpenAt ? ` (봉인 해제 ${Math.max(0, Math.ceil(J.allOpenAt - W.t))}초)` : ''}`;
  el.querySelector('#grand-phase').textContent = ph + (J.cmd ? `  명령: ${J.cmd.kind === 'post' ? postOf(W, J.cmd.id).short : J.cmd.kind === 'seal' ? W.gates[J.cmd.id].name : '옥좌'}` : '');
  el.querySelector('#grand-posts').innerHTML = J.posts.map(q => `<b style="color:${q.owner >= 0 ? teamCol('name', q.owner) : '#bbb'}">${q.short}${q.owner >= 0 && !q.link ? '(고립)' : ''}</b>`).join(' ');
  el.querySelector('#grand-gates').textContent = J.phase < 2 ? '봉인석: 2국면부터' : W.gates.map(g => `${g.name.replace(' 다리', '')} ${sealOpen(W, g, 0) ? '열림' : Math.ceil(Math.max(0, g.hpT[0]) / g.maxHp * 100) + '%'}`).join('  ');
  const B = J.beast, P = J.pearl, by = relicBy(W);
  let rl = '';
  if (B && !B.body) rl = `영수 출현 ${Math.max(0, Math.ceil(B.warn - W.t))}초`;
  else if (B && B.body && !B.body.dead) rl = `영수 가루다 ${Math.ceil(B.body.hp / B.body.maxHp * 100)}%`;
  if (P.state === 'ground') rl = '여의주: 바닥에';
  else if (P.state === 'carried') rl = `여의주: ${by === W.hero ? '내가 들었다, 제단으로' : `${name(by.team)} ${by.name}`}${P.offer > 0.02 ? ` 봉헌 ${Math.round(P.offer * 100)}%` : ''}`;
  if (J.mark >= 0) rl += `${rl ? '  ' : ''}표식 ${name(J.mark)}, 연합 ${J.union.map(name).join(', ')}`;
  const on = J.ploys.filter(x => !x.done).map(x => `${name(x.team)} ${PLOYS[x.kind].name} ${Math.ceil(x.until - W.t)}`);
  if (on.length) rl += `${rl ? '  ' : ''}책략: ${on.join(', ')}`;
  el.querySelector('#grand-relic').textContent = rl;
  const T = J.throne, al = el.querySelector('#grand-altar');
  al.hidden = J.phase < 3;
  if (J.phase >= 3) {
    al.querySelector('i').style.width = `${Math.min(100, T.owner >= 0 ? T.holdT / throneNeed(W) * 100 : 0).toFixed(1)}%`;
    al.querySelector('i').style.background = T.owner >= 0 ? teamCol('bar', T.owner) : '#888';
    al.querySelector('span').textContent = T.owner >= 0 ? `옥좌 ${name(T.owner)} ${Math.floor(T.holdT)} / ${Math.round(throneNeed(W))}초${T.contest ? ' 다툼' : ''}` : '옥좌 빔';
  }
  el.querySelector('#grand-score').textContent = W.teamIds.map(t => `${name(t)} ${Math.round(W.score[t])}`).join(', ');
  el.dataset.phase = W.gphase;
}
/** The hero's keys: 명령 (a list of where), 책략 (four), 부활권, 일기토. None in a watched or AI-only war. */
function jgActs(G, W) {
  const J = W.jg;
  let el = document.getElementById('jg-act');
  if (!el) {
    el = document.createElement('div');
    el.id = 'jg-act';
    // (전술 2×2 열 왼쪽, 같은 높이: top 118px이면 전술 키를 덮었다)
    el.style.cssText = 'position:fixed;right:calc(env(safe-area-inset-right) + 116px);top:min(44%, calc(100% - 240px));z-index:30;display:flex;flex-direction:row-reverse;gap:4px;align-items:flex-start;font:12px G9,sans-serif';
    document.body.append(el);
    el.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-jg]');
      if (!b) return;
      const [k, a, i] = b.dataset.jg.split(':');
      const W2 = A.G() && A.G().war;
      if (!W2 || !W2.jg) return;
      if (k === 'menu') { W2.jgMenu = W2.jgMenu === a ? '' : a; jgPanelDirty(W2); return; }
      W2.jgMenu = '';
      if (k === 'cmd') jgCommand(a, a === 'seal' ? +i : i);
      else if (k === 'ploy') jgPloy(a);
      else if (k === 'ticket') { if (A.G().dead && W2.jg.tickets[0] > 0) useTicket(W2, 0, W2.hero); }
      else if (k === 'duel') jgDuel();
      jgPanelDirty(W2);
    });
  }
  const off = W.over || W.aiOnly || (W.countdown || 0) > 0;
  el.hidden = off;
  if (off) return;
  const foe = duelFoe(W);
  const key = `${W.jgMenu}|${J.phase}|${J.ployLeft[0]}|${J.tickets[0]}|${G.dead}|${!!foe}|${J.cmd ? J.cmd.kind + J.cmd.id : ''}|${J.ploys.some(p => p.team === 0 && !p.done)}|${Array.from(W.sealPass).join('')}`;
  if (W.actKey === key) return;
  W.actKey = key;
  const btn = (k, t, dim = false) => `<button class="btn" data-jg="${k}" style="padding:3px 8px;min-width:64px${dim ? ';opacity:0.45' : ''}">${t}</button>`;
  // (펼친 목록은 단추 열 왼쪽에 두 줄 격자로: 아래로 늘어뜨리면 800x360에서 화면 밑으로 잘렸다)
  let h = '', sub = '';
  h += btn('menu:cmd', J.cmd ? '명령 중' : '명령');
  if (W.jgMenu === 'cmd') {
    sub += J.posts.map(q => btn(`cmd:post:${q.id}`, `${q.short} 점령`)).join('');
    if (J.phase >= 2) sub += W.gates.map((g, i) => (sealOpen(W, g, 0) ? '' : btn(`cmd:seal:${i}`, `${g.name} 공성`))).join('');
    if (J.phase >= 3) sub += btn('cmd:throne', '옥좌');
    sub += btn('cmd:free', '해제');
  }
  const busy = J.ploys.some(p => p.team === 0 && !p.done);
  h += btn('menu:ploy', `책략 ${J.ployLeft[0]}`, !J.ployLeft[0] || busy);
  if (W.jgMenu === 'ploy' && J.ployLeft[0] && !busy) for (const k of Object.keys(PLOYS)) if (k !== 'smash' || J.phase >= 2) sub += btn(`ploy:${k}`, PLOYS[k].name);
  if (G.dead) h += btn('ticket', `부활권 ${J.tickets[0]}`, !J.tickets[0]);
  if (foe) h += btn('duel', '일기토');
  el.innerHTML = `<div style="display:flex;flex-direction:column;gap:4px">${h}</div>${sub ? `<div style="display:grid;grid-template-columns:repeat(2,auto);gap:4px;align-content:start">${sub}</div>` : ''}`;
}

// ---------------------------------------------------------------- drawing

function drawMap(camX, camY) {
  const G = A.G(), W = G.war, m = W.map, ctx = A.ctx, VW = A.VW(), VH = A.VH();
  if (window.__dbgWar && window.__dbgWar.nomap) {
    ctx.fillStyle = '#000';
    ctx.fillRect(camX, camY, VW, VH);
    return;
  }
  const c = m.chunk;
  // Into the ground's buffer (game.js drawGroundCached): painted again only as the view leaves it.
  const pre = fieldPre(W.def), big = bigField(m);
  if (big) {
    // (a big field: the pieces about the view and one beyond, asked ahead of the walk)
    const mx = camX + VW / 2, my = camY + VH / 2;
    for (let cy = Math.max(0, Math.floor((camY - c / 2) / c)); cy * c < Math.min(m.h, camY + VH + c / 2); cy++)
      for (let cx = Math.max(0, Math.floor((camX - c / 2) / c)); cx * c < Math.min(m.w, camX + VW + c / 2); cx++) fieldNeed(`${pre}${cx}_${cy}.${m.ext || 'png'}`, m, mx, my);
  }
  A.drawGroundCached(`war:${pre}`, camX, camY, (g, x0, y0, w, h) => {
    let ok = true;
    for (let cy = Math.max(0, Math.floor(y0 / c)); cy * c < Math.min(m.h, y0 + h); cy++)
      for (let cx = Math.max(0, Math.floor(x0 / c)); cx * c < Math.min(m.w, x0 + w); cx++) {
        const path = `${pre}${cx}_${cy}.${m.ext || 'png'}`, im = mapBms.get(path) || A.images[path];
        if (!im || !im.width) { ok = false; if (big) fieldNeed(path, m, x0 + w / 2, y0 + h / 2); continue; }
        const sx = Math.max(0, Math.floor(x0 - cx * c)), sy = Math.max(0, Math.floor(y0 - cy * c));
        const sw = Math.min(im.width - sx, Math.ceil(x0 + w - cx * c - sx) + 1), sh = Math.min(im.height - sy, Math.ceil(y0 + h - cy * c - sy) + 1);
        if (sw > 0 && sh > 0) g.drawImage(im, sx, sy, sw, sh, cx * c + sx, cy * c + sy, sw, sh);
      }
    if (W.def.dim) { g.fillStyle = W.def.dim; g.fillRect(x0, y0, w, h); }
    return ok;
  });
  // Test (__dbgWar.walls): the walk grid's closed tiles over the map, to hold against its walls.
  if (window.__dbgWar && window.__dbgWar.walls) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,0,0,0.3)';
    ctx.strokeStyle = 'rgba(255,0,0,0.6)';
    for (let y = Math.max(0, Math.floor(camY / TILE)); y * TILE < camY + VH && y < m.rows; y++)
      for (let x = Math.max(0, Math.floor(camX / TILE)); x * TILE < camX + VW && x < m.cols; x++)
        if (!m.walk[y * m.cols + x]) { ctx.fillRect(x * TILE, y * TILE, TILE, TILE); ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1); }
    ctx.restore();
  }
}

/** Under the bodies: the flags' circles, the cart, the gate's doors, the crates, the posts. */
function drawGround() {
  const G = A.G(), W = G.war, ctx = A.ctx;
  composeTick();
  if (W.raid) return drawRaidGround(G, W, ctx);
  const ring = (x, y, r, color, k = 1) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x * TILE + TILE / 2, y * TILE + TILE / 2, r * TILE, r * TILE * 0.62, 0, 0, Math.PI * 2 * k);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  // (PK 결투: the ring the 1:1 is fought in, about the two)
  const pd = W.pk && W.pk.duel;
  if (pd && pd.state === 'on' && !G.dead) ring((pd.foe.tx + W.hero.tx) / 2, (pd.foe.ty + W.hero.ty) / 2, PK.ringR, '#ffd040');
  // 신단 · 충차: the ring that counts, as a 거점's (what is seen is what counts).
  const sh = W.shrine;
  if (sh && (sh.state === 'up' || sh.state === 'soon')) {
    const col = SHRINE_KINDS[sh.kind].col;
    ring(sh.x, sh.y, SHRINE.r, sh.contest ? (Math.floor(G.t * 6) % 2 ? '#ffd040' : col) : sh.state === 'soon' && Math.floor(G.t * 3) % 2 ? '#ffffff' : col);
    if (Math.abs(sh.prog) > 0.01) {
      ctx.save();
      ctx.strokeStyle = sh.prog < 0 ? '#58e868' : '#ff4a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sh.x * TILE + TILE / 2, sh.y * TILE + TILE / 2, SHRINE.r * TILE + 3, SHRINE.r * TILE * 0.62 + 3, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, Math.abs(sh.prog)));
      ctx.stroke();
      ctx.restore();
    }
  }
  if (W.ram && W.ram.state === 'up') ring(W.ram.x / TILE - 0.5, (W.ram.y + 6) / TILE - 1, 2.5, W.attacker === 0 ? '#58e868' : '#ff4a3a');
  if (W.flags) for (const f of W.flags) {
    const col = f.owner === 0 ? '#58e868' : f.owner === 1 ? '#ff4a3a' : '#d8d8d8';
    ring(f.x, f.y, 2.2, f.contest ? (Math.floor(G.t * 6) % 2 ? '#ffd040' : col) : col);
    // The progress round the ring.
    if (f.prog > -1 && f.prog < 1) {
      ctx.save();
      ctx.strokeStyle = f.prog < 0 ? '#58e868' : '#ff4a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(f.x * TILE + TILE / 2, f.y * TILE + TILE / 2, 2.2 * TILE + 3, 2.2 * TILE * 0.62 + 3, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.abs(f.prog));
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const z of W.zones) ring(z.x, z.y, 1.5, z.owner === 0 && G.t < z.until ? '#58e868' : z.owner === 1 && G.t < z.until ? '#ff4a3a' : '#9ad8ff');
  // A 진영대장 winding up: the floor under its reach flashes red (연's danger telegraph).
  if (W.jaeng) drawJaengGround(G, W, ctx);
  if (W.grand) drawGrandGround(G, W, ctx);
  for (const t of W.teams) {
    const w = t.cmd && t.cmd.wind;
    if (!w) continue;
    const blink = Math.floor(G.t * 10) % 2;
    ctx.save();
    ctx.fillStyle = blink ? 'rgba(230,30,20,0.45)' : 'rgba(230,30,20,0.25)';
    for (let x = w.x - w.r; x <= w.x + w.r; x++)
      for (let y = w.y - w.r; y <= w.y + w.r; y++)
        if (hypot(x - w.x, y - w.y) <= w.r) ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    ctx.restore();
  }
  if (W.L) drawM2Ground(G, W, ctx, ring);
  if (W.cart) {
    // The road ahead, a dotted line to the end.
    ctx.save();
    ctx.fillStyle = 'rgba(255,200,80,0.35)';
    for (let i = Math.ceil(W.cart.i); i < W.path.length; i += 2) {
      const [x, y] = W.path[i];
      ctx.fillRect(x * TILE + TILE / 2 - 2, y * TILE + TILE / 2 - 2, 4, 4);
    }
    ctx.restore();
    ring(W.cart.tx, W.cart.ty, CART.ring, W.attacker === 0 ? '#58e868' : '#ff4a3a');
  }
}

/** A raid's arena: the floor beyond its edge darkened, a ring where the fallen get up. */
function drawRaidGround(G, W, ctx) {
  const p = G.player, VW = A.VW(), VH = A.VH(), x0 = p.x - VW, y0 = p.y - VH, x1 = p.x + VW, y1 = p.y + VH;
  const aw = W.map.w, ah = W.map.h;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  if (x0 < 0) ctx.fillRect(x0, y0, -x0, y1 - y0);
  if (x1 > aw) ctx.fillRect(aw, y0, x1 - aw, y1 - y0);
  if (y0 < 0) ctx.fillRect(Math.max(0, x0), y0, Math.min(aw, x1) - Math.max(0, x0), -y0);
  if (y1 > ah) ctx.fillRect(Math.max(0, x0), ah, Math.min(aw, x1) - Math.max(0, x0), y1 - ah);
  const [cx, cy] = W.camp;
  ctx.save();
  ctx.strokeStyle = '#9ad8ff';
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx * TILE + TILE / 2, cy * TILE + TILE / 2, 3 * TILE, 3 * TILE * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawPools(G, W, ctx);
  drawBond(G, W, ctx);
  drawTaskMarks(G, W, ctx);
  drawRageRings(G, ctx);
}

/** Every war body drawn in the field's order: fighters as their class, units in 연's sheets. */
function drawBody(b) {
  const G = A.G(), W = G.war, ctx = A.ctx;
  if (b.gate || !onScreen(b) || (window.__dbgWar && window.__dbgWar.nobody)) return;
  if (W.duel && b.team === 1 && W.duel.readyT === undefined) return; // (1:1의 상대: 모습이 다 그려지기 전엔 이름표·체력바만 떠 있지 않게)
  const dbg = window.__dbgWar || {};
  if (b.wprop === 'mhWatch') return drawMhWatch(G, W, b.w);
  if (b.wprop) return dbg.noprop ? null : drawWarProp(W, b);
  if (W.tac && !W.raid) drawTacMark(W, b);
  if (W.mhLock === b) drawLockMark(G, b);
  // (무한장's 잠행: a shimmer only, no bar nor name over it)
  const mhHid = W.muhan && b.hidden > G.t;
  const alpha = (mhHid ? 0.16 + 0.06 * Math.sin(G.t * 9) : b.hidden > G.t ? 0.4 : b.lurk > G.t ? (b.team === 0 ? 0.6 : 0.45) : 1) * overAlpha(W, b);
  const pose = b.poseT > 0 ? b.pose : b.moving ? 'walk' : 'idle';
  let top = 50;
  if (dbg.noframe) top = 50;
  else if (b.cls) {
    if (b.cue && G.t - b.cue.t < 0.5 && !dbg.nocue) drawCue(ctx, b, G.t - b.cue.t);
    // (무기 외형 등급 2026-11-29: a final or top weapon worn as a special — 사흉수 3단·용무기 백·악마 심판의낫·사신수 — in the hero's own aura)
    // (진영 오라 2026-12-12: 처음엔 문파원 모두에게 깔았으나 "전 캐릭이 다 보여서 눈 아프다" → 영웅(game.js drawHero)과 내 원수 하나만.
    //  원수의 발밑 불고리·문양은 '저놈이다' 표시도 겸한다)
    if (b.nemesis && !b.dead && W.sides && W.sides[b.team] && A.sideAura) A.sideAura(b.x, b.y, performance.now(), W.sides[b.team], b.promo >= 9, alpha * 0.8);
    const ou = b.nemesis && !b.dead && b.ougiT > G.t && A.ougiLook; // (진영 오의 그림: 원수만, 영웅 것과 같은 계열별 그림)
    if (ou) A.ougiLook(b.x, b.y, performance.now(), b.sideK, b.cls.id, G.t - b.ougiT0, b.ougiT - G.t, false, alpha);
    if (b.gear && !b.dead && !dbg.noglow && !(A.weaponAura && A.weaponAura(b, G.t)) && b.gear.glow) drawGlow(ctx, b, b.gear.glow);
    drawFighter(b, b.x, b.y, pose, alpha) || A.drawYhero2(b.cls, b.gear, b, b.x, b.y, pose, alpha) || A.drawYhero(b.cls.id, b.gear ? b.gear.armor : 0, b, b.x, b.y, pose, alpha);
    if (ou) A.ougiLook(b.x, b.y, performance.now(), b.sideK, b.cls.id, G.t - b.ougiT0, b.ougiT - G.t, true, alpha);
    top = 50;
  } else {
    const yu = b.unit && A.yunit({ id: b.unit });
    if (yu) {
      const an = A.yunitAnim(yu.u, b);
      if (an) drawUnit(yu, b, an.a.row, an.f, an.dx > 0, alpha);
      top = Math.min(110, (yu.u.foot[1] - 8) * b.scale);
    }
  }
  if (dbg.nooverlay || mhHid) return;
  // Bar and team marker (연's ▼, green for us, red for them) in one kept picture by step of
  // health; the name under the feet.
  // The ▼ from one shared picture per side, the bar in plain rectangles.
  const mk = markerPic(b.team), bw = b.cmdr ? 44 : 24, k = Math.max(0, b.hp / b.maxHp);
  const bx = Math.round(b.x - bw / 2), by = Math.round(b.y - top - 2);
  // A raid has no sides to tell apart: no ▼ over its raiders.
  let mkH = 0;
  if (mk && !W.raid) { const s = b.cmdr ? 1.4 : 1; mkH = Math.round(mk.height * s) + 1; ctx.drawImage(mk, Math.round(b.x - mk.width * s / 2), by - mkH, Math.round(mk.width * s), Math.round(mk.height * s)); }
  ctx.fillStyle = '#000';
  ctx.fillRect(bx - 1, by, bw + 2, 4);
  ctx.fillStyle = teamCol('bar', b.team);
  ctx.fillRect(bx, by + 1, Math.round(bw * k), 2);
  if (b.shield > G.t) { ctx.fillStyle = '#9ad8ff'; ctx.fillRect(bx, by + 3, bw, 1); }
  // 칭호 (titlesOf): the notable's over the ▼ — near the hero, or an ace anywhere in view (메뉴 「칭호 표시」)
  let lift = 0;
  if (b.cls && !b.dead && aceTitle(b) && A.drawTitle && (!A.titlesShown || A.titlesShown(false)) && (b.ace || d2(b, W.hero) < 10)) {
    lift = A.drawTitle(b.title, b.x, by - mkH - 1, true) + 1;
    ctx.font = '8px G7';
    ctx.textAlign = 'center';
  }
  ctx.font = '8px G7';
  ctx.textAlign = 'center';
  const nameCol = b.cmdr ? '#ffd040' : b.leader ? teamCol('lead', b.team) : teamCol('name', b.team);
  // Level of detail: names near the hero (and the leaders' and 진영대장's) only.
  const dh = d2(b, W.hero);
  if (b.troop ? dh < 4 : (dh < 8 || b.leader || b.cmdr)) {
    // The name, outlined once into a small picture and kept (four fillTexts a name a frame added up).
    // (the key kept on the body while its name, colour and rank stand: a new string a fighter a frame before)
    if (b.labN !== b.name || b.labC !== nameCol || b.labR !== b.rank) { b.labN = b.name; b.labC = nameCol; b.labR = b.rank; b.labKey = b.name + nameCol + (b.rank || ''); }
    const key = b.labKey;
    let lab = labels.get(key);
    if (!lab) {
      lab = document.createElement('canvas');
      const g = lab.getContext('2d');
      g.font = '8px G7';
      // 칭호: the rank's star after the name (★ in the rank's colour, its number small beside it).
      const tw = Math.ceil(g.measureText(b.name).width), sw = b.rank ? 17 : 0;
      const w = tw + sw + 4;
      lab.width = w;
      lab.height = 12;
      g.font = '8px G7';
      g.textAlign = 'left';
      g.fillStyle = '#000';
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) g.fillText(b.name, 2 + dx, 9 + dy);
      g.fillStyle = nameCol;
      g.fillText(b.name, 2, 9);
      if (b.rank) {
        const x0 = 2 + tw + 2;
        g.font = 'bold 10px G9';
        g.fillStyle = '#000';
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 0]]) g.fillText('★', x0 + dx, 10 + dy);
        g.fillStyle = RANK_COL[b.rank - 1];
        g.fillText('★', x0, 10);
        g.font = 'bold 7px G7';
        g.fillStyle = '#000';
        g.fillText(String(b.rank), x0 + 11, 11);
        g.fillStyle = RANK_COL[b.rank - 1];
        g.fillText(String(b.rank), x0 + 10, 10);
      }
      if (labels.size > 400) clearPics(labels);
      keep(labels, key, lab);
    }
    ctx.drawImage(lab, Math.round(b.x - lab.width / 2), Math.round(b.y + 9 - 9));
  }
  if (b.carry) {
    const im = A.pic('prop/war_cart3.png');
    drawLabel('보급', b.x, b.y - top - 18 - lift, '#ffd27a');
  }
  // 분대 전술 over its leader (ours always; another's 매복 only once it springs).
  if (b.leader && b.squad && !W.raid && !b.carry) {
    const tg = sqTag(b.squad);
    if (tg && (b.team === 0 || tg !== SQ_TAC.ambush)) {
      const q = b.squad;
      if (q.tagFor !== tg || q.tagName !== q.name) { q.tagFor = tg; q.tagName = q.name; q.tagText = `${q.name}: ${tg.name}`; }
      drawLabel(q.tagText, b.x, b.y - top - 18 - lift, tg.col);
    }
  }
  if (b.bubble && dh < 8 && G.t - b.bubble.t < 1.4 && G.t >= b.bubble.t) A.drawBubble(b.bubble.text, b.x, b.y - top - 14 - lift, G.t - b.bubble.t);
  if (b.emo && dh < 9) drawEmo(b, b.y - top - lift - (b.bubble && G.t - b.bubble.t < 1.4 ? 38 : 10));
  // Held: 연's own stun icon over the head (a word over every held fighter of a crowd was a wall of text).
  // (쉼 없는 싸움: every status on it in a row — 기절, 묶임, 저주, 절망, 둔화 — so a 지존 pinned by a pack is seen at a glance)
  stIcons(G, ctx, b, b.y - top - 26 - lift);
  // 집중: a 지존 a pack is swarming (a red ring under it, the word over it)
  if (b.jz && b.swarmN >= 2 && !b.dead) focusMark(G, ctx, b.x, b.y, b.y - top - 38 - lift);
  if (W.pk && !b.dead && b.cls) drawPkMark(W, b, b.y - top - 38 - lift - (b.jz && b.swarmN >= 2 ? 12 : 0));
}
const ST_ICON = { stun: 'icon_stun', root: 'icon_freezen', curse: 'debuff_gumiho_01', despair: 'debuff_dead_1' };
const ST_ON = []; // (reused: a new array a fighter a frame before)
function stIcons(G, ctx, b, y) {
  const on = ST_ON;
  on.length = 0;
  if (b.stun > 0.3) on.push('stun');
  if (b.rootT > G.t) on.push('root');
  if (b.curse > 0) on.push('curse');
  if (b.despairT > G.t) on.push('despair');
  const slow = b.slow > 0;
  if (!on.length && !slow) return;
  const n = on.length + (slow ? 1 : 0), w = 14; // (고수 견제: 10 → 14, a pinned 지존 seen at a glance)
  let x = Math.round(b.x - (n * w + (n - 1)) / 2);
  for (const k of on) {
    const im = A.images[`hud/st_${ST_ICON[k]}.png`];
    if (im && im.width) ctx.drawImage(im, x, Math.round(y), w, w);
    x += w + 1;
  }
  if (slow) {
    // 둔화 has no icon of 연's: a small blue down mark
    ctx.fillStyle = '#000';
    ctx.fillRect(x, Math.round(y), w, w);
    ctx.fillStyle = '#7ac8ff';
    ctx.beginPath(); ctx.moveTo(x + 1.5, y + 2.5); ctx.lineTo(x + w - 1.5, y + 2.5); ctx.lineTo(x + w / 2, y + w - 1.5); ctx.fill();
  }
}
/** 부활 being cast on a fallen one: a gold ring filling with the cast and a column of light. */
function raiseMark(G, ctx, g) {
  const k = clamp(g.raise / RISE.raise, 0, 1), x = g.x, y = g.y - 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,230,140,${0.25 + 0.3 * k})`;
  ctx.fillRect(Math.round(x - 9), Math.round(y - 80 * k), 18, Math.round(80 * k));
  ctx.fillStyle = `rgba(255,250,210,${0.3 + 0.4 * k})`;
  ctx.fillRect(Math.round(x - 3), Math.round(y - 80 * k), 6, Math.round(80 * k));
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(x, y, 22, 9, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffe48a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, 22, 9, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
  ctx.restore();
  ctx.font = '10px G7';
  ctx.textAlign = 'center';
  drawLabel('부활', x, y - 34, '#ffe48a');
}
function focusMark(G, ctx, x, y, ty) {
  const k = 0.75 + 0.25 * Math.sin(G.t * 8);
  ctx.save();
  ctx.strokeStyle = `rgba(255,60,40,${0.85 * k})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 19, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  // (a sight's four ticks on the ring, turning slowly: one marked to be swarmed)
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = G.t * 1.5 + i * Math.PI / 2, cx = Math.cos(a), cy = Math.sin(a);
    ctx.moveTo(x + cx * 15, y - 2 + cy * 6);
    ctx.lineTo(x + cx * 24, y - 2 + cy * 10);
  }
  ctx.stroke();
  ctx.restore();
  ctx.font = '10px G7';
  ctx.textAlign = 'center';
  drawLabel('집중', x, ty, '#ff5a3a');
}

// The caster's cue (castFx): a soft glow of its side's colour, flat on the ground under it, swelling
// and fading over half a second; one small kept picture a side, laid on additively.
const cuePics = [null, null, null, null];
function drawCue(ctx, b, t) {
  const team = teamIx(b.team);
  let pic = cuePics[team];
  if (!pic) {
    pic = cuePics[team] = document.createElement('canvas');
    pic.width = 64;
    pic.height = 64;
    const g = pic.getContext('2d'), col = ['90,255,120', '255,90,60', '200,120,255', '90,170,255'][team];
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, `rgba(${col},0.95)`);
    gr.addColorStop(0.45, `rgba(${col},0.55)`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }
  const k = b.cue.k, grow = 0.6 + 0.8 * Math.min(1, t / 0.18), w = 58 * k * grow, h = w * 0.42;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = (t < 0.1 ? 1 : 1 - (t - 0.1) / 0.4) * 0.9;
  ctx.drawImage(pic, Math.round(b.x - w / 2), Math.round(b.y - 2 - h / 2), Math.round(w), Math.round(h));
  // and a column of light rising over it for a great one
  if (k >= 1) {
    const ch = 70 * Math.min(1, t / 0.12);
    ctx.globalAlpha *= 0.55;
    ctx.drawImage(pic, Math.round(b.x - 9), Math.round(b.y - ch), 18, Math.round(ch));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * Keeps a composited picture, and swaps it for an ImageBitmap once one is made: a bitmap stays on
 * the GPU, while a plain canvas drawn into the field is uploaded again at every draw — with fifty
 * fighters that upload was most of a frame.
 */
function keep(map, key, c) { cacheBitmap(map, key, c); }
/**
 * `c` kept under `key` (or `entry`, an object holding it as .c), swapped for its bitmap once made. A bitmap that comes back
 * after its key was replaced or the map cleared is closed (it was dropped unclosed: GPU memory held till the collector
 * came, as keepFrame and releaseWar already did right).
 */
function cacheBitmap(map, key, c, entry = null) {
  map.set(key, entry || c);
  if (!window.createImageBitmap) return;
  createImageBitmap(c).then(bm => {
    const cur = map.get(key);
    if (entry ? cur === entry : cur === c) { if (entry) entry.c = bm; else map.set(key, bm); } else bm.close();
  }).catch(() => {});
}
/** A cache of pictures emptied: its bitmaps closed first (a plain map.clear() left them to the collector). */
function clearPics(map) {
  for (const v of map.values()) { const pic = v && (v.pic || v.c || v); if (pic && pic.close) pic.close(); }
  map.clear();
}
/**
 * The box of a composed frame that holds its drawn pixels (all else is empty). Read from the canvas once for each `o.box` (a
 * key of what decides the pixels' coverage: the class's rig, its row and frame, each layer's sheet — not its dye, which leaves
 * the alpha as it was), so a look that shares another's sheets, or another war's, reads nothing; a frame's mirror is the
 * mirror of the box read for its other side (that it is checked, the first frames: a box read for both sides).
 * (3000 frames each read back whole — getImageData, 264×243 — were most of a 통합 대항전's opening count.)
 */
const boxMemo = new Map();
let mirrorChecks = 0, mirrorOk = true;
function drawnBox(c, o) {
  const k = o && o.box;
  if (!k) return scanBox(c);
  const mk = o.mirror ? k + 'm' : k;
  let box = boxMemo.get(mk);
  if (box) return box;
  const other = o.mirror && mirrorOk && boxMemo.get(k);
  const flip = other && (other.empty ? other : { x: c.width - other.x - other.w, y: other.y, w: other.w, h: other.h });
  if (flip && mirrorChecks >= 24) box = flip;
  else {
    box = scanBox(c);
    if (flip) { mirrorChecks++; if (flip.x !== box.x || flip.y !== box.y || flip.w !== box.w || flip.h !== box.h) mirrorOk = false; }
  }
  if (boxMemo.size > 40000) boxMemo.clear();
  boxMemo.set(mk, box);
  return box;
}
function scanBox(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height;
  const d = new Uint32Array(g.getImageData(0, 0, W, H).data.buffer);
  // The drawn box: rows from the top and bottom, then columns only within those rows.
  const AM = 0xff000000; // alpha, little-endian
  let y0 = 0, y1 = H - 1, x0 = W, x1 = -1;
  const rowEmpty = y => { for (let i = y * W, e = i + W; i < e; i++) if (d[i] & AM) return false; return true; };
  while (y0 < H && rowEmpty(y0)) y0++;
  while (y1 > y0 && rowEmpty(y1)) y1--;
  if (y0 < H) {
    for (let y = y0; y <= y1; y++) {
      const r = y * W;
      for (let x = 0; x < x0; x++) if (d[r + x] & AM) { x0 = x; break; }
      for (let x = W - 1; x > x1; x--) if (d[r + x] & AM) { x1 = x; break; }
    }
  }
  return x1 >= x0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, w: 1, h: 1, empty: true };
}
/** A body's frame kept cropped to what is drawn (most of a cell is empty): { pic, ox, oy }.
 *  `c` is the one canvas every frame is drawn on (composeCanvas): only the drawn box is copied out,
 *  into a canvas of its own size, then into a bitmap of it (that canvas emptied at once). A war makes
 *  some 3000 frames in its opening count: a canvas of the whole cell each (and the box first drawn
 *  from it) was some 300 MB of canvases left for the collector — a phone's WebView was killed there. */
function keepFrame(key, c, o) {
  const box = drawnBox(c, o);
  // (A frame made ahead, runWarm: its bitmap cut straight from the compose canvas — the canvas is copied as the call is made —
  //  and the frame kept once the bitmap is in: no canvas of its own, its context and copy, for each of the war's 3000 frames.)
  if (o && o.defer && window.createImageBitmap) {
    const e = { pic: null, sx: 0, sy: 0, w: box.w, h: box.h, ox: box.x, oy: box.y, R: o.R || 1 }, gen = warmGen;
    o.defer.push(createImageBitmap(c, box.x, box.y, box.w, box.h).then(bm => {
      if (gen !== warmGen || frames.has(key)) { bm.close(); return; }
      e.pic = bm;
      framesMade++;
      if (e.R > 1) hdWBytes += e.w * e.h * 4;
      if (frames.size > FRAMES_MAX) dropFrame(frames.keys().next().value);
      frames.set(key, e);
      lookAny.set(key.slice(0, key.indexOf('|')), key);
    }).catch(() => {}));
    return e;
  }
  const crop = document.createElement('canvas');
  crop.width = box.w;
  crop.height = box.h;
  crop.getContext('2d').drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  const e = { pic: crop, sx: 0, sy: 0, w: box.w, h: box.h, ox: box.x, oy: box.y, R: (o && o.R) || 1 };
  framesMade++;
  if (e.R > 1) hdWBytes += e.w * e.h * 4;
  if (frames.size > FRAMES_MAX) dropFrame(frames.keys().next().value);
  frames.set(key, e);
  lookAny.set(key.slice(0, key.indexOf('|')), key);
  if (window.createImageBitmap) {
    createImageBitmap(crop).then(bm => {
      if (e.pic === crop && frames.get(key) === e) e.pic = bm; else bm.close();
      crop.width = crop.height = 0;
    }).catch(() => {});
  }
  return e;
}
/** A kept frame let go (the oldest, past FRAMES_MAX; a war left): its bitmap or canvas emptied now. */
function dropFrame(key) {
  const e = frames.get(key);
  frames.delete(key);
  if (e) e.gone = true; // (a body's kept frame, drawFighter's b.fc, is made again)
  if (e && e.R > 1) hdWBytes -= e.w * e.h * 4;
  freePic(e && e.pic);
}
function freePic(pic) {
  if (!pic) return;
  if (pic.close) pic.close();
  else if (pic.getContext) pic.width = pic.height = 0;
}
/** A kept frame drawn with its top left at (x, y) of the cell. */
function blit(ctx, e, x, y) {
  const R = e.R || 1; // (화질 3차: a frame made at R canvas pixels a game pixel, hdSuffix)
  if (R > 1) ctx.drawImage(e.pic, e.sx, e.sy, e.w, e.h, x + e.ox / R, y + e.oy / R, e.w / R, e.h / R);
  else ctx.drawImage(e.pic, e.sx, e.sy, e.w, e.h, x + e.ox, y + e.oy, e.w, e.h);
}
const markers = [null, null, null, null];
// The ▼'s tint for each guild: ours green (hue turned), the first foe as 연 draws it (red), the third
// violet — 연's own arrow under a colour filter, as the 5차 icons are tinted (no new picture).
const MARK_TINT = ['hue-rotate(115deg) saturate(1.3) brightness(1.15)', null, 'hue-rotate(275deg) saturate(1.2) brightness(1.2)', 'hue-rotate(205deg) saturate(1.3) brightness(1.25)'];
function markerPic(team) {
  team = teamIx(team);
  if (markers[team]) return markers[team];
  const im = img('ui_event_red_arrow');
  if (!im) return null;
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 13;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.drawImage(MARK_TINT[team] ? A.tinted(im, MARK_TINT[team]) : im, 0, 0, 9, 13);
  markers[team] = c;
  if (window.createImageBitmap) createImageBitmap(c).then(bm => { markers[team] = bm; }).catch(() => {});
  return c;
}
/** Outlined words kept as pictures (four fillTexts a word a frame added up over a field). */
function drawLabel(text, x, y, color, font = '8px G7') {
  const key = text + color + font;
  let lab = labels.get(key);
  if (!lab) {
    lab = document.createElement('canvas');
    const g = lab.getContext('2d');
    g.font = font;
    const w = Math.ceil(g.measureText(text).width) + 4, h = parseInt(font.match(/(\d+)px/)[1], 10) + 4;
    lab.width = w;
    lab.height = h;
    g.font = font;
    g.textAlign = 'center';
    g.fillStyle = '#000';
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) g.fillText(text, w / 2 + dx, h - 3 + dy);
    g.fillStyle = color;
    g.fillText(text, w / 2, h - 3);
    if (labels.size > 400) clearPics(labels);
    keep(labels, key, lab);
    lab = labels.get(key);
  }
  A.ctx.drawImage(lab, Math.round(x - lab.width / 2), Math.round(y - lab.height + 3));
}
const plates = new Map();
function plateFor(team, step, shield, big) {
  const key = team + '|' + step + '|' + shield + '|' + big;
  let c = plates.get(key);
  if (c) return c;
  const im = img('ui_event_red_arrow');
  const k = big ? 1.8 : 1.3, mw = Math.round(7 * k), mh = Math.round(10 * k), bw = big ? 44 : 24;
  c = document.createElement('canvas');
  c.width = bw + 2;
  c.height = mh + 6;
  const g = c.getContext('2d');
  const tint = MARK_TINT[teamIx(team)];
  if (im) g.drawImage(tint ? A.tinted(im, tint) : im, Math.round((bw + 2 - mw) / 2), 0, mw, mh);
  g.fillStyle = '#000';
  g.fillRect(0, mh + 1, bw + 2, 4);
  g.fillStyle = teamCol('bar', team);
  g.fillRect(1, mh + 2, Math.round(bw * step / 12), 2);
  if (shield) { g.fillStyle = '#9ad8ff'; g.fillRect(1, mh + 4, bw, 1); }
  keep(plates, key, c);
  return c;
}

/** A 연 unit's frame (guards, the 진영대장), with its shadow, kept the same way. */
function drawUnit(yu, b, row, f, mirror, alpha) {
  const { u, im } = yu, [cw, ch] = u.cell, [fx, fy] = u.foot, s = b.scale || 1;
  const key = b.unit + '|' + row + '|' + f + (mirror ? 'm' : '');
  let c = frames.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.ceil(cw * s);
    c.height = Math.ceil(ch * s);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 0.3;
    g.fillStyle = '#000';
    g.beginPath();
    g.ellipse(mirror ? (cw - fx) * s : fx * s, fy * s - 1, Math.max(6, (u.foot_w || 16) * s * 0.6), 3.5 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    if (mirror) { g.translate(cw * s, 0); g.scale(-1, 1); }
    const cols = u.cols || 1e9, hd = u.hd || 1; // (hd: a sheet at its art's own pixels — game.js drawYunit)
    if (hd > 1 && s < hd) g.imageSmoothingEnabled = true;
    g.drawImage(im, (f % cols) * cw * hd, (row + Math.floor(f / cols)) * ch * hd, cw * hd, ch * hd, 0, 0, cw * s, ch * s);
    c = keepFrame(key, c);
  }
  const ctx = A.ctx;
  kick(b);
  const kx = b.kx, ky = b.ky;
  ctx.globalAlpha = alpha;
  const bx = Math.round(b.x + kx - (mirror ? cw - fx : fx) * s), by = Math.round(b.y + ky - fy * s);
  blit(ctx, c, bx, by);
  blitFlash(ctx, b, c, bx, by, alpha);
  ctx.globalAlpha = 1;
}

// A fighter's frame with all its layers composited once (per class, outfit, row and frame) and
// kept: one drawImage a fighter instead of six, and the shadow from one small picture.
const frames = new Map(), labels = new Map(), lookAny = new Map();
let framesMade = 0;
let shadowPic = null;
const drawFighterKey = (b, pose) => drawFighter(b, 0, 0, pose, 1, true);
/**
 * Composited frames cost: a war's fifty fighters wear some twenty looks of about fifty frames
 * each, every look drawn from five to seven sheets of 642x1339. Drawn from their <img>, the sheets
 * were decoded on the spot, and with a hundred of them the browser's cache of decoded pictures
 * could not keep them: each new frame decoded its sheets again - the first seconds of a war were
 * seconds of decoding (a stutter of a second and more on a phone).
 * Now each look's frames are made ahead, as soon as the war is set (warmLooks): its sheets are
 * decoded once, off the main thread, into bitmaps (fetch + createImageBitmap), all its frames made
 * from them a few milliseconds a frame, the bitmaps let go; the canvases are made in their own
 * memory (willReadFrequently: the crop's read back is a copy, not a wait on the GPU). Meanwhile,
 * and whenever a frame is still missing, a fighter shows a frame it has (the last it showed), and
 * a frame of play makes new ones for a few milliseconds at most.
 */
const COMPOSE_MS = 3, WARM_MS = 20, FRAMES_MAX = 3600;
let composeMs = 0, warmGen = 0;
// The opening count's making time a frame by how long the rest of a frame takes here (warmOther: the time from the end of one
// frame's making to the next's start, smoothed): 20 ms where a frame is quick (a desktop), down to 4 ms where it is not (a
// phone's frame of 30 ms and more): 20 ms on top of a phone's frame made every frame of the count a long one.
let warmOther = 16;
const warmBudget = () => Math.max(4, Math.min(WARM_MS, WARM_MS + 12 - warmOther));
/** The frames made ahead whose bitmaps are still coming (runWarm sets it about its composeFrame calls: keepFrame). */
let warmDefer = null;
const warming = new Set();
const nowMs = () => performance.now();
/** Called once a drawn frame (drawGround): the budget of frames made in play starts again. */
function composeTick() { composeMs = 0; }
function lookOf(cls, gear) {
  const H = A.M().yhero2 && A.M().yhero2[cls.id];
  const yv2 = H && aiVariants(cls, gear || {});
  if (!yv2) return null;
  const base = cls.id + JSON.stringify(yv2);
  return { cls, yv2, yvKey: base + hdSuffix(H, yv2, base), H };
}
// ---- 화질 3차 (2026-12-15): the fighters' looks at R canvas pixels a game pixel, as the hero's own (game.js heroLookR) — a
// look wearing a piece with a sheet of twice the original's pixels (meta.hd) is made from that sheet at R = Z (2 or 3), so a
// raid's or a war's crowd is as sharp as the hero. Its frames, cut to what is drawn, are R² as big: the looks given it are
// held to HD_W of their frames (counted as made: keepFrame, dropFrame), first come first given, kept for the war (a look's
// key carries its R: '#R3'); none short of memory, at 화질 보통, nor where the hunt was too slow for the larger canvas
// (A.hdOk). A look not given it is made as before.
const HD_W = 96e6, HD_W_EST = 9600; // (HD_W_EST: a frame's drawn box at R 1, bytes, before its frames are made)
const hdGiven = new Map(); // base look key -> R (화질 3차)
let hdWBytes = 0;
function hdSuffix(H, yv2, base) {
  if (hdGiven.has(base)) { const R = hdGiven.get(base); return R > 1 ? '#R' + R : ''; }
  let R = 1;
  if (A.hdOk && A.hdOk() && Object.entries(yv2).some(([kind, v]) => H.layers[kind] && H.layers[kind][v] && H.layers[kind][v].hd)) {
    const r = Math.min(3, Math.round(A.Z()));
    let est = 0;
    for (const [b, gr] of hdGiven) if (gr > 1) est += hdLookEst(b, gr);
    if (r > 1 && Math.max(est, hdWBytes) + lookFrames(H).length * HD_W_EST * r * r <= HD_W) R = r;
  }
  hdGiven.set(base, R);
  return R > 1 ? '#R' + R : '';
}
const hdEstOf = new Map();
function hdLookEst(base, R) {
  let n = hdEstOf.get(base);
  if (n === undefined) { const H = A.M().yhero2[base.match(/^[a-z_]+/)[0]]; n = H ? lookFrames(H).length : 80; hdEstOf.set(base, n); }
  return n * HD_W_EST * R * R;
}
/** A look's R by its key ('#R3': heroLookR's for the fighters), 1 without. */
const lookR = key => { const i = key ? key.lastIndexOf('#R') : -1; return i < 0 ? 1 : +key.slice(i + 2) || 1; };
/** A layer's meta for a look at R: its twice-the-pixels sheet's where it has one (the same object game.js heroLookParts keeps). */
const hdMeta = (meta, R) => (R > 1 && meta && meta.hd ? meta.hdMeta || (meta.hdMeta = { ...meta, file: meta.hd.file, cols: meta.hd.cols, cell: meta.hd.cell, foot: meta.hd.foot, hd: meta.hd.n }) : meta);
function lookFrames(H) {
  const out = [];
  for (const order of ['idle', 'walk', 'atk', 'cast', 'dead'])
    for (const [name, a] of Object.entries(H.anims)) {
      if (!name.startsWith(order)) continue;
      for (let f = 0; f < a.n; f++) for (const m of name.endsWith('_side') ? [false, true] : [false]) out.push([a, f, m]);
    }
  return out;
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
/** A sheet decoded off the main thread (its <img> drawn into a canvas decodes it on the spot). */
function sheetBitmap(path) {
  if (!window.createImageBitmap || !window.fetch) return Promise.resolve(null);
  return fetch('assets/' + path).then(r => (r.ok ? r.blob() : null)).then(bl => (bl ? createImageBitmap(bl) : null)).catch(() => null);
}
/** The looks of the war's fighters made ahead (warmLooks), nearest the hero first. */
function warmLooks(W) {
  const G = A.G(), seen = new Map();
  hdGiven.clear(); // (화질 3차: given again for this war, at this canvas)
  for (const b of W.mhWatch ? W.bodies.concat(W.mhWatch) : W.bodies) {
    if (!b.cls) continue;
    const L = lookOf(b.cls, b.gear);
    if (!L) continue;
    b.yv2 = L.yv2; b.yvKey = L.yvKey;
    const d = Math.abs(b.tx - G.player.tx) + Math.abs(b.ty - G.player.ty);
    const had = seen.get(L.yvKey);
    if (!had) seen.set(L.yvKey, Object.assign(L, { d }));
    else had.d = Math.min(had.d, d);
  }
  warmGen++;
  warming.clear();
  warmQueue.length = 0;
  // A class's looks one after another (they share their body, head and many a piece: each sheet
  // decoded once and closed when the next look does not draw from it), the class nearest the hero first.
  const near = new Map();
  for (const L of seen.values()) near.set(L.cls.id, Math.min(near.has(L.cls.id) ? near.get(L.cls.id) : 1e9, L.d));
  for (const L of [...seen.values()].sort((x, y) => near.get(x.cls.id) - near.get(y.cls.id) || (x.cls.id < y.cls.id ? -1 : x.cls.id > y.cls.id ? 1 : 0) || x.d - y.d)) wantLook(L);
}
/** A look queued to be made (any of its frames missing): the fighter shows nothing, or the frame it
 *  showed last, until it is. A frame wanted in play is never made there from sheets loaded for it:
 *  each look's sheets (five to seven of 1200x1800) held at once for the field's forty looks were
 *  over a gigabyte decoded. */
const warmQueue = [];
let warmRunning = false;
function wantLook(L) {
  if (warming.has(L.yvKey)) return;
  if (!lookFrames(L.H).some(([a, f, m]) => !frames.has(L.yvKey + '|' + a.row + '|' + f + (m ? 'm' : '')))) return;
  warming.add(L.yvKey);
  warmQueue.push(L);
  if (!warmRunning) runWarm();
}
async function runWarm() {
  warmRunning = true;
  const gen = warmGen, G = A.G();
  const paths = L => Object.entries(L.yv2).map(([kind, v]) => [kind, hdMeta(L.H.layers[kind] && L.H.layers[kind][v], lookR(L.yvKey))]).filter(x => x[1]).map(([kind, meta]) => [kind, 'yhero2/' + meta.file]);
  const bms = new Map();
  const want = L => { for (const [, p] of paths(L)) if (!bms.has(p)) bms.set(p, sheetBitmap(p)); };
  // (one look's sheets at a time, and only those the next look draws from kept on: a sheet a later
  // look draws from is decoded again then — kept for every look still queued, and the next look's
  // decoded meanwhile, the sheets held were 150 to 320 MB at a war's start)
  const still = p => !!warmQueue[0] && paths(warmQueue[0]).some(([, q]) => q === p);
  try {
    while (warmQueue.length) {
      // (the hero's own look first: its sheets and these together were the war's highest moment)
      for (let n = 0; n < 40 && A.heroBusy && A.heroBusy(); n++) { await nextFrame(); if (gen !== warmGen || A.G() !== G) return; }
      const L = warmQueue.shift();
      want(L);
      const src = {};
      for (const [kind, p] of paths(L)) src[kind] = await bms.get(p);
      if (gen !== warmGen || A.G() !== G) return;
      const list = lookFrames(L.H), defer = [];
      for (let j = 0; j < list.length;) {
        // Most of it in the opening count (the field stands still: a slower frame there is not
        // seen), the rest a little a frame.
        const t0 = nowMs(), Wc = G.war, budget = Wc && (Wc.countdown > 0 || (Wc.duel && !Wc.duel.go) || (Wc.muhan && !Wc.joined && Wc.t < 8)) ? warmBudget() : COMPOSE_MS * 0.7; // (2026-12-14 사용자 "무한장 AI가 나오는 데 오래 걸린다": 결투 시작 전과 무한장에 막 들어선 몇 초도 멈춰 선 때)
        warmDefer = defer;
        try { while (j < list.length && nowMs() - t0 < budget) { const [a, f, m] = list[j++]; composeFrame(L.H, L, a, f, m, true, src); } } finally { warmDefer = null; }
        if (j < list.length) {
          const t1 = nowMs();
          await nextFrame();
          warmOther = warmOther * 0.7 + Math.min(200, nowMs() - t1) * 0.3;
          if (gen !== warmGen || A.G() !== G) return;
        }
      }
      // (its frames kept as their bitmaps come in: the look is made once they all have)
      await Promise.all(defer);
      if (gen !== warmGen || A.G() !== G) return;
      warming.delete(L.yvKey);
      // The sheets the next look does not draw from: closed now.
      for (const [p, pr] of [...bms]) if (!still(p)) { bms.delete(p); const bm = await pr; if (bm && bm.close) bm.close(); }
      await nextFrame();
    }
  } finally {
    warmRunning = false;
    for (const [, pr] of bms) pr.then(bm => bm && bm.close && bm.close());
    if (gen !== warmGen) { if (warmQueue.length) runWarm(); } else { warming.clear(); warmQueue.length = 0; }
  }
}
/** The one canvas every frame is composed on (keepFrame copies its drawn box out). */
let composeCv = null;
function composeCanvas(w, h) {
  if (!composeCv) composeCv = document.createElement('canvas');
  if (composeCv.width !== w || composeCv.height !== h) { composeCv.width = w; composeCv.height = h; }
  const g = composeCv.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  return composeCv;
}
function composeFrame(H, b, a, f, mirror, force, src) {
  const k = b.yvKey + '|' + a.row + '|' + f + (mirror ? 'm' : '');
  let c = frames.get(k);
  if (c) return c;
  // While its look is being made ahead, or past this frame's time, a frame is not made in play.
  if (!force && (composeMs > COMPOSE_MS || warming.has(b.yvKey))) return null;
  // In play (not a one-off picture: a portrait, the result's hero): its look queued to be made.
  if (!force && !src) { wantLook({ cls: b.cls, yv2: b.yv2, yvKey: b.yvKey, H }); return null; }
  const t0 = nowMs();
  const sheets = {}, R = lookR(b.yvKey);
  for (const [kind, v] of Object.entries(b.yv2)) {
    const meta = hdMeta(H.layers[kind] && H.layers[kind][v], R);
    if (!meta) continue;
    let im = src && src[kind];
    if (!im) {
      const path = 'yhero2/' + meta.file;
      if (!(path in A.images)) A.loadImage(path);
      im = A.images[path];
      if (!im || !im.complete || !im.width) return src ? null : false;
    }
    const dz = b.yv2.dz && (kind === 'weapon' || kind === 'wback') ? b.yv2.dz : null;
    sheets[kind] = { im: dz ? A.dressedSheet(im, 'war|' + meta.file, dz.tint, dz.pal) : dyeImage(im, meta), meta };
  }
  // The class's cell, grown where a 코디 reaches past it (costume.js).
  const box = frameBox(H, Object.values(sheets).map(s => s.meta)), { cw, ch, fx, fy } = box;
  const cv = composeCanvas(cw * R, ch * R);
  const g = cv.getContext('2d', { willReadFrequently: true });
  // (화질 3차: at R canvas pixels a game pixel, every pixel whole — drawLayers smooths only a sheet drawn off its own pixels)
  if (R > 1) { g.scale(R, R); g.imageSmoothingEnabled = false; box.R = R; }
  // The shadow under the feet, in the same picture.
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(mirror ? cw - fx : fx, fy - 1, 10, 3.5, 0, 0, Math.PI * 2);
  g.fill();
  if (mirror) { g.translate(cw, 0); g.scale(-1, 1); }
  drawLayers(g, H, sheets, a, f, box);
  if (R > 1) g.imageSmoothingEnabled = true;
  c = keepFrame(k, cv, { box: coverKey(H, a, f, sheets) + (R > 1 ? '#R' + R : ''), mirror, defer: src ? warmDefer : null, R });
  c.m = mirror;
  c.box = box;
  composeMs += nowMs() - t0;
  return c;
}
/** What decides which pixels of a composed frame are drawn: the rig, the clip, the frame and each layer's sheet as cut and
 *  ordered (meta: file, cell, foot, columns, remap, sides) — not its dye or dress (they change the colours, not the alpha). */
const coverIds = new WeakMap();
let coverN = 0;
const coverId = o => { let v = coverIds.get(o); if (v === undefined) coverIds.set(o, (v = ++coverN)); return v; };
const metaCover = new WeakMap();
function coverKey(H, a, f, sheets) {
  let k = coverId(H) + '|' + coverId(a) + '|' + f;
  for (const kind of Object.keys(sheets).sort()) {
    const m = sheets[kind].meta;
    let mk = metaCover.get(m);
    if (mk === undefined) metaCover.set(m, (mk = [m.file, m.cell, m.foot, m.cols, m.remap ? coverId(m.remap) : '', m.side ? coverId(m.side) : '', m.z ? coverId(m.z) : ''].join('~')));
    k += '|' + kind + ':' + mk;
  }
  return k;
}
/** A pose as the sheets name its clip (game.js drawYhero2's table: 'magic', strikePose's spell, is the cast clip). */
// (POSE_ANIM: pose.js, game.js와 같은 표 하나)
/** A look's key as a small number (the frame kept on the body is checked by it, not by the long key). */
const yvIds = new Map();
function yvIdOf(b) {
  if (b.yvIdKey !== b.yvKey) { b.yvIdKey = b.yvKey; let id = yvIds.get(b.yvKey); if (id === undefined) yvIds.set(b.yvKey, id = yvIds.size + 1); b.yvId = id; }
  return b.yvId;
}
function drawFighter(b, x, y, pose, alpha, noDraw = false) {
  const M = A.M(), H = M.yhero2 && M.yhero2[b.cls.id];
  if (!H) return false;
  if (!b.yvKey) {
    b.yv2 = aiVariants(b.cls, b.gear || {});
    if (!b.yv2) return false;
    b.yvKey = b.cls.id + JSON.stringify(b.yv2);
    b.yvKey += hdSuffix(H, b.yv2, b.yvKey); // (화질 3차)
  }
  const fdx = b.fdx || 0, fdy = b.fdy === undefined ? 1 : b.fdy;
  const dir = fdx ? 'side' : fdy < 0 ? 'up' : 'down';
  const name = POSE_ANIM[pose] || 'idle';
  const a = name === 'dead' && H.anims.dead ? H.anims.dead : H.anims[`${name}_${dir}`] || H.anims[`idle_${dir}`] || H.anims.walk_down;
  let f = 0;
  if (name === 'walk') f = Math.floor((b.walkT || 0) / a.ms) % a.n;
  else if (name === 'atk' || name === 'cast') f = Math.min(a.n - 1, Math.floor((1 - Math.max(0, b.poseT) / (name === 'atk' ? 0.22 : 0.3)) * a.n));
  let mirror = name !== 'dead' && dir === 'side' && fdx > 0;
  // The frame it drew last, kept on it: the same look, row, frame and side (most frames of most fighters), drawn again
  // without its key made and looked up; the kept frames' order (FRAMES_MAX) touched once in a while, not every draw.
  const yv = yvIdOf(b), fc = b.fc;
  let c;
  if (fc && fc.yv === yv && fc.row === a.row && fc.f === f && fc.m === mirror && !fc.e.gone && (fc.e.pic || noDraw)) {
    c = fc.e;
    if (!noDraw && ++fc.n >= 30) { fc.n = 0; frames.delete(fc.k); frames.set(fc.k, c); }
    b.lastKey = fc.k;
    if (noDraw) return true;
    return blitFighter(b, H, c, x, y, name, dir, mirror, alpha);
  }
  let k = b.yvKey + '|' + a.row + '|' + f + (mirror ? 'm' : '');
  const last = b.lastKey && frames.has(b.lastKey) ? b.lastKey : lookAny.get(b.yvKey);
  // A frame missing in play: its look queued to be made (wantLook); meanwhile the last it showed.
  c = composeFrame(H, b, a, f, mirror, noDraw);
  if (c === false) return false;
  if (!c) {
    // Out of this frame's making time: the frame it showed last (made already), as it was.
    c = frames.get(last);
    if (!c) return true;
    k = last;
    mirror = !!c.m;
  }
  // (kept the longest of all: the frames drawn lately; FRAMES_MAX lets go of the least lately drawn)
  else {
    if (!noDraw) { frames.delete(k); frames.set(k, c); }
    // (kept on the body for the next draw: the frame it asked for, not a stand-in)
    if (b.fc) { const o = b.fc; o.yv = yv; o.row = a.row; o.f = f; o.m = mirror; o.e = c; o.k = k; o.n = 0; }
    else b.fc = { yv, row: a.row, f, m: mirror, e: c, k, n: 0 };
  }
  b.lastKey = k;
  if (noDraw) return true;
  return blitFighter(b, H, c, x, y, name, dir, mirror, alpha);
}
function blitFighter(b, H, c, x, y, name, dir, mirror, alpha) {
  const ctx = A.ctx;
  if (!shadowPic) {
    shadowPic = document.createElement('canvas');
    shadowPic.width = 22;
    shadowPic.height = 8;
    const g = shadowPic.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(11, 4, 10, 3.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  ctx.globalAlpha = alpha;
  const { cw, fx, fy } = c.box || { cw: H.cell[0], fx: H.foot[0], fy: H.foot[1] };
  kick(b);
  const kx = b.kx, ky = b.ky, bx = Math.round(x + kx) - (mirror ? cw - fx : fx), by = Math.round(y + ky) - fy;
  // 무기와 옷의 마법·공격 모션 (spellfx.js): 몸 뒤 부품은 몸 아래에, 앞 부품은 위에.
  drawMotionFx(ctx, b, b.cls.id, b.yv2, name, dir, mirror, x + kx, y + ky, 0, alpha);
  blit(ctx, c, bx, by);
  blitFlash(ctx, b, c, bx, by, alpha);
  if (b.spfx || b.atfx) drawMotionFx(ctx, b, b.cls.id, b.yv2, name, dir, mirror, x + kx, y + ky, 1, alpha);
  ctx.globalAlpha = 1;
  return true;
}

function marker(team, x, y, k = 1) {
  const ctx = A.ctx, im = img('ui_event_red_arrow');
  const w = 7 * k, h = 10 * k;
  if (im) {
    const pic = team === 0 ? A.tinted(im, 'hue-rotate(115deg) saturate(1.3) brightness(1.15)') : im;
    ctx.drawImage(pic, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h));
  } else {
    ctx.fillStyle = team === 0 ? '#3ad04a' : '#e8402a';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y - h);
    ctx.lineTo(x + w / 2, y - h);
    ctx.lineTo(x, y);
    ctx.fill();
  }
}

/** The war's own props: the gate's doors, the cart, the flags, the crates, the ghosts. */
function warProps() {
  const G = A.G(), W = G.war, out = [];
  if (W.flags) for (const f of W.flags) out.push({ war: true, wprop: 'flag', f, x: f.x * TILE + TILE / 2, y: f.y * TILE + TILE - 4 });
  if (W.cart) out.push({ war: true, wprop: 'cart', x: W.cart.x, y: W.cart.y + 4 });
  if (W.gate && !W.gateDown) out.push({ war: true, wprop: 'gate', x: (W.gate.x0 + W.gate.x1 + 1) / 2 * TILE, y: (W.gate.y1 + 1) * TILE });
  // 쪽문: the defence's way out (open to it on foot only; the gate's own door picture, small).
  if (W.postern) for (const [x, y] of (W.def.posterns || []).filter(([, y]) => y === W.gate.y1)) out.push({ war: true, wprop: 'postern', x: (x + 0.5) * TILE, y: (y + 1) * TILE });
  for (const c of W.crates) if (!c.by) out.push({ war: true, wprop: 'crate', x: c.x * TILE + TILE / 2, y: c.y * TILE + TILE - 6 });
  for (const z of W.zones) out.push({ war: true, wprop: 'post', z, x: z.x * TILE + TILE / 2, y: z.y * TILE + TILE - 8 });
  for (const g of W.ghosts) out.push({ war: true, wprop: 'ghost', g, x: g.x, y: g.y });
  // (쉼 없는 싸움: the hero as a 지존 a pack swarms — the 집중 mark under and over it)
  if (W.heroJz && (W.hero.swarmN || 0) >= 2 && !G.dead) out.push({ war: true, wprop: 'heroFocus', x: G.player.x, y: G.player.y + 1 });
  if (W.muhan) for (const w of W.mhWatch) out.push({ war: true, wprop: 'mhWatch', w, x: w.x, y: w.y });
  if (W.L) m2Props(W, out);
  else if (W.grand && W.king) { const K = W.king; if (K.hero ? !G.dead : !K.dead) out.push({ war: true, wprop: 'm2', king: K, x: K.hero ? G.player.x : K.x, y: (K.hero ? G.player.y : K.y) + 3 }); }
  if (W.grand) grandProps(W, out);
  else if (W.jaeng) { if (W.wbCorpse && G.t - W.wbCorpse.t < 4) out.push({ war: true, wprop: 'wbCorpse', e: W.wbCorpse.e, x: W.wbCorpse.e.x, y: W.wbCorpse.e.y }); jaengProps(W, out); const js = W.jshrine; if (js && (js.state === 'up' || js.state === 'soon')) out.push({ war: true, wprop: 'shrine', s: js, x: js.x * TILE + TILE / 2, y: js.y * TILE + TILE - 4 }); }
  else endgameProps(W, out);
  return out;
}
War.props = () => warProps();

// 주작 불씨 수레 (2026-11-30, "화물이 너무 작아서 잘 보이지 않아, 화물 이미지도 아닌 것 같고"): war_cart (MapObjects 0146)
// came out of tools/yeon_war.py drawn empty (a clear 2000 px square: only the name was seen), so the cart is 연's covered
// supply wagon (0145, war_cart3) at CART.k, warmed to the 주작's red, a glow of the 불씨 under it and the push's bar above.
// Its ring (3 tiles, drawGround, escort's countAt and holdsZone) holds the whole wagon: what is drawn is what is pushed.
const CART = { k: 1.5, tint: 'sepia(0.35) saturate(1.7) hue-rotate(-12deg) brightness(1.08)', barW: 96, ring: 3 };
/** The wagon's picture on the field (world pixels): its feet on the cart's place. */
function cartRect(W) {
  const im = A.pic('prop/war_cart3.png'), w = Math.round((im && im.width ? im.width : 101) * CART.k), h = Math.round((im && im.width ? im.height : 81) * CART.k);
  const x = W.cart.x, y = W.cart.y + 4;
  return { x: Math.round(x - w / 2), y: Math.round(y - h), w, h };
}

function drawWarProp(W, b) {
  const G = A.G(), ctx = A.ctx;
  const prop = (name, x, y, k = 1, alpha = 1) => {
    const im = A.pic(`prop/${name}.png`);
    if (!im || !im.width) return false;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, Math.round(x - im.width * k / 2), Math.round(y - im.height * k), Math.round(im.width * k), Math.round(im.height * k));
    ctx.globalAlpha = 1;
    return true;
  };
  if (b.wprop === 'jp') return drawJaengProp(W, b);
  if (b.wprop === 'm2') return drawM2Prop(W, b);
  if (W.grand && (b.wprop === 'gdoor' || b.wprop === 'relic' || b.wprop === 'post' || b.wprop === 'throne' || b.wprop === 'beast' || b.wprop === 'ploy')) return drawGrandProp(W, b);
  if (b.wprop === 'shrine') return drawShrine(W, b);
  if (b.wprop === 'ram') return drawRam(W, b);
  if (b.wprop === 'flag') {
    const f = b.f, im = img(f.owner === 1 ? 'ui_flag_red_win_0' : 'ui_flag_black_fall_0');
    if (im) {
      const pic = f.owner === 0 ? A.tinted(im, 'hue-rotate(110deg) saturate(1.4) brightness(1.6)') : im;
      ctx.drawImage(pic, Math.round(b.x - 22), Math.round(b.y - 52), 44, 46);
    }
    ctx.font = 'bold 12px G11';
    ctx.textAlign = 'center';
    drawLabel(`${f.name} 거점`, b.x, b.y + 12, f.owner === 0 ? '#9ff08a' : f.owner === 1 ? '#ff9a8a' : '#efe3c2', 'bold 12px G11');
  } else if (b.wprop === 'cart') {
    const r = cartRect(W), c = W.cart, n = W.path.length - 1, im = A.pic('prop/war_cart3.png');
    // The 불씨's glow on the road under it.
    ctx.save();
    const gl = ctx.createRadialGradient(b.x, b.y - 8, 4, b.x, b.y - 8, r.w * 0.6);
    gl.addColorStop(0, `rgba(255,150,40,${c.moving ? 0.42 : 0.3})`);
    gl.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y - 8, r.w * 0.6, r.w * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (im && im.width) ctx.drawImage(A.tinted(im, CART.tint), r.x, r.y, r.w, r.h);
    // The push: how far along the road, in the side's colour that is escorting it (above, as the gate's).
    A.bar(b.x - CART.barW / 2, r.y - 10, CART.barW, 6, c.i / n, W.attacker === 0 ? '#3ad04a' : '#e8402a');
    ctx.textAlign = 'center';
    drawLabel(`주작 불씨 수레 ${Math.round(c.i / n * 100)}%${c.jam > G.t ? ' 멈춤' : c.moving ? ' ▶' : ''}`, b.x, r.y - 13, '#ffd27a', 'bold 11px G9');
    if (c.moving && A.M().fx.k_m_sammae && Math.random() < 0.05 && fxOk()) A.addFx('k_m_sammae', b.x, r.y + 18, { scale: 0.5 });
  } else if (b.wprop === 'gate') {
    prop('war_door', b.x, b.y - 6, 1);
    const g = W.gate;
    A.bar(b.x - 40, b.y - 132, 80, 4, g.hp / g.maxHp, g.team === 0 ? '#3ad04a' : '#e8402a');
    ctx.font = 'bold 10px G9';
    ctx.textAlign = 'center';
    drawLabel(`현무 성문 ${Math.ceil(g.hp / g.maxHp * 100)}%`, b.x, b.y - 136, '#efe3c2', '10px G9');
    if (g.flash > 0) g.flash -= 0.016;
  } else if (b.wprop === 'postern') {
    prop('war_door', b.x, b.y - 2, 0.3);
    ctx.font = '8px G7';
    ctx.textAlign = 'center';
    drawLabel(W.gate.team === 0 ? '쪽문 (우리 출입구)' : '쪽문', b.x, b.y + 8, W.gate.team === 0 ? '#9ff08a' : '#ff9a8a');
  } else if (b.wprop === 'crate') {
    // (a barrel: the 보급's own look, apart from the 주작전's wagon, which is war_cart3 drawn large)
    prop('field_barrel', b.x, b.y, 0.42) || prop('war_cart3', b.x, b.y, 0.45);
    ctx.font = '8px G7';
    ctx.textAlign = 'center';
    drawLabel('보급', b.x, b.y + 8, '#ffd27a');
  } else if (b.wprop === 'post') {
    prop('war_totem', b.x, b.y, 0.55);
    ctx.font = '8px G7';
    ctx.textAlign = 'center';
    drawLabel('정찰', b.x, b.y + 8, '#9ad8ff');
  } else if (b.wprop === 'wbCorpse') {
    wbDraw(ctx, b.e, G.t, b.x, b.y, { face: b.e.face || -1, k: b.e.wbK || 1 });
  } else if (b.wprop === 'heroFocus') {
    focusMark(G, ctx, b.x, b.y - 1, b.y - 92);
  } else if (b.wprop === 'ghost') {
    const g = b.g, f = g.b;
    if (g.raiser && !g.raiser.dead && g.raise > 0) raiseMark(G, ctx, g);
    if (f.hero) return;
    const a = 0.35 + 0.15 * Math.sin(G.t * 3);
    if (f.cls) drawFighter(f, g.x, g.y - 4, 'dead', a) || A.drawYhero2(f.cls, f.gear, f, g.x, g.y - 4, 'dead', a);
    else {
      const yu = f.unit && A.yunit({ id: f.unit });
      if (yu && yu.u.anims.dead) { const d = yu.u.anims.dead; A.drawYunit(yu, f, g.x, g.y, f.scale, a, d.row, d.n - 1, false); }
    }
  }
}

/** The war's screen: time and score at the top, kill feed, 진영대장 bar at the bottom. */
// ------------------------------------------------ the war's minimap (대규모 전투 맵 확장, 2026-11-28)
// On fields of 60~90 tiles a side the screen shows a fifth of the field: where the points, the seals, the boss, our squads
// and what they do were out of sight. 연's own field art made small (its chunks, once loaded), under the hero's HP panel:
// the objectives in their owners' colours, our fighters, the foes our side can see (within 9 tiles of one of ours — a
// 매복 not until it springs), each of our squads' way (a line to its order; 우회 · 매복 · 재집결 by its tag's colour), the
// screen's own frame. A tap on it makes it larger or smaller; in 크게 it zooms and moves (game.js mmFrame / mmChrome:
// 미니맵 확대·이동 2026-11-28), and it folds away to a tab.
function mmRect(W) {
  const cw = A.canvas.width, d = cw / (A.boxOf(A.canvas).width || cw), m = W.map, big = A.mmView('war').mode === 'big';
  // (크게: its keys stay above the chat at the bottom left, on a low phone too)
  const room = big ? A.mmRoom('left').floor - 64 * d - (A.MM_KEY_H + 10) * d : 0;
  const maxW = (big ? 300 : 132) * d, maxH = big ? Math.max(80 * d, Math.min(230 * d, room)) : 104 * d;
  const k = Math.min(maxW / m.w, maxH / m.h);
  return { x: 8 * d, y: 64 * d, w: m.w * k, h: m.h * k, d };
}
function mmBack(W) {
  const m = W.map;
  const pre = fieldPre(W.def);
  return A.mmBackOf('war:' + pre, m.w, m.h, (g, s) => {
    let ok = true;
    // (a big field: its small picture, tools/yeon_war.py MINI)
    const mm = bigField(m) && mapBms.get(`${pre}mm.${m.ext || 'png'}`);
    if (bigField(m)) { if (mm && mm.width) g.drawImage(mm, 0, 0, m.w * s, m.h * s); else ok = false; }
    else for (let cy = 0; cy * m.chunk < m.h; cy++)
      for (let cx = 0; cx * m.chunk < m.w; cx++) {
        const path = `${pre}${cx}_${cy}.${m.ext || 'png'}`, im = mapBms.get(path) || A.images[path];
        if (!im || !im.width) { ok = false; continue; }
        g.drawImage(im, cx * m.chunk * s, cy * m.chunk * s, im.width * s, im.height * s);
      }
    // The closed ground a shade darker: the ways read at a glance.
    if (A.mmShadeClosed) A.mmShadeClosed(g, m.walk, m.cols, m.rows, TILE * s, 0.35);
    else {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      const ts = TILE * s;
      for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) if (!m.walk[y * m.cols + x]) g.fillRect(x * ts, y * ts, ts + 0.5, ts + 0.5);
    }
    return ok;
  });
}
function drawWarMinimap(G, W, ctx) {
  if (W.raid || (window.__dbgWar && window.__dbgWar.nomm)) return;
  if (A.mmView('war').mode === 'fold') { const dd = A.canvas.width / (A.boxOf(A.canvas).width || A.canvas.width); W.mmBox = [8 * dd, 64 * dd, 44 * dd, A.MM_KEY_H * dd]; A.mmFoldTab('war', 8 * (A.canvas.width / (A.boxOf(A.canvas).width || A.canvas.width)), 64 * (A.canvas.width / (A.boxOf(A.canvas).width || A.canvas.width))); return; }
  const r = mmRect(W), d = r.d, p0 = G.player, T = A.mmFrame('war', r, W.map.w, W.map.h, p0.x, p0.y), ts = TILE * T.k;
  W.mmBox = [r.x, r.y, r.w, r.h];
  const X = tx => T.X((tx + 0.5) * TILE), Y = ty => T.Y((ty + 0.5) * TILE);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  // Who: ours all; theirs where ours can see them (refreshed four times a second).
  if (!W.mmSeen || G.t - W.mmSeen.t > 0.25) {
    const seen = [], mine = W.alive[0];
    for (const t of teamsOf(W)) if (t !== 0) for (const e of W.alive[t]) {
      if (e.gate || unseenHid(e) || e.lurk > G.t) continue;
      if (W.hide && e.cmdr && !W.shown[e.team]) continue; // (백호 2차: the hidden 대장 shows only when it is shown)
      let ok = W.scoutBuff && W.scoutBuff[0] > G.t;
      for (let i = 0; !ok && i < mine.length; i++) ok = Math.abs(mine[i].tx - e.tx) + Math.abs(mine[i].ty - e.ty) <= 10;
      if (ok) seen.push(e);
    }
    W.mmSeen = { t: G.t, seen };
  }
  // (6차 성능: 바탕, 진영, 목표, 분대 길, 사람 점은 그림 한 장에 담아 1/8초마다 — game.js mmLayer; 화면 틀과 영웅 점만 매 프레임.
  //  점 60여 개와 바탕의 축소 그리기가 매 프레임 hud의 1/3이었다)
  const dotOn = ctx => (tx, ty, col, s, shape) => {
    const px = X(tx), py = Y(ty);
    ctx.fillStyle = '#000';
    if (shape === 'diamond') {
      ctx.beginPath(); ctx.moveTo(px, py - s - d); ctx.lineTo(px + s + d, py); ctx.lineTo(px, py + s + d); ctx.lineTo(px - s - d, py); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s, py); ctx.lineTo(px, py + s); ctx.lineTo(px - s, py); ctx.fill();
      return;
    }
    ctx.fillRect(px - s / 2 - d * 0.5, py - s / 2 - d * 0.5, s + d, s + d);
    ctx.fillStyle = col;
    ctx.fillRect(px - s / 2, py - s / 2, s, s);
  };
  const paint = ctx => {
  A.mmBackDraw(T, mmBack(W), 0.9, ctx);
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  const dot = dotOn(ctx);
  const ownCol = o => (o >= 0 ? teamCol('bar', o) : '#d8d8d8');
  // Camps and the objectives.
  for (const t of W.teams) dot(t.spawn[0], t.spawn[1], teamCol('name', t.id), 5 * d);
  if (W.flags) for (const f of W.flags) dot(f.x, f.y, f.contest && Math.floor(G.t * 4) % 2 ? '#ffd040' : ownCol(f.owner), 4 * d, 'diamond');
  if (W.seals) for (const s of W.seals) dot(s.x, s.y, s.contest && Math.floor(G.t * 4) % 2 ? '#ffd040' : ownCol(s.owner), 4 * d, 'diamond');
  if (W.lair) { const bs = W.boss && W.boss.hp > 0 ? W.boss : null; dot(bs ? bs.tx : W.lair[0], bs ? bs.ty : W.lair[1], bs ? '#e060ff' : '#7a4a8a', (bs ? 7 : 5) * d, 'diamond'); }
  if (W.gate && !W.gateDown) { ctx.fillStyle = '#c86a3a'; ctx.fillRect(X(W.gate.x0) - ts / 2, Y(W.gate.y0) - ts / 2, (W.gate.x1 - W.gate.x0 + 1) * ts, (W.gate.y1 - W.gate.y0 + 1) * ts); }
  if (W.cart) dot(W.cart.tx, W.cart.ty, '#ffb040', 5 * d, 'diamond');
  endgameMinimap(W, dot, d);
  if (W.grand) grandMinimap(W, dot, d, X, Y, ts, ctx);
  for (const c of W.crates || []) if (!c.by) dot(c.x, c.y, '#ffd27a', 2.5 * d);
  for (const z of W.zones || []) dot(z.x, z.y, z.owner >= 0 && G.t < z.until ? ownCol(z.owner) : '#9ad8ff', 2.5 * d);
  for (const t of W.teams) if (t.cmd && !t.cmd.dead && !(W.hide && t.id !== 0 && !W.shown[t.id])) dot(t.cmd.tx, t.cmd.ty, '#ffd040', 4 * d);
  if (W.hide && !W.shown[1] && W.known[1]) dot(W.known[1].x, W.known[1].y, '#8a7a40', 3 * d); // (last seen)
  if (W.L) m2Mini(W, ctx, (x, y, c, s) => dot(x, y, c, s * d, 'diamond'), X, Y, ts, d);
  // Our squads' ways: a line from the squad to its order, in its tag's colour.
  ctx.lineWidth = d;
  for (const q of W.teams[0].squads || []) {
    const c = squadCentre(W, q), o = q.order;
    if (!c || !o || q === W.hero.squad) continue;
    const tg = sqTag(q);
    ctx.strokeStyle = tg ? tg.col : 'rgba(255,255,255,0.45)';
    ctx.setLineDash(tg ? [] : [2 * d, 2 * d]);
    ctx.beginPath(); ctx.moveTo(X(c[0]), Y(c[1]));
    if (q.route && !q.route.done && o.to) { ctx.lineTo(X(q.route.via[0]), Y(q.route.via[1])); ctx.lineTo(X(o.to[0]), Y(o.to[1])); }
    else ctx.lineTo(X(o.x), Y(o.y));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // 방해 떼 (쉼 없는 싸움): ours, and theirs once seen — a ring of the side's colour round the pack, a line to its 지존
  for (const pk of W.packs || []) {
    if (!pk.c || pk.phase === 'gather' || !pk.target) continue;
    if (pk.team !== 0 && !W.mmSeen.seen.some(e => e.pack === pk)) continue;
    const tt = pk.target.hero ? W.hero : pk.target, col = teamCol('bar', pk.team);
    ctx.strokeStyle = col;
    ctx.lineWidth = d;
    ctx.beginPath(); ctx.arc(X(pk.c[0]), Y(pk.c[1]), 2.2 * ts + 2 * d, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([2 * d, 2 * d]);
    ctx.beginPath(); ctx.moveTo(X(pk.c[0]), Y(pk.c[1]));
    if (pk.via) ctx.lineTo(X(pk.via[0]), Y(pk.via[1]));
    ctx.lineTo(X(tt.tx), Y(tt.ty));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const b of W.alive[0]) if (!b.hero && !b.gate && !b.troop) dot(b.tx, b.ty, b.lurk > G.t ? '#c8ff8a' : '#58e868', 2 * d);
  for (const e of W.mmSeen.seen) if (!e.dead) dot(e.tx, e.ty, teamCol('bar', e.team), 2 * d);
  };

  if (A.mmLayer) {
    A.mmLayer('war', r.x - 3.5 * d, r.y - 3.5 * d, r.w + 7 * d, r.h + 7 * d, `${W.def.id}|${T.v.mode}|${T.k}|${T.x0}|${T.y0}|${r.w}|${r.h}|${d}`, paint);
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
  } else paint(ctx);
  ctx.lineWidth = d;
  ctx.setLineDash([]);
  const dot = dotOn(ctx);
  // The screen's frame and the hero.
  const VW = A.VW(), VH = A.VH(), p = G.player, [cx0, cy0] = G.camAt || [p.x - VW / 2, p.y - VH / 2];
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.strokeRect(T.X(cx0), T.Y(cy0), VW * T.k, VH * T.k);
  if (!G.dead && (Math.floor(performance.now() / 400) % 2 === 0 || T.v.mode === 'big')) dot(p.tx, p.ty, '#fff', 4 * d);
  ctx.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  A.mmChrome(T);
  ctx.restore();
}

function hud() {
  const G = A.G(), W = G.war, ctx = A.ctx, cw = A.canvas.width, ch = A.canvas.height;
  if (W.muhan) return muhanHud(G, W);
  const u = Math.max(1, ch / 400);
  ctx.save();
  ctx.textAlign = 'center';
  // Top, as 연's duels show it: each guild's bar either side of the timer box.
  const left = Math.max(0, Math.ceil(W.left));
  const prog = W.jaeng || W.grand ? null : sideProgress(W);
  // The bars stop short of 연's HP/MP panel at the top left (it ends 189 CSS px in, drawYeonStatus),
  // which on a narrow phone they ran under.
  const d = cw / (A.boxOf(A.canvas).width || cw);
  // (and the 직업 특성 box beside it, to 306 CSS px: game.js drawTrait — 레이드 HUD 정리 2026-12-05, the bar ran over it)
  const room = cw / 2 - 27 * u - 4 * u - 310 * d;
  const boxW = 54 * u, boxH = 18 * u, bx = cw / 2 - boxW / 2, by0 = 4 * u,
    barW = Math.min(190 * u, cw / 2 - boxW / 2 - 12 * u, Math.max(room, 60 * d));
  if (W.jaeng) jaengHud(G, W, ctx, cw, ch, u, d);
  else if (W.grand) grandHud(G, W, ctx, cw, ch, u, d);
  else {
    // (대항전 가이드: where the gauges are, canvas pixels)
    const L = bx - 4 * u - barW - u, R = bx + boxW + 4 * u + barW + u;
    W.hudBox = { bars: [L, by0 - 2 * u, R - L, boxH], ours: [L, by0 - u, barW + 2 * u, 16 * u], theirs: [bx + boxW + 3 * u, by0 - u, barW + 2 * u, 16 * u], timer: [bx, by0 - 2 * u, boxW, boxH] };
  }
  if (!W.jaeng && !W.grand) for (const t of [0, 1]) {
    const x = t === 0 ? bx - 4 * u - barW : bx + boxW + 4 * u;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - u, by0 - u, barW + 2 * u, 16 * u);
    if (!prog[t].plain) {
    ctx.fillStyle = t === 0 ? '#1d3a6a' : '#5a1a14';
    ctx.fillRect(x, by0, barW, 7 * u);
    ctx.fillStyle = t === 0 ? '#4aa0ff' : '#ff4a3a';
    const k = clamp(prog[t].k, 0, 1);
    if (t === 0) ctx.fillRect(x, by0, barW * k, 7 * u);
    else ctx.fillRect(x + barW * (1 - k), by0, barW * k, 7 * u);
    }
    ctx.font = `${Math.round(9 * u)}px G9`;
    ctx.textAlign = t === 0 ? 'left' : 'right';
    hudText(prog[t].text, t === 0 ? x + 2 * u : x + barW - 2 * u, by0 + (prog[t].plain ? 10 : 14) * u, prog[t].plain ? '#ffd27a' : t === 0 ? '#bfe0ff' : '#ffc0b0');
  }
  if (!W.jaeng && !W.grand) {
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(bx, by0 - 2 * u, boxW, boxH);
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(bx + u, by0 - u, boxW - 2 * u, boxH - 2 * u);
  ctx.fillStyle = '#f4ead2';
  ctx.fillRect(bx + 2 * u, by0, boxW - 4 * u, boxH - 4 * u);
  ctx.font = `bold ${Math.round(12 * u)}px G11`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1a0a';
  ctx.fillText(`${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`, cw / 2, by0 + 11 * u);
  }
  // The mode's own line.
  let line = W.jaeng || W.grand ? '' : W.L ? W.def.title : `${W.def.name}, ${W.def.title}`;
  if (W.raid) {
    const rv = W.revivesLeft === undefined ? '' : W.heroOut ? '부활 소진' : `남은 부활 ${W.revivesLeft}회`;
    line = W.boss ? '' : `${W.def.name}, 쓰러진 공대원 ${W.bodies.filter(b => b.dead).length}${rv ? ', ' + rv : ''}`;
  }
  if (W.L) line += m2HudLine(W) + (!(W.cmds && W.cmds.cur && !W.cmds.cur.auto) ? ', 자동: 대열' : '');
  else if (W.mode === 'capture') line += `, ${W.flags.map(f => (f.owner === 0 ? '●' : f.owner === 1 ? '○' : '◌') + f.name).join(' ')} (목표 ${W.def.target}점)`;
  else if (W.mode === 'commander') line += `, 처치 ${Math.floor(W.score[0])} : ${Math.floor(W.score[1])}${W.def.kills ? ` (목표 ${W.def.kills})` : ''}`;
  else if (W.mode === 'escort') {
    const pct = i => Math.round(i / (W.path.length - 1) * 100);
    line += `, ${W.round === 1 ? '전반' : '후반'} ${W.attacker === 0 ? '우리 호위' : '적 호위'} ${pct(W.cart.i)}%${W.cart.moving ? ' ▶' : ''}`;
  } else if (W.mode === 'siege') line += W.gateDown ? `, 성문 붕괴, 수성대장 ${Math.round(hpk(W.teams[1 - W.attacker].cmd) * 100)}%` : `, 현무 성문 ${Math.ceil(W.gate.hp / W.gate.maxHp * 100)}%, ${W.attacker === 0 ? '우리가 공성' : '우리가 수성'}`;
  ctx.font = `${Math.round(10 * u)}px G9`;
  if (line) hudText(line, cw / 2, 32 * u, '#ffd27a');
  if (line && W.hudBox) { const lw = ctx.measureText(line).width + 6; W.hudBox.line = [cw / 2 - lw / 2, 32 * u - 12 * u, lw, 16 * u]; }
  if (W.raid) drawTaskHud(G, W, ctx, cw, ch, u);
  else if (!W.jaeng && !W.grand) drawCmdHud(G, W, ctx, cw, ch, u);
  if (!W.raid) drawTacHud(G, W, ctx, cw, ch, u, (W.jaeng ? 58 : W.grand ? 92 : 81) * u);
  if (!W.raid && !W.jaeng) drawEndHud(G, W, ctx, cw, u, 69 * u);
  // Kill feed, top right.
  ctx.textAlign = 'right';
  const icon = img('ui_Icon_KillLog');
  // Under the 연속 처치 count (drawn at 64 / 860 of the width, top right), not across it.
  let y = Math.max(46 * u, 104 * cw / 860);
  // (UI 점검 2026-11-28: lines that reach down to the 전술·쟁 지휘 keys at the right edge stand left of them, not under them)
  const cb = A.boxOf(A.canvas), dpx = cw / (cb.width || cw);
  let keyL = Infinity, keyT = Infinity;
  for (const id of ['war-tac', 'jaeng-cmds', 'war-cmd']) {
    const e = document.getElementById(id), r = e && (id !== 'war-cmd' || e.classList.contains('side')) && A.boxOf(e);
    if (r && r.width > 0) { keyL = Math.min(keyL, (r.left - cb.left) * dpx); keyT = Math.min(keyT, (r.top - cb.top) * dpx); }
  }
  // (PK 손맛: the hero's own kills gold and larger, its falls larger)
  const feedFont = ctx.font, meFont = W.pk ? `bold ${Math.round(11 * u)}px G11` : feedFont;
  for (const f of W.feed.slice(-5)) {
    const a = Math.min(1, (6 - (G.t - f.t)) * 2);
    ctx.globalAlpha = a;
    if (f.me) { ctx.font = meFont; y += 2 * u; }
    const x = y + 4 * u > keyT ? Math.min(cw - 8 * u, keyL - 6 * dpx) : cw - 8 * u;
    // (연출 점검 2026-12-14: [정]·[사] 머리표가 아군인지 적인지 헷갈렸다. 처치 소식은 색이 편을 말하니 머리표는 뗀다)
    const fb = feedName(W, f.b, f.bt), fa = feedName(W, f.a, f.at);
    hudText(fb, x, y, f.me === 1 || f.gold ? '#ffd040' : f.bt < 0 ? '#ffd27a' : teamCol('name', f.bt));
    const wb = ctx.measureText(fb).width;
    if (icon) ctx.drawImage(icon, x - wb - 16 * u, y - 10 * u, 12 * u, 12 * u);
    hudText(fa, x - wb - 20 * u, y, f.me === 1 ? '#ffd040' : f.at < 0 ? '#ffd27a' : teamCol('name', f.at));
    y += 13 * u;
    if (f.me) { ctx.font = feedFont; y += 2 * u; }
  }
  ctx.globalAlpha = 1;
  // Where the feed ends (canvas pixels): the pickup list (game.js drawLootFeed) goes under it.
  W.feedBottom = W.feed.length ? y - 6 * u : 0;
  // Bottom: each side's 진영대장 (as the reference: 북 100% · 진영대장 · 남 100%).
  const bh = 8 * u, by = ch - bh - 2 * u, half = cw / 2 - 40 * u;
  if (!W.raid && !W.jaeng && !W.grand) {
  const c0 = W.teams[0].cmd, c1 = W.teams[1].cmd;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, by - 2 * u, cw, bh + 4 * u);
  ctx.fillStyle = '#1a4a12';
  ctx.fillRect(4 * u, by, half, bh);
  ctx.fillStyle = '#3ad04a';
  ctx.fillRect(4 * u, by, half * hpk(c0), bh);
  ctx.fillStyle = '#4a1a12';
  ctx.fillRect(cw - 4 * u - half, by, half, bh);
  ctx.fillStyle = '#e8402a';
  ctx.fillRect(cw - 4 * u - half * hpk(c1), by, half * hpk(c1), bh);
  ctx.font = `${Math.round(9 * u)}px G9`;
  ctx.textAlign = 'left';
  hudText(`${W.teams[0].name} ${Math.round(hpk(c0) * 100)}%`, 8 * u, by + bh - 1 * u, '#fff');
  ctx.textAlign = 'right';
  hudText(`${W.teams[1].name} ${Math.round(hpk(c1) * 100)}%`, cw - 8 * u, by + bh - 1 * u, '#fff');
  ctx.textAlign = 'center';
  hudText('진영대장', cw / 2, by + bh - 1 * u, '#ffd040');
  if (W.hudBox) W.hudBox.cmdbar = [0, by - 2 * u, cw, bh + 4 * u];
  }
  // The squad's order: an arrow at the screen's edge toward it when off screen.
  const sq = W.hero.squad, o0 = sq && sq.order, o = o0 && W.portal ? portalWay(W, o0) : o0;
  if (o && !G.dead) {
    const p = G.player, ox = o.x * TILE + TILE / 2 - p.x, oy = o.y * TILE + TILE / 2 - p.y;
    const Z = A.Z();
    if (Math.abs(ox) > A.VW() / 2 - 20 || Math.abs(oy) > A.VH() / 2 - 20) {
      const ang = Math.atan2(oy, ox), r = Math.min(cw, ch) * 0.38;
      const ax = cw / 2 + Math.cos(ang) * r, ay = ch / 2 + Math.sin(ang) * r * 0.8;
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255,208,64,0.85)';
      ctx.beginPath();
      ctx.moveTo(10 * u, 0);
      ctx.lineTo(-6 * u, -7 * u);
      ctx.lineTo(-6 * u, 7 * u);
      ctx.fill();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = `${Math.round(9 * u)}px G9`;
      hudText(o.via ? o.via : `목표`, ax, ay - 10 * u, '#ffd040');
    }
  }
  // (UI 점검 2026-11-28: a middle line that would run under the minimap at the left moves right of it — the minimap is
  // drawn over the HUD, and 자리비움's line was half hidden under it on a phone)
  const midX = (t, y) => {
    if (W.raid || A.mmView('war').mode === 'fold') return cw / 2;
    const r = mmRect(W), wt = ctx.measureText(t).width;
    if (y < r.y - 4 * u || y - 16 * u > r.y + r.h + (A.MM_KEY_H + 6) * r.d || cw / 2 - wt / 2 > r.x + r.w + 6 * r.d) return cw / 2;
    return Math.max(cw / 2, Math.min(cw - 8 * u - wt / 2, r.x + r.w + 10 * r.d + wt / 2));
  };
  ctx.textAlign = 'center';
  if (afk()) {
    ctx.font = `${Math.round(12 * u)}px G11`;
    const t = '자리비움: 움직이지 않는 동안 기여가 거의 쌓이지 않습니다', y = ch * 0.7; // (HUD 개편: under the hero, off the mission banners under the boss bar)
    hudText(t, midX(t, y), y, '#ff9a8a');
  }
  if (G.dead && W.heroBack) {
    // (쉼 없는 싸움: the count to its rise — a ring that fills, the seconds in it; a mate raising it named under)
    const left = Math.max(0, W.heroBack - G.t), all = Math.max(0.5, W.heroBack - (W.heroDownT || W.heroBack - RISE.sec));
    const g = W.ghosts.find(x => x.b === W.hero), by = g && g.raiser && !g.raiser.dead ? g.raiser : null;
    const r = 22 * u, y = ch / 2 - 64 * u, x = midX('부활까지 0초', y + r + 14 * u);
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#140a08';
    ctx.beginPath(); ctx.arc(x, y, r + 3 * u, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 4 * u;
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = by ? '#ffd76a' : '#ff9a8a';
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(1 - left / all, 0, 1)); ctx.stroke();
    ctx.restore();
    ctx.font = `${Math.round(20 * u)}px G11`;
    hudText(`${Math.ceil(left)}`, x, y + 7 * u, by ? '#ffd76a' : '#ffffff');
    ctx.font = `${Math.round(13 * u)}px G11`;
    hudText(by ? `${by.name} 님이 일으켜 세우는 중` : '부활까지', x, y + r + 16 * u, by ? '#ffd76a' : '#ff9a8a');
  } else if (G.dead && W.heroOut) {
    ctx.font = `${Math.round(13 * u)}px G11`;
    const t = '부활 횟수 소진. 공대원들이 싸움을 이어갑니다', y = ch / 2 - 40 * u;
    hudText(t, midX(t, y), y, '#ff9a8a');
  }
  if (W.hero.carry) {
    ctx.font = `${Math.round(11 * u)}px G11`;
    hudText('보급 운반 중! 목표 지점으로!', cw / 2, 46 * u, '#ffd27a');
  }
  if (W.grand && W.hero.relic && !G.dead) {
    ctx.font = `bold ${Math.round(12 * u)}px G11`;
    const t = W.jg && W.jg.pearl.offer > 0.02 ? `봉헌 ${Math.round(W.jg.pearl.offer * 100)}%` : W.jg ? '여의주를 옥좌 앞 제단으로' : '보물 운반 중! 중앙 단상의 원으로 (느림, 돌격 기술 멈춤)', y = ch / 2 - 70 * u;
    hudText(t, midX(t, y), y, '#ffe08a');
  }
  // A 진영대장 winding up near the hero: the screen's edge throbs red too.
  const near = !W.raid && W.teams.find(t => t.cmd && t.cmd.wind && d2(t.cmd, W.hero) < 8);
  if (near) {
    const k = 0.25 + 0.2 * Math.sin(G.t * 20);
    const gr = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, hypot(cw, ch) / 2);
    gr.addColorStop(0, 'rgba(160,0,0,0)');
    gr.addColorStop(1, `rgba(220,20,10,${k})`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, cw, ch);
  }
  if (W.pk) pkHud(G, W, ctx, cw, ch, u);
  ctx.restore();
  drawWarMinimap(G, W, ctx);
  drawCountdown(W);
  if (W.guideWant) { const st = W.guideWant; W.guideWant = null; showGuide(W, st); }
}
/** Each guild's standing for the top bars, by the war's mode. */
function sideProgress(W) {
  const name = t => sideTagged(W, t, W.teams[t].name);
  if (W.raid) {
    const n = W.alive ? W.alive[0].length : 0, all = W.bodies.length + 1, b = W.boss, G = A.G();
    const bk = b ? hpk(b) : G.cleared ? 0 : 1;
    // (레이드 HUD 정리 2026-12-05: with the boss up its life is the boss panel's (#bossbar) — this slot carries the hero's revives instead)
    const rv = W.revivesLeft === undefined ? '' : W.heroOut ? '부활 소진' : `남은 부활 ${W.revivesLeft}회`;
    if (b) return [{ k: n / all, text: `공격대 ${n}/${all}` }, { k: 0, text: rv, plain: true }];
    return [{ k: n / all, text: `공격대 ${n}/${all}` },
      { k: bk, text: b ? `${name(1)} ${Math.ceil(bk * 100)}%, ${(G.phase || 0) + 1}/3단계${G.enraged ? ' (광폭화)' : ''}${W.shield ? ' (보호막)' : ''}` : G.cleared ? `${name(1)} 처치!` : `${name(1)} 등장 ${Math.max(0, Math.ceil(A.RAID_BOSS_AT - G.t))}초` }];
  }
  if (W.mode === 'capture') return [0, 1].map(t => ({ k: W.score[t] / W.def.target, text: `${name(t)} ${Math.floor(W.score[t])}점` }));
  if (W.mode === 'siege2') return [0, 1].map(t => { const r = W.sg.res[t], dep = t === W.attacker ? m2SiegeDepth(W) : r ? r.depth : 0; return { k: dep / 4, text: `${name(t)} ${t === W.attacker ? '공성' : '수성'}${r || t === W.attacker ? `, ${Math.floor(dep)}단계` : ''}` }; });
  if (W.mode === 'commander') return [0, 1].map(t => ({ k: hpk(W.teams[t].cmd), text: `${name(t)} 대장 ${Math.round(hpk(W.teams[t].cmd) * 100)}%, 처치 ${Math.floor(W.score[t])}` }));
  if (W.mode === 'escort') {
    const n = W.path.length - 1;
    return [0, 1].map(t => {
      const v = t === W.attacker ? W.cart.i : W.cart.best[t];
      return { k: v / n, text: `${name(t)} ${Math.round(v / n * 100)}%${t === W.attacker ? ' 호위 중' : ''}` };
    });
  }
  const att = W.attacker, dc = W.teams[1 - att].cmd;
  const gk = W.gateDown ? 0 : W.gate.hp / W.gate.maxHp;
  const pa = W.gateDown ? 0.5 + 0.5 * (1 - hpk(dc)) : 0.5 * (1 - gk);
  return [0, 1].map(t => (t === att ? { k: pa, text: `${name(t)} 공성 ${Math.round(pa * 100)}%` } : { k: 1 - pa, text: `${name(t)} 수성, 성문 ${Math.round(gk * 100)}%` }));
}

/** 3, 2, 1, 시작: white brush strokes on 연's ink blot. */
function drawCountdown(W) {
  const ctx = A.ctx, cw = A.canvas.width, ch = A.canvas.height, u = Math.max(1, ch / 400);
  const c = W.countdown;
  if (!(c > 0) || guideOpen()) return;
  const n = Math.ceil(c - 1), frac = c - Math.floor(c);
  const text = n > 0 ? String(n) : '시작';
  const pop = 1 + Math.max(0, frac - 0.75) * 2;
  const blot = img('ui_bg_brush_05');
  ctx.save();
  ctx.globalAlpha = n > 0 ? 1 : Math.min(1, c * 1.5);
  ctx.translate(cw / 2, ch * 0.38);
  ctx.scale(pop, pop);
  const w = (n > 0 ? 130 : 210) * u, h = (n > 0 ? 120 : 110) * u;
  if (blot) ctx.drawImage(blot, -w / 2, -h / 2, w, h);
  else { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.font = `bold ${Math.round((n > 0 ? 64 : 48) * u)}px G11`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000';
  ctx.fillText(text, 2 * u, 22 * u);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 0, 20 * u);
  ctx.restore();
}

/** Screen text with a dark edge, kept as a picture per wording (the HUD's lines change seldom). */
const hudPics = new Map();
function hudText(t, x, y, color) {
  const ctx = A.ctx, font = ctx.font, key = t + '|' + color + '|' + font;
  let e = hudPics.get(key);
  if (!e) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = font;
    const m = g.measureText(t), size = parseInt((font.match(/(\d+)px/) || [0, 12])[1], 10);
    c.width = Math.ceil(m.width) + 4;
    c.height = Math.ceil(size * 1.4) + 3;
    g.font = font;
    g.textBaseline = 'alphabetic';
    const base = Math.ceil(size * 1.1) + 1;
    g.fillStyle = '#000';
    g.fillText(t, 3, base + 1);
    g.fillText(t, 1, base);
    g.fillStyle = color;
    g.fillText(t, 2, base);
    e = { c, base, w: c.width };
    if (hudPics.size > 300) clearPics(hudPics);
    cacheBitmap(hudPics, key, c, e);
  }
  const al = ctx.textAlign, x0 = al === 'center' ? x - e.w / 2 : al === 'right' ? x - e.w + 2 : x - 2;
  ctx.drawImage(e.c, Math.round(x0), Math.round(y - e.base));
}

// ================================================================ 엔드게임 (2026-11-28): 신단 · 충차 · 주간 규칙 · 하이라이트 · 리그
// (docs/9cha_rules.md "엔드게임 심층 분석·설계") Every 사냥터 cleared, the wars are the game: a war fought by itself was the
// dice's after its first minutes, and the hero's choices were the minute's command and three keys. Added, for every 대항전:
// - 전장 신단: a shrine wakes at a side spot every 75 s (told 8 s ahead, on the minimap), each guild sends a squad, and
//   whoever holds its ring 4 s alone gets its gift for 30 s (투신 +15% blows, 금강 −15% taken, 청풍 +20% pace and mending).
//   The hero's choice: the shrine (its presence tips it) or the objective — the shrine is never where the main fight is.
// - 충차 (현무전): the siege's ram rolls from the attack's camp to the gate when the attack outnumbers the defence round it
//   and strikes the gate every 4 s (2%); every defender beside it burns it (the hero counts twice) — the defence must
//   sortie by the 쪽문, the attack must escort it.
// - 주간 전장 규칙 (league.js WAR_RULES), the war's moments (the results' 결정적 순간, and the measurements), MVP of each side,
//   the 문파 리그 on the board and the results.
const SHRINE = { first: 55, every: 75, warn: 8, take: 4, r: 1.8, buff: 30 };
const SHRINE_KINDS = {
  fury: { name: '투신의 신단', short: '투신', desc: '공격 +15%', dmg: 0.15, col: '#ff8a5a', tint: 'hue-rotate(-100deg) saturate(1.6)' },
  ward: { name: '금강의 신단', short: '금강', desc: '받는 피해 −15%', taken: 0.15, col: '#8ac8ff', tint: 'hue-rotate(80deg) saturate(1.2)' },
  wind: { name: '청풍의 신단', short: '청풍', desc: '이동 +20%, 초당 체력 1.5%', speed: 0.2, regen: 0.015, col: '#9ff08a', tint: null },
};
// Side spots of each field, away from the objectives (the shrine draws a squad off the main fight), on the walk grids
// ($S/r_end/maps.txt): 청룡 off the 거점's diagonal, 백호 the north court and the south garden, 주작 the road's flanks (the
// two nearest the cart), 현무 just outside the walls either side of the gate.
const SHRINE_SPOTS = {
  cheong: [[30, 16], [46, 58], [12, 40], [64, 30]], baekho: [[37, 14], [37, 48]],
  jujak: [[8, 52], [46, 52], [10, 24], [44, 24], [10, 66], [44, 66], [8, 40], [46, 34]], hyeonmu: [[33, 29], [47, 29]], // (by the walls either side of the gate, where the 쪽문 sortie can contest it: out in the field only the siege took it, 4 : 0)
  nanjeon: [[15, 12], [5, 10], [25, 10]],
  // (사신수 2차 맵: between the camps, off the 거점 and the road)
  cheong_baekdu: [[75, 56], [30, 30], [70, 70], [11, 57]], baekho_castle: [[53, 70], [53, 21]], jujak_road: [[37, 62], [30, 40], [52, 92]],
  hyeonmu_pyeong: [[45, 43], [107, 47]], nanjeon_wae: [[8, 6], [53, 6]], // (난투: the statue's dais — up its stairs — and the hall's side rooms)
};
function moment(W, text, team = 0, o = {}) {
  (W.moments = W.moments || []).push({ t: Math.round(W.t), text, team, hero: !!o.hero, big: !!o.big, kind: o.kind || '' });
  if (o.hero || o.big) pkLive(W, text, o.hero ? '#ffe08a' : team === 0 ? '#bfe0ff' : '#ffc0b0'); // (PK 손맛: seen as it happens)
  if (W.moments.length > 80) W.moments.splice(0, W.moments.length - 80);
}
function endgameSetup(W) {
  W.rule = warRule();
  // 문파 기술 (league.js GUILD_SKILLS): our guild's, read once at the start.
  const pr = A.progress();
  W.gk = Object.fromEntries(GUILD_SKILLS.map(s => [s.id, guildK(pr, s.id)]));
  // (엔드게임 3차: the guilds met at our 경지 have theirs — league.js foeGuildK; each ±1 level)
  W.ltier = leagueTier(leagueOf(pr).pts);
  W.gkT = {};
  W.foeLv = {};
  for (let t = 1; t < W.teams.length; t++) { W.foeLv[t] = foeGuildLv(W.ltier, Math.floor(Math.random() * 3) - 1); W.gkT[t] = foeGuildK(W.foeLv[t]); }
  const fl = Object.values(W.foeLv);
  if (fl.some(n => n > 0)) A.say(`[리그 ${LEAGUE_TIERS[W.ltier].name}] 상대 문파도 문파 기술을 익혔습니다 (${Object.entries(W.foeLv).map(([t, n]) => `${W.teams[t].name} ${n}단계`).join(', ')})`, 'sys');
  W.moments = [];
  W.sbuff = [null, null, null, null];
  W.cbK = [1, 1, 1, 1];
  if (W.grand) { A.say(`[이번 주 전장 규칙] ${W.rule.name}, ${W.rule.desc}`, 'sys'); return; }
  if (W.jaeng) {
    const sp = JSHRINE_SPOTS[W.def.id];
    if (sp) W.jshrine = { state: 'wait', at: JSHRINE.first, every: W.rule.shrineEvery ? Math.round(JSHRINE.every * 0.7) : JSHRINE.every, n: 0, x: 0, y: 0, prog: 0, capT: -1, kind: null, taken: [0, 0, 0], spots: sp.map(([x, y]) => snap(W, x, y)) };
    A.say(`[이번 주 전장 규칙] ${W.rule.name}, ${W.rule.desc}`, 'sys');
    return;
  }
  // (현무 2차: no 신단 on 평양성 — a spot inside the walls was out of the attack's reach until a gate fell, and squads stood at the wall)
  if (W.mode !== 'siege2') W.shrine = { state: 'wait', at: SHRINE.first, every: W.rule.shrineEvery || SHRINE.every, n: 0, x: 0, y: 0, prog: 0, kind: null, taken: [0, 0] };
  // 공성 병기: the commanders stand longer (not the 수성대장: the siege's own end).
  if (W.rule.cmdHpK && W.mode !== 'siege') for (const t of W.teams) { t.cmd.maxHp *= W.rule.cmdHpK; t.cmd.hp = t.cmd.maxHp; }
  if (W.rule.cmdHpK && W.objs) for (const b of W.objs) { b.maxHp *= W.rule.cmdHpK; b._hp = b.maxHp; } // (현무 2차: the gates and the 석상 too)
  if (W.mode === 'siege') {
    const g = W.gate, from = snap(W, W.def.outside[0], W.def.outside[1] - 2), to = snap(W, g.tx, g.y1 + 2);
    W.ram = { path: pathCells(W, from, to), i: 0, hp: 0, maxHp: 1, state: 'wait', at: 30, beat: 0, tx: from[0], ty: from[1], x: 0, y: 0, moving: false, hits: 0, k: W.rule.ramK || 1, downs: 0, gateDmg: 0 };
    ramPos(W);
  }
  A.say(`[이번 주 전장 규칙] ${W.rule.name}, ${W.rule.desc}`, 'sys');
}
/** The gift of a guild's shrine on a blow (src's side strikes harder, t's side takes less), and the 역전의 기세. */
function shrineK(W, src, t) {
  const G = A.G();
  let k = 1;
  const a = src && src.team !== undefined && W.sbuff[src.team], b = t && t.team !== undefined && W.sbuff[t.team];
  if (a && a.until > G.t && SHRINE_KINDS[a.kind].dmg) k *= 1 + SHRINE_KINDS[a.kind].dmg * a.k;
  if (b && b.until > G.t && SHRINE_KINDS[b.kind].taken) k *= 1 - SHRINE_KINDS[b.kind].taken * Math.min(1.4, b.k);
  if (src && src.team !== undefined && W.cbK[src.team] > 1) k *= W.cbK[src.team];
  // (a foe guild's 분대 전술: its commander has no keys to press — its blows +1.5% a level instead; ours is the keys' wait and 집중)
  if (src && src.team > 0 && W.gkT) k *= 1 + 0.3 * gk(W, 'tactic', src.team);
  return k;
}
function shrineOn(W, team, what) {
  const s = W.sbuff && W.sbuff[team];
  return s && s.until > A.G().t && SHRINE_KINDS[s.kind][what] ? SHRINE_KINDS[s.kind][what] * s.k : 0;
}
/** Every frame: the shrine's clock and ring, the ram, the 역전의 기세, 청풍's mending. */
function endgameTick(W, dt) {
  const G = A.G();
  if (W.jaeng || !W.shrine || W.over || (W.countdown || 0) > 0) return;
  for (const t of [0, 1]) {
    const rg = shrineOn(W, t, 'regen');
    if (rg) for (const b of W.alive[t]) if (!b.gate && !b.cmdr && !b.hero && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * rg * dt);
  }
  const rg0 = shrineOn(W, 0, 'regen');
  if (rg0 && !G.dead) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * rg0 * dt * War.heroHealK());
  // 역전의 기세: the side behind (by the top bars) strikes up to +15% harder.
  if (W.rule.comeback) {
    const gap = progressNow(W) / 100;
    W.cbK = [1 + W.rule.comeback * clamp(-gap / 0.4, 0, 1), 1 + W.rule.comeback * clamp(gap / 0.4, 0, 1)];
  }
  shrineTick(W, dt);
  if (W.ram) ramTick(W, dt);
  // The lead turning over (by the top bars, past 5 points either way) is one of the war's moments.
  W.leadT = (W.leadT || 0) - dt;
  if (W.leadT <= 0) {
    W.leadT = 1;
    const g = progressNow(W), who = g > 5 ? 0 : g < -5 ? 1 : -1;
    if (who >= 0 && W.leader >= 0 && who !== W.leader) moment(W, `${W.teams[who].name} 역전`, who, { kind: 'lead', big: W.t > 120 });
    if (who >= 0) W.leader = who;
    (W.leadLog = W.leadLog || []).push(g);
  }
}
function shrineSpot(W) {
  const list = SHRINE_SPOTS[W.def.map || W.def.id] || [W.def.mid || W.teams[0].spawn];
  let spots = list;
  if (W.mode === 'escort' && W.cart) spots = list.slice().sort((a, b) => hypot(a[0] - W.cart.tx, a[1] - W.cart.ty) - hypot(b[0] - W.cart.tx, b[1] - W.cart.ty)).slice(0, 2);
  const s = W.shrine, pool = spots.filter(p => !(s.last && Math.abs(p[0] - s.last[0]) + Math.abs(p[1] - s.last[1]) < 3));
  return snap(W, ...pick(pool.length ? pool : spots));
}
function shrineTick(W, dt) {
  const s = W.shrine;
  if (s.state === 'wait' && W.t >= s.at - SHRINE.warn) {
    if (W.left < 25) return;
    [s.x, s.y] = shrineSpot(W);
    s.kind = pick(Object.keys(SHRINE_KINDS));
    s.state = 'soon';
    s.prog = 0;
    const K = SHRINE_KINDS[s.kind];
    A.say(`[신단] ${SHRINE.warn}초 뒤 ${K.name}${particle(K.name, '이')} 깨어납니다. 차지한 문파는 ${Math.round(SHRINE.buff * (W.rule.shrineK || 1))}초 동안 ${K.desc}${W.rule.shrineK ? ' ×1.5' : ''} (지도의 ◆)`, 'sys');
    A.banner(`${K.name}, ${SHRINE.warn}초 뒤`);
  }
  if (s.state === 'soon' && W.t >= s.at) { s.state = 'up'; moment(W, `${SHRINE_KINDS[s.kind].name} 깨어남`, -1, { kind: 'shrineUp' }); }
  if (s.state !== 'up') return;
  const [n0, n1] = countAt(W, s.x, s.y, SHRINE.r);
  s.contest = !!(n0 && n1);
  if (n0 && n1) return;
  const who = n0 ? 0 : n1 ? 1 : -1;
  if (who < 0) { s.prog *= Math.max(0, 1 - dt * 0.5); return; }
  const n = who === 0 ? n0 : n1;
  // The hero's own hand on it counts most (its 책사 more): the gift is the hero's to go and take.
  const heroK = who === 0 && heroIn(W, s.x, s.y, SHRINE.r) ? (W.role === 'support' ? 1.8 : 1.4) : 1;
  const sgn = who === 0 ? -1 : 1;
  if (Math.sign(s.prog) === -sgn) s.prog = 0;
  const was = Math.abs(s.prog);
  s.prog += sgn * dt / SHRINE.take * (1 + 0.15 * Math.min(4, n - 1)) * heroK * (1 + gk(W, 'banner', who));
  if (was < 0.25 && Math.abs(s.prog) >= 0.25) rushNote(W, 'shrine', s.x, s.y, who); // (거점 쟁탈: one side a quarter of the way)
  if (Math.abs(s.prog) >= 1) shrineTaken(W, who);
}
function shrineTaken(W, team) {
  const G = A.G(), s = W.shrine, K = SHRINE_KINDS[s.kind], k = W.rule.shrineK || 1;
  W.sbuff[team] = { kind: s.kind, until: G.t + SHRINE.buff * k + gk(W, 'shrine', team), k };
  s.state = 'wait';
  s.last = [s.x, s.y];
  s.n++;
  s.at = W.t + s.every;
  s.taken[team]++;
  const heroThere = team === 0 && heroIn(W, s.x, s.y, SHRINE.r + 0.5);
  for (const b of W.alive[team]) if (!b.gate && hypot(b.tx - s.x, b.ty - s.y) <= SHRINE.r + 0.5) credit(b, 'obj', 30);
  A.say(`${W.teams[team].name} 문파가 ${K.name}${particle(K.name, '을')} 차지했습니다! (${Math.round(SHRINE.buff * k)}초 ${K.desc})`, team === 0 ? 'sys' : 'warn');
  if (team === 0) A.banner(`${K.name} 획득! ${K.desc}`);
  A.audio().play(team === 0 ? 'levelup' : 'click');
  if (A.M().fx.k_revive && A.fxBudget('kill', 6)) A.addFx('k_revive', s.x * TILE + TILE / 2, s.y * TILE + TILE - 6, { anchor: 'bottom', scale: 1 });
  moment(W, `${W.teams[team].name}, ${K.short} 신단 차지${heroThere ? ' (내 참여)' : ''}`, team, { hero: heroThere, kind: 'shrine' });
}
/** Each guild sends one squad (not the hero's) to the shrine from its warning on; a guild well behind, two. */
function shrineOrders(W) {
  const s = W.shrine;
  if (!s || (s.state !== 'up' && s.state !== 'soon')) return;
  for (const team of [0, 1]) {
    const T = W.teams[team], foe = W.teams[1 - team];
    // (the siege's defence keeps its gate: only its close-in go, by the 쪽문 — gateHold)
    const pool = T.squads.filter(q => q !== W.hero.squad && livingOf(q).length >= 2 && !(q.tac && q.tac.kind === 'rally'));
    if (!pool.length) continue;
    const at = q => squadCentre(W, q) || T.spawn;
    pool.sort((a, b) => hypot(at(a)[0] - s.x, at(a)[1] - s.y) - hypot(at(b)[0] - s.x, at(b)[1] - s.y));
    const gap = progressNow(W) * (team === 0 ? 1 : -1);
    // 거점 쟁탈 (4차): the other side a quarter of the way to taking it: two squads (three of a large guild) go at it.
    const losing = rushOn() && (team === 0 ? s.prog > 0.25 : s.prog < -0.25);
    pool.slice(0, losing ? (pool.length >= 4 ? 3 : 2) : gap < -25 ? 2 : 1).forEach((q, i) => {
      q.order = { x: s.x + (i ? 1 : 0), y: s.y, kind: 'shrine', obj: null, face: [Math.sign(foe.spawn[0] - s.x), Math.sign(foe.spawn[1] - s.y)] };
    });
  }
}

// 충차 (현무전): its road from the attack's camp to the gate's mouth.
function ramPos(W) {
  const r = W.ram, i = Math.min(r.path.length - 1, Math.floor(r.i)), f = r.i - i, a = r.path[i], b = r.path[Math.min(r.path.length - 1, i + 1)];
  r.x = (a[0] + (b[0] - a[0]) * f) * TILE + TILE / 2;
  r.y = (a[1] + (b[1] - a[1]) * f) * TILE + TILE - 6;
  r.tx = Math.round(a[0] + (b[0] - a[0]) * f);
  r.ty = Math.round(a[1] + (b[1] - a[1]) * f);
}
const RAM_HIT = 0.035;
function ramTick(W, dt) {
  const G = A.G(), r = W.ram, att = W.attacker, def = 1 - att;
  if (W.gateDown) { r.state = 'done'; return; }
  if (r.state === 'wait' && W.t >= r.at && W.left > 20) {
    r.state = 'up'; r.i = 0; r.hits = 0; r.beat = 0; r.maxHp = r.hp = 100 * (r.k > 1 ? 1.4 : 1) * (1 + gk(W, 'ram', att)); ramPos(W);
    A.say(att === 0 ? '[충차] 우리 충차 출격! 충차 곁(2칸)에 적보다 많이 서면 성문으로 굴러갑니다' : '[충차] 적 충차가 옵니다! 쪽문으로 나가 충차 곁에 서면 불태웁니다', att === 0 ? 'sys' : 'warn');
    A.banner(att === 0 ? '충차 출격: 성문까지 호위' : '적 충차 접근: 불태워라');
    moment(W, `${W.teams[att].name} 충차 출격`, att, { kind: 'ram' });
  }
  if (r.state !== 'up') return;
  const R = 2.5;
  const [n0, n1] = countAt(W, r.tx, r.ty, R);
  const na = att === 0 ? n0 : n1, nd = att === 0 ? n1 : n0;
  // Burnt by every defender beside it (the hero counts twice): 4% a second each, five at most.
  const heroDef = def === 0 && heroIn(W, r.tx, r.ty, R) ? 1 : 0;
  // (and the defence's archers and casters on the wall, once it is at the gate: 1.5% a second each, three at most — the
  // close-in seldom came out to it, and a ram at the gate went unburnt to the end, 11~18 blows: balance runs)
  const atGate = r.i >= r.path.length - 3;
  const wall = atGate ? Math.min(3, W.alive[def].filter(b => !b.gate && !b.troop && !b.hero && b.kit && b.kit.range > 1 && hypot(b.tx - r.tx, b.ty - r.ty) <= 7).length) : 0;
  const burn = (Math.min(5, nd + heroDef) * 4 + wall * 1.5) * dt / (r.k > 1 ? 1.2 : 1) * (1 + gk(W, 'ram', def));
  if (burn > 0) { r.hp -= burn; r.flash = 0.1; for (const b of W.alive[def]) if (!b.gate && hypot(b.tx - r.tx, b.ty - r.ty) <= R) credit(b, 'obj', dt * 2); }
  if (r.hp <= 0) {
    r.state = 'wait'; r.at = W.t + Math.round(50 / r.k); r.i = 0; r.downs++; ramPos(W);
    A.say(`${W.teams[def].name} 문파가 충차를 불태웠습니다! (${Math.round(50 / r.k)}초 뒤 다시)`, def === 0 ? 'sys' : 'warn');
    A.herald('충차 파괴', `${W.teams[def].name} 문파`, def === 0 ? 'blue' : 'red', { pri: 7, ms: 2200 });
    moment(W, `${W.teams[def].name}, 충차 파괴${heroDef ? ' (내가 앞장)' : ''}`, def, { hero: !!heroDef, kind: 'ramDown', big: true });
    if (A.M().fx.h_kill) A.addFx('h_kill', r.x, r.y - 30, { scale: 1.2 });
    A.audio().play('blast');
    return;
  }
  r.moving = false;
  if (r.i < r.path.length - 1) {
    const lead = na - nd;
    if (lead > 0) {
      r.i = Math.min(r.path.length - 1, r.i + 0.55 * (1 + 0.1 * Math.min(3, lead - 1)) * dt);
      r.moving = true;
      for (const b of W.alive[att]) if (!b.gate && hypot(b.tx - r.tx, b.ty - r.ty) <= R) credit(b, 'obj', dt * 1.5);
    }
    ramPos(W);
    return;
  }
  // At the gate: a blow every four seconds.
  r.beat += dt;
  if (r.beat >= 4) {
    r.beat = 0;
    r.hits++;
    // (0.02 → RAM_HIT, 2026-12-13 "현무전 공격 측이 이길 수 없음": 길드원 40 중 성문에 붙는 건 0~5, 충차 12번에 24% — 판 끝에 성문 27~32%)
    const d = W.gate.maxHp * RAM_HIT * r.k;
    W.gate.hp -= d;
    r.gateDmg += d / W.gate.maxHp;
    W.gate.flash = 0.15;
    if (hypot(G.player.tx - r.tx, G.player.ty - r.ty) < 10) G.shake = Math.max(G.shake || 0, 0.15);
    A.audio().play('war_hit');
    if (r.hits === 1) r.reached = (r.reached || 0) + 1; // (리그 주간 목표 '충차를 성문에 붙이기')
    if (r.hits === 1) { A.say(`충차가 성문을 들이받습니다! (4초마다 성문 −${(RAM_HIT * 100 * r.k).toFixed(1)}%)`, att === 0 ? 'sys' : 'warn'); moment(W, '충차가 성문을 들이받음', att, { kind: 'ramGate' }); }
    if (W.gate.hp <= 0) gateBreak(W, null);
  }
}
/** The ram's squads: one of the attack's goes with it; the defence's first goes out to burn it once it is near. */
function ramOrders(W) {
  const r = W.ram;
  if (!r || r.state !== 'up' || W.gateDown) return;
  const att = W.attacker, A0 = W.teams[att].squads.filter(q => q !== W.hero.squad), D0 = W.teams[1 - att].squads.filter(q => q !== W.hero.squad);
  const at = r.path[Math.min(r.path.length - 1, Math.floor(r.i) + 1)];
  if (A0.length) A0[A0.length - 1].order = { x: at[0], y: at[1], kind: 'escort', obj: null, face: [0, -1] };
  if (r.path.length - r.i < 12 && D0.length) D0[0].order = { x: r.tx, y: r.ty, kind: 'intercept', obj: null, face: [0, 1] };
}
function drawRam(W, b) {
  const ctx = A.ctx, r = W.ram, im = A.pic('prop/war_cart2.png'), h = im && im.width ? im.height : 60;
  if (im && im.width) {
    if (r.flash > 0) { r.flash -= 0.016; ctx.globalAlpha = 0.7; }
    ctx.drawImage(im, Math.round(b.x - im.width / 2), Math.round(b.y - im.height + 6));
    ctx.globalAlpha = 1;
  }
  A.bar(b.x - 28, b.y - h - 2, 56, 4, r.hp / r.maxHp, W.attacker === 0 ? '#3ad04a' : '#e8402a');
  ctx.font = 'bold 10px G9';
  ctx.textAlign = 'center';
  drawLabel(`충차 ${Math.ceil(r.hp / r.maxHp * 100)}%`, b.x, b.y + 12, W.attacker === 0 ? '#9ff08a' : '#ff9a8a', '10px G9');
}
function drawShrine(W, b) {
  const G = A.G(), ctx = A.ctx, s = b.s || W.shrine, K = SHRINE_KINDS[s.kind];
  const alt = A.pic('prop/war_lantern.png');
  const soon = s.state === 'soon', a = soon ? 0.5 + 0.25 * Math.sin(G.t * 8) : 1;
  ctx.globalAlpha = a;
  if (alt && alt.width) ctx.drawImage(alt, Math.round(b.x - alt.width / 2), Math.round(b.y - alt.height));
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  drawLabel(soon ? `${K.name}, ${Math.max(0, Math.ceil(s.at - W.t))}초` : K.name, b.x, b.y + 14, K.col, 'bold 11px G11');
  if (s.state === 'up' && Math.abs(s.prog) > 0.02) A.bar(b.x - 26, b.y - (alt && alt.width ? alt.height : 60) - 6, 52, 4, Math.abs(s.prog), b.s ? (s.capT >= 0 ? W.teams[s.capT].color : '#d8d8d8') : s.prog < 0 ? '#3ad04a' : '#e8402a');
}
/** The HUD's line for the shrine, the gifts held, the ram and the 역전의 기세 (under the command line). */
function drawEndHud(G, W, ctx, cw, u, y) {
  if (W.jaeng || !W.shrine) return;
  const s = W.shrine, bits = [];
  if (s.state === 'soon') bits.push(`◆ ${SHRINE_KINDS[s.kind].short} 신단 ${Math.max(0, Math.ceil(s.at - W.t))}초 뒤`);
  else if (s.state === 'up') bits.push(`◆ ${SHRINE_KINDS[s.kind].short} 신단${s.contest ? ' 다툼!' : Math.abs(s.prog) > 0.02 ? ` ${s.prog < 0 ? '우리' : '적'} ${Math.round(Math.abs(s.prog) * 100)}%` : ' 비어 있음'}`);
  for (const t of [0, 1]) { const b = W.sbuff[t]; if (b && b.until > G.t) bits.push(`${t === 0 ? '우리' : '적'} ${SHRINE_KINDS[b.kind].short} ${Math.ceil(b.until - G.t)}초`); }
  if (W.ram && W.ram.state === 'up') bits.push(`충차 ${Math.ceil(W.ram.hp / W.ram.maxHp * 100)}%, 성문까지 ${Math.max(0, Math.round(W.ram.path.length - 1 - W.ram.i))}칸`);
  else if (W.ram && W.ram.state === 'wait' && !W.gateDown && W.left > 20) bits.push(`충차 ${Math.max(0, Math.ceil(W.ram.at - W.t))}초 뒤`);
  if (W.rule.comeback && Math.max(W.cbK[0], W.cbK[1]) > 1.01) bits.push(`역전의 기세 ${W.cbK[0] > 1 ? '우리' : '적'} +${Math.round((Math.max(W.cbK[0], W.cbK[1]) - 1) * 100)}%`);
  if (!bits.length) return;
  ctx.font = `${Math.round(9 * u)}px G9`;
  ctx.textAlign = 'center';
  hudText(bits.join('   '), cw / 2, y, '#bfe8ff');
}
function endgameProps(W, out) {
  if (W.shrine && (W.shrine.state === 'up' || W.shrine.state === 'soon')) out.push({ war: true, wprop: 'shrine', x: W.shrine.x * TILE + TILE / 2, y: W.shrine.y * TILE + TILE - 4 });
  if (W.ram && W.ram.state === 'up') out.push({ war: true, wprop: 'ram', x: W.ram.x, y: W.ram.y + 4 });
}
function endgameMinimap(W, dot, d) {
  const G = A.G(), s = W.jaeng ? W.jshrine : W.shrine;
  if (s && (s.state === 'up' || s.state === 'soon')) dot(s.x, s.y, s.state === 'soon' || (s.contest && Math.floor(G.t * 4) % 2) ? '#ffffff' : SHRINE_KINDS[s.kind].col, 4.5 * d, 'diamond');
  if (W.ram && W.ram.state === 'up') dot(W.ram.tx, W.ram.ty, '#ffb040', 4 * d, 'diamond');
}

// ------------------------------------------------ the results: 결정적 순간, MVP, the league
/** The war's best moments for the results: the hero's own first, then the big ones, then ours; five at most, in time. */
function highlights(W) {
  const ms = (W.moments || []).filter(m => m.kind !== 'shrineUp'); // (a shrine waking is the clock's, not a moment of the war)
  const ordered = ms.filter(m => m.hero && m.big).concat(ms.filter(m => m.hero && !m.big), // (연출 점검: 앞 5개만 남아 75연속 같은 큰 순간이 빠지던 것)
    ms.filter(m => !m.hero && m.big), ms.filter(m => !m.hero && !m.big && m.team === 0), ms.filter(m => !m.hero && !m.big && m.team !== 0));
  const out = [];
  for (const m of ordered) if (!out.includes(m) && out.length < 5) out.push(m);
  return out.sort((a, b) => a.t - b.t);
}
function mvpOf(W, rows, team) {
  const r = rows.filter(x => x.b.team === team)[0];
  if (!r) return null;
  const s = r.b.stats, why = s.kills >= 6 ? `처치 ${Math.round(s.kills)}` : s.heal > s.dmg ? '치유' : s.obj > 60 ? '목표' : s.taken > s.dmg ? '버팀' : '피해';
  return { name: r.b.name, title: r.b.title, role: ROLES[r.b.role] ? ROLES[r.b.role].name : '', why, hero: r.b === W.hero };
}
function payReward(pr, rw, why) {
  if (!rw) return;
  pr.gold = (pr.gold || 0) + (rw.gold || 0);
  pr.coins = (pr.coins || 0) + (rw.coins || 0);
  pr.mats = pr.mats || {};
  for (const [k, n] of Object.entries(rw.mats || {})) if (A.MATS[k]) pr.mats[k] = (pr.mats[k] || 0) + n;
  if (rw.cos) dropCostume([1, 2], why);
}
const rewardText = rw => [rw.gold ? `전 ${rw.gold.toLocaleString()}` : '', rw.coins ? `레이드주화 ${rw.coins}` : '',
  ...Object.entries(rw.mats || {}).filter(([k]) => A.MATS[k]).map(([k, n]) => `${A.MATS[k].name} ${n}`), rw.cos ? '희귀 코디' : ''].filter(Boolean).join(', ');
/** The war's end in the league (finish, finishJaeng): points, the 경지 reached and its reward. */
function leagueAfter(W, o) {
  const pr = A.progress();
  const day = dayKey(); // (현지 시각: UTC로 끊던 날은 한국에서 아침 9시에 바뀌었음)
  const lg = leagueApply(pr, { ...o, day, rule: W.rule ? W.rule.name : null, what: W.def.name || W.def.title });
  lg.paid = [];
  for (const i of lg.ups) { const rw = TIER_REWARD[i]; if (rw) { payReward(pr, rw, `리그 ${LEAGUE_TIERS[i].name}`); lg.paid.push([i, rw]); } }
  // 문파 공훈 and the week's league goals (league.js): what this war counts for.
  const won = o.place ? o.place === 1 : !!o.win;
  lg.gh = guildEarn(pr, { won, delta: lg.delta, short: o.short });
  const ours = W.jaeng ? 0 : (W.shrine && W.shrine.taken[0]) || 0;
  lg.goals = leagueGoalBump(pr, {
    shrine: ours, jshrine: W.jaeng && W.jshrine ? W.jshrine.taken[0] : 0,
    ram: W.ram && W.attacker !== 0 ? W.ram.downs : 0, gate: W.ram && W.attacker === 0 ? W.ram.reached || 0 : 0,
    nan: W.def.short && won ? 1 : 0, win: !W.jaeng && !W.def.short && won ? 1 : 0,
    pts: Math.max(0, lg.delta), sgrade: o.tier === 'S' ? 1 : 0,
  });
  for (const g of lg.goals) A.say(`[리그 주간 목표] ${g.text} 달성! 의뢰판이나 대항전 게시판에서 받으세요 (${leagueGoalReward(g)})`, 'sys');
  A.saveProgress();
  if (lg.ups.length) A.say(`[문파 리그] ${LEAGUE_TIERS[lg.tAfter].name} 경지에 올랐습니다!`, 'sys');
  return lg;
}
function leagueHtml(lg) {
  if (!lg) return '';
  const T = LEAGUE_TIERS[lg.tAfter], nx = lg.next;
  const bar = nx ? Math.round((lg.after - T.at) / (nx.at - T.at) * 100) : 100;
  const parts = lg.parts.map(([k, n]) => `${k} ${n >= 0 ? '+' : ''}${n}`).join(', ');
  const ups = lg.paid.map(([i, rw]) => `<div class="wr-sub lg-up">경지 상승! <b style="color:${LEAGUE_TIERS[i].col}">${LEAGUE_TIERS[i].name}</b>: ${rewardText(rw)}</div>`).join('');
  return `<div class="wr-sub lg-line">문파 리그 <b style="color:${T.col}">${T.name}</b> ${lg.after}점 <b class="${lg.delta >= 0 ? 'lg-plus' : 'lg-minus'}">(${lg.delta >= 0 ? '+' : ''}${lg.delta})</b>${lg.streak >= 2 ? `, ${lg.streak}연승` : ''}
    <div class="lg-bar"><i style="width:${bar}%;background:${T.col}"></i></div><small>${lg.marks ? `무훈 증표 +${lg.marks}, ` : ''}${parts}${nx ? `, 다음 경지 ${nx.name}까지 ${nx.at - lg.after}점` : ', 최고 경지'}${lg.gh ? `, 문파 공훈 +${lg.gh}` : ''}</small></div>${ups}
    ${(lg.goals || []).map(g => `<div class="wr-sub lg-up">주간 목표 달성! <b>${g.text}</b>: ${leagueGoalReward(g)} (게시판에서 받기)</div>`).join('')}`;
}
function momentsHtml(W) {
  const hs = highlights(W), rows = W.result && W.result.rows;
  const foe = W.jaeng || W.grand ? (W.rank || []).find(t => t !== 0) : 1;
  const m0 = rows && mvpOf(W, rows, 0), m1 = rows && foe !== undefined && mvpOf(W, rows, foe);
  const mv = [m0 && `우리 으뜸 ${titleHtml(m0.title, true)}<b>${m0.name}</b> (${m0.role}, ${m0.why})${m0.hero ? ' ★' : ''}`, m1 && `상대 으뜸 ${titleHtml(m1.title, true)}${m1.name} (${m1.role}, ${m1.why})`].filter(Boolean).join(', ');
  const ms = hs.map(m => `<span class="${m.hero ? 'mo-hero' : m.team === 0 ? 'mo-ours' : m.team > 0 ? 'mo-foe' : ''}">${clockWords(m.t)} ${m.text.replace(/「([^」]+)」/g, (_, t) => titleHtml(t, true))}</span>`).join(' ');
  // (연출 점검 2026-12-14: 결과창이 내 활약을 숫자로 말해 주지 않았다. 내 처치, 쓰러짐, 최고 연속, 맞수 격파를 한 줄로)
  const myK = W.heroKo || 0, myD = W.hero && W.hero.stats ? W.hero.stats.deaths || 0 : 0;
  const me = W.raid || W.muhan ? '' : `<div class="wr-sub mo-me"><b>내 활약</b> 처치 <b>${myK}</b>, 쓰러짐 <b>${myD}</b>${W.heroBest >= 3 ? `, 최고 연속 <b style="color:#ffd860">${W.heroBest}</b>` : ''}${W.rivalKills ? `, 맞수 격파 <b style="color:#ff8a3a">${W.rivalKills}</b>` : ''}</div>`;
  return me + (mv ? `<div class="wr-sub">${mv}</div>` : '') + (ms ? `<div class="wr-sub mo-list"><b>주요 장면</b> ${ms}</div>` : '');
}
/** The war board's league panel (openBoard): the 경지, the season, the week's rule, a season's end to claim. */
function leagueBoardHtml(pr) {
  const L = leagueOf(pr), i = leagueTier(L.pts), T = LEAGUE_TIERS[i], nx = LEAGUE_TIERS[i + 1];
  const bar = nx ? Math.round((L.pts - T.at) / (nx.at - T.at) * 100) : 100, R = warRule();
  const day = dayKey(); // (현지 시각: UTC로 끊던 날은 한국에서 아침 9시에 바뀌었음)
  const pend = L.pending ? `<div class="lg-pend">지난 시즌 최고 경지 <b style="color:${LEAGUE_TIERS[L.pending.tier].col}">${LEAGUE_TIERS[L.pending.tier].name}</b> 보상: ${rewardText(L.pending.reward)} <button class="btn" id="lg-claim">받기</button></div>` : '';
  return `<div class="wb-league"><div><b>문파 리그 시즌 ${L.season - (L.first ?? L.season) + 1}</b> <b style="color:${T.col}">${T.name}</b> ${L.pts}점${nx ? ` <small>(${nx.name}까지 ${nx.at - L.pts})</small>` : ''}, ${L.won}승 ${L.played - L.won}패${L.streak >= 2 ? `, ${L.streak}연승` : ''}, 시즌 끝까지 ${seasonDaysLeft()}일
    <div class="lg-bar"><i style="width:${bar}%;background:${T.col}"></i></div></div>
    <div><b>이번 주 전장 규칙: ${R.name}</b> ${R.desc}${L.day !== day ? ' <span class="lg-plus">오늘 첫 승 +25점</span>' : ''}</div>
    <small>${LEAGUE_TIERS.map((t, j) => `<span style="color:${j <= i ? t.col : '#8a7a68'}">${t.name}</span>`).join(' › ')}, 처음 오른 경지마다 보상, 시즌(4주) 끝에 최고 경지 보상${FOE_GUILD_LV[i] ? `, <b>${T.name}의 상대 문파는 문파 기술 ${FOE_GUILD_LV[i]}단계 안팎</b>` : ''}</small>${pend}</div>`;
}
/** 문파 기술 (the growth tree) and this week's league goals, on the war board (folded unless opened or a goal is ready). */
let guildOpen = false;
function guildBoardHtml(pr) {
  const g = guildOf(pr), w = leagueGoals(pr), ready = leagueGoalsReady(pr).length;
  const spent = Object.values(g.sk).reduce((a, n) => a + n, 0);
  let learn = false; // (게임성 분석 4차 #8: 공훈이 배울 만큼 있으면 접힌 창을 연다)
  const rows = GUILD_SKILLS.map(sk => {
    const lv = g.sk[sk.id] || 0, c = guildCan(pr, sk.id);
    if (c.ok) learn = true;
    const now = lv ? sk.desc(sk.per * lv) : '아직 배우지 않음', next = lv < GUILD_MAX ? sk.desc(sk.per * (lv + 1)) : '';
    return `<div class="gt-sk${c.ok || lv ? '' : ' lock'}"><b>${sk.name}</b> <span class="gt-pip">${'●'.repeat(lv)}${'○'.repeat(GUILD_MAX - lv)}</span>${lv < GUILD_MAX ? `<button class="btn" data-gsk="${sk.id}"${c.ok ? '' : ' disabled'} title="${c.ok ? '' : c.why}">배우기 ${GUILD_COST[lv]}</button>` : ''}
      <small>${now}${next ? ` → 다음: ${next}` : ''}${!c.ok && lv < GUILD_MAX ? `, ${c.why}` : ''}</small></div>`;
  }).join('');
  const goals = w.list.map(leagueGoalDef).map(q => {
    const have = Math.min(q.need, w.c[q.id] || 0), got = w.claimed.includes(q.id), can = !got && have >= q.need;
    return `<div class="gt-goal${got ? ' done' : ''}">${q.text} <span class="lg-bar"><i style="width:${Math.round(have / q.need * 100)}%;background:#ffd040"></i></span> ${have}/${q.need}, ${leagueGoalReward(q)}${got ? ' ✓' : can ? ` <button class="btn" data-lgc="${q.id}">받기</button>` : ''}</div>`;
  }).join('');
  return `<details class="wb-guild"${guildOpen || ready || learn ? ' open' : ''}><summary><b>문파 기술과 리그 주간 목표</b>: 문파 공훈 ${g.gh}${ready ? `, <span class="lg-plus">받을 목표 ${ready}</span>` : ''}${learn ? ', <span class="lg-plus">배울 수 있는 기술 있음</span>' : ''}</summary>
    <div><b>이번 주 리그 목표</b> (월요일 갱신)</div>${goals}
    <div style="margin-top:4px"><b>문파 기술</b> <small>공훈은 판마다(승 10, 패 4 + 얻은 리그 점수의 1/5, 난투 ×0.7)와 주간 목표로 쌓이고 시즌이 바뀌어도 남습니다. 둘째 줄은 윗줄 3단계, 셋째 줄은 7단계부터.</small>${spent ? ' <button class="btn" id="gt-undo">초기화 (공훈 모두 돌려받기)</button>' : ''}</div>
    <div class="gt-rows">${rows}</div></details>`;
}
function leagueClaim() {
  const pr = A.progress(), L = leagueOf(pr);
  if (!L.pending) return;
  payReward(pr, L.pending.reward, '리그 시즌 보상');
  A.say(`[문파 리그] 지난 시즌 보상: ${rewardText(L.pending.reward)}`, 'sys');
  L.pending = null;
  A.saveProgress();
}

// ------------------------------------------------ 대항전 가이드 (2026-11-30; the steps and the overlay: warguide.js)
// Shown on a war's start (over the opening count, which waits) the first time this war, this role and the two together are
// fought, unless 대항전 가이드 is turned off (settings.warGuide, the menu and the war board); the menu's 대항전 가이드 보기
// opens all of it at any time, the war held while it is open (War.hold). The holes are where the things are drawn: the HUD's
// gauges as hud() and the minimap last drew them (W.hudBox, W.mmBox: canvas pixels), the keys by their boxes, the field's
// objectives through the camera (the camera is taken to them: War.cam, W.guideCam).
/** What the guide reads of this war. */
function guideInfo(W) {
  const atk = W.mode === 'siege' || W.mode === 'siege2' ? W.attacker === 0 : W.mode === 'escort' ? W.attacker === 0 : true;
  return { id: W.grand ? 'jangan' : W.def.id, mode: W.mode, role: W.role, atk };
}
/** On a war's start: what this hero has not seen yet, to be opened over the first HUD drawn. */
function guideReady(W) {
  const pb = document.getElementById('war-guide-open');
  if (pb) pb.hidden = W.raid || W.jaeng || !guideSteps(guideInfo(W), A.settings(), true, false).length;
  if (W.raid || W.jaeng || W.idle || A.settings().warGuide === false || window.__noWarGuide) return;
  const st = guideSteps(guideInfo(W), A.settings(), false);
  A.saveSettings();
  if (st.length) W.guideWant = st;
}
/** The menu's 대항전 가이드 보기: every step of this war and role. */
function guideAll() {
  const G = A.G(), W = G && G.war;
  if (!W || W.raid || W.jaeng || W.over) return false;
  const st = guideSteps(guideInfo(W), A.settings(), true, false);
  const rs = document.getElementById('resume');
  if (rs && !document.getElementById('pause').hidden) rs.click();
  return showGuide(W, st);
}
function showGuide(W, steps) {
  return openGuide(steps, {
    targets: s => guideTargets(W, s),
    prep: s => {
      const ats = s.at ? (Array.isArray(s.at) ? s.at : [s.at]) : [];
      const o = ats.find(a => a && a.obj), rs = o && guideObj(W, o);
      W.guideCam = rs && rs.length ? [rs[0][0] + rs[0][2] / 2, rs[0][1] + rs[0][3] / 2] : null;
      if (ats.includes('#war-tac')) tacKeys(W, true);
    },
    onClose: () => { W.guideCam = null; },
  }, { last: W.countdown > 0 ? '시작' : '닫기' });
}
/** A step's lit places, CSS pixels. */
function guideTargets(W, s) {
  const G = A.G(), out = [], list = s.at ? (Array.isArray(s.at) ? s.at : [s.at]) : [];
  const cb = A.canvas.getBoundingClientRect(), d = A.canvas.width / (cb.width || A.canvas.width), Z = A.Z();
  const cam = Array.isArray(G.camAt) ? G.camAt : [G.player.x - A.VW() / 2, G.player.y - A.VH() / 2];
  const fromCanvas = r => r && { x: cb.left + r[0] / d, y: cb.top + r[1] / d, w: r[2] / d, h: r[3] / d };
  // (world to canvas through game.js worldToScreen: the camera and the 화면 확대 zoom in one place; else the camera as drawn)
  const w2s = A.worldToScreen || ((x, y) => [(x - cam[0]) * Z, (y - cam[1]) * Z]);
  const fromWorld = r => { const a0 = w2s(r[0], r[1]), a1 = w2s(r[0] + r[2], r[1] + r[3]); return a0 && a1 && { x: cb.left + a0[0] / d, y: cb.top + a0[1] / d, w: (a1[0] - a0[0]) / d, h: (a1[1] - a0[1]) / d }; };
  for (let a of list) {
    // 'a||b': the first of them shown now (a HUD piece that appears later in the war, else the one beside it).
    if (typeof a === 'string' && a.includes('||')) a = a.split('||').find(k => { const e = k.startsWith('#') && document.getElementById(k.slice(1)); return e && !e.hidden && e.getBoundingClientRect().width > 0; }) || a.split('||').pop();
    if (typeof a === 'string' && a.startsWith('hud:')) {
      const k = a.slice(4);
      out.push(fromCanvas(k === 'minimap' ? W.mmBox : W.hudBox && W.hudBox[k]));
    } else if (typeof a === 'string' && a.startsWith('#')) {
      const e = document.getElementById(a.slice(1));
      if (!e || e.hidden) continue;
      const r = e.getBoundingClientRect();
      if (r.width > 0) out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
    } else if (a === 'hero') {
      const p = G.player;
      out.push(fromWorld([p.x - 26, p.y - 70, 52, 78]));
    } else if (a && a.obj) for (const r of guideObj(W, a) || []) out.push(fromWorld(r));
  }
  return out;
}
/** The field's objective as drawn (world pixels, [x, y, w, h] each): its picture, its label and the ring that counts. */
function guideObj(W, a) {
  const ringBox = (tx, ty, r, top, bottom) => {
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE, rx = r * TILE, ry = r * TILE * 0.62;
    const y0 = Math.min(cy - ry, top ?? cy - ry), y1 = Math.max(cy + ry, bottom ?? cy + ry);
    return [cx - rx - 3, y0 - 3, rx * 2 + 6, y1 - y0 + 6];
  };
  if (a.obj === 'flag') { const f = W.flags && W.flags[a.i || 0]; return f && [ringBox(f.x, f.y, 2.2, f.y * TILE + TILE - 56, f.y * TILE + TILE + 12)]; }
  if (a.obj === 'scout') { const z = W.zones && W.zones[a.i || 0]; return z && [ringBox(z.x, z.y, 1.5, z.y * TILE + TILE - 8 - 70, z.y * TILE + TILE + 6)]; }
  if (a.obj === 'cmd') { const c = W.teams[a.team || 0].cmd; return c && [[c.x - 44, c.y - 136, 88, 146]]; }
  if (a.obj === 'spawn') { const sp = W.teams[a.team || 0].spawn; return [[(sp[0] - 2) * TILE, (sp[1] - 2) * TILE, 5 * TILE, 5 * TILE]]; }
  if (a.obj === 'cart' && W.cart) { const r = cartRect(W); return [ringBox(W.cart.tx, W.cart.ty, CART.ring, r.y - 26, r.y + r.h + 4)]; }
  if (a.obj === 'road' && W.path) { const [x, y] = W.path[W.path.length - 1]; return [[(x - 2) * TILE, (y - 2) * TILE, 5 * TILE, 5 * TILE]]; }
  // (사신수 2차: the 봉화대, the 난투's ring about the hero's side of it, 평양성's objective now)
  if (a.obj === 'beacon' && W.beacon) return [ringBox(W.beacon.x, W.beacon.y, 2.2, W.beacon.y * TILE + TILE - 80)];
  if (a.obj === 'ring' && W.ring) { const R = W.ring, G = A.G(), d = Math.hypot(G.player.tx - R.x, G.player.ty - R.y) || 1, x = R.x + (G.player.tx - R.x) / d * R.r, y = R.y + (G.player.ty - R.y) / d * R.r; return [[(x - 2) * TILE, (y - 2) * TILE, 5 * TILE, 5 * TILE]]; }
  if (a.obj === 'm2obj' && W.sg) { const T = m2SiegeTargets(W), b = T.find(o => o === W.sg.pick) || T[0]; return b && [[b.x - 100, b.y - 150, 200, 160]]; }
  if (a.obj === 'gate' && W.gate) { const g = W.gate, x = (g.x0 + g.x1 + 1) / 2 * TILE, y = (g.y1 + 1) * TILE; return [[x - 100, y - 150, 200, 150]]; }
  if (a.obj === 'postern' && W.gate) return (W.def.posterns || []).filter(([, y]) => y === W.gate.y1).map(([x, y]) => [(x + 0.5) * TILE - 40, (y + 1) * TILE - 44, 80, 56]);
  // 장안성: the bridges (a.i, 'near' ours, or every one shut to us), the posts, the pearl, the throne.
  if (a.obj === 'ggate' && W.gates && W.jg) {
    const gs = a.near ? [grandGateOf(W, 0)].filter(Boolean) : a.i !== undefined ? [W.gates[a.i]] : W.gates.filter(g => !sealOpen(W, g, 0));
    return gs.map(g => [g.x0 * TILE - 6, g.y0 * TILE - 40, (g.x1 - g.x0 + 1) * TILE + 12, (g.y1 - g.y0 + 1) * TILE + 80]);
  }
  if (a.obj === 'relicSpot' && W.jg) return W.jg.posts.filter((q, i) => a.i === undefined || i === a.i).map(q => ringBox(q.x, q.y, JANGAN.capR, q.y * TILE - 70));
  if (a.obj === 'carrier' && W.jg) {
    const b = relicBy(W), G = A.G(), P = W.jg.pearl;
    if (b) { const x = b.hero ? G.player.x : b.x, y = b.hero ? G.player.y : b.y; return [[x - 30, y - 120, 60, 130]]; }
    if (P.state === 'ground') return [[(P.x - 1) * TILE, (P.y - 1) * TILE - 8, 3 * TILE, 3 * TILE + 8]];
    return null;
  }
  if (a.obj === 'altar' && W.altar) return [ringBox(W.altar[0], W.altar[1], GRAND.altarR, W.altar[1] * TILE + TILE - 90, W.altar[1] * TILE + TILE + 14)];
  if (a.obj === 'shrine') {
    const s = W.shrine && (W.shrine.state === 'up' || W.shrine.state === 'soon') ? [W.shrine.x, W.shrine.y] : (SHRINE_SPOTS[W.def.map || W.def.id] || [])[a.i || 0];
    return s && [ringBox(s[0], s[1], SHRINE.r, s[1] * TILE + TILE - 110)];
  }
  return null;
}

// ---------------------------------------------------------------- 무한장 (2026-12-06, 사용자 "무한장 컨셉으로 가고 맵의 구조도 맞춰줘")
// 연's 무한장: a building of its own in 국내성 (부여성 the same), its lobby (game.js, the town's area muhan_hall) and, through the
// lobby's middle door, the fight room: 연's 중앙무한장 (chip_kow_guknesung_infinite6, tools/yeon_war.py 'muhan_mid'; its own walk
// grid, what is drawn is what blocks). In the room a free-for-all runs all the while: MUHAN.n fighters, each a side of its own
// (W.teamIds, one squad each, holding the room's middle), the war's own fighters (mkFighter, setPersona: 연's class figures, 급,
// kits, titles) by the hero's 전투력 give or take a fifth. A fighter downed lies a moment; a new challenger comes in at the room's
// edge a few seconds later.
// The hero comes in by the north door as a watcher: no blow lands on it and none of its own (War.scale, hit), it casts nothing
// (game.js). 전투 참여 puts it in the fight: its whole kit, each spell pressed by hand (G.manual: the 자동 시전 off, the plain
// attack and the auras as ever). 관전으로 takes it out again (not within MUHAN.calm s of a blow). Downed, it wakes in the lobby,
// nothing lost. Each foe it downs counts (game.js muhanKo: 처치, 연승, 명예 점수).
export const MUHAN = { map: 'muhan_mid', n: 14, out: [10, 1], enter: [10, 3], mid: [10, 11], calm: 3, back: 1.8, newT: [4, 8], rest: 20,
  // (2026-12-06 사용자 "유저가 너무 적고"): the room's watchers (구경꾼, never in the fight: MUHAN.watch at a time, one coming
  // in or going out every MUHAN.watchT s) and the fighters' own comings and goings (one walks out by the door now and then,
  // MUHAN.leaveT s apart; a new one comes in by the door or at the room's edge).
  // (2026-12-07 사용자 "pk존은 너무 적어": fighters 7 → 14, watchers 11~16 → 4~7 "구경꾼은 좀 줄여도 돼"; the game's own work a frame grew about 0.3 ms a fighter at CPU ×4)
  watch: [4, 7], watchT: [2.5, 5], leaveT: [25, 55],
  // The ways of fighting (사용자 "투명을 쓰고 급습하는 애들도 … 도트데미지류 스킬걸고 도망다니는애들도"): weights.
  //  brawl: the war's own fighter (its kit, its plays); ambush (잠행): a 도적's 투명 or a 도깨비's 도깨비감투, it fades out of
  //  sight, steals up on its prey and strikes from hiding (×ambushK), then breaks away; dot: a 주술사's 중독 or a 궁사's
  //  화염장벽 put on its prey (dot.k of its plain blow every dot.every s for dot.sec s), then it keeps away (kite tiles).
  styles: { brawl: 0.45, ambush: 0.3, dot: 0.25 },
  // Who is in the room against the hero (its share of the hero's 전투력): [weight, low, high]: weaker, even, stronger.
  mix: [[0.2, 0.55, 0.8], [0.55, 0.8, 1.2], [0.25, 1.2, 1.6]], room: 0.3, roomK: [0.7, 1.5],
  ambushK: 2, dot: { sec: 5, k: 0.3, every: 0.5 }, kite: 4.5,
  // (사용자 2026-12-06 "실제 스탯이 의미 없다"): the hero's own 공격 buffs count on its blows (buffK, by buffExp), and its 방어,
  // 보호막 and the blink after a blow keep what they cut past cutMax (the war's cutK makes up the rest, up to CUT_MAX).
  buffK: [0.75, 1.5], buffExp: 0.8, cutMax: 1.5,
  // (2026-12-07 무한장 명예 순위) Everyone in the room is a player of the roster (game.js muhanPick: anyone online, whatever
  // the rank), at its own 전투력 (not the hero's give or take): its strength against the hero's by the war's own rule (setPersona:
  // (its cp / the hero's)^CP_EXP), that share held within relK (전장 보정, as in the wars). Its way of fighting is its own (board).
  // (2026-12-08: the floor 0.5 → 0.7, a 9만 hero standing still outlived a room of half-strength ones)
  relK: [0.7, 1.8],
  // the new ways (사용자 "전투유형도 늘려줘"): tank 버티기 (life ×tankHp, a 보호막 every guardT s), berserk 광전사 (blows ×berserkK while
  // it dives, life ×berserkHp), hitrun 치고 빠지기 (in hitIn s, out hitOut s mending hitMend of its life a second), snipe 저격 (keeps
  // its reach, away when closer than reach − snipeGap), zoner 설치형 (a field of its spell every zoneT s, zoneSec s, zoneK of its blow a second),
  // vulture 막타 (on the one below vultureHp another is fighting), survivor 생존형 (off while below surviveHp), avenger 복수자 (after its downer).
  tankHp: 1.3, guardT: 10, berserkK: 1.25, berserkHp: 0.9, hitIn: 3, hitOut: 4, hitMend: 0.05, snipeGap: 1.4, zoneT: 7, zoneSec: 5, zoneK: 0.45,
  vultureHp: 0.35, surviveHp: 0.55,
  // the room's stories: a pair teaming up then one turning on the other every allyT s; a close duel cheered
  allyT: [45, 80], allySec: 12 };
// (where a new challenger comes in: round the room's edge, away from the door)
const MUHAN_IN = [[3, 6], [17, 6], [2, 11], [19, 11], [3, 16], [17, 16], [6, 18], [14, 18], [10, 18], [6, 9], [15, 9], [6, 14], [15, 14]];
const MUHAN_ROLES = ['dps', 'dps', 'tank', 'support', 'dps', 'tank'];
// The ways' classes: ambush → its 투명 (SKILLS), dot → [the spell drawn, the 상태, its word].
const MUHAN_STEALTH = { rogue: 'r_stealth', dokkaebi: 'dk_hat' };
const MUHAN_DOT = { mage: ['m_poison', 'poison', '중독'], archer: ['a_firewall', 'burn', '화상'] };
// 설치형's field: its class's own spell (궁사 화염장벽, 도사 지뢰진, 마도사 마령소환)
const MUHAN_ZONE = { archer: 'a_firewall', poet: 'p_jiroe', magus: 'md_spirit' };
// 대회 1:1 (W.duel): 섞인 방에서만 뜻이 있는 방식은 정면 승부로 (plain), 근접 직업은 광전사로 (melee)
const SPAR_RK = [0.12, 5];
const DUEL_SK = { n: 7, gcd: 0.8, cd: 0.9, k: 0.25, tier: true, side: true, on: true };
if (typeof window !== 'undefined') window.__DUEL_SK = DUEL_SK; // (test)
const hashStr = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h; };
const DUEL = { plain: ['vulture', 'survivor', 'hitrun', 'avenger'], melee: ['warrior', 'monk', 'lancer', 'rogue', 'dokkaebi', 'reaper'] };
const MUHAN_STYLE_ROLE = { tank: 'tank', snipe: 'dps', zoner: 'dps', dot: 'dps', ambush: 'dps', berserk: 'dps', hitrun: 'dps', vulture: 'dps', survivor: 'dps', avenger: 'dps' };
// The watchers' places: along the room's walls, the north door's way kept clear.
const MUHAN_SEATS = [];
for (const c of [4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17]) MUHAN_SEATS.push([c, 2]);
for (let r = 6; r <= 15; r += 1.5) MUHAN_SEATS.push([1, Math.round(r)], [20, Math.round(r)]);
for (const c of [4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17]) MUHAN_SEATS.push([c, 19]);
// 대결장 (2026-12-13 사용자 "토너먼트 맵이 그냥 쟁 맵 재활용 같아서", tools/yeon_war.py bimu·dojo·court): the 1:1s of the 대회 on maps
// made for them — 연's own 1:1 map (비무대) and two 문파 거처 — not a war's room. Each: the fight on its stone floor (its walk grid holds
// only that), the crowd round it (seated from the start and kept), no door (나가기 only). The 중앙무한장 keeps its own.
// 관중석 (2026-12-13 2차, 사용자 "관중수도 너무 적고"): 줄 맞춘 몇십 자리 대신 관전 바닥을 촘촘한 격자(가로 CROWD.dx칸, 세로 CROWD.dy칸,
// 줄마다 반 칸 엇갈림)로 채운다. 자리는 대결 한가운데(mid)에 가까운 앞줄부터 — 관중이 적은 판은 앞줄만, 많은 판은 뒷줄까지(muhanWatcher).
// 그림은 저마다 미리 지은 한 장(warmLooks)이라 백 명을 넘겨도 한 명에 drawImage 한 번, 화면 밖은 그리지 않는다(game.js take).
const CROWD = { dx: 0.8, dy: 0.7 }; // (0.55×0.5는 어깨가 겹쳐 다닥다닥 붙어 보였음: 사용자 "관중 캐릭터들이 다닥다닥 붙은거 아니야?")
/** The crowd's places: a staggered lattice over rects [x0, y0, x1, y1] (tiles, inclusive), less the cut rects and the points near keep. */
function crowdSeats(mid, rects, cut = [], keep = []) {
  const out = [], inR = (x, y, [x0, y0, x1, y1]) => x >= x0 - 1e-6 && x <= x1 + 1e-6 && y >= y0 - 1e-6 && y <= y1 + 1e-6;
  for (const R of rects) {
    let row = 0;
    for (let y = R[1]; y <= R[3] + 1e-6; y += CROWD.dy, row++) {
      for (let x = R[0] + (row % 2 ? CROWD.dx / 2 : 0); x <= R[2] + 1e-6; x += CROWD.dx) {
        const q = [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
        if (cut.some(C => inR(q[0], q[1], C)) || keep.some(([kx, ky]) => Math.hypot(kx - q[0], ky - q[1]) < 0.8) || out.some(o => o[0] === q[0] && o[1] === q[1])) continue;
        out.push(q);
      }
    }
  }
  return out.sort((a, b) => Math.hypot(a[0] - mid[0], (a[1] - mid[1]) * 1.3) - Math.hypot(b[0] - mid[0], (b[1] - mid[1]) * 1.3));
}
// 비무대 (kow_map_first_attack_battle_always): the stone ring in a hall hung with banners; 연's BattleSpawnLeft/Right, its 관전 floor round
// the ring (연's ObserverSpawn eight on it), the 심판 between the pillars at the ring's north lip. 주말 토너먼트.
const BIMU_SEATS = crowdSeats([6, 6], [[1, 2, 11, 9.2]], [[2.8, 3.2, 9.7, 8.9]], [[6, 3], [6, 2]]);
// 문파 도장 (kow_clanhouse_infinite_small_01): the dojo with its weapon racks to the north, the 대련장 below it; the crowd on the yard
// either side, on the ledge under the dojo's steps and on the ground below the stone (the stone planters left clear). 지역 챔피언전.
const DOJO_SEATS = crowdSeats([16, 12], [[1, 4.5, 8.4, 17], [24.6, 4.5, 32, 17], [1.5, 17, 31.5, 20.4], [10, 7.8, 13.6, 8.3], [18.6, 7.8, 22.4, 8.3]],
  [[3.6, 6.6, 4.8, 9.6], [3.6, 14.6, 4.8, 17.6], [27.6, 6.6, 28.8, 9.6], [27.6, 14.6, 28.8, 17.6], [12.6, 16.6, 13.8, 19.6], [19.2, 16.6, 20.4, 19.6], [8.6, 8.6, 24.4, 16.6]], [[16, 8], [16, 7]]);
// 대연무장 (kow_clanhouse_infinite_middle_02): the wide stone floor among four lotus ponds, stone ways to each side. The crowd on the ways
// left and right, the grass strips over and under the floor, the corners and the way south (the way north, the 심판's, left clear). 콜로세움.
const COURT_SEATS = crowdSeats([14, 11], [[1, 8.2, 5.4, 15.6], [23.6, 8.2, 28, 15.6], [6.6, 6.7, 12.6, 7.3], [15.6, 6.7, 22.6, 7.3], [6.6, 16.2, 12.6, 16.8], [15.6, 16.2, 22.6, 16.8],
  [12.4, 16.6, 16.4, 20.4], [3, 6.6, 5.4, 8], [23.6, 6.6, 26, 8], [3, 16, 5.4, 17], [23.6, 16, 26, 17]], [[5.8, 7.6, 23.2, 15.8]], [[14, 7], [14, 6]]);
const ARENAS = {
  muhan_mid: { map: 'muhan_mid', name: '중앙무한장', out: MUHAN.out, enter: MUHAN.enter, mid: MUHAN.mid, seats: MUHAN_SEATS, inAt: MUHAN_IN, heroAt: [10, 8], foeAt: [10, 11] },
  bimu: { map: 'bimu', name: '비무대', ref: [6, 3], out: [6, 2], enter: [4, 6], mid: [6, 6], seats: BIMU_SEATS, inAt: [[6, 6]], heroAt: [4, 6], foeAt: [8, 6], noDoor: true },
  dojo: { map: 'dojo', name: '문파 도장', ref: [16, 8], out: [16, 7], enter: [12, 12], mid: [16, 12], seats: DOJO_SEATS, inAt: [[16, 12]], heroAt: [12, 12], foeAt: [16, 12], noDoor: true },
  court: { map: 'court', name: '대연무장', ref: [14, 7], out: [14, 6], enter: [10, 11], mid: [14, 11], seats: COURT_SEATS, inAt: [[14, 11]], heroAt: [10, 11], foeAt: [14, 11], noDoor: true },
};
let MA = ARENAS.muhan_mid; // (the room now: startMuhan)
const MUHAN_CHEER = {
  idle: ['누가 이기나 보자', '오 잘 싸운다', '한 방 더!', '와 저걸 피하네', '나도 한판 할까', '구경 왔어요', '저 사람 세다', '오늘 무한장 사람 많네', '명예 등급 올려야 하는데', '저 칭호 멋있다'],
  ambush: ['방금 암습 봤어?', '어디서 나타난 거야', '투명 쓰는 애 조심해', '뒤에서 찔렀네'],
  dot: ['독 걸렸다', '도망치면서 싸우네', '불붙었네 저거', '도트 쌓이면 끝이야'],
  ko: ['와 잡았다!', '오 방금 잘했다', '역전이다!', '한 명 또 쓰러졌네'],
  hero: ['방금 그 사람 잘한다', '저 사람 누구야?', '오 연승 중이네'],
  steal: ['막타 뺏겼다!', '저 사람 또 막타만 먹네', '저건 좀 얄밉다'],
  betray: ['배신이다!', '방금까지 같이 싸우더니', '역시 믿을 사람 없네'],
  guard: ['저 사람 진짜 안 죽네', '보호막 또 켰다'],
  dive: ['혼자 뛰어들었다!', '광전사 들어간다'],
};
function wpick(o) { let r = Math.random() * Object.values(o).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(o)) if ((r -= v) < 0) return k; return Object.keys(o)[0]; }
/** The 전투력 of a player of the hero's level as the room has them (the 급 whose levels hold it: its gear and 승급 at that
 *  level), so the room is not the hero's own measure: geared above its level the hero meets a room a little below itself,
 *  under it a room above (W.roomCp, the share MUHAN.room of the way, held within MUHAN.roomK of the hero's). */
function muhanRefCp(lv) {
  const T = TIER_ORDER.slice().reverse().map(k => AI_TIERS[k]).find(t => lv <= t.lv[1]) || AI_TIERS.peak;
  const k = clamp((lv - T.lv[0]) / Math.max(1, T.lv[1] - T.lv[0]), 0, 1);
  return cpOf(T.g[0] + (T.g[1] - T.g[0]) * k, (T.promo[0] + T.promo[1]) / 2, lv);
}
/** 무한장: the hero's 공격 buffs (game.js heroBuffK: might over its plain might) on the measure of its blows, held to MUHAN.buffK. */
/** 쟁·대항전: the hero's blows' measure × what lifts them besides its 전투력 (game.js heroWarK: buffs, title, weapon's 성격), by
 *  MUHAN's own rule — the cap stood on 전투력 alone and cut them away (docs/9cha_rules.md 장비, PK, 성장 진단). */
function warBuffK() {
  if (window.__warOldCap || !A.heroWarK) return 1;
  return clamp(Math.pow(A.heroWarK(), MUHAN.buffExp), MUHAN.buffK[0], MUHAN.buffK[1]);
}
function muhanBuffK() {
  if (window.__mhOld || !A.heroBuffK) return 1;
  return clamp(Math.pow(A.heroBuffK(), MUHAN.buffExp), MUHAN.buffK[0], MUHAN.buffK[1]);
}
/** A challenger's share of the room's 전투력 (MUHAN.mix; a test may ask a range of the hero's: __muhanDbg.ratio). */
function muhanRatio() {
  const d = window.__muhanDbg;
  if (d && d.ratio) return rnd(d.ratio[0], d.ratio[1]);
  let r = Math.random();
  for (const [w, lo, hi] of MUHAN.mix) if ((r -= w) < 0) return rnd(lo, hi);
  return 1;
}

async function startMuhan(cls, opts = {}) {
  MA = (opts.duel && ARENAS[opts.duel.arena]) || ARENAS.muhan_mid;
  const def = { id: MA.map, map: MA.map, name: MA.name, title: '난투', mode: 'muhan', time: 1e9 };
  const map = fieldOf(def), pre = fieldPre(def);
  if (!map) return false;
  A.setChosenClass(cls);
  const seq = ++startSeq;
  const loads = loadField(pre, map, seq);
  const fxIds = new Set(['h_hit_tiger', 'h_kill', 'k_revive', A.FX.revive, A.FX.shield, A.FX.heal]);
  if (A.startFxIds) for (const id of A.startFxIds(cls, { war: def })) fxIds.add(id);
  for (const col of Object.values(A.SHOT_FX || {})) fxIds.add(col);
  loads.push(A.fxWarm(fxIds));
  await aiLooksReady();
  if (seq !== startSeq) return true;
  await Promise.all(loads);
  if (seq !== startSeq) return true;
  // (대회 1:1: 대결장의 이름과 그곳의 말 — 무한장 싸움방의 「전투 참여」 안내는 대결엔 맞지 않음)
  const ARENA_INTRO = { bimu: '깃발 두른 전각, 높은 돌 단 둘레로 관중이 빼곡하다.', dojo: '무기 걸이 늘어선 도장 앞 대련장. 이 땅의 챔피언이 기다린다.', court: '연못에 둘러싸인 대연무장. 서른둘 가운데 하나만 남는다.' };
  const stage = { id: 'muhan', name: opts.duel ? MA.name : '중앙무한장', war: def, terrain: 'war', level: 10, monsters: [], pages: [],
    intro: opts.duel ? ARENA_INTRO[MA.map] || '비무 대결장. 관중석이 가득 찼다.' : '무한장 싸움방. 수행자들이 쉼 없이 겨룬다. "전투 참여"를 누르면 싸움에 낀다.' };
  pendingWar = { def, role: 'dps', side: 'atk', looks: sessionLooks, muhan: { town: opts.town || null, duel: opts.duel || null } };
  A.startRun(cls, stage);
  return true;
}

function muhanSetup() {
  { const gk = document.getElementById('war-guide-open'); if (gk) gk.hidden = true; }
  const G = A.G();
  const { def } = pendingWar;
  const mp = fieldOf(def);
  const ids = [0];
  const duel = pendingWar.muhan.duel; // (주말 토너먼트: muhanseason.js, one foe of the bracket)
  for (let i = 1; i <= (duel ? 1 : (window.__muhanDbg && window.__muhanDbg.n) || MUHAN.n); i++) ids.push(i); // (a test may ask fewer: 1, a 1:1)
  const W = G.war = newWar(mp, {
    def, mode: 'muhan', muhan: true, town: pendingWar.muhan.town, teamIds: ids, role: 'dps', side: 'atk', left: 1e9, score: ids.map(() => 0),
    lastCmd: ids.map(() => 0), cmdSaid: 0, calls: {},
    looks: pendingWar.looks || {}, joined: false, run: { ko: 0, streak: 0, honor: 0, keys: 0 },
    mhWatch: [], mhPend: [], heroDot: null, mhEvt: null, mhGrudge: {}, duel: duel ? { ...duel, res: null } : null,
    mhStat: { styles: {}, act: {}, scenes: {}, hide: 0, burst: 0, burstHero: 0, dot: 0, dotHero: 0, dotTicks: 0, kite: 0, left: 0, came: 0, watchIn: 0, watchOut: 0, koBy: {}, heroKoBy: {} },
  });
  G.bossDue = false;
  G.hunt = null;
  G.manual = true; // (game.js: every spell by hand)
  const dash = document.getElementById('dash-btn');
  if (dash) dash.hidden = true;
  W.countdown = 0;
  G.events = [];
  const p = G.player, best = A.best()[G.cls.id];
  const start = Math.max(A.raidStart(best), 22);
  p.lvl = start;
  W.startLvl = start;
  p.next = A.xpFor(start);
  G.pendingLevels = 0;
  G.firstCard = false;
  A.applyBuild(start);
  W.U = (6 + 1.2 * p.lvl) * Math.sqrt(Math.max(1, p.gearPower || 1));
  W.refHp = W.U * 22;
  W.tier = A.promo ? A.promo(G.cls.id) : 0;
  W.foeK = 1;
  W.heroCp = heroCpNow(G);
  W.refCp = muhanRefCp(p.lvl);
  W.roomCp = clamp(Math.pow(W.heroCp, 1 - MUHAN.room) * Math.pow(W.refCp, MUHAN.room), W.heroCp * MUHAN.roomK[0], W.heroCp * MUHAN.roomK[1]);
  W.heroPw = 1;
  W.heroArmorK = Math.sqrt((20 + Math.min(46.7, Math.max(0, (p.armor || 0) + 2 * ((G.passives && G.passives.armor) || 0)))) / 20);
  // Each fighter a side of its own; its camp off the field (no camp's quick mending, no falling back to it).
  W.teams = ids.map(i => ({ id: i, name: i ? `도전자${i}` : '나', color: '#ff7a6a', cmd: null, squads: [], spawn: [-99, -99], kills: 0, troops: [] }));
  W.hero = {
    id: 0, hero: true, team: 0, name: meName(G.cls.name), role: 'dps', cls: G.cls, tx: 0, ty: 0, x: 0, y: 0, hp: 1, maxHp: 1, dead: false,
    stats: blankStats(), hitBy: new Map(), m: { h: 46 }, scale: 1, aliveT: 0,
  };
  W.hero.squad = { id: 0, team: 0, members: [W.hero], order: null, leader: null, target: null };
  heroTo(...MA.enter);
  for (let t = 1; t < ids.length; t++) {
    const sq = { id: t, team: t, name: '', members: [], leader: null, order: { kind: 'hold', x: MA.mid[0], y: MA.mid[1], face: [0, 0] }, target: null, said: -9, focusT: 0 };
    W.squads.push(sq);
    W.teams[t].squads.push(sq);
    muhanFighter(W, t, sq, duel ? MA.foeAt : MUHAN_IN[(t * 2) % MUHAN_IN.length]);
  }
  // (2026-12-14 사용자 "결투 1대1할 때 타이머 없이 바로 움직여서 캐릭터가 나오기 전부터 앞으로 다가온다"): the foe's look made yet?
  //  (the duel's count starts only once it is: muhanseason.js MhsDuel.tick)
  if (duel) W.lookReady = b => !!(b && b.yvKey && !warming.has(b.yvKey) && lookAny.has(b.yvKey)); // (그 모습의 모든 장면이 다 만들어졌을 때)
  if (duel) A.mhsDuel.setup(W, heroTo, MA);
  W.alive = ids.map(t => W.bodies.filter(b => b.team === t));
  muhanLists(W);
  const nw = duel ? duel.watch || A.mhsDuel.watch : Math.round(rnd(MUHAN.watch[0], MUHAN.watch[1] - 1));
  for (let i = 0; i < nw; i++) muhanWatcher(W, false);
  // (대결장의 심판: 단 머리에 서서 시작과 끝을 외침 — muhanseason.js MhsDuel)
  if (duel && MA.ref) {
    const cls = A.CLASSES[0], w = { mhw: true, ref: true, cls, gear: sessionLooks ? sessionLooks[cls.id][0] : aiLook(cls, 0), name: '심판', mhId: 0, seat: MA.ref, x: 0, y: 0, fdx: 0, fdy: 1, walkT: 0, pose: null, poseT: 0, flash: 0, path: [], moving: false, bubble: null };
    [w.x, w.y] = tilePx(MA.ref);
    W.mhWatch.push(w);
  }
  W.mhWatchT = G.t + rnd(MUHAN.watchT[0], MUHAN.watchT[1]);
  W.mhLeaveAt = G.t + rnd(MUHAN.leaveT[0], MUHAN.leaveT[1]);
  W.mhCheerT = G.t + 2;
  W.mhAllyAt = G.t + rnd(MUHAN.allyT[0] * 0.5, MUHAN.allyT[1] * 0.5);
  W.mhSceneT = G.t + 1;
  warmKitFx(W);
  if (!duel) { A.say('중앙무한장에 들어왔습니다. 지금은 구경 중이라 다치지 않습니다. "전투 참여"를 누르면 싸움에 낍니다.', 'sys'); A.banner('중앙무한장'); }
  const btn = document.getElementById('war-sb-btn');
  if (btn) btn.hidden = true;
  document.body.classList.remove('grand', 'jaeng');
  document.body.classList.remove('raidfight'); document.body.classList.add('war', 'muhan');
  warmLooks(W);
}

/** The ids of the roster in the room just now (fighters and watchers): none twice. */
function muhanInRoom(W) {
  const out = new Set();
  for (const b of W.bodies) if (b.mhId && !b.dead) out.add(b.mhId);
  for (const w of W.mhWatch) if (w.mhId && !w.out) out.add(w.mhId);
  return out;
}
/** A challenger for side `team` (new, or in place of the one gone): a player of the roster (game.js muhanPick), its class, its
 *  way of fighting (MR_STYLES, its own), its 전투력 (its own, against the hero's by relK), its name and 명예 등급 over its head, at `at`.
 *  (A test may still ask a way and a share of the hero's 전투력: __muhanDbg.style, .ratio; without the roster, the old draw.) */
function muhanFighter(W, team, sq, at) {
  const dbg = window.__muhanDbg || {};
  const P = W.duel ? A.muhanPick('duel', null, null, W.duel.foe) : !dbg.noRoster && A.muhanPick ? A.muhanPick('fight', muhanInRoom(W), null, null, W.heroCp) : null;
  let style = dbg.style || (P && P.style) || wpick({ brawl: 0.45, ambush: 0.3, dot: 0.25 });
  let want = P ? P.cls : null;
  if (style === 'ambush' && !MUHAN_STEALTH[want]) want = dbg.style || !P ? pick(['rogue', 'rogue', 'dokkaebi']) : want;
  if (style === 'dot' && !MUHAN_DOT[want]) want = dbg.style || !P ? pick(Object.keys(MUHAN_DOT)) : want;
  if (style === 'zoner' && !MUHAN_ZONE[want]) style = 'snipe';
  // (대회 1:1: 셋 이상 섞인 방에서나 뜻이 있는 막타·생존형·치고 빠지기·복수자는 정면 승부로. 2026-12-13 사용자 "8만인데도 너무 쉽게 우승")
  if (W.duel && DUEL.plain.includes(style)) style = DUEL.melee.includes(want) ? 'berserk' : 'brawl';
  if (style === 'ambush' && !MUHAN_STEALTH[want]) style = 'brawl';
  if (style === 'dot' && !MUHAN_DOT[want]) style = 'snipe';
  const role = MUHAN_STYLE_ROLE[style] || pick(MUHAN_ROLES);
  const f = mkFighter(W, team, role === 'healer' ? 'support' : role, sq, want);
  sq.members = [f];
  if (style === 'snipe' && f.kit.range <= 1) style = 'hitrun';
  f.mhStyle = style;
  W.mhStat.styles[style] = (W.mhStat.styles[style] || 0) + 1;
  if (style === 'ambush') f.kit = { ...f.kit, stealth: MUHAN_STEALTH[f.cls.id] || 'r_stealth' };
  if (style === 'dot') f.mhDotOf = MUHAN_DOT[f.cls.id];
  if (style === 'zoner') f.mhZoneSk = MUHAN_ZONE[f.cls.id];
  const ratioOld = dbg.ratio ? muhanRatio() : null;
  const wantCp = ratioOld ? W.heroCp * ratioOld : P ? P.cp : W.heroCp * muhanRatio() * (W.roomCp || W.heroCp) / W.heroCp;
  // (장비 기준 전투력: a player of the roster wears its own kit — its 전투력 the kit's, as the lobby and its 상태 정보 show it)
  setPersona(W, f, { cp: wantCp, kit: !ratioOld && P && P.kit ? P.kit : null });
  const cp = f.cp;
  f.cpAsk = Math.round(cp); // (its match against the hero, for the 명예 without the roster: game.js muhanKo)
  // (대회: 위 라운드로 갈수록 올라온 강자, 그 자리에 맞는 바닥 W.duel.floor — 결승에서 반 토막 상대를 만나지 않게)
  const RK = W.duel && W.duel.kind === 'spar' ? SPAR_RK : MUHAN.relK; // (마을의 1:1 결투: 그 사람의 전투력 그대로, 저스펙부터 초고스펙까지)
  // (대회 1:1: its strength by its measure as the duels were tuned — muhanrank.js mrDuelCp; the 전투력 shown its kit's)
  const cpR = W.duel && W.duel.kind !== 'spar' && P && P.duelCp ? P.duelCp : cp;
  const ratio = ratioOld || clamp(Math.max(cpR / W.heroCp, (W.duel && W.duel.floor) || 0), RK[0], RK[1]);
  f.pw = 1 + (Math.pow(ratio, CP_EXP) - 1) * 0.85;
  setPlay(W, f, style === 'brawl' || style === 'berserk' ? pick(['steady', 'aggro', 'charger', 'greedy']) : 'steady');
  f.style = null; f.timid = false; f.retreatK = style === 'berserk' ? 0.05 : 0; f.hide = null; f.leader = false; f.skill = Math.max(f.skill || 0.8, 0.8);
  f.maxHp = f.hp = W.refHp * fighterHpK(f.role, f.cls) * lifeK(f.pw) * (style === 'tank' ? MUHAN.tankHp : style === 'berserk' ? MUHAN.berserkHp : 1);
  // (대회 1:1: 그 사람의 세팅 — 철벽·묶고 빠지기·한 방·흡혈·균형, muhanrank.js DUEL_BUILD; duelWays가 부림)
  if (W.duel) {
    const bk = W.duel.build || duelBuildOf(P ? P.id : 0, P ? P.style : style), B = DUEL_BUILD[bk] || DUEL_BUILD.steady;
    f.duelBuild = bk; f.duelOut = B.out;
    f.maxHp = f.hp = f.maxHp * B.hp / B.in * DUEL_LONG; // (상대를 치는 것은 영웅 하나: 받는 피해 줄임 B.in은 체력으로)
    f.duelT = { bind: 4, burst: 5, guard: 1 }; // (첫 수는 종이 울리고 몇 초 뒤)
    // (상대의 기술, 2026-12-13 사용자 "상대방 스킬이 안보여서 1대1 대결 하는 느낌이 안 들고": 무한장 패의 서너 개를 드물게 쓰던 것을
    //  제 직업의 공격 기술을 다 들고 영웅처럼 자주 쓰게. 4차 위는 정파나 사파 하나(그 사람마다 정해짐)의 무공과 오의까지.
    //  한 번의 몫은 DUEL_SK.k로 덜어 자주 쓰는 만큼 셈이 맞게)
    // (그 힘에 맞는 기술의 급: 바닥으로 끌어올린 상대가 제 명부의 낮은 승급 기술만 쓰던 것)
    if (DUEL_SK.on) {
    const TT = AI_TIERS[tierByCp(W.heroCp * ratio)];
    if (DUEL_SK.tier) f.promo = Math.max(f.promo || 0, TT.promo[1]); if (DUEL_SK.tier) { f.skl = Math.max(f.skl || 1, TT.sl[1]); f.lv = Math.max(f.lv || 1, TT.lv[1]); }
    f.skills = aiKit(f.cls, f.promo, f.lv, f.skl, DUEL_SK.n);
    f.sideWant = DUEL_SK.side && (f.promo || 0) >= 4 ? (hashStr(String(P ? P.id : f.name)) % 2 ? 'sa' : 'jung') : '';
    f.sideK = undefined;
    f.gcd = Math.min(f.gcd || DUEL_SK.gcd, DUEL_SK.gcd); f.cdK = DUEL_SK.cd; f.skK = DUEL_SK.k;
    }
  }
  if (P) {
    Object.assign(f, { name: P.name, mhId: P.id, mhRank: P.rank, mhH: P.h, title: P.tier, mhFoe: P.foe || 0, mhRival: !!P.rival });
    if (W.mhGrudge && W.mhGrudge[P.id]) f.mhHunt = W.mhGrudge[P.id];
  } else {
    const T = AI_TITLES[f.tier];
    f.title = T && Math.random() < Math.max(0.25, T.p) ? pick(T.list) : null;
  }
  f.spawnG = A.G().t + 1.2; // (a moment untouchable as it steps in)
  f.upT = W.t;
  placeBody(W, f, at);
  listOf(team).push(f);
  const G = A.G();
  if (f.mhRival) {
    f.bubble = { text: '또 왔나? 다시 붙자', t: G.t + 0.4 };
    A.say(`[무한장] ${f.name}(${f.mhRank}위) 님이 나를 찾아 중앙무한장에 들어왔습니다.`, 'warn');
    muhanScene(W, 'rival');
  } else if (P && P.rank <= 10 && W.t > 1) {
    W.feed.push({ t: G.t, a: '', at: -1, b: `${P.rank}위 ${f.name} 등장!`, bt: f.team, enter: true });
    W.mhEvt = { k: 'ranker', t: G.t, a: f.name, r: P.rank };
    muhanScene(W, 'ranker');
  }
  return f;
}
const muhanScene = (W, k) => { const n = W.mhStat.scenes = W.mhStat.scenes || {}; n[k] = (n[k] || 0) + 1; };
const muhanAct = (W, b, k) => { const a = W.mhStat.act = W.mhStat.act || {}, s = a[b.mhStyle] = a[b.mhStyle] || {}; s[k] = (s[k] || 0) + 1; };

/** The room's ways of fighting, after the fighter's thought (tickBody): the 잠행 stealing up and breaking away, the 독술
 *  keeping off its poisoned prey, and one leaving the room walking to the door. */
function muhanStyle(W, b) {
  const G = A.G(), t = b.target, S = W.mhStat;
  if (b.mhLeave) {
    b.target = null;
    b.dest = [MA.out[0], MA.out[1] + 1];
    return;
  }
  if (muhanWays(W, b)) return;
  const live = t && (t.hero ? W.joined && !G.dead : alive(t));
  if (b.mhStyle === 'ambush') {
    if (b.hidden > G.t) { if (live) b.dest = [t.tx, t.ty]; return; }
    if (live && b.mhFleeT > G.t) { const to = awayFrom(W, b, t, 4); if (to) b.dest = to; return; }
    // (out of sight, then on it: a prey a few tiles off, no hold on it, its 투명 ready)
    if (live && G.t > (b.stealthAt || 0) && b.stun <= 0 && !t.gate) {
      const d = d2(b, t);
      if (d > 2.5 && d < 10) {
        b.stealthAt = G.t + rnd(9, 13);
        b.hidden = G.t + 6;
        b.stalk = G.t + 0.5;
        S.hide++;
        if (onScreen(b) && fxOk() && SK[b.kit.stealth]) aiCast(W, b, b.kit.stealth);
        sound(W, b, 'skill_' + b.kit.stealth, 'buff');
        if (Math.random() < 0.4) shout(W, b, SK[b.kit.stealth] ? SK[b.kit.stealth].name : '투명');
      }
    }
  } else if (b.mhStyle === 'dot' && live && b.mhFleeT > G.t && d2(b, t) < MUHAN.kite) {
    const to = awayFrom(W, b, t, 4);
    if (to) { b.dest = to; S.kite++; }
  }
}
/** The roster's own: a target held (the lobby's 재대결, the hero's 복수 상대, the 복수자's downer), a pair's truce, and the new
 *  ways of fighting (MUHAN: tank … avenger). Each frame after the fighter's thought; its looking round four times a second.
 *  A taunt (the hero's 도발) wins over all of it. True: nothing more for the old ways to do. */
/** The 1:1 builds at work (muhanrank.js DUEL_BUILD): the hold and the run, the 기세, the mending, the guard. True: it moved itself. */
function duelWays(W, b) {
  const G = A.G(), B = DUEL_BUILD[b.duelBuild], T = b.duelT, D = W.duel;
  if (!B || !D || !D.go || D.res || G.dead || !W.joined) return false;
  const t = W.hero, d = d2(b, t), dt = Math.min(0.1, G.t - (T.last ?? G.t));
  T.last = G.t;
  const near = d <= b.kit.range + 0.6;
  if (B.drain && near && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * B.drain * dt);
  if (B.guardT && near && (T.guardAt ?? 0) <= G.t && b.mhStyle !== 'tank') {
    T.guardAt = G.t + B.guardT;
    guard(W, b, 4);
    castFx(W, b, SK.p_barrier ? 'p_barrier' : null, b);
    pose(b, 'cast');
    shout(W, b, pick(['버틴다', '시간은 내 편', '못 뚫는다']));
    W.mhEvt = { k: 'guard', t: G.t };
  }
  if (B.burstT) {
    if (T.burstAt === undefined) T.burstAt = G.t + T.burst;
    if (G.t >= T.burstAt && d <= b.kit.range + 1.5 && b.stun <= 0) {
      T.burstAt = G.t + B.burstT;
      b.powT = G.t + B.burstSec; b.powK = B.burstK;
      b.cd.b = Math.min(b.cd.b, 0); b.cd.c = Math.min(b.cd.c, 0.2);
      A.addFx(A.FX.shield, b.x, b.y - 20, { scale: 0.9, must: true });
      pose(b, 'cast');
      shout(W, b, pick(['한 방에 끝낸다', '받아라', '이걸로 끝']));
      W.mhEvt = { k: 'burst', t: G.t, a: b.name };
    }
  }
  if (B.bindT) {
    if (T.bindAt === undefined) T.bindAt = G.t + T.bind;
    if (G.t >= T.bindAt && near && b.stun <= 0) {
      T.bindAt = G.t + B.bindT;
      const held = afflict(W, b, t, 'root', B.bindSec);
      afflict(W, b, t, 'slow', B.slowSec);
      pose(b, 'cast');
      shout(W, b, held ? pick(['묶었다', '꼼짝 마', '거기 있어']) : pick(['안 걸리네', '빠르군']));
      if (held) { T.runUntil = G.t + B.runSec; W.mhEvt = { k: 'bind', t: G.t, a: b.name }; }
    }
    if (G.t < (T.runUntil || 0)) { const to = awayFrom(W, b, t, 4); if (to) b.dest = to; return true; }
  }
  return false;
}
function muhanWays(W, b) {
  const G = A.G(), heroOk = W.joined && !G.dead, st = b.mhStyle;
  const ok = o => !!o && (o.hero ? heroOk : alive(o) && !(o.hidden > G.t));
  const scan = G.t >= (b.mhScanT || 0);
  if (scan) b.mhScanT = G.t + 0.25;
  if (b.mhAlly && G.t < b.mhAllyT && b.target === b.mhAlly) b.target = ok(b.mhAlly.target) && b.mhAlly.target !== b ? b.mhAlly.target : null;
  if (b.taunt && b.taunt.until > G.t && alive(b.taunt.by)) return false;
  if (W.duel && b.duelBuild && duelWays(W, b)) return true;
  // the 복수자 marks whoever struck it last, when it has no one yet
  if (st === 'avenger' && !b.mhHunt && b.lastHitBy && G.t - (b.lastHitT || -9) < 0.5) b.mhHunt = b.lastHitBy.hero ? 'hero' : b.lastHitBy.mhId || 0;
  let force = null, why = '';
  if (b.mhRival && heroOk) { force = W.hero; why = 'rival'; }
  if (!force && b.mhFoe) { if (scan) b.mhFoeB = W.bodies.find(o => o.mhId === b.mhFoe && alive(o)) || null; if (ok(b.mhFoeB)) { force = b.mhFoeB; why = 'grudge'; } }
  if (!force && st === 'avenger' && b.mhHunt) {
    if (b.mhHunt === 'hero') { if (heroOk) force = W.hero; } else { if (scan) b.mhHuntB = W.bodies.find(o => o.mhId === b.mhHunt && alive(o)) || null; if (ok(b.mhHuntB)) force = b.mhHuntB; }
    why = 'chase';
  }
  if (force) {
    if (b.target !== force) { b.target = force; b.retargetT = G.t + 3; muhanAct(W, b, why); }
    if (d2(b, force) > b.kit.range + 0.3) b.dest = [force.tx, force.ty]; // (across the room: no nine tiles' leash)
    return true;
  }
  const t = b.target, live = ok(t);
  if (st === 'snipe') {
    if (live && d2(b, t) < b.kit.range - MUHAN.snipeGap) { const to = awayFrom(W, b, t, 3); if (to) { b.dest = to; if (scan) muhanAct(W, b, 'kite'); } }
    return true;
  }
  if (st === 'tank') {
    if (G.t >= (b.mhGuardT || 0) && (live || b.hp < b.maxHp * 0.8)) {
      b.mhGuardT = G.t + MUHAN.guardT;
      guard(W, b, 4);
      castFx(W, b, SK.p_barrier ? 'p_barrier' : null, b);
      pose(b, 'cast');
      shout(W, b, pick(['버티기', '보호막', '덤벼라']));
      muhanAct(W, b, 'guard');
      W.mhEvt = { k: 'guard', t: G.t };
    }
    return true;
  }
  if (st === 'vulture') {
    if (scan) {
      let best = null, bk = MUHAN.vultureHp;
      for (const o of foesOf(W, b.team)) {
        if ((o.hero && !heroOk) || o.hidden > G.t || !(o.engaged > 0 || o.hero) || d2(b, o) > 10) continue;
        const k = o.hp / o.maxHp;
        if (k < bk) { best = o; bk = k; }
      }
      b.mhPrey = best;
    }
    if (ok(b.mhPrey)) {
      if (b.target !== b.mhPrey) { b.target = b.mhPrey; b.retargetT = G.t + 2; muhanAct(W, b, 'swoop'); }
      if (d2(b, b.mhPrey) > b.kit.range + 0.3) b.dest = [b.mhPrey.tx, b.mhPrey.ty];
    } else if (live && hpk(t) > 0.6 && t.engaged > 1 && d2(b, t) < 3) {
      // (a whole one fought by others: it hangs back for the end of it)
      const to = awayFrom(W, b, t, 2);
      if (to) { b.dest = to; if (scan) muhanAct(W, b, 'hover'); }
    }
    return true;
  }
  if (st === 'berserk') {
    if (scan && G.t >= (b.mhDiveT || 0)) {
      b.mhDiveT = G.t + 4;
      const fs = foesOf(W, b.team);
      let best = null, bn = 0;
      for (const o of fs) {
        if (o.hero && !heroOk) continue;
        let n = 0;
        for (const q of fs) if (q !== o && Math.abs(q.tx - o.tx) + Math.abs(q.ty - o.ty) <= 3) n++;
        if (n > bn) { best = o; bn = n; }
      }
      if (best) { b.mhDive = best; b.mhDiveHit = false; b.target = best; b.retargetT = G.t + 4; }
    }
    if (ok(b.mhDive) && b.target === b.mhDive) {
      if (d2(b, b.mhDive) > 1.4) b.dest = [b.mhDive.tx, b.mhDive.ty];
      else if (!b.mhDiveHit) {
        b.mhDiveHit = true;
        b.cd.b = Math.min(b.cd.b, 0);
        b.cd.c = Math.min(b.cd.c, 0.3);
        b.powT = G.t + 3; b.powK = MUHAN.berserkK;
        shout(W, b, pick(['돌격', '다 덤벼', '쓸어 버린다']));
        muhanAct(W, b, 'dive');
        W.mhEvt = { k: 'dive', t: G.t };
      }
    }
    return true;
  }
  if (st === 'hitrun') {
    const H = b.mhHR || (b.mhHR = { out: 0, inAt: 0, last: G.t });
    const dt = Math.min(0.1, G.t - H.last);
    H.last = G.t;
    if (H.out > G.t) {
      if (live) { const to = awayFrom(W, b, t, 4); if (to) b.dest = to; }
      b.target = null;
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * MUHAN.hitMend * dt);
    } else if (live && d2(b, t) <= b.kit.range + 0.6) {
      if (!H.inAt) { H.inAt = G.t; b.powT = G.t + 1.5; b.powK = 1.2; muhanAct(W, b, 'burst'); }
      else if (G.t - H.inAt > MUHAN.hitIn) { H.out = G.t + MUHAN.hitOut; H.inAt = 0; muhanAct(W, b, 'out'); if (Math.random() < 0.5) shout(W, b, '빠진다'); }
    }
    return true;
  }
  if (st === 'survivor') {
    if (scan) {
      const near = nearest(W, b, 3);
      b.mhThreat = near && (near.hero ? heroOk : true) && (hpk(b) < MUHAN.surviveHp || near.hp / near.maxHp > hpk(b) + 0.2) ? near : null;
      if (!b.mhThreat && hpk(b) > 0.6) {
        let best = null;
        for (const o of foesOf(W, b.team)) if ((!o.hero || heroOk) && hpk(o) < 0.5 && d2(b, o) < 6 && (!best || hpk(o) < hpk(best))) best = o;
        if (best && b.target !== best) { b.target = best; b.retargetT = G.t + 2; muhanAct(W, b, 'pick'); }
      }
    }
    if (ok(b.mhThreat)) {
      const to = awayFrom(W, b, b.mhThreat, 4);
      if (to) { b.dest = to; if (scan) muhanAct(W, b, 'flee'); }
      if (b.target === b.mhThreat && hpk(b.mhThreat) > 0.4) b.target = null;
    }
    return true;
  }
  if (st === 'zoner') {
    const id = b.mhZoneSk;
    if (live && id && SK[id] && G.t >= (b.mhZoneAt || 0) && d2(b, t) <= b.kit.range + 0.5) {
      b.mhZoneAt = G.t + MUHAN.zoneT;
      const per = b.kit.basic[1] * W.U * 2.2 * b.pw * MUHAN.zoneK;
      b.mhZone = { tx: t.tx, ty: t.ty, x: t.x, y: t.y, until: G.t + MUHAN.zoneSec, next: G.t + 1, per };
      aiCast(W, b, id, { at: t, foes: [t], n: per });
      pose(b, blowPose(b, true));
      if (Math.random() < 0.6) shout(W, b, SK[id].name);
      muhanAct(W, b, 'zone');
    }
    const Z = b.mhZone;
    if (Z && G.t < Z.until) {
      if (Math.abs(b.tx - Z.tx) + Math.abs(b.ty - Z.ty) > 3) b.dest = [Z.tx, Z.ty]; // (it fights from its field)
      if (G.t >= Z.next) {
        Z.next += 1;
        for (const o of foesOf(W, b.team)) if ((!o.hero || heroOk) && Math.abs(o.tx - Z.tx) <= 1.5 && Math.abs(o.ty - Z.ty) <= 1.5) { hit(W, b, o, Z.per); muhanAct(W, b, 'zoneHit'); }
        const sh = A.skillSheets ? A.skillSheets(id, 1) : [];
        if (sh[0] && onScreen(Z) && fxOk()) A.addFx(sh[0], Z.x, Z.y, { anchor: 'bottom', alpha: aiAlpha() });
      }
    } else if (Z) b.mhZone = null;
    return true;
  }
  return false;
}
/** A tile up to r away from `t`, in the open: the farthest from it of the eight ways. */
function awayFrom(W, b, t, r) {
  let best = null, bd = -1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]])
    for (let k = r; k >= 1; k--) {
      const x = b.tx + dx * k, y = b.ty + dy * k;
      if (!open(W, x, y, b.team)) continue;
      const d = hypot(x - t.tx, y - t.ty);
      if (d > bd) { bd = d; best = [x, y]; }
      break;
    }
  return best;
}
/** The 독술's spell on its prey (act): the 상태 on it, ticking (muhanDotTick), and away it goes. */
function muhanDot(W, b, t) {
  const G = A.G(), [id, kind, word] = b.mhDotOf;
  const d = { by: b, kind, until: G.t + MUHAN.dot.sec, next: G.t + MUHAN.dot.every, per: b.kit.basic[1] * W.U * 2.2 * b.pw * MUHAN.dot.k };
  if (t.hero) W.heroDot = d; else t.mhDot = d;
  b.mhFleeT = G.t + 3;
  W.mhStat.dot++;
  if (t.hero) W.mhStat.dotHero++;
  W.mhEvt = { k: 'dot', t: G.t };
  if ((onScreen(b) || onScreen(t)) && fxOk() && SK[id]) aiCast(W, b, id, { at: t, foes: [t] });
  if (onScreen(t)) A.floatText(t.x, t.y - 66, word, kind === 'burn' ? '#ff9a40' : '#8ae060');
  if (Math.random() < 0.5) shout(W, b, SK[id] ? SK[id].name : word);
  sound(W, b, 'skill_' + id, 'spell');
  pose(b, blowPose(b, true));
}
/** A 상태 ticking on its bearer; true when it is over. */
function muhanDotTick(W, t, d) {
  const G = A.G();
  if (G.t >= d.until) return true;
  if (G.t < d.next) return false;
  d.next += MUHAN.dot.every;
  W.mhStat.dotTicks++;
  hit(W, d.by, t, d.per);
  return false;
}
/** One walked out by the door: gone from the room, another to come in a few seconds later. */
function muhanGone(W, b) {
  const G = A.G();
  const i = W.bodies.indexOf(b);
  if (i >= 0) W.bodies.splice(i, 1);
  const j = G.enemies.indexOf(b);
  if (j >= 0) G.enemies.splice(j, 1);
  A.leave(b);
  if (W.mhLock === b) W.mhLock = null;
  for (const o of W.bodies) if (o.target === b) o.target = null;
  W.mhPend.push({ team: b.team, sq: b.squad, at: G.t + rnd(MUHAN.newT[0], MUHAN.newT[1]) });
  W.feed.push({ t: G.t, a: '', at: -1, b: `${b.name} 님이 나갔습니다`, bt: b.team, enter: true });
  W.mhStat.left++;
}

// ---- the watchers (구경꾼): looks of the room's own fighters, along the walls, coming and going by the north door
const tilePx = ([c, r]) => [c * TILE + TILE / 2, r * TILE + TILE - 4];
function muhanWatcher(W, walkIn) {
  const G = A.G();
  // (대결장: 앞줄부터 — 자리는 mid에 가까운 순(crowdSeats), 그 가운데 비어 있는 앞의 몇 자리에서 하나. 자리 수가 수백이라 차지한 자리는 Set으로)
  const taken = W.mhSeatTaken || (W.mhSeatTaken = new Set());
  let seat = null;
  if (W.duel) {
    const near = [];
    for (const s of MA.seats) if (!taken.has(s) && near.push(s) >= 5) break;
    seat = near.length ? pick(near) : null;
  } else {
    const free = MA.seats.filter(s => !taken.has(s));
    seat = free.length ? pick(free) : null;
  }
  if (!seat) return null;
  taken.add(seat);
  // (a player of the roster, of a class among the room's fighters: their looks made already, no warming asked)
  const have = W.bodies.filter(b => b.cls && b.gear), P = A.muhanPick && !(window.__muhanDbg || {}).noRoster ? A.muhanPick('watch', muhanInRoom(W), new Set(have.map(b => b.cls.id))) : null;
  // (대회: 처음 앉는 관중은 저마다의 직업·차림 — 방엔 선수 하나뿐이라 그 차림을 빌리면 관중석이 한 사람으로 채워졌음; warmLooks가 함께 데움)
  const own = W.duel && !walkIn ? (P && A.CLASSES.find(c => c.id === P.cls)) || pick(A.CLASSES) : null;
  const src = own ? null : (P && have.find(b => b.cls.id === P.cls)) || pick(have);
  const cls = own || (src ? src.cls : pick(A.CLASSES));
  // (대회 관중의 차림: 그 판의 내내 같은 묶음(sessionLooks)에서 — 판마다 새 차림이면 매번 그림을 새로 지어 관중이 하나씩 늦게 나타났음)
  const gear = src ? src.gear : own && sessionLooks ? pick(sessionLooks[cls.id]) : aiLook(cls, own ? Math.floor(Math.random() * 3) : 0);
  const w = { mhw: true, cls, gear, name: P && (own || (src && src.cls.id === P.cls)) ? P.name : baseName(), mhId: P && (own || (src && src.cls.id === P.cls)) ? P.id : 0, seat, x: 0, y: 0, fdx: 0, fdy: 1, walkT: 0, pose: null, poseT: 0, flash: 0, path: [], moving: false, bubble: null };
  if (walkIn) {
    [w.x, w.y] = tilePx([MA.out[0], MA.out[1]]);
    w.path = [[MA.out[0], seat[1]], seat];
    W.mhStat.watchIn++;
  } else {
    [w.x, w.y] = tilePx(seat);
    watchFace(w);
  }
  W.mhWatch.push(w);
  return w;
}
function watchFace(w) {
  const dx = MA.mid[0] - w.seat[0], dy = MA.mid[1] - w.seat[1];
  if (Math.abs(dx) > Math.abs(dy)) { w.fdx = Math.sign(dx); w.fdy = 0; } else { w.fdx = 0; w.fdy = Math.sign(dy) || 1; }
}
function muhanWatchTick(W, dt) {
  const G = A.G();
  for (let i = W.mhWatch.length - 1; i >= 0; i--) {
    const w = W.mhWatch[i];
    w.poseT = Math.max(0, w.poseT - dt);
    if (w.hopAt && !w.hopGo && G.t >= w.hopAt) { w.hopGo = 1; w.pose = 'cast'; w.poseT = CROWD_HOP * w.hopN; if (w.emoKey) { emo(w, w.emoKey); w.emoKey = null; } }
    if (!w.path.length) { if (w.moving) { w.moving = false; if (w.out) { W.mhWatch.splice(i, 1); continue; } watchFace(w); } continue; }
    const [gx, gy] = tilePx(w.path[0]), dx = gx - w.x, dy = gy - w.y, d = hypot(dx, dy), step = 72 * dt;
    w.moving = true;
    w.walkT += dt * 1000;
    if (Math.abs(dx) > Math.abs(dy)) { w.fdx = Math.sign(dx); w.fdy = 0; } else { w.fdx = 0; w.fdy = Math.sign(dy); }
    if (d <= step) { w.x = gx; w.y = gy; w.path.shift(); } else { w.x += dx / d * step; w.y += dy / d * step; }
  }
  // One in or one out now and then (more of the room's places taken than MUHAN.watch[1]: one goes).
  if (G.t >= W.mhWatchT && !W.duel) { // (대회: 관중은 끝까지 자리를 지킴)
    W.mhWatchT = G.t + rnd(MUHAN.watchT[0], MUHAN.watchT[1]);
    const seated = W.mhWatch.filter(w => !w.path.length && !w.out), n = W.mhWatch.filter(w => !w.out).length;
    const go = n >= MUHAN.watch[1] || (n > MUHAN.watch[0] && Math.random() < 0.5);
    if (go && seated.length) {
      const w = pick(seated);
      w.out = true;
      if (W.mhSeatTaken) W.mhSeatTaken.delete(w.seat);
      w.path = [[MA.out[0], w.seat[1]], [MA.out[0], MA.out[1]]];
      W.mhStat.watchOut++;
    } else if (!go) muhanWatcher(W, true); // (a look of the room's own fighters: made already, no warming asked)
  }
  crowdReact(W, G);
  // A word now and then: of what just happened in the room (an 암습, a 독, a fall), or of nothing much.
  if (G.t >= W.mhCheerT) {
    W.mhCheerT = G.t + (W.duel ? rnd(0.7, 1.6) : rnd(1.6, 3.4)); // (대회: 관중이 들끓음)
    const seated = W.mhWatch.filter(w => !w.ref && !w.path.length && !w.out && !(w.bubble && G.t - w.bubble.t < 2.4));
    const ev = W.mhEvt && G.t - W.mhEvt.t < 4 ? W.mhEvt : null, e = ev ? ev.k : 'idle';
    // (대회의 큰 순간 — 종, 물약, 각성, 위기, 역전, 끝 — 엔 관중석 여기저기가 한꺼번에 들썩임; 평소엔 하나씩)
    const n = W.duel && e !== 'idle' ? Math.min(seated.length, 3 + Math.floor(Math.random() * 2)) : seated.length ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const w = seated.splice(Math.floor(Math.random() * seated.length), 1)[0];
      let text = muhanCheer(W, ev, e);
      for (let k = 0; k < 4 && n > 1 && W.mhWatch.some(o => o !== w && o.bubble && G.t - o.bubble.t < 2.5 && o.bubble.text === text); k++) text = muhanCheer(W, ev, e); // (한꺼번에 같은 말 둘은 없게)
      w.bubble = { text, t: G.t };
      if (n > 1 || Math.random() < 0.4) { w.pose = 'cast'; w.poseT = 0.3; }
    }
    if (n && e !== 'idle') W.mhEvt = null;
  }
}
/** A watcher's word: of what just happened (named: the 접전's two, a ranker come in, a streak), a bet now and then, or nothing much. */
function muhanCheer(W, ev, e) {
  if (W.duel && (A.mhsDuel.own(e) || ((e === 'idle' || e === 'ko' || e === 'hero') && Math.random() < 0.7))) return A.mhsDuel.cheer(W, e, ev);
  if (e === 'duel') return pick([`${ev.a} 대 ${ev.b}, 접전이다!`, '둘 다 피 없다!', `${ev.b} 버텨라!`, `${ev.a} 이겨라!`]);
  if (e === 'ranker') return pick([`${ev.r}위 ${ev.a} 왔다!`, `${ev.a}다, 다들 조심해`, `오 ${ev.a} 싸우는 거 본다`]);
  if (e === 'streak') return pick([`${ev.a} ${ev.n}연승!`, `${ev.a} 오늘 무섭다`, `누가 ${ev.a} 좀 막아`]);
  if (e === 'idle' && Math.random() < 0.18) {
    const fs = W.bodies.filter(b => b.mhId && !b.dead);
    if (fs.length >= 2) { const a = pick(fs), b = pick(fs.filter(x => x !== a)); muhanScene(W, 'bet'); return pick([`${a.name}한테 만 전 건다`, `나는 ${b.name}에 걸게`, `${a.name} 승리에 한 표`]); }
  }
  return pick(MUHAN_CHEER[e] || MUHAN_CHEER.idle);
}
// 관중의 반응 (2026-12-13, 사용자 "관중들이 반응을 해야 또 재미가 있겠지?"): 큰 순간마다 무대 가까운 줄부터 차례로 일어나
// 들썩이고(CROWD_HOP초에 한 번, 크게는 두 번), 몇은 원작 감정표현을 띄우며, 대회 내내 싸우는 쪽으로 고개를 돌린다.
const CROWD_HOP = 0.42;
const CROWD_REACT = {
  ko: [0.9, 2, ['godgame', 'gains', 'bros', 'hehe']], dec: [0.85, 2, ['godgame', 'what', 'really', 'surprise']],
  down: [0.75, 2, ['gone', 'what', 'annoyed', 'surprise']], swing: [0.6, 1, ['surprise', 'popcorn', 'really']],
  bell: [0.6, 1, ['ready', 'popcorn', 'bros']], burst: [0.55, 1, ['surprise', 'really', 'look']], bind: [0.5, 1, ['surprise', 'look', 'really']],
  awake: [0.45, 1, ['popcorn', 'look', 'ready']], time: [0.5, 1, ['look', 'popcorn']], low: [0.4, 1, ['surprise', 'look']],
  pot: [0.25, 1, ['popcorn', 'look']], guard: [0.2, 1, ['look']],
  duel: [0.3, 1, ['popcorn', 'look']], ranker: [0.25, 1, ['look', 'surprise']], streak: [0.35, 1, ['gains', 'surprise']], ambush: [0.3, 1, ['surprise']],
};
function crowdReact(W, G) {
  const ev = W.mhEvt;
  if (ev && ev.t !== W.crowdEvT && CROWD_REACT[ev.k]) {
    W.crowdEvT = ev.t;
    const [share, hops, emos] = CROWD_REACT[ev.k], big = hops > 1;
    const [mx, my] = MA.mid;
    for (const w of W.mhWatch) {
      if (w.ref || w.out || w.path.length || Math.random() >= share) continue;
      const tx = w.seat ? w.seat[0] : mx, ty = w.seat ? w.seat[1] : my;
      w.hopAt = G.t + hypot(tx - mx, ty - my) * 0.05 + rnd(0, 0.18); // (무대에서 먼 줄일수록 늦게: 물결)
      w.hopGo = 0; w.hopN = big && Math.random() < 0.7 ? 2 : 1;
      w.emoKey = Math.random() < (big ? 0.14 : 0.07) ? pick(emos) : null;
    }
  }
  // (대회: 싸우는 둘의 가운데로 고개를 돌림, 0.4초에 한 번)
  if (W.duel && G.t >= (W.crowdFaceT || 0)) {
    W.crowdFaceT = G.t + 0.4;
    const f = W.bodies[0], h = W.hero;
    if (f && !f.dead) {
      const cx = (f.x + h.x) / 2, cy = (f.y + h.y) / 2;
      for (const w of W.mhWatch) {
        if (w.moving || w.out) continue;
        const dx = cx - w.x, dy = cy - w.y;
        if (Math.abs(dx) > Math.abs(dy) * 1.2) { w.fdx = Math.sign(dx); w.fdy = 0; } else { w.fdx = 0; w.fdy = Math.sign(dy) || 1; }
      }
    }
  }
}
function drawMhWatch(G, W, w) {
  const pose = w.poseT > 0 ? w.pose : w.moving ? 'walk' : 'idle';
  const age = w.hopGo ? G.t - w.hopAt : -1, up = age >= 0 && age < CROWD_HOP * w.hopN ? Math.round(Math.sin(Math.PI * (age % CROWD_HOP) / CROWD_HOP) * 7) : 0;
  drawFighter(w, w.x, w.y - up, pose, 1) || A.drawYhero2(w.cls, w.gear, w, w.x, w.y - up, pose, 1);
  if (w.bubble && G.t - w.bubble.t < 2.4) A.drawBubble(w.bubble.text, w.x, w.y - 64, G.t - w.bubble.t);
  else if (w.emo) drawEmo(w, w.y - 60 - up);
}

/** Each side's foes this frame: every other fighter standing, the hero only while it fights. */
function muhanLists(W) { foeLists(W); }

function updateMuhan(dt) {
  const G = A.G(), W = G.war, p = G.player, h = W.hero;
  W.t += dt;
  h.tx = p.tx; h.ty = p.ty; h.x = p.x; h.y = p.y; h.hp = p.hp; h.maxHp = p.maxHp; h.dead = G.dead;
  aliveLists(W, W.teamIds.length);
  for (const b of W.bodies) if (!b.dead) W.alive[b.team].push(b);
  if (!h.dead && W.joined) W.alive[0].push(h);
  muhanLists(W);
  gridLive = gridBuild(W);
  for (const l of W.alive) for (const b of l) b.engaged = 0;
  for (const l of W.alive) for (const b of l) if (b.target && b.target.engaged !== undefined && !b.target.dead) b.target.engaged++;
  const nb = W.bodies.length;
  for (let i = 0; i < nb; i++) {
    const b = W.bodies[i];
    if (b.dead) continue;
    // (watching, the hero is no one's target)
    if (!W.joined && b.target === h) b.target = null;
    b.aliveT = (b.aliveT || 0) + dt;
    tickBody(W, b, dt);
  }
  // The 상태 of the 독술 ticking (on the fighters, on the hero while it fights).
  for (const b of W.bodies) if (b.mhDot && (b.dead || muhanDotTick(W, b, b.mhDot))) b.mhDot = null;
  if (W.heroDot && (!W.joined || G.dead || muhanDotTick(W, h, W.heroDot))) W.heroDot = null;
  // The downed carried off; a new challenger in its place a few seconds later (and in the place of one who walked out).
  for (const b of W.bodies.slice()) {
    if (b.mhLeave && !b.dead && b.ty <= MA.out[1] + 1 && Math.abs(b.tx - MA.out[0]) <= 1) { muhanGone(W, b); continue; }
    if (!b.dead || W.duel) continue;
    if (!b.mhNext) b.mhNext = G.t + rnd(MUHAN.newT[0], MUHAN.newT[1]);
    if (G.t < b.mhNext) continue;
    const i = W.bodies.indexOf(b);
    if (i >= 0) W.bodies.splice(i, 1);
    W.mhPend.push({ team: b.team, sq: b.squad, at: G.t });
  }
  for (let k = W.mhPend.length - 1; k >= 0; k--) {
    const q = W.mhPend[k];
    if (G.t < q.at) continue;
    W.mhPend.splice(k, 1);
    // (one in three by the north door, walking in; the rest at the room's edge, away from the hero)
    const door = Math.random() < 0.35 && Math.abs(p.tx - MA.enter[0]) + Math.abs(p.ty - MA.enter[1]) > 3;
    const at = door ? MA.enter : pick(MA.inAt.filter(s => Math.abs(s[0] - p.tx) + Math.abs(s[1] - p.ty) > 3)) || MA.inAt[0];
    const f = muhanFighter(W, q.team, q.sq, at);
    W.mhStat.came++;
    W.feed.push({ t: G.t, a: '', at: -1, b: `새 도전자 ${f.name}`, bt: f.team, enter: true });
    if (onScreen(f) && A.M().fx.k_revive) A.addFx('k_revive', f.x, f.y + 2, { anchor: 'bottom', scale: 0.7 });
    warmLooks(W);
    warmKitFx(W);
  }
  // Now and then one has had enough: a fighter long in the room, whole and out of the fight, walks out by the door.
  if (G.t >= W.mhLeaveAt && !W.duel) {
    const b = pick(W.bodies.filter(o => !o.dead && !o.mhLeave && o.hp > o.maxHp * 0.4 && G.t - (o.lastHitT || -99) > 2.5 && (o.aliveT || 0) > 8));
    // (none out of the fight just now: looked for again shortly)
    W.mhLeaveAt = G.t + (b ? rnd(MUHAN.leaveT[0], MUHAN.leaveT[1]) : 3);
    if (b) { b.mhLeave = true; b.target = null; b.hidden = 0; shout(W, b, pick(['오늘은 여기까지', '다음에 또 보자', '잠깐 쉬고 올게', '물약 사러 간다'])); }
  }
  muhanWatchTick(W, dt);
  if (W.duel && A.mhsDuel.tick(W, G, muhanJoin)) return muhanOut(W, 'duel');
  if (G.t >= W.mhSceneT) { W.mhSceneT = G.t + 1; muhanRoomScenes(W); }
  if (!G.dead) h.aliveT = (h.aliveT || 0) + dt;
  // Back to the lobby: downed (after a breath), or out by the north door.
  if (G.dead && W.backT && G.t >= W.backT) { W.backT = 0; return muhanOut(W, 'down'); }
  // (사용자 2026-12-07 "돌격기능으로 인해서 … 로비로 나가지는 현상"): a carry (돌진, 순보, 도약) that ends on the door does not take
  // the hero out; it walks off the door's tiles and back on to leave.
  const onDoor = p.ty <= MA.out[1] + 1 && Math.abs(p.tx - MA.out[0]) <= 1;
  if (!onDoor) W.doorByLeap = false;
  else if (G.t - (G.leapAt || -9) < 0.5) W.doorByLeap = true;
  if (!G.dead && W.t > 1 && !W.doorByLeap && !MA.noDoor && p.ty <= MA.out[1] && Math.abs(p.tx - MA.out[0]) <= 1) {
    if (W.joined && G.t - (h.lastHitT || -99) < MUHAN.calm) {
      if (G.t - (W.outSaid || -9) > 2) { W.outSaid = G.t; A.say('싸우는 중에는 나갈 수 없습니다. 잠시 싸움에서 빠진 뒤에 나가세요.', 'warn'); }
    } else return muhanOut(W, 'door');
  }
  ghostsFeed(W, G.t);
  // (eight fighters and the watchers: the numbers and pictures held a little lower than six fighters had them, 30 and 45,
  // so a burst of the hero's spells on a crowd costs a phone's frame no more than before)
  const nT = roomFx(22), nF = roomFx(36); // (화질 3차: roomFx())
  if (G.texts.length > nT) G.texts.splice(0, G.texts.length - nT);
  if (G.fxs.length > nF) G.fxs.splice(0, G.fxs.length - nF);
}

/** The room's stories, once a second: a close duel cheered, a pair teaming up for a while and one then turning on the other. */
function muhanRoomScenes(W) {
  const G = A.G(), fs = W.bodies.filter(b => !b.dead && b.mhId && !b.mhLeave);
  // 접전: two on each other, both low
  for (const a of fs) {
    const b = a.target;
    if (b && b.target === a && !b.dead && b.mhId && a.id < b.id && hpk(a) < 0.4 && hpk(b) < 0.4 && d2(a, b) < 3 && W.mhDuel !== a.id + ':' + b.id) {
      W.mhDuel = a.id + ':' + b.id;
      W.mhEvt = { k: 'duel', t: G.t, a: a.name, b: b.name };
      W.mhCheerT = Math.min(W.mhCheerT, G.t + 0.3);
      muhanScene(W, 'duel');
      break;
    }
  }
  // 손잡았다가 배신: a truce of MUHAN.allySec s against a third, then one turns on the other
  for (const a of fs) if (a.mhAlly && G.t >= a.mhAllyT) {
    const b = a.mhAlly;
    a.mhAlly = null;
    if (b) b.mhAlly = null;
    if (a.mhBetray && b && alive(b)) {
      a.target = b; a.retargetT = G.t + 4;
      shout(W, a, '미안, 이제 너다');
      b.bubble = { text: '배신이냐!', t: G.t + 0.5 };
      W.mhEvt = { k: 'betray', t: G.t };
      muhanScene(W, 'betray');
    }
  }
  if (G.t >= W.mhAllyAt) {
    W.mhAllyAt = G.t + rnd(MUHAN.allyT[0], MUHAN.allyT[1]);
    const free = fs.filter(b => !b.mhAlly && !b.mhRival && !b.mhFoe && b.target !== W.hero && b.hp > b.maxHp * 0.5);
    const a = pick(free), b = a && free.filter(o => o !== a && d2(o, a) < 7).sort((x, y) => d2(x, a) - d2(y, a))[0];
    const third = b && fs.filter(o => o !== a && o !== b).sort((x, y) => d2(x, a) - d2(y, a))[0];
    if (third) {
      a.mhAlly = b; b.mhAlly = a;
      a.mhAllyT = b.mhAllyT = G.t + MUHAN.allySec;
      a.mhBetray = true;
      a.target = b.target = third; a.retargetT = b.retargetT = G.t + 4;
      a.bubble = { text: `${b.name}, 같이 ${third.name} 잡자`, t: G.t };
      b.bubble = { text: '좋아!', t: G.t + 1.2 };
      muhanScene(W, 'ally');
    }
  }
}
/** 전투 참여 (on) or 관전으로 (off). False when refused (just struck). */
function muhanJoin(on) {
  const G = A.G(), W = G && G.war;
  if (!W || !W.muhan || G.dead || W.joined === !!on) return false;
  if (!on && W.duel) { A.say('토너먼트 경기 중에는 관전으로 물러날 수 없습니다. 나가면 기권입니다.', 'warn'); return false; }
  if (!on && G.t - (W.hero.lastHitT || -99) < MUHAN.calm) {
    A.say(`방금 맞았습니다. ${MUHAN.calm}초 동안 맞지 않아야 관전으로 물러날 수 있습니다.`, 'warn');
    return false;
  }
  W.joined = !!on;
  const p = G.player;
  if (on) {
    // (관전 회복 막기 2026-12-06: 관전으로 and back filled the life, the mana and the waits at once. Now only the first time in
    // this room, or after MUHAN.rest s of watching; else the hero comes back as it went, and is told so.)
    const rested = W.mhOutT === undefined || G.t - W.mhOutT >= MUHAN.rest;
    if (rested) {
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      for (const s of G.skills) s.timer = Math.min(s.timer, 0.5);
    }
    G.buffs.guard = G.t + 1.5;
    W.run.streak = 0;
    W.hero.hitBy.clear();
    // a newcomer is called out: the nearest turns on it
    const near = W.bodies.filter(b => !b.dead).sort((a, b) => d2(a, W.hero) - d2(b, W.hero))[0];
    if (near) { near.target = W.hero; near.retargetT = G.t + 3; }
    if (W.mhOutT === undefined) A.say('전투에 참여했습니다. 기술 키를 길게 누르면 자동 사용을 켜고 끕니다. 상대를 누르면 표적으로 정합니다. 쓰러지면 무한장 로비에서 다시 일어납니다.', 'sys');
    else if (rested) A.say(`충분히 쉬었습니다. 체력과 마력이 모두 차서 다시 참여합니다.`, 'sys');
    else A.say(`관전 중에는 체력이 다시 차지 않습니다. 지금 체력 그대로 참여합니다. (${MUHAN.rest}초 넘게 쉬면 모두 찹니다)`, 'warn');
    A.banner('전투 참여');
    A.audio().play('levelup');
  } else {
    W.mhOutT = G.t;
    for (const b of W.bodies) if (b.target === W.hero) b.target = null;
    A.say(`관전으로 돌아왔습니다. 다치지 않습니다. ${MUHAN.rest}초 넘게 쉬어야 체력이 모두 찹니다.`, 'sys');
  }
  return true;
}

function muhanDown(W) {
  const G = A.G(), p = G.player;
  G.dead = true;
  p.hp = 0;
  W.hero.stats.deaths++;
  const by = W.hero.lastHitBy;
  if (by && by.stats) { credit(by, 'kills', 1); W.teams[by.team].kills++; }
  // (명예 순위: the one who downed the hero says so; it will come back for the hero next time, game.js muhanDied)
  if (by && by.mhId && !by.dead) { by.bubble = { text: pick(['그 정도로는 안 된다', '명예 잘 받아 간다', '다음에 또 와라', '복수하고 싶으면 와라']), t: G.t }; shout(W, by, '한 명 더'); by.mhRun = (by.mhRun || 0) + 1; by.mhRival = false; muhanScene(W, 'taunt'); }
  W.hero.hitBy.clear();
  W.feed.push({ t: G.t, a: by ? by.name : '?', at: by ? by.team : 1, b: W.hero.name, bt: 0 });
  W.ghosts.push({ b: W.hero, tx: p.tx, ty: p.ty, x: p.x, y: p.y, t: G.t, until: G.t + MUHAN.back + 1 });
  W.backT = G.t + MUHAN.back;
  W.joined = false;
  for (const b of W.bodies) if (b.target === W.hero) b.target = null;
  { const k = by && by.mhStyle ? by.mhStyle : '?'; (W.mhStat.heroDownBy = W.mhStat.heroDownBy || {})[k] = (W.mhStat.heroDownBy[k] || 0) + 1; }
  if (A.muhanDown) A.muhanDown(W.run, by);
  if (W.duel) A.mhsDuel.down(W, G); // (대회 1:1: 심판의 판정, 관중의 탄식, 「패배」)
  else { A.say('사망했습니다. 무한장 로비에서 다시 일어납니다.', 'warn'); A.banner('사망'); }
  A.audio().play('lose');
  return true;
}

/** A fighter downed: the hero's KO counted (game.js muhanKo: 처치, 연승, 명예). */
function muhanFall(W, f, by) {
  const G = A.G();
  const heroIn = W.joined && (by === W.hero || f.lastHitBy === W.hero);
  f.mhNext = 0;
  W.mhEvt = { k: heroIn ? 'hero' : 'ko', t: G.t };
  const kb = by && by.mhStyle ? by.mhStyle : heroIn ? 'hero' : '?';
  W.mhStat.koBy[kb] = (W.mhStat.koBy[kb] || 0) + 1;
  if (heroIn) W.mhStat.heroKoBy[f.mhStyle] = (W.mhStat.heroKoBy[f.mhStyle] || 0) + 1;
  // (명예 순위: the downed one's 복수자 self comes for its downer next time; two of the roster: the board between them)
  if (f.mhId) W.mhGrudge[f.mhId] = heroIn ? 'hero' : by && by.mhId ? by.mhId : 0;
  if (by && by.mhStyle === 'vulture' && (f.mhHitBy || [...f.hitBy.keys()]).some(o => o !== by)) { muhanAct(W, by, 'steal'); W.mhEvt = { k: 'steal', t: G.t }; }
  if (!heroIn && by && by.mhId) {
    by.mhRun = (by.mhRun || 0) + 1;
    if (f.mhId && A.muhanAiKo) A.muhanAiKo(by.mhId, f.mhId);
    if (by.mhRun >= 3 && (by.mhRun === 3 || by.mhRun % 5 === 0)) {
      W.feed.push({ t: G.t, a: '', at: -1, b: `${by.name} ${by.mhRun}연승!`, bt: by.team, enter: true });
      W.mhEvt = { k: 'streak', t: G.t, a: by.name, n: by.mhRun };
      if (by.mhRun >= 5) A.say(`[무한장] ${by.name} ${by.mhRun}연승 중!`, 'party');
      muhanScene(W, 'streak');
    }
  }
  if (!heroIn) return;
  if (W.duel && W.duel.kind === 'spar') return; // (마을의 1:1 결투: 명예·연승·열쇠 없이)
  if (f.mhId) { f.bubble = { text: pick(['다음엔 안 짐', '아 방심했네', '기억해 둠', '운 좋았네']), t: G.t }; if (f.mhRival) muhanScene(W, 'revenge'); }
  W.run.ko++;
  W.run.streak++;
  if (W.run.streak === 3 || W.run.streak === 5 || W.run.streak === 8) {
    const s = W.run.streak;
    A.herald(`${s}연승`, s >= 8 ? '무적' : s >= 5 ? '학살' : '', s >= 5 ? 'red' : 'gold', { pri: 4, snd: 'kill', shake: 0.1 });
    A.say(`[무한장] ${s}연승${s >= 5 ? ', 모두가 나를 노립니다' : ''}`, 'warn');
  }
  const got = A.muhanKo ? A.muhanKo(f, W.run, W.heroCp) : 0;
  W.run.honor += got;
  // (무한장 열쇠: game.js muhanKo가 이 처치의 몫을 run.keyGot에)
  const key = W.run.keyGot || 0;
  W.run.keyGot = 0;
  if (got > 0 || key) A.floatText(f.x, f.y - 70, `명예 +${got}${key ? `  열쇠 +${key}` : ''}`, '#ffd860');
  if (A.audio && G.t - (W.koSnd || -9) > 0.4) { W.koSnd = G.t; A.audio().play('win'); }
}

/** Out of the room, back to the lobby (game.js muhanBack): by the door, or downed. */
function muhanOut(W, how) {
  const G = A.G();
  W.over = true;
  document.body.classList.remove('finalmin');
  // 무훈 증표 (league.js MARKS): a knockout's worth, so much a run
  if (W.run && W.run.ko && !W.run.marked) { W.run.marked = true; const pr = A.progress(); W.run.marks = Math.min(MARKS.muhanMax, W.run.ko * MARKS.muhanKo); pr.marks = (pr.marks || 0) + W.run.marks; A.say(`무훈 증표 +${W.run.marks} (대장간 무훈 상점)`, "sys"); }
  document.body.classList.remove('war', 'muhan');
  if (W.duel) { W.run.duel = W.duel.res || (how === 'down' ? 'lose' : 'forfeit'); if (W.duel.kind === 'spar') W.run.spar = true; }
  const cls = G.cls, town = W.town, run = W.run;
  // (after this frame: game.js's update still runs on the run's G to its end)
  setTimeout(() => {
    if (A.G() !== G) return;
    A.setG(null);
    if (A.muhanBack) A.muhanBack(cls, town, how, run);
    else A.enterTown(cls, town);
  }, 0);
}

function muhanHud(G, W) {
  const ctx = A.ctx, cw = A.canvas.width;
  const u = Math.max(1, A.canvas.height / 400), d = cw / (A.boxOf(A.canvas).width || cw);
  ctx.save();
  ctx.textAlign = 'center';
  const n = W.bodies.filter(b => !b.dead).length, nw = W.mhWatch.filter(w => !w.out).length;
  const dot = W.heroDot ? (W.heroDot.kind === 'burn' ? '  화상!' : '  중독!') : '';
  const line = W.duel ? A.mhsDuel.hud(W, G) : W.joined ? `전투 중  처치 ${W.run.ko}  명예 +${W.run.honor}  열쇠 +${W.run.keys || 0}${dot}` : G.dead ? '사망했습니다' : `관전 중  싸우는 수행자 ${n}명  구경꾼 ${nw}명`;
  ctx.font = `bold ${Math.round(11 * u)}px G11`;
  const w = ctx.measureText(line).width + 16 * u, x = cw / 2, y = 6 * u;
  ctx.fillStyle = 'rgba(30,16,8,0.82)';
  ctx.fillRect(x - w / 2, y, w, 17 * u);
  ctx.strokeStyle = W.joined ? '#e8402a' : '#a0602a';
  ctx.lineWidth = Math.max(1, d);
  ctx.strokeRect(x - w / 2, y, w, 17 * u);
  hudText(line, x, y + 12.5 * u, W.joined ? '#ffd27a' : '#e8d8b0');
  // The fall feed, top right, a few lines.
  ctx.font = `${Math.round(9 * u)}px G9`;
  ctx.textAlign = 'right';
  let fy = 34 * u;
  for (const f of W.feed.slice(-4)) {
    const t = f.enter ? f.b : `${f.a} ▶ ${f.b}`;
    hudText(t, cw - 8 * u - 120 * d, fy, f.enter ? '#9fe0ff' : f.at === 0 || f.bt === 0 ? '#ffd860' : '#f0e0c0');
    fy += 12 * u;
  }
  ctx.restore();
}
