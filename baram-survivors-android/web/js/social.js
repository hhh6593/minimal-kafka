// 함께 사는 세상 (2026-12-09, 사용자 "멀티플레이 개선 진행"): 혼자 하는 판이지만 서버에 사람이 있는 것처럼.
//  1. 천하 소식: 마을, 사냥터, 레이드에서 가끔 (45~90초에 한 번) 다른 사람이 해낸 일이 외치기로 뜨고, 한둘이 대꾸한다.
//     이름은 대항전·쟁·레이드에서 만난 사람 (progress.met) 이 반쯤, 나머지는 새 이름.
//  2. 내 소식: 이름난 장비 ★4 이상 강화, 레이드 처음 깸, 새 칭호. 천하에 알려지고 사람들이 축하하거나 시샘한다.
//  3. 귓속말: 대항전, 쟁, 레이드가 끝나면 함께 싸운 사람이나 맞선 사람이 마을이나 다음 사냥에서 귓속말을 보낸다.
// 화면에 그리는 것은 없고 채팅 줄만 쓴다 (렉 없음).

import { pick, rand as rnd, josa, meName } from './util.js';

let A = null;
export function socialInit(api) { A = api; }

export const SOCIAL = { every: [45, 90], first: [12, 22], reply: [1.4, 3.2], metMax: 40, metShare: 0.5, whisperWait: [4, 9] };

const fill = (t, o) => t.replace(/\{(\w+)(?::(\S)(\S))?\}/g, (m, k, x, y) => {
  const v = o[k];
  if (v === undefined) return m;
  return x ? josa(String(v), x) : String(v); // (y: the other form, util.js's josa knows the pair)
});

// ---------------------------------------------------------------- 천하 소식
const NEWS = [
  { k: 'star', t: '{name}님이 {item} ★{star} 강화에 성공했습니다!' },
  { k: 'star', t: '{name}님이 {item} ★{star} 강화에 성공했습니다!' },
  { k: 'fail', t: '{name}님의 {item:이가} 강화 중 부식되었습니다...' },
  { k: 'raid', t: '{guild} 문파 {name}님의 공격대가 {raid:을를} 쓰러뜨렸습니다!' },
  { k: 'raidFirst', t: '{name}님이 처음으로 {raid:을를} 쓰러뜨렸습니다!' },
  { k: 'title', t: '{name}님이 칭호 「{title}」 획득!' },
  { k: 'muhan', t: '[무한장] {name}님 {n}연승 중!' },
  { k: 'war', t: '{guild} 문파가 대항전에서 {guild2} 문파를 꺾었습니다!' },
  { k: 'craft', t: '{name}님이 대장간에서 {item:을를} 만들었습니다!' },
  { k: 'drop', t: '{name}님이 {raid}에서 {item:을를} 얻었습니다!' },
];
const REPLY = {
  star: ['ㅊㅊ', '와 ★{star}...', '부럽다 진짜', '저거 얼마 들었을까', '나도 강화 가야지', '운 좋네', '{name}님 축하요', 'ㄷㄷ', '난 ★2에서 세 번 터짐 ㅠ', '강화 잘 붙는 날인가 보다'],
  fail: ['ㅠㅠ', '아이고', '힘내요', '저거 아프겠다', '난 오늘 강화 안 함', '부식은 진짜 너무해', '다시 올리면 되죠'],
  raid: ['{guild} 문파 잘하네', 'ㅊㅊ', '우리도 가자', '저기 파티 구하나요?', '{raid} 아직 무서운데', '보상 뭐 나왔어요?', '역시 {guild}'],
  raidFirst: ['첫 클리어 축하!', '와 드디어', 'ㅊㅊㅊ', '공략 좀 알려 주세요', '{raid} 그거 어떻게 깸?', '이제 고인물이네'],
  title: ['멋있다', '칭호 부럽다', 'ㅊㅊ', '저거 의뢰 빡센데', '나도 언제 다냐'],
  muhan: ['괴물이다', '누가 좀 막아요', '{name} 또 그 사람이네', '무한장 가기 무섭다', '저 사람 전투력 몇이야'],
  war: ['{guild2} 문파 요즘 약하네', '다음엔 우리가 이긴다', '{guild} 문파 사람 너무 많아', 'ㅋㅋ 또 졌대', '청운도 분발하자'],
  craft: ['와 그걸 만들었네', 'ㅊㅊ', '재료 다 모으기 힘든데', '대장간 줄 길던데 ㅋㅋ', '구경 좀 시켜 주세요'],
  drop: ['득템 축하요', '팔 생각 없어요?', '와 그게 나오네', '난 백 번 가도 안 나오던데', 'ㅊㅊ'],
};
// 내 소식에 대한 대꾸: 우러름, 시샘, 축하, 친구 신청 (강한 사람일수록 부러움을 산다)
const HERO_NEWS = {
  star: '{hero:이가} {item} ★{star} 강화에 성공했습니다!',
  raidFirst: '{hero:이가} 처음으로 {raid:을를} 쓰러뜨렸습니다!',
  title: '{hero:이가} 칭호 「{title}」 획득!',
  craft: '{hero:이가} 대장간에서 {item:을를} 만들었습니다!',
};
const HERO_REPLY = {
  cheer: ['ㅊㅊ!!', '축하해요!', '청운 문파 대단하네', '와 {class} 멋있다', '{class}님 축하요', '대박'],
  envy: ['아 부럽다', '나는 언제...', '저 사람 운 미쳤네', '난 맨날 실패하는데', '배 아프다 ㅋㅋ', '좋겠다 진짜'],
  awe: ['저 사람 요즘 유명하던데', '{class} 중에 제일 센 듯', '고수다 고수', '와 존경합니다', '길 비켜 드려야겠다'],
  ask: ['어디서 재료 구했어요?', '친구 추가 해도 돼요?', '우리 파티 들어오실래요?', '공략 좀 알려 주세요', '혹시 문파 자리 있어요?'],
  rival: ['흑월이 다음엔 이긴다', '청운 놈들 운만 좋아', '백야도 곧 따라잡음', '흥, 별거 아니네'],
};

// ---------------------------------------------------------------- 귓속말
const WHISPER = {
  allyMvp: ['아까 {mode}에서 제일 잘하시던데요', '오늘 캐리 감사요 ㅎㅎ', '다음 {mode}도 같이 해요', '{class} 원래 그렇게 세요?', '친구 추가 했어요, 받아 주세요'],
  ally: ['아까 수고했어요', '다음에 또 같이해요', '물약 나눠 주셔서 고마웠어요', '{mode} 재밌었네요 ㅎㅎ', '우리 문파 단톡 있는데 들어올래요?'],
  allyLose: ['아까 아쉬웠네요', '다음 판엔 이겨요', '제가 너무 일찍 누웠네요 ㅠ', '상대가 너무 셌어요', '힘내요, 다음엔 됩니다'],
  foeWin: ['아까 진짜 아팠어요...', '다음엔 안 봐줌', '{class} 너무 세다 ㅡㅡ', '복수하러 간다', '그 기술 너프 먹어야 함'],
  foeLose: ['ㅋㅋ 아까 잘 놀았어요', '다음에 또 덤벼요', '청운 생각보다 약하던데?', '연습 좀 하고 와요 ㅎ', '수고 ㅋ'],
  foeRespect: ['아까 인정합니다', '한 수 배웠어요', '다음엔 제가 이길게요', '고수시네요, 친구 해요'],
  raid: ['레이드 수고하셨어요', '다음 레이드도 불러 주세요', '보상 뭐 나왔어요?', '{boss} 패턴 피하는 거 잘하시던데', '{class} 있으니까 편하더라'],
};
const MODE_NAME = { war: '대항전', jaeng: '쟁', grand: '통합 대항전', raid: '레이드' };

const S = { next: 0, replies: [], whispers: [], t: 0 };

function metNames() { const p = A.progress(); return p.met = p.met || []; }
/** Remember the people met in a fight (most recent first, a few dozen). */
export function socialMet(names) {
  const m = metNames();
  for (const n of names) {
    if (!n || /\(나\)/.test(n)) continue;
    const i = m.indexOf(n);
    if (i >= 0) m.splice(i, 1);
    m.unshift(n);
  }
  m.length = Math.min(m.length, SOCIAL.metMax);
}
function someone() {
  const m = metNames();
  return m.length && Math.random() < SOCIAL.metShare ? pick(m) : A.aiName();
}

function ctxNews() {
  const raid = pick(A.raids());
  return {
    name: someone(), item: pick(A.items()), star: pick([3, 4, 4, 5, 5]), raid: raid.name, boss: raid.boss,
    title: pick(A.titles()), guild: pick(A.guilds()), guild2: null, n: Math.floor(rnd(8, 31)),
  };
}
function say(text, kind) { A.say(text, kind); }
function queueReplies(pool, ctx, k) {
  let at = S.t;
  for (let i = 0; i < k; i++) {
    at += rnd(...SOCIAL.reply);
    let who = A.aiName();
    while (who === ctx.name) who = A.aiName();
    S.replies.push({ at, text: `${who}: ${fill(pick(pool), ctx)}` });
  }
}

function news() {
  const n = pick(NEWS), c = ctxNews();
  c.guild2 = pick(A.guilds().filter(g => g !== c.guild));
  const text = fill(n.t, c);
  say(`[천하] ${text}`, 'shout');
  const k = Math.random() < 0.25 ? 0 : Math.random() < 0.6 ? 1 : 2;
  queueReplies(REPLY[n.k], c, k);
}

/** The hero's own deed told to all, and the answers (kind: star | raidFirst | title | craft). */
export function socialHero(kind, ctx = {}) {
  if (!A || !HERO_NEWS[kind]) return;
  const F = A.fame(), c = { hero: `${F.guild ? F.guild + ' 문파 ' : ''}${meName(F.cls.name)}`, class: F.cls.name, ...ctx };
  const text = fill(HERO_NEWS[kind], c);
  say(`[천하] ${text}`, 'shout');
  const strong = F.tierI <= 2;
  const pools = [HERO_REPLY.cheer, HERO_REPLY.cheer, strong ? HERO_REPLY.awe : HERO_REPLY.envy, HERO_REPLY.envy, HERO_REPLY.ask];
  if (F.guild) pools.push(HERO_REPLY.rival);
  const k = kind === 'star' && (ctx.star || 0) < 5 ? 2 : 3;
  for (let i = 0; i < k; i++) queueReplies(pick(pools), c, 1);
  S.next = Math.max(S.next, S.t + 30); // (그 뒤 한동안 남의 소식은 쉰다)
}

/**
 * After a fight (war.js result): the people of it remembered, a whisper or two kept for later.
 * how: 'war' | 'jaeng' | 'grand' | 'raid'; rows: board rows ({ b: { name, team, hero } }); won; heroRank (1 = MVP of its side).
 */
export function socialAfter(how, rows, won, heroRank, boss) {
  if (!A || !rows || !rows.length) return;
  const allies = rows.filter(x => x.b && !x.b.hero && x.b.team === 0).map(x => x.b.name);
  const foes = rows.filter(x => x.b && !x.b.hero && x.b.team !== 0).map(x => x.b.name);
  socialMet([...allies.slice(0, 6), ...foes.slice(0, 6)]);
  const F = A.fame(), c = { mode: MODE_NAME[how] || '대항전', class: F.cls.name, boss: boss || '보스' };
  const out = [];
  if (how === 'raid') { if (allies.length) out.push([pick(allies), pick(WHISPER.raid)]); }
  else {
    if (allies.length) out.push([pick(allies), pick(!won ? WHISPER.allyLose : heroRank === 1 ? WHISPER.allyMvp : WHISPER.ally)]);
    if (foes.length && Math.random() < 0.75) out.push([pick(foes), pick(won ? (Math.random() < 0.35 ? WHISPER.foeRespect : WHISPER.foeWin) : WHISPER.foeLose)]);
  }
  let at = 0;
  for (const [who, line] of out) { at += rnd(...SOCIAL.whisperWait); S.whispers.push({ wait: at, text: `[귓속말] ${who}: ${fill(line, c)}` }); }
}

/** Each frame where the chat shows (a hunt, a raid, the town; not a war, which talks for itself). */
export function socialTick(dt, where) {
  if (!A) return;
  S.t += dt;
  if (!S.next) S.next = S.t + rnd(...SOCIAL.first);
  while (S.replies.length && S.replies[0].at <= S.t) say(S.replies.shift().text, '');
  if (S.whispers.length && where !== 'war') {
    const w = S.whispers[0];
    w.wait -= dt;
    if (w.wait <= 0) { S.whispers.shift(); say(w.text, 'whisper'); }
  }
  if (where === 'war') return;
  if (S.t >= S.next) { S.next = S.t + rnd(...SOCIAL.every); news(); }
}
// (test)
export function socialState() { return { next: S.next - S.t, replies: S.replies.length, whispers: S.whispers.map(w => w.text) }; }
export function socialNews() { news(); }
