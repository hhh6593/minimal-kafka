// 이계의 도시 (2026-11-28, docs/9cha_rules.md "이계의 도시"): 사흉수의 땅 곁에 열린 '이계의 틈' 너머 현대 도시의 사냥터 넷과
// 그 장비. 데이터만 — data.js STAGES(v6)가 땅을, items.js가 장비를 다른 모든 특수 장비 뒤에 넣는다(저장된 자리는 안 움직인다).
//
// 땅 그림은 사용자가 가져온 무료 도시 그림(tools/city_assets.py grounds + city_layout.json: 한 팔레트·원작 픽셀 2배, 거울 없이 짜고 오려 낸 소품 = 벽), 몬스터는 원작 아바타
// 서버에서 원작 현대 옷·총을 입힌 남자 몸(tools/city_assets.py units: ct_*), 장비 그림은 원작 아이템 렌더.
//
// 현대 무기 (드랍 전용, 조합 없음 — 사흉수의 땅 이스터 에그 총 셋을 이 줄로 묶음): 이계의 도시 넷이 주된 곳(home: 제 몫 그대로),
// 사흉수의 땅·레이드는 예전처럼 그 몫의 10%만(egg). 모든 직업이 손에 든다(원작 총은 직업 제한 없는 무기; 궁사에게 가장 어울림).
//   AK-47 14.5 · SG-870.v2 14.8 · M4A1.Aim 15 · TRG-21 15.2 · 우주레이저건 15.6(도심 보스만) — 사흉 1단(15→16) 곁.
// 현대 방어구 (조합 + 그 땅에서 드물게): 블랙라이더(외곽·폐허) → 사이버펑크(전장) → 우주복 2088(도심), 갑옷·투구 한 벌씩.
//   그림은 원작 렌더(gmIcon), 입은 모습은 연의 비슷한 코디(base: 비밀요원·파워레인저·잠수부).

const ALL = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'];
const each = id => Object.fromEntries(ALL.map(c => [c, [id]]));
const byClass = f => Object.fromEntries(ALL.map(c => [c, f(c)]));

export const CITY_GROUNDS = ['ct_outskirts', 'ct_ruins', 'ct_front', 'ct_downtown'];
// 몬스터 역할 꼬리표 (다른 작업의 몬스터 역할 체계가 읽을 수 있게: ranged 총잡이·charger 돌진·flank 측면·shield 방패·summoner 부르기).
// 움직임은 아직 기본 그대로 — 이 표는 데이터만.
// (몬스터 종류 확장 2026-11-29: DJ는 독술(소리 웅덩이), VR 광전사는 강타, 학생 무리는 떼, 군인·정장·대장은 저격, 방패병은 갑주 — game.js CITY_ROLE_MAP)
export const CITY_ROLES = {
  ct_punk: 'summoner', ct_dj: 'hex', ct_space: 'ranged', ct_rider: 'charger', ct_vr: 'heavy', ct_suit: 'sniper',
  ct_school: 'swarm', ct_army: 'sniper', ct_shield: 'armored', ct_captain: 'sniper',
};

// ---- 현대 장비 수치 (retune here) ----
export const CITY_TIER = {
  ak: 14.5, sg: 14.8, m4: 15, trg: 15.2, laser: 15.6,
  a1: 14, h1: 13, a2: 14.5, h2: 13.5, a3: 15, h3: 14, starStep: 0.25,
};
const T = CITY_TIER;
const G_W = '이계 무기 (이계의 도시)';
const G_A = '이계 방어구 (블랙라이더, 사이버펑크, 우주복 2088 순)';
const LOOK = { warrior: '청룡의검', rogue: '진아광검', mage: '해룡의지팡이', poet: '백운장', archer: "극'흑일신궁", lancer: '천부연극', monk: '백운권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '바람홍옥명도' };

// 사흉수 확장의 총 셋(sahyung.js cr_sh_gun_*)은 이 줄의 일부: 그 수치와 주된 곳을 여기서 정함 (items.js가 덮음)
export const CITY_GUN_FIX = {
  cr_sh_gun_trg: { pow: T.trg, home: CITY_GROUNDS, dropFrom: ['ct_front', 'ct_downtown'] },
  cr_sh_gun_sg: { pow: T.sg, home: CITY_GROUNDS, dropFrom: ['ct_outskirts', 'ct_ruins'] },
  cr_sh_gun_m4: { pow: T.m4, home: CITY_GROUNDS, dropFrom: ['ct_ruins', 'ct_front', 'ct_downtown'] },
};

const gun = (k, name, pow, opt, dropFrom) => ({
  id: 'cr_ct_gun_' + k, group: G_W, kind: 'weapon', legend: true, egg: 0.1, home: CITY_GROUNDS, pic: 'name', noCoordi: true, city: true,
  name, picName: name, worn: byClass(c => `s_ct_gun_${k}_${c}`), look: LOOK, pow, stars: 1, opt, dropFrom, mats: {}, gold: 0,
});
const armor = (id, kind, pic, name, base, o) => ({
  id, group: G_A, kind, legend: true, city: true, pic: 'name', gmIcon: true, noCoordi: true, name, picName: pic, base,
  look: kind === 'armor' ? '황혼의갑주' : '북방의남자투구', starStep: T.starStep, ...o,
});

export const CITY = [
  gun('ak', 'AK-47', T.ak, 'haste', ['ct_outskirts', 'ct_ruins', 'ct_front']),
  gun('laser', '우주레이저건', T.laser, 'boss', ['ct_downtown', 'raid_igye']), // (이계의 문 레이드에서도, 2026-12-05)
  // 블랙라이더 (외곽 마을·폐허 교차로)
  armor('cr_ct_armor1', 'armor', '블랙라이더수트(남)', '블랙라이더수트', each(803378), { pow: T.a1, opt: 'life', needs: 'ct_outskirts',
    dropFrom: ['ct_outskirts', 'ct_ruins'], mats: { igye: 5, essence: 8, kalpa: 12, scroll: 1 }, gold: 20000 }),
  armor('cr_ct_helm1', 'helmet', '블랙라이더헬멧(남)', '블랙라이더헬멧', each(803065), { pow: T.h1, opt: 'speed', needs: 'ct_outskirts',
    dropFrom: ['ct_outskirts', 'ct_ruins'], mats: { igye: 4, essence: 6, kalpa: 10, scroll: 1 }, gold: 16000 }),
  // 사이버펑크 (전장 군부대)
  armor('cr_ct_armor2', 'armor', '사이버펑크의상(남)', '사이버펑크의상', each(2803324), { pow: T.a2, opt: 'guard', needs: 'ct_front', from: 'cr_ct_armor1',
    dropFrom: ['ct_front'], mats: { igye: 8, essence: 10, kalpa: 15, scroll: 1 }, gold: 26000 }),
  armor('cr_ct_helm2', 'helmet', '사이버펑크헤드셋', '사이버펑크헤드셋', each(2803042), { pow: T.h2, opt: 'haste', needs: 'ct_front', from: 'cr_ct_helm1',
    dropFrom: ['ct_front'], mats: { igye: 6, essence: 8, kalpa: 12, scroll: 1 }, gold: 22000 }),
  // 우주복 2088 (도심 — 이계 분대장)
  armor('cr_ct_armor3', 'armor', '우주복2088의상(남)', '우주복2088', each(2803325), { pow: T.a3, opt: 'life', needs: 'ct_downtown', from: 'cr_ct_armor2',
    dropFrom: ['ct_downtown', 'raid_igye'], mats: { igye: 12, hyeoljeong: 4, essence: 12, kalpa: 20, scroll: 2 }, gold: 34000 }),
  armor('cr_ct_helm3', 'helmet', '우주탐사캡틴헬멧', '우주탐사캡틴헬멧', each(2803047), { pow: T.h3, opt: 'boss', needs: 'ct_downtown', from: 'cr_ct_helm2',
    dropFrom: ['ct_downtown', 'raid_igye'], mats: { igye: 10, hyeoljeong: 3, essence: 10, kalpa: 15, scroll: 2 }, gold: 28000 }),
];

/** Every picture these pieces show (tools/city_assets.py icons). */
export function cityNames() {
  return [...new Set(CITY.map(c => c.picName))];
}
