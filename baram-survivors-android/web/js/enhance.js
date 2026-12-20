// 단련(강화 수치 +1 ~ +15)과 잠재능력 (2026-12-15, 사용자 "강화 수치를 15단정도까지 상한을 높여서 장비의 등급은 낮지만 그 등급에 따라서
// 높은 장비를 이길 수 있게", "최종 장비가 굳이 아니더라도 잠재능력이나 이런 설정으로도 이기는게 가능하게").
// 데이터와 셈만 (game.js가 progress.enh와 AI의 kit.enh·kit.pot으로 읽는다). 매 프레임 일 없음: 장비를 입거나 전투력을 셀 때만.
//
// 단련: 영웅(14등급) 이상의 장비 한 점을 +1에서 +15까지. 한 단에 오르는 등급은 그 장비가 꼭대기(ceil)에서 얼마나 아래인지에 따라:
//   gain = 단 × k × (ceil − 지금 등급, room 안으로)   (지금 등급: ★와 각성까지 든 것)
//   18등급 ★5(19) +15 → 19 + 15 × 0.04 × 2 = 20.2: 신화 19등급 ★5(20)의 +0 ~ +4를 넘는다. 20등급 +15 → 20.6 (꼭대기는 조금만).
//   17등급 ★1 +15 → 19.4 (신화 ★1 19 위), 14등급 +15 → 16.4.
//   +1 ~ +10은 늘 되고, +11부터 확률(실패하면 재료만 사라짐, 단은 그대로). 값은 금과 늘 쓰는 재료, +6부터 은나무 조각과 정수,
//   +11부터 사흉의 혈정과 암흑의 결정.
// 잠재능력: +5에서 열리고(1단), +10에서 2단, +15에서 3단. 다섯 갈래 가운데 하나(성향, game.js STYLE):
//   금강 방어 · 경신 회피 · 회춘 서포트 · 심법 유틸 · 살기 공격. 단마다 그 성향 1점 (성향 한계 5를 넘어 over까지), 살기는 단마다 주는 피해 +2%도.
//   같은 잠재의 단을 모아 res(6단)이면 공명: 그 갈래의 줄 둘과 특수 하나 (세트 효과처럼).
//   대장장이에서 재설정(무작위) 또는 지정(고른 갈래, pickK배).

export const ENH = {
  max: 15, from: 14, k: 0.04, ceil: 21, room: [0.75, 4],
  safe: 10, odds: [0.85, 0.75, 0.65, 0.55, 0.45], // +11 … +15
  // [이 단부터, 재료(단 n마다 ×n인 것은 per), 금 ×n]
  cost: [
    [1, { kalpa: 6, silver1: 20 }, 2000],
    [6, { kalpa: 8, silver2: 3, essence: 2 }, 3000],
    [11, { kalpa: 10, silver2: 4, hyeoljeong: 2, amgyeol: 1 }, 4000],
  ],
};
/** The ranks n 단련 steps add to a piece of rank r (0 under ENH.from). */
export function enhGain(r, n) {
  if (!(n > 0) || !(r >= ENH.from - 1e-6)) return 0;
  const room = Math.max(ENH.room[0], Math.min(ENH.room[1], ENH.ceil - r));
  return Math.min(ENH.max, n) * ENH.k * room;
}
/** 성물 단련 (2026-12-17 사용자 "재화 활용 방안 다 진행해줘": 쓸 곳 없이 쌓이던 성물): 사신수 계열 장비(warperks.js PERK_PIECE)의
 *  +11 ~ +15는 사흉의 혈정과 암흑의 결정 대신 그 계열 성물로도 단련한다. 단마다 성물 [+11, +12, +13, +14, +15]. 확률과 나머지 값은 같다. */
export const ENH_SINSU = [8, 10, 12, 15, 20];
/** What the step to +n costs: { mats, gold, odds }; sinsu (a 성물 id) for the 성물 way from +11 (else the usual). */
export function enhCost(n, sinsu = null) {
  if (sinsu && n > ENH.safe) {
    const c = enhCost(n);
    delete c.mats.hyeoljeong;
    delete c.mats.amgyeol;
    c.mats[sinsu] = ENH_SINSU[Math.min(ENH_SINSU.length - 1, n - ENH.safe - 1)];
    return c;
  }
  let row = ENH.cost[0];
  for (const r of ENH.cost) if (n >= r[0]) row = r;
  const mats = {};
  for (const [id, v] of Object.entries(row[1])) mats[id] = ['hyeoljeong', 'amgyeol', 'essence'].includes(id) ? v : v * n;
  return { mats, gold: row[2] * n, odds: n > ENH.safe ? ENH.odds[Math.min(ENH.odds.length - 1, n - ENH.safe - 1)] : 1 };
}

// ---- 잠재능력 (retune here) ----
export const POT = {
  at: [5, 10, 15], // 1단, 2단, 3단이 열리는 단련
  over: 3, // 잠재의 점은 성향 한계(STYLE.max)를 이만큼 넘을 수 있다 (방어 8점: 받는 피해 -28%)
  strike: 0.02, // 살기 한 단: 주는 피해 +2%
  res: 6, // 공명: 같은 잠재의 단 합
  pow: 0.25, // 전투력: 잠재 한 단이 등급 0.25 (보조 옵션 줄 0.3 아래)
  pickK: 3, // 지정은 재설정의 세 배
  cost: { mats: { kalpa: 20, essence: 4 }, gold: 20000 },
  ways: {
    tank: { name: '금강', text: '방어 성향', res: { lines: ['guard', 'life'], proc: 'thorn', text: '방어 +3, 체력 +40, 가시' } },
    dodge: { name: '경신', text: '회피 성향', res: { lines: ['speed', 'haste'], proc: 'swift', text: '이동 속도 +10%, 기술 재사용 -8%, 질풍' } },
    support: { name: '회춘', text: '서포트 성향', res: { lines: ['regen', 'mana'], proc: 'mend', text: '체력 회복 +0.5%/초, 마력 회복 +30%, 회생' } },
    util: { name: '심법', text: '유틸 성향', res: { lines: ['haste', 'magnet'], proc: 'killheal', text: '기술 재사용 -8%, 줍는 거리 +1칸, 흡정' } },
    strike: { name: '살기', text: '공격 성향, 주는 피해 +2%', res: { lines: ['final', 'critdmg'], proc: 'rage', text: '최종 피해 +5%, 치명타 피해 +25%, 분노' } },
  },
};
export const POT_WAYS = Object.keys(POT.ways);
/** 잠재의 단 (0: 아직 안 열림) of a piece at +n. */
export function potStep(n) {
  let s = 0;
  for (const a of POT.at) if (n >= a) s++;
  return s;
}
/** A 잠재's words: "금강 2단". */
export function potName(way, step) {
  const w = POT.ways[way];
  return w && step ? `${w.name} ${step}단` : '';
}
/** The 공명 of the 잠재 worn ([[way, 단], …]): { way, name, lines, proc, text } of the way with the most 단 at POT.res or more, else null. */
export function potResonance(list) {
  const sum = {};
  for (const [w, s] of list) if (POT.ways[w] && s > 0) sum[w] = (sum[w] || 0) + s;
  let best = null;
  for (const [w, n] of Object.entries(sum)) if (n >= POT.res && (!best || n > sum[best])) best = w;
  if (!best) return null;
  const r = POT.ways[best].res;
  return { way: best, n: sum[best], name: `${POT.ways[best].name} 공명`, lines: r.lines, proc: r.proc, text: r.text };
}
