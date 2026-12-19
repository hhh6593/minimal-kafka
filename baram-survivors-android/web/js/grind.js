// 토벌 증표와 끝판 천장 (끝판 노가다 점검 2026-12-19, 사용자 "최종 장비를 얻기위해 레이드를 단순 노가다해야하는 부분",
// "고등급의 아이템이 삼두룡에서 나오는것도 이상해 신화 난이도라면 모를까").
// 데이터와 셈만 (game.js가 progress.hunt로 읽고 쓴다, 매 프레임 일 없음: 레이드 끝, 교환, 카드 그릴 때만).
//
// 전에 (시뮬레이션: 코드의 matCount와 조합 재료로 몬테카를로): 갈래 한 벌(금강·천살·풍운)은 한 부위에 암흑의 결정 13~22와 사흉의 혈정 19~26. 결정은
// 아수라·암흑왕·제단 이후 레이드 보스가 판에 1~2개뿐이고 다른 길은 사냥터 보스 25%뿐이라 한 벌에 같은 레이드 85~103판.
// 이제 레이드만 돌아도 58~71판(약 3할 짧게), 대항전·쟁·위험도·주간 의뢰를 섞으면 레이드 46~53판에 증표의 절반이 그쪽에서.
// 전리품(완성품 3%)은 천장이 없고, 단련 +11~+15(45~85%)는 실패가 쌓여도 그대로. 레이드주화와 겁화의 파편은 쓸 곳 없이 쌓였다.
//
// 이제:
//   토벌 증표: 레이드를 이길 때마다 레이드 레벨에 따라(레벨/10, 삼두룡 1, 암흑왕 3, 바수키 4), 난이도(영웅 ×1.5, 신화 ×2),
//     등급(S ×1.3, A ×1.15, C ×0.8), 과제 모두 성공 +1, 새 기록 +1, 그 주 그 난이도의 첫 승리면 기본만큼 한 번 더.
//     대항전·쟁·위험도·무한장·주간 의뢰에서도 (레이드보다 적게). 남는 사본도 녹여 증표로.
//   교환: 증표와 겁화의 파편으로 희귀 재료(결정·혈정·나가의 비늘 …), 그 재료가 나오는 레이드나 땅을 이긴 뒤에만, 단계 띠(MAT_BAND) 위에서만.
//     증표는 판마다 반드시 쌓이니 운은 앞당길 뿐 막지 않는다.
//   주화와 겁화를 증표로 (주에 HUNT.conv.wk개까지): 쌓인 재화의 쓸 곳.
//   단계 띠: 낮은 레이드(삼두룡 L7)가 끝판 재료(여의주)를 주지 않는다. 신화에서만, 「신화 전리품」으로.

export const HUNT = {
  name: '토벌 증표',
  perLv: 10, // 레이드 한 판의 기본 = max(1, round(레벨 / perLv))
  diff: { normal: 1, hero: 1.5, myth: 2 },
  tier: { S: 1.3, A: 1.15, B: 1, C: 0.8 },
  tasks: 1, // 과제를 모두 해낸 판
  best: 1, // 새 처치 기록
  catchMax: 3, // 밀린 주: 한 주에 한 번(레이드 셋까지) 첫 승리 덤을 쌓아 둠, 이만큼까지
  low: { gap: 12, k: 0.5 }, // 내가 이긴 가장 높은 레이드보다 gap 레벨 넘게 낮은 레이드: 증표 ×k (낮은 레이드만 도는 길을 막음)
  // 다른 길 (끝판 레이드 한 판 기본 3~4에 견줘, 레이드는 재료도 주니 조금 적게)
  war: { win: 2, lose: 1 }, // 대항전 한 판
  jaeng: [3, 2, 1], // 쟁 1위, 2위, 3위
  peril: 2, // 위험도 VII 이상 정복 한 번 (VIII +1, X +2)
  muhan: { ko: 1, max: 4 }, // 무한장 한 번: 쓰러뜨린 수만큼, 끝까지
  weekly: 4, // 주간 의뢰 하나
  chest: 8, // 주간 상자
  melt: { plain: 1, sp: 2, from: 14, low: 10, wk: 30 }, // (low: from등급 아래 사본은 열 개에 하나) // 남는 사본 하나 (최고 별까지 쓸 만큼을 넘은 것, 주에 wk개까지: 사용자 저장의 낮은 장비 사본 천삼백여 개가 한 번에 증표가 되지 않게)
  findDup: 3, // 최고 별 전리품을 또 주움
  // 주화와 겁화를 증표로: [그만큼, 증표 하나], 둘 합쳐 주에 wk개까지
  conv: { coins: 300, kalpa: 40, wk: 20 },
  // 희귀 재료 한 개의 값 [증표, 겁화의 파편]
  price: {
    amgyeol: [5, 6], hyeoljeong: [3, 4], naga: [2, 4], geumgwan: [2, 4], igye: [2, 4],
    hoehan: [3, 6], seongi: [3, 6], jinju: [3, 6], igyecore: [3, 6], pearl: [5, 10], silver3: [6, 12],
  },
};

// 단계 띠 (사용자 "고등급의 아이템이 삼두룡에서 나오는것도 이상해 신화 난이도라면 모를까"): 이 레벨보다 낮은 레이드는 그 재료를
// 신화에서만 떨군다 (레이드 결과에 「신화 전리품」). 새 레이드도 레벨만 보고 끼어든다.
export const MAT_BAND = { pearl: 15, silver3: 17 };
// 레이드에서 나오는 장비의 끝: 그 레이드 세트 등급 + 이만큼 (신화는 끝 없음, 대신 드문 위 단계 한 점)
export const RUNG_CAP = { normal: 3.2, hero: 3.6, myth: Infinity };
// 신화 전리품: 신화로 이길 때 위 단계 레이드 세트 한 점 (그 단계가 없으면 전리품 완성품 하나), chance, pity번째 신화 승리에는 반드시
export const MYTH_LOOT = { chance: 0.25, pity: 4 };
// 천장 (보이는 셈): 전리품 완성품, 악마 심판의낫, 단련 실패
export const PITY = { findRaid: 40, findBoss: 120, akma: 30, enhStep: 0.15 };

/** progress.hunt, made when missing (old saves: nothing to move, the bank starts at 0). */
export function huntSave(pr) {
  const h = pr.hunt = pr.hunt || {};
  h.n = h.n || 0; // 지금 가진 증표
  h.got = h.got || 0; // 모두 받은 수
  h.conv = h.conv && typeof h.conv === 'object' ? h.conv : { wk: null, n: 0 };
  return h;
}

/** The base marks a raid of this level pays (before difficulty and grade). */
export const raidBase = lv => Math.max(1, Math.round((lv || 0) / HUNT.perLv));

/**
 * A raid won: { n, parts: [[label, n]] }.
 * o: { lv, diff, tier, tasksAll, newBest, weekFirst, topLv, catchUp }
 */
export function huntRaidMarks(o) {
  const base = raidBase(o.lv), parts = [];
  let n = base * (HUNT.diff[o.diff] || 1);
  parts.push([`레벨 ${o.lv} 기본`, base]);
  if ((HUNT.diff[o.diff] || 1) !== 1) parts.push([o.diff === 'myth' ? '신화 ×2' : '영웅 ×1.5', Math.round(base * (HUNT.diff[o.diff] - 1))]);
  const tk = HUNT.tier[o.tier] || 1;
  if (tk !== 1) { parts.push([`등급 ${o.tier}`, Math.round(n * tk) - Math.round(n)]); }
  n = Math.round(n * tk);
  if (o.tasksAll) { n += HUNT.tasks; parts.push(['과제 모두 성공', HUNT.tasks]); }
  if (o.newBest) { n += HUNT.best; parts.push(['새 기록', HUNT.best]); }
  if (o.weekFirst) { n += base; parts.push(['이번 주 첫 승리', base]); }
  if (o.catchUp) { n += base; parts.push(['밀린 주 덤', base]); }
  if (o.topLv && o.lv < o.topLv - HUNT.low.gap) {
    const cut = n - Math.max(1, Math.round(n * HUNT.low.k));
    n -= cut;
    parts.push([`낮은 단계 (내 최고 L${o.topLv})`, -cut]);
  }
  return { n: Math.max(1, n), parts };
}

/** Whether a material may be bought for marks: a place it drops from won (raid) or conquered, at or over its band. */
export function matOpen(id, mat, progress, lvOf) {
  if (!HUNT.price[id] || !mat) return false;
  const band = MAT_BAND[id] || 0;
  return mat.from.some(src => (src.startsWith('raid_') ? (progress.raids || {})[src] : (progress.cleared || {})[src]) && (lvOf(src) ?? 0) >= band);
}

/** This week's melt count (남는 사본 → 증표), reset on a new week key. */
export function meltWeek(h, wk) {
  if (!h.melt || h.melt.wk !== wk) h.melt = { wk, n: 0 };
  return h.melt;
}
/** This week's conversion count (coins, kalpa → marks), reset on a new week key. */
export function convWeek(h, wk) {
  if (h.conv.wk !== wk) h.conv = { wk, n: 0 };
  return h.conv;
}

/** 밀린 주 (catch-up): weeks since the last raid win, banked up to catchMax; call at a raid win. → whether this win takes one. */
export function catchUpTake(h, wk) {
  if (h.lastWk != null && wk > h.lastWk + 1) h.bank = Math.min(HUNT.catchMax, (h.bank || 0) + (wk - h.lastWk - 1));
  h.lastWk = wk;
  if ((h.bank || 0) > 0) { h.bank--; return true; }
  return false;
}
