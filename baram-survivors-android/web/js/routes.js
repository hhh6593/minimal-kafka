// 끝판 갈래 장비 (2026-12-15, 사용자 "장비들이 16 ~ 17단에서 최종 장비로 가는 루트가 단일화되어 있어서 ai들도보면 최종 장비 세팅이 다양하지가
// 않네 … 장비 특성 살려서 세팅별 차이를 두는 의미가 없을거 같아. 장비 추가작업을 수행해야해"): 투구·갑옷·방패·망토의 18등급(★5 19)에
// 세 갈래 한 벌. 마옥천관(17.4)과 피의 제단의 신화(19) 사이, 저마다 다른 레이드에서 나고 다른 길을 민다:
//   금강불괴 (아수라·사흉수탑) — 방어와 체력, 가시·호신강기·회생. 한 벌이면 방어 +3, 체력 +40 (세 부위: 방어 +3 더, 가시)
//   천살성 (암흑왕·피의 제단) — 치명타와 보스 피해, 분노·추격. 한 벌이면 치명타 확률 +4%, 치명타 피해 +25% (세 부위: 치명타 확률 +4% 더, 최종 피해 +5%)
//   풍운조화 (백귀야행의 두 레이드·구미호) — 이동과 기술 재사용, 질풍·추격. 한 벌이면 이동 +10%, 기술 재사용 -8% (세 부위: 기술 재사용 -8% 더, 추격)
// 등급은 신화보다 하나 아래: 단련(enhance.js, +15에서 ★5 19 → 20.2)과 한 벌 효과, 잠재 공명으로 신화를 이기는 길. 각성은 없다(game.js awakenFam).
// 데이터만: items.js가 모든 장비 뒤(피의 제단의 둘째 갑옷 뒤)에 특수 장비('sp:' + id)로 넣는다(저장된 자리는 하나도 안 움직인다).
// 그림 (2026-12-16, 사용자 "끝판 갈래장비는 너무 등급에 비해 조잡한데 외형이 다른 후보군을 찾아보도록해"): 처음엔 연의 코디 하나씩(base)이었는데
//   작은 머리 장식·어깨 각반·손의 기운이라 18등급인데 맨몸에 가까워 보였다(마옥천관 17.4·패자의 황금 19·피의 제단 갑주 19 곁에서).
//   이제 원작 스타일룸(넥슨 아바타 서버)의 아이템 가운데 다른 장비·코디가 쓰지 않는 것(같은 그림의 다른 이름까지 살핌)을 11직업 연 영웅에
//   (tools/route_gear_assets.py, tools/route_gear.json: 레이어 s_mp_rt_<갈래>_<부위>, 방패는 방패 드는 넷에만). 아이콘은 그 아이템의 원작 그림(gicon, item).
//   갈래마다 한 빛깔: 금강 = 금빛과 흰빛의 수호자, 천살 = 검붉은 마귀, 풍운 = 푸르고 흰 바람. 그 레이어가 없는 빌드는 처음의 연 코디(base) 그대로.

import { each, byClass, WEAPON_LOOK } from './itemdefs.js';

export const ROUTE_TIER = { pow: 18, starStep: 0.25 };
const LOOK = { helmet: '북방의남자투구', armor: '황혼의갑주', shield: '일광방패', cape: '몰락자망토' };
const SHIELDED = ['warrior', 'rogue', 'mage', 'poet'];
const G_RT = '끝판 갈래 장비 (레이드 보스가 드물게, 대장장이 조합)';

const piece = (set, part, kind, name, item, base, opt, extra, proc, raids, mats, gold) => ({
  id: `cr_rt_${set}_${part}`, group: G_RT, kind, legend: true, set: 'rt_' + set, route: set, name, base: each(base), look: LOOK[kind],
  pic: 'name', gmIcon: true, noCoordi: true, picName: item, worn: byClass(() => `s_mp_rt_${set}_${part}`),
  starStep: ROUTE_TIER.starStep, pow: ROUTE_TIER.pow, opt, extra, proc, needs: raids[0], dropFrom: raids, mats, gold,
  ...(kind === 'shield' ? { only: SHIELDED } : {}),
});
const KG = ['raid_asura', 'raid_sahyung'], CS = ['raid_amheuk', 'raid_abyss', 'raid_suhwa'], PW = ['raid_otake', 'raid_choou', 'raid_gumiho', 'raid_cheongrin', 'raid_svarga']; // (새 레이드 2026-12-19: 끝판 갈래도 새 레이드에서)
const M_KG = { hyeoljeong: 16, amgyeol: 8, essence: 18, kalpa: 26, scroll: 3 }, M_CS = { amgyeol: 14, hyeoljeong: 12, essence: 18, kalpa: 26, scroll: 3 }, M_PW = { amgyeol: 12, naga: 8, essence: 18, kalpa: 26, scroll: 3 };

export const ROUTES = [
  // 금강불괴 (흰빛·붉은빛·금빛의 천상 수호자): 인왕산용문투구, 태광천신신복, 고구려상급전투방패(큰 방패), 천사날개(은빛)
  //   (base: 처음의 연 코디 국사무쌍 자금관, 삼도천사자 갑옷, 관우 어깨 각반, 오작교 수호날개)
  piece('kg', 'helm', 'helmet', '금강용문투구', '인왕산용문투구', 803029, 'guard', 'life', 'mend', KG, M_KG, 56000),
  piece('kg', 'armor', 'armor', '금강불괴갑', '태광천신신복10성', 803369, 'life', 'guard', 'barrier', KG, M_KG, 60000),
  piece('kg', 'shield', 'shield', '금강호신패', '고구려상급전투방패', 804031, 'guard', 'floor', 'thorn', KG, M_KG, 56000),
  piece('kg', 'cape', 'cape', '금강수호익', '천사날개', 803603, 'life', 'regen', 'killheal', KG, M_KG, 56000),
  // 천살성 (검은 날개와 핏빛 발톱의 마귀): 암흑룡인의투구, 부여영웅갑옷(검은 깃 날개), 귀룡신부(붉은 발톱), 암흑룡의망토(핏빛 용 날개)
  //   (base: 흉조의 집행관의 뿔, 사신 롱 코트, 아지태의 기운이 서린 왼손, 아지태의 검은 날개)
  piece('cs', 'helm', 'helmet', '천살흉각', '암흑룡인의투구', 803098, 'boss', 'crit', 'hunter', CS, M_CS, 56000),
  piece('cs', 'armor', 'armor', '천살흑포', '[점핑]부여영웅갑옷(여)', 803331, 'boss', 'critdmg', 'rage', CS, M_CS, 60000),
  piece('cs', 'shield', 'shield', '천살마수', '귀룡신부', 804024, 'boss', 'critdmg', 'rage', CS, M_CS, 56000),
  piece('cs', 'cape', 'cape', '천살흑익', '암흑룡의망토', 803720, 'boss', 'crit', 'hunter', CS, M_CS, 56000),
  // 풍운조화 (흰 구름과 바람): 인어전사투구(푸른 깃), 환인신의(구름 자락), 대양의깃발(바람 깃발), 천사의날개(푸르고 흰 큰 날개)
  //   (base: 푸른 용의 뿔, 은익섬광 의상, 백의 무사의 은색 팔찌, 밤의 인도자 날개)
  piece('pw', 'helm', 'helmet', '풍운익관', '인어전사투구', 2803056, 'haste', 'crit', 'hunter', PW, M_PW, 56000),
  piece('pw', 'armor', 'armor', '풍운백운의', "환인신의'1성", 803429, 'speed', 'haste', 'swift', PW, M_PW, 60000),
  piece('pw', 'shield', 'shield', '풍운기', '대양의깃발', 804061, 'haste', 'final', 'swift', PW, M_PW, 56000),
  piece('pw', 'cape', 'cape', '풍운비익', '천사의날개', 803626, 'speed', 'final', 'swift', PW, M_PW, 56000),
];
// ---- 끝판 갈래 무기 (2026-12-15, 사용자 "무기류는 넣은게 없나보네 저게 다야..?"): 갈래마다 11직업의 무기 하나씩, 33점. 같은 18등급(★5 19).
// 그림: 원작 스타일룸(넥슨 아바타 서버)의 무기 가운데 다른 장비가 쓰지 않는 것(같은 그림의 다른 이름까지 살핌)을 그 직업 연 영웅의 손에
//   (tools/route_weapon_assets.py, tools/route_weapons.json: 레이어 s_mp_rt_<갈래>_<직업 키>, 갈래 색의 빛). 연 무기 가운데 쓰이지 않은 것은
//   전사·도적·주술사·도사 말고는 용무기의 치장용 사본뿐이라(같은 그림) 쓰지 않았다. 아이콘은 그 무기의 원작 그림(gicon, picName).
// 조합: 사흉수 무기의 갈래 끝(★5)이 재료로 들어간다(장비 계보): 금강 ← 귀문진혼(체력), 천살 ← 천마천사(보스), 풍운 ← 환영금성뇌(재사용).
// 무기도 한 벌의 한 부위로 센다: 둘이면 'rt_', 셋이면 'rt3_', 넷 이상이면 'rt4_'(무기 없이는 방패 드는 넷만 넷에 닿는다).
const WK = { warrior: 'w', rogue: 'r', mage: 'm', poet: 'p', archer: 'a', lancer: 'l', monk: 'mk', magus: 'md', celestial: 'cl', dokkaebi: 'dk', reaper: 'rp' };
//                       이름 (직업마다)            원작 스타일룸 그림 (tools/route_weapons.json의 item)
const RW = {
  kg: { warrior: ['금강천왕검', '마하데바의검'], rogue: ['금강인왕도', '인왕산금장환도'], mage: ['금강항마봉', '마신금봉'], poet: ['금강천룡장', '천룡신장9성'],
    archer: ['금강대붕노', '대붕지옥구노'], lancer: ['금강수미극', '삼차극'], monk: ['금강나한곤', '금강진곤'], magus: ['금강신위봉', "환웅천단봉'9각"],
    celestial: ['금강진천포', '금강진포'], dokkaebi: ['금강법륜', "환웅천륜'9각"], reaper: ['금강염라도', "환웅천명도'9각"] },
  cs: { warrior: ['천살혈익검', '할로윈천마적혈검'], rogue: ['천살적월도', '첩홍매화적월도'], mage: ['천살마영봉', '할로윈천마암흑봉'], poet: ['천살귀면장', '암령지옥구신장'],
    archer: ['천살암익궁', '할로윈천마암흑궁'], lancer: ['천살염룡창', '길림용창'], monk: ['천살쇄골곤', '파천진곤'], magus: ['천살흑우봉', '[달성]천마단봉'],
    celestial: ['천살혈겸', '적영구겸9성'], dokkaebi: ['천살쇄혼퇴', '코뿔소대왕의철퇴'], reaper: ['천살쌍혼도', '샤인차사명도'] },
  pw: { warrior: ['풍운빙룡검', 'GM빙룡검'], rogue: ['풍운언월도', '[탐험]오구타이의언월도'], mage: ['풍운백학봉', "환인천봉'1각"], poet: ['풍운운학장', "환인천신장'1각"],
    archer: ['풍운비천궁', "환인천궁'1각"], lancer: ['풍운뇌정창', '쌍극천창'], monk: ['풍운질풍곤', '바람태자곤'], magus: ['풍운우익봉', "환인천단봉'1각"],
    celestial: ['풍운월겸', "환인천구겸'1각"], dokkaebi: ['풍운천고', "환인천주'1각"], reaper: ['풍운요월도', '풍월요괴고신명도'] },
};
const RW_FROM = { kg: 'cr_sh_gwimun2', cs: 'cr_sh_cheon2', pw: 'cr_sh_hwan2' };
const weapon = (set, opt, extra, proc, raids, mats) => ({
  id: `cr_rt_${set}_weapon`, group: G_RT, kind: 'weapon', legend: true, set: 'rt_' + set, route: set, pic: 'name', noCoordi: true,
  name: byClass(c => RW[set][c][0]), picName: byClass(c => RW[set][c][1]), worn: byClass(c => `s_mp_rt_${set}_${WK[c]}`), look: WEAPON_LOOK,
  starStep: ROUTE_TIER.starStep, pow: ROUTE_TIER.pow, opt, extra, proc, from: RW_FROM[set], needs: raids[0], dropFrom: raids,
  mats: { ...mats, kalpa: mats.kalpa + 10, scroll: mats.scroll + 1 }, gold: 64000,
});
// 금강: 체력과 방어에 파쇄(같은 적을 칠수록 받는 피해가 늘어, 버티며 깎는다). 천살: 보스 피해와 치명타 피해에 참수. 풍운: 재사용과 치명타에 여운.
export const ROUTE_WEAPONS = [
  weapon('kg', 'life', 'guard', 'sunder', KG, M_KG),
  weapon('cs', 'boss', 'critdmg', 'execute', CS, M_CS),
  weapon('pw', 'haste', 'crit', 'echo', PW, M_PW),
];
/** 무기의 원작 그림 이름 (tools/route_weapon_assets.py icons, gicon). */
export const routeWeaponNames = () => Object.values(RW).flatMap(o => Object.values(o).map(v => v[1]));

/** 한 벌 효과 (armory.js musinSetOf): 두 부위 'rt_<갈래>', 세 부위 'rt3_<갈래>', 네 부위 이상 'rt4_<갈래>' (무기도 한 부위). */
export const ROUTE_SET = {
  rt_kg: { name: '금강불괴', lines: ['guard', 'life'], text: '방어 +3, 체력 +40', when: '금강 두 부위 착용 시 (무기도 한 부위), 세 부위면 방어 +3과 가시 더' },
  rt3_kg: { name: '금강불괴 (세 부위)', lines: ['guard', 'life', 'guard'], proc: 'thorn', text: '방어 +6, 체력 +40, 가시', when: '금강 세 부위 착용 시, 네 부위면 체력 +40 더' },
  rt4_kg: { name: '금강불괴 (네 부위)', lines: ['guard', 'life', 'guard', 'life'], proc: 'thorn', text: '방어 +6, 체력 +80, 가시', when: '금강 네 부위 이상 착용 시' },
  rt_cs: { name: '천살성', lines: ['crit', 'critdmg'], text: '치명타 확률 +4%, 치명타 피해 +25%', when: '천살 두 부위 착용 시 (무기도 한 부위), 세 부위면 치명타 확률 +4%와 최종 피해 +5% 더' },
  rt3_cs: { name: '천살성 (세 부위)', lines: ['crit', 'critdmg', 'crit', 'final'], text: '치명타 확률 +8%, 치명타 피해 +25%, 최종 피해 +5%', when: '천살 세 부위 착용 시, 네 부위면 치명타 피해 +25% 더' },
  rt4_cs: { name: '천살성 (네 부위)', lines: ['crit', 'critdmg', 'crit', 'final', 'critdmg'], text: '치명타 확률 +8%, 치명타 피해 +50%, 최종 피해 +5%', when: '천살 네 부위 이상 착용 시' },
  rt_pw: { name: '풍운조화', lines: ['speed', 'haste'], text: '이동 속도 +10%, 기술 재사용 -8%', when: '풍운 두 부위 착용 시 (무기도 한 부위), 세 부위면 기술 재사용 -8%와 추격 더' },
  rt3_pw: { name: '풍운조화 (세 부위)', lines: ['speed', 'haste', 'haste'], proc: 'hunter', text: '이동 속도 +10%, 기술 재사용 -16%, 추격', when: '풍운 세 부위 착용 시, 네 부위면 이동 속도 +10% 더' },
  rt4_pw: { name: '풍운조화 (네 부위)', lines: ['speed', 'haste', 'haste', 'speed'], proc: 'hunter', text: '이동 속도 +20%, 기술 재사용 -16%, 추격', when: '풍운 네 부위 이상 착용 시' },
};
// (나중에 입은 모습의 레이어를 원작 스타일룸에서 따로 만들 때: tools/champ_assets.py에 넣을 원작 아이템 이름은 docs/9cha_rules.md)
