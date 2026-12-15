// 영웅의 무기 줄 (2026-12-15, 사용자: 스타일룸의 "일만 → 백인 → 천인 → 백만 → 영웅" 무기를 직업마다 제 성장 줄로): 데이터만 — items.js가 다른 모든
// 특수 장비 뒤(끝판 갈래 무기 뒤)에 넣는다(저장된 자리는 하나도 안 움직인다). docs/9cha_rules.md "영웅의 무기 줄".
//
// 그림: 원작 스타일룸의 한 계열(일만X, 백인X, 천인X, 백만X, [점핑]영웅X), 직업마다 그 종류 하나. 종류는 원작 착용 렌더의 치기 동작으로 맞춤
// (원작은 무기 종류가 동작을 정함; region.js 천축 무기와 같은 셈): 형벌장 = 앞으로 내지르기(봉, 주술사), 베기창 = 찌르기(무사), 도살궁 = 활,
// 멸화포 = 쏘아 날림(천인), 살태도·절단도·매화도·대구겸 = 휘두르는 칼(전사·도적·도깨비 화도·차사의 큰 낫), 신령제 = 크게 휘두르는 초승달(장, 도사),
// 천구의 = 위에서 내리치는 고리(단봉, 마도사), 위령선 = 주먹 곁에서 휘두르는 부채(격투가: 심연 무기의 선과 같은 까닭).
// 단마다 그림이 달라야 해 원작 단을 모두 그려 견줌(아이콘을 같은 크기로 겹쳐 본 모양과 밝기 결): 같은 그림(백만X의영혼 = 백만X, 영웅천구의 = 백만천구의)과
// 색만 조금 바꾼 것(살태도 일만 = 백만, 백인 = 천인; 신령제 일만 = 백만, 백인 = 천인; 대구겸 일만 = 백만, 백인 = 천인; 멸화포 백인 = 천인;
// 베기창 일만 = 백만; 절단도 백만 = 영웅)은 하나만 남김. 영웅 단은 백만 단 그림을 온통 검게 다시 칠한 것이라(빛깔이 통째로 바뀜) 따로 셈.
// 다른 장비가 이미 쓰는 그림도 뺌: 백만위령선(토벌의 보물), 백만베기창(심연 무기 창술사 모습). 그래서 직업마다 단 수가 다르다(2 ~ 5).
//
// 등급(무기 ★1 → ★5, starStep 0.25; 사다리: items.js "장비 티어"): 조합 무기가 없던 사냥터에 한 단씩
//   1 일만  14.0 → 15.0   지옥(화탕·한빙, Lv 18~19)         — 그 땅의 무기 13.5, 천축 1단 14.4 앞
//   2 백인  14.6 → 15.6   조드 끝자락(자귀의 늪·구아람, Lv 20)
//   3 천인  15.4 → 16.4   지하 묘지 깊은 곳(고통의 전당·혼돈의 성역·세계석 요새, Lv 24~26)
//   4 백만  17.4 → 18.4   백귀야행의 땅(검은 해변·기괴한 숲·영혼 바다, Lv 35~38) — 그 땅의 무기 16 ~ 16.8
//   5 영웅  18.0 → 19.0   천축 깊은 곳(사막의 폭풍·스바르가·시바, Lv 39~41)과 구미호 레이드 — 끝판 갈래 무기와 같은 줄(한 벌 효과는 없음)
// 얻는 길: 조합(앞 단 ★5가 들어감, 장비 계보), 그 땅 보스가 드물게 완성품(game.js GEAR_FIND, 사흉수·갈래 장비와 같은 길).

import { WEAPON_LOOK } from './itemdefs.js';

// 직업: [종류, 남긴 단]
export const HERO_LINE = {
  warrior: ['살태도', [3, 4, 5]], rogue: ['절단도', [1, 2, 3, 5]], mage: ['형벌장', [1, 2, 3, 4, 5]], poet: ['신령제', [3, 4, 5]],
  archer: ['도살궁', [1, 2, 3, 4, 5]], lancer: ['베기창', [1, 2, 3, 5]], monk: ['위령선', [1, 2, 3, 5]], magus: ['천구의', [1, 2, 3, 4]],
  celestial: ['멸화포', [1, 3, 4, 5]], dokkaebi: ['매화도', [1, 2, 3, 4]], reaper: ['대구겸', [3, 4]],
};
const STEP_NAME = { 1: '일만', 2: '백인', 3: '천인', 4: '백만', 5: '영웅' };
const WK = { warrior: 'w', rogue: 'r', mage: 'm', poet: 'p', archer: 'a', lancer: 'l', monk: 'mk', magus: 'md', celestial: 'cl', dokkaebi: 'dk', reaper: 'rp' };
export const HERO_STEP = {
  1: { pow: 14.0, opt: 'haste', needs: 'hwatang', dropFrom: ['hwatang', 'hanbing'], mats: { soul: 8, ember: 4, kalpa: 12, silver2: 4 }, gold: 16000 },
  2: { pow: 14.6, opt: 'life', needs: 'jagwi', dropFrom: ['jagwi', 'oldaram'], mats: { soul: 10, kalpa: 16, silver2: 6, scroll: 1 }, gold: 22000 },
  3: { pow: 15.4, opt: 'power', needs: 'abyss2', dropFrom: ['abyss2', 'abyss3', 'abyss4'], mats: { soul: 12, essence: 10, kalpa: 20, scroll: 2, silver3: 1 }, gold: 30000 },
  4: { pow: 17.4, opt: 'speed', needs: 'bg_black', dropFrom: ['bg_black', 'bg_bizarre', 'bg_soulsea'], mats: { hyeoljeong: 10, amgyeol: 6, essence: 14, kalpa: 26, scroll: 3 }, gold: 56000 },
  5: { pow: 18.0, opt: 'boss', proc: 'execute', needs: 'in_sandstorm', dropFrom: ['in_sandstorm', 'in_svarga', 'in_shiva', 'raid_gumiho'],
    mats: { naga: 14, amgyeol: 8, essence: 16, kalpa: 30, scroll: 3, silver3: 1 }, gold: 70000 },
};
const G_HL = '영웅의 무기 (일만, 백인, 천인, 백만, 영웅)';
/** The original item a class's step is drawn from, and its name in the game (the original's, without [점핑]). */
export const heroItem = (c, step) => (step === 5 ? '[점핑]영웅' : STEP_NAME[step]) + HERO_LINE[c][0];
export const heroName = (c, step) => STEP_NAME[step] + HERO_LINE[c][0];
/** The art key (tools/hero_weapons.json) and worn layer (tools/route_weapon_assets.py --set=yw) of a class's step. */
export const heroKey = (c, step) => `yw_${WK[c]}_${step}`;
// 손에 든 모습의 빛: 백만은 옅은 번짐, 영웅은 검은 칠 위로 흰 속빛(불티 없음)
const DRESS = { 4: { tint: 0, glow: 0.36, glowColor: '#ffd9a0', flames: 0, fsc: 0.5 }, 5: { tint: 0, glow: 0.55, glowColor: '#cfe2ff', core: '#ffffff', flames: 0, fsc: 0.5 } };

export const HERO_WEAPONS = [];
for (const [c, [, steps]] of Object.entries(HERO_LINE)) {
  steps.forEach((step, i) => {
    const S = HERO_STEP[step];
    HERO_WEAPONS.push({
      id: `cr_yw_${c}_${step}`, group: G_HL, kind: 'weapon', legend: true, only: [c], heroStep: step, pic: 'name', noCoordi: true,
      name: heroName(c, step), picName: heroItem(c, step), worn: { [c]: 's_mp_' + heroKey(c, step) }, look: WEAPON_LOOK,
      ...(DRESS[step] ? { dress: DRESS[step] } : {}), starStep: 0.25, pow: S.pow, opt: S.opt, ...(S.proc ? { proc: S.proc } : {}),
      ...(i ? { from: `cr_yw_${c}_${steps[i - 1]}` } : {}), needs: S.needs, dropFrom: S.dropFrom, mats: S.mats, gold: S.gold,
    });
  });
}
