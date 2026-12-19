// 무사·격투가 손맛 (직업 매력 개편 2026-12-19, 사용자 "공을 들인 전사 도적 빼고는 매력도 없고 다 이상해").
// 두 근접 직업을 전사(베기)와 가르는 수치와 소리. 그리는 일은 game.js 「무사·격투가 손맛」.
//   무사: 창의 긴 사거리. 찌르기는 뒤로 당겼다가 줄 끝까지 내지르고(창대가 맞는 칸 끝까지 뻗는다), 휘두르기는 맞는 삼각형만큼
//         반달을 긋고, 돌진은 줄을 꿰뚫고 지나간다.
//   격투가: 짧게 끊어 치는 주먹 연타, 마지막 한 방은 멈칫(hitStop)과 충격파, 장풍은 줄을 따라 번지는 파동.
// 외부 소리 ext_l_*, ext_mk_* (docs/ext_assets.md 「무사·격투가 타격음」, CC0).
import { YEON_TICKS } from './yeon_sounds.js';

export const LANCER_FEEL = {
  wind: 0.05, // 찌르기 전에 창을 당기는 틈 (s)
  lunge: 2.4, // 내지를 때 몸이 나가는 정도 (전사의 베기 1)
  shaft: '#eaf6ff', glow: 'rgba(120,196,255,0.55)', tip: '#ffffff', // 창대와 창끝 빛
  arcCol: '234,246,255', arcGlow: '110,190,255', // 휘두르기 반달
  sweepT: 0.13, // 반달이 한쪽에서 다른 쪽까지 도는 데 (s)
  through: 0.16, // 돌진이 줄을 꿰뚫고 지나가는 데 (s)
};

export const MONK_FEEL = {
  gap: 0.075, // 주먹 연타 사이 (전사의 베기는 0.14 이상)
  lunge: 0.7, // 주먹마다 몸이 나가는 정도
  stop: 0.045, // 마지막 한 방의 멈칫 (사냥만, 손맛 예산 안)
  ring: '255,226,170', // 충격파 고리 빛
  palm: '236,244,255', // 장풍 파동 빛
};

// 연타 타격음 (audio.js blow): 무사는 쇠끝이 박히는 짧고 높은 소리, 격투가는 주먹이 꽂히는 짧은 소리 셋을 돌아가며.
// 전에는 무사가 풍운보·선천기공의 버프 소리(가장 큰 곳이 0.9초 뒤라 타격 틱이 먹먹했다), 격투가는 한 소리를 높낮이만 바꿔 썼다.
YEON_TICKS.cls.lancer = ['ext_l_stab1', 'ext_l_stab2', 'ext_l_stab1@1.08'];
YEON_TICKS.cls.monk = ['ext_mk_jab1', 'ext_mk_jab2', 'ext_mk_jab3'];
// 큰 기술 몇은 제 소리 (주먹의 무게가 다른 것)
YEON_TICKS.skill.mk_muhan = ['ext_mk_jab1@1.1', 'ext_mk_jab3@1.05', 'ext_mk_jab2@1.12'];
YEON_TICKS.skill.mk_kyokushin = ['ext_mk_heavy', 'ext_mk_jab3@0.9'];
YEON_TICKS.skill.mk_body = ['ext_mk_heavy@1.1', 'ext_mk_jab1@0.9'];
YEON_TICKS.skill.l_halfmoon = ['ext_l_stab2@0.9', 'ext_l_stab1@0.95'];
YEON_TICKS.skill.l_waves = ['ext_l_stab2@0.88', 'ext_l_stab1@0.92'];

