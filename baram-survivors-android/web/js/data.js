// Classes, skills, hunting grounds. Names follow old Baram (바람의나라 클래식): the four
// classes and their spells, the beginner-to-veteran hunting grounds and their bosses.
// Effect ids (fx) are the magic GIFs from magics/; monster ids are image/ file names.
//
// Skill kinds (see game.js):
//   slash   - the warrior's plain attack: front, then back and sides, several hits
//   blink   - cuts the monster nearest the hero from behind (비영승보)
//   bolt    - flies at the nearest monsters, piercing a few
//   bolt4   - flies up, down, left and right at once (the 첨 spells)
//   strike  - drops on monsters near the hero
//   nova    - bursts around the hero, pushing monsters back
//   orbit   - circles the hero for a while
//   aura    - always around the hero, pushing back and hurting what comes near
//   summon  - calls monsters that fight for the hero for a while
//   heal    - restores health now and then (the 기원 spells)
//   buff    - a short spell on the hero: more damage, unseen, or untouchable

export const CLASSES = [
  { id: 'warrior', name: '전사', hero: '1001', hp: 180, dmgK: 1.6, mp: 60, speed: 66, armor: 3, start: 'w_slash', ult: 'w_ult',
    desc: '체력과 방어가 높은 격수. 연속 공격으로 가까운 적을 베어 낸다.' },
  // (도적 손질 2026-11-28: the weakest early — with 사냥터 장비 felled in a minute at 하월·사휘도, 요괴굴 — hp 130 → 160, armor 1 → 2,
  // evade 0.18 (game.js hurtPlayer: about one monster's blow in six missed);
  // its 9차 runaway was 묵마수리검'쇄's kunai laid set over set (game.js swae9·죽음의희열) — docs/9cha_rules.md 직업 손맛·도적·무사)
  { id: 'rogue', name: '도적', hero: '1002', hp: 160, dmgK: 1.5, mp: 80, speed: 80, armor: 2, evade: 0.18, start: 'r_blink', ult: 'r_ult',
    desc: '빠른 격수. 적의 뒤로 파고들어 베고, 투명해져 숨는다. 몬스터의 공격을 가끔 피한다.' },
  // dmgK 1.4: the 주술사's first weapon used to count as 태염무신's 11등급 (×2.32, avatar.js WRITTEN),
  // and its 왕초보 balance was set on that; at its true 0등급 bot clears of 왕초보 fell from 3/3 to
  // 1/5 (smart.js bot), 5/6 at 1.4. (도적·도사 kept theirs: 도사 3/4, and the 도적's losses
  // were the bot's rushing, the same at 1.9 and 2.6.)
  { id: 'mage', name: '주술사', hero: '1003', hp: 110, dmgK: 1.4, mp: 120, speed: 68, armor: 1, start: 'm_fire', ult: 'm_ult',
    desc: '원거리 공격 주술사. 신수마법으로 적을 태우고 마비시킨다.' },
  { id: 'poet', name: '도사', hero: '1004', hp: 100, mp: 120, speed: 68, armor: 0, start: 'p_orb', ult: 'p_ult',
    revive: true, desc: '회복과 보조의 달인. 몬스터를 불러내고, 한 번은 스스로 부활한다.' },
  // 바람의나라 연's 궁사 (Job_6): its figure, bows, skills and sounds come only from 연's resources.
  { id: 'archer', name: '궁사', hero: '1002', hp: 155, mp: 100, speed: 74, armor: 2, start: 'a_shot', ult: 'a_ult',
    desc: '활을 쏘는 원거리 격수. 멀리서 화살로 꿰뚫고, 터뜨리고, 비처럼 쏟아붓는다.' },
  // 바람의나라 연's 무사 (Job_7): spear, figure, skills and sounds only from 연's resources.
  // (무사 보강 2026-11-28, 사용자 "조금 보강": the weakest close-in fighter — 9차 best gear 0.8~1.7만 a second, half the 전사's,
  // and felled at 위험도 V. hp 160 → 185, armor 2 → 3 as every other close-in class, dmgK 1.25 → 1.42; 이계의침식 cd 8 → 7,
  // 차원개방's discs 15 → 18. Its nature kept: the spear's rows, the sweep, the dash. docs/9cha_rules.md 무사 보강.)
  // (무사 2차 보강 2026-11-28, 사용자 "무사 수치도 개선": still the lowest close-in at 9차 — best gear 1.9~2.0만 a second against
  // 2.4~3.1만 for the 격투가·전사·차사·도깨비, its life the lowest of them (19~39%): hp 185 → 200, dmgK 1.42 → 1.65;
  // 극청룡참 75 → 90 and cd 2.5 → 2.2, 이계의침식 80 → 96 and cd 7 → 6, 차원개방's discs 18 → 22. Its pictures and what they strike as they were.)
  { id: 'lancer', name: '무사', hero: '1001', hp: 200, dmgK: 1.65, mp: 80, speed: 70, armor: 3, start: 'l_moon', ult: 'l_ult',
    desc: '창을 다루는 근접 격수. 일렬로 꿰찌르고, 넓게 휘두르고, 돌진하며 쓸어 낸다.' },
  // 바람의나라 연's 격투가 (Job_5): fists, figure, skills and sounds only from 연's resources.
  { id: 'monk', name: '격투가', hero: '1001', hp: 210, dmgK: 2.1, mp: 70, speed: 76, armor: 3, start: 'mk_bung', ult: 'mk_ult',
    desc: '맨주먹의 근접 격수. 파고들어 두들기고, 혈을 짚어 묶고, 땅을 갈라 터뜨린다.' },
  // 바람의나라 연's 마도사 (Job_11): 단봉, figure, skills and sounds only from 연's resources.
  // (마도사 상향 2026-12-19, 사용자 "마도사 밸런스도 올려줘"): 11월 왕초보 시험으로 둔 0.55 (Lv 15~40에 1에서 깎여 내려감)가
  // 다른 직업의 무게가 몇 번 오르고 9차·10차가 들어온 뒤에도 그대로라, 같은 장비 Lv 60에 보스 초당 피해가 주술사의 0.23,
  // 전 직업 끝에서 둘째였다(사냥 떼도 주술사의 0.55). 기술 맞힘·시전 수는 다른 술사와 같았고 깎인 무게 하나가 까닭.
  // 처음은 그대로 1 (dmgK0), Lv 40부터 2.3: 보스는 가운데 위(1위 아님), 떼는 주술사보다 조금 앞 (game.js classDmgK).
  { id: 'magus', name: '마도사', hero: '1003', hp: 105, dmgK0: 1, dmgK: 2.3, mp: 130, speed: 68, armor: 1, start: 'md_sphere', ult: 'md_ult',
    desc: '금기된 마력을 다루는 원거리 술사. 기공구슬로 얼리고 태우고, 광폭기로 화면을 휩쓴다.' },
  // 바람의나라 연's 천인 (Job_8): 호리병·포, figure, skills and sounds only from 연's resources.
  { id: 'celestial', name: '천인', hero: '1003', hp: 190, dmgK: 0.52, mp: 110, speed: 72, armor: 2, start: 'cl_boom', ult: 'cl_ult',
    desc: '하늘의 힘을 다루는 술사. 불꽃과 번개를 떨어뜨리고, 몬스터 사이로 뛰어들어 휩쓴다.' },
  // 바람의나라 연's 도깨비 (Job_9): 방망이, figure, skills and sounds only from 연's resources.
  { id: 'dokkaebi', name: '도깨비', hero: '1001', hp: 210, dmgK: 2.0, mp: 70, speed: 66, armor: 3, start: 'dk_repel', ult: 'dk_ult',
    desc: '방망이를 휘두르는 근접 장사. 후려치고 메치고, 일격필살로 강한 적을 내리찍는다.' },
  // 바람의나라 연's 차사 (Job_10): 백도, figure, skills and sounds only from 연's resources.
  { id: 'reaper', name: '차사', hero: '1002', hp: 180, dmgK: 1.6, mp: 90, speed: 74, armor: 3, start: 'rp_cut', ult: 'rp_ult',
    desc: '저승의 백도를 든 근접 격수. 베고 파고들며, 영혼의 화살과 업화로 넓게 거둔다.' },
];

// 직업별 손맛 (2026-11-28, 사용자 "직업마다 조작감을 따로: 근접은 묵직하게, 원거리는 경쾌하게"): the same pictures and sounds,
// weighed per class (game.js clsFeel). kick: how far (px) a plain monster jolts back from an ordinary blow, back over
// `kickT` s; fling: a heavy technique's throw (px); rate: the blow sound's speed (below 1 deeper and longer — a big
// thud; above 1 a quick tick); crit: the screen's shake on a 치명타; stop: a 치명타 on a champion, lieutenant or boss
// close in stops the world that long (hunts only, inside the 손맛 예산 HITSTOP); fly: a flung shot's flight time
// (below 1 quicker — a crisp arrow). 이동 사격 (2026-11-28): runCd — while the hero walks, its skills come round that much sooner;
// (runSpeed, 쏜 뒤 0.6초 걸음 +6%, 는 2026-12-18에 뺌: 걸음은 장비만. 그 몫은 runCd 0.12 → 0.15로)
export const CLASS_FEEL = {
  warrior: { kick: 10, kickT: 0.18, fling: 26, rate: 0.86, crit: 0.14, stop: 0.04 },
  lancer: { kick: 11, kickT: 0.18, fling: 28, rate: 0.9, crit: 0.12, stop: 0.035 },
  monk: { kick: 9, kickT: 0.14, fling: 24, rate: 0.94, crit: 0.12, stop: 0.035 },
  dokkaebi: { kick: 12, kickT: 0.2, fling: 30, rate: 0.8, crit: 0.16, stop: 0.045 },
  rogue: { kick: 5, kickT: 0.1, fling: 16, rate: 1.14, crit: 0.06, stop: 0 },
  reaper: { kick: 7, kickT: 0.13, fling: 20, rate: 1.05, crit: 0.09, stop: 0.025 },
  celestial: { kick: 6, kickT: 0.12, fling: 18, rate: 1, crit: 0.08, stop: 0 },
  archer: { kick: 3, kickT: 0.08, rate: 1.2, crit: 0.05, stop: 0, fly: 0.7, runCd: 0.15 },
  mage: { kick: 4, kickT: 0.1, rate: 1.1, crit: 0.07, stop: 0, fly: 0.9 },
  magus: { kick: 4, kickT: 0.1, rate: 1.12, crit: 0.06, stop: 0, fly: 0.85 },
  poet: { kick: 3, kickT: 0.1, rate: 1.16, crit: 0.05, stop: 0, fly: 0.9 },
};

// 직업 특성 (2026-12-04, 사용자 "저런 재사용 초기화처럼 각 캐릭터 개성에 맞는 추가적인 스킬의 특성이 더 필요함"; docs/9cha_rules.md 직업
// 특성): one mechanic of its own a class, from the first level, shown on the HUD (game.js drawTrait) and the class card. Each
// small on purpose (a hunt's clear and a raid's win only a little changed, measured): not the class's 9차 passives (those stay,
// tied to their skills), nor the 도적's 투명·암습 (its 급소 builds on it). game.js traitOf / traitMight / traitCast.
//   warrior 투지: struck or striking, a stack (at most `max`, one in `gap` s); `per` more damage a stack; `idle` s without a
//     fight and they fall away one a second.
//   rogue 급소: a 치명타 that fells a foe gives a stack for `dur` s (at most `max`): `per` more 치명타 chance a stack; the 암습 out
//     of 투명 fills them all.
//   mage 저주 각인: a 주술사's spell leaves a mark on what it strikes (at most `max`, `dur` s): `per` more damage from the
//     주술사 a mark.
//   poet 넘치는 기원: healing past full becomes a shield (at most `cap` of life, `dur` s).
//   archer 조준: standing still fills the aim over `full` s; full, the next striking skill is `k` stronger.
//   lancer 돌파: every tile walked or carried a stack (at most `max`); the next striking skill spends them, `per` a stack.
//   monk 연타: blows landed within `gap` s of each other count up (at most `max`): `per` more damage a count; a gap ends it.
//   magus 광폭: the skills that strike fill the gauge by `fill` a cast; full, `dur` s of 광폭화: every skill's wait runs `haste`
//     quicker.
//   celestial 천기 연계: a 질주 skill (the branch that dives in) makes the 천벌 skills cast within `win` s `k` stronger.
//   dokkaebi 뚝딱: a striking skill's blow is, `chance` of the time, `k` times as hard (뚝딱!).
//   reaper 연환: 진섬'연 and 살극 (`ids`) are, `chance` of the time, ready again at once — `max` times running; `sig` is
//     in every fight's kit.
export const CLASS_TRAIT = {
  warrior: { name: '투지', desc: '맞거나 벨 때마다 투지가 쌓인다(최대 5). 투지 하나에 주는 피해 1.2% 증가. 4초 동안 싸우지 않으면 줄어든다', max: 5, per: 0.012, gap: 0.4, idle: 4 },
  rogue: { name: '급소', desc: '치명타로 몬스터를 쓰러뜨리면 급소가 쌓인다(최대 5, 3초). 급소 하나에 치명타 확률 1.5% 증가. 투명에서 나오는 암습은 급소를 가득 채운다', max: 5, per: 0.015, dur: 3 },
  // (2026-12-19 직업 매력 개편: 원작 화염·저주술사의 짝 — 저주 계열은 두 겹, 네 겹 위에 불이 닿으면 작열 (caster.js MAGE_BURST). sig: 원작 대표 삼매진화를 늘 칸에)
  mage: { name: '저주 각인', desc: '주술사의 기술에 맞은 몬스터에 저주 각인이 새겨진다(최대 4겹, 5초, 저주 계열은 두 겹). 한 겹에 주술사에게 받는 피해 1.5% 증가. 네 겹 위에 불 주술이 닿으면 작열하여 둘레 한 칸에 그 일격의 25%', max: 4, per: 0.015, dur: 5 },
  poet: { name: '넘치는 기원', desc: '체력이 가득 차 넘친 회복은 보호막이 된다(최대 체력의 15%까지, 6초). 쓰러진 동료는 12초에 한 번 환혼으로 일으킨다', cap: 0.15, dur: 6 },
  archer: { name: '조준', desc: '제자리에 서 있으면 1.2초에 걸쳐 조준이 차오른다. 다 찬 조준은 다음 공격 기술의 피해를 25% 늘리고 사라진다', full: 1.2, k: 0.25 },
  lancer: { name: '돌파', desc: '걷거나 돌진한 칸마다 돌파가 쌓인다(최대 6). 다음 공격 기술이 돌파를 모두 써서 하나에 피해 4% 증가', max: 6, per: 0.04 },
  monk: { name: '연타', desc: '1.5초 안에 잇달아 칠 때마다 연타가 오른다(최대 30). 연타 하나에 주는 피해 0.2% 증가, 끊기면 처음부터', max: 30, per: 0.002, gap: 1.5 },
  magus: { name: '광폭', desc: '공격 기술을 쓸 때마다 광폭 기운이 찬다(스물다섯 번에 가득). 가득 차면 5초 동안 광폭화하여 모든 기술이 20% 빨리 돌고 광폭 기술의 피해가 25% 늘어난다', fill: 0.04, dur: 5, haste: 0.2 },
  celestial: { name: '천기 연계', desc: '질주 기술로 뛰어든 뒤 3초 안에 쓰는 천벌 기술의 피해가 20% 늘어난다', win: 3, k: 0.2 },
  dokkaebi: { name: '뚝딱', desc: '공격 기술의 일격이 7% 확률로 뚝딱 터져 피해가 1.8배가 된다', chance: 0.07, k: 1.8 },
  reaper: { name: '연환', desc: '진섬\'연과 살극을 쓰면 50% 확률로 재사용 대기가 곧바로 끝난다. 세 번까지 잇달아 터진다', chance: 0.5, max: 3, ids: ['rp_flash', 'rp_phantom'], wait: 0.22, sig: ['rp_flash', 'rp_phantom'] },
};

// 천성 (2026-12-17, 사용자 "직업별 특성도 부족해 전사는 방어력이 높다거나 사파는 조금 딜이 더 강하다던가 … 타게임 레퍼런스"): 직업마다
// 늘 켜진 몸의 바탕 한두 줄. 리니지 기사(높은 AC)·요정(원거리), 메이플 1차 패시브(아이언 바디·님블 바디·크리티컬 샷), 로스트아크 직업 각인,
// WoW 직업 기본기처럼 "그 직업다운" 수치 하나. 직업 특성(CLASS_TRAIT, 손맛 기믹)과 9차 패시브와 겹치지 않게 수치만, 몇 %씩
// ($S/classtrait/design.md). 영웅은 game.js(might·hurtPlayer·치명타·재사용·이동·stats의 회복), 대항전·쟁·레이드·대회의 AI는
// war.js(hit·castSkills·step·healBody)가 같은 값을 쓴다 (NAT_K).
//   dmg: 주는 피해, taken: 받는 피해, crit: 치명타 확률, heal: 회복 기술의 회복량(주는 쪽), cd: 재사용 대기가 짧아지는 몫,
//   speed: 이동 속도. evade는 CLASSES의 도적 회피(몬스터의 공격)를 보여 주기만 한다.
export const CLASS_NATURE = {
  warrior: { name: '강골', feel: '타고난 철골. 정면에서 버티는 데 으뜸', taken: -0.1 },
  rogue: { name: '날랜 몸', feel: '그림자처럼 빠르고, 급소를 놓치지 않는다', crit: 0.05, evade: true },
  mage: { name: '주력', feel: '몸은 약해도 주술의 힘이 세다', dmg: 0.07 },
  poet: { name: '선도', feel: '기원의 힘이 깊어 곁을 살린다', heal: 0.15, taken: -0.05 },
  archer: { name: '명궁', feel: '발이 가볍고 눈이 매섭다', speed: 0.06, crit: 0.03 },
  lancer: { name: '창의 기세', feel: '창끝에 실린 무게로 밀고 버틴다', dmg: 0.05, taken: -0.04 },
  monk: { name: '금강체', feel: '단련된 몸으로 맞으며 파고든다', taken: -0.05, speed: 0.05 },
  magus: { name: '금기의 마력', feel: '금기된 마력이 기술을 빨리 돌린다', cd: 0.07 },
  celestial: { name: '천기', feel: '하늘의 기운이 몸을 감싸고 기술을 돌린다', cd: 0.05, taken: -0.03 },
  dokkaebi: { name: '장사', feel: '타고난 괴력. 한 대가 무겁다', dmg: 0.06 },
  reaper: { name: '명부의 칼', feel: '저승의 칼끝은 급소를 찾는다', crit: 0.05 },
};
const natPct = v => `${v > 0 ? '+' : '-'}${Math.round(Math.abs(v) * 100)}%`;
/** 천성의 줄들 (보여 주는 수치는 아래 NAT_K가 쓰는 값 그대로). short: 직업 카드처럼 좁은 곳의 짧은 이름. */
export function natureLines(id, short = false) {
  const n = CLASS_NATURE[id], c = CLASSES.find(x => x.id === id), out = [];
  if (!n) return out;
  if (n.taken) out.push(`받는 피해 ${natPct(n.taken)}`);
  if (n.dmg) out.push(`주는 피해 ${natPct(n.dmg)}`);
  if (n.crit) out.push(`${short ? '치명타' : '치명타 확률'} ${natPct(n.crit)}`);
  if (n.heal) out.push(`회복 기술 ${natPct(n.heal)}`);
  if (n.cd) out.push(`${short ? '재사용' : '재사용 대기'} ${natPct(-n.cd)}`);
  if (n.speed) out.push(`${short ? '이동' : '이동 속도'} ${natPct(n.speed)}`);
  if (n.evade && c && c.evade) out.push(short ? `회피 ${Math.round(c.evade * 100)}%` : `몬스터의 공격 ${Math.round(c.evade * 100)}% 회피`);
  return out;
}
export const natureText = id => (CLASS_NATURE[id] ? natureLines(id).join(', ') : '');
// 곱하는 값으로 (치명타는 1.8배라 AI에겐 기대값 1 + crit × 0.8로). cdRate: 영웅의 기술 시계가 도는 빠르기, cdMul: AI의 대기 길이.
export const NAT_K = {};
for (const c of CLASSES) {
  const n = CLASS_NATURE[c.id] || {};
  NAT_K[c.id] = { dmg: 1 + (n.dmg || 0), taken: 1 + (n.taken || 0), crit: n.crit || 0, heal: 1 + (n.heal || 0), cdRate: 1 / (1 - (n.cd || 0)), cdMul: 1 - (n.cd || 0), speed: 1 + (n.speed || 0),
    aiOut: (1 + (n.dmg || 0)) * (1 + 0.8 * (n.crit || 0)) };
}
const NAT_NONE = { dmg: 1, taken: 1, crit: 0, heal: 1, cdRate: 1, cdMul: 1, speed: 1, aiOut: 1 };
export const natK = id => NAT_K[id] || NAT_NONE;

// 9차 패시브 (2026-12-10, 사용자 "10차는… 패시브 형식으로 넣는 방향도 검토", "패시브도 뭔가 이펙트가 있으면 좋을거 같은데",
// "오러시안이라기 보다는 10차 패시브에도 이펙트가 있으면 좋겟어", "그냥 10차말고 9차 패시브로 넣자"): 9차 승급부터 직업마다 하나, 늘 켜져
// 있다(기술 칸을 차지하지 않는다; 수련장에서는 승급 없이도). 터질 때마다 그 직업의 연 그림 중 게임에서 쓰지 않던 것(fx k_p9_<직업>,
// tools/passive9_fx.json; 격투가만 맞는 연 그림이 없어 CC0, docs/ext_assets.md)이 몸이나 맞은 몬스터 위에 뜬다. 직업 특성(CLASS_TRAIT)과
// 겹치지 않는 것으로. 동작은 game.js 9차 패시브(p9*).
//   dx·dy: 몸에 거는 그림의 중심(연 그림의 pivot)이 발에서 떨어진 만큼. under: 몸 밑에 그려 몸을 가리지 않는다(사용자 2026-12-10 "캐릭터 측면을
//   돌때 캐릭터를 가려버리고"). k: 연 원본 크기에 곱하는 배율(없으면 1, 연 원본 크기). 무사 번개와 도깨비 불길은 맞은 몬스터 위에.
export const PASSIVE9 = {
  warrior: { name: '검신', fx: 'k_p9_warrior', under: true, dy: 0, kills: 12,
    desc: '9차 기술로 몬스터를 열두 마리 쓰러뜨릴 때마다 불꽃 검기가 몸을 휘감고, 방금 쓴 9차 기술을 곧바로 다시 쓸 수 있다' },
  rogue: { name: '그림자 분신', fx: 'k_p9_rogue', under: true, dx: -30, dy: 0, chance: 0.2, k: 0.5, cd: 1.5,
    desc: '기술의 일격이 치명타가 나면 20% 확률로 등 뒤에 그림자 분신이 나타나, 그 기술을 반의 위력으로 한 번 더 쓴다 (1.5초에 한 번)' },
  mage: { name: '마나 역류', fx: 'k_p9_mage', dy: -6, chance: 0.15, cd: 1.5,
    desc: '공격 기술을 쓸 때 15% 확률로 발밑에서 별빛 마력이 솟으며 그 기술의 재사용 대기가 곧바로 끝난다' },
  poet: { name: '생명의 샘', fx: 'k_p9_poet', under: true, k: 1.6, dy: -40, at: 0.4, heal: 0.3, cd: 30,
    desc: '체력이 40% 아래로 떨어지면 발밑에 맑은 샘물이 솟아 최대 체력의 30%를 곧바로 채운다 (30초에 한 번)' },
  archer: { name: '연사', fx: 'k_p9_archer', dx: 12, dy: -14, chance: 0.2, k: 0.6, cd: 1,
    desc: '공격 기술을 쓸 때 20% 확률로 분홍 기운이 터지며 같은 기술이 한 번 더 나간다 (60%)' },
  lancer: { name: '창룡의 기세', fx: 'k_p9_lancer', chance: 0.12, k: 0.5, cd: 0.6,
    desc: '기술에 맞은 몬스터에게 12% 확률로 노란 번개가 튀어, 그 몬스터와 둘레 한 칸에 그 일격의 반만큼 피해를 준다' },
  monk: { name: '기 폭발', fx: 'k_p9_monk', under: true, dy: -24, every: 8, k: 1,
    desc: '공격 기술을 여덟 번 쓸 때마다 몸에서 금빛 기가 터지고, 다음 공격 기술의 피해가 두 배가 된다' },
  magus: { name: '마력 과부하', fx: 'k_p9_magus', dx: 20, dy: -10, every: 4, k: 0.8, radius: 2, at: 0.35,
    desc: '공격 기술을 네 번 쓸 때마다 음양 구슬이 몸을 돌다 터져, 둘레 두 칸의 몬스터에게 그 기술 피해의 80%를 준다' },
  celestial: { name: '천인합일', fx: 'k_p9_celestial', under: true, dy: 0, every: 30, dur: 5, guard: 0.35,
    desc: '30초마다 발밑에 금빛 연화좌가 피어 5초 동안 받는 피해가 35% 준다' },
  dokkaebi: { name: '잔불', fx: 'k_p9_dokkaebi', n: 2, reach: 2, sec: 4, cd: 0.25,
    desc: '불타던(화상) 몬스터가 쓰러지면 도깨비 불길이 휘돌아, 두 칸 안의 몬스터 둘에게 옮겨 붙는다' },
  reaper: { name: '명부', fx: 'k_p9_reaper', dx: -20, dy: -12, at: 0.15, heal: 0.01, cd: 0.8,
    desc: '체력이 15% 아래로 떨어진 일반 몬스터는 기술에 맞는 순간 명부에 올라 쓰러지고, 거둔 혼이 돌아와 최대 체력의 1%를 채운다' },
};

// Spell tiers: a skill's name grows with its level, the way Baram's spells come in grades.
const FIRE = ['화염주', '화염주', '화영열주', '화영열주', '화열참주', '화열참주', '진 화열참주', '극진 화열참주'];
const tier = base => ['', '', ' 2차', ' 2차', ' 3차', ' 3차', ' 4차', ' 5차'].map(t => base + t);

// The spell tree follows the old game's 승급 (the site's list: 일반, then 1차 to 4차 승급).
// 일반 spells are on the cards from the start (opening by character level, req 1/6/12/18, as
// in D2 Survivors). A 승급 spell (promo: 1-4) joins the cards once the class has that 승급,
// which comes from conquering 쥐굴, 사슴굴, 흉가 and 도깨비굴 with it (PROMOS). Some spells
// grow into a higher 승급's spell of the same line (up: 백호참 → 극백호참): at 8단, with that
// 승급, at the next chest. Grown spells (evolved) are never on the cards and count as 8단 for
// reach; their damage grows as 5단 would. dmg is per hit at 1단. A spell's 단 can never pass
// (character level − req + 1).
export const SKILLS = {
  // 공통: 기원 — 누리, 대지, 바다 … 구름 (태양의기원 is the mage's 1차 승급 of its own).
  c_heal: { fxs: ['3', '4', '64', '32', '10', '42', '79', '79'], cls: 'all', req: 1, name: '누리의 기원', kind: 'heal', fx: '3', heal: 10, cd: 11,
    names: ['누리의 기원', '대지의 기원', '바다의 기원', '동해의 기원', '하늘의 기원', '천공의 기원', '구름의 기원', '구름의 기원'],
    desc: '이따금 체력을 회복한다' },

  // 전사 — 일반: 이중공격 계열(후면·측면·삼중·사중·오중은 이중공격의 단), 백호령 계열, 동귀어진, 건곤대나이
  w_slash: { cls: 'warrior', req: 1, name: '이중공격', kind: 'slash', fx: null, dmg: 12, cd: 0.8,
    names: ['이중공격', '이중공격', '후면 공격', '삼중공격', '측면 공격', '사중공격', '신검합일', '오중공격'],
    desc: '바라보는 앞 칸을 두 번 벤다. 단이 오르면 뒤(후면)와 양옆(측면)도 함께, 최대 다섯 번(오중)' },
  w_buff: { fxs: ['6', '6', '11', '11', '15', '15', '16', '16'], cls: 'warrior', req: 6, name: '백호령', kind: 'buff', buff: 'power', fx: '6',
    cd: 14, duration: 4, power: 0.4, names: ['백호령', '백호령', '검신검귀', '검신검귀', '대력검신', '대력검신', '대력검신', '대력검신'],
    desc: '잠시 공격력이 크게 오른다' },
  w_roar: { cls: 'warrior', req: 12, name: '동귀어진', kind: 'cleave', fx: '19', dmg: 60, cd: 6, depth: 1, stun: 1, scaleHp: 0.12,
    hpCost: 0.08, desc: '체력을 깎아 바치며 정면 한 칸의 몬스터에게 아주 큰 피해를 준다' },
  // 1차 승급
  w_tiger: { promo: 1, cls: 'warrior', req: 6, name: '백호참', kind: 'cleave', fx: '20', dmg: 20, cd: 2.6, radius: 0, scaleHp: 0.05,
    up: 'w_roar2', desc: '정면 한 칸을 크게 벤다. 4단부터 앞쪽 역삼각형으로 넓어진다. 체력이 높을수록 강하다' },
  // 2차 승급
  w_fly: { promo: 2, cls: 'warrior', req: 10, name: '어검술', kind: 'cleave', fx: '22', dmg: 16, cd: 2.4, depth: 2, max: 4,
    scaleHp: 0.04, desc: '검을 날려 앞쪽 ㅜ자 역삼각형(네 칸)의 몬스터 넷을 벤다' },
  w_jin: { promo: 2, cls: 'warrior', req: 10, name: '진백호령', kind: 'buff', buff: 'power', fx: '15', cd: 16, duration: 5, power: 0.8,
    desc: '백호의 힘이 깃들어, 잠시 공격력이 두 배 가까이 된다' },
  // 3차 승급
  w_howl: { promo: 3, cls: 'warrior', req: 14, name: '포효검황', kind: 'screen', fx: '25', dmg: 16, cd: 6, falloff: 0.08,
    desc: '포효와 함께 화면의 모든 몬스터를 친다. 한 칸 멀어질수록 8%씩 약하다' },
  w_sword: { promo: 3, cls: 'warrior', req: 14, name: '쇄혼비무', kind: 'slash', fx: '23', dmg: 14, cd: 1.4, dash: 4, hitsMax: 3,
    desc: '바라보는 쪽 네 칸 안의 몬스터에게 날아들어 앞뒤 양옆을 세 번 벤다' },
  w_chohon: { promo: 3, cls: 'warrior', req: 14, name: '초혼비무', kind: 'nova', fx: '24', dmg: 18, cd: 3, radius: 0,
    desc: '혼을 부르는 검무로 둘러싼 칸을 벤다' },
  // 4차 승급
  w_roar2: { promo: 4, cls: 'warrior', req: 18, evolved: true, name: '극백호참', kind: 'cleave', fx: '140', dmg: 24, cd: 3, radius: 0, max: 9,
    scaleHp: 0.08, desc: '백호참 8단 + 4차 승급. 앞쪽 역삼각형(아홉 칸)의 몬스터 아홉을 한꺼번에 벤다' },
  w_blood: { promo: 4, cls: 'warrior', req: 18, name: '혈겁만파', kind: 'screen', fx: '141', dmg: 20, cd: 5, curse: 3,
    desc: '피의 물결이 화면을 덮어 모든 몬스터를 치고 저주한다' },
  w_talm: { promo: 4, cls: 'warrior', req: 18, name: '탈명사식\'염', kind: 'strike', fx: '139', dmg: 44, cd: 3.5, range: 7, radius: 1,
    count: 1, hitAt: 0.3, shape: 'plus', strongest: true, desc: '불의 탈명사식. 가장 강한 몬스터(보스를 먼저)와 그 상하좌우를 불사른다' },
  w_ult: { cls: 'warrior', name: '건곤대나이', kind: 'ult', fx: '14', hpCost: 0.3,
    desc: '체력 30%와 마력을 모두 바쳐, 앞쪽 네 칸(폭 세 칸)의 적을 최대 체력에 비례한 일격으로 벤다' },

  // 도적 — 일반: 비영승보, 뇌진주(신수마법), 투명, 흡성대법, 분신, 필살검무
  // (도적 손질 2026-11-28: the 도적's first blow, one cut of 12 every 1.2 s, cleared a crowd at a fifth of a 전사's 이중공격 — two cuts)
  r_blink: { cls: 'rogue', req: 1, name: '비영승보', kind: 'blink', fx: null, dmg: 13, cd: 1.2, range: 4, count: 2,
    desc: '바라보는 쪽 네 칸 안의 몬스터 등 뒤로 순식간에 옮겨 가며 두 번 벤다' },
  r_bolt: { elem: 'thunder', fxs: ['31', '31', '38', '38', '46', '46', '48', '89'], cls: 'rogue', req: 1, name: '뇌진주', kind: 'spell', fx: '31',
    dmg: 12, cd: 1.8, range: 6, count: 1, names: tier('뇌진주'), up: 'r_storm', desc: '신수마법. 몬스터에게 번개를 떨어뜨린다' },
  r_stealth: { cls: 'rogue', req: 6, name: '투명', kind: 'buff', buff: 'stealth', fx: '36', cd: 10, duration: 5,
    desc: '5초 동안 모습을 감춰 몬스터가 놓치고 헤맨다. 잠시 다가간 뒤 가장 강한 기술로 암습해 3.5배로 치명타를 넣고, 이어 3초 동안 모든 공격이 배후 공격(피해 +50%)이 된다' },
  r_drain: { cls: 'rogue', req: 6, name: '흡성대법', kind: 'spell', fx: '49', dmg: 16, cd: 2.8, range: 5, count: 1,
    drain: 0.3, weakest: true, desc: '체력이 낮은 몬스터의 기운을 빨아들여 체력을 회복한다' },
  r_clone: { cls: 'rogue', req: 12, name: '분신', kind: 'buff', buff: 'power', fx: '33', cd: 14, duration: 4, power: 1,
    desc: '분신을 만들어 잠시 공격력이 두 배가 된다' },
  // 1차 승급
  r_dance: { promo: 1, cls: 'rogue', req: 6, name: '백호검무', kind: 'blink', fx: '52', dmg: 10, cd: 1.6, range: 5, count: 3,
    desc: '바라보는 쪽의 몬스터에게 날아들어 세 번 벤다' },
  // 2차 승급
  r_flysword: { promo: 2, cls: 'rogue', req: 10, name: '이기어검', kind: 'blink', fx: '53', dmg: 13, cd: 1.8, range: 5, count: 2,
    curse: 2, desc: '바라보는 쪽 다섯 칸 안의 몬스터 뒤로 날아들어 두 번 베고 저주를 건다' },
  r_budong: { promo: 2, cls: 'rogue', req: 10, name: '부동력', kind: 'buff', buff: 'guard', fx: '57', cd: 18, duration: 1.5,
    desc: '잠시 어떤 공격에도 꿈쩍하지 않는다' },
  // 3차 승급
  r_formless: { promo: 3, cls: 'rogue', req: 14, name: '무형검', kind: 'line', fx: '55', dmg: 15, cd: 1.8, depth: 4,
    desc: '보이지 않는 검이 바라보는 쪽 일렬 네 칸을 꿰뚫는다' },
  // 4차 승급
  r_heaven: { promo: 4, cls: 'rogue', req: 18, name: '파천검무', kind: 'line', fx: '144', dmg: 18, cd: 2, depth: 6, dash: true,
    desc: '바라보는 쪽 일렬 여섯 칸을 지나가며 모두 벤다' },
  r_storm: { promo: 4, cls: 'rogue', req: 18, evolved: true, name: '탈명사식\'뇌', kind: 'strike', fx: '143', dmg: 10, cd: 2, range: 6,
    radius: 1, count: 3, hitAt: 0.3, shape: 'plus', desc: '뇌진주 8단 + 4차 승급. 번개 세 줄기가 몬스터와 그 상하좌우를 친다' },
  r_bunhon: { promo: 4, cls: 'rogue', req: 18, name: '분혼경천', kind: 'screen', fx: '145', dmg: 10, cd: 7, stun: 1,
    desc: '혼을 흩어 하늘을 놀라게 한다. 화면의 모든 몬스터를 치고 잠시 멈춘다' },
  r_ult: { cls: 'rogue', name: '필살검무', kind: 'ult', fx: '43', hpCost: 0.2,
    desc: '체력 20%와 마력을 모두 써서, 네 칸 안의 모든 몬스터를 순식간에 베어 낸다' },

  // 주술사 — 일반: 신수마법(화염주·백열주), 화염주첨, 저주, 마비, 헬파이어
  m_fire: { elem: 'fire', fxs: ['7', '7', '12', '12', '92', '92', '96', '96'], cls: 'mage', req: 1, name: '화염주', kind: 'spell', fx: '7',
    dmg: 14, cd: 1.1, range: 7, count: 1, names: FIRE, up: 'm_fire3', desc: '신수마법. 가까운 몬스터를 불태운다' },
  m_ice: { elem: 'earth', fxs: ['29', '29', '51', '51', '49', '49', '56', '56'], cls: 'mage', req: 1, name: '백열주', kind: 'strike', fx: '29',
    dmg: 19, cd: 2.1, range: 7, radius: 0, count: 1, hitAt: 0.5, slow: 2, names: tier('백열주'), up: 'm_quake',
    desc: '신수마법. 백호의 땅 기운으로 몬스터를 치고 느리게 한다' },
  m_curse: { cls: 'mage', req: 6, name: '저주', kind: 'strike', fx: '84', dmg: 3, cd: 5, range: 7, radius: 1, count: 1,
    hitAt: 0.3, curse: 4, desc: '몬스터와 그 주위의 방어를 깎아 4초 동안 받는 피해가 40% 늘어난다' },
  m_fire4: { elem: 'fire', fxs: ['92', '92', '94', '94', '96', '96', '144', '144'], cls: 'mage', req: 1, name: "화염주'첨", kind: 'spell4', fx: '92',
    dmg: 10, cd: 2.2, range: 5, names: FIRE.map(n => n.replace(' ', '') + "'첨"), desc: '상하좌우 네 줄에서 가장 가까운 몬스터를 한꺼번에 태운다(사정거리가 짧다)' },
  m_para: { cls: 'mage', req: 12, name: '마비', kind: 'strike', fx: '85', dmg: 4, cd: 4.5, range: 7, radius: 1, count: 1,
    hitAt: 0.2, stun: 2, desc: '몬스터와 그 주위를 마비시켜 잠시 움직이지 못하게 한다' },
  // 1차 승급
  m_sun: { promo: 1, cls: 'mage', req: 6, name: '태양의 기원', kind: 'heal', fx: '93', heal: 18, cd: 13, mana: 0.3,
    desc: '태양의 기운으로 체력을 크게 회복하고 마력도 조금 채운다' },
  // 2차 승급
  m_sammae: { promo: 2, cls: 'mage', req: 10, name: '삼매진화', kind: 'spell4', fx: '94', dmg: 22, cd: 3, range: 6, pierce: true,
    desc: '상하좌우 네 줄로 헬파이어를 쏘아 줄 위를 모두 태운다' },
  m_hoche: { promo: 2, cls: 'mage', req: 10, name: '호체주술', kind: 'buff', buff: 'shield', fx: '95', cd: 15, duration: 4,
    desc: '주술로 몸을 감싸 잠시 받는 피해를 절반으로 줄인다' },
  // 3차 승급
  m_quake: { promo: 3, cls: 'mage', req: 14, evolved: true, name: '지폭지술', kind: 'screen', fx: '96', dmg: 14, cd: 5, slow: 2,
    desc: '백열주 8단 + 3차 승급. 땅이 터지며 화면의 모든 몬스터를 치고 느리게 한다' },
  m_magi: { promo: 3, cls: 'mage', req: 14, name: '마기지체', kind: 'buff', buff: 'haste', fx: '98', cd: 14, duration: 4,
    desc: '마기를 몸에 둘러, 잠시 모든 마법이 1.6배 빨리 돈다' },
  m_nodo: { promo: 3, cls: 'mage', req: 14, name: '노도성황', kind: 'screen', fx: '97', dmg: 6, cd: 8, stun: 1.2,
    desc: '노한 물결이 화면의 모든 몬스터를 치고 잠시 멈춘다' },
  // 4차 승급
  m_fire3: { promo: 4, cls: 'mage', req: 18, evolved: true, name: '폭류유성', kind: 'screen', fx: '148', dmg: 12, cd: 4,
    desc: '화염주 8단 + 4차 승급. 유성이 쏟아져 화면의 모든 몬스터를 친다' },
  m_talm: { promo: 4, cls: 'mage', req: 18, name: '탈명사식\'지', kind: 'strike', fx: '147', dmg: 26, cd: 3.5, range: 7, radius: 1,
    count: 2, hitAt: 0.3, shape: 'plus', desc: '땅의 탈명사식. 몬스터 둘과 그 상하좌우를 땅에서 터뜨린다' },
  m_ult: { cls: 'mage', name: '헬파이어', kind: 'ult', fx: '92', shield: 5,
    desc: '마력을 모두 써서 화면의 몬스터를 불사르고, 5초 동안 받는 피해를 절반으로 줄이는 보호막을 두른다' },

  // 도사 — 일반: 신수마법(자무주), 차폐, 소혼강신, 지진, 금강불체, 태양의희원
  p_orb: { elem: 'water', fxs: ['31', '31', '38', '38', '46', '46', '48', '89'], cls: 'poet', req: 1, name: '자무주', kind: 'spell', fx: '31',
    dmg: 11, cd: 1.2, range: 7, count: 1, names: tier('자무주'), desc: '신수마법. 현무의 물 기운으로 몬스터를 친다' },
  p_summon: { cls: 'poet', req: 1, name: '소혼강신', kind: 'summon', fx: null, dmg: 8, cd: 9, count: 1, duration: 9,
    allies: ['3013', '3012', '1022', '1023'], beasts: [null, null, 'jinmyo', 'saryeong', 'heukhwa', 'kurakan', 'garuda', 'ganesha'],
    desc: '불여우와 맹수를 불러 함께 싸우게 한다. 3단부터는 괴수(진묘수, 사령웅, 흑화랑, 쿠라칸, 가루다, 가네샤)를 부른다' },
  p_barrier: { cls: 'poet', req: 6, name: '차폐', kind: 'aura', fx: '25', dmg: 3, cd: 0.8,
    desc: '바로 옆 칸의 몬스터가 공격하지 못하게 막고 조금씩 상하게 한다' },
  p_quake: { cls: 'poet', req: 12, name: '지진', kind: 'strike', fx: '123', dmg: 14, cd: 3.6, range: 6, radius: 1, count: 1,
    hitAt: 0.3, shape: 'plus', up: 'p_break', desc: '몬스터와 그 상하좌우(+자)를 흔든다. 단이 오를수록 길어진다' },
  p_guard: { cls: 'poet', req: 18, name: '금강불체', kind: 'buff', buff: 'guard', fx: '126', cd: 16, duration: 2,
    desc: '잠시 어떤 공격도 받지 않는 몸이 된다' },
  // 1차 승급
  p_baekho: { promo: 1, cls: 'poet', req: 6, name: '백호의희원', kind: 'heal', fx: '130', heal: 20, cd: 12,
    desc: '백호의 힘으로 체력을 크게 회복한다' },
  // 2차 승급
  p_reflect: { promo: 2, cls: 'poet', req: 10, name: '반탄공', kind: 'buff', buff: 'reflect', fx: '132', cd: 12, duration: 4,
    desc: '잠시 때린 몬스터에게 받은 피해의 세 배를 되돌린다' },
  p_spirit: { promo: 2, cls: 'poet', req: 10, name: '신령의기원', kind: 'heal', fx: '131', heal: 22, cd: 14, shieldT: 3, up: 'p_phoenix',
    desc: '체력을 크게 회복하고 3초 동안 받는 피해를 절반으로 줄인다' },
  // 3차 승급
  p_aegis: { promo: 3, cls: 'poet', req: 14, name: '신령지익진', kind: 'buff', buff: 'shield', fx: '135', cd: 14, duration: 5,
    desc: '진을 펼쳐 잠시 받는 피해를 절반으로 줄인다' },
  p_wave: { promo: 3, cls: 'poet', req: 14, name: '파력무참진', kind: 'nova', fx: '134', dmg: 12, cd: 1.8, radius: 1,
    desc: '발밑에 진을 펼쳐 둘레 두 칸 안의 몬스터를 친다' },
  // 4차 승급
  p_phoenix: { promo: 4, cls: 'poet', req: 18, evolved: true, name: '봉황의기원', kind: 'heal', fx: '150', heal: 30, cd: 12, guard: 1.5,
    desc: '신령의기원 8단 + 4차 승급. 봉황이 날아올라 체력을 크게 채우고 잠시 어떤 공격도 받지 않는다' },
  p_break: { promo: 4, cls: 'poet', req: 18, evolved: true, name: '귀염추혼소', kind: 'screen', fx: '120', dmg: 12, cd: 5, curse: 4,
    desc: '지진 8단 + 4차 승급. 화면의 모든 몬스터에 혼마술을 걸어 받는 피해를 늘리고 친다' },
  p_talm: { promo: 4, cls: 'poet', req: 18, name: '탈명사식\'풍', kind: 'strike', fx: '24', dmg: 22, cd: 3.5, range: 7, radius: 1,
    count: 2, hitAt: 0.3, shape: 'plus', desc: '바람의 탈명사식. 몬스터 둘과 그 상하좌우를 휩쓴다' },
  p_ult: { cls: 'poet', name: '태양의희원', kind: 'ult', fx: '124', guard: 3,
    desc: '마력을 모두 써서 체력을 가득 회복하고, 3초 동안 어떤 공격도 받지 않는다' },

  // 5차~7차 승급: today's client's skills (the 신화 기술능력부여 lists by class; 8차·9차 left out:
  // 흑룡광참, 멸화의검, 뇌격구, 섬광 … are 8차). Which of 5·6·7차 each was is not listed, so they
  // stand by strength. The 7차 skills show today's effects.
  w_rush: { promo: 5, cls: 'warrior', req: 21, name: '회선돌격', kind: 'line', fx: '22', dmg: 22, cd: 2.2, depth: 5,
    desc: '회오리치며 바라보는 쪽 일렬 다섯 칸을 꿰뚫는다' },
  w_stone: { promo: 5, cls: 'warrior', req: 21, name: '석갑', kind: 'buff', buff: 'shield', fx: '21', cd: 15, duration: 4,
    desc: '몸을 돌처럼 굳혀 잠시 받는 피해가 절반이 된다' },
  w_dragon: { promo: 6, cls: 'warrior', req: 24, name: '황룡승천', kind: 'nova', fx: '140', dmg: 30, cd: 4, radius: 2,
    desc: '황룡이 솟구쳐 둘레 두 칸 안의 몬스터를 모두 친다' },
  w_frenzy: { promo: 6, cls: 'warrior', req: 24, name: '광폭', kind: 'buff', buff: 'power', fx: '25', cd: 18, duration: 5, power: 1,
    desc: '광폭해져 잠시 공격력이 두 배가 된다' },
  w_thunder: { promo: 7, cls: 'warrior', req: 27, name: '천둥낙뢰', kind: 'screen', fx: '141', modern: 'new_w_talm', dmg: 34, cd: 7,
    stun: 0.8, falloff: 0.04, desc: '하늘에서 천둥이 떨어져 화면의 모든 몬스터를 치고 잠시 멈추게 한다' },
  w_flash: { promo: 7, cls: 'warrior', req: 27, name: '섬광일섬', kind: 'line', fx: '139', modern: 'new_w_blood', dmg: 40, cd: 3, depth: 8,
    desc: '빛처럼 한 번 베어 바라보는 쪽 일렬 여덟 칸을 가른다' },
  r_venom: { promo: 5, cls: 'rogue', req: 21, name: '맹독표창', kind: 'spell', fx: '53', dmg: 14, cd: 1.6, range: 7, count: 3, curse: 3,
    desc: '독 묻은 표창 셋을 던져 맞은 몬스터가 받는 피해를 늘린다' },
  r_phantom: { promo: 5, cls: 'rogue', req: 21, name: '환영분신', kind: 'buff', buff: 'power', fx: '51', cd: 16, duration: 5, power: 0.8,
    desc: '환영 분신이 함께 싸워 잠시 공격력이 크게 오른다' },
  r_shuriken: { promo: 6, cls: 'rogue', req: 24, name: '묵마십자수리검', kind: 'strike', fx: '145', dmg: 22, cd: 2.8, range: 6, radius: 2,
    count: 2, hitAt: 0.3, shape: 'plus', desc: '거대한 십자 수리검이 몬스터 둘과 그 상하좌우 두 칸을 친다' },
  r_hidden: { promo: 6, cls: 'rogue', req: 24, name: '은형참절도', kind: 'blink', fx: '144', dmg: 16, cd: 1.8, range: 5, count: 4,
    desc: '모습을 감춘 채 바라보는 쪽 몬스터에게 날아들어 네 번 벤다' },
  r_bloom: { promo: 7, cls: 'rogue', req: 27, name: '화무십일홍', kind: 'screen', fx: '145', modern: 'new_r_storm', dmg: 34, cd: 6.5,
    falloff: 0.04, desc: '꽃잎처럼 흩날리는 검기가 화면의 모든 몬스터를 벤다' },
  r_kill: { promo: 7, cls: 'rogue', req: 27, name: '대살격', kind: 'cleave', fx: '144', modern: 'new_r_heaven', dmg: 40, cd: 3,
    radius: 0, max: 9, desc: '앞쪽 역삼각형(아홉 칸)의 몬스터를 단숨에 벤다' },
  m_frost: { promo: 5, cls: 'mage', req: 21, name: '서리한파', kind: 'screen', fx: '96', dmg: 18, cd: 5, slow: 3,
    desc: '서리 바람이 화면을 덮어 모든 몬스터를 치고 느리게 한다' },
  m_wisdom: { promo: 5, cls: 'mage', req: 21, name: '술사의지혜', kind: 'buff', buff: 'haste', fx: '98', cd: 16, duration: 6,
    desc: '지혜가 깨어 잠시 기술을 훨씬 빨리 쓴다' },
  m_desert: { promo: 6, cls: 'mage', req: 24, name: '열사지대', kind: 'strike', fx: '148', dmg: 20, cd: 3.5, range: 7, radius: 2, count: 1,
    hitAt: 0.3, curse: 3, desc: '불타는 모래땅을 펼쳐 넓은 곳을 태우고 받는 피해를 늘린다' },
  m_twin: { promo: 6, cls: 'mage', req: 24, name: '천뢰마옥쌍구', kind: 'spell', fx: '89', dmg: 22, cd: 2, range: 7, count: 3,
    desc: '천뢰의 구슬 셋이 가까운 몬스터 셋을 친다' },
  m_cross: { promo: 7, cls: 'mage', req: 27, name: '십자소상파환겁', kind: 'strike', fx: '147', modern: 'new_m_talm', dmg: 34, cd: 4,
    range: 8, radius: 3, count: 2, hitAt: 0.35, shape: 'plus', desc: '거대한 십자 불꽃이 몬스터 둘과 그 상하좌우 세 칸을 태운다' },
  m_inferno: { promo: 7, cls: 'mage', req: 27, name: '염화지옥', kind: 'screen', fx: '148', modern: 'new_m_fire3', dmg: 38, cd: 7,
    falloff: 0.03, desc: '지옥의 불길이 화면의 모든 몬스터를 태운다' },
  p_judge: { promo: 5, cls: 'poet', req: 21, name: '천벌', kind: 'strike', fx: '149', dmg: 18, cd: 2.5, range: 7, radius: 1, count: 3,
    hitAt: 0.3, desc: '하늘의 벌이 몬스터 셋과 그 둘레에 떨어진다' },
  p_wargod: { promo: 5, cls: 'poet', req: 21, name: '무신의가호', kind: 'buff', buff: 'power', fx: '132', cd: 16, duration: 6, power: 0.6,
    desc: '무신의 가호로 잠시 공격력이 오른다' },
  p_burst: { promo: 6, cls: 'poet', req: 24, name: '천광폭기', kind: 'spell', fx: '131', dmg: 18, cd: 2.2, range: 7, count: 4,
    desc: '하늘빛이 터지며 가까운 몬스터 넷을 친다' },
  p_realm: { promo: 6, cls: 'poet', req: 24, name: '선인의영역', kind: 'heal', fx: '135', heal: 30, cd: 13, guard: 1.5,
    desc: '선인의 영역을 펼쳐 크게 회복하고 잠시 공격을 받지 않는다' },
  p_bagua: { promo: 7, cls: 'poet', req: 27, name: '천신팔괘진', kind: 'screen', fx: '134', dmg: 30, cd: 6,
    falloff: 0.04, desc: '팔괘진을 펼쳐 화면의 모든 몬스터를 친다' },
  p_dragongod: { promo: 7, cls: 'poet', req: 27, name: '용신의가호', kind: 'buff', buff: 'shield', fx: '150', modern: 'new_p_phoenix',
    cd: 15, duration: 6, desc: '용신의 가호로 오래 받는 피해가 절반이 된다' },

  // 8차·9차 승급: today's client's own (the 8차 비급 list at 습득레벨 800-850, the 9차 list at 900),
  // three a class each; each 9차 ends in the class's 궁극기 with today's effect.
  w_blackdragon: { promo: 8, cls: 'warrior', req: 30, name: '흑룡광참', kind: 'nova', fx: '141', dmg: 32, cd: 2.4, radius: 1,
    desc: '검은 용의 칼바람이 몸 둘레를 휘감아 벤다' },
  w_sentence: { promo: 8, cls: 'warrior', req: 30, name: '사형선고', kind: 'strike', fx: '20', dmg: 28, cd: 3.5, range: 6, radius: 1,
    count: 1, hitAt: 0.3, stun: 2, desc: '몬스터와 그 둘레에 사형을 선고해 붙잡아 두고 벤다' },
  w_dawn: { promo: 8, cls: 'warrior', req: 30, name: '조광', kind: 'buff', buff: 'power', fx: '21', cd: 18, duration: 6, power: 1.2,
    desc: '아침 햇살 같은 기세로 잠시 공격력이 두 배를 넘는다' },
  w_swords: { promo: 9, cls: 'warrior', req: 33, name: '호기어검', kind: 'spell', fx: '22', dmg: 30, cd: 1.5, range: 7, count: 4,
    desc: '떠도는 검 넷이 가까운 몬스터 넷을 쉼 없이 벤다' },
  w_advance: { promo: 9, cls: 'warrior', req: 33, name: '압도적진격', kind: 'line', fx: '139', dmg: 42, cd: 3, depth: 6,
    desc: '압도적인 기세로 바라보는 쪽 일렬 여섯 칸을 짓밟는다' },
  w_myriad: { promo: 9, cls: 'warrior', req: 33, name: '만검귀종', kind: 'screen', fx: '141', modern: 'new_w_roar2', dmg: 62, cd: 9,
    falloff: 0.03, desc: '궁극기. 만 개의 검이 화면의 모든 몬스터를 벤다' },
  r_flamesword: { promo: 8, cls: 'rogue', req: 30, name: '멸화의검', kind: 'blink', fx: '144', dmg: 30, cd: 1.6, range: 5, count: 2,
    desc: '불꽃을 두른 검으로 바라보는 쪽 몬스터에게 날아들어 두 번 벤다' },
  r_shadowstar: { promo: 8, cls: 'rogue', req: 30, name: '그림자표창', kind: 'spell', fx: '53', dmg: 24, cd: 1.4, range: 7, count: 3,
    desc: '그림자 표창 셋을 던져 가까운 몬스터 셋을 맞힌다' },
  r_shadowclone: { promo: 8, cls: 'rogue', req: 30, name: '그림자분신', kind: 'buff', buff: 'power', fx: '33', cd: 18, duration: 6, power: 1,
    desc: '그림자 분신이 함께 싸워 잠시 공격력이 두 배가 된다' },
  r_bloodslash: { promo: 9, cls: 'rogue', req: 33, name: '묵혈파광참', kind: 'cleave', fx: '145', dmg: 42, cd: 2.6, radius: 0, max: 9,
    curse: 3, desc: '검은 피의 빛으로 앞쪽 역삼각형을 베고 받는 피해를 늘린다' },
  r_chainstar: { promo: 9, cls: 'rogue', req: 33, name: "묵마수리검'쇄", kind: 'strike', fx: '145', dmg: 30, cd: 3, range: 6, radius: 2,
    count: 3, hitAt: 0.3, shape: 'plus', desc: '사슬 수리검 셋이 몬스터와 그 상하좌우 두 칸을 휘감는다' },
  r_gale: { promo: 9, cls: 'rogue', req: 33, name: '질풍난무', kind: 'screen', fx: '144', modern: 'new_r_bunhon', dmg: 62, cd: 9,
    falloff: 0.03, desc: '궁극기. 질풍처럼 화면을 누비며 모든 몬스터를 벤다' },
  m_thunderball: { promo: 8, cls: 'mage', req: 30, name: '뇌격구', kind: 'spell', fx: '89', dmg: 34, cd: 1.6, range: 7, count: 2,
    desc: '번개 구슬 둘이 가까운 몬스터 둘을 지진다' },
  m_shift: { promo: 8, cls: 'mage', req: 30, name: '이형환위', kind: 'blink', fx: '98', dmg: 24, cd: 2, range: 5, count: 1,
    desc: '바라보는 쪽 몬스터 너머로 몸을 옮기며 친다' },
  m_coldveil: { promo: 8, cls: 'mage', req: 30, name: '한랭장막', kind: 'screen', fx: '96', dmg: 20, cd: 7, slow: 3, stun: 0.6,
    desc: '차가운 장막이 화면을 덮어 모든 몬스터를 얼리고 느리게 한다' },
  m_gale: { promo: 9, cls: 'mage', req: 33, name: '회선격풍', kind: 'strike', fx: '24', dmg: 34, cd: 2.4, range: 7, radius: 2, count: 2,
    hitAt: 0.3, desc: '회오리바람 둘이 몬스터와 그 둘레 두 칸을 찢는다' },
  m_shards: { promo: 9, cls: 'mage', req: 33, name: '서리파편', kind: 'spell', fx: '96', dmg: 22, cd: 1.5, range: 7, count: 5,
    desc: '서리 파편 다섯이 가까운 몬스터 다섯을 꿰뚫는다' },
  m_kalpa: { promo: 9, cls: 'mage', req: 33, name: '겁화', kind: 'screen', fx: '148', modern: 'new_raid_fire', dmg: 66, cd: 9,
    falloff: 0.03, desc: '궁극기. 세상을 태우는 겁화가 화면의 모든 몬스터를 삼킨다' },
  p_flash: { promo: 8, cls: 'poet', req: 30, name: '섬광', kind: 'spell', fx: '131', dmg: 28, cd: 1.6, range: 7, count: 2, drain: 0.15,
    desc: '섬광이 몬스터 둘을 치고 그 빛으로 체력을 조금 되찾는다' },
  p_bind: { promo: 8, cls: 'poet', req: 30, name: '결박', kind: 'strike', fx: '117', dmg: 18, cd: 4, range: 7, radius: 1, count: 2,
    hitAt: 0.3, stun: 2.5, desc: '몬스터 둘과 그 둘레를 묶어 움직이지 못하게 한다' },
  p_warmth: { promo: 8, cls: 'poet', req: 30, name: '신의온기', kind: 'heal', fx: '125', heal: 34, cd: 12,
    desc: '신의 온기로 체력을 크게 회복한다' },
  p_thunderbomb: { promo: 9, cls: 'poet', req: 33, name: '폭렬천뢰탄', kind: 'line', fx: '149', dmg: 36, cd: 2.2, depth: 6,
    desc: '천뢰탄이 바라보는 쪽 일렬 여섯 칸을 터뜨리며 퍼진다' },
  p_skyspirit: { promo: 9, cls: 'poet', req: 33, name: '천신의기운', kind: 'heal', fx: '135', heal: 30, cd: 12, mana: 0.4,
    desc: '천신의 기운이 체력과 마력을 함께 채운다' },
  p_taiji: { promo: 9, cls: 'poet', req: 33, name: '태극팔괘진', kind: 'screen', fx: '134', modern: 'new_p_talm', dmg: 58, cd: 9,
    falloff: 0.03, desc: '궁극기. 태극팔괘진이 화면의 모든 몬스터를 짓누른다' },

  // 대격변: the rest of the original lists (oldbaram skill list, with each skill's own picture),
  // beside the ones already here as another skill's 단 (신검합일, 검신검귀, 대력검신, 후면·측면).
  c_kick: { cls: 'all', req: 3, name: '금강퇴', kind: 'cleave', fx: '137', dmg: 11, cd: 1.6, radius: 0,
    desc: '누구나 배우는 발차기. 정면 한 칸을 걷어찬다' },
  w_bless: { cls: 'warrior', req: 5, name: '신의축복', kind: 'buff', buff: 'shield', fx: 'k_w_bless', cd: 14, duration: 3,
    desc: '신의 축복으로 잠시 받는 피해가 절반이 된다' },
  w_lion: { cls: 'warrior', req: 16, name: '사자후', kind: 'screen', fx: '25', dmg: 7, cd: 9, stun: 1.2, falloff: 0.05,
    desc: '사자처럼 울부짖어 화면의 몬스터를 잠시 얼어붙게 한다' },
  w_ungong: { promo: 4, cls: 'warrior', req: 18, name: '운공체식', kind: 'heal', fx: '138', heal: 26, cd: 15, mana: 0.5,
    desc: '기를 돌려 체력과 마력을 크게 되찾는다' },
  r_muyoung: { cls: 'rogue', req: 4, name: '무영보법', kind: 'blink', fx: '33', dmg: 8, cd: 1.1, range: 3, count: 1,
    desc: '그림자 없는 걸음으로 바라보는 쪽 세 칸 안의 몬스터에게 붙어 벤다' },
  r_nuri: { cls: 'rogue', req: 8, name: '누리의힘', kind: 'buff', buff: 'power', fx: '29', cd: 15, duration: 4, power: 0.5,
    desc: '누리의 힘을 빌려 잠시 공격력이 절반 오른다' },
  r_forget: { cls: 'rogue', req: 10, name: '망각', kind: 'strike', fx: '86', dmg: 4, cd: 5, range: 6, radius: 1, count: 1,
    hitAt: 0.2, stun: 1.5, desc: '몬스터와 그 주위가 싸우던 것을 잊고 잠시 멈춰 선다' },
  r_jiok: { promo: 3, cls: 'rogue', req: 14, name: '지옥무영', kind: 'screen', fx: '98', dmg: 15, cd: 5.5, falloff: 0.06,
    desc: '지옥의 그림자가 화면을 휩쓸어 모든 몬스터를 벤다' },
  r_gimun: { promo: 3, cls: 'rogue', req: 14, name: '기문방술', kind: 'buff', buff: 'shield', fx: '57', cd: 13, duration: 3.5,
    desc: '기문의 진법으로 몸을 감춰 잠시 받는 피해가 절반이 된다' },
  r_gaehyeol: { promo: 4, cls: 'rogue', req: 18, name: '개혈체식', kind: 'heal', fx: '142', heal: 22, cd: 14, mana: 0.4,
    desc: '혈도를 열어 체력과 마력을 되찾는다' },
  m_gongryeok: { cls: 'mage', req: 3, name: '공력증강', kind: 'heal', fx: '78', heal: 4, cd: 14, mana: 0.5,
    desc: '공력을 끌어올려 마력을 절반 채운다' },
  m_arm: { cls: 'mage', req: 8, name: '무장', kind: 'buff', buff: 'power', fx: '61', cd: 16, duration: 5, power: 0.45,
    desc: '무기에 주술을 걸어 잠시 공격력이 오른다' },
  m_toema: { cls: 'mage', req: 9, name: '퇴마주', kind: 'spell', fx: '81', dmg: 12, cd: 2, range: 6, count: 2,
    desc: '마를 물리치는 주문으로 가까운 몬스터 둘을 친다' },
  m_poison: { cls: 'mage', req: 10, name: '중독', kind: 'strike', fx: '83', dmg: 6, cd: 4, range: 7, radius: 1, count: 1,
    hitAt: 0.3, curse: 4, slow: 2, desc: '독을 퍼뜨려 몬스터와 그 주위를 느리게 하고 받는 피해를 늘린다' },
  m_despair: { cls: 'mage', req: 14, name: '절망', kind: 'strike', fx: '86', dmg: 5, cd: 6, range: 7, radius: 2, count: 1,
    hitAt: 0.3, curse: 5, desc: '넓은 곳에 절망을 드리워 오래 받는 피해를 늘린다' },
  m_chaos: { cls: 'mage', req: 16, name: '혼돈', kind: 'screen', fx: '121', dmg: 8, cd: 8, stun: 1,
    desc: '혼돈에 빠뜨려 화면의 몬스터를 잠시 멈추게 한다' },
  m_manpa: { promo: 4, cls: 'mage', req: 18, name: '만파지독', kind: 'screen', fx: '84', dmg: 18, cd: 5.5, curse: 3, slow: 2,
    desc: '만 갈래 독이 화면을 덮어 모든 몬스터를 치고 느리게 하며 피해를 늘린다' },
  m_sage: { promo: 4, cls: 'mage', req: 18, name: '현자의기원', kind: 'heal', fx: '146', heal: 28, cd: 14, mana: 0.6,
    desc: '현자의 기원으로 체력과 마력을 크게 회복한다' },
  p_toema: { cls: 'poet', req: 4, name: '퇴마주', kind: 'spell', fx: '81', dmg: 10, cd: 1.8, range: 6, count: 1,
    desc: '마를 물리치는 주문으로 가까운 몬스터를 친다' },
  p_protect: { cls: 'poet', req: 8, name: '보호', kind: 'buff', buff: 'shield', fx: '77', cd: 15, duration: 3,
    desc: '보호의 주문으로 잠시 받는 피해가 절반이 된다' },
  p_pahon: { cls: 'poet', req: 9, name: '파혼술', kind: 'strike', fx: '117', dmg: 6, cd: 4.5, range: 6, radius: 1, count: 1,
    hitAt: 0.3, stun: 1.5, desc: '혼을 흩어 몬스터와 그 주위를 잠시 멈추게 한다' },
  p_sky: { cls: 'poet', req: 10, name: '천공의희원', kind: 'heal', fx: '111', heal: 16, cd: 10,
    desc: '하늘의 기운으로 체력을 회복한다' },
  p_weaken: { cls: 'poet', req: 14, name: '무력화', kind: 'strike', fx: '127', dmg: 6, cd: 6, range: 7, radius: 2, count: 1,
    hitAt: 0.3, curse: 5, desc: '넓은 곳의 몬스터를 무력하게 해 받는 피해를 늘린다' },
  p_life: { cls: 'poet', req: 16, name: '생명의기원', kind: 'heal', fx: '125', heal: 28, cd: 15,
    desc: '생명의 기원으로 체력을 크게 회복한다' },
  p_baekho2: { promo: 3, cls: 'poet', req: 14, name: "백호의희원'첨", kind: 'heal', fx: '133', heal: 26, cd: 11, guard: 1,
    desc: '백호의희원의 더 높은 단. 크게 회복하고 1초 동안 공격을 받지 않는다' },

  // 바람의나라 연's own spells, each with its effect, icon and sound out of 연's client (fx k_<id>):
  // more shapes for every class — a sword rain on a spot, a pulling chain, a shuriken spread,
  // twin cuts, a meteor, a blast that shoves, a thunder cloud, roots, a phoenix's flight ...
  w_jinseom: { promo: 1, cls: 'warrior', req: 8, name: '진섬격', kind: 'cleave', fx: '20', dmg: 17, cd: 2.6, depth: 2, max: 4,
    desc: '앞쪽 두 칸의 몬스터를 크게 벤다' },
  w_bigeom: { promo: 2, cls: 'warrior', req: 10, name: '비검술', kind: 'strike', fx: '22', dmg: 15, cd: 2.6, range: 6, radius: 1, count: 1,
    desc: '날아드는 검으로 대상과 그 주위의 몬스터를 벤다' },
  w_roar3: { promo: 3, cls: 'warrior', req: 14, name: "동귀어진'첨", kind: 'cleave', fx: '19', dmg: 72, cd: 7, depth: 1, stun: 1, scaleHp: 0.14,
    hpCost: 0.1, desc: '많은 체력을 바쳐 정면 한 칸의 몬스터에게 치명적인 피해를 주고 잠시 기절시킨다' },
  w_chohonjin: { promo: 6, cls: 'warrior', req: 24, name: '초혼진무', kind: 'nova', fx: '24', dmg: 26, cd: 4.5, radius: 2,
    desc: '사슬로 주위의 몬스터를 휘감아 피해를 준다' },
  r_pajin: { promo: 1, cls: 'rogue', req: 8, name: '파진표창', kind: 'spell', fx: '53', dmg: 9, cd: 1.8, range: 6, count: 3,
    desc: '표창을 여러 개 던져 가까운 몬스터들을 맞힌다' },
  r_pilgeom: { promo: 5, cls: 'rogue', req: 21, name: '필살검강', kind: 'line', fx: '22', dmg: 24, cd: 2.4, depth: 5,
    desc: '유형화한 검기로 앞쪽 한 줄의 몬스터를 가른다' },
  r_suhyo: { promo: 5, cls: 'rogue', req: 21, name: '수효도검', kind: 'nova', fx: '24', dmg: 20, cd: 2.6, radius: 1,
    desc: '잠재력을 터뜨려 좌우의 몬스터를 한꺼번에 벤다' },
  r_amsal: { promo: 6, cls: 'rogue', req: 24, name: '암살', kind: 'strike', fx: '145', dmg: 60, cd: 5, range: 6, radius: 0, count: 1,
    desc: '연막 속에서 한 몬스터의 급소를 찔러 아주 큰 피해를 준다' },
  m_cheonggi: { promo: 2, cls: 'mage', req: 10, name: '청기폭렬', kind: 'strike', fx: '68', dmg: 16, cd: 2.6, range: 6, radius: 1, count: 1,
    desc: '푸른 기운을 터뜨려 대상과 그 주위의 몬스터에게 피해를 준다' },
  m_seongryeo: { promo: 3, cls: 'mage', req: 14, name: '성려멸주', kind: 'strike', fx: '148', dmg: 24, cd: 3.2, range: 7, radius: 1, count: 1,
    desc: '대상에게 운석을 떨어뜨려 주위까지 피해를 준다' },
  m_hyeongsang: { promo: 4, cls: 'mage', req: 18, name: '형상기억', kind: 'nova', fx: '148', dmg: 22, cd: 4, radius: 2,
    desc: '큰 폭발을 일으켜 주위의 몬스터에게 피해를 준다' },
  m_jiokchak: { promo: 6, cls: 'mage', req: 24, name: '지옥착화', kind: 'strike', fx: '147', dmg: 30, cd: 3, range: 7, radius: 1, count: 1,
    curse: 3, desc: '지옥의 흑염으로 대상을 불살라 피해를 주고 받는 피해를 늘린다' },
  p_jiroe: { promo: 2, cls: 'poet', req: 10, name: '지뢰진', kind: 'strike', fx: '131', dmg: 14, cd: 2.4, range: 6, radius: 1, count: 1,
    desc: '대상과 그 주위의 몬스터에게 피해를 준다' },
  p_noejeon: { promo: 3, cls: 'poet', req: 14, name: '뇌전운무', kind: 'spell', fx: '89', dmg: 14, cd: 2.6, range: 6, count: 3,
    desc: '벼락을 품은 구름을 불러 주위의 몬스터에게 벼락을 내린다' },
  p_daeseon: { promo: 4, cls: 'poet', req: 18, name: '대선지법', kind: 'screen', fx: '134', dmg: 12, cd: 6, slow: 2,
    desc: '화면의 몬스터 모두에게 피해를 주고 혼을 어지럽혀 느리게 한다' },
  p_geomok: { promo: 5, cls: 'poet', req: 21, name: '거목재생', kind: 'strike', fx: '115', dmg: 20, cd: 3, range: 6, radius: 2, count: 1,
    stun: 1, desc: '거대한 나무뿌리로 대상과 주위의 몬스터를 묶고 피해를 준다' },
  p_bonghwang: { promo: 5, cls: 'poet', req: 21, name: '봉황신법', kind: 'line', fx: '150', dmg: 22, cd: 2.4, depth: 5,
    desc: '봉황 형태의 불꽃이 앞으로 날아가며 몬스터를 태운다' },
  p_cheonseon: { promo: 6, cls: 'poet', req: 24, name: '천선파동', kind: 'nova', fx: '135', dmg: 24, cd: 4, radius: 2,
    desc: '하늘의 이치를 담은 마법진을 펼쳐 주위의 몬스터를 공격한다' },
  p_daejijin: { promo: 7, cls: 'poet', req: 27, name: '대지진', kind: 'screen', fx: '134', dmg: 34, cd: 7,
    desc: '거대한 지진을 일으켜 화면의 몬스터 모두에게 피해를 준다' },

  // 궁사 (바람의나라 연 Job_6): its own skill list (Skills_Player 2061xxxx 일반, 2062xxxx 승급), each with
  // the effect, icon and sound of that 연 record (fx k_<id>, tools/yeon_archer_skills.json). 연's
  // 1차~6차 tiers are its own (명궁·현궁·진탄·심안·신궁·천궁); 연 has no 7차~9차 for the 궁사, so those
  // take its remaining 일반 techniques (연폭화살, 독수리소환, 신궁합일 ...). The fx here is only the
  // old effect a build without 연's resources falls back to.
  a_shot: { cls: 'archer', req: 1, name: '활쏘기', kind: 'spell', fx: '53', dmg: 15, cd: 0.75, range: 6, count: 1,
    desc: '바라보는 쪽 가까운 몬스터에게 화살을 쏜다. 단이 오르면 더 멀리, 4단과 7단에 화살이 하나씩 는다' },
  a_aim: { cls: 'archer', req: 1, name: '조준 활쏘기', kind: 'spell', fx: '55', dmg: 32, cd: 2.4, range: 8, count: 1,
    desc: '잠시 집중한 뒤 멀리 있는 몬스터에게 강한 화살을 쏜다' },
  a_spiral: { cls: 'archer', req: 1, name: '나선화살', kind: 'line', fx: '22', dmg: 18, cd: 1.8, depth: 6,
    desc: '나선으로 도는 화살이 앞쪽 일렬 여섯 칸의 몬스터를 꿰뚫는다' },
  a_ice: { cls: 'archer', req: 6, name: '얼음바르기', kind: 'buff', buff: 'power', fx: '68', cd: 14, duration: 4, power: 0.5,
    desc: '화살 강화. 화살에 얼음을 발라 잠시 모든 피해가 늘어난다' },
  a_firewall: { cls: 'archer', req: 6, name: '화염장벽', kind: 'strike', fx: '92', dmg: 14, cd: 3, range: 6, radius: 1, count: 1,
    hitAt: 0.3, curse: 2, desc: '대상의 자리에 불화살을 쏘아 화염 장벽을 세운다. 대상과 그 주위를 태운다' },
  a_flame: { cls: 'archer', req: 12, name: '염시투사', kind: 'cleave', fx: '148', dmg: 20, cd: 2.8, depth: 2, max: 6,
    desc: '앞쪽 넓은 범위에 불화살을 연달아 퍼부어 몬스터를 밀쳐 낸다' },
  // 1차 명궁
  a_bomb: { promo: 1, cls: 'archer', req: 6, name: '마탄', kind: 'strike', fx: '147', dmg: 22, cd: 2.6, range: 7, radius: 1, count: 1,
    hitAt: 0.265, desc: '특별한 화살을 쏘아 대상과 그 주위를 터뜨린다' },
  a_freeze: { promo: 1, cls: 'archer', req: 6, name: '급냉화살', kind: 'strike', fx: '68', dmg: 14, cd: 3.2, range: 6, radius: 1, count: 2,
    hitAt: 0.3, stun: 1.2, desc: '빙결 화살로 몬스터 둘과 그 주위를 잠시 얼린다' },
  a_coverfire: { promo: 1, cls: 'archer', req: 6, name: '화염시', kind: 'buff', buff: 'haste', fx: '7', cd: 15, duration: 4,
    desc: '화살 강화. 화살에 화염의 힘을 담아 잠시 모든 기술이 빨리 돈다' },
  // 2차 현궁
  a_storm: { promo: 2, cls: 'archer', req: 10, name: '폭류마탄시', kind: 'strike', fx: '148', dmg: 16, cd: 3, range: 7, radius: 2, count: 1,
    hitAt: 0.4, up: 'a_allwhirl', desc: '하늘로 쏘아 올린 화살이 대상과 그 주위에 비처럼 쏟아진다' },
  a_silence: { promo: 2, cls: 'archer', req: 10, name: '시즉무성', kind: 'line', fx: '55', dmg: 18, cd: 2.6, depth: 7, stun: 1,
    desc: '빠른 화살이 앞쪽 일렬 일곱 칸을 가로질러 몬스터를 침묵시킨다(잠시 멈춤)' },
  // 3차 진탄
  a_breakair: { promo: 3, cls: 'archer', req: 14, name: '대기파열', kind: 'strike', fx: '24', dmg: 20, cd: 3, range: 7, radius: 1, count: 2,
    hitAt: 0.3, curse: 3, shape: 'plus', desc: '대기를 찢는 화살로 대상과 그 상하좌우를 약화시키고 피해를 준다' },
  a_tempest: { promo: 3, cls: 'archer', req: 14, name: '폭풍시', kind: 'spell', fx: '89', dmg: 14, cd: 1.8, range: 7, count: 3,
    desc: '화살 강화. 폭풍의 힘을 담은 화살이 몬스터 셋을 추가로 타격한다' },
  // 4차 심안
  a_thunder: { promo: 4, cls: 'archer', req: 18, name: '천기충전', kind: 'buff', buff: 'haste', fx: '89', cd: 16, duration: 4,
    desc: '천기를 모아 잠시 모든 기술의 재사용 대기 시간이 빨리 지난다' },
  a_whirl: { promo: 4, cls: 'archer', req: 18, name: '선풍화우', kind: 'strike', fx: '24', dmg: 26, cd: 3.4, range: 7, radius: 2, count: 1,
    hitAt: 0.35, desc: '돌풍과 꽃잎 속에 화살이 휘몰아쳐 대상과 그 주위를 친다' },
  a_allwhirl: { promo: 4, cls: 'archer', req: 18, evolved: true, name: '폭풍화우', kind: 'screen', fx: '24', dmg: 16, cd: 4.5,
    desc: '폭류마탄시 8단 + 4차 승급. 꽃잎 폭풍 속 화살이 화면의 모든 몬스터에게 쏟아진다' },
  // 5차 신궁
  a_inferno: { promo: 5, cls: 'archer', req: 21, name: '염화마탄시', kind: 'line', fx: '148', dmg: 34, cd: 3.2, depth: 8,
    desc: '궁사의 궁극오의. 잠력과 심력을 터뜨려 앞쪽 일렬 여덟 칸에 화염 화살을 쏜다' },
  a_fetter: { promo: 5, cls: 'archer', req: 21, name: '족쇄화살', kind: 'strike', fx: '115', dmg: 20, cd: 3.2, range: 7, radius: 2, count: 1,
    hitAt: 0.3, slow: 3, desc: '적 주변에 족쇄를 쏘아 피해를 주고 둔화시킨다' },
  a_bloodsuck: { promo: 5, cls: 'archer', req: 21, name: '혈기흡수', kind: 'heal', fx: '125', heal: 24, cd: 13, shieldT: 3,
    desc: '적의 기운을 흡수해 체력을 회복하고 잠시 보호막을 두른다' },
  // 6차 천궁
  a_chase: { promo: 6, cls: 'archer', req: 24, name: '추격', kind: 'line', fx: '144', dmg: 30, cd: 3, depth: 6, dash: true,
    desc: '앞으로 빠르게 달려 나가며 지나는 일렬 여섯 칸의 몬스터에게 화살을 퍼붓는다' },
  // 7차~9차: 연's other 궁사 techniques
  a_chain: { promo: 7, cls: 'archer', req: 27, name: '연폭화살', kind: 'spell', fx: '147', dmg: 30, cd: 2, range: 7, count: 4,
    desc: '탄성이 강한 화살이 몬스터 사이를 튕기며 넷을 터뜨린다' },
  a_shadow: { promo: 7, cls: 'archer', req: 27, name: '그림자방패', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 5,
    desc: '대신 맞아 주는 그림자 분신을 불러 잠시 받는 피해를 절반으로 줄인다' },
  a_eagle: { promo: 8, cls: 'archer', req: 30, name: '독수리소환', kind: 'spell', fx: '52', dmg: 30, cd: 2.2, range: 7, count: 3, stun: 0.5,
    desc: '동반자 독수리를 불러 몬스터 셋을 덮친다' },
  a_weebo: { promo: 8, cls: 'archer', req: 30, name: '위위비보', kind: 'buff', buff: 'guard', fx: '57', cd: 16, duration: 1.5,
    desc: '깃털처럼 가볍게 물러나며 잠시 무적이 된다' },
  a_bless: { promo: 8, cls: 'archer', req: 30, name: '신궁합일', kind: 'buff', buff: 'power', fx: '15', cd: 18, duration: 6, power: 1.2,
    desc: '활에 혼을 불어넣어 잠시 공격력이 크게 오른다' },
  a_air: { promo: 9, cls: 'archer', req: 33, name: '허공람시', kind: 'spell', fx: '55', dmg: 34, cd: 1.4, range: 8, count: 3,
    desc: '미리 장전한 화살을 조준 없이 연달아 쏘아 몬스터 셋을 꿰뚫는다' },
  a_blood5: { promo: 9, cls: 'archer', req: 33, name: '투혈오식', kind: 'screen', fx: '141', dmg: 60, cd: 9,
    desc: '궁극기. 피를 태운 다섯 번째 화살이 화면의 모든 몬스터를 꿰뚫는다' },
  a_ult: { cls: 'archer', name: '일환탄시', kind: 'ult', fx: '144', hpCost: 0.15,
    desc: '체력 15%와 마력을 모두 써서, 화면의 몬스터에게 강력한 일격을 가한다' },

  // 무사 (바람의나라 연 Job_7): its own skill list (Skills_Player 2071xxxx 일반, 2072xxxx 승급; icons by
  // the older 10xxxx numbers the records name), each with the effect, icon and sound of that 연
  // record (fx k_<id>, tools/yeon_lancer_skills.json). 1차~6차 are 연's own (창객·창제·창황·창성·
  // 신창·창극); 연 has no 7차~9차 for the 무사, so those take its remaining 일반 techniques
  // (맹룡승천, 무형투창, 신창합일, 월하멸섬 ...). The fx here is only the old fallback.
  l_moon: { cls: 'lancer', req: 1, name: '월하일섬', kind: 'line', fx: '55', dmg: 15, cd: 0.8, depth: 3,
    desc: '창을 내질러 몬스터가 가장 많은 쪽 일렬 세 칸을 꿰찌른다' },
  l_halfmoon: { cls: 'lancer', req: 1, name: '반월참', kind: 'cleave', fx: '20', dmg: 18, cd: 2, depth: 2, max: 5,
    desc: '창을 반달처럼 휘둘러 앞쪽 역삼각형의 몬스터 다섯을 벤다' },
  l_phantom: { cls: 'lancer', req: 1, name: '환영창', kind: 'spell', fx: '53', dmg: 20, cd: 1.6, range: 6, count: 1,
    desc: '창의 환영을 던져 가까운 몬스터를 꿰뚫는다. 4단과 7단에 환영이 하나씩 는다' },
  l_wind: { cls: 'lancer', req: 6, name: '풍운보', kind: 'buff', buff: 'haste', fx: '7', cd: 14, duration: 4,
    desc: '바람과 구름처럼 몸이 가벼워져 잠시 모든 기술이 빨리 돈다' },
  l_meteor: { cls: 'lancer', req: 6, name: '유성창', kind: 'strike', fx: '147', dmg: 24, cd: 2.6, range: 6, radius: 1, count: 1,
    hitAt: 0.3, desc: '유성처럼 창을 내리꽂아 대상과 그 주위를 친다' },
  l_rise: { cls: 'lancer', req: 12, name: '잠룡승천', kind: 'strike', fx: '24', dmg: 22, cd: 3, range: 5, radius: 0, count: 2,
    hitAt: 0.25, stun: 1, desc: '잠든 용이 솟구치듯 몬스터 둘을 창끝으로 띄워 잠시 멈춘다' },
  // 1차 창객
  l_spiral: { promo: 1, cls: 'lancer', req: 6, name: '나선창', kind: 'line', fx: '22', dmg: 20, cd: 2, depth: 5,
    up: 'l_firedragon', desc: '나선으로 도는 창날이 몬스터가 가장 많은 쪽 일렬 다섯 칸을 꿰뚫는다' },
  l_illusion: { promo: 1, cls: 'lancer', req: 6, name: '환영참', kind: 'cleave', fx: '20', dmg: 22, cd: 2.4, depth: 2, max: 6,
    desc: '환영과 함께 앞쪽을 크게 베어 몬스터 여섯을 친다' },
  // 2차 창제
  l_release: { promo: 2, cls: 'lancer', req: 10, name: '뇌기방출', kind: 'nova', fx: '89', dmg: 20, cd: 3, radius: 1, stun: 0.6,
    desc: '몸에 모은 뇌기를 터뜨려 둘러싼 몬스터를 치고 잠시 멈춘다' },
  l_extinct: { promo: 2, cls: 'lancer', req: 10, name: '멸화참', kind: 'strike', fx: '148', dmg: 18, cd: 3, range: 6, radius: 2, count: 1,
    hitAt: 0.35, curse: 2, desc: '불꽃의 고리로 대상과 그 주위를 태우고 약화시킨다' },
  l_innate: { promo: 2, cls: 'lancer', req: 10, name: '선천기공', kind: 'heal', fx: '125', heal: 20, cd: 13, shieldT: 2,
    desc: '타고난 기공을 돌려 체력을 회복하고 잠시 보호막을 두른다' },
  // 3차 창황
  l_waves: { promo: 3, cls: 'lancer', req: 14, name: '만경창파', kind: 'cleave', fx: '24', dmg: 22, cd: 3, depth: 3, max: 9,
    desc: '만 겹의 물결처럼 창을 휘몰아 앞쪽 넓은 범위의 몬스터 아홉을 친다' },
  l_rush: { promo: 3, cls: 'lancer', req: 14, name: '환영쇄도', kind: 'line', fx: '144', dmg: 24, cd: 2.6, depth: 5, dash: true,
    desc: '환영과 함께 바라보는 쪽으로 돌진하며 지나는 일렬 다섯 칸을 찌른다' },
  l_burst: { promo: 3, cls: 'lancer', req: 14, name: '환영지폭', kind: 'strike', fx: '147', dmg: 20, cd: 3.4, range: 7, radius: 2, count: 1,
    hitAt: 0.4, desc: '하늘에서 쏟아지는 창의 환영이 대상과 그 주위를 터뜨린다' },
  // 4차 창성
  l_unity: { promo: 4, cls: 'lancer', req: 18, name: '혼연체식', kind: 'buff', buff: 'power', fx: '15', cd: 15, duration: 5, power: 0.6,
    desc: '몸과 창이 하나가 되어 잠시 모든 피해가 크게 늘어난다' },
  l_firedragon: { promo: 4, cls: 'lancer', req: 18, evolved: true, name: '화룡멸진', kind: 'line', fx: '140', dmg: 26, cd: 2.4, depth: 7,
    desc: '나선창 8단 + 4차 승급. 불의 용이 몬스터가 가장 많은 쪽 일렬 일곱 칸을 태운다' },
  l_genesis: { promo: 4, cls: 'lancer', req: 18, name: '천지개벽', kind: 'screen', fx: '141', dmg: 18, cd: 6,
    desc: '하늘에서 빛의 기둥이 쏟아져 화면의 모든 몬스터를 친다' },
  // 5차 신창
  l_extinct2: { promo: 5, cls: 'lancer', req: 21, name: '극멸화참', kind: 'nova', fx: '148', dmg: 34, cd: 3.2, radius: 2, curse: 3,
    desc: '무사의 궁극오의. 거대한 불꽃 고리로 둘레 두 칸의 몬스터를 태우고 약화시킨다' },
  l_formless: { promo: 5, cls: 'lancer', req: 21, name: '무형지창', kind: 'strike', fx: '115', dmg: 26, cd: 3.2, range: 7, radius: 2, count: 1,
    hitAt: 0.3, slow: 3, desc: '형체 없는 창을 대상 주위에 꽂아 피해를 주고 둔화시킨다' },
  l_guard: { promo: 5, cls: 'lancer', req: 21, name: '진기보호', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 5,
    desc: '진기로 몸을 감싸 잠시 받는 피해를 절반으로 줄인다' },
  // 6차 창극
  l_annihil: { promo: 6, cls: 'lancer', req: 24, name: '화룡사멸', kind: 'strike', fx: '139', dmg: 40, cd: 3, range: 7, radius: 1, count: 3,
    hitAt: 0.525, strongest: true, desc: '하늘에서 화룡의 불기둥 셋을 가장 강한 몬스터들(보스를 먼저)과 그 주위에 내리꽂는다' },
  // 7차~9차: 연's other 무사 techniques
  l_dragon: { promo: 7, cls: 'lancer', req: 27, name: '맹룡승천', kind: 'strike', fx: '24', dmg: 34, cd: 2.4, range: 6, radius: 1, count: 3,
    hitAt: 0.25, stun: 0.6, desc: '용처럼 솟구치는 창격이 몬스터 셋과 그 주위를 띄워 친다' },
  l_spirit: { promo: 7, cls: 'lancer', req: 27, name: '패기발산', kind: 'nova', fx: '25', dmg: 30, cd: 3.4, radius: 2, bind: 0.5,
    desc: '패기를 터뜨려 둘레 두 칸의 몬스터를 밀쳐 낸다. 밀리지 않는 보스는 멈칫해 모으던 광역기가 끊긴다' },
  l_javelin: { promo: 8, cls: 'lancer', req: 30, name: '무형투창', kind: 'spell', fx: '55', dmg: 32, cd: 1.8, range: 8, count: 3,
    desc: '보이지 않는 창을 던져 몬스터 셋을 꿰뚫는다' },
  l_thunder: { promo: 8, cls: 'lancer', req: 30, name: '뇌신화', kind: 'buff', buff: 'haste', fx: '89', cd: 16, duration: 5,
    desc: '뇌신의 힘을 몸에 받아 잠시 모든 기술이 빨리 돈다' },
  l_union: { promo: 8, cls: 'lancer', req: 30, name: '신창합일', kind: 'buff', buff: 'power', fx: '15', cd: 18, duration: 6, power: 1.2,
    desc: '창과 혼이 하나가 되어 잠시 공격력이 크게 오른다' },
  l_reflect: { promo: 9, cls: 'lancer', req: 33, name: '반탄강기', kind: 'buff', buff: 'guard', fx: '57', cd: 16, duration: 1.5,
    desc: '강기를 둘러 잠시 어떤 공격도 튕겨 낸다(무적)' },
  l_moonfull: { promo: 9, cls: 'lancer', req: 33, name: '월하멸섬', kind: 'screen', fx: '141', dmg: 60, cd: 9,
    desc: '궁극기. 달빛 아래 번개를 두른 창격이 화면의 모든 몬스터를 벤다' },
  l_ult: { cls: 'lancer', name: '백월난격', kind: 'ult', fx: '144', hpCost: 0.2,
    desc: '체력 20%와 마력을 모두 써서, 화면의 몬스터에게 흰 달의 난격을 퍼붓는다' },

  // 격투가 (바람의나라 연 Job_5): its own skill list (Skills_Player 2051xxxx 일반, 2052xxxx 승급), each with
  // the effect, icon and sound of that 연 record (fx k_<id>, tools/yeon_monk_skills.json). 1차~6차 are
  // 연's own (권사·권호·권왕·권제·권신·권극); 연 has no 7차~9차 for the 격투가, so those take its remaining
  // 일반 techniques (정신집중, 허허실실, 점혈:통, 권법의기원, 권신강림의 추가타). Most of its 일반 records
  // carry no sound of their own: they take the 격투가's fist sounds (fx_skill_deathfist, _thunderfist,
  // _fightspirit, _quake) and its 승급 SFX_Fighter_* clips. The fx here is only the old fallback.
  mk_bung: { cls: 'monk', req: 1, name: '붕권', kind: 'slash', fx: '19', dmg: 14, cd: 0.6,
    desc: '곁의 몬스터를 주먹으로 친다. 단이 오르면 더 여러 번, 앞뒤 양옆까지 친다' },
  mk_sudden: { cls: 'monk', req: 1, name: '전광석화', kind: 'blink', fx: '52', dmg: 16, cd: 1.3, range: 4, count: 2,
    desc: '번개처럼 몬스터 등 뒤로 파고들며 두 번 친다' },
  mk_smash: { cls: 'monk', req: 1, name: '비연격', kind: 'cleave', fx: '20', dmg: 20, cd: 1.8, depth: 1, max: 6,
    desc: '제비처럼 날아올라 앞쪽 몬스터 여섯을 걷어찬다' },
  mk_body: { cls: 'monk', req: 6, name: '철산고', kind: 'line', fx: '144', dmg: 22, cd: 2.4, depth: 3, dash: true, stun: 0.5,
    desc: '어깨로 들이받으며 바라보는 쪽 일렬 세 칸을 밀고 나간다' },
  mk_quake: { cls: 'monk', req: 6, name: '천지파동', kind: 'nova', fx: '25', dmg: 24, cd: 2.6, radius: 1, stun: 0.5,
    desc: '땅을 내려쳐 둘러싼 몬스터를 치고 잠시 멈춘다' },
  mk_switch: { cls: 'monk', req: 12, name: '혈도개방', kind: 'buff', buff: 'power', fx: '6', cd: 14, duration: 4, power: 0.5,
    desc: '혈도를 열어 잠시 모든 피해가 늘어난다' },
  // 1차 권사
  mk_pointblue: { promo: 1, cls: 'monk', req: 6, name: '점혈:기', kind: 'spell', fx: '53', dmg: 16, cd: 2.2, range: 5, count: 2, stun: 0.8,
    desc: '몬스터 둘의 혈을 짚어 잠시 기를 막는다(멈춤)' },
  mk_uppercut: { promo: 1, cls: 'monk', req: 6, name: '격풍권', kind: 'strike', fx: '24', dmg: 24, cd: 2.6, range: 4, radius: 0, count: 2,
    hitAt: 0.2, stun: 0.6, desc: '바람을 일으키는 올려치기로 몬스터 둘을 띄운다' },
  // 2차 권호
  mk_pointlight: { promo: 2, cls: 'monk', req: 10, name: '점혈:광', kind: 'strike', fx: '147', dmg: 20, cd: 2.8, range: 6, radius: 2, count: 1,
    hitAt: 0.3, up: 'mk_buddha', desc: '혈을 짚은 몬스터에게서 기가 터져 그 주위를 친다' },
  mk_endure: { promo: 2, cls: 'monk', req: 10, name: '인고의시간', kind: 'buff', buff: 'guard', fx: '57', cd: 16, duration: 1.5,
    desc: '고통을 참아 내며 잠시 어떤 공격에도 쓰러지지 않는다(무적)' },
  mk_spirit: { promo: 2, cls: 'monk', req: 10, name: '투혼', kind: 'buff', buff: 'haste', fx: '7', cd: 15, duration: 4,
    desc: '투혼을 불태워 잠시 모든 기술이 빨리 돈다' },
  // 3차 권왕
  mk_pointburst: { promo: 3, cls: 'monk', req: 14, name: '점혈:폭', kind: 'strike', fx: '147', dmg: 22, cd: 3, range: 6, radius: 1, count: 2,
    hitAt: 0.3, stun: 1, desc: '짚은 혈을 터뜨려 몬스터 둘과 그 주위를 기절시킨다' },
  mk_resonance: { promo: 3, cls: 'monk', req: 14, name: '공명권', kind: 'line', fx: '22', dmg: 22, cd: 2.4, depth: 5,
    desc: '울림이 퍼지는 주먹이 몬스터가 가장 많은 쪽 일렬 다섯 칸을 꿰뚫는다' },
  mk_rupture: { promo: 3, cls: 'monk', req: 14, name: '천지파열', kind: 'nova', fx: '25', dmg: 24, cd: 3.4, radius: 2,
    desc: '대지를 갈라 둘레 두 칸의 몬스터를 터뜨린다' },
  // 4차 권제
  mk_diamond: { promo: 4, cls: 'monk', req: 18, name: '금강불괴', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 5,
    desc: '금강 같은 몸이 되어 잠시 받는 피해를 절반으로 줄인다' },
  mk_wolf: { promo: 4, cls: 'monk', req: 18, name: '낭아권', kind: 'cleave', fx: '140', dmg: 26, cd: 2.6, depth: 2, max: 6,
    desc: '이리의 송곳니 같은 연타로 앞쪽 몬스터 여섯을 물어뜯는다' },
  mk_buddha: { promo: 4, cls: 'monk', req: 18, evolved: true, name: '여래신장', kind: 'screen', fx: '141', dmg: 18, cd: 6,
    desc: '점혈:광 8단 + 4차 승급. 하늘에서 내려찍는 거대한 손바닥이 화면의 모든 몬스터를 친다' },
  // 5차 권신
  mk_combo: { promo: 5, cls: 'monk', req: 21, name: '연속필살권무', kind: 'strike', fx: '148', dmg: 30, cd: 3.2, range: 5, radius: 1, count: 2,
    hitAt: 0.3, desc: '격투가의 궁극오의. 쉴 새 없는 권무로 몬스터 둘과 그 주위를 두들긴다' },
  mk_technique: { promo: 5, cls: 'monk', req: 21, name: '권신기법', kind: 'buff', buff: 'power', fx: '15', cd: 15, duration: 5, power: 0.7,
    desc: '권신의 기법을 깨쳐 잠시 공격력이 크게 오른다' },
  mk_advent: { promo: 5, cls: 'monk', req: 21, name: '권신강림', kind: 'strike', fx: '115', dmg: 26, cd: 3.4, range: 7, radius: 2, count: 1,
    hitAt: 0.35, curse: 3, desc: '권신을 불러 대상과 그 주위를 내리치고 약화시킨다' },
  // 6차 권극
  mk_kyokushin: { promo: 6, cls: 'monk', req: 24, name: '극진권', kind: 'line', fx: '144', dmg: 34, cd: 3, depth: 6, dash: true,
    desc: '극에 이른 주먹으로 바라보는 쪽 일렬 여섯 칸을 뚫고 나간다' },
  // 7차~9차: 연's other 격투가 techniques
  mk_focus: { promo: 7, cls: 'monk', req: 27, name: '정신집중', kind: 'heal', fx: '125', heal: 24, cd: 13, shieldT: 3,
    desc: '정신을 모아 체력을 회복하고 잠시 보호막을 두른다' },
  mk_feint: { promo: 7, cls: 'monk', req: 27, name: '허허실실', kind: 'buff', buff: 'stealth', fx: '36', cd: 14, duration: 2.5,
    desc: '허와 실을 뒤섞어 잠시 몬스터의 눈을 피하고, 그동안 주는 피해가 커진다' },
  mk_point: { promo: 8, cls: 'monk', req: 30, name: '점혈:통', kind: 'spell', fx: '55', dmg: 32, cd: 1.8, range: 6, count: 3, curse: 2,
    desc: '몬스터 셋의 통혈을 짚어 피해를 주고 약화시킨다' },
  mk_origin: { promo: 8, cls: 'monk', req: 30, name: '권법의기원', kind: 'buff', buff: 'power', fx: '15', cd: 18, duration: 6, power: 1.2,
    desc: '권법의 근원에 닿아 잠시 공격력이 크게 오른다' },
  mk_aventhit: { promo: 9, cls: 'monk', req: 33, name: '권신강림 추가타', kind: 'screen', fx: '141', dmg: 60, cd: 9,
    desc: '궁극기. 강림한 권신이 화면의 모든 몬스터를 다시 내려친다' },
  mk_ult: { cls: 'monk', name: '필살권무', kind: 'ult', fx: '144', hpCost: 0.2,
    desc: '체력 20%와 마력을 모두 써서, 화면의 몬스터에게 쉴 새 없는 권무를 퍼붓는다' },

  // 마도사 (바람의나라 연 Job_11): its own skill list (Skills_Player 230xxxxx), each with the effect, icon
  // and sound of that 연 record (fx k_<id>, tools/yeon_magus_skills.json). 연 numbers the 마도사's
  // skills in one run; those after its 승급의 힘 (23001600) are taken three a tier, 1차~4차
  // (마학사·마현선·마광사·마진선), 혈마광폭열파 at 5차 (마선사); its 광폭 forms of the 일반 orbs and beams
  // (광폭십자광선, 광폭신장, 광폭파장) fill 5차~6차 (마천선), and 7차~9차 take its remaining 일반 techniques.
  md_sphere: { cls: 'magus', req: 1, name: '마력구회격', kind: 'spell', fx: '31', dmg: 11, cd: 1.1, range: 7, count: 2,
    desc: '마력의 구슬을 날려 가까운 몬스터 둘을 따로따로 친다. 4단과 7단에 구슬이 하나씩 는다' },
  md_arrow: { cls: 'magus', req: 1, name: '마력화살', kind: 'spell', fx: '53', dmg: 18, cd: 1.8, range: 7, count: 2,
    desc: '마력의 화살 둘이 몬스터를 꿰뚫는다' },
  md_orbice: { cls: 'magus', req: 1, name: '기공구슬\'수', kind: 'strike', fx: '68', dmg: 10, cd: 2.6, range: 7, radius: 1, count: 2,
    hitAt: 0.3, slow: 2, desc: '물의 기공구슬이 몬스터 둘과 그 주위를 얼려 느리게 한다. 4단과 7단에 하나씩 는다' },
  md_orblight: { cls: 'magus', req: 6, name: '기공구슬\'뇌', kind: 'spell', fx: '89', dmg: 16, cd: 2.4, range: 7, count: 3, stun: 0.6,
    desc: '번개의 기공구슬이 몬스터 셋을 이어 치며 잠시 마비시킨다' },
  md_orbfire: { cls: 'magus', req: 6, name: '기공구슬\'화', kind: 'strike', fx: '147', dmg: 14, cd: 3, range: 7, radius: 1, count: 2,
    hitAt: 0.3, desc: '불의 기공구슬이 몬스터 둘과 그 주위를 터뜨린다. 4단과 7단에 하나씩 는다' },
  md_enhance: { cls: 'magus', req: 12, name: '마법강화', kind: 'buff', buff: 'power', fx: '15', cd: 14, duration: 4, power: 0.5,
    desc: '마법을 강화해 잠시 모든 피해가 늘어난다' },
  md_heal: { cls: 'magus', req: 12, name: '금기의기원', kind: 'heal', fx: '125', heal: 18, cd: 12,
    desc: '금기된 기원으로 이따금 체력을 회복한다' },
  // 1차 마학사
  md_spirit: { promo: 1, cls: 'magus', req: 6, name: '마령소환', kind: 'line', fx: '144', dmg: 20, cd: 2.4, depth: 6,
    desc: '마령을 불러 몬스터가 가장 많은 쪽 일렬 여섯 칸을 휩쓴다' },
  md_amulet: { promo: 1, cls: 'magus', req: 6, name: '광폭보호부', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 5,
    desc: '광폭의 보호부를 둘러 잠시 받는 피해를 절반으로 줄인다' },
  md_frenzyexp: { promo: 1, cls: 'magus', req: 6, name: '광폭기폭사', kind: 'nova', spark: null, fx: '25', dmg: 20, cd: 3, radius: 1,
    desc: '광폭기를 터뜨려 둘러싼 몬스터를 밀쳐 낸다' },
  // 2차 마현선
  md_cross: { promo: 2, cls: 'magus', req: 10, name: '기공십자광선', kind: 'strike', fx: '24', dmg: 22, cd: 3, range: 7, radius: 2, count: 1,
    hitAt: 0.3, shape: 'plus', up: 'md_exfrenzy', desc: '십자로 뻗는 기공광선이 대상과 그 상하좌우를 꿰뚫는다' },
  md_decay: { promo: 2, cls: 'magus', req: 10, name: '광폭부패', kind: 'spell', spark: null, fx: '115', dmg: 16, cd: 2.6, range: 7, count: 3, curse: 3,
    desc: '몬스터 셋을 썩게 하여 피해를 주고 약화시킨다' },
  md_recovery: { promo: 2, cls: 'magus', req: 10, name: '광폭즉축기', kind: 'heal', fx: '125', heal: 22, cd: 13, shieldT: 2,
    desc: '광폭기를 거두어 체력을 회복하고 잠시 보호막을 두른다' },
  // 3차 마광사
  md_wave: { promo: 3, cls: 'magus', req: 14, name: '마력파장', kind: 'nova', fx: '25', dmg: 22, cd: 3.2, radius: 2,
    desc: '마력의 물결이 둘레 두 칸의 몬스터를 친다' },
  md_silence: { promo: 3, cls: 'magus', req: 14, name: '광폭침묵염파', kind: 'strike', spark: null, fx: '148', dmg: 24, cd: 3.4, range: 7, radius: 2, count: 1,
    hitAt: 0.4, stun: 1, desc: '침묵의 불길이 대상과 그 주위를 태우고 잠시 멈춘다' },
  md_bust: { promo: 3, cls: 'magus', req: 14, name: '광폭기대방출', kind: 'strike', spark: null, fx: '147', dmg: 30, cd: 2.8, range: 7, radius: 0, count: 2,
    hitAt: 0.25, desc: '광폭기를 한꺼번에 내리꽂아 몬스터 둘에게 큰 피해를 준다' },
  // 4차 마진선
  md_ray: { promo: 4, cls: 'magus', req: 18, name: '광폭기조사', kind: 'line', spark: null, fx: '22', dmg: 26, cd: 2.6, depth: 7,
    desc: '광폭기의 빛줄기가 몬스터가 가장 많은 쪽 일렬 일곱 칸을 꿰뚫는다' },
  md_absorb: { promo: 4, cls: 'magus', req: 18, name: '광폭체마', kind: 'spell', spark: null, fx: '49', dmg: 20, cd: 2.8, range: 6, count: 1,
    drain: 0.3, weakest: true, desc: '몬스터의 체력과 마력을 빨아들여 체력을 회복한다' },
  md_exfrenzy: { promo: 4, cls: 'magus', req: 18, evolved: true, name: '광폭멸천강', kind: 'screen', spark: null, fx: '141', dmg: 18, cd: 6, darken: 0.8,
    desc: '기공십자광선 8단 + 4차 승급. 하늘을 멸하는 광폭기가 화면의 모든 몬스터에게 떨어진다' },
  // 5차 마선사
  md_bloodbat: { promo: 5, cls: 'magus', req: 21, name: '혈마광폭열파', kind: 'line', spark: null, fx: '144', dmg: 32, cd: 3, depth: 7,
    curse: 3, desc: '마도사의 궁극오의. 피의 박쥐떼가 일렬 일곱 칸을 휩쓸며 약화시킨다' },
  md_crossfrenzy: { promo: 5, cls: 'magus', req: 21, name: '광폭십자광선', kind: 'strike', spark: null, fx: '24', dmg: 28, cd: 3.2, range: 7, radius: 2, count: 1,
    hitAt: 0.3, shape: 'plus', desc: '광폭기를 실은 십자광선이 대상과 그 상하좌우를 불사른다' },
  // 6차 마천선
  md_stormfrenzy: { promo: 6, cls: 'magus', req: 24, name: '광폭신장', kind: 'strike', spark: null, fx: '89', dmg: 30, cd: 2.8, range: 7, radius: 1, count: 3,
    hitAt: 0.3, desc: '광폭의 신장이 몬스터 셋과 그 주위를 내리친다' },
  // 7차~9차: 연's other 마도사 techniques
  md_storm: { promo: 7, cls: 'magus', req: 27, name: '기공신장', kind: 'strike', fx: '89', dmg: 32, cd: 2.2, range: 7, radius: 1, count: 3,
    hitAt: 0.3, desc: '기공의 신장이 몬스터 셋과 그 주위를 친다' },
  md_boundary: { promo: 7, cls: 'magus', req: 27, name: '질서결계', kind: 'buff', buff: 'guard', fx: '57', cd: 16, duration: 1.5,
    desc: '질서의 결계를 쳐 잠시 어떤 공격도 받지 않는다(무적)' },
  md_yinyang: { promo: 8, cls: 'magus', req: 30, name: '오행구슬', kind: 'heal', fx: '125', heal: 30, cd: 12, shieldT: 3,
    desc: '오행의 구슬이 체력을 회복하고 잠시 보호막을 두른다' },
  md_resonance: { promo: 8, cls: 'magus', req: 30, name: '마도공명', kind: 'spell', fx: '98', dmg: 30, cd: 1.8, range: 8, count: 3, curse: 3,
    desc: '마도의 공명으로 몬스터 셋에게 피해를 주고 약화시킨다' },
  md_frenetic: { promo: 8, cls: 'magus', req: 30, name: '광폭화', kind: 'buff', buff: 'power', fx: '15', cd: 18, duration: 6, power: 1.2,
    desc: '광폭해져 잠시 공격력이 크게 오른다' },
  md_manafill: { promo: 9, cls: 'magus', req: 33, name: '마력증폭', kind: 'buff', buff: 'haste', fx: '7', cd: 16, duration: 5,
    desc: '마력을 증폭해 잠시 모든 기술이 빨리 돈다' },
  md_wavefrenzy: { promo: 9, cls: 'magus', req: 33, name: '광폭파장', kind: 'screen', spark: null, fx: '141', dmg: 60, cd: 9, darken: 0.8,
    desc: '궁극기. 광폭의 파장이 화면의 모든 몬스터를 덮친다' },
  md_ult: { cls: 'magus', name: '광폭구회격', kind: 'ult', fx: '144', hpCost: 0.1, darken: 0.8,
    desc: '체력 10%와 마력을 모두 써서, 화면의 몬스터에게 광폭의 구슬을 퍼붓는다' },

  // 천인 (바람의나라 연 Job_8): its own skill list (Skills_Player 2081xxxx 일반, 2082xxxx 승급), each with the
  // effect, icon and sound of that 연 record (fx k_<id>, tools/yeon_celestial_skills.json). A caster that
  // dives: its magic falls on the field (spell, strike, screen) and its charges (비암격, 찰나, 예리함'극,
  // 범아귀) carry it through the foes as blinks. 1차~6차 are 연's own (천랑·천무·천군·천위·재천·천신; the
  // 1차~3차 by its 비급 books); 연 has no 7차~9차 for the 천인, so those take its remaining 일반 techniques
  // (수호구미호, 홍무기, 깨달음, 완전방어, 강림술'신록). The fx here is only the old fallback.
  cl_boom: { cls: 'celestial', req: 1, name: '염화', kind: 'spell', fx: '7', dmg: 12, cd: 1.1, range: 7, count: 2,
    desc: '불꽃을 피워 가까운 몬스터 둘을 따로따로 태운다. 4단과 7단에 하나씩 는다' },
  cl_crow: { cls: 'celestial', req: 1, name: '삼족오', kind: 'spell', fx: '52', dmg: 15, cd: 2, range: 7, count: 2,
    desc: '세 발 까마귀를 날려 몬스터 둘을 쪼아 댄다' },
  cl_ago: { cls: 'celestial', req: 1, name: '비암격', kind: 'blink', fx: '53', dmg: 16, cd: 2.2, range: 5, count: 2,
    desc: '바위를 일으키며 몬스터에게 돌진해 두 번 친다' },
  cl_armor: { cls: 'celestial', req: 6, name: '갑옷파괴', kind: 'strike', fx: '147', dmg: 18, cd: 2.6, range: 7, radius: 1, count: 2,
    hitAt: 0.3, curse: 3, desc: '번개의 기둥이 몬스터 둘과 그 주위의 갑옷을 깨뜨린다(약화)' },
  cl_moment: { cls: 'celestial', req: 6, name: '찰나', kind: 'blink', fx: '52', dmg: 20, cd: 1.8, range: 5, count: 1,
    desc: '찰나에 몬스터 등 뒤로 파고들어 친다' },
  cl_storm: { cls: 'celestial', req: 12, name: '불가살이선풍', kind: 'strike', fx: '24', dmg: 16, cd: 3.4, range: 7, radius: 2, count: 1,
    hitAt: 0.35, ticks: 3, up: 'cl_thunder', desc: '불가살이가 일으킨 소용돌이가 대상 자리에 남아 그 주위를 거듭 휩쓴다' },
  cl_blood: { cls: 'celestial', req: 12, name: '혈류강탈', kind: 'spell', fx: '49', dmg: 18, cd: 2.8, range: 6, count: 1,
    drain: 0.3, weakest: true, desc: '몬스터의 피를 빼앗아 체력을 회복한다' },
  // 1차 천랑
  cl_acumen: { promo: 1, cls: 'celestial', req: 6, name: '예리함\'극', kind: 'blink', fx: '144', dmg: 14, cd: 1.8, range: 5, count: 3,
    desc: '날카로운 기운을 두르고 몬스터 사이를 누비며 세 번 벤다' },
  cl_yeorae: { promo: 1, cls: 'celestial', req: 6, name: '여래의장', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 5,
    desc: '여래의 장막을 둘러 잠시 받는 피해를 절반으로 줄인다' },
  // 2차 천무
  cl_wall: { promo: 2, cls: 'celestial', req: 10, name: '철옹벽', kind: 'buff', buff: 'guard', fx: '57', cd: 16, duration: 1.5,
    desc: '쇠 항아리 같은 벽을 세워 잠시 어떤 공격도 받지 않는다(무적)' },
  cl_brilliant: { promo: 2, cls: 'celestial', req: 10, name: '빙글번쩍', kind: 'nova', fx: '89', dmg: 20, cd: 3, radius: 1, stun: 0.5,
    desc: '빙글 돌며 번쩍이는 번개로 둘러싼 몬스터를 치고 잠시 멈춘다' },
  cl_blood2: { promo: 2, cls: 'celestial', req: 10, name: '혈류강탈\'극', kind: 'spell', fx: '49', dmg: 18, cd: 2.6, range: 6, count: 3,
    drain: 0.15, desc: '몬스터 셋의 피를 한꺼번에 빼앗아 체력을 회복한다' },
  // 3차 천군
  cl_slam: { promo: 3, cls: 'celestial', req: 14, name: '지열각', kind: 'line', fx: '144', dmg: 24, cd: 2.6, depth: 5, dash: true, stun: 0.5,
    desc: '땅을 가르며 바라보는 쪽 일렬 다섯 칸을 짓밟고 나아간다' },
  cl_storm2: { promo: 3, cls: 'celestial', req: 14, name: '불가살이장군폭풍', kind: 'strike', fx: '24', dmg: 18, cd: 3.4, range: 7, radius: 2, count: 2,
    hitAt: 0.35, ticks: 2, desc: '불가살이 장군의 폭풍이 몬스터 둘의 자리에 머물며 그 주위를 거듭 휩쓴다' },
  cl_bind: { promo: 3, cls: 'celestial', req: 14, name: '영역속박', kind: 'screen', fx: '115', dmg: 10, cd: 6, stun: 1,
    desc: '영역을 묶어 화면의 모든 몬스터를 치고 잠시 멈춘다' },
  // 4차 천위
  cl_claw: { promo: 4, cls: 'celestial', req: 18, name: '용조수', kind: 'blink', fx: '144', dmg: 24, cd: 2.4, range: 6, count: 3,
    desc: '용의 발톱으로 몬스터 사이를 누비며 세 번 할퀸다' },
  cl_thunder: { promo: 4, cls: 'celestial', req: 18, evolved: true, name: '뇌격룡', kind: 'screen', fx: '141', dmg: 18, cd: 6,
    desc: '불가살이선풍 8단 + 4차 승급. 번개의 용이 화면의 모든 몬스터를 내리친다' },
  // 5차 재천
  cl_tiger: { promo: 5, cls: 'celestial', req: 21, name: '범아귀', kind: 'blink', fx: '144', dmg: 30, cd: 2.6, range: 6, count: 3,
    desc: '천인의 궁극오의. 범의 아가리처럼 몬스터 사이로 뛰어들어 세 번 물어뜯는다' },
  cl_crowfire: { promo: 5, cls: 'celestial', req: 21, name: '삼족오\'염화발출', kind: 'strike', fx: '148', dmg: 26, cd: 3, range: 7, radius: 1, count: 3,
    hitAt: 0.3, desc: '삼족오가 불꽃을 뿜어 몬스터 셋과 그 주위를 태운다' },
  cl_bagua: { promo: 5, cls: 'celestial', req: 21, name: '영혼방패\'팔괘진', kind: 'heal', fx: '125', heal: 24, cd: 13, shieldT: 3,
    desc: '팔괘진의 영혼방패로 체력을 회복하고 잠시 보호막을 두른다' },
  // 6차 천신
  cl_ego: { promo: 6, cls: 'celestial', req: 24, name: '자아파괴', kind: 'strike', fx: '115', dmg: 34, cd: 3, range: 7, radius: 2, count: 2,
    hitAt: 0.3, curse: 3, desc: '몬스터 둘과 그 주위의 자아를 부수어 큰 피해를 주고 약화시킨다' },
  // 7차~9차: 연's other 천인 techniques
  cl_gumiho: { promo: 7, cls: 'celestial', req: 27, name: '수호구미호', kind: 'strike', fx: '52', dmg: 32, cd: 2.4, range: 7, radius: 1, count: 3,
    hitAt: 0.25, desc: '아홉 꼬리의 수호 구미호를 불러 몬스터 셋과 그 주위를 휘감는다' },
  cl_snake: { promo: 7, cls: 'celestial', req: 27, name: '홍무기', kind: 'spell', fx: '37', dmg: 30, cd: 1.8, range: 7, count: 3, slow: 2,
    desc: '붉은 뱀을 풀어 몬스터 셋을 물고 느리게 한다' },
  cl_intrep: { promo: 8, cls: 'celestial', req: 30, name: '깨달음', kind: 'buff', buff: 'power', fx: '15', cd: 18, duration: 6, power: 1.2,
    desc: '깨달음을 얻어 잠시 공격력이 크게 오른다' },
  cl_defense: { promo: 8, cls: 'celestial', req: 30, name: '완전방어', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 6,
    desc: '완전한 방어로 잠시 받는 피해를 절반으로 줄인다' },
  cl_reindeer: { promo: 9, cls: 'celestial', req: 33, name: '강림술\'신록', kind: 'screen', fx: '141', dmg: 60, cd: 9,
    desc: '궁극기. 하늘의 신록이 강림해 화면의 모든 몬스터를 짓밟는다' },
  cl_ult: { cls: 'celestial', name: '전의상실', kind: 'ult', fx: '144', hpCost: 0.15,
    desc: '체력 15%와 마력을 모두 써서, 화면의 몬스터의 전의를 꺾는 일격을 가한다' },

  // 도깨비 (바람의나라 연 Job_9): its own skill list (Skills_Player 2091xxxx 일반, 2092xxxx 승급), each with the
  // effect, icon and sound of that 연 record (fx k_<id>, tools/yeon_dokkaebi_skills.json). 1차~3차 are its
  // 비급 books' (귀명·귀제·귀황), 4차~6차 by 연's numbering (귀성·신각·귀극); 연 has no 7차~9차 for the 도깨비, so
  // those take its remaining 일반 techniques (금은보화로구나, 귀체, 권선징악, 도깨비의 격노). 평탄화, 일격필살'괴력난신
  // and 도깨비폭풍 are particle effects in 연, which this renderer does not draw: they show the 도깨비's own
  // 금나와라 swing, 천벌 club and 쥐불놀이 wheel instead. The fx here is only the old fallback.
  dk_repel: { cls: 'dokkaebi', req: 1, name: '퇴격', kind: 'cleave', fx: '20', dmg: 17, cd: 0.8, depth: 1, max: 4,
    desc: '방망이를 휘둘러 앞쪽 몬스터 넷을 밀쳐 낸다' },
  dk_paddle: { cls: 'dokkaebi', req: 1, name: '밭다리걸기', kind: 'cleave', fx: '19', dmg: 16, cd: 2.2, depth: 1, max: 2, stun: 1,
    desc: '다리를 걸어 앞의 몬스터 둘을 넘어뜨린다(멈춤)' },
  dk_wisp: { cls: 'dokkaebi', req: 1, name: '도깨비불\'염류', kind: 'spell', fx: '7', dmg: 16, cd: 1.6, range: 6, count: 2,
    desc: '도깨비불을 날려 몬스터 둘을 태운다. 4단과 7단에 불이 하나씩 는다' },
  dk_strength: { cls: 'dokkaebi', req: 6, name: '완력', kind: 'buff', buff: 'power', fx: '6', cd: 14, duration: 4, power: 0.5,
    desc: '타고난 완력을 끌어올려 잠시 모든 피해가 늘어난다' },
  dk_punish: { cls: 'dokkaebi', req: 6, name: '일격필살\'징벌', kind: 'strike', fx: '139', dmg: 40, cd: 3.4, range: 4, radius: 0, count: 1,
    hitAt: 0.3, strongest: true, up: 'dk_super', desc: '가장 강한 몬스터(보스를 먼저)에게 징벌의 일격을 내리친다' },
  dk_hat: { cls: 'dokkaebi', req: 12, name: '도깨비감투', kind: 'buff', buff: 'stealth', fx: '36', cd: 14, duration: 2.5,
    desc: '도깨비감투를 써서 잠시 모습을 감춘다. 그동안 주는 피해가 커진다' },
  // 1차 귀명
  dk_roar: { promo: 1, cls: 'dokkaebi', req: 6, name: '괴성격', kind: 'cleave', fx: '20', dmg: 22, cd: 2.4, depth: 2, max: 6, stun: 0.5,
    desc: '괴성과 함께 앞쪽을 크게 후려쳐 몬스터 여섯을 친다' },
  dk_throw: { promo: 1, cls: 'dokkaebi', req: 6, name: '업어던지기', kind: 'strike', fx: '24', dmg: 26, cd: 2.8, range: 3, radius: 1, count: 1,
    hitAt: 0.3, stun: 1, desc: '몬스터를 업어 메쳐 그 자리와 주위를 친다' },
  // 2차 귀제
  dk_whirl: { promo: 2, cls: 'dokkaebi', req: 10, name: '회전회오리', kind: 'nova', fx: '25', dmg: 22, cd: 2.8, radius: 1,
    desc: '방망이를 들고 회오리처럼 돌아 둘러싼 몬스터를 친다' },
  dk_wispexp: { promo: 2, cls: 'dokkaebi', req: 10, name: '도깨비불\'폭살', kind: 'strike', fx: '147', dmg: 20, cd: 2.8, range: 6, radius: 1, count: 2,
    hitAt: 0.3, desc: '도깨비불을 터뜨려 몬스터 둘과 그 주위를 태운다' },
  // 3차 귀황
  dk_judgment: { promo: 3, cls: 'dokkaebi', req: 14, name: '일격필살\'천벌', kind: 'strike', fx: '139', dmg: 46, cd: 3.4, range: 5, radius: 1, count: 1,
    hitAt: 0.35, strongest: true, desc: '하늘의 벌로 가장 강한 몬스터와 그 주위를 내리찍는다' },
  dk_shock: { promo: 3, cls: 'dokkaebi', req: 14, name: '도깨비불\'뇌격', kind: 'spell', fx: '89', dmg: 18, cd: 2.4, range: 7, count: 3, stun: 0.6,
    hitAt: 0.48, desc: '번개 도깨비불이 몬스터 셋을 치고 잠시 마비시킨다' },
  dk_flatten: { promo: 3, cls: 'dokkaebi', req: 14, name: '평탄화', kind: 'screen', fx: '141', dmg: 14, cd: 6, stun: 0.5,
    desc: '땅을 평평하게 내리쳐 화면의 모든 몬스터를 치고 잠시 멈춘다' },
  // 4차 귀성
  dk_fan: { promo: 4, cls: 'dokkaebi', req: 18, name: '도깨비부채', kind: 'line', fx: '22', dmg: 24, cd: 2.6, depth: 6,
    desc: '도깨비부채를 부쳐 몬스터가 가장 많은 쪽 일렬 여섯 칸을 날려 버린다' },
  dk_super: { promo: 4, cls: 'dokkaebi', req: 18, evolved: true, name: '일격필살\'괴력난신', kind: 'strike', fx: '139', dmg: 60, cd: 3.4, range: 5, radius: 1, count: 2,
    hitAt: 0.3, strongest: true, desc: '일격필살\'징벌 8단 + 4차 승급. 괴력으로 가장 강한 몬스터 둘과 그 주위를 부순다' },
  // 5차 신각
  dk_hamstring: { promo: 5, cls: 'dokkaebi', req: 21, name: '오금걸이', kind: 'strike', fx: '115', dmg: 28, cd: 3, range: 5, radius: 1, count: 2,
    hitAt: 0.3, slow: 3, desc: '오금을 걸어 몬스터 둘과 그 주위에 가시를 솟게 하고 둔화시킨다' },
  dk_firebat: { promo: 5, cls: 'dokkaebi', req: 21, name: '쥐불놀이', kind: 'spell', fx: '148', dmg: 30, cd: 2.4, range: 7, count: 3,
    desc: '도깨비의 궁극오의. 쥐불을 돌려 몬스터 셋에 불을 붙인다' },
  dk_weight: { promo: 5, cls: 'dokkaebi', req: 21, name: '천근추', kind: 'nova', fx: '25', dmg: 30, cd: 3.4, radius: 2, stun: 1,
    desc: '천 근의 무게로 내려앉아 둘레 두 칸의 몬스터를 짓누르고 멈춘다' },
  // 6차 귀극
  dk_storm: { promo: 6, cls: 'dokkaebi', req: 24, name: '도깨비폭풍', kind: 'nova', fx: '25', dmg: 36, cd: 3.4, radius: 2,
    desc: '불타는 바퀴처럼 몰아치는 폭풍으로 둘레 두 칸의 몬스터를 휩쓴다' },
  // 7차~9차: 연's other 도깨비 techniques
  dk_goldhit: { promo: 7, cls: 'dokkaebi', req: 27, name: '금은보화로구나', kind: 'strike', fx: '147', dmg: 32, cd: 2.4, range: 6, radius: 1, count: 3,
    hitAt: 0.3, desc: '방망이에서 쏟아진 금은보화가 몬스터 셋과 그 주위를 친다' },
  dk_body: { promo: 7, cls: 'dokkaebi', req: 27, name: '귀체', kind: 'heal', fx: '125', heal: 30, cd: 12, shieldT: 3,
    desc: '도깨비불을 몸에 받아들여 체력을 회복하고 잠시 보호막을 두른다' },
  dk_nemesis: { promo: 8, cls: 'dokkaebi', req: 30, name: '권선징악', kind: 'strike', fx: '139', dmg: 52, cd: 2.8, range: 5, radius: 1, count: 2,
    hitAt: 0.3, strongest: true, desc: '악을 벌하는 일격이 가장 강한 몬스터 둘과 그 주위를 친다' },
  dk_rage: { promo: 9, cls: 'dokkaebi', req: 33, name: '도깨비의 격노', kind: 'screen', fx: '141', dmg: 60, cd: 9,
    desc: '궁극기. 격노한 도깨비의 방망이가 화면의 모든 몬스터를 내리찍는다' },
  dk_ult: { cls: 'dokkaebi', name: '금나와라,뚝딱', kind: 'ult', fx: '144', hpCost: 0.2,
    desc: '체력 20%와 마력을 모두 써서, 도깨비방망이로 화면의 몬스터를 두들긴다' },

  // 차사 (바람의나라 연 Job_10): its own skill list (Skills_Player 210xxxxx), each with the effect, icon and
  // sound of that 연 record (fx k_<id>, tools/yeon_reaper_skills.json). 연 numbers the 차사's skills in one
  // run; its 승급 tiers come from its sound names (SFX_Reaper_1st_ … 6th_): 1차 수라마검·역공, 2차 풍혼일섬 (with
  // 흡기공·영혼걸음), 3차 무간업화·대영살·영검, 4차 분쇄섬·나선광륜, 5차 영기방출·영기부활, 6차 살극 (사자·사명자·
  // 사저·천명사·월직·일직). 연 has no 7차~9차 for the 차사: those take its remaining 일반 techniques (영혼족쇄,
  // 영기방벽, 개안, 저승문). 절섬, 나선광륜, 영기방출 and 저승문 are particle or broken-alpha effects in 연's
  // bundle: they show the 차사's own 풍혼일섬 swing, 살극 rings, 영기 spirit and 대영살 burst. The fx here
  // is only the old fallback.
  rp_cut: { cls: 'reaper', req: 1, name: '절섬', kind: 'cleave', fx: '20', dmg: 18, cd: 0.75, depth: 1, max: 6,
    desc: '백도로 앞쪽을 베어 몬스터 여섯을 끊어 낸다' },
  rp_flash: { cls: 'reaper', req: 1, name: '진섬\'연', kind: 'blink', fx: '52', dmg: 16, cd: 1.6, range: 5, count: 2,
    desc: '번쩍이며 몬스터 등 뒤로 파고들어 두 번 벤다' },
  rp_shot: { cls: 'reaper', req: 1, name: '영살', kind: 'spell', fx: '53', dmg: 18, cd: 1.8, range: 6, count: 2,
    desc: '영혼의 화살로 몬스터 둘을 꿰뚫는다. 4단과 7단에 하나씩 는다' },
  rp_walk: { cls: 'reaper', req: 6, name: '영혼걸음', kind: 'buff', buff: 'haste', fx: '7', cd: 14, duration: 4,
    desc: '혼의 걸음으로 잠시 모든 기술이 빨리 돈다' },
  rp_spiral: { cls: 'reaper', req: 6, name: '나선회륜', kind: 'nova', fx: '25', dmg: 24, cd: 2.4, radius: 1,
    desc: '백도를 나선으로 돌려 둘러싼 몬스터를 벤다' },
  rp_drain: { cls: 'reaper', req: 12, name: '흡기공', kind: 'heal', fx: '125', heal: 18, cd: 12,
    desc: '혼의 기운을 빨아들여 이따금 체력을 회복한다' },
  // 1차 사자
  rp_asura: { promo: 1, cls: 'reaper', req: 6, name: '수라마검', kind: 'cleave', fx: '20', dmg: 22, cd: 2.2, depth: 2, max: 6,
    up: 'rp_crush', desc: '수라의 검으로 앞쪽을 크게 베어 몬스터 여섯을 친다' },
  rp_counter: { promo: 1, cls: 'reaper', req: 6, name: '역공', kind: 'nova', fx: '25', dmg: 18, cd: 3, radius: 1, stun: 0.5,
    desc: '받아치는 혼의 기운으로 둘러싼 몬스터를 치고 잠시 멈춘다' },
  // 2차 사명자
  rp_wind: { promo: 2, cls: 'reaper', req: 10, name: '풍혼일섬', kind: 'line', fx: '22', dmg: 22, cd: 2.4, depth: 5,
    desc: '바람의 혼을 실은 일섬이 몬스터가 가장 많은 쪽 일렬 다섯 칸을 벤다' },
  // 3차 사저
  rp_inferno: { promo: 3, cls: 'reaper', req: 14, name: '무간업화', kind: 'strike', fx: '148', dmg: 18, cd: 3.4, range: 6, radius: 2, count: 1,
    hitAt: 0.35, ticks: 2, desc: '무간지옥의 업화를 대상 자리에 피워 그 주위를 거듭 태운다' },
  rp_arrow: { promo: 3, cls: 'reaper', req: 14, name: '대영살', kind: 'strike', fx: '147', dmg: 26, cd: 3, range: 7, radius: 1, count: 2,
    hitAt: 0.3, desc: '큰 영혼의 화살이 몬스터 둘과 그 주위를 터뜨린다' },
  rp_soulbuff: { promo: 3, cls: 'reaper', req: 14, name: '영검', kind: 'buff', buff: 'power', fx: '15', cd: 15, duration: 5, power: 0.6,
    desc: '백도에 영혼을 깃들여 잠시 모든 피해가 크게 늘어난다' },
  // 4차 천명사
  rp_crush: { promo: 4, cls: 'reaper', req: 18, evolved: true, name: '분쇄섬', kind: 'cleave', fx: '140', dmg: 28, cd: 2.6, depth: 3, max: 9,
    desc: '수라마검 8단 + 4차 승급. 앞쪽 넓은 범위의 몬스터 아홉을 부수듯 벤다' },
  rp_madness: { promo: 4, cls: 'reaper', req: 18, name: '나선광륜', kind: 'nova', fx: '25', dmg: 26, cd: 3.2, radius: 2,
    desc: '광기의 고리를 휘돌려 둘레 두 칸의 몬스터를 벤다' },
  // 5차 월직
  rp_burst: { promo: 5, cls: 'reaper', req: 21, name: '영기방출', kind: 'strike', fx: '115', dmg: 30, cd: 3, range: 6, radius: 1, count: 3,
    hitAt: 0.3, curse: 3, desc: '차사의 궁극오의. 모은 영기를 풀어 몬스터 셋과 그 주위를 치고 약화시킨다' },
  rp_resurrect: { promo: 5, cls: 'reaper', req: 21, name: '영기부활', kind: 'heal', fx: '125', heal: 28, cd: 13, shieldT: 3,
    desc: '영기로 몸을 되살려 체력을 회복하고 잠시 보호막을 두른다' },
  // 6차 일직
  rp_deadly: { promo: 6, cls: 'reaper', req: 24, name: '참살극', kind: 'strike', fx: '139', dmg: 48, cd: 3, range: 5, radius: 1, count: 2,
    hitAt: 0.3, strongest: true, desc: '가장 강한 몬스터 둘(보스를 먼저)에게 죽음의 일격을 내리친다' },
  // 7차~9차: 연's other 차사 techniques
  rp_chain: { promo: 7, cls: 'reaper', req: 27, name: '영혼족쇄', kind: 'spell', fx: '115', dmg: 30, cd: 1.8, range: 7, count: 3, slow: 3, bind: 0.5,
    desc: '영혼의 족쇄로 몬스터 셋을 묶어 피해를 주고 느리게 한다. 광역기를 모으는 보스는 묶여 끊긴다' },
  rp_barrier: { promo: 7, cls: 'reaper', req: 27, name: '영기방벽', kind: 'buff', buff: 'shield', fx: '33', cd: 15, duration: 6,
    desc: '영기의 방벽을 둘러 잠시 받는 피해를 절반으로 줄인다' },
  rp_eye: { promo: 8, cls: 'reaper', req: 30, name: '개안', kind: 'buff', buff: 'power', fx: '15', cd: 18, duration: 6, power: 1.2,
    desc: '저승의 눈을 떠 잠시 공격력이 크게 오른다' },
  rp_gate: { promo: 9, cls: 'reaper', req: 33, name: '저승문', kind: 'screen', fx: '141', dmg: 60, cd: 9, slow: 2, bind: 0.5,
    desc: '궁극기. 저승의 문을 열어 화면의 모든 몬스터를 끌어들여 친다. 광역기를 모으는 보스는 묶여 끊긴다' },
  rp_ult: { cls: 'reaper', name: '차사강림', kind: 'ult', fx: '144', hpCost: 0.2,
    desc: '체력 20%와 마력을 모두 써서, 저승차사의 힘으로 화면의 몬스터를 벤다' },
};

// 차수별 고유 기술 (TIER_SKILLS): each a mechanic of its own (game.js TIER_KINDS), so a class has more
// than "a bigger blow" to pick at every 승급. Names are the class's own 연 records (Skills_Player and
// its older numbering: 유인, 사슬벼락, 연사, 회천, 뇌기지체 ...), 연's shared techniques where the class
// has no more of its own (청명파살, 운화, 백열장, 약육강식, 분골쇄신, 호신강기, 폭화분격) and, for the 차사's
// 9차, the name of 연's 원혼소환 (a monster technique in 연; the 차사 has no tenth record). Icons and
// effects: tools/yeon_tier_skills.json (k_<id> where 연 has the effect; else fx names one already in
// the build). ck: the plain kind a companion casts it as (tierKit, memberTierCast); none = left out.
// fx2: a second picture (the blow, the burst, the orb). Damage and waits sit on each tier's curve.
const TIER_SKILLS = {
  // 전사
  w_lure: { cls: 'warrior', req: 4, name: '유인', kind: 'taunt', fx: 'k_w_roar', hit: 8, cd: 10, range: 4, duration: 3,
    desc: '네 칸 안의 몬스터를 곁으로 끌어모아 치고, 잠시 받는 피해가 절반이 된다' },
  w_will: { cls: 'warrior', req: 9, name: '의지의외침', kind: 'cleanse', fx: 'k_w_will', hit: 10, cd: 12, duration: 3, stun: 0.8, radius: 1,
    desc: '외침으로 몸에 걸린 해로운 상태를 모두 떨치고, 곁의 몬스터를 기절시키며 잠시 모든 기술이 빨리 돈다' },
  w_gale: { promo: 1, cls: 'warrior', req: 6, name: '영풍진격', kind: 'charge', fx: 'k_w_rush', fx2: 'k_w_tiger', dmg: 22, cd: 3, range: 5, radius: 1, stun: 0.8, ck: 'nova',
    desc: '무적이 되어 몬스터가 가장 많이 모인 곳으로 돌진해 내리찍고 둘레를 기절시킨다' },
  w_tarok: { promo: 6, cls: 'warrior', req: 24, name: '타력광풍', kind: 'spin', fx: 'k_w_chohon', dmg: 30, cd: 5, radius: 1, ticks: 8, tick: 0.3, ck: 'nova',
    desc: '광풍처럼 몸을 돌려 2.4초 동안 둘레의 몬스터를 거듭 베며, 도는 사이에도 움직일 수 있다' },
  w_gwangya: { promo: 7, cls: 'warrior', req: 27, name: '광야건곤', kind: 'execute', fx: 'k_w_flash', dmg: 36, cd: 3.5, depth: 3, below: 0.3, ck: 'cleave', max: 9,
    desc: '앞쪽 역삼각형을 가른다. 체력이 30% 아래인 몬스터는 단숨에 쓰러지고, 상처가 깊을수록 더 아프다' },
  w_hogi: { promo: 9, cls: 'warrior', req: 33, name: '호기방출', kind: 'gust', fx: 'k_w_blackdragon', hit: 34, cd: 14, duration: 5, radius: 1, tick: 0.4, power: 0.2,
    desc: '호기의 바람을 5초 동안 두른다. 바람이 둘레의 몬스터를 거듭 치고 밀어내며, 그동안 피해가 20% 는다' },
  // 도적
  r_chamgan: { promo: 7, cls: 'rogue', req: 27, name: '참간맹습', kind: 'hop', fx: 'k_r_dance', dmg: 30, cd: 3, range: 5, count: 4, stun: 0.5, ck: 'blink',
    desc: '몬스터에서 몬스터로 번개처럼 옮겨 다니며 넷을 차례로 베고 잠시 멈춘다' },
  r_hyeoldok: { promo: 8, cls: 'rogue', req: 30, name: '혈독주입', kind: 'zone', fx: 'g_poison_purple', fx2: 'y_hyeoldok', dmg: 26, cd: 6, radius: 2, duration: 4, tick: 0.5, k: 0.3, at: 'self', dot: 'venom', ck: 'strike',
    desc: '발밑에 피의 독을 퍼뜨린다. 4초 동안 독에 닿은 몬스터는 거듭 피해를 입고 맹독에 걸린다' },
  r_tudo: { promo: 9, cls: 'rogue', req: 33, name: '투도멸진', kind: 'mark', fx: 'g_curse_zod', fx2: 'k_r_amsal', dmg: 36, cd: 4.5, range: 5, count: 6, radius: 1, delay: 2, weak: 0.25, ck: 'strike',
    desc: '몬스터 여섯의 약점을 드러내 2초 동안 받는 피해를 25% 늘린 뒤, 약점이 한꺼번에 터진다' },
  // 주술사
  m_chain: { promo: 6, cls: 'mage', req: 24, name: '사슬벼락', kind: 'chain', fx: 'k_p_noejeon', dmg: 26, cd: 2.4, range: 7, count: 5, jump: 3, decay: 0.82, stun: 0.4, ck: 'spell',
    desc: '벼락이 몬스터에서 몬스터로 사슬처럼 튀어 다섯을 친다. 한 번 튈 때마다 조금씩 약해진다' },
  m_instant: { promo: 7, cls: 'mage', req: 27, name: '즉발시전', kind: 'reset', fx: 'k_m_magi', cd: 16, duration: 2,
    desc: '다른 모든 마법의 재사용 대기를 거의 끝내고, 잠시 모든 마법이 빨리 돈다' },
  m_seonsim: { promo: 9, cls: 'mage', req: 33, name: '선심단멸', kind: 'detonate', fx: 'k_m_manpa', fx2: 'k_m_curse', dmg: 34, cd: 3, range: 7, radius: 2, curse: 4, per: 0.35, ck: 'strike',
    desc: '대상 둘레에 저주를 내리고 터뜨린다. 저주, 둔화, 마비, 중독처럼 걸린 상태가 많을수록 더 크게 터진다' },
  // 도사
  p_honma: { promo: 6, cls: 'poet', req: 24, name: '혼마기', kind: 'stack', fx: 'k_p_daeseon', fx2: 'k_p_jiroe', dmg: 20, cd: 1.8, range: 7, count: 3, stacks: 4, per: 0.25, ck: 'spell',
    desc: '혼을 어지럽혀 몬스터 셋에 혼마를 쌓는다. 쌓일수록 아프고, 넷이 쌓이면 혼이 터져 둘레까지 친다' },
  p_saint: { promo: 8, cls: 'poet', req: 30, name: '신성제마술', kind: 'cleanse', fx: 'k_p_judge', heal: 26, cd: 15, duration: 2, party: true, ck: 'heal',
    desc: '자신과 동료에게 걸린 해로운 상태를 모두 걷어 내고 체력을 채우며, 잠시 어떤 공격도 받지 않는다' },
  p_seongi: { promo: 9, cls: 'poet', req: 33, name: '선기전도', kind: 'wave', fx: 'k_p_wave', dmg: 40, cd: 6, radius: 5, push: 2, shieldT: 3, ck: 'nova',
    desc: '선기가 둥글게 퍼져 다섯 칸까지 차례로 몬스터를 치고 밀어내며, 자신은 잠시 보호막을 두른다' },
  // 궁사
  a_cheong: { cls: 'archer', req: 3, name: '청명파살', kind: 'lance', fx: 'k_a_spiral', fx2: 'k_a_cheong', dmg: 16, cd: 2.2, depth: 9, grow: 0.12, ck: 'line',
    desc: '푸른 빛의 화살이 아홉 칸을 꿰뚫는다. 꿰뚫을 때마다 12%씩 강해진다' },
  a_cloud: { cls: 'archer', req: 8, name: '운상미보', kind: 'evade', fx: 'k_a_weebo', fx2: 'k_a_shot', hit: 14, cd: 7, count: 3, guard: 0.6, range: 6,
    desc: '구름 위를 걷듯 가까운 몬스터에게서 세 칸 물러나며 잠시 무적이 되고, 물러나며 셋에게 화살을 쏜다' },
  a_rapid: { promo: 1, cls: 'archer', req: 6, name: '연사', kind: 'flurry', fx: 'k_a_shot', dmg: 14, cd: 2.4, range: 6, hits: 6, k: 0.4, ck: 'spell',
    desc: '한 몬스터에게 화살 여섯 발을 쉴 새 없이 쏜다. 4단과 7단에 한 발씩 는다' },
  a_rod: { promo: 6, cls: 'archer', req: 24, name: '낙뢰충전', kind: 'totem', fx: 'k_a_thunder', fx2: 'k_dk_shock', hit: 26, cd: 8, range: 5, duration: 5, every: 0.6, k: 0.45, ck: 'strike', radius: 0,
    desc: '벼락을 모은 화살을 땅에 꽂는다. 5초 동안 둘레 다섯 칸의 몬스터에게 벼락이 잇달아 떨어진다' },
  a_tuhyeol4: { promo: 7, cls: 'archer', req: 27, name: '투혈사식', kind: 'mark', fx: 'g_nura_bleed', fx2: 'k_a_tuhyeol4', dmg: 40, cd: 4, range: 7, count: 3, radius: 1, delay: 1.5, hpCost: 0.04, strongest: true, ck: 'strike',
    desc: '피를 태워(체력 4%) 가장 강한 몬스터 셋에 피의 화살을 박는다. 1.5초 뒤 화살이 터져 둘레까지 친다' },
  a_unhwa: { promo: 9, cls: 'archer', req: 33, name: '운화', kind: 'rain', fx: 'y_baram', fx2: 'k_a_storm', dmg: 36, cd: 5, range: 7, radius: 3, drops: 10, dur: 2.5, k: 0.55, ck: 'strike',
    desc: '몬스터가 가장 많은 곳 위에 구름 문을 열어 2.5초 동안 화살 열 줄기를 쏟는다' },
  // 무사
  l_hoecheon: { cls: 'lancer', req: 3, name: '회천', kind: 'boomerang', fx: 'k_l_hoecheon', dmg: 14, cd: 2.2, depth: 5, ck: 'line',
    desc: '창을 회전시켜 던진다. 다섯 칸을 날아갔다 돌아오며 오가는 길의 몬스터를 두 번 친다' },
  l_noegi: { cls: 'lancer', req: 9, name: '뇌기지체', kind: 'orbit', fx: 'g_astra', fx2: 'h_hit_light', hit: 12, cd: 12, duration: 6, n: 3, k: 0.4, ck: 'nova', radius: 1,
    desc: '뇌기의 구슬 셋이 6초 동안 몸 둘레를 돌며 닿는 몬스터를 친다' },
  l_noegichim: { promo: 1, cls: 'lancer', req: 6, name: '뇌기침투', kind: 'knock', fx: 'k_x_l_meteor_shot', dmg: 22, cd: 2.6, depth: 4, push: 2, stun: 0.5, ck: 'line',
    desc: '뇌기를 실은 창끝으로 앞 네 칸을 꿰찔러 몬스터를 두 칸 밀어내고 잠시 멈춘다' },
  l_revenge: { promo: 6, cls: 'lancer', req: 24, name: '복수', kind: 'thorns', fx: 'k_l_reflect', fx2: 'h_ml_burst', hit: 30, cd: 14, duration: 6, radius: 1, tick: 0.5, k: 0.35, curse: 2,
    desc: '6초 동안 곁에서 덤비는 몬스터에게 복수의 분노로 거듭 되갚아 치고 약화시킨다' },
  l_weebo: { promo: 7, cls: 'lancer', req: 27, name: '위위비보', kind: 'evade', fx: 'k_a_weebo', fx2: 'k_l_spirit', hit: 34, cd: 8, guard: 1, radius: 1, after: true,
    desc: '깃털처럼 세 칸 물러나며 1초 동안 무적이 되고, 서 있던 자리에 남긴 잔상이 터져 둘레를 친다' },
  l_ungi: { promo: 9, cls: 'lancer', req: 33, name: '운기', kind: 'regen', fx: 'k_l_innate', hot: 3, cd: 18, duration: 6, mana: 0.2, ck: 'heal',
    desc: '기운을 모아 6초 동안 매 0.5초 최대 체력의 3%씩 회복하고 마력을 채운다' },
  // 격투가
  mk_whitepalm: { cls: 'monk', req: 3, name: '백열장', kind: 'knock', fx: 'k_mk_whitepalm', dmg: 18, cd: 2, depth: 3, push: 2, ck: 'line',
    desc: '하얀 장풍으로 앞 세 칸의 몬스터를 두 칸 밀쳐 낸다. 밀리다 막힌 몬스터는 잠시 멈춘다' },
  mk_whirl: { cls: 'monk', req: 9, name: '회오리', kind: 'vortex', fx: 'k_dk_whirl', dmg: 16, cd: 4, depth: 5, dur: 1.2, k: 0.35, ck: 'line',
    desc: '회오리를 앞으로 보내 다섯 칸을 휩쓴다. 곁의 몬스터를 길 위로 빨아들이며 거듭 친다' },
  mk_air: { promo: 1, cls: 'monk', req: 6, name: '허공답보', kind: 'charge', fx: 'k_mk_air', fx2: 'k_mk_quake', dmg: 24, cd: 3, range: 5, radius: 1, stun: 0.6, ck: 'nova',
    desc: '허공을 밟고 뛰어올라 몬스터가 가장 많은 곳에 내려앉으며 둘레를 친다' },
  mk_muhan: { promo: 6, cls: 'monk', req: 24, name: '무한류', kind: 'flurry', fx: 'h_ml_punch', fx2: 'k_mk_bung', dmg: 34, cd: 3, range: 2, hits: 10, k: 0.3, stun: 0.8, melee: true, ck: 'slash',
    desc: '앞의 한 몬스터에게 주먹 열 번을 끝없이 퍼붓고, 마지막 일격으로 띄워 잠시 멈춘다' },
  mk_stack: { promo: 8, cls: 'monk', req: 30, name: '권기중첩', kind: 'stack', fx: 'k_mk_pointblue', fx2: 'k_mk_pointburst', dmg: 30, cd: 1.8, range: 4, count: 3, stacks: 4, per: 0.25, ck: 'spell',
    desc: '권기를 몬스터 셋에 겹겹이 쌓는다. 쌓일수록 아프고, 넷이 쌓이면 권기가 터져 둘레까지 친다' },
  mk_yuk: { promo: 9, cls: 'monk', req: 33, name: '약육강식', kind: 'execute', fx: 'k_mk_kyokushin', dmg: 42, cd: 3, depth: 2, below: 0.35, ck: 'cleave', max: 6,
    desc: '약한 자는 강한 자의 먹이. 앞쪽을 쳐서 체력이 35% 아래인 몬스터는 단숨에 쓰러뜨린다' },
  // 마도사
  md_fice: { promo: 6, cls: 'magus', req: 24, name: '광폭구슬\'수', kind: 'zone', fx: 'k_md_orbice', fx2: 'k_x_md_orbice_shot', dmg: 26, cd: 5, range: 7, radius: 2, duration: 4, tick: 0.5, k: 0.3, slow: 2, ck: 'strike',
    desc: '물의 광폭구슬을 던져 대상 둘레를 4초 동안 얼음 땅으로 만든다. 그 위의 몬스터는 거듭 피해를 입고 느려진다' },
  md_flight: { promo: 7, cls: 'magus', req: 27, name: '광폭구슬\'뇌', kind: 'chain', fx: 'k_md_orblight', dmg: 30, cd: 2.4, range: 7, count: 5, jump: 3, decay: 0.85, stun: 0.4, ck: 'spell',
    desc: '전기의 광폭구슬이 맞은 몬스터에서 곁의 몬스터로 다섯 번 전파된다' },
  md_ffire: { promo: 9, cls: 'magus', req: 33, name: '광폭구슬\'화', kind: 'mark', fx: 'k_md_orbfire', fx2: 'k_md_bust', dmg: 46, cd: 3.5, range: 7, count: 2, radius: 2, delay: 1.2, ck: 'strike',
    desc: '불의 광폭구슬을 몬스터 둘에 붙인다. 1.2초 뒤 구슬이 터져 둘레 두 칸을 크게 태운다' },
  // 천인
  cl_gray: { promo: 6, cls: 'celestial', req: 24, name: '회색지대', kind: 'vortex', fx: 'g_grab_ghost', dmg: 30, cd: 4, depth: 6, dur: 1.4, k: 0.35, slow: 3, ck: 'line',
    desc: '거대한 회색 그림자가 앞으로 여섯 칸을 지나가며 닿는 몬스터를 끌어들여 치고 느리게 한다' },
  cl_wedge: { promo: 8, cls: 'celestial', req: 30, name: '그림자쐐기', kind: 'trap', fx: 'g_curse_zod', fx2: 'k_cl_armor', dmg: 34, cd: 6, range: 4, count: 5, radius: 1, duration: 8, stun: 1, ck: 'strike',
    desc: '몬스터 곁의 그림자 다섯 곳에 쐐기를 박는다. 8초 안에 몬스터가 다가오면 쐐기가 솟아 치고 묶는다' },
  cl_shatter: { promo: 9, cls: 'celestial', req: 33, name: '분골쇄신', kind: 'sacrifice', fx: 'k_cl_shatter', fx2: 'k_cl_slam', dmg: 40, cd: 6, radius: 2, hpCost: 0.12, k: 1.5, ck: 'nova',
    desc: '몸을 부수듯 체력 12%를 바쳐 둘레 두 칸을 내리친다. 바친 체력이 클수록 피해가 커진다' },
  // 도깨비
  dk_walk: { cls: 'dokkaebi', req: 4, name: '도깨비걸음', kind: 'charge', fx: 'k_x_dk_firebat_cast', fx2: 'k_dk_paddle', dmg: 18, cd: 3, range: 4, radius: 1, slow: 2, ck: 'nova',
    desc: '누구도 따라올 수 없는 걸음으로 몬스터 무리 한가운데 뛰어들어 둘레를 치고 느리게 한다' },
  dk_wisp1: { cls: 'dokkaebi', req: 9, name: '도깨비불 1성', kind: 'orbit', fx: 'g_flame', fx2: 'h_hit_fire', hit: 12, cd: 11, duration: 6, n: 2, k: 0.45, dot: 'burn', ck: 'nova', radius: 1,
    desc: '도깨비불 둘이 6초 동안 몸 둘레를 돌며 닿는 몬스터를 태운다(화상)' },
  dk_mook: { promo: 1, cls: 'dokkaebi', req: 6, name: '메밀묵섭취', kind: 'regen', fx: 'k_dk_body', hot: 2.5, cd: 16, duration: 5, shieldT: 3, ck: 'heal',
    desc: '아껴 둔 메밀묵을 먹어 5초 동안 체력을 조금씩 채우고, 잠시 받는 피해가 절반이 된다' },
  dk_wisp2: { promo: 6, cls: 'dokkaebi', req: 24, name: '도깨비불 2성', kind: 'totem', fx: 'k_dk_wisp', tint: 'sepia(1) saturate(5) hue-rotate(-30deg)', fxk: 1.35, fx2: 'h_hit_fire', hit: 28, cd: 8, range: 5, duration: 6, every: 0.5, k: 0.35, dot: 'burn', ck: 'strike', radius: 0,
    desc: '도깨비불 화로를 세운다. 6초 동안 둘레 다섯 칸의 몬스터에게 불덩이를 잇달아 날린다' },
  dk_maryu: { promo: 8, cls: 'dokkaebi', req: 30, name: '마류귀체', kind: 'thorns', fx: 'k_dk_strength', fx2: 'h_hit_fire', hit: 32, cd: 14, duration: 6, radius: 1, tick: 0.5, k: 0.35, drain: 0.01,
    desc: '6초 동안 곁에서 덤비는 몬스터를 거듭 되받아치며, 칠 때마다 체력을 조금씩 되찾는다' },
  dk_wisp3: { promo: 9, cls: 'dokkaebi', req: 33, name: '도깨비불 3성', kind: 'barrage', fx: 'g_sinsu_jujak_fire', fx2: 'k_dk_wispexp', dmg: 38, cd: 3.5, depth: 6, n: 7, k: 0.6, radius: 1, ck: 'spell', count: 3, range: 6,
    desc: '도깨비불 일곱을 부채꼴로 날린다. 몬스터에 닿은 불은 터져 둘레까지 태운다' },
  // 차사
  rp_convert: { cls: 'reaper', req: 4, name: '영기변환', kind: 'stack', fx: 'k_rp_shot', fx2: 'k_rp_burst', dmg: 14, cd: 1.8, range: 5, count: 2, stacks: 4, per: 0.25, ck: 'spell',
    desc: '베어 낸 영기를 몬스터 둘에 쌓는다. 쌓일수록 아프고, 넷이 쌓이면 영기가 터져 둘레까지 친다' },
  rp_nether: { promo: 1, cls: 'reaper', req: 6, name: '저승의기원', kind: 'regen', fx: 'k_rp_resurrect', hot: 2.5, cd: 15, duration: 4, shieldT: 2, ck: 'heal',
    desc: '저승의 기운으로 4초 동안 체력을 조금씩 채우고, 잠시 보호막을 두른다' },
  rp_resonate: { promo: 2, cls: 'reaper', req: 10, name: '영혼공명', kind: 'orbit', fx: 'g_jinhon', fx2: 'k_rp_shot', hit: 14, cd: 12, duration: 6, n: 3, k: 0.45, slow: 1, ck: 'nova', radius: 1,
    desc: '공명하는 영혼 셋이 6초 동안 몸 둘레를 돌며 닿는 몬스터를 치고 느리게 한다' },
  rp_guard: { promo: 4, cls: 'reaper', req: 18, name: '호신강기', kind: 'shieldburst', fx: 'k_cl_wall', fx2: 'k_rp_madness', hit: 30, cd: 12, duration: 4, radius: 2, stun: 0.6,
    desc: '강기를 둘러 4초 동안 받는 피해가 절반이 되고, 강기가 풀릴 때 터져 둘레 두 칸을 치고 멈춘다' },
  rp_bomb: { promo: 6, cls: 'reaper', req: 24, name: '폭화분격', kind: 'mark', fx: 'g_god_of_fire', fx2: 'k_rp_bomb', dmg: 42, cd: 4, range: 6, count: 3, radius: 1, delay: 1.4, dot: 'burn', ck: 'strike',
    desc: '몬스터 셋에 업화의 불씨를 심는다. 1.4초 뒤 불씨가 터져 둘레까지 태운다(화상)' },
  rp_wraith: { promo: 9, cls: 'reaper', req: 33, name: '원혼소환', kind: 'totem', fx: 'k_rp_soulbuff', fx2: 'k_rp_shot', hit: 36, cd: 8, range: 6, duration: 6, every: 0.45, k: 0.35, shots: 2, ck: 'strike', radius: 0,
    desc: '원혼을 불러 세운다. 6초 동안 원혼이 둘레 여섯 칸의 몬스터 둘씩에게 혼의 화살을 잇달아 쏜다' },
};
Object.assign(SKILLS, TIER_SKILLS);
// The late ones come by 계승 in the place of a spell of their line (PRE below).
const TIER_PRE = {
  w_tarok: 'w_chohon', w_gwangya: 'w_roar3', w_hogi: 'w_tarok', r_chamgan: 'r_dance', r_hyeoldok: 'r_drain', r_tudo: 'r_jiok',
  m_chain: 'm_cheonggi', m_instant: 'm_magi', m_seonsim: 'm_curse', p_honma: 'p_weaken', p_saint: 'p_baekho2', p_seongi: 'p_daeseon',
  a_rod: 'a_freeze', a_tuhyeol4: 'a_breakair', a_unhwa: 'a_storm', l_revenge: 'l_innate', l_weebo: 'l_wind', l_ungi: 'l_revenge',
  mk_muhan: 'mk_uppercut', mk_stack: 'mk_pointburst', mk_yuk: 'mk_kyokushin', md_fice: 'md_orbice', md_flight: 'md_orblight',
  md_ffire: 'md_orbfire', cl_gray: 'cl_storm', cl_wedge: 'cl_bind', cl_shatter: 'cl_slam', dk_wisp2: 'dk_wisp1', dk_maryu: 'dk_body',
  dk_wisp3: 'dk_wisp2', rp_bomb: 'rp_inferno', rp_wraith: 'rp_bomb',
};
// 승급: each class's own conquests, in order. 1차 쥐굴, 2차 사슴굴, 3차 흉가, 4차 도깨비굴, 5차 요괴굴, 6차 왕궁, 7차 무신의 탑, 8차 기린산, 9차 타계 마령굴.
// 승급: each class's own conquests, in order. 1차 쥐굴, 2차 사슴굴, 3차 흉가, 4차 도깨비굴.
// The spell tree: three 계열 a class, each running from the first spells to the 9차; a spell of
// 5차 and beyond comes on the cards only once the one before it in its 계열 is at 3단 in this
// hunt (pre), and each class's 9차 궁극기 is the awakening of its 7차 spell at 8단 (up).
export const BRANCHES = {
  warrior: [
    { name: '검기', note: '일렬로 베고 돌진해 뚫는다', ids: ['w_slash', 'w_fly', 'w_sword', 'w_rush', 'w_flash', 'w_advance', 'w_swords'] },
    { name: '백호', note: '범위로 베어 쓸어낸다', ids: ['w_tiger', 'w_howl', 'w_roar2', 'w_dragon', 'w_thunder', 'w_blackdragon', 'w_myriad'] },
    { name: '투혼', note: '기세를 올리고 붙잡는다', ids: ['w_buff', 'w_jin', 'w_lion', 'w_stone', 'w_frenzy', 'w_sentence', 'w_dawn'] },
  ],
  rogue: [
    { name: '검무', note: '날아들어 연달아 벤다', ids: ['r_blink', 'r_dance', 'r_flysword', 'r_hidden', 'r_bloom', 'r_flamesword', 'r_bloodslash', 'r_gale'] },
    { name: '암기', note: '던지고 꿰뚫는다', ids: ['r_bolt', 'r_formless', 'r_venom', 'r_shuriken', 'r_kill', 'r_shadowstar', 'r_chainstar'] },
    { name: '그림자', note: '숨고 분신으로 싸운다', ids: ['r_stealth', 'r_clone', 'r_budong', 'r_phantom', 'r_shadowclone'] },
  ],
  mage: [
    { name: '화염', note: '태워 없앤다', ids: ['m_fire', 'm_sammae', 'm_fire3', 'm_desert', 'm_inferno', 'm_kalpa'] },
    { name: '빙뢰', note: '얼리고 번개로 친다', ids: ['m_ice', 'm_quake', 'm_frost', 'm_twin', 'm_cross', 'm_coldveil', 'm_thunderball', 'm_shards', 'm_gale'] },
    { name: '주술', note: '저주하고 묶고 빠르게', ids: ['m_curse', 'm_para', 'm_magi', 'm_wisdom', 'm_shift'] },
  ],
  poet: [
    { name: '기원', note: '살리고 채운다', ids: ['c_heal', 'p_baekho', 'p_spirit', 'p_phoenix', 'p_realm', 'p_warmth', 'p_skyspirit'] },
    { name: '천벌', note: '하늘의 벌로 친다', ids: ['p_orb', 'p_quake', 'p_judge', 'p_burst', 'p_flash', 'p_thunderbomb'] },
    { name: '진법', note: '진을 펼쳐 지키고 누른다', ids: ['p_barrier', 'p_aegis', 'p_wave', 'p_wargod', 'p_bagua', 'p_dragongod', 'p_bind', 'p_taiji'] },
  ],
  archer: [
    { name: '사격', note: '멀리서 꿰뚫는다', ids: ['a_shot', 'a_spiral', 'a_silence', 'a_tempest', 'a_inferno', 'a_chase', 'a_chain', 'a_air', 'a_blood5'] },
    { name: '마탄', note: '터뜨리고 쏟아붓는다', ids: ['a_aim', 'a_firewall', 'a_flame', 'a_bomb', 'a_freeze', 'a_storm', 'a_breakair', 'a_whirl', 'a_allwhirl', 'a_fetter', 'a_eagle'] },
    { name: '궁술', note: '화살을 강화하고 몸을 지킨다', ids: ['a_ice', 'a_coverfire', 'a_thunder', 'a_bloodsuck', 'a_shadow', 'a_weebo', 'a_bless'] },
  ],
  lancer: [
    { name: '창술', note: '일렬로 꿰찌른다', ids: ['l_moon', 'l_phantom', 'l_spiral', 'l_rush', 'l_firedragon', 'l_annihil', 'l_javelin', 'l_moonfull'] },
    { name: '창격', note: '휘두르고 내리꽂는다', ids: ['l_halfmoon', 'l_meteor', 'l_rise', 'l_illusion', 'l_extinct', 'l_waves', 'l_burst', 'l_genesis', 'l_extinct2', 'l_formless', 'l_dragon', 'l_release', 'l_spirit'] },
    { name: '기공', note: '기를 돌려 몸을 지킨다', ids: ['l_wind', 'l_innate', 'l_unity', 'l_guard', 'l_thunder', 'l_union', 'l_reflect'] },
  ],
  monk: [
    { name: '권법', note: '파고들어 두들긴다', ids: ['mk_bung', 'mk_sudden', 'mk_smash', 'mk_body', 'mk_uppercut', 'mk_wolf', 'mk_combo', 'mk_kyokushin', 'mk_resonance'] },
    { name: '점혈', note: '혈을 짚어 묶고 터뜨린다', ids: ['mk_pointblue', 'mk_pointlight', 'mk_pointburst', 'mk_buddha', 'mk_quake', 'mk_rupture', 'mk_advent', 'mk_point', 'mk_aventhit'] },
    { name: '내공', note: '기를 돌려 몸을 지킨다', ids: ['mk_switch', 'mk_endure', 'mk_spirit', 'mk_diamond', 'mk_technique', 'mk_focus', 'mk_feint', 'mk_origin'] },
  ],
  magus: [
    { name: '기공', note: '구슬과 광선으로 친다', ids: ['md_sphere', 'md_arrow', 'md_orbice', 'md_orblight', 'md_orbfire', 'md_cross', 'md_ray', 'md_exfrenzy', 'md_crossfrenzy', 'md_storm', 'md_stormfrenzy'] },
    { name: '광폭', note: '광폭기로 휩쓴다', ids: ['md_spirit', 'md_frenzyexp', 'md_decay', 'md_wave', 'md_silence', 'md_bust', 'md_absorb', 'md_bloodbat', 'md_resonance', 'md_wavefrenzy'] },
    { name: '금기', note: '결계와 기원으로 버틴다', ids: ['md_enhance', 'md_heal', 'md_amulet', 'md_recovery', 'md_boundary', 'md_yinyang', 'md_frenetic', 'md_manafill'] },
  ],
  celestial: [
    { name: '천벌', note: '하늘의 불꽃과 번개를 떨어뜨린다', ids: ['cl_boom', 'cl_crow', 'cl_armor', 'cl_storm', 'cl_storm2', 'cl_bind', 'cl_thunder', 'cl_crowfire', 'cl_ego', 'cl_gumiho', 'cl_reindeer'] },
    { name: '질주', note: '몬스터 사이로 뛰어든다', ids: ['cl_ago', 'cl_moment', 'cl_acumen', 'cl_brilliant', 'cl_slam', 'cl_claw', 'cl_tiger'] },
    { name: '수호', note: '피를 빼앗고 몸을 지킨다', ids: ['cl_blood', 'cl_yeorae', 'cl_wall', 'cl_blood2', 'cl_bagua', 'cl_snake', 'cl_intrep', 'cl_defense'] },
  ],
  dokkaebi: [
    { name: '일격', note: '강한 적을 내리찍는다', ids: ['dk_punish', 'dk_throw', 'dk_judgment', 'dk_super', 'dk_hamstring', 'dk_nemesis', 'dk_rage'] },
    { name: '방망이', note: '휘두르고 휩쓴다', ids: ['dk_repel', 'dk_paddle', 'dk_roar', 'dk_whirl', 'dk_flatten', 'dk_fan', 'dk_weight', 'dk_storm', 'dk_goldhit'] },
    { name: '도깨비불', note: '불을 날리고 몸을 감춘다', ids: ['dk_wisp', 'dk_strength', 'dk_hat', 'dk_wispexp', 'dk_shock', 'dk_firebat', 'dk_body'] },
  ],
  reaper: [
    { name: '검술', note: '베고 파고든다', ids: ['rp_cut', 'rp_flash', 'rp_asura', 'rp_wind', 'rp_crush', 'rp_deadly', 'rp_spiral', 'rp_madness', 'rp_counter'] },
    { name: '영혼', note: '혼을 쏘고 불태운다', ids: ['rp_shot', 'rp_inferno', 'rp_arrow', 'rp_burst', 'rp_chain', 'rp_gate'] },
    { name: '저승', note: '기운을 빨고 몸을 지킨다', ids: ['rp_walk', 'rp_drain', 'rp_soulbuff', 'rp_resurrect', 'rp_barrier', 'rp_eye'] },
  ],
};
// The 차수별 기술 in their 계열 (index of the class's branch above).
const TIER_BRANCH = {
  w_gale: 0, w_gwangya: 0, w_tarok: 1, w_hogi: 1, w_lure: 2, w_will: 2,
  r_chamgan: 0, r_tudo: 1, r_hyeoldok: 1,
  m_seonsim: 2, m_chain: 1, m_instant: 2,
  p_saint: 0, p_honma: 1, p_seongi: 2,
  a_cheong: 0, a_rapid: 0, a_unhwa: 1, a_rod: 1, a_tuhyeol4: 1, a_cloud: 2,
  l_hoecheon: 0, l_noegichim: 0, l_weebo: 1, l_noegi: 2, l_revenge: 2, l_ungi: 2,
  mk_whitepalm: 0, mk_muhan: 0, mk_yuk: 0, mk_whirl: 1, mk_stack: 1, mk_air: 2,
  md_fice: 0, md_flight: 0, md_ffire: 1,
  cl_shatter: 0, cl_gray: 1, cl_wedge: 2,
  dk_walk: 1, dk_wisp1: 2, dk_wisp2: 2, dk_wisp3: 2, dk_mook: 2, dk_maryu: 2,
  rp_convert: 0, rp_bomb: 1, rp_wraith: 1, rp_resonate: 1, rp_nether: 2, rp_guard: 2,
};
for (const [id, i] of Object.entries(TIER_BRANCH)) BRANCHES[SKILLS[id].cls][i].ids.push(id);

const PRE = {
  w_rush: 'w_sword', w_flash: 'w_rush', w_advance: 'w_flash', w_swords: 'w_flash',
  w_dragon: 'w_howl', w_thunder: 'w_dragon', w_blackdragon: 'w_thunder',
  w_stone: 'w_jin', w_frenzy: 'w_stone', w_sentence: 'w_lion', w_dawn: 'w_frenzy',
  r_hidden: 'r_flysword', r_bloom: 'r_hidden', r_flamesword: 'r_hidden', r_bloodslash: 'r_flamesword',
  r_venom: 'r_bolt', r_shuriken: 'r_venom', r_kill: 'r_formless', r_shadowstar: 'r_shuriken', r_chainstar: 'r_shadowstar',
  r_phantom: 'r_clone', r_shadowclone: 'r_phantom',
  m_desert: 'm_sammae', m_inferno: 'm_desert',
  m_frost: 'm_ice', m_twin: 'm_frost', m_cross: 'm_twin', m_coldveil: 'm_frost', m_thunderball: 'm_twin',
  m_shards: 'm_coldveil', m_gale: 'm_thunderball', m_wisdom: 'm_magi', m_shift: 'm_wisdom',
  p_realm: 'p_spirit', p_warmth: 'p_realm', p_skyspirit: 'p_warmth',
  p_judge: 'p_orb', p_burst: 'p_judge', p_flash: 'p_burst', p_thunderbomb: 'p_flash',
  p_wargod: 'p_aegis', p_bagua: 'p_wave', p_dragongod: 'p_wargod', p_bind: 'p_wave',
  a_inferno: 'a_tempest', a_chase: 'a_inferno', a_chain: 'a_chase', a_air: 'a_chain',
  a_fetter: 'a_whirl', a_eagle: 'a_fetter',
  a_bloodsuck: 'a_thunder', a_shadow: 'a_bloodsuck', a_weebo: 'a_shadow', a_bless: 'a_shadow',
  l_extinct2: 'l_extinct', l_annihil: 'l_rush', l_dragon: 'l_annihil', l_javelin: 'l_dragon', l_formless: 'l_burst',
  l_guard: 'l_unity', l_thunder: 'l_guard', l_union: 'l_guard', l_reflect: 'l_union', l_spirit: 'l_release',
  mk_combo: 'mk_wolf', mk_kyokushin: 'mk_combo', mk_advent: 'mk_rupture', mk_point: 'mk_advent', mk_technique: 'mk_diamond',
  mk_focus: 'mk_technique', mk_feint: 'mk_focus', mk_origin: 'mk_feint',
  md_bloodbat: 'md_silence', md_crossfrenzy: 'md_ray', md_stormfrenzy: 'md_crossfrenzy', md_storm: 'md_stormfrenzy', md_resonance: 'md_bloodbat',
  md_boundary: 'md_recovery', md_yinyang: 'md_boundary', md_frenetic: 'md_yinyang', md_manafill: 'md_frenetic',
  cl_tiger: 'cl_claw', cl_crowfire: 'cl_storm2', cl_bagua: 'cl_blood2', cl_ego: 'cl_crowfire', cl_gumiho: 'cl_ego',
  cl_snake: 'cl_bagua', cl_intrep: 'cl_snake', cl_defense: 'cl_intrep',
  dk_hamstring: 'dk_judgment', dk_firebat: 'dk_shock', dk_weight: 'dk_fan', dk_storm: 'dk_weight', dk_goldhit: 'dk_storm',
  dk_body: 'dk_firebat', dk_nemesis: 'dk_hamstring',
  rp_burst: 'rp_arrow', rp_resurrect: 'rp_soulbuff', rp_deadly: 'rp_madness', rp_chain: 'rp_deadly', rp_barrier: 'rp_resurrect',
  rp_eye: 'rp_barrier',
};
const AWAKEN = { w_thunder: 'w_myriad', r_bloom: 'r_gale', m_inferno: 'm_kalpa', p_bagua: 'p_taiji', a_chain: 'a_blood5', l_dragon: 'l_moonfull', mk_point: 'mk_aventhit', md_storm: 'md_wavefrenzy', cl_gumiho: 'cl_reindeer', dk_nemesis: 'dk_rage', rp_chain: 'rp_gate' };
for (const [id, from] of Object.entries(PRE)) SKILLS[id].pre = [from, 3];
for (const [id, from] of Object.entries(TIER_PRE)) SKILLS[id].pre = [from, 3];
for (const [from, into] of Object.entries(AWAKEN)) {
  SKILLS[from].up = into;
  SKILLS[into].evolved = true;
  SKILLS[into].desc = `${SKILLS[from].name} 8단 + 9차 승급. ` + SKILLS[into].desc;
}
// 정파·사파 (2026-12-11, 사용자 "정파 사파로 나누어서 특정시점에 선택을해서 스킬 구조도 선택한 거에 따라 약간씩 다르게 … 마치 귀혼처럼"):
// 귀혼은 공력 40에 정파(체력·방어, 일대다)와 사파(공격, 일대일)로 갈렸다. 여기서는 3차 승급에 직업마다 하나를 고른다
// (game.js 정사). 정파는 몸이 단단해지고 여럿을 치는 기술이, 사파는 피해와 치명타가 오르고 하나를 노리는 기술이 세진다.
// 고른 쪽의 무공 둘(3차, 6차)을 익히고, 공적이 쌓이면 계급이 오른다. 무공 그림은 게임에서 쓰지 않던 연 원본.
export const SIDE_AT = 3;
export const SIDES = {
  jung: { name: '정파', short: '정', color: '#d8b040', hall: '무림맹', hp: 0.15, armor: 2, taken: -0.06, aoe: 0.25, single: 0,
    desc: '체력 +15%, 방어 +2, 받는 피해 -6%, 여럿을 치는 기술 피해 +25%. 주수 계열에 정공 여파(곁의 셋에게 30%, 가끔 기절)',
    feel: '정도를 걷는 무림의 협객들. 몸이 단단하고 여럿을 상대하는 데 강하다',
    ranks: [['무명소졸', 0], ['정파 문도', 20], ['협객', 60], ['대협', 150], ['무림맹 장로', 350], ['무림맹주', 800]] },
  sa: { name: '사파', short: '사', color: '#c03030', hall: '사도련', hp: -0.08, dmg: 0.05, crit: 0.05, leech: 0.004, aoe: 0, single: 0.15, big: 0.2,
    desc: '주는 피해 +5%, 치명타 확률 +5%, 처치마다 체력 0.4% 회복, 하나를 노리는 기술 피해 +15%, 우두머리, 정예, 쟁의 무사에게 피해 +20%, 체력 -8%. 주수 계열에 혈흔(출혈, 빈사의 몬스터 처결)',
    feel: '힘이 곧 법인 흑도의 고수들. 몸은 덜 단단하지만 하나를 노려 끝내는 데, 우두머리와 사람을 상대하는 데 강하다',
    ranks: [['무명소졸', 0], ['흑도 졸개', 20], ['흑도 무사', 60], ['사도 고수', 150], ['사도련 장로', 350], ['사도련주', 800]] },
};
export const SIDE_RANK_DMG = 0.01; // 계급 하나에 주는 피해 +1%
// 주수 계열 (스킬 구조): 직업의 세 계열 가운데 정파와 사파가 닦는 계열이 다르다 (data.js BRANCHES의 몇 번째). 그 계열 기술이 자동 추천과
// 성장에서 앞서고 진영의 수법이 실린다. 정파 정공 여파: 맞은 몬스터 곁 한 칸의 셋에게 그 일격의 30%, 10%로 잠깐 기절.
// 사파 혈흔: 맞은 몬스터에 출혈(3초, 겹칠수록 아픔, 우두머리는 안 걸림), 체력 10% 아래 일반 몬스터는 그 자리에서 처결, 그 계열 피해 +10%.
export const SIDE_BRANCH = {
  // (2026-12-11 점검: 주술사 사파가 화염 계열(기술 둘)뿐이라 빈약했다 → 화염과 주술 둘을 닦는다)
  warrior: { jung: 1, sa: 0 }, rogue: { jung: 0, sa: 1 }, mage: { jung: 1, sa: [0, 2] }, poet: { jung: 2, sa: 1 },
  archer: { jung: 1, sa: 0 }, lancer: { jung: 1, sa: 0 }, monk: { jung: 0, sa: 1 }, magus: { jung: 0, sa: 1 },
  celestial: { jung: 0, sa: [1, 2] }, dokkaebi: { jung: 1, sa: 0 }, reaper: { jung: 1, sa: 0 },
};
export const SIDE_RIDER = {
  jung: { name: '정공 여파', splash: 0.3, n: 3, stun: 0.1, stunSec: 0.5, w: 1.6 },
  sa: { name: '혈흔', bleed: 3, exec: 0.1, dmg: 0.1, w: 1.6 },
};
// 진영 오의 (2026-12-12 사용자 "직업별 정사에 따른 구분" → 오라·무공 그림 다음 셋째): 정사 여파(SIDE_RIDER)가 터질 때마다
// 게이지가 차고 (0.25초에 한 칸까지, max칸), 다 차면 dur초 동안 오의 상태. 정파는 등에 금빛 날개가 돋아 힘과 함께 받는 피해가 줄고,
// 사파는 핏빛 불꽃이 휘감아 힘이 크게 오르고 준 피해 일부를 빨아들인다. 끝나면 cool초 동안은 차지 않는다.
export const SIDE_OUGI = {
  jung: { name: '천강오의', dmg: 1.2, taken: 0.7, leech: 0, max: 40, dur: 7, cool: 6, col: '#ffd040' },
  sa: { name: '혈마오의', dmg: 1.4, taken: 1, leech: 0.02, max: 40, dur: 7, cool: 6, col: '#e02424' },
};
// 필살기 정사 (2차 개편 #80, 2026-12-13 사용자 "직업별 필살기 정사 개편"): 진영을 고른 뒤 같은 필살기도 갈래마다 다르게 끝난다.
// 그림은 그대로(기술끼리 그림을 나누지 않는다), 이름 앞머리와 끝맺음만 다르다. 정파 천강: 몸에 체력 shield 몫의 보호막(sec초)과
// 상태이상 해제. 사파 혈마: 지금 체력의 hpCost를 더 치르고 피해 ×dmg, 끝난 뒤 화면에 체력 exec 아래로 남은 몬스터(보스 제외)를 거둔다.
export const ULT_SIDE = {
  jung: { name: '천강', shield: 0.25, sec: 6, cleanse: true, desc: '필살기 뒤 체력 25% 보호막 6초, 상태이상 해제' },
  sa: { name: '혈마', hpCost: 0.1, dmg: 1.25, exec: 0.12, desc: '체력 10%를 더 치르고 필살기 피해 +25%, 끝나면 체력 12% 아래 몬스터를 거둔다' },
};
// 진영 승급 이름 (귀혼처럼 같은 직업도 갈래마다 이름이 다르다): 4차, 6차, 9차부터
export const SIDE_PROMO = {
  warrior: { jung: ['검협', '대검협', '검성'], sa: ['혈검', '혈검마', '검마'] },
  rogue: { jung: ['협도', '비협', '검선'], sa: ['암객', '살수', '혈영'] },
  mage: { jung: ['도술사', '현술사', '천술사'], sa: ['요술사', '혈술사', '마술사'] },
  poet: { jung: ['도인', '진인', '천사'], sa: ['방사', '요도', '마도인'] },
  archer: { jung: ['신궁협', '천궁협', '궁성'], sa: ['독궁', '혈궁', '궁마'] },
  lancer: { jung: ['창협', '대창협', '창성'], sa: ['혈창', '광창', '창마'] },
  monk: { jung: ['권협', '대권협', '권성'], sa: ['독수', '혈수', '권마'] },
  magus: { jung: ['기공사', '현공사', '천공사'], sa: ['광마사', '혈마사', '천마사'] },
  celestial: { jung: ['천위', '천장', '천성'], sa: ['천랑', '천귀', '천마'] },
  dokkaebi: { jung: ['귀협', '대귀협', '귀성'], sa: ['악귀', '혈귀', '귀마'] },
  reaper: { jung: ['명사', '명부사', '명왕'], sa: ['혼객', '혈혼', '사신'] },
};
export const sidePromoName = (cls, side, n) => (SIDE_PROMO[cls] && SIDE_PROMO[cls][side] && n >= 4 ? SIDE_PROMO[cls][side][n >= 9 ? 2 : n >= 6 ? 1 : 0] : '');
Object.assign(SKILLS, {
  x_cheongang: { cls: 'all', side: 'jung', promo: 3, req: 8, name: '천강진기', kind: 'nova', fx: 'k_p_cheonseon', dmg: 36, cd: 5, radius: 1, stun: 0.6,
    desc: '정파의 무공. 몸에서 천강의 기운을 터뜨려 둘레의 몬스터를 치고 잠시 기절시킨다' },
  x_cheonroe: { cls: 'all', side: 'jung', promo: 6, req: 18, name: '천뢰신공', kind: 'strike', fx: 'xt_cheonroe', dmg: 45, cd: 4, range: 7, radius: 1, count: 2,
    hitAt: 0.3, shape: 'plus', strongest: true, desc: '정파의 무공. 벼락을 불러 가장 강한 몬스터 둘과 그 상하좌우를 내리친다' },
  x_heupseong: { cls: 'all', side: 'sa', promo: 3, req: 8, name: '흡성대법', kind: 'nova', fx: 'k_md_yinyang', dmg: 31, cd: 5, radius: 1, drain: 0.012,
    desc: '사파의 마공. 둘레 몬스터의 기를 빨아들이며 치고, 맞은 몬스터 하나에 최대 체력의 1.2%를 채운다' },
  x_hyeolma: { cls: 'all', side: 'sa', promo: 6, req: 18, name: '혈마강림', kind: 'nova', fx: 'k_md_frenetic', dmg: 70, cd: 6, radius: 2, hpCost: 0.05,
    desc: '사파의 마공. 체력 5%를 바쳐 혈마의 기운을 터뜨리고 둘레 두 칸을 크게 친다' },
  // 계급 무공 (sideRank: 그 계급부터, 대협·사도 고수): 익히려면 공적을 쌓아야 한다
  x_geumgang: { cls: 'all', side: 'jung', promo: 6, sideRank: 3, req: 22, name: '금강불괴', kind: 'buff', buff: 'power', power: 0.3, fx: 'k_md_boundary', cd: 18, duration: 5,
    alsoShield: 2.5, aura: 14, auraR: 1, desc: '정파의 절기. 5초 동안 금강불괴의 몸이 되어 처음 2.5초는 피해를 받지 않고, 힘이 30% 오르며 곁의 몬스터를 거듭 친다' },
  x_cheonma: { cls: 'all', side: 'sa', promo: 6, sideRank: 3, req: 22, name: '천마해체대법', kind: 'buff', buff: 'power', power: 0.6, fx: 'k_md_silence', cd: 18, duration: 6,
    drain: 0.06, crit: 0.15, hpCost: 0.15, desc: '사파의 절기. 체력 15%를 태워 6초 동안 힘 +60%, 치명타 확률 +15%, 준 피해의 6%를 체력으로 빨아들인다' },
});

// The 5차+ spells' own looks. The old site has an effect for every spell up to 4차; past that
// the game borrows them, so each spell here picks its own (some from effects no spell used)
// and its own colour, drawn as a canvas/CSS filter over the effect and its icon: no two read
// alike. [effect, colour, size]. c(h): recolour to hue h; h(d): turn the hues by d degrees.
// 8·9차 spells also carry the real icon from the game's own skill window (assets/skillicon/).
const c = h => `sepia(1) saturate(5) hue-rotate(${h - 40}deg)`;
const LOOKS = {
  w_rush: ['22', c(205), 1.3], w_stone: ['9', c(35), 1.2], w_dragon: ['140', c(55), 1.3],
  w_frenzy: ['25', c(0), 1], w_thunder: ['141', c(55), 1], w_flash: ['139', c(200), 1],
  w_blackdragon: ['141', c(350), 1.25], w_sentence: ['20', c(170), 1.2], w_dawn: ['42', c(15), 1.3],
  w_swords: ['22', c(185), 1.4], w_advance: ['121', c(45), 1.2],
  r_venom: ['37', c(110), 1.2], r_phantom: ['33', c(275), 1.2], r_shuriken: ['145', c(0), 0.9],
  r_hidden: ['144', c(260), 1], r_bloom: ['145', c(330), 1], r_kill: ['144', c(0), 1],
  r_flamesword: ['144', c(290), 1.2], r_shadowstar: ['37', c(270), 1.4], r_shadowclone: ['33', c(215), 1.3],
  r_bloodslash: ['145', c(350), 1.2], r_chainstar: ['145', c(240), 1.1],
  m_frost: ['68', c(195), 1.3], m_wisdom: ['115', c(280), 1], m_desert: ['148', c(40), 1],
  m_twin: ['89', c(275), 1.2], m_cross: ['147', c(200), 1], m_inferno: ['148', c(10), 1],
  m_thunderball: ['118', c(205), 1], m_shift: ['98', c(210), 1], m_coldveil: ['96', c(220), 1.2],
  m_gale: ['24', c(150), 1.3], m_shards: ['129', c(185), 1.2],
  p_judge: ['89', c(50), 1.2], p_wargod: ['132', c(0), 1], p_burst: ['131', c(45), 1.1],
  p_realm: ['13', c(120), 1.3], p_bagua: ['134', c(50), 1.4], p_dragongod: ['150', c(200), 1],
  p_flash: ['68', c(190), 1.2], p_bind: ['115', c(50), 1.2], p_warmth: ['125', c(205), 1],
  p_thunderbomb: ['89', c(40), 1.3], p_skyspirit: ['135', c(185), 1.1],
};
for (const [id, [fx, tint, k]] of Object.entries(LOOKS)) Object.assign(SKILLS[id], { fx, tint, fxk: k });
// 바람의나라 연's own effects (the official 5차 승급 skill previews, the 마도사's, 주작 and 현무; previews
// with the test character standing in them are left out):
// where one matches a spell, it is that spell's picture, untinted. A build without them keeps
// the looks above (game.js checks M.fx).
export const YEON_FX = {
  w_rush: 'y_gwangya', w_stone: 'y_baram', w_frenzy: 'y_frenzy', w_sentence: 'y_pilsal', w_advance: 'y_geukmyeol',
  w_swords: 'y_muhyeong', w_dragon: 'y_gwonmu',
  r_venom: 'y_hyeoldok', r_chainstar: 'y_chains', r_bloodslash: 'y_hyeolgi',
  r_flamesword: 'y_jujak',
  m_cross: 'y_sipja', m_shift: 'y_magisun', m_coldveil: 'y_honma', m_desert: 'y_yeomhwa', m_thunderball: 'y_gwangpok',
  m_frost: 'y_hyeonmu',
  p_realm: 'y_seongi', p_bind: 'y_roots', p_wargod: 'y_gwonsin',
  p_skyspirit: 'y_jeongi',
  // 4차 승급 previews (the official 4차 승급 notice) and 6차 승급 (its patch notes).
  w_ungong: 'y_ungong', w_roar2: 'y_geukbaekho', r_gaehyeol: 'y_gaehyeol', p_phoenix: 'y_phoenix', p_guard: 'y_geumgang',
  m_twin: 'y_saseul', r_hidden: 'y_chimyeong', m_inferno: 'y_jiok', p_bagua: 'y_bagua',
  w_blood: 'y_geukjin', r_shuriken: 'y_hwasal', w_dragon: 'y_hwaryong', r_kill: 'y_jaa',
  // m_shards keeps its tinted shards: 연's 서리 preview has the whole field and a character in it,
  // and p_thunderbomb its lightning (연's 봉황 is a phoenix, not a thunderbolt).
};

// ================================================================ 스킬 2차 개편 (2차 피드백)
// What players found wrong, and what this block does about it (audit: README "스킬 2차 개편"):
//  · another class's picture or name on a class's card (연's 5차 previews lent across classes: 황룡승천 wore
//    the 무사's 화룡사멸, 대살격 the 천인's 자아파괴, 무신의가호 the 격투가's 권신 …; 청명파살·운화·백열장·약육강식·
//    분골쇄신·호신강기·폭화분격·원혼소환 are every class's or a monster's, not the class's own) — each card now wears
//    its own class's 연 picture and a name from that class's own 연/원작 records, or is merged away;
//  · the same spell twice under two names (혈겁만파 and 만검귀종 were one picture; 분혼경천 and 질풍난무, 사슬벼락 and
//    천뢰마옥쌍구, 혈독주입 and 맹독표창 …) — one of each pair is merged into the other (SKILL_ALIAS keeps a saved
//    build's slot) or moved up into the 필살기 ladder below;
//  · the 필살기 one spell for all of 승급, the normal spell blown up — ULT_TIERS: four 필살기 a class, by 승급 band
//    (0~2차, 3~5차, 6~8차, 9차), each its own way of striking (game.js ULT_MECH) in its own layered 연 pictures;
//  · the area spells coming round too fast — AOE_CD below: a floor on their wait (and they quicken less a 단),
//    their blow raised to keep the hunt's pace.

// Merged away: [the skill, the one it lives on as]. A saved build's slot goes to that one (game.js).
const RETIRE = {
  // into the 필살기 ladder (ULT_TIERS)
  w_blood: 'w_howl', w_myriad: 'w_blackdragon', r_bunhon: 'r_jiok', r_gale: 'r_tudo', m_fire3: 'm_seongryeo', m_kalpa: 'm_cross',
  p_break: 'p_daeseon', p_daejijin: 'p_cheonseon', p_taiji: 'p_seongi', a_allwhirl: 'a_whirl', a_eagle: 'a_chain', a_blood5: 'a_air',
  l_genesis: 'l_burst', l_dragon: 'l_annihil', l_moonfull: 'l_javelin', mk_buddha: 'mk_pointburst', mk_rupture: 'mk_quake',
  mk_advent: 'mk_combo', mk_aventhit: 'mk_point', md_exfrenzy: 'md_crossfrenzy', md_bloodbat: 'md_silence', md_wavefrenzy: 'md_wave',
  cl_thunder: 'cl_storm2', cl_tiger: 'cl_claw', cl_reindeer: 'cl_gumiho', dk_super: 'dk_judgment', dk_storm: 'dk_weight', dk_rage: 'dk_nemesis',
  rp_madness: 'rp_spiral', rp_deadly: 'rp_crush', rp_gate: 'rp_chain',
  // another class's (or everyone's) name, or a picture borrowed from another class
  c_kick: null, a_unhwa: 'a_storm', a_rod: 'a_thunder', a_tuhyeol4: 'a_chain', mk_whitepalm: 'mk_body', mk_yuk: 'mk_kyokushin',
  rp_guard: 'rp_barrier', rp_bomb: 'rp_inferno', rp_wraith: 'rp_burst', l_weebo: 'l_reflect', l_ungi: 'l_innate',
  w_dragon: 'w_chohonjin', w_advance: 'w_gale', w_swords: 'w_bigeom', r_flamesword: 'r_flysword', r_chainstar: 'r_shuriken',
  r_kill: 'r_pilgeom', r_bloodslash: 'r_pilgeom', m_thunderball: 'm_chain', m_desert: 'm_jiokchak', m_inferno: 'm_jiokchak',
  p_wargod: 'p_aegis', p_bind: 'p_geomok', p_realm: 'p_spirit', p_skyspirit: 'p_spirit', p_bagua: 'p_cheonseon',
  // the same spell twice: one name kept
  w_stone: 'w_bless', md_storm: 'md_stormfrenzy', w_thunder: 'w_howl', w_flash: 'w_gwangya', w_dawn: 'w_frenzy', r_phantom: 'r_clone', r_shadowclone: 'r_clone',
  r_shadowstar: 'r_shuriken', r_bloom: 'r_hidden', m_twin: 'm_chain', m_wisdom: 'm_magi', m_gale: 'm_cross', m_shards: 'm_frost',
  p_burst: 'p_flash', p_dragongod: 'p_aegis', p_warmth: 'p_life', dk_mook: 'dk_body', rp_nether: 'rp_resurrect',
};
export const SKILL_ALIAS = {};
for (const [id, to] of Object.entries(RETIRE)) {
  const s = SKILLS[id];
  Object.assign(s, { retired: true, was: s.cls, cls: '-', pre: undefined, up: undefined });
  if (to) SKILL_ALIAS[id] = to;
}
// No spell grows into one merged away.
for (const s of Object.values(SKILLS)) if (s.up && SKILLS[s.up].retired) delete s.up;

// 보조 기술 (2026-12-17 사용자 "보조스킬도 직업 특색에 맞게 더 늘려줘"): one buff of each class brings a turn of the fight besides
// its own (game.js heroUtil, war.js aiUtil: the hero's and the fighters' alike). taunt: foes within r go for the caster for sec s
// (사냥터의 몬스터는 기세에 눌려 0.6초 멈칫). hold: foes within r held sec s. slow: foes within r slowed sec s. ally: allies
// within r under 보호 sec s. cleanse: the caster's 둔화, 중독, 저주 and the like lifted. lose (투명): those on the caster lose it (광역은 맞는다).
// The words are made from the numbers, so what is shown is what is done.
const UTIL = {
  w_bless: { ally: 3, r: 3, cleanse: true }, // (신의축복: 곁의 아군까지 축복, 사용자 2026-12-17 "이름과 기술이 안 맞는다")
  w_lion: { taunt: 3, r: 3 }, // (난공불락: 버티며 곁의 적을 제게로)
  cl_wall: { taunt: 3, r: 3 },
  mk_endure: { taunt: 2, r: 2 },
  r_stealth: { lose: true }, dk_hat: { lose: true }, mk_feint: { lose: true },
  m_hoche: { hold: 1.2, r: 2 },
  md_amulet: { hold: 1, r: 2 },
  a_ice: { slow: 2, r: 3 },
  rp_walk: { slow: 2, r: 2 },
  p_protect: { ally: 3, r: 4, cleanse: true },
  l_wind: { cleanse: true },
};
// 사람과 겨루는 곳(대항전, 쟁, 무한장)에서 도발, 묶기, 둔화가 닿는 수: 가까운 UTIL_PVP_N명까지 (5차 점검: 큰 싸움에서 한 번에 15~20명이 걸렸다. war.js heroUtil, aiUtil)
export const UTIL_PVP_N = 5;
export const utilWords = u => [
  u.taunt && `곁 ${u.r}칸의 적을 ${u.taunt}초 도발한다`,
  u.hold && `곁 ${u.r}칸의 적을 ${u.hold}초 묶는다(보스는 40%)`,
  u.slow && `곁 ${u.r}칸의 적을 ${u.slow}초 둔화시킨다`,
  u.ally && `곁 ${u.r}칸 아군에게도 ${u.ally}초 보호막을 씌운다`,
  u.cleanse && '둔화, 중독, 저주 같은 상태이상을 푼다',
  u.lose && '나를 노리던 적이 나를 놓친다(광역 공격은 맞는다)',
  (u.taunt || u.hold || u.slow) && `대항전, 쟁, 무한장에서는 가까운 ${UTIL_PVP_N}명까지`,
].filter(Boolean).join('. ');

// Each card's own look and way, where it changes. fx: its class's own 연 strip (k_<id>, or a layer k_u_<name>,
// tools/yeon_skill2_skills.json). fxCast · fxHit · fxAfter: the stages of a high-tier spell (game.js cast()).
// pattern: how a screen-wide spell goes (game.js 'screen').
const REWORK = {
  // 전사 — 백호의 검사: 정면을 쪼개고(검기), 둘레를 쓸고(백호), 버틴다(투혼). Its 필살기 are its great cleaves.
  w_lion: { name: '난공불락', kind: 'buff', buff: 'shield', fx: 'k_w_lion', cd: 16, duration: 4, aura: 9, auraR: 1, fxHit: 'k_u_w_wave', dmg: 0, stun: 0, falloff: 0,
    desc: '난공불락의 기세로 4초 동안 받는 피해가 절반이 되고, 곁에서 덤비는 몬스터를 거듭 베어 낸다' },
  w_buff: { up: 'w_jin', desc: '잠시 공격력이 크게 오른다. 8단 + 2차 승급이면 진백호령이 된다' },
  w_jin: { evolved: true, power: 0.8, crit: 0.15, desc: '백호령 8단 + 2차 승급. 백호의 힘이 깃들어 잠시 공격력이 두 배 가까이 되고 치명타가 잦아진다' },
  w_howl: { pattern: 'ring', fxHit: 'k_w_roar', desc: '포효가 몸에서부터 물결처럼 퍼져 화면의 몬스터를 차례로 친다. 멀어질수록 약하다' },
  w_frenzy: { power: 0.6, alsoHaste: true, desc: '광폭해져 잠시 공격력이 오르고 모든 기술이 빨리 돈다' },
  w_roar: { up: 'w_roar3', desc: '체력을 깎아 바치며 정면 한 칸의 몬스터에게 아주 큰 피해를 준다. 8단 + 3차 승급이면 동귀어진\'첨이 된다' },
  w_roar3: { evolved: true, desc: '동귀어진 8단 + 3차 승급. 많은 체력을 바쳐 정면 한 칸의 몬스터에게 치명적인 피해를 주고 잠시 기절시킨다' },
  // (사용자 2026-11-23: 근접기인데 투사체로 나갔다 — 앞쪽 베기(cleave)로)
  w_fly: { kind: 'cleave', depth: 2, max: 4, desc: '검기를 휘둘러 앞쪽 네 칸의 몬스터를 벤다' },
  w_rush: { fxHit: 'k_u_w_wave', fxAfter: 'k_w_tiger', desc: '회오리치며 바라보는 쪽 일렬 다섯 칸을 꿰뚫고, 지난 자리에 검기가 남는다' },
  // (사용자 2026-11-23: 몬스터를 묶는 기술인데 영웅 둘레에 크게 떴다 → 연의 보라 사슬 하나를 가장 몰린 곳에 3칸으로 놓고,
  // 그 안으로 둘레 두 칸의 몬스터를 모아 묶는다: game.js snare)
  w_chohonjin: { fxCast: 'none', snare: true, range: 4, stun: 1.2, desc: '혼을 부르는 사슬을 몬스터가 가장 몰린 곳에 던져 둘레의 몬스터를 그 안으로 끌어모아 1.2초 동안 묶고 조인다' },
  w_tarok: { fxHit: 'k_u_w_wave' },
  w_gwangya: { fxCast: 'k_w_gale', fxHit: 'k_w_jinseom', fxAfter: 'k_w_tiger' },
  // (그림: 1320 #18 검붉은 소용돌이, 작은 회오리에서 큰 회오리로 — tools/s9_stamps.py heukgwang. 사용자 결정 2026-11-23:
  // 다섯 칸을 무조건 꿰뚫지 않고, 몬스터에 닿으면 그 자리에서 1.2초 동안 돌며 둘레를 끌어들여 벤다)
  w_blackdragon: { kind: 'vortex', depth: 5, dur: 1.2, k: 0.4, radius: 0, ck: 'line', fxHit: 'k_w_fly', dmg: 32, cd: 5.5,
    fx: 'o_w_heukgwang', yeon: true, swirl: { fx: 'o_w_heukgwangloop', dur: 1.2, every: 0.3 },
    desc: '검은 용의 회오리가 앞으로 다섯 칸까지 휘몰아쳐 나가다 몬스터에 닿으면 그 자리에 머물러 돌며, 둘레의 몬스터를 끌어들여 거듭 벤다' },
  w_sentence: { kind: 'mark', fx: 'h_hit_tiger', fx2: 'k_u_w_wave', dmg: 40, cd: 5, range: 6, count: 3, radius: 1, delay: 1.2, strongest: true, ck: 'strike', stun: 1,
    desc: '가장 강한 몬스터 셋에 사형을 선고해 묶어 두고, 1.2초 뒤 백호의 검기로 둘레까지 벤다' },
  w_hogi: { fx: 'y_baram', fxHit: 'k_w_tiger' },
  // 도적 — 그림자의 검객: 등 뒤로 파고들고(검무), 던지고(암기), 숨는다(그림자).
  r_nuri: { buff: 'crit', crit: 0.3, desc: '누리의 힘을 빌려 잠시 치명타가 크게 잦아진다' },
  r_pajin: { up: 'r_venom' },
  r_venom: { evolved: true, fx: 'k_r_pajin', fxHit: 'k_r_drain', desc: '파진표창 8단 + 5차 승급. 독 묻은 표창이 몬스터 셋에 박혀 받는 피해를 늘린다' },
  r_muyoung: { kind: 'evade', hit: 10, count: 2, guard: 0.5, range: 4, fx2: 'k_r_blink', cd: 6, dmg: 0,
    desc: '그림자 없는 걸음으로 가까운 몬스터에게서 물러나며 잠시 몸을 피하고, 물러나며 둘을 벤다' },
  r_jiok: { kind: 'orbit', fx: 'k_r_jiok', fx2: 'k_u_r_backhit', hit: 14, cd: 13, duration: 6, n: 3, k: 0.45, radius: 1, ck: 'nova', dmg: 0, falloff: 0,
    desc: '지옥의 그림자 분신 셋을 불러 6초 동안 몸 둘레를 돌며 닿는 몬스터를 베게 한다' },
  r_hidden: { fx: 'k_u_r_backhit', fxCast: 'k_r_muyoung', desc: '모습을 감춘 채 바라보는 쪽 몬스터의 등 뒤로 날아들어 네 번 벤다' },
  r_shuriken: { fx: 'k_r_shadowstar', fitTiles: 3, fxAlpha: 0.6, armFx: 'k_r_formless', fxHit: 'k_r_formless', desc: '묵마의 십자 수리검이 몬스터 둘과 그 상하좌우 두 칸에서 터진다' },
  r_amsal: { fxCast: 'k_r_stealth', fxHit: 'k_u_r_backhit' },
  r_suhyo: { fxHit: 'k_r_dance' },
  r_pilgeom: { fxHit: 'k_u_r_backhit', fxAfter: 'k_r_formless' },
  r_chamgan: { fxHit: 'k_r_flysword' },
  r_hyeoldok: { fx2: 'y_hyeoldok' },
  r_tudo: { fx2: 'k_r_amsal', fxCast: 'k_r_gimun' },
  // 주술사 — 신수마법과 저주: 태우고(화염), 얼리고(빙뢰), 묶는다(주술).
  m_toema: { name: '마성제마술', fx: 'k_m_toema', fx2: 'k_m_cheonggi', kind: 'stack', count: 2, stacks: 3, per: 0.3, ck: 'spell', dmg: 13, cd: 2.2,
    desc: '마성을 물리치는 고리를 몬스터 둘에 겹겹이 씌운다. 셋이 쌓이면 고리가 터져 둘레까지 친다' },
  m_frost: { fx: 'k_u_m_ice', noBig: true, pattern: 'rain', fxDrop: 'k_u_m_ice', dropSize: 70, fxHit: 'k_m_cheonggi', desc: '서리 바람이 화면을 쓸며 몬스터마다 얼음이 맺혀 치고 느리게 한다' },
  m_quake: { pattern: 'ring' },
  m_nodo: { pattern: 'pull', desc: '노한 물결의 소용돌이가 곁의 몬스터를 끌어들인 뒤 화면의 몬스터를 치고 잠시 멈춘다' },
  m_chaos: { pattern: 'mark', fxMark: 'k_m_chaos', desc: '혼돈의 혼을 화면의 몬스터에 씌우고, 잠시 뒤 한꺼번에 흔들어 멈추게 한다' },
  m_manpa: { pattern: 'sweep', desc: '만 갈래 독이 화면을 쓸고 지나가며 몬스터를 치고 느리게 하며 피해를 늘린다' },
  m_cross: { fxCast: 'k_u_m_seal', fxHit: 'k_x_m_ult_hit', fxAfter: 'k_m_quake' },
  m_coldveil: { name: '혼마염', promo: 5, req: 21, pattern: 'rain', fxDrop: 'k_m_jiokchak', dropSize: 60, curse: 4, slow: 0, stun: 0,
    desc: '혼을 태우는 보랏빛 마염이 화면의 몬스터마다 차례로 피어올라 태우고 받는 피해를 늘린다' },
  m_shift: { name: '마기순보', fxHit: 'k_u_m_bluefire', desc: '마기를 타고 바라보는 쪽 몬스터 너머로 순식간에 옮겨 가며 푸른 불꽃으로 친다' },
  m_instant: { fx: 'k_u_m_bluefire', fxAfter: 'k_m_magi' },
  m_jiokchak: { fxCast: 'k_m_magi', fxAfter: 'k_m_quake', ticks: 2, desc: '지옥의 흑염으로 대상을 불사르고, 흑염이 그 자리에 남아 둘레를 거듭 태우며 받는 피해를 늘린다' },
  m_seongryeo: { strongest: true, desc: '가장 강한 몬스터(보스를 먼저)에게 운석을 떨어뜨려 주위까지 피해를 준다' },
  m_chain: { fxHit: 'h_hit_light' },
  m_seonsim: { fx: 'k_m_curse', fx2: 'k_m_manpa' },
  // 도사 — 기원과 진법: 살리고(기원), 하늘의 벌로 치고(천벌), 진을 펼친다(진법).
  p_aegis: { aura: 6, auraR: 1, fxHit: 'k_u_p_sparkle', fxCast: 'k_u_p_seal', desc: '진을 펼쳐 잠시 받는 피해를 절반으로 줄이고, 진에 닿은 몬스터를 거듭 친다' },
  p_daeseon: { pattern: 'mark', fxMark: 'k_p_daeseon', frac: 0.3, /* (사용자 2026-11-24: 너무 큼 — 화면 그림 0.9 → 0.3) */ desc: '화면의 몬스터에 혼을 씌우고 잠시 뒤 한꺼번에 흔들어 치고 느리게 한다' },
  p_wave: { fxHit: 'k_u_p_swirl' },
  p_judge: { fxHit: 'h_hit_light', fxAfter: 'k_u_p_sparkle' },
  p_honma: { fx: 'k_u_p_swirl', fx2: 'k_p_jiroe' },
  p_saint: { fx: 'k_p_saint', fxAfter: 'k_u_p_sparkle' },
  p_seongi: { fx: 'k_u_p_bubble', fxCast: 'k_u_p_pillar_b' },
  p_cheonseon: { fxCast: 'k_u_p_seal', fxHit: 'k_u_p_pillar_o', hitScale: 0.6 },
  p_thunderbomb: { fxHit: 'k_p_noejeon', fxAfter: 'k_p_jiroe' },
  p_flash: { fxHit: 'k_u_p_sparkle' },
  p_geomok: { fxAfter: 'k_p_quake' },
  // (봉황신법: no call of 봉황의기원's picture — the 기원 that heals — over the hero; its own phoenix flies and strikes)
  p_bonghwang: { fxCast: undefined },
  // 궁사 — 연의 명궁: 꿰뚫고(사격), 터뜨리고(마탄), 화살을 강화한다(궁술).
  p_toema: { kind: 'chain', count: 3, jump: 3, decay: 0.85, ck: 'spell', desc: '마를 물리치는 주문이 몬스터에서 몬스터로 셋까지 옮겨 붙는다' },
  a_cheong: { name: '투혈', fxCast: 'k_u_a_r3cast', desc: '피를 실은 화살이 아홉 칸을 꿰뚫는다. 꿰뚫을 때마다 12%씩 강해진다' },
  a_thunder: { kind: 'reset', buff: undefined, duration: 2, cd: 18, desc: '천기를 모아 다른 모든 기술의 재사용 대기를 거의 끝내고, 잠시 모든 기술이 빨리 돈다' },
  a_aim: { kind: 'mark', fx: 'k_a_aim', fx2: 'k_a_shot', count: 1, radius: 0, delay: 0.7, strongest: true, ck: 'spell', range: 8,
    desc: '가장 강한 몬스터를 0.7초 동안 조준한 뒤 강한 화살을 꽂는다' },
  a_firewall: { kind: 'zone', fx: 'k_a_firewall', radius: 1, duration: 3, tick: 0.5, k: 0.35, dot: 'burn', ck: 'strike', range: 6,
    desc: '몬스터가 가장 많은 곳에 불화살을 꽂아 3초 동안 타오르는 화염 장벽을 세운다' },
  a_air: { kind: 'barrage', fx: 'k_a_air', fx2: 'k_u_a_wind', fxCast: 'k_u_a_hawk', depth: 6, n: 5, k: 0.5, radius: 0, count: 3, range: 8, ck: 'spell',
    desc: '미리 장전한 화살 다섯 발을 조준 없이 부채꼴로 쏟아 낸다' },
  a_bless: { power: 0.8, crit: 0.25, desc: '활에 혼을 불어넣어 잠시 공격력이 오르고 치명타가 크게 잦아진다' },
  a_spiral: { fxHit: 'k_u_a_wind' },
  a_whirl: { fxHit: 'k_u_a_tornado' },
  a_storm: { kind: 'rain', fx: 'k_a_storm', fx2: 'k_u_a_tornado', radius: 3, drops: 9, dur: 2, k: 0.5, ck: 'strike', count: 1, hitAt: undefined, dmg: 30, cd: 6,
    desc: '하늘로 쏘아 올린 화살이 몬스터가 가장 많은 곳에 2초 동안 비처럼 쏟아진다' },
  a_chain: { fxHit: 'k_a_bomb' },
  a_chase: { fxCast: 'k_u_a_wind' },
  a_inferno: { fxCast: 'k_u_a_r5cast' },
  // 무사 — 창의 달인: 일렬로 꿰찌르고(창술), 휘두르고 내리꽂고(창격), 기를 돌린다(기공).
  l_union: { power: 0.8, alsoHaste: true, desc: '창과 혼이 하나가 되어 잠시 공격력이 오르고 모든 기술이 빨리 돈다' },
  l_thunder: { aura: 10, auraR: 1, fxHit: 'k_u_l_bolt', desc: '뇌신의 힘을 몸에 받아 잠시 모든 기술이 빨리 돌고, 곁의 몬스터에게 벼락이 튄다' },
  l_noegi: { fx: 'k_u_l_bolt' },
  l_noegichim: { fxHit: 'k_u_l_bolt' },
  l_revenge: { fx: 'k_u_l_avenge', fxCast: 'k_l_unity' },
  l_annihil: { fxHit: 'h_hit_fire' },
  l_javelin: { fxHit: 'k_u_l_bolt' },
  l_extinct2: { fxAfter: 'k_l_extinct' },
  l_formless: { fxHit: 'k_u_l_bolt' },
  // 격투가 — 맨주먹: 파고들어 두들기고(권법), 혈을 짚는다(점혈), 내공으로 버틴다(내공).
  mk_origin: { power: 0.6, aura: 12, auraR: 1, fxHit: 'k_u_mk_energy', desc: '권법의 근원에 닿아 잠시 공격력이 오르고, 곁의 몬스터를 기의 주먹이 거듭 친다' },
  mk_technique: { power: 0.5, crit: 0.2, desc: '권신의 기법을 깨쳐 잠시 공격력이 오르고 치명타가 잦아진다' },
  mk_whirl: { fx: 'k_mk_whirl' },
  mk_stack: { fx: 'k_u_mk_area' },
  mk_muhan: { fx: 'k_u_mk_bodyhit' },
  mk_body: { fxHit: 'k_u_mk_bodyhit' },
  mk_kyokushin: { fxHit: 'k_u_mk_bodyhit', fxAfter: 'k_u_mk_area' },
  mk_combo: { fxHit: 'k_u_mk_aventhit', hitScale: 0.7 },
  mk_point: { fxHit: 'k_u_mk_energy' },
  // 마도사 — 금기된 마력: 구슬과 광선(기공), 광폭기(광폭), 결계와 기원(금기).
  md_arrow: { kind: 'line', depth: 5, desc: '마력의 화살이 몬스터가 가장 많은 쪽 일렬 다섯 칸을 꿰뚫는다' },
  md_cross: { up: 'md_crossfrenzy' },
  md_crossfrenzy: { evolved: true, fxHit: 'k_u_md_storm', desc: '기공십자광선 8단 + 5차 승급. 광폭기를 실은 십자광선이 대상과 그 상하좌우를 불사른다' },
  md_resonance: { kind: 'chain', count: 4, jump: 3, decay: 0.85, ck: 'spell', fxHit: 'k_u_md_orb' },
  md_frenetic: { power: 0.9, drain: 0.08, fxCast: 'k_u_md_wing', desc: '광폭해져 잠시 공격력이 오르고, 입힌 피해의 일부로 체력을 되찾는다' },
  md_fice: { fx: 'k_md_orbice', fx2: 'k_x_md_orbice_shot' },
  md_stormfrenzy: { fxHit: 'k_u_md_storm' },
  md_storm: { fxHit: 'h_hit_light' },
  md_decay: { fxHit: 'k_u_md_decay' },

  // 천인 — 하늘의 힘으로 뛰어드는 술사: 하늘의 불·번개(천벌), 질주, 수호.
  cl_intrep: { power: 0.3, crit: 0.35, alsoShield: 3, desc: '깨달음을 얻어 잠시 치명타가 크게 잦아지고, 3초 동안 받는 피해가 절반이 된다' },
  cl_defense: { kind: 'shieldburst', hit: 30, cd: 14, duration: 4, radius: 2, stun: 0.6, fx2: 'k_cl_defense', buff: undefined,
    desc: '완전한 방어로 4초 동안 받는 피해가 절반이 되고, 방어가 풀릴 때 터져 둘레 두 칸을 치고 멈춘다' },
  cl_wedge: { fx: 'k_u_cl_soul2' },
  cl_shatter: { name: '신체강화' , desc: '몸을 단단히 강화하며 체력 12%를 바쳐 둘레 두 칸을 내리친다. 바친 체력이 클수록 피해가 커진다' },
  cl_bind: { pattern: 'mark', fxMark: 'k_u_cl_grayhit' },
  cl_gumiho: { kind: 'orbit', fx: 'k_cl_gumiho', fx2: 'k_u_cl_gumiho', hit: 26, duration: 6, n: 2, k: 0.5, radius: 1, ck: 'nova', dmg: 0,
    desc: '아홉 꼬리의 수호 구미호 둘이 6초 동안 몸 둘레를 돌며 닿는 몬스터를 휘감는다' },
  cl_crow: { kind: 'chain', count: 3, jump: 3, decay: 0.9, ck: 'spell', desc: '세 발 까마귀가 몬스터에서 몬스터로 날아다니며 셋을 쪼아 댄다' },
  cl_claw: { kind: 'hop', count: 3, stun: 0.3, ck: 'blink', desc: '용의 발톱으로 몬스터에서 몬스터로 옮겨 다니며 셋을 할퀸다' },
  cl_crowfire: { fxAfter: 'k_u_cl_pillar', afterScale: 0.5 },
  cl_ego: { fxCast: 'k_u_cl_soul', fxAfter: 'k_u_cl_soul2' },
  cl_snake: { fxHit: 'h_hit_tiger' },
  // 도깨비 — 방망이의 장사: 강한 놈부터 내리찍고(일격), 휘두르고(방망이), 도깨비불을 부린다.
  dk_flatten: { pattern: 'ring' },
  dk_maryu: { fx: 'k_dk_body' },
  dk_goldhit: { fxHit: 'k_u_dk_gold' },
  dk_nemesis: { fxAfter: 'k_dk_flatten', afterScale: 0.4 },
  dk_hamstring: { fxHit: 'k_dk_paddle', hitScale: 0.4 },
  // 차사 — 저승의 백도: 베고 파고들고(검술), 혼을 쏘고(영혼), 저승의 기운(저승).
  rp_eye: { power: 0.4, crit: 0.3, drain: 0.06, desc: '저승의 눈을 떠 잠시 치명타가 잦아지고, 입힌 피해의 일부로 체력을 되찾는다' },
  rp_convert: { fx: 'k_u_rp_ring' },
  rp_resonate: { fx: 'k_u_rp_reshit' },
  rp_chain: { fxCast: 'k_u_rp_redeem' },
  rp_burst: { fxHit: 'k_u_rp_reshit', fxAfter: 'k_u_rp_redeem', afterScale: 0.6 },
  rp_crush: { fxHit: 'k_rp_cut', hitScale: 0.5 },
};
for (const [id, o] of Object.entries(REWORK)) {
  const s = SKILLS[id];
  Object.assign(s, o);
  // a picture of its own now: not the old tinted or borrowed one
  if (o.fx) Object.assign(s, { fxs: null, tint: null, modern: null });
}
// The stages of the high tiers (5~9차): each a call, a hit and what stays, out of its class's own 연 strips.
const LAYERS = {
  w_tarok: { fxCast: 'k_w_chohon', fxAfter: 'k_w_tiger' }, w_blackdragon: { fxCast: 'k_u_w_wave', fxAfter: 'k_w_roar2', afterScale: 0.6 },
  w_sentence: { fxCast: 'k_w_will' }, w_hogi: { fxCast: 'k_w_ungong' },
  r_venom: { fxCast: 'k_r_stealth', fxAfter: 'g_poison_green', afterScale: 0.5 }, r_hidden: { fxHit: 'k_r_dance' },
  r_shuriken: { fxAfter: 'k_r_forget' }, r_chamgan: { fxAfter: 'k_u_r_backhit', afterScale: 0.6 }, r_hyeoldok: { fxCast: 'k_r_drain' },
  r_nuri: { fx: 'h_levelup_force' },
  m_coldveil: { fxHit: 'k_m_curse' }, m_chain: { fxCast: 'k_m_cheonggi' }, m_instant: { fxCast: 'k_u_m_seal' } /* (태양의 기원's picture was its call: a 기원 that mends nothing) */, m_shift: { fxCast: 'k_m_magi' },
  m_seonsim: { fxCast: 'k_m_chaos' },
  p_honma: { fxCast: 'k_p_daeseon' }, p_flash: { fxCast: 'k_u_p_seal' }, p_saint: { fxCast: 'k_u_p_pillar_b' }, p_seongi: { fxHit: 'k_u_p_sparkle' },
  a_fetter: { fxHit: 'h_hit_attack', fxAfter: 'k_u_a_tornado', afterScale: 0.5 },
  mk_muhan: { fxCast: 'k_u_mk_energy' }, mk_point: { fxCast: 'k_mk_pointblue' }, mk_stack: { fxCast: 'k_u_mk_energy' },
  md_fice: { fxCast: 'k_u_md_orb' }, md_stormfrenzy: { fxCast: 'k_u_md_wing' }, md_flight: { fxCast: 'k_u_md_orb', fxHit: 'h_hit_light' },
  md_resonance: { fxCast: 'k_md_enhance' }, md_ffire: { fxCast: 'k_u_md_orb' },
  cl_gumiho: { fxCast: 'k_u_cl_soul' }, cl_snake: { fxCast: 'k_cl_blood' }, cl_defense: { fxCast: 'k_u_cl_speed' }, cl_wedge: { fxCast: 'k_u_cl_soul' },
  cl_shatter: { fxCast: 'k_u_cl_soul2' },
  dk_firebat: { fxHit: 'h_hit_fire' }, dk_wisp2: { fxCast: 'k_dk_wispexp' }, dk_goldhit: { fxCast: 'k_dk_strength' }, dk_maryu: { fxCast: 'k_dk_strength' },
  dk_nemesis: { fxCast: 'k_dk_strength' }, dk_wisp3: { fxCast: 'k_dk_wisp' },
  rp_chain: { fxHit: 'k_u_rp_reshit' },
};
for (const [id, o] of Object.entries(LAYERS)) Object.assign(SKILLS[id], o, o.fx ? { fxs: null, tint: null, modern: null } : {});
// 연's 5차·6차 previews lent to another class's card are taken back (the card has its own above).
for (const id of ['w_dragon', 'w_sentence', 'w_advance', 'w_swords', 'w_stone', 'w_blood', 'r_flamesword', 'r_hidden', 'r_shuriken', 'r_kill',
  'r_chainstar', 'r_bloodslash', 'r_venom', 'm_thunderball', 'm_frost', 'm_desert', 'm_twin', 'm_inferno', 'p_wargod', 'p_skyspirit',
  'p_bagua', 'p_bind', 'p_realm']) delete YEON_FX[id];

// ================================================================ 9차 스킬 개편
// Each class's 9차 is two or three techniques of distinct roles, out of the original 바람의나라's 9차 list
// (the 2026 9차 승급: xoxd.tistory.com 2662, its tooltips and captures) and what the class already had:
//   보조 공격 (kind 'echo': a buff under which follow-up blows of the class's own go out by themselves),
//   몸 주변 아우라 (kind 'aura9': held round the hero for a while: it strikes, wards, heals or reflects),
//   전체·광역 공격 (the class's area kinds: rain, wave, barrage, starburst, charge with a storm left behind),
//   강한 단일 공격 (kind 'smite': the strongest foe in reach — the boss first — struck very hard).
// Pictures: o_<id> are the original 9차 effects (tools/s9_fx.py: the official client's sprites, and its
// captures with the field taken out), k_<id> 연's own (yskill, s9yfx); icons: each 9차 skill's own from
// its tooltip (GEAR_DIR/s9fx/icons). The 9차 필살기 (ULT_TIERS' fourth band) is unchanged.
// The 9차 techniques the originals replace go down to 8차 (투도멸진, 선심단멸, 신체강화, 마력증폭, 반탄강기, 도깨비불 3성).
// 연's own classes, which the original has not, take the original's three classes it has and we have not:
// 무사 ← 살수, 격투가 ← 흑화랑, 도깨비 ← 영술사 (their 9차 names, tooltips and 1320 sprites).
// Where the original's skill was here before under its own id (호기어검 w_swords, 압도적진격 w_advance, 묵혈파광참
// r_bloodslash, 묵마수리검'쇄 r_chainstar, 회선격풍 m_gale, 서리파편 m_shards, 천신의기운 p_skyspirit, 폭렬천뢰탄,
// 허공람시 → 이기뇌멸시 a_air, 반탄강기), that id is it: no second copy. A 9차 drawing its line's picture
// (호기어검 비검술's swords, 묵마수리검'쇄 묵마십자수리검's star, 전도체 사슬벼락's bolt, 화살비폭격 폭류마탄시's arrows,
// 순보선풍 불가살이선풍's gale, 기공십자광선'쾌 기공십자광선's cross, 광폭기사출 광폭기대방출's shaft, 비사검 나선회륜's
// crescents) comes after that skill in its 계열 (pre): its growth, not a borrowed look.
const S9 = {
  // 전사 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/warrior.md). 시전 3 + 패시브 1 + 필살기:
  //   호기어검 (IMG02: 15초 동안 11×11 안의 적 위로 푸른 대검이 연달아 내리꽂힌다; 쿨 25초),
  //   압도적진격 (IMG07: 바라보는 쪽 4칸 돌진, 불고리 벽이 길을 덮고 2초 기절; 쿨 5초),
  //   명천검파 = 패시브, 그림 없음 (2662에 장면이 없음: 검기 계열 기술 세 번째마다 한 번 더 — mcheon9),
  //   흑룡검풍 = 패시브 (설명창 [지속효과 마법]: 흑룡광참으로 공격 시 30% 확률로 8초 동안 주위를 도는 검풍 — w_blackdragon.wind9).
  // Pictures at the original's own size: o_w_* are drawn 0.62 game pixels a capture pixel (our hero's 47 over
  // the original hero's 76), never fitted to tiles.
  w_swords: { promo: 9, cls: 'warrior', req: 33, name: '호기어검', kind: 'echo', echo: 'drop', fx: 'o_w_hogisword', noCast: true, fxLoop: 'o_w_hogisign', loopSize: 1, loopY: -14,
    fx2: undefined, fxHit: undefined, shotSize: undefined, shots: undefined, power: undefined,
    hit: 100, cd: 25, duration: 15, every: 0.9, splash: 0.5, range: 5, buff: undefined, ck: 'spell', radius: 1, pre: 'w_bigeom', branch: 0,
    desc: '호기가 무형의 검이 되어 15초 동안 곁에 떠 있는다. 둘레 11×11칸 안의 몬스터를 찾아 거대한 푸른 검이 하늘에서 연달아 내리꽂혀 그 자리와 둘레 한 칸을 꿰뚫는다' },
  w_advance: { promo: 9, cls: 'warrior', req: 33, name: '압도적진격', kind: 'smite', fx: 'o_w_apdo', wall: [4, 2], front: undefined, size: undefined, dash: undefined,
    fxHit: undefined, hitScale: undefined, dmg: 70, cd: 5, range: 4, radius: 1, splash: undefined, stun: 2, push: undefined, ck: 'cleave', pre: 'w_sentence', branch: 2,
    desc: '바라보는 쪽으로 네 칸을 돌진하며 방패로 불고리 벽을 밀고 나간다. 지나는 길과 좌우 두 칸의 몬스터를 모두 치고 2초 동안 기절시킨다' },
  // 도적 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/rogue.md). 시전 3 + 패시브 1 + 필살기:
  //   묵마수리검'쇄 (IMG13: 여덟 방향으로 푸른 쿠나이를 던져 3칸 남짓 밖에 꽂아 5초 동안 세우고, 그 고리 안을 거듭 분쇄,
  //     끝에 흰 섬광과 푸른 불꽃으로 터진다; 쿨 15초),
  //   묵혈파광참 (IMG11: 앞의 적에게 그림자를 보내 붉은 斬 인장, 이어 좌우로 갈라진 인장 둘; 방어도 감소; 쿨 15초),
  //   묵혈독바르기 (IMG17: 무기에 독을 바르고, 다음 공격 기술 5회가 친 적을 7초 동안 감염 — 받는 피해 +15%,
  //     쓰러질 때 둘레에 폭발; 감염 순간 맞은 적 위로 푸른 보라 불꽃; 쿨 10초),
  //   죽음의희열 = 패시브 (설명창 [지속효과 마법]: 적을 처치할 때마다 30% 확률로 수리검 계열 하나의 쿨타임 초기화 —
  //     jugeum9; IMG15에는 따로 그림이 없고 묵마수리검'쇄가 다시 나갈 뿐이라 그림 없음).
  // Pictures at the original's own size (o_r_*: 0.62 game pixels a capture pixel).
  r_mukdok: { promo: 9, cls: 'rogue', req: 33, name: '묵혈독바르기', kind: 'coat9', fx: 'o_r_mukdok', fxCast: undefined, fx2: undefined, fxHit: undefined,
    // (도적 손질 2026-11-28: bursts two rings deep at most, one burst's blow on a foe in 0.3 s — game.js venomBurst·venomStrike; burst 1.2 → 1.0)
    hit: 30, cd: 10, duration: 10, charges: 5, infect: 7, taken: 0.15, burst: 1.0, every: undefined, shots: undefined, range: 2, power: undefined, curse: undefined, buff: undefined,
    ck: 'buff', pre: 'r_budong', branch: 2,
    desc: '무기에 묵혈독을 바른다. 다음 공격 기술 다섯 번이 친 몬스터는 7초 동안 묵혈독에 감염되어 받는 피해가 15% 늘고, 감염된 채 쓰러지면 그 자리에 묵혈독 불꽃이 터져 불꽃이 덮는 몬스터(둘레 한 칸 남짓)를 친다' },
  r_chainstar: { promo: 9, cls: 'rogue', req: 33, name: "묵마수리검'쇄", kind: 'swae9', fx: 'o_r_swaestar', fxFly: 'o_r_swaefly', fxEnd: 'o_r_swaeend', fxCast: undefined, fx2: undefined,
    // (도적 손질 2026-11-28: half the 도적's whole damage at 9차 best gear came from the standing kunai's streaks — k 0.4 → 0.25, 3 → 2 a tick)
    dmg: 60, cd: 15, n: 8, ring: 159, dur: 5, tick: 0.5, k: 0.25, shots: 2, shotLen: 1.8, endK: 0.8, reach: 3, radius: undefined, ck: 'nova', pre: 'r_shuriken', branch: 1,
    desc: '몸 주변 여덟 방향으로 수리검을 던져 지나는 길의 몬스터를 벤다. 세 칸 남짓 밖에 꽂힌 수리검 여덟은 5초 동안 그 자리에 머물며 가까운 몬스터를 향해 거듭 날아가 꿰뚫고, 끝에 흰 섬광과 함께 터진다' },
  r_bloodslash: { promo: 9, cls: 'rogue', req: 33, name: '묵혈파광참', kind: 'zan9', fx: 'o_r_zan', fx2: undefined, fxHit: undefined, dmg: 160, cd: 15, range: 4,
    side: 118, back: 95, half: 59, splash: 0.6, curse: 5, radius: undefined, dash: undefined, ck: 'blink', pre: 'r_chamgan', branch: 0,
    desc: '앞으로 네 칸 안의 몬스터에게 그림자 분신을 보내 붉은 斬 인장으로 몸속에 내상을 입히고(방어 약화), 닿은 그림자가 좌우로 갈라져 양옆(자신의 양옆 앞)에도 斬을 새긴다' },
  // 주술사 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/mage.md). 시전 3 + 패시브 1 + 필살기:
  //   회선격풍 (IMG21: 대상 위에 큰 청록 회오리, 둘레 두 칸; 맞은 적 셋에 응축된 바람이 3초 동안 세 번 더 터짐;
  //     5초 안에 이어 쓰면 10%씩 강해짐; 2회 충전),
  //   서리파편 (IMG23: 앞으로 날아가는 서리 구슬, 끝에서 얼음 결정 밭이 3.5초 동안 거듭 친다),
  //   환영안개 (IMG29, PVP → 몬스터: 앞에 보라 환영 안개 5초 — 든 몬스터는 길을 잃고 느려지며 받는 피해가 는다),
  //   전도체 = 패시브 (설명창 [지속효과 마법]: 천뢰마옥쌍구·뇌격구를 쓸 때 50%로 10초 과전류 — 서리파편에 맞은 적에게
  //     몸에서 번개가 흐름; IMG25의 번개 그림).
  m_gale: { promo: 9, cls: 'mage', req: 33, name: '회선격풍', kind: 'gale9', fx: 'o_m_hoeseon', fxWind: 'o_m_hoeseonwind', fxCast: undefined, fxHit: undefined,
    dmg: 70, cd: 3, range: 7, half: [100, 64], winds: 3, windN: 3, windK: 0.25, stack: 0.1, stackMax: 5, radius: undefined, splash: undefined, linger: undefined, lingerK: undefined,
    count: undefined, hitAt: undefined, ck: 'strike', pre: 'm_chain', branch: 1,
    desc: '가장 강한 몬스터에게 회오리를 일으켜 그와 둘레 두 칸을 친다. 맞은 몬스터 셋에는 응축된 바람이 3초 동안 세 번 더 터지고, 5초 안에 이어 쓰면 피해가 10%씩 는다(최대 50%)' },
  m_shards: { promo: 9, cls: 'mage', req: 33, name: '서리파편', kind: 'shard9', fx: 'o_m_seori', fxShot: 'o_m_seorishot', fx2: undefined, fxHit: undefined, noLoop: undefined,
    dmg: 40, cd: 6, depth: 6, dur: 3.5, tick: 0.5, k: 0.3, half: [85, 105], slow: 2, range: 6, count: undefined, radius: undefined, drops: undefined, dropScale: undefined,
    ck: 'line', pre: 'm_cross', branch: 1,
    desc: '서리 파편을 앞으로 쏘아 여섯 칸까지 날려 보낸다. 몬스터에 닿거나 끝에 이르면 터져 3.5초 동안 그 자리에 얼음 결정이 거듭 솟아 든 몬스터를 치고 느리게 한다' },
  // 도사: 천신의기운 (아우라·회복), 선기전도 (광역, 그대로), 폭렬천뢰탄 (강한 일격)
  // 도사 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/poet.md). 시전 3 + 패시브 1 + 필살기:
  //   폭렬천뢰탄 (IMG31: 전방으로 벼락 구체, 부딪힌 적 + 방전으로 둘레 둘), 천신의기운 (IMG33: 6초 매초 금빛 가시와 퍼지는 고리,
  //   자신·동료 회복 + 7×7 피해), 천선의영역 (IMG35: 시전 자리에 금빛 영역 10초, 안에 있는 동안 받는 피해 감소, 나가면 해제),
  //   치유의반향 = 패시브 (설명창 [지속효과 마법]: 체력이 가득하면 피해 30% 증가; 그림 없음).
  p_skyspirit: { promo: 9, cls: 'poet', req: 33, name: '천신의기운', kind: 'aura9', fx: 'o_p_cheonsin9', fxCast: undefined, fxHit: undefined, hit: 9, cd: 12, duration: 6, radius: 3, half: [114, 85], halfAt: 17,
    tick: 1, hot: 5, party: true, mana: 0.15, buff: 'shield', ck: 'heal', heal: 30, pre: 'p_saint', branch: 0, auraAlpha: 1,
    desc: '6초 동안 천신의 기운이 자신과 동료에게 깃들어 매초 최대 체력의 5%를 채우고, 둘레에 퍼지는 금빛 고리(가로 다섯 칸 남짓) 안의 몬스터를 거듭 친다' },
  p_zone9: { promo: 9, cls: 'poet', req: 33, name: '천선의영역', kind: 'zone9', fx: 'o_p_cheonseon9', cd: 20, duration: 10, radius: 3, reach: 90, feet: true, ward: 0.5, ck: 'buff', buff: 'shield', pre: 'p_cheonseon', branch: 2,
    desc: '시전한 자리에 천선의 영역을 10초 동안 펼친다. 영역 안에 있는 동안 받는 피해가 절반이 되고, 영역 밖으로 나가면 곧바로 사라진다' },
  p_thunderbomb: { kind: 'orb9', fx: 'o_p_cheonroe9', fxShot: undefined, fx2: undefined, fxHit: undefined, chainFx: 'o_p_cheonroe9', chainScale: 0.6, dmg: 110, cd: 4, range: 7, radius: 0, chain: 2, chainK: 0.5, hold: 1.25, shot: undefined,
    fxAfter: null, fxs: null, tint: null, modern: null, ck: 'spell',
    desc: '벼락의 힘을 담은 구체를 바라보는 방향의 가장 강한 몬스터에게 날려 크게 치고, 구체가 잠시 머물며 방전하여 곁의 몬스터 둘에게 번개가 옮겨 붙은 뒤 터진다' },
  // 궁사 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/archer.md). 시전 3 + 패시브 1 + 필살기:
  //   이기뇌멸시 (IMG40: 가까운 적 다섯에 뇌전시가 하늘에서 내리꽂히고, 맞은 자리 둘레로 뇌기가 웅덩이처럼 퍼진다; 경직 2초; 쿨 10초),
  //   천궁난사 (IMG42: 1.25초 동안 앞의 적들에게 천궁의 불화살 — 맞은 적마다 큰 불꽃 폭발, 3×3; 쿨 2초 → 4초),
  //   응축뇌전시 (IMG44 앞부분: 거대한 뇌전시가 바라보는 쪽으로 8칸까지 날아가며 끌어당기고, 끝에서 푸른 진이 열려 둘레를 모아 터진다; 쿨 12초),
  //   화살비폭격 = 패시브 (설명창 [지속효과 마법]: 투염시·응축뇌전시·폭발사격을 쓸 때 앞에 화살비 폭격 — IMG44 뒷부분의 흰 화살비).
  // Pictures at the original's own size (o_a_*: 0.62 game pixels a capture pixel).
  a_air: { name: '이기뇌멸시', kind: 'igi9', fx: 'o_a_igibolt', fxPool: 'o_a_igipool', fx2: undefined, fxCast: undefined, fxHit: undefined,
    dmg: 60, cd: 10, range: 7, n: 5, k: undefined, poolK: 0.5, waves: 3, waveGap: 0.6, poolEnd: 4.2, poolTick: 0.8, stun: 2, radius: undefined, count: undefined, depth: undefined, ck: 'spell',
    desc: '뇌 기운을 담은 뇌전시 다섯 발을 가까운 몬스터 다섯에게 쏜다. 하늘에서 뇌전시가 세 번 거듭 내리꽂혀 폭발하고, 그 자리와 상하좌우 한 칸으로 퍼진 뇌기가 4초 남짓 바닥에 깔려 거듭 치며, 맞은 몬스터는 2초 동안 경직된다' },
  a_eungchuk: { promo: 9, cls: 'archer', req: 33, name: '응축뇌전시', kind: 'vortex', fx: 'o_a_eungbolt', fxEnd: 'o_a_eungvortex', fx2: undefined, fxHit: undefined, dmg: 60, cd: 12,
    depth: 8, dur: 0.6, k: 0.5, endBurst: 2.2, endR: 92, fxCast: undefined, ck: 'line', pre: 'a_chain', branch: 0,
    desc: '거대한 뇌 기운을 담은 뇌전시를 바라보는 쪽으로 쏜다. 뇌전시는 여덟 칸까지(위아래로는 화면 안까지) 날아가며 지나는 길의 몬스터를 끌어당기고, 끝에서 뇌기의 진이 열려 둘레의 몬스터를 모아 크게 폭발한다' },
  // 천인 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/celestial.md). 시전 3 + 패시브 1 + 필살기:
  //   순보선풍 (IMG49: 바라보는 쪽 앞의 몬스터 무리로 순식간에 도약해 치고, 내려선 자리에 푸른 돌풍이 3초 동안 휘몰아친다;
  //     이동 기술이라 바라보는 쪽으로만; 내려서는 순간 받는 피해가 준다 — 설명창: 순간적으로 방어에 최적화),
  //   해일강타 (IMG51: 앞 여섯 칸·폭 세 칸에 해일을 일으켜 맞은 몬스터마다 얼음 기둥, 풍랑의표식(받는 피해 증가)을 남긴다),
  //   천신의권역 (IMG54: 시전한 자리에 푸른 권역 8초, 안에 있는 동안 받는 피해가 크게 준다 — 열 번 맞을 때까지 60%, 그다음 30%;
  //     권역은 피해를 주지 않는다),
  //   천공의공명 = 패시브, 그림 없음 (설명창 IMG52 [지속효과 마법]: 천기 기술을 쓰면 풍랑의표식이 공명해 표식 있는 몬스터에게
  //     뇌우가 내리치고, 맞은 수만큼 그 기술의 재사용 대기가 준다 — gong9).
  // Pictures at the original's own size (o_cl_*: 0.62 game pixels a capture pixel).
  cl_cheonsin: { promo: 9, cls: 'celestial', req: 33, name: '천신의권역', kind: 'zone9', fx: 'o_cl_cheonsin', fxCast: undefined, fxHit: undefined, hit: undefined, tick: undefined,
    cd: 20, duration: 8, reach: 90, stay: true, ward: 0.6, wardHits: [10, 0.6, 0.3], radius: undefined, buff: 'shield', ck: 'buff', pre: 'cl_defense', branch: 2,
    desc: '시전한 자리에 천신의 권역을 8초 동안 펼친다. 권역 안에 있는 동안 받는 피해가 크게 준다 (열 번 맞을 때까지 60%, 그다음 30%)' },
  cl_sunbo: { promo: 9, cls: 'celestial', req: 33, name: '순보선풍', kind: 'sunbo9', fx: 'o_cl_sunbo', fxCast: undefined, fx2: undefined, lingerFx: undefined, linger: undefined, lingerK: undefined,
    dmg: 60, cd: 6, range: 6, radius: undefined, half: [92, 67], tick: 0.5, k: 0.3, guard: 0.5, guardT: 1, ck: 'blink', pre: 'cl_storm', branch: 1,
    desc: '깃털보다 가볍게 바라보는 쪽 여섯 칸 안의 몬스터 무리로 순식간에 도약해 친다. 내려선 자리에 푸른 돌풍이 3초 동안 휘몰아쳐 든 몬스터를 거듭 휩쓸고, 내려서는 순간 1초 동안 받는 피해가 절반이 된다' },
  cl_haeil: { promo: 9, cls: 'celestial', req: 33, name: '해일강타', kind: 'haeil9', fx: 'o_cl_haeil', fxHit: 'o_cl_haeilhit', dmg: 90, cd: 5, depth: 6, width: 1, ways: undefined, pulses: undefined,
    curse: 4, mark: 8, ck: 'line', pre: 'cl_ego', branch: 0,
    desc: '바라보는 쪽으로 해일을 일으켜 여섯 칸, 폭 세 칸의 몬스터에게 얼음 기둥을 세워 크게 치고 풍랑의표식을 남긴다(받는 피해 증가). 해일이 그 길을 휩쓸고 지나간다' },
  // 마도사 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/magus.md). 시전 3 + 패시브 1 + 필살기:
  //   기공십자광선'쾌 (IMG58 #2-98: 6초 동안 몸 둘레 거울에서 십자 네 방향으로 열광선이 거듭 — 다섯 칸, 폭 한 칸; 맞히면 광폭기 흡수:
  //     피해 20%; 쿨 8초. 같은 장면 #111-201은 광폭화 상태 전용인 광폭십자광선'쾌(폭 세 칸) — 우리 기술 아님),
  //   광폭기사출 (IMG62: 바라보는 쪽 앞의 몬스터 최대 여덟에게 광폭기 줄기, 닿은 자리에 분홍 폭발),
  //   공간전도 (IMG66, PVP → 몬스터: 광폭의 파장이 바라보는 쪽으로 다섯 칸 나아가며 진영을 흩뜨리고, 끝에서 둘레를 3초 기절),
  //   마력폭풍 = 패시브 (설명창 [지속효과 마법]: 마력파장·기공신장으로 칠 때 30% 확률로 대상 둘레에 마력의 벼락 — IMG60 #30-33의 벼락).
  // Pictures at the original's own size (o_md_*: 0.62 game pixels a capture pixel).
  md_crossq: { promo: 9, cls: 'magus', req: 33, name: "기공십자광선'쾌", kind: 'cross9', echo: undefined, fx: 'o_md_cross9', fxCast: undefined, fx2: undefined, fxHit: undefined,
    hit: 16, cd: 8, duration: 6, tick: 0.5, reach: 5, power: 0.2, buff: undefined, every: undefined, range: undefined, depth: undefined, ck: 'nova', pre: 'md_cross', branch: 0,
    desc: '6초 동안 몸 주변에 마력의 거울을 만들어 십자 네 방향으로 다섯 칸씩 열광선을 빠르게 거듭 쏜다. 광선이 몬스터에 닿으면 광폭기를 흡수해 그동안 피해가 20% 는다' },
  // (광폭기사출: the original's beam and burst cut in two — fxBeam stretched to each foe, fxBurst upright on it at the original's
  // size, splashR its half width; spark null: no yellow lightning of the 마도사's default spark on a pink 광폭 blow)
  md_frenzyshot: { promo: 9, cls: 'magus', req: 33, name: '광폭기사출', kind: 'saechul9', fx: 'o_md_saechul', fxBeam: 'o_md_saechulbeam', fxBurst: 'o_md_saechulburst',
    splashR: 20, spark: null, fxHit: undefined, dmg: 60, cd: 3.2, range: 5, count: 8,
    ck: 'spell', pre: 'md_bust', branch: 1,
    desc: '바라보는 쪽 앞의 몬스터 최대 여덟에게 광폭기를 쏘아 보낸다. 광폭기가 닿은 자리에서 분홍빛 기운이 터진다' },
  md_gongjeon: { promo: 9, cls: 'magus', req: 33, name: '공간전도', kind: 'gong9', fx: 'o_md_gongjeon', fxArc: 'o_md_gongarc', dmg: 50, cd: 18, depth: 5, dur: 0.45, k: 0.5,
    endR: 1.5, stun: 3, ck: 'line', pre: 'md_frenetic', branch: 2,
    desc: '바라보는 쪽으로 광폭의 파장을 다섯 칸 내보낸다. 파장은 지나는 길의 몬스터를 밀어내며 진영을 흩뜨리고, 끝에 이르러 둘레의 몬스터를 3초 동안 기절시킨다' },
  // 차사 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/reaper.md). 시전 2 + 기본공격 + 패시브 1 + 필살기:
  //   절섬 (기본공격 rp_cut, IMG77: 9차부터 바라보는 쪽 앞 세 칸(초승달이 1.5칸 높이라 그 줄만)을 푸른 초승달로 베고 곧바로 한 번 더 — jeol9),
  //   비사검 (IMG79: 4초 동안 0.5초마다 둘레 세 칸 안의 몬스터 둘에게 살극의 기가 날아가 붉은 고리로 닫히며 그와 고리 안을 벤다),
  //   황천화 (IMG81: 둘레 7×7 곳곳에 명계의 꽃 열 송이가 피어 3.4초 — 꽃가루에 닿은 몬스터는 약해지고(받는 피해 증가), 자신은
  //     꽃 곁에서 체력·마력이 빠르게 찬다; 끝에 꽃마다 크게 피어 터져 둘레를 친다),
  //   영혼갈무리 = 패시브, 그림 없음 (설명창 IMG82 [지속효과 마법]: 몬스터를 쓰러뜨릴 때마다 혼력(마력)이 차고 멸살 → 분쇄섬의
  //     재사용 대기가 준다 — galmuri9).
  // Pictures at the original's own size (o_rp_*: 0.62 game pixels a capture pixel).
  rp_bisa: { promo: 9, cls: 'reaper', req: 33, name: '비사검', kind: 'bisa9', fx: 'o_rp_bisa', fxHit: undefined, hit: undefined, dmg: 30, cd: 10, duration: 4, every: 0.5,
    shots: 2, range: 3, reach: 40, radius: undefined, tick: undefined, slow: undefined, ck: 'nova', pre: 'rp_spiral', branch: 0,
    desc: '차사의 혼력을 담아 4초 동안 0.5초마다 둘레 세 칸 안의 몬스터 둘에게 살극의 기를 내뿜는다. 살극의 기는 붉은 고리로 닫히며 맞은 몬스터와 고리 안의 몬스터를 벤다' },
  rp_hwangcheon: { promo: 9, cls: 'reaper', req: 33, name: '황천화', kind: 'hwang9', fx: 'o_rp_lotus', fxBurst: 'o_rp_lotusburst', fxCast: undefined, fx2: undefined,
    dmg: 60, cd: 15, radius: 3, n: 10, dur: 3.4, touch: 40, tick: 0.5, k: 0.15, burstR: 46, burstAt: [8, 7], curse: 4, slow: 1, heal: 1.2, mana: 0.012, drops: undefined,
    dropScale: undefined, noLoop: undefined, ck: 'nova', pre: 'rp_chain', branch: 1,
    desc: '둘레 일곱 칸 곳곳에 명계의 꽃 황천화 열 송이를 피운다. 꽃가루에 닿은 몬스터는 능력이 크게 떨어지고(받는 피해 증가, 느려짐) 조금씩 베이며, 차사는 꽃 곁에서 체력과 마력이 빠르게 찬다. 3.4초 뒤 꽃마다 크게 피어 터지며 둘레를 친다' },
  // 무사·격투가·도깨비 (원작 바람에 없는 연 직업): 9차는 원작의 살수·흑화랑·영술사 9차를 이어받는다. 이들의 연 9차였던
  // 반탄강기·도깨비불 3성은 8차로 (아래), 그 밖의 8차(무형투창·점혈:통·권법의기원·마류귀체)는 그대로.
  // 무사 ← 살수 9차 (9차 재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/lancer.md). 시전 4 + 필살기 (원작에 패시브 없음):
  //   극청룡참 (IMG86: 바라보는 쪽 앞을 푸른 초승달로 크게 벰 — 그린 초승달이 덮는 곳: 앞 82px, 뒤 34px, 옆 57px — cut),
  //   이계의침식 (IMG88: 바라보는 쪽 아홉 칸으로 이계의 기운 — 흰 폭발·빛기둥·검은 잔해 세 줄; 맞은 적은 침식·옆으로 밀쳐짐),
  //   차원개방 (IMG90: 몸에 차원을 열고(검은 구체) 15초 동안 이계의낫 파편(푸른 원반)이 곁의 몬스터를 벰),
  //   아공간전개 (IMG94, PVP → 몬스터: 선 자리에 청룡 문양 영역과 결정 울타리 8초 — 아래 l_agong).
  // Pictures at the original's own size (o_l_*: 0.62 game pixels a capture pixel). 1320의 추정 그림(옛 o_l_sickle·erosion·dimension)은 뺌.
  l_dimension: { promo: 9, cls: 'lancer', req: 33, name: '차원개방', kind: 'dim9', echo: undefined, fx: 'o_l_dimshard', fxCast: 'o_l_dimcast', fxLoop: undefined, loopSize: undefined,
    fxHit: undefined, hit: 22, cd: 25, duration: 15, every: 0.75, shots: 2, splash: undefined, range: 3, reach: [34, 24], power: undefined, buff: undefined, ck: 'nova', pre: 'l_union', branch: 2,
    desc: '이계의 차원을 몸에 연다. 15초 동안 열린 차원에서 이계의낫 파편이 생겨나 곁의 몬스터 둘에게 푸른 원반으로 거듭 날아들어 그 몬스터와 원반 안의 몬스터를 벤다' },
  l_erosion: { promo: 9, cls: 'lancer', req: 33, name: '이계의침식', kind: 'erode9', fx: 'o_l_ero', fxCast: undefined, trail: undefined, fxHit: undefined, dmg: 96, cd: 6, depth: 9,
    width: undefined, ways: undefined, pulses: undefined, side: 36, sideV: 26, step: 0.06, curse: 4, ck: 'line', pre: 'l_formless', branch: 1,
    desc: '바라보는 쪽으로 이계에서 불러낸 기운을 아홉 칸 쏘아 보낸다. 지나는 자리마다 빛기둥이 솟고 검은 잔해가 세 줄로 남으며, 맞은 몬스터는 침식되어(받는 피해 증가) 옆으로 밀쳐진다' },
  l_cheongryong: { promo: 9, cls: 'lancer', req: 33, name: '극청룡참', kind: 'cheong9', fx: 'o_l_cheong', fxShot: undefined, fxHit: undefined, dmg: 90, cd: 2.2, range: undefined,
    radius: undefined, splash: undefined, shot: undefined, again: undefined, depth: 2, half: 1, cut: [-34, 82, 57], ck: 'cleave', pre: 'l_annihil', branch: 0,
    desc: '청룡의 힘을 빌려 바라보는 쪽 앞을 푸른 초승달로 크게 베어 낸다. 초승달이 덮는 앞 한 칸, 폭 세 칸과 양옆의 몬스터가 모두 베인다' },
  // 격투가 ← 흑화랑 9차 (재작업: 원작 2662 장면 그대로 — scratchpad plan9/spec/monk.md). 시전 3 + 패시브 1 + 필살기:
  //   진'투귀살 (IMG96; 설명창 IMG95: 앞으로 마력의 화살 2발, 맞은 적 둘레로 유도 화살 — 앞 세 줄, 7칸): 바라보는 쪽으로만,
  //     원작의 거대한 화살 원뿔(o_mk_tugwi)이 두 번, 맞은 몬스터에게서 둘레로 유도 화살의 금빛 소용돌이(o_mk_tugwihit),
  //   연옥'만월 (IMG98; 설명창 IMG97: 5×5, 2초, 명중·회피 크게 상승, 우두머리 피해 100% 증가): 붉은 달(o_mk_yeonok, s9_stamps)이
  //     그 둥근 자리(반지름 94px, half)를 2초 동안 거듭 베고, 그동안 받는 피해 절반, 우두머리에게는 두 배,
  //   마궁폭사 (IMG100; 설명창 IMG99: 가장 가까운 적에게 3발씩, 5칸, 최대 24발): 몸 둘레 붉은 가시 원반(o_mk_magung) 속에서 가장
  //     가까운 몬스터 셋에게 붉은 화살(o_mk_magungshot)이 0.225초마다 3발씩 여덟 번 (원작 장면 2.0초),
  //   부조리 = 패시브, 그림 없음 (설명창 IMG101 [지속효과 마법]: 상태이상 공격을 받으면 잠시 보호막 — bujori9).
  // Pictures at the original's own size (o_mk_*: 0.62 game pixels a capture pixel).
  // 직업 검수 (2026-12-18, 사용자 "직업이랑 무슨 상관인지 모르겠다"): 흑화랑의 활·화살 그림은 권각의 격투가와 맞지 않아, 마궁폭사는
  // 권기폭사(공명권의 푸른 권기 혜성, 몸에는 권기가 피어오름), 진'투귀살의 화살 원뿔은 권기 혜성과 권기 폭발로, 연옥'만월의 검무 설명은
  // 권각으로 바꿨다. 효과와 수치는 그대로. 소리도 궁사의 것에서 격투가의 것으로 (yeon_sounds.js).
  mk_magung: { promo: 9, cls: 'monk', req: 33, name: '권기폭사', icon: 'mk_resonance', kind: 'magung9', echo: undefined, fx: 'k_v_mk_resonance_l', shotT0: 0.15, fx2: undefined, fxCast: 'k_u_mk_energy', castAlpha: 0.6, shotSize: 2.2,
    fxHit: undefined, dmg: 70, cd: 9, every: 0.225, volleys: 8, per: 3, range: 5, hit: undefined, duration: undefined, shots: undefined, power: undefined, buff: undefined,
    ck: 'spell', pre: 'mk_origin', branch: 2,
    desc: '권기 스물넷을 한꺼번에 끌어올린다. 0.2초 남짓마다 다섯 칸 안의 가장 가까운 몬스터 셋에게 푸른 권기탄을 한 발씩, 여덟 번 내지른다' },
  mk_yeonok: { promo: 9, cls: 'monk', req: 33, name: "연옥'만월", kind: 'aura9', fx: 'o_mk_yeonok', fxCast: undefined, fxHit: undefined, hit: 9, cd: 12, duration: 2, radius: 2, tick: 0.2,
    ward: 0.5, bossK: 2, half: [94, 94], auraSize: 0.8, auraAlpha: 1, ck: 'nova', pre: 'mk_stack', branch: 1,
    desc: '붉은 달 같은 권풍을 두르고 둘레에 권각을 퍼붓는다. 2초 동안 그 둥근 자리 안의 몬스터를 쉴 새 없이 치고(우두머리에게는 두 배), 그동안 받는 피해가 절반이 된다' },
  mk_tugwi: { promo: 9, cls: 'monk', req: 33, name: "진'투귀살", kind: 'tugwi9', fx: 'k_v_mk_resonance_l', shot: 'k_v_mk_resonance_l', shotT0: 0.1, shotScale: 1.5, hitAt: 0.1, fxShot: undefined, fxHit: 'k_x_mk_rupture_hit', hitScale: 0.7, dmg: 110, cd: 5,
    from: 2, depth: 4, half: 1, shots: 2, gap: 0.3, homeFrom: 3, chain: 3, chainR: 2, chainK: 0.45, range: undefined, radius: undefined,
    ck: 'line', pre: 'mk_kyokushin', branch: 0,
    desc: '바라보는 쪽으로 거대한 권기를 두 번 잇달아 내질러 앞 둘째~넷째 칸, 폭 세 칸의 몬스터를 친다. 맞은 몬스터에게서 권기가 터져 둘레의 몬스터를 더 친다' },
  // 도깨비 ← 영술사 9차 (원작 2662 장면 그대로 — scratchpad plan9/spec/dokkaebi.md). 시전 3 + 패시브 1 + 필살기:
  //   화혼돌파 (IMG68, 이동공격: 바라보는 쪽으로만 여섯 칸 돌진, 지나온 길과 앞 두 칸 폭 세 칸을 친다; 푸른 혼불 휘두름 + 뒤로 흐르는 불꼬리 — hwahon9),
  //   천신의심판 (IMG71, 위치지정: 몬스터가 가장 많은 곳 둘레를 붉은 소용돌이로 끌어모은 뒤 천신의 주먹 = 분홍 빛기둥이 내리꽂힘 — smite own),
  //   장승영역 (IMG75, PVP → 몬스터 상대로: 시전 자리에 금빛 인장과 장승 고리 8초, 안의 몬스터는 장승에게 거듭 맞고 느려지며 자신은 안에서 받는 피해 감소 — jang9),
  //   불길한혼불 = 패시브, 그림 없음 (설명창 IMG69 [지속효과 마법]: 둘레의 몬스터에 혼불이 붙고, 불 기술로 치면 터져 둘레를 친다 — honbul9).
  // Pictures at the original's own size (o_dk_*: 0.62 game pixels a capture pixel).
  dk_hwahon: { promo: 9, cls: 'dokkaebi', req: 33, name: '화혼돌파', kind: 'hwahon9', fx: 'o_dk_hwahon', fxCast: undefined, fxHit: undefined, trail: undefined, trailStep: undefined,
    trailSize: undefined, dmg: 44, cd: 3, depth: 6, ahead: 2, half: 1, width: undefined, ways: undefined, pulses: undefined, dash: undefined, dot: 'burn', ck: 'line', pre: 'dk_firebat', branch: 2,
    desc: '대장군의 힘으로 바라보는 쪽으로 여섯 칸 돌진하며 지나온 길과 그 양옆, 앞 두 칸을 치고, 요괴혼의 푸른 불길이 태운다(화상)' },
  dk_simpan: { promo: 9, cls: 'dokkaebi', req: 33, name: '천신의심판', kind: 'smite', fx: 'o_dk_simpan', fxPull: undefined, fxHit: undefined, own: true, dmg: 105, cd: 7,
    range: 6, radius: 2, splash: 0.8, densest: true, pull: true, delay: 0.75, size: undefined, ck: 'strike', pre: 'dk_nemesis', branch: 0,
    desc: '몬스터가 가장 많은 곳의 둘레(5×5)를 붉은 소용돌이로 가운데에 끌어모은 뒤, 분노한 거대한 천신의 주먹이 빛기둥으로 내리꽂혀 짓이긴다' },
  // ---- 네 번째 9차 (모든 직업 4개: 보조 공격·몸 주변·광역·강한 일격 하나씩). 원작의 패시브는 켜는 기술로, PVP 기술은 몬스터 상대로.
  m_hwanyeong: { promo: 9, cls: 'mage', req: 33, name: '환영안개', kind: 'fog9', fx: 'o_m_hwanyeong', hit: 14, cd: 20, duration: 5, tick: 0.5, reach: [10, 214], side: 93,
    slow: 2, curse: 2, ck: 'strike', pre: 'm_seonsim', branch: 2,
    desc: '앞에 환영 안개를 5초 동안 흩뿌린다. 안개에 든 몬스터는 길을 잃고 느려지며 받는 피해가 늘고 거듭 피해를 입는다' },
  a_cheongung: { promo: 9, cls: 'archer', req: 33, name: '천궁난사', kind: 'cheon9', fx: 'o_a_cheongung', fxCast: undefined, fxHit: undefined, auraSize: undefined,
    dmg: 40, cd: 4, duration: 1.25, every: 0.25, range: 5, radius: 1, dot: 'burn', ck: 'strike', pre: 'a_firewall', branch: 1,
    desc: '1.25초 동안 앞쪽 다섯 칸 안의 몬스터들에게 천궁의 불화살을 난사한다. 화살이 닿은 곳마다 큰 불꽃이 터져 그 불꽃 안의 몬스터를 태운다(화상)' },
  // 절섬 (기본공격, 원작 2662 IMG77; 설명창 IMG76: 쿨 0.75초, 범위 앞 5×5, 사용 후 곧바로 한 번 더 — 두 번째는 같은 피해):
  // from the 9차 승급 (in 수련장 always) the cut goes only the way the hero faces, over the ground ahead its crescent sweeps (the hero's own row, three tiles deep: the crescent is 1.5 tiles tall — 이펙트=판정; shown 0.39 s as in the scene), under the original's
  // blue crescent (jeol9), and a second follows at once.
  rp_cut: { nine: { k: 1, at: 0.3 }, jeol9: { fx: 'o_rp_jeol', depth: 3, half: 0, max: 9, life: 0.39 },
    desc: '정면을 크게 벤다. 9차 승급부터는 바라보는 쪽 앞 세 칸을 푸른 초승달로 베고, 곧이어 한 번 더 벤다' },
  // 아공간전개 (원작 2662 IMG94; 설명창 IMG93, PVP → 몬스터): 선 자리에 아공간 영역 8초 (그림 = 영역, 약 다섯 칸 사방). 안에 있는 동안 받는 피해가
  // 20%에서 50%까지 점점 더 줄고(명중회피 점차 증가), 든 몬스터는 느려짐. 벗어나면 즉시 풀림. 그 자체로는 치지 않음.
  l_agong: { promo: 9, cls: 'lancer', req: 33, name: '아공간전개', kind: 'zone9', fx: 'o_l_agong', fxHit: undefined, hit: undefined, cd: 30, duration: 8, radius: 2, reach: 104, tick: undefined,
    ward: 0.35, wardRamp: [0.2, 0.5], atFeet: true, slowIn: 1, ck: 'buff', buff: 'shield', pre: 'l_reflect', branch: 2,
    desc: '자신의 자리에 청룡 문양의 아공간 영역을 8초 동안 펼친다. 영역 안에 있는 동안 받는 피해가 점점 더 줄고(20%→50%), 든 몬스터는 길을 잃고 느려진다. 영역을 벗어나면 즉시 풀린다' },
  dk_jangseung: { promo: 9, cls: 'dokkaebi', req: 33, name: '장승영역', kind: 'jang9', fx: 'o_dk_jangseal', fxPole: 'o_dk_jangpole', fxHit: undefined, hit: 12, cd: 20, duration: 8, radius: 2,
    tick: 0.5, ward: 0.5, slow: 1, auraAlpha: undefined, ck: 'buff', buff: 'shield', pre: 'dk_body', branch: 2,
    desc: '시전한 자리에 장승이 둘러싼 금빛 영역(5×5)을 8초 동안 편다. 영역 안에 있는 동안 밖의 공격은 반만 들어오고, 영역에 든 몬스터는 장승에게 거듭 맞으며 느려진다' },
};
for (const [id, o] of Object.entries(S9)) {
  const { pre, branch, ...rest } = o;
  const old = SKILLS[id];
  if (old && old.retired) {
    // merged away by 스킬 2차 개편 (the same picture or name as another): back as the original's 9차 itself,
    // its own name and picture; a saved slot of it is its own again
    delete SKILL_ALIAS[id];
    SKILLS[id] = { ...rest, cls: rest.cls || old.was, promo: 9, req: 33 };
    for (const b of BRANCHES[SKILLS[id].cls]) b.ids = b.ids.filter(x => x !== id);
  } else if (old) Object.assign(old, rest);
  else SKILLS[id] = rest;
  if (pre) SKILLS[id].pre = [pre, 3];
  // a held one (보조 공격, 아우라) quickens 3% a 단, as the area spells: it is not to be up for good
  if (['echo', 'aura9'].includes(SKILLS[id].kind)) SKILLS[id].aoe = true;
  if (branch !== undefined && !BRANCHES[SKILLS[id].cls][branch].ids.includes(id)) BRANCHES[SKILLS[id].cls][branch].ids.push(id);
}
// 1320 조각 (xoxd.tistory.com/1320: 공식 바람의나라 이펙트 그림만, 흰 바탕에서 떼어 냄 — tools/s9_stamps.py *1320). 사용자 결정
// 2026-11-23 ("1320중에 안사용한 이펙트가 있다면 짜치는 이미지를 대체해서 써", "고차 스킬로 다시 매핑해 9차 우선으로"): 아직 쓰이지
// 않은 그림을 지금 그림이 짜치는(흐림·무채색·정지 그림·모양이 이름과 다름) 고차 기술에 하나씩만. 크기는 각 kind의 기존 규칙
// (fxFit·fxSquare·fxIn·fxTiles: 보이는 범위 = 맞는 범위), AI(castAs)도 같은 그림. 'o_'로 시작해 boot의 k_ 덮어쓰기를 받지 않는다.
const PICS1320 = {
  md_gongjeon: { fx: 'o_md_gonghole', fxEnd: 'o_md_gongend' }, // #26 금 간 보라 고리와 검은 구멍: 나는 동안 0~11, 끝에서 18~30 터짐 (뒤의 호는 그대로)
  m_seonsim: { fx: 'o_m_seonsim', fxK: 0.75 }, // #01 검붉은 저주의 핏줄 (회색 점박이 해골 대신; 터짐 fx2는 그대로)
  // 맹독표창: 사용자가 준 원작 표창 GIF가 몬스터 셋에게 날아가 박힌다 (s9_stamps.py venomstar)
  r_venom: { fxShot: 'o_r_venomstar', shotTiles: 2 },
  // 봉황신법: 위를 보는 봉황이 날아가는 쪽으로 돌아 2.4칸 크기로 (game.js line def.flyUp; 사용자 2026-11-23)
  p_bonghwang: { flyUp: true, flyTiles: 6 }, // (사용자 2026-11-24: 너무 작다, 5배 — 처음 1.4칸 대비 약 4.3배, 화면 높이 안)
  // 필살검강: 근접기인데 다섯 칸을 날아가는 검기였다 (사용자 2026-11-23) → 앞쪽 역삼각형(아홉 칸)을 벤다, 뛰어들어
  r_pilgeom: { kind: 'cleave', radius: 0, max: 9, depth: undefined, fxAfter: null, noMain: true, desc: '검강을 실어 앞쪽 역삼각형(아홉 칸)의 몬스터를 단숨에 벤다' },
  l_javelin: { fx: 'o_l_javelin', fxShot: 'o_l_javelinshot', fxTurn: true, shotTiles: 3.4 }, // #11 청록 창끝 빛줄기: 날아가 꽂힘, 나는 쪽을 향해
  mk_stack: { fx: 'o_mk_stack' }, // #21 파란 기 구슬이 맺혀 튐 (흐린 파란 원판 대신)
  rp_chain: { fx: 'o_rp_chain' }, // #20 청록 사슬이 묶인 몬스터마다 몸 크기로
};
for (const [id, o] of Object.entries(PICS1320)) Object.assign(SKILLS[id], o, { fxs: null, tint: null, modern: null, yeon: true });
// 사용자 2026-11-23: 너무 크다 — 판정은 그대로, 그림만 (노도성황 화면의 0.9 → 0.5, 선기전도 11칸 → 5.5칸, 혼마염 불꽃 90 → 60px)
Object.assign(SKILLS.m_nodo, { frac: 0.5 });
// 사용자 2026-11-28 "주술사 기술이 유독 큼": 화면 기술의 그림이 화면보다 커서(지폭지술 17칸·혼돈 19칸·서리한파 21칸 — 화면 높이 8.6칸)
// 뭉개진 큰 덩어리로 화면을 덮었다. 판정은 그대로, 그림만 노도성황처럼 화면의 절반 크기로. 서리한파는 몬스터마다 맺히는
// 얼음(dropMax까지)으로 보이고, 화면 그림은 그보다 많을 때만.
Object.assign(SKILLS.m_quake, { frac: 0.5 });
Object.assign(SKILLS.m_chaos, { frac: 0.5 });
Object.assign(SKILLS.m_frost, { frac: 0.35, dropMax: 40 }); // (그 흰 눈구름은 작은 그림을 키운 것이라 뭉개진다: 얼음을 몬스터마다)
// 원거리 직업(천인 제외 마법 계열)은 돌진하지 않는다 (사용자 2026-11-24): 마기순보는 몸을 옮기지 않고 바라보는 쪽 몬스터를 푸른 불꽃으로 친다.
// (추격은 다시 돌진, 사용자 2026-11-24 — 대신 날아가는 화살 그림을 2.4칸으로 키움)
// 2026-11-28: 날아가던 파란 가시 폭발(k_a_chase)이 궁사답지 않아, 돌진하며 지나는 줄의 칸마다 바람 고리가 일고 금빛 화살이 내리꽂히는
// 연 궁사 그림(Skill_Effect_Acher_ReinForceArrowTornado_Hit → k_a_chasearrow, 쓰이지 않던 프리팹)으로. 한 칸에 몸 하나 크기(1.4×1.3칸),
// 화살이 꽂히는 0.76초(10번째 그림)에 그 칸의 몬스터가 맞음 — game.js line rowFx. 돌진은 그대로.
Object.assign(SKILLS.a_chase, { rowFx: 'k_a_chasearrow', rowHit: 0.76 });
// 광폭기조사 (사용자 2026-11-28, 공식 미리보기 GIF 4_gwangpokgijosa = 연 Skill_Effect_Warlock_Frenzy_Ray = k_x_md_ray_beam, 겹침 1.0):
// 연 설명 "대상 범위를 중심으로 매우 강력한 광폭기 줄기를 쏟아낸다" — 하늘에서 보랏빛 줄기가 대상에 내리꽂히고 가시 고리가 둘레로 퍼진다.
// 우리 게임은 이 그림을 일곱 칸 줄 위에 1.3칸 폭으로 눌러 펴 그렸다(보라 기둥이 줄을 따라 누움). → 대상 둘레(5×5, 고리 지름과 같음)를 치는
// strike로, 그림은 그 칸 위에 원래 모양 그대로(고리가 맞는 칸), 맞은 몸마다 연의 적중 그림(k_md_ray). 고리가 터지는 0.2초(4번째 그림)에 맞음.
Object.assign(SKILLS.md_ray, { kind: 'strike', fx: 'k_x_md_ray_beam', fxOwn: true, yeon: true, fxHit: 'k_md_ray', range: 7, radius: 2, count: 1, hitAt: 0.2, depth: undefined, dmg: 24, oneCast: true,
  desc: '대상 범위를 중심으로 매우 강력한 광폭기 줄기를 쏟아부어 대상과 그 둘레 두 칸의 몬스터를 친다' });
Object.assign(SKILLS.m_shift, { kind: 'spell', range: 5, count: 1, desc: '마기를 실은 푸른 불꽃을 바라보는 쪽 몬스터에게 순식간에 꽂는다' });
// 무형검: 근접기인데 네 칸을 날아가는 검기였다 → 앞쪽 베기. 혼마염: 맞은 몬스터마다 크게 뜨던 저주 해골(k_m_curse)을 뺀다
Object.assign(SKILLS.r_formless, { kind: 'cleave', depth: 2, max: 4 });
Object.assign(SKILLS.m_coldveil, { fxHit: null, frac: 0.45 });
// (선기전도: 반경 5 → 15×15를 치고 그 반(7.5칸)만 그렸다. 이제 기술 크기 상한(AREA_CAP)으로 5×5를 치고 5×5를 그린다 — 보이는 범위 = 맞는 범위)
Object.assign(SKILLS.p_seongi, { fxK: 1 });
// 흑룡검풍: a passive in the original ([지속효과 마법]) — not a spell of the bar: 흑룡광참 brings it (wind9), and a saved
// slot of it is 흑룡광참.
Object.assign(SKILLS.w_hogi, { retired: true, was: 'warrior', cls: '-', pre: undefined, up: undefined, name: '흑룡검풍' });
SKILL_ALIAS.w_hogi = 'w_blackdragon';
// 명천검파: no scene of it in 2662 (IMG05 shows none) — a passive without a picture (사용자 결정): the 검기 skills' every
// third cast goes out once more at 60%, once in five seconds at most. A saved slot of it is 호기어검.
SKILLS.w_mcheon = { name: '명천검파', kind: 'passive', retired: true, was: 'warrior', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 검기 계열 기술을 세 번 쓸 때마다 그 기술이 한 번 더 나간다 (60%, 5초에 한 번)' };
SKILL_ALIAS.w_mcheon = 'w_swords';
for (const id of BRANCHES.warrior[0].ids) if (SKILLS[id] && SKILLS[id].dmg && !SKILLS[id].retired) SKILLS[id].mcheon9 = { every: 3, k: 0.6, cd: 5, at: 0.3 };
SKILLS.w_swords.desc += '. 9차 패시브 명천검파: 검기 계열 기술을 세 번 쓸 때마다 그 기술이 한 번 더 나간다';
Object.assign(SKILLS.w_blackdragon, { wind9: { name: '흑룡검풍', fx: 'o_w_heukaura', chance: 0.3, duration: 8, tick: 0.5, hit: 12, reach: 1 },
  desc: SKILLS.w_blackdragon.desc + '. 9차 승급부터는 패시브 흑룡검풍: 벨 때 30% 확률로 흑적색 검풍이 몸을 감싸, 8초 동안 둘레 한 칸의 몬스터를 거듭 벤다' });
// 죽음의희열: a passive in the original ([지속효과 마법]: a kill brings, three times in ten, one of the 수리검 skills
// ready at once) — 2662 IMG15 shows no picture of its own (묵마수리검'쇄 thrown again), so none here. A saved slot of it
// is 묵마수리검'쇄. (In our game kills come thick: at most once in three seconds.)
SKILLS.r_jugeum = { name: '죽음의희열', kind: 'passive', retired: true, was: 'rogue', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 몬스터를 쓰러뜨릴 때 30% 확률로 묵마십자수리검, 묵마수리검\'쇄, 그림자표창 중 하나의 재사용 대기가 끝난다 (3초에 한 번)' };
SKILL_ALIAS.r_jugeum = 'r_chainstar';
SKILLS.r_jugeum.proc9 = { chance: 0.3, ids: ['r_chainstar', 'r_shuriken', 'r_shadowstar'], cd: 3 };
SKILLS.r_chainstar.desc += '. 9차 패시브 죽음의희열: 몬스터를 쓰러뜨릴 때 30% 확률로 수리검 계열 기술 하나의 재사용 대기가 끝난다';
// 전도체: a passive in the original ([지속효과 마법]: 천뢰마옥쌍구 or 뇌격구 brings, one time in two, 10 s of 과전류, in which
// the current runs into those 서리파편 strikes) — its picture the bolts of 2662 IMG25. A saved slot of it is 서리파편.
SKILLS.m_jeondo = { name: '전도체', kind: 'passive', retired: true, was: 'mage', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 천뢰마옥쌍구, 뇌격구를 쓸 때 50% 확률로 10초 동안 과전류 상태가 된다. 과전류 동안 서리파편에 맞은 몬스터에게 몸에서 번개가 흘러 피해를 준다',
  proc9: { chance: 0.5, ids: ['m_twin', 'm_thunderball'], dur: 10, k: 0.5, fx: 'o_m_jeondo', reach: 200, every: 0.5 } };
SKILL_ALIAS.m_jeondo = 'm_shards';
SKILLS.m_shards.desc += '. 9차 패시브 전도체: 천뢰마옥쌍구, 뇌격구를 쓰면 50% 확률로 10초 동안 과전류. 서리파편에 맞은 몬스터에게 번개가 흐른다';
// 화살비폭격: a passive in the original ([지속효과 마법]: 투염시, 응축뇌전시 or 폭발사격 brings a rain of arrows before the caster,
// sweeping all there) — its picture the white arrows and their dust of 2662 IMG44 after 응축뇌전시 (s9_stamps a_hwasalbi). Ours:
// 염시투사 (투염시), 응축뇌전시, 마탄 (폭발사격). A saved slot of it is 응축뇌전시.
SKILLS.a_hwasalbi = { name: '화살비폭격', kind: 'passive', retired: true, was: 'archer', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 염시투사, 응축뇌전시, 마탄을 쓸 때 앞에 화살비가 쏟아져 그곳의 몬스터를 모두 친다',
  proc9: { ids: ['a_flame', 'a_eungchuk', 'a_bomb'], fx: 'o_a_hwasalbi', ahead: 2, scale: 1.3, half: [105, 65], k: 0.5, ticks: 4, cd: 1 } };
SKILL_ALIAS.a_hwasalbi = 'a_eungchuk';
SKILLS.a_eungchuk.desc += '. 9차 패시브 화살비폭격: 염시투사, 응축뇌전시, 마탄을 쓰면 앞에 화살비가 쏟아진다';
// 마력폭풍: a passive in the original ([지속효과 마법]: 마력파장 or 기공신장 striking brings, three times in ten, a bolt of 마력
// round the struck one) — its picture the blue bolt of 2662 IMG60 (frames 30-33). A saved slot of it is 공간전도.
SKILLS.md_mstorm = { name: '마력폭풍', kind: 'passive', retired: true, was: 'magus', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 마력파장, 기공신장을 쓸 때 30% 확률로 대상 둘레에 마력의 벼락이 내리친다',
  proc9: { chance: 0.3, ids: ['md_wave', 'md_storm', 'md_stormfrenzy'], fx: 'o_md_mstorm', n: 3, range: 7, k: 0.8, cd: 0.5 } };
SKILL_ALIAS.md_mstorm = 'md_gongjeon';
SKILLS.md_gongjeon.desc += '. 9차 패시브 마력폭풍: 마력파장, 기공신장을 쓰면 30% 확률로 대상 둘레에 마력의 벼락이 내리친다';
// The 9차 that made way go down a 승급 (the 9차 is the original's now).
// 치유의반향: a passive in the original ([지속효과 마법]: at full health (healed past it) the damage is 30% more) — no picture.
// A saved slot of it is 천신의기운.
SKILLS.p_banhyang = { name: '치유의반향', kind: 'passive', retired: true, was: 'poet', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 체력이 가득 차 있으면 주는 피해가 30% 늘어난다', full9: { at: 0.98, k: 0.3 } };
SKILL_ALIAS.p_banhyang = 'p_skyspirit';
SKILLS.p_skyspirit.desc += '. 9차 패시브 치유의반향: 체력이 가득하면 주는 피해가 30% 는다';
// 천공의공명: a passive in the original ([지속효과 마법], 설명창 IMG52; no scene of it in 2662): using a 천기 skill (회선풍·우레·백우
// there; here the 천인's whirlwinds and thunder — 불가살이선풍·불가살이장군폭풍·뇌격룡·순보선풍) sets the 풍랑의표식 that
// 해일강타 left ringing: a thunderbolt falls on every marked foe within reach, and that skill's wait shrinks by how many it
// found. No picture of its own: only the small light of the blow on each. A saved slot of it is 해일강타.
SKILLS.cl_gongmyeong = { name: '천공의공명', kind: 'passive', retired: true, was: 'celestial', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 불가살이선풍, 불가살이장군폭풍, 뇌격룡, 순보선풍을 쓰면 풍랑의표식이 공명해, 표식이 있는 몬스터마다 뇌우가 내리쳐 피해를 주고 그 수만큼 그 기술의 재사용 대기가 준다 (하나에 5%, 최대 40%)',
  gong9: { ids: ['cl_storm', 'cl_storm2', 'cl_thunder', 'cl_sunbo'], k: 0.5, reach: 20, max: 8, cut: 0.05, cutMax: 0.4, fx: 'h_hit_light' } };
SKILL_ALIAS.cl_gongmyeong = 'cl_haeil';
SKILLS.cl_haeil.desc += '. 9차 패시브 천공의공명: 선풍, 뇌격 기술을 쓰면 풍랑의표식이 있는 몬스터에게 뇌우가 내리치고 그 기술이 빨리 돌아온다';
// 영혼갈무리: a passive in the original ([지속효과 마법], 설명창 IMG82; no scene of it in 2662): every foe the 차사 fells gives back
// 혼력 (0.2% of its most a foe; here 마력, 0.5% — this game's foes fall by the dozen and its 마력 is small) and brings 멸살 nearer
// by 0.125 s (멸살 is not in this game: 분쇄섬, the 차사's great cut, in its place). No picture of its own. A saved slot of it is
// 황천화.
SKILLS.rp_galmuri = { name: '영혼갈무리', kind: 'passive', retired: true, was: 'reaper', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 몬스터를 쓰러뜨릴 때마다 마력이 최대치의 0.5%만큼 차고, 분쇄섬의 재사용 대기가 0.125초 준다',
  galmuri9: { mana: 0.005, ids: ['rp_crush'], cut: 0.125 } };
SKILL_ALIAS.rp_galmuri = 'rp_hwangcheon';
SKILLS.rp_hwangcheon.desc += '. 9차 패시브 영혼갈무리: 몬스터를 쓰러뜨릴 때마다 마력이 차고 분쇄섬이 빨리 돌아온다';
// 부조리: a passive in the original ([지속효과 마법], 설명창 IMG101; no scene of it in 2662): a status attack (마비·절대마비·수면·
// 기절·무장해제·회복불가·변이) on the 흑화랑 raises a barrier for a moment (보호막 20,000,000 for 5 s; again in 20 s). Here: a hard
// status (기절·마비·빙결·침묵·저주) or a blow of a boss, a lieutenant or a champion (the monsters that strike in their nature) raises a
// barrier of a quarter of the 격투가's life for 5 s, once in 20 s. No picture of its own. A saved slot of it is 권기폭사 (mk_magung).
SKILLS.mk_bujori = { name: '부조리', kind: 'passive', retired: true, was: 'monk', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 기절, 마비, 빙결, 침묵, 저주에 걸리거나 우두머리나 정예의 공격을 받으면 5초 동안 최대 체력의 25%만큼 피해를 막는 보호막이 씌워진다 (20초에 한 번)',
  bujori9: { kinds: ['stun', 'para', 'freeze', 'silence', 'curse'], share: 0.25, dur: 5, cd: 20 } };
SKILL_ALIAS.mk_bujori = 'mk_magung';
SKILLS.mk_magung.desc += '. 9차 패시브 부조리: 상태이상이나 우두머리나 정예의 공격을 받으면 잠시 보호막이 씌워진다';
// 불길한혼불: a passive in the original ([지속효과 마법], 설명창 IMG69; no scene of it in 2662): an ill-omened soul fire clings to the
// foes round the 영술사, and striking one with a fire skill (화염쓸기·화염회격·화염정권·화염돌파·도깨비혈침·도깨비폭격·도리깨난타·
// 천신의심판 there; here the 도깨비's fire — 도깨비불·폭살·뇌격·쥐불놀이·도깨비불 1~3성·화혼돌파·천신의심판) makes it burst on the
// one it clings to and round it. No picture of its own (the small fire of a blow). A saved slot of it is 화혼돌파.
SKILLS.dk_honbul = { name: '불길한혼불', kind: 'passive', retired: true, was: 'dokkaebi', cls: '-', promo: 9, req: 33,
  desc: '9차 패시브. 둘레 세 칸의 몬스터 셋에게 불길한 혼불이 달라붙고, 도깨비불, 폭살, 뇌격, 쥐불놀이, 도깨비불 1~3성, 화혼돌파, 천신의심판을 쓰면 혼불이 붙은 몬스터(다섯 칸 안)마다 혼불이 터져 그와 둘레 한 칸에 그 기술 피해의 60%를 준다',
  honbul9: { ids: ['dk_wisp', 'dk_wispexp', 'dk_shock', 'dk_firebat', 'dk_wisp1', 'dk_wisp2', 'dk_wisp3', 'dk_hwahon', 'dk_simpan'], k: 0.6, reach: 5, cling: 3, n: 3, life: 10, fx: 'h_hit_fire' } };
SKILL_ALIAS.dk_honbul = 'dk_hwahon';
SKILLS.dk_hwahon.desc += '. 9차 패시브 불길한혼불: 둘레의 몬스터에 혼불이 붙고, 불 기술을 쓰면 터져 둘레를 친다';
for (const id of ['r_tudo', 'm_seonsim', 'cl_shatter', 'md_manafill', 'dk_wisp3', 'l_reflect', 'p_seongi']) Object.assign(SKILLS[id], { promo: 8, req: 30 });
// 차사 개편 (2026-12-04, 사용자 "차사 스킬이 너무 단조롭고, 칼을 쓰는 캐릭인데 안 어울리는 불이 번지는 범위기들만 있고 주술사랑 비슷한
// 느낌임. 원작 연에서는 붉은 원 여러 개가 잔상처럼 돌진하는 곳으로 따라오는 스킬이 있었고, 확률적으로 재사용 쿨타임 초기화가 최대 몇 회까지
// 터져서 쉭쉭 이동하는 스타일리시함이 있었는데"; docs/9cha_rules.md 차사 개편). Only the 차사's own 연 pictures:
//   진섬'연 (rp_flash) — the signature, its own 연 picture only (2차, 사용자 2026-12-05 "차사 진섬은 저런 느낌이 아니었는데 다시
//     비교해봐 원작과"): 연's Skill 21000100 is Skill_Effect_Reaper_Flash_Cast_Down/Up/Left (k_rp_flash, k_v_rp_flash_u/_l; SFX_Reaper_Flash):
//     one white and deep-blue crescent, 15 frames of 50 ms, its pivot the caster, reaching down its length the way it goes — no
//     red circle in it. The hero is at the foe at once (game.js 돌진 겨냥); the crescent of its way laid from where it set out over
//     the path it went (arcPath), what stands on that path cut (pathK), its two blows on the foe under the same crescent. 연환
//     (CLASS_TRAIT reaper): 35% that it is ready again at once, up to three times running — each leaves its crescent: the 잔상.
//     Every 차사 kit carries it (game.js buildIds). (1차의 붉은 고리 잔상 o_rp_bisa는 비사검의 그림이라 뺐다.)
//   무간업화 (rp_inferno, a burning field like the 주술사's) out.
//   살극 (rp_phantom; 3차, 사용자 2026-12-05 확인: 기억한 '붉은 원이 잔상처럼 따라오는 돌진'은 진섬'연이 아니라 살극 — 연 홍보 그림 "차사강림 + 살극:
//     저승차사의 힘을 개방하여 무적상태로 돌진하며 적들을 무참히 난도질한다"): 연 Skill 21001101 (6차, SFX_Reaper_6th_DeadlySlash, icon
//     Skill_Icon_21001100 = our skillicon rp_deadly). Untouchable while it runs, foe to foe in front (돌진 겨냥) up to four, 살극's own
//     hit (DeadlySlash_Hit, k_rp_deadly) over each and round it, the fire of a 연 난무 (k_ab_spree, the hell raid's spree: black smoke
//     and fire) where it lands; along each leap 살극's own red circle (DeadlySlash_Cast_Down, k_rp_madness) forms round the hero's
//     body every 0.6 tiles as it is seen running the way, 1.75 tiles across, and stays to fade — big overlapping afterimages (game.js
//     serpentTrail), cutting what stands under each (pathK). The promo's whole trail is in no sheet extracted here: built from 살극's
//     own circle.
//     6차, as in 연 (its 3차 place, 무간업화's, is 영혼족쇄 now — below). The 필살기 ladder's own 살극 (ULT_TIERS rp_deadly, 6~8차) is
//     renamed 참살극 so the two are not one name.
//   폭화분격 (rp_bomb, a fire god's seal and burn) → 혼백낙인: the red ring of 살극 closes on three foes and cuts them and round
//     them (k_rp_deadly); no burn.
Object.assign(SKILLS.rp_flash, { dmg: 18, cd: 2.2, range: 5, count: 2, arcPath: true, pathK: 0.35, landInv: 0.25,
  desc: '앞쪽의 가장 가까운 몬스터 곁으로 순식간에 파고들며 지나온 길을 검보라 초승달 섬광으로 가르고, 그 몬스터를 두 번 벤다. 연환: 쓸 때마다 50% 확률로 곧바로 다시 쓸 수 있고, 세 번까지 잇달아 터진다' });
SKILLS.rp_phantom = { promo: 6, cls: 'reaper', req: 24, name: '살극', pre: ['rp_cut', 3], kind: 'hop', fx: 'k_rp_deadly', yeon: true, icon: 'rp_deadly', dmg: 20, cd: 3.4, range: 5, count: 4, radius: 1,
  landInv: 0.3, runInv: true, serpent: true, pathK: 0.25, landFire: 'k_ab_spree', gap: 0.11, ck: 'blink',
  desc: '저승차사의 힘을 열어 공격받지 않는 몸으로 앞쪽의 몬스터에서 몬스터로 넷까지 돌진하며 난도질한다. 돌진하는 자리마다 몸을 감싸는 큰 붉은 원이 잔상으로 겹겹이 남아 그 자리의 몬스터도 벤다' };
Object.assign(SKILLS.rp_inferno, { retired: true, was: 'reaper', cls: '-', pre: undefined, up: undefined });
SKILL_ALIAS.rp_inferno = 'rp_chain';
// (3차, 사용자 2026-12-05 "살극은 원작처럼 6차로, 3차 자리는 원작의 다른 차사 기술로"): 영혼족쇄 (Redemption, 연 21001400) — 연 has no
// 7~9차 for the 차사, so its 일반 techniques had been put there — comes down to 3차 in 무간업화's place (a bind, no fire). 7차 keeps
// 영기방벽. A saved 무간업화 or 3차 혼영난섬 slot is 영혼족쇄 now; 살극 is 6차, as in 연 (6th_DeadlySlash).
Object.assign(SKILLS.rp_chain, { promo: 3, req: 14, pre: ['rp_shot', 3] });
Object.assign(SKILLS.rp_bomb, { name: '혼백낙인', fx: 'o_rp_bisa', fx2: 'k_rp_deadly', dot: undefined, fxs: null, tint: null, modern: null,
  desc: '몬스터 셋에 살극의 붉은 고리를 새긴다. 1.4초 뒤 고리가 닫히며 그 몬스터와 둘레를 벤다' });
BRANCHES.reaper[0].ids.push('rp_phantom');
BRANCHES.reaper[0].note = '베고 파고든다, 섬광의 잔영을 끌며';
BRANCHES.reaper[1].note = '혼을 쏘고 묶는다';
CLASSES.find(c => c.id === 'reaper').desc = '저승의 백도를 든 근접 격수. 초승달 섬광을 그으며 몬스터 사이를 쉭쉭 파고들어 벤다.';

// ================================================================ 9차 추가 (2026-12-05, 사용자 "9차 스킬도 좀 부족해서 추가 필요. 이펙트 적절하고 너무 크지 않게 리소스 활용할 것")
// 9차가 둘뿐이던 전사·차사에 둘씩, 셋이던 도적·주술사·도사·궁사·격투가·천인·도깨비에 하나씩 — 모든 직업 9차 넷(무사·마도사는 이미 넷).
// 그림: 사용자가 상호 사용허락을 받아 가져온 효과(GEAR_DIR/ext_df)를 가공한 시트 fx "xe_*"(tools/fx_ext_sheets.py: 바탕·흰 테두리 빼기, 연 색 맞춤,
// 맞는 범위 크기로 줄임, 빠르게 다시 박자). 직업 색에 맞춤: 전사 푸른 초승달·금빛 균열, 도적 보랏빛 결정, 주술사 푸른 벼락, 도사 푸른 연꽃 법진,
// 궁사 붉고 푸른 화살 줄기, 격투가 갈색 돌 고리, 천인 분홍 번개, 도깨비 불꽃 터짐, 차사 푸른 해골 혼령·검붉은 돌 소용돌이.
// 동작은 game.js X10_KINDS(ring10·spot10·line10: 그린 모양 = 맞는 범위). 수치는 그 직업 9차보다 한 칸 아래(재사용 대기는 길게).
// 아이콘은 그 효과의 가장 큰 프레임(icon/xe_*.png). 이름은 그 모습대로 지은 연 식 이름(원작 9차 목록에 없는 기술).
const S9X = {
  w_cheongwol: { promo: 9, cls: 'warrior', req: 33, name: '청월참', kind: 'ring10', at: 'self', fx: 'xe_crescent', radius: 1, flat: 0.72, hitAt: 0.25,
    dmg: 52, cd: 4, fxHit: 'h_hit_tiger', ck: 'nova', pre: 'w_tarok', branch: 1,
    desc: '대검을 크게 한 바퀴 휘둘러 푸른 초승달 고리로 몸을 감는다. 고리가 덮는 둘레 한 칸의 몬스터를 모두 벤다' },
  w_pacheon: { promo: 9, cls: 'warrior', req: 33, name: '파천일섬', kind: 'spot10', pifxHit: 'h_hit_tiger', heavy: true, ck: 'strong', fx: 'xe_crack', range: 4, tiles: 3, splash: 0.5, hitAt: 0.37,
    dmg: 105, cd: 6, stun: 1, ck: 'strike', pre: 'w_sentence', branch: 2,
    desc: '네 칸 안의 가장 강한 몬스터(보스 먼저)를 땅이 갈라지도록 금빛 사선으로 내리벤다. 균열이 덮는 둘레의 몬스터도 반만큼 베이고 잠시 기절한다' },
  r_jajeong: { promo: 9, cls: 'rogue', req: 33, name: '자정쌍인', kind: 'spot10', pifxCast: 'k_r_stealth', fxHit: 'h_ml_cross', ck: 'near', n: 3, fx: 'xe_crystal', range: 3, tiles: 1.4, step: 0.07, hitAt: 0.36,
    again: 0.18, againK: 0.5, dmg: 46, cd: 3, ck: 'strike', pre: 'r_chamgan', branch: 0,
    desc: '세 칸 안의 가까운 몬스터 셋에게 보랏빛 결정의 칼날 두 갈래를 꽂는다. 결정이 닿은 몬스터는 곧이어 한 번 더 베인다' },
  m_noejeon: { promo: 9, cls: 'mage', req: 33, name: '뇌전낙하', kind: 'spot10', pifxCast: 'k_u_m_seal', fxHit: 'h_hit_light', ck: 'near', n: 4, fx: 'xe_bolt', range: 5, tiles: 1.4, step: 0.08, hitAt: 0.16,
    dmg: 38, cd: 3.5, slow: 1, ck: 'strike', pre: 'm_chain', branch: 1,
    desc: '다섯 칸 안의 가까운 몬스터 넷에게 푸른 벼락을 차례로 떨어뜨린다. 맞은 몬스터는 잠시 느려진다' },
  p_yeonhwa: { promo: 9, cls: 'poet', req: 33, name: '연화법인', kind: 'ring10', at: 'dense', fx: 'xe_lotus', ringF: 0, range: 5, radius: 1, flat: 0.85, hitAt: 0.68,
    dmg: 60, cd: 6, slow: 1, fxCast: 'k_u_p_seal', fxHit: 'h_hit_light', fxAfter: 'k_u_p_sparkle', heavy: true, ck: 'nova', pre: 'p_seongi', branch: 2,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 푸른 연꽃 법진(3×3)을 새긴다. 법진이 피어 터지며 그 안의 몬스터를 치고 느리게 한다' },
  a_ssangseong: { promo: 9, cls: 'archer', req: 33, name: '쌍성관일시', kind: 'line10', fx: 'xe_arrow_r', fx2: 'xe_arrow_b', depth: 6, gap: 0.2, hitAt: 0.33,
    dmg: 44, cd: 3, fxCast: 'k_x_a_eagle_cast', fxHit: 'h_hit_attack', ck: 'line', pre: 'a_chain', branch: 0,
    desc: '몬스터가 가장 많이 선 쪽으로 붉은 화살과 푸른 화살을 잇달아 쏘아 여섯 칸을 꿰뚫는다. 줄기가 지나는 줄의 몬스터가 두 번 맞는다' },
  mk_jingak: { promo: 9, cls: 'monk', req: 33, name: '진각파쇄', kind: 'ring10', at: 'self', fx: 'xe_stone', radius: 1, flat: 0.75, hitAt: 0.3,
    dmg: 62, cd: 4.5, stun: 1, fxCast: 'k_x_mk_rupture_cast', fxHit: 'h_ml_upper', fxAfter: 'k_u_mk_energy', heavy: true, ck: 'nova', pre: 'mk_stack', branch: 1,
    desc: '땅을 굴러 돌 조각이 둘레를 휘도는 고리를 일으킨다. 고리 안 둘레 한 칸의 몬스터를 치고 잠시 기절시킨다' },
  cl_cheonroe: { promo: 9, cls: 'celestial', req: 33, name: '천뢰강림', kind: 'spot10', pifxCast: 'k_x_cl_crow_cast', fxHit: 'h_hit_light', fxAfter: 'k_u_cl_soul2', heavy: true, ck: 'dense', fx: 'xe_pink', range: 5, tiles: 3, splash: 0.7, hitAt: 0.2,
    dmg: 78, cd: 5, ck: 'strike', pre: 'cl_shatter', branch: 0,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 분홍 번개 기둥을 내리꽂는다. 기둥이 닿는 둘레 한 칸의 몬스터도 크게 맞는다' },
  dk_gwihwa: { promo: 9, cls: 'dokkaebi', req: 33, name: '귀화폭염', kind: 'spot10', pifxCast: 'k_x_dk_firebat_cast', fxHit: 'h_hit_fire', heavy: true, ck: 'dense', fx: 'xe_fire', ringF: 6, range: 5, tiles: 3, splash: 0.7, hitAt: 0.36,
    dmg: 70, cd: 5, dot: 'burn', ck: 'strike', pre: 'dk_wisp3', branch: 2,
    desc: '도깨비불 구슬을 몬스터가 가장 많은 곳에 떨어뜨려 터뜨린다. 불꽃이 덮는 둘레 한 칸의 몬스터를 태운다(화상)' },
  rp_myeongbu: { promo: 9, cls: 'reaper', req: 33, name: '명부귀화', kind: 'spot10', pifxCast: 'k_x_rp_burst_cast', fxHit: 'rpx_iai', fxAfter: 'k_u_rp_redeem', heavy: true, ck: 'strong', fx: 'xe_skull', range: 4, tiles: 2.2, splash: 0.6, hitAt: 0.26,
    dmg: 88, cd: 6, curse: 3, ck: 'strike', pre: 'rp_burst', branch: 1,
    desc: '네 칸 안의 가장 강한 몬스터(보스 먼저) 위로 명부의 푸른 해골 혼령을 불러낸다. 혼령이 덮는 둘레의 몬스터도 베이고 저주에 걸려 받는 피해가 는다' },
  rp_hyeolok: { promo: 9, cls: 'reaper', req: 33, name: '혈옥윤회', kind: 'ring10', at: 'dense', fx: 'xe_vortex', range: 4, radius: 2, flat: 0.75, pull: true, hitAt: 0.72,
    dmg: 66, cd: 8, fxCast: 'k_x_rp_counter_cast', fxHit: 'rpx_iai', heavy: true, ck: 'nova', pre: 'rp_phantom', branch: 0,
    desc: '네 칸 안 몬스터가 가장 많은 곳에 검붉은 돌 소용돌이(5×5)를 연다. 고리 안의 몬스터를 가운데로 끌어당긴 뒤 소용돌이가 터지며 벤다' },
};
for (const [id, o] of Object.entries(S9X)) {
  const { pre, branch, ...rest } = o;
  SKILLS[id] = { ...rest, yeon: true };
  if (pre && SKILLS[pre]) SKILLS[id].pre = [pre, 3];
  if (!BRANCHES[rest.cls][branch].ids.includes(id)) BRANCHES[rest.cls][branch].ids.push(id);
}

// 9차 추가 기술의 겨냥 (2026-12-09): spot10은 def.pick('strong' 가장 강한, 'dense' 가장 많은 곳)으로 고르는데 위 표는 ck만 적어(그것도 뒤의 ck가
// 앞을 덮어) 설명의 '가장 강한 몬스터(보스 먼저)', '가장 많은 곳'이 가까운 몬스터로 떨어졌다. 설명대로 (보이는 것 = 맞는 것).
Object.assign(SKILLS.w_pacheon, { pick: 'strong' });
Object.assign(SKILLS.rp_myeongbu, { pick: 'strong' });
Object.assign(SKILLS.cl_cheonroe, { pick: 'dense' });
Object.assign(SKILLS.dk_gwihwa, { pick: 'dense' });

// ================================================================ 10차 (2026-12-09, 사용자 "컨텐츠가 늘어난만큼 10차 전직을 추가하자 아까보여준거보니까
// 스킬이펙트로 쓸만한것들이 꽤나 보이던데"): 승급은 천축 깊은 곳의 끝 '시바의 불길 성소'(PROMO_AT). 직업마다 둘, 9차 추가 기술과 같은 동작
// (game.js X10_KINDS ring10·spot10·line10: 그린 모양 = 맞는 범위), 그 직업 9차보다 한 칸 위(피해 약 1.2배, 범위 한 칸 더 또는 대상 하나 더).
// 그림: 사용자가 상호 사용허락을 받아 가져온 효과(GEAR_DIR/ext_df/xoxd p1355·p1365, fx/f4·f11·f12, hell/h7)를 가공한 시트 fx "xt_*"
// (tools/fx_ext_sheets.py: 흰 바탕 빼기, 연 색 맞춤, 맞는 범위 크기, 220ms → 40~90ms, 직업 빛깔로 색 돌리기 HUE).
// 계승: 그 계열의 9차 기술(pre)이 2단이면 그 자리를 이어받고, 계열이 없으면 레벨업 카드로 (game.js 9차·10차 카드).
const S10 = {
  w_cheongeom: { name: '천검강림', kind: 'spot10', pick: 'strong', fx: 'xt_heavensword', range: 5, tiles: 3, splash: 0.6, hitAt: 0.35, dmg: 130, cd: 6, stun: 1,
    heavy: true, fxHit: 'h_hit_tiger', ck: 'strike', pre: 'w_pacheon', branch: 2,
    desc: '다섯 칸 안의 가장 강한 몬스터(보스 먼저) 위로 하늘의 거검을 검비와 함께 내리꽂는다. 검비가 쏟아진 둘레의 몬스터도 반 넘게 베이고 잠시 기절한다' },
  w_hyeolpung: { name: '검풍난참', kind: 'ring10', at: 'self', fx: 'xt_swordring', radius: 1, flat: 0.75, hitAt: 0.33, dmg: 84, cd: 6,
    heavy: true, fxHit: 'h_ml_slash', ck: 'nova', pre: 'w_cheongwol', branch: 1,
    desc: '검을 땅에 내리꽂아 몸 둘레 한 칸에 검기를 터뜨린다. 사방으로 뻗는 검기가 그 안의 몬스터를 모두 벤다' },
  r_amyeong: { name: '암영쇄혼', kind: 'spot10', fx: 'xt_shadow', n: 4, range: 4, tiles: 1.6, step: 0.07, hitAt: 0.4, again: 0.2, againK: 0.5, dmg: 52, cd: 3,
    pifxCast: 'k_r_stealth', fxHit: 'h_ml_cross', ck: 'strike', pre: 'r_jajeong', branch: 0,
    desc: '네 칸 안의 가까운 몬스터 넷에게 보랏빛 그림자 짐승을 덮씌운다. 짐승이 혼을 물어뜯어 곧이어 한 번 더 베인다' },
  r_heugyeong: { name: '흑영박쇄', kind: 'ring10', at: 'dense', fx: 'xt_coil', range: 5, radius: 2, flat: 0.75, pull: true, hitAt: 0.43, dmg: 72, cd: 8, stun: 1,
    heavy: true, fxHit: 'h_ml_slash', ck: 'nova', pre: 'r_chainstar', branch: 1,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳(5×5)에 보랏빛 그림자 촉수를 풀어 가운데로 끌어당기고, 조여 베어 잠시 묶는다' },
  m_noejeong: { name: '벽력구', kind: 'spot10', pick: 'dense', fx: 'xt_thunderorb', range: 6, tiles: 3, splash: 0.75, hitAt: 0.31, dmg: 88, cd: 5, slow: 1,
    pifxCast: 'k_u_m_seal', fxHit: 'h_hit_light', heavy: true, ck: 'strike', pre: 'm_noejeon', branch: 1,
    desc: '여섯 칸 안 몬스터가 가장 많은 곳에 푸른 번개 구슬을 떨어뜨린다. 구슬이 터지며 둘레 한 칸의 몬스터를 치고 느리게 한다' },
  m_binglae: { name: '빙뢰법진', kind: 'ring10', at: 'dense', fx: 'xt_icecircle', range: 5, radius: 2, flat: 0.8, hitAt: 0.45, dmg: 66, cd: 7, slow: 2,
    fxCast: 'k_u_m_seal', fxHit: 'h_hit_light', ck: 'nova', pre: 'm_hwanyeong', branch: 2,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 푸른 법진(5×5)을 펼친다. 법진 안의 몬스터를 치고 오래 느리게 한다' },
  p_seongryeong: { name: '성령광휘', kind: 'spot10', pick: 'dense', fx: 'xt_holylight', range: 5, tiles: 2.4, splash: 0.7, hitAt: 0.3, dmg: 84, cd: 5,
    fxHit: 'h_hit_light', fxAfter: 'k_u_p_sparkle', heavy: true, ck: 'strike', pre: 'p_thunderbomb', branch: 1,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 성령의 빛을 모아 터뜨린다. 금빛 고리로 퍼지는 빛에 둘레의 몬스터도 크게 맞는다' },
  p_jeonghwa: { name: '정화수막', kind: 'ring10', at: 'self', fx: 'xt_bubble', radius: 2, tint: 'sepia(1) saturate(4) hue-rotate(160deg) brightness(1.05) contrast(1.2)', // (사용자 2026-12-12 "정화수막 짜침": 허연 막이 몸에 붙어 흐릿했음 → 맑은 물빛, 둘레 두 칸)
    flat: 0.85, hitAt: 0.72, dmg: 64, cd: 7, slow: 2,
    fxCast: 'k_u_p_seal', fxHit: 'h_hit_light', ck: 'nova', pre: 'p_yeonhwa', branch: 2,
    desc: '몸 둘레에 물의 법진을 그려 맑은 물의 막을 세운다. 막이 덮는 둘레 두 칸의 몬스터를 치고 오래 느리게 한다' },
  a_geumo: { name: '선풍시', kind: 'spot10', pick: 'dense', fx: 'xt_windarrow', range: 6, tiles: 2.4, splash: 0.7, hitAt: 0.5, dmg: 80, cd: 4.5, slow: 1,
    fxCast: 'k_x_a_eagle_cast', fxHit: 'h_hit_attack', ck: 'strike', pre: 'a_ssangseong', branch: 0,
    desc: '여섯 칸 안 몬스터가 가장 많은 곳에 바람을 감은 화살을 쏘아 내리꽂는다. 화살이 푸른 회오리로 터지며 둘레의 몬스터를 치고 느리게 한다' },
  a_nakseong: { name: '낙성시', kind: 'spot10', fx: 'xt_starfall', n: 3, range: 7, tiles: 1.6, step: 0.1, hitAt: 0.2, dmg: 56, cd: 3.5, stun: 0.5,
    fxHit: 'h_hit_light', ck: 'strike', pre: 'a_cheongung', branch: 1,
    desc: '하늘로 쏜 화살이 별똥별처럼 보랏빛 벼락이 되어 일곱 칸 안의 가까운 몬스터 셋에게 떨어진다. 맞은 몬스터는 잠시 멈춘다' },
  l_yonga: { name: '용아천공', kind: 'spot10', pick: 'strong', fx: 'xt_fang', range: 5, tiles: 2.4, splash: 0.6, hitAt: 0.18, dmg: 125, cd: 6,
    heavy: true, fxHit: 'k_u_l_bolt', ck: 'strike', pre: 'l_cheongryong', branch: 0,
    desc: '창끝에 물빛 용의 이빨을 세워 다섯 칸 안의 가장 강한 몬스터(보스 먼저)를 하늘로 꿰뚫어 올린다. 둘레의 몬스터도 반 넘게 맞는다' },
  l_changryong: { name: '창룡뇌격', kind: 'ring10', at: 'self', fx: 'xt_sparkring', radius: 2, flat: 0.75, hitAt: 0.36, dmg: 66, cd: 5.5, slow: 1,
    fxHit: 'k_u_l_bolt', ck: 'nova', pre: 'l_erosion', branch: 1,
    desc: '창을 땅에 꽂아 번개 조각을 몸 둘레 두 칸에 흩뿌린다. 그 안의 몬스터를 치고 느리게 한다' },
  mk_pacheon: { name: '파천권', kind: 'spot10', pick: 'strong', fx: 'xt_palm', range: 4, tiles: 2.4, splash: 0.6, hitAt: 0.36, dmg: 120, cd: 5.5, stun: 1,
    heavy: true, fxCast: 'k_x_mk_rupture_cast', fxHit: 'h_ml_upper', ck: 'strike', pre: 'mk_tugwi', branch: 0,
    desc: '네 칸 안의 가장 강한 몬스터(보스 먼저) 위로 기를 모은 거대한 손바닥을 내리찍는다. 땅이 꺼지며 둘레의 몬스터도 맞고 잠시 기절한다' },
  mk_geumgang: { name: '금강파동', kind: 'ring10', at: 'self', fx: 'xt_goldring', radius: 2, flat: 0.7, hitAt: 0.2, dmg: 68, cd: 5,
    fxHit: 'k_u_mk_energy', fxAfter: 'k_u_mk_energy', ck: 'nova', pre: 'mk_jingak', branch: 1,
    desc: '금강의 기를 터뜨려 금빛 고리가 몸 둘레 두 칸으로 퍼진다. 고리 안의 몬스터를 모두 친다' },
  md_bungoe: { name: '마력붕괴', kind: 'spot10', pick: 'dense', fx: 'xt_rune', range: 5, tiles: 2.6, splash: 0.7, hitAt: 0.12, dmg: 86, cd: 5,
    fxCast: 'k_u_md_orb', fxHit: 'k_u_md_storm', heavy: true, ck: 'strike', pre: 'md_frenzyshot', branch: 1,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 마력을 한데 모아 결계째 무너뜨린다. 금빛 문양이 깨지며 둘레의 몬스터를 친다' },
  md_gyeoljeong: { name: '비전결정', kind: 'spot10', fx: 'xt_crystal', n: 4, range: 5, tiles: 1.2, step: 0.06, hitAt: 0.13, again: 0.15, againK: 0.5, dmg: 44, cd: 2.6,
    fxHit: 'k_u_md_storm', ck: 'strike', pre: 'md_crossq', branch: 0,
    desc: '다섯 칸 안의 가까운 몬스터 넷에게 보랏빛 마력 결정을 꽂는다. 결정이 부서지며 한 번 더 친다' },
  cl_cheonnyeo: { name: '뇌룡승천', kind: 'spot10', pick: 'dense', fx: 'xt_dragon', range: 5, tiles: 2.6, splash: 0.7, hitAt: 0.3, dmg: 90, cd: 5,
    fxHit: 'h_hit_light', fxAfter: 'k_u_cl_soul2', heavy: true, ck: 'strike', pre: 'cl_cheonroe', branch: 0,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 벼락을 두른 푸른 용을 불러 내리꽂는다. 용이 감아 오르는 둘레의 몬스터도 크게 맞는다' },
  cl_cheonryun: { name: '천륜', kind: 'ring10', at: 'self', fx: 'xt_halo', radius: 1, flat: 0.85, hitAt: 0.3, dmg: 58, cd: 4,
    fxHit: 'h_hit_light', ck: 'nova', pre: 'cl_cheonsin', branch: 2,
    desc: '하늘의 금빛 수레바퀴를 몸 위에 띄운다. 바퀴가 도는 둘레 한 칸의 몬스터를 친다' },
  dk_yeomra: { name: '청귀염탄', kind: 'spot10', pick: 'dense', fx: 'xt_bluebomb', range: 5, tiles: 2.2, splash: 0.7, hitAt: 0.2, dmg: 86, cd: 5, dot: 'burn',
    pifxCast: 'k_x_dk_firebat_cast', fxHit: 'h_hit_fire', heavy: true, ck: 'strike', pre: 'dk_gwihwa', branch: 2,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳에 푸른 도깨비불 덩이를 던져 터뜨린다. 터진 불에 둘레의 몬스터가 탄다(화상)' },
  dk_gwimun: { name: '염라화륜', kind: 'ring10', at: 'dense', fx: 'xt_firegod', range: 5, radius: 2, flat: 0.8, hitAt: 0.45, dmg: 66, cd: 7, curse: 3,
    fxCast: 'k_dk_strength', fxHit: 'h_hit_fire', ck: 'nova', pre: 'dk_simpan', branch: 0,
    desc: '다섯 칸 안 몬스터가 가장 많은 곳(5×5)에 염라의 불새를 떨어뜨려 불바퀴로 터뜨린다. 불바퀴 안의 몬스터를 치고 저주에 걸어 받는 피해를 늘린다' },
  rp_hyeolmuk: { name: '귀풍참', kind: 'line10', fx: 'xt_windslash', depth: 6, hitAt: 0.3, dmg: 60, cd: 3, dot: 'bleed',
    fxHit: 'h_ml_slash', ck: 'line', pre: 'rp_bisa', branch: 0,
    desc: '백도를 휘둘러 저승의 푸른 칼바람을 날려 보내 바라보는 쪽 여섯 칸을 벤다. 베인 몬스터는 피를 흘린다(출혈)' },
  rp_gaemun: { name: '저승개문', kind: 'ring10', at: 'dense', fx: 'xt_wraith', range: 4, radius: 2, flat: 0.75, pull: true, hitAt: 0.4, dmg: 76, cd: 8, curse: 3,
    fxCast: 'k_x_rp_counter_cast', fxHit: 'rpx_iai', heavy: true, ck: 'nova', pre: 'rp_hwangcheon', branch: 1,
    desc: '네 칸 안 몬스터가 가장 많은 곳(5×5)에 저승 문을 열어 원혼을 풀어낸다. 솟아오른 원혼이 몬스터를 끌어당겨 물어뜯고 저주에 건다' },
};
const S10_CLS = { w: 'warrior', r: 'rogue', m: 'mage', p: 'poet', a: 'archer', l: 'lancer', mk: 'monk', md: 'magus', cl: 'celestial', dk: 'dokkaebi', rp: 'reaper' };
// 9차로 (2026-12-10, 사용자 "10차는 아무래도 없다보니 … 지금 작업중인 애들은 9차로 빼고", "각 직업의 스킬은 연에서 쓰이는 직업에 맞추는걸
// 최우선으로", "그냥 10차말고 9차 패시브로 넣자. 10차는 나중 컨텐츠로 미루고"): 10차 승급은 뺐다(PROMO_AT). 그림이 게임 안 다른 그림과
// 겹치지 않고 그 직업에 맞는 일곱만 9차 기술로 남기고(S10_KEEP), 나머지 열다섯(그림이 이미 쓰인 연 기술·레이드 보스 기술과 같던 것)은
// 물러나 저장된 자리는 그 계열의 9차 기술(pre)로 (SKILL_ALIAS). 10차 자리는 직업마다 하나씩 9차 패시브(PASSIVE9)가 맡는다.
const S10_KEEP = new Set(['p_seongryeong', 'p_jeonghwa', 'l_yonga', 'md_bungoe', 'md_gyeoljeong', 'cl_cheonryun', 'dk_yeomra']);
for (const [id, o] of Object.entries(S10)) {
  const { pre, branch, ...rest } = o, cls = S10_CLS[id.split('_')[0]];
  if (!S10_KEEP.has(id)) {
    SKILLS[id] = { ...rest, retired: true, was: cls, cls: '-', promo: 9, req: 33, yeon: true };
    SKILL_ALIAS[id] = pre;
    continue;
  }
  // (10차 수치는 그 직업 9차보다 한 칸 위(피해 약 1.2배)였다: 9차 자리의 몫으로)
  SKILLS[id] = { promo: 9, cls, req: 33, ...rest, dmg: Math.round(rest.dmg / 1.2), yeon: true };
  if (pre && SKILLS[pre]) SKILLS[id].pre = [pre, 3];
  if (!BRANCHES[cls][branch].ids.includes(id)) BRANCHES[cls][branch].ids.push(id);
}
export const S10_IDS = [...S10_KEEP];

// 기술 크기 위계 2 (2026-12-05): 화면 전체를 치는 6차 이하 기술(포효검황, 혼마염, 영역속박, 평탄화 …)의 그림이 화면의 0.9를 덮어 9차보다 컸다.
// 판정(화면)은 그대로, 그림만 화면의 LOW_SCREEN_FRAC 안으로(노도성황·지폭지술이 0.5로 줄었던 것과 같은 길, 사용자 2026-11-28 결정).
const LOW_SCREEN_FRAC = 0.4;
for (const s of Object.values(SKILLS)) if (s.kind === 'screen' && (s.promo ?? 0) <= 6 && !s.retired) s.frac = Math.min(s.frac || 0.9, LOW_SCREEN_FRAC);
export const S9_IDS = Object.keys(S9).concat(Object.keys(S9X));

// The lines (계열) without the merged ones; a spell after a merged one comes after the one it became.
for (const branches of Object.values(BRANCHES)) for (const b of branches) b.ids = b.ids.filter(id => !SKILLS[id].retired);
for (const s of Object.values(SKILLS)) {
  if (!s.pre) continue;
  let from = s.pre[0];
  while (from && SKILLS[from] && SKILLS[from].retired) from = SKILL_ALIAS[from];
  if (!from || from === s || !SKILLS[from] || SKILLS[from].cls !== s.cls) delete s.pre;
  else s.pre = [from, s.pre[1]];
}
for (const [id, s] of Object.entries(SKILLS)) if (s.pre && s.pre[0] === id) delete s.pre;

// 다수기 cadence: a spell that strikes many waits at least this long (s, at 1단), and its wait shrinks
// only 3% a 단 (skillStats: s.aoe); its blow grows with the wait (to the 0.75th power: a little less a
// second than before, more in each). Single blows are a little quicker, to fill the gaps.
const AOE_CD = { screen: 12, nova: 5, wave: 7, rain: 6, zone: 6.5, vortex: 5.5, totem: 9, barrage: 4.5, spin: 6, gust: 14, orbit: 12, trap: 7 };
function aoeFloor(s) {
  if (s.kind in AOE_CD) return AOE_CD[s.kind];
  if (s.kind === 'strike' && ((s.radius || 0) >= 2 || (s.count || 1) >= 3)) return 4;
  if (s.kind === 'strike' && (s.radius || 0) >= 1) return 3;
  if (s.kind === 'spell' && (s.count || 1) >= 3) return 3.2;
  if (['chain', 'mark', 'stack'].includes(s.kind) && (s.count || 1) >= 3) return 4;
  if (s.kind === 'cleave' && ((s.max || 0) >= 6 || (s.depth || 0) >= 3)) return 3.4;
  if (s.kind === 'line' && (s.depth || 0) >= 6) return 3.2;
  if (s.kind === 'spell4') return 3;
  return 0;
}
for (const s of Object.values(SKILLS)) {
  if (s.retired || ['ult', 'buff', 'heal', 'regen', 'cleanse', 'reset', 'evade', 'taunt', 'thorns', 'shieldburst'].includes(s.kind) || !s.cd) continue;
  const f = aoeFloor(s);
  if (f) {
    s.aoe = true;
    if (s.cd < f) {
      const k = Math.pow(f / s.cd, 0.75);
      if (s.dmg) s.dmg = Math.round(s.dmg * k * 10) / 10;
      if (s.hit) s.hit = Math.round(s.hit * k * 10) / 10;
      s.cd = f;
    }
  } else if ((s.dmg || 0) > 0 && s.cd >= 1 && ['spell', 'blink', 'strike', 'line', 'cleave', 'slash', 'flurry', 'lance', 'boomerang', 'charge', 'knock', 'hop'].includes(s.kind)) {
    s.cd = Math.round(s.cd * 0.9 * 100) / 100;
  }
}

// ---- 투사체 성격 (사용자 2026-11-28: 날아가는 기술이 모두 같은 속도라 그림만 다르고 특색이 없다). game.js flyAt·projTrail.
// sp 칸/초 · path(arc 포물선, wave 너울, spin 나선, home 휘어 쫓아감)와 h칸 · spinV 도는 그림 · trail 지나간 칸에 남는 불길·서리
// (k: 한 번에 기술 피해의 몫, t초, every초마다) · bounce 맞은 몬스터에서 다음으로 튐(hop칸 안) · pierce 겨눈 몬스터를 지나
// 사거리 끝까지(길 위 몬스터에게 그 몫) · sky 하늘에서 내리꽂힘(그 칸 높이에서).
// 초당 피해는 비슷하게: 지나간 자리 피해·꿰뚫는 몫을 더한 기술은 본 피해를 그만큼 덜었다(dmgK). 튀는 것은 맞는 수가 그대로.
// 그림 크기는 그대로(날아가는 것 1.4칸, shotTiles·flyTiles).
export const PROJ = {
  // 궁사
  a_silence: { sp: 40 }, // 빠른 화살: 눈 깜짝할 사이에 일곱 칸
  a_spiral: { sp: 18, path: 'spin', h: 0.3, n: 2 }, // 나선으로 돌며 나아간다
  a_inferno: { sp: 10, trail: { k: 0.1, t: 1.5 }, dmgK: 0.85 }, // 무겁게 날아가며 지난 칸을 태운다
  a_chain: { sp: 17, path: 'arc', h: 0.7, bounce: true, hop: 4 }, // 튕기는 화살: 몬스터에서 몬스터로 포물선을 그리며
  // 창술사
  l_javelin: { sp: 34, pierce: 0.08, dmgK: 0.85 }, // 아주 빠르게, 겨눈 몬스터를 지나 사거리 끝까지 꿰뚫는다
  l_meteor: { sp: 14, sky: 4 }, // 하늘에서 유성처럼 내리꽂힌다
  l_hoecheon: { sp: 15, spinV: 22 }, // 돌며 나갔다 돌아온다(회천)
  // 도적
  r_venom: { sp: 24, spinV: 26 }, // 돌며 날아가는 표창
  // 도사
  p_bonghwang: { sp: 7, path: 'line', trail: { k: 0.1, t: 1.5 }, dmgK: 0.75 }, // 천천히 날갯짓하며 나아가고 지난 자리를 태운다 (2026-12-05 사용자: 물결 대신 일직선)
  // 마도사
  md_arrow: { sp: 28 }, // 빠른 마력 화살
  md_orbice: { sp: 6, path: 'wave', h: 0.3, n: 1, trail: { k: 0.06, t: 2, slow: 1, pic: 'k_u_m_ice' }, dmgK: 0.9 }, // 느리게 흔들리며 서리를 남긴다
  md_orbfire: { sp: 9, path: 'arc', h: 1.6 }, // 높이 던져 떨어진 자리에서 터진다
  md_orblight: { sp: 22, path: 'wave', h: 0.2, n: 2, bounce: true, hop: 4 }, // 번개처럼 튀어 셋을 이어 친다
  // 도깨비
  dk_shock: { sp: 12, path: 'home', h: 1.2 }, // 휘어 날아가 몬스터를 쫓아간다
  dk_fan: { sp: 10, path: 'wave', h: 0.35, n: 2 }, // 너울거리는 바람
  dk_wisp3: { sp: 16, path: 'wave', h: 0.25, n: 1 }, // 흔들리며 부채꼴로 퍼지는 도깨비불
};
const PROJ_DESC = {
  a_inferno: '궁사의 궁극오의. 잠력과 심력을 터뜨려 앞쪽 일렬 여덟 칸에 무거운 화염 화살을 쏜다. 화살이 지나간 자리는 잠시 불타 들어선 몬스터를 태운다',
  a_chain: '탄성이 강한 화살 하나가 몬스터에서 몬스터로 튕겨 다니며 넷을 차례로 터뜨린다',
  l_javelin: '보이지 않는 창을 아주 빠르게 던진다. 창은 겨눈 몬스터 셋을 지나 사거리 끝까지 날아가며 길 위의 몬스터도 꿰뚫는다',
  l_meteor: '하늘 높이 던진 창이 유성처럼 떨어져 대상과 그 주위를 친다',
  p_bonghwang: '봉황 형태의 불꽃이 천천히 날갯짓하며 나아가 몬스터를 태우고, 지나간 자리에 잠시 불길을 남긴다',
  md_arrow: '빠른 마력의 화살이 몬스터가 가장 많은 쪽 일렬 다섯 칸을 꿰뚫는다',
  md_orbice: '물의 기공구슬이 느리게 흔들리며 날아가 몬스터 둘과 그 주위를 얼려 느리게 한다. 구슬이 지나간 자리에는 서리가 남아 밟은 몬스터를 느리게 한다. 4단과 7단에 하나씩 는다',
  md_orbfire: '불의 기공구슬을 높이 던져, 떨어진 자리의 몬스터 둘과 그 주위를 터뜨린다. 4단과 7단에 하나씩 는다',
  md_orblight: '번개의 기공구슬이 몬스터에서 몬스터로 튀며 셋을 이어 치고 잠시 마비시킨다',
  dk_shock: '번개 도깨비불이 휘어 날아가 몬스터 셋을 쫓아가 치고 잠시 마비시킨다',
  dk_fan: '도깨비부채를 부쳐 일으킨 너울바람이 몬스터가 가장 많은 쪽 일렬 여섯 칸을 날려 버린다',
  dk_wisp3: '도깨비불 일곱을 부채꼴로 날린다. 흔들리며 날아간 불은 몬스터에 닿으면 터져 둘레까지 태운다',
};
for (const [id, pj] of Object.entries(PROJ)) {
  const s = SKILLS[id];
  if (!s) continue;
  s.proj = pj;
  if (pj.dmgK && s.dmg) s.dmg = Math.round(s.dmg * pj.dmgK * 10) / 10;
  if (PROJ_DESC[id]) s.desc = PROJ_DESC[id];
}
// 근접기인데 투사체로 나가던 기술 (사용자 2026-11-28, 어검술·무형검·필살검강 다음): 회선돌격은 '돌격'인데 검기가 다섯 칸을 날아갔다 →
// 영웅이 회오리치며 그 줄을 돌진한다(파천검무·환영쇄도처럼). 뇌기침투는 창끝으로 꿰찌르는데 유성창 그림이 날아갔다 → game.js knock이
// 줄 위에 한 번에 뻗는 찌르기로 그린다.
// (돌진은 바라보는 쪽 한 줄만 — 네 방향 중 가장 많은 줄을 고르던 때보다 맞는 수가 적어 피해 ×1.35, 측정 2026-11-28)
Object.assign(SKILLS.w_rush, { dash: true, dmg: Math.round(SKILLS.w_rush.dmg * 1.35 * 10) / 10, desc: '회오리치며 바라보는 쪽 일렬 다섯 칸을 돌진해 꿰뚫고, 지난 자리에 검기가 남는다' });

// ---- 필살기의 길 (ULT_TIERS): four a class, by 승급 band (ULT_BANDS: 0~2차, 3~5차, 6~8차, 9차). Each by a
// name of the class's own (연 Skills_Player / 원작 list), its own way of striking (game.js ULT_MECH), and
// its own pictures in stages: cast (the call over the hero), main (the great picture), hit (on each
// struck), after (what stays a moment), drop/shot/burst where its way has them. k: how hard (×the
// class's blow). boss: the 보스용 필살기 of that band (five blows of that technique on the strongest foe).
// 필살기 단계 위엄 (2차 피드백, game.js ultGrand): open (the call over the hero, openW × the view's width),
// aura (held round the hero), echo / echo2 (over the field, echoN of them, echoW px), fin (9차's last burst);
// the *Cap fields bound how far a picture is blown up (its smooth drawing is what a slowed phone pays for).
// Each band must cover more of the screen, longer, than the one before (scratchpad ult3 probe.js).
export const ULT_BANDS = [0, 3, 6, 9];
const ult = (cls, id, name, o) => {
  if (!SKILLS[id]) SKILLS[id] = { cls, name, kind: 'ult', ultTier: true, desc: o.desc || '' };
  else Object.assign(SKILLS[id], { ultTier: true });
  return { id, ...o };
};
export const ULT_TIERS = {
  warrior: [
    ult('warrior', 'w_ult', '건곤대나이', { mech: 'cleaveWave', main: 'k_w_ult', mainSize: 260, hit: 'k_u_w_wave', boss: 'w_jinseom', k: 1 }),
    ult('warrior', 'w_blood', '혈겁만파', { mech: 'rain', main: 'k_w_blood', frac: 0.85, hit: 'h_hit_tiger', dropSize: 90, boss: 'w_roar3', k: 1.15, hpCost: 0.3 }),
    ult('warrior', 'w_charge', '돌격명령', { open: 'k_w_tarok', openW: 0.6, echoW: 200, echoCap: 2.5, echoN: 26, openCap: 2.5, aura: 'k_w_charge', echo: 'k_w_tarok', echo2: 'k_u_w_wave', mech: 'dash', cast: 'k_w_charge', castSize: 220, main: 'k_u_w_wave', mainSize: 170, hit: 'h_ml_burst', hitScale: 0.5, n: 9, boss: 'w_gwangya', k: 1.3, hpCost: 0.3,
      desc: '돌격을 명하며 몬스터에서 몬스터로 아홉 번 돌진해 베고, 마지막에 칼바람을 일으켜 화면의 나머지를 벤다' }),
    ult('warrior', 'w_myriad', '만검귀종', { cine9: 0.75, cutin: 'o_w_ult9', open: null, mech: 'vortex', main: 'k_w_myriad', mainScale: 1.2, burst: 'k_w_myriad', burstSize: 260, ring: 'k_w_fly', hit: 'k_w_fly', hold: 1.0, boss: 'w_blackdragon', k: 1.5, hpCost: 0.3 }),
  ],
  rogue: [
    ult('rogue', 'r_ult', '필살검무', { mech: 'dash', main: 'k_u_r_ult0', mainSize: 180, hit: 'k_u_r_backhit', n: 8, gap: 0.09, boss: 'r_dance', k: 1 }),
    ult('rogue', 'r_bunhon', '분혼경천', { echo: 'k_r_suhyo', aura: 'k_r_flysword', mech: 'mark', cast: 'k_r_bunhon', frac: 0.6, main: 'h_ml_cross', markScale: 0.6, hit: 'h_ml_spark', stun: 0.6, delay: 1.1, boss: 'r_flysword', k: 1.15 }),
    ult('rogue', 'r_ult2', "필살검무'첨", { echoCap: 2, echoW: 220, open: 'k_r_amsal', mech: 'sweep', main: 'k_r_ult2', mainSize: 240, hit: 'h_ml_cross', hitScale: 0.5, steps: 6, boss: 'r_amsal', k: 1.3,
      desc: '필살검무의 극의. 검기의 벽이 화면을 가로지르며 지나는 몬스터를 모두 벤다' }),
    ult('rogue', 'r_gale', '질풍난무', { cine9: 0.75, cutin: 'o_r_ult9', echoN: 28, openW: 0.6, echoCap: 2, finCap: 3, open: 'k_r_gale', mech: 'chain', main: 'new_r_storm', shot: 'h_ml_cross', markScale: 1.3, gap: 0.04, boss: 'r_pilgeom', k: 1.5 }),
  ],
  mage: [
    ult('mage', 'm_ult', '헬파이어', { mech: 'meteor', main: 'k_m_ult', mainSize: 220, hit: 'k_x_m_ult_hit', n: 5, shield: 5, boss: 'm_seongryeo', k: 1 }),
    ult('mage', 'm_hell2', "헬파이어'첨", { echoCap: 2.5, mech: 'cross', main: 'k_m_hell2', mainSize: 120, hit: 'h_hit_fire', len: 4, diag: true, shield: 5, boss: 'm_cheonggi', k: 1.15,
      desc: '헬파이어의 극의. 여덟 갈래로 뻗는 불기둥이 화면을 가르고, 남은 몬스터에게 불길이 번진다' }),
    ult('mage', 'm_fire3', '폭류유성', { mech: 'rain', main: 'k_m_fire3', frac: 0.95, drop: 'k_u_m_meteor', dropSize: 170, hit: 'h_hit_fire', span: 1.6, shield: 5, boss: 'm_jiokchak', k: 1.3 }),
    ult('mage', 'm_kalpa', '겁화', { cine9: 0.75, cutin: 'o_m_ult9', open: 'k_m_cross', echo: 'k_m_hyeongsang', fin: 'k_m_hyeongsang', mech: 'rings', main: 'new_raid_fire', mainSize: 240, hit: 'h_hit_fire', shield: 6, boss: 'm_cross', k: 1.5 }),
  ],
  poet: [
    ult('poet', 'p_ult', '태양의희원', { iconFx: '124', mech: 'sanctuary', cast: 'k_p_ult', main: 'k_u_p_pillar_o', hit: 'h_hit_light', guard: 3, boss: 'p_jiroe', k: 1 }),
    ult('poet', 'p_break', '귀염추혼소', { iconFx: '120', mech: 'mark', cast: 'new_p_break', frac: 0.8, main: '120', markScale: 1.3, hit: 'k_u_p_sparkle', delay: 1.0, heal: 0.3, boss: 'p_noejeon', k: 1.15 }),
    ult('poet', 'p_daejijin', '대지진', { mech: 'rings', main: 'k_p_daejijin', mainSize: 300, hit: 'k_p_quake', heal: 0.3, boss: 'p_geomok', k: 1.3 }),
    ult('poet', 'p_taiji', '태극팔괘진', { cine9: 0.75, cutin: 'o_p_ult9', echoN: 28, echoCap: 2.5, openW: 0.5, echoW: 200, aura: 'k_u_p_sparkle', mech: 'totem', main: 'k_p_taiji', mainScale: 1.2, drop: 'k_u_p_pillar_b', dropSize: 160, hit: 'h_hit_light', n: 4, life: 2.4, heal: 0.4, guard: 2, boss: 'p_bonghwang', k: 1.5 }),
  ],
  archer: [
    ult('archer', 'a_ult', '일환탄시', { mech: 'barrage', cast: 'k_a_ult', castSize: 200, shot: 'k_u_a_whip', shotScale: 2.4, hit: 'k_a_shot', n: 3, boss: 'a_aim', k: 1 }),
    ult('archer', 'a_allwhirl', '폭풍화우', { openCap: 2.5, echoW: 170, openW: 0.55, mech: 'vortex', main: 'k_a_allwhirl', burst: 'k_u_a_tornado', burstSize: 300, hit: 'h_hit_attack', hold: 1.2, boss: 'a_bomb', k: 1.15 }),
    ult('archer', 'a_eagle', '독수리소환', { open: 'k_a_eagle', openW: 0.8, openCap: 4.5, echoN: 20, echoW: 300, echoCap: 3.5, aura: 'k_a_eagle', auraW: 220, mech: 'totem', main: 'k_x_a_eagle_cast', mainScale: 4.6, lift: 90, cast: 'k_u_a_hawk', drop: 'k_a_eagle', dropSize: 150, hit: 'k_u_a_hawk', n: 5, life: 2.6, boss: 'a_breakair', k: 1.3 }),
    ult('archer', 'a_mansi', '만시창공', { cine9: 0.75, cutin: 'o_a_ult9', guard: 3, desc: '궁사의 날렵한 손놀림으로 하늘을 뒤덮는 무수한 화살비를 쏟아 화면의 모든 몬스터에게 매우 큰 피해를 주고, 잠시 어떤 공격도 받지 않는다', auraW: 360, echoN: 28, echoCap: 2.5, aura: 'k_a_tuhyeol4', echo2: 'k_a_chase', echo: 'k_a_blood5', mech: 'mark', main: 'k_u_a_r5cast', markScale: 1.2, hit: 'k_a_blood5', delay: 1.2, boss: 'a_chase', k: 1.5, hpCost: 0.15 }),
  ],
  lancer: [
    ult('lancer', 'l_ult', '백월난격', { mech: 'cross', cast: 'k_l_ult', castSize: 220, main: 'k_u_l_moonbeam', mainSize: 150, hit: 'h_ml_thrust', hitScale: 0.6, len: 4, diag: true, boss: 'l_meteor', k: 1 }),
    ult('lancer', 'l_genesis', '천지개벽', { mech: 'rain', main: 'k_l_genesis', frac: 0.75, drop: 'k_u_l_pillar', dropSize: 170, hit: 'k_u_l_bolt', boss: 'l_rush', k: 1.15 }),
    ult('lancer', 'l_dragon', '맹룡승천', { echoN: 22, echoCap: 2, open: 'k_l_annihil', echo: 'k_u_l_dragonhead', echoW: 220, aura: 'k_l_annihil', mech: 'meteor', main: 'k_l_dragon', mainSize: 330, hit: 'k_u_l_dragonhead', hitScale: 0.6, n: 5, gap: 0.25, boss: 'l_annihil', k: 1.3 }),
    ult('lancer', 'l_rage9', '청룡의격노', { cine9: 0.75, guard: 3, cutin: 'o_l_ult9', desc: '내면의 살기를 불러일으켜 화면의 모든 몬스터에게 매우 큰 피해를 주고, 잠시 어떤 공격도 받지 않는다. 살수의 궁극기', openW: 0.65, openCap: 3, echoN: 30, echo2: 'k_l_spiral', aura: 'k_l_halfmoon', mech: 'sweep', main: 'k_l_moonfull', mainSize: 200, hit: 'h_ml_spark', steps: 7, boss: 'l_javelin', k: 1.5 }),
  ],
  monk: [
    ult('monk', 'mk_ult', '필살권무', { mech: 'dash', main: 'k_mk_ult', mainSize: 190, hit: 'k_u_mk_bodyhit', hitScale: 0.7, n: 8, boss: 'mk_sudden', k: 1 }),
    ult('monk', 'mk_buddha', '여래신장', { mech: 'rain', main: 'k_mk_buddha', frac: 0.9, drop: 'k_u_mk_palm', dropSize: 150, hit: 'k_mk_bung', boss: 'mk_uppercut', k: 1.15 }),
    ult('monk', 'mk_rupture', '천지파열', { echoN: 28, echo2: 'k_mk_quake', aura: 'k_mk_rupture', mech: 'rings', main: 'k_x_mk_rupture_cast', mainSize: 260, hit: 'k_x_mk_rupture_hit', after: 'k_mk_rupture', boss: 'mk_muhan', k: 1.3 }),
    ult('monk', 'mk_nakhwa', '낙화유영', { cine9: 0.75, cutin: 'o_mk_ult9', desc: '흑화랑의 고귀함과 냉혹함이 공존하는 경계에서 흩날리는 꽃잎의 소용돌이로 화면의 모든 몬스터에게 매우 큰 피해를 주고, 잠시 어떤 공격도 받지 않는다', guard: 3, openCap: 3.5, echoCap: 2, echoW: 240, fin: 'k_mk_aventhit', mech: 'totem', main: 'k_mk_advent', mainScale: 1.5, lift: 50, drop: 'k_u_mk_aventhit', dropSize: 180, hit: 'k_mk_aventhit', n: 5, life: 2.6, boss: 'mk_kyokushin', k: 1.5 }),
  ],
  magus: [
    ult('magus', 'md_ult', '광폭구회격', { mech: 'barrage', cast: 'k_md_ult', castSize: 220, shot: 'k_u_md_orb', hit: 'k_u_md_storm', n: 3, darken: 0.9, boss: 'md_arrow', k: 1 }),
    ult('magus', 'md_exfrenzy', '광폭멸천강', { mech: 'meteor', main: 'k_md_exfrenzy', mainSize: 240, hit: 'k_u_md_storm', after: 'k_u_md_decay', n: 5, darken: 1, boss: 'md_bust', k: 1.15 }),
    ult('magus', 'md_bloodbat', '혈마광폭열파', { echoW: 190, aura: 'k_md_sphere', echo2: 'k_u_md_storm', mech: 'sweep', main: 'k_md_bloodbat', mainSize: 200, hit: 'k_u_md_decay', steps: 6, darken: 1, boss: 'md_ffire', k: 1.3 }),
    ult('magus', 'md_bijeon', '비전방진', { cine9: 0.75, cutin: 'o_md_ult9', guard: 3, desc: '마도사의 신비로운 비술로 화면의 모든 적에게 극한의 피해를 입히고, 잠시 어떤 공격도 받지 않는다', echoN: 26, echoW: 200, open: 'k_md_wavefrenzy', fin: 'k_md_bust', mech: 'rings', cast: 'k_u_md_wing', main: 'k_md_wavefrenzy', mainSize: 280, hit: 'k_u_md_storm', darken: 1.1, boss: 'md_ray', k: 1.5 }),
  ],
  celestial: [
    ult('celestial', 'cl_ult', '전의상실', { mech: 'mark', cast: 'k_cl_ult', frac: 0.6, main: 'k_u_cl_loss', hit: 'k_u_cl_losshit', stun: 0.8, delay: 1.0, boss: 'cl_moment', k: 1 }),
    ult('celestial', 'cl_thunder', '뇌격룡', { auraW: 150, mech: 'chain', cast: 'k_u_cl_dragon', castStages: false, frac: 0.95, main: 'k_x_cl_thunder_2', markScale: 0.5, shot: 'h_hit_light', stun: 0.4, boss: 'cl_acumen', k: 1.15 }),
    ult('celestial', 'cl_tiger', '범아귀', { echoN: 18, echoCap: 1.8, aura: 'k_cl_claw', openW: 0.45, echo2: 'k_cl_slam', auraW: 220, echoW: 230, open: 'k_cl_tiger', mech: 'dash', cast: 'k_u_cl_speed', castSize: 150, main: 'k_cl_tiger', mainSize: 170, hit: 'h_hit_tiger', n: 8, boss: 'cl_ego', k: 1.3 }),
    ult('celestial', 'cl_cheonbyeon', '천변지이', { cine9: 0.75, cutin: 'o_cl_ult9', desc: '천인의 경이로운 힘으로 하늘과 땅의 거대한 이변을 일으켜 화면의 모든 몬스터에게 매우 큰 피해를 주고, 잠시 어떤 공격도 받지 않는다', echoN: 34, openCap: 4, echoCap: 2, aura: 'k_cl_bind', openW: 0.65, fin: 'k_cl_ego', mech: 'totem', main: 'k_cl_reindeer', mainScale: 3.2, lift: 70, hit: 'h_hit_tiger', n: 5, life: 2.6, boss: 'cl_shatter', k: 1.5 }),
  ],
  dokkaebi: [
    ult('dokkaebi', 'dk_ult', '금나와라,뚝딱', { mech: 'rain', cast: 'k_dk_ult', castSize: 200, drop: 'k_u_dk_gold', dropSize: 110, hit: 'k_dk_goldhit', boss: 'dk_punish', k: 1 }),
    ult('dokkaebi', 'dk_super', "일격필살'괴력난신", { mech: 'execute', main: 'k_dk_super', mainSize: 340, hit: 'h_ml_burst', hitScale: 0.5, n: 3, boss: 'dk_judgment', k: 1.15 }),
    ult('dokkaebi', 'dk_storm', '도깨비폭풍', { openW: 0.5, echoW: 220, mech: 'vortex', main: 'k_dk_storm', burst: 'k_dk_storm', burstSize: 320, hit: 'h_hit_fire', hold: 1.2, boss: 'dk_hamstring', k: 1.3 }),
    ult('dokkaebi', 'dk_akgwi', '악귀출몰', { cine9: 0.75, cutin: 'o_dk_ult9', guard: 3, desc: '흐트러진 혼을 불러모아 화면의 모든 몬스터에게 매우 큰 피해를 주고, 잠시 어떤 공격도 받지 않는다. 영술사의 궁극기', aura: 'k_dk_judgment', mech: 'rings', main: 'k_dk_rage', mainSize: 300, hit: 'h_hit_fire', boss: 'dk_nemesis', k: 1.5 }),
  ],
  reaper: [
    ult('reaper', 'rp_ult', '차사강림', { mech: 'cleaveWave', main: 'k_rp_ult', mainSize: 260, hit: 'k_rp_cut', hitScale: 0.6, after: 'k_u_rp_ring', boss: 'rp_flash', k: 1 }),
    ult('reaper', 'rp_madness', '나선광륜', { echo2: 'k_rp_spiral', auraW: 320, echoCap: 2, aura: 'k_rp_asura', mech: 'rings', main: 'k_rp_madness', mainSize: 260, hit: 'rpx_iai', boss: 'rp_asura', k: 1.15 }),
    ult('reaper', 'rp_deadly', '참살극', { echo2: 'k_rp_wind', aura: 'k_rp_crush', auraW: 220, open: 'k_rp_arrow', openW: 0.5, echoW: 220, mech: 'mark', main: 'k_rp_deadly', markScale: 1.4, hit: 'h_ml_wind', hitScale: 0.4, delay: 1.2, boss: 'rp_arrow', k: 1.3 }),
    ult('reaper', 'rp_myeonggye', '명계의회랑', { cine9: 0.75, cutin: 'o_rp_ult9', desc: '생과 사를 오가는 순간과 마주한 공포로 화면의 모든 몬스터에게 매우 큰 피해를 주고, 잠시 어떤 공격도 받지 않는다', aura: 'k_x_rp_burst_cast', auraW: 260, echoN: 28, echoCap: 2.5, echoW: 200, fin: 'k_rp_gate', mech: 'vortex', main: 'k_rp_gate', cast: 'k_u_rp_redeem', burst: 'k_rp_gate', burstSize: 340, hit: 'h_ml_wind', hitScale: 0.4, hold: 1.3, boss: 'rp_burst', k: 1.5 }),
  ],
};

// 승급 효과: each 승급 makes the class a little stronger for good (피해 +4%, 체력 +8 a step).
export const PROMO_BONUS = { dmg: 0.04, hp: 8 };

// 10차 (2026-12-09): 천축 깊은 곳의 끝, 시바의 불길 성소.
// (2026-12-10: 10차 승급은 나중 콘텐츠로 미뤘다 — 시바의 불길 성소는 사냥터로만)
export const PROMO_AT = ['rat', 'deer', 'haunt', 'goblin', 'yogoe', 'royal', 'musin', 'kirin', 'tagye'];
export const PROMOS = Object.fromEntries(CLASSES.map(c => c.id).map(c => [c, PROMO_AT.map(at => ({ at }))]));
// The 승급 titles of 바람의나라 연 (Strings Job_<n>_1..6), shown for its jobs' tiers; 7차~9차 keep the number.
export const PROMO_NAMES = { archer: ['명궁', '현궁', '진탄', '심안', '신궁', '천궁'], lancer: ['창객', '창제', '창황', '창성', '신창', '창극'], monk: ['권사', '권호', '권왕', '권제', '권신', '권극'], magus: ['마학사', '마현선', '마광사', '마진선', '마선사', '마천선'], celestial: ['천랑', '천무', '천군', '천위', '재천', '천신'], dokkaebi: ['귀명', '귀제', '귀황', '귀성', '신각', '귀극'], reaper: ['사자', '사명자', '사저', '천명사', '월직', '일직'] };

// Passive upgrades, named after the stats and spells of the game. item: icon (manifest items).
export const PASSIVES = {
  life: { name: '체력 단련', item: 'p_life', max: 5, desc: '최대 체력 +20' },
  power: { name: '힘', item: 'p_power', max: 5, desc: '모든 피해 +10%' },
  haste: { name: '지력', item: 'p_haste', max: 5, desc: '기술 재사용 대기 -8%' },
  speed: { name: '민첩', item: 'p_speed', max: 5, evade: 0.02, desc: '몬스터의 공격을 피할 확률 +2%' }, // (2026-12-18: 걸음은 장비만, 이동 +8% → 피함)
  area: { name: '공력', item: 'p_area', max: 5, desc: '마법이 닿는 거리와 범위가 늘어난다 (범위 상한을 넘는 만큼은 피해로)' },
  magnet: { name: '노획', item: 'magnet', max: 5, desc: '떨어진 돈과 물건을 더 멀리서 줍는다' },
  armor: { name: '무장', item: 'p_armor', max: 5, desc: '방어 +2 (받는 피해가 줄어듭니다)' },
  mana: { name: '공력증강', item: 'potion', max: 5, desc: '마력 회복 +25%' },
};

// The four 신수 of 신수마법: the site draws every element alike at each grade, so cards name it.
export const ELEMENTS = { fire: ['불', '#c8401a'], earth: ['땅', '#8a6a2a'], water: ['물', '#1a5ab0'], thunder: ['풍뢰', '#6a3ab0'] };

// Twelve slots on the HUD: three rows of four (a build saved with eight or fewer loads as it was).
export const MAX_SKILLS = 12;
export const MAX_PASSIVES = 6;
export const MAX_SKILL_LEVEL = 8;
export const MAX_PASSIVE_LEVEL = 5;

// Hunting grounds, in the order a new character works through them. monsters: image ids,
// or pages: hunting-ground page numbers from the image download. lv: the level range players
// hunted there. terrain: how the ground is drawn (game.js).
// bgm: the tune for the ground: official OST tracks from baram.nexon.com/MultiMedia/Music (see README).
// A boss or leader with was: it wore the old client's few-frame picture (was, the old id) and now
// walks, strikes and falls as a 연 unit (id y<unit>: its namesake in 연, or the nearest by name and
// kind; tools/yeon_grounds.json "bosses"). Its life still comes from the old picture's size.
export const STAGES = [
  { id: 'novice', bgm: 'nx_08_1_Buyeo', name: '왕초보사냥터', lv: '1~6', terrain: 'field', map: 'gungnae', at: [0.19, 0.8],
    monsters: ['1001', '1002', '1003', '1004'], mini: { id: '1002', name: '왕토끼', scale: 1.7 },
    boss: { id: '1003', name: '사슴왕', scale: 1.8 },
    intro: '다람쥐와 토끼가 뛰노는 첫 사냥터' },
  { id: 'rat', bgm: 'nx_13_Underground_prison', name: '쥐굴', lv: '6~16', terrain: 'cave', map: 'gungnae', at: [0.2, 0.535],
    monsters: ['1005', '1007', '1008', '1009', '1010', '1011', '1012', '1013'],
    mini: { id: '1015', name: '흡혈박쥐' }, boss: { id: 'y111021', was: '1014', name: '서생원', scale: 2.4 },
    intro: '쥐와 박쥐가 우글거리는 굴' },
  { id: 'snake', bgm: 'nx_14_Underground_prison2', name: '뱀굴', lv: '17~20', terrain: 'cave', map: 'gungnae', at: [0.25, 0.535],
    monsters: ['1016', '1018', '1019', '1020', '1021', '12016', '12017'],
    mini: { id: 'y111027', was: '12013', name: '구렁이', scale: 2.4 }, boss: { id: 'y111028', was: '12014', name: '왕구렁이', scale: 2.4 },
    intro: '쥐굴 끝자락과 이어진 뱀들의 소굴' },
  { id: 'deer', bgm: 'nx_12_Baekje_hanseong', name: '사슴굴', lv: '20~40', terrain: 'cave', map: 'gungnae', at: [0.68, 0.17],
    monsters: ['1028', '1029', '1030', '1031', '1003', '1004'], boss: { id: '1032', name: '광록지수', scale: 1.7 },
    intro: '청순록, 적순록, 흑광록, 백광록이 사는 굴' },
  { id: 'pig', bgm: 'nx_28_Barren_plateau', name: '돼지굴', lv: '20~50', terrain: 'cave', map: 'gungnae', at: [0.935, 0.595],
    monsters: ['12020', '12021', '12022', '12023'], mini: { id: 'y304630', was: '12025', name: '돼지 장수', scale: 1.7 },
    boss: { id: 'y111041', was: '12024', name: '홍돼지', scale: 2.4 }, intro: '산돼지와 숲돼지가 먼저 덤벼드는 굴' },
  { id: 'bear', bgm: 'nx_01_Mt_D2', name: '곰과 호랑이굴', lv: '20~40', terrain: 'cave', map: 'gungnae', at: [0.935, 0.345],
    monsters: ['1022', '1023', '1027'], boss: { id: 'y111037', was: '1025', name: '진웅', scale: 1.8 },
    intro: '곰과 호랑이가 지키는 깊은 굴' },
  { id: 'fox', bgm: 'nx_21_Pray_for_family', name: '여우굴', lv: '30~45', terrain: 'cave', map: 'gungnae', at: [0.065, 0.79],
    monsters: ['1036', '1037', '1038', '1039'], mini: { id: 'y400800', was: '1041', name: '불구미호', scale: 1.4 },
    boss: { id: 'y400270', was: '1040', name: '구미호', scale: 1.2 }, intro: '꼬리 아홉 달린 여우가 숨어 사는 굴' },
  { id: 'haunt', bgm: 'bs_haunt', name: '흉가', lv: '99', terrain: 'house', map: 'gungnae', at: [0.125, 0.305], ease: 0.7,
    monsters: ['7010', '7012', '7006', '7009', '6066', '6067', '6068'], mini: { id: 'y305021', was: '7006', name: '수호불귀신', scale: 1.5 },
    boss: { id: 'y305022', was: '7007', name: '수호유령전사', scale: 2.4 }, intro: '원혼이 떠도는 버려진 집. 일반성의 마지막 사냥터' },
  { id: 'goblin', bgm: 'nx_22_Burning_the_angry', name: '도깨비굴', lv: '80~99', terrain: 'cave', map: 'gungnae', at: [0.18, 0.085],
    monsters: ['6021', '6022', '6023', '6024', '6025', '6026', '2028', '2029', '2030'], mini: { id: 'y303201', was: '2029', name: '적산소괴', scale: 1.3 },
    boss: { id: 'y303208', was: '8017', name: '도깨비대장', scale: 1.4 }, intro: '도깨비들이 방망이를 휘두르는 굴' },
  { id: 'bandit', bgm: 'bs_bandit', name: '산적굴', lv: '90~99', terrain: 'cave', map: 'gungnae', at: [0.03, 0.475],
    monsters: ['2002', '2003', '8055', '2005', '2006', '2007', '2008'], mini: { id: 'y310045', was: '8055', name: '선비대도독', scale: 2.0 },
    boss: { id: 'y610014', was: '8056', name: '선비대군장', scale: 1.5 }, intro: '도적질하는 산적 무리의 소굴' },
  { id: 'japan', bgm: 'bs_japan', name: '일본', lv: '99+', terrain: 'field2', map: 'world_1', at: [0.78, 0.48],
    monsters: ['6003', '6009', '6010', '6011', '6013', '6015', '6016', '6028', '6029', '6030', '6031', '6032', '6033', '6042',
      '6043', '6044', '6045', '6046', '6047', '6048', '6049', '6050', '6051', '6052', '6053', '6054', '6055', '6056',
      '6057', '6058', '6059', '6060', '6063', '6064', '6065', '6034', '6035'],
    mini: { id: 'y608012', was: '6059', name: '유성지', scale: 1.9 }, boss: { id: '6041', name: '에주겐', scale: 1.3 }, intro: '바다 건너 낯선 땅의 무사와 요괴들' },
  { id: 'sea', bgm: 'nx_03_Underwater', name: '바닷속', lv: '99+', terrain: 'sea', map: 'world_1', at: [0.85, 0.7],
    monsters: ['11028', '11015', '11016', '3025', '11004', '3023', '3016', '3022', '11018', '3020', '3019', '11010', '11002', '11003', '11022', '11001', '11023', '3021', '3015', '3018', '11008', '3028', '3024', '3026', '3027'],
    intro: '거대한 게와 오징어가 사는 바다 밑' },
  { id: 'island', bgm: 'bs_island', name: '환상의 섬', lv: '99+', terrain: 'island', map: 'world_4', at: [0.3, 0.55],
    monsters: ['5017', '5005', '5006', '5007', '5015', '5009', '5001', '5003', '5002', '5021', '5016', '5013', '5022', '5050', '5048', '5020', '5014', '5010', '5012', '5049', '5023', '5008', '5011'],
    intro: '원시 부족과 괴물이 사는 남쪽 섬' },
  { id: 'volcano', bgm: 'nx_26_Glowing_Ash', name: '환상의 섬 화산', lv: '99+', terrain: 'lava', map: 'world_4', at: [0.68, 0.18],
    pages: [1703, 1704, 1707], intro: '불의 정령이 들끓는 화산' },
  // Added grounds: each opens when its 'open' ground is conquered, and is as strong as 'level'
  // (the first fourteen are as strong as their place, 0 to 13).
  { id: 'rabbit', bgm: 'nx_09_Brand_new_life', name: '토끼굴', lv: '5~10', terrain: 'cave', map: 'gungnae', at: [0.47, 0.66],
    level: 1, open: 'novice', monsters: ['12065', '12066', '12068', '12069', '12070', '1002'], boss: { id: 'y304626', was: '12070', name: '토끼 대왕', scale: 2.3 },
    intro: '알록달록한 토끼들이 모여 사는 굴' },
  { id: 'bigsnake', bgm: 'nx_16_Coast_dungeon', name: '대뱀굴', lv: '18~25', terrain: 'cave', map: 'gungnae', at: [0.22, 0.56],
    level: 3, open: 'snake', monsters: ['12098', '12099', '12100', '12101', '12102', '12103', '12104', '12105', '12109'], boss: { id: 'y612006', was: '12108', name: '이무기', scale: 2.4 },
    intro: '뱀굴 아래로 이어진 큰 뱀들의 소굴' },
  { id: 'bearman', bgm: 'nx_34_Wind_of_land', name: '곰인굴', lv: '35~45', terrain: 'cave', map: 'gungnae', at: [0.9, 0.38],
    level: 6, open: 'bear', monsters: ['12047', '12048', '1022', '1023', '1027'], boss: { id: '12049', name: '곰인 족장', scale: 1.3 },
    intro: '곰과 호랑이굴 깊은 곳, 사람처럼 서서 걷는 곰들' },
  { id: 'mantis', bgm: 'nx_29_Contaminated_meadow', name: '사마귀굴', lv: '50', terrain: 'cave', map: 'gungnae', at: [0.47, 0.26],
    level: 7, open: 'fox', pages: [308], boss: { id: 'y700050', was: '12038', name: '사마귀 장수', scale: 1.4 },
    intro: '사마귀 무사들이 지키는 굴' },
  { id: 'skull', bgm: 'nx_32_An_ancient_ghost', name: '해골굴', lv: '60', terrain: 'cave', map: 'gungnae', at: [0.68, 0.1],
    level: 8, open: 'haunt', monsters: ['6005', '6066', '6067', '6068', '3073'], boss: { id: 'y608013', was: '3070', name: '해골왕', scale: 1.6 },
    mini: { id: 'y314021', was: '3073', name: '저승사자', scale: 1.6 }, intro: '죽어서도 쉬지 못한 해골들이 떠도는 굴' },
  { id: 'steppe', bgm: 'bs_steppe', name: '북방대초원', lv: '70~80', terrain: 'field', map: 'world_1', at: [0.36, 0.1],
    level: 9, open: 'goblin', pages: [806, 807], boss: { id: 'y612002', was: '8042', name: '초원의 주인', scale: 1.9 },
    intro: '바람이 쉬지 않는 북쪽 끝의 초원. 낯선 짐승들이 무리 지어 다닌다' },
  { id: 'yogoe', bgm: 'nx_23_Burning_the_passion', name: '요괴굴', lv: '90~99', terrain: 'cave', map: 'world_1', at: [0.6, 0.58],
    level: 11, open: 'bandit', pages: [902, 904, 906, 907], boss: { id: 'y606005', was: '2031', name: '요괴왕', scale: 1.5 },
    intro: '불길 속에서 요괴들이 들끓는 굴' },
  { id: 'palace', bgm: 'bs_palace', name: '용궁', lv: '99+', terrain: 'sea', map: 'world_1', at: [0.88, 0.8],
    level: 12, open: 'sea', pages: [313], boss: { id: '12064', name: '용궁 장수', scale: 1.1 },
    intro: '바닷속 더 깊은 곳, 용과 수병들이 지키는 궁' },
  { id: 'royal', bgm: 'nx_07_The_great_Wall', name: '왕궁', lv: '99+', terrain: 'house', map: 'gungnae', at: [0.47, 0.47],
    level: 13, open: 'island', pages: [1102, 1103, 1104, 504], boss: { id: '10006', name: '왕궁의 요괴', scale: 1.2 },
    intro: '국내성 한가운데 왕궁. 밤이면 요괴와 반역 무사들이 나타난다' },
  // 대격변: today's client's lands beyond the old map, where the legendary sets' materials fall
  // (금린 in 중국, 순수의 강철 in 일본, 조화의 정수 under the sea, 거마족의 영혼석 in 타계).
  { id: 'hwagwa', v2: true, bgm: 'nx_05_China', name: '화과산', lv: '99+', terrain: 'field', map: 'world_1', at: [0.14, 0.36],
    level: 14, open: 'royal', monsters: ['12026', '12027', '12029', '12033', '12040', '12041', '12042'],
    mini: { id: 'y304632', was: '12030', name: '원숭이 장수', scale: 1.2 }, boss: { id: 'y615013', was: '12046', name: '우마왕', scale: 1.6 },
    intro: '중국 서쪽의 꽃과 열매의 산. 원숭이 무리와 돼지 장수들이 산을 지킨다' },
  { id: 'murim', v2: true, bgm: 'bs_shaolin', name: '무림 수련장', lv: '99+', terrain: 'house', map: 'world_1', at: [0.24, 0.62],
    level: 14, open: 'royal', monsters: ['9014', '9015', '9016', '9017', '9019', '9007', '9008', '9010'],
    mini: { id: 'y307376', was: '9011', name: '철권 사범', scale: 1.9 }, boss: { id: '9018', name: '무림 고수', scale: 1.4 },
    intro: '깊은 산사 아래 수련장. 승려와 무도가들이 손님을 시험한다' },
  { id: 'musin', v2: true, bgm: 'nx_25_Memory_of_sword', name: '무신의 탑', lv: '99+', terrain: 'house', map: 'world_1', at: [0.83, 0.38],
    level: 15, open: 'hwagwa', monsters: ['4001', '4002', '4021', '4022', '4031', '4032', '4003', '4004'],
    mini: { id: 'y608011', was: '4005', name: '낭인 검객', scale: 1.3 }, boss: { id: 'y600019', was: '4006', name: '무신', scale: 1.2 },
    intro: '일본 무사들이 칼을 겨루는 탑. 꼭대기에 무신이 산다' },
  { id: 'deepsea', v2: true, bgm: 'bs_octopus', name: '해저동굴', lv: '99+', terrain: 'sea', map: 'world_1', at: [0.74, 0.86],
    level: 15, open: 'palace', monsters: ['3019', '3020', '3022', '3023', '3025', '3016', '3015'],
    mini: { id: 'y610001', was: '3021', name: '인어 여왕', scale: 1.4 }, boss: { id: 'y609003', was: '3027', name: '대왕오징어', scale: 1.3 },
    intro: '용궁보다 깊은 바다 밑 동굴. 인어와 해파리, 거대한 오징어가 산다' },
  { id: 'kirin', v2: true, bgm: 'nx_20_Gold_water', name: '기린산', lv: '99+', terrain: 'field2', map: 'world_1', at: [0.12, 0.14],
    level: 16, open: 'musin', monsters: ['2019', '2020', '2021', '2022', '2023', '2032', '2033', '2034', '2035', '2036'],
    mini: { id: 'y304624', was: '2024', name: '청기린', scale: 1.1 }, boss: { id: 'y550051', was: '2037', name: '천마', scale: 1.2 },
    intro: '구름 위에 솟은 산. 기린과 날개 달린 짐승들이 하늘을 달린다' },
  { id: 'tagye', v2: true, bgm: 'nx_30_Fog_Zone', name: '타계 마령굴', lv: '99+', terrain: 'cave', map: 'world_1', at: [0.46, 0.3],
    level: 17, open: 'deepsea', monsters: ['3066', '3067', '3068', '3062', '3063', '3069', '3078', '3079'],
    mini: { id: '3075', name: '마령 장수', scale: 1.0 }, boss: { id: '3074', name: '고대마령', scale: 1.2 },
    intro: '이 세상 밖, 안개 너머의 굴. 거마족의 혼과 고대의 마령이 깨어 있다' },
  // 바람의나라 연's own hunting maps (tools/yeon_grounds.py, tools/yeon_grounds.json): each ground
  // walks on its 연 map's floor among its props (terrain y_<id>), spawns the units 연's map spawns
  // (y<unit id>: 연's own sprites, no old picture), its 연 field boss, and plays the map's music.
  // lv is 연's proper level for the map. v3: they come after the 대격변 places in the specials'
  // order (items.js), so no older special changes its option. big: the area a monster of the
  // crowd may have (연's big ones, werewolves and tree spirits, walk with the rest).
  { id: 'wolf', v3: true, bgm: 'bgm_00000112_48', name: '늑대인간의 굴', lv: '400', terrain: 'y_wolf', map: 'world_1', at: [0.87, 0.64],
    level: 10, open: 'japan', big: 9000, monsters: ['y308101', 'y308212', 'y308213', 'y308102', 'y308215', 'y308216'],
    mini: { id: 'y308217', name: '수화늑대인간(환귀)', scale: 1.1 }, boss: { id: 'y608018', name: '만월늑대인간', scale: 1.6 },
    intro: '표신궁 아래 용암 사이의 굴. 사람의 탈을 쓴 늑대인간들이 보름달을 기다린다' },
  { id: 'reef', v3: true, bgm: 'BGM_YongGung_ScreamReef_48', name: '암초지대', lv: '484', terrain: 'y_reef', map: 'world_1', at: [0.9, 0.79],
    level: 11, open: 'sea', monsters: ['y309053', 'y309054', 'y309055', 'y309056', 'y309057', 'y309058'],
    mini: { id: 'y609019', name: '타락술사', scale: 1.3 }, boss: { id: 'y609018', name: '저주의해골', scale: 1.4 },
    intro: '용궁 너머 배들이 부서진 암초. 물에 잠긴 망령 해골들이 칼과 창, 폭탄을 든다' },
  { id: 'wreck', v3: true, bgm: 'BGM_YongGung_Wreck_48', name: '난파선', lv: '496', terrain: 'y_wreck', map: 'world_1', at: [0.67, 0.92],
    level: 12, open: 'reef', monsters: ['y309059', 'y309060', 'y309061', 'y309062', 'y309063', 'y309064'],
    mini: { id: 'y609020', name: '원혼의암승', scale: 1.4 }, boss: { id: 'y609021', name: '원혼의비', scale: 2 },
    intro: '가라앉은 배의 갑판. 북방과 중원에서 온 원혼들이 아직 배를 지킨다' },
  { id: 'greatwall', v3: true, bgm: 'BGM_China_GreatWallMine_48', name: '장성 갱도', lv: '537~545', terrain: 'y_greatwall', map: 'world_1', at: [0.44, 0.23],
    level: 12, open: 'yogoe', monsters: ['y310030', 'y310031', 'y310032', 'y310033', 'y310034', 'y310035', 'y310036', 'y310037', 'y310038'],
    mini: { id: 'y610012', name: '분노의혼령', scale: 1.4 }, boss: { id: 'y610013', name: '장성의혼령', scale: 1.5 },
    intro: '만리장성 아래 무너진 갱도. 성을 쌓다 죽은 이들의 혼령이 떠돈다' },
  { id: 'qin', v3: true, bgm: 'BGM_China_MysteriousRoyalTombMine_48', name: '진시황릉', lv: '550~561', terrain: 'y_qin', map: 'world_1', at: [0.34, 0.41],
    level: 13, open: 'greatwall', monsters: ['y310018', 'y310019', 'y310020', 'y310021', 'y310022', 'y310023', 'y310024', 'y310025', 'y310027', 'y310028'],
    mini: { id: 'y610008', name: '토우귀호', scale: 1.3 }, boss: { id: 'y610007', name: '귀갑병', scale: 1.6 },
    intro: '장안 땅 밑 시황제의 무덤. 흙으로 빚은 병사와 짐승, 귀기 서린 갑주가 깨어난다' },
  { id: 'gogyun', v3: true, bgm: 'bgm_00000144_48', name: '고균도 열대림', lv: '565', terrain: 'y_gogyun', map: 'world_4', at: [0.55, 0.62],
    level: 12, open: 'island', monsters: ['y311001', 'y311002', 'y311003', 'y311004', 'y311005', 'y311006', 'y311007'],
    mini: { id: 'y611002', name: '고균도 진인랑', scale: 1.3 }, boss: { id: 'y611001', name: '고균도 저주의 추장', scale: 1.5 },
    intro: '환상의 섬 남쪽 고균도의 열대림. 저주받은 부족 전사와 걸어 다니는 인성초' },
  { id: 'spidercave', v3: true, bgm: 'bgm_00000154_48', name: '고균도 폐허동굴', lv: '565', terrain: 'y_spidercave', map: 'world_4', at: [0.4, 0.86],
    level: 13, open: 'gogyun', monsters: ['y311013', 'y311014', 'y311010', 'y311011', 'y311015', 'y311016'],
    mini: { id: 'y611005', name: '해변 철갑 거북', scale: 1.4 }, boss: { id: 'y611004', name: '고균도 진여왕지주', scale: 1.5 },
    intro: '무너진 신전 아래 동굴. 지주들이 거미줄을 치고 여왕을 지킨다' },
  { id: 'gareung', v3: true, bgm: 'bgm_00000145_48', name: '가릉도 유적', lv: '565', terrain: 'y_gareung', map: 'world_4', at: [0.2, 0.55],
    level: 14, open: 'spidercave', monsters: ['y311023', 'y311024', 'y311017', 'y311018', 'y311019', 'y311021', 'y311022'],
    mini: { id: 'y611007', name: '가릉도 진여왕지주', scale: 1.3 }, boss: { id: 'y611008', name: '가릉도 독사여왕', scale: 1.4 },
    intro: '이끼 낀 돌길의 옛 유적. 독사와 지주, 저주받은 부족이 함께 산다' },
  { id: 'pokyeom', v3: true, bgm: 'bgm_00000146_48', name: '폭염도 절벽', lv: '565', terrain: 'y_pokyeom', map: 'world_4', at: [0.5, 0.12],
    level: 15, open: 'gareung', monsters: ['y311029', 'y311030', 'y311031', 'y311032', 'y311033', 'y311034'],
    mini: { id: 'y611011', name: '폭염도 진인랑', scale: 1.3 }, boss: { id: 'y611012', name: '폭염도 독사여왕', scale: 1.4 },
    intro: '화산 곁 폭염도의 벼랑. 뜨거운 바위 위로 늑대 인랑과 독사가 몰려든다' },
  { id: 'baekdu', v3: true, bgm: 'bgm_00000156', name: '백두산 대각봉', lv: '625', terrain: 'y_baekdu', map: 'world_1', at: [0.8, 0.12],
    level: 14, open: 'royal', monsters: ['y312001', 'y312002', 'y312003', 'y312005', 'y312006', 'y312007', 'y312008', 'y312013', 'y312014', 'y312015', 'y312016'],
    mini: { id: 'y612004', name: '백두산 이리왕', scale: 1.7 }, boss: { id: 'y612001', name: '설담비', scale: 1.8 },
    intro: '백두산 기슭의 첫 봉우리. 담비와 노루, 이리 떼가 풀숲을 누빈다' },
  { id: 'baekdu2', v3: true, bgm: 'bgm_00000105_48', name: '백두산 대연지봉', lv: '625', terrain: 'y_baekdu2', map: 'world_1', at: [0.88, 0.22],
    level: 15, open: 'baekdu', big: 5600, monsters: ['y312009', 'y312010', 'y312011', 'y312012', 'y312017', 'y312018', 'y312019', 'y312020', 'y312021', 'y312022', 'y312023', 'y312024'],
    mini: { id: 'y612005', name: '백두 흑표범', scale: 1.6 }, boss: { id: 'y612003', name: '백두 요괴목', scale: 1.5 },
    intro: '눈 덮인 봉우리의 숲. 요괴 나무와 그루터기가 걷고, 표범과 살모사가 숨어 있다' },
  { id: 'baekdu3', v3: true, bgm: 'bgm_00000155', name: '백두산 망천후', lv: '625', terrain: 'y_baekdu3', map: 'world_1', at: [0.88, 0.32],
    level: 16, open: 'baekdu2', monsters: ['y312025', 'y312026', 'y312027', 'y312028', 'y312029', 'y312030', 'y312031', 'y312032', 'y312033', 'y312034', 'y312035'],
    mini: { id: 'y612007', name: '백두 요괴웅', scale: 1.5 }, boss: { id: 'y612008', name: '기룡', scale: 1.3 },
    intro: '천지를 내려다보는 눈의 봉우리. 곰과 올빼미, 원앙 요괴 위로 기룡이 내려온다' },
  { id: 'baekdu4', v3: true, bgm: 'bgm_00000124_48', name: '백두폭포동굴', lv: '650', terrain: 'y_baekdu4', map: 'world_1', at: [0.9, 0.42],
    level: 17, open: 'baekdu3', big: 5600, monsters: ['y312036', 'y312037', 'y312038', 'y312039', 'y312040', 'y312041', 'y312042', 'y312043', 'y312044'],
    mini: { id: 'y612013', name: '암흑룡인', scale: 1.3 }, boss: { id: 'y612012', name: '백두선인', scale: 1.4 },
    intro: '백두대간 폭포 뒤의 동굴. 날개 달린 역자룡과 요괴 수목 너머에 선인이 있다' },
  // 하월·사휘도 (2026-11-28, 연's 하월 Maps_416701 한 밤 구역 and 사휘도 Maps_416801 석양 언덕): two islands for the
  // narrow L16~18 before the 지옥, on their own 연 maps (tools/yeon_grounds.py arena). v4: after every v3 source in the
  // specials' order (items.js era), so no older special changes its option.
  { id: 'haewol', v3: true, v4: true, bgm: 'BGM_Haewol_Night', name: '하월 한밤 구역', lv: '910', terrain: 'y_haewol', map: 'world_1', at: [0.72, 0.68],
    level: 16, open: 'deepsea', big: 6000, monsters: ['y316407', 'y316408', 'y316409'],
    mini: { id: 'y617203', name: '밤부엉이', scale: 1.1 }, boss: { id: 'y617206', name: '은월토', scale: 1.2 },
    intro: '달이 지지 않는 섬 하월의 한밤. 악몽과 몽양이 꿈길을 헤매고, 은빛 달토끼가 달빛을 부린다' },
  { id: 'sahwido', v3: true, v4: true, bgm: 'BGM_Sahwido_SunsetHill', name: '사휘도 석양 언덕', lv: '918', terrain: 'y_sahwido', map: 'world_1', at: [0.6, 0.8],
    level: 17, open: 'haewol', big: 7000, monsters: ['y316505', 'y316506', 'y316504', 'y316523'],
    mini: { id: 'y617302', name: '푸른 맹독전갈', scale: 1.1 }, boss: { id: 'y617305', name: '모래 악어', scale: 1.0 },
    intro: '모래의 섬 사휘도, 해 지는 붉은 협곡. 황금 낙타 떼가 달리고 모래 밑에서 거대한 악어가 기다린다' },
  // 지옥 (연's own name for the region, Map_414001): its four hells on the 지옥 tab, past 타계.
  { id: 'hwatang', v3: true, bgm: 'bgm_00000128_48', name: '화탕지옥', lv: '710', terrain: 'y_hwatang', map: 'hell', at: [0.27, 0.45],
    level: 18, open: 'tagye', monsters: ['y314001', 'y314002', 'y314003'],
    mini: { id: 'y615010', name: '마면졸속', scale: 1.1 }, boss: { id: 'y615002', name: '지귀', scale: 1.4 },
    intro: '끓는 가마솥의 지옥. 화탕귀와 화탕염귀가 죄인을 끓이고, 불의 지귀가 지킨다' },
  { id: 'hanbing', v3: true, bgm: 'bgm_00000120', name: '한빙지옥', lv: '710', terrain: 'y_hanbing', map: 'hell', at: [0.63, 0.3],
    level: 19, open: 'hwatang', monsters: ['y314004', 'y314005', 'y314006'],
    mini: { id: 'y615013', name: '우두나찰', scale: 1.2 }, boss: { id: 'y615003', name: '그슨새', scale: 1.6 },
    intro: '얼음의 지옥. 한빙귀와 야광귀가 얼어붙은 죄인을 지킨다' },
  { id: 'geohae', v3: true, bgm: 'bgm_00000119_48', name: '거해지옥', lv: '710', terrain: 'y_geohae', map: 'hell', at: [0.3, 0.79],
    level: 20, open: 'hanbing', monsters: ['y314016', 'y314017', 'y314018'],
    mini: { id: 'y615016', name: '만인혈석사', scale: 1.6 }, boss: { id: 'y615007', name: '두억시니', scale: 1.4 },
    intro: '톱날 바위의 지옥. 거해귀와 독각귀, 그 위의 두억시니' },
  { id: 'cheolsang', v3: true, bgm: 'bgm_00000124_48', name: '철상지옥', lv: '710', terrain: 'y_cheolsang', map: 'hell', at: [0.74, 0.8],
    level: 21, open: 'geohae', monsters: ['y314019', 'y314020', 'y314021'],
    mini: { id: 'y615019', name: '어둑시니', scale: 1.5 }, boss: { id: 'y615008', name: '새우니', scale: 1.4 },
    intro: '쇠 평상의 지옥, 가장 깊은 곳. 철상귀와 생사귀 사이로 어둑시니가 스민다' },
  // 끝없는 지옥 (연's name for its endless hell), a descent after Diablo II's: four floors below
  // 철상지옥, hidden until 철상지옥 has been conquered three times (or ?abyss), each lit only by a
  // torch round the hero (game.js drawAbyss; abyss.light: the torch's reach, a share of the
  // screen). Their names and bosses' titles are homages to Diablo II; the pictures, monsters and
  // music are all 연's. Only here fall 마법·희귀·고유 weapons (items.js). Past the last floor's
  // boss, now and then, a way opens to a secret meadow of cows (the 비밀의 소 레벨).
  { id: 'abyss', v3: true, hidden: true, abyss: { light: 0.4 }, bgm: 'BGM_Raid_Hell_StoryField', name: '지하 묘지', lv: '???', terrain: 'y_abyss', map: 'hell', at: [0.5, 0.11],
    level: 23, open: 'cheolsang', monsters: ['y304170', 'y304101', 'y304104', 'y304107', 'y304100', 'y304103', 'y304106'],
    mini: { id: 'y304102', name: '무덤지기', scale: 1.4 }, boss: { id: 'y304105', name: '핏빛 백작', scale: 2 },
    intro: '끝없는 지옥 첫째 층. 선우의 무덤 밑, 저주받은 병사들이 횃불을 들고 묘지를 지킨다' },
  { id: 'zud', v3: true, bgm: 'bgm_00000137_64', name: '조드의 고원', lv: '780', terrain: 'y_zud', map: 'world_1', at: [0.3, 0.13],
    level: 18, open: 'tagye', big: 5600, monsters: ['y315010', 'y315011', 'y315012', 'y315001', 'y315002', 'y315003'],
    mini: { id: 'y616001', name: '고원 척후대장', scale: 1.3 }, boss: { id: 'y616004', name: '고원 기마대장', scale: 1.4 },
    intro: '북방대초원 너머 메마른 고원. 기마병과 척후병이 늑대와 수리를 몰고 달린다' },
  { id: 'zud2', v3: true, bgm: 'bgm_00000136_32', name: '조드의 고원 북쪽', lv: '780', terrain: 'y_zud2', map: 'world_1', at: [0.13, 0.2],
    level: 19, open: 'zud', monsters: ['y315007', 'y315008', 'y315009', 'y315004', 'y315005', 'y315006'],
    mini: { id: 'y616002', name: '고원 사수장', scale: 1.3 }, boss: { id: 'y616003', name: '고원 대주술사', scale: 1.5 },
    intro: '고원의 북쪽 끝. 주술사가 곰과 야크를 부리고, 사수병이 언덕에서 활을 겨눈다' },
  { id: 'sandolim', v3: true, bgm: 'BGM_Raid_UnderSky_1stBoss', name: '산돌림 협곡', lv: '820', terrain: 'y_sandolim', map: 'skybelow', at: [0.3, 0.76],
    level: 19, open: 'zud2', monsters: ['y315501', 'y315502', 'y315503'],
    mini: { id: 'y315502', name: '이형의 무법자', scale: 1.4 }, boss: { id: 'y616501', name: '유혹의 수목자', scale: 1.5 },
    intro: '하늘 아래 땅의 첫 협곡. 무법자와 산노인이 지나는 이를 막아선다' },
  { id: 'fallforest', v3: true, bgm: 'BGM_Raid_UnderSky_1stStoryField', name: '몰락의 숲', lv: '823', terrain: 'y_fallforest', map: 'skybelow', at: [0.47, 0.63],
    level: 19, open: 'sandolim', monsters: ['y315504', 'y315505', 'y315506'],
    mini: { id: 'y315506', name: '다복', scale: 1.3 }, boss: { id: 'y616502', name: '친절한 사리', scale: 1.5 },
    intro: '무너진 마을 곁의 숲. 장승과 인형이 걸어 다닌다' },
  { id: 'jagwi', v3: true, bgm: 'bgm_00000128_48', name: '자귀의 늪', lv: '826', terrain: 'y_jagwi', map: 'skybelow', at: [0.64, 0.74],
    level: 20, open: 'fallforest', monsters: ['y315507', 'y315508', 'y315509'],
    mini: { id: 'y315508', name: '자귀의 파수꾼', scale: 1.4 }, boss: { id: 'y616503', name: '품의 자귀', scale: 1.4 },
    intro: '검푸른 늪. 가리야와 독시가 물풀 사이에서 기어 나온다' },
  { id: 'oldaram', v3: true, bgm: 'bgm_00000166', name: '구아람', lv: '829', terrain: 'y_oldaram', map: 'skybelow', at: [0.72, 0.5],
    level: 20, open: 'jagwi', monsters: ['y315510', 'y315511', 'y315512'],
    mini: { id: 'y315511', name: '희생수', scale: 1.4 }, boss: { id: 'y616504', name: '광기의 섬망', scale: 1.4 },
    intro: '옛 아람의 들판. 지귀의 창병과 귀병이 문을 지킨다' },
  { id: 'haya', v3: true, bgm: 'BGM_Raid_China_1stField_48', name: '하야평원', lv: '832', terrain: 'y_haya', map: 'skybelow', at: [0.5, 0.42],
    level: 21, open: 'oldaram', monsters: ['y315513', 'y315514', 'y315515'],
    mini: { id: 'y315514', name: '하랑로', scale: 1.4 }, boss: { id: 'y616505', name: '처단하는 자', scale: 1.5 },
    intro: '바위가 흩어진 넓은 평원. 이리와 불의 짐승이 무리 지어 다닌다' },
  { id: 'lobi', v3: true, bgm: 'BGM_Raid_UnderSky_2ndStoryField', name: '로비해변', lv: '835', terrain: 'y_lobi', map: 'skybelow', at: [0.2, 0.4],
    level: 21, open: 'haya', big: 5600, monsters: ['y315516', 'y315517', 'y315518'],
    mini: { id: 'y315516', name: '파도뱀', scale: 1.2 }, boss: { id: 'y616506', name: '비명의 세암', scale: 1.5 },
    intro: '모래와 조개껍데기의 해변. 옛 선원과 바다해골이 파도뱀을 따라 올라온다' },
  { id: 'aram', v3: true, bgm: 'BGM_Raid_UnderSky_3rdStoryField', name: '아람 황무지', lv: '838', terrain: 'y_aram', map: 'skybelow', at: [0.38, 0.25],
    level: 22, open: 'lobi', big: 6100, monsters: ['y315519', 'y315520', 'y315521'],
    mini: { id: 'y315521', name: '멈추지 않는 자', scale: 1.1 }, boss: { id: 'y616507', name: '장막의 가뮈', scale: 1.5 },
    intro: '붉은 흙의 황무지. 의식 없는 자들이 멈추지 않고 걸어온다' },
  { id: 'ancient', v3: true, bgm: 'BGM_Raid_UnderSky_4thStoryField', name: '도성의 흔적', lv: '841', terrain: 'y_ancient', map: 'skybelow', at: [0.6, 0.2],
    level: 22, open: 'aram', monsters: ['y315522', 'y315523', 'y315524'],
    mini: { id: 'y315523', name: '도성 문지기', scale: 1.4 }, boss: { id: 'y616508', name: '종막의 묘귀', scale: 1.5 },
    intro: '하늘 아래 땅 끝의 옛 도성. 수호자와 문지기가 무너진 성을 지킨다' },
  // The abyss floors below 지하 묘지 (abyss, above), last here so no older special changes its option.
  { id: 'abyss2', v3: true, hidden: true, abyss: { light: 0.36 }, bgm: 'bgm_jail_1_32', name: '고통의 전당', lv: '???', terrain: 'y_abyss2', map: 'hell', at: [0.22, 0.22],
    level: 24, open: 'abyss', monsters: ['y303216', 'y303218', 'y303230', 'y303231', 'y303217', 'y303220', 'y303238'],
    mini: { id: 'y303233', name: '울부짖는 달걀귀신', scale: 1.6 }, boss: { id: 'y303229', name: '고통의 처녀', scale: 2.2 },
    intro: '둘째 층. 흉가의 뒤편이 끝없이 이어진 전당, 귀신과 독충이 우는 곳' },
  { id: 'abyss3', v3: true, hidden: true, abyss: { light: 0.32 }, bgm: 'BGM_Raid_Hell_2ndBoss', name: '혼돈의 성역', lv: '???', terrain: 'y_abyss3', map: 'hell', at: [0.52, 0.6],
    level: 25, open: 'abyss2', monsters: ['y314021', 'y314020', 'y314003', 'y314018', 'y615019'],
    mini: { id: 'y615020', name: '어둠의 사도', scale: 1.9 }, boss: { id: 'y615021', name: '공포의 군주', scale: 2.6 },
    intro: '셋째 층. 철상지옥 밑, 빛이 닿지 않는 성역. 어둠 그 자체가 다가온다' },
  { id: 'abyss4', v3: true, hidden: true, abyss: { light: 0.36 }, bgm: 'BGM_Raid_Hell_3rdBoss', name: '세계석 요새', lv: '???', terrain: 'y_abyss4', map: 'hell', at: [0.86, 0.52],
    level: 26, open: 'abyss3', monsters: ['y304028', 'y304027', 'y304029', 'y304136', 'y304032', 'y304031', 'y304033', 'y304034'],
    mini: { id: 'y604007', name: '세계석의 수호자', scale: 1.4 }, boss: { id: 'y615013', name: '파괴의 군주', scale: 2 },
    intro: '마지막 층. 시왕의 심판정 아래 요새, 망령의 장수들이 세계석을 지킨다' },
  { id: 'cow', v3: true, hidden: true, cow: true, abyss: { light: 0.55 }, bgm: 'bgm_00000002_48', name: '비밀의 소 레벨', lv: '음매', terrain: 'y_cow', map: 'hell', at: [0.86, 0.17],
    level: 26, open: 'abyss4', big: 5600, monsters: ['y111010', 'y304623', 'y315005', 'y315006'],
    mini: { id: 'y304623', name: '성난 코뿔소', scale: 1.3 }, boss: { id: 'y304635', name: '소 왕', scale: 1.8 },
    intro: '그런 곳은 없다. …정말로' },
  // ---------------------------------------------------------------- 사흉수 확장 (2026-11-28, docs/9cha_rules.md "사흉수 확장")
  // 끝없는 지옥 아래로 사흉수(혼돈·도철·궁기·도올)가 깨어난 땅 넷. 몬스터는 바람의나라 공식 사흉수 소개(2019 1219)의 원작 그림
  // (tools/sahyung_assets.py units: sh_*), 땅은 연의 일본2·사휘도 지도(tools/yeon_grounds.json sh_*: 바닥·소품·지형), 음악은
  // APK에 이미 있는 것. deep: 끝없는 지옥처럼 깊은 땅의 생명·피해(game.js THREAT·DANGER)를 이만큼 — 어둠·심연 고유 없이.
  // v5: 스페셜 순서가 모든 v4 뒤(items.js era). 보스 패턴은 hunt.js BOSS_PATTERNS, 목표는 GOALS.
  { id: 'sh_rift', v5: true, deep: 0.75, bgm: 'nx_28_Barren_plateau', name: '도올의 틈', lv: '사흉', terrain: 'y_sh_rift', map: 'hell', at: [0.1, 0.62],
    level: 27, open: 'abyss4', monsters: ['sh_danseok', 'sh_tou', 'sh_saryeong'],
    mini: { id: 'sh_danseok', name: '단석마괴 우두머리', scale: 1.4 }, boss: { id: 'sh_doul', name: '사흉수 도올', scale: 1.9 },
    intro: '사휘도 고요한 틈 밑, 봉인이 갈라졌다. 엄니로 땅을 가르는 사흉수 도올과 돌의 마괴들' },
  { id: 'sh_beach', v5: true, deep: 0.8, bgm: 'nx_22_Burning_the_angry', name: '궁기의 붉은 해변', lv: '사흉', terrain: 'y_sh_beach', map: 'hell', at: [0.12, 0.9],
    level: 28, open: 'sh_rift', monsters: ['sh_bangpae', 'sh_aksa', 'sh_saryeong'],
    mini: { id: 'sh_bangpae', name: '신라방패병 장수', scale: 1.4 }, boss: { id: 'sh_gungi', name: '사흉수 궁기', scale: 1.7 },
    intro: '피로 물든 해변. 날개 달린 범 궁기가 바람을 일으키고, 망국의 신라 병사와 악사가 그 곁을 지킨다' },
  { id: 'sh_grave', v5: true, deep: 0.85, bgm: 'nx_32_An_ancient_ghost', name: '도철의 묘지', lv: '사흉', terrain: 'y_sh_grave', map: 'hell', at: [0.52, 0.9],
    level: 29, open: 'sh_beach', monsters: ['sh_hyeolmok', 'sh_saryeong', 'sh_danseok'],
    mini: { id: 'sh_josa', name: '조사술사', scale: 1.2 }, boss: { id: 'sh_docheol', name: '사흉수 도철', scale: 1.7 },
    intro: '무엇이든 삼키는 탐식의 사흉수 도철. 묘지의 혈목귀와 사령랑이 그 굶주림을 따라 몰려든다' },
  { id: 'sh_afterlife', v5: true, deep: 0.85, bgm: 'bgm_jail_1_32', name: '혼돈의 명부도', lv: '사흉', terrain: 'y_sh_afterlife', map: 'hell', at: [0.94, 0.9],
    level: 30, open: 'sh_grave', monsters: ['sh_hyeolmok', 'sh_bangpae', 'sh_aksa', 'sh_danseok', 'sh_saryeong'],
    mini: { id: 'sh_tou', name: '명부의 토우거인', scale: 1.3 }, boss: { id: 'sh_hondon', name: '사흉수 혼돈', scale: 1.7 },
    intro: '저승의 섬 명부도. 형체 없는 불길의 사흉수 혼돈이 모든 것을 뒤틀고, 조사술사가 망자를 일으킨다' },
  // ---------------------------------------------------------------- 이계의 도시 (2026-11-28, docs/9cha_rules.md "이계의 도시")
  // 도올의 틈에서 갈라진 봉인 너머로 열린 '이계의 틈': 현대 도시의 땅 넷(외곽 → 폐허 → 전장 → 도심), 사흉수의 땅과 같은 L27~30.
  // 땅 그림은 사용자가 가져온 무료 도시 그림(tools/city_assets.py grounds, 지도 탭 '이계'), 몬스터는 원작 아바타의 현대 옷·총(ct_*),
  // 음악은 APK에 있는 것. v6: 스페셜 순서가 모든 v5 뒤. 장비는 city.js(현대 무기·방어구), 보스 패턴 hunt.js BOSS_PATTERNS.
  { id: 'ct_outskirts', v6: true, deep: 0.7, xpK: 1.4, bgm: 'BGM_Sahwido_SunsetHill', name: '이계의 외곽 마을', lv: '이계', terrain: 'y_ct_outskirts', map: 'igye', at: [0.2, 0.78],
    level: 27, open: 'sh_rift', monsters: ['ct_school', 'ct_rider', 'ct_suit'],
    mini: { id: 'ct_school', name: '교복 불량배 짱', scale: 1.35 }, boss: { id: 'ct_rider', name: '폭주 라이더 두목', scale: 1.7 },
    intro: '도올의 틈 너머 갈라진 이계의 틈. 낙엽 진 외곽 마을에 낯선 옷의 무리가 오토바이를 몰고 나타난다' },
  { id: 'ct_ruins', v6: true, deep: 0.75, bgm: 'nx_26_Glowing_Ash', name: '이계의 폐허 교차로', lv: '이계', terrain: 'y_ct_ruins', map: 'igye', at: [0.42, 0.55],
    level: 28, open: 'ct_outskirts', monsters: ['ct_vr', 'ct_punk', 'ct_school', 'ct_dj', 'df_cyber'],
    mini: { id: 'ct_punk', name: '사이버펑크 선동 대장', scale: 1.3 }, boss: { id: 'ct_vr', name: 'VR 광전사', scale: 1.8 },
    intro: '무너진 고가와 갈라진 사거리. 빛나는 장갑의 VR 광전사가 폐허를 무너뜨리며 덮쳐 온다' },
  { id: 'ct_front', v6: true, deep: 0.8, bgm: 'nx_10_4way_battle', name: '이계의 전장 군부대', lv: '이계', terrain: 'y_ct_front', map: 'igye', at: [0.66, 0.72],
    level: 29, open: 'ct_ruins', monsters: ['ct_army', 'ct_shield', 'ct_dj', 'ct_suit'],
    mini: { id: 'ct_shield', name: '진압대장', scale: 1.3 }, boss: { id: 'ct_army', name: '특공대 저격 대장', scale: 1.8 },
    intro: '전차가 멈춰 선 광장. 방패 진압대가 길을 막고, 저격 대장의 일제 사격과 포격이 쏟아진다' },
  // (외곽 마을 xpK 1.4: 거울 넷에서 한 장으로 줄어(열린 칸 830 → 428) 쫓는 무리가 덜 모인 몫을 경험치로만 — hunt.js xpK, docs '도시 땅 다시 짜기' 9)
  // (도시 땅 다시 짜기 2026-11-28: 도심은 밤 — 푸른 어둠에 길가 가로등과 간판·네온의 빛 웅덩이, game.js drawAbyss + abyss.js 빛 지도)
  // (이계 땅 바닥 점검 2026-12-05: 도심은 좌우 뒤집은 되풀이 반쪽을 빼 한 장(열린 칸 1532 → 766) — 쫓는 무리가 덜 모인 몫을 xpK로, 외곽 마을처럼.
  //  사용자 그림의 칼날 처형자(tools/region_assets.py df_blade)가 우두머리, 사이버 추적자(df_cyber)가 무리에)
  { id: 'ct_downtown', v6: true, deep: 0.85, xpK: 1.25, night: { shade: 'rgba(8,12,34,0.62)', light: 0.42 }, bgm: 'nx_23_Burning_the_passion', name: '이계의 도심', lv: '이계', terrain: 'y_ct_downtown', map: 'igye', at: [0.6, 0.3],
    level: 30, open: 'ct_front', monsters: ['ct_space', 'ct_dj', 'ct_army', 'ct_punk', 'ct_rider', 'df_cyber'],
    mini: { id: 'df_blade', name: '이계 칼날 처형자', scale: 1.35 }, boss: { id: 'ct_captain', name: '이계 분대장', scale: 1.6 },
    intro: '이계의 심장, 빌딩 숲의 대로. 우주복 2088을 입은 분대장이 레이저로 거리를 쓴다. 이계의 틈을 닫아라' },
  // ---------------------------------------------------------------- 심연 개편 (2026-11-28, docs/9cha_rules.md "심연 개편")
  // 혼돈의 명부도(사흉수의 마지막 땅)를 정복하면 그 밑으로 열리는 심연의 바닥: 예배당 → 지하 감옥 → 용암 대성당(L31~33), 그 끝의 피의 제단
  // 레이드(L34). 끝없는 지옥과 같은 어둠(abyss: 심연 고유 무기·깊이)에 그림의 불마다 빛 웅덩이(abyss.js). 땅 그림은 사용자가 권리자에게
  // 허락을 받았다는 전투 지도(tools/abyss_assets.py, 지도 탭 '심연'), 몬스터는 연의 지옥·심연 몬스터. 목표를 이루면 봉인된 보스 방이 열린다.
  // territory: 영역형 무리의 몫(방마다 무리터: 매니페스트 camps). v7: 스페셜 순서가 모든 v6 뒤.
  { id: 'ab_chapel', v7: true, abyss: { light: 0.34 }, deep: 0.75, territory: 0.3, bgm: 'BGM_Raid_Hell_StoryField', name: '심연의 예배당', lv: '심연', terrain: 'y_ab_chapel', map: 'simyeon', at: [0.14, 0.62],
    level: 31, open: 'sh_afterlife', monsters: ['y303216', 'y303218', 'y303230', 'y303231', 'y303217', 'y303238'],
    mini: { id: 'y303233', name: '울부짖는 성가대장', scale: 1.6 }, boss: { id: 'y303229', name: '오각별의 처녀', scale: 2.2 },
    intro: '사흉의 봉인 밑, 나무 예배당. 촛불 사이 오각별 의식진에서 무언가를 부르고 있다. 의식을 끊어라' },
  { id: 'ab_dungeon', v7: true, abyss: { light: 0.32 }, deep: 0.8, territory: 0.6, bgm: 'bgm_jail_1_32', name: '심연의 지하 감옥', lv: '심연', terrain: 'y_ab_dungeon', map: 'simyeon', at: [0.5, 0.42],
    level: 32, open: 'ab_chapel', monsters: ['y304101', 'y304104', 'y304107', 'y304100', 'y304103', 'y304106', 'y304170'],
    mini: { id: 'y304102', name: '간수장', scale: 1.5 }, boss: { id: 'y304105', name: '감옥의 핏빛 백작', scale: 2.1 },
    intro: '방과 복도가 얽힌 지하 감옥. 감옥, 서고, 강당의 간수장을 쓰러뜨려야 오각별 동굴의 결계가 풀린다' },
  { id: 'ab_cathedral', v7: true, abyss: { light: 0.3 }, deep: 0.8, territory: 0.55, bgm: 'BGM_Raid_Hell_2ndBoss', name: '용암 대성당', lv: '심연', terrain: 'y_ab_cathedral', map: 'simyeon', at: [0.82, 0.2],
    level: 33, open: 'ab_dungeon', monsters: ['y314021', 'y314020', 'y314003', 'y314018', 'y615019', 'y304028'],
    mini: { id: 'y615020', name: '대성당의 사도', scale: 1.9 }, boss: { id: 'y615021', name: '용암 대성당의 군주', scale: 2.6 },
    intro: '용암 바다 위 십자 대성당. 네 방의 붉은 룬을 부숴야 성소의 결계가 풀린다. 용암 가장자리를 조심하라' },
  // ---------------------------------------------------------------- 천축과 서라벌 (2026-12-05, docs/9cha_rules.md "천축과 서라벌")
  // 사용자 "던전도 더 추가하고 장비도 … 브리트라나 인도 신라 지역 등": 지옥의 철상지옥을 지나 서쪽 천축(인도: 나가와 데바, 브리트라의 땅)과 동쪽
  // 서라벌(신라)로 가는 사냥터 여섯. 연에는 인도·신라 땅이 없어 결이 맞는 연 지도(tools/yeon_grounds.json: 사휘도 푸른 샘골, 폭염도 유적, 백두산
  // 녹명봉·백운봉, 세시 마을 절, 하늘 아래 침묵의 성)를 쓰고, 몬스터는 그 지도의 연 유닛, 빌드의 연 유닛(폭염도 독사·저주받은 병사·조역자룡),
  // 사흉수 확장의 신라 몬스터(신라방패병·신라악사·토우거인·조사술사), 사용자 그림을 연 꼴로 가공한 아홉(tools/region_assets.py df_*).
  // 자리: 지옥 철상지옥(L21) 다음, 심연·이계·사흉 1단 사이를 잇는 길 — 전투력 7만에서 암흑왕(11.4만)으로 오르는 사다리(장비: region.js).
  // recPower: 사냥터 권장 전투력(다른 작업 huntcp의 HUNT_REC.deep에 그대로 넣을 값 — 그 작업이 이 칸을 읽거나 옮겨 적는다).
  // v8: 스페셜 순서가 모든 v7 뒤(저장된 자리는 하나도 안 움직임).
  { id: 'in_oasis', v8: true, deep: 0.62, recPower: 72000, bgm: 'BGM_Sahwido_BlueValley', name: '천축 모래 샘골', lv: '천축', terrain: 'y_in_oasis', map: 'cheonchuk', at: [0.17, 0.74],
    level: 24, open: 'cheolsang', monsters: ['y316501', 'y316502', 'y316503', 'y316521', 'df_spear'],
    mini: { id: 'df_spear', name: '붉은 두건 창병장', scale: 1.35 }, boss: { id: 'df_ogre', name: '모래 나찰왕', scale: 1.6 },
    intro: '서쪽 끝 모래 바람 속 샘골. 붉은 두건의 창병이 둥근 방패를 세우고, 모래 나찰왕이 푸른 도끼를 휘두른다' },
  { id: 'in_naga', v8: true, deep: 0.66, recPower: 77000, bgm: 'bgm_00000145_48', name: '나가의 사원', lv: '천축', terrain: 'y_in_naga', map: 'cheonchuk', at: [0.5, 0.74],
    level: 25, open: 'in_oasis', monsters: ['y311033', 'y311034', 'y311031', 'df_ogre', 'df_spear'],
    mini: { id: 'df_ogre', name: '나찰 문지기', scale: 1.3 }, boss: { id: 'y611012', name: '나가 여왕', scale: 1.8 },
    intro: '밀림에 잠긴 돌 사원. 뱀의 일족 나가가 브리트라의 물길을 지키고, 나찰 문지기가 돌문 앞을 막는다' },
  { id: 'in_deva', v8: true, deep: 0.7, recPower: 82000, bgm: 'nx_20_Gold_water', name: '수미산 하늘길', lv: '천축', terrain: 'y_in_deva', map: 'cheonchuk', at: [0.83, 0.74],
    level: 26, open: 'in_naga', monsters: ['df_garuda', 'df_seraph', 'df_spear', 'df_feather'],
    mini: { id: 'df_seraph', name: '여섯 날개 데바', scale: 1.3 }, boss: { id: 'df_feather', name: '뇌신 인드라의 장수', scale: 1.8 },
    intro: '눈 덮인 수미산 꼭대기로 오르는 하늘길. 금빛 가루다가 내리꽂히고, 인드라의 장수가 벼락을 땅에 박는다' },
  { id: 'sr_toham', v8: true, deep: 0.72, recPower: 87000, bgm: 'nx_34_Wind_of_land', name: '토함산 기슭', lv: '서라벌', terrain: 'y_sr_toham', map: 'seorabeol', at: [0.22, 0.7],
    level: 27, open: 'in_deva', monsters: ['sh_bangpae', 'sh_aksa', 'y315504', 'df_pig'],
    mini: { id: 'sh_aksa', name: '신라악사 우두머리', scale: 1.4 }, boss: { id: 'df_pig', name: '붉은 띠 멧돼지 대장', scale: 1.8 },
    intro: '서라벌 동쪽 토함산의 눈 덮인 기슭. 장승이 길을 막고, 붉은 띠의 멧돼지 장수들이 불 도끼를 들고 몰려온다' },
  { id: 'sr_hwangnyong', v8: true, deep: 0.77, recPower: 92000, bgm: 'nx_21_Pray_for_family', name: '황룡사 옛터', lv: '서라벌', terrain: 'y_sr_hwangnyong', map: 'seorabeol', at: [0.5, 0.45],
    level: 28, open: 'sr_toham', monsters: ['sh_bangpae', 'sh_aksa', 'y312041', 'df_pig', 'sh_tou'],
    mini: { id: 'sh_tou', name: '황룡사 토우거인', scale: 1.3 }, boss: { id: 'y612013', name: '황룡의 그림자', scale: 1.6 },
    intro: '불탄 구층탑의 옛터. 절 마당에 토우거인이 깨어나고, 탑을 지키던 황룡의 그림자가 내려앉는다' },
  { id: 'sr_wolseong', v8: true, deep: 0.82, recPower: 97000, bgm: 'nx_07_The_great_Wall', name: '월성 옛 궁궐', lv: '서라벌', terrain: 'y_sr_wolseong', map: 'seorabeol', at: [0.76, 0.24],
    level: 29, open: 'sr_hwangnyong', monsters: ['sh_bangpae', 'sh_saryeong', 'y304101', 'y304104', 'y304107', 'df_shaman'],
    mini: { id: 'sh_josa', name: '월성 조사술사', scale: 1.25 }, boss: { id: 'df_shaman', name: '월성의 해골 무당', scale: 2.0 },
    intro: '반달 모양 성의 지붕 아래 좁은 길. 저주받은 궁의 병사들이 깨어나고, 해골 무당이 푸른 불로 혼을 부른다' },
  // 백귀야행 (2026-12-09, 사용자 "상위 사냥터랑 레이드 두 추가 부탁함"): 연의 안 쓰던 지도 넷(기묘한 숲, 검은 해변, 기괴한 숲, 영혼 바다)에
  // 연의 요괴들. 피의 제단 위 — 권장 13.6만~15.4만(피의 제단 신화 ★1 13.7만에서 ★3~4까지). v10: 모든 옛 진품 뒤에 자리.
  { id: 'bg_strange', v10: true, deep: 0.86, recPower: 136000, bgm: 'BGM_YongGung_Swirl_56', name: '기묘한 숲', lv: '백귀야행', terrain: 'y_bg_strange', map: 'baekgwi', at: [0.2, 0.72],
    level: 35, open: 'ab_cathedral', monsters: ['y316001', 'y316002', 'y316003', 'y316004'],
    mini: { id: 'y316008', name: "진'카마이타치", scale: 1.3 }, boss: { id: 'y617001', name: '여덟 머리 오로치', scale: 1.6 },
    intro: '안개 낀 붉은 숲. 둔갑한 너구리와 바람 칼의 족제비가 길을 홀리고, 숲 깊은 곳에서 여덟 머리 오로치가 똬리를 푼다' },
  { id: 'bg_black', v10: true, deep: 0.88, recPower: 142000, bgm: 'bgm_00000120', name: '검은 해변', lv: '백귀야행', terrain: 'y_bg_black', map: 'baekgwi', at: [0.42, 0.4],
    level: 36, open: 'bg_strange', monsters: ['y316017', 'y316018', 'y316019', 'y316020'],
    mini: { id: 'y316022', name: "진'키라카사", scale: 1.3 }, boss: { id: 'y617005', name: '거미 여인 조로구모', scale: 1.6 },
    intro: '검은 모래와 검은 파도의 해변. 캇파와 소 머리 우귀가 물에서 기어 나오고, 바위 그늘에 조로구모가 거미줄을 친다' },
  { id: 'bg_bizarre', v10: true, deep: 0.9, recPower: 148000, bgm: 'BGM_Raid_YongGung_2ndField_48', name: '기괴한 숲', lv: '백귀야행', terrain: 'y_bg_bizarre', map: 'baekgwi', at: [0.64, 0.66],
    level: 37, open: 'bg_black', monsters: ['y316005', 'y316006', 'y316007', 'y316008', 'y310009'],
    mini: { id: 'y316024', name: "진'이츠마데", scale: 1.25 }, boss: { id: 'y617002', name: "진'오로치", scale: 1.7 },
    intro: '독버섯 포자가 날리는 뒤틀린 숲. 한 번 죽었다 깨어난 진짜 요괴들이 몰려오고, 진\'오로치가 독 숨을 뿜는다' },
  { id: 'bg_soulsea', v10: true, deep: 0.92, recPower: 154000, bgm: 'BGM_Narin_SaltWaves', name: '영혼 바다', lv: '백귀야행', terrain: 'y_bg_soulsea', map: 'baekgwi', at: [0.82, 0.28],
    level: 38, open: 'bg_bizarre', monsters: ['y316207', 'y316208', 'y316209'],
    mini: { id: 'y617101', name: '은홍날치', scale: 1.1 }, boss: { id: 'y617103', name: '바다영혼의 몸', scale: 1.6 },
    intro: '죽은 이들의 혼이 가라앉는 바다 밑. 초롱아귀의 불빛만 길을 비추고, 바다영혼의 몸이 촉수로 혼을 끌어당긴다' },
  // 천축 깊은 곳 (2026-12-09, 사용자 "xoxd의 몬스터 외형 활용도 참고해보셈 인도 지역 추가가 되면 좋을듯"): 백귀야행 위, 천축 탭으로 돌아와 그 끝.
  // 연 지도: 하르주드 고원 전초기지(모래폭풍 지도는 걷는 칸 203뿐이라 좁아 그 이웃), 사휘도 별빛 모래밭, 폭염도 화산. 몬스터는 사휘도의 연 유닛, 길림 태극던전의 폭염귀, 사용자 그림을 연 꼴로 가공한
  // 둘(tools/region_assets.py df_sadhu 해골 지팡이 고행승, df_asura 푸른 망토 아수라). 시바의 불길 성소를 깨면 10차 승급(PROMO_AT).
  { id: 'in_sandstorm', v10: true, deep: 0.93, recPower: 158000, bgm: 'BGM_Raid_FantasyIsland_1stField_1_48', name: '사막의 폭풍', lv: '천축', terrain: 'y_in_sandstorm', map: 'cheonchuk', at: [0.83, 0.26],
    level: 39, open: 'bg_soulsea', monsters: ['y316508', 'y316526', 'y316509', 'df_sadhu'],
    mini: { id: 'y617303', name: '모래폭풍 들개 우두머리', scale: 1.2 }, boss: { id: 'y617304', name: '모래 밑 선혈 지네', scale: 1.6 },
    intro: '천축 서쪽 끝, 모래폭풍이 그치지 않는 고원. 해골 지팡이를 든 고행승이 바람 속에서 주문을 외고, 선혈 지네가 모래 밑에서 솟는다' },
  { id: 'in_svarga', v10: true, deep: 0.94, recPower: 160000, bgm: 'BGM_Sahwido_StarLightSands', name: '스바르가 별빛 모래', lv: '천축', terrain: 'y_in_svarga', map: 'cheonchuk', at: [0.5, 0.26],
    level: 40, open: 'in_sandstorm', monsters: ['y316507', 'y316511', 'y316512', 'y316525', 'df_sadhu'],
    mini: { id: 'y617306', name: '은하 나방', scale: 1.2 }, boss: { id: 'df_asura', name: '아수라 검귀', scale: 1.7 },
    intro: '하늘나라 스바르가로 오르는 별빛 모래밭. 하늘에서 떨어진 별 조각이 굴러다니고, 푸른 망토의 아수라 검귀가 하늘 문을 막아선다' },
  { id: 'in_shiva', v10: true, deep: 0.95, recPower: 162000, bgm: 'BGM_Sahwido_SilentRift', name: '시바의 불길 성소', lv: '천축', terrain: 'y_in_shiva', map: 'cheonchuk', at: [0.17, 0.26],
    level: 41, open: 'in_svarga', monsters: ['y316510', 'y316527', 'y316528', 'df_asura', 'df_sadhu'],
    mini: { id: 'df_asura', name: '아수라 장군', scale: 1.35 }, boss: { id: 'y606002', name: '루드라의 화신', scale: 1.8 },
    intro: '파괴의 신 시바가 춤추던 용암의 성소. 아수라 장군이 불길 사이를 지키고, 루드라의 화신이 불바퀴를 굴린다' },
  // 풍문의 땅 (2026-12-14, 콜라보 사냥터): 숨은 무기·코디의 셈(game.js eggCount)이 차야 지도에 보인다 (collab: {key, need}). 연의 있는 사냥터 지도를
  // 빌려 씀(arena: 그 지도, terrain: 그 바닥). eggK: 이 땅에서는 그 셈이 두 배. v11: 모든 옛 진품 뒤에 자리 (items.js era).
  { id: 'cl_moon', v11: true, hidden: true, collab: { key: 'oni', need: 300 }, eggK: 2, deep: 0.82, recPower: 99000, bgm: 'nx_32_An_ancient_ghost', name: '반달성의 긴 밤', lv: '풍문',
    arena: 'sr_wolseong', terrain: 'y_sr_wolseong', map: 'seorabeol', at: [0.84, 0.32],
    level: 29, open: 'sr_wolseong', monsters: ['2017', '2028', '2039', '2041', '2044', '2045', '3061'],
    mini: { id: '10012', name: '피를 탐하는 파계승', scale: 1.3 }, boss: { id: '9020', name: '초승달 검귀', scale: 1.8, tint: 'sepia(1) saturate(3) hue-rotate(225deg) brightness(0.9) contrast(1.2)' },
    intro: '해가 뜨지 않는 반달 모양 성. 혈귀들이 등불을 노리고 몰려오고, 초승달 같은 칼을 든 검귀가 성벽 위를 걷는다' },
  { id: 'cl_fang', v11: true, hidden: true, collab: { key: 'wolf', need: 500 }, eggK: 2, bgm: 'bgm_00000112_48', name: '신목 아래 송곳니 골', lv: '풍문',
    arena: 'fallforest', terrain: 'y_fallforest', map: 'skybelow', at: [0.84, 0.3],
    level: 19, open: 'fallforest', big: 9000, monsters: ['y308101', 'y308212', 'y308213', 'y308215'],
    mini: { id: '12061', name: '뿔 달린 숲의 요왕', scale: 1.2 }, boss: { id: 'y608018', name: '은빛 털의 견귀 대장', scale: 1.6, tint: 'grayscale(1) brightness(1.45) contrast(1.15)' },
    intro: '몰락의 숲 깊은 곳, 늙은 신목이 선 골짜기. 불과 혼을 두른 늑대인간들이 송곳니를 드러내고, 은빛 털의 견귀 대장이 신목 아래를 지킨다' },
  { id: 'cl_curse', v11: true, hidden: true, collab: { key: 'curse', need: 100 }, eggK: 2, deep: 0.75, bgm: 'BGM_Raid_Hell_StoryField', name: '폐허에 고인 저주', lv: '풍문',
    arena: 'ct_ruins', terrain: 'y_ct_ruins', map: 'igye', at: [0.32, 0.46],
    level: 28, open: 'ct_ruins', monsters: ['3066', '3067', '3068', '3078', '3061'],
    mini: { id: '3075', name: '저주를 삼킨 거한', scale: 1.1 }, boss: { id: '12062', name: '폐허의 저주왕', scale: 1.5 },
    intro: '무너진 사거리에 오래 묵은 저주가 고였다. 원한 서린 망령들이 길을 메우고, 특급이라 불리는 저주들 뒤에 폐허의 저주왕이 잠들어 있다' },
];

// The clock of a hunting ground, as D2 Survivors' acts: the boss comes at 4:00 (shortened from D2 Survivors' 6:00 for tempo); a named
// leader (with followers) at 1:30 and 3:10; a pack of champions every minute.
export const BOSS_AT = 4 * 60;

// 레이드: 공격대 25명(방패·치유사·공격수·책사, 내 다른 직업들도 그 안에)이 거대한 보스 하나를 친다
// (war.js의 공대). 보스는 0:15에 나오며, 바닥에 붉게 예고한 칸을 내리친다(한 칸씩 걸어 피한다).
// 체력 70%, 40%에서 더 사나워지고, 7분에 광폭화, 8분 안에 못 잡으면 실패. 보상 등급은 역할별 기여로.
// open: 이 사냥터를 (아무 직업으로든) 정복하면 열린다. 보스 이름은 이 게임에서 붙인 것이다.
// patterns: 바닥 패턴(공통 cross·breath·rain·ring·meteor·plus와 보스 고유 패턴, game.js raidPattern).
// patterns1/patterns2: 2페이즈(70%)·3페이즈(40%)부터 더해지는 패턴. 3페이즈엔 고유 패턴 뒤에 공통 패턴이 이어지기도 한다.
export const RAIDS = [
  // A ladder, the low rungs open from the middle grounds: level sets the monsters, the boss's
  // life (5000 a level) and how hard its red tiles strike.
  { id: 'raid_boar', arena: 'oldaram', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'nx_24_Memory_of_battle', raid: true, title: '들판의 폭군',
    lines: {'enter': '꿀꿀! 내 들판을 짓밟는 놈들이 누구냐!', 'p1': '어디 한번 받아 봐라! 얘들아, 몰려나와라!', 'p2': '크르르, 엄니가 부러져도 물러서지 않는다!', 'summon': ['새끼들아, 저놈들 발을 물어라!', '들판의 형제들이여, 모여라!'], 'kill': ['하나 들이받았다! 다음은 누구냐!', '꿀꿀, 약하구나!'], 'killHealer': '풀 뜯는 놈부터 짓밟아 주마! 고쳐 주는 녀석은 끝이다!', 'low': '이 들판은 못 내준다!', 'enrage': '더는 못 참는다! 모조리 들이받아 주마!', 'death': '꾸에에엑! 들판을 지켜라!'}, name: '멧돼지왕 레이드', lv: '파티', terrain: 'field', level: 2, open: 'snake',
    monsters: ['12020', '12021', '12022', '12023', '12024'], boss: { id: 'y308009', was: '6008', name: '멧돼지왕', scale: 1.2 },
    patterns: ['charge', 'cross', 'meteor'], patterns1: ['stampede'], fx: '20', intro: '들판을 짓밟는 거대한 멧돼지. 일직선으로 들이받는다' },
  { id: 'raid_tiger', arena: 'baekdu2', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'nx_04_Winds_take2', raid: true, title: '산의 주인',
    lines: {'enter': '어흥! 이 산의 주인을 찾아온 겁 없는 것들이로구나.', 'p1': '산이 울린다. 내 새끼들아, 나와라!', 'p2': '발톱이 무디다고 얕보지 마라!', 'summon': ['곰이며 범이며, 모두 내려오너라!', '산의 짐승들아, 저들을 에워싸라!'], 'kill': ['산은 약한 자를 품지 않는다.', '한 놈 쓰러졌구나.'], 'killHealer': '상처를 핥아 주던 놈이 먼저 쓰러졌구나.', 'low': '제법이로구나, 인간들.', 'enrage': '산군의 노여움을 받아라!', 'death': '크허엉, 이 산을 내어 주마.'}, name: '산군 레이드', lv: '파티', terrain: 'cave', level: 3, open: 'deer',
    monsters: ['1022', '1023', '1027', '1036', '1037'], boss: { id: '1027', name: '산군', scale: 1.7 },
    patterns: ['pounce', 'claw', 'cross'], patterns1: ['ring'], fx: '20', intro: '산의 주인이라 불리는 호랑이. 사방을 할퀴며 달려든다' },
  { id: 'raid_goblin', arena: 'fallforest', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'bs_bango', raid: true, title: '방망이의 왕',
    lines: {'enter': '히히! 금 나와라 뚝딱, 손님 나와라 뚝딱!', 'p1': '얘들아, 방망이 들고 나와라! 놀이 시간이다!', 'p2': '내 방망이를 화나게 했겠다?!', 'summon': ['뚝딱! 도깨비 나와라!', '히히, 더 놀자! 얘들아!'], 'kill': ['히히, 하나 뚝딱!', '방망이 맛이 어떠냐!'], 'killHealer': '히히, 치료하는 놈부터 뚝딱!', 'low': '어, 어라? 이게 아닌데?', 'enrage': '뚝딱! 뚝딱! 다 부숴 버려라!', 'death': '내 방망이 돌려줘! 히잉!'}, name: '도깨비대장 레이드', lv: '파티', terrain: 'cave', level: 5, open: 'fox',
    pages: [801, 802, 804], boss: { id: 'y303208', was: '8017', name: '도깨비대장', scale: 1.6 },
    patterns: ['quake', 'rain', 'plus'], patterns1: ['sparks'], fx: '96', intro: '도깨비들을 거느린 대장. 방망이를 휘두르면 땅이 솟는다' },
  { id: 'raid_hydra', arena: 'spidercave', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'nx_33_Dear_ancestor', raid: true, title: '세 머리의 재앙',
    lines: {'enter': '「셋이서 한 번에 먹어 주마.」「아니, 내가 먼저다!」「조용히들 해라.」', 'p1': '머리 하나가 다쳤다고 멈출 줄 아느냐!', 'p2': '세 머리가 모두 깨어났다. 불길이 마르지 않으리라!', 'summon': ['뱀들아, 비늘 아래에서 기어 나와라!', '굴의 뱀들아, 먹이다!'], 'kill': ['한 입 거리도 안 되는군.', '「내 거다!」「아니, 내 거다!」'], 'killHealer': '「치유하는 놈부터 먹어라.」「맛있군.」', 'low': '「머리가 꺾였다!」「물러서지 마라!」', 'enrage': '다 태워 버려라!', 'death': '「분하다!」「분하다!」「분하구나!」'}, name: '삼두룡 레이드', lv: '파티', terrain: 'cave', level: 7, open: 'haunt',
    monsters: ['1016', '1018', '1019', '1020', '1021', '12016', '12017', '12013'],
    boss: { id: 'y606011', was: '10014', name: '삼두룡', scale: 1.0 }, patterns: ['heads', 'cross', 'breath'], patterns1: ['heads3'], fx: '140',
    intro: '세 머리의 용이 깃든 굴. 머리마다 한 줄씩 불을 뿜는다' },
  { id: 'raid_sorcerer', arena: 'abyss4', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'nx_18_Mireuksa', raid: true, title: '혼을 부리는 자',
    lines: {'enter': '흐흐, 혼을 바치러 제 발로 왔구나.', 'p1': '일어나라, 원혼들아. 저들을 데려가라.', 'p2': '저주는 비처럼 내리고, 너희는 젖으리라.', 'summon': ['떠도는 혼들아, 내 부름에 답하라.', '흐흐, 혼은 얼마든지 있다.'], 'kill': ['그 혼, 잘 쓰마.', '하나 더 거두었다.'], 'killHealer': '기원을 올리던 그 혼, 특히 맛있겠구나.', 'low': '내 술법이 흐트러지다니!', 'enrage': '모든 혼이 내 것이다!', 'death': '혼들이 나를 물어뜯는구나!'}, name: '흑술사 레이드', lv: '파티', terrain: 'house', level: 9, open: 'goblin',
    pages: [312, 1001], boss: { id: '10003', name: '흑술사', scale: 1.3 }, patterns: ['hunt', 'rain', 'ring'], patterns1: ['safe'], fx: '120',
    intro: '흉가 깊은 곳에서 혼을 부리는 술사. 하늘에서 저주가 비처럼 떨어진다' },
  { id: 'raid_sea', arena: 'reef', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'nx_17_Sea_battle', raid: true, title: '깊은 바다의 왕',
    lines: {'enter': '바다를 더럽히는 뭍것들아, 물속에서 숨이나 쉬어 보거라.', 'p1': '파도야, 일어라! 수병들은 앞으로!', 'p2': '소용돌이에 휘말려 가라앉아라!', 'summon': ['수병들아, 창을 들어라!', '깊은 곳의 것들아, 올라오너라!'], 'kill': ['물거품이 되었구나.', '바다는 넓고, 너희는 작다.'], 'killHealer': '상처를 씻어 주던 자도 물거품이 되었다.', 'low': '물살이 내 편이 아니구나!', 'enrage': '온 바다가 너희를 삼키리라!', 'death': '깊은 바다로 물러가마!'}, name: '해왕 레이드', lv: '파티', terrain: 'sea', level: 11, open: 'sea',
    pages: [701, 702, 703, 704, 705, 706, 707, 708], boss: { id: '3076', name: '해왕', scale: 1.2 },
    patterns: ['whirl', 'ring', 'breath'], patterns1: ['tide'], fx: '123', intro: '바닷속 깊은 곳의 큰 뱀. 물결이 소용돌이친다' },
  { id: 'raid_fire', arena: 'pokyeom', /* (레이드 기믹 2026-12-05: 제 땅) */ bgm: 'nx_27_4beast_born_from_the_lava', raid: true, title: '천 년의 불',
    lines: {'enter': '뜨거우냐? 화산이 천 년 품은 불이다.', 'p1': '불씨들아, 깨어나라!', 'p2': '용암이 끓어오른다. 녹아 버려라!', 'summon': ['불의 혼들아, 타올라라!', '화산이 너희를 부른다.'], 'kill': ['재가 되었구나.', '불은 가리지 않는다.'], 'killHealer': '치유의 빛도 불 앞에서는 꺼지는 법.', 'low': '불길이 사그라든다!', 'enrage': '모든 것을 재로!', 'death': '불씨는 남는다. 다시 타오르리라!'}, name: '화령 레이드', lv: '파티', terrain: 'lava', level: 12, open: 'volcano',
    pages: [1703, 1704, 1707], boss: { id: 'y511013', was: '5026', name: '화령', scale: 1.2 }, patterns: ['pillars', 'meteor', 'plus'], patterns1: ['lava'], fx: '92',
    intro: '화산의 불이 모여 된 혼. 유성과 불기둥이 땅을 가른다' },
  // 대격변 raids: the legends of today's client, for the strongest records.
  { id: 'raid_wukong', arena: 'gareung', /* (레이드 기믹 2026-12-05: 제 땅) */ v2: true, bgm: 'bs_sanshin', raid: true, title: '하늘과 같은 성인',
    lines: {'enter': '하하하! 하늘과 맞먹는 이 몸을 찾아오다니, 배짱 한번 좋구나!', 'p1': '털 한 가닥이면 내가 백이다! 나와라, 분신들아!', 'p2': '여의봉아, 커져라! 하늘까지 닿아라!', 'summon': ['원숭이들아, 산을 내려가라!', '팔계야, 오정아, 거들어라!'], 'kill': ['근두운 한 번이면 끝이지!', '하하, 머리띠도 없는 놈이 덤비긴!'], 'killHealer': '경 읊는 놈부터 혼내 주마! 스승님이 와도 소용없다!', 'low': '아이고, 오행산에 깔렸을 때보다 아프구나!', 'enrage': '칠십이 가지 변신을 모두 보여 주마!', 'death': '하하, 졌다 졌어! 근두운아, 가자!'},
    name: '제천대성 레이드', lv: '파티', terrain: 'field', level: 13, open: 'hwagwa',
    monsters: ['12026', '12027', '12029', '12033', '12039', '12040', '12041'], boss: { id: 'y617201', was: '12031', name: '제천대성', scale: 1.7 },
    patterns: ['staff', 'rain', 'cross'], patterns1: ['clones'], patterns2: ['cloud'], fx: '20', intro: '화과산의 원숭이 왕. 분신을 부르고 여의봉으로 땅을 친다' },
  { id: 'raid_musin', arena: 'ancient', /* (레이드 기믹 2026-12-05: 제 땅) */ v2: true, bgm: 'nx_10_4way_battle', raid: true, title: '칼끝의 신',
    lines: {'enter': '칼을 뽑아라. 말은 칼로 하는 것이다.', 'p1': '제자들이여, 칼을 들어라!', 'p2': '태염의 칼이 불을 머금는다.', 'summon': ['닌자들아, 그림자에서 나와라!', '낭인들이여, 이름을 걸고 베어라!'], 'kill': ['한 칼이면 족하다.', '칼끝이 무디구나.'], 'killHealer': '뒤에서 숨을 불어넣는 자부터 베었다.', 'low': '내 칼이 밀리다니!', 'enrage': '무신의 칼, 이제 멈추지 않는다!', 'death': '훌륭한 승부였다.'},
    name: '태염무신 레이드', lv: '파티', terrain: 'house', level: 14, open: 'musin',
    monsters: ['4001', '4002', '4021', '4022', '4031', '4032', '4005'], boss: { id: 'y600020', was: '4006', name: '태염무신', scale: 1.3 },
    patterns: ['xslash', 'cross', 'plus'], patterns1: ['iai'], patterns2: ['pillars'], fx: '92', intro: '무신의 탑 꼭대기의 검신. 십자로 베고 불기둥을 세운다' },
  { id: 'raid_brit', arena: 'jagwi', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v2: true, bgm: 'nx_31_Sealed_Hwanse', raid: true, title: '타계의 마왕',
    lines: {'enter': '봉인이 풀렸다. 이 세상의 물과 숨을 모두 가두어 주마.', 'p1': '거마족이여, 깨어나라! 산 자들을 끌고 가라!', 'p2': '나는 브리트라. 가뭄이요, 막힌 강이다!', 'summon': ['마령들아, 안개 속에서 나와라!', '타계의 문이 열린다!'], 'kill': ['숨이 막히느냐? 그것이 나다.', '하나의 혼이 내 것이 되었다.'], 'killHealer': '생명을 나누는 자여, 네 숨부터 거두었다.', 'low': '또 봉인될 성싶으냐!', 'enrage': '모든 물길을 끊어 주마! 타계로 떨어져라!', 'death': '크윽, 봉인이 다시 닫히는구나!'},
    name: '브리트라 레이드', lv: '파티', terrain: 'cave', level: 16, open: 'tagye',
    monsters: ['3066', '3067', '3068', '3069', '3078', '3079', '3062'], boss: { id: '10013', name: '브리트라', scale: 1.7 },
    patterns: ['seal', 'ring', 'meteor', 'breath'], patterns1: ['drought'], patterns2: ['sweep'], fx: '140', intro: '타계에 봉인되었던 마왕. 혼의 고리와 유성으로 모두를 짓누른다' },
  // 괴수 raids: the client's 괴수의상 (the dress room's beasts) as bosses, walking their four ways.
  { id: 'raid_varuna', arena: 'wreck', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v2: true, bgm: 'bs_shark', raid: true, title: '심해의 군주',
    lines: {'enter': '물결이 멈추었다. 바다의 율법을 어긴 자들이로구나.', 'p1': '바다의 아이들아, 저들을 감싸라!', 'p2': '조수가 뒤집힌다. 숨을 아껴 두어라.', 'summon': ['파도야, 저들을 삼켜라!', '심연의 것들이여, 올라오라!'], 'kill': ['물거품이 되어라.', '바다는 약한 것을 품지 않는다.'], 'killHealer': '물을 길어 나르던 자부터 가라앉혔다.', 'low': '썰물이 드는구나!', 'enrage': '모든 물길이 나를 따른다! 쓸려 가라!', 'death': '바다로 물러간다!'},
    name: '바루나 레이드', lv: '파티', terrain: 'sea', level: 15, open: 'deepsea',
    monsters: ['3019', '3020', '3022', '3023', '3025', '3016'], boss: { id: '3027', name: '바루나', scale: 1.2, beast: 'varuna' },
    patterns: ['tide', 'ring', 'breath', 'rain'], patterns1: ['whirl'], patterns2: ['eye'], fx: '123', intro: '바다를 다스리는 괴수. 물의 고리와 숨결로 파티를 몰아친다' },
  { id: 'raid_agni', arena: 'hwatang', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v2: true, bgm: 'bs_cheongui', raid: true, title: '불의 신',
    lines: {'enter': '하하하! 제물이 제 발로 걸어 들어왔구나!', 'p1': '불꽃의 자식들아, 춤을 춰라!', 'p2': '이제야 몸이 데워지는군!', 'summon': ['재 속에서 일어나라!', '불길아, 번져라!'], 'kill': ['잿더미가 되었구나!', '불길은 가리지 않는다!'], 'killHealer': '물 뿌리던 놈부터 태웠다!', 'low': '불씨는 꺼지지 않는다!', 'enrage': '세상을 모두 태워 주마!', 'death': '불은 다시 타오른다!'},
    name: '아그니 레이드', lv: '파티', terrain: 'lava', level: 17, open: 'tagye',
    pages: [1703, 1704, 1707], boss: { id: '10013', name: '아그니', scale: 1.2, beast: 'agni' },
    patterns: ['pillars', 'meteor', 'plus', 'cross'], patterns1: ['lava'], patterns2: ['flare'], fx: '92', intro: '불을 다스리는 괴수. 유성과 불기둥이 쉬지 않고 떨어진다' },
  { id: 'raid_airavata', arena: 'baekdu', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v2: true, bgm: 'bs_darkking', raid: true, title: '하늘을 받친 코끼리',
    lines: {'enter': '하늘을 떠받치는 발 아래, 너희는 먼지다.', 'p1': '구름의 짐승들아, 내려오라!', 'p2': '번개가 상아 끝에 맺힌다.', 'summon': ['하늘의 무리여, 모여라!', '구름을 가르고 내려오라!'], 'kill': ['짓밟혔구나.', '하늘은 무겁다.'], 'killHealer': '빛을 비추던 자를 먼저 밟았다.', 'low': '하늘이 기우는구나!', 'enrage': '천둥과 함께 모두 짓밟아 주마!', 'death': '하늘이 너희 손을 들었구나.'},
    name: '아이라바타 레이드', lv: '파티', terrain: 'field2', level: 18, open: 'kirin',
    monsters: ['2019', '2020', '2021', '2032', '2033', '2034'], boss: { id: '2037', name: '아이라바타', scale: 1.2, beast: 'airavata' },
    patterns: ['trample', 'cross', 'rain', 'ring', 'meteor'], patterns1: ['thunder'], patterns2: ['stomp'], fx: '140', intro: '인드라를 태운 하늘 코끼리. 대격변의 마지막 레이드' },
  // Under the 끝없는 지옥 and over everything: 연's own raid bosses and maps (tools/yeon_grounds.json
  // "raids": their sheets y<unit>, terrains y_<raid>, music). v3: their specials come last (items.js),
  // and their sets are placed after the crafted looks (avatar.js LATE_RAIDS). after: a raid to win first.
  // 지하국대적: the last of 연's 지옥 raid (Units_RaidBoss 92240, its scythed many-headed demon), on
  // 연's 시왕의 심판정 map (kow_map_Reid_TheJudgeOfHell04) to its 지옥 raid's first boss music.
  // Its spoils: 회한옥'심 (악마 심판의낫), now and then the scythe itself.
  { id: 'raid_hell', arena: 'cheolsang', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v3: true, bgm: 'BGM_Raid_Hell_1stBoss', raid: true, title: '지하국의 대적',
    lines: {'enter': '시왕의 심판도 나를 묶지 못했다. 산 것들이 제 발로 지하국에 내려오다니.', 'p1': '옥졸들아, 사슬을 풀어라! 철상의 망령들아, 일어나라!', 'p2': '머리 하나를 베었느냐? 지하국의 대적은 머리가 아홉이다.', 'summon': ['망령들아, 저들의 발목을 잡아라!', '철상지옥의 귀졸들아, 나와라!'], 'kill': ['네 죄의 무게만큼 떨어져라.', '하나 더, 지하국으로.'], 'killHealer': '살리는 손부터 거두었다. 이곳에 구원은 없다.', 'low': '낫 끝이 무뎌지는구나!', 'enrage': '아홉 머리가 모두 깨어났다! 지옥의 문을 활짝 열어라!', 'death': '심판은 끝나지 않았다!'},
    name: '지하국대적 레이드', lv: '공대', terrain: 'y_raid_hell', level: 27, open: 'abyss4',
    monsters: ['y314019', 'y314020', 'y314021', 'y314001', 'y314002', 'y615019'], boss: { id: 'y92240', name: '지하국대적', scale: 1 },
    patterns: ['seal', 'xslash', 'meteor', 'ring'], patterns1: ['drought', 'pillars'], patterns2: ['sweep', 'lava'], fx: '140',
    intro: '끝없는 지옥 아래, 시왕의 심판정을 차지한 아홉 머리의 대적. 쌍낫으로 베고 지옥불을 쏟는다. 회한옥\'심을 떨어뜨린다' },
  // 선계의 백두선인: 연's 선계 (the immortals' realm over 백두산; Units_FieldBoss 912014, the white sage in
  // his halo) as the last raid of all, on 연's 천상계 (kow_map_cheonsanggyeo) to its own music. Opens
  // once the 지하국대적 has fallen. Its spoils: 선계의 기운, the 용무기 제십's 천상 각성 (a look only).
  { id: 'raid_heaven', arena: 'in_deva', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v3: true, bgm: 'BGM_Raid_BaekDuSan_4thBoss', raid: true, title: '선계의 주인', after: 'raid_hell',
    lines: {'enter': '지옥 끝에서 여기까지 올라왔는가. 기특하구나.', 'p1': '선계의 수호자들이여, 구름을 걷어라.', 'p2': '하늘의 이치로 너희를 시험하겠다. 번개를 받아라.', 'summon': ['구름 위의 것들이여, 내려오라.', '선계의 문이 열린다.'], 'kill': ['하늘은 가벼운 자를 받지 않는다.', '구름 아래로 돌아가라.'], 'killHealer': '빛을 나누던 손이 먼저 내려앉았구나.', 'low': '이 늙은 몸으로는 버거운가!', 'enrage': '선계의 모든 빛이여, 저들을 태워라!', 'death': '선계의 기운을 그대들에게 넘기마.'},
    name: '선계 레이드', lv: '공대', terrain: 'y_raid_heaven', level: 28, open: 'abyss4',
    monsters: ['y315519', 'y315520', 'y315521', 'y315522', 'y315523', 'y912015'], boss: { id: 'y912014', name: '선계의 백두선인', scale: 1.5 },
    patterns: ['rain', 'ring', 'cross', 'plus', 'eye'], patterns1: ['thunder', 'cloud'], patterns2: ['stomp', 'meteor'], fx: '140',
    intro: '백두산 위 선계의 주인. 하늘의 이치로 번개와 구름을 부린다. 가장 강한 레이드. 선계의 기운을 떨어뜨린다' },
  // 이계의 문 (2026-12-05, 레이드 기믹; 사용자 "이계는 레이드가 따로 없어서 잘 활용하면 좋을 듯"): 이계의 도시 너머의 탑 둘 — 1층 강철 포격수,
  // 꼭대기 이계의 기계 군주 (사용자 제공, 상호 사용허락을 받은 그림 i2·i1: tools/raid_ext_assets.py rx_ig_*). 땅은 이계의 도시 둘, 몬스터는
  // 이계의 도시 것(우주복은 군주의 '이계 전투체'). 선계 다음, 사흉수탑 앞(권장 9.6만: 이계 방어구 끝과 사흉 2단 사이). 전리품: 이계의 핵(제 몫),
  // 이계 재료, 이계 장비(우주복 2088·우주레이저건이 이 레이드에서도), 제 세트(avatar.js V8_RAIDS).
  { id: 'raid_igye', arena: 'ct_front', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v9: true, bgm: 'nx_23_Burning_the_passion', raid: true, title: '틈 너머의 군주', after: 'raid_heaven',
    lines: { enter: '…틈을 넘어온 것들이로군. 이 탑은 내 공장이다. 너희도 부품이 되어라.', p1: '전투체들아, 출격하라! 침입자를 분해하라!',
      p2: '출력 최대. 이 세계의 법칙 따위, 내 팔로 찢어 주마!', summon: ['생산 라인 가동!', '전투체 투입!'], kill: ['분해 완료.', '부품 하나 확보.'],
      killHealer: '수리공부터 해체했다.', low: '출력 저하! 이럴 리가 없다!', enrage: '모든 안전장치 해제. 함께 녹아 버려라!', death: '계산 착오. 계산 착오.' },
    name: '이계의 문 레이드', lv: '공대', terrain: 'y_ct_ruins', level: 29, open: 'ct_downtown',
    monsters: ['ct_army', 'ct_suit', 'ct_shield', 'ct_space'], boss: { id: 'rx_ig_lord', name: '이계의 기계 군주', scale: 1 },
    floors: [
      { name: '1층 무너진 교차로', arena: 'ct_ruins', terrain: 'y_ct_ruins', monsters: ['ct_army', 'ct_rider', 'ct_space'], boss: { id: 'rx_ig_gunner', name: '강철 포격수', scale: 1 }, hp: 0.25,
        patterns: ['charge', 'cross', 'meteor'], lines: { enter: '조준 완료. 일제 포격 개시.', death: '포신이 녹는다!' } },
      { name: '2층 군주의 공장', arena: 'ct_downtown', terrain: 'y_ct_downtown', monsters: ['ct_army', 'ct_shield', 'ct_captain', 'ct_space'] },
    ],
    patterns: ['laserline', 'cross', 'meteor', 'ring'], patterns1: ['laserline', 'plus'], patterns2: ['laserline', 'lava'], fx: '140',
    intro: '이계의 도시 너머로 열린 틈의 탑. 강철 포격수를 넘어 꼭대기의 기계 군주를 잡는다. 이계의 핵을 떨어뜨린다' },
  // 신 용궁 탑 (2026-11-28): 연's 용궁 탑 (Maps_416501 kow_map_tower_yonggung01~04, its YEON_TOWER floors) for the empty
  // L19~26. A tower of four floors (game.js tower*): each of the first three has its gate guardian (연's 신 용궁 field
  // bosses, kind 'boss' while it stands, a share `hp` of the raid's life), its floor (terrain) and its sea's monsters;
  // the fourth its lord. The floor changes as a guardian falls. v4: after every v3 source (items.js era).
  // Its spoils: 기묘한 진주 (its own: the 해군 제독 망토, armory.js), 여의주 and 은나무 가지, and its set (avatar.js).
  { id: 'raid_yonggung', arena: 'haewol', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v3: true, v4: true, bgm: 'BGM_YeonTower_Field', raid: true, title: '용궁 탑의 불가살',
    lines: {'enter': '쇠를 먹고 불을 삼켜도 죽지 않는다. 탑 꼭대기까지 오른 것을 후회하게 해 주마.', 'p1': '산호야, 가시를 세워라! 이 탑은 내 몸이다!', 'p2': '불가살은 죽지 않는다. 너희 칼부터 먹어 주마!', 'summon': ['산호 지대의 것들아, 올라오라!', '조수가 차오른다. 바다의 아이들아!'], 'kill': ['쇠붙이째 삼켰다.', '탑 아래로 떨어져라.'], 'killHealer': '물을 길어 오던 손부터 삼켰다.', 'low': '이 몸이 녹슬다니!', 'enrage': '탑의 모든 바다가 너희를 삼키리라!', 'death': '불가살이가 죽는다고? 말도 안 된다!'},
    name: '신 용궁 탑 레이드', lv: '공대', terrain: 'y_raid_yonggung', level: 22, open: 'lobi',
    monsters: ['y316201', 'y316202', 'y316203'], boss: { id: 'y617104', name: '악마불가살', scale: 1.6 },
    floors: [
      { name: '1층 소금 너울', arena: 'lobi', terrain: 'y_raid_yonggung', monsters: ['y316201', 'y316202', 'y316203'], boss: { id: 'y617101', name: '은홍날치', scale: 1.1 }, hp: 0.13,
        patterns: ['charge', 'tide', 'cross'], lines: {'enter': '탑에 오르려거든 내 지느러미를 넘어라!', 'death': '지느러미가 꺾였다!'} },
      { name: '2층 거품 바다', arena: 'geohae', terrain: 'y_raid_yonggung_2', monsters: ['y316204', 'y316205', 'y316206'], boss: { id: 'y617102', name: '파랑 갯민숭달팽이', scale: 1.1 }, hp: 0.13,
        patterns: ['rain', 'hunt', 'meteor'], lines: {'enter': '거품에 닿으면 녹아 버릴걸?', 'death': '거품이 꺼진다!'} },
      { name: '3층 영혼 바다', arena: 'wreck', terrain: 'y_raid_yonggung_3', monsters: ['y316207', 'y316208', 'y316209'], boss: { id: 'y617103', name: '바다영혼의 몸', scale: 1.1 }, hp: 0.13,
        patterns: ['seal', 'whirl', 'ring'], lines: {'enter': '바다에 잠든 혼들이 너희를 부른다.', 'death': '혼이 바다로 흩어진다!'} },
      { name: '4층 산호 지대', arena: 'haewol', terrain: 'y_raid_yonggung_4', monsters: ['y316210', 'y316211', 'y316212'] },
    ],
    patterns: ['spines', 'cross', 'meteor', 'ring'], patterns1: ['devour'], patterns2: ['spines', 'lava'], fx: '123',
    intro: '해루 앞바다에 솟은 용궁 탑. 층마다 문지기를 쓰러뜨리고 올라가 꼭대기의 악마불가살을 잡는다. 기묘한 진주를 떨어뜨린다' },
  // 사흉수 확장 (2026-11-28): 사흉수 넷의 탑(신 용궁 탑과 같은 층 방식: 문지기 도올·궁기·도철, 꼭대기 혼돈), 그 위의
  // 각성한 아수라와 암흑왕. 보스·몬스터는 공식 사흉수 소개의 원작 그림(sh_*), 땅은 연의 일본2 지도(폐허의·죽은 고택), 음악은 APK의 것.
  // 전리품: 사흉의 혈정·암흑의 결정(items.js MATS) → 사흉수 무기·방어구(items.js SAHYUNG), 세트는 avatar.js V5_RAIDS.
  { id: 'raid_sahyung', arena: 'sh_afterlife', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v5: true, bossHpK: 0.85, bgm: 'nx_27_4beast_born_from_the_lava', raid: true, title: '깨어난 사흉수', after: 'raid_heaven',
    lines: {'enter': '천 년의 봉인이 풀렸다. 사흉의 넷째, 혼돈이 너희를 맞으마.', 'p1': '형체 없는 불길이여, 모든 것을 뒤틀어라!', 'p2': '도올의 엄니도, 궁기의 날개도, 도철의 아가리도 내 안에 있다!', 'summon': ['명부의 망자들아, 일어나라!', '사흉의 권속이여, 모여라!'], 'kill': ['뒤틀려 사라져라.', '혼돈은 끝이 없다.'], 'killHealer': '살리는 손부터 불길에 던졌다.', 'low': '봉인이 다시 조여 오는구나!', 'enrage': '세상이 처음으로 돌아간다! 모두 혼돈이 되어라!', 'death': '사흉은 죽지 않는다. 잠들 뿐이다!'},
    name: '사흉수 레이드', lv: '공대', terrain: 'y_sh_rift', level: 30, open: 'sh_afterlife',
    monsters: ['sh_danseok', 'sh_tou', 'sh_saryeong'], boss: { id: 'sh_hondon', name: '사흉수 혼돈', scale: 1.8 },
    floors: [
      { name: '1층 도올의 틈', arena: 'sh_rift', terrain: 'y_sh_rift', monsters: ['sh_danseok', 'sh_tou'], boss: { id: 'sh_doul', name: '사흉수 도올', scale: 1.8 }, hp: 0.11,
        patterns: ['goretusk', 'stampede', 'cross'], lines: {'enter': '크르릉! 엄니로 너희 길을 갈라 주마!', 'death': '엄니가 부러졌다!'} },
      { name: '2층 붉은 해변', arena: 'sh_beach', terrain: 'y_sh_beach', monsters: ['sh_bangpae', 'sh_aksa'], boss: { id: 'sh_gungi', name: '사흉수 궁기', scale: 1.6 }, hp: 0.11,
        patterns: ['wingstorm', 'pounce', 'rain'], lines: {'enter': '바람이 내 날개다. 날아 보아라!', 'death': '날개가 꺾였다!'} },
      { name: '3층 탐식의 묘지', arena: 'sh_grave', terrain: 'y_sh_grave', monsters: ['sh_hyeolmok', 'sh_saryeong'], boss: { id: 'sh_docheol', name: '사흉수 도철', scale: 1.6 }, hp: 0.11,
        patterns: ['gluttony', 'hunt', 'ring'], lines: {'enter': '배가 고프다. 너희 모두 삼켜 주마!', 'death': '아직 배가 고프단 말이다!'} },
      { name: '4층 명부도', arena: 'sh_afterlife', terrain: 'y_sh_afterlife', monsters: ['sh_josa', 'sh_danseok', 'sh_saryeong'] },
    ],
    patterns: ['chaosrift', 'cross', 'meteor', 'ring'], patterns1: ['seal'], patterns2: ['chaosrift', 'lava'], fx: '140',
    intro: '지옥 아래 봉인이 풀린 사흉수의 탑. 도올, 궁기, 도철을 차례로 쓰러뜨리고 꼭대기의 혼돈을 잡는다. 사흉의 혈정을 떨어뜨린다' },
  { id: 'raid_asura', arena: 'in_naga', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v5: true, bossHpK: 0.85, bgm: 'nx_31_Sealed_Hwanse', raid: true, title: '여섯 팔의 수라', after: 'raid_sahyung',
    lines: {'enter': '사흉을 꺾었다고? 깨어난 아수라의 여섯 팔이 너희를 기다렸다.', 'p1': '첫째 팔은 베고, 둘째 팔은 찌른다!', 'p2': '여섯 팔이 모두 움직인다. 피할 곳은 없다!', 'summon': ['수라의 권속이여!', '폐허의 망령들아, 일어나라!'], 'kill': ['한 팔에 하나.', '수라도에 떨어져라.'], 'killHealer': '빛을 나누는 손을 먼저 꺾었다.', 'low': '여섯 팔이 무거워지는구나!', 'enrage': '수라의 분노를 받아라! 여섯 팔의 난무다!', 'death': '수라의 각성이 꺼진다!'},
    name: '각성한 아수라 레이드', lv: '공대', terrain: 'y_raid_asura', level: 31, open: 'sh_afterlife',
    monsters: ['sh_bangpae', 'sh_aksa', 'sh_josa', 'sh_saryeong'], boss: { id: 'sh_asura', name: '각성한 아수라', scale: 1.5 },
    patterns: ['sixarms', 'cross', 'ring', 'plus'], patterns1: ['thunder', 'sixarms'], patterns2: ['stomp', 'meteor'], fx: '140',
    intro: '폐허의 고택에서 깨어난 여섯 팔의 아수라. 사방으로 뻗는 팔의 난무를 피하라. 암흑의 결정을 떨어뜨린다' },
  { id: 'raid_amheuk', arena: 'ab_cathedral', /* (레이드 기믹 2026-12-05: 제 땅 — 연의 사냥터 지도) */ v5: true, bossHpK: 0.78, /* (2026-11-30 권장 전투력: 0.85 → 0.78 — 권장 장비로 0/4) */ bgm: 'bs_darkking', raid: true, title: '어둠의 왕', after: 'raid_asura',
    lines: {'enter': '사흉도 아수라도 내 그림자였을 뿐. 암흑왕이 직접 상대해 주마.', 'p1': '해를 가려라. 어둠이 내 군대다!', 'p2': '빛 한 조각만 남겨 주지. 그곳까지 걸어가 보아라.', 'summon': ['어둠 속의 것들아, 나와라!', '죽은 고택의 망자들아!'], 'kill': ['어둠에 삼켜졌다.', '빛은 없다.'], 'killHealer': '빛을 비추던 자부터 꺼 버렸다.', 'low': '어둠이 걷힌단 말이냐!', 'enrage': '일식이다! 세상의 빛을 모두 거두어라!', 'death': '어둠은 다시 온다!'},
    name: '암흑왕 레이드', lv: '공대', terrain: 'y_raid_amheuk', level: 32, open: 'sh_afterlife',
    monsters: ['sh_josa', 'sh_hyeolmok', 'sh_tou', 'sh_danseok'], boss: { id: 'sh_amheuk', name: '암흑왕', scale: 1.9 },
    patterns: ['eclipse', 'cross', 'meteor', 'ring'], patterns1: ['chaosrift', 'hunt'], patterns2: ['stomp', 'lava'], fx: '140',
    intro: '죽은 고택 깊은 곳, 모든 빛을 삼키는 암흑왕. 일식의 어둠 속 한 조각 빛으로 피하라. 가장 강한 레이드' },
  // 심연 개편 (2026-11-28, abyss.js): 피의 제단 — 핏빛 허공 위 떠 있는 십자 제단(걷는 칸: 허공 = 벽, arena 'ab_altar'), 어둠과 촛불의 빛(abyssLight).
  // 2·3페이즈의 '심연의 봉인'(곁 섬 넷의 봉인석), 고유 패턴 '심연의 손아귀'(가장자리 칸). 원정대장의 말은 레이드 카드에 글로만(portrait, 그림 없음: 바깥 그림을 그대로 붙이지 않음).
  { id: 'raid_abyss', v7: true, bgm: 'BGM_Raid_Hell_3rdBoss', raid: true, title: '피의 제단', after: 'raid_amheuk', arena: 'ab_altar', abyssLight: 0.6, bossHpK: 0.8,
    portrait: { name: '심연 원정대장', line: '제단 가장자리는 허공이다. 손아귀가 붉게 물들면 안쪽으로! 봉인이 서면 곁 섬으로 흩어져 봉인석부터 깨라.' },
    lines: {'enter': '끝까지 내려왔구나. 피의 제단에 온 것을 환영한다.', 'p1': '심연이 나를 감싼다. 봉인석을 찾아보아라!', 'p2': '가장자리로, 더 가장자리로! 허공이 너희를 부른다.', 'summon': ['제단의 망령들아!', '심연의 장수들이여, 일어나라!'], 'kill': ['허공으로 떨어져라.', '제단에 피 한 방울 더.'], 'killHealer': '살리는 손부터 허공에 던졌다.', 'low': '제단이 식어 간다!', 'enrage': '제단을 통째로 삼켜 주마!', 'death': '심연은 바닥이 없다!'},
    name: '피의 제단 레이드', lv: '공대', terrain: 'y_ab_altar', level: 34, open: 'ab_cathedral',
    monsters: ['y304028', 'y304027', 'y304029', 'y304136', 'y304033', 'y304034'], boss: { id: 'y615013', name: '피의 제단의 주인', scale: 2.4 },
    patterns: ['abyssedge', 'cross', 'meteor', 'ring'], patterns1: ['bonecage', 'abyssedge'], patterns2: ['pillars', 'lava'], fx: '140',
    intro: '심연의 맨 밑, 핏빛 허공에 뜬 십자 제단. 가장자리를 노리는 손아귀를 피하고, 봉인이 서면 곁 섬의 봉인석을 부숴라. 가장 깊은 레이드' },
  // 백귀야행의 두 레이드 (2026-12-09): 피의 제단 위. 연의 신 일본 레이드 보스(오타케마루, 초우황)를 그 지도에서.
  { id: 'raid_otake', v10: true, bgm: 'BGM_Raid_NewJapan_2ndBoss', raid: true, title: '세 명검의 주인', after: 'raid_abyss', arena: 'raid_otake', bossHpK: 0.8,
    portrait: { name: '백귀야행 원정대장', line: '오타케마루는 칼 셋을 부린다. 붉은 줄이 그어지면 줄 밖으로, 분신이 서면 진짜를 찾아 쳐라.' },
    lines: {'enter': '내 칼 셋 앞에 선 자가 또 왔구나.', 'p1': '무영도, 멸화검, 섬뢰창. 모두 깨어나라!', 'p2': '하늘의 뇌공신이여, 벼락을 내려라!', 'summon': ['명검들아, 날아라!', '칼이 주인을 찾는다!'], 'kill': ['한 칼이면 족하다.', '칼끝이 무디구나, 너희 목은.'], 'killHealer': '살리는 손부터 베었다.', 'low': '칼이 무겁구나!', 'enrage': '세 칼이 하나 된다! 모두 베어 주마!', 'death': '내 칼이 주인을 잃는구나!'},
    name: '오타케마루 레이드', lv: '공대', terrain: 'y_raid_otake', level: 37, open: 'bg_black',
    monsters: ['y550225', 'y550226', 'y550227', 'y550228', 'y316005', 'y316008'], boss: { id: 'y550224', name: '오타케마루', scale: 1.8 },
    patterns: ['iai', 'xslash', 'thunder', 'cross'], patterns1: ['clones', 'iai'], patterns2: ['blades', 'thunder'],
    intro: '백귀야행의 우두머리가 머무는 산꼭대기. 날아다니는 명검 셋과 뇌공신을 거느린 오타케마루. 발도 일섬의 줄을 피하고 분신 속 진짜를 쳐라' },
  // 풍문의 레이드 (2026-12-14, 콜라보): 기묘한 숲에 친 봉인진을 깬 구미호. 꼬리 셈(game.js eggCount 'tails')이 셋이거나 오타케마루를 꺾으면 목록에 보이고,
  // 기묘한 숲 정복과 오타케마루 승리로 열린다 (collab). 세트는 따로 없이 오타케마루의 것을 나눠 줌 (avatar.js RAID_GEAR 별칭).
  { id: 'raid_gumiho', v10: true, v11: true, bgm: 'nx_21_Pray_for_family', raid: true, title: '아홉 꼬리의 요호', after: 'raid_otake', arena: 'bg_strange', bossHpK: 0.8,
    collab: { key: 'tails', need: 3 },
    portrait: { name: '봉인진 수호대장', line: '꼬리가 셋, 여섯, 아홉으로 늘 때마다 술수가 바뀐다. 인을 맺는 순서를 외우고, 여우 구슬은 흩어져 받고, 봉인 기둥은 나눠 막아라.' },
    lines: { enter: '천 년을 묶어 둔 봉인이 이제야 풀렸구나. 사람 냄새가 반갑다.', p1: '꼬리 여섯이 돋았다. 어느 것이 나인지 가려 보아라!', p2: '아홉 꼬리가 모두 섰다. 봉인진째로 삼켜 주마!',
      summon: ['여우불아, 피어올라라!', '굴 속 새끼들아, 사람 간을 물어 오너라!'], kill: ['간이 달구나.', '하나 홀렸다.'], killHealer: '살리는 손부터 홀렸다.', low: '꼬리가 꺾인다!',
      enrage: '천 년 묵은 요기를 다 풀어 주마!', death: '봉인이, 다시 나를 묶는구나!' },
    name: '구미호 레이드', lv: '공대', terrain: 'y_bg_strange', level: 37, open: 'bg_strange',
    monsters: ['1036', '1037', '1038', '1039'], boss: { id: 'y400270', name: '봉인을 깬 구미호', scale: 1.8 },
    patterns: ['clones', 'hunt', 'tails'], patterns1: ['clones', 'tails'], patterns2: ['tails', 'hunt'],
    intro: '기묘한 숲 한가운데 천 년 묵은 봉인진. 그 봉인을 깨고 나온 구미호가 꼬리를 셋, 여섯, 아홉으로 늘리며 여우불과 분신을 부린다' },
  { id: 'raid_choou', v10: true, bgm: 'BGM_Raid_NewJapan_4thBoss', raid: true, title: '꽃의 여황', after: 'raid_otake', arena: 'raid_choou', bossHpK: 0.8,
    portrait: { name: '백귀야행 원정대장', line: '초우황의 정원은 발밑부터 가시다. 뿌리가 솟는 자리를 보고, 꽃봉오리는 터지기 전에 꺾어라.' },
    lines: {'enter': '내 정원에 발을 들였구나. 거름이 되어라.', 'p1': '피어라, 나의 꽃들아!', 'p2': '가시가 자라고 독이 퍼진다!', 'summon': ['새론, 유우카, 손님을 맞아라!', '봉오리야, 터져라!'], 'kill': ['예쁜 거름이 되었구나.', '꽃이 피를 마신다.'], 'killHealer': '살리는 꽃부터 꺾었다.', 'low': '꽃잎이 지는구나!', 'enrage': '정원 전체가 피어난다!', 'death': '봄은 다시 온다!'},
    name: '초우황 레이드', lv: '공대', terrain: 'y_raid_choou', level: 39, open: 'bg_soulsea',
    monsters: ['y550204', 'y550208', 'y550206', 'y550205', 'y316024'], boss: { id: 'y550211', name: '초우황', scale: 2.0 },
    patterns: ['roots', 'spines', 'venom', 'ring'], patterns1: ['seeds', 'roots'], patterns2: ['drought', 'spines'],
    intro: '백귀야행 맨 끝, 꽃잎이 흩날리는 여황의 정원. 새론과 유우카가 손님을 맞고, 초우황이 가시와 독꽃을 피운다' },
  // 천축 깊은 곳의 레이드 (2026-12-09): 시바의 목에 감긴 뱀왕 바수키(사용자 그림 misc/x1 흑금빛 용: tools/raid_ext_assets.py rx_vasuki),
  // 사휘도 집회장 보스 단에서. 기믹은 바다를 저을 때 뿜은 할라할라 독(raidmech.js 'venom': 초록 독빛 rx_vs_*).
  { id: 'raid_vasuki', v10: true, bgm: 'BGM_Raid_China_3rdBoss_56', raid: true, title: '시바의 뱀왕', after: 'raid_choou', arena: 'raid_vasuki', bossHpK: 0.8,
    portrait: { name: '천축 원정대장', line: '바수키는 할라할라 독을 뿜는다. 초록 웅덩이를 밟지 말고, 똬리가 조여 오면 바깥으로, 독의 탑은 나눠 막아라.' },
    lines: { enter: '시바의 목을 감던 내가 깨어났다. 바다를 휘젓던 그날처럼.', p1: '할라할라여, 흘러넘쳐라!', p2: '독이 끓는다. 시바도 삼키다 목이 푸르렀지.', summon: ['고행승들아, 주문을 외어라!', '아수라여, 칼을 뽑아라!'], kill: ['독에 녹아라.', '한 모금이면 족하다.'], killHealer: '살리는 손부터 물었다.', low: '아직 독은 마르지 않았다!' },
    name: '바수키 레이드', lv: '공대', terrain: 'y_raid_vasuki', level: 42, open: 'in_shiva',
    monsters: ['y316524', 'y316526', 'y316528', 'df_sadhu', 'df_asura'], boss: { id: 'rx_vasuki', name: '바수키', scale: 1.15 },
    patterns: ['venom', 'coil', 'breath', 'ring'], patterns1: ['tentacles', 'venom'], patterns2: ['drought', 'breath'],
    intro: '천축 깊은 곳 맨 끝, 모래에 묻힌 집회장. 시바의 목을 감던 뱀왕 바수키가 깨어나 할라할라 독을 뿜는다. 가장 깊은 레이드' },
  // 새 레이드 다섯 (2026-12-19, 사용자 "레이드의 수도 더 늘려주거나 해"): 끝판에 같은 레이드만 돌지 않게 끝자리에 셋(L35 수화 늑대왕의 탑,
  // L38 청린 용장, L40 스바르가 수호천장), 중반의 빈 칸에 둘(L20 진여왕지주, L24 용마). 보스는 레이드에 쓰지 않던 연 유닛(수화늑대인간 넷,
  // 12061 청린 용인, rx_angel 수호천, 가릉도 진여왕지주, 용마), 땅은 레이드에 쓰지 않던 연 사냥터 지도. v12: 진품 자리가 모든 것 뒤 (items.js era).
  // (새 레이드 점검 2026-12-19: 권장 넘는 장비로 진여왕지주 2:41, 용마 2:51 — 신 용궁 탑 4:15, 지하국대적 3:46보다 한참 빨라 보스 체력 ×1.3, ×1.15)
  { id: 'raid_jiju', v12: true, bossHpK: 1.3, bgm: 'nx_29_Contaminated_meadow', raid: true, title: '천 개의 실', arena: 'gogyun',
    portrait: { name: '고균도 원정대장', line: '여왕지주는 실로 묶고 끌어당긴다. 실에 묶이면 짝과 멀리 떨어지고, 새끼 거미가 여왕을 감싸면 그것부터 쳐라.' },
    lines: { enter: '실 한 가닥 한 가닥이 내 눈이다. 내 숲에 들어온 걸 다 보았다.', p1: '새끼들아, 알을 깨고 나와라!', p2: '고치에 싸서 천천히 녹여 먹어 주마!',
      summon: ['새끼들아, 먹이다!', '알집이 터진다!'], kill: ['실에 감겼구나.', '하나 더 고치 속으로.'], killHealer: '실을 끊던 손부터 묶었다.', low: '실이 끊어진다!',
      enrage: '숲 전체가 내 거미줄이다!', death: '내 실이, 내 숲이!' },
    name: '진여왕지주 레이드', lv: '파티', terrain: 'y_gogyun', level: 20, open: 'sandolim',
    monsters: ['y311003', 'y311004', 'y311005', 'y311006', 'y316509'], boss: { id: 'y611007', name: '진여왕지주', scale: 1.5 },
    patterns: ['web', 'venom', 'cross', 'ring'], patterns1: ['pounce', 'web'], patterns2: ['molt', 'rain'],
    intro: '고균도 열대림 깊은 곳, 나무마다 하얀 실이 감긴 둥지. 진여왕지주가 실로 공대를 묶고 끌어당기며 새끼 거미를 풀어놓는다' },
  { id: 'raid_yongma', v12: true, bossHpK: 1.15, bgm: 'nx_34_Wind_of_land', raid: true, title: '주인 잃은 용마', arena: 'aram',
    portrait: { name: '황무지 원정대장', line: '용마는 줄지어 내달린다. 숫자 순서를 보고 줄 사이로, 발자국 순서는 외워 두었다가 그대로 피하라.' },
    lines: { enter: '아기장수가 날개를 잃던 날부터 나는 여기서 울었다. 누구도 이 황무지를 지나가지 못한다.', p1: '바람아, 내 갈기에 깃들어라!', p2: '용소의 물이 끓는다. 하늘로 올라가 주마!',
      summon: ['황무지의 것들아, 달려라!', '멈추지 않는 자들아, 길을 막아라!'], kill: ['발굽 아래 먼지가 되었다.', '내 주인보다 약하구나.'], killHealer: '상처를 싸매던 손부터 밟았다.', low: '날개가, 아직 날개가 남았다!',
      enrage: '주인 없는 하늘이라도 내가 가겠다!', death: '이제야 주인 곁으로 가는구나.' },
    name: '용마 레이드', lv: '공대', terrain: 'y_aram', level: 24, open: 'aram',
    monsters: ['y315519', 'y315520', 'y315521', 'y315005', 'y315006'], boss: { id: 'y304624', name: '용마', scale: 1.5 },
    patterns: ['charge', 'stampede', 'cross'], patterns1: ['zigzag', 'thunder'], patterns2: ['kick', 'stomp'],
    intro: '붉은 흙의 황무지 끝 마른 용소. 아기장수를 잃고 울던 용마가 미쳐 날뛴다. 줄지어 내달리고 뒷발로 공대를 걷어찬다' },
  { id: 'raid_suhwa', v12: true, bgm: 'nx_28_Barren_plateau', raid: true, title: '만월의 사냥', after: 'raid_abyss', arena: 'baekdu3', bossHpK: 0.8,
    portrait: { name: '설원 원정대장', line: '층마다 늑대인간 하나씩, 꼭대기에 늑대왕. 늑대 무리가 왕을 감싸면 무리부터, 보름달이 차오르면 껍질을 깨라.' },
    lines: { enter: '셋을 넘어 여기까지 올라왔느냐. 달이 차오른다. 오늘 밤 사냥감은 너희다.', p1: '형제들아, 냄새를 따라라!', p2: '보름달이다! 이 몸의 진짜 모습을 보아라!',
      summon: ['무리여, 에워싸라!', '달 아래 모여라, 형제들아!'], kill: ['목덜미를 물었다.', '사냥은 끝나지 않는다.'], killHealer: '피 냄새를 지우던 자부터 물었다.', low: '달이 기운다!',
      enrage: '만월이다! 모두 찢어 주마!', death: '달이 지는구나, 형제들아.' },
    name: '수화 늑대왕 레이드', lv: '공대', terrain: 'y_baekdu3', level: 35, open: 'bg_strange',
    monsters: ['y315011', 'y315012', 'y312018', 'y312020'], boss: { id: 'y308102', name: '수화 늑대왕', scale: 2.1 },
    floors: [
      { name: '1층 고원의 붉은 밤', arena: 'zud', terrain: 'y_zud', monsters: ['y315011', 'y315012', 'y315010'], boss: { id: 'y308217', name: '환귀', scale: 1.6 }, hp: 0.11,
        patterns: ['charge', 'claw', 'cross'], lines: { enter: '크르르, 피 냄새가 난다!', death: '형님, 뒤를 부탁하오!' } },
      { name: '2층 한빙의 굴', arena: 'hanbing', terrain: 'y_hanbing', monsters: ['y314004', 'y314005', 'y315012'], boss: { id: 'y308216', name: '환혼', scale: 1.6 }, hp: 0.11,
        patterns: ['icicles', 'whirl', 'ring'], lines: { enter: '얼음 속에 혼을 묻어 주마.', death: '혼이 얼어붙는다!' } },
      { name: '3층 화탕의 둥지', arena: 'hwatang', terrain: 'y_hwatang', monsters: ['y314001', 'y314002', 'y315011'], boss: { id: 'y308215', name: '환염', scale: 1.6 }, hp: 0.11,
        patterns: ['flamewheel', 'pillars', 'plus'], lines: { enter: '갈기가 탄다. 너희도 함께 타라!', death: '불이 꺼진다!' } },
      { name: '4층 망천후 달맞이 봉', arena: 'baekdu3', terrain: 'y_baekdu3', monsters: ['y315011', 'y315012', 'y312018', 'y312020'] },
    ],
    patterns: ['crescent', 'frenzy', 'cross', 'ring'], patterns1: ['pounce', 'crescent'], patterns2: ['frenzy', 'meteor'],
    intro: '수화늑대인간 셋이 지키는 늑대의 탑. 고원, 한빙, 화탕의 층을 지나 망천후 꼭대기에서 보름달 아래의 늑대왕을 잡는다' },
  { id: 'raid_cheongrin', v12: true, bgm: 'BGM_Raid_YongGung_2ndField_48', raid: true, title: '가라앉은 용궁의 장수', after: 'raid_otake', arena: 'bg_soulsea', bossHpK: 0.8,
    portrait: { name: '백귀야행 원정대장', line: '영혼 바다는 어둡다. 초롱아귀 불빛을 든 이 곁에 서고, 물의 감옥이 서면 금빛 칸 하나로. 용장의 자세를 읽어 안과 밖을 가려라.' },
    lines: { enter: '용궁이 가라앉은 지 천 년. 문을 지키라는 명은 아직 거두어지지 않았다.', p1: '바다의 혼들아, 창을 들어라!', p2: '청린 갑주가 깨어난다. 심해의 무게를 받아라!',
      summon: ['가라앉은 수병들아, 일어나라!', '혼들아, 저들을 끌어내려라!'], kill: ['바다 밑에 잠들어라.', '혼 하나가 용궁으로 간다.'], killHealer: '물을 길어 오던 자부터 가라앉혔다.', low: '비늘이 벗겨진다!',
      enrage: '용궁의 물이 모두 너희를 누른다!', death: '용왕이시여, 문을 지키지 못했나이다.' },
    name: '청린 용장 레이드', lv: '공대', terrain: 'y_bg_soulsea', level: 38, open: 'bg_soulsea',
    monsters: ['y316207', 'y316208', 'y316209', 'y617101'], boss: { id: '12061', name: '청린 용장', scale: 1.9 },
    patterns: ['trident', 'current', 'cross', 'ring'], patterns1: ['tide', 'trident'], patterns2: ['whirl', 'tentacles'],
    intro: '죽은 이들의 혼이 가라앉는 바다 밑, 천 년 전 가라앉은 용궁의 문. 청린 갑주의 용장이 삼지창과 해류로 혼을 끌어내린다' },
  { id: 'raid_svarga', v12: true, bgm: 'nx_20_Gold_water', raid: true, title: '하늘 문의 수호자', after: 'raid_choou', arena: 'in_svarga', bossHpK: 0.8,
    portrait: { name: '천축 원정대장', line: '수호천장은 하늘 문을 연다. 별빛 장막이 덮이면 빛 웅덩이로, 별자리 표식은 보라는 흩어지고 나머지는 금빛으로. 모래가 갈라지면 들어가지 마라.' },
    lines: { enter: '아수라도 뱀왕도 이 문을 넘지 못했다. 스바르가는 인드라의 것이다.', p1: '별들이여, 떨어져라!', p2: '하늘 문이 열린다. 천 개의 창을 받아라!',
      summon: ['하늘의 아수라여, 칼을 뽑아라!', '고행승들아, 주문을 올려라!'], kill: ['별빛 모래가 되어라.', '하늘은 가벼운 자를 받지 않는다.'], killHealer: '빛을 나누던 손부터 거두었다.', low: '날개깃이 꺾인다!',
      enrage: '인드라의 이름으로, 하늘 문을 닫는다!', death: '문을 넘는구나. 스바르가가 그대들을 본다.' },
    name: '수호천장 레이드', lv: '공대', terrain: 'y_in_svarga', level: 40, open: 'in_svarga',
    monsters: ['y316507', 'y316511', 'y316512', 'y316525', 'df_sadhu'], boss: { id: 'rx_angel', name: '스바르가의 수호천장', scale: 1.25 },
    patterns: ['dive', 'thunder', 'cross', 'ring'], patterns1: ['mirror', 'dive'], patterns2: ['palm', 'meteor'],
    intro: '하늘나라 스바르가로 오르는 별빛 모래밭 끝, 하늘 문. 금빛 날개의 수호천장이 창을 들고 문을 막는다. 별빛 장막과 별자리 표식을 읽어라' },
];
// 괴력난신 (today's weekly co-op beast hunt): one 괴수 a week, in turn, its ★ cards for the
// collection (game.js). The week is counted from a fixed Monday, so it turns over on Mondays at local midnight
// (as muhanreward.js's weekKey: util.js; it was UTC midnight before — 09:00 Monday in Korea).
export const GWOE_BEASTS = [
  ['saryeong', '사령웅', '3074'], ['josajang', '조사장', '10013'], ['bihyeong', '비형랑', '4006'], ['heukhwa', '흑화랑', '3074'],
  ['ogutai', '오구타이', '10013'], ['kurakan', '쿠라칸', '12046'], ['garuda', '가루다', '2037'], ['ganesha', '가네샤', '2037'],
  ['dohwa', '도화랑', '3074'], ['sadaham', '사다함', '4006'], ['jinmyo', '진묘수', '12046'],
];
export function gwoeWeek(now = Date.now()) {
  const d = new Date(now); // (whole local days since Monday 2024-01-01: no daylight-saving hour can tip it)
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2024, 0, 1)) / (7 * 864e5));
}
// This week's 괴수, read when asked (not once at load: a game left open over Monday gets the new one). A beast's boss
// is made once and kept (setform.js dresses it in place).
const GWOE_BOSS = {};
let gwoeAt = -1e15, gwoeCur = null;
function gwoeNow() {
  const t = Date.now();
  if (t - gwoeAt < 60e3 && t >= gwoeAt) return gwoeCur;
  gwoeAt = t;
  const [key, name, hit] = GWOE_BEASTS[((gwoeWeek(t) % GWOE_BEASTS.length) + GWOE_BEASTS.length) % GWOE_BEASTS.length];
  return (gwoeCur = GWOE_BOSS[key] || (GWOE_BOSS[key] = { name, boss: { id: hit, name, scale: 1.2, beast: key } }));
}
RAIDS.push({ id: 'raid_gwoe', arena: 'greatwall', /* (레이드 기믹 2026-12-05: 제 땅) */ v2: true, gwoe: true, bgm: 'bs_suhwa', raid: true, title: '이번 주의 괴수',
  lines: {'enter': '크르르, 신력을 탐하는 자들이 또 왔구나.', 'p1': '괴수의 피가 끓는다!', 'p2': '이제 진짜 모습을 보여 주마!', 'summon': ['따르는 것들아, 덮쳐라!', '괴수의 무리여!'], 'kill': ['약하다, 약해!', '하나 쓰러졌다!'], 'killHealer': '치유하던 자부터 먹어 치웠다!', 'low': '신력이 빠져나간다!', 'enrage': '모조리 찢어 주마!', 'death': '내 신력을 가져가라!'},
  get name() { return `괴력난신: ${gwoeNow().name}`; }, lv: '파티', terrain: 'cave', level: 14, open: 'royal',
  monsters: ['3066', '3067', '3068', '12026', '12039', '9014'], get boss() { return gwoeNow().boss; },
  patterns: ['stomp', 'ring', 'cross', 'meteor'], patterns1: ['pounce'], patterns2: ['ward'], fx: '140',
  get intro() { const n = gwoeNow().name; return `이번 주의 괴수 ${n}. 쓰러뜨리면 ${n}의 ★ 효과 카드를 얻는다(주 3번, 월요일에 바뀜)`; } });

// The ladder in order of strength, whatever order they were written in.
RAIDS.sort((a, b) => a.level - b.level);

// A raid is meant for three to four minutes (it was five to seven): five at most, its rage at four.
// (보스 등장 2026-12-18: 보스는 판이 열리자마자 제 자리에 내려앉는다 — 공대가 15초를 걸어가 만나던 것. 광폭화는 예전처럼 보스를 만난 뒤
//  3분 45초에: RAID_RAGE_AT. 시간 제한 5분은 그대로)
export const RAID_BOSS_AT = 0, RAID_LIMIT = 5 * 60, RAID_RAGE_AT = RAID_LIMIT - 75;

/**
 * 레이드 역할 임무 (war.js raidTasks): in each of the boss's three phases (100~70%, 70~40%, 40~0%)
 * the hero has one clear task of its role, shown at the top of the screen with its time and a mark
 * on what it is about; from the second phase the boss's 「모여라」 / 「흩어져」 marks come between
 * them for everyone. A task done counts in the hero's contribution (obj) and spares the raid its
 * blow; one failed costs the raid (a healer struck, a raider fallen, the boss mended or a blast).
 */
export const RAID_TASKS = {
  tank: ['hold', 'berserk', 'hold'],
  healer: ['focus', 'cleanse', 'focus'],
  dps: ['totem', 'shield', 'totem'],
  support: ['guard', 'totem', 'guard'],
};
export const RAID_TASK_DEF = {
  hold: { name: '보스 붙잡기', how: '보스가 치유사에게 간다! 보스 곁 3칸에 2.5초 붙어 도발', sec: 7, obj: 9 },
  berserk: { name: '광전사 붙잡기', how: '광전사가 뒷줄 치유사에게 달려든다! 2칸 안에 붙어 2초', sec: 10, obj: 9 },
  focus: { name: '집중 치유', how: '표식이 붙은 공대원 곁(4칸)에 붙어 80%까지 살리기', sec: 9, obj: 9 },
  cleanse: { name: '정화', how: '저주받은 공대원 둘: 곁(2칸)에 1초씩 서서 풀기', sec: 11, obj: 9 },
  totem: { name: '토템 부수기', how: '보스를 감싼 토템 셋을 부숴라 (그동안 보스 피해 60%)', sec: 15, obj: 10 },
  shield: { name: '보호막 깨기', how: '보스의 보호막! 공격을 몰아 깨면 보스가 휘청인다', sec: 12, obj: 10 },
  guard: { name: '광역기 대비', how: '큰 광역기가 온다! 공대원 4명 곁(3칸)에 서서 보호', sec: 8, obj: 8 },
  soak: { name: '모여라', how: '금빛 원 안에 넷이 함께 서서 받아내기 (나 포함)', sec: 7, obj: 5, all: true },
  spread: { name: '흩어져', how: '내게 폭탄 표식! 공대원에게서 3칸 떨어지기', sec: 6, obj: 5, all: true },
};

/**
 * 대항전 지휘 선택 (war.js warCommand): once a minute the hero chooses how its guild's squads fight
 * for the next minute; unchosen, the guild's own commander goes on as it was.
 */
export const WAR_COMMANDS = {
  charge: { name: '돌격', desc: '모든 분대가 적 목표로 (공격 +10%, 받는 피해 +10%)', dmg: 1.1, taken: 1.1 },
  hold: { name: '수비', desc: '분대 절반이 우리 목표를 지킨다 (받는 피해 −15%)', dmg: 1, taken: 0.85 },
  flank: { name: '우회', desc: '두 분대가 옆길로 돌아 기습 (기습 분대 공격 +20%)', dmg: 1, taken: 1, flankDmg: 1.2 },
  rally: { name: '집결', desc: '모든 분대가 나에게 모인다 (내 곁 5칸 안 공격 +8%, 보호)', dmg: 1, taken: 1, nearDmg: 1.08 },
};
/**
 * 통합 대항전의 지휘 선택 (war.js warCommand, grandCmdPlan): the same minute's choice, its own four. 수문 집중 only while a gate
 * stands. Under any of them the guild fights as one (+8% blows, −5% taken, as WAR_COMMANDS); each its own gift besides.
 */
export const GRAND_COMMANDS = {
  gate: { name: '수문 집중', desc: '모든 분대가 우리 문으로 (문에 주는 피해 +30%, 문 피해 상한도 +30%)', dmg: 1, taken: 1, gateK: 1.3, gateOnly: true },
  relic: { name: '보물', desc: '모든 분대가 보물로: 줍기, 호위, 운반자 추격 (줍기 ×1.5, 우리 운반자 받는 피해 −20%)', dmg: 1, taken: 1, pickK: 1.5, carryTaken: 0.8 },
  altar: { name: '단상', desc: '모든 분대가 단상 원으로: 차지하거나 지킨다 (원 안에서 공격 +10%, 받는 피해 −10%)', dmg: 1, taken: 1, ringDmg: 1.1, ringTaken: 0.9 },
  check: { name: '견제', desc: '두 분대가 앞선 문파나 남의 운반자를 끊는다 (그 문파에 공격 +15%)', dmg: 1, taken: 1, foeDmg: 1.15 },
};
export const WAR_COMMAND_EVERY = 60, WAR_COMMAND_PICK = 12;
export const MINI_AT = [90, 190];
export const CHAMPIONS_AT = [60, 120, 180];

// Shared effects: hit spark, death puff, level-up, heal, shield and the ghost a dead hero becomes.
// Shared effects, by the site's numbers: level-up (봉황의기원), potion heal (바다의기원), 보호, 소환, and the
// outline figure (무영보법) for the ghost. No spark on plain hits: the client drew none.
// 150 is 봉황의기원 and 151 갑판원의걸음 in the site's list: neither belongs to a level-up or a
// ghost. A level-up shows no picture, as in the client (a message and a sound); 129 is 부활.
export const FX = { hit: null, death: null, levelup: null, revive: '129', heal: null, ghost: null, shield: '77', summon: '44' };

// 기원 조정 (사용자 2026-11-29 "힐 회복을 그럼 쿨타임을 더 늘리고 회복량을 줄여줘"): every class's 기원 (kind heal, regen's
// life back over time, 신성제마술's heal) waits longer and mends less, now that the 도사's reaches the allies round it (game.js healAllies).
export const MEND_TUNE = { cd: 1.3, heal: 0.8 };
for (const d of Object.values(SKILLS)) {
  if (d.kind !== 'heal' && d.kind !== 'regen' && !(d.kind === 'cleanse' && d.heal)) continue; // (신성제마술: a cleanse that heals the party)
  d.cd = +(d.cd * MEND_TUNE.cd).toFixed(2);
  if (d.heal) d.heal = +(d.heal * MEND_TUNE.heal).toFixed(2);
  if (d.hot) d.hot = +(d.hot * MEND_TUNE.heal).toFixed(3);
}

/**
 * A mending skill (a 기원 and its like): 누리·태양·신령·봉황·현자·생명·금기의 기원, the 희원, 운기·메밀묵섭취·
 * 저승의기원 (regen), 신성제마술 (a cleanse that heals), 권법의기원 (a 기원 by name, a buff). It is cast on
 * the caster or its allies only: never on a foe, never in a rotation of blows, never as the picture
 * or the sound of a blow (the 기본 공격, a shot, a 필살기).
 */
export function isMend(d) {
  if (!d || d.kind === 'ult') return false;
  return d.kind === 'heal' || d.kind === 'regen' || d.ck === 'heal' || (d.kind === 'cleanse' && !!d.heal) || /기원|희원/.test(d.name || '');
}
/** The 기원 pictures of the original site (누리의 기원's grades 3·4·64·32·10·79, 신령의기원 131, 태양 93,
 *  현자 146, 천공 111, 백호 130·133 …): the boot gives those skills 연's own pictures, but the old ones are
 *  still 기원 to the eye and never fly at, or burst on, a foe. */
export const MEND_FX = new Set(['3', '4', '64', '32', '10', '42', '79', '93', '124', '146', '131', '130', '133', '111', '78', '125', '138', '142',
  // (연's: 누리의 기원, 태양의 기원, 생명의기원 and its hit-ring twin h_hit_6 — Skill_Common_3019, the same prefab —, 신령·봉황·현자의기원)
  'k_c_heal', 'k_m_sun', 'k_p_life', 'h_hit_6', 'k_p_spirit', 'k_p_phoenix', 'k_m_sage']);

/**
 * 돌격 잠금 (docs/9cha_rules.md): a technique that carries its caster (돌격류) — by its kind (blink 비영승보·전광석화, charge
 * 영풍진격·허공답보, hop 참간맹습, evade 무영보법's step back, sunbo9 순보, hwahon9 화혼돌파) or its flag (dash: 쇄혼비무·파천검무·
 * 환영쇄도·철산고, the 9차 smite·crosswave that leap; wall: 압도적진격). game.js's every carry of the hero (dashFrom) comes
 * from these (tools test: window.__carryScan); while the caster holds a 거점·신단·점령 ring they are not auto-cast.
 */
export const SELF_MOVE_KINDS = new Set(['blink', 'charge', 'hop', 'evade', 'sunbo9', 'hwahon9']);
export function movesSelf(d) {
  return !!d && d.kind !== 'ult' && (SELF_MOVE_KINDS.has(d.kind) || !!d.dash || !!d.wall);
}

/** A skill's name at a level. */
export function skillName(id, level) {
  const s = SKILLS[id];
  return s.names ? s.names[Math.min(level, s.names.length) - 1] : s.name;
}

/** What a skill does at a level: base values grown by level and the hero's passives. */
/** How many tiles a spell's own area grows by at this 단 (see skillStats). */
function radiusGrow(s, level) {
  return s.kind === 'mark' || (s.count || 1) > 1 || lowTier(s) ? 0 : Math.floor(level / 8);
}
// 기술 크기 위계 (2026-12-05, 사용자 "전사 기준으로 탈명사식이 너무 크게 부각돼. 오히려 9차보다 더 커버리고"): 6차까지의 기술은 8단에서 범위가
// 한 칸 자라지 않는다(그 그림도 — 보이는 범위 = 맞는 범위: 탈명사식'염 5×5 240px이 9차 144~207px보다 컸음). 그만큼 그 한 방이 세다(LOW_TIER_K).
// 1~6차 < 7·8차(8단에 자람) < 9차 < 필살기.
const LOW_TIER_MAX = 6, LOW_TIER_K = 1.2;
function lowTier(s) {
  return !!s.radius && (s.promo ?? 0) <= LOW_TIER_MAX && s.kind !== 'screen';
}

// 기술 크기 상한 (2026-12-05, 사용자 "스킬 크기가 과하게 큰게 문제인거 같아. 9차보다 클 수는 있는데 너무 커서 문제"): 6차까지의 기술도
// 공력(반경 +1)으로, 7·8차는 8단과 공력으로 7×7(336px, 780×360 화면 높이의 93%)·9×9까지 자랐다 — 족쇄화살·선풍화우·멸화참·패기발산….
// 한 기술의 한 판(맞는 칸 = 그린 칸)은 필살기가 아니면 반경 AREA_CAP.r(5×5, 240px, 화면 높이 67%)까지 — +자도 같은 5칸 길이(그림이
// 7×7 네모 칸에 맞춰 그려져 336px이었다) —, 9차는 AREA_CAP.r9(9×9). 비(rain)의 반경은 한 그림이 아니라 3×3 낙하가 흩어지는 곳이라 제외.
// 9차의 aura9(def.radius + 1까지)·zone9(def.reach px)는 제 상한이 따로 있어 st.radius가 넓이를 정하지 않으니 제외(덤 피해 없음).
// 넘친 반경은 피해로(areaK): 한 변이 줄어든 비율의 AREA_CAP.e 제곱 — 7×7→5×5가 LOW_TIER_K와 같은 ×1.2, 9×9→5×5 ×1.37, 많아야 ×1.4
// (선기전도 15×15→5×5가 ×1.81이면 무리 피해 134%·한 마리 150%로 넘쳤다). 잰 것: 무리 40마리 피해 85~123%(가운데 101%), 한 마리 +5~45%.
// skillStats 한 곳이라 영웅의 시전·castAs(공대원·대항전·레이드)·글(범위 N칸) 모두 같다.
const NO_PASSIVE = { power: 0, haste: 0, area: 0 };
export const AREA_CAP = { r: 2, plus: 2, r9: 4, e: 0.54, kMax: 1.4 };
export function areaCap(s) {
  if (!s || !s.radius || ['ult', 'rain', 'aura9', 'zone9'].includes(s.kind)) return Infinity;
  return (s.promo ?? 0) >= 9 ? AREA_CAP.r9 : s.shape === 'plus' ? AREA_CAP.plus : AREA_CAP.r;
}

export function skillStats(id, level, p) {
  const s = SKILLS[id];
  const s0 = SKILLS[id];
  if (s0.evolved) level = 8;
  const l = level - 1;
  const r0 = !s.radius ? 0 : s.radius + radiusGrow(s, level) + Math.floor(p.area / 3), rc = Math.min(r0, areaCap(s));
  const areaK = r0 > rc ? Math.min(AREA_CAP.kMax, Math.pow((2 * r0 + 1) / (2 * rc + 1), AREA_CAP.e)) : 1;
  return {
    // A grown spell reaches as far as 8단 does, but strikes as a 5단 would: its own power is in
    // its shape (a triangle, the whole screen), not in a number grown four times over.
    // +15% a 단 (8단 is 2.7 times 1단).
    dmg: (s.dmg || 0) * Math.pow(1.15, s0.evolved ? 4 : l) * (1 + 0.1 * p.power) * (s.oneCast ? 1 + 0.25 * ((level >= 4) + (level >= 7)) : 1)
      * (level >= 8 && lowTier(s) && !(s.kind === 'mark' || (s.count || 1) > 1) ? LOW_TIER_K : 1) * areaK,
    // A spell striking many (s.aoe, 스킬 2차 개편) quickens less with its 단 (3% a step, not 7%):
    // its weight is in the blow, not in its pace.
    cd: s.cd * Math.pow(s.aoe ? 0.97 : 0.93, l) * Math.pow(0.92, p.haste),
    // Tiles: reach grows by one every three levels, and with 공력.
    range: (s.range || 0) + Math.floor(l / 3) + Math.floor(p.area / 2),
    // Only a spell that already strikes an area grows it; a single blow stays single.
    // (one more tile only at 8단, and none for a spell that already lays several areas at once — 투도멸진's
    // marks, a rain of bursts: grown each at 4단 and 8단 they covered the screen, 사용자: 터무니없이 큼)
    radius: rc,
    areaK, // (a blow that is not st.dmg — 가시·보호막 터짐의 hit — takes it too: game.js tkHit)
    // (s.oneCast: one blow as 연's own, however high its 단 — 광폭기조사, 사용자 2026-11-28: three rings at once
    // looked wrong. What the extra targets would have brought goes to the one blow instead, a quarter each.)
    count: (s.count || 1) + (s.oneCast ? 0 : (level >= 4) + (level >= 7)),
    duration: (s.duration || 0) * (1 + 0.1 * l),
    heal: (s.heal || 0) * (1 + 0.45 * l),
  };
}

/** What the next level brings, for the level-up choices. */
export function levelText(id, level) {
  const s = SKILLS[id];
  if (level === 1) return s.desc + (s.up ? ` (8단 + ${SKILLS[s.up].promo}차 승급 → ${SKILLS[s.up].name})` : '');
  if (s.kind === 'slash') {
    return ['', '피해 +15%', '후면 공격: 뒤 칸도 함께 벤다', '삼중공격: 세 번 연달아 벤다', '측면 공격: 양옆 칸도 함께 벤다',
      '사중공격: 네 번 연달아 벤다', '신검합일: 공격력 +30%', '오중공격: 다섯 번 연달아 벤다'][level - 1];
  }
  if (s.kind === 'heal') return '회복량 +45%, 재사용 -7%';
  if (s.buff === 'stealth') return '암습 피해 +0.25배, 재사용 -7%';
  if (s.kind === 'buff') return '지속 시간 +10%, 재사용 -7%';
  const parts = ['피해 +15%', s.aoe ? '재사용 -3%' : '재사용 -7%'];
  // (s.oneCast: 대상은 늘지 않고 그 몫이 한 방으로 (skillStats count, dmg): 4단 ×1.25, 7단 ×1.5/1.25)
  if ((level === 4 || level === 7) && s.oneCast) parts.push(level === 4 ? '한 방 피해 +25%' : '한 방 피해 +20%');
  else if ((level === 4 || level === 7) && s.kind !== 'cleave' && s.kind !== 'nova')
    parts.push(s.kind === 'summon' ? '소환 +1' : '대상 +1');
  if (s.range && (level - 1) % 3 === 0) parts.push('거리 +1칸');
  if (s.kind === 'cleave' && !s.depth && level % 4 === 0) parts.push('앞쪽 역삼각형이 한 줄 깊어진다');
  else if (s.radius && level === 8 && radiusGrow(s, 8) && s.radius + 1 > areaCap(s)) {
    // (기술 크기 상한: 자라지 못한 한 칸이 피해로 — AREA_CAP)
    const up = Math.round((skillStats(id, 8, NO_PASSIVE).areaK / skillStats(id, 7, NO_PASSIVE).areaK - 1) * 100);
    if (up > 0) parts.push(`피해 +${up}%`);
  }
  else if (s.shape === 'plus' && level === 8 && radiusGrow(s, 8)) parts.push('+자 팔이 한 칸 길어진다');
  else if (s.radius && level === 8 && radiusGrow(s, 8)) parts.push('범위 +1칸');
  else if (s.radius && level === 8 && lowTier(s) && !(s.kind === 'mark' || (s.count || 1) > 1)) parts.push('피해 +20%');
  return parts.join(', ');
}

// ---------------------------------------------------------------- 몬스터 역할 (2026-11-28)
// (사용자 "몬스터들이 각자 움직이지 않고 규칙적으로 캐릭터한테 모여들기만 해서": 모든 잡몹이 영웅 쪽으로 한 칸씩 걸어 와 붙어서 물기만
// 했다.) 잡몹의 종류마다 그 생김에 맞는 역할 하나 — 궁수·술사·정령은 원거리, 짐승·기마·멧돼지는 돌진, 작고 빠른 것은 포위, 갑옷·방패병은
// 방패, 불덩이·인성초는 자폭, 무당·대사·주술사는 소환. game.js MOB_ROLE이 움직임·공격, hunt.js가 대형(종대·포위망·횡대·매복).
// 사냥터는 등급(G.level)에 따라 쓰는 역할 수와 그 종류 중 역할을 맡는 몫이 늘어난다(ROLE_GATE): 첫 사냥터는 없음, 초반 하나, 중반 둘, 후반 셋.
// 원작 그림(사냥터 그림·연 유닛)의 이름이 있으면 이름으로, 옛 그림(이름 없음)은 번호로. 날아가는 것: 'fire'·'orb'·'dark'·'arrow'.
export const ROLE_NAMES = { flank: '포위', charge: '돌진', ranged: '원거리', shield: '방패', burst: '자폭', summon: '소환', heavy: '강타', swarm: '떼', hex: '독술', sniper: '저격', armored: '갑주' };
// 역할이 처음 나오는 사냥터 등급(순한 것부터), 등급별 역할 수·몫
export const ROLE_GATE = {
  from: { flank: 1, charge: 2, swarm: 3, ranged: 4, burst: 6, heavy: 6, shield: 8, hex: 9, summon: 10, armored: 11, sniper: 12 },
  count: [[0, 0], [1, 1], [5, 2], [10, 3], [15, 4]],  // [등급, 쓰는 역할 수] (깊은 땅 넷: game.js groundRoles)
  share: [[1, 0.45], [5, 0.6], [10, 0.7], [18, 0.8]], // [등급, 그 종류 중 역할을 맡는 몫]
};
const R = (role, shot) => (shot ? role + ':' + shot : role);
export const MON_ROLE_ID = {
  // 왕초보·쥐굴·뱀굴·사슴굴·돼지굴·곰굴·여우굴
  1001: R('flank'), 1003: R('charge'), 1004: R('charge'),
  1005: R('flank'), 1007: R('flank'), 1009: R('flank'), 1010: R('flank'), 1011: R('flank'), 1008: R('flank'), 1012: R('flank'), 1013: R('flank'),
  1016: R('charge'), 1018: R('flank'), 1019: R('flank'), 1020: R('flank'), 1021: R('flank'), 12016: R('flank'), 12017: R('flank'),
  1028: R('charge'), 1029: R('charge'), 1030: R('charge'), 1031: R('charge'),
  12020: R('charge'), 12021: R('charge'), 12022: R('charge'), 12023: R('charge'),
  1022: R('charge'), 1023: R('charge'), 1027: R('flank'),
  1036: R('flank'), 1037: R('flank'), 1038: R('flank'), 1039: R('flank'),
  // 흉가·도깨비굴·산적굴
  7010: R('ranged', 'orb'), 7009: R('ranged', 'orb'), 7012: R('burst'), 7006: R('burst'), 6066: R('flank'), 6067: R('shield'), 6068: R('shield'),
  6021: R('flank'), 6022: R('flank'), 6025: R('flank'), 6024: R('burst'), 6023: R('charge'), 6026: R('charge'), 2028: R('charge'), 2029: R('charge'), 2030: R('charge'),
  2002: R('flank'), 2003: R('shield'), 8055: R('shield'), 2005: R('ranged', 'arrow'), 2006: R('ranged', 'arrow'), 2007: R('charge'), 2008: R('charge'),
  // 일본
  6003: R('flank'), 6009: R('flank'), 6010: R('flank'), 6013: R('flank'), 6016: R('flank'), 6015: R('burst'),
  6028: R('shield'), 6029: R('shield'), 6042: R('shield'), 6065: R('shield'), 6030: R('charge'), 6031: R('charge'), 6032: R('charge'), 6033: R('charge'),
  6059: R('charge'), 6063: R('charge'), 6064: R('charge'), 6060: R('flank'),
  6043: R('ranged', 'orb'), 6044: R('ranged', 'fire'), 6046: R('ranged', 'orb'), 6048: R('ranged', 'fire'), 6053: R('ranged', 'dark'), 6054: R('ranged', 'fire'),
  6049: R('summon'), 6050: R('summon'), 6051: R('summon'), 6052: R('summon'), 6034: R('summon'), 6035: R('summon'),
  // 바닷속·해저동굴
  11028: R('flank'), 11015: R('flank'), 11016: R('flank'), 3020: R('flank'), 11004: R('flank'), 11003: R('flank'),
  3025: R('ranged', 'dark'), 3026: R('ranged', 'dark'), 3027: R('ranged', 'dark'), 3019: R('ranged', 'orb'), 3023: R('ranged', 'dark'),
  3016: R('charge'), 11018: R('charge'), 3022: R('burst'), 3024: R('burst'), 11001: R('burst'),
  3015: R('shield'), 3018: R('shield'), 11010: R('shield'), 11022: R('shield'), 3021: R('summon'), 11002: R('summon'),
  // 환상의 섬·화산
  5009: R('flank'), 5001: R('flank'), 5011: R('flank'), 5015: R('charge'), 5021: R('charge'), 5012: R('charge'), 5049: R('charge'), 5013: R('charge'),
  5016: R('ranged', 'dark'), 5048: R('ranged', 'arrow'), 5017: R('ranged', 'orb'), 5002: R('burst'), 5020: R('burst'),
  5003: R('shield'), 5010: R('shield'), 5023: R('shield'), 5008: R('shield'), 5014: R('summon'), 5050: R('summon'),
  5024: R('charge'), 5055: R('charge'), 5025: R('flank'), 5026: R('burst'), 5053: R('ranged', 'fire'), 5054: R('shield'), 5056: R('summon'),
  // 토끼굴·대뱀굴·곰인굴·사마귀굴·해골굴·북방대초원
  12065: R('flank'), 12066: R('flank'), 12068: R('flank'), 12069: R('flank'), 12070: R('charge'), 1002: R('flank'),
  12098: R('charge'), 12100: R('charge'), 12102: R('charge'), 12104: R('charge'), 12099: R('flank'), 12101: R('flank'), 12103: R('flank'), 12105: R('flank'), 12109: R('flank'),
  12047: R('flank'), 12048: R('flank'),
  12035: R('charge'), 12036: R('charge'), 12037: R('shield'), 12038: R('shield'),
  6005: R('shield'), 3073: R('summon'),
  8037: R('charge'), 8038: R('charge'), 8039: R('charge'), 8040: R('charge'), 8047: R('charge'), 8041: R('flank'), 8043: R('flank'), 8044: R('flank'), 8045: R('flank'), 8046: R('flank'),
  8042: R('burst'), 8048: R('ranged', 'orb'),
  // 요괴굴
  2013: R('shield'), 2014: R('shield'), 2015: R('shield'), 2016: R('shield'), 2031: R('shield'), 2017: R('burst'), 2042: R('burst'), 2043: R('burst'), 2044: R('burst'),
  2025: R('summon'), 2026: R('summon'), 2027: R('summon'), 2038: R('ranged', 'dark'), 2039: R('ranged', 'dark'), 2045: R('ranged', 'fire'), 2040: R('flank'), 2041: R('flank'),
  // 용궁·왕궁·화과산·무림 수련장·무신의 탑·기린산·타계 마령굴
  12053: R('charge'), 12054: R('charge'), 12055: R('charge'), 12056: R('charge'), 12057: R('ranged', 'dark'), 12058: R('ranged', 'dark'), 12059: R('ranged', 'dark'), 12060: R('ranged', 'dark'),
  12061: R('flank'), 12062: R('flank'), 12064: R('flank'), 12063: R('shield'),
  10004: R('ranged', 'fire'), 10006: R('ranged', 'orb'), 9025: R('ranged', 'orb'), 10005: R('flank'), 10007: R('flank'), 10012: R('flank'), 3079: R('flank'), 9020: R('flank'),
  10008: R('burst'), 10009: R('shield'), 3078: R('shield'), 9022: R('shield'), 9021: R('charge'), 9023: R('charge'), 10010: R('summon'), 10011: R('summon'), 9024: R('summon'),
  12026: R('ranged', 'fire'), 12027: R('ranged', 'orb'), 12029: R('ranged', 'fire'), 12033: R('ranged', 'dark'), 12040: R('shield'), 12041: R('shield'), 12042: R('charge'),
  9014: R('summon'), 9015: R('flank'), 9016: R('charge'), 9017: R('shield'), 9019: R('ranged', 'arrow'), 9007: R('flank'), 9008: R('charge'), 9010: R('flank'),
  4001: R('shield'), 4002: R('shield'), 4031: R('shield'), 4032: R('shield'), 4003: R('shield'), 4021: R('flank'), 4022: R('flank'), 4004: R('charge'),
  2019: R('charge'), 2020: R('charge'), 2021: R('charge'), 2022: R('charge'), 2023: R('charge'), 2032: R('flank'), 2033: R('flank'), 2034: R('flank'), 2035: R('flank'), 2036: R('flank'),
  3066: R('charge'), 3067: R('charge'), 3068: R('charge'), 3062: R('flank'), 3063: R('shield'), 3069: R('summon'),
  6011: R('charge'), 6057: R('summon'), 6058: R('summon'), 6055: R('ranged', 'orb'), 6056: R('ranged', 'dark'), 6045: R('flank'), 6047: R('flank'),
  11023: R('flank'), 11008: R('flank'), 3028: R('flank'), 5005: R('flank'), 5006: R('shield'), 5007: R('shield'), 5022: R('charge'),
};
export const MON_ROLE_NAME = {
  // 늑대인간의 굴·암초지대·난파선·장성 갱도·진시황릉
  '인화늑대인간(진)': R('charge'), '인화늑대인간(진염)': R('charge'), '인화늑대인간(진혼)': R('charge'),
  '수화늑대인간(환)': R('flank'), '수화늑대인간(환염)': R('flank'), '수화늑대인간(환혼)': R('flank'),
  '난파선해골': R('flank'), '망령전사해골': R('shield'), '망령술사해골': R('summon'), '망령해골검사': R('charge'), '망령해골척탄병': R('ranged', 'fire'), '망령해골창병': R('shield'),
  '북방의원혼': R('ranged', 'orb'), '중원의원혼': R('ranged', 'orb'), '원혼의대사': R('summon'), '원혼의밀정': R('flank'), '원혼의닌자': R('flank'), '원혼의무사': R('charge'),
  '하얀혼령': R('ranged', 'orb'), '노란혼령': R('ranged', 'fire'), '검은혼령': R('ranged', 'dark'), '분노의망자': R('charge'), '탐욕의망자': R('burst'), '비극의망자': R('shield'),
  '갱도남자혼령': R('flank'), '갱도여자혼령': R('flank'), '방황하는혼령': R('burst'),
  '귀기서린투구': R('burst'), '귀기서린갑옷': R('shield'), '귀기서린무구': R('ranged', 'arrow'), '토우곰': R('charge'), '토우멧돼지': R('charge'), '토우호랑이': R('charge'),
  '토우창병': R('shield'), '토우보병': R('flank'), '토우병사': R('flank'), '토우방패병': R('shield'),
  // 고균도·가릉도·폭염도
  '고균도 저주의 전사': R('charge'), '고균도 저주의 후계자': R('summon'), '저주받은 원랑': R('flank'), '고균도 절벽 초성 인성초': R('burst'), '고균도 중성 인성초': R('burst'),
  '고균도 원랑': R('flank'), '고균도 검랑': R('charge'), '고균도 시녀지주': R('summon'), '고균도 병사지주': R('flank'), '상점 포악 초성 인성초': R('burst'),
  '고균도 포악 중성 인성초': R('burst'), '딱총파리': R('ranged', 'dark'), '마비 가시 말미잘': R('ranged', 'dark'),
  '가릉도 열대독사': R('charge'), '가릉도 낭아독사': R('ranged', 'dark'), '가릉도 저주의 전사': R('charge'), '가릉도 저주의 후계자': R('summon'), '가릉도 저주받은 원랑': R('flank'),
  '가릉도 시녀지주': R('summon'), '가릉도 병사지주': R('flank'),
  '폭염도 절벽 초성 인성초': R('burst'), '폭염도 절벽 중성 인성초': R('burst'), '폭염도 원랑': R('flank'), '폭염도 검랑': R('charge'), '폭염도 열대독사': R('charge'), '폭염도 낭아독사': R('ranged', 'dark'),
  // 백두산
  '황담비': R('flank'), '백담비': R('flank'), '흑담비': R('flank'), '백두산 노루': R('charge'), '사향노루': R('charge'), '백두산 흰노루': R('charge'), '대각 노루': R('charge'),
  '이리': R('flank'), '날쌘 이리': R('flank'), '난폭한 이리': R('charge'), '검은 이리': R('charge'),
  '백두 요괴거목': R('shield'), '백두 요괴백목': R('shield'), '거목 그루터기': R('burst'), '백목 그루터기': R('burst'), '백두 자표범': R('charge'), '백두 표범': R('charge'),
  '표범': R('flank'), '백표범': R('flank'), '청살모사': R('ranged', 'dark'), '북살모사': R('ranged', 'dark'), '녹살모사': R('ranged', 'dark'), '설상사': R('ranged', 'orb'),
  '백두 황자웅': R('shield'), '백두 패자웅': R('shield'), '백두황웅': R('charge'), '백두패웅': R('charge'), '북올빼미': R('flank'), '흑올빼미': R('flank'), '원앙': R('flank'), '흑원앙': R('flank'),
  '극독 살모사': R('ranged', 'dark'), '묘두괴응': R('summon'), '흑록': R('charge'),
  '삼두일족응': R('ranged', 'fire'), '요괴수목': R('shield'), '적파수웅': R('charge'), '독역자룡': R('ranged', 'dark'), '조역자룡': R('ranged', 'fire'), '속역자룡': R('flank'),
  '공역자룡': R('charge'), '광역자룡': R('charge'), '자운지네': R('flank'),
  // 하월·사휘도·지옥 넷·지하 묘지
  '악몽': R('ranged', 'dark'), '몽양': R('summon'), '밤냥이': R('flank'),
  '껑충쥐': R('flank'), '수염 도마뱀': R('ranged', 'fire'), '사나운 황금 낙타': R('charge'), '포악한 황금 낙타': R('charge'),
  '병사 화탕귀': R('shield'), '병사 화탕염귀': R('ranged', 'fire'), '병사 지옥아귀': R('flank'),
  '병사 한빙귀': R('shield'), '병사 한빙마귀': R('ranged', 'orb'), '병사 야광귀': R('flank'),
  '병사 거해귀': R('shield'), '병사 거해타귀': R('charge'), '병사 독각귀': R('ranged', 'dark'),
  '병사 철상귀': R('shield'), '병사 철상인귀': R('charge'), '병사 생사귀': R('summon'),
  '저주받은 횃불': R('burst'), '저주받은 하급창병': R('shield'), '저주받은 하급보병': R('flank'), '저주받은 하급전사': R('charge'),
  '저주받은 중급창병': R('shield'), '저주받은 중급보병': R('flank'), '저주받은 중급전사': R('charge'),
  // 조드의 고원·산돌림·몰락의 숲·자귀의 늪·구아람·하야평원·로비해변·아람 황무지·도성의 흔적
  '고원 기마병': R('charge'), '고원 검은늑대': R('flank'), '고원 붉은늑대': R('flank'), '고원 척후병': R('ranged', 'arrow'), '고원 흑수리': R('flank'), '고원 적수리': R('flank'),
  '고원 주술사': R('summon'), '고원 흑곰': R('shield'), '고원 불곰': R('shield'), '고원 사수병': R('ranged', 'arrow'), '고원 검은야크': R('charge'), '고원 붉은야크': R('charge'),
  '협곡의 무법자': R('charge'), '이형의 무법자': R('ranged', 'arrow'), '협곡의 산노인': R('summon'),
  '귀장승': R('shield'), '송백인형': R('flank'), '다복': R('burst'),
  '가리야': R('ranged', 'dark'), '자귀의 파수꾼': R('shield'), '독시': R('burst'),
  '지귀창병': R('shield'), '희생수': R('charge'), '귀병문': R('summon'),
  '암랑수': R('flank'), '하랑로': R('charge'), '화수': R('ranged', 'fire'),
  '파도뱀': R('charge'), '옛선원': R('ranged', 'arrow'), '바다해골': R('shield'),
  '의식 없는 자': R('flank'), '의지 남은 자': R('ranged', 'dark'), '멈추지 않는 자': R('charge'),
  '도성 수호자': R('shield'), '도성 문지기': R('charge'), '도성 의무자': R('summon'),
  // 고통의 전당·혼돈의 성역·세계석 요새·비밀의 소 레벨
  '몽달귀신': R('flank'), '빗자루귀신': R('charge'), '달걀귀신': R('ranged', 'orb'), '불귀신': R('burst'), '독충': R('flank'), '적충': R('flank'), '적달걀귀신': R('ranged', 'fire'),
  '하급 우두머리 어둑시니': R('shield'),
  '망령의 귀웅': R('charge'), '망령의 청웅': R('charge'), '망령의 태산': R('shield'), '단단한 망령의 신몽': R('shield'), '망령의 철보장': R('shield'),
  '망령의 조왕': R('summon'), '망령의 길림장군': R('charge'), '망령의 마려': R('ranged', 'dark'),
  '평양성 소': R('charge'), '코뿔소': R('charge'),
  // 사흉수의 땅
  '단석마괴': R('shield'), '토우거인': R('charge'), '사령랑': R('flank'), '신라방패병': R('shield'), '신라악사': R('summon'), '혈목귀': R('ranged', 'dark'),
  // 천축과 서라벌 (2026-12-05): 푸른 샘골의 연 유닛, 사용자 그림의 몬스터(tools/region_assets.py) — 생김대로
  '데굴초': R('charge'), '모래여우': R('flank'), '사나운 넝쿨뱀': R('ranged', 'dark'), '포악한 넝쿨뱀': R('ranged', 'dark'),
  '붉은 두건 창병': R('shield'), '금빛 가루다 사도': R('flank'), '붉은 띠 멧돼지 장수': R('charge'), '이계 사이버 추적자': R('flank'), '이계 칼날 처형자': R('charge'),
};

// ---------------------------------------------------------------- 몬스터 종류 확장 (전체 난이도 재조정 2, 2026-11-29, 사용자 "몬스터 종류 확장")
// 장비 성향(game.js STYLE)마다 다르게 시험하는 역할 다섯 — 이미 있는 몬스터 그림에 생김대로 얹음(새 그림 없음). MON_ROLE_ID·MON_ROLE_NAME 위에 덮어씀.
//   강타 (heavy): 느리고 단단한 덩치 — 붙으면 영웅 둘레 3×3에 큰 일격을 긋고(1.1초) 내려침. 방어로 버티거나 걸어 나가거나(회피 점수도 먹음)
//   떼 (swarm): 작고 빠른 것이 셋씩 몰려옴, 체력 반 — 광역
//   독술 (hex): 거리를 두고 영웅 자리에 3×3 독 웅덩이를 긋고(1초; 맞으면 중독 = 초당 피해) 3초 남김 — 그 칸에 서 있으면 조금씩. 서포트·회복, 그리고 걸어 나가기
//   저격 (sniper): 멀리(8칸)서 긴 길을 긋고 오래 겨눈 뒤(1.3초) 빠르고 아픈 한 발 — 회피·컨트롤
//   갑주 (armored): 어느 쪽에서든 받는 피해 반 남짓, 맞을 때마다 금이 가 막는 몫이 줄어듦(12대에 다 깨짐) — 꾸준한 딜, 방어로 버팀
const S = role => R(role);
export const MON_STYLE_ID = {
  1028: S('heavy'), 1029: S('heavy'), 4004: S('heavy'), 9016: S('heavy'),
  1005: S('swarm'), 1007: S('swarm'), 1009: S('swarm'),
  2038: S('hex'), 6053: S('hex'), 3025: S('hex'),
  2006: R('sniper', 'arrow'), 9019: R('sniper', 'arrow'), 5048: R('sniper', 'arrow'),
  2013: S('armored'), 2014: S('armored'), 12040: S('armored'), 4001: S('armored'), 4002: S('armored'),
};
export const MON_STYLE_NAME = {
  '토우곰': S('heavy'), '분노의망자': S('heavy'), '망령해골검사': S('heavy'), '고균도 저주의 전사': S('heavy'), '가릉도 저주의 전사': S('heavy'),
  '백두황웅': S('heavy'), '백두패웅': S('heavy'), '고원 흑곰': S('heavy'), '고원 불곰': S('heavy'), '병사 거해타귀': S('heavy'), '병사 철상인귀': S('heavy'),
  '멈추지 않는 자': S('heavy'), '망령의 귀웅': S('heavy'), '망령의 태산': S('heavy'), '코뿔소': S('heavy'), '토우거인': S('heavy'),
  '껑충쥐': S('swarm'), '독충': S('swarm'), '적충': S('swarm'), '자운지네': S('swarm'), '고균도 병사지주': S('swarm'), '가릉도 병사지주': S('swarm'),
  '고균도 원랑': S('swarm'), '폭염도 원랑': S('swarm'), '밤냥이': S('swarm'), '사령랑': S('swarm'), '몽달귀신': S('swarm'), '병사 지옥아귀': S('swarm'),
  '병사 야광귀': S('swarm'), '의식 없는 자': S('swarm'), '송백인형': S('swarm'),
  '가릉도 낭아독사': S('hex'), '폭염도 낭아독사': S('hex'), '마비 가시 말미잘': S('hex'), '극독 살모사': S('hex'), '독역자룡': S('hex'), '병사 독각귀': S('hex'),
  '가리야': S('hex'), '의지 남은 자': S('hex'), '망령의 마려': S('hex'), '혈목귀': S('hex'), '검은혼령': S('hex'), '악몽': S('hex'),
  '고원 사수병': R('sniper', 'arrow'), '이형의 무법자': R('sniper', 'arrow'), '옛선원': R('sniper', 'arrow'), '귀기서린무구': R('sniper', 'arrow'),
  '귀기서린갑옷': S('armored'), '망령전사해골': S('armored'), '단단한 망령의 신몽': S('armored'), '망령의 철보장': S('armored'), '도성 수호자': S('armored'),
  '바다해골': S('armored'), '신라방패병': S('armored'), '병사 철상귀': S('armored'), '백두 요괴거목': S('armored'), '단석마괴': S('armored'),
  // (몬스터 종류 확장 2: 저격·갑주가 깊은 땅 처음부터 — 지하 묘지·예배당·감옥의 중갑 망자, 고통의 전당의 달걀귀신이 멀리서 쏨, 진시황릉 토우방패병)
  '저주받은 중급창병': S('armored'), '하급 우두머리 어둑시니': S('armored'), '토우방패병': S('armored'), '망령해골창병': S('armored'),
  '달걀귀신': R('sniper', 'orb'), '고원 척후병': R('sniper', 'arrow'),
  // 천축과 서라벌 (2026-12-05): 사용자 그림의 몬스터 — 털망토 무당은 푸른 불 웅덩이(독술), 푸른 도끼 나찰은 강타, 깃털 갑주 뇌신병은 갑주,
  // 여섯 날개 데바는 멀리서 빛을 쏨(저격), 넝쿨뱀은 독술
  '해골 지팡이 무당': S('hex'), '푸른 도끼 나찰': S('heavy'), '깃털 갑주 뇌신병': S('armored'), '여섯 날개 데바': R('sniper', 'orb'),
  '사나운 넝쿨뱀': S('hex'), '포악한 넝쿨뱀': S('hex'),
};

// 합격기 (2026-12-11, hunt.js): 계열이 다른 두 기술을 한 판에서 둘 다 4단 넘게 올리면 깨어나고, 그 뒤로 두 기술이 1.5초 안에
// 잇달아 나가면 한 번 더 크게 터진다. 4차 승급까지의 기술로만 짝지어 대부분이 볼 수 있게. fx: 터질 때 쓸 그림 (둘 중 한 기술의 것).
export const COMBOS = {
  warrior: [
    { id: 'w_c1', name: '백호비검', a: 'w_tiger', b: 'w_fly', fx: '20' },
    { id: 'w_c2', name: '질풍쌍참', a: 'w_slash', b: 'w_tiger', fx: '20' },
  ],
  rogue: [
    { id: 'r_c1', name: '뇌영보', a: 'r_bolt', b: 'r_blink', fx: '31' },
    { id: 'r_c2', name: '무형검무', a: 'r_dance', b: 'r_formless', fx: '55' },
  ],
  mage: [
    { id: 'm_c1', name: '빙화쌍주', a: 'm_fire', b: 'm_ice', fx: '29' },
    { id: 'm_c2', name: '삼매저주', a: 'm_sammae', b: 'm_curse', fx: '94' },
  ],
  poet: [
    { id: 'p_c1', name: '자무결계', a: 'p_orb', b: 'p_barrier', fx: '25' },
    { id: 'p_c2', name: '지진파력', a: 'p_quake', b: 'p_wave', fx: '123' },
  ],
  archer: [
    { id: 'a_c1', name: '마탄연사', a: 'a_shot', b: 'a_bomb', fx: '147' },
    { id: 'a_c2', name: '화염나선', a: 'a_spiral', b: 'a_firewall', fx: '22' },
  ],
  lancer: [
    { id: 'l_c1', name: '월하반월', a: 'l_moon', b: 'l_halfmoon', fx: '20' },
    { id: 'l_c2', name: '환영유성', a: 'l_phantom', b: 'l_meteor', fx: '147' },
  ],
  monk: [
    { id: 'mk_c1', name: '붕권파동', a: 'mk_bung', b: 'mk_quake', fx: '25' },
    { id: 'mk_c2', name: '비연점혈', a: 'mk_smash', b: 'mk_pointblue', fx: '20' },
  ],
  magus: [
    { id: 'md_c1', name: '광폭마력구', a: 'md_sphere', b: 'md_frenzyexp', fx: '25' },
    { id: 'md_c2', name: '마령화살', a: 'md_arrow', b: 'md_spirit', fx: '144' },
  ],
  celestial: [
    { id: 'cl_c1', name: '염화비암', a: 'cl_boom', b: 'cl_ago', fx: '7' },
    { id: 'cl_c2', name: '삼족오찰나', a: 'cl_crow', b: 'cl_moment', fx: '52' },
  ],
  dokkaebi: [
    { id: 'dk_c1', name: '불꽃방망이', a: 'dk_wisp', b: 'dk_repel', fx: '7' },
    { id: 'dk_c2', name: '징벌걸기', a: 'dk_punish', b: 'dk_paddle', fx: '139' },
  ],
  reaper: [
    { id: 'rp_c1', name: '절혼영살', a: 'rp_cut', b: 'rp_shot', fx: '20' },
    { id: 'rp_c2', name: '회륜대영살', a: 'rp_spiral', b: 'rp_arrow', fx: '25' },
  ],
};

// ---------------------------------------------------------------- 정파·사파 파생 기술 (2026-12-11)
// 귀혼의 정파·사파처럼 같은 직업도 고른 쪽에 따라 기술이 갈라진다. 진영에 든 뒤 4차, 6차, 9차 승급(본진에서 받음)마다 그 진영의 주수 계열
// 기술 하나가 파생 기술로 바뀐다. 파생 기술은 바탕 기술의 자리를 잇고(pre), 바탕의 그림을 진영 빛깔로 쓴다(tint → s_<id>).
//   정파(정공): 넓게 치고 묶는다. 범위 +1칸(범위가 있는 기술) 또는 대상 +1, 피해 ×1.05, 맞은 몬스터 기절 0.6초(25%), 정공 여파 두 배.
//   사파(마공): 하나를 녹이고 피로 값을 치른다. 피해 ×1.5, 가장 강한 몬스터부터, 재사용 ×0.9, 시전마다 체력 1.5%, 혈흔 두 배와 흡혈.
// [바탕 기술, 파생 이름, 설명 끝말] 4차·6차·9차 순.
export const SIDE_DERIVE = {
  warrior: {
    jung: [['w_tiger', '백호정참', '앞을 넓게 베어 몬스터를 묶는다'], ['w_howl', '천호포효', '온 화면을 울리는 정파의 포효'], ['w_tarok', '천강광풍', '몸을 돌려 둘레를 넓게 휩쓴다']],
    sa: [['w_fly', '혈어검', '피를 먹인 검기가 가장 강한 몬스터를 노린다'], ['w_sword', '쇄혼혈무', '한 몬스터를 거듭 베어 피를 흘린다'], ['w_rush', '혈풍돌격', '피바람을 두르고 한 줄을 꿰뚫는다']],
  },
  rogue: {
    jung: [['r_dance', '청풍검무', '바람처럼 오가며 여럿을 벤다'], ['r_flysword', '정심어검', '바른 마음으로 날린 검이 여럿을 꿴다'], ['r_hidden', '천강참절', '보이지 않는 칼이 둘레를 넓게 끊는다']],
    sa: [['r_bolt', '혈뇌주', '독 묻은 구슬이 가장 강한 몬스터에 박힌다'], ['r_formless', '혈무형검', '보이지 않는 피의 칼'], ['r_shuriken', '흡혈십자수리검', '피를 빨아들이는 십자 수리검']],
  },
  mage: {
    jung: [['m_ice', '정빙주', '맑은 냉기가 둘레까지 얼린다'], ['m_frost', '천상한파', '하늘의 한기가 화면을 덮는다'], ['m_chain', '천뢰사슬', '벼락이 한 몬스터 더 건너뛴다']],
    sa: [['m_fire', '혈염주', '피로 지핀 불꽃이 가장 강한 몬스터를 태운다'], ['m_sammae', '마염진화', '마공의 삼매진화'], ['m_seonsim', '흑심단멸', '검은 마음으로 한 몬스터를 터뜨린다']],
  },
  poet: {
    jung: [['p_wave', '정기무참진', '바른 기운의 진이 넓게 퍼진다'], ['p_spirit', '천신의기원', '하늘의 기원이 더 크게 감싼다'], ['p_seongi', '천선전도', '선기의 물결이 더 멀리 간다']],
    sa: [['p_orb', '혈자무주', '피로 물든 구슬이 가장 강한 몬스터를 친다'], ['p_judge', '혈천벌', '하늘의 벌을 사파의 방식으로'], ['p_flash', '흑섬광', '검은 섬광이 한 몬스터를 꿰뚫는다']],
  },
  archer: {
    jung: [['a_bomb', '천강마탄', '터지는 자리가 한 칸 넓다'], ['a_storm', '천궁폭우', '화살비가 더 넓게 쏟아진다'], ['a_whirl', '정풍화우', '바른 바람의 화살비']],
    sa: [['a_spiral', '혈나선시', '피 먹은 화살이 한 줄을 꿰뚫는다'], ['a_rapid', '혈연사', '피 먹은 화살을 가장 강한 몬스터에 몰아친다'], ['a_inferno', '혈염마탄시', '핏빛 불화살']],
  },
  lancer: {
    jung: [['l_meteor', '천강유성창', '떨어지는 창이 한 칸 넓게 친다'], ['l_waves', '정기창파', '창의 물결이 여럿을 밀어낸다'], ['l_formless', '천강지창', '보이지 않는 창이 넓게 박힌다']],
    sa: [['l_moon', '혈월일섬', '핏빛 달 아래 한 줄을 벤다'], ['l_rush', '혈영쇄도', '그림자 창이 한 몬스터에 몰린다'], ['l_annihil', '혈룡사멸', '피의 용이 가장 강한 몬스터를 삼킨다']],
  },
  monk: {
    jung: [['mk_bung', '천강붕권', '바른 주먹이 앞을 넓게 친다'], ['mk_wolf', '정기낭아권', '이리의 이빨 같은 주먹이 여럿을 문다'], ['mk_kyokushin', '천강극진권', '한 줄을 꿰뚫는 정파의 극진']],
    sa: [['mk_pointblue', '사혈:기', '죽는 혈을 찔러 기를 끊는다'], ['mk_pointlight', '사혈:광', '죽는 혈을 찔러 빛을 터뜨린다'], ['mk_pointburst', '사혈:폭', '죽는 혈을 찔러 몸을 터뜨린다']],
  },
  magus: {
    jung: [['md_cross', '정기십자광선', '바른 기운의 십자 빛'], ['md_ray', '정기조사', '맑은 기운을 넓게 쏟는다'], ['md_stormfrenzy', '천강신장', '하늘의 기운을 여럿에게 내린다']],
    sa: [['md_frenzyexp', '혈폭기폭사', '피를 태워 기를 터뜨린다'], ['md_wave', '혈마파장', '피의 파장이 가장 강한 몬스터로 몰린다'], ['md_bust', '혈마대방출', '마공을 한꺼번에 쏟아낸다']],
  },
  celestial: {
    jung: [['cl_storm', '천강선풍', '하늘의 바람이 넓게 몰아친다'], ['cl_storm2', '천장폭풍', '천장군의 폭풍'], ['cl_crowfire', '천신삼족오', '삼족오가 한 몬스터 더 태운다']],
    // (2026-12-12 실측: 질주 계열 바탕(비암격·빙글번쩍)이 약해 천인 사파만 보스에서 정파보다 약했다 → 수호 계열의 피 빼앗는 기술로)
    sa: [['cl_claw', '혈룡조수', '피의 용의 발톱이 가장 강한 몬스터부터 할퀸다'], ['cl_blood2', '혈류폭탈', '가장 강한 몬스터의 피를 한꺼번에 빼앗는다'], ['cl_snake', '혈홍무기', '붉은 뱀이 가장 강한 몬스터를 문다']],
  },
  dokkaebi: {
    // (2026-12-12 실측: 괴성격·회전회오리는 몸 곁 한 칸이라 열두 칸 안에선 먼 기술이 먼저 쓰러뜨려 떼 피해가 0 → 넓은 기술로)
    jung: [['dk_flatten', '천지평탄', '온 화면을 고르게 짓누른다'], ['dk_wispexp', '천강귀화폭', '바른 기운의 도깨비불이 몬스터 떼 한가운데서 터진다'], ['dk_goldhit', '천금보화', '금은보화가 한 칸 더 넓게 쏟아진다']],
    sa: [['dk_punish', "일격필살'혈벌", '가장 강한 몬스터에 피의 벌'], ['dk_judgment', "일격필살'마벌", '마공을 실은 한 방'], ['dk_hamstring', '단근걸이', '힘줄을 끊어 쓰러뜨린다']],
  },
  reaper: {
    jung: [['rp_shot', '정혼살', '맑은 넋의 화살이 한 몬스터 더 맞힌다'], ['rp_arrow', '천혼대영살', '하늘의 넋이 넓게 떨어진다'], ['rp_burst', '천혼방출', '넋의 기운을 넓게 터뜨린다']],
    sa: [['rp_asura', '혈수라마검', '수라의 피 칼'], ['rp_wind', '혈풍일섬', '피바람 한 줄'], ['rp_phantom', '혈살극', '가장 강한 몬스터를 거듭 벤다']],
  },
};
// (사용자 2026-12-12 "천강광풍 색이 왜 이리 연해": 정파 금빛이 옅어 푸른 그림이 허옇게 바래 보였음 → 금빛을 짙게)
export const DERIVE_TINT = { jung: 'sepia(1) saturate(3.4) hue-rotate(-10deg) brightness(1) contrast(1.15)', sa: 'sepia(1) saturate(5) hue-rotate(-50deg) brightness(1.2) contrast(1.25)' };
// (사용자 2026-12-12 "혈풍돌격 너무 짜침, 이런 스킬 전수조사": 기술 160개 캡처에서 사파 파생 13개가 하위권. 붉은 빛이 어두워(밝기 0.85) 갈색 땅에
//  묻혔고 크기도 바탕의 1.1배뿐이라, 사파는 밝은 핏빛에 1.35배)
export const DERIVE_K = {
  jung: { dmg: 1.3, cd: 1, stun: 0.25, stunSec: 0.6, rider: 2 },
  sa: { dmg: 1.45, cd: 0.9, hpCost: 0.015, rider: 2, leech: 0.03, minion: 0.7 }, // (2026-12-12 실측: ×1.5, ×1.3에도 떼에서 정파와 같거나 앞섬 → ×1.2, 진영 피해 +10%도 뺌. 광역기 바탕의 사파 파생(혈룡사멸, 사혈)이 떼 피해의 절반을 넘어 minion: 졸개에겐 70%)
};
// 직업별 진영 빛깔 (2026-12-17 사용자 "정사 스킬 구분이 안 돼, 색도 귀혼처럼 명확히"): 위 DERIVE_TINT 는 둘 다 세피아에서 돌린 따뜻한 빛이라
// 더하기로 그리는 연 그림(검기, 섬광)에선 정파 금빛과 사파 핏빛이 모두 누런 흰빛으로 보였다. 밝기를 낮춘 뒤 물들여 다시 밝히면 더해져도
// 색이 남는다: 정파 청백, 사파 진홍. 여기 든 직업만 (전사 먼저)
export const DERIVE_TINT_CLS = {
  warrior: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (도적 2026-12-17: 전사와 같이 정파 청백, 사파 진홍. 보랏빛 쪽으로 돌린 자홍도 해 봤으나 더하기 그림에서 분홍으로 떠 화산 매화의 빛과 붙었다)
  rogue: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (무사, 격투가, 마도사 2026-12-18: 셋 다 바탕 그림이 금빛이라 정파 금빛 물들임이 바탕과 같아 보였다 → 전사와 같이 정파 청백, 사파 진홍)
  lancer: { jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)', sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)' },
  monk: { jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)', sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)' },
  magus: { jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)', sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)' },
  // (궁사 2026-12-18: 같은 짝. 점창 후예사일의 해와 오독문 만고독시의 독빛은 제 빛이라 그대로)
  archer: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (도사 2026-12-18: 같은 짝. 아미 불광보조의 금빛 연꽃은 불광이라는 제 빛이라 물들이지 않음)
  poet: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (주술사 2026-12-18: 정파 얼음과 벼락은 청백, 사파 마염은 진홍. 직업 빛이 따로 없어 전사와 같은 짝이 바로 갈린다)
  mage: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (천인 2026-12-18: 바탕 그림이 불꽃과 번개의 금빛이라 옛 정파 금빛이 바탕과 붙고, 사파 핏빛과도 둘 다 누렇게 떴다. 전사와 같이 청백, 진홍)
  celestial: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (도깨비 2026-12-18: 정파 셋이 모두 금빛 덩어리로 보였다. 전사와 같이 청백, 진홍)
  dokkaebi: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
  // (차사 2026-12-18: 정파 금빛이 영기방출의 금빛과 붙었다. 차사의 절섬, 점창 사양무광이 푸른 빛이라 정파 청백이 그 결과 이어진다. 사파 진홍)
  reaper: {
    jung: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    sa: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  },
};
const DERIVE_TIERS = [4, 6, 9], JUNG_AREA_K = 0.6;
export const DERIVED = {}; // 파생 id → { base, side, tier }
for (const [cls, sides] of Object.entries(SIDE_DERIVE)) {
  for (const [side, list] of Object.entries(sides)) {
    list.forEach(([base, name, line], i) => {
      const b = SKILLS[base];
      if (!b) return;
      const id = `${base}_${side}`, K = DERIVE_K[side], tier = DERIVE_TIERS[i];
      const d = { ...b, cls, name, promo: Math.max(tier, b.promo || 0), pre: [base], derive: side, base, tint: (DERIVE_TINT_CLS[cls] || DERIVE_TINT)[side], fxk: (b.fxk || 1) * (side === 'sa' ? 1.35 : 1.1) };
      delete d.names; delete d.up; delete d.evolved; delete d.fxs; delete d.modern; delete d.yeon;
      d.fx = b.fxs ? b.fxs[b.fxs.length - 1] : b.fx;
      // 그림 배치 (2026-12-12 사용자: 색만이 아니라 배치도 바꿔 파생답게): 정파는 펼침(좌우로 비스듬히 한 번 더)·여운(같은 자리에 크고 옅게 한 박자 늦게),
      // 사파는 엇베기(뒤집힌 그림이 엇갈려 겹침)·연격(작아지며 세 번 거듭). 9차 파생은 둘 다. game.js deriveLay
      d.lay = side === 'jung' ? ['fan', 'echo', 'fan echo'][i] : ['cross', 'stack', 'cross stack'][i];
      d.req = Math.max(b.req || 1, tier * 3);
      if (d.dmg) d.dmg = +(b.dmg * K.dmg).toFixed(1);
      if (d.cd) d.cd = +(b.cd * K.cd).toFixed(2);
      if (side === 'jung') {
        // (2026-12-12 실측: 범위 +1 은 넓이로 2.8배(반경 1→2), 피해 ×1.3 과 겹쳐 떼에 바탕의 3.6배 — 천강마탄·천혼방출이 9차를 몇 배 앞섬.
        //  범위가 느는 정파 파생은 한 번의 피해를 ×0.6: 떼에 약 2.2배, 하나에 0.8배)
        if (b.radius > 0) { d.radius = b.radius + 1; d.dmg = +(d.dmg * JUNG_AREA_K).toFixed(1); } else if ((b.count || 1) > 1 || b.kind === 'spell' || b.kind === 'chain') d.count = (b.count || 1) + 1;
        else d.dmg = +(d.dmg * 1.1).toFixed(1);
      } else {
        d.strongest = true;
        if ((b.radius || 0) >= 2) d.radius = b.radius - 1;
      }
      d.desc = `${side === 'jung' ? '정파' : '사파'} 파생 기술 (${b.name}). ${line}. `
        + (side === 'jung' ? `범위나 대상이 늘고, 맞은 몬스터를 ${Math.round(K.stun * 100)}%로 기절시키며 정공 여파가 두 배다`
          : `피해 ×${K.dmg}(졸개에겐 ${Math.round(K.dmg * K.minion * 100)}%), 가장 강한 몬스터부터 노리고, 시전마다 체력 ${K.hpCost * 100}%를 치르며 혈흔 두 배에 준 피해의 ${K.leech * 100}%를 빨아들인다`);
      SKILLS[id] = d;
      DERIVED[id] = { base, side, tier };
    });
  }
}
// 정사의 결 (2026-12-17 사용자 "전사 기준으로 정사 스킬이 구분이 안 돼. 돌진에서 방어기 이런 식으로"): 짝이 되는 파생은 유형부터 다르게.
// 정파는 버티고 누른다(수호, 제압): 베고 나서 몸을 지키고(selfShield 초 동안 받는 피해 반), 화면을 눌러 묶는다.
// 사파는 파고들어 빼앗는다(돌진, 흡혈, 광폭): 뛰어들어 베고, 피를 빨고(leech: 준 피해의 몫, 한 번에 체력 2%까지), 끝나면 몸이 달아오른다(rage 초 동안 가속).
// every: 몸을 지키거나 다는 것은 그 초에 한 번 (재사용이 짧은 기술이면 늘 걸려 있어서)
// type 은 기술 창 꼬리표, line 은 설명의 앞말. 피해는 바뀐 유형에서 전체 기여가 비슷하게. 영웅과 AI(war.js castSkill) 같은 정의.
// 유형별 진영 빛 (2026-12-18 사용자 "정사가 청백 진홍 둘뿐이라 단조롭다, 금빛도 좋고 같은 계열 안에서 다채롭게"): 정파는 밝고 맑은 빛, 사파는 어둡고 탁한 빛.
// SIDE_STYLE 의 tint 로 기술마다 덮는다 (없으면 직업 바탕 DERIVE_TINT_CLS). 한 기술 안에서도 그림마다 다른 빛: tints: { fx2, fxHit, fxCast, fxAfter … : 빛 }
// (game.js 부팅 때 그 그림의 물들인 별칭을 만들고, 처음 쓸 때 castNow 가 모두 일꾼에서 미리 물들인다). 정파: 청백 제압 빙결, 금빛 수호 천벌, 옥빛 정화 치유, 하늘빛 견제 바람, 은백 비검 검기.
// 사파: 진홍 흡혈 출혈, 자흑 저주 마공, 독록 독, 주황 광폭 작열, 흑적 암살
export const SIDE_PALETTE = {
  청백: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
  금빛: 'grayscale(1) brightness(0.4) sepia(1) saturate(5) hue-rotate(-5deg) brightness(1.85)', // (밝은 곳이 레몬빛으로 바래던 것을 짙은 금빛으로: 붉은빛이 먼저 차고 초록이 덜 차게)
  옥빛: 'grayscale(1) brightness(0.6) sepia(1) saturate(5) hue-rotate(95deg) brightness(1.8)', // (2026-12-18 하늘빛을 물빛으로 옮기며 옥빛도 푸른 기를 빼 옥색으로)
  하늘빛: 'grayscale(1) brightness(0.55) sepia(1) saturate(7) hue-rotate(135deg) brightness(2)', // (전엔 청백과 같은 하늘색이라 더하기 그림에서 둘이 같아 보였다: 물빛 쪽으로)
  은백: 'grayscale(1) brightness(0.7) sepia(0.4) saturate(2) hue-rotate(180deg) brightness(1.9)',
  진홍: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
  자흑: 'grayscale(1) brightness(0.45) sepia(1) saturate(12) hue-rotate(235deg) brightness(1.05) contrast(1.2)',
  독록: 'grayscale(1) brightness(0.45) sepia(1) saturate(10) hue-rotate(55deg) brightness(1.05) contrast(1.2)',
  주황: 'grayscale(1) brightness(0.5) sepia(1) saturate(14) hue-rotate(-12deg) brightness(1.2) contrast(1.15)',
  흑적: 'grayscale(1) brightness(0.3) sepia(1) saturate(18) hue-rotate(-35deg) brightness(0.9) contrast(1.4)',
};
const SP = SIDE_PALETTE;
// (2026-12-18 사용자 "전사 포효를 파랗게 한 것처럼 그림과 색이 안 맞는 게 있다, 다 검토해"): 빛은 그림이 그리는 것을 따른다.
// 포효와 터지는 화약은 금빛(사자후, 불꽃), 바람과 소용돌이는 청백이나 물빛(하늘빛), 별똥과 화살비는 은백, 물결은 청백, 땅울림은 은백 먼지.
// 바꾼 것: 천호진악 청백→금빛, 천강호신풍 금빛→청백, 천강마탄 (직업 청백)→금빛, 천궁폭우 하늘빛→은백, 정풍화우 금빛→하늘빛,
// 천강유성창 청백→은백, 정기창파 하늘빛→청백, 천지평탄 청백→은백
// (전사, 도적, 무사, 격투가, 마도사, 주술사, 도사 2026-12-18 사용자 "정사가 파랑 적색뿐, 금빛도 좋고 같은 계열 안에서 여러 빛으로, 단색일 필요도 없다"):
// (천인, 도깨비도 같이.) 한 직업의 정파 셋, 사파 셋이 서로 다른 빛이 되게 유형대로 나눴다. 수호 방패, 타격 그림은 tints 로 같은 진영의 다른 빛. 흑적은 더하기 그림에서 분홍으로 떠 보통 그림에만
export const SIDE_STYLE = {
  w_tiger_jung: { tint: SP.은백, tints: { guardFx: SP.금빛 }, name: '백호수호참', type: '수호', selfShield: 2, every: 8, guardFx: 'k_w_lion', line: '정면을 크게 벤 뒤 백호의 방패로 몸을 감싸 2초 동안 받는 피해가 반으로 준다(8초에 한 번)' },
  w_howl_jung: { tint: SP.금빛, tints: { fxHit: SP.은백 }, name: '천호진악', type: '제압', stun: 0.5, dmgK: 0.9, line: '포효가 몸에서 물결처럼 퍼져 화면의 몬스터를 치고 0.5초 동안 얼어붙게 한다. 멀어질수록 약하다' },
  w_tarok_jung: { tint: SP.청백, tints: { fxHit: SP.하늘빛, fxCast: SP.은백, guardFx: SP.금빛 }, name: '천강호신풍', type: '수호', selfShield: 2.4, every: 6, guardFx: 'k_w_lion', line: '몸을 돌려 둘레 두 칸을 여덟 번 휩쓸고, 도는 동안 받는 피해가 반으로 준다' },
  w_fly_sa: { tint: SP.흑적, tints: { fx2: SP.진홍 }, name: '혈랑돌격', type: '돌진', kind: 'charge', ck: 'nova', range: 5, radius: 1, cdK: 1.25, fx: 'k_w_rush', fx2: 'k_w_talm', strongest: false, line: '앞의 몬스터에게 피를 끓여 뛰어들고, 내려선 곳 둘레 한 칸을 벤다. 뛰어들며 0.4초 동안 피해를 입지 않는다' },
  w_sword_sa: { tint: SP.진홍, name: '쇄혼흡혈무', type: '흡혈', leech: 0.12, line: '파고들며 한 몬스터를 거듭 베고, 준 피해의 12%를 빨아들인다' },
  w_rush_sa: { tint: SP.주황, tints: { fxAfter: SP.진홍 }, type: '광폭', rage: 1.5, every: 10, dmgK: 0.9, line: '피바람을 두르고 한 줄을 꿰뚫은 뒤 광폭해져 1.5초 동안 모든 기술이 빨리 돈다(10초에 한 번)' },
  // 도적 (2026-12-17 사용자 "도적도 같은 방식으로"): 바탕이 정파는 셋 다 날아드는 검무(blink), 사파는 던지는 암기라 짝끼리도, 같은 진영 안에서도 결이 같았다.
  // 정파 도적은 거리를 두고 누른다(견제, 비검, 제압): 치고 빠지고, 선 자리에서 검을 날려 묶고, 둘레를 끊어 묶는다.
  // 사파 도적은 숨어 들어가 빼앗는다(독, 암살, 흡혈): 독을 심고, 가장 강한 몬스터 등 뒤로 숨어 들어 목을 긋고, 피를 빤다.
  // back: 벤 뒤 처음 선 칸으로 물러남, assassin: 가장 강한 몬스터의 등 뒤로, dot/dotSec/dotK: 맞은 몬스터에 상태이상 (game.js blink, spell)
  r_dance_jung: { tint: SP.하늘빛, type: '견제', back: true, slow: 1.5, line: '바람처럼 날아들어 네 번 베고 곧장 처음 선 자리로 물러난다. 베인 몬스터는 1.5초 동안 느려진다' },
  r_flysword_jung: { tint: SP.은백, tints: { fxHit: SP.청백 }, type: '비검', kind: 'spell', range: 6, stun: 0.6, fxShot: 'sx_kunai', shotRot: 0, fxHit: 'k_r_flysword', line: '선 자리에서 검 셋을 날려 몬스터 셋에 꽂고, 꽂힌 몬스터를 0.6초 동안 그 자리에 묶는다' },
  r_hidden_jung: { tint: SP.청백, tints: { fxCast: SP.은백 }, type: '제압', kind: 'nova', radius: 2, stun: 0.5, dmgK: 1.6, cdK: 1.6, fxHit: 'k_r_dance', line: '보이지 않는 칼이 몸 둘레 두 칸을 한꺼번에 끊고 0.5초 동안 묶는다' },
  r_bolt_sa: { tint: SP.독록, type: '독', dot: 'poison', dotSec: 4, dotK: 1.6, dmgK: 0.85, fxAfter: 'g_poison_green', afterScale: 0.6, line: '독 묻은 구슬을 가장 강한 몬스터에 박아 4초 동안 짙은 독이 돈다' },
  r_formless_sa: { tint: SP.흑적, tints: { fxCast: SP.자흑 }, type: '암살', kind: 'blink', assassin: true, range: 5, count: 1, dot: 'bleed', dotSec: 4, dmgK: 2.2, fx: 'k_u_r_backhit', fxCast: 'k_r_stealth', line: '모습을 감추고 다섯 칸 안 가장 강한 몬스터의 등 뒤로 숨어 들어 목을 긋는다. 보스가 아니면 4초 동안 피를 흘린다' },
  r_shuriken_sa: { tint: SP.진홍, tints: { fxAfter: SP.자흑 }, type: '흡혈', leech: 0.12, line: '피를 빨아들이는 십자 수리검이 가장 강한 몬스터 둘과 그 상하좌우를 치고, 준 피해의 12%를 빨아들인다' },
  // 무사 (2026-12-18): 정파는 창으로 막고 누른다(제압, 격퇴, 수호), 사파는 찔러 피를 내고 빼앗는다(출혈, 광폭, 흡혈).
  // 4차 유성창 대 월하일섬, 6차 만경창파 대 환영쇄도, 9차 무형지창 대 화룡사멸: 짝끼리 유형이 다르다
  l_meteor_jung: { tint: SP.은백, type: '제압', stun: 0.6, line: '유성처럼 창을 내리꽂아 대상 둘레 두 칸을 치고 0.6초 동안 묶는다' },
  l_waves_jung: { tint: SP.청백, type: '격퇴', slow: 2, line: '창의 물결로 앞쪽 몬스터 아홉을 밀쳐 내고 2초 동안 느리게 한다' },
  l_formless_jung: { tint: SP.금빛, tints: { fxHit: SP.청백 }, type: '수호', selfShield: 2.4, every: 6, guardFx: 'k_l_guard', guardScale: 2.2, line: '형체 없는 창을 대상 둘레 세 칸에 박아 3초 동안 느리게 하고, 창벽을 둘러 2.4초 동안 받는 피해가 반으로 준다(6초에 한 번)' },
  l_moon_sa: { tint: SP.흑적, type: '출혈', dot: 'bleed', dotSec: 4, line: '핏빛 창끝이 한 줄 세 칸을 꿰찌르고, 찔린 몬스터는 4초 동안 피를 흘린다(보스 제외)' },
  l_rush_sa: { tint: SP.주황, type: '광폭', rage: 1.5, every: 10, dmgK: 0.9, line: '그림자 창과 함께 앞 다섯 칸을 꿰뚫고 나간 뒤 광폭해져 1.5초 동안 모든 기술이 빨리 돈다(10초에 한 번)' },
  l_annihil_sa: { tint: SP.진홍, tints: { fxHit: SP.주황 }, type: '흡혈', leech: 0.12, line: '피의 용 셋이 가장 강한 몬스터들과 그 둘레를 삼키고, 준 피해의 12%를 빨아들인다' },
  // 격투가: 정파는 바른 주먹으로 버티고 누른다(수호, 제압, 격퇴), 사파는 죽는 혈을 찔러 빼앗는다(파혈, 흡혈, 광폭)
  mk_bung_jung: { tint: SP.금빛, type: '수호', selfShield: 1.5, every: 8, guardFx: 'k_mk_diamond', guardScale: 1.7, line: '바른 주먹으로 곁의 몬스터를 치고, 금강의 기로 몸을 감싸 1.5초 동안 받는 피해가 반으로 준다(8초에 한 번)' },
  mk_wolf_jung: { tint: SP.청백, type: '제압', stun: 0.5, line: '이리의 이빨 같은 연타로 앞쪽 몬스터 여섯을 치고 0.5초 동안 묶는다' },
  mk_kyokushin_jung: { tint: SP.하늘빛, tints: { fxHit: SP.은백 }, type: '격퇴', slow: 2, line: '극에 이른 주먹으로 앞 여섯 칸을 뚫고 나가며 몬스터를 옆으로 밀쳐 내고 2초 동안 느리게 한다' },
  mk_pointblue_sa: { tint: SP.자흑, type: '파혈', stun: 0, curse: 4, dmgK: 0.85, line: '몬스터 둘의 죽는 혈을 찔러 4초 동안 받는 피해가 40% 는다' },
  mk_pointlight_sa: { tint: SP.진홍, type: '흡혈', leech: 0.12, line: '가장 강한 몬스터의 혈을 찔러 둘레에 기를 터뜨리고, 준 피해의 12%를 빨아들인다' },
  mk_pointburst_sa: { tint: SP.주황, type: '광폭', rage: 1.5, every: 10, line: '가장 강한 몬스터 둘의 혈을 터뜨려 그 둘레를 기절시킨 뒤 광폭해져 1.5초 동안 모든 기술이 빨리 돈다(10초에 한 번)' },
  // 마도사: 정파는 맑은 기운으로 묶고 지킨다(제압, 속박, 수호), 사파는 피와 광폭기로 빼앗는다(흡혈, 광폭, 저주)
  md_cross_jung: { tint: SP.청백, type: '제압', stun: 0.5, line: '십자로 뻗는 맑은 빛이 대상과 그 상하좌우를 꿰뚫고 0.5초 동안 묶는다' },
  md_ray_jung: { tint: SP.옥빛, tints: { fxHit: SP.하늘빛 }, type: '속박', slow: 2.5, line: '맑은 기운이 대상 둘레 세 칸에 쏟아져 2.5초 동안 느리게 한다' },
  md_stormfrenzy_jung: { tint: SP.금빛, tints: { fxHit: SP.하늘빛 }, type: '수호', selfShield: 2.4, every: 6, guardFx: 'k_md_amulet', guardScale: 1.7, line: '하늘의 신장이 몬스터 셋과 그 둘레를 내리치고, 보호부가 몸을 감싸 2.4초 동안 받는 피해가 반으로 준다(6초에 한 번)' },
  md_frenzyexp_sa: { tint: SP.진홍, type: '흡혈', leech: 0.12, line: '피를 태운 광폭기를 터뜨려 둘레 한 칸을 밀쳐 내고, 준 피해의 12%를 빨아들인다' },
  md_wave_sa: { tint: SP.주황, type: '광폭', rage: 1.5, every: 10, dmgK: 0.9, line: '피의 파장이 둘레 한 칸을 친 뒤 광폭해져 1.5초 동안 모든 기술이 빨리 돈다(10초에 한 번)' },
  md_bust_sa: { tint: SP.자흑, type: '저주', curse: 4, dmgK: 0.65, line: '광폭기를 가장 강한 몬스터 둘에게 한꺼번에 쏟아붓고, 4초 동안 받는 피해가 40% 는다' },
  // 주술사 (2026-12-18): 정파는 얼음과 벼락으로 묶고 지킨다(빙결, 수호, 제압), 사파는 마염으로 태우고 빼앗고 저주한다(작열, 흡혈, 저주).
  // 정파 얼음이 금빛으로 물들어 불처럼 보이던 것을 청백으로. hex: 몰린 곳이 아니라 가장 강한 몬스터에서 터지고 저주가 그 초만큼 남는다 (game.js detonate)
  m_ice_jung: { tint: SP.청백, type: '빙결', radius: 1, stun: 0.7, dmgK: 0.3, line: '맑은 얼음덩이가 떨어져 몬스터와 둘레 한 칸을 함께 치고 0.7초 동안 얼린다' },
  m_frost_jung: { tint: SP.은백, tints: { fxHit: SP.청백, guardFx: SP.금빛 }, type: '수호', selfShield: 2.5, guardFx: 'k_rp_barrier', dmgK: 0.85, line: '하늘의 한기가 화면의 몬스터마다 얼음을 떨구고, 몸에 얼음 갑옷이 둘러 2.5초 동안 받는 피해가 반으로 준다' },
  m_chain_jung: { tint: SP.금빛, tints: { fxCast: SP.청백 }, type: '제압', stun: 1, line: '벼락이 몬스터 여섯을 건너뛰며 치고, 맞은 몬스터마다 1초 동안 저리게 묶는다' },
  m_fire_sa: { tint: SP.주황, type: '작열', dot: 'burn', dotSec: 4, dotK: 1.5, dmgK: 0.8, fxAfter: 'h_hit_fire', afterScale: 0.5, line: '피로 지핀 불덩이가 가장 강한 몬스터에 박혀 4초 동안 몸을 태운다' },
  m_sammae_sa: { tint: SP.진홍, type: '흡혈', leech: 0.12, line: '마공의 삼매진화가 상하좌우 네 줄을 태우며 지나고, 준 피해의 12%를 빨아들인다' },
  // 도사 (2026-12-18): 치유사답게 정파는 묶고 지키고 씻는다(제압, 수호, 정화), 사파는 빨고 저주하고 독을 심는다(흡혈, 저주, 독).
  // shieldT: 기원이 몸을 지키는 초 (game.js heal), selfShield 는 같은 것을 AI 몸에 (war.js castSkill). mend: 물결에 맞은 몬스터 하나마다 채우는 체력 몫 (game.js wave)
  p_wave_jung: { tint: SP.청백, tints: { fxHit: SP.하늘빛 }, type: '제압', stun: 0.6, dmgK: 0.85, line: '바른 기운의 진이 몸 둘레 두 칸에 펼쳐져 몬스터를 치고 0.6초 동안 묶는다' },
  p_spirit_jung: { tint: SP.금빛, type: '수호', shieldT: 3, selfShield: 3, line: '하늘의 기원이 체력을 채우고 몸을 감싸 3초 동안 받는 피해가 반으로 준다' },
  // (천선전도 2026-12-18 사용자 "물방울 그림이 화면을 덮고 끈적해 보인다": 작은 물방울(62px)을 열세 칸에 맞추려 5×5로 깔아 화면이 초록 방울 판이 됐다.
  //  고리 그림(마도사 파장, sx_ring)을 열세 칸으로 키워 보니 첫 칸들이 꽉 찬 원이라 다시 화면을 덮었다. 큰 그림 한 장 대신 물방울은 몸에 작게 한 번,
  //  여덟 갈래로 물결과 함께 범위 끝(네 모서리까지)으로 퍼지고, 물결 앞머리는 옥빛 고리 셋이 둘, 넷, 여섯 칸에. 방울 끝, 고리 끝 = 맞는 끝)
  p_seongi_jung: { tint: SP.옥빛, type: '정화', waveDrop: 'k_u_p_bubble', waveRing: '170,255,215', push: 2, mend: 0.005, dmgK: 0.85, line: '맑은 선기의 물결이 여섯 칸까지 퍼지며 몬스터를 두 칸 밀어내고, 맞은 몬스터 하나마다 체력을 0.5%씩 채운다(열까지)' },
  p_orb_sa: { tint: SP.진홍, type: '흡혈', leech: 0.12, line: '피로 물든 구슬이 가장 강한 몬스터를 치고, 준 피해의 12%를 빨아들인다' },
  p_judge_sa: { tint: SP.자흑, tints: { fxHit: SP.진홍 }, type: '저주', curse: 5, dmgK: 0.6, line: '하늘의 벌을 비틀어 몬스터 셋과 그 둘레 한 칸에 떨어뜨리고, 맞은 몬스터에 5초 동안 저주를 남겨 받는 피해를 늘린다' },
  p_flash_sa: { tint: SP.독록, tints: { fxCast: SP.자흑, fxHit: SP.자흑 }, type: '독', dot: 'poison', dotSec: 4, dotK: 1.6, line: '검은 섬광이 가장 강한 몬스터 둘을 꿰뚫고 4초 동안 짙은 독을 심는다' },
  // 궁사 (2026-12-18): 바탕이 정파는 셋 다 둘레를 치는 폭발과 화살비, 사파는 셋 다 한 줄 꿰뚫기라 같은 진영 안에서 결이 같았다.
  // 정파 궁사는 멀리서 누르고 버틴다(제압, 견제, 수호), 사파 궁사는 꿰고 몰아치고 빼앗는다(출혈, 광폭, 흡혈)
  a_bomb_jung: { type: '제압', tint: SP.금빛, stun: 0.5, line: '터지는 화살이 몬스터 곁에 떨어져 다섯 칸 네모를 날리고 0.5초 동안 묶는다' },
  a_storm_jung: { type: '견제', slow: 2.5, tint: SP.은백, tints: { fx2: SP.청백 }, line: '화살비가 몬스터가 몰린 아홉 칸 네모에 쏟아지고, 맞은 몬스터는 2.5초 동안 느려진다' },
  a_whirl_jung: { type: '수호', tint: SP.하늘빛, tints: { fxHit: SP.청백, guardFx: SP.금빛 }, selfShield: 2, every: 6, guardFx: 'k_l_guard', line: '바른 바람의 화살비가 일곱 칸 네모를 휩쓸고, 바람이 몸을 둘러 2초 동안 받는 피해가 반으로 준다(6초에 한 번)' },
  a_spiral_sa: { type: '출혈', tints: { fxHit: SP.흑적 }, dot: 'bleed', dotSec: 5, dmgK: 0.85, line: '피 먹은 나선 화살이 한 줄을 꿰뚫고, 꿰인 몬스터마다 5초 동안 피를 흘린다(보스 제외)' },
  a_rapid_sa: { type: '광폭', tint: SP.주황, rage: 1.5, every: 8, dmgK: 0.95, line: '가장 강한 몬스터에 피 먹은 화살을 몰아친 뒤 몸이 달아 1.5초 동안 모든 기술이 빨리 돈다(8초에 한 번)' },
  a_inferno_sa: { type: '흡혈', leech: 0.12, line: '핏빛 불화살이 여덟 칸을 꿰뚫고, 준 피해의 12%를 빨아들인다' },
  m_seonsim_sa: { tint: SP.자흑, type: '저주', hex: 6, dmgK: 0.55, line: '가장 강한 몬스터에 검은 저주를 심어 그 몸과 둘레 한 칸에서 터뜨리고, 저주는 6초 동안 남아 받는 피해를 늘린다. 몸에 걸린 상태이상이 많을수록 세다' },
  // 천인 (2026-12-18 사용자 "나머지 직업도 정사 스킬 구분"): 정파 셋이 모두 떨어뜨리는 술법(strike)이고 4차 천강선풍과 6차 천장폭풍은
  // 같은 불가살이 소용돌이라 한 기술로 보였다. 정파 천인은 하늘의 질서(결계, 수호, 천벌): 바람을 그 자리에 묶어 두고, 폭풍을 몸에 두르고,
  // 하늘의 불기둥으로 누른다. 사파 천인은 피(출혈, 흡혈, 저주): 뛰어들어 할퀴어 피를 흘리게 하고, 피를 빨고, 붉은 뱀의 저주를 건다.
  // (dotSec/dotK: game.js tkAfflict 도 그 기술의 몫으로)
  cl_storm_jung: { tint: SP.하늘빛, type: '결계', slow: 2, line: '하늘 바람이 몬스터 자리에 머물러 둘레 세 칸을 거듭 휩쓸고, 안의 몬스터를 2초 동안 느리게 한다' },
  cl_storm2_jung: { tint: SP.은백, tints: { guardFx: SP.금빛 }, guardScale: 1.5, type: '수호', kind: 'nova', radius: 2, dmgK: 4, selfShield: 2.5, every: 6, guardFx: 'k_cl_defense', line: '천장군의 폭풍을 몸에 둘러 둘레 두 칸을 휩쓸고, 2.5초 동안 받는 피해가 반으로 준다(6초에 한 번)' },
  cl_crowfire_jung: { tint: SP.금빛, tints: { fxAfter: SP.은백 }, type: '천벌', stun: 0.5, line: '하늘의 흰 불기둥이 몬스터 셋에 내리꽂혀 둘레 두 칸을 태우고 0.5초 동안 묶는다' },
  cl_claw_sa: { tint: SP.흑적, type: '출혈', stun: 0, dot: 'bleed', dotSec: 4, dotK: 1.5, line: '피의 용 발톱으로 몬스터에서 몬스터로 뛰어들며 셋을 할퀴고, 보스가 아니면 4초 동안 피를 흘린다' },
  cl_blood2_sa: { tint: SP.진홍, type: '흡혈', leech: 0.12, line: '몬스터 셋의 피를 한꺼번에 빼앗고, 준 피해의 12%를 더 빨아들인다' },
  cl_snake_sa: { tint: SP.자흑, tints: { fxCast: SP.진홍, fxAfter: SP.독록 }, type: '저주', curse: 3, dmgK: 0.75, dot: 'poison', dotSec: 4, fxAfter: 'g_poison_green', afterScale: 0.6, line: '검은 저주의 뱀이 몬스터 셋을 물어 3초 동안 저주를 걸고(받는 피해 1.4배) 4초 동안 독을 퍼뜨리며 느리게 한다' },
  // 도깨비 (2026-12-18): 사파 셋이 모두 한 몬스터를 내리찍는 일격(strike)이라 같은 기술로 보였고, 정파도 셋이 금빛 덩어리였다.
  // 정파 도깨비는 호걸의 힘(제압, 견제, 수호): 땅을 울려 묶고, 도깨비불로 막아 세우고, 도깨비불 고리로 몸을 지킨다.
  // 사파 도깨비는 괴력의 폭주(광폭, 돌진, 출혈): 내리친 뒤 달아오르고, 뛰어들어 짓찧고, 힘줄을 끊어 피를 흘리게 한다.
  dk_flatten_jung: { tint: SP.은백, type: '제압', line: '방망이로 땅을 내리쳐 몸에서 퍼지는 울림이 화면의 몬스터를 치고 0.5초 동안 묶는다' },
  dk_wispexp_jung: { tint: SP.옥빛, type: '견제', slow: 2, dmgK: 1.5, line: '바른 기운의 도깨비불이 몬스터 둘의 자리에서 터져 둘레 두 칸을 태우고, 2초 동안 느리게 한다' },
  dk_goldhit_jung: { tint: SP.금빛, tints: { fxCast: SP.은백, guardFx: SP.하늘빛 }, guardScale: 1.6, type: '수호', selfShield: 2.5, every: 8, guardFx: 'k_dk_body', line: '금은보화가 몬스터 셋과 둘레 두 칸에 쏟아지고, 도깨비불 고리가 몸을 감싸 2.5초 동안 받는 피해가 반으로 준다(8초에 한 번)' },
  dk_punish_sa: { tint: SP.주황, type: '광폭', rage: 1.5, every: 10, dmgK: 0.9, line: '가장 강한 몬스터에 피의 벌을 내리친 뒤 광폭해져 1.5초 동안 모든 기술이 빨리 돈다(10초에 한 번)' },
  dk_judgment_sa: { tint: SP.흑적, tints: { fx2: SP.진홍 }, type: '돌진', kind: 'charge', ck: 'nova', range: 5, radius: 1, dmgK: 2.2, fx2: 'k_dk_judgment', strongest: false, line: '앞의 몬스터에게 뛰어들어 방망이로 짓찧고, 내려선 곳 둘레 한 칸을 친다. 뛰어들며 0.4초 동안 피해를 입지 않는다' },
  dk_hamstring_sa: { tint: SP.진홍, tints: { fxHit: SP.자흑 }, type: '출혈', slow: 2, dot: 'bleed', dotSec: 4, dotK: 1.5, line: '몬스터 둘의 힘줄을 끊어 둘레 한 칸과 함께 2초 동안 느리게 하고, 보스가 아니면 4초 동안 피를 흘리게 한다' },
  // 차사 (2026-12-18): 정파 셋이 모두 금빛으로 떨어지는 넋 술법이고, 사파는 베기, 일섬, 살극이 모두 붉은 칼이라 결이 흐렸다.
  // 정파 차사는 넋을 인도하는 저승의 법(속박, 수호, 제압): 넋의 족쇄로 붙잡고, 영기의 벽으로 지키고, 넋을 터뜨려 묶는다.
  // 사파 차사는 넋을 빼앗는 마도(흡혼, 돌진, 광폭): 베어 넋과 피를 빨고, 핏빛 일섬으로 뛰어들고, 살극 뒤 살기가 달아오른다.
  rp_shot_jung: { type: '속박', slow: 2.5, bind: 0.5, dmgK: 1.1, line: '맑은 넋의 화살이 몬스터 셋을 꿰어 2.5초 동안 느리게 붙잡는다. 광역기를 모으는 보스는 묶여 끊긴다' },
  rp_arrow_jung: { type: '수호', selfShield: 2, every: 8, dmgK: 1.1, guardFx: 'k_rp_barrier', line: '하늘의 넋이 몬스터 둘의 둘레 두 칸에 떨어지고, 영기의 벽이 몸을 감싸 2초 동안 받는 피해가 반으로 준다(8초에 한 번)' },
  rp_burst_jung: { type: '제압', stun: 0.5, curse: 0, dmgK: 2.1, line: '넋의 기운이 몬스터 셋의 둘레 두 칸에서 터져 0.5초 동안 묶는다' },
  rp_asura_sa: { type: '흡혼', leech: 0.12, line: '수라의 피 칼로 앞을 크게 베어 몬스터 여섯을 치고, 준 피해의 12%를 빨아들인다' },
  rp_wind_sa: { type: '돌진', dash: true, dmgK: 2.2, line: '피바람 한 줄을 그으며 앞의 몬스터 곁으로 뛰어들고, 지나는 다섯 칸을 벤다' },
  rp_phantom_sa: { type: '광폭', rage: 1.5, every: 10, dmgK: 0.9, line: '무적으로 몬스터 사이를 네 번 건너 베며 살기가 달아올라 1.5초 동안 모든 기술이 빨리 돈다(10초에 한 번)' },
};
for (const [id, o] of Object.entries(SIDE_STYLE)) {
  const d = SKILLS[id];
  if (!d) continue;
  const { line, dmgK, cdK, type, ...rest } = o;
  d.styleType = type;
  Object.assign(d, rest);
  if (o.strongest === false) delete d.strongest;
  if (dmgK && d.dmg) d.dmg = +(d.dmg * dmgK).toFixed(1);
  if (cdK && d.cd) d.cd = +(d.cd * cdK).toFixed(2);
  const K = DERIVE_K[d.derive], b = SKILLS[d.base];
  d.desc = `${d.derive === 'jung' ? '정파' : '사파'} ${type}기 (${b.name} 파생). ${line}. `
    + (d.derive === 'jung' ? `맞은 몬스터를 ${Math.round(K.stun * 100)}%로 기절시키고 정공 여파가 두 배다`
      : `${d.strongest ? '가장 강한 몬스터부터 노리고, ' : ''}졸개에겐 ${Math.round(K.minion * 100)}%만 들며, 시전마다 체력을 조금 치르고 혈흔이 두 배${d.leech ? '다' : `에 준 피해의 ${Math.round(K.leech * 100)}%를 빨아들인다`}`);
}
// 파생 기술 하나하나의 덧그림 (2026-12-12 사용자 "혈풍돌격 너무 짜침"): 바탕(회선돌격)의 작은 회오리를 물들인 것만으로는 한 줄을 꿰뚫는 돌격으로
// 보이지 않았다. 지나는 칸마다 제 그림의 피바람이 돈다 (game.js line 의 rowFx, 외부 sx_bloodwhirl: 이 기술만 씀)
if (SKILLS.w_rush_sa) Object.assign(SKILLS.w_rush_sa, { rowFx: 'sx_bloodwhirl', rowK: 2 });
// 차사 정사 빛깔을 기술마다 (2026-12-18 사용자 "청백 진홍 두 가지로만 단조롭다, 같은 계열 안에서 다채롭게, 한 기술 안에서도 여러 색"):
// 정파는 밝고 맑은 빛(하늘빛 속박, 금빛 수호, 청백 제압), 사파는 어둡고 탁한 빛(진홍 흡혼, 흑적 돌진, 화염 광폭).
// tint 는 그 기술의 그림(s_<id>), tints 는 시전, 타격, 여파 그림을 다른 빛으로 (game.js 부팅 때 t<칸>_<id> 그림, 처음 놓일 때 작업자에서 물들임: tintAhead)
{
  const H = {
    sky: SP.하늘빛, // (2026-12-18 팔레트의 물빛 하늘빛으로: 청백 방출과 갈리게)
    blue: 'grayscale(1) brightness(0.55) sepia(1) saturate(10) hue-rotate(185deg) brightness(1.9)',
    gold: 'grayscale(1) brightness(0.6) sepia(1) saturate(4) hue-rotate(-6deg) brightness(1.6)',
    crimson: 'grayscale(1) brightness(0.45) sepia(1) saturate(22) hue-rotate(-28deg) brightness(1.15) contrast(1.2)',
    darkred: 'grayscale(1) brightness(0.3) sepia(1) saturate(10) hue-rotate(-22deg) brightness(0.75) contrast(1.8)',
    flame: 'grayscale(1) brightness(0.5) sepia(1) saturate(14) hue-rotate(-12deg) brightness(1.3) contrast(1.15)',
  };
  const RP = {
    rp_shot_jung: { tint: H.sky, fxCast: 'k_x_rp_shot_cast', tints: { fxCast: H.blue } }, // 하늘빛 넋 화살, 청백으로 모으는 손
    rp_arrow_jung: { tint: H.gold, fxCast: 'k_x_rp_arrow_cast', tints: { fxCast: H.blue } }, // 금빛 대영살과 영기의 벽, 청백 시전
    rp_burst_jung: { tint: H.blue, tints: { fxHit: H.sky, fxAfter: H.gold } }, // 청백 방출, 하늘빛 타격, 금빛 여운
    rp_asura_sa: { tint: H.crimson },
    rp_wind_sa: { tint: H.darkred }, // 흑적 일섬 위로 지나는 칸마다 진홍 피바람(sx_bloodslash 제 빛)
    rp_phantom_sa: { tint: H.flame, tints: { landFire: H.crimson } }, // 화염빛 살극, 내려선 자리는 진홍
  };
  for (const [id, o] of Object.entries(RP)) if (SKILLS[id]) Object.assign(SKILLS[id], o);
}
// (2차: 혈월일섬은 줄을 따라 칸마다 붉은 초승달, 혈풍일섬은 칸마다 세로로 그어지는 피 베기. 외부 sx_bloodmoon, sx_bloodslash: 기술마다 하나)
if (SKILLS.l_moon_sa) Object.assign(SKILLS.l_moon_sa, { rowFx: 'sx_bloodmoon', rowK: 1.7 });
if (SKILLS.rp_wind_sa) Object.assign(SKILLS.rp_wind_sa, { rowFx: 'sx_bloodslash', rowK: 2.2 });
// (2차: 천선의영역의 금빛 막이 허옇게 바래 땅과 몸을 덮었음 → 금빛을 짙게)
if (SKILLS.p_zone9) SKILLS.p_zone9.tint = 'sepia(0.6) saturate(2.6) contrast(1.3) brightness(0.95)';

// 9차 문파 절기 (2026-12-12 사용자 "9차에는 아무것도 없는 게 아쉽다. 전사는 무당·화산, 도적은 사천당가처럼 무림에 맞는 스킬을"):
// 직업마다 정파 문파 하나, 사파 문파 하나의 9차 절기. 진영 파생과 같이 derive 로 제 진영에만 열리고 (forCls), sect 는 문파 이름 (기술 창 꼬리표).
export const SECT9 = {};
// (2026-12-12 원작 조사 뒤 다시 짬: 모두 범위기였던 것을 기술마다 원작의 동작으로 — game.js SECT_KINDS sx_*)
{
  // (사용자 2026-12-12 "이런 겹치는 상황 안 나오게 잘 검토해": 절기마다 다른 기술, 격, 레이드 기믹, 이스터에그가 쓰지 않는 제 그림만. 물들인 남의 그림도 겹침으로 침)
  const PINK = 'sepia(1) saturate(4) hue-rotate(285deg) brightness(1.15)', DARK = 'grayscale(0.4) brightness(0.55) saturate(1.4) hue-rotate(-60deg)';
  [
    ['w_s9_jung', 'warrior', 'jung', '화산파', '이십사수매화검법', { kind: 'sx_maehwa', ck: 'slash', dmg: 60, cd: 6, range: 4, depth: 2, thrusts: 24, k: 0.06, fx: 'sx_sakura', fx2: 'sx_sakura' },
      '스물네 번 찌르며 맞은 몬스터마다 꽃잎을 남기고, 마지막 초식 매화만리향에 꽃잎 수만큼 매화가 터진다'],
    ['w_s9_sa', 'warrior', 'sa', '혈도문', '혈도대법', { kind: 'sx_hyeoldo', ck: 'blink', dmg: 70, cd: 4, range: 4, cuts: 3, k: 0.6, stacks: 5, fx: 'xs_bloodcut', fx2: 'xs_bloodcut' },
      '괴이한 각도로 옆과 뒤로 돌아 들어가 세 번 벤다. 한 몬스터에 다섯 번 쌓이면 붉은 칼이 목을 친다'],
    // (2026-12-17 사용자 "무협지의 만천화우와 다르다": 곧게 날아가는 표창 스물넷 → 하늘로 흩어 올린 암기가 다섯 칸 네모에 세 물결로 쏟아짐.
    //  k: 물결마다 네모 안 하나에, kf: 가운데 보스에 몰리는 몫, kb: 세 물결을 다 맞으면 터지는 독, cap: 열둘 넘게 맞으면 나눠 맞음.
    //  보스 하나와 떼에 준 피해(보스 9배 셈)를 전과 비슷하게 맞춤: TIER_BAL 은 그대로)
    ['r_s9_jung', 'rogue', 'jung', '사천당가', '만천화우', { kind: 'sx_manchun', ck: 'spell', dmg: 40, cd: 5, range: 6, radius: 2, waves: 3, gap: 0.3, k: 0.11, kf: 1.6, kb: 0.2, cap: 12, fx: 'sx_phantom', fx2: 'sx_dokbubble', fxMore: ['sx_kunai'] },
      '손을 떨치면 무수한 비수와 표창이 하늘로 흩어져 올랐다가, 몬스터가 몰린 다섯 칸 네모에 세 물결로 비처럼 쏟아진다. 가운데 보스에겐 암기가 몰리고, 세 물결을 다 맞은 몬스터에게서 독이 터진다'],
    ['r_s9_sa', 'rogue', 'sa', '일월신교', '규화침', { kind: 'sx_gyuhwa', ck: 'blink', dmg: 50, cd: 5, range: 5, hops: 6, fx: 'sx_needle', fx2: 'rx_skyring', tints: { fx2: PINK } },
      '눈에 보이지 않는 빠르기로 여섯 번 자리를 옮기며 바늘을 박고, 박힌 수만큼 터진 뒤 가장 많이 박힌 하나의 혈을 마지막 일침이 찌른다. 보스가 곁에 있으면 그 둘레만 돈다'],
    ['l_s9_jung', 'lancer', 'jung', '무당파', '태극창', { kind: 'sx_taeguk', ck: 'line', dmg: 56, cd: 6, radius: 3, depth: 4, hold: 0.8, stun: 0.8, fx: 'sx_taespear', fx2: 'sx_taegeuk' },
      '원을 그리며 받아내는 동안 피해를 입지 않고 둘레를 끌어당긴 뒤, 끌어온 만큼 세게 되찌른다'],
    ['l_s9_sa', 'lancer', 'sa', '혈교', '혈하창', { kind: 'sx_hyeolha', ck: 'line', dmg: 62, cd: 6, depth: 6, hpCost: 0.04, life: 4, fx: 'xs_bloodspear', fx2: 'xs_bloodsmear', fx3: 'sx_vortex' },
      '체력 4%를 바쳐 줄을 꿰찌르면 그 자리에 피의 강이 흘러 몬스터를 치고 체력을 채우다가, 4초 뒤 터진다'],
    ['rp_s9_jung', 'reaper', 'jung', '점창파', '사양무광', { kind: 'sx_sayang', ck: 'blink', dmg: 64, cd: 5, range: 5, jumps: 4, below: 0.3, fx: 'y_suhyo', fx2: 'sx_dusk' },
      '사일검법의 초식. 가장 지친 몬스터에게 달려들어 찌르고, 쓰러뜨리면 곧장 다음으로 건너간다 (네 번까지)'],
    ['rp_s9_sa', 'reaper', 'sa', '살막', '탈명추혼', { kind: 'sx_talmyeong', ck: 'spell', dmg: 50, cd: 6, range: 7, count: 3, life: 5, below: 0.3, fx: 'sx_midnight', fx2: 'xs_soulorb' },
      '가장 강한 몬스터 셋에 혼 표식을 남겨 받는 피해를 늘리고, 체력 30% 아래로 떨어진 몬스터의 혼을 거둔다. 거두면 곧바로 다시 쓸 수 있다'],
    ['mk_s9_jung', 'monk', 'jung', '소림사', '백보신권', { kind: 'sx_baekbo', ck: 'spell', dmg: 110, cd: 5, range: 5, charge: 0.45, far: 0.1, stun: 0.6, fx: 'sx_ring', fx2: 'sx_gi' },
      '기를 모았다가 가장 강한 몬스터 하나를 보이지 않는 권경으로 친다. 한 칸 멀어질 때마다 10% 더 세다'],
    ['mk_s9_sa', 'monk', 'sa', '흑풍쌍살', '구음백골조', { kind: 'sx_baekgol', ck: 'slash', dmg: 70, cd: 5, range: 3, depth: 2, delay: 2, inner: 1.5, fx: 'sx_rake', fx2: 'sx_bonecrack', fx3: 'sx_nebula' },
      '백골 손톱으로 다섯 번 할퀴고 붙잡아 내리찍은 뒤, 2초 뒤 내상이 터진다'],
    ['dk_s9_jung', 'dokkaebi', 'jung', '개방', '항룡십팔장', { kind: 'sx_hangryong', ck: 'line', dmg: 62, cd: 4.5, depth: 7, fx: 'sx_jangpung', fx2: 'sx_goldshock' },
      '항룡유회. 곧게 뻗는 장풍이 몬스터를 밀어내고 끝에서 되돌아온다. 6초 안에 거듭 쓰면 세 번째부터 반동(체력 4%)을 받는 대신 30% 더 세다'],
    ['dk_s9_sa', 'dokkaebi', 'sa', '백타산', '합마공', { kind: 'sx_hapma', ck: 'nova', dmg: 64, cd: 6, radius: 2, range: 6, crouch: 0.55, snakes: 3, dot: 'poison', fx: 'sx_felring', fx2: 'sx_snakefire' },
      '두꺼비처럼 웅크려 받아내는 동안 피해를 입지 않고, 터뜨려 둘레를 밀어낸다. 영사장, 뱀처럼 휘는 장풍 셋이 쫓아가 독을 남긴다'],
    ['m_s9_jung', 'mage', 'jung', '종남파', '오뢰정법', { kind: 'sx_oroe', ck: 'spell', dmg: 58, cd: 5, range: 7, stun: 0.4, fx: 'xs_thundercircle', fx2: 'xs_thundercircle' },
      '다섯 갈래 벼락이 가장 강한 몬스터들에게 차례로 떨어지고, 벼락마다 곁의 하나로 튄다'],
    // (2026-12-18 무협지의 벽력당은 화약의 문파: 벼락 셋 → 던져 터뜨리는 벽력탄. game.js sx_byeok)
    ['m_s9_sa', 'mage', 'sa', '벽력당', '벽력탄', { kind: 'sx_byeok', ck: 'spell', dmg: 62, cd: 4, range: 7, stun: 0.4, fx: 'k_cl_boom', fx2: 'k_x_md_orbfire_shot' },
      '쓸 때마다 단이 오른다. 일단 벽력탄 한 알이 가장 강한 몬스터와 둘레 한 칸을, 이단 세 알이 몬스터가 몰린 세 곳을 날리고, 삼단 뇌화탄이 가장 몰린 곳 다섯 칸 네모를 날려 0.4초 동안 묶는다'],
    ['p_s9_jung', 'poet', 'jung', '아미파', '불광보조', { kind: 'sx_bulgwang', ck: 'nova', dmg: 40, cd: 9, radius: 2, duration: 5, heal: 0.015, shieldT: 3, fx: 'sx_glow', fxHit: 'h_hit_light' },
      '발밑에 연꽃이 피어 그 위에 선 동안 체력을 채우고 둘레를 치며, 3초 동안 받는 피해가 반이 된다'],
    ['p_s9_sa', 'poet', 'sa', '성수파', '소요삼소산', { kind: 'sx_samso', ck: 'spell', dmg: 56, cd: 6, radius: 2, range: 6, fx: 'xs_pinkpillar' },
      '독가루에 맞은 몬스터는 기술이 막히고 중독되어 1초마다 웃다가, 세 번째 웃음에 쓰러진다'],
    ['md_s9_jung', 'magus', 'jung', '제갈세가', '석병팔진', { kind: 'sx_seokbyeong', ck: 'spell', dmg: 54, cd: 8, radius: 2, range: 7, duration: 6, stun: 0.4, fx: 'sx_stones', fx2: 'sx_stones' },
      '몬스터가 몰린 곳에 돌기둥 여덟의 진을 세워 안의 몬스터를 느리게 하고, 빠져나가려는 몬스터를 되민다'],
    ['md_s9_sa', 'magus', 'sa', '배교', '강시진', { kind: 'sx_gangsi', ck: 'spell', dmg: 40, cd: 10, range: 7, count: 2, duration: 8, hpCost: 0.05, allyMon: 'y316209', fx: 'sx_wisp' },
      '곁에 강시 둘을 일으킨다. 체력이 반 넘게 남았으면 5%를 바쳐 1.5배 센 혈강시로 일으킨다'],
    ['cl_s9_jung', 'celestial', 'jung', '곤륜파', '운룡대팔식', { kind: 'hop', ck: 'blink', dmg: 46, cd: 6, range: 5, count: 8, gap: 0.15, runInv: true, landInv: 0.3, radius: 1, fx: 'sx_cloud' },
      '구름 속 용처럼 공중에서 몸을 여덟 번 뒤집으며, 피해를 입지 않고 몬스터 사이로 여덟 번 내리꽂힌다'],
    ['cl_s9_sa', 'celestial', 'sa', '천마신교', '천마재림', { kind: 'sx_cheonma', ck: 'nova', dmg: 66, radius: 2, cd: 9, depth: 6, life: 4, hpCost: 0.08, fx: 'sx_magi', fx2: 'sx_gunrim', fx3: 'o_w_heukryong', tints: { fx3: DARK } },
      '체력 8%를 바쳐 4초 동안 마기를 두르고 걸음마다 발밑을 짓누르다가(천마군림보), 끝에 검은 급류로 줄을 쓸어버린다'],
    ['a_s9_jung', 'archer', 'jung', '점창파', '후예사일', { kind: 'sx_huye', ck: 'line', dmg: 70, cd: 4, depth: 9, fx: 'sx_sunarrow', fxScale: 2.2, fx2: 'sx_sun' },
      '줄을 꿰뚫는 한 발(꿰뚫을수록 세다). 쏠 때마다 해가 하나씩 쌓여 6%씩 세지고, 아홉째에 세 줄을 함께 쏜다'],
    ['a_s9_sa', 'archer', 'sa', '오독문', '만고독시', { kind: 'sx_mango', ck: 'spell', dmg: 56, cd: 3, range: 7, depth: 8, fx: 'sx_gudart', fx2: 'sx_guburst' },
      '다섯 발에 고독을 심고, 고독을 품은 몬스터가 죽으면 곁으로 옮겨 간다. 네 번째마다 모아 쏜 한 발이 쌓인 고독을 터뜨린다'],
  ].forEach(([id, cls, side, sect, name, o, line]) => {
    SKILLS[id] = { cls, side, derive: side, sect, promo: 9, req: 30, name, ...o, desc: `${sect}의 9차 절기. ${line}` };
    SECT9[id] = { cls, side, sect };
  });
}

// 9차 문파 절기도 진영 빛깔로 (2026-12-17 사용자 "정사간 스킬의 색상도 귀혼처럼"): 화산 매화검법의 분홍 꽃잎과 금빛 검기가 혈도대법의 핏빛과
// 붙어 보였다 → 혈도는 진홍. 물들인 빛은 그 절기가 놓는 그림 모두에 (game.js addFx)
// (2026-12-17 사용자: 매화검법은 분홍이 제 빛깔이고 정파답다 → 물들이지 않고 원래 분홍 꽃잎 그대로)
if (SKILLS.w_s9_sa) SKILLS.w_s9_sa.tint = DERIVE_TINT_CLS.warrior.sa;
// (주술사 2026-12-18: 종남 오뢰정법은 제 빛 그대로 청백 벼락, 벽력당 벽력탄의 불길은 진홍으로 물들여 한눈에 갈리게)
if (SKILLS.m_s9_sa) SKILLS.m_s9_sa.tint = DERIVE_TINT_CLS.mage.sa;
// (도사 2026-12-18: 성수파 소요삼소산의 독가루는 흰 기둥처럼 보여 불광보조의 빛과 붙었다 → 진홍 독안개)
if (SKILLS.p_s9_sa) SKILLS.p_s9_sa.tint = DERIVE_TINT_CLS.poet.sa;
// 차수별 피해 정렬 (2026-12-12 사용자 "저차수 스킬이 이상하게 고차수보다 압도적으로 세진 않은지"): 직업마다 기술 하나만 쥐고 8초,
// 허수아비 보스 + 떼에 준 피해(보스 9배 셈)를 그 직업 9차 공격기의 가운데값과 견줘 쟀다. 차수 p 의 기술은 그 값의 0.8 + 0.08p
// 배를 크게 넘지 않게 (넘은 만큼 깎되 0.5배까지), 9차라도 가운데값의 2.5배를 넘으면 2배로, 9차인데 45% 아래인 공격기는 1.6배까지
// 올림. 문파 절기(9차 정사파)는 진영의 얼굴이라 가운데값의 1.5배까지 (1.8배 한도). 정파 파생의 범위 +1이 넓이로는 두세 배라 천강마탄·천강붕권·천혼방출처럼 9차를 크게 앞지른 것이 많았다.
// (값: 피해 배수, 두 차례 실측을 곱한 것. 파생은 바탕과 따로. 버티기·덫·희생형, 체력 30% 아래를 거두는 절기는 허수아비로 못 재어 손대지 않음)
export const TIER_BAL = {
  a_firewall: 0.64, a_flame: 0.69, a_bomb: 0.41, a_freeze: 0.53, a_storm: 0.61, a_breakair: 0.69,
  a_whirl: 0.39, a_fetter: 0.42, a_cheongung: 0.61, a_s9_sa: 2.0, a_inferno_sa: 1.37, a_eungchuk: 1.6,
  cl_storm: 0.29, cl_armor: 0.57, cl_storm2: 0.5, cl_ego: 0.29, cl_s9_jung: 0.28, cl_cheonroe: 1.6,
  cl_cheonryun: 1.6, cl_snake_sa: 2.0, dk_judgment: 0.75, dk_judgment_sa: 0.65, dk_goldhit: 0.43, dk_nemesis: 0.74,
  dk_s9_sa: 1.78, dk_yeomra: 2.0, l_meteor: 0.5, l_extinct: 0.5, l_burst: 0.67, l_formless: 0.51,
  l_s9_jung: 1.44, l_s9_sa: 2.0, l_yonga: 2.0, l_dimension: 2.0, m_jiokchak: 0.67, m_cross: 0.59,
  m_seonsim: 0.82, m_s9_jung: 2.0, m_s9_sa: 2.0, md_bungoe: 2.0, md_gongjeon: 2.0, mk_bung: 0.25,
  mk_pointlight: 0.56, mk_pointburst: 0.65, mk_bung_jung: 0.25, mk_combo: 0.54, mk_s9_sa: 1.31, mk_magung: 2.0,
  p_s9_sa: 0.52, p_s9_jung: 0.77, p_seongryeong: 1.41, p_thunderbomb: 1.6, rp_arrow: 0.6, rp_burst: 0.4,
  rp_s9_jung: 1.6, rp_s9_sa: 1.8, r_tudo: 0.26, r_s9_jung: 1.76, w_slash: 0.83, w_s9_sa: 1.24,
  w_s9_jung: 2.0, w_pacheon: 1.44, a_bomb_jung: 0.5, a_storm_jung: 0.77, a_whirl_jung: 0.6, a_air: 1.55,
  cl_storm_jung: 0.5, cl_storm2_jung: 0.5, cl_crowfire_jung: 0.69, cl_s9_sa: 1.2, dk_wispexp_jung: 0.5, dk_wisp3: 0.76,
  dk_goldhit_jung: 0.5, l_meteor_jung: 0.61, m_toema: 0.75, m_chain_jung: 1.37, m_noejeon: 1.42, m_hwanyeong: 1.57,
  md_stormfrenzy: 0.79, md_stormfrenzy_jung: 0.58, md_bust_sa: 1.43, mk_uppercut: 0.73, mk_pointlight_sa: 0.73, mk_s9_jung: 0.75,
  rp_arrow_jung: 0.5, rp_burst_jung: 0.5, rp_hyeolok: 1.35, r_chamgan: 0.61, r_hyeoldok: 0.56, w_rush_sa: 1.52,
};
for (const [id, k] of Object.entries(TIER_BAL)) {
  const s = SKILLS[id];
  if (!s) continue;
  for (const f of ['dmg', 'hit']) if (typeof s[f] === 'number') s[f] = +(s[f] * k).toFixed(1); // (9차의 지속형은 hit 가 한 번의 피해)
}
// 보조 기술 (UTIL above): put on last, after every later word on the skills (the 2차 개편's 난공불락 among them)
for (const [id, u] of Object.entries(UTIL)) {
  const s = SKILLS[id];
  if (!s) continue;
  s.util = u;
  s.desc = `${s.desc.replace(/\.?$/, '')}. 보조: ${utilWords(u)}`;
}
