// 끝판 갈래 장비 (2026-12-15, 사용자 "장비들이 16 ~ 17단에서 최종 장비로 가는 루트가 단일화되어 있어서 ai들도보면 최종 장비 세팅이 다양하지가
// 않네 … 장비 특성 살려서 세팅별 차이를 두는 의미가 없을거 같아. 장비 추가작업을 수행해야해"): 투구·갑옷·방패·망토의 18등급(★5 19)에
// 세 갈래 한 벌. 마옥천관(17.4)과 피의 제단의 신화(19) 사이, 저마다 다른 레이드에서 나고 다른 길을 민다:
//   금강불괴 (아수라·사흉수탑) — 방어와 체력, 가시·호신강기·회생. 한 벌이면 방어 +3, 체력 +40 (세 부위: 방어 +3 더, 가시)
//   천살성 (암흑왕·피의 제단) — 치명타와 보스 피해, 분노·추격. 한 벌이면 치명타 확률 +4%, 치명타 피해 +25% (세 부위: 치명타 확률 +4% 더, 최종 피해 +5%)
//   풍운조화 (백귀야행의 두 레이드·구미호) — 이동과 기술 재사용, 질풍·추격. 한 벌이면 이동 +10%, 기술 재사용 -8% (세 부위: 기술 재사용 -8% 더, 추격)
// 등급은 신화보다 하나 아래: 단련(enhance.js, +15에서 ★5 19 → 20.2)과 한 벌 효과, 잠재 공명으로 신화를 이기는 길. 각성은 없다(game.js awakenFam).
// 데이터만: items.js가 모든 장비 뒤(피의 제단의 둘째 갑옷 뒤)에 특수 장비('sp:' + id)로 넣는다(저장된 자리는 하나도 안 움직인다).
// 그림: 연의 코디 하나를 입은 모습(base)과 그 아이콘으로 (다른 장비가 쓰지 않는 것만, 손으로 그린 것 없음).

import { each } from './itemdefs.js';

export const ROUTE_TIER = { pow: 18, starStep: 0.25 };
const LOOK = { helmet: '북방의남자투구', armor: '황혼의갑주', shield: '일광방패', cape: '몰락자망토' };
const SHIELDED = ['warrior', 'rogue', 'mage', 'poet'];
const G_RT = '끝판 갈래 장비 (레이드 보스가 드물게, 대장장이 조합)';

const piece = (set, part, kind, name, base, opt, extra, proc, raids, mats, gold) => ({
  id: `cr_rt_${set}_${part}`, group: G_RT, kind, legend: true, set: 'rt_' + set, route: set, name, base: each(base), look: LOOK[kind],
  starStep: ROUTE_TIER.starStep, pow: ROUTE_TIER.pow, opt, extra, proc, needs: raids[0], dropFrom: raids, mats, gold,
  ...(kind === 'shield' ? { only: SHIELDED } : {}),
});
const KG = ['raid_asura', 'raid_sahyung'], CS = ['raid_amheuk', 'raid_abyss'], PW = ['raid_otake', 'raid_choou', 'raid_gumiho'];
const M_KG = { hyeoljeong: 16, amgyeol: 8, essence: 18, kalpa: 26, scroll: 3 }, M_CS = { amgyeol: 14, hyeoljeong: 12, essence: 18, kalpa: 26, scroll: 3 }, M_PW = { amgyeol: 12, naga: 8, essence: 18, kalpa: 26, scroll: 3 };

export const ROUTES = [
  // 금강불괴: 국사무쌍 자금관, 삼도천사자 갑옷, 관우 어깨 각반, 오작교 수호날개
  piece('kg', 'helm', 'helmet', '금강자금관', 803029, 'guard', 'life', 'mend', KG, M_KG, 56000),
  piece('kg', 'armor', 'armor', '금강불괴갑', 803369, 'life', 'guard', 'barrier', KG, M_KG, 60000),
  piece('kg', 'shield', 'shield', '금강호신견', 804031, 'guard', 'floor', 'thorn', KG, M_KG, 56000),
  piece('kg', 'cape', 'cape', '금강수호익', 803603, 'life', 'regen', 'killheal', KG, M_KG, 56000),
  // 천살성: 흉조의 집행관의 뿔, 사신 롱 코트, 아지태의 기운이 서린 왼손, 아지태의 검은 날개
  piece('cs', 'helm', 'helmet', '천살흉각', 803098, 'boss', 'crit', 'hunter', CS, M_CS, 56000),
  piece('cs', 'armor', 'armor', '천살흑포', 803331, 'boss', 'critdmg', 'rage', CS, M_CS, 60000),
  piece('cs', 'shield', 'shield', '천살마수', 804024, 'boss', 'critdmg', 'rage', CS, M_CS, 56000),
  piece('cs', 'cape', 'cape', '천살흑익', 803720, 'boss', 'crit', 'hunter', CS, M_CS, 56000),
  // 풍운조화: 푸른 용의 뿔, 은익섬광 의상, 백의 무사의 은색 팔찌, 밤의 인도자 날개
  piece('pw', 'helm', 'helmet', '풍운청룡각', 2803056, 'haste', 'crit', 'hunter', PW, M_PW, 56000),
  piece('pw', 'armor', 'armor', '풍운은익의', 803429, 'speed', 'haste', 'swift', PW, M_PW, 60000),
  piece('pw', 'shield', 'shield', '풍운은환', 804061, 'haste', 'final', 'swift', PW, M_PW, 56000),
  piece('pw', 'cape', 'cape', '풍운비익', 803626, 'speed', 'final', 'swift', PW, M_PW, 56000),
];
/** 한 벌 효과 (armory.js musinSetOf): 두 부위 'rt_<갈래>', 세 부위 이상 'rt3_<갈래>'. */
export const ROUTE_SET = {
  rt_kg: { name: '금강불괴', lines: ['guard', 'life'], text: '방어 +3, 체력 +40', when: '금강 두 부위 착용 시, 세 부위면 방어 +3과 가시 더' },
  rt3_kg: { name: '금강불괴 (세 부위)', lines: ['guard', 'life', 'guard'], proc: 'thorn', text: '방어 +6, 체력 +40, 가시', when: '금강 세 부위 착용 시' },
  rt_cs: { name: '천살성', lines: ['crit', 'critdmg'], text: '치명타 확률 +4%, 치명타 피해 +25%', when: '천살 두 부위 착용 시, 세 부위면 치명타 확률 +4%와 최종 피해 +5% 더' },
  rt3_cs: { name: '천살성 (세 부위)', lines: ['crit', 'critdmg', 'crit', 'final'], text: '치명타 확률 +8%, 치명타 피해 +25%, 최종 피해 +5%', when: '천살 세 부위 착용 시' },
  rt_pw: { name: '풍운조화', lines: ['speed', 'haste'], text: '이동 속도 +10%, 기술 재사용 -8%', when: '풍운 두 부위 착용 시, 세 부위면 기술 재사용 -8%와 추격 더' },
  rt3_pw: { name: '풍운조화 (세 부위)', lines: ['speed', 'haste', 'haste'], proc: 'hunter', text: '이동 속도 +10%, 기술 재사용 -16%, 추격', when: '풍운 세 부위 착용 시' },
};
// (나중에 입은 모습의 레이어를 원작 스타일룸에서 따로 만들 때: tools/champ_assets.py에 넣을 원작 아이템 이름은 docs/9cha_rules.md)
