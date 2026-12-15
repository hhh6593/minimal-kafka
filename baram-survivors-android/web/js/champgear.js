// 패자의 황금 한 벌 (2026-12-13, 사용자 "보상체계도 수립해봐 장비를 더 추가해도 좋음 챔피언을 위한 무언가"): 대회에서만 얻는 장비 셋.
// 원작 스타일룸의 패자황금 줄(패자황금갑주는 이미 피의 제단의 이름난 갑옷)에서 투구와 신복, 금빛 등 망토를 11직업 연 영웅에
// (tools/champ_assets.py, 레이어 s_mp_pj_*). 아이콘은 원작 아이템 렌더(gicon, 이름으로).
// 데이터만: items.js가 모든 장비 뒤(이스터에그 뒤)에 특수 장비('sp:' + id)로 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 얻는 법 (대장장이 조합 없음, 떨어지지도 않음): 그 대회를 처음 이기면 모든 직업 가방에 하나씩 (콜라보 무기와 같은 길, game.js grantChamp).
//   투구 = 콜로세움 우승, 신복 = 지역 챔피언 증표 열여섯(팔도 제패), 망토 = 주말 토너먼트 우승.
// 별: 챔피언 휘장(colosseum.js CHAMP_MARK, 대회 성적마다)으로 올린다. 모든 직업이 함께 오른다.
// 등급 (★1, 별 하나 starStep 0.25 → ★5 +1): 세 부위 모두 19, 피의 제단의 신화와 같은 줄 (★5 20).
// (2026-12-15, 사용자 "패자장비도 얻기위해선 꽤나 스펙이 높은 애들과 상대해서 이겨야해서 장비 등급이 더 높아야 할 것 같고": 투구·망토 17.2,
//  신복 17.6이던 것. 콜로세움·팔도 제패·주말 토너먼트는 13만대 고수를 이겨야 하는 자리라 사냥의 꼭대기와 나란히)
// 두 부위를 입으면 「패자의 위엄」, 세 부위면 한 줄 더 (armory.js musinSetOf). 신화와 같은 등급이라 각성은 없다(19 ★5가 이미 20).

import { byClass } from './itemdefs.js';

export const CHAMP_TIER = { helm: 19, armor: 19, cape: 19, starStep: 0.25 };
// 별 올리기: ★n → ★n+1 에 드는 챔피언 휘장
export const CHAMP_STAR_COST = [0, 8, 14, 22, 34];
const G_CH = '패자의 황금 (대회 챔피언 전용)';
const LOOK = { helmet: '북방의남자투구', armor: '황혼의갑주', cape: '몰락자망토' };

const piece = (part, kind, item, name, pow, opt, extra, proc, how) => ({
  id: `cr_pj_${part}`, group: G_CH, kind, legend: true, special: true, champ: part, set: 'pj', pic: 'name', noCoordi: true,
  name, picName: item, worn: byClass(() => `s_mp_pj_${part}`), look: LOOK[kind], starStep: CHAMP_TIER.starStep,
  pow, opt, extra, proc, how, mats: {}, gold: 0,
});

export const CHAMP_GEAR = [
  piece('helm', 'helmet', '패자황금투구', '패자황금투구', CHAMP_TIER.helm, 'power', 'critdmg', 'rage', '콜로세움 우승'),
  piece('armor', 'armor', '패자황금신복', '패자황금신복', CHAMP_TIER.armor, 'life', 'final', 'barrier', '지역 챔피언 증표 열여섯 (팔도 제패)'),
  piece('cape', 'cape', '황금빛망또', '패자의 황금빛망또', CHAMP_TIER.cape, 'haste', 'vamp', 'swift', '주말 토너먼트 우승'),
  // (2026-12-15, 사용자 "신복과 갑주는 동일선상에 두고 무한장에서 얻을 수 있는 유저가 선택 가능하게"): 신복의 짝 패자황금갑주. 신복과 수치·별·한 벌
  // 효과가 같고 생김새만 다르다(신복은 아래가 퍼진 옷, 갑주는 다리가 갈라진 갑옷). 팔도 제패 때 둘이 함께 가방에 들고 입을 것을 고른다.
  // 별은 신복과 하나로 오른다(game.js champStarSet). 피의 제단에 있던 같은 이름의 갑옷은 동국비호자흑광갑주가 되었다(helms.js).
  { ...piece('gapju', 'armor', '패자황금갑주', '패자황금갑주', CHAMP_TIER.armor, 'life', 'final', 'barrier', '지역 챔피언 증표 열여섯 (팔도 제패), 신복과 함께'), alt: 'armor' },
];
/** 한 벌 효과 (armory.js musinSetOf): 두 부위 'pj', 세 부위 'pj3'. */
export const CHAMP_SET = {
  pj: { name: '패자의 위엄', lines: ['guard', 'final'], text: '방어 +3, 최종 피해 +5%', when: '패자의 황금 두 부위 착용 시, 세 부위면 치명타 피해 +25% 더' },
  pj3: { name: '패자의 위엄 (세 부위)', lines: ['guard', 'final', 'critdmg'], text: '방어 +3, 최종 피해 +5%, 치명타 피해 +25%', when: '패자의 황금 세 부위 착용 시' },
};

/** Every picture these pieces show (tools/champ_assets.py icons). */
export function champNames() {
  return CHAMP_GEAR.map(c => c.picName);
}
