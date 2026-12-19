// Special items and the item book (도감).
//
// Every hunting ground and every raid has three special pieces of its own — a weapon, an armor
// and a shield — that drop only there, and very rarely (about 0.03% from a plain monster, more
// from champions, leaders and bosses). A special looks like an ordinary piece of that ground's
// rank but carries the ground's name and one extra option, and counts a rank above it. They are
// what makes a conquered ground worth hunting again; the 도감 shows where each piece drops.

import { STAGES, RAIDS, CLASSES } from './data.js';
import { byClass } from './itemdefs.js';
import { GEAR, plainTiers, plainList, gearPower, lookTier, raidTier, raidOwner, settleRaidPieces, settleLateRaids, raidPlacesNamed, RAID_GEAR, V4_RAIDS, V5_RAIDS, V7_RAIDS, V8_RAIDS, V9_RAIDS, V10_RAIDS } from './avatar.js';
import { SAHYUNG, SAHYUNG_BAEK, SAHYUNG_AURA, sahyungNames } from './sahyung.js';
export { SAHYUNG, SAHYUNG_AURA, SAHYUNG_TIER, SAHYUNG_BAEK, BAEK_TOP } from './sahyung.js';
import { CITY, CITY_GUN_FIX, CITY_GROUNDS, cityNames } from './city.js';
export { CITY, CITY_TIER, CITY_GROUNDS, CITY_ROLES } from './city.js';
import { SOURCE_GYEOK, CRAFT_GYEOK, LATE_SOURCE_GYEOK, NEW_GEAR_GYEOK, NEW_GEAR_TIER } from './gyeok.js';
import { ARMORY, NAMED_OF } from './armory.js';
import { CHEONG_WORN } from './warperks.js';
import { CAPES, capeNames } from './capes.js';
import { REGION, REGION_COLOR, regionNames } from './region.js';
import { EGG, EGG_SIG, EGG_AURA } from './egg.js';
import { OLDB, OLDB_HINT, OLDB_COLOR } from './oldbaram.js';
import { BOSS_ITEMS, BOSS_GEAR, BOSS_BASE, BOSS_GEAR_TIER, bossLayer, BOSS_OPTS } from './bossgear.js';
import { CHAMP_GEAR, champNames } from './champgear.js';
export { CHAMP_GEAR, CHAMP_TIER, CHAMP_STAR_COST } from './champgear.js';
export { EGG, EGG_SIG, EGG_COLLAB, EGG_FLASHY } from './egg.js';
export { BOSS_GEAR, BOSS_ITEMS, BOSS_ITEM_OF, BOSS_DROP, BOSS_GEAR_TIER, bossSigText, bossLayer, bossIconKey, BOSS_OPTS, bossOptLines, bossOptSum } from './bossgear.js';
export { OLDB, OLDB_OF, OLDB_DENS, OLDB_TIER, OLDB_HINT, OLDB_COLOR, OLDB_ICONS, oldbCount } from './oldbaram.js';
export { REGION, REGION_TIER, INDIA_GROUNDS, SILLA_GROUNDS } from './region.js';
import { MYEONGPUM, myeongpumNames, DM_SINGAP } from './myeongpum.js';
import { HELMS, HELMS_LATE, helmNames } from './helms.js';
import { ROUTES, ROUTE_WEAPONS, routeWeaponNames } from './routes.js';
export { ROUTES, ROUTE_WEAPONS, ROUTE_TIER, ROUTE_SET } from './routes.js';
import { HERO_WEAPONS } from './heroline.js';
export { HERO_LINE, HERO_STEP, HERO_WEAPONS } from './heroline.js';
export { HELMS, HELMS_LATE, HELM_TIER } from './helms.js';
import { SP_LOOK, RAID_LOOK } from './splook.js';
import { CRAFT_TINT_ADD, PLAIN_LOOK_ADD } from './splook_add.js'; // (등급별 외형 사다리: 같은 그림을 쓰던 조합 장비와 진품의 색)
export { MUSIN_SET, musinSetOf } from './armory.js';

// The name each source gives its specials.
const PREFIX = {
  novice: '다람쥐의', rat: '서생원의', snake: '구렁이의', deer: '광록의', pig: '홍돼지의', bear: '진웅의',
  fox: '구미호의', haunt: '원혼의', goblin: '도깨비의', bandit: '산적왕의', japan: '왜구의', sea: '용궁의',
  island: '환상의', volcano: '불꽃의', rabbit: '토끼 대왕의', bigsnake: '이무기의', bearman: '곰인의', mantis: '사마귀의',
  skull: '해골왕의', steppe: '초원의', yogoe: '요괴왕의', palace: '용왕의', royal: '왕궁의',
  raid_boar: '멧돼지왕의', raid_tiger: '산군의', raid_goblin: '대장의', raid_hydra: '삼두룡의',
  raid_sorcerer: '흑술사의', raid_sea: '해왕의', raid_fire: '화령의',
  hwagwa: '화과산의', murim: '무림의', musin: '무신의', deepsea: '심해의', kirin: '기린의', tagye: '타계의',
  raid_wukong: '제천대성의', raid_musin: '태염무신의', raid_brit: '브리트라의',
  raid_gwoe: '괴력난신의', raid_varuna: '바루나의', raid_agni: '아그니의', raid_airavata: '아이라바타의',
  wolf: '만월의', reef: '암초의', wreck: '난파선의', greatwall: '장성의', qin: '토우의', gogyun: '고균도의', spidercave: '지주의',
  gareung: '가릉도의', pokyeom: '폭염도의', baekdu: '백두의', baekdu2: '요괴목의', baekdu3: '기룡의', baekdu4: '선인의',
  hanbing: '한빙의', geohae: '거해의', zud: '고원의', zud2: '주술사의', sandolim: '협곡의', fallforest: '몰락의', jagwi: '자귀의',
  oldaram: '섬망의', haya: '하야의', lobi: '세암의', aram: '황무지의', ancient: '도성의',
  hwatang: '화탕의', cheolsang: '철상의', abyss: '묘지의', abyss2: '고통의', abyss3: '혼돈의', abyss4: '세계석의', cow: '음매의',
  raid_hell: '대적의', raid_heaven: '선계의',
  haewol: '은월의', sahwido: '모래악어의', raid_yonggung: '불가살의',
  sh_rift: '도올의', sh_beach: '궁기의', sh_grave: '도철의', sh_afterlife: '혼돈의', raid_sahyung: '사흉의', raid_asura: '아수라의', raid_amheuk: '암흑왕의',
  ct_outskirts: '외곽의', ct_ruins: '폐허의', ct_front: '전장의', ct_downtown: '이계의',
  ab_chapel: '예배당의', ab_dungeon: '감옥의', ab_cathedral: '대성당의', raid_abyss: '제단의',
  raid_igye: '군주의',
  // (2026-12-05 도감 'undefined': 천축, 서라벌 사냥터의 진품 이름)
  in_oasis: '샘골의', in_naga: '나가의', in_deva: '수미산의', sr_toham: '토함산의', sr_hwangnyong: '황룡의', sr_wolseong: '월성의',
  cl_moon: '검귀의', cl_fang: '견귀의', cl_curse: '저주왕의', raid_gumiho: '봉인진의', // 풍문의 땅과 레이드 (2026-12-14)
  bg_strange: '오로치의', bg_black: '조로구모의', bg_bizarre: '진오로치의', bg_soulsea: '영혼바다의', raid_otake: '명검의', raid_choou: '여황의', in_sandstorm: '모래폭풍의', in_svarga: '스바르가의', in_shiva: '시바의', raid_vasuki: '바수키의', raid_jiju: '여왕지주의', raid_yongma: '용마의', raid_suhwa: '늑대왕의', raid_cheongrin: '청린의', raid_svarga: '수호천의', // 새 레이드 (2026-12-19)
  // 백귀야행, 천축 깊은 곳
};

// The extra options, in turn. Each special has one.
export const OPTIONS = [
  { id: 'power', text: '공격력 +15%' },
  { id: 'life', text: '체력 +40' },
  { id: 'speed', text: '이동 속도 +10%' },
  { id: 'haste', text: '기술 재사용 -8%' },
  { id: 'regen', text: '체력 회복 +0.5%/초' },
  { id: 'mana', text: '마력 회복 +30%' },
  { id: 'magnet', text: '줍는 거리 +1칸' },
  { id: 'guard', text: '방어 +3' },
  { id: 'boss', text: '보스와 우두머리에게 피해 +25%' },
];

const KINDS = ['weapon', 'armor', 'shield'];
// 장비 등급 체계 (2026-12-09, 사용자 "장비를 최대 20등급까지 맞추고 … 장비 등급 체계 정리"): 0 ~ 20등급, 다섯 부위 모두 꼭대기 20
// (불멸 용무기 ★5, 패자황금갑주·수호신의보관·파멸: 브리트라방패·가릉빈가의날개 ★5). 등급대 이름은 장비 창에 등급 옆으로.
//   일반 0~4.9 (첫 사냥터·초반 레이드) · 고급 5~9.9 (중반 사냥터·레이드 투구) · 희귀 10~13.9 (용무기 제일·조합·중반 레이드 진품)
//   · 영웅 14~16.9 (사흉수·이계·천축·서라벌·심연 고유·용무기 제칠~제십) · 전설 17~18.9 (늦은 레이드 진품 ★5·명품의·이름난 장비 위쪽
//     ·끝판 갈래 한 벌 18, routes.js) · 신화 19~20 (피의 제단의 이름난 장비·패자의 황금·가릉빈가의날개·불멸 용무기 ★4~5)
// (2026-12-15) 등급 위에 단련 +1 ~ +15 (enhance.js): 꼭대기까지 남은 만큼 오름 — 18등급 ★5 +15가 20.2, 20등급 +15가 20.6.
export const GRADE_MAX = 20;
export const GRADE_BANDS = [[19, '신화', '#e0389a'], [17, '전설', '#e07a10'], [14, '영웅', '#9a40d0'], [10, '희귀', '#2f6fd0'], [5, '고급', '#2f9a40'], [0, '일반', '#6a6a6a']];
/** A rank's band: [from, name, colour]. */
export const gradeBand = r => GRADE_BANDS.find(b => r >= b[0] - 1e-6) || GRADE_BANDS[GRADE_BANDS.length - 1];
/** 장비 그림의 등급 테두리 (2026-12-15, 사용자 "장비 등급별로 아이콘 색상 테두리가 있으면 좋을거 같아. 타게임들처럼"): 그 등급대의 class
 *  (' gf gf0' 일반 … ' gf gf5' 신화, index.html .gf). 등급이 없으면(r < 0, 숫자 아님) '' — 코디·신발·재료는 테두리 없음. */
export const gradeFrame = r => (typeof r === 'number' && r >= 0 ? ` gf gf${GRADE_BANDS.length - 1 - GRADE_BANDS.indexOf(gradeBand(r))}` : '');
export const KIND_NAME = { weapon: '무기', armor: '갑옷', shield: '방패', helmet: '투구', cape: '망토', boots: '신발' }; // (신발: 도감의 신발 칸, 2026-12-18)

/** Every special: id, where it drops, its kind and option. */
export const SPECIALS = [];
// The 대격변 places (v2) come last, so the older specials keep the options they had.
// 연's own grounds (v3) after those, for the same reason; 하월·사휘도·신 용궁 탑 (v4, 2026-11-28) after every v3 one.
const era = s => (s.v12 ? 11 : s.v11 ? 10 : s.v10 ? 9 : s.v9 ? 8 : s.v8 ? 7 : s.v7 ? 6 : s.v6 ? 5 : s.v5 ? 4 : s.v4 ? 3 : s.v3 ? 2 : s.v2 ? 1 : 0); // (v5: 사흉수 확장, 모든 v4 뒤)
const SOURCES = [...STAGES.map((s, i) => ({ id: s.id, name: s.name, i: s.level !== undefined ? s.level : i, raid: false, v2: s.v2, v3: s.v3, v4: s.v4, v5: s.v5, v6: s.v6, v7: s.v7, v8: s.v8, v10: s.v10, v11: s.v11, v12: s.v12 })),
  ...RAIDS.map(r => ({ id: r.id, name: r.name.replace(' 레이드', ''), i: r.level, raid: true, v2: r.v2, v3: r.v3, v4: r.v4, v5: r.v5, v7: r.v7, v9: r.v9, v10: r.v10, v11: r.v11, v12: r.v12 }))] // (v9: 이계의 문 레이드, 2026-12-05 — last of all, after 천축·서라벌's v8: no older special's option moves)
  .sort((a, b) => era(a) - era(b));
SOURCES.forEach((src, n) => KINDS.forEach((kind, k) => {
  // A boss's specials carry its nature (gyeok.js SOURCE_GYEOK): the weapon its 격, the armour
  // an answer in its status when struck, the shield a ward against that status.
  // (나중에 열린 땅·레이드: LATE_SOURCE_GYEOK — 스페셜만, 보스가 거는 상태이상은 없음)
  const sg = SOURCE_GYEOK[src.id] || LATE_SOURCE_GYEOK[src.id];
  const gy = !sg ? null : kind === 'weapon' ? sg.weapon : kind === 'armor' ? 'ban_' + sg.st : null;
  SPECIALS.push({ id: `${src.id}:${kind}`, src: src.id, srcName: src.raid ? `${src.name} 레이드` : src.name, raid: src.raid,
    kind, opt: OPTIONS[(n * 3 + k) % OPTIONS.length], rank: src.i, gyeok: gy, ward: kind === 'shield' && sg ? sg.st : null });
}));
export const SPECIAL_PREFIX = PREFIX; // (game.js 출처 세트 이름)
export const SPECIAL = Object.fromEntries(SPECIALS.map(s => [s.id, s]));
// 보스 진품의 제 모습 (splook.js SP_LOOK): 연의 장비 하나를 바탕으로 (base: 그림과 입은 모습, lookName: 이름), 그림이 모자란 칸은
// 그 장비를 색 바꿔 (tint: SP_TINT의 몇 번째, 이름 앞에 그 색 이름). 한 직업의 도감 안에서 서로 다른 장비가 같은 그림을 쓰지 않게. id는 그대로.
/** 색 바꾼 진품, 레이드 장비의 색 (game.js dressedSheet, pal '#rrggbb')과 그 이름. */
// (2026-12-18: 뒤 넷은 늦은 진품이 여섯 색을 다 쓴 파천 무기 줄에)
export const SP_TINT = ['#d8402e', '#3f7fe6', '#3fb85c', '#e8b030', '#a050e0', '#2fbcb4', '#dfe6ee', '#e8762a', '#e070a8', '#3c3448'];
export const SP_TINT_NAME = ['붉은', '푸른', '초록', '금빛', '보랏빛', '청록', '은빛', '주홍', '분홍', '먹빛'];
const lookEntryName = e => (e[2] !== undefined ? `${SP_TINT_NAME[e[2] % SP_TINT_NAME.length]} ${e[1]}` : e[1]);
for (const sp of SPECIALS) {
  const l = SP_LOOK[sp.id];
  if (!l) continue;
  const per = Array.isArray(l) ? Object.fromEntries(CLASSES.map(c => [c.id, l])) : l;
  for (const [c, e] of Object.entries(per)) {
    (sp.base = sp.base || {})[c] = [e[0]];
    (sp.lookName = sp.lookName || {})[c] = lookEntryName(e);
    if (e[2] !== undefined) (sp.tint = sp.tint || {})[c] = e[2];
  }
}

/** The ordinary piece a special is made on, for a class: the raid's own piece, or the line's
 *  piece of the ground's rank. */
export function specialBase(sp, cls) {
  if (sp.craft) {
    const look = typeof sp.craft.look === 'string' ? sp.craft.look : sp.craft.look[cls];
    const t = lookTier(cls, sp.kind, look);
    // (심판의낫류는 원작에서 직업 제한 없는 공용 무기 — 사용자 2026-11-23. 낫 그림이 없는 직업은 그 직업의 가장 높은
    // 무기 모양으로 든다; 휘두르는 동작은 모두 같다)
    if (t < 0 && sp.craft.judge && GEAR[cls] && GEAR[cls][sp.kind]) return GEAR[cls][sp.kind].length - 1;
    return t;
  }
  if (sp.raid) {
    return raidTier(sp.src, cls, sp.kind); // -1: a raid's shield, for a class with none
  }
  // Its own look where the boss has one in this class's line (a fox's 칠지도, a skull's 참마도).
  const sg = SOURCE_GYEOK[sp.src];
  if (sg && sg.looks) {
    const name = sp.kind === 'weapon' ? sg.looks[['warrior', 'rogue', 'mage', 'poet'].indexOf(cls)] : sg.looks[sp.kind === 'armor' ? 4 : 5];
    const at = name ? GEAR[cls][sp.kind].indexOf(name) : -1;
    if (at >= 0) return at;
  }
  return rankBase(sp, cls);
}
/** The grounds' piece of a source's rank in a class's line. A class whose plain line of this kind
 *  is all crafted looks (the 주술사's shields) takes the line as it stands, so the special still has
 *  a base, a name and a picture. */
function rankBase(sp, cls) {
  let list = plainList(cls, sp.kind);
  if (!list.length) list = GEAR[cls][sp.kind].map((n, i) => i);
  return list[Math.min(list.length - 1, Math.floor(sp.rank / 3) + 1)];
}

export function specialName(sp, cls) {
  if (sp.craft) return typeof sp.craft.name === 'string' ? sp.craft.name : sp.craft.name[cls];
  if (sp.rarity) return abyssName(sp, cls);
  if (sp.lookName && sp.lookName[cls]) return `${PREFIX[sp.src]} ${sp.lookName[cls]}`;
  return `${PREFIX[sp.src]} ${GEAR[cls][sp.kind][specialBase(sp, cls)]}`;
}

// ---- special rank tuning (retune here; README "장비 티어") ----
// A boss's special is a find, not the end of the road. Its rank: its base piece's +1 (+0.5 with a 격
// or a ward), at most `cap` at ★1 and `top` with its stars. A weapon's 공격력 option (×1.15) is worth
// some three ranks at the top (1 + 0.12 × 13.5 = 2.62, ×1.15 = 3.01, rank 16.8's), so a weapon that
// carries one is capped `powerEdge` lower. Weapons: 14.5 (×2.74) at ★1, 16 (×2.92) at ★5, under the
// 사신수 (15, ★5 17) and the 용무기 제십 (17.2, ×3.06); with 공격력 11.5 (×2.74) / 13 (×2.94).
// (Before: 15 / 13.5 at ★1 with no top: 아이라바타's bow at ★5 struck ×3.29, over the 용무기 제십.)
// Armour, shields, helmets and capes: 15 / 17 (아이라바타's plain armour is 14 already).
// (2차 점검 2026-12-12: 장비 곡선이 1.1^등급이 된 뒤로 공격력 ×1.15는 한 등급 반 값인데 세 등급을 깎아, 바수키·아이라바타 진품이 그 레이드의
//  일반 무기보다 13~23% 약했다 → 0.6. 사냥터 L35부터의 진품은 그 레벨 레이드보다 0.8 아래로, 상한도 레이드처럼 오름)
export const SPECIAL_RANK = { weapon: { cap: 14.5, top: 16 }, other: { cap: 15, top: 17 }, powerEdge: 0.6 };
export const LATE_SPECIAL = { from: 16, under: 2, deep: 35, deepUnder: 0.8 };
// 레이드 장비 재정렬 (2026-12-08, 사용자 "레이드 장비는 너무 약해서 사실상 볼일이 없는 상태"): every raid's 진품 from 아그니 (L17) to
// 심연 (L34) stood at the same cap — a weapon 14.5 / ★5 16, under every late craft (명품의 16.8, 사흉 16.2~18.2, 불멸 용무기 18.2).
// Past RAID_LATE.from a raid's 진품 caps climb with its level (weapon +0.11, the rest +0.09 a level): 심연's weapon 16.5 / ★5 18,
// its armour 16.6 / ★5 18.6 — a late raid's find worth wearing, still under the 불멸 용무기 and the 명품의 at ★5. The raid crafts
// (레이드 투구·방패·망토) of those raids climb the same way (raidCraftUp).
export const RAID_LATE = { from: 16, weapon: 0.11, other: 0.09 };
const raidLateUp = (kind, lvl) => Math.max(0, (lvl || 0) - RAID_LATE.from) * (kind === 'weapon' ? RAID_LATE.weapon : RAID_LATE.other);
function specialCaps(sp) {
  const c = SPECIAL_RANK[sp.kind === 'weapon' ? 'weapon' : 'other'];
  const cut = sp.kind === 'weapon' && (sp.opts || [sp.opt && sp.opt.id]).includes('power') ? SPECIAL_RANK.powerEdge : 0;
  const up = sp.raid || sp.rank >= LATE_SPECIAL.deep ? raidLateUp(sp.kind, sp.rank) : 0;
  return { cap: c.cap - cut + up, top: c.top - cut + up };
}
/** A special counts a rank above its base, and half a rank more for a 격 or a ward. */
export function specialPower(sp, cls) {
  // (gyIn: 격을 넣어 짠 사다리 값 — 사흉수·이계의 도시 장비, 신규 장비 격 2026-11-28: 격의 반 등급이 pow 안에 있음)
  if (sp.craft) return sp.craft.pow + (sp.gyeok && !sp.craft.gyIn ? 0.5 : 0);
  if (sp.rarity) return abyssPower(sp.rank) + RARITY[sp.rarity].pow + (sp.taecho ? TAECHO_EDGE.pow : 0);
  // The base it counts on: its look's place when that is a grounds' piece or a raid's. A look that
  // is only a crafted piece's (해골갑옷, 거울방패 …, added to every line by the smith's recipes) has
  // no rank of its own: the grounds' piece of the source's rank counts. (By the look's raw place in
  // the line, a 원혼 armour of rank 7 counted 15, more than any armour, above the 현무불괴갑.)
  // A ground boss's look that is a raid's piece (원혼's 주술방패, 괴력난신's) counts no more than a raid
  // of the ground's own level gives (it counted the raid's: a rank-7 ground's shield 12.5).
  let t = specialBase(sp, cls);
  if (!sp.raid && t >= 0 && !plainList(cls, sp.kind).includes(t) && !raidOwner(cls, sp.kind, t)) t = rankBase(sp, cls);
  let base = gearPower(cls, sp.kind, t);
  if (!sp.raid && raidOwner(cls, sp.kind, t)) base = Math.min(base, Math.max(gearPower(cls, sp.kind, rankBase(sp, cls)), raidPowAt(sp.rank)));
  // 무기 드랍처 점검 (2026-11-28): past the grounds' own line (L16 up: 지옥 앞, 지옥·하늘 아래, 심연) every ground's special
  // counted the line's last piece (파천비창 6 → 7.5), under the raids of its level by 5~7 ranks: twenty-two grounds whose
  // finds nobody wore. There a ground's special counts LATE_SPECIAL under the strongest raid of its level (L19~26: 12 → 13~13.5).
  // (체계 정렬 2026-12-18: 그 레벨 이하 가장 센 레이드로 재니 L18~L28 사냥터 열여섯 곳의 진품이 모두 13.5 — 열 레벨 동안 새 사냥터의 진품이 앞 사냥터의 것과
  //  같았다. 이제 앞뒤 레이드 사이를 레벨로 나눠(raidPowLerp) 깊은 땅일수록 조금씩 높게)
  if (!sp.raid && sp.rank >= LATE_SPECIAL.from) base = Math.max(base, raidPowLerp(sp.rank) - (sp.rank >= LATE_SPECIAL.deep ? LATE_SPECIAL.deepUnder : LATE_SPECIAL.under));
  // (레이드 장비 재정렬: a late raid's 진품 at its raised cap — its base piece no longer holds it under: RAID_LATE)
  if (sp.raid && sp.rank > RAID_LATE.from) base = Math.max(base, specialCaps(sp).cap);
  return Math.min(specialCaps(sp).cap, base + 1 + (sp.gyeok || sp.ward ? 0.5 : 0));
}
/** raidPowAt between raids: from the strongest raid at or below the level toward the next stronger one above, by level (사냥터 진품의 사다리). */
function raidPowLerp(level) {
  const lo = raidPowAt(level);
  const up = RAIDS.filter(r => r.level > level && RAID_GEAR[r.id] && RAID_GEAR[r.id].pow > lo).sort((a, b) => a.level - b.level)[0];
  if (!up) return lo;
  const from = Math.max(...RAIDS.filter(r => r.level <= level && RAID_GEAR[r.id] && RAID_GEAR[r.id].pow >= lo).map(r => r.level), 0);
  return lo + (RAID_GEAR[up.id].pow - lo) * Math.max(0, level - from) / Math.max(1, up.level - from);
}
/** The set power of the strongest raid of a level or below (0 below the first). */
function raidPowAt(level) {
  return RAIDS.filter(r => r.level <= level && RAID_GEAR[r.id]).reduce((m, r) => Math.max(m, RAID_GEAR[r.id].pow), 0);
}
/** A piece's rank worn at a star: half a rank a star; a boss's find no further than its top. */
export function specialRank(sp, cls, star = 1) {
  // (the 사신수 지존's weapons a little a star: SINSU_STAR; a one-step piece has no stars: craft.stars)
  // (무기 등급 재점검 2026-11-29: 심연 고유·태초는 최종 무기 — 별 하나 ABYSS_STAR. 반 등급씩이던 때 가장 깊은 층 ★5가 15.8에 공격력 옵션
  // ×1.15로 ×3.33, 용무기 제십(×3.06)·사흉 3단(×3.14)을 넘었다)
  const step = sp.craft && sp.craft.starStep ? sp.craft.starStep : sp.craft && sp.craft.sinsu && sp.kind === 'weapon' ? SINSU_STAR : sp.rarity ? ABYSS_STAR : 0.5; // (starStep: 사흉수 장비)
  const r = specialPower(sp, cls) + step * (Math.min(Math.max(1, star), sp.craft && sp.craft.stars || 99) - 1);
  return sp.craft || sp.rarity ? r : Math.min(specialCaps(sp).top, r);
}

/** Where an ordinary tier drops: the grounds whose rank (with luck and a boss's +1) reach it. */
export function tierSources(cls, kind, tier) {
  const list = plainList(cls, kind), top = list.length - 1;
  tier = list.indexOf(tier);
  if (tier < 0) return [];
  return STAGES.filter((s, i) => {
    const lv = s.level !== undefined ? s.level : i;
    const lo = Math.min(top, Math.floor(lv / 3)), hi = Math.min(top, Math.floor(lv / 3) + 2);
    return tier >= lo && tier <= hi;
  }).map(s => s.name);
}

/** The raid an ordinary-looking piece belongs to, if any. */
export function raidOf(cls, kind, tier) {
  const id = raidOwner(cls, kind, tier);
  return id ? RAIDS.find(r => r.id === id) : null;
}

// Materials for the smith's 조합: dropped by the grounds and raids of their kind.
// icon: the old client's item icon (or st:<name>, 연's own from the HUD); yeon: 연's own item whose
// inventory icon is shown instead where the build has it (tools/fetch_icons.py cuts and normalises
// it; game.js matIcon) — the very item where 연 has it (용의비늘, 여의주, 순수의 강철, 은나무가지),
// else 연's nearest of that name and nature (가죽, 해골의 뼈, 조화의 기운, 영혼의 파편, 표신궁
// 고문서, 불씨의 흔적 조각 for the 겁화, 은나무잎, 용천의 비늘 for the 청룡's, 빈 거북 등딱지 for
// the 현무's). 도깨비 탈, 불씨 단지, 백옥, 금린, 은나무 파편 keep the old icons, which already match.
export const MATS = {
  fur: { name: '짐승 가죽', icon: 'm_fur', yeon: 50000003, from: ['deer', 'bear', 'bearman', 'steppe', 'raid_boar', 'raid_tiger', 'hwagwa', 'wolf', 'baekdu', 'baekdu2', 'zud'] },
  horn: { name: '도깨비 탈', icon: 'm_horn', from: ['goblin', 'yogoe', 'raid_goblin', 'hwagwa'] },
  bone: { name: '해골 조각', icon: 'm_bone', yeon: 406062, from: ['haunt', 'skull', 'raid_sorcerer', 'tagye', 'reef', 'wreck', 'greatwall'] },
  ember: { name: '불씨 단지', icon: 'm_ember', from: ['volcano', 'raid_fire', 'raid_agni', 'pokyeom', 'hwatang'] },
  jade: { name: '백옥', icon: 'm_jade', from: ['island', 'palace', 'royal', 'kirin', 'raid_airavata', 'gogyun', 'gareung', 'haewol'] },
  scale: { name: '용의 비늘', icon: 'gem2', yeon: 50000962, from: ['bigsnake', 'sea', 'palace', 'raid_hydra', 'raid_sea', 'deepsea', 'raid_varuna', 'reef', 'wreck'] },
  pearl: { name: '여의주', icon: 'gem4', yeon: 50000719, from: ['raid_hydra', 'palace', 'deepsea', 'raid_varuna', 'raid_yonggung'] },
  // Today's client's materials, as its smith asks for them: 금린 for the 중국전설 set, 순수의 강철
  // for the 일본전설 set, 조화의 정수 for the 용 set, 거마족의 영혼석 for 고대마령, a 제작 고문서
  // for every legendary piece, 겁화의 파편 for their stars, and the 은나무 파편·조각·가지 that
  // raise the 용무기 from 제일 to 제십.
  gold: { name: '금린', icon: 'm_gold', from: ['palace', 'royal', 'raid_tiger', 'raid_goblin', 'hwagwa', 'kirin', 'raid_wukong', 'raid_airavata', 'greatwall', 'qin', 'haya', 'sahwido'] },
  steel: { name: '순수의 강철', icon: 'm_steel', yeon: 50000606, from: ['volcano', 'japan', 'raid_sorcerer', 'raid_sea', 'raid_fire', 'musin', 'murim', 'raid_musin', 'raid_agni', 'wolf', 'ancient'] },
  essence: { name: '조화의 정수', icon: 'm_essence', yeon: 21119, from: ['raid_hydra', 'raid_sea', 'raid_fire', 'deepsea', 'kirin', 'raid_brit', 'raid_varuna', 'raid_agni', 'raid_airavata', 'baekdu4', 'hanbing', 'lobi', 'aram', 'ancient', 'cheolsang', 'abyss', 'abyss2', 'abyss3', 'abyss4', 'cow', 'raid_hell', 'raid_heaven', 'raid_yonggung'] },
  soul: { name: '거마족의 영혼석', icon: 'm_soul', yeon: 509043, from: ['skull', 'yogoe', 'raid_sorcerer', 'tagye', 'raid_brit', 'raid_gwoe', 'geohae', 'hanbing', 'oldaram', 'jagwi', 'hwatang', 'cheolsang', 'abyss', 'abyss2', 'abyss3', 'abyss4', 'raid_hell'] },
  scroll: { name: '제작 고문서', icon: 'm_scroll', yeon: 50000607, from: ['raid_boar', 'raid_tiger', 'raid_goblin', 'raid_hydra', 'raid_sorcerer', 'raid_sea', 'raid_fire', 'raid_wukong', 'raid_musin', 'raid_brit', 'raid_varuna', 'raid_agni', 'raid_airavata', 'raid_gwoe', 'raid_hell', 'raid_heaven', 'raid_yonggung'] },
  kalpa: { name: '겁화의 파편', icon: 'm_kalpa', yeon: 12005, from: ['volcano', 'palace', 'royal', 'raid_boar', 'raid_tiger', 'raid_goblin', 'raid_hydra', 'raid_sorcerer', 'raid_sea', 'raid_fire', 'hwagwa', 'murim', 'musin', 'deepsea', 'kirin', 'tagye', 'raid_wukong', 'raid_musin', 'raid_brit', 'raid_varuna', 'raid_agni', 'raid_airavata', 'raid_gwoe', 'wreck', 'greatwall', 'qin', 'gogyun', 'spidercave', 'gareung', 'pokyeom', 'baekdu', 'baekdu2', 'baekdu3', 'baekdu4', 'hanbing', 'geohae', 'zud', 'zud2', 'sandolim', 'fallforest', 'jagwi', 'oldaram', 'haya', 'lobi', 'aram', 'ancient', 'hwatang', 'cheolsang', 'abyss', 'abyss2', 'abyss3', 'abyss4', 'cow', 'raid_hell', 'raid_heaven', 'haewol', 'sahwido', 'raid_yonggung'] },
  silver1: { name: '은나무 파편', icon: 'm_silver1', from: ['sea', 'island', 'volcano', 'palace', 'royal', 'raid_boar', 'raid_tiger', 'raid_goblin', 'raid_hydra', 'raid_sorcerer', 'raid_sea', 'raid_fire', 'hwagwa', 'murim', 'musin', 'deepsea', 'kirin', 'tagye', 'raid_wukong', 'raid_musin', 'raid_brit', 'raid_varuna', 'raid_agni', 'raid_airavata', 'raid_gwoe', 'wolf', 'reef', 'wreck', 'greatwall', 'qin', 'gogyun', 'spidercave', 'gareung', 'pokyeom', 'baekdu', 'baekdu2', 'baekdu3', 'baekdu4', 'hanbing', 'geohae', 'zud', 'zud2', 'sandolim', 'fallforest', 'jagwi', 'oldaram', 'haya', 'lobi', 'aram', 'ancient', 'hwatang', 'cheolsang', 'abyss', 'abyss2', 'abyss3', 'abyss4', 'cow', 'raid_hell', 'raid_heaven', 'haewol', 'sahwido', 'raid_yonggung'] },
  silver2: { name: '은나무 조각', icon: 'm_silver2', yeon: 407099, from: ['raid_hydra', 'raid_sorcerer', 'raid_sea', 'raid_fire', 'kirin', 'tagye', 'raid_wukong', 'raid_musin', 'raid_brit', 'raid_varuna', 'raid_agni', 'raid_airavata', 'raid_gwoe', 'baekdu4', 'hanbing', 'geohae', 'zud', 'zud2', 'sandolim', 'fallforest', 'jagwi', 'oldaram', 'haya', 'lobi', 'aram', 'ancient', 'hwatang', 'cheolsang', 'abyss', 'abyss2', 'abyss3', 'abyss4', 'cow', 'raid_hell', 'raid_heaven', 'haewol', 'sahwido', 'raid_yonggung'] },
  // The 사신수's 성물 (the original's 신수현신공성전: four of a 신수 make its 지존 piece; 연 keeps
  // 주작혈안 and 백호광안 among its items, whose icons these are). Each from its 신수's own raid at
  // the end of the 대격변 (SINSU_GATE: 청룡 바루나 L15, 현무 해왕 L11 and 바루나, 주작 아그니 L17,
  // 백호 아이라바타 L18); the earlier raids of the same nature (산군, 삼두룡, 화령) only a taste, one
  // now and then (sinsuCount), and the 문파대항전's only once the gate is down (war.js).
  sinsu_jujak: { name: '주작혈안', icon: 'st:mat_jujak', from: ['raid_fire', 'raid_agni'] },
  sinsu_baekho: { name: '백호광안', icon: 'st:mat_baekho', from: ['raid_tiger', 'raid_airavata'] },
  sinsu_cheong: { name: '청룡의 비늘', icon: 'gem1', yeon: 407101, from: ['raid_varuna', 'raid_hydra'] },
  sinsu_hyeonmu: { name: '현무의 등딱지', icon: 'gem3', yeon: 406243, from: ['raid_sea', 'raid_varuna'] },
  // 은나무 가지 (the 용무기's 제십): from the last raids and the 끝없는 지옥 only (was 삼두룡 L7 up).
  silver3: { name: '은나무 가지', icon: 'm_silver3', yeon: 407072, from: ['raid_agni', 'raid_airavata', 'abyss', 'abyss2', 'abyss3', 'abyss4', 'raid_hell', 'raid_heaven', 'raid_yonggung'] },
  // 지하국대적 레이드's own: 연's 회한옥'심 (the sinners' jade of regret 연 spends on 극'청룡
  // 심판의낫's awakening), what 군주 청룡 심판의낫 becomes 악마 심판의낫 with (JUDGE_CRAFTS).
  hoehan: { name: "회한옥'심", icon: 'm_soul', yeon: 50001035, from: ['raid_hell'] },
  // 선계 레이드's own: 연's 선계의 기운, the light the 용무기 제십 is dressed in (천상 각성: HEAVEN_DRESS).
  seongi: { name: '선계의 기운', icon: 'm_essence', yeon: 303, from: ['raid_heaven'] },
  // 신 용궁 탑 레이드's own (2026-11-28): 연's 기묘한진주 (Item_50000736, its icon), for the 해군 제독 망토 (armory.js).
  jinju: { name: '기묘한 진주', icon: 'gem4', yeon: 50000736, from: ['raid_yonggung'] },
  // 사흉수 확장 (2026-11-28): 사흉의 혈정(사흉수의 땅 넷과 사흉수 레이드의 보스·우두머리)과 암흑의 결정(아수라·암흑왕 레이드) —
  // 사흉수 장비(sahyung.js)의 재료. 보스 하나에 둘셋(matCount), 우두머리 셋에 하나.
  hyeoljeong: { name: '사흉의 혈정', icon: 'm_ember', yeon: 509031, from: ['sh_rift', 'sh_beach', 'sh_grave', 'sh_afterlife', 'raid_sahyung'] },
  amgyeol: { name: '암흑의 결정', icon: 'm_soul', yeon: 509037, from: ['raid_asura', 'raid_amheuk'] },
  // 이계의 도시 (2026-11-28, city.js): 이계의 부품 — 현대 방어구의 재료, 그 땅 넷의 보스·우두머리(사흉의 혈정과 같은 몫)
  igye: { name: '이계의 부품', icon: 'm_steel', yeon: 803760, from: ['ct_outskirts', 'ct_ruins', 'ct_front', 'ct_downtown', 'raid_igye'] },
  // 이계의 문 레이드 (2026-12-05)'s own: 이계의 핵, for the 다크 임페리얼 날개 (armory.js)
  igyecore: { name: '이계의 핵', icon: 'm_soul', from: ['raid_igye'] },
  // 천축과 서라벌 (2026-12-05, region.js): 그 장비의 재료 — 땅 셋의 보스 하나에 하나둘, 우두머리 여섯에 하나(사흉의 혈정의 사냥터 몫과 같음).
  // 그림은 연 아이템(영혼 비늘, 금관총 금반지: tools/fetch_icons.py mats → ymat_add)
  naga: { name: '나가의 비늘', icon: 'gem1', yeon: 56046, from: ['in_oasis', 'in_naga', 'in_deva', 'in_sandstorm', 'in_svarga', 'in_shiva'] },
  geumgwan: { name: '금관총 금반지', icon: 'm_gold', yeon: 5075, from: ['sr_toham', 'sr_hwangnyong', 'sr_wolseong'] },
};
// 사흉수 확장: 그 땅 넷과 레이드 셋도 늘 쓰는 재료(겁화·은나무 파편·조각·조화의 정수)를, 레이드는 고문서·은나무 가지·여의주(용무기 백)를.
{
  const SH = ['sh_rift', 'sh_beach', 'sh_grave', 'sh_afterlife'], SHR = ['raid_sahyung', 'raid_asura', 'raid_amheuk'];
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence']) MATS[id].from.push(...SH, ...SHR);
  for (const id of ['scroll', 'silver3']) MATS[id].from.push(...SHR);
  MATS.pearl.from.push('raid_asura', 'raid_amheuk');
  // 이계의 도시: 늘 쓰는 재료(겁화·은나무 파편·조각·조화의 정수·고문서)와, 도심은 사흉의 혈정도(우주복 2088의 재료)
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence', 'scroll']) MATS[id].from.push(...CITY_GROUNDS);
  MATS.hyeoljeong.from.push('ct_downtown');
  // 심연 개편 (2026-11-28): 심연의 땅 셋과 피의 제단 — 늘 쓰는 재료, 사흉의 혈정(땅·레이드)과 암흑의 결정(사냥으로 얻는 첫 곳: 사흉수 2·3단),
  // 은나무 가지(끝없는 지옥처럼 보스 10%, 레이드 25%), 레이드는 고문서·여의주도
  const AB = ['ab_chapel', 'ab_dungeon', 'ab_cathedral'];
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence', 'scroll']) MATS[id].from.push(...AB, 'raid_abyss');
  MATS.hyeoljeong.from.push(...AB, 'raid_abyss');
  MATS.amgyeol.from.push('ab_dungeon', 'ab_cathedral', 'raid_abyss');
  MATS.silver3.from.push(...AB, 'raid_abyss');
  MATS.pearl.from.push('raid_abyss');
  // 이계의 문 레이드: 늘 쓰는 재료와 고문서·은나무 가지, 사흉의 혈정(우주복 2088의 재료)
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence', 'scroll', 'silver3', 'hyeoljeong']) MATS[id].from.push('raid_igye');
  // 천축과 서라벌: 늘 쓰는 재료(겁화·은나무 파편·조각·조화의 정수), 서라벌은 고문서도, 월성은 은나무 가지(황금구미호의 재료: 보스 10%)
  const IN = ['in_oasis', 'in_naga', 'in_deva'], SR = ['sr_toham', 'sr_hwangnyong', 'sr_wolseong'];
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence']) MATS[id].from.push(...IN, ...SR);
  MATS.scroll.from.push(...IN, ...SR);
  MATS.silver3.from.push('sr_wolseong');
  // 백귀야행 (2026-12-09): 맨 위 장비(피의 제단의 이름난 장비·가릉빈가의날개)의 재료를 더 빨리 — 늘 쓰는 재료와 고문서·은나무 가지,
  // 사흉의 혈정·암흑의 결정(땅 넷), 두 레이드는 여의주도
  // (천축 깊은 곳과 바수키 레이드 2026-12-09도 같은 몫)
  const BG = ['bg_strange', 'bg_black', 'bg_bizarre', 'bg_soulsea', 'in_sandstorm', 'in_svarga', 'in_shiva'], BGR = ['raid_otake', 'raid_choou', 'raid_vasuki'];
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence', 'scroll', 'silver3', 'hyeoljeong', 'amgyeol']) MATS[id].from.push(...BG, ...BGR);
  MATS.pearl.from.push(...BGR);
  // 새 레이드 (2026-12-19): 끝자리 셋은 백귀야행·바수키와 같은 몫(맨 위 장비의 재료를 여러 레이드에서), 중반 둘은 이웃 레이드(아이라바타, 신 용궁 탑)의 몫
  const NR = ['raid_suhwa', 'raid_cheongrin', 'raid_svarga'];
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence', 'scroll', 'silver3', 'hyeoljeong', 'amgyeol', 'pearl']) MATS[id].from.push(...NR);
  for (const id of ['kalpa', 'silver1', 'silver2', 'essence', 'scroll', 'silver3', 'soul']) MATS[id].from.push('raid_jiju', 'raid_yongma');
  MATS.jade.from.push('raid_jiju');
  MATS.gold.from.push('raid_yongma');
}
// The 사신수 성물's own raids (above); elsewhere a taste only (SINSU_TASTE a boss). 현무's 해왕 gives
// its full share only once 바루나 has fallen. A 사신수 recipe's gate (needs) is its 성물's raid.
// (주작혈안: 아그니만이 아니라 화령(천 년의 불)에서도 온전히 — 사용자 2026-11-24, 화령을 돌아도 안 나왔다)
export const SINSU_GATE = { sinsu_cheong: ['raid_varuna'], sinsu_jujak: ['raid_agni', 'raid_fire'], sinsu_baekho: ['raid_airavata'], sinsu_hyeonmu: ['raid_varuna', 'raid_sea'] };
export const SINSU_TASTE = 0.05;
/** How many of a 성물 a kill drops at a stage, with the raids already won (progress.raids). */
export function sinsuCount(id, stage, kind, raids) {
  const gate = SINSU_GATE[id] || [];
  const full = gate.includes(stage) && (stage !== 'raid_sea' || !!(raids || {}).raid_varuna);
  if (!full) return kind === 'boss' && Math.random() < SINSU_TASTE ? 1 : 0;
  return matCount(id, kind, true);
}
/** A recipe's gate (craft.needs): a raid won, or a ground conquered. Pieces already made keep. */
export function needsMet(needs, progress) {
  if (!needs) return true;
  return needs.startsWith('raid_') ? !!(progress.raids || {})[needs] : !!(progress.cleared || {})[needs];
}
/** The gate's name, for the smith's locked row. */
export function needsName(needs) {
  const r = RAIDS.find(x => x.id === needs) || STAGES.find(x => x.id === needs);
  return r ? r.name : needs;
}
/** How many of a material a kill drops: most fall from bosses (3-5), some from mini bosses. */
export const MAT_HUNT = { amgyeol: 0.25, dangerK: 0.05, hjMini: 0.17 };
export function matCount(id, kind, raid, dz = 0) {
  const r = Math.random();
  if (id === 'pearl') return kind === 'boss' && r < (raid ? 0.6 : 0.12) ? 1 : 0;
  // 회한옥'심 and 선계의 기운: two or three from their raid's boss, every clear.
  if (id === 'hoehan' || id === 'seongi' || id === 'jinju') return kind === 'boss' ? 2 + (r < 0.5 ? 1 : 0) : 0;
  // (단계별 장비 검토 2 2026-11-29, 사용자 "최종템을 얻기 너무 쉽다": 봇 파밍 측정으로 3단 한 벌이 ×1 1.2시간 — 심연 개편이 암흑의 결정을
  // 사냥터(감옥·대성당) 보스·우두머리에 둘셋씩 줘서 레이드 16승 길을 건너뛰었다. 이제 결정은 레이드 승리가 주된 길(보스 하나 1~2),
  // 사냥터는 보스만 MAT_HUNT.amgyeol(+위험도 한 단에 dangerK) 확률로 하나; 혈정은 사냥터 보스 1~2·우두머리 1/6(레이드는 그대로 2~3).)
  if (id === 'amgyeol') return raid ? (kind === 'boss' ? 1 + (r < 0.5 ? 1 : 0) : 0) : kind === 'boss' && r < MAT_HUNT.amgyeol + MAT_HUNT.dangerK * dz ? 1 : 0;
  if (id === 'naga' || id === 'geumgwan') return kind === 'boss' ? 1 + (r < 0.5 ? 1 : 0) : kind === 'mini' && r < MAT_HUNT.hjMini ? 1 : 0;
  if (id === 'hyeoljeong' && !raid) return kind === 'boss' ? 1 + (r < 0.5 ? 1 : 0) : kind === 'mini' && r < MAT_HUNT.hjMini ? 1 : 0;
  if (id === 'hyeoljeong' || id === 'igye') return kind === 'boss' ? 2 + (r < 0.5 ? 1 : 0) : kind === 'mini' && r < 0.34 ? 1 : 0;
  // 은나무 가지: raid bosses 25%; the 끝없는 지옥's bosses (in its list) 10% — they gave none (raid only).
  if (id === 'silver3') return kind === 'boss' && r < (raid ? 0.25 : 0.1) ? 1 : 0;
  if (id === 'scroll') return kind === 'boss' ? 1 + (r < 0.3 ? 1 : 0) : 0;
  if (id === 'essence' || id === 'silver2') return kind === 'boss' ? 2 + Math.floor(r * 3) : kind === 'mini' && r < 0.3 ? 1 : 0;
  return kind === 'boss' ? 3 + Math.floor(r * 3) : kind === 'mini' ? (r < 0.5 ? 1 : 0)
    : kind === 'champ' ? (r < 0.15 ? 1 : 0) : (r < 0.004 ? 1 : 0);
}

// The smith's recipes beside the 용무기: sets by the material's grade, each piece with its own
// name, look, option and power (a hunting ground's best being about 4-5). look: a wardrobe
// name, or one per class. They are kept as specials ('sp:' + id) with craft set.
const OPT = id => OPTIONS.find(o => o.id === id);
// 청룡신검's and 현무불괴갑's recolours of their 연 stand-ins (game.js dressedSheet, by pal): the
// weapon's on its layers (with a faint blue light, no fire), the armour's on the outfit's (armor: true).
// tint: how far toward the original's colours (the hand and gold hilt are never touched). water: the
// strike frames' sweep turned to the original's swing, a crescent of blue water (game.js waterPixel).
export const SINSU_DRESS = {
  cheong: { pal: 'cheong', tint: 0.6, glow: 0.3, glowColor: '#3f9dff', flames: 0, fsc: 0, water: true, standIn: true },
  hyeonmu: { pal: 'hyeonmu', tint: 0.8, armor: true },
};
export const CRAFTS = [
  { id: 'cr_fur_armor', kind: 'armor', name: '산짐승 가죽옷', look: '태권도복', pow: 3, opt: 'life', mats: { fur: 6 }, gold: 300 },
  { id: 'cr_fur_shield', kind: 'shield', name: '범가죽 방패', look: '대나무방패', pow: 3, opt: 'guard', mats: { fur: 6 }, gold: 300 },
  { id: 'cr_fur_weapon', kind: 'weapon', name: { warrior: '짐승뼈 철검', rogue: '짐승뼈 단도', mage: '짐승뼈 지팡이', poet: '짐승뼈 붓', archer: '짐승뼈 활', lancer: '짐승뼈 창', monk: '짐승뼈 권갑', magus: '짐승뼈 단봉', celestial: '짐승뼈 호리병', dokkaebi: '짐승뼈 방망이', reaper: '짐승뼈 백도' },
    look: { warrior: '철검', rogue: '가시철단도', mage: '월광천봉', poet: '대붓', archer: '목궁', lancer: '나무창', monk: '가람권갑', magus: '하급떡갈나무단봉', celestial: '나무호리병', dokkaebi: '나무방망이', reaper: '나무백도' }, pow: 3, opt: 'boss', mats: { fur: 4, bone: 2 }, gold: 400 },
  { id: 'cr_horn_armor', kind: 'armor', name: '도깨비 가죽갑옷', look: '남자기모노', pow: 5, opt: 'speed', mats: { horn: 8, fur: 4 }, gold: 800 },
  { id: 'cr_horn_shield', kind: 'shield', name: '도깨비 탈 방패', look: '문신방패', pow: 5, opt: 'magnet', mats: { horn: 8 }, gold: 800 },
  { id: 'cr_horn_weapon', kind: 'weapon', name: { warrior: '뿔검', rogue: '뿔단도', mage: '뿔지팡이', poet: '뿔부채', archer: '뿔활', lancer: '뿔창', monk: '뿔권갑', magus: '뿔단봉', celestial: '뿔호리병', dokkaebi: '뿔방망이', reaper: '뿔백도' },
    look: { warrior: '환두대도', rogue: '진아광검', mage: '원혼의낫', poet: '하늘개비', archer: '녹각궁', lancer: '철창', monk: '라온조갑', magus: '강철단봉', celestial: '강철호리병', dokkaebi: '강철방망이', reaper: '강철백도' }, pow: 5, opt: 'power', mats: { horn: 10 }, gold: 1000 },
  { id: 'cr_bone_armor', kind: 'armor', name: '해골 갑주', look: '해골갑옷', pow: 6, opt: 'regen', mats: { bone: 10 }, gold: 1500 },
  { id: 'cr_bone_shield', kind: 'shield', name: '저승 방패', look: '팔세지도', pow: 6, opt: 'guard', mats: { bone: 10 }, gold: 1500 },
  { id: 'cr_bone_weapon', kind: 'weapon', name: { warrior: '망령검', rogue: '망령단도', mage: '망령의낫', poet: '망령초롱', archer: '망령궁', lancer: '망령창', monk: '망령권갑', magus: '망령단봉', celestial: '망령포', dokkaebi: '망령방망이', reaper: '망령명도' },
    look: { warrior: '참마도', rogue: '저주의단검', mage: '원혼의낫', poet: '자월초롱', archer: '대붕지옥궁', lancer: '촉루창', monk: '진목권갑', magus: '흑골단봉', celestial: '흑해염호리병', dokkaebi: '흑골방망이', reaper: '흑사백도' }, pow: 6, opt: 'haste', mats: { bone: 12, horn: 4 }, gold: 1800 },
  { id: 'cr_ember_armor', kind: 'armor', name: '화염 갑주', look: '불의갑주', pow: 8, opt: 'mana', mats: { ember: 10, bone: 4 }, gold: 3000 },
  { id: 'cr_ember_shield', kind: 'shield', name: '불꽃 방패', look: '일광방패', pow: 8, opt: 'boss', mats: { ember: 10 }, gold: 3000 },
  { id: 'cr_ember_weapon', kind: 'weapon', name: { warrior: '화염검', rogue: '화염단도', mage: '화염장', poet: '화염부채', archer: '화염궁', lancer: '화염창', monk: '화염권갑', magus: '화염단봉', celestial: '화염포', dokkaebi: '화염방망이', reaper: '화염명도' },
    look: { warrior: '주작의검', rogue: '횃불', mage: '흑단화염장', poet: '횃불', archer: '흑일멸화궁', lancer: '금홍비창', monk: '바람홍옥권갑', magus: '바람홍옥단봉', celestial: '바람홍옥포', dokkaebi: '바람홍옥퇴', reaper: '바람홍옥명도' }, pow: 8, opt: 'power', mats: { ember: 12, horn: 4 }, gold: 3500 },
  { id: 'cr_jade_armor', kind: 'armor', name: '옥룡 갑옷', look: '선녀의옷', pow: 9, opt: 'life', mats: { jade: 12, scale: 4 }, gold: 4500 },
  { id: 'cr_jade_shield', kind: 'shield', name: '백옥 방패', look: '정화의방패', pow: 9, opt: 'regen', mats: { jade: 12 }, gold: 4500 },
  { id: 'cr_dragon_armor', kind: 'armor', name: { warrior: '용마파천갑', rogue: '용천파천갑', mage: '용랑파천의', poet: '용겸파천의', archer: '용섬파천복', lancer: '용무파천갑', monk: '용비파천갑', magus: '용화파천의', celestial: '용주파천단', dokkaebi: '용린파천갑', reaper: '용라파천갑' }, look: '용왕의용포', pow: 10, opt: 'guard', /* worn as 연's own 치장용 of the class's piece (its icon's picture, wings and all: yeon_costume.py plays the outfit's prefab); the 격투가 wears 용비제칠남자대련복, 연's 용비 파천·멸아 having no frames for its walking rig */ base: { warrior: [7100675], rogue: [7100677], mage: [7100681], poet: [7100679], archer: [7100685], lancer: [7100687], monk: [7100552], magus: [342039], celestial: [7100689], dokkaebi: [7100691], reaper: [7100693] },
    mats: { scale: 20, pearl: 1 }, gold: 6000, pic: 'name', steps: [1, 3, 5, 7, 10] },
  { id: 'cr_dragon_shield', kind: 'shield', name: '용린방패', look: '백룡현갑', pow: 10, opt: 'power', mats: { scale: 15, pearl: 1 }, gold: 6000 },
  // Today's client's legendary gear (중국전설 금린, 일본전설 무신, 타계 고대마령, 용 멸아): drawn
  // with its own pictures (pic: the item's name, steps: the client's 성 shown at ★1-★5). The
  // walking figure wears the nearest old look. A piece with `from` is made out of another at
  // ★5, which goes into the making (구곡검 → 마곡검, 진일신검 → 극'진일신검, 파천갑 → 멸아갑).
  { id: 'cr_maryeong_armor', kind: 'armor', name: { warrior: '고대마령갑주', rogue: '고대마령갑주', mage: '고대마령의복', poet: '고대마령의복', archer: '고대마령갑주', lancer: '고대마령갑주', monk: '고대마령갑주', magus: '고대마령의복', celestial: '고대마령의복', dokkaebi: '고대마령갑주', reaper: '고대마령갑주' },
    look: { warrior: '황혼의갑주', rogue: '흑영협객도복', mage: '남자제사장의상', poet: '도포', archer: '파수꾼궁포', lancer: '감시자남자경갑', monk: '혈귀혼남자대련복', magus: '금고급현복', celestial: '파수꾼천의', dokkaebi: '혈귀혼귀의', reaper: '해태 흑의' }, pow: 10, opt: 'regen', mats: { soul: 12, scroll: 1 }, gold: 5000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_maryeong_shield', kind: 'shield', name: '고대마령의방패', look: '주술방패', pow: 10, opt: 'guard',
    mats: { soul: 10, scroll: 1 }, gold: 5000, pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_gold_weapon', kind: 'weapon', name: { warrior: '구곡검', rogue: '협가검', mage: '영후단봉', poet: '대모홍접선', archer: '흑월신궁', lancer: '화첨창', monk: '백운권갑', magus: '흑염곤봉', celestial: '녹옥방천극', dokkaebi: '화룡퇴', reaper: '신월태도' },
    look: { warrior: '청룡의검', rogue: '백화검', mage: '해룡의지팡이', poet: '흑단부채', archer: '파천비궁', lancer: '파천비창', monk: '파천권갑', magus: '파천비단봉', celestial: '파천비포', dokkaebi: '파천퇴', reaper: '파천비명도' }, pow: 11, opt: 'life', mats: { gold: 12, scroll: 1 }, gold: 6000,
    base: { archer: [7100112] }, /* 흑월신궁(치장용): the archer's own 흑월신궁 (the rest wear their 연 item by name already) */
    pic: 'name', steps: [1, 3, 5, 7, 9], legend: true },
  { id: 'cr_gold_armor', kind: 'armor', name: { warrior: '금린천화갑', rogue: '금린천화갑', mage: '금린천추갑', poet: '금린천추갑', archer: '금린천화갑', lancer: '금린천화갑', monk: '금린천화갑', magus: '금린천추갑', celestial: '금린천추갑', dokkaebi: '금린천화갑', reaper: '금린천화갑' },
    look: { warrior: '곤룡포', rogue: '곤룡포', mage: '남자신관복', poet: '남자신관복', archer: '혈귀혼궁포', lancer: '지박귀남자경갑', monk: '지박귀남자대련복', magus: '은현복', celestial: '금고급천의', dokkaebi: '지박귀귀의', reaper: '사저의복' }, pow: 11, opt: 'life', mats: { gold: 12, scroll: 1 }, gold: 6000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_gold_shield', kind: 'shield', name: '금린방패', look: '여신의방패', pow: 11, opt: 'guard',
    mats: { gold: 10, scroll: 1 }, gold: 6000, pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_steel_weapon', kind: 'weapon', name: { warrior: '진일신검', rogue: '청일기창', mage: '황염곤봉', poet: '적염곤봉', archer: '한별가온궁', lancer: '백일신창', monk: '섬월권갑', magus: '금홍단봉', celestial: '청월표창', dokkaebi: '백일퇴', reaper: '신일태도' },
    look: { warrior: '일월대도', rogue: '삼첨도', mage: '백운장', poet: '하늘개비', archer: '진아광궁', lancer: '진아광창', monk: '경원권갑', magus: '진아광단봉', celestial: '아광포', dokkaebi: '아광퇴', reaper: '진아광백도' }, pow: 12, opt: 'speed', mats: { steel: 14, scroll: 1 }, gold: 8000,
    base: { archer: [230007] }, /* 한별가온궁(치장용). 청일기창·황염곤봉 wear their 진' (연's own 치장용 copies have no strike frames for the rig) */
    pic: 'name', steps: [1, 3, 5, 7, 9], legend: true },
  { id: 'cr_steel_armor', kind: 'armor', name: { warrior: '태염무신장갑', rogue: '태염무신장갑', mage: '태광천신의복', poet: '태광천신의복', archer: '태염무신장갑', lancer: '태염무신장갑', monk: '태염무신장갑', magus: '태광천신의복', celestial: '태광천신의복', dokkaebi: '태염무신장갑', reaper: '태염무신장갑' },
    look: { warrior: '궁중무사갑주', rogue: '궁중무사갑주', mage: '여자성광법의', poet: '남자성광법의', archer: '숲의군주궁포', lancer: '금고급남자경갑', monk: '숲의군주남자대련복', magus: '상급마도현복', celestial: '숲의군주천의', dokkaebi: '숲의군주귀의', reaper: '지박귀흑의' }, pow: 12, opt: 'mana', mats: { steel: 14, scroll: 1 }, gold: 8000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_steel_shield', kind: 'shield', name: '무신귀면방', look: '거울방패', pow: 12, opt: 'boss',
    mats: { steel: 12, scroll: 1 }, gold: 8000, pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  // 투구·망토 (today's legendary sets): new slots, worn in the dress room's look.
  { id: 'cr_maryeong_helm', kind: 'helmet', name: { warrior: "고대마령투구", rogue: "고대마령투구", mage: "고대마령모자", poet: "고대마령모자", archer: '고대마령투구', lancer: '고대마령투구', monk: '고대마령투구', magus: '고대마령모자', celestial: '고대마령모자', dokkaebi: '고대마령투구', reaper: '고대마령투구' }, look: { warrior: "고대마령투구1성", rogue: "고대마령투구1성", mage: "고대마령모자1성", poet: "고대마령모자1성", archer: '고대마령투구1성', lancer: '고대마령투구1성', monk: '고대마령투구1성', magus: '고대마령모자1성', celestial: '고대마령모자1성', dokkaebi: '고대마령투구1성', reaper: '고대마령투구1성' }, pow: 10, opt: 'life', mats: { soul: 8, scroll: 1 }, gold: 4000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_gold_helm', kind: 'helmet', name: { warrior: "금린화월관", rogue: "금린화월관", mage: "금린추월관", poet: "금린추월관", archer: '금린화월관', lancer: '금린화월관', monk: '금린화월관', magus: '금린추월관', celestial: '금린추월관', dokkaebi: '금린화월관', reaper: '금린화월관' }, look: { warrior: "금린화월관1성", rogue: "금린화월관1성", mage: "금린추월관1성", poet: "금린추월관1성", archer: '금린화월관1성', lancer: '금린화월관1성', monk: '금린화월관1성', magus: '금린추월관1성', celestial: '금린추월관1성', dokkaebi: '금린화월관1성', reaper: '금린화월관1성' }, pow: 11, opt: 'guard', mats: { gold: 10, scroll: 1 }, gold: 6000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_gold_cape', kind: 'cape', name: { warrior: "금린화월", rogue: "금린화월", mage: "금린추월", poet: "금린추월", archer: '금린화월', lancer: '금린화월', monk: '금린화월', magus: '금린추월', celestial: '금린추월', dokkaebi: '금린화월', reaper: '금린화월' }, look: { warrior: "금린화월1성", rogue: "금린화월1성", mage: "금린추월1성", poet: "금린추월1성", archer: '금린화월1성', lancer: '금린화월1성', monk: '금린화월1성', magus: '금린추월1성', celestial: '금린추월1성', dokkaebi: '금린화월1성', reaper: '금린화월1성' }, pow: 11, opt: 'speed', mats: { gold: 10, scroll: 1 }, gold: 6000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_steel_helm', kind: 'helmet', name: { warrior: "태염무신금잠", rogue: "태염무신금잠", mage: "태광천신금잠", poet: "태광천신금잠", archer: '태염무신금잠', lancer: '태염무신금잠', monk: '태염무신금잠', magus: '태광천신금잠', celestial: '태광천신금잠', dokkaebi: '태염무신금잠', reaper: '태염무신금잠' }, look: { warrior: "태염무신금잠1성", rogue: "태염무신금잠1성", mage: "태광천신금잠1성", poet: "태광천신금잠1성", archer: '태염무신금잠1성', lancer: '태염무신금잠1성', monk: '태염무신금잠1성', magus: '태광천신금잠1성', celestial: '태광천신금잠1성', dokkaebi: '태염무신금잠1성', reaper: '태염무신금잠1성' }, pow: 12, opt: 'mana', mats: { steel: 12, scroll: 1 }, gold: 8000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_steel_cape', kind: 'cape', name: { warrior: "무신귀갑주", rogue: "무신귀갑주", mage: "천신부금장", poet: "천신부금장", archer: '무신귀갑주', lancer: '무신귀갑주', monk: '무신귀갑주', magus: '천신부금장', celestial: '천신부금장', dokkaebi: '무신귀갑주', reaper: '무신귀갑주' }, look: { warrior: "무신귀갑주1성", rogue: "무신귀갑주1성", mage: "천신부금장1성", poet: "천신부금장1성", archer: '무신귀갑주1성', lancer: '무신귀갑주1성', monk: '무신귀갑주1성', magus: '천신부금장1성', celestial: '천신부금장1성', dokkaebi: '무신귀갑주1성', reaper: '무신귀갑주1성' }, pow: 12, opt: 'boss', mats: { steel: 12, scroll: 1 }, gold: 8000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_dragon_helm', kind: 'helmet', name: { warrior: "용아투구'마", rogue: "용아투구'천", mage: "용아천관'랑", poet: "용아천관'겸", archer: "용아투구'섬", lancer: "진용아투구'무", monk: "진용아투구'비", magus: "진용아천관'화", celestial: "진용아천관'주", dokkaebi: "진용아투구'린", reaper: "진용아투구'영" }, look: { warrior: "용아투구'마1성", rogue: "용아투구'천1성", mage: "용아천관'랑1성", poet: "용아천관'겸1성", archer: "용아투구'천1성", lancer: "용아투구'천1성", monk: "용아투구'천1성", magus: "용아천관'겸1성", celestial: "용아천관'겸1성", dokkaebi: "용아투구'천1성", reaper: "용아투구'천1성" }, pow: 13, opt: 'power', mats: { essence: 12, scale: 15, pearl: 1 }, gold: 15000,
    /* 연's own 진용아 helmets (치장용) of each class: 연 has no plain 용아 helmet, its line starts at 진 */
    base: { warrior: [7100628], rogue: [7100629], mage: [7100630], poet: [7100631], archer: [7100633], lancer: [7100634], monk: [7100632], magus: [341015], celestial: [7100635], dokkaebi: [7100636], reaper: [7100649] },
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_gold_weapon2', kind: 'weapon', name: { warrior: '마곡검', rogue: '패협검', mage: '백선마봉', poet: '암혈홍접선', archer: '흑일신궁', lancer: "화첨창'청", monk: "진'백운권갑", magus: "진'흑염곤봉", celestial: '흑옥방천극', dokkaebi: '멸룡퇴', reaper: '사혼태도' },
    look: { warrior: '청룡의검', rogue: '백화검', mage: '해룡의지팡이', poet: '흑단부채', archer: '파천비궁', lancer: '파천비창', monk: '파천권갑', magus: '파천비단봉', celestial: '파천비포', dokkaebi: '파천퇴', reaper: '파천비명도' }, pow: 13, opt: 'guard', from: 'cr_gold_weapon',
    base: { warrior: [7100518], rogue: [7100519], poet: [7100521], archer: [7100299] }, /* 마곡검·패협검·암혈홍접선·흑일신궁(치장용) */
    mats: { gold: 20, kalpa: 15, scroll: 2 }, gold: 15000, pic: 'name', legend: true },
  { id: 'cr_dragon_armor2', kind: 'armor', name: { warrior: '용마멸아갑', rogue: '용천멸아갑', mage: '용랑멸아의', poet: '용겸멸아의', archer: '용섬멸아복', lancer: '용무멸아갑', monk: '용비멸아갑', magus: '용화멸아의', celestial: '용주멸아단', dokkaebi: '용린멸아갑', reaper: '용라멸아갑' },
    look: '용왕의용포', base: { warrior: [7100676], rogue: [7100678], mage: [7100682], poet: [7100680], archer: [7100686], lancer: [7100688], monk: [7100552], magus: [342043], celestial: [7100690], dokkaebi: [7100692], reaper: [7100694] }, pow: 13, opt: 'life', from: 'cr_dragon_armor', mats: { essence: 15, scale: 20, pearl: 2 }, gold: 20000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true },
  { id: 'cr_brit_shield', kind: 'shield', name: '브리트라한의방패', look: '천성대방패', pow: 13, opt: 'regen', from: 'cr_steel_shield',
    mats: { essence: 10, kalpa: 20, scroll: 2 }, gold: 20000, pic: 'name', steps: [1, 3, 5, 7, 9], legend: true },
  { id: 'cr_steel_weapon2', kind: 'weapon', name: { warrior: "극'진일신검", rogue: "극'청일기창", mage: "극'황염곤봉", poet: "극'적염곤봉", archer: "극'한별가온궁", lancer: "극'백일신창", monk: "섬월권갑'폭", magus: "금홍단봉'화", celestial: "극'청월표창", dokkaebi: "진'백일퇴", reaper: "극'신일태도" },
    look: { warrior: '일월대도', rogue: '삼첨도', mage: '백운장', poet: '하늘개비', archer: '진아광궁', lancer: '진아광창', monk: '경원권갑', magus: '진아광단봉', celestial: '아광포', dokkaebi: '아광퇴', reaper: '진아광백도' }, pow: 13, opt: 'haste', from: 'cr_steel_weapon',
    base: { warrior: [7100310] }, /* 극'진일신검(치장용) */
    mats: { steel: 24, kalpa: 20, scroll: 2 }, gold: 20000, pic: 'name', legend: true },
  // 원작의 무기 계열 (the original's own weapon lines the game lacked; tools/item_catalog.json has
  // every name). Each class's piece by the original's own name and picture (its official item
  // render, pic: 'name', normalised to 연's icons by tools/fetch_icons.py); worn as the class's 연
  // weapon nearest it (look: a name already in the class's line, so no place in a line moves).
  // noCoordi: not rendered in the dress room (the 연 heroes wear the look; fetch_gear.py skips them).
  // 백제 환두대도 (the 백제 event's ring-pommel swords, three steps: 단봉 ★1-★5 → 삼엽문 → 금동장,
  // each made out of the last at ★5). The 궁사 holds a 노 at 삼엽문, which has no 궁.
  { id: 'cr_baekje_weapon', kind: 'weapon', name: { warrior: '백제단봉환두대검', rogue: '백제단봉환두대도', mage: '백제단봉환두대장', poet: '백제단봉환두대봉', archer: '백제단봉환두대궁', lancer: '백제단봉환두대곤', monk: '백제단봉환두대구겸', magus: '백제단봉환두대마봉', celestial: '백제단봉환두대신장', dokkaebi: '백제단봉환두대화도', reaper: '백제단봉환두대명도' },
    look: { warrior: '환두대도', rogue: '진아광검', mage: '일월대도', poet: '백운장', archer: '대명궁', lancer: '은장철창', monk: '비조권갑', magus: '혼령단봉', celestial: '호표호리병', dokkaebi: '흑단방망이', reaper: '흑해백도' }, pow: 9, opt: 'boss', mats: { jade: 12, ember: 6 }, gold: 4500,
    pic: 'name', steps: [1, 2, 3, 4, 5], legend: true, noCoordi: true },
  { id: 'cr_baekje_weapon2', kind: 'weapon', name: { warrior: '백제삼엽문환두대검', rogue: '백제삼엽문환두대도', mage: '백제삼엽문환두대장', poet: '백제삼엽문환두대봉', archer: '백제삼엽문환두대노', lancer: '백제삼엽문환두대곤', monk: '백제삼엽문환두대구겸', magus: '백제삼엽문환두대마봉', celestial: '백제삼엽문환두대신장', dokkaebi: '백제삼엽문환두대화도', reaper: '백제삼엽문환두대명도' },
    look: { warrior: '칠지도', rogue: '현랑부', mage: '현랑부', poet: '나비채', archer: '금강비궁', lancer: '두억창', monk: '금강권갑', magus: '금단봉', celestial: '금강비포', dokkaebi: '금강퇴', reaper: '금강비명도' }, pow: 10, opt: 'haste', from: 'cr_baekje_weapon', mats: { scale: 12, pearl: 1, kalpa: 6 }, gold: 8000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true, noCoordi: true },
  { id: 'cr_baekje_weapon3', kind: 'weapon', name: { warrior: '백제금동장환두대검', rogue: '백제금동장환두대도', mage: '백제금동장환두대장', poet: '백제금동장환두대봉', archer: '백제금동장환두대궁', lancer: '백제금동장환두대곤', monk: '백제금동장환두대구겸', magus: '백제금동장환두대마봉', celestial: '백제금동장환두대신장', dokkaebi: '백제금동장환두대화도', reaper: '백제금동장환두대명도' },
    look: { warrior: '현무의검', rogue: '얼음칼', mage: '심판의낫', poet: '현무의검', archer: '나라강궁', lancer: '바람홍옥창', monk: '제화금홍권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '금홍비명도' }, pow: 12, opt: 'speed', from: 'cr_baekje_weapon2', mats: { gold: 15, steel: 10, kalpa: 15, scroll: 1 }, gold: 15000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true, noCoordi: true },
  // 고대마령의적혈 무기: the 타계 고대마령 set's weapon (its armour, helmet and shield are above), and
  // 브리트라한의 무기 made out of it at ★5, as 브리트라한의방패 is out of 무신귀면방. The original has
  // no 창 in either: the 창술사 has none.
  { id: 'cr_maryeong_weapon', kind: 'weapon', only: ['warrior', 'rogue', 'mage', 'poet', 'archer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'], name: { warrior: '고대마령의적혈검', rogue: '고대마령의적혈도', mage: '고대마령의적혈장', poet: '고대마령의적혈봉', archer: '고대마령의적혈궁', monk: '고대마령의적혈겸', magus: '고대마령의적혈단봉', celestial: '고대마령의적혈포', dokkaebi: '고대마령의적혈화도', reaper: '고대마령의적혈명도' },
    look: { warrior: '참마도', rogue: '저주의단검', mage: '원혼의낫', poet: '검정깃발', archer: '대붕지옥궁', lancer: '청룡의검', monk: '금홍권갑', magus: '독각단봉', celestial: '흑해염호리병', dokkaebi: '흑골방망이', reaper: '흑사백도' }, pow: 10, opt: 'boss', mats: { soul: 14, scroll: 1 }, gold: 5000,
    pic: 'name', steps: [1, 3, 5, 7, 10], legend: true, noCoordi: true },
  { id: 'cr_brit_weapon', kind: 'weapon', only: ['warrior', 'rogue', 'mage', 'poet', 'archer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'], name: { warrior: '브리트라한의신검', rogue: '브리트라한의패도', mage: '브리트라한의법장', poet: '브리트라한의신령', archer: '브리트라한의신궁', monk: '브리트라한의투겸', magus: '브리트라한의단봉', celestial: '브리트라한의성배', dokkaebi: '브리트라한의화도', reaper: '브리트라한의명도' },
    look: { warrior: '주작의검', rogue: '횃불', mage: '흑단화염장', poet: '횃불', archer: '천부연궁', lancer: '청룡의검', monk: '적풍권갑', magus: '바람홍옥단봉', celestial: '바람홍옥포', dokkaebi: '극염인화퇴', reaper: '혼령영명도' }, pow: 13, opt: 'regen', from: 'cr_maryeong_weapon', mats: { essence: 12, kalpa: 20, scroll: 2 }, gold: 20000,
    pic: 'name', steps: [1, 3, 5, 7, 9], legend: true, noCoordi: true },
  // 사신수 지존 장비 (the original: 청룡신검 the 전사's, 주작선장 the 주술사's, 백호환령부 — the
  // fastest mount, worn here as a mantle — and 현무불괴갑 anyone's). Each carries its 신수's 격.
  // 청룡신검 and 현무불괴갑 are not in 연. worn: the original's own pieces as its dress room renders
  // them worn, laid on 연's heroes (tools/sinsu_worn.py, layers "s_<piece>"): 청룡신검's blade in
  // the hand (its swing the original's blue water), 현무불괴갑's gold-and-teal wings on the back.
  // The icon stays the original's picture. Without those layers (a build without the renders):
  // 연's nearest piece recoloured to the original (SINSU_DRESS, game.js dressedSheet) —
  // 청룡신검 the 백사월도(치장용) (코디 309106, the same hooked blade), blued.
  // (전 직업 공용 2026-12-16, 사용자 "사신수 무기는 전 직업 공용이 맞다": 원작 청룡신검 그림을 직업마다 그 무기 동작에 — 전사는 원래의
  //  s_cheong, 다른 열 직업은 s_wp_cheong_<직업>(tools/seorabeol_weapon_assets.py --set=wp, warperks.js CHEONG_WORN). 레이어가 없는
  //  빌드는 연의 백사월도(코디 309106, 전사 몸틀에 그려진 그림)를 푸르게. look: 전사는 그대로, 다른 직업은 주작선장과 같은 이미 줄에 있는 이름)
  { id: 'cr_sinsu_cheong', kind: 'weapon', name: '청룡신검', look: { warrior: '청룡의검', rogue: '횃불', mage: '흑단화염장', poet: '흑단화염장', archer: '흑일멸화궁', lancer: '금홍비창', monk: '바람홍옥권갑', magus: '흑단화염장', celestial: '흑단화염장', dokkaebi: '바람홍옥퇴', reaper: '바람홍옥명도' }, base: Object.fromEntries(CLASSES.map(k => [k.id, [309106, '백사월도']])), dress: SINSU_DRESS.cheong, worn: CHEONG_WORN, pow: 13, opt: 'life', pic: 'name', picTop: "진'청룡신검",
    mats: { sinsu_cheong: 8, essence: 10, scroll: 2 }, gold: 30000, sinsu: true },
  // (공용 무기 2026-11-28: 연의 무기표 Items_Weapon에서 주작선장 503030은 Job 칸이 없는 공용 — 11직업 모두. 손의 그림은 연의
  // 주작선장(치장용) 309203: 전사 몸틀 8직업은 그대로, 격투가·궁사·무사는 같은 그림을 자세 이름별로 옮겨 듦(같은 들기 동작))
  { id: 'cr_sinsu_jujak', kind: 'weapon', name: '주작선장', look: { warrior: '주작의검', rogue: '횃불', mage: '흑단화염장', poet: '흑단화염장', archer: '흑일멸화궁', lancer: '금홍비창', monk: '바람홍옥권갑', magus: '흑단화염장', celestial: '흑단화염장', dokkaebi: '바람홍옥퇴', reaper: '바람홍옥명도' }, /* (연 영웅 없는 빌드의 모양: 이미 줄에 있는 이름 — 저장된 자리가 밀리지 않게) */ base: Object.fromEntries(CLASSES.map(k => [k.id, [309203, '주작선장']])), /* 연's own 주작선장 look (코디 309203): the orb with the bird in it */
    /* (2026-12-16 사용자 "주작선장은 후가 더 별로": 원작 진'주작선장 그림은 되돌리고 연의 주작선장 그대로) */
    pow: 13, opt: 'mana', pic: 'name', picTop: "진'주작선장",
    mats: { sinsu_jujak: 8, ember: 20, scroll: 2 }, gold: 30000, sinsu: true },
  // 백호환령부: the original's mount, here a weapon that lives — the white tiger follows and pounces.
  { id: 'cr_sinsu_baekho', kind: 'cape', pet: true, name: '백호환령부', look: '얼음망토', pow: 13, opt: 'speed', pic: 'name',
    mats: { sinsu_baekho: 8, fur: 30, scroll: 2 }, gold: 30000, sinsu: true },
  // 현무불괴갑 (white robe and plates, gold winged shoulders, red gems, gold-and-teal wings): the body
  // 연's 빛의 전사 의복(남) (코디 803336: white, gold shoulders; drawn for every class's rig, as it is)
  // and the original's own wings on its back (wornBack, every class; the user's pick of the sheet).
  // (SINSU_DRESS.hyeonmu, the silver recolour of 얼음의경갑 7100492, stays for another look.)
  // (The look names: a build without 연's heroes.)
  // (2026-12-16 "전장 각인 장비가 또 조잡해 보인다": 원작 진'현무불괴갑 한 벌 — 흰 갑주, 금 날개 — 을 연 영웅에(s_mp_pk_hyeonmu_armor,
  //  tools/perk_look_assets.py, 모든 직업). 그 레이어가 없는 빌드는 아래 연 빛의 전사 의복과 날개(wornBack) 그대로)
  { id: 'cr_sinsu_hyeonmu', kind: 'armor', name: '현무불괴갑', pic: 'name', picTop: "진'현무불괴갑",
    base: Object.fromEntries(CLASSES.map(k => [k.id, [803336, '빛의 전사 의복']])), wornBack: 's_hyeonmu', worn: Object.fromEntries(CLASSES.map(k => [k.id, 's_mp_pk_hyeonmu_armor'])),
    look: { warrior: '비늘남자갑주', rogue: '황혼의갑주', mage: '용왕의용포', poet: '여명의치마', archer: '황혼의갑주', lancer: '감시자남자경갑', monk: '혈귀혼남자대련복', magus: '금고급현복', celestial: '파수꾼천의', dokkaebi: '혈귀혼귀의', reaper: '해태 흑의' }, pow: 14, opt: 'life',
    mats: { sinsu_hyeonmu: 8, scale: 20, scroll: 2 }, gold: 30000, sinsu: true },
];
// 무기 드랍처 점검 (2026-11-28): the legendary sets were made of materials the first raids give (금린 from 산군 L3 and
// 도깨비대장 L5, 순수의 강철 from 흑술사 L9, 영혼석 from 해골굴 L8), so a 화첨창 (11.5) or 백일신창 (12.5) could be had at
// L3~9, where the grounds' weapons are 2~5 and the raids' 3~8 — every step after it was no step. Each set now opens
// where its weapon is a notch over the raid of the level (needs: as the 심판의낫's): 고대마령 at 흑술사 (L9, raid 8 → 10),
// 금린 at 제천대성 (L13, 10 → 11.5), 무신(순수의 강철) and 백제 금동장 at 태염무신 (L14, 11 → 12.5), 브리트라한 at 브리트라
// (L16, 12 → 13.5; it was 13.5 at L9 out of the 고대마령 at ★5). Pieces made already keep.
const LEGEND_GATE = { cr_maryeong_: 'raid_sorcerer', cr_gold_: 'raid_wukong', cr_steel_: 'raid_musin', cr_baekje_weapon3: 'raid_musin', cr_brit_: 'raid_brit' };
for (const c of CRAFTS) for (const [pre, at] of Object.entries(LEGEND_GATE)) if (c.id.startsWith(pre) && !c.needs) c.needs = at;
for (const c of CRAFTS) {
  const sp = { id: c.id, src: 'craft', srcName: '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: CRAFT_GYEOK[c.id] || null, base: c.base, dress: c.dress, worn: c.worn, wornBack: c.wornBack };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  // Put the look on every class's line now, so the loader fetches its sheets with the rest.
  for (const k of CLASSES) specialBase(sp, k.id);
}
// The raids' own places in the lines (avatar.js), after the crafted looks so no saved place moves.
settleRaidPieces();

// 심판의낫 (the original's 용궁 quest weapon, Lv 99, every class: 데미지·명중 +6, 체력·마력 +7000,
// 힘 +15·지력 +10 — even, no one thing; its line in 연: 심판의낫 → 청룡 심판의낫 → 진'·극'청룡 →
// 군주 청룡 심판의낫). Worn in 연's own 치장용 of the step by the 전사 and 도적 (its only figures),
// by the 주술사 in its own 심판의낫. Its way (WEAPON_FAMILY.judge): even damage on every foe. Made
// after the raids' places are settled, so its look, new to a line, moves no saved place.
// (Kept as an extra list, not in CRAFTS above: those lines carry the old saves' places.)
// The line's steps by the gate of the story (README "장비 티어"): 청룡 after the 용궁 (the 용궁 quest
// weapon), 군주 after 신아람's 황무지 ("신아람의 신비를 깨우치고"), and its last, 악마 심판의낫, out of the
// 지하국대적 레이드 (the hell under the 끝없는 지옥): its 회한옥'심, or now and then the scythe itself.
// lookSteps: 연's 치장용 of the 청룡 step by star (★1-2 청룡, ★3-4 진'청룡, ★5 극'청룡).
// 악마 심판의낫 (no 연 or original item of the name; made after the original's 악마사냥꾼의낫, 명품의4기
// 악마사냥꾼, a black-and-red reaper's scythe): worn as that scythe laid on 연's hero (tools/sinsu_worn.py
// layer s_akma), its icon the scythe's official picture (picName), both dressed as the 끝없는 지옥's
// weapons are (AKMA_DRESS: black, blood and embers, the abyss's strike effects). No stars: one step.
// 심낫류 복원 (무기 등급 재점검 2026-11-29, 사용자 "심판의 낫 → 청룡 ~ 낫을 거쳐서 → 악마 심낫 → 청련지옥구겸으로 가야지"):
// 사흉수 확장이 cr_judge_weapon·2·3의 이름을 청련지옥칠·팔·구겸으로 바꿔 청룡·군주·악마 단계가 사라졌던 것을 되돌리고(아이디 그대로:
// 저장된 것은 옛 이름·그림으로 읽힘), 청련지옥구겸은 악마 심판의낫 위의 새 마지막 단계(cr_judge_weapon4 — 모양 '심판의낫'은 이미 모든
// 줄에 있어 저장된 자리는 그대로).
// 등급(보스 상당 = (1 + 0.12 r) × (1 + JUDGE_EDGE) 를 순위로 돌린 값; 이 줄은 모든 적에게 그 몫이 붙음):
//   청룡 12.5 (★5 14.5; 보스 상당 13.3 → 15.4) → 군주 13 (★5 15; 14.3 → 16.4) → 악마 15.3 (별 없음; 17.2 = 용무기 제십)
//   → 청련지옥구겸 15.9 (별 없음; 17.8 = 사흉 3단 천마천사 ★5, 불멸 용무기 18.2 아래). (격 0.5 포함)
// (예전: 악마/구겸 16.3 + 격 0.5 = 16.8에 모든 적 +8% → 보스 상당 18.8로 사흉 3단·용무기 백 다음 — 사다리를 넘었다)
// 검은 기운(dark 0..3): 단계마다 영웅을 감싸는 검은 오라가 짙어짐 (game.js heroAura: 청룡 옅게 → 군주 → 악마 짙게 → 구겸 가장 짙고 검은 연기).
export const AKMA_DRESS = { tint: 0.85, glow: 0.7, glowColor: '#b0100a', core: '#ff6a2a', flames: 5, fsc: 1 };
export const JUDGE_CRAFTS = [
  { id: 'cr_judge_weapon', kind: 'weapon', name: '청룡 심판의낫', look: '심판의낫', needs: 'palace', dark: 0,
    base: { warrior: [7100334], rogue: [7100334] }, lookSteps: { 1: 7100334, 3: 7100335, 5: 7100336 },
    pow: 12, opt: 'life', mats: { scale: 12, essence: 6, scroll: 1 }, gold: 9000, legend: true, judge: true },
  { id: 'cr_judge_weapon2', kind: 'weapon', name: '군주 청룡 심판의낫', look: '심판의낫', needs: 'aram', dark: 1,
    base: { warrior: [7100443], rogue: [7100443] }, pow: 12.5, opt: 'life', from: 'cr_judge_weapon',
    mats: { essence: 15, kalpa: 15, pearl: 1, scroll: 2 }, gold: 22000, legend: true, judge: true },
  { id: 'cr_judge_weapon3', kind: 'weapon', name: '악마 심판의낫', look: '심판의낫', needs: 'raid_hell', dark: 2,
    base: { warrior: [7100443], rogue: [7100443] }, dress: AKMA_DRESS, swing: true, // (사용자 2026-11-24: 군주 청룡 낫에 심연색 — AKMA_DRESS)
    pic: 'name', picName: '악마사냥꾼의낫', noCoordi: true, stars: 1, pow: 14.8, opt: 'life', from: 'cr_judge_weapon2',
    mats: { hoehan: 10, essence: 20, kalpa: 25, scroll: 3 }, gold: 40000, legend: true, judge: true },
  // 청련지옥구겸: 원작 청련지옥 낫(tools/sahyung_worn.json sh_cr9 — 전사에 놓고 모든 직업이 빌려 듦), 원작 그림 그대로(심연색 없이),
  // 악마 심판의낫에서 벼림 — 암흑왕(사흉 3단과 같은 관문)의 암흑의 결정과 회한옥'심.
  { id: 'cr_judge_weapon4', kind: 'weapon', name: '청련지옥구겸', look: '심판의낫', needs: 'raid_amheuk', dark: 3, worn: { all: 's_sh_cr9' },
    base: { warrior: [7100443], rogue: [7100443] }, swing: true,
    pic: 'name', picName: '청련지옥구겸', noCoordi: true, stars: 1, pow: 15.4, opt: 'life', from: 'cr_judge_weapon3',
    mats: { amgyeol: 10, hoehan: 12, essence: 20, kalpa: 30, scroll: 3 }, gold: 60000, legend: true, judge: true },
];
// 악마 심판의낫 straight from the 지하국대적 (game.js clearStage), now and then, for a class that wields it.
export const AKMA_DROP = 0.04;
for (const c of JUDGE_CRAFTS) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: CRAFT_GYEOK[c.id] || null, base: c.base, dress: c.dress, worn: c.worn && !c.worn.all ? c.worn : null, wornAll: c.worn && c.worn.all, lookSteps: c.lookSteps };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  // (공용: the 연 치장용 낫 for every class — the base look's ids are the same for all; tools/yeon_costume.py drew them on
  // each class's own frames, GEAR_DIR/ycostume_add)
  if (c.judge && c.base && c.base.warrior) for (const k of Object.keys(GEAR)) c.base[k] = c.base[k] || c.base.warrior;
  for (const k of c.only || Object.keys(GEAR)) specialBase(sp, k);
}
// The raids written after the crafted looks (지하국대적, 선계): their pieces' places in the lines now,
// at the ends, so no place a save holds moves (avatar.js LATE_RAIDS).
settleLateRaids();
// 방어구 추가 (armory.js): the 사신수 무신 set and more 투구·방패·망토, made last of all (their looks,
// where new to a line, at its end), so no place a save holds moves. Worn as 연's own items (base) or
// the original's laid on 연's heroes (worn: tools/musin_worn.py).
for (const c of ARMORY) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only || CLASSES.map(x => x.id)) specialBase(sp, k);
}

// ---------------------------------------------------------------- 최종 방패 (docs/9cha_rules.md, 2026-11-28)
// The shields' top, as the weapons': one grade for all (15 + 0.5 for its 격, ★5 17.5 — 현무불괴갑's, the armour's top, over 지배자방패 14.5),
// five of them, each the shield of one final weapon's nature (FINAL_ROLE): what it is good for is the blows it takes
// less of (FINAL_SHIELD_ROLE: from a boss or its lieutenant / a war's fighter / the crowd), its 격 when struck
// (gyeok.js FINAL_SHIELD_GYEOK), its lines and the status it wards. Worn as 바람의나라's own shields (사용자 2026-11-28: '더 화려한 방패'):
// 넥슨 아바타 서버가 그 방패를 든 아바타에서 떼어 연 몸틀의 손에 옮긴 코디(tools/baram_shield_worn.py → GEAR_DIR/ycostume_add
// "c9991xxx": base), 아이콘은 그 아이템 그림. Made at the smith (needs: the place that opens it) or, now and then, dropped there (dropFrom).
//   브리트라한의방패 — 용무기의 짝, 보스형     금린방패 — 사신수의 짝, PVP형
//   환인방패 — 태초의 짝, 사냥+보스           고대마령의방패 — 심연의 짝, PVP+보스
//   환웅의방패 — 심판의낫의 짝, 하이브리드+생명 (수라방패 ★5에서 벼림, 악마 심판의낫이 군주에서 나오듯)
// ---- final shield tuning (retune here) ----
export const FINAL_SHIELD_POW = 15;
// The share of a blow taken off, by who strikes (boss: a boss or its lieutenant; war: a fighter of 대항전·쟁; mob: the rest).
// The weapons' FINAL_ROLE numbers mirrored: 0.15 for a one-sided one, 0.1 + 0.1 for a two-sided, 0.06 on all for the 해태.
export const FINAL_SHIELD_ROLE = {
  cr_fshield_dragon: { boss: 0.15, war: 0, mob: 0 },
  cr_fshield_jujak: { boss: 0, war: 0.15, mob: 0 },
  cr_fshield_hwanin: { boss: 0.1, war: 0, mob: 0.1 },
  cr_fshield_hyeolgwi: { boss: 0.1, war: 0.1, mob: 0 },
  cr_fshield_haetae: { boss: 0.06, war: 0.06, mob: 0.06 },
};
const G_FSHIELD = '수호신물 (방패, 최고 등급 15)';
const FS_ONLY = ['warrior', 'rogue', 'mage', 'poet']; // the classes that carry a shield (avatar.js SHIELDED)
const fsBase = id => Object.fromEntries(FS_ONLY.map(c => [c, [id]]));
export const FINAL_SHIELDS = [
  { id: 'cr_fshield_dragon', name: '브리트라한의방패', base: fsBase(9991063), opt: 'boss', extra: 'critdmg', proc: 'barrier', ward: 'stun', gyeok: 'fs_yongmi',
    mats: { scale: 30, pearl: 3, silver3: 3, essence: 15, scroll: 3 }, gold: 45000, needs: 'raid_heaven', dropFrom: ['raid_heaven'] },
  { id: 'cr_fshield_jujak', name: '금린방패', base: fsBase(9991034), opt: 'guard', extra: 'final', proc: 'shock', ward: 'burn', gyeok: 'fs_jujak',
    mats: { sinsu_jujak: 8, ember: 25, kalpa: 20, scroll: 3 }, gold: 45000, needs: 'raid_agni', dropFrom: ['raid_agni'] },
  { id: 'cr_fshield_hwanin', name: '환인방패', base: fsBase(9991102), opt: 'haste', extra: 'floor', proc: 'shock', ward: 'para', gyeok: 'fs_hwanin',
    mats: { essence: 25, kalpa: 30, silver3: 2, scroll: 3 }, gold: 45000, needs: 'abyss4', dropFrom: ['abyss4', 'cow'] },
  { id: 'cr_fshield_hyeolgwi', name: '고대마령의방패', base: fsBase(9991031), opt: 'guard', extra: 'vamp', proc: 'barrier', ward: 'despair', gyeok: 'fs_hyeolgwi',
    mats: { soul: 25, hoehan: 6, kalpa: 25, scroll: 3 }, gold: 45000, needs: 'abyss', dropFrom: ['abyss2', 'abyss3', 'raid_hell'] },
  { id: 'cr_fshield_haetae', name: '환웅의방패', base: fsBase(9991101), opt: 'life', extra: 'regen', proc: 'barrier', ward: 'curse', gyeok: 'fs_haetae', from: 'cr_shield_sura',
    mats: { hoehan: 8, essence: 20, kalpa: 25, scroll: 3 }, gold: 45000, needs: 'raid_hell', dropFrom: ['raid_hell'] },
];
for (const f of FINAL_SHIELDS) {
  // (look: a name every shield line has, for a build without 연's heroes — no saved place moves)
  const c = { ...f, group: G_FSHIELD, kind: 'shield', only: FS_ONLY, look: '천성대방패', pow: FINAL_SHIELD_POW, legend: true, final: true };
  f.craft = c;
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: c.gyeok, ward: c.ward, base: c.base };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of FS_ONLY) specialBase(sp, k);
}
// 신 용궁 탑 레이드 (avatar.js V4_RAIDS): its set's places last of all, after the 수호신물, so no place a save holds moves.
settleLateRaids(V4_RAIDS);
// 사흉수 확장 (2026-11-28, sahyung.js): 사흉수 무기·방어구, 그다음 그 레이드들의 세트(V5_RAIDS) — 모든 것 뒤라 저장된 자리가 안 움직인다.
// 신규 장비 격 (2026-11-28, gyeok.js NEW_GEAR_GYEOK): 사흉수·이계의 도시 장비마다 계열의 격 하나. 사다리(docs "무기 등급 체계 정리")는
// 격을 넣은 값 그대로 — pow가 격의 반 등급을 품음(gyIn: specialPower가 더하지 않음), 저장된 자리·별·전투력 그대로.
const newGear = c => { c.gyIn = true; c.gyTier = NEW_GEAR_TIER[c.id] || null; return NEW_GEAR_GYEOK[c.id] || null; };
for (const c of SAHYUNG) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: c.egg ? '사흉수의 땅 보스' : '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: newGear(c), base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only || CLASSES.map(x => x.id)) specialBase(sp, k);
}
settleLateRaids(V5_RAIDS);
// (무기 등급 재점검 2026-11-29에 용무기 백을 제십 모습의 진주빛(BAEK_DRESS pal 'pearl', sp.baek)으로 바꿨던 것은 2026-11-29 '불멸 용무기·백 특수
// 아이템'에서 되돌림: cr_sh_dragon은 원작 불멸 용무기 그림·착용 레이어, 백은 원작 GM 용X제구'백 그대로의 스페셜(SAHYUNG_BAEK, 맨 끝).
// 진주빛 칠은 지금 원작 GM 백류가 없거나 맞지 않는 네 직업(sahyung.js BAEK_OWN: 무사·격투가·마도사·도깨비)의 백이 씀 — 그 직업 용무기 '제구'(BAEK_STEP)를 이 칠로.)
export const BAEK_STEP = 9;
// 그 네 직업의 백: 진주빛 흰색에 푸른 기운(pal pearlblue — 어두운 선은 짙은 남색으로 남겨 제구의 명암·무늬가 보임), 옅은 푸른 빛, 불꽃 없음.
export const BAEK_OWN_DRESS = { pal: 'pearlblue', tint: 0.9, glow: 0.5, glowColor: '#8cc0ff', core: '#d6e8ff', flames: 0, fsc: 0.6 };
// 백 ★5 (2026-12-06, 사용자 "외형도 제십류에 하얀색 버전으로 5성 기준으로"): 모든 직업이 그 직업 용무기 제십(BAEK5_STEP)을 이 칠로 —
// pal 'white': 밝은 곳은 거의 순백, 중간 밝기도 흰빛으로 끌어올리고, 어두운 선만 짙은 잿빛 남색으로 남겨 제십의 무늬가 보임.
// 옅은 흰 빛무리(파랗게 조금 차가운 흰빛)와 작은 흰 불꽃 둘. 진주빛 제구(BAEK_OWN_DRESS)보다 희고 밝게.
export const BAEK5_STEP = 10;
export const BAEK5_DRESS = { pal: 'white', tint: 0.92, glow: 0.7, glowColor: '#e6f0ff', core: '#ffffff', flames: 2, fsc: 0.55 };
export const BAEK_DRESS = { pal: 'pearl', tint: 0.9, glow: 0.95, glowColor: '#9fbcff', core: '#ffffff', flames: 3, fsc: 0.6 };

// ---------------------------------------------------------------- 무기 외형 등급 (무기 등급 재점검 2026-11-29)
// 사용자 "엔드템일수록 뭔가 더 화려한 감이 있어야지": 등급 사다리를 따라 겉모습도 오른다. 무기 그림·격 그림은 그대로 두고, 영웅 둘레의
// 빛(game.js heroAura — 미리 그린 빛 그림을 겹쳐 그림, 매 프레임 필터·shadowBlur 없음)이 단계마다 짙어진다:
//   0 일반·스페셜·레이드 세트 — 없음(무기 그림만)
//   1 전설(1·2차, 백제, 청룡·군주 심판의낫, 현대 총, 용무기 제칠·제팔) — 은은한 색 빛
//   2 최종(용무기 제구·제십, 사신수 지존, 악마 심판의낫, 심연 고유·태초, 사흉 1·2단) — 더 짙은 빛 + 둘레를 도는 빛 알갱이
//   3 꼭대기(사흉 3단 천마천사, 청련지옥구겸, 스페셜 용무기 백 ★1~★5 — ★5는 무기 그림도 흰빛 제십) — 숨쉬는 큰 빛 + 도는 고리 + 알갱이 더 많이 (격의 꽃: GYEOK_TIER 신화 빛)
//   4 맨 꼭대기(불멸 용무기, 2026-11-29) — 가장 화려하게: 더 큰 빛 + 엇갈려 도는 고리 둘(핏빛·금빛) + 알갱이 열 + 발밑에서 오르는 불티
// 심낫류는 빛 대신 검은 기운(dark 0..3: 청룡 옅게 → 군주 → 악마 짙게 → 구겸 가장 짙고 검은 연기 올라감).
//   (2026-12-18 등급별 외형 사다리, 사용자 "진품 등의 무기나 등급별 외형적 차이": 일반 → 진품 사이에 한 칸 —
//   0.5 사냥터 보스 진품: 옅은 금빛 + 도는 알갱이 둘, 0.7 레이드 진품과 깊은 사냥터의 진품: 조금 더 + 알갱이 셋. 1 전설도 알갱이 셋을 얹어
//   진품보다 한 칸 위로 읽히게. 무기 단련 +5부터는 따로 칼끝 반짝임(game.js enhGlint): +5 둘, +10 셋, +15 넷)
export const VISUAL_TIER = {
  0.5: { r: 18, a: 0.13, pulse: 0.05, motes: 2, ring: false, mk: 0.75 },
  0.7: { r: 20, a: 0.19, pulse: 0.06, motes: 3, ring: false, mk: 0.85 },
  1: { r: 22, a: 0.3, pulse: 0.05, motes: 3, ring: false },
  2: { r: 28, a: 0.48, pulse: 0.08, motes: 4, ring: false },
  3: { r: 36, a: 0.62, pulse: 0.14, motes: 7, ring: true },
  4: { r: 42, a: 0.7, pulse: 0.16, motes: 10, ring: true, ring2: true, embers: 6 },
};
export const JUDGE_DARK = [{ a: 0.22, r: 24, wisps: 0 }, { a: 0.36, r: 28, wisps: 0 }, { a: 0.52, r: 32, wisps: 3 }, { a: 0.7, r: 38, wisps: 6 }];
const SH_COLOR = { gwimun1: '120,255,200', gwimun2: '150,255,215', hwan1: '220,232,255', hwan2: '255,222,120', cheon1: '255,70,60', cheon2: '255,40,70' };
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
/** A worn weapon's look tier: { tier 0..3, color 'r,g,b', motes color, dark 0..3 (심낫류) }, or null for none.
 *  sp: its special (null for a plain place); dragonStep: the 용무기's step when the 용무기 is worn; sinsu: its 각인. */
export function weaponVisual(sp, dragonStep = 0, sinsu = null) {
  const st = sinsu && SINSU_TINT[sinsu] ? hexRgb(SINSU_TINT[sinsu]) : null;
  if (!sp) {
    if (dragonStep >= 9) return { tier: 2, color: st || '255,242,192', mote: st || '255,250,220' };
    if (dragonStep >= 7) return { tier: 1, color: '255,242,192' };
    return null;
  }
  const c = sp.craft;
  // 보스 진품 (조합·고유 아닌 것): 사냥터 진품은 옅은 금빛, 레이드 진품과 깊은 사냥터(LATE_SPECIAL.deep)의 진품은 그 위 한 칸 (레이드는 은빛 푸른 알갱이)
  if (!c && !sp.rarity && sp.src) return sp.raid ? { tier: 0.7, color: '190,215,255', mote: '225,238,255' }
    : sp.rank >= LATE_SPECIAL.deep ? { tier: 0.7, color: '255,214,120', mote: '255,240,190' } : { tier: 0.5, color: '255,214,120', mote: '255,240,190' };
  if (sp.rarity) return sp.taecho ? { tier: 2, color: '255,207,90', mote: '255,246,220' } : { tier: 2, color: '255,50,20', mote: '255,150,60' };
  if (!c) return null;
  if (c.judge) return { tier: [1, 1, 2, 3][c.dark || 0], dark: c.dark || 0 };
  // 불멸 용무기(fromDragon): 맨 꼭대기 4단, 원작 불멸 무기의 핏빛과 금빛 알갱이(제십의 사신수 각인 색은 둘째 고리에 남음).
  // 용무기 백(스페셜): 3단 흰 오러.
  if (c.fromDragon) { const A = SAHYUNG_AURA.bulmyeol; return { tier: 4, color: A.color, mote: A.mote, ring2: st || A.mote }; }
  if (c.special && c.aura && SAHYUNG_AURA[c.aura]) { const A = SAHYUNG_AURA[c.aura]; return { tier: 3, color: A.color, mote: A.mote }; }
  if (c.sahyung && SH_COLOR[c.sahyung]) return { tier: c.sahyung === 'cheon2' ? 3 : 2, color: SH_COLOR[c.sahyung], mote: SH_COLOR[c.sahyung] };
  // 사신수 공용 무기(청룡신검, 주작선장): 발밑에 연 원본 이펙트 고리를 계열 빛으로 (콜라보 EGG_AURA와 같은 길 —
  // 이펙트 하나를 발밑에 납작하게, 몸을 덮지 않음). 청룡 푸른 번개, 주작 불꽃, 백호 흰 칼바람, 현무 검푸른 기운.
  if (sp.kind === 'weapon' && (c.sinsu || c.perk)) { const k = c.perk || (sp.id === 'cr_sinsu_cheong' ? 'cheong' : 'jujak'); if (SINSU_WEAPON_AURA[k]) return { tier: 2, ...SINSU_WEAPON_AURA[k] }; }
  // (서라벌 유령구미호: 1단은 여우불의 옅은 푸른빛, 2단 황금구미호는 금빛 — 무기 자체의 빛은 region.js SR_*_DRESS)
  if (sp.kind === 'weapon' && c.region === 'silla') return c.regionStep >= 2 ? { tier: 2, color: REGION_COLOR.silla, mote: '255,240,190' } : { tier: 1, color: '150,205,255' };
  if (sp.kind === 'weapon' && c.region) return { tier: c.regionStep >= 2 ? 2 : 1, color: REGION_COLOR[c.region], mote: REGION_COLOR[c.region] };
  if (c.oldb) return { tier: 1, color: OLDB_COLOR.glow, mote: OLDB_COLOR.mote }; // (구바람 무기: 옛 종이빛)
  if (c.boss && BOSS_GEAR[c.bossGear]) { const A = BOSS_GEAR[c.bossGear].aura; return { tier: 1, color: A.color, mote: A.mote, bossFx: A.fx, bossK: A.k, bossTint: A.tint || null, bossBlades: A.blades || null }; } // (레이드 보스 장비: 보스 빛과 보스 그림 한 장)
  if (sp.kind === 'weapon' && (c.city || c.egg)) return { tier: 1, color: '120,230,255' };
  if (sp.kind === 'weapon' && c.collab && EGG_AURA[c.eggAura]) { const A = EGG_AURA[c.eggAura]; return { tier: 2, ...A }; }
  if (sp.kind === 'weapon' && (c.collab || c.flashy)) return { tier: c.flashy ? 2 : 1, color: c.flashy ? '255,214,120' : '255,150,190', mote: c.flashy ? '255,240,190' : '255,190,220' };
  if (sp.kind === 'weapon' && c.legend) return { tier: 1, color: '255,217,138' };
  return null;
}

// 이계의 도시 (2026-11-28, city.js): 현대 무기·방어구 — 모든 것 뒤. 사흉수의 총 셋은 현대 무기 줄로(수치·주된 곳: CITY_GUN_FIX).
for (const c of SAHYUNG) if (CITY_GUN_FIX[c.id]) { const f = CITY_GUN_FIX[c.id]; c.pow = f.pow; c.home = f.home; c.city = true; c.dropFrom = [...c.dropFrom, ...f.dropFrom]; }
for (const c of CITY) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: c.egg ? '이계의 도시 보스, 사흉수의 땅 보스' : '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: newGear(c), base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only || CLASSES.map(x => x.id)) specialBase(sp, k);
}
for (const id of Object.keys(CITY_GUN_FIX)) if (SPECIAL[id]) SPECIAL[id].srcName = '이계의 도시 보스, 사흉수의 땅 보스';
// 심연 개편 (2026-11-28): 피의 제단 레이드의 세트 — 맨 끝 (저장된 자리는 안 움직임)
settleLateRaids(V7_RAIDS);
settleLateRaids(V8_RAIDS); // (이계의 문 레이드, 2026-12-05: after all, so no saved place moves)
settleLateRaids(V9_RAIDS); // (백귀야행의 두 레이드, 2026-12-09: V8 뒤)
// 화려한 망토 (2026-11-29, capes.js): 원작 스타일룸의 등 아이템 — 모든 것 뒤(피의 제단 세트 뒤), 저장된 자리는 안 움직임.
// 주로 보스 드랍(game.js rollCape — craft.flashy, rollSpecial의 몫에서는 빠짐), 조합은 느린 길.
for (const c of CAPES) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: '보스 드랍, 대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 용무기 백 — 특별한 아이템 (2026-11-29, sahyung.js SAHYUNG_BAEK): 모든 것 뒤(화려한 망토 뒤) — 저장된 자리·아이디는 하나도 안 움직임.
// 조합 없음(game.js openCraft가 건너뜀), 그 자리 보스의 스페셜 몫(rollSpecial)으로만. 그림은 원작 GM 용X제구'백(아이콘·착용 레이어 s_sh_dragon_*).
{
  const c = SAHYUNG_BAEK;
  CRAFTS.push(c);
  // (srcName: 도감·장비 창의 획득처. 천장 수는 game.js BAEK_DROP.pity와 같게)
  const sp = { id: c.id, src: 'craft', srcName: '암흑왕 레이드, 피의 제단 레이드, 용암 대성당 보스가 떨어뜨림 (백 전용 천장: 못 받은 처치가 쌓일수록 확률이 오르고 50번째 처치에는 반드시, 다른 스페셜이 나와도 그대로), 조합 없음. 대장장이에서 재료로 5성까지 강화 (다시 얻으면 별 하나), 5성은 흰빛 용무기 제십 외형',
    raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: newGear(c), base: c.base, worn: c.worn,
    // (원작 GM 백류가 없는 직업: 그 직업 용무기 제구를 진주빛으로 — game.js가 sp.baek[직업]을 봄)
    baek: Object.fromEntries((c.baekOwn || []).map(k => [k, true])) };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 천축과 서라벌 (2026-12-05, region.js): 브리트라한 무기·방어구 6성·9성, 유령구미호·황금구미호·신라왕족·금관장식 — 용무기 백 뒤, 맨 끝(저장된 자리는 안 움직임).
for (const c of REGION) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: '대장장이 조합', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0,
    gyeok: null, base: c.base, worn: c.worn,
    // (서라벌 무기: 손에 든 원작 유령구미호의 옷 — 2단 금빛, 1단 푸른 여우불; 2단은 휘두를 때 금빛 베기: region.js SR_GOLD_DRESS·SR_SWING.
    //  천축 무기: 원작 브리트라한의 옅은 옷 — 1단 푸른 번짐, 2단 옅은 금빛: IN_BOLT_DRESS·IN_GILT_DRESS)
    ...(c.dress ? { dress: c.dress } : {}), ...(c.swing ? { swing: c.swing } : {}), ...(c.proc ? { proc: c.proc } : {}) };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
/** The pictures of the 천축·서라벌 pieces (tools/region_assets.py icons). */
export function regionPictures() {
  return regionNames();
}
// 명품의 (2026-12-05, myeongpum.js): 직업마다 원작 명품의 한 벌(의상 + 등, 궁사는 안대) — 용무기 백 뒤, 맨 끝(저장된 자리·아이디는 하나도 안 움직임).
// 대장장이 조합(타계 마령굴 정복 뒤)과 혼돈의 명부도·지하국대적·선계 레이드 보스의 드문 스페셜 몫. 그 직업만(only).
for (const c of MYEONGPUM) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: '대장장이 조합, 혼돈의 명부도, 지하국대적 레이드, 선계 레이드의 보스가 드물게 떨어뜨림', raid: false, craft: c, kind: c.kind,
    opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only) specialBase(sp, k);
}
// 이름난 투구 (2026-12-09, helms.js): 원작 스타일룸 투구 열둘, 레이드마다 하나 — 명품의 뒤, 맨 끝(저장된 자리·아이디는 하나도 안 움직임).
for (const c of HELMS) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: `대장장이 조합, ${c.dropFrom.map(r => (RAIDS.find(x => x.id === r) || { name: r }).name).join(', ')} 보스가 드물게 떨어뜨림`,
    raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 이스터에그 무기 (2026-12-10, egg.js): 콜라보(숨은 조건으로만, 전용 기술 sig)와 화려한 단품(레이드마다 하나) — 맨 끝, 모든 직업.
for (const c of EGG) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn,
    srcName: c.collab ? `풍문으로만 전해지는 무기: ${c.hint}` : `대장장이 조합 (${(RAIDS.find(x => x.id === c.needs) || { name: c.needs }).name}를 이긴 뒤), 그 보스가 드물게 떨어뜨림`,
    ...(c.sig ? { sig: c.sig } : {}),
    // (콜라보 무기의 휘두름 빛깔·칼의 옷: game.js가 SPECIAL에서 읽는데 craft에만 있어 이타치의 검붉은 휘두름도 안 먹었음, 2026-12-14)
    ...(c.swingTint ? { swingTint: c.swingTint } : {}), ...(c.dress ? { dress: c.dress } : {}) };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 패자의 황금 한 벌 (2026-12-13, champgear.js): 대회 챔피언 전용 셋 — 맨 끝, 모든 직업. 조합 없음(special), 떨어지지 않음(dropFrom 없음).
for (const c of CHAMP_GEAR) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn,
    srcName: `대회 챔피언 보상: ${c.how}. 별은 챔피언 휘장으로` };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 피의 제단의 둘째 갑옷 (2026-12-15, helms.js HELMS_LATE: 동국수호자명광갑주): 이름난 장비와 같은 길, 맨 끝(저장된 자리는 하나도 안 움직임).
for (const c of HELMS_LATE) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: `대장장이 조합, ${c.dropFrom.map(r => (RAIDS.find(x => x.id === r) || { name: r }).name).join(', ')} 보스가 드물게 떨어뜨림`,
    raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 끝판 갈래 장비 (2026-12-15, routes.js: 금강불괴, 천살성, 풍운조화 18등급): 이름난 장비와 같은 길, 맨 끝(저장된 자리는 하나도 안 움직임).
// 갈래 무기 셋(직업마다 이름과 그림이 다름)은 그 뒤.
for (const c of [...ROUTES, ...ROUTE_WEAPONS]) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: `대장장이 조합, ${c.dropFrom.map(r => (RAIDS.find(x => x.id === r) || { name: r }).name).join(', ')} 보스가 드물게 떨어뜨림`,
    raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only || CLASSES.map(x => x.id)) specialBase(sp, k);
}
// 영웅의 무기 줄 (2026-12-15, heroline.js: 스타일룸의 일만 → 영웅 무기, 직업마다 제 단만): 그 뒤에.
for (const c of HERO_WEAPONS) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', srcName: `대장장이 조합, ${c.dropFrom.map(r => (STAGES.find(x => x.id === r) || RAIDS.find(x => x.id === r) || { name: r }).name).join(', ')} 보스가 드물게 떨어뜨림`,
    raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only) specialBase(sp, k);
}
// 동명성왕신갑 망토 (2026-12-15, myeongpum.js DM_SINGAP): 무한장 열쇠교환상에서 열쇠로, 모든 직업 — 맨 끝(저장된 자리는 하나도 안 움직임).
for (const c of [DM_SINGAP]) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, worn: c.worn, srcName: c.how };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of CLASSES.map(x => x.id)) specialBase(sp, k);
}
/** The pictures of the 패자의 황금 (tools/champ_assets.py icons). */
export function champPictures() {
  return champNames();
}
/** The pictures of the 끝판 갈래 무기 (tools/route_weapon_assets.py icons). */
export function routeWeaponPictures() {
  return routeWeaponNames();
}
/** The pictures of the 이름난 투구 (tools/helm_assets.py icons). */
export function helmPictures() {
  return helmNames();
}
/** The pictures of the 명품의 pieces (tools/myeongpum_assets.py icons). */
export function myeongpumPictures() {
  return myeongpumNames();
}
/** The pictures of the 이계의 도시 pieces (tools/city_assets.py icons). */
export function cityPictures() {
  return cityNames();
}
/** The pictures of the 사흉수 pieces and the 청련지옥 낫 line (tools/sahyung_assets.py icons). */
export function sahyungPictures() {
  return [...sahyungNames(), ...JUDGE_CRAFTS.map(c => c.picName).filter(n => typeof n === 'string')];
}
/** The pictures of the 화려한 망토 (tools/cape_assets.py icons). */
export function capePictures() {
  return capeNames();
}

// ---------------------------------------------------------------- 장비 티어 (README "장비 티어")
// The crafted pieces' ranks as the ladder sets them (over the recipes' own pow, kept above as they
// were written). A rank r strikes ×(1 + 0.12 r); 체력 20 a rank (갑옷), 12 (투구). The ladder, weapons
// (boss-equivalent rank of the warrior, ★1; README "장비 티어"):
//   용무기 제십 17.2 > 사신수 ★5 17.0 > 악마 심판의낫 16.9 > 태초 16.8 > 용무기 제구 16.4 = 사신수 ★1
//   16.4 (≈ 군주 ★5) > 용무기 제팔 15.6 > 제칠 14.8 > 심연 14.5 > 군주 14.3 > 아이라바타 14 > 2차 13.5
//   > 청룡 심판 13.3 > 1차 11.5~12.5.
// (2026-12-06) 스페셜 용무기 백 17.0 → ★5 17.4 (별 0.1: ★3 = 제십 17.2, ★5 제십 동급, 천마천사 ★5 17.8·불멸 18.2 아래; sahyung.js).
// (2026-12-05) 서라벌 2단 황금구미호 17.2 = 용무기 제십, 명품의 무기 16.8 = 태초, 서라벌 1단 유령구미호 16.6 (제구 16.4 위),
//   천축 2단 브리트라한 9성 15.0, 1단 6성 14.4 (region.js REGION_TIER, myeongpum.js MP_TIER).
// 사신수 지존 (청룡신검·주작선장): 15.9 + 격 0.5 = 16.4 at ★1, the 용무기 제구's, above the 제팔; its stars
// a little each (SINSU_STAR 0.15: ★5 17.0), so it never passes the 제십. 현무불괴갑 15 (멸아갑 13 위),
// 백호환령부 14.5 (망토의 꼭대기): their stars as any piece's.
export const TIER_POW = { cr_sinsu_cheong: 15.9, cr_sinsu_jujak: 15.9, cr_sinsu_baekho: 14.5, cr_sinsu_hyeonmu: 15 };
export const SINSU_STAR = 0.15;
// 심연 고유·태초의 별 하나 (공격력 옵션 ×1.15가 붙어 사신수의 0.15보다 작게): 가장 깊은 층 13.8 → ★5 14.2, 보스 상당 17.1 → 17.6
// (사흉 3단 ★5 17.8·불멸 용무기 18.2 아래).
export const ABYSS_STAR = 0.1;
for (const c of CRAFTS) if (TIER_POW[c.id] !== undefined) c.pow = TIER_POW[c.id];
// The 사신수's gates: its 성물's raid won (SINSU_GATE). A piece already made is kept whatever.
// (장비 획득 곡선 2026-12-18, 사용자 "장비를 얻는 수준"): 사신수 지존은 지하국대적·선계의 권장 전투력이 셈한 무기(용무기 제구와 같은 16.4)인데 바루나(L15)를
//  이기고 성물 열셋(바루나 서너 판)이면 만들어져, L15~L31의 무기 진품·조합을 모두 건너뛰었다. 등급은 그대로, 문을 그 등급의 레이드로: 청룡신검·주작선장은
//  지하국대적(L27), 현무불괴갑(15.5)·백호환령부(15)는 신 용궁 탑(L22). 성물은 전처럼 제 레이드에서 모은다.
//  용의 비늘 한 벌(용마파천갑·용린방패 10, 용마멸아갑·용아투구 13)은 문이 없어 삼두룡(L7)의 비늘과 여의주로 13등급 갑옷과 투구가 나왔다:
//  10은 고대마령과 같은 흑술사(L9), 13은 비늘의 레이드 바루나(L15).
const CRAFT_NEEDS = { cr_sinsu_cheong: 'raid_hell', cr_sinsu_hyeonmu: 'raid_yonggung', cr_sinsu_jujak: 'raid_hell', cr_sinsu_baekho: 'raid_yonggung',
  cr_dragon_armor: 'raid_sorcerer', cr_dragon_shield: 'raid_sorcerer', cr_dragon_armor2: 'raid_varuna', cr_dragon_helm: 'raid_varuna' };
for (const c of CRAFTS) if (CRAFT_NEEDS[c.id]) c.needs = CRAFT_NEEDS[c.id];

// ---------------------------------------------------------------- 방어구 보조 옵션
// The pieces besides the weapon (갑옷·방패·투구·망토) of special grade and above carry a second
// option line besides their first, and the higher ones (a raid's, a deep ground's, the smith's
// 전설 and 사신수 pieces) a feature of their own besides (PROCS): not a weapon's 격, a way of the
// piece. Both follow from the piece's id (gearExtra), so a save holds nothing new and every old
// piece has them already. A line is a second line, not more power: the piece's rank, and so its
// health, guard and 전투력 base, stay as they were (combatPower counts the lines a little).
// ---- armor option tuning (retune here) ----
// Per line worn: crit +4%p chance (of 10%); critdmg +25% on a crit (×1.8 → ×2.05); final ×1.05;
// floor: the low end of the blow's roll (0.9..1.1) raised 8% (so 0.98..1.1); vamp: 0.5% of the
// hero's own blows back as health, at most vampCap of the most health a second; exp +8%.
export const GEAR_OPT = { crit: 0.04, critdmg: 0.25, final: 0.05, floor: 0.08, vamp: 0.005, vampCap: 0.015, exp: 0.08 };
export const EXTRA_OPTIONS = [
  { id: 'crit', text: '치명타 확률 +4%' },
  { id: 'critdmg', text: '치명타 피해 +25%' },
  { id: 'final', text: '최종 피해 +5%' },
  { id: 'floor', text: '최소 피해 +8%' },
  { id: 'vamp', text: '흡혈 0.5%' },
  { id: 'exp', text: '경험치 +8%' },
];
// The second line's pool by kind: low (an early ground's piece) and the more a high piece may draw.
// 갑옷 stays mostly with life; 방패 guard and the low end of a blow; 투구 the crit; 망토 speed and the rest.
const EXTRA_POOL = {
  armor: { low: ['life', 'regen', 'guard', 'exp'], high: ['vamp', 'final', 'crit'] },
  shield: { low: ['guard', 'regen', 'floor'], high: ['critdmg', 'boss', 'final'] },
  helmet: { low: ['crit', 'haste', 'mana'], high: ['floor', 'exp', 'critdmg'] },
  cape: { low: ['speed', 'magnet', 'regen'], high: ['critdmg', 'vamp', 'haste', 'final'] },
};
// The features (procs), by kind. cd: seconds between two.
//   barrier  호신강기 — every cd seconds a shield that takes k of the most health in blows.
//   killheal 흡정 — a kill heals k of the most health, chance a kill.
//   shock    진각 — struck, a shockwave round the hero (area tiles), dmg × the 격 power.
//   swift    질풍 — struck, speed +k for sec seconds.
// ---- armor proc tuning (retune here) ----
export const PROCS = {
  barrier: { name: '호신강기', cd: 18, k: 0.1, fx: 'k_p_protect', text: '18초마다 최대 체력 10%만큼 피해를 막는 보호막' },
  killheal: { name: '흡정', chance: 0.1, cd: 0.5, k: 0.02, fx: 'k_c_heal', text: '몬스터를 쓰러뜨리면 10% 확률로 체력 2% 회복' },
  shock: { name: '진각', cd: 4, area: 2, dmg: 1.5, fx: 'k_mk_quake', text: '맞으면 주변 2칸에 충격파(격 위력 ×1.5, 4초마다)' },
  swift: { name: '질풍', cd: 8, k: 0.35, sec: 2.5, fx: 'k_rp_walk', text: '맞으면 2.5초 동안 이동속도 +35%(8초마다)' },
  // (장비 다양성 2026-12-10: 특수 4종 → 8종. 새 넷은 기본 옵션 변경권으로만 새긴다 — 이미 가진 장비의 특수는 그대로)
  thorn: { name: '가시', cd: 1.5, dmg: 0.8, fx: 'k_mk_quake', text: '맞으면 때린 적에게 되받아치기(격 위력 ×0.8, 1.5초마다)' },
  mend: { name: '회생', cd: 12, k: 0.012, sec: 5, fx: 'k_c_heal', text: '맞으면 5초 동안 초당 체력 1.2% 회복(12초마다)' },
  rage: { name: '분노', k: 0.2, at: 0.4, text: '체력이 40% 아래면 주는 피해 +20%' },
  // (심연 적혈 무기 2026-12-10: 무기의 첫 특수 — 고대마령의적혈 10성만, region.js)
  blood: { name: '혈기', k: 0.03, max: 5, sec: 6, fx: 'k_ab_darkburst', text: '적을 쓰러뜨릴 때마다 6초 동안 주는 피해 +3%, 5번까지 쌓임' },
  hunter: { name: '추격', cd: 6, k: 0.12, move: 0.2, sec: 3, fx: 'k_rp_walk', text: '적을 쓰러뜨리면 3초 동안 주는 피해 +12%, 이동속도 +20%(6초마다)' },
  // (2차 개편 #81 고유 발동, 2026-12-13: 후반 레이드(등급 16 이상) 진품 무기에만, 레이드마다 하나 — WEAPON_PROCS)
  execute: { name: '참수', at: 0.25, k: 0.2, text: '체력 25% 아래 적에게 주는 피해 +20%' },
  sunder: { name: '파쇄', k: 0.02, max: 5, sec: 6, text: '같은 적을 칠 때마다 그 적이 받는 피해 +2%, 5번까지 (6초)' },
  echo: { name: '여운', chance: 0.06, cd: 0.3, text: '맞힐 때 6% 확률로 같은 피해가 한 번 더 들어간다' },
};
export const WEAPON_PROCS = ['execute', 'sunder', 'echo'];
/** What 특수 a kind may take by the 기본 옵션 변경권 (the first two are the kind's own draw, PROC_POOL). */
export const PROC_PICK = { armor: ['barrier', 'killheal', 'thorn', 'mend', 'rage'], shield: ['shock', 'barrier', 'thorn', 'rage'], helmet: ['killheal', 'shock', 'mend', 'rage', 'hunter'], cape: ['swift', 'killheal', 'hunter', 'mend'] };
const PROC_POOL = { armor: ['barrier', 'killheal'], shield: ['shock', 'barrier'], helmet: ['killheal', 'shock'], cape: ['swift', 'killheal'] };
const OPT_TEXT = Object.fromEntries([...OPTIONS, ...EXTRA_OPTIONS, ...Object.values(BOSS_OPTS)].map(o => [o.id, o.text])); // (보스 장비의 보스마다 다른 옵션: bossgear.js BOSS_OPTS)
/** A piece's high grade: a raid's, a deep ground's (rank 15+), the smith's 전설·사신수 (rank 10+). */
function highPiece(sp) {
  return sp.craft ? sp.craft.pow >= 10 : sp.raid || sp.rank >= 15;
}
function idHash(id) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
/** The second line and the feature of a piece besides the weapon, from its id: { extra, proc }. */
export function gearExtra(sp) {
  if (!sp || sp.kind === 'weapon' || sp.rarity || !EXTRA_POOL[sp.kind]) return { extra: null, proc: null };
  // A piece whose lines are written for it (armory.js: the 무신 set's, by its 신수).
  if (sp.craft && sp.craft.extra) return { extra: sp.craft.extra, proc: sp.craft.proc || null };
  const h = idHash(sp.id), high = highPiece(sp), pool = EXTRA_POOL[sp.kind];
  const first = sp.opt && sp.opt.id;
  const from = (high ? [...pool.low, ...pool.high] : pool.low).filter(o => o !== first && o !== 'power');
  // A high piece draws its line from the high half two times in three (an offensive line likelier).
  const pick = high && h % 3 ? pool.high.filter(o => o !== first) : from;
  const extra = pick[(h >>> 4) % pick.length];
  const procs = PROC_POOL[sp.kind];
  const proc = high ? procs[(h >>> 12) % procs.length] : null;
  return { extra, proc };
}
/** Every option id of a special (its first, then the rest). */
export function optIds(sp) {
  return sp.opts || (sp.opt ? [sp.opt.id] : []);
}
for (const sp of SPECIALS) {
  // 고유 발동: a late raid's weapon (rank RAID_LATE.from and over) its raid's own (WEAPON_PROCS, by the raid's id)
  if (sp.kind === 'weapon' && sp.raid && sp.rank >= RAID_LATE.from && !sp.craft && !sp.rarity) {
    sp.proc = WEAPON_PROCS[idHash(sp.src) % WEAPON_PROCS.length];
    sp.opt = { ...sp.opt, text: `${sp.opt.text}, ${PROCS[sp.proc].name}` };
    continue;
  }
  const { extra, proc } = gearExtra(sp);
  if (!extra && !proc) continue;
  const first = sp.opt.id;
  sp.opts = extra ? [first, extra] : [first];
  sp.extra = extra;
  sp.proc = proc;
  // A new object: OPTIONS' own entries are shared by many pieces.
  sp.opt = { id: first, text: [OPT_TEXT[first], extra && OPT_TEXT[extra], proc && PROCS[proc].name].filter(Boolean).join(', ') };
  sp.optLines = [OPT_TEXT[first], extra && OPT_TEXT[extra]].filter(Boolean);
}

// Worn looks where 연's own item layer (yhero2's map) is missing or broken, as 연's 치장용 copy of
// the piece or its nearest kin (game.js yGearVariants; the icon follows the look, game.js wornIcon).
// The 용무기 by step, where the build's map repeats a lower step's sword (연's 칠~십 have no plain
// layer for these classes): {cls: {step: costume id}}.
export const DRAGON_LOOK = {
  warrior: { 7: 7100286, 8: 7100528, 9: 7100538, 10: 7100655 },
  rogue: { 7: 7100287, 8: 7100529, 9: 7100539, 10: 7100656 },
  mage: { 7: 7100288, 8: 7100530, 9: 7100540 },
  poet: { 7: 7100289, 8: 7100531, 9: 7100541, 10: 7100658 },
  archer: { 4: 7100283 },
  reaper: { 9: 7100640, 10: 7100664 },
};
// A slot's look by its variant (or the piece's name): {cls: {kind: {variant | name: costume id}}}.
// 용마제육투구 (202037) and 용천제사·제육투구 (202041, 202043) came out of the build drawn wrong (a
// flower, a straw hat): the 제사 as its 치장용, the 제육 (no 치장용) as the 제칠's. The 격투가's and
// 천인's 용왕의용포 has no outfit of its own in the build (the others wear their 멸아): the 멸아
// look their dragon armour wears.
export const LOOK_FIX = {
  warrior: { helmet: { 202037: 7100608 } },
  rogue: { helmet: { 202041: 7100381, 202043: 7100609 } },
  monk: { armor: { 용왕의용포: 7100552 } },
  celestial: { armor: { 용왕의용포: 7100690 } },
};

/**
 * What a crafted piece's next star costs. Old-style pieces: their recipe's first material.
 * Legendary pieces: 겁화의 파편, as in today's client. The 용무기 (sp null) climbs 제일 to 제십
 * like the client's: 은나무 파편 to 제오, 은나무 조각 (and 여의주) to 제구, and a 은나무 가지 for 제십.
 */
/** 별에 드는 귀한 재료의 차례 (starMatsBase): 조합 재료 가운데 앞의 것 하나. */
export const STAR_SIG = ['amgyeol', 'igyecore', 'hoehan', 'seongi', 'jinju', 'hyeoljeong', 'igye', 'naga', 'geumgwan', 'essence'];
function starMatsBase(sp, star) {
  if (!sp) {
    if (star <= 4) return { mats: Object.assign({ silver1: 2 * star + 2 }, star === 4 ? { pearl: 1 } : {}), gold: 500 * star };
    if (star <= 8) return { mats: Object.assign({ silver2: star, scale: 5 }, star % 2 === 0 ? { pearl: 1 } : {}), gold: 1500 * star };
    // 제구 → 제십: three 은나무 가지 (was one), only from the last raids and the 끝없는 지옥 (MATS.silver3).
    return { mats: { silver3: 3, pearl: 2, essence: 10 }, gold: 50000 };
  }
  // (a 고유 — 심연·태초, never crafted, never dropped twice — climbs as a legendary does, on 겁화의 파편, dearer:
  // 사용자 2026-11-23, 심연·태초도 당연히 강화가 되어야)
  if (!sp.craft) {
    const need = { kalpa: 3 * star + 3 };
    if (star >= 3) need.scroll = 1;
    return { mats: need, gold: 3000 * star };
  }
  // (용무기 백, 2026-12-06: 제 별 값 — sahyung.js BAEK_STAR_MATS)
  if (sp.craft.starMats && sp.craft.starMats[star]) { const r = sp.craft.starMats[star]; return { mats: { ...r.mats }, gold: r.gold }; }
  if (sp.craft.legend) {
    const need = { kalpa: (sp.craft.from ? 3 : 2) * star + 2 };
    if (star === 4) need.scroll = 1;
    // (장비 획득 곡선 2026-12-18): 별이 겁화(사냥 한 판에 스무 개 남짓, 사용자 저장 1,794개)뿐이라 19등급 ★1 → ★5(20등급)가 사냥 세 판이었다.
    // 14등급부터는 그 장비 조합의 가장 귀한 재료(STAR_SIG 차례)도 든다: 14~16.9는 ★2~★5에 1, 1, 2, 2, 17부터는 1, 2, 3, 4 (CRAFT_COST.star 배: 2, 3, 5, 6).
    const sig = (sp.craft.pow || 0) >= 14 ? STAR_SIG.find(m => (sp.craft.mats || {})[m]) : null;
    if (sig) need[sig] = (sp.craft.pow >= 17 ? star : Math.ceil(star / 2));
    return { mats: need, gold: 1000 * star * (sp.craft.from ? 2 : 1) };
  }
  const first = Object.keys(sp.craft.mats)[0];
  const need = { [first]: 2 * star + 2 };
  if (star === 4 && first === 'scale') need.pearl = 1;
  return { mats: need, gold: 300 * star };
}

/** The 용무기 line of each class, 제일 to 제십 (today's client's names). */
const NUM = ['일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'];
const DRAGON_LINE = { warrior: ['용마제', '검'], rogue: ['용천제', '검'], mage: ['용랑제', '봉'], poet: ['용겸제', '봉'], archer: ['용섬제', '궁'], lancer: ['용무제', '창'], monk: ['용비제', '권갑'], magus: ['용화제', '단봉'], celestial: ['용주제', '도'], dokkaebi: ['용린제', '퇴'], reaper: ['용라제', '명도'] };
export const DRAGON_MAX = 10;
export function dragonName(cls, step) {
  const [a, b] = DRAGON_LINE[cls];
  return a + NUM[Math.max(1, Math.min(DRAGON_MAX, step)) - 1] + b;
}

/** The picture name (today's client's item render) of a crafted piece at a star, or null. */
export function craftPicture(sp, cls, star = 1) {
  const c = sp && sp.craft;
  if (!c || !c.pic) return null;
  const name = typeof c.name === 'string' ? c.name : c.name[cls];
  // A piece with a 진' form (the 사신수 지존 장비) shows it from ★5.
  if (c.picTop && star >= 5) return c.picTop;
  // A piece with no picture of its own name (악마 심판의낫): the original piece it is made after.
  if (c.picName) return typeof c.picName === 'string' ? c.picName : c.picName[cls]; // (사흉수 장비: 직업마다)
  return c.steps ? name + c.steps[Math.max(1, Math.min(c.steps.length, star)) - 1] + '성' : name;
}

/** Every piece worn in today's look (its name at each star, kind), for the dress-room renders. */
export function coordiPieces() {
  const out = new Map();
  for (const cls of Object.keys(DRAGON_LINE)) for (let i = 1; i <= DRAGON_MAX; i++) out.set(dragonName(cls, i), 'weapon');
  for (const c of CRAFTS) {
    if (!c.pic || c.noCoordi) continue;
    for (const cls of craftClasses(c)) for (let st = 1; st <= 5; st++) out.set(craftPicture(SPECIAL[c.id], cls, st), c.kind);
  }
  return [...out].map(([name, kind]) => ({ name, kind }));
}

/** Every picture the gear can use, for tools/fetch_gear.py. */
export function gearPictures() {
  const out = new Set();
  for (const cls of Object.keys(DRAGON_LINE)) for (let i = 1; i <= DRAGON_MAX; i++) out.add(dragonName(cls, i));
  for (const c of CRAFTS) {
    if (!c.pic) continue;
    for (const cls of craftClasses(c)) for (let st = 1; st <= 5; st++) out.add(craftPicture(SPECIAL[c.id], cls, st));
  }
  return [...out];
}

/** The classes a crafted piece is made for (`only`, else every class). */
function craftClasses(c) {
  return Object.keys(DRAGON_LINE).filter(cls => !c.only || c.only.includes(cls));
}

// Pieces of the lines (avatar.js GEAR) whose 연 icon is another item's — 연 has no item of that
// name, so the build's map gave the piece a kin's layer and icon (철검 showed 바람홍옥검, the
// shields 수라방패, the later classes' 해골갑옷 a 용 outfit ...). These show the original's own icon
// by name instead (the official item render, tools/fetch_icons.py; game.js nameIcon); the hero
// still wears the 연 layer. Found by the icon audit: every 도감 row whose icon's item is not the
// piece, kept where the avatar server has the name (tools/item_catalog.json).
export const NAME_ICONS = new Set(['철검', '삼첨도', '일월대도', '흑단화염장', '남자기모노', '황혼의갑주', '해골갑옷',
  '대나무방패', '떡갈나무방패', '문신방패', '팔세지도', '일광방패', '월광방패', '주술방패', '거울방패', '청룡의검', '불의갑주',
  '저주의단검', '백화검', '무도가옷', '건곤권', '백운장', '백선마봉', '하늘개비', '초롱', '검정깃발', '여명의치마', '초록색궁포',
  // the legendary sets' looks as the lines hold them (★1 names)
  '고대마령투구1성', '금린화월관1성', '태염무신금잠1성', "용아투구'마1성", "용아투구'천1성", '고대마령모자1성', '금린추월관1성',
  '태광천신금잠1성', "용아천관'랑1성", "용아천관'겸1성", '금린화월1성', '무신귀갑주1성', '금린추월1성', '천신부금장1성']);

/** What tools/fetch_icons.py fetches: every crafted piece's pictures (gear), the lines' pieces
 *  shown by name (NAME_ICONS) and the materials' 연 item ids. */
export function iconPictures() {
  const gear = gearPictures();
  const mats = Object.fromEntries(Object.entries(MATS).filter(([, m]) => m.yeon).map(([id, m]) => [id, m.yeon]));
  return { gear, names: [...NAME_ICONS].filter(n => !gear.includes(n)), mats };
}

/** The 용무기 recipe: the class's best hunting-ground weapon at ★3, scales, a pearl and gold. */
export function craftRecipe(cls) {
  const list = plainList(cls, 'weapon');
  // (사용자 2026-11-24: 기본 무기 ★3은 사본 다섯 개가 들어 만들기 어려웠다 — 기본 무기 하나(★1)면 된다)
  return craftScaled({ base: list[list.length - 1], star: 1, mats: { scale: 15, pearl: 1 }, gold: 3000 }, CRAFT_COST.dragon);
}

/** Copies needed to raise a piece from a star to the next (★1→★2 two, … ★4→★5 five). */
export const STAR_MAX = 5;
export function starCost(star) {
  return { copies: star + 1, gold: 150 * star * star };
}

// ---------------------------------------------------------------- 끝없는 지옥's loot
// The 끝없는 지옥's weapons, only there: 고유 only (gold: a Diablo II name, fixed affixes and its own
// 격, a 연 effect), one of a kind and a real find. Each is kept in progress.abyssLoot
// ({ id: { kind, rarity: 'unique', rank, u } }) and registered as a special ('sp:ab…' in the bag,
// weaponSp when worn), so the bag, the equip window, the forge's stars and the 전투력 take it as
// they take any special. color: its beam and name in the dark, ui: its name on the parchment
// windows. Its power is its depth's (abyssPower), under the 용무기 제십's: ABYSS_HUNT is its edge. (An old save's 마법 and
// 희귀 pieces, from when there were three grades, load as 고유: loadAbyssLoot.)
export const RARITY = {
  // (pow 2 → 4.3: 심연 고유가 14.5로 최종 무기(16.4~17.2)보다 낮았다 — 사용자 2026-11-23: 최종 무기는 모두 최고 등급,
  // 성격만 다르게. 태초는 그 위 +2 대신 같은 등급(TAECHO_EDGE.pow 0), 사냥 쪽 특색(mob·fresh)은 그대로)
  unique: { name: '고유', color: '#d8a64a', ui: '#a0601a', pow: 4.3 },
};
// Their looks: one of 연's own high named weapons per class (its 코디 weapon layer, ABYSS_BASE: the
// 진일염화검 and its 염화 kin, the 진'청일기창 ...), "dressed" in the abyss's colours by the game:
// the weapon's pixels (and the swing trail its sheet carries) darkened to black and blood red, a
// red glow round it and 연's fire tongues (the archer's 화염벽) standing along the blade, following it
// cell by cell in every direction (game.js dressedSheet, bladePoints). ABYSS_DRESS sets how much by
// rarity. Where a build lacks the layer the plain line's iron or steel one is worn instead
// (ABYSS_LOOK_TIER, also its icon then). The look is only the look: the power is the abyss's rank's.
// ---- abyss weapon tuning (retune here) ----
// (사용자 2026-11-29 "심연무기는 왜 외형 변경된거야??": 무기 등급 재점검(12ef99c)이 전사·도적을 암흑지옥검·암흑지옥도로
// 바꿨던 것을 되돌림 — 요청한 적 없는 외형 변경. 전사 진일염화검·도적 진'청일기창, 그림·아이콘 모두 그 전 그대로.)
export const ABYSS_BASE = {
  warrior: [7100495, '진일염화검'], rogue: [7100303, "진'청일기창"], mage: [7100498, '청염단강봉'],
  poet: [7100305, "진'적염곤봉"], archer: [7100500, '흑일멸화궁'], lancer: [7100501, '백일신멸창'],
  monk: [7100499, '백운뇌권갑'], magus: [9988277, '적혼의 단봉'], celestial: [7100502, '청월염표창'],
  dokkaebi: [7100503, '적월염퇴'], reaper: [7100654, '선일태도'],
};
// tint: how far to black-red (0..1); glow: the red halo's strength; flames: tongues along the blade;
// fsc: their size.
export const ABYSS_DRESS = { tint: 1, glow: 0.65, flames: 5, fsc: 1 };
export const ABYSS_LOOK_TIER = {
  plain: { warrior: 1, rogue: 2, mage: 1, poet: 1, archer: 2, lancer: 2, monk: 2, magus: 2, celestial: 2, dokkaebi: 2, reaper: 2 },
  dark: { warrior: 1, rogue: 2, mage: 4, poet: 1, archer: 3, lancer: 4, monk: 3, magus: 4, celestial: 4, dokkaebi: 4, reaper: 4 },
};
// What the weapon does as it strikes, the same for every weapon of a kind: black and burning fire,
// 연's own pictures layered (tools/yeon_abyss_fx.json, fx k_ab_*: 연's 심연 weapon effects, the hell
// raid's 난무, 누라리횬's smoke and dark explosion, the boss fires). Each look is layers of
// [fx, scale, dy, delay s]: the dark first, the fire flaring over it a moment later. Two kinds: the
// close-in weapons (a dark-red slash and a spray of embers; a unique's heavier blow a dark burst
// with a molten fireball rising out of it) and the far ones, bows and casters' staves, fans and
// gourds (black smoke and embers where the blow lands; a unique's the hell raid's black smoke and
// fire). A caster's blow lands on its target as an arrow does, so they share the far set.
export const ABYSS_SWING = {
  melee: { hit: [['k_ab_slash', 1, 0, 0], ['k_ab_embers', 1.1, -6, 0.08]],
    heavy: [['k_ab_darkburst', 0.6, 0, 0], ['k_ab_molten', 0.45, -10, 0.15]] },
  ranged: { hit: [['k_ab_smoke', 0.6, 0, 0], ['k_ab_embers', 1.2, -6, 0.05]],
    heavy: [['k_ab_spree', 1, 0, 0]] },
};
// size (× the layers' own), seconds between strikes' effects, the heavy blow every hcd s.
export const SWING_OF = { scale: 1.05, cd: 0.45, heavy: 1, hcd: 2 };
// 악마 심판의낫 strikes with these too (it is dressed as the 끝없는 지옥's weapons are).
for (const c of JUDGE_CRAFTS) if (c.swing) SPECIAL[c.id].swing = SWING_OF;
// A far weapon's flying spells and arrows leave a trail: puffs of black smoke and embers behind
// them, every cd seconds while they fly.
// The strike effects' size against the hero (a blow of the weapon, not a spell of its own).
export const ABYSS_FX_K = 0.75;
export const ABYSS_TRAIL = { layers: [['k_ab_smoke', 0.24], ['k_ab_embers', 0.55]], scale: 1, cd: 0.05 };
export const MELEE_WEAPON = new Set(['warrior', 'rogue', 'lancer', 'monk', 'dokkaebi', 'reaper']);
// The uniques: names after Diablo II's, each with a dark look that fits it and a 격 out of
// gyeok.js (연's own effect, to match the look: poison for the fang, fire for the horn ...).
export const ABYSS_UNIQUES = [
  { u: 'raven', name: '피의 까마귀 발톱', opts: ['power', 'speed'], gyeok: 'ab_saseong' },
  { u: 'andariel', name: '안다리엘의 독니', opts: ['power', 'regen'], gyeok: 'ab_maengdok' },
  { u: 'mephisto', name: '메피스토의 증오', opts: ['haste', 'mana', 'power'], gyeok: 'ab_binggyeol' },
  { u: 'diablo', name: '공포의 군주의 뿔', opts: ['power', 'life'], gyeok: 'ab_yeomryeong' },
  { u: 'baal', name: '바알의 세계석 조각', opts: ['power', 'haste', 'guard'], gyeok: 'ab_jiok' },
  { u: 'tyrael', name: '티리엘의 맹세', opts: ['speed', 'regen', 'haste'], gyeok: 'ab_nakroe' },
  { u: 'cow', name: '소 왕의 뿔', opts: ['power', 'magnet'], gyeok: 'ab_gijeol' },
  // 태초의 무기: the 일본 1차 weapons of old, one per class and no 성, as they were at the beginning,
  // in a golden-white light (TAECHO_DRESS). Only the 세계석 요새's lord and the 소 왕 drop them.
  { u: 'taecho', name: 'TAECHO', opts: ['power', 'haste', 'life'], gyeok: 'taechogwang', taecho: true },
];
// 태초의 무기's look: an old 바람 weapon in 연's own drawing for the class (its plain id in the hero's
// layers), and its name. The first four: their 일본 1차 weapons. The classes old 바람 lacked: an old
// weapon 연 draws for them that suits them (금홍단봉, 청월표창, 신일태도 are old 바람's too; the
// 도깨비 the 청룡의검, the 창술사 the long 흑단화염장). The 궁사 and 권사 have no old weapon 연 draws:
// their 일본 line's (흑일 bow, 섬월권갑).
// The first four wear old 바람's own picture of the weapon (TAECHO_CLASSIC: its old item picture, one only),
// laid each frame along where 연's drawing of it is held (game.js classicSheet), so it swings as 연's.
// (Off: laid by machine the old pictures did not sit well in 연's hands, so 태초 wears 연's own
// drawing of the weapon. Fill this in to bring them back.)
export const TAECHO_CLASSIC = {};
// Each old picture's line, in its own pixels: [handle's end x, y, tip x, y, size, up] (they lie every
// way: the spear and staff flat, the sword and the rod aslant). size: against 연's weapon's length
// (진일신검's lightning blade spreads wide, so less); up: the tip turned upward where 연 holds the
// weapon pointing down (the 주술사's rod), so the old staff stands by the shoulder, not behind the body.
export const CLASSIC_AXIS = {
  '진일신검1성': [39, 28, 9, 0, 0.62, false], '청일기창1성': [105, 5, 0, 5, 1, false],
  '황염곤봉1성': [83, 9, 0, 9, 1, true], '적염곤봉1성': [2, 31, 21, 0, 1, false],
};
// The 태초 weapons are the original's 칠지천지환 line (its blades come out of a gauntlet), one of each
// class's kind, as the original draws them worn laid on 연's heroes (tools/sinsu_worn.py, layers
// "s_tc_<class>", the gauntlet on the fist), dressed in the same gold-white. The 격투가's, with no
// glove of the line, the 칠지천지환영검. TAECHO_BASE's ids: the look where a build lacks the layers.
export const TAECHO_WORN = byClass(c => 's_tc_' + c);
export const TAECHO_BASE = {
  warrior: [1171, '칠지천지환검'], rogue: [1272, '칠지천지환도'], mage: [1372, '칠지천지환봉'], poet: [1471, '칠지천지환장'],
  archer: [220077, '칠지천지환궁'], lancer: [1324, '칠지천지환창'], monk: [70025, '칠지천지환영검'], magus: [330064, '칠지천지환단봉'],
  celestial: [260048, '칠지천지환구겸'], dokkaebi: [1020, '칠지천지환화도'], reaper: [310026, '칠지천지환명도'],
};
// The abyss uniques' looks beyond the 전사·도적: the original's black and red weapons laid on 연's
// heroes (layers "s_ab_<class>"; ABYSS_BASE where a build lacks them), dressed black, blood and fire:
// 주술사 고대마령의적혈장, 도사 할로윈천마적혈봉, 궁사 할로윈천마적혈궁, 격투가 주박권법혈천장갑,
// 마도사 할로윈천마암흑단봉, 천인 흑옥방천극, 도깨비 고대마령의적혈봉, 차사 사혼명도. The 창술사 wears
// the original's 백만베기창 laid as a long spear (tools/sinsu_worn.json ab_lancer); 연's own 청염멸창
// (id 7100524) is the alternative: set ABYSS_BASE.lancer to it and drop 'lancer' from ABYSS_LAID.
const ABYSS_LAID = ['mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'];
export const ABYSS_WORN = Object.fromEntries(ABYSS_LAID.map(c => [c, 's_ab_' + c]));
// Laid too, to swap in by this one line: 인어삼지창 's_ab_lancer_trident', 진명삼지창 's_ab_lancer_jinmyeong'.
// ABYSS_WORN.lancer = 's_ab_lancer_trident';
// 태초 and the abyss uniques are the top of the weapons: their 격 drawn this much larger again
// (the picture only; GYEOK_TIER's reach by rank is unchanged).
export const TOP_GYEOK_FX = { taecho: 1.6, abyss: 1.4 };
// pal: the recolour (pale gold, the weapon's own shading kept); glowColor and the white core; the
// sparks along the blade are 연's own fire tongues turned to gold-white light; fx: the strike's
// effects (the abyss ones) in gold-white.
// 태초의 무기's own way (WEAPON_FAMILY.taecho): the first blow. A foe struck at its full health takes
// fresh more (the crowd at every first blow, a boss once, never a war's fighter); the crowd mob more
// besides. "Every foe" is the 심판의낫's alone, and the abyss's dark burst its uniques' alone (태초's
// light bursts as its 격, 태초광명). It stands pow ranks above an abyss unique of the deepest floor
// (11.5 + 2 = 13.5; with its 공격력 option a boss ×3.01, rank 16.8, under the 용무기 제십's 17.2); a
// crowd ×3.46 (×4.85 its first blow), the most outside the abyss, where an abyss unique's own hunt
// (×3.78) is better still.
export const TAECHO_EDGE = { pow: 0, all: 0, mob: 0.15, fresh: 0.4 };
export const TAECHO_DRESS = { pal: 'gold', tint: 0.45, classicTint: 0.12, glow: 0.85, glowColor: '#ffcf5a', core: '#fff6dc', flames: 4, fsc: 0.75, fxTint: { default: 'grayscale(1) sepia(0.55) saturate(1.8) brightness(2.1)',
    // the dark ones (smoke, the dark burst) turned over first: their black becomes light
    k_ab_smoke: 'grayscale(1) invert(1) sepia(0.5) saturate(1.6) brightness(1.05)',
    k_ab_darkburst: 'grayscale(1) invert(1) sepia(0.5) saturate(1.6) brightness(1.05)' } };
// How rare: of the 세계석 요새 lord's own drops (ABYSS_DROP.boss, 20%) a quarter, about one hunt in
// twenty; the 소 왕, besides his horn, one hunt in eight (it was 30% a kill: three cow runs a 태초).
const TAECHO_DROP = { abyss4: 0.25, cow: 0.12 };
export function taechoChance(stage) { return TAECHO_DROP[stage] || 0; }
const OPT_BY = Object.fromEntries(OPTIONS.map(o => [o.id, o]));

function abyssSpecial(id, d) {
  const un = ABYSS_UNIQUES.find(x => x.u === d.u) || ABYSS_UNIQUES[0];
  const opts = un.opts.filter(o => OPT_BY[o]);
  const T = un.taecho;
  return { id, src: 'abyss', srcName: '끝없는 지옥', raid: false, kind: d.kind, rank: d.rank, rarity: d.rarity,
    opts, opt: { id: opts[0], text: opts.map(o => OPT_BY[o].text).join(', ') }, gyeok: un.gyeok,
    ward: null, abName: T ? Object.fromEntries(Object.entries(TAECHO_BASE).map(([c, [, n]]) => [c, '태초의 ' + n])) : un.name,
    taecho: !!T, classic: T ? TAECHO_CLASSIC : null,
    // The look on the hero (a plain weapon's) and the strike's effect.
    lookTier: ABYSS_LOOK_TIER.dark, base: T ? TAECHO_BASE : ABYSS_BASE, dress: T ? TAECHO_DRESS : ABYSS_DRESS, swing: SWING_OF,
    worn: T ? TAECHO_WORN : ABYSS_WORN };
}
function registerAbyss(id, d) {
  return (SPECIAL[id] = abyssSpecial(id, d));
}
/** What a unique not yet found would be (the 도감's row for it): built, not kept or registered. */
export function abyssPreview(u, rank = 26) {
  return abyssSpecial('abprev_' + u, { kind: 'weapon', rarity: 'unique', rank, u });
}

// ---- 도감's hints (game.js codexHidden) ----
// The hidden top weapons the 도감 does not name the way to: until one is found, a line in the voice
// of an old 바람 NPC, true to where and how rare (keep in step with game.js ABYSS_DROP / rollAbyss /
// clearStage and TAECHO_DROP, AKMA_DROP above). The 끝없는 지옥 opens once 철상지옥 is conquered
// three times; on its four floors (and the cows') a boss drops a unique one time in twenty (sure on the 25th), a leader
// 1.5%, a champion 0.15% (game.js ABYSS_DROP), which of the six at random, stronger the deeper the floor. The 소 왕 always
// drops his horn, and a 태초 one hunt in eight; the 세계석 요새's lord a 태초 one in eighty (5% × 25%; both sure on the 30th).
// The 소 레벨 opens one 세계석 요새 conquest in four. 악마 심판의낫: one 지하국대적 win in 25.
// gate: added while the 끝없는 지옥 is still shut.
export const HIDDEN_HINTS = {
  raven: '"붉은 깃털 하나가 지옥 바닥에 떨어져 있었지. 끝없는 지옥 층의 주인을 스물 베면 한 번은 그 발톱이 구른다 하더이다."',
  andariel: '"묘지 밑 어둠에 독니가 잠들어 있소. 지옥 네 층 어디든 주인이 스물에 한 번 흘리고, 우두머리는 그보다 한참 드물다오."',
  mephisto: '"증오는 깊은 곳일수록 짙은 법이라네. 끝없는 지옥의 주인 스물에 하나, 아래층에서 얻은 것일수록 더 매섭지."',
  diablo: '"공포의 군주라 하나 그 뿔은 어느 층 주인의 손에도 쥐여 있으니… 주인 스물에 하나, 졸개 정예는 오백을 베어도 어렵다네."',
  baal: '"세계석의 부서진 조각이 지옥 네 층에 흩어졌소. 층의 주인이 스물에 한 번 쥐고 있고, 세계석 요새의 것이 가장 밝다 하지. 스물다섯을 연달아 빈손으로 보내는 주인은 없다네."',
  tyrael: '"타락한 천사의 맹세는 빛이 닿지 않는 곳에 묻혔다네. 끝없는 지옥의 주인 스물에 하나, 우두머리는 일흔에 하나 꼴이라 하오."',
  cow: '"세계석 요새의 군주를 꺾고 나면, 네 번에 한 번쯤 어디선가 음매 소리가 들린다지. 그 들판의 소 왕은 쓰러질 때 반드시 뿔을 떨군다네."',
  taecho: '"태초의 빛은 두 곳에 잠들었느니라. 세계석 요새의 군주가 여든 번에 한 번 흘리고, 음매 우는 들판의 소 왕이 여덟 번에 한 번 뿔과 함께 내어 주리라. 서른 번을 헛되이 베게 두지는 않느니라."',
  cr_judge_weapon3: '"지하국의 대적, 아홉 머리를 다 베어도 그 낫을 내주는 건 스물다섯 번에 한 번뿐이라네. 기다리기 싫거든 회한옥\'심을 모아 군주의 낫을 벼리게."',
  gate: '(그 문은 철상지옥을 세 번 정복한 자의 발밑에서 열린다 하네)',
};

/** The abyss pieces already found (an old save has none). A 마법 or 희귀 piece from when there were
 *  three grades becomes a 고유, the same one for the same piece (by its id), and is kept so. */
export function loadAbyssLoot(loot) {
  for (const [id, d] of Object.entries(loot || {})) {
    if (d.rarity !== 'unique' || !ABYSS_UNIQUES.some(x => x.u === d.u)) {
      const pool = ABYSS_UNIQUES.filter(x => x.u !== 'cow' && x.u !== 'taecho');
      let h = 0;
      for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      d.rarity = 'unique';
      d.u = pool[h % pool.length].u;
      delete d.opts;
      delete d.name;
    }
    registerAbyss(id, d);
  }
}

/** A new abyss weapon, kept; returns its special. One of the uniques (not the 소 왕's horn, which
 *  only he drops) unless named. */
export function rollAbyssItem(loot, rank, uniq = null) {
  const all = ABYSS_UNIQUES.filter(x => x.u !== 'cow' && x.u !== 'taecho');
  // (파밍 점검 2026-11-28: one not found yet first — six by chance took ~15 finds, now six)
  const have = new Set(Object.values(loot).map(x => x.u)), fresh = all.filter(x => !have.has(x.u)), pool = fresh.length ? fresh : all;
  const d = { kind: 'weapon', rarity: 'unique', rank, u: uniq || pool[Math.floor(Math.random() * pool.length)].u };
  let n = Object.keys(loot).length + 1;
  while (loot['ab' + n]) n++;
  loot['ab' + n] = d;
  return registerAbyss('ab' + n, d);
}

function abyssName(sp, cls) {
  return typeof sp.abName === 'object' ? sp.abName[cls] || sp.abName.warrior : sp.abName;
}

// ---------------------------------------------------------------- weapon families
// Each family has its place, none best at everything (README "무기 계열"):
//   용무기 — the growth line: the most raw power at its step, its 용X격, the core spell sooner at
//            제구·제십: the single target, a boss, a raid.
//   사신수 — each its 신수's way: 청룡 curse and control with a drain, 주작 fire round and an aura
//            that strengthens the allies near, 백호 the pouncing tiger, 현무 the shell: group play.
//   심연 고유 — less raw power, but the crowd: more to plain monsters, more in the abyss, kills
//            bursting in dark fire: hunts and the abyss.
//   전설 — 금린 paralyses (a war's fighters too), 무신 turns the spells faster with a bleed.
// ---- weapon family tuning (retune here) ----
// 용무기: each step 제일→제십 adds DRAGON_STEP of a rank (other pieces' stars add half a rank).
export const DRAGON_STEP = 0.8;
// 용무기 단계의 문 (장비 획득 곡선 2026-12-18, 사용자 "장비를 얻는 수준"): 제이~제구의 재료가 은나무 파편·조각과 비늘뿐이라 삼두룡(L7)만 돌아도
// 열다섯 판 남짓에 제구(16.4)가 되어, L7에 지하국대적(L27)의 무기를 들고 L8~L27 무기 사다리가 통째로 비었다. 단계마다 그 등급의 레이드 승리를 문으로
// (그 레이드의 무기 진품·조합과 같은 자리): 제이 흑술사 L9 · 제삼 해왕 L11 · 제사 화령 L12 · 제오 제천대성 L13 · 제육 바루나 L15 · 제칠 아그니 L17
// · 제팔 신 용궁 탑 L22 · 제구 지하국대적 L27 · 제십 선계 L28 (천상 각성의 선계). 이미 오른 단계는 그대로.
export const DRAGON_GATE = { 2: 'raid_sorcerer', 3: 'raid_sea', 4: 'raid_fire', 5: 'raid_wukong', 6: 'raid_varuna', 7: 'raid_agni', 8: 'raid_yonggung', 9: 'raid_hell', 10: 'raid_heaven' };
// The 끝없는 지옥's uniques: a rank by the depth they fell at (지하 묘지 23 … 세계석 요새 26),
// RARITY's +2 on top, the same for every class.
export const ABYSS_POW = { base: 8, perRank: 0.5 };
export function abyssPower(rank) {
  return ABYSS_POW.base + ABYSS_POW.perRank * Math.max(0, Math.min(3, (rank || 23) - 23));
}
// Their hunt: mob — more to plain monsters and champions (not bosses, leaders or a war's
// fighters); abyss — more again to all in the 끝없는 지옥; burst — a kill may burst in dark fire
// round the fallen (격 power dmg on the tiles within area; cd seconds).
export const ABYSS_HUNT = { mob: 0, abyss: 0.15, burst: { chance: 0.2, cd: 0.5, dmg: 2.5, area: 1, fx: 'k_ab_darkburst' } };
// 주작의 기운: allies (companions, raiders, the guild in a war) within r tiles of the wearer
// strike k harder, perStar more for each star above ★1; the 용무기 제십 that took the 주작, dragonK.
export const JUJAK_AURA = { r: 4, k: 0.12, perStar: 0.0075, dragonK: 0.06 };
// 심판의낫's way: the same edge on every foe (crowd, boss, leader, a war's fighter), no niche; more
// with each step of the line (청룡 4%, 군주 6%, 악마 8%).
export const JUDGE_EDGE = { cr_judge_weapon: 0.04, cr_judge_weapon2: 0.06, cr_judge_weapon3: 0.08, cr_judge_weapon4: 0.08 };
// 최종 무기의 성격 (사용자 2026-11-23): 등급은 같고 장점만 다르다. boss: 보스·우두머리에게, war: 대항전·쟁의 적에게.
// 태초 = 사냥(TAECHO_EDGE 잡몹·첫 타) + 보스, 심판의낫 = 고르게 + 생명력(JUDGE_EDGE, opt life), 심연 = PVP + 보스(지옥에서 조금 더).
// 사용자 결정: 용무기 보스형, 사신수 PVP형, 태초 사냥+보스, 심연 PVP+보스, 심판의낫 하이브리드+생명력(악마 심판의낫만 최고 등급).
// (장비 다양성 2026-12-10, 사용자 "등급만이 전부가 아닌 특색"): the edges larger and paid for — 용무기 보스 +25% (대인 −5%), 사신수 대인
// +25% (보스 −5%), 심연 둘 다 +15% — and every family's top weapon reaches 20 by 각성 (game.js AWAKEN), so at the top the choice
// is the edge, not the grade (용무기 alone stood at 20; a 15% edge under a ×1.37 grade gap was nothing).
export const FINAL_ROLE = { dragon: { boss: 0.25, war: -0.05 }, sinsu: { boss: -0.05, war: 0.25 }, abyss: { boss: 0.15, war: 0.15 }, taecho: { boss: 0.1, war: 0 } };
/** The edge of a family's final weapon in words (FINAL_ROLE). */
export function roleText(r) {
  const p = (k, n) => n ? `${k} ${n > 0 ? '+' : ''}${Math.round(n * 100)}%` : '';
  return r ? [p('보스와 우두머리', r.boss), p('대항전과 쟁의 적', r.war)].filter(Boolean).join(', ') : '';
}
// A weapon's 격 grows with the weapon: from rank `at` its picture is drawn fxK times larger and a
// 격 that strikes round (area) reaches `area` tiles further (진청룡마령참 on a 13+ weapon, the
// 사신수's, the 용무기 제구·제십's). Single-target 격 stay single (the 용X격): only the picture grows.
// The rank is the weapon's as it strikes a boss (game.js weaponEff: its 공격력 options and its family's
// edge counted), so 태초 and 악마 심판의낫 are drawn as large as they strike. The top (신화: the 용무기
// 제십, 사신수 ★5, 악마 심판의낫, 태초) ×1.7, and the screen flashes in the family's colour (FAMILY_TINT).
// lv: the 격's way one step further (gyeok.js mech: a chain +1 leap a step, a ground +0.5 s, 태초's
// light one pillar more at 3); flash: a soft light round the struck (no longer the whole screen).
export const GYEOK_TIER = [{ at: 16.75, fxK: 1.7, area: 1, flash: true, lv: 3 }, { at: 16, fxK: 1.5, area: 1, lv: 2 }, { at: 14.5, fxK: 1.35, area: 1, lv: 1 }, { at: 13, fxK: 1.2, area: 0, lv: 1 },
  // and under: the lower a weapon, the smaller its 격's picture (a ground's or a material craft's).
  { at: 10, fxK: 1, area: 0 }, { at: 6, fxK: 0.85, area: 0 }, { at: -99, fxK: 0.7, area: 0 }];
// The flash's colour by the family (the 용무기 its 사신수's when it took one, else gold-white).
export const FAMILY_TINT = { dragon: '#fff2c0', taecho: '#ffcf5a', judge: '#c0201a', abyss: '#c0201a', cheong: '#3f9dff', jujak: '#ff6a2a', baekho: '#f4f4ff', hyeonmu: '#2ad0a0', heaven: '#fff6dc' };
/** 사신수 공용 무기의 발밑 오라 (weaponVisual): fx 연 원본 이펙트, k 크기, tint css 칠 (egg.js EGG_AURA와 같은 꼴). */
export const SINSU_WEAPON_AURA = {
  cheong: { fx: 'k_a_thunder', k: 0.42, tint: 'hue-rotate(185deg) saturate(1.6) brightness(1.15)', color: '63,157,255', mote: '190,225,255' },
  jujak: { fx: 'g_china', k: 1.05, tint: 'hue-rotate(-12deg) saturate(1.5)', color: '255,106,42', mote: '255,170,60' },
  baekho: { fx: 'k_l_wind', k: 1.15, tint: 'grayscale(1) brightness(1.8)', color: '244,244,255', mote: '255,255,255' },
  hyeonmu: { fx: 'o_w_heukaura', k: 0.5, tint: 'hue-rotate(150deg) saturate(1.4)', color: '42,208,160', mote: '120,240,200' },
};
export const SINSU_TINT = { cheong: '#3f9dff', jujak: '#ff6a2a', baekho: '#f4f4ff', hyeonmu: '#2ad0a0' };
// 천상 각성 (선계 레이드's 선계의 기운): the 용무기 제십 in a light of 선계 — gold-white, as 태초's but cooler,
// its strikes lit. A look only (no rank: the 제십 stays the top), HEAVEN_COST at the smith.
export const HEAVEN_DRESS = { pal: 'heaven', tint: 0.25, glow: 0.9, glowColor: '#fff2c0', core: '#ffffff', flames: 4, fsc: 0.7 };
export const HEAVEN_COST = { mats: { seongi: 12, essence: 20 }, gold: 60000 };
export function gyeokTier(rank) {
  return GYEOK_TIER.find(t => rank >= t.at) || null;
}

// The families as the equipment window tells them: name, role, where they are best, the trade.
export const WEAPON_FAMILY = {
  plain: { name: '일반 장비', role: '기본', best: '초반 사냥', text: '사냥터에서 얻는 기본 무기. 별 하나에 반 등급씩 오릅니다.' },
  raid: { name: '레이드 장비', role: '레이드 보상', best: '그 레이드 단계', text: '레이드 보상 상자에서 나오는 무기. 격과 옵션 없이 등급만 있습니다.' },
  special: { name: '진품', role: '보스의 격', best: '격에 따라', text: '보스가 아주 드물게 떨어뜨리는 장비. 격 하나와 옵션 하나가 붙고, 한 등급 반 높습니다.' },
  boss: { name: '보스 장비', role: '보스 기술', best: '그 레이드 단계', text: '레이드 보스가 드물게 떨어뜨리는 그 보스의 무기. 그 레이드 진품보다 조금 높고, 때리면 보스의 기술이 나갑니다. 이길 때마다 천장이 찹니다.' },
  craft: { name: '조합 장비', role: '재료 조합', best: '중반', text: '재료를 모아 대장장이에게 맡기는 장비. 옵션과 격이 정해져 있습니다.' },
  dragon: { name: '용무기', role: '키워 가는 단일 화력', best: '보스, 레이드',
    text: '같은 단계에서 기본 공격력이 가장 높습니다. 제일 10등급에서 제십 17.2등급까지 승급하며, 격은 고정 피해를 줍니다. 제구는 핵심 기술 재사용 대기 -35%, 제십은 -50%. 제십에는 사신수 각인과 천상 각성(외형만)을 할 수 있고, 암흑왕을 쓰러뜨리면 불멸 용무기(18.2등급)로 벼릴 수 있습니다. 광역, 보조 효과는 없습니다.' },
  cheong: { name: '사신수 청룡', role: '제어와 저주, 흡혈', best: '레이드, 문파전',
    text: '청린수폭이 자주 터져 저주와 둔화를 걸고, 준 피해의 10%를 흡혈합니다. 저주 걸린 적은 아군에게 더 아프게 맞습니다. 등급 16.4 (★5 17). 성물: 바루나 레이드.' },
  jujak: { name: '사신수 주작', role: '화상 광역, 아군 공격력', best: '레이드, 문파전, 동료와 사냥',
    text: '주작비상 격: 넓은 화상, 내 공격 +30%. 주작의 기운: 주변 4칸 안의 동료, 공대원, 문파원 공격력 +12% (★5 +15%). 혼자일 때는 기운이 퍼지지 않습니다.' },
  baekho: { name: '사신수 백호', role: '공격, 백호 덮치기', best: '사냥, 보스',
    text: '망토 자리. 백호가 따라다니며 덮치고, 백호의 맹렬 격이 공격력을 올립니다. 무기 자리를 차지하지 않습니다.' },
  hyeonmu: { name: '사신수 현무', role: '방어, 보호막', best: '생존, 방어 담당',
    text: '갑옷 자리. 맞을 때 현무의 철옹: 주변 기절과 받는 피해 -40%.' },
  abyss: { name: '심연 고유', role: '대인전과 보스, 어둠 폭발', best: '보스, 대항전, 끝없는 지옥',
    text: '보스와 우두머리, 대항전과 쟁의 적에게 피해 +15%, 끝없는 지옥에서는 +15% 더. 적을 쓰러뜨리면 20% 확률로 어둠 폭발이 일어나 주변을 칩니다. 깊은 층에서 얻은 것일수록 등급이 높습니다 (가장 깊은 층 13.8). 별 하나에 +0.1 (★5 17.6).' },
  taecho: { name: '태초의 무기', role: '무리 사냥, 첫 일격', best: '사냥 (끝없는 지옥 밖)',
    text: '처음 맞는 적(체력이 가득한 적)에게 피해 +40%, 일반 몬스터에게 +15%, 보스와 우두머리에게 +10%. 태초광명 격: 넓은 금빛 일격과 기절. 등급 13.8 (★5 17.6). 끝없는 지옥 밖 사냥에서는 가장 강합니다. 얻는 곳: 세계석 요새 군주, 소 왕.' },
  gold: { name: '전설 금린', role: '마비로 제압, 대인전', best: '문파전',
    text: '화륜옥쇄 격: 주변에 큰 피해와 마비 (문파전의 적도 묶임). 옵션이 체력과 방어라 피해는 용무기보다 낮습니다.' },
  steel: { name: '전설 무신', role: '기술 회전, 출혈', best: '사냥, 기술 난사',
    text: '사성격 출혈(일반 몬스터)과 이동, 기술 재사용 옵션. 보스에게는 출혈이 듣지 않습니다.' },
  judge: { name: '심판의낫', role: '고른 피해와 회복', best: '어디서나 (사냥, 보스, 레이드, 문파전)',
    text: '모든 적에게 같은 추가 피해: 청룡 +4%, 군주 +6%, 악마 +8%. 격은 일격과 회복 (청룡참, 진청룡마령참, 악마 심판 격). 청룡 12.5 (용궁 뒤), 군주 13 (황무지 뒤), 악마 심판의낫 15.3 (지하국대적의 회한옥\'심), 청련지옥구겸 15.9 (암흑왕의 암흑의 결정). 단계마다 검은 기운이 짙어집니다. 어느 한 곳의 최고는 아니지만 약한 곳이 없습니다. 모든 직업이 쓸 수 있습니다.' },
  // 최종 방패 (FINAL_SHIELDS): what each takes less of, as its weapon deals more.
  fs_dragon: { name: '수호신물 브리트라한', role: '보스 상대 (용무기의 짝)', best: '보스, 레이드',
    text: '보스와 우두머리에게 받는 피해 -15%. 브리트라한의 용격(맞을 때): 때린 적 둘레 3×3에 용의 일격 두 번, 4초 동안 받는 피해 -20%. 기절을 막음. 등급 15 (격 +0.5, ★5 17.5). 선계 레이드를 이긴 뒤 조합, 선계 레이드에서 드물게 나옴.' },
  fs_jujak: { name: '수호신물 금린', role: '대인전 (사신수의 짝)', best: '대항전, 쟁',
    text: '대항전과 쟁의 적에게 받는 피해 -15%. 금린 화염결계(맞을 때): 때린 적 둘레 3×3에 화상과 주작의 불꽃 (나에게 받는 피해 +20%). 화상을 막음. 등급 15 (격 +0.5, ★5 17.5). 아그니 레이드를 이긴 뒤 주작혈안으로 조합, 아그니에서 드물게 나옴.' },
  fs_hwanin: { name: '수호신물 환인', role: '사냥과 보스 (태초의 짝)', best: '사냥, 보스',
    text: '일반 몬스터, 정예, 보스, 우두머리에게 받는 피해 -10%. 환인의 빛(맞을 때): 둘레 5×5에 금빛 일격과 기절, 4초 동안 관통. 마비를 막음. 등급 15 (격 +0.5, ★5 17.5). 세계석 요새를 정복한 뒤 조합, 세계석 요새와 소 레벨에서 드물게 나옴.' },
  fs_hyeolgwi: { name: '수호신물 고대마령', role: '대인전과 보스 (심연의 짝)', best: '대항전, 쟁, 보스',
    text: '대항전과 쟁의 적, 보스와 우두머리에게 받는 피해 -10%. 고대마령 반격(맞을 때): 3×3에 흑적 일격과 절망, 준 피해만큼 흡혈. 절망을 막음. 등급 15 (격 +0.5, ★5 17.5). 지하 묘지를 정복한 뒤 조합, 끝없는 지옥과 지하국대적에서 드물게 나옴.' },
  fs_haetae: { name: '수호신물 환웅', role: '고른 방어와 생명 (심판의낫의 짝)', best: '어디서나',
    text: '모든 적에게 받는 피해 -6%, 체력 옵션. 환웅의 심판(맞을 때): 3×3 일격과 체력, 마력 15% 회복, 상태 이상 해제. 저주를 막음. 등급 15 (격 +0.5, ★5 17.5). 수라방패 ★5와 회한옥\'심으로 벼림, 지하국대적에서 드물게 나옴.' },
};
const FAMILY_OF_CRAFT = { cr_sinsu_cheong: 'cheong', cr_sinsu_jujak: 'jujak', cr_sinsu_baekho: 'baekho', cr_sinsu_hyeonmu: 'hyeonmu',
  cr_gold_weapon: 'gold', cr_gold_weapon2: 'gold', cr_steel_weapon: 'steel', cr_steel_weapon2: 'steel', cr_judge_weapon: 'judge', cr_judge_weapon2: 'judge', cr_judge_weapon3: 'judge', cr_judge_weapon4: 'judge',
  cr_fshield_dragon: 'fs_dragon', cr_fshield_jujak: 'fs_jujak', cr_fshield_hwanin: 'fs_hwanin', cr_fshield_hyeolgwi: 'fs_hyeolgwi', cr_fshield_haetae: 'fs_haetae' };
/** A piece's family (a key of WEAPON_FAMILY): sp its special (or null); dragon: the 용무기; raid: a raid's piece. */
export function familyOf(sp, dragon = false, raid = false) {
  if (dragon) return 'dragon';
  if (!sp) return raid ? 'raid' : 'plain';
  if (sp.rarity) return sp.taecho ? 'taecho' : 'abyss';
  if (sp.craft && sp.craft.boss) return 'boss'; // (보스 장비: bossgear.js)
  if (sp.craft) return FAMILY_OF_CRAFT[sp.id] || (sp.craft.fromDragon ? 'dragon' : sp.craft.special ? 'special' : 'craft'); // (불멸 용무기: 용무기의 다음 단계; 스페셜 용무기 백: 조합 없음)
  return 'special';
}
/** One line for the equipment window: "[용무기] 성장형 단일 화력 — 강점: 보스·레이드 딜". */
export function familyLine(key) {
  const f = WEAPON_FAMILY[key];
  const r = FINAL_ROLE[{ dragon: 'dragon', cheong: 'sinsu', jujak: 'sinsu', abyss: 'abyss', taecho: 'taecho' }[key]];
  return f ? `[${f.name}] ${f.role} (강점: ${f.best}${r ? `; ${roleText(r)}` : ''})` : '';
}

// ---------------------------------------------------------------- 전체 난이도·수급·성능 재조정 (2026-11-29) — retune here
// 사용자 "아이템 얻는법이 조합식이 너무 쉽고 … 장비 수급에 대한 난이도를 높이고": every recipe's materials and gold, the stars'
// (강화·용무기 단계) and the 용무기's own recipe ×k by the piece's grade (pow) — the counts the smith shows are the counts it takes
// (one table: CRAFTS' own mats/gold rewritten once here, starMats and craftRecipe through craftScaled). Drops (matCount, GEAR_FIND,
// CAPE_DROP) as they were: the slower runs (BAL.mob, game.js) are the other half of the longer road.
//   low: pow < 9 (짐승·뿔·해골·화염·옥룡 …) · mid: 9 ~ 14 (용린·1·2차 전설·심판 청룡·군주 …) · top: 14+ (사신수·심연 방패·사흉·이계·망토·불멸)
//   dragon: 용무기 recipe and its 제일~제십 steps · star: the stars of a crafted piece · gold: every gold cost
export const CRAFT_COST = { low: 1.25, mid: 1.5, top: 1.6, dragon: 1.6, star: 1.5, gold: 1.5 };
const costK = pow => (pow >= 14 ? CRAFT_COST.top : pow >= 9 ? CRAFT_COST.mid : CRAFT_COST.low);
function craftScaled(c, k) {
  const mats = {};
  for (const [id, n] of Object.entries(c.mats || {})) mats[id] = Math.max(n, Math.round(n * k));
  return { ...c, mats, gold: Math.round((c.gold || 0) * CRAFT_COST.gold / 100) * 100 };
}
for (const c of CRAFTS) {
  if (c.balScaled) continue;
  const r = craftScaled(c, costK(c.pow || 0));
  c.mats = r.mats;
  c.gold = r.gold;
  c.balScaled = true;
}
/** What a crafted piece's next star (or the 용무기's next step) costs: starMatsBase × CRAFT_COST. */
export function starMats(sp, star) {
  return craftScaled(starMatsBase(sp, star), sp ? CRAFT_COST.star : CRAFT_COST.dragon);
}

// ---------------------------------------------------------------- 추가 옵션 (대장장이 "옵션" 탭, 2026-11-29) — retune here
// 사용자 "옵션도 진행" → "기본 고정옵션이 있는거고 거기에 추가옵션을 다는 방식인거지": a piece's own lines and 특수 (gearExtra) are its
// 기본 옵션, fixed. On top it has 추가 옵션 slots by its grade (slots), empty until the smith fills them:
//   재설정: every slot not locked drawn again at random from the kind's pool (empty ones filled), × (1 + lockK a locked slot)
//   지정 변경: one slot set to the line chosen, × pickK
// An added line is worth addK of a 기본 line (its stat and its 성향 point: game.js optWeights / gearStyle), never a 기본 line of
// the piece nor another added one. Kept per class and piece (game.js progress.reforge[cls]['id'] = { add: [id | null, …] }).
// pool: what each kind may add (방어 · 회피 · 서포트 · 공격, every kind but the weapon reaching all four; no 방어 on a weapon).
// high: lines only a high piece (gearExtra's highPiece) may draw.
export const REFORGE = {
  pool: {
    weapon: ['power', 'boss', 'haste', 'speed', 'mana', 'regen'], // (방어 줄은 무기에 없음)
    armor: ['life', 'guard', 'speed', 'haste', 'regen', 'mana', 'crit', 'final', 'vamp', 'exp'],
    shield: ['guard', 'life', 'haste', 'speed', 'regen', 'mana', 'floor', 'critdmg', 'boss', 'final'],
    helmet: ['life', 'guard', 'haste', 'speed', 'mana', 'regen', 'magnet', 'crit', 'critdmg', 'floor', 'exp'],
    cape: ['guard', 'life', 'speed', 'haste', 'regen', 'magnet', 'mana', 'critdmg', 'vamp', 'final', 'boss'],
  },
  high: ['vamp', 'final', 'critdmg'],
  top: ['vamp', 'final', 'critdmg', 'power'], // (the reveal's bright lines: game.js reforgeReveal)
  addK: 0.5, // an added line: half a 기본 line's value and half a 성향 point
  slots: [[0, 1], [10, 2], [15, 3]], // [from grade (specialPower, stars not counted), slots]
  // by the piece's grade: [from grade, materials, gold] — a 재설정 about a sixth of a cape's making at 14~16
  cost: [
    [0, { fur: 2 }, 1000],
    [6, { kalpa: 2 }, 4000],
    [10, { kalpa: 4, essence: 2 }, 9000],
    [14, { kalpa: 6, essence: 3, hyeoljeong: 2 }, 16000],
    [16, { kalpa: 8, essence: 4, amgyeol: 2 }, 26000],
  ],
  pickK: 2.5, // 지정 변경 against 재설정
  lockK: 0.5, // 잠금 재설정: +50% a locked slot
};
/** Whether a piece can carry 추가 옵션 (a 고유's lines are all its own: no). */
export function reforgeAble(sp) {
  return !!(sp && !sp.rarity && REFORGE.pool[sp.kind]);
}
/** How many 추가 옵션 slots a piece of a grade has. */
export function reforgeSlots(pow) {
  let n = 0;
  for (const [g, k] of REFORGE.slots) if (pow >= g) n = k;
  return n;
}
/** What may go in an added slot: the kind's pool less the piece's 기본 lines and the added lines in `taken`. */
export function reforgePool(sp, taken = []) {
  const own = optIds(sp), high = highPiece(sp);
  return REFORGE.pool[sp.kind].filter(o => OPT_TEXT[o] && (high || !REFORGE.high.includes(o)) && !own.includes(o) && !taken.includes(o));
}
/** One action's cost: { mats, gold } by the piece's grade — pick: 지정 변경; locks: the slots kept in a 재설정. */
export function reforgeCost(pow, pick = false, locks = 0) {
  let row = REFORGE.cost[0];
  for (const r of REFORGE.cost) if (pow >= r[0]) row = r;
  const k = pick ? REFORGE.pickK : 1 + REFORGE.lockK * locks;
  return { mats: Object.fromEntries(Object.entries(row[1]).map(([id, n]) => [id, Math.ceil(n * k)])), gold: Math.round(row[2] * k / 100) * 100 };
}
/** An option id's text (either list). */
export function optText(id) {
  return OPT_TEXT[id] || id;
}
/** An added line's text: its numbers × addK ("체력 +40" → "체력 +20"). */
export function addText(id) {
  return optText(id).replace(/\d+(\.\d+)?/g, x => String(Math.round(+x * REFORGE.addK * 100) / 100));
}
/** The added lines a stored entry `o` ({ add }) gives a piece of `slots` slots: [id | null, …] (one that does not fit is dropped). */
export function reforgeAdd(sp, o, slots) {
  const out = Array(slots).fill(null);
  if (!reforgeAble(sp) || !o || !Array.isArray(o.add)) return out;
  const ok = REFORGE.pool[sp.kind], own = optIds(sp);
  o.add.slice(0, slots).forEach((x, i) => { if (x && OPT_TEXT[x] && ok.includes(x) && !own.includes(x) && !out.includes(x)) out[i] = x; });
  return out;
}
/** A piece with its added lines: a copy of the special with add (the filled ids), addSlots, and its option text with them. */
export function reforgeView(sp, add) {
  const filled = add.filter(Boolean);
  if (!filled.length) return null;
  const v = { ...sp, add: filled, addSlots: add.slice(), addLines: filled.map(addText) };
  v.opt = { id: sp.opt.id, text: [sp.opt.text, ...filled.map(x => '추가 ' + addText(x))].join(', ') };
  return v;
}
/** Every line of a piece with its weight: [id, 1] its own, [id, addK] its added. */
export function optWeights(sp) {
  return [...optIds(sp).map(o => [o, 1]), ...(sp.add || []).map(o => [o, REFORGE.addK])];
}
// ---------------------------------------------------------------- 장비 성능 곡선과 전투력의 눈금 (전체 난이도 재조정 2, 2026-11-29)
// GEAR_PERF: the gear's own curve over the old ×(1 + 0.12 r): base^(r − from) on a weapon's blow past rank `from`, hpBase^(r − hpFrom)
// on an armour piece's life and guard past hpFrom (game.js weaponHit·gearLife·gearGuard). 전투력 (game.js combatPower) now counts it
// (사용자 "전투력 새 성능 반영"): every threshold written on the old scale (위험도 par, RAID_CP, war.js AI_TIERS·AI_MAX_CP·FIELD_CP …)
// goes through cpScale, so the gear made for a place still stands where it stood, and gear past it reads as strong as it strikes.
export const GEAR_PERF = { from: 12, base: 1.1, hpFrom: 11, hpBase: 1.08 };
export function gearPerf(r) { return Math.pow(GEAR_PERF.base, Math.max(0, r - GEAR_PERF.from)); }
export function gearPerfHp(r) { return Math.pow(GEAR_PERF.hpBase, Math.max(0, r - GEAR_PERF.hpFrom)); }
/** A 전투력 written on the old scale (before the curve) → the new, by the gear such a 전투력 stood for: measured on the ladder
 *  (__profile, 전사·주술사·무사: 일반 ~2차 전설 ×1~1.17, 청룡신검·귀문 1단 ×1.26~1.38, 제십·귀문진혼 ★5 ×1.47~1.5, 천마천사·불멸 ★5
 *  ×1.55~1.61), past the top a little more a step. CP_SCALE: [old, ×].  cpUnscale: back. */
export const CP_SCALE = [[0, 1], [50000, 1], [56000, 1.05], [62000, 1.16], [65000, 1.27], [68500, 1.36], [71000, 1.41], [75500, 1.47], [78000, 1.57], [90000, 1.72], [110000, 1.9], [150000, 2.1]];
function kOf(cp) {
  const T = CP_SCALE;
  if (cp >= T[T.length - 1][0]) return T[T.length - 1][1];
  for (let j = 1; j < T.length; j++) if (cp <= T[j][0]) { const [a, ka] = T[j - 1], [b, kb] = T[j]; return ka + (kb - ka) * (cp - a) / (b - a); }
  return 1;
}
export function cpScale(cp) { return Math.round(cp * kOf(cp)); }
export function cpUnscale(cp) {
  let lo = 0, hi = cp;
  for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (cpScale(m) < cp) lo = m; else hi = m; }
  return Math.round(hi);
}

// ---------------------------------------------------------------- 레이드 권장 전투력 (2026-11-30, 사용자 "레이드는 권장전투력이 너무 낮아 … 최종 도달 가능 스펙이 높아진만큼 더 늘려줘")
// The 전투력 a raid is made for (the gear it asks): the window's 권장 전투력 and the raid's own rung (war.js W.raidCp — every raider's and
// the hero's strength is taken against it; the boss's life by the hero's 전투력 against it, war.js RAID_REC_HP). Up to 아이라바타 the old rung
// shown as before (1200 L + 3000) and fought as before (war.js RAID_CP 8000 + 2000 L); from 신 용궁 탑 the 권장 is the rung, by the gear each is for: 신 용궁 탑 2차 전설 ★5, 지하국대적·선계 사신수·용무기, 사흉수탑 사흉 1·2단,
// 각성한 아수라 사흉 2단 ★5, 암흑왕 3단 문턱, 피의 제단 천마천사 ★5·불멸 한 벌(__maxPower 123,578 아래).
// (2026-11-30 사용자 "응 달라지게 해": 태염무신~아이라바타도 권장에 따라 세기 — 1·2차 전설의 레이드, 용궁까지 고르게 오름)
// (게임성 분석 2026-12-09: 이름난 장비 가운데를 내린 뒤 관문마다 ★1 한 벌(전사 11.4만 → 11.9만 → 13.7만)에 맞춰 다시 — 사흉수 10.6만, 아수라 11만,
//  암흑왕 11.4만, 피의 제단 12.1만 그대로, 그 위 백귀야행의 오타케마루 14.5만·초우황 15.6만)
export const RAID_REC = { raid_musin: 42000, raid_gwoe: 42000, raid_varuna: 46000, raid_brit: 50000, raid_agni: 55000, raid_airavata: 60000, raid_yonggung: 70000, raid_hell: 86000, raid_heaven: 92000, raid_igye: 96000, raid_sahyung: 106000, raid_asura: 110000, raid_amheuk: 114000, raid_abyss: 121000, raid_otake: 145000, raid_choou: 156000, raid_vasuki: 166000 }; // (성장 로드맵 2026-12-05: 암흑왕 114,000 → 110,000 — 아수라 뒤의 사흉 2단 ★5 10.5만이 6판에 3승, 2단에서 3단으로 가는 문)
// 새 레이드 (2026-12-19): 이웃 레이드의 권장 사이를 레벨로 고르게 — 진여왕지주 L20 6.5만 (아이라바타 L18 6만, 신 용궁 탑 L22 7만), 용마 L24 7.6만
// (신 용궁 탑, 지하국대적 L27 8.6만), 수화 늑대왕 L35 12.9만 (피의 제단 L34 12.1만, 오타케마루 L37 14.5만), 청린 용장 L38 15만 (오타케마루, 초우황 L39 15.6만),
// 수호천장 L40 15.9만 (초우황, 바수키 L42 16.6만)
Object.assign(RAID_REC, { raid_jiju: 65000, raid_yongma: 76000, raid_suhwa: 129000, raid_cheongrin: 150000, raid_svarga: 159000 });
RAID_REC.raid_gumiho = 145000; // 풍문의 레이드 구미호 (2026-12-14): 같은 단의 오타케마루와 같게
export function raidRec(r) {
  if (r && RAID_REC[r.id]) return RAID_REC[r.id];
  const L = r ? r.level : 0;
  return cpScale(1200 * L + 3000); // (below 태염무신, as before)
}
/** The raids whose strength follows their 권장 전투력 (RAID_REC); the older ones keep their old rung (war.js RAID_CP) and life. */
export const raidRecOn = r => !!(r && RAID_REC[r.id]);

// 같은 그림을 쓰던 조합 장비 둘 (격투가): 용비멸아갑은 용비파천갑과 같은 연의 대련복(연의 용비 멸아는 걷는 틀의 그림이 없음), 다크
// 임페리얼 날개는 그 날개 그림이 없어 몰락자망토. 뒤의 것을 색 바꿔 (이름은 이미 다름).
for (const [id, per] of Object.entries({ cr_dragon_armor2: { monk: 3 }, cr_cape_imperial: { monk: 4 }, ...CRAFT_TINT_ADD }))
  if (SPECIAL[id]) for (const [c, k] of Object.entries(per)) (SPECIAL[id].tint = SPECIAL[id].tint || {})[c] = k;
// 이름이 앞의 줄과 겹치는 레이드 세트 장비 (splook.js RAID_LOOK: 바루나, 선계, 신 용궁 탑, 이계의 문의 청룡의검, 다섯 레이드의
// 천성대방패 …): 그 자리에 제 이름과 연의 장비 하나의 모습 (LOOK_FIX, 이름으로), 모자란 칸은 색 (PLACE_TINT). 가방의 자리는 그대로.
/** 색 바꾼 레이드 장비: {직업: {종류: {자리: SP_TINT의 몇 번째}}}. */
export const PLACE_TINT = {};
for (const [who, kinds] of Object.entries(RAID_LOOK)) {
  for (const cls of who === '*' ? CLASSES.map(c => c.id) : [who]) {
    for (const [kind, raids] of Object.entries(kinds)) {
      for (const [rid, e] of Object.entries(raids)) {
        const t = raidTier(rid, cls, kind);
        if (t < 0) continue;
        const name = lookEntryName(e);
        GEAR[cls][kind][t] = name;
        (((LOOK_FIX[cls] = LOOK_FIX[cls] || {})[kind] = LOOK_FIX[cls][kind] || {}))[name] = e[0];
        if (e[2] !== undefined) ((PLACE_TINT[cls] = PLACE_TINT[cls] || {})[kind] = PLACE_TINT[cls][kind] || {})[t] = e[2];
      }
    }
  }
}
raidPlacesNamed();
// 일반 장비 줄에서 앞의 것과 같은 그림이던 것 (등급별 외형 사다리, splook_add.js PLAIN_LOOK_ADD): 이름은 그대로, 입은 모습은 연의 다른 장비.
for (const [cls, kinds] of Object.entries(PLAIN_LOOK_ADD))
  for (const [kind, names] of Object.entries(kinds)) Object.assign((((LOOK_FIX[cls] = LOOK_FIX[cls] || {})[kind] = LOOK_FIX[cls][kind] || {})), names);

// 구바람 무기 (2026-12-18, oldbaram.js): 직업마다 한 자루, 숨은 순례(옛 일곱 굴)로만. items.js 맨 끝(저장된 자리는 안 움직임). 조합 없음(special),
// 떨어지지 않음(dropFrom 없음). 입은 모습은 그 직업 연 무기 레이어를 옛 그림 빛깔로 (base, tint), 아이콘은 옛 그림 (oldIcon).
for (const c of OLDB) {
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', raid: false, craft: c, kind: c.kind, opt: OPT(c.opt), rank: 0, gyeok: null, base: c.base, tint: c.tint,
    oldIcon: c.oldIcon, srcName: `구바람 순례: ${OLDB_HINT}` };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const k of c.only) specialBase(sp, k);
}

// 이름 한 벌 (armory.js NAMED_OF, 2026-12-18): 원작의 한 벌을 나눠 넣은 줄에 한 벌 효과의 키(craft.set 'nm_<줄>') — 장비 창의 「세트」 줄과 AI 장비 고르기.
for (const [id, k] of Object.entries(NAMED_OF)) if (SPECIAL[id] && SPECIAL[id].craft && !SPECIAL[id].craft.set) SPECIAL[id].craft.set = 'nm_' + k;

// 새 레이드 다섯의 세트 (2026-12-19, avatar.js V10_RAIDS): 모든 것 뒤에 자리 (저장된 자리는 하나도 안 움직임), 그 자리에 제 이름과 모습 —
// 앞 레이드의 연 장비 그림(RAID_LOOK)을 그 레이드의 색으로 (이름 앞에 색 이름). 본뜰 그림이 없는 칸(도적·주술사·도사의 방패 등)은 같은 이름에 색만.
settleLateRaids(V10_RAIDS);
const NEW_RAID_LOOK = { raid_jiju: [['raid_igye', 'raid_hell'], 4], raid_yongma: [['raid_yonggung', 'raid_heaven'], 3], raid_suhwa: [['raid_otake'], 6],
  raid_cheongrin: [['raid_choou'], 9], raid_svarga: [['raid_vasuki'], 3] };
for (const [rid, [tpl, tint]] of Object.entries(NEW_RAID_LOOK)) {
  for (const cls of CLASSES.map(c => c.id)) {
    for (const kind of ['weapon', 'armor', 'shield']) {
      const t = raidTier(rid, cls, kind);
      if (t < 0) continue;
      const own = RAID_LOOK[cls] && RAID_LOOK[cls][kind], all = RAID_LOOK['*'] && RAID_LOOK['*'][kind];
      const from = tpl.map(r => (own && own[r]) || (all && all[r])).find(Boolean);
      if (from) {
        const name = lookEntryName([from[0], from[1], tint]);
        GEAR[cls][kind][t] = name;
        (((LOOK_FIX[cls] = LOOK_FIX[cls] || {})[kind] = LOOK_FIX[cls][kind] || {}))[name] = from[0];
      }
      ((PLACE_TINT[cls] = PLACE_TINT[cls] || {})[kind] = PLACE_TINT[cls][kind] || {})[t] = tint;
    }
  }
}

// 레이드 보스 장비 (2026-12-19, bossgear.js): 레이드마다 한 자루, 모든 직업이 제 무기 꼴로. items.js 맨 끝(저장된 자리는 안 움직임). 조합 없음(special),
// 그 레이드를 이길 때만 (game.js rollBossGear, dropFrom 없음: 스페셜 몫과 전리품에 섞이지 않음). 값: 그 레이드 진품 무기 ★1(공격력 옵션의 깎임 없이) + up.
// 바탕: 직업마다 보스를 닮은 연 코디 무기(BOSS_BASE), 없으면 그 레이드 세트 무기 모양. 가방 자리는 그 레이드 세트 무기 (이름이 바뀌어도 일반 줄 이름으로).
for (const c of BOSS_ITEMS) {
  const raid = c.bossGear, rs = SPECIAL[raid + ':weapon'];
  if (!RAIDS.some(r => r.id === raid)) continue; // (표에만 있고 아직 없는 레이드)
  // (★1은 그 진품 ★1 + up, ★5는 그 진품 ★5와 같게: 별 한 칸의 값은 그 사이를 넷으로. 진품의 공격력 옵션 깎임은 빼고 잼 — 보스 장비의 옵션은 공격력이 아님)
  const rq = rs && { ...rs, opt: { id: c.opt }, opts: null }, lo = rq ? specialPower(rq, 'warrior') : 10, hi = rq ? specialRank(rq, 'warrior', 5) : lo + 1.5;
  c.pow = +(lo + BOSS_GEAR_TIER.up).toFixed(2);
  c.starStep = +Math.max(BOSS_GEAR_TIER.starStep, (hi - c.pow) / 4).toFixed(3);
  const per = BOSS_BASE[raid] || {};
  for (const cl of CLASSES) {
    const k = cl.id, rt = raidTier(raid, k, 'weapon'), line = GEAR[k] && GEAR[k].weapon;
    if (!line || !line.length) continue;
    c.look[k] = line[rt >= 0 ? rt : line.length - 1];
    if (per[k]) c.base[k] = [per[k][0]];
    c.tint[k] = BOSS_GEAR[raid].tint;
    // (2026-12-19 사용자 "레이드 보스 무기는 그냥 색칠놀이 아니야? 아이템 실제 외형이랑 아이콘도 다른데"): 빌드에 구운 그림이 있으면 그 레이어
    // (tools/boss_gear_assets.py: 바탕 위에 보스 그림 조각, 빛깔도 구워 넣음)와 같은 픽셀의 아이콘 — 물들임(tint)은 구운 그림이 없을 때만 (game.js bossBaked)
    (c.worn = c.worn || {})[k] = bossLayer(raid, k);
  }
  CRAFTS.push(c);
  const sp = { id: c.id, src: 'craft', raid: false, craft: c, kind: c.kind, opt: { id: c.opt, text: BOSS_OPTS[c.opt].text }, rank: 0, gyeok: null, base: c.base, tint: c.tint, worn: c.worn,
    srcName: `${RAIDS.find(r => r.id === raid).name} 보스가 드물게 (그 레이드를 이길 때만, 영웅과 신화는 더 잘, 천장)` };
  SPECIALS.push(sp);
  SPECIAL[c.id] = sp;
  for (const cl of CLASSES) if (c.look[cl.id]) specialBase(sp, cl.id);
}
