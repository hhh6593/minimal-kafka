// 이스터에그 무기 (2026-12-10, 사용자 "이스터에그는 귀멸의칼날 이누야샤 주술회전 나루토 같은 것들의 콜라보 아이템이나 스킬을 표현",
// "최대한 비슷하게 꾸며보는 방식", "이런 오프라인 게임에서는 써도 된다고 모두 허락받음")와 단품 화려 무기 (사용자 고름: "단품 화려 무기").
// 그림은 원작 스타일룸 무기: 단품은 그대로, 콜라보는 모양이 가장 닮은 무기(artBase)를 원작 색 배치대로 다시 칠함(tools/collab_restyle.py;
// 2026-12-10 사용자 "외부 리소스를 참고해서 기존 무기 베이스에 ... 콜라보무기 디자인은 맞춰야지"). 손에 든 모습은 tools/seorabeol_weapon_assets.py --set=eg
// (모든 직업이 든다: 현대 총과 같은 길, 원작 무기 종류의 동작). 레이어 s_eg_<key>_<직업>.
//
// 콜라보 (collab): 조합 없음, 숨은 조건(game.js eggCount)으로만 — 칭호 창의 숨은 칭호처럼 「???」와 귀띔.
//   한 번 채우면 모든 직업 가방에 하나씩 (2026-12-10 사용자 "하나가 얻으면 전부 얻어지게하자").
//   각자 전용 기술(sig): 때릴 때 cd마다 한 번, 원작 기술을 닮은 연 이펙트(물결, 할퀴기, 벼락, 바람 베기, 초승달, 검은 번개, 표창)를
//   그 기술의 색으로 칠해 쏘고, 그 모양 안의 적을 친다(보이는 것 = 맞는 것). 피해는 격 위력(gyeokBase) × k.
// 단품 화려 (flashy): 레이드마다 하나, 조합(레이드를 이긴 뒤) + 그 레이드 보스가 드물게.

import { CLS_IDS as ALL, byClass, WEAPON_LOOK as LOOK } from './itemdefs.js'; // (직업 목록·직업별 표: data.js CLASSES에서)

// ---- 수치 (retune here) ----
export const EGG_TIER = { collab: 16.8, flashy: 17.2, tuna: 15.0, starStep: 0.25 };
const T = EGG_TIER;

// 전용 기술의 모양: line(앞으로 곧게, len칸·폭 w칸), cone(앞 부채꼴, r칸), ring(몸 둘레 r칸), target(맞은 적 하나 + 곁 r칸)
// fx: [이펙트, 크기, 칠(css filter)] — 없는 빌드면 건너뜀(피해는 그대로)
const BLUE = 'hue-rotate(185deg) saturate(1.6) brightness(1.15)', GOLDEN = 'sepia(1) saturate(3) hue-rotate(5deg) brightness(1.35)';
const WHITE = 'grayscale(1) brightness(1.8)', BLACKRED = 'grayscale(1) brightness(0.35) sepia(1) hue-rotate(-40deg) saturate(4)';
// 무기를 든 몸 둘레의 오라 (2026-12-10 사용자 "탄지로는 불오라 젠이츠는 번개 이펙트 이노스케는 날카로운 느낌의 등 이펙트 오라도 주변부에"):
// style fire(불꽃 혀가 몸을 타고 오르고 불티), bolt(몸 둘레에 번개가 지직), sharp(칼바람 획이 스침), wind(소용돌이 바람 획).
// color: 바탕 빛, mote: 불티·번개·획의 색, core: 가운데 흰빛.
export const EGG_AURA = {
  tanjiro: { fx: 'g_china', k: 1.15, style: 'fire', color: '255,96,24', mote: '255,170,60', core: '255,236,180' },      // 히노카미 카구라
  zenitsu: { fx: 'k_a_thunder', k: 0.42, tint: 'hue-rotate(-165deg) saturate(1.8) brightness(1.15)', style: 'bolt', color: '255,214,40', mote: '255,236,90', core: '255,255,230' },     // 벼락의 호흡
  inosuke: { fx: 'k_l_wind', k: 1.25, tint: 'grayscale(0.85) brightness(1.15)', style: 'sharp', color: '120,150,210', mote: '210,226,255', core: '255,255,255' },  // 짐승의 호흡: 날 선 칼바람
  tessaiga: { fx: 'k_l_wind', k: 1.25, tint: 'sepia(1) saturate(3.5) hue-rotate(-8deg) brightness(1.1)', style: 'wind', color: '255,226,120', mote: '255,244,190', core: '255,255,240' },  // 바람의 상처
  zangetsu: { fx: 'o_w_heukgwang', k: 0.34, style: 'fire', color: '40,10,18', mote: '220,30,40', core: '20,0,6', dark: true }, // 검붉은 영압
  kokusen: { fx: 'k_a_thunder', k: 0.45, tint: 'hue-rotate(165deg) saturate(3.5) brightness(0.95) contrast(1.3)', style: 'bolt', color: '200,20,30', mote: '20,0,8', core: '255,60,60', dark: true }, // 흑섬: 검은 번개에 붉은 테
  fuuma: { fx: 'k_mk_feint', k: 1.25, tint: 'grayscale(1) brightness(1.25)', style: 'sharp', color: '150,160,180', mote: '230,236,248', core: '255,255,255' },
  frieren: { fx: 'o_cl_sunbo', k: 0.26, tint: 'saturate(0.45) brightness(1.3)', style: 'wind', color: '170,210,255', mote: '230,240,255', core: '255,255,255' },     // 발밑에서 도는 흰 푸른 마법진
  zoro: { fx: 'k_mk_feint', k: 1.25, tint: 'hue-rotate(-75deg) saturate(1.5)', style: 'sharp', color: '60,170,90', mote: '200,255,210', core: '255,255,255' },        // 초록 칼바람
  rengoku: { fx: 'g_china', k: 1.15, style: 'fire', color: '255,110,20', mote: '255,200,60', core: '255,240,190' },       // 염의 호흡
  shinobu: { fx: 'k_cl_brilliant', k: 0.38, tint: 'hue-rotate(40deg) saturate(1.4)', style: 'wind', color: '170,110,230', mote: '230,200,255', core: '255,255,255' },     // 나비 같은 보랏빛
  levi: { fx: 'k_mk_feint', k: 1.25, tint: 'grayscale(1) brightness(1.25)', style: 'sharp', color: '150,160,180', mote: '230,236,248', core: '255,255,255' },
  itachi: { fx: 'o_w_heukaura', k: 0.6, style: 'fire', color: '30,6,12', mote: '200,20,30', core: '12,0,4', dark: true },   // 아마테라스의 검은 불꽃
  hakai: { fx: 'k_mk_endure', k: 0.7, style: 'fire', color: '40,140,255', mote: '140,230,255', core: '230,255,255' },   // 아카자: 푸른 불꽃 투기
  nanami: { fx: 'k_mk_feint', k: 1.25, tint: 'sepia(1) saturate(3.5) hue-rotate(-8deg) brightness(1.1)', style: 'sharp', color: '230,200,120', mote: '255,236,170', core: '255,255,240' },   // 무딘 칼의 누런 칼바람
  // (해의 호흡: 2026-12-14 사용자 "요리이치랑 렌고쿠 무기는 외형적 차이나 모션 색상에 대한 차이가 하나도 없어보임" — 렌고쿠와 같은 불꽃 혀(g_china)였던 것을
  //  발밑에서 퍼져 나가는 붉은 해무리 고리로 (cs_circle_r: Explosion effects and more Effect95, CC0, docs/ext_assets.md))
  yoriichi: { fx: 'cs_circle_r', k: 0.5, tint: 'sepia(0.35) saturate(1.5) brightness(1.15)', style: 'fire', color: '230,40,30', mote: '255,170,60', core: '255,240,200' },   // 해의 호흡: 붉은 해무리
  kokushibo: { fx: 'k_mk_feint', k: 1.3, tint: 'hue-rotate(80deg) saturate(1.6) brightness(0.9)', style: 'sharp', color: '120,50,170', mote: '210,170,255', core: '255,240,255' },   // 월의 호흡: 보랏빛 초승달 칼바람
  // (2026-12-13 사용자 "콜라보템들도 더 추가": 사스케 쿠사나기, 셋쇼마루 투귀신, 미로쿠 석장)
  sasuke: { fx: 'k_mk_feint', k: 1.25, tint: 'hue-rotate(185deg) saturate(1.6) brightness(1.15)', style: 'bolt', color: '90,170,255', mote: '200,235,255', core: '255,255,255' },   // 치도리의 푸른 번개
  sesshomaru: { fx: 'o_w_heukaura', k: 0.5, tint: 'hue-rotate(200deg) saturate(1.3)', style: 'bolt', color: '40,110,230', mote: '160,210,255', core: '240,250,255', dark: true },   // 투귀신의 사기와 푸른 용의 번개 (蒼龍破)
  miroku: { fx: 'k_l_wind', k: 1.2, tint: 'grayscale(0.7) brightness(0.9)', style: 'wind', color: '120,130,150', mote: '210,220,235', core: '255,255,255' },   // 풍혈로 빨려드는 바람
  // (2026-12-13 사용자 "화산귀환같은 레퍼런스로 썻던 웹툰들 콜라보도 괜찮을듯")
  cheongmyeong: { fx: 'k_l_wind', k: 1.2, tint: 'hue-rotate(110deg) saturate(1.4) brightness(1.2)', style: 'wind', color: '255,150,190', mote: '255,214,230', core: '255,250,252' },   // 화산의 매화 향
  jinwoo: { fx: 'o_w_heukaura', k: 0.55, tint: 'hue-rotate(285deg) saturate(1.5)', style: 'fire', color: '50,20,90', mote: '150,90,240', core: '20,6,40', dark: true },   // 그림자 군주의 검보랏빛 기운
  dokja: { fx: 'o_w_heukaura', k: 0.5, tint: 'grayscale(1) brightness(0.7)', style: 'sharp', color: '30,30,40', mote: '230,230,240', core: '10,10,14', dark: true },   // 신념의 칼날의 검은 에테르
  megumin: { fx: 'g_china', k: 1.15, tint: 'hue-rotate(-18deg) saturate(1.6)', style: 'fire', color: '230,40,30', mote: '255,150,90', core: '255,236,210' },    // 붉은 폭렬 마력
};

export const EGG_SIG = {
  // (귀멸의 칼날 전용기 wrap: 2026-12-11 사용자 "칼을 휘감으면서 범위기로" — 먼저 호흡의 기운이 칼에 감기고, 둘레나 넓은 띠를 한꺼번에 침)
  water: { name: '물의 호흡 십의 형, 생생유전', shape: 'ring', r: 3.0, k: 3.2, cd: 5, draw: 'water', fx: [], wrap: { fx: 'cs_water', k: 0.4 } },
  beast: { name: '짐승의 호흡 오의 엄니, 난도질', shape: 'ring', r: 2.4, k: 1.6, cd: 4, hits: 3, draw: 'beast', fx: [], wrap: { fx: 'k_l_wind', k: 0.7, tint: 'grayscale(0.85) brightness(1.15)' } }, // (둘레를 마구 할퀴는 근접 범위기)
  thunder: { name: '벽력일섬', shape: 'line', len: 6, w: 2.4, k: 3.6, cd: 6, dash: 4, endR: 2.0, draw: 'thunder', fx: [], wrap: { fx: 'k_x_cl_thunder_1', k: 0.22 } },
  windscar: { name: '바람의 상처', shape: 'line', len: 7, w: 2.2, k: 4.2, cd: 8, draw: 'windscar', fx: [] },
  getsuga: { name: '월아천충', shape: 'line', len: 8, w: 1.8, k: 4.6, cd: 8, draw: 'getsuga', fx: [] },
  blackflash: { name: '흑섬', shape: 'target', r: 1, k: 5.0, cd: 7, chance: 0.35, draw: 'blackflash', fx: [] },
  zoltraak: { name: '졸트라크', shape: 'line', len: 9, w: 1.2, k: 4.4, cd: 6, draw: 'zoltraak', fx: [] },
  explosion: { name: '익스플로전', shape: 'target', r: 3.4, k: 7.5, cd: 15, draw: 'explosion', fx: [], shout: '익스플로전!' },
  ratio: { name: '십획주법, 칠 대 삼', shape: 'target', r: 1.2, closeIn: true, k: 5.2, cd: 6, draw: 'ratio', fx: [], overtime: 480, shout: '칠 대 삼.' },
  compass: { name: '술식전개 파괴살 나침', shape: 'ring', r: 2.4, k: 1.4, hits: 2, cd: 8, draw: 'compass', fx: [], shout: '파괴살!',
    zone: { dur: 3, every: 0.75 }, buff: { kind: 'haste', dur: 3 } }, // (발밑 나침반이 3초 동안 따라오며 둘레를 연달아 침, 그동안 기술이 빨리 돎)
  onigiri: { name: '삼도류 오니기리', shape: 'cone', r: 2.6, k: 3.6, cd: 6, draw: 'onigiri', fx: [], shout: '삼도류, 오니기리!' },
  purgatory: { name: '염의 호흡 오의, 연옥', shape: 'line', len: 7, w: 2.8, k: 4.8, cd: 9, dash: 4, endR: 2.4, draw: 'purgatory', fx: [], shout: '연옥!', wrap: { fx: 'g_china', k: 0.75 },
    buff: { kind: 'power', k: 0.3, dur: 6, say: '마음을 불태워라!' } }, // (베고 나서 6초 동안 힘 +30%)
  sting: { name: '충의 호흡, 접무 장난', shape: 'target', r: 2.8, k: 1.4, cd: 3, draw: 'sting', fx: [], wrap: { fx: 'k_cl_brilliant', k: 0.3, tint: 'hue-rotate(40deg) saturate(1.4)' },
    dot: { k: 0.5, n: 6, every: 0.5, fx: 'g_poison_purple', scale: 0.5 } }, // (찌른 자리의 독: 3초 동안 여섯 번)
  spin: { name: '회전 베기', shape: 'ring', r: 2.8, k: 2.0, hits: 2, cd: 5, draw: 'spin', fx: [],
    buff: { kind: 'speed', k: 0.35, dur: 4 } }, // (입체기동: 4초 동안 발이 빨라짐)
  amaterasu: { name: '만화경 사륜안, 아마테라스', shape: 'target', r: 1.2, k: 1.2, cd: 8, draw: 'amaterasu', fx: [], shout: '아마테라스.',
    dot: { k: 0.8, n: 10, every: 0.5, fx: 'k_v_l_firedragon_u', fxEvery: 1, fy: -30, scale: 0.36, tint: 'sepia(1) hue-rotate(-45deg) saturate(4) brightness(0.32) contrast(2.2)', under: 'k_ab_embers', underScale: 0.8, underTint: 'hue-rotate(-25deg) saturate(1.6) brightness(0.55)' } }, // (눈이 번쩍이고, 맞은 적에 검은 불꽃이 5초 동안 붙어 태움. 2026-12-14 사용자 "검은불꽃이 아닌 느낌": 먹물 덩어리 같던 k_u_m_bluefire 대신 불꽃 혀가 또렷한 연 불기둥 k_v_l_firedragon_u를 칠흑으로)
  // (2026-12-11 사용자 "요리이치 코쿠시보도 진행하고 스킬도 신경 잘써": 둘 다 칼에 호흡이 감긴 뒤 넓게 치는 범위기)
  // 해의 호흡 십삼의 형 (원작 한국어판 이름, 2026-12-13 '일의 호흡'에서 고침): 열두 형을 끊임없이 이어 — 몸 둘레를 열두 불꽃 초승달이 차례로 돌며 베고, 마지막에 해처럼 불기둥이 솟음. 베고 나서 혁도(힘 +25%)
  // (2026-12-13 사용자 "렌고쿠보다 상위호환": 연옥(한 줄 7칸, 4.8배, 힘 +30% 6초)보다 넓은 둘레 3.8칸을 1.7배씩 네 번, 힘 +35% 8초, 맞은 적은 3초 동안 해의 불씨에 탐)
  sun: { name: '해의 호흡, 십삼의 형', shape: 'ring', r: 3.8, k: 1.7, hits: 4, cd: 9, draw: 'sun', fx: [], shout: '해의 호흡, 십삼의 형.',
    wrap: { fx: 'k_v_l_annihil_u', k: 0.32 }, buff: { kind: 'power', k: 0.35, dur: 8, say: '칼이 붉게 달아올랐다.' },
    dot: { k: 0.5, n: 6, every: 0.5, fx: 'cs_fireup', scale: 0.8, tint: 'hue-rotate(-15deg) saturate(1.4)' } },
  // 월의 호흡 십육의 형, 월홍 편할월: 앞 넓은 부채꼴에 큰 반달 셋, 그 사이를 크기도 방향도 제각각인 작은 초승달이 어지럽게 흩어져 벰
  moon: { name: '월의 호흡 십육의 형, 월홍 편할월', shape: 'cone', r: 3.8, k: 2.0, hits: 3, cd: 7, draw: 'moon', fx: [], shout: '월의 호흡.',
    wrap: { fx: 'cs_getsuga', k: 0.3, tint: 'hue-rotate(60deg) saturate(1.4)' } }, // (칼에 감기는 보랏빛 초승달: 다른 기술 그림 k_l_halfmoon 대신)
  // 치도리: 손에 지지직 모인 푸른 번개를 쥐고 앞으로 꿰뚫듯 달려들어, 끝자리에서 번개가 터짐
  chidori: { name: '치도리', shape: 'line', len: 6, w: 1.6, k: 4.0, cd: 6, dash: 5, endR: 1.8, draw: 'chidori', fx: [], shout: '치도리!' },
  // 창룡파 (투귀신): 칼을 내리치면 보랏빛 번개 구체가 앞 부채꼴로 휘몰아치고, 번개 기둥 속 용이 솟음
  soryuha: { name: '창룡파', shape: 'cone', r: 4.2, k: 2.4, hits: 2, cd: 8, draw: 'soryuha', fx: [], shout: '창룡파.' },
  // 풍혈: 오른손의 염주를 풀면 손바닥의 검은 구멍이 둘레를 빨아들임 (졸개는 끌려오고, 2초 동안 연달아 침)
  kazaana: { name: '풍혈', shape: 'ring', r: 4.0, k: 1.2, cd: 10, draw: 'kazaana', fx: [], shout: '풍혈!', pull: true, zone: { dur: 2, every: 0.5 } },
  // 이십사수매화검법 (화산귀환 청명): 앞 부채꼴 가득 매화가 피어나듯 베어, 맞은 자리마다 붉은 매화 송이
  maehwa: { name: '이십사수매화검법', shape: 'cone', r: 3.6, k: 1.8, hits: 3, cd: 7, draw: 'maehwa', fx: [], shout: '매화가 핀다.' },
  // 그림자 추출 (나 혼자만 레벨업 성진우): 발밑 그림자가 둘레로 번지고 적 발밑에서 그림자가 솟음, 뒤로 8초 동안 힘 +30%
  arise: { name: '그림자 추출', shape: 'ring', r: 3.2, k: 2.0, hits: 2, cd: 9, draw: 'arise', fx: [], shout: '일어나라.',
    buff: { kind: 'power', k: 0.3, dur: 8, say: '그림자들이 뒤를 따른다.' } },
  // 신념의 칼날 (전지적 독자 시점 김독자의 부러지지 않는 신념): 불, 어둠, 신성 세 칼날이 차례로 앞으로 뻗음
  faith: { name: '신념의 칼날', shape: 'line', len: 6, w: 2.2, k: 1.5, hits: 3, cd: 7, draw: 'faith', fx: [], shout: '이 이야기의 결말은 내가 안다.' },
  fuuma: { name: '풍마수리검 회전 베기', shape: 'ring', r: 3.0, k: 2.8, cd: 5, draw: 'fuuma', fx: [] },
  tuna: { name: '참치 내려치기', shape: 'target', r: 2.0, k: 2.2, cd: 4, draw: 'tuna', fx: [], shout: '참치!' }, // (보이는 얼음 크기만큼 맞음: 1.4 → 2.0칸)
};

// 숨은 조건 (game.js eggCount의 key, need)와 귀띔(옛 바람 말투, 참인 것만)
const collab = (key, name, pic, sig, opt, get, hint, o = {}) => ({
  id: 'cr_eg_' + key, eggKey: key, group: '풍문의 무기', kind: 'weapon', legend: true, collab: true, special: true, noCoordi: true,
  pic: 'name', ownIcon: true, name, picName: name, artBase: pic, worn: byClass(c => `s_eg_${key}_${c}`), look: LOOK, pow: o.pow || T.collab, opt, sig,
  get, hint, mats: {}, gold: 0, starStep: T.starStep, aura: null, eggAura: key, ...o,
});
export const EGG_COLLAB = [
  // 귀멸의 칼날
  collab('tanjiro', '탄지로의 흑도 일륜도', '앵화월도9성', 'water', 'power', { key: 'oni', need: 3000 },
    '"도깨비 땅에서 혈귀를 삼천 베면, 검게 물든 칼 한 자루가 손에 닿는다 하오. 물결처럼 베는 칼이라지."'),
  collab('inosuke', '이노스케의 이 빠진 일륜도', '앵화월도9성', 'beast', 'haste', { key: 'boar', need: 1500 },
    '"멧돼지를 천오백 마리 쓰러뜨린 자에게 멧돼지 탈을 쓴 사내가 이 빠진 칼을 던져 준다지. 저돌맹진!"'),
  collab('zenitsu', '젠이츠의 벼락 일륜도', '앵화월도9성', 'thunder', 'speed', { key: 'flee', need: 30 },
    '"싸움에서 서른 번 도망친 겁쟁이가 있었는데, 잠든 채로는 번개처럼 벤다더군."'),
  // 이누야샤
  collab('tessaiga', '철쇄아', '천인절단도', 'windscar', 'boss', { key: 'wolf', need: 2000 },
    '"늑대와 개의 무리를 이천 베면, 낡은 칼이 송곳니처럼 커진다 하오. 바람의 상처를 베는 칼이라지."'),
  // 블리치
  collab('zangetsu', '참월', '참마도', 'getsuga', 'power', { key: 'reaper', need: 10 },
    '"저승의 명부를 열 번 정복한 사신은 날밑 없는 큰칼을 받는다네. 달을 베는 칼이라지."'),
  // 주술회전
  collab('kokusen', '유운', '반룡곤', 'blackflash', 'power', { key: 'curse', need: 300 },
    '"저주받은 것들의 우두머리를 삼백 번 쓰러뜨리면, 주력 없이 힘으로만 휘두르는 붉은 세 마디 곤이 손에 들어온다지. 맞는 순간 아주 짧게 겹치면 검은 번개가 튄다네."'),
  // 나루토
  collab('fuuma', '풍마수리검', "GM진'청월표창", 'fuuma', 'speed', { key: 'dash', need: 500 },
    '"닌자처럼 오백 번 달려 나간 자의 등에 커다란 표창이 걸린다 하오."'),
  // 장송의 프리렌 (마법 지팡이)
  collab('frieren', '프리렌의 지팡이', "GM천마천사장", 'zoltraak', 'boss', { key: 'treasure', need: 100 },
    '"보물을 지고 달아나는 놈을 백 번 잡은 자는, 보물상자만 보면 머리부터 들이민다는 마법사의 지팡이를 줍는다 하오. 곧게 꿰뚫는 흰 빛을 쏜다지."'),
  // 이 멋진 세계에 축복을! (마법 지팡이)
  collab('megumin', '메구밍의 지팡이', "GM천마천사장", 'explosion', 'power', { key: 'ult', need: 100 },
    '"필살기를 백 번 터뜨린 자는, 하루 한 번 크게 터뜨리고 쓰러진다는 마법사의 지팡이를 얻는다지. 폭렬!"'),
  // (2026-12-13 사용자 "콜라보 무기 중에 토너먼트를 통해 얻는 것도": 강자와 겨루기를 즐기는 아카자, 콜로세움 우승으로도 — get2)
  collab('hakai', '아카자의 파괴살 권갑', '앵화월도9성', 'compass', 'haste', { key: 'fist', need: 3000 },
    '"맨주먹의 격투가로 삼천을 쓰러뜨리거나, 콜로세움에서 서른둘을 꺾고 챔피언이 되면, 푸른 불꽃이 이는 권갑이 주먹에 감긴다지. 강한 자를 찾아다니는 혈귀가 탐내던 물건이라더군."',
    { get2: { key: 'colo', need: 1 } }),
  // 원피스
  collab('zoro', '와도 이치몬지', '앵화월도9성', 'onigiri', 'power', { key: 'sword', need: 5000 },
    '"칼잡이 전사로 오천을 베면, 흰 칼집의 곧은 칼이 손에 닿는다지. 세 자루를 한꺼번에 휘두른다나. 길은 자주 잃는다더군."'),
  // 귀멸의 칼날 (염주)
  collab('rengoku', '렌고쿠의 불꽃 일륜도', '앵화월도9성', 'purgatory', 'boss', { key: 'boss', need: 500 },
    '"우두머리를 오백 번 쓰러뜨린 자는, 불꽃 날밑의 붉은 칼을 받는다 하오. 마음을 불태우라!"',
    { swingTint: 'sepia(1) saturate(5) hue-rotate(-18deg) brightness(1.15)' }), // (휘두름 빛: 주황 불꽃)
  collab('shinobu', '시노부의 찌르는 일륜도', '앵화월도9성', 'sting', 'haste', { key: 'boss', need: 200 },
    '"우두머리를 이백 번 쓰러뜨리면, 나비 날밑을 단 바늘 같은 칼을 얻는다지. 목은 못 베어도 독으로 찌른다나."'),
  // 진격의 거인
  collab('levi', '입체기동 칼날', '앵화월도9성', 'spin', 'speed', { key: 'giant', need: 300 },
    '"덩치 큰 우두머리 졸개를 삼백 번 쓰러뜨린 자에게, 꺾어 쓰는 네모난 칼날이 쥐어진다 하오. 빙글 돌며 벤다지."'),
  // 나루토 (이타치)
  collab('itachi', '이타치의 암부 닌자도', '앵화월도9성', 'amaterasu', 'haste', { key: 'shadow', need: 3000 },
    '"그림자 속 도적으로 삼천을 쓰러뜨리면, 붉은 눈의 사내가 가면 쓰던 시절 등에 메던 곧은 칼이 손에 닿는다지. 그 눈이 번쩍이면 꺼지지 않는 검은 불이 붙는다더군."', { swingTint: 'grayscale(1) sepia(1) saturate(7) hue-rotate(-38deg) brightness(0.62) contrast(1.5)' }),
  // 주술회전
  collab('nanami', '나나미의 둔도', '앵화월도9성', 'ratio', 'guard', { key: 'clear', need: 73 },
    '"사냥터를 일흔세 번 끝까지 마치고 칼같이 돌아간 자는, 땡땡이 천을 감은 무딘 칼을 받는다지. 적을 칠 대 삼으로 갈라 그 자리를 친다더군. 오래 싸울수록 세진다나."'),
  // 귀멸의 칼날 (시작의 호흡 쌍둥이, 2026-12-11 사용자 "요리이치랑 코쿠시보 장비랑 이펙트도")
  collab('yoriichi', '요리이치의 흑도 일륜도', '앵화월도9성', 'sun', 'boss', { key: 'oni', need: 10000 },
    '"혈귀를 만 베면, 귀에 해 그림 패를 단 무사가 검게 물든 칼을 건넨다 하오. 쥐는 힘에 칼이 붉게 달고, 열세 번째 형은 해처럼 돈다지."',
    // (렌고쿠보다 윗길이 한눈에: 칼이 혁도처럼 진홍으로 달아 흰 금빛 속빛이 돌고 불티 셋(서라벌 2단과 같은 옷 길, 색만 진홍), 휘두름 빛은 진홍)
    { swingTint: 'sepia(1) saturate(7) hue-rotate(-45deg) brightness(0.95) contrast(1.25)',
      dress: { tint: 0, glow: 0.8, glowColor: '#e0141e', core: '#ffe2a0', flames: 3, fsc: 0.5 } }),
  collab('kokushibo', '코쿠시보의 허곡신거', '앵화월도9성', 'moon', 'power', { key: 'death', need: 60 },
    '"죽음이 두려워 예순 번 쓰러지고도 다시 일어난 자에게, 눈이 박힌 보랏빛 칼이 들러붙는다 하오. 휘두르면 작은 초승달이 어지럽게 흩날린다더군."'),
  // 나루토 (사스케, 2026-12-13)
  collab('sasuke', '쿠사나기의 검', '앵화월도9성', 'chidori', 'speed', { key: 'dash', need: 2000 },
    '"이천 번 달려 나간 자의 손에는, 날밑 없는 곧은 칼이 거꾸로 쥐어진다지. 칼에 번개를 두르면 새 천 마리가 우는 소리가 난다더군."'),
  // 이누야샤 (셋쇼마루, 미로쿠) · 웹툰 청명·김독자: 미구현으로 빼 둠 (2026-12-13 사용자 "나혼렙이랑 사스케 무기말고는 빼자")
  // collab('sesshomaru', '투귀신', '앵화월도9성', 'soryuha', 'boss', { key: 'wolf', need: 5000 },
  // '"늑대와 개의 무리를 오천 벤 자에게, 귀신의 이빨로 벼린 칼이 제 발로 찾아온다 하오. 칼에서 넘친 사기가 푸른 용처럼 휘몰아치고 번개가 떨어진다지."'),
  // collab('miroku', '미로쿠의 석장', '앵화월도9성', 'kazaana', 'magnet', { key: 'alms', need: 108 },
  // '"거리의 거지에게 백여덟 번 베푼 자는, 고리 달린 법사의 지팡이를 얻는다지. 손바닥 구멍이 열리면 둘레를 모조리 빨아들인다나."'),
  // 웹툰 (2026-12-13 사용자 "화산귀환같은 레퍼런스로 썻던 웹툰들 콜라보도")
  // collab('cheongmyeong', '청명의 매화검', '앵화월도9성', 'maehwa', 'power', { key: 'death', need: 100 },
  // '"백 번 쓰러지고도 돌아온 자의 손에, 매화 향이 밴 곧은 칼이 쥐어진다 하오. 백 년 만에 돌아온 검존이 쓰던 칼이라지. 휘두르면 매화가 핀다더군."'),
  collab('jinwoo', '카사카의 독니', '앵화월도9성', 'arise', 'haste', { key: 'clear', need: 300 },
    '"사냥터를 삼백 번 홀로 끝까지 마친 사냥꾼에게, 독사의 송곳니로 벼린 단검이 온다지. 쓰러진 것들의 그림자가 그 사냥꾼을 따라 일어선다나."'),
  // collab('dokja', '부러지지 않는 신념', '앵화월도9성', 'faith', 'guard', { key: 'ult', need: 1000 },
  // '"필살기를 천 번 쓴 자는 이야기의 결말을 안다 하오. 그런 자에게만 결코 부러지지 않는 칼이 맡겨진다지. 불과 어둠과 신성, 세 갈래 칼날을 뽑아낸다나."'),
  // 이스터에그 (농담)
  collab('tuna', '냉동참치', '냉동다랑어', 'tuna', 'magnet', { key: 'meal', need: 77 },
    '"주막에서 일흔일곱 상을 비운 단골에게 주모가 꽁꽁 언 생선을 건넨다더군. 그걸로 때리면 아프다오."', { pow: T.tuna }),
];

// 단품 화려: 레이드마다 하나 (조합은 그 레이드를 이긴 뒤, 그 레이드 보스가 드물게)
// (2차 점검 2026-12-12: 레이드 레벨과 상관없이 모두 17.2라 아그니(Lv 17)·용궁(Lv 22)에서 3%로 뜨면 그 무렵 장비의 세 등급 위였고,
//  바수키(Lv 42)의 것은 불멸 용무기보다 아래라 쫓을 까닭이 없었다 → 그 레이드 레벨을 따라 14.8 ~ 18.6)
const RAID_LV = { raid_agni: 17, raid_yonggung: 22, raid_heaven: 28, raid_igye: 29, raid_asura: 31, raid_amheuk: 32, raid_abyss: 34, raid_otake: 37, raid_choou: 39, raid_vasuki: 42 };
const flashyPow = raid => Math.min(18.6, +(14.8 + ((RAID_LV[raid] || 28) - 17) * 0.152).toFixed(2));
const flashy = (key, pic, raid, opt, mats, gold) => ({
  id: 'cr_eg_' + key, group: '토벌의 보물', kind: 'weapon', legend: true, flashy: true, noCoordi: true,
  pic: 'name', ownIcon: true, name: pic.replace(/^GM/, ''), picName: pic, worn: byClass(c => `s_eg_${key}_${c}`), look: LOOK, pow: flashyPow(raid), opt,
  needs: raid, dropFrom: [raid], mats, gold, starStep: T.starStep,
});
const M = (a, b) => ({ essence: 14, kalpa: 24, scroll: 2, ...a, ...b });
export const EGG_FLASHY = [
  flashy('yeorae', '여래법장', 'raid_heaven', 'life', M({ hyeoljeong: 6 }), 60000),
  flashy('noesin', '뇌신법장', 'raid_agni', 'haste', M({ hyeoljeong: 6 }), 60000),
  flashy('wiryeong', '백만위령선', 'raid_yonggung', 'boss', M({ hyeoljeong: 8 }), 64000),
  flashy('gwangryong', '광룡마장', 'raid_igye', 'power', M({ hyeoljeong: 8 }), 64000),
  flashy('geumseong', '진환영금성뇌포', 'raid_asura', 'magnet', M({ amgyeol: 6 }), 68000),
  flashy('hwangryong', '황룡의검', 'raid_choou', 'power', M({ amgyeol: 8 }), 72000),
  flashy('cheonsang', '천상화', 'raid_otake', 'haste', M({ amgyeol: 8 }), 72000),
  flashy('sahon', 'GM사혼명도', 'raid_amheuk', 'haste', M({ amgyeol: 6 }), 68000),
  flashy('yongju', '용주제팔도', 'raid_abyss', 'boss', M({ amgyeol: 6 }), 68000),
  flashy('heugok', 'GM흑옥방천극', 'raid_vasuki', 'boss', M({ amgyeol: 10, silver3: 1 }), 80000),
];
export const EGG = [...EGG_COLLAB, ...EGG_FLASHY];

/** The pictures, for tools/seorabeol_weapon_assets.py --set=eg: one step per weapon, every class. */
export const EGG_WEAPON_ART = {
  classes: ALL, ids: EGG.map(c => c.id), item: (c, i) => EGG[i - 1].artBase || EGG[i - 1].picName, icon: (c, i) => EGG[i - 1].picName, name: (c, i) => EGG[i - 1].name,
  layer: (c, i) => `s_eg_${EGG[i - 1].id.slice(6)}_${c}`,
};

// 콜라보 숨은 코디 (2026-12-10 사용자 "아카츠키 옷이나 아카자 옷 같은 콜라보 옷도 있으면 좋을듯 고죠 사토루 안대나 머리 등도"):
// 그림은 tools/collab_looks.py (연 코디를 원작 색 배치대로 다시 칠함, id 9970xxx). 숨은 무기처럼 조건(game.js eggCount)으로만,
// 한 번 채우면 모든 직업이 입는다(코디는 계정 공용). 상점·뽑기·드랍 밖. ids: 한 조건에 함께 주는 코디들.
export const EGG_LOOKS = [
  { key: 'akatsuki', name: '아카츠키 망토', ids: ['9970001'], get: { key: 'tails', need: 9 },
    hint: '"여우굴의 꼬리 아홉 달린 여우를 아홉 번 사냥한 자에게, 붉은 구름이 수놓인 검은 겉옷이 온다 하오. 꼬리 달린 짐승을 쫓는 새벽의 무리라지."' },
  { key: 'akaza', name: '아카자의 옷과 머리', ids: ['9970002', '9970003'], get: { key: 'fist', need: 3000 },
    hint: '"맨주먹의 격투가로 삼천을 쓰러뜨리면, 강한 자만 찾아다니는 분홍 머리 무인의 옷을 얻는다지. 약한 자는 싫다더군."' },
  { key: 'gojo', name: '고죠의 흰 머리와 안대', ids: ['9970004', '9970005'], get: { key: 'curse', need: 1000 },
    hint: '"저주받은 것들의 우두머리를 천 번 쓰러뜨린 자는, 눈을 가리고도 다 본다는 가장 강한 자의 흰 머리와 검은 안대를 얻는다 하오."' },
  // 둘째 묶음 (사용자 "더 추가할만한 옷이나 얼굴 망토 머리 더 생각해봐"): 같은 원작의 숨은 무기와 같은 조건이면 함께 온다
  { key: 'tanjiro_h', name: '탄지로의 하오리', ids: ['9970006'], get: { key: 'oni', need: 3000 },
    hint: '"검게 물든 칼을 받는 날, 녹색과 검정 바둑무늬 겉옷도 어깨에 걸쳐진다 하오."' },
  { key: 'zenitsu_h', name: '젠이츠의 하오리', ids: ['9970007'], get: { key: 'flee', need: 30 },
    hint: '"서른 번 도망친 겁쟁이에게는 흰 세모 비늘이 박힌 노란 겉옷이 어울린다지."' },
  { key: 'inuyasha', name: '불쥐의 옷과 흰 머리, 개 귀', ids: ['9970008', '9970009', '9970024'], get: { key: 'wolf', need: 2000 },
    hint: '"늑대와 개의 무리를 이천 벤 자는, 불에도 타지 않는 붉은 옷과 쫑긋한 흰 귀를 얻는다 하오."' },
  { key: 'naruto', name: '나뭇잎 이마 보호대', ids: ['9970010'], get: { key: 'dash', need: 500 },
    hint: '"오백 번 달려 나간 닌자의 이마에는 은빛 쇠판을 단 쪽빛 띠가 매인다 하오."' },
  { key: 'kakashi', name: '카카시의 복면과 은발', ids: ['9970011', '9970012'], get: { key: 'dash', need: 1500 },
    hint: '"천오백 번 달려 나간 자는, 얼굴을 반쯤 가린 은발의 스승처럼 된다지. 남의 기술을 베낀다나."' },
  { key: 'luffy', name: '밀짚모자', ids: ['9970013'], get: { key: 'meal', need: 100 },
    hint: '"주막에서 백 상을 비우고도 고기를 더 찾는 자에게, 붉은 띠를 두른 밀짚모자가 씌워진다 하오."' },
  // 셋째 묶음 (사용자 "나머지 목록도 좋은거 같아")
  { key: 'rengoku_l', name: '염주의 불꽃 하오리와 머리', ids: ['9970014', '9970023'], get: { key: 'boss', need: 500 },
    hint: '"우두머리를 오백 번 쓰러뜨린 자의 어깨에는, 자락에 불꽃이 이는 흰 겉옷이 걸린다 하오."' },
  { key: 'bleach_l', name: '대장의 하오리', ids: ['9970015'], get: { key: 'reaper', need: 10 },
    hint: '"저승의 명부를 열 번 정복한 사신은, 자락에 검은 띠를 두른 흰 겉옷을 입는다네."' },
  { key: 'hollow_l', name: '호로화 가면', ids: ['9970029'], get: { key: 'reaper', need: 30 },
    hint: '"저승의 명부를 서른 번 정복한 사신의 얼굴에는, 한쪽에 붉은 줄이 그어진 흰 가면이 돋는다네."' },
  { key: 'frieren_l', name: '마법사의 흰 망토', ids: ['9970016'], get: { key: 'treasure', need: 100 },
    hint: '"보물을 쫓는 마법사는 금빛 가두리의 흰 망토를 두른다지."' },
  { key: 'corps', name: '귀살대 제복', ids: ['9970017'], get: { key: 'oni', need: 1000 },
    hint: '"혈귀를 천 베면 흰 띠를 맨 검은 제복이 주어진다 하오."' },
  { key: 'inosuke_l', name: '멧돼지 탈', ids: ['9970018'], get: { key: 'boar', need: 1500 },
    hint: '"멧돼지를 천오백 마리 쓰러뜨리면 그 머리를 뒤집어쓰게 된다지. 저돌맹진!"' },
  { key: 'naruto_h', name: '나루토의 머리', ids: ['9970020'], get: { key: 'dash', need: 500 },
    hint: '"오백 번 달려 나간 닌자의 머리는 노랗게 뻗친다 하오."' },
  { key: 'sasuke_h', name: '사스케의 머리', ids: ['9970019'], get: { key: 'dash', need: 1000 },
    hint: '"천 번 달려 나간 자의 머리는 검고 뒤로 삐죽 선다지."' },
  { key: 'itachi_h', name: '이타치의 묶은 머리', ids: ['9970021'], get: { key: 'tails', need: 9 },
    hint: '"새벽의 무리에는 검은 머리를 묶은 형도 있었다 하오."' },
  { key: 'zenitsu_hair', name: '젠이츠의 머리', ids: ['9970022'], get: { key: 'flee', need: 30 },
    hint: '"벼락 맞고 노랗게 바랜 머리, 끝은 주황이라지."' },
  // 넷째 묶음 (2026-12-11 요리이치·코쿠시보: 숨은 무기와 같은 조건)
  { key: 'yoriichi_l', name: '요리이치의 하오리와 머리', ids: ['9970025', '9970026'], get: { key: 'oni', need: 10000 },
    hint: '"혈귀를 만 벤 자의 어깨에는 검붉은 겉옷이 걸리고, 긴 머리는 붉은 기를 띤다 하오."' },
  { key: 'kokushibo_l', name: '코쿠시보의 기모노와 머리', ids: ['9970027', '9970028'], get: { key: 'death', need: 60 },
    hint: '"예순 번 쓰러지고도 일어난 자는 보랏빛 옷을 입고 검은 머리를 높게 묶는다 하오."' },
];
export const EGG_LOOK_IDS = new Set(EGG_LOOKS.flatMap(l => l.ids));
