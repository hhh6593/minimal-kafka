// 이름난 장비 (투구·갑옷·방패, 2026-12-09, 사용자 "스타일룸 작업시에는 투구부터 … 멋있을수록 강하고 옛날장비나 단조로울수록 약한 장비"):
// 원작 스타일룸(tools/item_catalog.json 'helmet')에서 연에 없는 투구 열둘. 레이드마다 하나씩, 뒤 레이드일수록 화려한 것.
// 데이터만 — items.js가 다른 모든 특수 장비 뒤에 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 그림은 원작 아이템 렌더(gmIcon: tools/helm_assets.py icons → gicon, 이름으로), 입은 모습은 연의 비슷한 코디(base, 사흉수·이계 투구와 같은 길).
// 얻는 법: 그 레이드를 이긴 뒤 대장장이 조합, 그 레이드 보스가 드물게 완성품으로(game.js rollGearFind, GEAR_FIND.raid).
//
// 등급 (투구 pow, ★1; 별 하나 starStep 0.25 → ★5 +1). 20등급 체계(items.js GRADE_TOP)의 투구 꼭대기는 수호신의보관 ★5 = 20.
//   바이킹투구 11.5 (제천대성) · 검신의투구 12.3 (태염무신) · 악마혼령투구 12.6 (괴력난신) · 대모달전투투구 13.3 (바루나)
//   · 마히샤의뿔투구 13.8 (브리트라) · 바람도깨비장군투구 14.2 (아그니) · 수르파니카의투구 14.5 (아이라바타)
//   · 용왕의금관 15.8 (신 용궁 탑) · 천선의투구 16.6 (지하국대적·선계) · 진귀한마옥투구 17.5 (이계의 문·사흉수·아수라)
//   · 마옥천관 18.2 (암흑왕) · 수호신의보관 19 (피의 제단, ★5 20)
// (체계 정렬 2026-12-18: 수르파니카(L18) 15.2가 신 용궁 탑(L22)의 용왕의금관 14.6보다 높고 지하국대적·선계(L27)의 천선의투구 15.2와 같아, 아래 레이드가
//  위 레이드보다 좋은 투구를 줬다. 레이드 차례대로: 바람도깨비 14.2 · 수르파니카 14.5 · 용왕의금관 14.9 · 천선 15.4 · 진귀한마옥 16.2)
// (게임성 분석 2026-12-09: 가운데가 뒤 레이드의 장비를 건너뛰어 사다리가 납작했다 — 제 레이드 자리로: 용왕의금관 14.6, 마옥갑·무신귀면방 15,
//  천선의투구 15.2, 푸른빛용갑주 15.8, 진귀한마옥투구 16.2, 천신귀령부 16.5, 진귀한마옥갑 16.8, 마옥천관 17.4. 피의 제단 넷(19)은 그대로)

import { each, byClass } from './itemdefs.js'; // (직업 목록·직업별 표: data.js CLASSES에서)
const G_OF = { helmet: '이름난 투구', armor: '이름난 갑옷', shield: '이름난 방패' };
const G_TAIL = ' (레이드 보스가 드물게, 대장장이 조합)';

// ---- 이름난 투구 수치 (retune here) ----
export const HELM_TIER = { starStep: 0.25 };

const piece = kind => (key, pic, name, base, pow, opt, raids, mats, gold) => ({
  id: 'cr_hm_' + key, group: G_OF[kind] + G_TAIL, kind, legend: true, pic: 'name', gmIcon: true, noCoordi: true, name, picName: pic,
  base: each(base), look: { helmet: '북방의남자투구', armor: '황혼의갑주', shield: '일광방패' }[kind], starStep: HELM_TIER.starStep, pow, opt, needs: raids[0], dropFrom: raids, mats, gold,
  // (게임성 분석 2026-12-09: 신화(19) 셋은 둘째 줄이 공격력 — 무기 밖 공격력 줄이 반이 된 뒤에도 20등급이 가장 센 한 벌이 되게)
  ...(pow >= 19 ? { extra: 'power', proc: { armor: 'barrier', shield: 'shock', helmet: 'killheal' }[kind] } : {}),
});

const helm = piece('helmet'), armor = piece('armor'), shield = piece('shield');

export const HELMS = [
  helm('viking', '바이킹투구', '바이킹투구', 7100456, 11.5, 'life', ['raid_wukong'], { bone: 14, ember: 8, essence: 4 }, 6000),
  helm('geomsin', '검신의투구', '검신의투구', 803079, 12.3, 'haste', ['raid_musin'], { ember: 14, jade: 6, essence: 5 }, 8000),
  helm('honryeong', '악마혼령투구', '악마혼령투구', 9988145, 12.6, 'boss', ['raid_gwoe'], { bone: 18, soul: 4, essence: 5 }, 8500),
  helm('daemodal', 'GM대모달전투투구', '대모달전투투구', 7100481, 13.3, 'guard', ['raid_varuna'], { scale: 16, pearl: 4, essence: 6, kalpa: 4 }, 11000),
  helm('mahisha', "마히샤의뿔투구'5강", '마히샤의뿔투구', 9988143, 13.8, 'power', ['raid_brit'], { naga: 6, essence: 7, kalpa: 6 }, 13000),
  helm('dokkaebi', '바람도깨비장군투구', '바람도깨비장군투구', 9990003, 14.2, 'speed', ['raid_agni'], { ember: 24, essence: 8, kalpa: 8, scroll: 1 }, 16000),
  helm('surpa', "수르파니카의투구'5현", '수르파니카의투구', 7100484, 14.5, 'regen', ['raid_airavata'], { naga: 10, essence: 9, kalpa: 10, scroll: 1 }, 20000),
  helm('yongwang', '[도감]용왕의금관(남)', '용왕의금관', 2803019, 14.9, 'mana', ['raid_yonggung'], { pearl: 10, jinju: 6, essence: 10, kalpa: 12, scroll: 1 }, 24000),
  helm('cheonseon', "GM천선의투구'천", '천선의투구', 803101, 15.4, 'boss', ['raid_hell', 'raid_heaven'], { hoehan: 8, seongi: 8, essence: 12, kalpa: 15, scroll: 2 }, 30000),
  helm('maok', 'GM진귀한마옥투구', '진귀한마옥투구', 803078, 16.2, 'haste', ['raid_igye', 'raid_sahyung', 'raid_asura'], { hyeoljeong: 10, igye: 6, essence: 14, kalpa: 18, scroll: 2 }, 38000),
  helm('maokcheon', 'GM마옥천관', '마옥천관', 7100482, 17.4, 'power', ['raid_amheuk'], { amgyeol: 10, hyeoljeong: 10, essence: 16, kalpa: 22, scroll: 3 }, 48000),
  helm('suhosin', '수호신의보관', '수호신의보관', 803083, 19, 'life', ['raid_abyss', 'raid_otake', 'raid_choou', 'raid_vasuki', 'raid_suhwa', 'raid_cheongrin', 'raid_svarga'], { amgyeol: 16, hyeoljeong: 14, essence: 20, kalpa: 30, scroll: 3 }, 64000),
  // 이름난 갑옷 (투구와 짝이 되는 원작 한 벌의 몸: 검신·대모달·마옥, 푸른빛용갑주, 맨 위는 패자황금갑주)
  armor('a_geomsin', '검신의심장', '검신의심장', 309390, 13, 'life', ['raid_musin'], { ember: 18, jade: 8, essence: 6 }, 10000),
  armor('a_daemodal', 'GM대모달철갑', '대모달철갑', 309367, 14, 'guard', ['raid_varuna'], { scale: 20, pearl: 5, essence: 8, kalpa: 6 }, 14000),
  armor('a_maok', 'GM마옥갑(남)', '마옥갑', 307214, 15, 'regen', ['raid_yonggung'], { pearl: 12, jinju: 8, essence: 12, kalpa: 14, scroll: 1 }, 28000),
  armor('a_pureunyong', 'GM푸른빛용갑주', '푸른빛용갑주', 307219, 15.8, 'boss', ['raid_hell', 'raid_heaven'], { hoehan: 10, seongi: 10, essence: 14, kalpa: 18, scroll: 2 }, 36000),
  armor('a_maok2', 'GM진귀한마옥갑(남)', '진귀한마옥갑', 307193, 16.8, 'life', ['raid_igye', 'raid_sahyung', 'raid_asura'], { hyeoljeong: 12, igye: 8, essence: 16, kalpa: 22, scroll: 2 }, 46000),
  // 피의 제단 갑옷 (2026-12-15, 사용자 "신복과 갑주는 동일선상에 두고 무한장에서 … 선택 가능하게 … 제단 레이드 보상을 다른장비를 신규로"):
  // 패자황금갑주는 무한장 팔도 제패 보상(champgear.js, 신복과 나란히)으로 옮기고, 이 자리(아이디 그대로: 가진 사람은 그대로 새 이름)는
  // 원작 스타일룸의 동국비호자흑광갑주(검붉은 갑주와 등의 칼날 날개)가 된다. 짝인 동국수호자명광갑주는 맨 끝(HELMS_LATE).
  // 입은 모습: 원작 착용 렌더를 연 영웅에 (tools/champ_assets.py, champ_gear.json dg_heuk → 레이어 s_mp_dg_heuk). 없는 빌드면 base.
  { ...armor('a_paeja', '동국비호자흑광갑주', '동국비호자흑광갑주', 342005, 19, 'guard', ['raid_abyss', 'raid_otake', 'raid_choou', 'raid_vasuki', 'raid_suhwa', 'raid_cheongrin', 'raid_svarga'], { amgyeol: 18, hyeoljeong: 16, essence: 22, kalpa: 32, scroll: 3 }, 70000), worn: byClass(() => 's_mp_dg_heuk') },
  // 이름난 방패 (방패를 드는 직업만)
  shield('s_geomsin', '검신의방패', '검신의방패', 307213, 13, 'guard', ['raid_musin'], { ember: 16, jade: 6, essence: 5 }, 9000),
  shield('s_gwimun', '인왕산귀문방패', '인왕산귀문방패', 309356, 14.5, 'boss', ['raid_agni'], { ember: 26, essence: 8, kalpa: 8, scroll: 1 }, 17000),
  shield('s_gwimyeon', '무신귀면방10성', '무신귀면방', 9991034, 15, 'power', ['raid_yonggung'], { pearl: 10, jinju: 6, essence: 10, kalpa: 12, scroll: 1 }, 26000),
  shield('s_cheonsin', '천신귀령부10성', '천신귀령부', 9988243, 16.5, 'life', ['raid_igye', 'raid_sahyung', 'raid_asura'], { hyeoljeong: 10, igye: 6, essence: 14, kalpa: 18, scroll: 2 }, 40000),
  shield('s_brit', '파멸:브리트라방패', '파멸: 브리트라방패', 9991063, 19, 'guard', ['raid_abyss', 'raid_otake', 'raid_choou', 'raid_vasuki', 'raid_suhwa', 'raid_cheongrin', 'raid_svarga'], { amgyeol: 16, hyeoljeong: 14, essence: 20, kalpa: 30, scroll: 3 }, 64000),
];

/** 피의 제단의 둘째 갑옷 (2026-12-15): 동국수호자명광갑주: 흑광의 짝, 흰빛과 푸른빛 갑주에 등의 칼날 날개. 같은 20등급, 첫 줄은 체력.
 *  저장된 특수 장비의 자리가 움직이지 않게 items.js가 모든 장비 뒤(패자의 황금 뒤)에 넣는다. */
export const HELMS_LATE = [
  { ...armor('a_myeong', '동국수호자명광갑주', '동국수호자명광갑주', 307219, 19, 'life', ['raid_abyss', 'raid_otake', 'raid_choou', 'raid_vasuki', 'raid_suhwa', 'raid_cheongrin', 'raid_svarga'], { amgyeol: 18, hyeoljeong: 16, essence: 22, kalpa: 32, scroll: 3 }, 70000), worn: byClass(() => 's_mp_dg_myeong') },
];

/** Every picture these pieces show (tools/helm_assets.py icons). */
export function helmNames() {
  return [...HELMS, ...HELMS_LATE].map(c => c.picName);
}
