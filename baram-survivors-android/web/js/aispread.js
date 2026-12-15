// AI 플레이어의 전투력 분포 — 한 곳 (2026-12-15, 사용자 "레이드도 그대로 두고 장비를 최대치로 도달할 수 있는 수준으로 ai 플레이어들을
// 컨텐츠 전반에 걸쳐 분포를 고르게 재분배해").
// The server's players as one even spread along the growth curve: a share u (0 … 1) of the server → its 전투력, evenly from a fresh
// start (lo) up to the class's full endgame gear (AI_MAX_CP × topK[0]), and the last `top` of it at full gear (× topK[0] … topK[1]):
// as many at 3만 as at 8만 or 14만, and some at the very top. The 무한장 명단 (muhanrank.js, by each player's skill), the town's
// passers-by (game.js crowdWalkers·whoInfo, a little lower: town) draw from it. The wars and raids keep their own draw about the
// hero (war.js fieldPlan: the bracket a war or raid matches, its strength taken against its own field) — the raids as they were.
// No per-frame work: a draw is a few multiplications, made when a person is made.

// The most 전투력 a class can have (game.js __maxPower at Lv 60, full endgame gear): no AI above its class's. (war.js AI_MAX_CP's
// history is in war.js; the numbers live here so muhanrank.js and game.js read the same.)
// CAPE_CP_ALLOW: 망토 몫의 손잡이 — '화려한 망토' 작업이 망토를 더하면 그 꼭대기 망토의 전투력 몫(game.js __maxPower 전/후 차이)을 여기 넣는다.
export const CAPE_CP_ALLOW = 500; // (화려한 망토 병합 2026-11-29: __maxPower 77,182 → 77,464, +282; 전투력에 성능 곡선이 든 뒤 ×1.6 남짓 → 500)
export const AI_MAX_CP = { shield: 161900 + CAPE_CP_ALLOW, other: 149700 + CAPE_CP_ALLOW };
// lo: a newcomer's; top: the share at full gear; topK: full gear's 전투력 against the class's max; town: the town's lean to the low
// (a share u drawn as rng^town: 1.25 puts about 17% under 2만 and 34% in 현경, where the server has 9% and 43%).
export const AI_SPREAD = { lo: 5000, top: 0.05, topK: [0.97, 1], town: 1.25 };
export const aiCeil = shield => (shield ? AI_MAX_CP.shield : AI_MAX_CP.other);
/** A share of the server (0 … 1) → its 전투력, for a class whose max is `ceil`. */
export function spreadCp(u, ceil = AI_MAX_CP.shield) {
  const S = AI_SPREAD, e = 1 - S.top, x = Math.max(0, Math.min(1, u));
  if (x < e) return S.lo + (ceil * S.topK[0] - S.lo) * x / e;
  return ceil * (S.topK[0] + (S.topK[1] - S.topK[0]) * (x - e) / S.top);
}
/** A 전투력 → its share of the server (spreadCp's inverse). */
export function spreadU(cp, ceil = AI_MAX_CP.shield) {
  const S = AI_SPREAD, e = 1 - S.top, at = ceil * S.topK[0];
  if (cp <= S.lo) return 0;
  if (cp < at) return e * (cp - S.lo) / (at - S.lo);
  return Math.min(1, e + S.top * (cp / ceil - S.topK[0]) / (S.topK[1] - S.topK[0]));
}
