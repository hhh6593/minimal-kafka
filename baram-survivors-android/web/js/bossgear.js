// 레이드 보스 장비 (2026-12-19, 사용자 "레이드별 보스에 맞는 장비도 최소 한개씩은 추가해. 던파가 과거에 이런게 있었늠. 지젤의 전기톱처럼.
// 외형도 보스랑 연관있는 형태로 기본 베이스 무기를 선택후 꾸미고 특수 효과도 보스에 맞게 넣고"): 레이드마다 그 보스를 닮은 무기 한 자루.
//
// 모든 직업이 든다: 한 자루를 직업마다 제 무기 꼴로 (궁사는 활, 무사는 창 ...). 바탕은 보스를 닮은 이름의 연 코디 무기
// (bossgear_base.js, tools/boss_gear_pick.py가 고름) — 손에 든 자리와 휘두름은 연 레이어 그대로라 어긋나지 않는다.
// 꾸밈 (2026-12-19 다시): 보스 그림에서 오린 조각(멧돼지왕의 엄니 낀 주둥이, 해왕의 해룡 머리, 구미호의 꼬리 ...)을 무기 끝에 붙이고 보스 빛깔을 옅게 구운
//   그림 (tools/boss_gear_assets.py, bossLayer). 꼴이 보스와 바로 이어지는 연 공용 무기가 있으면 그 꼴 (해왕 삼지창, 도깨비대장 가시 방망이, 화령 횃불 ...:
//   tools/boss_gear_pick.py SHAPE). 아이콘은 그 레이어의 한 칸 (bossIconKey). 구운 그림이 없는 빌드는 예전처럼 바탕을 보스 빛깔로 물들임(tint).
//   몸 둘레에 보스 빛과 보스의 이펙트 한 장(aura), 도는 알갱이.
// 특수 효과(sig): 때릴 때 cd초마다 한 번, 보스의 대표 기믹을 보스 자신의 이펙트로. 판정 모양 = 그림 크기 (game.js fireBossSig).
//   parts: 차례로 터지는 판정 몇 개. shape circle(at 중심, r칸) / band(r0~r칸 고리) / line(영웅에서 겨눈 쪽 + off 라디안, len칸, 폭 w칸) /
//   foes(range칸 안의 가까운 적 n에게 반지름 r칸). at: self(영웅) / target(맞은 적) / end(겨눈 쪽 len칸 끝).
//   k: 격 위력(gameBase) 배수, 한 판정에 한 번씩 (hits면 그만큼). fx: [이펙트, 그리기, 물들임] — fit(판정 크기에 맞춤), stamp(줄 따라 셋),
//   pillar(폭을 판정 지름에 맞춘 기둥). delay: 쏜 뒤 초. pull: 가운데로 한 칸 끌어옴. dot: 맞은 적에 남는 피해.
// 값: 그 레이드 진품 무기(★1)보다 BOSS_GEAR_TIER.up 위, ★5는 그 진품 ★5와 같음 (수치는 그 레이드 줄 그대로, 특수 효과가 덤).
// 얻는 법: 그 레이드를 이길 때만 (그 보스만). 난이도가 높을수록 잘 나오고, 못 받은 승리가 쌓이면 반드시 (game.js rollBossGear, 천장).
// 새 레이드: BOSS_GEAR에 한 줄, tools/boss_gear_pick.py KW에 한 줄 (바탕을 다시 고름). 바탕이 없는 직업은 그 레이드 세트 무기 모양에 색.

import { BOSS_BASE } from './bossgear_base.js';

export const BOSS_GEAR_TIER = { up: 0.5, starStep: 0.25 }; // (starStep: 가장 작은 별 한 칸 — 실제 값은 items.js가 ★5를 그 진품 ★5에 맞춰 셈)
/** 드랍 (승리 한 번): 난이도마다 확률, 천장 셈(못 받은 승리마다 w점, pity점이면 반드시). 레이드마다 따로 셈 (progress.bossGearDry[레이드]). */
export const BOSS_DROP = {
  normal: { p: 0.05, w: 1 },
  hero: { p: 0.08, w: 1.5 },
  myth: { p: 0.12, w: 2.5 },
  pity: 20,
};

// 물들임 몇 가지 (css filter: 이펙트 그림에)
const F = {
  green: 'hue-rotate(-75deg) saturate(1.5)', blue: 'hue-rotate(-120deg) saturate(1.4)', gold: 'sepia(1) saturate(3.5) hue-rotate(-8deg) brightness(1.1)',
  purple: 'hue-rotate(75deg) saturate(1.3)', red: 'hue-rotate(75deg) saturate(2.2)', ivory: 'grayscale(0.8) sepia(0.4) brightness(1.3)', teal: 'hue-rotate(-150deg) saturate(1.3)',
  pink: 'hue-rotate(110deg) saturate(1.4) brightness(1.2)', dark: 'saturate(0.4) brightness(0.55) contrast(1.3)', steel: 'grayscale(1) brightness(1.3)',
  orange: 'hue-rotate(-20deg) saturate(1.6)', toxic: 'hue-rotate(-60deg) saturate(2)',
  violet: 'hue-rotate(165deg) saturate(1.3)', // (초록 그림을 보랏빛으로: 진여왕지주의 거미독)
  moon: 'hue-rotate(190deg) saturate(0.6) brightness(1.25)', // (주황 달을 옅은 달빛으로: 수화 늑대왕)
};

// 레이드 id: name 이름, tint 물들일 색, aura {color 빛, mote 알갱이, fx 발밑 보스 그림, k 크기, tint}, sig {name, cd, line 쏠 때 한마디, parts}
export const BOSS_GEAR = {
  // 멧돼지왕: 들이받는 돌진 — 앞으로 흙먼지 길
  raid_boar: { name: '멧돼지왕의 엄니', tint: '#9a6a3c', aura: { color: '210,150,80', mote: '240,200,140', fx: 'k_m_quake', k: 0.5 },
    sig: { name: '멧돼지 돌진', cd: 6, parts: [{ shape: 'line', len: 5, w: 2, k: 2.6, fx: [['k_mk_quake', 'stamp']] }] } },
  // 산군: 세 줄 할퀴기 — 맞은 적 앞을 세 갈래로
  raid_tiger: { name: '산군의 발톱', tint: '#e08a2a', aura: { color: '255,170,60', mote: '255,230,170', fx: 'g_tf_backho_claw', k: 0.3, tint: F.orange },
    sig: { name: '산군의 할퀴기', cd: 6, parts: [-0.45, 0, 0.45].map((off, i) => ({ shape: 'line', off, len: 3.5, w: 1, k: 0.9, delay: i * 0.08, fx: [['g_tf_backho_claw', 'stamp', F.orange]] })) } },
  // 도깨비대장: 방망이로 땅을 쳐 둘레가 울림, 도깨비불이 가까운 적 셋에
  raid_goblin: { name: '도깨비대장의 방망이', tint: '#3f6fd0', aura: { color: '90,140,255', mote: '170,200,255', fx: 'k_u_p_swirl', k: 0.55, tint: F.blue },
    sig: { name: '뚝딱 방망이', cd: 7, parts: [
      { shape: 'circle', at: 'self', r: 2.2, k: 1.6, fx: [['k_mk_quake', 'fit']] },
      { shape: 'foes', range: 5, n: 3, r: 1, k: 1.2, delay: 0.3, fx: [['k_u_p_swirl', 'pillar', F.blue]] }] } },
  // 삼두룡: 세 머리가 세 갈래로 뿜는 불길
  raid_hydra: { name: '삼두룡의 세 머리', tint: '#3a9a72', aura: { color: '80,220,150', mote: '255,140,90', fx: 'new_raid_hydra', k: 0.45 },
    sig: { name: '세 갈래 불길', cd: 7, line: '세 머리가 함께 뿜는다!', parts: [-0.6, 0, 0.6].map((off, i) => ({ shape: 'line', off, len: 4.5, w: 1.4, k: 1.1, delay: i * 0.1,
      fx: [['k_v_l_firedragon_l', 'stretch', null, true]] })).concat([{ shape: 'circle', at: 'self', r: 0.8, k: 0, fx: [['new_raid_hydra', 'fit']] }]) } },
  // 흑술사: 저주 표식이 가까운 적 넷을 따라붙어 터짐
  raid_sorcerer: { name: '흑술사의 혼부림', tint: '#5a3aa0', aura: { color: '150,90,255', mote: '200,170,255', fx: 'new_raid_sorcerer', k: 0.9 },
    sig: { name: '저주 표식', cd: 7, parts: [
      { shape: 'foes', range: 5, n: 4, r: 1.2, k: 0, fx: [['new_raid_sorcerer', 'fit']] },
      { shape: 'foes', range: 5, n: 4, r: 1.2, k: 2.4, delay: 0.55, fx: [['rx_darkcoil', 'fit']] }] } },
  // 해왕: 맞은 쪽으로 밀려가는 큰 물결 두 겹
  raid_sea: { name: '해왕의 물결창', tint: '#2f7fd8', aura: { color: '70,170,255', mote: '190,230,255', fx: 'k_u_p_bubble', k: 0.6 },
    sig: { name: '해일', cd: 7, line: '바다가 일어선다!', parts: [
      { shape: 'line', len: 3, w: 3, k: 1.4, fx: [['k_cl_haeil', 'stamp']] },
      { shape: 'line', len: 5.5, w: 3, k: 1.4, delay: 0.25, fx: [['k_l_waves', 'stamp']] }] } },
  // 화령: 맞은 자리에 불의 정령이 깃들어 네 번 타오름
  raid_fire: { name: '화령의 불씨', tint: '#e0502a', aura: { color: '255,110,40', mote: '255,200,90', fx: 'new_raid_fire', k: 0.28 },
    sig: { name: '불의 정령', cd: 8, line: '천 년의 불이여!', parts: [
      { shape: 'circle', at: 'target', r: 1.8, k: 0, fx: [['new_raid_fire', 'fit']] },
      ...[0.3, 0.9, 1.5, 2.1].map(d => ({ shape: 'circle', at: 'target', r: 1.8, k: 0.75, delay: d, fx: [['k_ab_fireburst', 'pillar']] }))] } },
  // 제천대성: 여의봉이 겨눈 쪽으로 길게 자라 내리치고, 떨어진 자리를 가로로 쓺
  raid_wukong: { name: '제천대성의 여의봉', tint: '#e8b030', aura: { color: '255,214,90', mote: '255,240,180', fx: 'k_a_tempest', k: 0.3, tint: F.gold },
    sig: { name: '여의봉 늘이기', cd: 7, line: '늘어나라, 여의봉!', parts: [
      { shape: 'line', len: 7, w: 1.2, k: 1.6, fx: [['o_m_jeondo', 'stretch', F.gold]] },
      { shape: 'line', at: 'end', len: 7, off: Math.PI / 2, cross: true, w: 1.2, k: 1.2, delay: 0.3, fx: [['k_a_tempest', 'stamp', F.gold]] }] } },
  // 태염무신: 맞은 적 위에 불칼 ✕
  raid_musin: { name: '태염무신의 불칼', tint: '#d03a20', aura: { color: '255,80,40', mote: '255,170,90', fx: 'k_ab_embers', k: 0.6 },
    sig: { name: '태염 십자참', cd: 6, parts: [Math.PI / 4, -Math.PI / 4].map((off, i) => ({ shape: 'line', at: 'target', cross: true, off, len: 4, w: 1.2, k: 1.3, delay: i * 0.12,
      fx: [['k_ab_slash', 'stretch', F.red], ['cs_flameslash', 'stamp']] })) } },
  // 괴력난신 (이번 주의 괴수): 짓밟아 둘레를 두 겹으로
  raid_gwoe: { name: '괴수의 송곳니', tint: '#8a7a5a', aura: { color: '200,180,120', mote: '240,220,170', fx: 'k_m_quake', k: 0.5 },
    sig: { name: '괴수 짓밟기', cd: 7, parts: [
      { shape: 'circle', at: 'self', r: 1.8, k: 1.4, fx: [['k_p_daejijin', 'fit']] },
      { shape: 'band', at: 'self', r0: 1.8, r: 3.2, k: 1.2, delay: 0.3, fx: [['k_mk_quake', 'fit']] }] } },
  // 바루나: 맞은 자리에 소용돌이 — 둘레의 적을 끌어들이며 세 번
  raid_varuna: { name: '바루나의 물고리', tint: '#1fa8b8', aura: { color: '60,210,220', mote: '200,250,255', fx: 'k_u_p_swirl', k: 0.55, tint: F.teal },
    sig: { name: '심해의 소용돌이', cd: 8, line: '심해로 끌려가라!', parts: [0, 0.5, 1].map(d => ({ shape: 'circle', at: 'target', r: 2.2, k: 0.9, delay: d, pull: true,
      fx: [['k_a_whirl', 'fit', F.teal]] })) } },
  // 브리트라: 봉인의 안쪽 원, 이어 바깥 고리
  raid_brit: { name: '브리트라의 봉인', tint: '#6a2a8a', aura: { color: '160,60,220', mote: '220,160,255', fx: 'rx_darkcoil', k: 0.22 },
    sig: { name: '마왕의 봉인', cd: 7, parts: [
      { shape: 'circle', at: 'self', r: 2, k: 1.4, fx: [['rx_darkskull', 'fit']] },
      { shape: 'band', at: 'self', r0: 2, r: 3.6, k: 1.4, delay: 0.4, fx: [['rx_darkcoil', 'fit']] }] } },
  // 아그니: 맞은 적과 가까운 둘에게 불기둥
  raid_agni: { name: '아그니의 불기둥', tint: '#ff7a20', aura: { color: '255,130,30', mote: '255,220,120', fx: 'k_ab_embers', k: 0.7 },
    sig: { name: '불의 신의 기둥', cd: 7, line: '불의 신이여!', parts: [
      { shape: 'foes', range: 5, n: 3, r: 1.2, k: 2.2, fx: [['rx_flamecol', 'pillar']] },
      { shape: 'foes', range: 5, n: 3, r: 1.2, k: 0, delay: 0.15, fx: [['k_ab_molten', 'pillar']] }] } },
  // 아이라바타: 하늘에서 벼락 넷, 이어 발 구름
  raid_airavata: { name: '아이라바타의 상아', tint: '#e8dcb0', aura: { color: '255,240,190', mote: '200,220,255', fx: 'rx_skycircle', k: 0.3 },
    sig: { name: '하늘 코끼리의 벼락', cd: 7, parts: [
      { shape: 'foes', range: 6, n: 4, r: 1, k: 1.8, fx: [['rx_skypillar2', 'pillar']] },
      { shape: 'circle', at: 'self', r: 2, k: 0.8, delay: 0.3, fx: [['k_mk_quake', 'fit', F.ivory]] }] } },
  // 악마불가살: 둘레 바닥에서 산호 가시
  raid_yonggung: { name: '불가살의 산호가시', tint: '#e06a6a', aura: { color: '255,120,120', mote: '255,200,190', fx: 'k_u_p_bubble', k: 0.55, tint: F.pink },
    sig: { name: '산호 가시밭', cd: 7, parts: [
      { shape: 'band', at: 'self', r0: 0.5, r: 3, k: 2.4, fx: [['k_u_p_pillar_b', 'ringstamp', F.pink]] }] } },
  // 지하국대적: 뼈 팔이 앞을 반원으로 쓸어감
  raid_hell: { name: '지하국대적의 뼈낫', tint: '#8a1a1a', aura: { color: '230,60,30', mote: '255,140,80', fx: 'rx_hellbomb', k: 0.16 },
    sig: { name: '지옥 팔 휘두르기', cd: 7, line: '지옥으로 끌고 가마!', parts: [
      { shape: 'cone', r: 3.2, k: 2.4, fx: [['rx_bonearm2', 'fit']] },
      { shape: 'circle', at: 'target', r: 1.2, k: 0.6, delay: 0.25, fx: [['rx_hellcut', 'fit']] }] } },
  // 선계의 백두선인: 푸른 천뢰가 가까운 적 다섯에
  raid_heaven: { name: '백두선인의 천뢰선', tint: '#8ab8ff', aura: { color: '150,190,255', mote: '230,240,255', fx: 'rx_skycircle', k: 0.32 },
    sig: { name: '선계의 천뢰', cd: 7, parts: [
      { shape: 'foes', range: 6, n: 5, r: 1, k: 2.2, fx: [['rx_skypillar', 'pillar'], ['rx_skyball', 'fit']] }] } },
  // 이계의 기계 군주: 곧은 자홍 광선
  raid_igye: { name: '기계 군주의 광선포', tint: '#d050ff', aura: { color: '220,70,255', mote: '255,190,255', fx: 'rx_ig_ring', k: 0.5 },
    sig: { name: '사선 포격', cd: 6, line: '사선을 가른다.', parts: [
      { shape: 'line', len: 8, w: 1.2, k: 2.4, fx: [['rx_ig_pillar', 'beam'], ['rx_ig_shard', 'stamp']] },
      { shape: 'circle', at: 'end', r: 1.2, k: 0.5, delay: 0.2, fx: [['rx_ig_circle', 'fit']] }] } },
  // 사흉수 혼돈: 맞은 자리 넷에 혼돈의 틈
  raid_sahyung: { name: '혼돈의 사흉검', tint: '#c83a2a', aura: { color: '255,80,50', mote: '255,170,120', fx: 'k_m_chaos', k: 0.8 },
    sig: { name: '혼돈의 틈', cd: 7, parts: [0, 1, 2, 3].map(i => ({ shape: 'circle', at: 'target', spread: [i, 4, 1.6], r: 1.2, k: 0.7, delay: i * 0.12,
      fx: [['k_ab_darkburst', 'fit']] })) } },
  // 각성한 아수라: 여섯 팔이 여섯 갈래로
  raid_asura: { name: '아수라의 여섯 팔', tint: '#c0303a', aura: { color: '255,60,70', mote: '255,170,170', fx: 'k_rp_deadly', k: 0.3 },
    sig: { name: '여섯 팔의 난도', cd: 7, line: '여섯 팔로 찢어 주마!', parts: [0, 1, 2, 3, 4, 5].map(i => ({ shape: 'line', off: i * Math.PI / 3, len: 3.4, w: 1, k: 0.6,
      delay: i * 0.05, fx: [['k_ab_slash', 'stretch']] })) } },
  // 암흑왕: 일식 — 둘레가 칠흑에 잠겨 두 번
  raid_amheuk: { name: '암흑왕의 일식', tint: '#3a2a5a', aura: { color: '90,40,160', mote: '180,140,255', fx: 'rx_darkskull', k: 0.18 },
    sig: { name: '개기일식', cd: 8, line: '해를 가린다!', parts: [0, 0.6].map(d => ({ shape: 'circle', at: 'self', r: 3, k: 1.3, delay: d, fx: [['rx_darkcoil', 'fit', F.dark]] })) } },
  // 피의 제단의 주인: 맞은 적에 피의 광선, 둘레에 핏자국
  raid_abyss: { name: '제단 주인의 피칼', tint: '#b01828', aura: { color: '230,20,50', mote: '255,120,130', fx: 'rx_bloodink', k: 0.25 },
    sig: { name: '피의 의식', cd: 7, parts: [
      { shape: 'circle', at: 'target', r: 1.8, k: 0.8, fx: [['rx_bloodink', 'fit']] },
      { shape: 'circle', at: 'target', r: 1.2, k: 1.8, delay: 0.3, fx: [['rx_bloodbeam', 'pillar'], ['rx_hellcut', 'fit']] }] } },
  // 오타케마루: 세 명검이 맞은 적의 줄을 가로지름 (평행한 세 줄)
  raid_otake: { name: '오타케마루의 세 명검', tint: '#c8d0e0', aura: { color: '210,220,240', mote: '255,255,255', fx: 'k_mk_feint', k: 0.7, tint: F.steel },
    sig: { name: '삼명검 발도', cd: 7, line: '세 칼이 하나 된다!', parts: [-1, 0, 1].map((o, i) => ({ shape: 'line', at: 'target', cross: true, side: o, off: Math.PI / 2, len: 6, w: 0.9, k: 0.9,
      delay: i * 0.1, fx: [['k_ab_slash', 'stretch', F.steel]] })) } },
  // 봉인을 깬 구미호: 여우불 아홉이 맞은 자리 둘레에
  raid_gumiho: { name: '구미호의 아홉 꼬리', tint: '#f09040', aura: { color: '255,150,60', mote: '160,200,255', fx: 'g_china', k: 0.5, tint: F.blue },
    sig: { name: '아홉 꼬리 여우불', cd: 7, parts: [
      { shape: 'circle', at: 'target', r: 2.2, k: 2.2, fx: [['g_china', 'ringstamp', F.blue]] }] } },
  // 초우황: 겨눈 쪽으로 뿌리가 뻗고 끝에서 꽃이 터짐
  raid_choou: { name: '초우황의 꽃가시', tint: '#e070c0', aura: { color: '255,130,210', mote: '255,220,240', fx: 'k_u_p_swirl', k: 0.55, tint: F.pink },
    sig: { name: '꽃뿌리', cd: 7, line: '정원이 피어난다!', parts: [
      { shape: 'line', len: 5, w: 1.4, k: 1.4, fx: [['k_u_p_pillar_b', 'stamp', F.green]] },
      { shape: 'circle', at: 'end', r: 1.8, k: 1.2, delay: 0.3, fx: [['k_cl_blood', 'fit', F.pink]] }] } },
  // 바수키: 맞은 자리에 할라할라 독 — 터지고 독이 남음
  raid_vasuki: { name: '바수키의 독니', tint: '#4ab840', aura: { color: '110,230,80', mote: '200,255,170', fx: 'rx_vs_ring', k: 0.5 },
    sig: { name: '할라할라 독', cd: 7, line: '독에 녹아라!', parts: [
      { shape: 'circle', at: 'target', r: 2, k: 1.4, fx: [['rx_vs_coil', 'fit']],
        dot: { k: 0.3, n: 4, every: 0.6, fx: 'rx_vs_ring', scale: 0.45 } }] } },
  // 새 레이드 다섯 (2026-12-19)
  // 진여왕지주: 거미줄로 묶어 끌어들이고 그 자리에 독 웅덩이
  raid_jiju: { name: '진여왕지주의 독거미침', tint: '#a050d0', aura: { color: '190,90,220', mote: '240,190,255', fx: 'rx_vs_ring', k: 0.5, tint: F.violet },
    sig: { name: '거미줄 감옥', cd: 7, line: '거미줄에 걸렸구나!', parts: [
      { shape: 'circle', at: 'target', r: 2.2, k: 1, pull: true, fx: [['k_md_absorb', 'fit']] },
      { shape: 'circle', at: 'target', r: 1.4, k: 0.9, delay: 0.35, fx: [['rx_vs_bomb', 'fit', F.violet]],
        dot: { k: 0.25, n: 4, every: 0.5, fx: 'k_md_decay', scale: 0.5 } }] } },
  // 용마: 한 줄로 내달리고, 지나간 발자국 자리에 바람이 다시 일어남
  raid_yongma: { name: '용마의 바람갈기', tint: '#6ac898', aura: { color: '150,230,180', mote: '240,255,245', fx: 'k_a_whirl', k: 0.4 },
    sig: { name: '천리 돌진', cd: 6, line: '용마가 내달린다!', parts: [
      { shape: 'line', len: 6, w: 1.6, k: 2, fx: [['k_a_tempest', 'stamp']] },
      { shape: 'line', len: 6, w: 1.6, k: 0.8, delay: 0.45, fx: [['k_a_whirl', 'stamp']] }] } },
  // 수화 늑대왕: 만월이 떠오르고 앞을 발톱으로 할퀴어 감
  raid_suhwa: { name: '수화 늑대왕의 만월발톱', tint: '#b8c8f0', aura: { color: '190,210,255', mote: '240,245,255', fx: 'k_l_halfmoon', k: 0.45 },
    sig: { name: '만월 할퀴기', cd: 7, line: '달이 찼다!', parts: [
      { shape: 'circle', at: 'self', r: 2.6, k: 1.2, fx: [['k_l_moonfull', 'fit', F.moon]] },
      { shape: 'cone', r: 3, k: 1.6, delay: 0.3, fx: [['k_cl_claw', 'fit']] }] } },
  // 청린 용장: 창끝의 물살이 뻗고 끝에서 물감옥이 적을 끌어 가둠
  raid_cheongrin: { name: '청린 용장의 수옥창', tint: '#3a8ae0', aura: { color: '70,170,255', mote: '200,235,255', fx: 'k_u_p_bubble', k: 0.5 },
    sig: { name: '물감옥', cd: 7, line: '물속에 가둔다!', parts: [
      { shape: 'line', len: 5, w: 1.2, k: 1.6, fx: [['k_cl_haeil', 'stamp']] },
      { shape: 'circle', at: 'end', r: 1.6, k: 1.2, delay: 0.3, pull: true, fx: [['k_u_p_bubble', 'fit']] }] } },
  // 스바르가의 수호천장: 둘레의 적마다 하늘 창이 꽂히고 발밑에 해가 뜸
  raid_svarga: { name: '수호천장의 천창', tint: '#e8b040', aura: { color: '255,205,90', mote: '255,240,180', fx: 'k_u_dk_gold', k: 0.5 },
    sig: { name: '천창무', cd: 7, line: '하늘 문을 지킨다!', parts: [
      { shape: 'foes', range: 6, n: 6, r: 0.9, k: 1.6, fx: [['rx_skypillar2', 'pillar'], ['k_dk_goldhit', 'fit']] },
      { shape: 'circle', at: 'self', r: 2, k: 0.9, delay: 0.35, fx: [['k_m_sun', 'fit']] }] } },
};

/** 판정 하나를 글로 (보이는 숫자 = 실제 값). */
const SHAPE_TEXT = p => p.shape === 'line' ? `${p.len}칸 줄 (폭 ${p.w}칸)` : p.shape === 'cone' ? `앞 반원 ${p.r}칸` : p.shape === 'band' ? `둘레 ${p.r0}~${p.r}칸 고리`
  : p.shape === 'foes' ? `${p.range}칸 안 적 ${p.n}명에게 반지름 ${p.r}칸` : `${p.at === 'self' ? '몸 둘레' : p.at === 'end' ? '끝자리' : '맞은 자리'} 반지름 ${p.r}칸`;
/** 특수 효과의 글: 이름, 언제, 무엇을, 얼마나 (격 위력의 몇 배). */
export function bossSigText(S) {
  const hit = S.parts.filter(p => p.k > 0);
  const tot = hit.reduce((a, p) => a + p.k * (p.hits || 1), 0) + hit.reduce((a, p) => a + (p.dot ? p.dot.k * p.dot.n : 0), 0);
  const same = hit.every(p => p.shape === hit[0].shape && p.k === hit[0].k && (p.len || p.r) === (hit[0].len || hit[0].r));
  const what = same && hit.length > 1 ? `${SHAPE_TEXT(hit[0])} ${hit.length}번` : hit.map(SHAPE_TEXT).join(', 이어 ');
  const extra = [hit.some(p => p.pull) ? '적을 가운데로 끌어옴' : '', hit.some(p => p.dot) ? `독 ${hit.find(p => p.dot).dot.n}번` : ''].filter(Boolean).join(', ');
  return `${S.name}: 때릴 때 ${S.cd}초마다, ${what}${extra ? `, ${extra}` : ''}. 격 위력의 ${Math.round(tot * 100)}% (맞은 적마다)`;
}

const one = (raid, d) => ({
  id: 'cr_bg_' + raid.replace(/^raid_/, ''), bossGear: raid, boss: true, group: '보스 장비', kind: 'weapon', special: true, noCoordi: true,
  name: d.name, picName: d.name, look: {}, base: {}, tint: {}, opt: d.opt || 'boss', mats: {}, gold: 0, starStep: BOSS_GEAR_TIER.starStep, aura: null,
});
/** 구운 그림 (tools/boss_gear_assets.py → GEAR_DIR/ybossgear_add, tools/repack_from_apk.py가 합침): 바탕 무기 레이어에 보스 그림 조각을 칸마다
 *  무기 끝에 붙이고 보스 빛깔을 구워 넣은 레이어와, 그 레이어의 한 칸을 그대로 오린 아이콘 (입은 모습 = 아이콘). */
export const bossLayer = (raid, cls) => `s_bg_${raid.replace(/^raid_/, '')}_${cls}`;
export const bossIconKey = (raid, cls) => `보스장비:${raid}:${cls}`;
/** 보스 장비 (items.js가 맨 끝에 넣고 값과 바탕을 채움). */
export const BOSS_ITEMS = Object.entries(BOSS_GEAR).map(([raid, d]) => one(raid, d));
export const BOSS_ITEM_OF = Object.fromEntries(BOSS_ITEMS.map(c => [c.bossGear, c.id]));
export { BOSS_BASE };
