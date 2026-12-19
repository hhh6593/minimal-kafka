// 원거리 묶음 직업 손질 (2026-12-19, 사용자 "전반적으로 공을 들인 전사 도적 빼고는 매력도 없고 다 이상해"): 궁사, 천인, 도깨비.
// 기술의 수치(피해, 재사용, 범위)는 그대로 두고, 보이는 것과 들리는 것만 직업마다 제 것으로 바꾼다.
//   궁사: 화살이 화살로 보이게. 활쏘기, 연사, 조준 활쏘기에 가늘고 빠른 화살이 실제로 날아가 맞고(맞는 때 = 닿는 때),
//         폭류마탄시는 하늘에서 화살이 쏟아진다. 시위 소리(ext_bow_*), 화살이 박히는 소리(ext_arrow_hit).
//   천인: 하늘의 불. 염화는 손에서 던지는 불(주술사)이 아니라 하늘에서 불기둥이 내리꽂혀 터진다.
//   도깨비: 방망이와 도깨비불. 근접 타격 자국을 전사의 금빛 폭발에서 도깨비의 불 휘두름과 푸른 도깨비불로,
//         일격필살은 머리 위로 도깨비 방망이를 치켜든 뒤 내리친다. 타격음에 나무 방망이의 둔탁한 소리(ext_club_hit).
// 화살 그림은 Elemental Weapons(Cethiel, CC0)의 가는 창 칸을 눕힌 sx_sunarrow를 강철빛으로 물들인 둘째 이름 (새 파일 없음).
// 효과음 출처는 docs/ext_assets.md.
import { SKILLS } from './data.js';

/** 둘째 이름 그림: [바탕 그림, CSS 필터]. 부팅 때 M.fx에 (rangedFx). */
export const RANGED_FX = {
  // 강철 화살촉, 흰 깃: 금빛 해살을 빛을 빼고 밝게
  ar_arrow: ['sx_sunarrow', 'saturate(0.12) brightness(1.75) contrast(1.25)'],
  // 조준 활쏘기의 힘을 모은 화살: 푸른 기운
  ar_arrow_aim: ['sx_sunarrow', 'hue-rotate(170deg) saturate(1.4) brightness(1.35)'],
};
/** 그림의 몇 칸만 빠르게: [바탕 그림, 첫 칸, 끝 칸(넣지 않음), 한 칸 ms]. 천인 염화의 하늘 불기둥은 연 천인의 불기둥(k_u_cl_pillar)이
 *  땅을 치는 칸들만 (3초에 걸쳐 솟던 것을 0.36초에). */
export const RANGED_PART = {
  cl_skyfire: ['k_u_cl_pillar', 5, 14, 40],
};
export function rangedFx(M) {
  for (const [id, [src, tint]] of Object.entries(RANGED_FX)) {
    if (M.fx[src] && !M.fx[id]) M.fx[id] = { ...M.fx[src], src: M.fx[src].src || src, tint };
  }
  for (const [id, [src, a, b, ms]] of Object.entries(RANGED_PART)) {
    const f = M.fx[src];
    if (f && !M.fx[id] && f.durs && f.durs.length >= b) M.fx[id] = { ...f, src: f.src || src, f0: (f.f0 || 0) + a, n: b - a, durs: f.durs.slice(a, b).map(() => ms) };
  }
}

// 기술마다 (game.js castNow가 읽는 값):
//  fxShot·shotRot·shotTiles: 날아가는 그림 (shoot), arrowTiles: 연사의 화살 길이, dropArrow: 비처럼 떨어지는 화살 (rain),
//  spark: null — 화살이 박히는 연의 푸른 불꽃(k_a_shot)만, 보랏빛 물감 같던 직업 공통 불꽃은 없이
//  aimShot: 조준이 끝날 때 날아가 박히는 화살 (mark), skyPic·skyAt: 하늘에서 내리꽂히는 그림 (spell), shotLife: 날아가는 동안만 보임
const SET = {
  a_shot: { fxShot: 'ar_arrow', shotRot: 0, shotTiles: 1.25, shotLife: true, spark: null },
  a_rapid: { fxShot: 'ar_arrow', shotRot: 0, arrowTiles: 1.1, spark: null },
  a_aim: { aimShot: 'ar_arrow_aim', fxCast: 'k_u_a_r3cast' },
  a_storm: { dropArrow: 'ar_arrow' },
  // (skyPic: 몬스터 위로 하늘에서 불기둥이 내리꽂히고 skyAt초 뒤 그 자리에서 터진다 — 손에서 던지는 불이 아니라)
  cl_boom: { skyPic: 'cl_skyfire', skyAt: 0.16 },
  dk_punish: { fxCast: 'k_dk_super' },
};
for (const [id, o] of Object.entries(SET)) if (SKILLS[id]) Object.assign(SKILLS[id], o);

/** 연사·조준의 화살이 날아가는 시간: 빠른 화살 (칸/초) */
export const ARROW_SP = 30;
/** 활시위 소리 (화살마다, 너무 잦지 않게) */
export const BOW_SND = { light: 'ext_bow_a', heavy: 'ext_bow_heavy', gap: 0.09 };
