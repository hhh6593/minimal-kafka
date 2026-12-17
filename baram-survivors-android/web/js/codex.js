// 요괴 도감 (2026-12-04, 사용자 "캐릭터가 장비만 강해지게 만들면 끝인 느낌인데 다른 콘텐츠가 있을지. 환생은 좀 너무 흔한 느낌"; docs/9cha_rules.md
// "장비 밖의 성장: 요괴 도감"). Every monster of every hunting ground is a page entry; felling it fills its stars (the account's,
// every class together). A region's stars, at a third, two thirds and all, make its own hunting grounds easier: a little more
// damage dealt and a little less taken there only (never in a raid, a war or 쟁: those were tuned on their own, 2026-11-30).
// The whole book's stars pay a little gold and three titles. Gear is untouched (장비 얻기는 일부러 어렵게 해 둔 것).

/** The regions, as the hunting-ground map's tabs. */
export const CODEX_REGIONS = [
  ['gungnae', '국내성'], ['world_1', '대륙'], ['world_4', '환상의 섬'], ['skybelow', '하늘 아래'], ['hell', '지옥'], ['igye', '이계'], ['simyeon', '심연'], ['cheonchuk', '천축'], ['seorabeol', '서라벌'], ['baekgwi', '백귀야행'],
];
/** Kills for each star: a common monster, a ground's 우두머리 (mini), its boss. */
export const CODEX_NEED = { mob: [30, 300, 1500], mini: [1, 5, 20], boss: [1, 5, 20] };
/** A region's steps: its share of stars reached → damage dealt up, damage taken down, on its own hunting grounds. */
export const CODEX_STEPS = [
  { at: 1 / 3, dmg: 0.01, guard: 0.01 },
  { at: 2 / 3, dmg: 0.02, guard: 0.02 },
  { at: 1, dmg: 0.04, guard: 0.03 },
];
/** The whole book: stars (or every star: 'all') → gold, a title (titles.js TITLE_FX); keyWk: 열쇠교환상의 한 주 한도 +n (줄마다),
 *  boxWk: 레이드 보급 상자 한 주 +n (2026-12-17 사용자 "재화 활용 방안 다 진행해줘": 쌓인 열쇠와 레이드주화를 쓸 길을 넓힌다. 받은 뒤 계속). */
export const CODEX_MILES = [
  { at: 20, gold: 2000 },
  { at: 60, gold: 5000, title: '요괴 사냥꾼' },
  { at: 150, gold: 12000, keyWk: 1 },
  { at: 300, gold: 25000, title: '요괴 박사', boxWk: 1 },
  { at: 500, gold: 40000, keyWk: 1 },
  { at: 'all', gold: 80000, title: '백귀야행 기록자', boxWk: 1 },
];
/** The sum of a kind (keyWk, boxWk) over the milestones taken (got: progress.codex.got). */
export function codexBonus(got, kind) {
  return CODEX_MILES.reduce((a, m, i) => a + (got && got[i] ? m[kind] || 0 : 0), 0);
}

/** Stars for kills of an entry of a kind (0~3). */
export function codexStars(kind, n) {
  let s = 0;
  for (const k of CODEX_NEED[kind] || CODEX_NEED.mob) if (n >= k) s++;
  return s;
}
/** The step a share of a region's stars reaches ({ dmg, guard, at } or null) and the next one. */
export function codexStep(share) {
  let cur = null, next = null;
  for (const st of CODEX_STEPS) {
    if (share >= st.at - 1e-9) cur = st;
    else if (!next) next = st;
  }
  return { cur, next };
}
