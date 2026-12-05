// 천축과 서라벌 (2026-12-05, docs/9cha_rules.md "천축과 서라벌"): 새 땅 여섯(data.js STAGES v8)의 장비. 데이터만 — items.js가 다른 모든 특수
// 장비 뒤(용무기 백 뒤)에 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 그림은 원작(스타일룸 tools/item_catalog.json)의 같은 계열 넷, 직업마다 그 직업의 무기 종류(검·도·봉·장·궁·겸·곤·단봉·포·화도·명도):
//   천축: 금강영(1단) → 금강진(2단) — 금강(바즈라)은 인드라의 무기. 방어구는 브리트라한 세트 '6성 → '9성(직업마다 흉갑·연갑·신의·신복, 투구·마관).
//   서라벌: 경원영(1단) → 경원진(2단). 방어구는 신라왕족의상 → 서리화랑의복, 머리는 직업마다 원작 금관장식 5성 → 10성(신라 금관).
// 아이콘은 원작 아이템 렌더(tools/region_assets.py icons, 이름으로), 입은 모습은 연의 비슷한 코디(base), 손에 든 무기는 그 직업 줄의 모양(look).
//
// 등급(장비 티어, 무기 ★1 → ★5, starStep 0.25 — 사흉수와 같은 작은 별; 사다리: items.js "장비 티어", docs "무기 등급 체계 정리"):
//   천축 1단 금강영  14.4 → 15.4   (심연 14.5·군주 ★5와 사흉 1단 15 사이: 7만대 전투력의 첫 디딤)
//   천축 2단 금강진  15.0 → 16.0   (사흉 1단 귀문진산·환영은성·천마천육과 같은 줄)
//   서라벌 1단 경원영 15.4 → 16.4  (사흉 1단 ★5·용무기 제구 16.4 언저리)
//   서라벌 2단 경원진 15.8 → 16.8  (사흉 2단 16.2 → 17.2의 아래, 3단 천마천사 ★1 16.8과 같은 끝: 암흑왕 앞의 마지막 디딤)
//   방어구(갑옷 / 투구): 천축 13.8 / 12.8 → 14.4 / 13.4, 서라벌 14.8 / 13.8 → 15.4 / 14.4 (사흉 환웅 '6성 14.5 / 13.5, '9성 15.6 / 14.8 사이)
// 얻는 길: 조합이 주된 길(재료: 나가의 비늘·신라 금관 조각 — 그 땅의 보스 하나에 하나둘, 우두머리 여섯에 하나), 드랍은 그 땅 보스의 스페셜 몫으로만
// 아주 드물게(다른 특수 장비와 같은 rollSpecial). 2단은 1단 ★5에서 벼림(from).

const ALL = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'];
const byClass = f => Object.fromEntries(ALL.map(c => [c, f(c)]));
const each = id => Object.fromEntries(ALL.map(c => [c, [id]]));

export const INDIA_GROUNDS = ['in_oasis', 'in_naga', 'in_deva'];
export const SILLA_GROUNDS = ['sr_toham', 'sr_hwangnyong', 'sr_wolseong'];

// 직업의 무기 종류 (금강·경원 계열에 다 있는 것)
const WK = { warrior: '검', rogue: '도', mage: '봉', poet: '장', archer: '궁', lancer: '겸', monk: '곤', magus: '단봉', celestial: '포', dokkaebi: '화도', reaper: '명도' };
// 브리트라한 세트: 직업마다 원작의 그 직업 옷·머리
const BR_ARMOR = { warrior: '흉갑', rogue: '연갑', mage: '신의', poet: '신복', archer: '연갑', lancer: '흉갑', monk: '흉갑', magus: '신의', celestial: '신복', dokkaebi: '흉갑', reaper: '연갑' };
const CASTER = new Set(['mage', 'poet', 'magus', 'celestial']);
// 금관장식: 원작 직업 이름 (무사 ← 살수, 격투가 ← 흑화랑, 도깨비 ← 영술사: data.js의 9차 계승과 같음)
const CROWN = { warrior: '전사', rogue: '도적', mage: '주술사', poet: '도사', archer: '궁사', lancer: '살수', monk: '흑화랑', magus: '마도사', celestial: '천인', dokkaebi: '영술사', reaper: '차사' };
// 무기의 바탕 모양(그림이 없는 빌드에서): 사흉수 무기와 같은 선계 세트의 무기
const LOOK = { warrior: '청룡의검', rogue: '진아광검', mage: '해룡의지팡이', poet: '백운장', archer: "극'흑일신궁", lancer: '천부연극', monk: '백운권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '바람홍옥명도' };

// ---- 천축·서라벌 장비 수치 (retune here) ----
export const REGION_TIER = { in1: 14.4, in2: 15.0, sr1: 15.4, sr2: 15.8, ia1: 13.8, ih1: 12.8, ia2: 14.4, ih2: 13.4, sa1: 14.8, sh1: 13.8, sa2: 15.4, sh2: 14.4, starStep: 0.25 };
const T = REGION_TIER;
// 무기 빛(items.js weaponVisual): 천축 벼락의 푸른빛, 서라벌 금관의 금빛 — 2단은 한 단 짙게
export const REGION_COLOR = { india: '130,200,255', silla: '255,214,120' };

const G_IW = '천축 무기 (금강영, 금강진)', G_IA = '천축 방어구 (브리트라한 6성, 9성)';
const G_SW = '서라벌 무기 (경원영, 경원진)', G_SA = '서라벌 방어구 (신라왕족, 서리화랑, 금관장식)';

const weapon = (id, group, region, step, series, o) => ({
  id, group, kind: 'weapon', legend: true, region, regionStep: step, pic: 'name', noCoordi: true,
  name: byClass(c => series + WK[c]), picName: byClass(c => series + WK[c]), look: LOOK, starStep: T.starStep, ...o,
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
  // ---- 서라벌: 토함산 기슭·황룡사 옛터 → 경원영, 월성 옛 궁궐 → 경원진
  weapon('cr_sr_w1', G_SW, 'silla', 1, '경원영', { pow: T.sr1, opt: 'life', needs: 'sr_toham', dropFrom: ['sr_toham', 'sr_hwangnyong'],
    mats: { geumgwan: 8, essence: 12, kalpa: 20, scroll: 2 }, gold: 34000 }),
  weapon('cr_sr_w2', G_SW, 'silla', 2, '경원진', { pow: T.sr2, opt: 'power', from: 'cr_sr_w1', needs: 'sr_wolseong', dropFrom: ['sr_wolseong'],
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

/** Every picture these pieces show (tools/region_assets.py icons). */
export function regionNames() {
  const out = new Set();
  for (const c of REGION) for (const v of Object.values(c.picName)) out.add(v);
  return [...out];
}
