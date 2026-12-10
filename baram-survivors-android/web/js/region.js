// 천축과 서라벌 (2026-12-05, docs/9cha_rules.md "천축과 서라벌"): 새 땅 여섯(data.js STAGES v8)의 장비. 데이터만 — items.js가 다른 모든 특수
// 장비 뒤(용무기 백 뒤)에 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 그림은 원작(스타일룸 tools/item_catalog.json)의 같은 계열, 직업마다 그 직업의 무기 종류(검·도·봉·장·궁·겸·곤·단봉·포·화도·명도):
//   천축: 무기·방어구 모두 원작 브리트라한 세트 6성(1단) → 9성(2단). 무기는 직업마다 신검·패도·신제·법장·신궁·투겸·신령·단봉·성배·화도·명도
//     (2026-12-06, 전에는 금강영 → 금강진; IN_WEAPON), 방어구는 흉갑·연갑·신의·신복, 투구·마관.
//   서라벌: 유령구미호(1단) → 황금구미호(2단) — 원작 GM유령구미호 계열(사용자 2026-12-05 "유령구미호 시리즈로, 서라벌 무기는 2단에 금색 효과";
//     격투가는 원작 영웅곤(영웅곤 → 찬란한영웅곤), 도깨비는 원작 환웅천주'9각(환웅천주 → 황금환웅천주).
//     무기 그림은 SR_WEAPON 한 표(직업마다 원작 이름; 바꾸려면 여기만). 원작 유령구미호에 겸이 없어 무사는 전설구미호겸(같은 구미호 무기 줄의
//     흰 털·푸른 구슬 무늬), 도깨비는 원작 GM환웅천주'9각(환웅천주 → 황금환웅천주). 방어구는 신라왕족의상 → 서리화랑의복, 머리는 직업마다 원작 금관장식 5성 → 10성(신라 금관).
// 아이콘은 원작 아이템 렌더(tools/region_assets.py icons, 이름으로; 천축·서라벌 무기는 tools/seorabeol_weapon_assets.py icons [--set=in]: 서라벌 2단은 같은 그림의 금빛,
// 천축 2단은 원작 9성 그림에 옅은 금빛 테).
// 입은 모습: 천축 방어구는 연의 비슷한 코디(base). 천축 무기(레이어 s_in_<직업>_<단>, IN_BOLT_DRESS·IN_GILT_DRESS)와 서라벌 무기는 원작 착용 렌더에서 뗀 그 무기 자체
// (tools/seorabeol_weapon_assets.py worn → 레이어 s_sr_<직업>, 보이는 것 = 때리는 것), 2단은 그 그림에 금빛 옷(SR_GOLD_DRESS: 칼날을 따라
// 금빛 번짐과 불티, 휘두를 때·맞힐 때 금빛 베기와 불꽃 — 태초 무기와 같은 길), 1단은 여우불 같은 옅은 푸른 번짐(SR_GHOST_DRESS)만.
//
// 등급(장비 티어, 무기 ★1 → ★5, starStep 0.25 — 사흉수와 같은 작은 별; 사다리: items.js "장비 티어", docs "무기 등급 체계 정리"):
//   천축 1단 브리트라한 6성  14.4 → 15.4   (심연 14.5·군주 ★5와 사흉 1단 15 사이: 7만대 전투력의 첫 디딤)
//   천축 2단 브리트라한 9성  15.0 → 16.0   (사흉 1단 귀문진산·환영은성·천마천육과 같은 줄)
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

// 직업의 무기 종류 (서라벌 이름에 붙는 것)
const WK = { warrior: '검', rogue: '도', mage: '봉', poet: '장', archer: '궁', lancer: '겸', monk: '곤', magus: '단봉', celestial: '포', dokkaebi: '화도', reaper: '명도' };
// 브리트라한 세트: 직업마다 원작의 그 직업 옷·머리
const BR_ARMOR = { warrior: '흉갑', rogue: '연갑', mage: '신의', poet: '신복', archer: '연갑', lancer: '흉갑', monk: '흉갑', magus: '신의', celestial: '신복', dokkaebi: '흉갑', reaper: '연갑' };
const CASTER = new Set(['mage', 'poet', 'magus', 'celestial']);
// 금관장식: 원작 직업 이름 (무사 ← 살수, 격투가 ← 흑화랑, 도깨비 ← 영술사: data.js의 9차 계승과 같음)
const CROWN = { warrior: '전사', rogue: '도적', mage: '주술사', poet: '도사', archer: '궁사', lancer: '살수', monk: '흑화랑', magus: '마도사', celestial: '천인', dokkaebi: '영술사', reaper: '차사' };
// 무기의 바탕 모양(그림이 없는 빌드에서): 사흉수 무기와 같은 선계 세트의 무기
const LOOK = { warrior: '청룡의검', rogue: '진아광검', mage: '해룡의지팡이', poet: '백운장', archer: "극'흑일신궁", lancer: '천부연극', monk: '백운권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '바람홍옥명도' };

// ---- 천축·서라벌 장비 수치 (retune here) ----
export const REGION_TIER = { in1: 14.4, in2: 15.0, sr1: 16.6, sr2: 17.2, jh1: 17.0, jh2: 17.6, ia1: 13.8, ih1: 12.8, ia2: 14.4, ih2: 13.4, sa1: 14.8, sh1: 13.8, sa2: 15.4, sh2: 14.4, starStep: 0.25 };
const T = REGION_TIER;
// 무기 빛(items.js weaponVisual): 천축 벼락의 푸른빛, 서라벌 금관의 금빛 — 2단은 한 단 짙게
export const REGION_COLOR = { india: '130,200,255', silla: '255,214,120', abyss: '235,60,60' };

const G_IW = '천축 무기 (브리트라한 6성, 9성)', G_IA = '천축 방어구 (브리트라한 6성, 9성)';
const G_SW = '서라벌 무기 (유령구미호, 황금구미호)', G_SA = '서라벌 방어구 (신라왕족, 서리화랑, 금관장식)';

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
  id, group: G_SW, kind: 'weapon', legend: true, region: 'silla', regionStep: step, pic: 'name', noCoordi: true, ownIcon: true,
  name: byClass(c => srName(c, step)), picName: byClass(c => (step === 1 || Array.isArray(SR_WEAPON[c]) ? srItem(c, step) : srName(c, 2))),
  // (그림이 없는 빌드: 선계 무기 모양 — 레이어가 있으면 worn이 앞선다, game.js yGearVariants)
  worn: byClass(c => srLayer(c, step)), look: LOOK, dress: step === 2 ? SR_GOLD_DRESS : SR_GHOST_DRESS, swing: step === 2 ? SR_SWING : null,
  starStep: T.starStep, ...o,
});
// ---- 천축 무기: 원작 브리트라한 무기 (2026-12-06, 사용자 "천축도 서라벌이랑 동일하게 무기가 외형이 별론데 이건 브리트라 무기 있으니까 그걸 대체시키면 될듯")
// 방어구(브리트라한 세트 6성 → 9성)와 같은 길: 1단 = 원작 브리트라한의<종류>6성, 2단 = 같은 종류 9성(원작 그림이 단마다 다름: 6성은 검은 쇠에 푸른 벼락,
// 9성은 금 테두리가 붙음 — 파멸 계열로 갈 까닭 없음). 이름도 원작 그대로(방어구와 같은 꼴). 그림·손에 든 모습은 tools/seorabeol_weapon_assets.py --set=in
// (레이어 s_in_<직업>_<단>, 보이는 것 = 때리는 것; 아이콘은 원작 렌더, 2단은 옅은 금빛 테).
// 종류는 원작 착용 렌더의 동작으로 맞춤(원작은 무기 종류가 동작을 정함): 신제 = 봉(앞으로 내지르기, 주술사), 법장 = 장(크게 휘두르는 초승달, 도사),
// 성배 = 포(몸에서 떠나 날아가는 것, 천인), 단봉 = 단봉(떠 있는 구슬과 큰 자국, 마도사), 투겸 = 겸(무사: 서라벌 겸처럼 보통 무사 창 동작, LAID).
// 격투가·도깨비에 맞는 종류는 원작 브리트라한에 없다(주먹 갈퀴·방망이가 없음). 남은 둘(신령·화도)과 투겸을 두 직업 몸에 그려 보고 고름:
//   격투가 = 신령: 주먹 곁에 뜬 작은 넋, 치면 세 갈래 갈퀴 자국(격투가 주먹질과 맞음; 화도는 칼이라 주먹질과 어긋남).
//   도깨비 = 화도: 이 게임 도깨비 무기 줄의 종류(WK 화도, items.js 브리트라한의화도와 같음). 투겸은 원작 휘두름이 영웅 키의 세 배라 둘 다 뺌.
export const IN_WEAPON = {
  warrior: '신검', rogue: '패도', mage: '신제', poet: '법장', archer: '신궁', lancer: '투겸', monk: '신령', magus: '단봉', celestial: '성배',
  dokkaebi: '화도', reaper: '명도',
};
export const IN_STAR = { 1: 6, 2: 9 };
/** The original item a class's 천축 weapon of a step is drawn from (and named after). */
export const inItem = (c, step) => `브리트라한의${IN_WEAPON[c]}${IN_STAR[step]}성`;
export const inName = inItem;
/** The worn layer of a class's 천축 weapon at a step (tools/seorabeol_weapon_assets.py --set=in worn). */
export const inLayer = (c, step) => `s_in_${c}_${step}`;
// 손에 든 모습의 옷: 천축은 서라벌보다 한 단 아래라 가볍게. 1단: 6성의 푸른 벼락을 따라 옅은 푸른 번짐만. 2단: 9성의 금 테두리를 따라 옅은 금빛 번짐과
// 흰 속빛(불티·휘두름 효과 없음 — 서라벌 2단 SR_GOLD_DRESS의 불티 셋·금빛 베기는 서라벌 몫).
export const IN_BOLT_DRESS = { tint: 0, glow: 0.34, glowColor: '#82c8ff', flames: 0, fsc: 0.5 };
export const IN_GILT_DRESS = { tint: 0, glow: 0.5, glowColor: '#ffd27a', core: '#fff4da', flames: 0, fsc: 0.5 };
const inWeapon = (id, step, o) => ({
  id, group: G_IW, kind: 'weapon', legend: true, region: 'india', regionStep: step, pic: 'name', noCoordi: true, ownIcon: true,
  name: byClass(c => inName(c, step)), picName: byClass(c => inItem(c, step)),
  // (그림이 없는 빌드: 선계 무기 모양 — 레이어가 있으면 worn이 앞선다)
  worn: byClass(c => inLayer(c, step)), look: LOOK, dress: step === 2 ? IN_GILT_DRESS : IN_BOLT_DRESS, starStep: T.starStep, ...o,
});
// ---- 심연 무기: 원작 고대마령의적혈 (2026-12-10, 사용자 "무기를 외부 리소스나 스타일에서 더 가져온건 없어?") — 스타일룸에 있고 아직 안 쓴 무기 줄.
// 1단 = 원작 5성(검은 쇠, 1~5성은 같은 그림), 2단 = 10성(핏빛 결이 붙음). 이름도 원작 그대로. 서라벌 2단(17.2)과 레이드 무기(18.3~18.5) 사이.
// 2단은 무기 가운데 처음으로 특수를 가진다: 혈기(적을 쓰러뜨릴 때마다 주는 피해가 쌓임, items.js PROCS.blood).
// 종류: 원작 줄에 곤·신령이 없어 격투가는 선(부채: 주먹 곁에서 휘두르는 원작 동작이 격투가 주먹질과 가장 덜 어긋남).
export const JH_WEAPON = {
  warrior: '검', rogue: '도', mage: '봉', poet: '장', archer: '궁', lancer: '겸', monk: '선', magus: '단봉', celestial: '포',
  dokkaebi: '화도', reaper: '명도',
};
export const JH_STAR = { 1: 5, 2: 10 };
export const jhItem = (c, step) => `고대마령의적혈${JH_WEAPON[c]}${JH_STAR[step]}성`;
export const jhName = jhItem;
export const jhLayer = (c, step) => `s_jh_${c}_${step}`;
// 손에 든 모습의 옷: 1단 옅은 검붉은 번짐, 2단 핏빛 번짐과 붉은 불티 둘(서라벌 2단의 금빛 베기는 없음)
export const JH_DARK_DRESS = { tint: 0, glow: 0.32, glowColor: '#9a2a3a', flames: 0, fsc: 0.5 };
export const JH_BLOOD_DRESS = { tint: 0, glow: 0.6, glowColor: '#ff3b3b', core: '#ffd0d0', flames: 2, fsc: 0.55 };
const G_JW = '심연 무기 (고대마령의적혈 5성, 10성)';
const jhWeapon = (id, step, o) => ({
  id, group: G_JW, kind: 'weapon', legend: true, region: 'abyss', regionStep: step, pic: 'name', noCoordi: true, ownIcon: true,
  name: byClass(c => jhName(c, step)), picName: byClass(c => jhItem(c, step)),
  worn: byClass(c => jhLayer(c, step)), look: LOOK, dress: step === 2 ? JH_BLOOD_DRESS : JH_DARK_DRESS, starStep: T.starStep, ...o,
});
/** The 천축·서라벌 weapons' pictures by set, for tools/seorabeol_weapon_assets.py (--set=sr | in). */
export const REGION_WEAPON_ART = {
  sr: { classes: Object.keys(SR_WEAPON), item: srItem, name: srName, layer: srLayer, ids: ['cr_sr_w1', 'cr_sr_w2'] },
  in: { classes: Object.keys(IN_WEAPON), item: inItem, name: inName, layer: inLayer, ids: ['cr_in_w1', 'cr_in_w2'] },
  jh: { classes: Object.keys(JH_WEAPON), item: jhItem, name: jhName, layer: jhLayer, ids: ['cr_jh_w1', 'cr_jh_w2'] },
};
const armor = (id, group, region, kind, pics, base, o) => ({
  id, group, kind, legend: true, region, pic: 'name', gmIcon: true, noCoordi: true, name: pics, picName: pics, base,
  look: kind === 'armor' ? '황혼의갑주' : '북방의남자투구', starStep: T.starStep, ...o,
});

export const REGION = [
  // ---- 천축: 모래 샘골·나가의 사원 → 브리트라한 6성 무기, 수미산 하늘길 → 9성
  inWeapon('cr_in_w1', 1, { pow: T.in1, opt: 'haste', needs: 'in_oasis', dropFrom: ['in_oasis', 'in_naga'],
    mats: { naga: 8, essence: 10, kalpa: 18, scroll: 2 }, gold: 28000 }),
  inWeapon('cr_in_w2', 2, { pow: T.in2, opt: 'boss', from: 'cr_in_w1', needs: 'in_deva', dropFrom: ['in_deva'],
    mats: { naga: 14, essence: 14, kalpa: 24, scroll: 3 }, gold: 40000 }),
  armor('cr_in_a1', G_IA, 'india', 'armor', byClass(c => `브리트라한의${BR_ARMOR[c]}6성`), each(309390), { pow: T.ia1, opt: 'life', needs: 'in_naga',
    dropFrom: ['in_naga'], mats: { naga: 6, essence: 8, kalpa: 14, scroll: 1 }, gold: 22000 }),
  armor('cr_in_h1', G_IA, 'india', 'helmet', byClass(c => `브리트라한의${CASTER.has(c) ? '마관' : '투구'}6성`), each(309264), { pow: T.ih1, opt: 'speed', needs: 'in_oasis',
    dropFrom: ['in_oasis'], mats: { naga: 5, essence: 6, kalpa: 10, scroll: 1 }, gold: 18000 }),
  armor('cr_in_a2', G_IA, 'india', 'armor', byClass(c => `브리트라한의${BR_ARMOR[c]}9성`), each(9990028), { pow: T.ia2, opt: 'guard', from: 'cr_in_a1', needs: 'in_deva',
    dropFrom: ['in_deva'], mats: { naga: 10, essence: 12, kalpa: 18, scroll: 2 }, gold: 32000 }),
  armor('cr_in_h2', G_IA, 'india', 'helmet', byClass(c => `브리트라한의${CASTER.has(c) ? '마관' : '투구'}9성`), each(7100484), { pow: T.ih2, opt: 'haste', from: 'cr_in_h1', needs: 'in_deva',
    dropFrom: ['in_deva'], mats: { naga: 8, essence: 10, kalpa: 14, scroll: 2 }, gold: 26000 }),
  // ---- 심연: 피의 예배당·지하 감옥 → 고대마령의적혈 5성, 용암 대성당 → 10성 (혈정: 피의 재료)
  jhWeapon('cr_jh_w1', 1, { pow: T.jh1, opt: 'power', needs: 'ab_chapel', dropFrom: ['ab_chapel', 'ab_dungeon'],
    mats: { hyeoljeong: 8, amgyeol: 4, essence: 14, kalpa: 24, scroll: 2 }, gold: 52000 }),
  jhWeapon('cr_jh_w2', 2, { pow: T.jh2, opt: 'boss', proc: 'blood', from: 'cr_jh_w1', needs: 'ab_cathedral', dropFrom: ['ab_cathedral'],
    mats: { hyeoljeong: 14, amgyeol: 8, essence: 16, kalpa: 30, scroll: 3, silver3: 1 }, gold: 70000 }),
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

/** Every picture these pieces show (tools/region_assets.py icons; the 천축·서라벌 weapons' (ownIcon) are tools/seorabeol_weapon_assets.py's). */
export function regionNames() {
  const out = new Set();
  for (const c of REGION) if (!c.ownIcon) for (const v of Object.values(c.picName)) out.add(v);
  return [...out];
}
