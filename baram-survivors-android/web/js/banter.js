// 판 채팅 (2026-12-09, 사용자 "레이드나 쟁 무한장 모두 ai들의 채팅 시나리오도 넣어줘. 실제 게임처럼 서로 도발하기도 하고 팀 응원도 하고
// 약자를 얕보는 행위나 강자를 우러러보는 행위처럼 진짜 플레이어 같은 채팅"). The fighters talk as players do in a real field: the
// guilds taunt each other (the one ahead mocks, the one behind bites back), a guild cheers itself, a weak one is looked down on
// (by its 전투력 against the one who felled it or the field), a strong one is looked up to (an ace's streak, the hero's 전투력),
// a fall is answered. Our guild's words in the chat as before (party), another guild's in its own colour with its tag (shout).
// Every mode: 대항전·「쟁」(guilds), 레이드 (one raid: banter among the raiders), 무한장 (each for itself, the hall watching).
// Cheap: an event at a kill or a fall, and a look every BANTER.every s; at most one line every BANTER.gap s in the chat (it keeps four),
// a bubble over the speaker's head when it is on screen.
//
// war.js calls: banterInit(A, helpers) once; banterTick(W, dt) every frame; banterKill(W, f, by) at a fall; banterHeroDown(W, by).

import { pick, rand as rnd } from './util.js';
import { heroCall as heroCallP } from './people.js';
import { persLine } from './lines.js'; // (인간군상: 성격마다의 도발, 응원, 눕고 나서 한마디)
// banter's moments as the archetypes' kinds (lines_pers.js): the speaker's own row about half the time
const PERS_OF = { tauntLead: 'taunt', tauntAny: 'taunt', killTaunt: 'taunt', killWeak: 'taunt', killStrong: 'taunt', heroKilled: 'taunt', heroKilledWeak: 'taunt',
  mhKill: 'taunt', shutdown: 'taunt', nemesisDown: 'taunt', nemesisWin: 'taunt', sideKillJung: 'taunt', sideKillSa: 'taunt',
  tauntBehind: 'cheer', cheer: 'cheer', cheerBehind: 'cheer', raidCheer: 'cheer', fallBack: 'down', fallWeak: 'down', raidDown: 'down',
  heroStrong: 'seeStrong', raidHeroTop: 'seeStrong', heroWeak: 'seeWeak', revengeHit: 'revenge', shutBack: 'revenge', duelAsk: 'duel', duelNo: 'duelNo', awe: 'mvp', aweAlly: 'mvp', mhWatch: 'mvp', raidTop: 'mvp' };

let A = null, H = null;
export function banterInit(api, helpers) { A = api; H = helpers; }

export const BANTER = { every: [9, 15], quiet: 6, gap: 3.2, bubble: 2.5, killP: 0.35, heroP: 0.6, weakK: 0.65, strongK: 1.35 };

// {name}: the one spoken of, {guild}: its guild, {me}: the speaker's guild, {cp}: the one spoken of's 전투력 (만)
const L = {
  // ---- 문파끼리
  tauntLead: `
{guild} 오늘 왜 이래 ㅋㅋ
{guild} 연습하러 왔나
점수 차 보이냐 {guild}
{guild} 그냥 기권해라
ㅋㅋ {guild} 잡기 쉽네
{guild} 문파원 모집 좀 해라
여기가 {guild} 무덤이다
오늘 {guild} 털린다
{guild} 한 명씩 와라 ㅋ
{me} 앞에서 까불지 마라
`,
  tauntBehind: `
아직 안 끝났다
{guild} 웃는 것도 지금뿐
막판에 뒤집는다
{guild} 기다려라
점수 좀 땄다고 신났네
{guild} 방심하지 마라
역전 간다 다들 버텨
`,
  tauntAny: `
{guild} 덤벼라
{guild} 다 나와
{guild} 오늘 누울 준비 됐냐
누가 {guild} 좀 막아봐 ㅋㅋ
{guild} 소리만 크네
{guild} 어디 숨었냐
`,
  cheer: `
{me} 화이팅!!
{me} 가자!!
우리 {me} 최고
다들 잘하고 있어요
이 기세로 밀어요
한 번만 더 힘내요
{me} 오늘 분위기 좋다
집중 집중!
버티면 이긴다
`,
  cheerBehind: `
아직 할 만해요
포기하지 마요
뭉쳐서 다시 가요
하나씩 잡아요 하나씩
힘내요 다들 ㅠ
`,
  // ---- 쓰러뜨렸을 때
  killTaunt: `
ㅋㅋ 누워있어
잘 가라
그게 다냐
한 방이네
다음
누워서 구경해
{name} 컷
쉽네
`,
  killWeak: `
전투력 {cp} 실화? 여길 왜 와 ㅋㅋ
{name} 장비부터 맞추고 와라
{name} 이건 좀 아니다
{name} 사냥터나 가라 ㅋ
{name} 템 실화냐
{name} 한 대 컷 ㅋㅋ
뉴비 잡아서 미안 ㅋ
{name} 키우고 다시 와
`,
  killStrong: `
{name} 잡았다!!
와 {name} 잡았네
{name} 별거 없네 ㅋ
랭커도 누우면 똑같지
{name} 잡은 거 봤냐
`,
  // ---- 쓰러졌을 때 (쓰러진 쪽, 그 문파)
  fallBack: `
다음엔 안 봐준다
ㅂㄷㅂㄷ
렉 걸렸음
뒤치기 실화냐
다구리 실화냐 ㅋㅋ
기억해 둔다 {name}
아 방심했다
한 판 더 붙자 {name}
`,
  fallWeak: `
아 너무 세다 ㅠ
전투력 차이가 ㅠㅠ
저런 사람은 어떻게 이겨요
한 방에 녹았네
`,
  // ---- 강자를 우러러봄
  awe: `
와 {name} 전투력 {cp} 실화냐
{name} 장비 뭐 끼셨어요
{name}님 무섭다
{name} 혼자 다 잡네
저분이 {name}임?
{name} 미쳤다
{name}님 멋있어요
#{name} 피해 피해
#{name} 오면 도망가라
`,
  aweAlly: `
{name}님 따라갈게요
{name}님 든든하다
{name}님 버스 감사합니다
{name}님 믿고 갑니다
{name}님 계시니까 이긴다
역시 {name}님
`,
  // ---- 약자를 얕봄 (판 안에서, 쓰러뜨리지 않아도)
  sneer: `
{name} 전투력 {cp} ㅋㅋ
{name} 먼저 잡자 제일 약함
{name} 그냥 지나가도 됨
{guild}에 {name} 있네 ㅋ 쉽다
{name} 왜 데려왔냐 {guild}
`,
  sneerAlly: `
{name}님 좀 뒤에 있어요
{name}님 장비 좀 맞추세요 ㅠ
{name}님 또 누웠어요?
{name}님 물약은 있어요?
`,
  // ---- 영웅 (플레이어)
  heroStrong: `
#{name} 왔다 조심해
{name} 전투력 {cp} 넘는대
#{name} 랭커임
#{name} 혼자 오면 피해
#{name} 잡으면 술 산다
#다 같이 {name} 묶어
`,
  heroWeak: `
{name} 전투력 {cp} ㅋㅋ
#{name} 먼저 따자
{name} 쉬운 상대네
{name} 혼자 다니네 ㅋ
`,
  heroKilled: `
{name} 잡았다 ㅋㅋ
{name} 별거 없네
{name} 누웠다!!
{name} 랭커 맞냐 ㅋ
`,
  heroKilledWeak: `
{name} 키우고 와라 ㅋ
{name} 한 방
{name} 다음
`,
  // ---- 레이드
  raidCheer: `
딜 넣어요 딜!
보스 피 쭉쭉 빠진다
이번 트라이 간다
다들 바닥 조심!
탱님 화이팅
힐러님 사랑해요
이거 잡으면 템 나온다
조금만 더!
`,
  raidTop: `
{name}님 딜 미쳤다
딜 1등 {name}님이네
{name}님 장비 구경 좀
{name}님 혼자 반피 깎음
{name}님 버스 감사요
`,
  raidLow: `
{name}님 딜 0이에요?
{name}님 자요?
{name}님 바닥 좀 피해요 ㅠ
{name}님 전투력 {cp}인데 여길?
누가 {name}님 데려왔어요 ㅋ
`,
  raidLowBack: `
저도 열심히 하고 있어요 ㅠ
장비 맞추는 중이에요
그만 좀 해요
`,
  raidHeroTop: `
{name}님 딜 압도적이다
{name}님 계시니까 편하네
{name}님 따라 다닐게요
`,
  raidDown: `
아 누웠다 ㅠ
부활 좀요
바닥 못 봤어요
`,
  raidMock: `
{name}님 또 바닥 밟았네
{name}님 패턴 좀 외워요
`,
  // ---- PK 손맛 (war.js pkFall, pkReact, 결투, 원수)
  struckAggro: `
어딜 때려
{name} 너 일루 와
나 때렸냐?
{name} 거기 서라
아프네 ㅋ 너 찍었다
{name} 맞짱 뜨자는 거지?
간지럽다 ㅋㅋ
`,
  struckRun: `
#피 없다 빠짐
#잠깐 빠질게요
#아 피 없어 ㅠ
#힐 좀요 빠집니다
`,
  potion: `
#물약 먹고 다시 감
#물약 빨고 온다
#휴 물약 있었네
`,
  streakSelf: `
오늘 손 풀렸다
누가 나 좀 막아봐
줄 서라 ㅋ
다음 누구냐
멈출 생각 없다
`,
  bountyCall: `
#{name} 척살령 떴다 잡아
#{name} 다 같이 물어
#{name} 저거 누가 좀 끊어
#{name} 혼자 다 잡는다 막아
`,
  shutdown: `
{name} 연속킬 끊었다 ㅋㅋ
척살 보상 잘 받아갑니다
{name} 거기까지
{name} 신났었지? ㅋ
`,
  shutBack: `
아 끊겼네
한 명만 더 잡으면 됐는데
누가 뒤에서 쳤냐
아깝다 ㅠ
`,
  revengeHit: `
아 복수당했네
{name} 기억력 좋네
그래 한 번씩 주고받자
`,
  nemesisHi: `
{name} 또 왔네 ㅋ 오늘도 내 밥
{name} 오늘도 눕혀 준다
{name} 지난번 기억나지?
{name} 너는 내가 맡는다
{name} 아직도 그 실력이냐 ㅋ
`,
  nemesisDown: `
운 좋았다 {name}
이번만이다
다음 판에 갚는다
{name} 좀 늘었네
`,
  nemesisWin: `
{name} 역시 내 밥 ㅋ
{name} 오늘도 누웠네
{name} 또 왔냐 ㅋㅋ
`,
  duelAsk: `
{name} 1:1 ㄱ?
{name} 맞짱 뜰래?
{name} 둘이서 붙자
{name} 손 풀렸으면 1:1 하자
{name} 피하지 마라 1:1이다
`,
  duelNo: `
쫄았냐 ㅋ
도망가네 ㅋㅋ
{name} 안 받네 ㅋ
`,
  duelWatch: `
1:1 떴다 구경 ㄱㄱ
다들 손 대지 마요 1:1임
{name}님 이겨라!!
오 1:1 ㅋㅋ 팝콘 각
`,
  duelWatchFoe: `
#{name} 1:1 중이다 끼지 마
#{name} 이겨라
#{name} 저거 잡아라
`,
  duelWon: `
1:1은 내가 이기지 ㅋ
{name} 다음에 다시 와라
{name} 연습 좀 하고 와
`,
  duelLost: `
인정합니다
와 세다
{name} 다음엔 이긴다
1:1은 졌다 ㅠ
`,
  finalMin: `
마지막 1분이다!
지금 잡으면 두 배다
끝까지 물어!
1분 남았다 다 들어가
`,
  // ---- 정파와 사파 (game.js __heroSide, war.js W.sides)
  sideJung: `
사파 잡배들 다 쓸어버려
{guild} 사파 놈들 오늘 정리한다
사파는 뒤치기밖에 모르지
{guild} 같은 사파 놈들한테 질 순 없다
사파 놈들 한 놈도 보내지 마
`,
  sideSa: `
위선자 정파 놈들 ㅋㅋ
정파는 말만 많지
{guild} 정의로운 척 오지네
정파 나리들 오늘 눕는 날이다
{guild} 정파 체면 오늘 다 구긴다
`,
  sideKillJung: `
사파 하나 정리
사파 주제에 까불더니
{name} 사파답게 누워 있어라
`,
  sideKillSa: `
정파 하나 눕혔다 ㅋ
정파도 별거 없네
{name} 정파 체면이 말이 아니네
`,
  // ---- 무한장
  mhKill: `
다음 도전자
무한장은 내 거다
ㅋㅋ 쉽네
줄 서라
누가 나 좀 잡아봐
`,
  mhWatch: `
와 {name} 연승 미쳤다
{name} 오늘 날았네
{name} 누가 좀 잡아라
{name} 몇 연승이냐
{name} 대단하다
`,
  mhWeak: `
{name} 전투력 {cp} 들고 들어왔네
{name} 바로 눕겠다
{name} 용감하다 ㅋ
`,
  mhStrong: `
{name} 들어왔다 다 피해
{name} 전투력 {cp} 실화
{name} 상대로는 안 붙을래
`,
};
const BANK = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.split('\n').map(s => s.trim()).filter(Boolean)]));
const man = cp => (cp >= 10000 ? `${Math.round(cp / 1000) / 10}만` : `${Math.round(cp)}`);
const fill = (s, c) => s.replace(/\{(\w+)\}/g, (_, k) => (c[k] !== undefined ? c[k] : ''));

/** The hero as the others call it (people.js heroCall). */
const heroCall = W => heroCallP(W, '저 사람');
function cpOf(W, b) { return b && b.hero ? W.heroCp || 0 : (b && b.cp) || 0; }
function nameOf(W, b) { return b && b.hero ? heroCall(W) : (b && b.name) || '?'; }
function guildName(W, t) { return W.muhan ? '' : (W.teams && W.teams[t] && W.teams[t].name) || ''; }
function speakers(W, team, not = null) {
  const out = [];
  for (const b of W.bodies) if (b.team === team && !b.hero && b.cls && !b.troop && !b.cmdr && !b.gate && b !== not && !b.dead) out.push(b);
  return out;
}
/** The field's middle 전투력: war.js's (its guilds' mean, else the field's middle it drew them about — H.fieldMid). */
const fieldMid = W => H.fieldMid(W);

/** One line from `who` (a fighter), in the chat and its bubble: true when said. */
function speak(W, who, key, ctx, force = false) {
  const G = A.G();
  if (!who || who.dead || W.over) return false;
  if (!force && G.t < (W.banT || 0)) return false;
  if (G.t - (who.banSaid || -99) < 8) return false;
  // (사람 명부 2026-12-10: the speaker's voice, and no line said again within 45 s — people.js)
  // (#: a word to its own guild — another guild's comes over its head only, below)
  let inner = false;
  const gen = () => { const own = PERS_OF[key] && persLine(PERS_OF[key], who, ctx); let r = own || pick(BANK[key]); inner = r[0] === '#'; if (inner) r = r.slice(1); r = fill(r, ctx || {}); return H.voiced ? H.voiced(who, r) : r; };
  const text = H.fresh && !W.muhan ? H.fresh(W, gen) : gen();
  if (!text) return false;
  W.banT = G.t + BANTER.gap * rnd(0.9, 1.4);
  who.banSaid = G.t;
  who.bubble = { text: H.bubble(text), t: G.t };
  const ours = !W.muhan && (who.team === 0 || W.raid);
  // Another guild's words to its own (its cheer, its ace looked up to, its weak one mocked) are its guild chat: over its head
  // only. They came as 외치기 — 「[흑월] 아기천풍이: 태양님 믿고 갑니다」 to our screen — as no player would shout them.
  if (!ours && !W.muhan && (inner || OWN_TALK.has(key))) return true;
  const tag = W.muhan ? '[무한장] ' : ours ? '' : `[${guildName(W, who.team)}] `;
  A.say(`${tag}${who.name}: ${text}`, ours ? 'party' : 'shout');
  W.lastLine = G.t;
  if (W.diag) W.diag.banter = (W.diag.banter || 0) + 1;
  if (ours && H.followUp) H.followUp(W, who, text);
  return true;
}
const OWN_TALK = new Set(['aweAlly', 'sneerAlly', 'cheer', 'cheerBehind', 'finalMin']);
/** war.js's PK moments (struck, streaks, the bounty, 원수, 결투): one line from `who` (force: past the field's gap). */
export function banterPk(W, who, key, ctx = {}, force = false) {
  if (!A || !who || !BANK[key]) return false;
  try { return speak(W, who, key, ctx, force); } catch (e) { return false; }
}
/** The same from one already fallen (its ghost speaks in the chat). */
export function banterPkAs(W, who, key, ctx = {}) {
  if (!A || !who || !BANK[key]) return false;
  try { return sayAs(W, who, key, ctx); } catch (e) { return false; }
}
const sideOf = (W, t) => (W.sides && W.sides[t]) || '';

// ---------------------------------------------------------------- events

/** A fighter (not the hero) falls: the killer may taunt (harder at a weak one, proudly at a strong one), the fallen bite back. */
export function banterKill(W, f, by) {
  if (!A || !by || by === f || W.over || f.troop || f.cmdr || f.gate) return;
  const G = A.G();
  if (W.raid) return; // (레이드: the raiders fall to the boss — raidTick's own words)
  const fc = cpOf(W, f), bc = cpOf(W, by), ratio = fc / Math.max(1, bc), mid = fieldMid(W);
  const ctx = { name: nameOf(W, f), cp: man(fc), guild: guildName(W, f.team), me: guildName(W, by.team) };
  if (W.muhan) {
    if (!by.hero && Math.random() < BANTER.killP) speak(W, by, 'mhKill', ctx);
    // a streak watched: one of the hall admires it
    const ks = (by.banKs = (by.banKs || []).filter(t => G.t - t < 40));
    ks.push(G.t);
    if (ks.length >= 3 && Math.random() < 0.6) { const w = pick(W.bodies.filter(b => b !== by && !b.hero && !b.dead && b.cls)); if (w) A.later(rnd(0.8, 1.6), () => speak(W, w, 'mhWatch', { name: nameOf(W, by) })); }
    return;
  }
  if (!by.hero && by.cls && Math.random() < BANTER.killP) {
    const bs = sideOf(W, by.team), fs = sideOf(W, f.team);
    let key = ratio < BANTER.weakK ? 'killWeak' : ratio > BANTER.strongK || fc > mid * BANTER.strongK ? 'killStrong' : 'killTaunt';
    if (bs && fs && bs !== fs && key === 'killTaunt' && Math.random() < 0.4) key = bs === 'jung' ? 'sideKillJung' : 'sideKillSa';
    if (speak(W, by, key, ctx)) {
      // the fallen (or a mate of its guild) answers a moment later
      if (Math.random() < 0.55) A.later(rnd(1, 2.2), () => {
        const back = !f.dead || Math.random() < 0.6 ? f : pick(speakers(W, f.team, f));
        const who = back && back.cls ? back : null;
        if (who) sayAs(W, who, ratio < BANTER.weakK ? 'fallWeak' : 'fallBack', { name: nameOf(W, by), guild: guildName(W, by.team) });
      });
      return;
    }
  }
  // an ace's streak: the field looks up to it (its own guild proud, the others afraid)
  const ks = (by.banKs = (by.banKs || []).filter(t => G.t - t < 30));
  ks.push(G.t);
  if (ks.length === 3 && !by.hero && cpOf(W, by) > mid * 1.1) {
    const any = W.bodies.filter(b => b !== by && b.cls && !b.hero && !b.dead && !b.troop && !b.cmdr);
    const w = pick(any);
    if (w) A.later(rnd(0.6, 1.4), () => sayAs(W, w, w.team === by.team ? 'aweAlly' : 'awe', { name: nameOf(W, by), cp: man(cpOf(W, by)) }));
  }
}
/** A line from a fallen one too (its ghost speaks in the chat): `speak` without the dead check. */
function sayAs(W, who, key, ctx) {
  const d = who.dead;
  who.dead = false;
  try { return speak(W, who, key, ctx, true); } finally { who.dead = d; }
}

/** The hero falls: its killer gloats (the more if the hero is weak), or the field is amazed it fell. */
export function banterHeroDown(W, by) {
  if (!A || W.over || !by || !by.cls || by.hero) return;
  const hc = W.heroCp || 0, ctx = { name: heroCall(W), cp: man(hc) };
  if (Math.random() > BANTER.heroP) return;
  A.later(rnd(0.5, 1.2), () => speak(W, by, W.muhan ? 'mhKill' : hc < cpOf(W, by) * BANTER.weakK ? 'heroKilledWeak' : 'heroKilled', ctx, true));
}

// ---------------------------------------------------------------- the field's own talk, every few seconds

export function banterTick(W, dt) {
  if (!A || W.over || W.countdown > 0) return;
  const G = A.G();
  if (W.banNext === undefined) { W.banNext = G.t + rnd(4, 8); return; }
  if (G.t < W.banNext) return;
  W.banNext = G.t + rnd(...BANTER.every);
  if (G.t < (W.banT || 0)) return;
  // (사람 명부: the field's small talk waits for a quiet moment in the chat)
  if (!W.muhan && G.t - (W.lastLine || -99) < BANTER.quiet) return;
  try {
    if (W.raid) raidTalk(W);
    else if (W.muhan) muhanTalk(W);
    else guildTalk(W);
  } catch (e) { /* (a line is never worth a frame) */ }
}

function guildTalk(W) {
  const teams = (W.teamIds || [0, 1]).filter(t => speakers(W, t).length);
  if (!teams.length) return;
  const score = W.score || [];
  const lead = teams.reduce((a, t) => ((score[t] || 0) > (score[a] || 0) ? t : a), teams[0]);
  const low = teams.reduce((a, t) => ((score[t] || 0) < (score[a] || 0) ? t : a), teams[0]);
  const gap = (score[lead] || 0) - (score[low] || 0);
  const mid = fieldMid(W), r = Math.random();
  const t = pick(teams), who = pick(speakers(W, t));
  if (!who) return;
  const me = guildName(W, t), foes = teams.filter(x => x !== t), foe = foes.length ? pick(foes) : null;
  // the hero on the field: the other guilds see it (by its 전투력 against the field)
  if (r < 0.22 && t !== 0 && !A.G().dead) {
    const hc = W.heroCp || 0;
    if (hc > mid * BANTER.strongK) return speak(W, who, 'heroStrong', { name: heroCall(W), cp: man(hc) });
    if (hc < mid * BANTER.weakK) return speak(W, who, 'heroWeak', { name: heroCall(W), cp: man(hc) });
  }
  // the strongest and the weakest of the field, spoken of
  if (r < 0.45) {
    const all = W.bodies.filter(b => b.cls && b.cp > 0 && !b.troop && !b.cmdr && !b.dead && b !== who && !b.hero);
    if (all.length) {
      const top = all.reduce((a, b) => (b.cp > a.cp ? b : a)), bot = all.reduce((a, b) => (b.cp < a.cp ? b : a));
      if (Math.random() < 0.55 && top.cp > mid * 1.15) return speak(W, who, top.team === t ? 'aweAlly' : 'awe', { name: top.name, cp: man(top.cp) });
      if (bot.cp < mid * BANTER.weakK) return speak(W, who, bot.team === t ? 'sneerAlly' : 'sneer', { name: bot.name, cp: man(bot.cp), guild: guildName(W, bot.team) });
    }
  }
  // 정파와 사파: a guild of the other side is spoken of as such now and then
  if (r < 0.75 && foe !== null && sideOf(W, t) && Math.random() < 0.3) {
    const other = foes.filter(x => sideOf(W, x) && sideOf(W, x) !== sideOf(W, t));
    if (other.length) return speak(W, who, sideOf(W, t) === 'jung' ? 'sideJung' : 'sideSa', { guild: guildName(W, pick(other)), me });
  }
  // guild against guild: the leader mocks, the one behind bites back, or a cheer of its own
  if (r < 0.75 && foe !== null) {
    if (gap > 0 && t === lead) return speak(W, who, 'tauntLead', { guild: guildName(W, low === t ? foe : low), me });
    if (gap > 0 && t === low) return speak(W, who, 'tauntBehind', { guild: guildName(W, lead), me });
    return speak(W, who, 'tauntAny', { guild: guildName(W, foe), me });
  }
  return speak(W, who, gap > 0 && t === low ? 'cheerBehind' : 'cheer', { me });
}

function raidTalk(W) {
  const all = speakers(W, 0);
  if (all.length < 2) return;
  const who = pick(all), r = Math.random(), G = A.G();
  const dmgOf = b => (b.stats && b.stats.dmg) || 0;
  const live = all.filter(b => b !== who);
  if (r < 0.2 && W.t > 20) {
    // the hero's damage against the raid's
    const hd = (W.hero.stats && W.hero.stats.dmg) || 0, best = Math.max(...all.map(dmgOf));
    if (hd > best * 1.2) return speak(W, who, 'raidHeroTop', { name: heroCall(W) });
  }
  if (r < 0.45 && W.t > 15) {
    const top = live.reduce((a, b) => (dmgOf(b) > dmgOf(a) ? b : a), live[0]);
    if (dmgOf(top) > 0) return speak(W, who, 'raidTop', { name: top.name });
  }
  if (r < 0.65 && W.t > 25) {
    const lowB = live.reduce((a, b) => (dmgOf(b) < dmgOf(a) ? b : a), live[0]);
    if (lowB && lowB.role !== 'healer' && lowB.role !== 'tank' && speak(W, who, lowB.cp < fieldMid(W) * BANTER.weakK ? 'raidLow' : 'raidMock', { name: lowB.name, cp: man(lowB.cp || 0) })) {
      if (Math.random() < 0.5) A.later(rnd(1.2, 2.4), () => sayAs(W, lowB, 'raidLowBack', {}));
      return;
    }
  }
  if (r < 0.75 && G.dead === false && W.heroCp > fieldMid(W) * BANTER.strongK) return speak(W, who, 'aweAlly', { name: heroCall(W) });
  return speak(W, who, 'raidCheer', {});
}

function muhanTalk(W) {
  const all = W.bodies.filter(b => b.cls && !b.hero && !b.dead);
  if (all.length < 2) return;
  const who = pick(all), mid = fieldMid(W);
  // the hero in the ring: the hall speaks of it
  if (W.joined && !A.G().dead && Math.random() < 0.4) {
    const hc = W.heroCp || 0;
    if (hc > mid * BANTER.strongK) return speak(W, who, 'mhStrong', { name: heroCall(W), cp: man(hc) });
    if (hc < mid * BANTER.weakK) return speak(W, who, 'mhWeak', { name: heroCall(W), cp: man(hc) });
  }
  const top = all.reduce((a, b) => ((b.stats ? b.stats.kills : 0) > (a.stats ? a.stats.kills : 0) ? b : a), all[0]);
  if (top !== who && top.stats && top.stats.kills >= 3 && Math.random() < 0.5) return speak(W, who, 'mhWatch', { name: top.name });
  const bot = all.reduce((a, b) => ((b.cp || 0) < (a.cp || 0) ? b : a), all[0]);
  if (bot !== who && (bot.cp || 0) < mid * BANTER.weakK) return speak(W, who, 'mhWeak', { name: bot.name, cp: man(bot.cp || 0) });
  const st = all.reduce((a, b) => ((b.cp || 0) > (a.cp || 0) ? b : a), all[0]);
  if (st !== who && (st.cp || 0) > mid * BANTER.strongK) return speak(W, who, 'mhStrong', { name: st.name, cp: man(st.cp) });
  return speak(W, who, 'mhKill', {});
}
