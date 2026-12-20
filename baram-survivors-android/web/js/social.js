// 함께 사는 세상 (2026-12-09, 사용자 "멀티플레이 개선 진행"): 혼자 하는 판이지만 서버에 사람이 있는 것처럼.
//  1. 천하 소식: 마을, 사냥터, 레이드에서 가끔 (45~90초에 한 번) 다른 사람이 해낸 일이 외치기로 뜨고, 한둘이 대꾸한다.
//     이름은 대항전·쟁·레이드에서 만난 사람 (progress.met) 이 반쯤, 나머지는 새 이름.
//  2. 내 소식: 이름난 장비 ★4 이상 강화, 레이드 처음 깸, 새 칭호. 천하에 알려지고 사람들이 축하하거나 시샘한다.
//  3. 귓속말: 대항전, 쟁, 레이드가 끝나면 함께 싸운 사람이나 맞선 사람이 마을이나 다음 사냥에서 귓속말을 보낸다.
// 화면에 그리는 것은 없고 채팅 줄만 쓴다 (렉 없음).

import { pick, rand as rnd, josa, meName } from './util.js';
import { persLine, relLine } from './lines.js'; // (인간군상: 소식에 대꾸하는 말도 그 사람 성격대로, 귓속말은 관계대로)
import { persTone } from './persona.js';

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
  { k: 'fail', t: '{name}님의 {item:이가} 강화 중 부식되었습니다.' },
  { k: 'raid', t: '{guild} 문파 {name}님의 공격대가 {raid:을를} 쓰러뜨렸습니다!' },
  { k: 'raidFirst', t: '{name}님이 처음으로 {raid:을를} 쓰러뜨렸습니다!' },
  { k: 'title', t: '{name}님이 칭호 「{title}」 획득!' },
  { k: 'muhan', t: '[무한장] {name}님 {n}연승 중!' },
  { k: 'war', t: '{guild} 문파가 대항전에서 {guild2} 문파를 꺾었습니다!' },
  { k: 'craft', t: '{name}님이 대장간에서 {item:을를} 만들었습니다!' },
  { k: 'drop', t: '{name}님이 {raid}에서 {item:을를} 얻었습니다!' },
  { k: 'side', t: '{name}님이 {side}의 「{srank}」 자리에 올랐습니다!' },
  { k: 'sidewar', t: '[정사대전] 이번 주는 {side} 쪽 문파들이 대항전을 휩쓸고 있습니다!' },
];
const REPLY = {
  side: ['ㅊㅊ', '{side} 쪽 사람 많네', '나도 전향할까', '협객은 언제 되냐', '사도련주 누구임?', '무림맹주 노려본다', '공적 쌓기 빡세다', '{side} 무섭다'],
  sidewar: ['다음 주는 우리가 이긴다', '정파 힘내요', '사파 너무 세다', '위선자 정파 놈들 ㅋㅋ', '사파 잡배들 또 몰려온다', '대항전 가자 다들', '정사대전 꿀잼'],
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
  side: '{hero:이가} {side}의 「{srank}」 자리에 올랐습니다!',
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

// ---------------------------------------------------------------- 친구
// (2026-12-11 게임성 점검 "혼자 하는 느낌"): someone met in a raid or a war may ask to be friends (a whisper); a friend's deeds
// come as news now and then, a friend whispers before a hunt and cheers the hero's own news, and one friend can be taken into
// the hunts (game.js openFriends, joinParty). progress.friends: { n, c (class id), lv (경지 1..9), bond, since }.
export const FRIEND = { cap: 12, askP: 0.3, newsP: 0.35, huntP: 0.3 };
const FRIEND_ASK = ['오늘 같이 해서 즐거웠어요. 친구 추가했어요!', '실력 좋으시네요, 친구 받아 주세요 ㅎㅎ', '다음에도 같이 해요, 친구 걸었어요', '친구 해요! 사냥 같이 가요'];
const FRIEND_NEWS = [
  { k: 'promo', t: '친구 {name}님이 {lv}차 승급했습니다!' },
  { k: 'raid', t: '친구 {name}님이 {raid:을를} 쓰러뜨렸습니다!' },
  { k: 'star', t: '친구 {name}님이 {item} ★{star} 강화에 성공했습니다!' },
];
const FRIEND_HUNT = ['{stage} 가세요? 조심히 다녀와요', '오 {stage} ㄱㄱ, 저도 이따 갈게요', '사냥 화이팅 ㅎㅎ', '{stage} 우두머리 아프니까 물약 챙겨요', '오늘도 열심히네요 ㅋㅋ'];
const FRIEND_CHEER = ['와 축하해요!!', '역시 {hero2}님 ㅊㅊ', '친구가 자랑스럽네요 ㅋㅋ', '대박 축하해요', '나도 빨리 따라갈게요'];
function friendsAll() { const p = A.progress(); return p.friends = p.friends || []; }
export function friendList() { return friendsAll(); }
export function befriend(n, c) {
  const F = friendsAll();
  if (!n || F.some(f => f.n === n) || F.length >= FRIEND.cap) return false;
  F.push({ n, c: c || null, lv: 1 + Math.floor(rnd(0, 4)), bond: 1, since: Date.now() });
  if (A.save) A.save();
  return true;
}
export function unfriend(n) { const F = friendsAll(), i = F.findIndex(f => f.n === n); if (i >= 0) F.splice(i, 1); }
/** A hunt begins: now and then a friend whispers. */
export function socialHuntStart(stage) {
  const F = friendsAll();
  if (!A || !F.length || Math.random() > FRIEND.huntP) return;
  const f = pick(F);
  S.whispers.push({ wait: rnd(5, 12), text: `[귓속말] ${f.n}: ${fill(pick(FRIEND_HUNT), { stage })}` });
}
function friendNews() {
  const f = pick(friendsAll()), n = pick(FRIEND_NEWS), raid = pick(A.raids());
  if (n.k === 'promo') { if (f.lv >= 9) return false; f.lv++; if (A.save) A.save(); }
  say(`[천하] ${fill(n.t, { name: f.n, lv: f.lv, raid: raid.name, item: pick(A.items()), star: pick([3, 4, 5]) })}`, 'shout');
  queueReplies(REPLY[n.k === 'promo' ? 'title' : n.k] || REPLY.star, { name: f.n, raid: raid.name, star: 4, guild: '', guild2: '' }, 1);
  S.replies.push({ at: S.t + rnd(2, 4), text: `${A.heroName()}: ${pick(['ㅊㅊ!', '축하해요!', '오 대박', '역시 ㅋㅋ'])}`, hero: true });
  return true;
}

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

const sideCtx = () => { const j = Math.random() < 0.5; return { side: j ? '정파' : '사파', srank: pick(j ? ['협객', '대협', '무림맹 장로'] : ['흑도 무사', '사도 고수', '사도련 장로']) }; };
function ctxNews() {
  const raid = pick(A.raids());
  return {
    name: someone(), item: pick(A.items()), star: pick([3, 4, 4, 5, 5]), raid: raid.name, boss: raid.boss,
    title: pick(A.titles()), guild: pick(A.guilds()), guild2: null, n: Math.floor(rnd(8, 31)),
    ...sideCtx(),
  };
}
function say(text, kind) { A.say(text, kind); }
function queueReplies(pool, ctx, k) {
  S.replies.sort((a, b) => a.at - b.at);
  let at = S.t;
  for (let i = 0; i < k; i++) {
    at += rnd(...SOCIAL.reply);
    let who = A.aiName();
    while (who === ctx.name) who = A.aiName();
    const w = { name: who }, own = persLine('news', w, { hero: ctx.hero || ctx.name, item: ctx.item, raid: ctx.raid, guild: ctx.guild });
    S.replies.push({ at, text: `${who}: ${persTone(w, own || fill(pick(pool), ctx))}` });
  }
}

function news() {
  if (friendsAll().length && Math.random() < FRIEND.newsP && friendNews()) return;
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
  const fr = friendsAll();
  if (fr.length) { const f = pick(fr); f.bond = (f.bond || 0) + 1; S.whispers.push({ wait: rnd(3, 6), text: `[귓속말] ${f.n}: ${fill(pick(FRIEND_CHEER), { hero2: A.heroName() })}` }); }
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
  const allyB = rows.filter(x => x.b && !x.b.hero && x.b.team === 0).map(x => x.b);
  const allies = allyB.map(b => b.name);
  const foes = rows.filter(x => x.b && !x.b.hero && x.b.team !== 0).map(x => x.b.name);
  socialMet([...allies.slice(0, 6), ...foes.slice(0, 6)]);
  const F = A.fame(), c = { mode: MODE_NAME[how] || '대항전', class: F.cls.name, boss: boss || '보스' };
  const out = [];
  if (how === 'raid') { if (allies.length) out.push([pick(allies), pick(WHISPER.raid)]); }
  else {
    if (allies.length) out.push([pick(allies), pick(!won ? WHISPER.allyLose : heroRank === 1 ? WHISPER.allyMvp : WHISPER.ally)]);
    if (foes.length && Math.random() < 0.75) {
      // (인간군상: 이번 판에 내가 잡은 사람이면 그 사람 성격대로 원한, 존경, 두려움을 귓속말로)
      const f = pick(foes), rl = Math.random() < 0.6 ? relLine({ name: f }, { hero: A.heroName ? A.heroName() : F.cls.name }) : null;
      out.push([f, rl || pick(won ? (Math.random() < 0.35 ? WHISPER.foeRespect : WHISPER.foeWin) : WHISPER.foeLose)]);
    }
  }
  let at = 0;
  for (const [who, line] of out) { at += rnd(...SOCIAL.whisperWait); S.whispers.push({ wait: at, text: `[귓속말] ${who}: ${fill(line, c)}` }); }
  // 친구 신청: an ally of this fight (the top of the board first) not yet a friend, now and then (more after a win)
  const FL = friendsAll(), cand = allyB.find(b => !FL.some(f => f.n === b.name));
  if (cand && FL.length < FRIEND.cap && Math.random() < FRIEND.askP * (won ? 1.5 : 1)) {
    at += rnd(...SOCIAL.whisperWait);
    S.whispers.push({ wait: at, text: `[귓속말] ${cand.name}: ${pick(FRIEND_ASK)}`, friend: { n: cand.name, c: cand.cls && cand.cls.id } });
  }
}

/** 지나가는 사냥꾼 (game.js STRANGER): one who hunted beside the hero asks to be friends after the run (a whisper, then a friend). */
const STRANGER_ASK = ['아까 사냥터에서 같이 잡은 사람이에요, 친구 걸었어요', '아까 덕분에 편하게 잡았어요 친구 해요', '사냥 같이 또 해요, 친구 받아 주세요', '아까 그 사냥터요 ㅎㅎ 친구 추가했어요'];
export function socialStrangerAsk(n, c) {
  const FL = friendsAll();
  if (!A || !n || FL.length >= FRIEND.cap || FL.some(f => f.n === n) || S.whispers.some(w => w.friend && w.friend.n === n)) return false;
  S.whispers.push({ wait: rnd(...SOCIAL.whisperWait), text: `[귓속말] ${n}: ${pick(STRANGER_ASK)}`, friend: { n, c } });
  return true;
}

/** Each frame where the chat shows (a hunt, a raid, the town; not a war, which talks for itself). */
export function socialTick(dt, where) {
  if (!A) return;
  S.t += dt;
  if (!S.next) S.next = S.t + rnd(...SOCIAL.first);
  while (S.replies.length && S.replies[0].at <= S.t) { const r = S.replies.shift(); say(r.text, r.hero ? 'whisper' : ''); }
  if (S.whispers.length && where !== 'war') {
    const w = S.whispers[0];
    w.wait -= dt;
    if (w.wait <= 0) {
      S.whispers.shift();
      say(w.text, 'whisper');
      if (w.friend && befriend(w.friend.n, w.friend.c)) say(`${w.friend.n}님과 친구가 되었습니다. 마을 메뉴의 「친구」에서 사냥에 함께 데려갈 수 있습니다.`, 'sys');
    }
  }
  if (where === 'war') return;
  if (S.t >= S.next) { S.next = S.t + rnd(...SOCIAL.every); news(); }
}
// (test)
export function socialState() { return { next: S.next - S.t, replies: S.replies.length, whispers: S.whispers.map(w => w.text) }; }
export function socialNews() { news(); }
