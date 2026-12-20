// 격 (格): an equipment's proc, as 바람의나라 has it — a magic the piece looses by itself, by
// chance, when its wearer strikes (a weapon) or is struck (an armour); and the 상태이상 that some
// of them, and the bosses, inflict.
//
// The chances, cooldowns and effects are 바람의나라 연's own (its Strings Buff_5005-5096 and
// 8000-8099: "타격 시 X% 확률, 재사용 대기 Ys"), taken at their middle 단계 where 연 has three;
// the pictures are the 격 prefabs of 연 (fx "g_<name>", tools/prepare_assets.py ygyeok). Where
// the PC original names a 격 (저주격, 용마제X격, 청린수폭) its rule is followed.
//
// A 격's damage is in "격 power": a multiple of the wearer's own blow at their level (see
// gyeokBase() in game.js), so it stays worth having at every stage, like the original's 직타
// that ignores armour.

// The 끝없는 지옥's black and blood, as a filter over a 격's picture (악마 심판 격, the 심연판 격).
export const ABYSS_TINT = 'grayscale(1) sepia(1) saturate(8) hue-rotate(-42deg) brightness(0.48) contrast(1.7)';
// 심연·악마 심판의 격 그림: 흑적색이되 용의 모양이 보이게(0.48은 검은 그림자로만 보였다 — 사용자 2026-11-24)
// 수호신물(최종 방패) 격의 색: 방패의 금빛·은빛·녹옥.
const FS_GOLD = 'grayscale(1) sepia(1) saturate(3.2) brightness(1.45)';
const FS_SILVER = 'grayscale(1) brightness(1.25)';
const FS_JADE = 'hue-rotate(-95deg) saturate(1.7)';
export const ABYSS_GY_TINT = 'grayscale(1) sepia(1) saturate(9) hue-rotate(-42deg) brightness(0.78) contrast(1.5)';
// 악마 심판 격: 연 원본 크기로 다시 뽑은 청룡(밝은 흰빛이 많다)이 ABYSS_GY_TINT로는 금빛이 되어 — 흑적색으로 더 어둡게 (2026-11-28)
// 검흰빛 (심낫류 군주·구겸의 청룡): 색을 빼고 대비를 세워 검은 몸·흰 빛만 — 구겸은 더 짙게.
export const JUDGE_BW = 'grayscale(1) contrast(1.8) brightness(0.95)';
export const JUDGE_BW_DEEP = 'grayscale(1) contrast(2.6) brightness(0.8)';
// 격 검수 (2026-12-18): 같은 그림을 다른 결의 격이 나눠 쓰던 것을 결의 색으로 가름.
const GY_STUN = 'grayscale(1) sepia(1) saturate(4) hue-rotate(-8deg) brightness(1.3)'; // 기절: 금빛 충격파 (연 g_mountain, 천부연은 푸른 그대로)
const GY_PARA = 'grayscale(0.4) sepia(1) saturate(5) hue-rotate(8deg) brightness(1.25)'; // 마비: 노란 전기 (연 g_astra, 뇌령은 푸른 흰빛 그대로)
const GY_HONMA = 'hue-rotate(52deg) saturate(1.5) brightness(0.85)'; // 혼마: 귀문진산의 푸른 넋불을 검보랏빛 저주로
const GY_WOOD = 'hue-rotate(-75deg) saturate(1.4)'; // 기령: 푸른 잎 반짝임을 속박 장판과 같은 풀빛으로
const GY_METAL = 'grayscale(1) brightness(1.35) contrast(1.15)'; // 백호(서방 금): 금빛 발톱을 흰 쇳빛으로
export const AKMA_GY_TINT = 'grayscale(1) sepia(1) saturate(9) hue-rotate(-46deg) brightness(0.56) contrast(1.7)';

// 격 크기 공통 (사용자 2026-11-28): a 격's own picture is drawn by the tier of the piece that carries it, from this one
// table — its longest side, all its frames together, that many tiles (game.js gyeokSize·gyFit; each 격's fxK no longer
// sizes it). normal: a 격 on the one struck (one) or round it (area: × its 2a+1 tiles); legend: 전설(금린·무신·백제·
// 브리트라한·고대마령, or a weapon of rank 14.5+); final: 최종 등급 — 심연·태초·심판의낫·사신수(무기·갑옷·망토)·용무기
// 제구·제십 (사용자 승인 2026-11-24: 심판의낫 격 원래의 4배, 심연 격 3배, 주작비상 최종 크기, 상한 8.5칸 — 화면 높이 약 8.6칸).
// sizeK on a 격: its own step within its tier (the 심판의낫 line grows 청룡참 → 진청룡마령참 → 악마 심판).
export const GYEOK_SIZE = { normal: { one: 1.4, area: 1.1 }, legend: 4, final: 8 };
export const GYEOK_SIZE_MAX = 8.5;

export const STATUS = {
  // id: name, icon (hud/st_<icon>.png), colour of its numbers, what it does (game.js)
  poison: { name: '중독', icon: 'debuff_poison1', color: '#6ad04a', text: '초당 피해' },
  venom: { name: '맹독', icon: 'debuff_poison2', color: '#b05ae0', text: '강한 초당 피해' },
  bleed: { name: '출혈', icon: null, color: '#e02a2a', text: '초당 피해, 겹쳐 쌓임' },
  burn: { name: '화상', icon: null, color: '#ff8a2a', text: '초당 피해' },
  stun: { name: '기절', icon: 'icon_stun', text: '행동 불가' },
  para: { name: '마비', icon: 'icon_paralysis', text: '행동 불가' },
  freeze: { name: '빙결', icon: 'icon_freezen', text: '얼어붙어 행동 불가' },
  curse: { name: '저주', icon: 'debuff_gumiho_01', text: '받는 피해 증가' },
  despair: { name: '절망', icon: 'debuff_dead_1', text: '주는 피해 감소' },
  silence: { name: '침묵', icon: 'icon_silence', text: '기술 봉인' },
  slow: { name: '둔화', icon: null, text: '이동 느려짐' },
  mark: { name: '주작의 불꽃', icon: null, text: '나에게 받는 피해 증가' },
};

// on: 'hit' (the wearer strikes) or 'hurt' (the wearer is struck).
// dmg: 격 power; area: tiles around the struck (0 = the one); targets: up to n nearby.
// st: [status, seconds, strength]; self: a buff on the wearer [kind, seconds, amount].
export const GYEOK = {
  // 분노 격 (연 Buff 5027-5054): a pure blow, 15%, 20 s.
  yeomryeong: { name: '염령의 분노', on: 'hit', chance: 0.15, cd: 20, dmg: 3, fx: 'g_flame', mech: { first: 0.6, zone: { r: 1, sec: 2.5, k: 0.09, st: ['burn', 2, 1], color: 'fire' } } },
  noeryeong: { name: '뇌령의 분노', on: 'hit', chance: 0.15, cd: 20, dmg: 3, fx: 'g_astra', mech: { chain: { n: 2, fall: 0.6 } } },
  jiryeong: { name: '지령의 분노', on: 'hit', chance: 0.15, cd: 20, dmg: 3, fx: 'g_sola', st: ['poison', 5, 1], mech: { first: 0.6, zone: { r: 1, sec: 3, k: 0.07, slow: true, st: ['poison', 2, 1], color: 'poison' } } },
  turyeong: { name: '투령의 분노', on: 'hit', chance: 0.15, cd: 20, dmg: 3, fx: 'g_wind', mech: { line: { len: 5, k: 0.5, push: true } } },
  giryeong: { name: '기령의 분노', on: 'hit', chance: 0.15, cd: 20, dmg: 3, fx: 'g_forest', tint: GY_WOOD, mech: { first: 0.7, zone: { r: 1, sec: 3, k: 0.05, slow: true, color: 'wood' } } },
  bingryeong: { name: '빙령의 분노', on: 'hit', chance: 0.15, cd: 20, dmg: 3, fx: 'g_island_lancer', st: ['freeze', 1.5], mech: { first: 0.6, zone: { r: 1, sec: 3, k: 0.07, slow: true, color: 'ice' } } },
  cheonbuyeon: { name: '천부연 격', on: 'hit', chance: 0.15, cd: 5, dmg: 1.5, fx: 'g_mountain', mech: { first: 0.65, det: { delay: 0.5, r: 1, k: 0.35 } } },
  gwimunsan: { name: '귀문진산격', on: 'hit', chance: 0.15, cd: 20, dmg: 3.5, fx: 'g_jinsan', mech: { first: 0.6, pull: { r: 3, max: 8 }, det: { delay: 0.8, r: 1, k: 0.4, st: ['stun', 0.5] } } },
  gwimunhon: { name: '귀문진혼격', on: 'hit', chance: 0.15, cd: 20, dmg: 3.5, fx: 'g_jinhon', mech: { chain: { n: 3, fall: 0.55, st: ['despair', 3], color: 'soul' } } },
  jiok: { name: "극'지옥격", on: 'hit', chance: 0.15, cd: 15, dmg: 3, targets: 4, fx: 'g_hell_weapon', mech: { exec: { hp: 0.2, boss: 0.3, bossK: 0.25 } } },
  nakroe: { name: '낙뢰격', on: 'hit', chance: 0.1, cd: 25, dmg: 4, fx: 'g_harrzud', self: ['pierce', 3, 0.25], mech: { chain: { n: 4, fall: 0.75, st: ['para', 0.4] } } },
  // 상태이상 격 (연 Buff 5015-5025, 8000-8070).
  hwaryun: { name: '화륜옥쇄 격', on: 'hit', chance: 0.15, cd: 20, dmg: 5, area: 1, fx: 'g_china', st: ['para', 1.5], mech: { first: 0.65, zone: { r: 2, sec: 3, k: 0.06, slow: true, st: ['burn', 2, 1], color: 'fire' } } },
  saseong: { name: '사성격', on: 'hit', chance: 0.1, cd: 25, dmg: 2.5, fx: 'g_grade4', st: ['bleed', 5, 1], mech: { first: 0.55, det: { delay: 1, r: 1, k: 0.45, bleedK: 0.05 } } },
  // (화신축융: 불의 신인데 기절만 걸던 것 — 화상 3초를 더하고 피해 4 → 3.6, 2026-12-18 격 검수)
  hwasin: { name: '화신축융 격', on: 'hit', chance: 0.2, cd: 20, dmg: 3.6, area: 1, fx: 'g_god_of_fire', st: ['stun', 1.5], st2: ['burn', 3, 1], mech: { push: true } },
  ilwol: { name: '일월남매 격', on: 'hit', chance: 0.2, cd: 20, dmg: 3.5, area: 1, fx: 'g_sunmoon', st: ['curse', 5], mech: { first: 0.6, det: { delay: 1.2, r: 2, k: 0.3, cursed: true } } },
  gwimunsang: { name: '귀문진상격', on: 'hit', chance: 0.2, cd: 20, dmg: 3.5, area: 1, fx: 'g_grab_ghost', st: ['despair', 6], mech: { pull: { r: 3, max: 8 } } },
  cheonja: { name: '천자의분노 격', on: 'hit', chance: 0.2, cd: 20, dmg: 3.5, area: 1, fx: 'g_anger_son', self: ['pierce', 5, 0.2], mech: { rally: { k: 0.12, sec: 5 } } },
  // 기원 격: the blow that heals (연 8030 진청룡마령참 격: 체력·마력 50% 회복).
  // (사용자 2026-11-24: 심판의낫 격은 원래의 4배 — 청룡참 0.8→3.2, 진청룡마령참 1→4, 악마 심판 1.3→5.2; 심연 격은 3배 ×1.7→×5.1)
  // (무기 등급 재점검 2026-11-29, 사용자 "검흰빛 청룡마령참": 군주의 진청룡마령참은 청룡을 검고 흰 빛으로 — JUDGE_BW, 다른 격과 같은 tint 길)
  maryeongcham: { name: '진청룡마령참 격', on: 'hit', chance: 0.2, cd: 20, dmg: 4, area: 1, fx: 'g_roaring_dragon', sizeK: 0.97, heal: 0.5, tint: JUDGE_BW, mech: { strikes: { n: 2, gap: 0.35 }, cleanse: true } },
  // 심판의낫's line, one way grown at each step: a blow and a heal (연 Buff 5534-5538, 심판의 낫의 힘:
  // "피해를 입히고 체력과 마력을 회복"). 청룡참 the first (the dragon smaller), 진청룡마령참 the 군주's
  // (above), 악마 심판 격 the last: the dragon's roar in the 끝없는 지옥's black and blood (tint), wider,
  // and 절망 on the struck (they strike softer): the line's balance, a little of blow, heal and guard.
  cheongryongcham: { name: '청룡참', on: 'hit', chance: 0.2, cd: 20, dmg: 3, area: 1, heal: 0.25, fx: 'g_roaring_dragon', sizeK: 0.92, mech: { strikes: { n: 2, gap: 0.35 } } },
  akmasimpan: { name: '악마 심판 격', on: 'hit', chance: 0.22, cd: 18, dmg: 5.5, area: 2, heal: 0.5, st: ['despair', 5], fx: 'g_roaring_dragon', sizeK: 1.06,
    tint: AKMA_GY_TINT, mech: { first: 0.6, zone: { r: 2, sec: 4, k: 0.05, drain: 0.3, color: 'blood' } } },
  // 청련지옥구겸 (심낫류 마지막, 2026-11-29): 검흰빛 청룡마령참이 다 자란 것 — 더 짙은 흑백의 청룡이 5×5를 세 번 베고(악마 심판의 두 번 위),
  // 절망과 영혼빛 땅(빨아들임), 체력·마력 회복과 상태 해제. 보이는 크기(sizeK)는 판정 5×5(area 2)에 맞춤: 악마 심판 1.06 → 1.12.
  cheongryeon: { name: '청련지옥참 격', on: 'hit', chance: 0.22, cd: 16, dmg: 6, area: 2, heal: 0.5, st: ['despair', 5], fx: 'g_roaring_dragon', sizeK: 1.12,
    tint: JUDGE_BW_DEEP, mech: { strikes: { n: 3, gap: 0.3 }, cleanse: true, zone: { r: 2, sec: 4, k: 0.05, drain: 0.3, color: 'soul' } } },
  // 태초's own (태초광명 격): 천자의분노's wide blow in gold-white light, a stun, and the wearer's pierce.
  taechogwang: { name: '태초광명 격', on: 'hit', chance: 0.2, cd: 15, dmg: 4.5, area: 2, st: ['stun', 1], self: ['pierce', 5, 0.2], fx: 'g_taecho_light', fxK: 1.4,
    fx2: 'g_taecho_light', fx2K: 0.6, tint: 'grayscale(1) sepia(0.8) saturate(2.4) brightness(1.2)', mech: { first: 0.8, rays: { n: 3, r: 1, k: 0.3, lone: 0.07, gap: 0.12 }, rally: { k: 0.1, sec: 5 } } },
  // 주작선장's own (연 8080 주작비상 격): fire around and the wearer's party strengthened. Drawn as
  // 연 plays it (g_zuzak_kyeog: the whole prefab, the fire whirling up into a white flash and the
  // phoenix in its blaze; the old g_zuzak_captain was its one texture) on the struck, and 연's 주작
  // 신수 (g_zodiac_phoenix: the red bird spreading its wings) over the wearer it strengthens.
  jujakbisang: { name: '주작비상 격', on: 'hit', chance: 0.2, cd: 20, dmg: 4.5, area: 2, fx: 'y_jujak', fxAlt: 'g_zuzak_kyeog', /* (사용자 2026-11-24: 연의 주작 신수 기술 그림 y_jujak) */ /* (최종 무기 등급의 크기: GYEOK_SIZE.final) */ /* (주작 모형 g_zodiac_phoenix은 뺌 — 백호환령부의 백호처럼, 사용자 2026-11-24) */ st: ['burn', 4, 1.5], self: ['power', 6, 0.3], party: true, mech: { first: 0.65, zone: { r: 2, sec: 3, k: 0.06, st: ['burn', 2, 1], color: 'fire' } } },
  // The PC original's three common 격 (공식 지식인: 저주격 / 데미지격 / 노도성황격) and its
  // status 격 (연 skills 30701 저주, 30801 중독, 30901 마비, 31001 절망, 33101 혼마염, 3000271 흡혈).
  jeoju: { name: '저주격', on: 'hit', chance: 0.15, cd: 12, dmg: 1.5, fx: 'g_curse_zod', st: ['curse', 6] },
  jungdok: { name: '중독격', on: 'hit', chance: 0.2, cd: 8, dmg: 1, fx: 'g_poison_green', st: ['poison', 6, 1] },
  maengdok: { name: '맹독격', on: 'hit', chance: 0.2, cd: 10, dmg: 1.5, fx: 'g_poison_purple', st: ['venom', 6, 1] },
  // (마비격·기절격: 화륜옥쇄의 불 고리·화신축융의 불기둥을 빌려 쓰던 것 → 노란 전기, 금빛 충격파)
  mabi: { name: '마비격', on: 'hit', chance: 0.12, cd: 14, dmg: 1.5, fx: 'g_astra', tint: GY_PARA, st: ['para', 1.5] },
  gijeol: { name: '기절격', on: 'hit', chance: 0.12, cd: 14, dmg: 2, fx: 'g_mountain', tint: GY_STUN, st: ['stun', 1.2] },
  jeolmang: { name: '절망격', on: 'hit', chance: 0.15, cd: 14, dmg: 1.5, fx: 'g_grab_ghost', st: ['despair', 6] },
  honma: { name: '혼마격', on: 'hit', chance: 0.15, cd: 14, dmg: 2, fx: 'g_jinsan', tint: GY_HONMA, st: ['curse', 5], st2: ['slow', 3] },
  hwasang: { name: '화상격', on: 'hit', chance: 0.18, cd: 10, dmg: 1.5, fx: 'g_flame', st: ['burn', 5, 1] },
  binggyeol: { name: '빙결격', on: 'hit', chance: 0.12, cd: 12, dmg: 1.5, fx: 'g_freeze_hit', st: ['freeze', 2] },
  heupyeol: { name: '흡혈격', on: 'hit', chance: 0.25, cd: 4, dmg: 1.5, fx: 'g_nura_bleed', drain: 0.6 },
  // 얼음칼의 냉기 (연 5005): 2%, the struck held in place 4 s.
  naenggi: { name: '얼음칼의 냉기', on: 'hit', chance: 0.02, cd: 0, dmg: 0, fx: 'g_freeze_hit', st: ['freeze', 4] },

  // 사신수 (연 5007-5014, and 진'청룡신검's 청린수폭).
  jujakbul: { name: '주작의 불꽃', on: 'hit', chance: 0.12, cd: 8, dmg: 2, fx: 'g_sinsu_jujak', fx2: 'g_sinsu_jujak_fire', fxK: 1.6, sizeK: 0.4, /* (64px: no larger) */ st: ['mark', 8, 0.3], st2: ['burn', 4, 1] },
  // (청룡의 신속: 제 몸이 빨라지는 격인데 청룡 변신의 폭풍(6칸)이 맞은 적 하나 위에 섰던 것 → 폭풍은 영웅 위에(3.2칸), 맞은 적엔 청룡의 푸른 구슬)
  cheongsinsok: { name: '청룡의 신속', on: 'hit', chance: 0.12, cd: 10, dmg: 1.5, fxSelf: 'g_tf_chungryong', selfDy: 8, sizeOn: 'self', sizeK: 0.4, fx: 'g_sinsu_cheong_orb', fxK: 1.6, self: ['speed', 5, 0.35] },
  // 백호's own: 연's 백호 신수 weapon effect (Sinsu_Weapon_Backho: the ground torn, white flames) and its claws.
  baekmaeng: { name: '백호의 맹렬', on: 'hit', chance: 0.12, cd: 10, dmg: 4, area: 1, fx: 'g_tf_backho_claw', tint: GY_METAL, fxK: 0.55, sizeK: 0.6, self: ['power', 6, 0.2], mech: { strikes: { n: 3, gap: 0.2 } } }, // the 백호 strike's own claw marks only (tools/yeon_claws.py): its tiger and roaring head hid the hero
  // 현무불괴갑's (불괴: struck, it does not break): the tank's 격, out of 연's 현무 effects together (no
  // summoned 신수 각인 turtle, whose white silhouette popped): 연's 현무 기술 (y_hyeonmu: blue crystals
  // rising into the 현무, before its white shatter) over the wearer, the 현무 weapon effect's crystal
  // shell (Sinsu_Weapon_Hyunmu, g_sw_hyunmu) closing on each who struck, its shards in them; then the
  // shell itself (its bubble frames, looped, over a jade ground) goes with the wearer four seconds:
  // the wearer -40%, the companions inside -25%, the foes inside slowed, each who strikes the wearer
  // pricked by its shards, and the boss turned on the wearer (도발). (game.js gy_hm_*: frame ranges.)
  // (sizeOn 'self': the tier's size is the 현무 over the wearer — 최종 등급 0.6 × 8칸 ≈ 4.8칸, opaque; it was 3칸 at 0.85 and
  // lost under the hero and the crowd: 사용자 2026-11-28 "현무불괴갑 격이 안 보임")
  // The 용무기 제십's 백호·현무 각인: weaker kin of the 지존's own (its cape and armour keep 백호의 맹렬
  // and 현무의 철옹 to themselves; worn together they no longer go off twice).
  baekgak: { name: '백호의 발톱', on: 'hit', chance: 0.12, cd: 10, dmg: 3, area: 1, fx: 'g_tf_backho_claw', tint: GY_METAL, fxK: 0.5, sizeK: 0.5, mech: { strikes: { n: 2, gap: 0.2 } } },
  hyeongak: { name: '현무의 껍질', on: 'hurt', chance: 0.2, cd: 12, dmg: 0.5, area: 1, fxSelf: 'gy_hm_rise', selfDy: 8, sizeOn: 'self', sizeK: 0.45, fx: 'g_sw_hyunmu', self: ['ward', 4, 0.25], mech: { zone: { r: 1, sec: 3, k: 0, follow: true, slow: true, shell: true, color: 'jade' } } },
  hyeoncheorong: { name: '현무의 철옹', on: 'hurt', chance: 0.25, cd: 10, dmg: 1, area: 1, fxSelf: 'gy_hm_rise', selfDy: 8, sizeOn: 'self', sizeK: 0.6, fx: 'g_sw_hyunmu', fx2: 'gy_hm_shard', fxK: 1.5, fx2K: 1.1, st: ['stun', 2], self: ['ward', 4, 0.4], mech: { zone: { r: 2, sec: 4, k: 0, follow: true, slow: true, shell: true, allyWard: 0.25, thorns: 0.6, color: 'jade' }, taunt: 4 } },
  // 진'청룡신검's 격 (the original: 20%, a 3x3 burst of the blue dragon's water, 청린쇠약 on the struck),
  // in 연's own 청룡 pictures (game.js crBurst, draw 'cr'): its 청룡 변신's storm cloud and the
  // blue-lightning 청룡 coiling down out of it onto the struck (g_cr_storm), the lightning body alone
  // on each strike after (g_cr_bolt), 진청룡마령참's brush-stroke dragons in the 청룡's blues swimming
  // round the 3x3, one more with each strike (g_cr_brush), over a ground of water; then its weapon
  // effect's splash (Sinsu_Weapon_Chungryong) on every tile of the 3x3 as the lightning lands (gridAt)
  // and the effect's blue orbs on each struck (청린쇠약). (Not the 신수 각인 청룡 popping out of a white
  // shape: crude beside 진청룡마령참. g_tf_chungryong where the build lacks the parts.)
  cheongrin: { name: '청린수폭', on: 'hit', chance: 0.2, cd: 6, dmg: 3.5, area: 1, fx: 'g_cr_storm', draw: 'cr', fxAlt: 'g_tf_chungryong', altK: 0.43, fxK: 1.45, fxGrid: 'g_sinsu_cheong', gridK: 1.15, gridAt: 0.2, gridMid: true, fx2: 'g_sinsu_cheong_orb', fx2K: 1.6, fx2At: 0.3, st: ['curse', 5], st2: ['slow', 5], drain: 0.4, mech: { strikes: { n: 3, gap: 0.25, first: 0.4, rest: 0.43 } } }, // (the first lays 저주: the two after land ×1.4)

  // 최종 방패의 격 (items.js FINAL_SHIELDS, 2026-11-28): struck, each answers in its weapon's way, on the one who struck
  // and those round it. Drawn at the final tier (GYEOK_SIZE.final × sizeK), held to its reach: 3×3 → 8 × 0.48 = 3.8칸
  // (3칸 × 1.3), 5×5 → 8 × 0.8 = 6.4칸 (5칸 × 1.3) — 보이는 범위 = 맞는 범위. 연's own 격 pictures, each one no other
  // 격 or spell draws (2026-11-28, 방패 외형에 맞춰: 사용자 '방패 격이 어울리는지'), coloured as its shield.
  // 브리트라한 (용무기, 금빛 용 가시): 연's 용 (g_zodiac_dragon, the 12지 dragon rising out of a white flash — no 격 or spell's)
  // in gold, striking twice the same foe; the wearer's guard a while.
  fs_yongmi: { name: '브리트라한의 용격', on: 'hurt', chance: 0.2, cd: 10, dmg: 3, area: 1, fx: 'g_zodiac_dragon', sizeK: 0.48, tint: FS_GOLD, self: ['ward', 4, 0.2], mech: { strikes: { n: 2, gap: 0.3, focus: true } } },
  // 금린 (사신수, 불타는 비늘): 주작 격's own fire (g_zuzak_captain: a ring of flame rising into the bird), a burn and
  // 주작의 불꽃 (the struck take more from the wearer).
  fs_jujak: { name: '금린 화염결계', on: 'hurt', chance: 0.2, cd: 8, dmg: 2.5, area: 1, fx: 'g_zuzak_captain', sizeK: 0.48, st: ['burn', 4, 1], st2: ['mark', 6, 0.2] },
  // 환인 (태초, 은빛 날개): 연's 봉황 (y_bonghwang: the bird spreading its wings, falling into a burst — no 격 or spell
  // draws it) as silver-white light, wider, a stun and the wearer's pierce.
  fs_hwanin: { name: '환인의 빛', on: 'hurt', chance: 0.2, cd: 12, dmg: 3, area: 2, fx: 'y_bonghwang', sizeK: 0.8, tint: FS_SILVER, st: ['stun', 1], self: ['pierce', 4, 0.15] },
  // 고대마령 (심연, 검붉은 가시): the 주작 변신's burst (g_tf_zuzak) in the abyss's black and blood, 절망 on the struck and
  // what it deals drunk back.
  fs_hyeolgwi: { name: '고대마령 반격', on: 'hurt', chance: 0.2, cd: 10, dmg: 3.5, area: 1, fx: 'g_tf_zuzak', sizeK: 0.48, tint: ABYSS_GY_TINT, st: ['despair', 5], drain: 0.6 },
  // 환웅 (심판의낫, 금테 녹옥): the 현무 변신's spirit over its lotus (g_tf_hyunmu) in jade green — a blow and a heal,
  // the wearer's statuses cleared.
  fs_haetae: { name: '환웅의 심판', on: 'hurt', chance: 0.2, cd: 15, dmg: 2, area: 1, heal: 0.15, fx: 'g_tf_hyunmu', sizeK: 0.48, tint: FS_JADE, mech: { cleanse: true } },

  // 갑옷의 반격 격 (a boss's armour): struck, it answers in the boss's own way.
  // (made per boss below: GYEOK['ban_' + status])
};

// ---------------------------------------------------------------- 신규 장비 격 (2026-11-28, docs/9cha_rules.md "신규 장비 격")
// 사흉수 무기·방어구(sahyung.js)와 이계의 도시 장비(city.js). 계열마다 한 그림(연 격 그림만, 다른 계열과 색으로 갈림), 단계마다 세짐.
// 크기: 그 장비의 격 등급(sahyung.js·city.js gyTier → game.js gyeokTierOf)의 칸 × sizeK = 맞는 범위 × 1.3 (보이는 범위 = 맞는 범위).
// 무기는 순위 13 이상이면 area +1(items.js GYEOK_TIER): area 1 → 5×5 = 6칸(× 1.2: 147px 시트가 2배를 넘지 않게; 전설 4 × 1.5, 최종 8 × 0.75),
// 한 몸 + 지연 폭발·장판 r1 → 3×3 = 3.9칸 (전설 4 × 0.98, 최종 8 × 0.49). 방어구 격은 커지지 않음(area 그대로: 3×3 일반 3.3칸·전설 3.9칸,
// 5×5 최종 6.5칸). 투구 격과 총은 한 몸(1.4칸), 총은 그림 없이 탄도만. 용무기 백은 제십의 용 크기 그대로(최종 × 0.65, 사용자 승인 크기).
// 세기: 같은 순위의 격과 같은 결 — 15(1단·총) ≈ 심연 고유 격(×1.3: 3.9~5.2), 16.2(2단) ≈ 사신수, 16.8(3단) ≈ 악마 심판 격 5.5.
// 색(연 그림 위의 필터, ABYSS_TINT와 같은 방식): 은성 은빛, 금성뇌 금빛, 천마 검붉음, 백 흰빛, 환웅 녹옥, 마령흑월 쪽빛 어둠, 도시는 연기·네온·보랏빛.
export const SH_TINT = {
  silver: 'saturate(0.3) brightness(1.3)',
  gold: 'grayscale(1) sepia(1) saturate(3.6) brightness(1.25)',
  blood: 'hue-rotate(-14deg) saturate(1.7) brightness(0.8) contrast(1.3)',
  cheonma: 'hue-rotate(-18deg) saturate(1.9) brightness(0.58) contrast(1.6)',
  baek: 'grayscale(1) brightness(1.9) contrast(0.85)',
  // 불멸 용무기: 원작 불멸용X'5강의 검은 날·금 장식·핏빛 구슬에 맞춘 핏빛 금룡
  bulmyeol: 'sepia(1) saturate(5) hue-rotate(-28deg) brightness(1.05) contrast(1.25)',
  hwanung: 'hue-rotate(-95deg) saturate(1.5)',
  heukwol: 'grayscale(1) sepia(1) hue-rotate(195deg) saturate(3.2) brightness(0.62) contrast(1.4)',
  rider: 'grayscale(1) brightness(0.55) contrast(1.6)',
  neon: 'hue-rotate(110deg) saturate(2.4) brightness(1.15)',
  space: 'hue-rotate(70deg) saturate(1.6) brightness(1.1)',
};
Object.assign(GYEOK, {
  // 귀문류 (도올 · 사흉수 레이드): 귀문진산·진혼 격(cr_horn·cr_bone이 쓰는 연 그림 g_jinsan·g_jinhon)의 윗 단계 — 진'. 같은 그림을
  // 더 크게(전설·최종 크기), 더 세게: 진산은 끌어모아 터뜨림(3×3 지연 폭발 + 기절), 진혼은 3×3 넋 폭발과 절망 연쇄.
  sh_jinsan: { fxMid: true, name: "진'귀문진산격", on: 'hit', chance: 0.18, cd: 18, dmg: 4.2, fx: 'g_jinsan', sizeK: 0.98,
    mech: { first: 0.6, pull: { r: 3, max: 10 }, det: { delay: 0.8, r: 1, k: 0.45, st: ['stun', 0.6] } } },
  sh_jinhon: { fxMid: true, name: "진'귀문진혼격", on: 'hit', chance: 0.2, cd: 18, dmg: 5, fx: 'g_jinhon', sizeK: 0.49, st: ['despair', 4],
    mech: { first: 0.55, det: { delay: 0.6, r: 1, k: 0.35 }, chain: { n: 4, fall: 0.6, st: ['despair', 3], color: 'soul' } } },
  // 환영류 (궁기 · 아수라): 별·번개 — 사용자가 허락받아 가져온 별빛 시트(gx_star, tools/fx_src_sheets.py)를 은빛(은성)·금빛(금성뇌)으로,
  // 맞은 몸마다 베기 호(gx_arc*). 5×5 별빛 벼락(5칸 × 1.2 = 6칸: 147px 칸의 2배 안)과 마비 연쇄(뛸 때마다 작은 별).
  sh_eunseong: { fxMid: true, name: '환영은성뢰', on: 'hit', chance: 0.18, cd: 18, dmg: 4.2, area: 1, fx: 'gx_star', fxAlt: 'g_harrzud', sizeK: 1.5, tint: SH_TINT.silver,
    fx2: 'gx_arc0', fx2K: 0.8, mech: { first: 0.7, chain: { n: 3, fall: 0.65, st: ['para', 0.4] } } },
  sh_geumseong: { fxMid: true, name: '환영금성뇌', on: 'hit', chance: 0.2, cd: 16, dmg: 5, area: 1, fx: 'gx_star', fxAlt: 'g_harrzud', sizeK: 0.75, tint: SH_TINT.gold,
    fx2: 'gx_arc4', fx2K: 0.9, self: ['pierce', 4, 0.2], mech: { first: 0.65, chain: { n: 5, fall: 0.7, st: ['para', 0.5] } } },
  // 천마류 (도철 · 암흑왕): 탐식·피·어둠 — 허락받은 불꽃 폭발 시트(gx_fire)를 핏빛(천육)·검붉음(천사)으로. 출혈과 흡혈 웅덩이(그 칸 그대로).
  sh_cheonyuk: { fxMid: true, name: '천마천육격', on: 'hit', chance: 0.18, cd: 18, dmg: 4.2, fx: 'gx_fire', fxAlt: 'g_hell_weapon', sizeK: 0.98, tint: SH_TINT.blood, st: ['bleed', 5, 1],
    mech: { first: 0.6, zone: { r: 1, sec: 3, k: 0.07, drain: 0.3, color: 'blood' } } },
  sh_cheonsa: { fxMid: true, name: '천마천사격', on: 'hit', chance: 0.2, cd: 18, dmg: 5.5, area: 1, fx: 'gx_fire', fxAlt: 'g_sunmoon', sizeK: 0.75, tint: SH_TINT.cheonma, st: ['bleed', 5, 1.5], st2: ['despair', 4],
    mech: { first: 0.6, zone: { r: 1, sec: 4, k: 0.06, drain: 0.3, color: 'blood' } } },
  // 이계의 총 (사흉수의 땅 이스터 에그 셋 + 도시 둘): 그림 없이 코드로 그린 탄도(곧은 빛줄)만 — 쏜 곳 = 맞은 몸.
  // volley: n발, gap초 간격(burst: 그 발마다 쉼), r칸 안의 적에게 차례로(focus: 가장 센 적 하나), k = 한 발의 몫.
  // (gunFx: 그림만 — 허락받은 총구 불꽃 줄 gx_muz0~4·조준선 gx_ret*·탄흔 gx_hole*, game.js gunShot. muzK 배율(칸 셀 ~114×201px), holeK 칸, retK 몸 배)
  gun_ak: { name: 'AK 연사', on: 'hit', chance: 0.2, cd: 12, dmg: 3.6, tracer: '255,214,120', gunFx: { muz: 'gx_muz0', muzK: 0.4, hole: 'small', holeK: 0.4 }, mech: { first: 0.16, volley: { n: 7, gap: 0.07, r: 5, k: 0.12 } } },
  gun_sg: { name: '산탄 사격', on: 'hit', chance: 0.2, cd: 12, dmg: 3.8, tracer: '255,190,110', gunFx: { muz: 'gx_muz3', muzK: 0.55, muzFirst: true, hole: 'small', holes: 3, holeK: 0.38 }, mech: { first: 0.2, push: true, volley: { n: 6, gap: 0, r: 3, k: 0.14, push: true } } },
  gun_m4: { name: 'M4 점사', on: 'hit', chance: 0.2, cd: 12, dmg: 4, tracer: '255,230,150', gunFx: { muz: 'gx_muz1', muzK: 0.42, hole: 'small', holeK: 0.42, ret: 'gx_ret9', retK: 0.75, retEvery: 3 }, mech: { first: 0.15, volley: { n: 6, gap: 0.06, burst: 3, r: 5, k: 0.15 } } },
  gun_trg: { name: 'TRG 저격', on: 'hit', chance: 0.15, cd: 14, dmg: 4.4, tracer: '235,245,255', self: ['pierce', 4, 0.2],
    gunFx: { muz: 'gx_muz2', muzK: 0.6, hole: 'big', holeK: 0.95, ret: 'gx_ret1', retK: 1, retLock: true }, mech: { first: 0.5, volley: { n: 1, gap: 0.4, r: 7, k: 0.5, focus: true, aim: 0.3 } } },
  // 우주레이저건: 광선(코드)과 허락받은 에너지 구체(gx_atom)를 맞은 몸·광선이 지난 칸 두 칸마다 한 몸 크기로.
  gun_laser: { fxMid: true, name: '레이저 관통', on: 'hit', chance: 0.18, cd: 14, dmg: 4.6, tracer: '120,240,255', fx: 'gx_atom', sizeK: 0.35, gunFx: { ret: 'gx_ret14', retK: 0.85 }, mech: { first: 0.5, line: { len: 6, k: 0.5, beam: true } } },
  // 방어구 (맞을 때): 갑옷은 둘레 3×3(마령흑월 5×5)에 갚고 몸을 지킴(받는 피해 감소), 투구는 친 하나에게 상태이상 하나와 작은 버프.
  // 환웅'6성·9성: 천자의분노의 하늘 방패(g_anger_son)를 환웅방패와 같은 녹옥으로 — 둘레를 밀쳐내고 막음.
  sh_hwanung6: { fxMid: true, name: "환웅의 천부'6성", on: 'hurt', chance: 0.2, cd: 12, dmg: 1.5, area: 1, fx: 'g_anger_son', tint: SH_TINT.hwanung, self: ['ward', 4, 0.2], mech: { push: true } },
  sh_hwanung9: { fxMid: true, name: "환웅의 천부'9성", on: 'hurt', chance: 0.22, cd: 11, dmg: 2.5, area: 1, fx: 'g_anger_son', sizeK: 0.98, tint: SH_TINT.hwanung, st: ['stun', 0.8], heal: 0.08, self: ['ward', 4, 0.3], mech: { push: true } },
  sh_hwanung6h: { fxMid: true, name: "환웅의 눈'6성", on: 'hurt', chance: 0.08, cd: 20, dmg: 1, fx: 'g_anger_son', tint: SH_TINT.hwanung, st: ['slow', 3], self: ['speed', 4, 0.2] },
  sh_hwanung9h: { fxMid: true, name: "환웅의 눈'9성", on: 'hurt', chance: 0.08, cd: 20, dmg: 1.5, fx: 'g_anger_son', tint: SH_TINT.hwanung, st: ['stun', 0.6], mech: { cleanse: true } },
  // 마령흑월: 마령의 해골(g_grab_ghost)을 검은 달빛으로 — 5×5에 절망, 준 피해를 빨아 옴.
  sh_heukwol: { fxMid: true, name: '마령흑월 반격', on: 'hurt', chance: 0.22, cd: 10, dmg: 3.5, area: 2, fx: 'g_grab_ghost', sizeK: 0.81, tint: SH_TINT.heukwol, st: ['despair', 5], drain: 0.5, self: ['ward', 4, 0.3] },
  sh_heukwolh: { fxMid: true, name: '마령의 눈', on: 'hurt', chance: 0.08, cd: 20, dmg: 2, fx: 'g_grab_ghost', tint: SH_TINT.heukwol, st: ['curse', 5], self: ['ward', 3, 0.15] },
  // 현대 방어구 (이계의 도시): 세트의 색인 HUD 고리(사용자 허락 시트 hud_rings, tools/fx_hud_sheets.py gx_hud_*)가 맞는 범위에 — 퍼지며 돌다
  // 스러짐, 3×3의 1.2배(3.6칸: 일반 3.3 × 1.09, 2088 전설 4 × 0.9), 투구는 한 몸(1.4칸). 예전의 연 그림은 친 몸마다 작게(fx2, fx2Tint 그 색).
  // 블랙라이더 = 주황 고리 + 검은 연기 돌풍(g_wind, 밀쳐내고 빠져나감), 사이버펑크 = 분홍·보라 고리 + 네온 불꽃(g_astra, 마비),
  // 우주복 2088 = 파랑 고리 + 보랏빛 파편(g_island_lancer, 둔화) + 영웅 위의 보랏빛 돔(시간 방벽 시트의 돔, 그림자 지움: gx_dome — 막음, 따라다님, 영웅이 비쳐 보이게 0.8).
  ct_rider: { fxMid: true, name: '블랙라이더 돌파', on: 'hurt', chance: 0.2, cd: 10, dmg: 1.5, area: 1, fx: 'gx_hud_rider', fxAlt: 'g_wind', sizeK: 1.09,
    fx2: 'g_wind', fx2Tint: SH_TINT.rider, self: ['speed', 3, 0.3], mech: { push: true } },
  ct_riderh: { fxMid: true, name: '라이더 헬멧', on: 'hurt', chance: 0.08, cd: 20, dmg: 1, fx: 'gx_hud_riderh', fxAlt: 'g_wind', fx2: 'g_wind', fx2Tint: SH_TINT.rider,
    st: ['slow', 3], self: ['speed', 3, 0.2] },
  ct_cyber: { fxMid: true, name: '사이버 방전', on: 'hurt', chance: 0.2, cd: 10, dmg: 2, area: 1, fx: 'gx_hud_cyber', fxAlt: 'g_astra', sizeK: 1.09,
    fx2: 'g_astra', fx2Tint: SH_TINT.neon, st: ['para', 0.8] },
  ct_cyberh: { fxMid: true, name: '헤드셋 교란', on: 'hurt', chance: 0.08, cd: 20, dmg: 1, fx: 'gx_hud_cyberh', fxAlt: 'g_astra', fx2: 'g_astra', fx2Tint: SH_TINT.neon,
    st: ['para', 0.5], self: ['speed', 3, 0.15] },
  ct_space: { fxMid: true, name: '2088 에너지 방벽', on: 'hurt', chance: 0.22, cd: 12, dmg: 2, area: 1, fx: 'gx_hud_space', fxAlt: 'g_island_lancer', sizeK: 0.9,
    fx2: 'g_island_lancer', fx2K: 0.75, fx2Tint: SH_TINT.space, fxSelf: 'gx_dome', selfK: 0.65, selfDy: 6, selfFollow: true, selfAlpha: 0.8, st: ['slow', 3], self: ['ward', 4, 0.3] },
  ct_spaceh: { fxMid: true, name: '캡틴 헬멧 방벽', on: 'hurt', chance: 0.08, cd: 20, dmg: 1, fx: 'gx_hud_spaceh', fxAlt: 'g_island_lancer', fx2: 'g_island_lancer',
    fx2Tint: SH_TINT.space, st: ['slow', 3], self: ['ward', 3, 0.15] },
});
// 투구 격은 사용자 2026-11-28 "투구 격은 좀 줄여줘": 확률 0.15 → 0.08, 쿨 12~14 → 20초.
// 새 장비 → 격 (items.js가 sp.gyeok에 넣음). 격이 생겨도 등급은 안 오름: 이 장비들의 pow는 격을 포함해 짠 사다리 값(items.js gyIn).
export const NEW_GEAR_GYEOK = {
  cr_sh_gwimun1: 'sh_jinsan', cr_sh_gwimun2: 'sh_jinhon', cr_sh_hwan1: 'sh_eunseong', cr_sh_hwan2: 'sh_geumseong',
  cr_sh_cheon1: 'sh_cheonyuk', cr_sh_cheon2: 'sh_cheonsa', cr_sh_dragon: 'dragon_bulmyeol', cr_baek_special: 'dragon_baek',
  cr_sh_armor1: 'sh_hwanung6', cr_sh_helm1: 'sh_hwanung6h', cr_sh_armor2: 'sh_hwanung9', cr_sh_helm2: 'sh_hwanung9h', cr_sh_armor3: 'sh_heukwol', cr_sh_helm3: 'sh_heukwolh',
  cr_sh_gun_trg: 'gun_trg', cr_sh_gun_sg: 'gun_sg', cr_sh_gun_m4: 'gun_m4', cr_ct_gun_ak: 'gun_ak', cr_ct_gun_laser: 'gun_laser',
  cr_ct_armor1: 'ct_rider', cr_ct_helm1: 'ct_riderh', cr_ct_armor2: 'ct_cyber', cr_ct_helm2: 'ct_cyberh', cr_ct_armor3: 'ct_space', cr_ct_helm3: 'ct_spaceh',
};
// 격 크기 등급 (game.js gyeokTierOf): 1단·총·우주복·환웅'9성 전설, 2단·3단·백·마령흑월 최종, 나머지 방어구 일반.
export const NEW_GEAR_TIER = {
  cr_sh_gwimun1: 'legend', cr_sh_hwan1: 'legend', cr_sh_cheon1: 'legend', cr_sh_gwimun2: 'final', cr_sh_hwan2: 'final', cr_sh_cheon2: 'final', cr_sh_dragon: 'final', cr_baek_special: 'final',
  cr_sh_gun_trg: 'legend', cr_sh_gun_sg: 'legend', cr_sh_gun_m4: 'legend', cr_ct_gun_ak: 'legend', cr_ct_gun_laser: 'legend',
  cr_sh_armor1: 'normal', cr_sh_helm1: 'normal', cr_sh_armor2: 'legend', cr_sh_helm2: 'normal', cr_sh_armor3: 'final', cr_sh_helm3: 'normal',
  cr_ct_armor1: 'normal', cr_ct_helm1: 'normal', cr_ct_armor2: 'normal', cr_ct_helm2: 'normal', cr_ct_armor3: 'legend', cr_ct_helm3: 'normal',
};

// The 끝없는 지옥's uniques each carry a 격 of their own, the abyss's kin of a boss's (심연판): a third
// harder, a tile wider (a single blow two more struck), in the abyss's black and blood (tint), and
// "심연의" before its name. ABYSS_KIN: the 격 they are made from.
export const ABYSS_KIN = ['saseong', 'maengdok', 'binggyeol', 'yeomryeong', 'jiok', 'nakroe', 'gijeol'];
for (const id of ABYSS_KIN) {
  const g = GYEOK[id];
  // Drawn as the top weapons they are: their own picture larger. (No dark burst on each struck: the purple blotch it
  // left on every target was taken off, 사용자 2026-11-28.)
  GYEOK['ab_' + id] = { ...g, name: '심연의 ' + g.name, dmg: g.dmg * 1.3, tint: ABYSS_GY_TINT, // (its picture's size: GYEOK_SIZE.final)
    ...(g.area ? { area: g.area + 1 } : g.targets ? { targets: g.targets + 2 } : g.mech && g.mech.chain ? {} : { area: 1 }),
    // and its way one step further: a chain two more leaps, a ground a second longer
    ...(g.mech ? { mech: { ...g.mech, ...(g.mech.chain ? { chain: { ...g.mech.chain, n: g.mech.chain.n + 2 } } : {}),
      ...(g.mech.zone ? { zone: { ...g.mech.zone, sec: g.mech.zone.sec + 1 } } : {}) } } : {}) };
}

// Armour of a boss: when struck, 20% to put its status on the attacker (and those beside).
for (const [st, sec] of [['poison', 5], ['venom', 5], ['bleed', 5], ['burn', 5], ['stun', 1.5], ['para', 1.2], ['freeze', 2], ['curse', 6], ['despair', 6]]) {
  GYEOK['ban_' + st] = { name: `${STATUS[st].name} 반격`, on: 'hurt', chance: 0.2, cd: 6, dmg: 1, area: 1,
    ...(g => ({ fx: g.fx, tint: g.tint || null }))(GYEOK[{ poison: 'jungdok', venom: 'maengdok', bleed: 'saseong', burn: 'hwasang', stun: 'gijeol', para: 'mabi', freeze: 'binggyeol', curse: 'jeoju', despair: 'jeolmang' }[st]]),
    st: [st, sec, 1], mech: { push: true } }; // 반격 파동: those round the hero thrown back a tile
}

/** A 격 as a class has it: the 불멸 용무기's and the 용무기 백's carry the class's 용무기 head (불멸용마격, 용마제구격'백 …);
 *  every other one is GYEOK's own. cls: a class id, or none for the head-less name. */
export function gyeokFor(id, cls) {
  if (cls && id === 'dragon_bulmyeol') return bulmyeolGyeok(cls);
  if (cls && id === 'dragon_baek') return baekGyeok(cls);
  return GYEOK[id];
}
// 격 cooldowns are 연's, a little shorter (×0.6) for a hunt of minutes (game.js gyeokProc); a plain blow looses a 격 at half
// its chance (game.js PLAIN_GYEOK_K). The equipment window's line says both as they are.
export const GYEOK_CD_K = 0.6;
export const PLAIN_GYEOK_K = 0.5;
const n1 = x => String(Math.round(x * 10) / 10);
const sq = a => `${2 * a + 1}x${2 * a + 1}`;
/** One line for a 격, every number as the game runs it: id (or the entry itself, grown as worn: game.js tierGyeok). */
export function gyeokText(id, cls = null) {
  const g = typeof id === 'object' ? id : gyeokFor(id, cls);
  if (!g) return '';
  const when = g.on === 'hurt' ? '맞을 때' : '타격 시';
  const lv = g.lv || 0, m = g.mech;
  const bits = [];
  const stBit = s => s && STATUS[s[0]] ? `${STATUS[s[0]].name} ${n1(s[1])}초` : null;
  if (g.dmg) bits.push(g.area ? `주변 ${sq(g.area)} 피해` : g.targets ? `${g.targets}명 피해` : g.dragon ? '고정 피해' : '추가 피해');
  for (const s of [g.st, g.st2]) if (stBit(s)) bits.push(stBit(s));
  if (g.heal) bits.push(`체력과 마력 ${Math.round(g.heal * 100)}% 회복`);
  if (g.drain) bits.push('흡혈');
  if (g.self) {
    const [k, sec, v] = g.self;
    bits.push(`${{ power: '공격', speed: '이동 속도', pierce: '주는 피해', ward: '받는 피해' }[k]} ${k === 'ward' ? '-' : '+'}${Math.round(v * 100)}% ${n1(sec)}초`);
  }
  if (m) {
    if (m.chain) bits.push(`연쇄 ${m.chain.n + lv}회${stBit(m.chain.st) ? `(${stBit(m.chain.st)})` : ''}`);
    if (m.zone) {
      const z = m.zone, sec = n1(z.sec + 0.5 * lv);
      bits.push(z.follow ? `보호 껍질 ${sec}초` : `${{ fire: '불 장판', poison: '독 늪', wood: '속박 장판', ice: '서리 장판', blood: '흡혈 웅덩이', soul: '넋의 늪' }[z.color] || '장판'} ${sec}초`);
      if (z.allyWard) bits.push(`껍질 안 아군 받는 피해 -${Math.round(z.allyWard * 100)}%`);
    }
    if (m.det) bits.push(`${m.det.cursed ? '저주받은 적에 지연 추가타' : '지연 폭발'} ${n1(m.det.delay)}초 뒤${stBit(m.det.st) ? `(${stBit(m.det.st)})` : ''}`);
    if (m.line) bits.push(m.line.beam ? '관통 광선' : '관통 돌풍');
    if (m.volley) bits.push(m.volley.focus ? '저격 두 발' : `연사 ${m.volley.n + 1}발`);
    if (m.pull) bits.push('끌어모음');
    if (m.push) bits.push('밀쳐냄');
    if (m.exec) bits.push(`처형(체력 ${Math.round(m.exec.hp * 100)}% 이하 잡몹)`);
    if (m.strikes) bits.push(`${m.strikes.n}연타${m.strikes.focus ? '(한 적)' : ''}`);
    if (m.rays) bits.push(`빛기둥 ${m.rays.n + (lv >= 3 ? 1 : 0)}개`);
    if (m.rally) bits.push(`주변 아군 공격 +${Math.round(m.rally.k * 100)}% ${n1(m.rally.sec)}초`);
    if (m.cleanse) bits.push('상태 해제');
    if (m.taunt) bits.push('도발, 가시');
  }
  if (g.cdCut) bits.push(`핵심 기술 재사용 -${Math.round(g.cdCut * 100)}%`);
  const pc = Math.round(g.chance * 100), cd = g.cd ? n1(g.cd * GYEOK_CD_K) : 0;
  return `${g.name}: ${when} ${pc}%${g.on === 'hurt' ? '' : `(평타 ${n1(pc * PLAIN_GYEOK_K)}%)`}${cd !== 0 && cd !== '0' ? `, 재사용 ${cd}초` : ''}, ${bits.join(', ')}`;
}

// Each boss's status (research: S/gyeok/research.md §5) — what its specials carry and what its
// blows put on the hero. weapon: the weapon's 격; looks: the weapon picture per class, then the
// armour and the shield (names in avatar.js lines; a name a line lacks keeps the old pick).
export const SOURCE_GYEOK = {
  novice: { st: 'slow', weapon: 'turyeong', looks: ['목검', '비늘단도', '해룡의지팡이', '흑단부채', '남자갑옷', '나무방패'] },
  rat: { st: 'bleed', weapon: 'heupyeol', looks: ['철검', '가시철단도', '월광천봉', '대붓', '호위무사옷', '보라방패'] },
  snake: { st: 'poison', weapon: 'jungdok', looks: ['백화검', '가시철단도', '월광천봉', '대붓', '남자갑주', '사각방패'] },
  deer: { st: 'stun', weapon: 'gijeol', looks: ['철검', '철도', '원혼의낫', '백운장', '남자갑주', '사각방패'] },
  pig: { st: 'stun', weapon: 'gijeol', looks: ['환두대도', '철도', '일월대도', '백운장', '비늘남자갑주', '철방패'] },
  bear: { st: 'bleed', weapon: 'saseong', looks: ['환두대도', '진아광검', '일월대도', '하늘개비', '비늘남자갑주', '철방패'] },
  fox: { st: 'curse', weapon: 'jeoju', looks: ['칠지도', '도룡보도', '원혼의낫', '하늘개비', '자개망토옷', '거울방패'] },
  haunt: { st: 'despair', weapon: 'gwimunsang', looks: ['칠지도', '저주의단검', '원혼의낫', '자월초롱', '해골갑옷', '주술방패'] },
  goblin: { st: 'stun', weapon: 'gwimunsan', looks: ['도깨비방망이', '철도', '도깨비방망이', '검정깃발', '흑영협객도복', '문신방패'] },
  bandit: { st: 'bleed', weapon: 'saseong', looks: ['환두대도', '철도', '일월대도', '백운장', '무도가옷', '철방패'] },
  japan: { st: 'para', weapon: 'hwaryun', looks: ['칠지도', '진아광검', '현랑부', '하늘개비', '남자기모노', '월광방패'] },
  sea: { st: 'freeze', weapon: 'bingryeong', looks: ['청룡의검', '얼음칼', '해룡의지팡이', '하늘개비', '용왕의용포', '거문고'] },
  island: { st: 'poison', weapon: 'jiryeong', looks: ['칠지도', '도룡보도', '현랑부', '하늘개비', '원주민의옷', '대나무방패'] },
  volcano: { st: 'burn', weapon: 'yeomryeong', looks: ['주작의검', '횃불', '흑단화염장', '건곤권', '불의갑주', '일광방패'] },
  rabbit: { st: 'stun', weapon: 'gijeol', looks: ['백화검', '비늘단도', '월광천봉', '대붓', '남자갑주', '사각방패'] },
  bigsnake: { st: 'venom', weapon: 'maengdok', looks: ['청룡의검', '도룡보도', '해룡의지팡이', '탁조', '비늘남자갑주', '백룡현갑'] },
  bearman: { st: 'stun', weapon: 'hwasin', looks: ['참마도', '진아광검', '일월대도', '하늘개비', '궁중무사갑주', '천성대방패'] },
  mantis: { st: 'bleed', weapon: 'saseong', looks: ['칠지도', '진아광검', '현랑부', '하늘개비', '무도가옷', '월광방패'] },
  skull: { st: 'despair', weapon: 'gwimunhon', looks: ['참마도', '저주의단검', '심판의낫', '자월초롱', '해골갑옷', '주술방패'] },
  steppe: { st: 'bleed', weapon: 'giryeong', looks: ['환두대도', '진아광검', '일월대도', '백운장', '남자무사옷', '떡갈나무방패'] },
  yogoe: { st: 'curse', weapon: 'honma', looks: ['참마도', '저주의단검', '원혼의낫', '자월초롱', '자개망토옷', '주술방패'] },
  palace: { st: 'freeze', weapon: 'maryeongcham', looks: ['청룡의검', '도룡보도', '해룡의지팡이', '하늘개비', '용왕의용포', '백룡현갑'] },
  royal: { st: 'curse', weapon: 'cheonja', looks: ['참마도', '진아광검', '심판의낫', '자월초롱', '곤룡포', '천성대방패'] },
  hwagwa: { st: 'burn', weapon: 'hwasin', looks: ['삼첨도', '진아광검', '흑단화염장', '하늘개비', '장삼', '연등'] },
  murim: { st: 'para', weapon: 'turyeong', looks: ['일월대도', '진아광검', '일월대도', '백운장', '무도가옷', '월광방패'] },
  musin: { st: 'bleed', weapon: 'nakroe', looks: ['참마도', '비늘단도', '해룡의지팡이', '흑단부채', '남자기모노', '월광방패'] },
  deepsea: { st: 'freeze', weapon: 'bingryeong', looks: ['현무의검', '탁조', '얼음칼', '현무의검', '선녀의옷', '거문고'] },
  kirin: { st: 'para', weapon: 'noeryeong', looks: ['청룡의검', '진아광검', '일월대도', '하늘개비', '궁중무사갑주', '천성대방패'] },
  tagye: { st: 'despair', weapon: 'jiok', looks: ['참마도', '저주의단검', '심판의낫', '자월초롱', '황혼의갑주', '주술방패'] },
  // 연's own grounds (tools/yeon_grounds.py): their bosses' natures.
  wolf: { st: 'bleed', weapon: 'saseong' },
  reef: { st: 'curse', weapon: 'jeoju' },
  wreck: { st: 'despair', weapon: 'gwimunhon' },
  greatwall: { st: 'despair', weapon: 'gwimunsang' },
  qin: { st: 'stun', weapon: 'hwasin' },
  gogyun: { st: 'poison', weapon: 'jiryeong' },
  spidercave: { st: 'venom', weapon: 'maengdok' },
  gareung: { st: 'venom', weapon: 'maengdok' },
  pokyeom: { st: 'burn', weapon: 'yeomryeong' },
  baekdu: { st: 'slow', weapon: 'turyeong' },
  baekdu2: { st: 'poison', weapon: 'jungdok' },
  baekdu3: { st: 'para', weapon: 'noeryeong' },
  baekdu4: { st: 'stun', weapon: 'cheonbuyeon' },
  hanbing: { st: 'freeze', weapon: 'binggyeol' },
  geohae: { st: 'despair', weapon: 'jiok' },
  zud: { st: 'bleed', weapon: 'giryeong' },
  zud2: { st: 'curse', weapon: 'honma' },
  sandolim: { st: 'stun', weapon: 'gijeol' },
  fallforest: { st: 'curse', weapon: 'jeoju' },
  jagwi: { st: 'poison', weapon: 'jungdok' },
  oldaram: { st: 'despair', weapon: 'gwimunhon' },
  haya: { st: 'bleed', weapon: 'saseong' },
  lobi: { st: 'freeze', weapon: 'bingryeong' },
  aram: { st: 'burn', weapon: 'hwaryun' },
  ancient: { st: 'para', weapon: 'nakroe' },
  hwatang: { st: 'burn', weapon: 'yeomryeong' },
  cheolsang: { st: 'despair', weapon: 'gwimunsang' },
  abyss: { st: 'bleed', weapon: 'saseong' },
  abyss2: { st: 'curse', weapon: 'jeoju' },
  abyss3: { st: 'despair', weapon: 'jiok' },
  abyss4: { st: 'stun', weapon: 'cheonbuyeon' },
  cow: { st: 'stun', weapon: 'gijeol' },
  raid_boar: { st: 'stun', weapon: 'hwasin' },
  raid_tiger: { st: 'bleed', weapon: 'giryeong' },
  raid_goblin: { st: 'stun', weapon: 'gwimunsan' },
  raid_hydra: { st: 'venom', weapon: 'hwaryun' },
  raid_sorcerer: { st: 'curse', weapon: 'jeoju' },
  raid_sea: { st: 'freeze', weapon: 'binggyeol' },
  raid_fire: { st: 'burn', weapon: 'hwasang' },
  raid_wukong: { st: 'stun', weapon: 'cheonbuyeon' },
  raid_musin: { st: 'burn', weapon: 'yeomryeong' },
  raid_brit: { st: 'despair', weapon: 'jiok' },
  raid_gwoe: { st: 'despair', weapon: 'gwimunhon' },
  raid_varuna: { st: 'freeze', weapon: 'bingryeong' },
  raid_agni: { st: 'burn', weapon: 'hwasin' },
  raid_airavata: { st: 'para', weapon: 'nakroe' },
  // The raids under and over all (지하국대적 레이드, 선계 레이드).
  raid_hell: { st: 'despair', weapon: 'gwimunsang' },
  raid_heaven: { st: 'stun', weapon: 'cheonja' },
};
// 나중에 열린 땅·레이드(하월·사휘도·신 용궁 탑, 사흉수, 이계의 도시, 심연 개편·피의 제단)의 보스 스페셜도 다른 모든 보스처럼 격 하나·반격·막기를
// 가짐(2026-11-28 "신규 장비 격"). items.js만 읽음 — 이 땅 보스가 영웅에게 거는 상태이상(game.js SOURCE_GYEOK)은 그대로 없음(난이도 안 바뀜).
export const LATE_SOURCE_GYEOK = {
  haewol: { st: 'freeze', weapon: 'binggyeol' }, sahwido: { st: 'bleed', weapon: 'saseong' }, raid_yonggung: { st: 'burn', weapon: 'hwasin' },
  sh_rift: { st: 'stun', weapon: 'gwimunsan' }, sh_beach: { st: 'para', weapon: 'nakroe' }, sh_grave: { st: 'bleed', weapon: 'heupyeol' }, sh_afterlife: { st: 'curse', weapon: 'honma' },
  raid_sahyung: { st: 'despair', weapon: 'gwimunhon' }, raid_asura: { st: 'para', weapon: 'noeryeong' }, raid_amheuk: { st: 'despair', weapon: 'jiok' },
  ct_outskirts: { st: 'stun', weapon: 'turyeong' }, ct_ruins: { st: 'bleed', weapon: 'saseong' }, ct_front: { st: 'stun', weapon: 'gijeol' }, ct_downtown: { st: 'para', weapon: 'noeryeong' }, raid_igye: { st: 'para', weapon: 'noeryeong' },
  ab_chapel: { st: 'curse', weapon: 'jeoju' }, ab_dungeon: { st: 'bleed', weapon: 'saseong' }, ab_cathedral: { st: 'despair', weapon: 'jiok' }, raid_abyss: { st: 'despair', weapon: 'gwimunsang' },
  // 백귀야행 (2026-12-09)
  bg_strange: { st: 'curse', weapon: 'honma' }, bg_black: { st: 'bleed', weapon: 'heupyeol' }, bg_bizarre: { st: 'curse', weapon: 'jeoju' }, bg_soulsea: { st: 'freeze', weapon: 'binggyeol' },
  raid_otake: { st: 'para', weapon: 'noeryeong' }, raid_choou: { st: 'bleed', weapon: 'heupyeol' },
  // 천축 깊은 곳 (2026-12-09)
  in_sandstorm: { st: 'bleed', weapon: 'saseong' }, in_svarga: { st: 'para', weapon: 'noeryeong' }, in_shiva: { st: 'burn', weapon: 'hwasin' },
  raid_vasuki: { st: 'curse', weapon: 'jeoju' },
  // 새 레이드 (2026-12-19)
  raid_jiju: { st: 'para', weapon: 'heupyeol' }, raid_yongma: { st: 'stun', weapon: 'nakroe' }, raid_suhwa: { st: 'bleed', weapon: 'heupyeol' },
  raid_cheongrin: { st: 'freeze', weapon: 'binggyeol' }, raid_svarga: { st: 'stun', weapon: 'cheonja' },
};
// (The 사신수's own 격 — 청린수폭, 주작비상, 주작의 불꽃, 백호의 맹렬, 현무의 철옹 — are the 사신수's and the
// 제십's 각인 only: no boss's special carries them.)

// Today's crafted weapons, by the 연 격 their set carries: 중국전설 금린 → 화륜옥쇄 (its own
// China prefab), 일본전설 무신 → 사성격 (4th grade), 타계 고대마령 → 귀문진상, the old
// material crafts by their stuff.
export const CRAFT_GYEOK = {
  cr_fur_weapon: 'turyeong', cr_horn_weapon: 'gwimunsan', cr_bone_weapon: 'gwimunhon', cr_ember_weapon: 'yeomryeong',
  cr_gold_weapon: 'hwaryun', cr_gold_weapon2: 'hwaryun', cr_steel_weapon: 'saseong', cr_steel_weapon2: 'saseong',
  cr_maryeong_weapon: 'gwimunsang',
  // 심판의낫: blow and heal at every step, growing (청룡참 → 연's 진청룡마령참 → 악마 심판).
  cr_judge_weapon: 'cheongryongcham', cr_judge_weapon2: 'maryeongcham', cr_judge_weapon3: 'akmasimpan', cr_judge_weapon4: 'cheongryeon',
  // The original's weapon lines (items.js): the 백제 환두대도 steps a mountain's blow, a fire god's
  // stun, the sun-and-moon curse; 브리트라한's lightning.
  cr_baekje_weapon: 'cheonbuyeon', cr_baekje_weapon2: 'hwasin', cr_baekje_weapon3: 'ilwol', cr_brit_weapon: 'nakroe',
  cr_sinsu_cheong: 'cheongrin', cr_sinsu_jujak: 'jujakbisang', cr_sinsu_baekho: 'baekmaeng', cr_sinsu_hyeonmu: 'hyeoncheorong',
};

// 용무기: 용X제N격, a blow of fixed weight that the higher steps loose more often (the original's
// 용마제일격 2,500 … 제구격 250,000, chance rising with the number), and the class's core spell
// sooner at 제구 (−35%) and 제십 (−50%); the 주술사's 용랑 and the 도사's 용겸 also lay their 주
// (방어 약화 = 저주) with it.
export const DRAGON_CORE = { warrior: ['w_frenzy'], rogue: ['r_heaven'], mage: ['m_sammae'], poet: ['p_baekho', 'p_baekho2'],
  // The seven later classes: each its signature strike of the middle 승급.
  archer: ['a_inferno'], lancer: ['l_annihil'], monk: ['mk_kyokushin'], magus: ['md_silence'], celestial: ['cl_ego'], dokkaebi: ['dk_judgment'], reaper: ['rp_crush'] };
export function dragonGyeok(cls, step) {
  const head = { warrior: '용마', rogue: '용천', mage: '용랑', poet: '용겸', archer: '용섬', lancer: '용무', monk: '용비', magus: '용화', celestial: '용주', dokkaebi: '용린', reaper: '용라' }[cls] || '용';
  const num = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'][step];
  return { name: `${head}제${num}격`, dragon: true, on: 'hit', chance: 0.04 + 0.02 * step, cd: 3, dmg: 1 + 0.6 * step,
    // (제일~제육은 극'지옥격의 보랏빛 소용돌이(g_hell_weapon)를 빌려 쓰던 것 → 모든 단계가 용의 발톱(g_pet_dragon), 2026-12-18)
    fx: 'g_pet_dragon', sizeK: step >= 7 ? 0.65 : 1, /* (102px: 제구·제십 ≈ 5칸) */ st: cls === 'mage' || cls === 'poet' ? ['curse', 4] : null,
    cdCut: step >= 10 ? 0.5 : step >= 9 ? 0.35 : 0,
    // 제칠 on, the dragon strikes the same foe again (제십 three times), the blow shared out:
    // the 용무기 is the single foe's weapon and spreads to no one.
    mech: step >= 7 ? { strikes: { n: step >= 10 ? 3 : 2, gap: 0.3, focus: true } } : null };
}

// 불멸 용무기 (sahyung.js cr_sh_dragon, 제십 위 18.2 — 옛 용무기 백의 자리): 제십의 용X제십격이 다 자란 것, 불멸용X격.
// 같은 한 적을 세 번, 핵심 기술 재사용 -50%, 조금 더 자주·세게(순위 비 (1+0.12·18.2)/(1+0.12·17.2) ≈ 1.04 위로: 피해 7 → 7.6,
// 확률 24 → 26% — 옛 백의 수치 그대로), 원작 불멸 무기의 핏빛·금빛 용(SH_TINT.bulmyeol)과 맞은 몸의 핏빛 고리.
// 제십에서 받은 사신수 각인은 그대로 따라온다(game.js applyGear). cls 없이 부르면 이름의 머리만 '용'.
const DRAGON_HEAD = { warrior: '용마', rogue: '용천', mage: '용랑', poet: '용겸', archer: '용섬', lancer: '용무', monk: '용비', magus: '용화', celestial: '용주', dokkaebi: '용린', reaper: '용라' };
export function bulmyeolGyeok(cls) {
  const g = dragonGyeok(cls, 10);
  // (맞은 몸에 허락받은 고리 시트 gx_ring을 핏빛으로: 첫 일격과 뒤 두 번 — 한 몸 크기, game.js gyLand strike가 fx2를 씀)
  return { ...g, name: `불멸${DRAGON_HEAD[cls] || '용'}격`, chance: 0.26, dmg: 7.6, tint: SH_TINT.bulmyeol, fx2: 'gx_ring', fx2K: 1.1 };
}
GYEOK.dragon_bulmyeol = bulmyeolGyeok(null);
// 용무기 백 — 특별한 아이템 (sahyung.js SAHYUNG_BAEK): 원작 GM 용X제구'백 그대로, 격도 제구의 용X제구격'백 — 같은 적을 두 번,
// 핵심 기술 재사용 -35%(제구와 같음), 제구보다 조금 세게(피해 6.4 → 6.7, 확률 22 → 23%), 흰 용·흰 고리(SH_TINT.baek).
// 용무기 줄에서 오지 않으므로 사신수 각인은 없음.
// 백 개편 (2026-12-06): 별마다 자란다(★1 17.0 → ★5 17.4) — 확률 23 → 25%, 피해 6.7 → 7.3, 핵심 기술 재사용 -35% → -50%,
// ★5는 제십의 격처럼 같은 적을 세 번이고 이름도 용X제십격'백(외형도 흰빛 제십). 제십(24%, 7, -50%) 조금 위, 불멸(26%, 7.6) 아래.
// star 없이 부르면 BAEK_STAR.of(cls)(game.js가 영웅의 별을 넣음), 그것도 없으면 ★1.
export const BAEK_STAR = { of: null };
export const BAEK_GY = { chance: [0.23, 0.005], dmg: [6.7, 0.15], cdCut: [0.35, 0.0375], top: 5 };
export function baekGyeok(cls, star = null) {
  const st = Math.max(1, Math.min(BAEK_GY.top, star || (cls && BAEK_STAR.of ? BAEK_STAR.of(cls) : 1) || 1)), n = st - 1;
  const g = dragonGyeok(cls, st >= BAEK_GY.top ? 10 : 9);
  const r = x => Math.round(x * 1000) / 1000;
  return { ...g, name: g.name + "'백", chance: r(BAEK_GY.chance[0] + BAEK_GY.chance[1] * n), dmg: r(BAEK_GY.dmg[0] + BAEK_GY.dmg[1] * n),
    cdCut: Math.round((BAEK_GY.cdCut[0] + BAEK_GY.cdCut[1] * n) * 100) / 100, tint: SH_TINT.baek, fx2: 'gx_ring', fx2K: 1.1 };
}
GYEOK.dragon_baek = baekGyeok(null, 1);

// The 용무기 at 제십 takes one 사신수 (연's 주작의/청룡의/백호의/현무의 용X제십검, items 1001119 …).
export const SINSU = {
  jujak: { name: '주작', gyeok: 'jujakbul', mat: 'sinsu_jujak' },
  cheong: { name: '청룡', gyeok: 'cheongsinsok', mat: 'sinsu_cheong' },
  baekho: { name: '백호', gyeok: 'baekgak', mat: 'sinsu_baekho' },
  hyeonmu: { name: '현무', gyeok: 'hyeongak', mat: 'sinsu_hyeonmu' },
};

// 격 계열 (2026-12-18 격 검수): 격마다 제 소리 — 그림과 같은 결(불은 불 소리, 사신수는 그 신수의 소리). game.js fireGyeok가
// 'skill_gy_<계열>'(yeon_sounds.js)을 울림. 심연판(ab_)은 본디 격의 계열, 반격(ban_)은 그 상태이상의 계열.
export const GYEOK_EL = {
  yeomryeong: 'fire', hwaryun: 'fire', hwasin: 'fire', hwasang: 'fire', fs_jujak: 'jujak', jujakbul: 'jujak', jujakbisang: 'jujak',
  noeryeong: 'thunder', nakroe: 'thunder', mabi: 'thunder', sh_eunseong: 'thunder', sh_geumseong: 'thunder', ct_cyber: 'thunder', ct_cyberh: 'thunder',
  jiryeong: 'poison', jungdok: 'poison', maengdok: 'poison',
  turyeong: 'wind', ct_rider: 'wind', ct_riderh: 'wind', giryeong: 'wood',
  bingryeong: 'ice', binggyeol: 'ice', naenggi: 'ice', ct_space: 'ice', ct_spaceh: 'ice',
  cheonbuyeon: 'impact', gijeol: 'impact', sh_hwanung6: 'impact', sh_hwanung9: 'impact', sh_hwanung6h: 'impact', sh_hwanung9h: 'impact',
  gwimunsan: 'soul', gwimunhon: 'soul', gwimunsang: 'soul', jeolmang: 'soul', honma: 'soul', sh_jinsan: 'soul', sh_jinhon: 'soul', sh_heukwol: 'soul', sh_heukwolh: 'soul',
  jiok: 'hell', saseong: 'blade', heupyeol: 'blood', sh_cheonyuk: 'blood', sh_cheonsa: 'blood', fs_hyeolgwi: 'blood',
  jeoju: 'curse', ilwol: 'curse', cheonja: 'light', taechogwang: 'light', fs_hwanin: 'light', fs_haetae: 'light',
  cheongryongcham: 'cheong', maryeongcham: 'cheong', akmasimpan: 'cheong', cheongryeon: 'cheong', cheongrin: 'cheong', cheongsinsok: 'cheong',
  baekmaeng: 'baekho', baekgak: 'baekho', hyeongak: 'hyeonmu', hyeoncheorong: 'hyeonmu', fs_yongmi: 'yong',
};
const BAN_EL = { poison: 'poison', venom: 'poison', bleed: 'blade', burn: 'fire', stun: 'impact', para: 'thunder', freeze: 'ice', curse: 'curse', despair: 'soul' };
export function gyeokEl(id) {
  if (!id) return 'blade';
  if (id.startsWith('ab_')) id = id.slice(3);
  if (GYEOK_EL[id]) return GYEOK_EL[id];
  if (id.startsWith('ban_')) return BAN_EL[id.slice(4)] || 'blade';
  if (id.startsWith('gun_')) return 'gun';
  if (id.startsWith('dragon')) return 'yong';
  return 'blade';
}
