// 화려한 망토 (2026-11-29, 사용자 "망토도 화려한 거 좀 추가해봐. 그리고 스타일룸 이용해서", docs/9cha_rules.md "화려한 망토"):
// 원작 스타일룸(넥슨 아바타 서버의 착용 렌더)의 등 아이템 열 가지를 연 영웅 11직업의 망토 레이어로(tools/cape_assets.py worn,
// 레이어 "s_cape_<key>"), 아이콘은 원작 아이템 렌더(gicon, 이름으로). 이름은 원작 카탈로그 이름 그대로(tools/item_catalog.json).
// 데이터만 — items.js가 다른 모든 장비·레이드 세트 뒤에 특수 장비('sp:' + id)로 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 얻는 법은 대장장이 조합이 주된 길(재료가 그 땅 한 벌 장비보다 많음), 보스 드랍(game.js rollCape: 그 땅·레이드 보스가 CAPE_DROP 확률로)은
// 아주 드문 대박(2026-11-29 단계별 장비 검토 2). 등급은 단계가 높을수록 그림도 화려하게(아래 표), 위 세 단계는 영웅 뒤에 은은한 빛(glow: game.js capeGlow,
// 미리 그린 캔버스 한 장을 그릴 뿐 — 프레임마다 필터·그림자 없음).
//
// 등급(망토 pow, ★1; 별 하나 starStep 0.25 — 사흉수 장비와 같이). 이전 망토의 꼭대기는 흑룡의 망토·백호환령부 14.5. 사흉수 투구(13.5 → 14.8 → 15.6)와
// 갑옷(14.5 → 15.6 → 16.6) 사이에 놓음:
//   사신수   오방지신주작비상   14.5  아그니 레이드(주작) — 사신수 줄의 망토, 백호환령부와 같은 꼭대기
//   이계     매드사이버날개     14.5  이계의 도시 보스(도심이 주된 곳)
//   사흉 1단 구원의날개 · 천마제의망토 14.8  도올의 틈·궁기의 해변 / 도철의 묘지·혼돈의 명부도 보스
//   심연     잔혹천사뼈날개     15.2  심연의 예배당·지하 감옥·용암 대성당 보스
//   사흉 2단 화룡의기운 15.4 (사흉수 레이드) · 오리엔탈샤인날개 15.6 (각성한 아수라)
//   사흉 3단 흑염룡의기운      16.2  암흑왕 (빛)
//   심연 끝  파멸:브리트라광륜  16.4  피의 제단 (빛)
//   용무기 백 백룡의기운        16.8  암흑왕·피의 제단에서 아주 드물게, 조합은 피의 제단을 이긴 뒤 (빛 — 용무기 백의 흰 오러와 짝)

import { byClass } from './itemdefs.js'; // (직업 목록·직업별 표: data.js CLASSES에서)
const G_CAPE = '망토 (레이드와 사흉수의 땅, 이계, 심연의 보스)';

// ---- 화려한 망토 수치 (retune here) ----
export const CAPE_TIER = { jujak: 14.5, cyber: 14.5, t1: 14.8, abyss: 15.2, t2a: 15.4, t2b: 15.6, t3: 16.2, altar: 16.4, baek: 16.8, jwapyeong: 16, /* (게임성 분석 2026-12-09: 17.5 → 16, 지하국대적·선계 자리) */ garyeong: 19, starStep: 0.25 };
const T = CAPE_TIER;
// 드랍(game.js rollCape): 그 망토의 dropFrom 땅·레이드에서 보스를 쓰러뜨릴 때마다 boss(사냥터) / raid(레이드) 확률로 그곳의 망토 하나
// (아직 없는 것 먼저). 못 받은 보스가 pity 번 이어지면 반드시(progress.capeDry, 망토 땅 모두 합쳐 셈). rare: 그 망토만의 몫(백룡의기운).
// 기댓값: 사냥 한 판(보스 하나) 6% + 천장 → 약 열두 판에 하나, 레이드 한 판 15% → 대여섯 판에 하나.
// (단계별 장비 검토 2 2026-11-29, 사용자 "무기들의 드랍률은 매우 낮게, 조합은 재료 수급량 난이도 상향": 망토도 사흉·이계 전리품(game.js GEAR_FIND)과
// 같은 결로 — 사냥터 보스 1.5%·레이드 보스 3%, 천장 없음(조합이 천장). 재료(혈정·결정)는 items.js matCount에서 함께 줄었다. 전: 사냥 보스 약 10%·레이드 15~17%.)
// (끝판 노가다 점검 2026-12-19: 천장 없음은 운 나쁜 사람에게 끝이 없었다 → 망토 땅 보스 60번째에는 반드시. 평균은 거의 그대로)
export const CAPE_DROP = { boss: 0.015, raid: 0.03, pity: 60 };

const cape = (key, item, o) => ({
  id: 'cr_cape_x_' + key, group: G_CAPE, kind: 'cape', legend: true, flashy: key, pic: 'name', noCoordi: true,
  name: item.replace(/^파멸:/, '파멸: '), picName: item, worn: byClass(() => 's_cape_' + key),
  look: '몰락자망토', starStep: T.starStep, ...o,
});

export const CAPES = [
  // 사신수: 주작의 날개 (아그니 레이드; 조합은 주작혈안)
  cape('jujak', '오방지신주작비상', { pow: T.jujak, opt: 'mana', /* (전장 각인 2026-12-16: 주작 계열 망토, 보스 +25% 대신 마력 회복) */ extra: 'final', proc: 'swift', needs: 'raid_agni', dropFrom: ['raid_agni'],
    mats: { sinsu_jujak: 10, ember: 30, kalpa: 20, scroll: 2 }, gold: 36000 }),
  // 이계: 이계 분대장이 등에 단 그 날개 (도심이 주된 곳, 다른 이계 땅도)
  cape('cyber', '매드사이버날개', { pow: T.cyber, opt: 'haste', extra: 'crit', proc: 'swift', needs: 'ct_downtown', dropFrom: ['ct_downtown', 'ct_front', 'ct_ruins', 'ct_outskirts'],
    mats: { igye: 16, essence: 12, kalpa: 20, scroll: 2 }, gold: 34000 }),
  // 사흉 1단: 궁기(날개·바람)·도올 → 빛나는 푸른 날개, 도철·혼돈 → 천마류(천마천육과 짝)
  cape('guwon', '구원의날개', { pow: T.t1, opt: 'speed', extra: 'critdmg', proc: 'swift', needs: 'sh_beach', dropFrom: ['sh_rift', 'sh_beach'],
    mats: { hyeoljeong: 14, essence: 14, kalpa: 22, scroll: 2 }, gold: 38000 }),
  cape('cheonma', '천마제의망토', { pow: T.t1, opt: 'boss', extra: 'vamp', proc: 'swift', needs: 'sh_grave', dropFrom: ['sh_grave', 'sh_afterlife'],
    mats: { hyeoljeong: 14, essence: 14, kalpa: 22, scroll: 2 }, gold: 38000 }),
  // 심연: 뼈 날개 (심연의 땅 셋)
  cape('janhok', '잔혹천사뼈날개', { pow: T.abyss, opt: 'regen', extra: 'vamp', proc: 'swift', needs: 'ab_dungeon', dropFrom: ['ab_chapel', 'ab_dungeon', 'ab_cathedral'],
    mats: { hyeoljeong: 16, amgyeol: 6, essence: 15, kalpa: 25, scroll: 2 }, gold: 44000 }),
  // 사흉 2단: 사흉수 레이드(용암에서 태어난 네 짐승) → 불의 용 기운, 각성한 아수라(빛) → 흰 빛 날개
  cape('hwaryong', '화룡의기운', { pow: T.t2a, opt: 'boss', extra: 'final', proc: 'swift', needs: 'raid_sahyung', dropFrom: ['raid_sahyung'],
    mats: { hyeoljeong: 20, essence: 16, kalpa: 25, scroll: 3 }, gold: 48000 }),
  cape('oriental', '오리엔탈샤인날개', { pow: T.t2b, opt: 'haste', extra: 'critdmg', proc: 'swift', needs: 'raid_asura', dropFrom: ['raid_asura'],
    mats: { amgyeol: 10, hyeoljeong: 12, essence: 16, kalpa: 25, scroll: 3 }, gold: 52000 }),
  // 사흉 3단: 암흑왕 → 검은 불꽃의 용
  cape('heukyeom', '흑염룡의기운', { pow: T.t3, opt: 'boss', extra: 'final', proc: 'swift', glow: 'heukyeom', needs: 'raid_amheuk', dropFrom: ['raid_amheuk'],
    mats: { amgyeol: 16, hyeoljeong: 14, essence: 20, kalpa: 30, scroll: 3 }, gold: 64000 }),
  // 심연 끝: 피의 제단 → 보랏빛 뱀과 눈의 광륜
  cape('britra', '파멸:브리트라광륜', { pow: T.altar, opt: 'life', extra: 'critdmg', proc: 'swift', glow: 'britra', needs: 'raid_abyss', dropFrom: ['raid_abyss', 'raid_otake', 'raid_suhwa'],
    mats: { amgyeol: 18, hyeoljeong: 18, essence: 20, kalpa: 30, scroll: 3 }, gold: 70000 }),
  // 용무기 백: 흰 용의 기운 (암흑왕·피의 제단에서 아주 드물게; 조합은 피의 제단을 이긴 뒤, 용무기 재료(은나무 가지·여의주))
  cape('baekryong', '백룡의기운', { pow: T.baek, opt: 'speed', extra: 'final', proc: 'swift', glow: 'baekryong', rare: 0.25, needs: 'raid_abyss',
    dropFrom: ['raid_amheuk', 'raid_abyss', 'raid_choou'], mats: { amgyeol: 20, silver3: 3, pearl: 3, essence: 20 }, gold: 90000 }),
  // (20등급 체계 2026-12-09) 지하국대적·선계 → 붉은 깃 날개, 피의 제단 → 가릉빈가의 날개 (망토의 꼭대기: ★5 20등급)
  cape('jwapyeong', '좌평대장군날개', { pow: T.jwapyeong, opt: 'power', extra: 'crit', proc: 'swift', needs: 'raid_hell', dropFrom: ['raid_hell', 'raid_heaven'],
    mats: { hoehan: 12, seongi: 12, essence: 18, kalpa: 26, scroll: 3 }, gold: 60000 }),
  cape('garyeong', '가릉빈가의날개', { pow: T.garyeong, opt: 'life', extra: 'final', proc: 'swift', glow: 'garyeong', needs: 'raid_abyss', dropFrom: ['raid_abyss', 'raid_otake', 'raid_choou', 'raid_vasuki', 'raid_suhwa', 'raid_cheongrin', 'raid_svarga'],
    mats: { amgyeol: 22, hyeoljeong: 20, essence: 24, kalpa: 34, scroll: 4 }, gold: 96000 }),
];

/** 위 세 단계의 빛 (game.js capeGlow): 미리 한 번 그린 둥근 빛 캔버스를 영웅 뒤에 'lighter'로, 숨쉬듯 알파만 바꿔 그린다. */
export const CAPE_GLOW = {
  heukyeom: { r: 40, a: 0.42, color: '150,70,255' },
  britra: { r: 42, a: 0.45, color: '190,90,255' },
  baekryong: { r: 46, a: 0.5, color: '235,245,255' },
  garyeong: { r: 48, a: 0.5, color: '170,215,255' },
};

/** Every picture these capes show (tools/cape_assets.py icons). */
export function capeNames() {
  return CAPES.map(c => c.picName);
}
