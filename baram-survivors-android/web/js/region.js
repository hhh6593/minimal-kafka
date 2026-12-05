// 천축과 서라벌 (2026-12-05, docs/9cha_rules.md "천축과 서라벌"): 새 땅 여섯(data.js STAGES v8)의 장비. 데이터만 — items.js가 다른 모든 특수
// 장비 뒤(용무기 백 뒤)에 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 그림은 원작(스타일룸 tools/item_catalog.json)의 같은 계열, 직업마다 그 직업의 무기 종류(검·도·봉·장·궁·겸·곤·단봉·포·화도·명도):
//   천축: 금강영(1단) → 금강진(2단) — 금강(바즈라)은 인드라의 무기. 방어구는 브리트라한 세트 '6성 → '9성(직업마다 흉갑·연갑·신의·신복, 투구·마관).
//   서라벌: 유령구미호(1단) → 황금구미호(2단) — 원작 GM유령구미호 계열(사용자 2026-12-05 "유령구미호 시리즈로, 서라벌 무기는 2단에 금색 효과";
//     격투가는 원작 영웅곤(영웅곤 → 찬란한영웅곤), 도깨비는 원작 환웅천주'9각(환웅천주 → 황금환웅천주).
//     무기 그림은 SR_WEAPON 한 표(직업마다 원작 이름; 바꾸려면 여기만). 원작 유령구미호에 겸이 없어 무사는 전설구미호겸(같은 구미호 무기 줄의
//     흰 털·푸른 구슬 무늬), 도깨비는 원작 GM환웅천주'9각(환웅천주 → 황금환웅천주). 방어구는 신라왕족의상 → 서리화랑의복, 머리는 직업마다 원작 금관장식 5성 → 10성(신라 금관).
// 아이콘은 원작 아이템 렌더(tools/region_assets.py icons, 이름으로; 서라벌 무기는 tools/seorabeol_weapon_assets.py icons: 2단은 같은 그림의 금빛).
// 입은 모습: 천축 무기·방어구는 연의 비슷한 코디(base)와 그 직업 줄의 무기 모양(look). 서라벌 무기는 원작 착용 렌더에서 뗀 그 무기 자체
// (tools/seorabeol_weapon_assets.py worn → 레이어 s_sr_<직업>, 보이는 것 = 때리는 것), 2단은 그 그림에 금빛 옷(SR_GOLD_DRESS: 칼날을 따라
// 금빛 번짐과 불티, 휘두를 때·맞힐 때 금빛 베기와 불꽃 — 태초 무기와 같은 길), 1단은 여우불 같은 옅은 푸른 번짐(SR_GHOST_DRESS)만.
//
// 등급(장비 티어, 무기 ★1 → ★5, starStep 0.25 — 사흉수와 같은 작은 별; 사다리: items.js "장비 티어", docs "무기 등급 체계 정리"):
//   천축 1단 금강영  14.4 → 15.4   (심연 14.5·군주 ★5와 사흉 1단 15 사이: 7만대 전투력의 첫 디딤)
//   천축 2단 금강진  15.0 → 16.0   (사흉 1단 귀문진산·환영은성·천마천육과 같은 줄)
//   서라벌 1단 유령구미호 16.6 → 17.6  (2026-12-05 올림: 용무기 제구 16.4·태초·명품의 무기 16.8 사이에서 시작, ★5면 제십 17.2 위)
//   서라벌 2단 황금구미호 17.2 → 18.2  (2026-12-05 올림: 용무기 제십 17.2와 같은 줄에서 시작 — 암흑왕 앞의 마지막 디딤, 끝 무기)
//   방어구(갑옷 / 투구): 천축 13.8 / 12.8 → 14.4 / 13.4, 서라벌 14.8 / 13.8 → 15.4 / 14.4 (사흉 환웅 '6성 14.5 / 13.5, '9성 15.6 / 14.8 사이)
// 얻는 길: 조합이 주된 길(재료: 나가의 비늘·신라 금관 조각 — 그 땅의 보스 하나에 하나둘, 우두머리 여섯에 하나), 드랍은 그 땅 보스의 스페셜 몫으로만
// 아주 드물게(다른 특수 장비와 같은 rollSpecial). 2단은 1단 ★5에서 벼림(from).

const ALL = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'];
const byClass = f => Object.fromEntries(ALL.map(c => [c, f(c)]));
const each = id => Object.fromEntries(ALL.map(c => [c, [id]]));

export const INDIA_GROUNDS = ['in_oasis', 'in_naga', 'in_deva'];
export const SILLA_GROUNDS = ['sr_toham', 'sr_hwangnyong', 'sr_wolseong'];

// 직업의 무기 종류 (금강 계열에 다 있는 것)
const WK = { warrior: '검', rogue: '도', mage: '봉', poet: '장', archer: '궁', lancer: '겸', monk: '곤', magus: '단봉', celestial: '포', dokkaebi: '화도', reaper: '명도' };
// 브리트라한 세트: 직업마다 원작의 그 직업 옷·머리
const BR_ARMOR = { warrior: '흉갑', rogue: '연갑', mage: '신의', poet: '신복', archer: '연갑', lancer: '흉갑', monk: '흉갑', magus: '신의', celestial: '신복', dokkaebi: '흉갑', reaper: '연갑' };
const CASTER = new Set(['mage', 'poet', 'magus', 'celestial']);
// 금관장식: 원작 직업 이름 (무사 ← 살수, 격투가 ← 흑화랑, 도깨비 ← 영술사: data.js의 9차 계승과 같음)
const CROWN = { warrior: '전사', rogue: '도적', mage: '주술사', poet: '도사', archer: '궁사', lancer: '살수', monk: '흑화랑', magus: '마도사', celestial: '천인', dokkaebi: '영술사', reaper: '차사' };
// 무기의 바탕 모양(그림이 없는 빌드에서): 사흉수 무기와 같은 선계 세트의 무기
const LOOK = { warrior: '청룡의검', rogue: '진아광검', mage: '해룡의지팡이', poet: '백운장', archer: "극'흑일신궁", lancer: '천부연극', monk: '백운권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '바람홍옥명도' };

// ---- 천축·서라벌 장비 수치 (retune here) ----
export const REGION_TIER = { in1: 14.4, in2: 15.0, sr1: 16.6, sr2: 17.2, ia1: 13.8, ih1: 12.8, ia2: 14.4, ih2: 13.4, sa1: 14.8, sh1: 13.8, sa2: 15.4, sh2: 14.4, starStep: 0.25 };
const T = REGION_TIER;
// 무기 빛(items.js weaponVisual): 천축 벼락의 푸른빛, 서라벌 금관의 금빛 — 2단은 한 단 짙게
export const REGION_COLOR = { india: '130,200,255', silla: '255,214,120' };

const G_IW = '천축 무기 (금강영, 금강진)', G_IA = '천축 방어구 (브리트라한 6성, 9성)';
const G_SW = '서라벌 무기 (유령구미호, 황금구미호)', G_SA = '서라벌 방어구 (신라왕족, 서리화랑, 금관장식)';

const weapon = (id, group, region, step, series, o) => ({
  id, group, kind: 'weapon', legend: true, region, regionStep: step, pic: 'name', noCoordi: true,
  name: byClass(c => series + WK[c]), picName: byClass(c => series + WK[c]), look: LOOK, starStep: T.starStep, ...o,
});

// ---- 서라벌 무기: 원작 유령구미호 계열 (2026-12-05) — 직업마다 원작 이름 (바꾸려면 이 표만: 그림은 tools/seorabeol_weapon_assets.py가 여기서 읽음).
// 한 이름이면 1단·2단이 같은 그림(2단은 그 그림을 도구가 금빛으로 칠한 것), [1단, 2단]이면 단마다 제 그림(원작 그대로).
// 무사(겸): 원작 GM유령구미호에 겸이 없어 같은 구미호 무기 줄(흰 털·푸른 구슬)의 전설구미호겸 — 손에는 다른 무사 무기처럼(연 무사의 창 자리: 등 뒤로 넘겨
// 드는 서기, 찌르기·휘두르기; 원작 렌더의 휘두르는 자리가 아니라).
// 도깨비: 원작 GM환웅천주'9각(구슬이 도는 하늘북 — 원작 도깨비 무기, 사용자 2026-12-05 "도깨비는 환웅천주9각 기준으로").
// 격투가: 원작 영웅곤(주먹에 끼는 갈퀴) — 1단 [하급]영웅곤(푸른 불꽃), 2단 GM찬란한영웅곤(온통 금빛) (사용자 2026-12-05).
export const SR_WEAPON = {
  warrior: 'GM유령구미호검', rogue: 'GM유령구미호도', mage: 'GM유령구미호봉', poet: 'GM유령구미호장', archer: 'GM유령구미호궁',
  lancer: '전설구미호겸', monk: ['[하급]영웅곤', 'GM찬란한영웅곤'], magus: 'GM유령구미호단봉', celestial: 'GM유령구미호포',
  dokkaebi: "GM환웅천주'9각", reaper: 'GM유령구미호명도',
};
/** The original item a class's 서라벌 weapon of a step is drawn from. */
export const srItem = (c, step) => (Array.isArray(SR_WEAPON[c]) ? SR_WEAPON[c][step - 1] : SR_WEAPON[c]);
// 이름: 1단 유령구미호<종류>, 2단 황금구미호<종류>; 제 이름이 따로인 직업(SR_OWN_NAME)은 그 이름. 2단 아이콘은 이 이름으로 찾는다
// (한 그림을 쓰는 직업: 원작 그림의 금빛판, seorabeol_weapon_assets.py icons).
export const SR_NAME = { 1: '유령구미호', 2: '황금구미호' };
const SR_OWN_NAME = { monk: { 1: '영웅곤', 2: '찬란한영웅곤' }, dokkaebi: { 1: '환웅천주', 2: '황금환웅천주' } };
export const srName = (c, step) => (SR_OWN_NAME[c] ? SR_OWN_NAME[c][step] : SR_NAME[step] + WK[c]);
/** The worn layer of a class's 서라벌 weapon at a step (tools/seorabeol_weapon_assets.py worn; the 2단 of one picture is its gold one). */
export const srLayer = (c, step) => `s_sr_${c}_${step}`;
// 손에 든 모습의 옷 (game.js heroLookOf의 dress: 칼날을 따라 번지는 빛 glow/glowColor/core, 칼날 위 불티 flames). 칠(tint)은 없음 — 2단의 금빛은
// 레이어 그림 자체(도구가 구워 둠: 외곽선은 짙게 남기고 밝기를 따라 금 그러데이션), 아이콘도 같은 칠.
// 2단: 태초 무기(items.js TAECHO_DRESS)와 같은 금빛 길 — 칼날의 금빛 번짐과 흰 속빛, 칼날 위 금빛 불티 셋, 휘두르면(swing) 연의 심연 베기·불티를
// 금빛으로(fxTint). 1단: 옅은 푸른 여우불 번짐만(불티·휘두름 효과 없음). 모두 프레임마다 한 번 만들어 둔 그림(필터는 만들 때만).
const GOLD_FX = 'grayscale(1) sepia(0.55) saturate(1.8) brightness(2.1)', GOLD_FX_DARK = 'grayscale(1) invert(1) sepia(0.5) saturate(1.6) brightness(1.05)';
export const SR_GOLD_DRESS = { tint: 0, glow: 0.8, glowColor: '#ffc94a', core: '#fff3cf', flames: 3, fsc: 0.62,
  fxTint: { default: GOLD_FX, k_ab_smoke: GOLD_FX_DARK, k_ab_darkburst: GOLD_FX_DARK } };
export const SR_GHOST_DRESS = { tint: 0, glow: 0.42, glowColor: '#8fd0ff', flames: 0, fsc: 0.5 };
export const SR_SWING = { scale: 0.95, cd: 0.5, heavy: 1, hcd: 2.4 };
const srWeapon = (id, step, o) => ({
  id, group: G_SW, kind: 'weapon', legend: true, region: 'silla', regionStep: step, pic: 'name', noCoordi: true, srIcon: true,
  name: byClass(c => srName(c, step)), picName: byClass(c => (step === 1 || Array.isArray(SR_WEAPON[c]) ? srItem(c, step) : srName(c, 2))),
  // (그림이 없는 빌드: 선계 무기 모양 — 레이어가 있으면 worn이 앞선다, game.js yGearVariants)
  worn: byClass(c => srLayer(c, step)), look: LOOK, dress: step === 2 ? SR_GOLD_DRESS : SR_GHOST_DRESS, swing: step === 2 ? SR_SWING : null,
  starStep: T.starStep, ...o,
});
const armor = (id, group, region, kind, pics, base, o) => ({
  id, group, kind, legend: true, region, pic: 'name', gmIcon: true, noCoordi: true, name: pics, picName: pics, base,
  look: kind === 'armor' ? '황혼의갑주' : '북방의남자투구', starStep: T.starStep, ...o,
});

export const REGION = [
  // ---- 천축: 모래 샘골·나가의 사원 → 금강영, 수미산 하늘길 → 금강진
  weapon('cr_in_w1', G_IW, 'india', 1, '금강영', { pow: T.in1, opt: 'haste', needs: 'in_oasis', dropFrom: ['in_oasis', 'in_naga'],
    mats: { naga: 8, essence: 10, kalpa: 18, scroll: 2 }, gold: 28000 }),
  weapon('cr_in_w2', G_IW, 'india', 2, '금강진', { pow: T.in2, opt: 'boss', from: 'cr_in_w1', needs: 'in_deva', dropFrom: ['in_deva'],
    mats: { naga: 14, essence: 14, kalpa: 24, scroll: 3 }, gold: 40000 }),
  armor('cr_in_a1', G_IA, 'india', 'armor', byClass(c => `브리트라한의${BR_ARMOR[c]}6성`), each(309390), { pow: T.ia1, opt: 'life', needs: 'in_naga',
    dropFrom: ['in_naga'], mats: { naga: 6, essence: 8, kalpa: 14, scroll: 1 }, gold: 22000 }),
  armor('cr_in_h1', G_IA, 'india', 'helmet', byClass(c => `브리트라한의${CASTER.has(c) ? '마관' : '투구'}6성`), each(309264), { pow: T.ih1, opt: 'speed', needs: 'in_oasis',
    dropFrom: ['in_oasis'], mats: { naga: 5, essence: 6, kalpa: 10, scroll: 1 }, gold: 18000 }),
  armor('cr_in_a2', G_IA, 'india', 'armor', byClass(c => `브리트라한의${BR_ARMOR[c]}9성`), each(9990028), { pow: T.ia2, opt: 'guard', from: 'cr_in_a1', needs: 'in_deva',
    dropFrom: ['in_deva'], mats: { naga: 10, essence: 12, kalpa: 18, scroll: 2 }, gold: 32000 }),
  armor('cr_in_h2', G_IA, 'india', 'helmet', byClass(c => `브리트라한의${CASTER.has(c) ? '마관' : '투구'}9성`), each(7100484), { pow: T.ih2, opt: 'haste', from: 'cr_in_h1', needs: 'in_deva',
    dropFrom: ['in_deva'], mats: { naga: 8, essence: 10, kalpa: 14, scroll: 2 }, gold: 26000 }),
  // ---- 서라벌: 토함산 기슭·황룡사 옛터 → 유령구미호, 월성 옛 궁궐 → 황금구미호
  srWeapon('cr_sr_w1', 1, { pow: T.sr1, opt: 'life', needs: 'sr_toham', dropFrom: ['sr_toham', 'sr_hwangnyong'],
    mats: { geumgwan: 8, essence: 12, kalpa: 20, scroll: 2 }, gold: 34000 }),
  srWeapon('cr_sr_w2', 2, { pow: T.sr2, opt: 'power', from: 'cr_sr_w1', needs: 'sr_wolseong', dropFrom: ['sr_wolseong'],
    mats: { geumgwan: 15, essence: 15, kalpa: 25, scroll: 3, silver3: 1 }, gold: 48000 }),
  armor('cr_sr_a1', G_SA, 'silla', 'armor', byClass(() => '신라왕족의상(남)'), each(803382), { pow: T.sa1, opt: 'life', needs: 'sr_hwangnyong',
    dropFrom: ['sr_hwangnyong'], mats: { geumgwan: 6, essence: 10, kalpa: 15, scroll: 1 }, gold: 26000 }),
  armor('cr_sr_h1', G_SA, 'silla', 'helmet', byClass(c => `${CROWN[c]}금관장식5성`), each(2803019), { pow: T.sh1, opt: 'boss', needs: 'sr_toham',
    dropFrom: ['sr_toham'], mats: { geumgwan: 5, essence: 8, kalpa: 12, scroll: 1 }, gold: 22000 }),
  armor('cr_sr_a2', G_SA, 'silla', 'armor', byClass(() => '서리화랑의복(남)'), each(803383), { pow: T.sa2, opt: 'guard', from: 'cr_sr_a1', needs: 'sr_wolseong',
    dropFrom: ['sr_wolseong'], mats: { geumgwan: 10, essence: 12, kalpa: 20, scroll: 2 }, gold: 38000 }),
  armor('cr_sr_h2', G_SA, 'silla', 'helmet', byClass(c => `${CROWN[c]}금관장식10성`), each(307191), { pow: T.sh2, opt: 'power', from: 'cr_sr_h1', needs: 'sr_wolseong',
    dropFrom: ['sr_wolseong'], mats: { geumgwan: 8, essence: 10, kalpa: 15, scroll: 2 }, gold: 30000 }),
];

/** Every picture these pieces show (tools/region_assets.py icons; the 서라벌 weapons' are tools/seorabeol_weapon_assets.py's). */
export function regionNames() {
  const out = new Set();
  for (const c of REGION) if (!c.srIcon) for (const v of Object.values(c.picName)) out.add(v);
  return [...out];
}
