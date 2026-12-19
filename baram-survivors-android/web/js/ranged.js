// 원거리 묶음 직업 손질 (2026-12-19, 사용자 "전반적으로 공을 들인 전사 도적 빼고는 매력도 없고 다 이상해"): 궁사, 천인, 도깨비.
// 기술의 수치(피해, 재사용, 범위)는 그대로 두고, 보이는 것과 들리는 것만 직업마다 제 것으로 바꾼다.
//   궁사: 화살이 화살로 보이게. 활쏘기, 연사, 조준 활쏘기에 가늘고 빠른 화살이 실제로 날아가 맞고(맞는 때 = 닿는 때),
//         폭류마탄시는 하늘에서 화살이 쏟아진다. 시위 소리(ext_bow_*), 화살이 박히는 소리(ext_arrow_hit).
//   천인: 하늘의 불. 염화는 손에서 던지는 불(주술사)이 아니라 하늘에서 불기둥이 내리꽂혀 터진다.
//   도깨비: 방망이와 도깨비불. 근접 타격 자국을 전사의 금빛 폭발에서 도깨비의 불 휘두름과 푸른 도깨비불로,
//         일격필살은 머리 위로 도깨비 방망이를 치켜든 뒤 내리친다. 타격음에 나무 방망이의 둔탁한 소리(ext_club_hit).
// 화살 그림은 Elemental Weapons(Cethiel, CC0)의 가는 창 칸을 눕힌 sx_sunarrow를 강철빛으로 물들인 둘째 이름 (새 파일 없음).
// 효과음 출처는 docs/ext_assets.md.
import { SKILLS, ULT_TIERS } from './data.js';

/** 둘째 이름 그림: [바탕 그림, CSS 필터]. 부팅 때 M.fx에 (rangedFx). */
export const RANGED_FX = {
  // 강철 화살촉, 흰 깃: 금빛 해살을 빛을 빼고 밝게
  ar_arrow: ['sx_sunarrow', 'saturate(0.12) brightness(1.75) contrast(1.25)'],
  // 조준 활쏘기의 힘을 모은 화살: 푸른 기운
  ar_arrow_aim: ['sx_sunarrow', 'hue-rotate(170deg) saturate(1.4) brightness(1.35)'],
  // 불화살 (염화마탄시, 천궁난사): 금빛을 붉게
  ar_arrow_fire: ['sx_sunarrow', 'hue-rotate(-28deg) saturate(2.4) brightness(1.15)'],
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
const BOW_HEAVY = 'ext_bow_heavy';
const SET = {
  a_shot: { fxShot: 'ar_arrow', shotRot: 0, shotTiles: 1.25, shotLife: true, spark: null },
  a_rapid: { fxShot: 'ar_arrow', shotRot: 0, arrowTiles: 1.1, spark: null },
  a_aim: { aimShot: 'ar_arrow_aim', fxCast: 'k_u_a_r3cast' },
  a_storm: { dropArrow: 'ar_arrow' },
  // (skyPic: 몬스터 위로 하늘에서 불기둥이 내리꽂히고 skyAt초 뒤 그 자리에서 터진다 — 손에서 던지는 불이 아니라)
  cl_boom: { skyPic: 'cl_skyfire', skyAt: 0.16 },
  dk_punish: { fxCast: 'k_dk_super', thud: true },
  // ---- 2차 (2026-12-19, "전사, 도적 수준"):
  // 천인 돌진기 dive: 뛰어올라(glide h) 내리꽂히고 내려선 자리에 천기의 고리(그 그림), 천기가 CEL.charge초 남는다
  cl_moment: { dive: 'k_u_cl_speed' },
  cl_ago: { dive: 'k_u_cl_speed' },
  cl_acumen: { dive: 'k_u_cl_speed' },
  cl_claw: { dive: 'k_u_cl_speed' },
  // 천벌 skyCall: 천기가 남은 채 쓰면 하늘이 크게 응한다 (피해는 그대로)
  cl_boom: { skyPic: 'cl_skyfire', skyAt: 0.16, skyCall: true },
  cl_crowfire: { skyCall: true },
  cl_storm: { skyCall: true },
  cl_storm2: { skyCall: true },
  cl_ego: { skyCall: true },
  // 궁사 줄 기술 lineArrow: 줄을 따라 화살이 실제로 날아간다 (줄 그림과 같은 빠르기, 맞는 때 그대로). 박히는 자국은 보랏빛 공통 불꽃 대신 연의 화살 불꽃
  a_spiral: { lineArrow: 'ar_arrow', lineArrowTiles: 1.5, spark: 'k_a_shot' },
  a_silence: { lineArrow: 'ar_arrow_aim', lineArrowTiles: 1.8, lineSnd: BOW_HEAVY, spark: 'k_a_shot' },
  a_inferno: { lineArrow: 'ar_arrow_fire', lineArrowTiles: 1.8, lineSnd: BOW_HEAVY },
  a_cheong: { lineArrow: 'ar_arrow_aim', lineArrowTiles: 1.8, lineSnd: BOW_HEAVY, spark: 'k_a_shot' },
  // 천궁난사 (9차): 불꽃마다 불화살이 먼저 날아가 박힌 뒤 터진다
  a_cheongung: { arrow: 'ar_arrow_fire' },
  // 도깨비: 내리치는 기술에 나무 방망이의 둔탁한 소리(thud, 치는 때), 천신의심판은 내리꽂힐 때 도깨비불이 터지고 화면이 울린다,
  // 화혼돌파는 돌진 끝에 방망이를 내리친다
  dk_judgment: { thud: true },
  dk_nemesis: { thud: true },
  dk_throw: { thud: true },
  dk_goldhit: { thud: true },
  dk_hamstring: { thud: true },
  dk_simpan: { landFx: 'k_dk_wispexp', thud: true },
  dk_hwahon: { endFx: 'k_dk_super' },
};
for (const [id, o] of Object.entries(SET)) if (SKILLS[id]) Object.assign(SKILLS[id], o);

/** 천인 돌진기와 순환: t 뛰어오른 시간(초), h 높이(칸), ringW 내려선 자리 고리(칸), charge 천기가 남는 초,
 *  call·callW 천기를 써 내리는 불기둥(칸), bigW 그 시전의 염화 불기둥(칸, 보통 1.1) */
export const CEL = { t: 0.16, h: 1.1, ringW: 1.7, charge: 3, chargeSnd: 'SFX_Celestial_Acumen@1.2', call: 'cl_skyfire', callW: 2.2, callSnd: 'SFX_Celestial_4th_ThunderDragon@1.1', bigW: 1.7 };
/** 도깨비 방망이 소리 (thud) */
export const CLUB_SND = 'ext_club_hit@0.9';

// ---- 필살기 (data.js ULT_TIERS, 수치와 단계 위엄은 그대로): 그림만 직업 제 것으로.
//  일환탄시: 채찍 그림이 아니라 푸른 화살이 쏟아진다. 폭풍화우: 보랏빛 공통 불꽃 대신 화살이 박히는 연의 불꽃.
//  괴력난신: 전사의 금빛 폭발 대신 도깨비불이 터진다.
const ULT_LOOK = {
  archer: { a_ult: { shot: 'ar_arrow_aim', shotRot: 0, shotLife: true, shotScale: 1.25, shotSnd: 'ext_bow_heavy' }, a_allwhirl: { hit: 'k_a_shot' } },
  dokkaebi: { dk_super: { hit: 'k_dk_wispexp', hitScale: 0.45 } },
};
for (const [cls, m] of Object.entries(ULT_LOOK)) for (const t of ULT_TIERS[cls] || []) if (m[t.id]) Object.assign(t, m[t.id]);

/** 연사·조준의 화살이 날아가는 시간: 빠른 화살 (칸/초) */
export const ARROW_SP = 30;
/** 활시위 소리 (화살마다, 너무 잦지 않게) */
export const BOW_SND = { light: 'ext_bow_a', heavy: 'ext_bow_heavy', gap: 0.09 };
