// 방어구 추가 (README "사신수 무신 방어구 · 투구·방패·망토 추가"): the smith's recipes for the
// 사신수 무신 set (갑옷·기운) and more 투구, 방패 and 망토 along the whole ladder. Data only:
// items.js makes them specials ('sp:' + id) after every older piece, so no saved place moves.
//
// Every piece but the 무신 set is 바람의나라 연's own item, worn as 연 draws it on each class (its
// 코디 layer "c<id>", base) with 연's own icon. The 무신 set is the original's (연 has none): its
// armour 연's plate 천상남자무갑 in the 신수's colours with the original's flares, its 기운 the
// original's aura (tools/musin_worn.py, layers "s_musin_*"), the icon the original's picture.
//
// Fields as items.js CRAFTS, and:
//   group     the smith's heading the recipe sits under (game.js)
//   dropFrom  grounds and raids whose boss and leaders now and then drop the piece itself (as a
//             special of that place: game.js rollSpecial)
//   set       the 사신수 of a 무신 piece (MUSIN_SET: 갑옷 and 기운 of one 신수 worn together)

import { RAIDS } from './data.js';
import { CLS_IDS as ALL, each, WEAPON_LOOK } from './itemdefs.js';
import { MP_SET } from './myeongpum.js';
import { CHAMP_SET } from './champgear.js';
import { ROUTE_SET } from './routes.js';
import { PERK_HELMS, PERK_HELM_COST, PERK_WEAPONS, PERK_WEAPON_COST } from './warperks.js';

const SHIELDED = ['warrior', 'rogue', 'mage', 'poet'];
// 연's per-class helmets of a set (its 투구 / 두건 / 모자 / 머리띠 … one per class's own headgear).
const byClass = m => Object.fromEntries(Object.entries(m).map(([c, id]) => [c, [id]]));

const G_HELM = '레이드 투구 (레이드마다 하나)';
const G_SHIELD = '레이드 방패';
const G_CAPE = '레이드 망토';
// (전장 각인 2026-12-16, warperks.js: 무신 갑옷과 기운은 사신수 계열 장비로 — 대항전 안에서 각인 효과, 평소에는 무신 세트 그대로)
export const G_PERK = '전장 각인 (사신수 장비, 대항전에서만 켜지는 효과)';
const G_MUSIN = G_PERK;

export const MUSIN_SETS = { cheong: '청룡', baekho: '백호', jujak: '주작', hyeonmu: '현무' };
// The 성물 and the raid of each 신수 (items.js SINSU_GATE: the raid where it falls in full).
const SINSU_RAID = { cheong: 'raid_varuna', baekho: 'raid_airavata', jujak: 'raid_agni', hyeonmu: 'raid_varuna' };
const ARMOR_OPT = { cheong: 'mana', baekho: 'life', jujak: 'regen', hyeonmu: 'guard' };
// (전장 각인: 주작 기운의 '보스 +25%'는 대항전 장비에 맞지 않아 기술 재사용으로)
const CAPE_OPT = { cheong: 'haste', baekho: 'speed', jujak: 'haste', hyeonmu: 'life' };
// Their second lines and features (items.js gearExtra), by 신수 too.
const ARMOR_EXTRA = { cheong: ['final', 'killheal'], baekho: ['crit', 'killheal'], jujak: ['vamp', 'killheal'], hyeonmu: ['regen', 'killheal'] };
const CAPE_EXTRA = { cheong: ['critdmg', 'swift'], baekho: ['critdmg', 'swift'], jujak: ['final', 'swift'], hyeonmu: ['regen', 'swift'] };

// ---- 무신 세트 효과 (retune here) ----
// 갑옷 and 기운 of the same 신수 worn together: more option lines (counted as the pieces' own) and,
// for 현무, its 호신강기. Each fits its 신수: 청룡 the water that runs (skills), 백호 the tiger's
// fang (crits), 주작 the fire (every blow), 현무 the shell (guard).
export const MUSIN_SET = {
  cheong: { name: '청룡의 비호', lines: ['haste', 'haste', 'mana'], text: '기술 재사용 -16%, 마력 회복 +30%' },
  baekho: { name: '백호의 송곳니', lines: ['crit', 'crit', 'critdmg'], text: '치명타 확률 +8%, 치명타 피해 +25%' },
  jujak: { name: '주작의 업화', lines: ['final', 'final', 'vamp'], text: '최종 피해 +10%, 흡혈 0.5%' },
  hyeonmu: { name: '현무의 껍질', lines: ['guard', 'guard', 'life'], proc: 'barrier', text: '방어 +6, 체력 +40, 호신강기' },
};

export const ARMORY = [
  // ---------------- 투구 (every class)
  { id: 'cr_helm_sumun', group: G_HELM, kind: 'helmet', name: '수문장투구', look: '가죽남자투구', base: each(7100261), pow: 3, opt: 'life', mats: { fur: 6 }, gold: 300, dropFrom: ['raid_boar'] },
  { id: 'cr_helm_wind', group: G_HELM, kind: 'helmet', name: '바람의두건', look: '구리남자투구', base: each(7100163), pow: 4.5, opt: 'speed', mats: { fur: 10 }, gold: 600, needs: 'raid_tiger', dropFrom: ['raid_tiger'] },
  { id: 'cr_helm_jeokrang', group: G_HELM, kind: 'helmet', name: '적랑투구', look: '청동남자투구', base: each(7100276), pow: 5.5, opt: 'haste', mats: { horn: 10 }, gold: 900, needs: 'raid_goblin', dropFrom: ['raid_goblin'] },
  { id: 'cr_helm_yongwang', group: G_HELM, kind: 'helmet', name: '용왕의투구', look: '금장남자투구', base: each(7100200), pow: 6.5, opt: 'regen', mats: { jade: 8, scale: 4 }, gold: 1800, needs: 'palace', dropFrom: ['palace'] },
  { id: 'cr_helm_ice', group: G_HELM, kind: 'helmet', name: '얼음의투구', look: '금장남자투구', base: each(7100169), pow: 7.5, opt: 'guard', mats: { scale: 10 }, gold: 2000, needs: 'raid_hydra', dropFrom: ['raid_hydra'] },
  { id: 'cr_helm_thunder', group: G_HELM, kind: 'helmet', name: '번개의두건', look: '북방의남자투구', base: each(7100165), pow: 8.5, opt: 'haste', mats: { bone: 12 }, gold: 2500, needs: 'raid_sorcerer', dropFrom: ['raid_sorcerer'] },
  { id: 'cr_helm_water', group: G_HELM, kind: 'helmet', name: '물의머리띠', look: '북방의남자투구', base: each(7100167), pow: 8.5, opt: 'mana', mats: { scale: 12 }, gold: 2500, needs: 'raid_sea', dropFrom: ['raid_sea'] },
  { id: 'cr_helm_fire', group: G_HELM, kind: 'helmet', name: '불의투구', look: '북방의남자투구', base: each(7100164), pow: 9.5, opt: 'boss', mats: { ember: 12 }, gold: 3500, needs: 'raid_fire', dropFrom: ['raid_fire'] },
  // 천부연 (연's late set: its bows, spears … are the 바루나 raid's) and 비천 (the flying heavens: 선계):
  // each class its own headgear of the set, as 연 gives it.
  { id: 'cr_helm_cheonbu', group: G_HELM, kind: 'helmet', legend: true,
    name: { warrior: '천부연투구', rogue: '천부연의두건', mage: '천부연모자', poet: '천부연의머리띠', archer: '천부연각건', lancer: '천부연무사투구', monk: '천부연머리보호대', magus: '천부연마관', celestial: '천부연천관', dokkaebi: '천부연탕건', reaper: '천부연갓' },
    base: byClass({ warrior: 7100409, rogue: 7100410, mage: 7100411, poet: 7100412, archer: 7100414, lancer: 7100415, monk: 7100413, magus: 341004, celestial: 7100416, dokkaebi: 291003, reaper: 321004 }),
    look: '북방의남자투구', pow: 12.5, opt: 'life', mats: { essence: 10, kalpa: 10, scroll: 1 }, gold: 12000, needs: 'raid_varuna' },
  { id: 'cr_helm_bicheon', group: G_HELM, kind: 'helmet', legend: true,
    name: { warrior: '비천투구', rogue: '비천의두건', mage: '비천의모자', poet: '비천의머리띠', archer: '비천각건', lancer: '비천무사투구', monk: '비천의머리보호대', magus: '비천마관', celestial: '비천천관', dokkaebi: '비천탕건', reaper: '비천지모' },
    base: byClass({ warrior: 7100472, rogue: 7100473, mage: 7100474, poet: 7100475, archer: 7100477, lancer: 7100478, monk: 7100476, magus: 341017, celestial: 7100479, dokkaebi: 7100480, reaper: 7100652 }),
    look: '북방의남자투구', pow: 14, opt: 'boss', mats: { seongi: 4, essence: 15, kalpa: 20, scroll: 2 }, gold: 30000, needs: 'raid_heaven' },

  // ---------------- 방패 (the classes that carry one)
  { id: 'cr_shield_geumjang', group: G_SHIELD, kind: 'shield', only: SHIELDED, name: '금장방패', look: '거울방패', base: each(307189), pow: 4, opt: 'guard', mats: { fur: 6, horn: 2 }, gold: 500, dropFrom: ['raid_boar'] },
  { id: 'cr_shield_nanga', group: G_SHIELD, kind: 'shield', only: SHIELDED, name: '낭아방패', look: '거울방패', base: each(309342), pow: 5.5, opt: 'speed', mats: { fur: 12 }, gold: 900, needs: 'raid_tiger', dropFrom: ['raid_tiger', 'wolf'] },
  { id: 'cr_shield_chilheuk', group: G_SHIELD, kind: 'shield', only: SHIELDED, name: '칠흑방패', look: '거울방패', base: each(7100270), pow: 8.5, opt: 'regen', mats: { bone: 12 }, gold: 2500, needs: 'raid_sorcerer', dropFrom: ['raid_sorcerer'] },
  { id: 'cr_shield_obsidian', group: G_SHIELD, kind: 'shield', only: SHIELDED, name: '바다 흑요석 방패', look: '거울방패', base: each(307158), pow: 8.5, opt: 'guard', mats: { scale: 12 }, gold: 2500, needs: 'raid_sea', dropFrom: ['raid_sea'] },
  { id: 'cr_shield_hongok', group: G_SHIELD, kind: 'shield', only: SHIELDED, name: '바람홍옥방패', look: '여신의방패', base: each(7100194), pow: 9.5, opt: 'boss', mats: { ember: 12 }, gold: 3500, needs: 'raid_fire', dropFrom: ['raid_fire'] },
  { id: 'cr_shield_coral', group: G_SHIELD, kind: 'shield', only: SHIELDED, legend: true, name: '산호의 방패', look: '여신의방패', base: each(450525), pow: 12.5, opt: 'life', mats: { essence: 10, scale: 15, scroll: 1 }, gold: 12000, needs: 'raid_varuna', dropFrom: ['raid_varuna'] },
  { id: 'cr_shield_yeosin2', group: G_SHIELD, kind: 'shield', only: SHIELDED, legend: true, name: "진'여신의방패", look: '여신의방패', base: each(7100392), pow: 13.5, opt: 'regen', mats: { jade: 20, gold: 10, scroll: 2 }, gold: 18000, needs: 'raid_airavata' },
  { id: 'cr_shield_sura', group: G_SHIELD, kind: 'shield', only: SHIELDED, legend: true, name: '수라방패', look: '천성대방패', base: each(309356), pow: 14, opt: 'boss', mats: { hoehan: 6, soul: 15, kalpa: 15, scroll: 2 }, gold: 28000, needs: 'raid_hell' },
  { id: 'cr_shield_jibae', group: G_SHIELD, kind: 'shield', only: SHIELDED, legend: true, name: '지배자방패', look: '천성대방패', base: each(309357), pow: 14.5, opt: 'guard', mats: { seongi: 4, essence: 15, kalpa: 20, scroll: 2 }, gold: 30000, needs: 'raid_heaven' },

  // ---------------- 망토 (every class)
  { id: 'cr_cape_hohae', group: G_CAPE, kind: 'cape', name: '호해의 망토', look: '남옥망토', base: each(510006), pow: 4, opt: 'speed', mats: { fur: 8 }, gold: 500, dropFrom: ['raid_tiger'] },
  { id: 'cr_cape_jibae', group: G_CAPE, kind: 'cape', name: '지배자망토', look: '숲의권속망토', base: each(309234), pow: 7, opt: 'regen', mats: { bone: 10, horn: 4 }, gold: 1800, needs: 'skull', dropFrom: ['skull'] },
  { id: 'cr_cape_gwimun', group: G_CAPE, kind: 'cape', name: '귀문진산등갑', look: '추방자망토', base: each(85005), pow: 9.5, opt: 'guard', mats: { soul: 10, bone: 6 }, gold: 4000, needs: 'raid_sorcerer', dropFrom: ['raid_sorcerer'] },
  { id: 'cr_cape_bukdu', group: G_CAPE, kind: 'cape', legend: true, name: '북두칠성 문지기의 망토', look: '몰락자망토', base: each(803700), pow: 11.5, opt: 'haste', mats: { steel: 10, kalpa: 6, scroll: 1 }, gold: 9000, needs: 'raid_musin' },
  { id: 'cr_cape_sari', group: G_CAPE, kind: 'cape', legend: true, name: '사리의 망토', look: '몰락자망토', base: each(450511), pow: 13, opt: 'life', mats: { soul: 15, essence: 8, scroll: 2 }, gold: 16000, needs: 'raid_gwoe' },
  { id: 'cr_cape_heukryong', group: G_CAPE, kind: 'cape', legend: true, name: '흑룡의 망토', look: '몰락자망토', base: each(803713), pow: 14.5, opt: 'boss', mats: { hoehan: 8, kalpa: 20, scroll: 2 }, gold: 30000, needs: 'raid_hell' },
  // 신 용궁 탑 레이드 (2026-11-28): its 기묘한 진주 → 연's 해군 제독 망토 (803689, every class's 코디), now and then from the tower itself.
  { id: 'cr_cape_jedok', group: G_CAPE, kind: 'cape', legend: true, name: '해군 제독 망토', look: '몰락자망토', base: each(803689), pow: 14, opt: 'regen', mats: { jinju: 6, essence: 12, kalpa: 15, scroll: 2 }, gold: 26000, needs: 'raid_yonggung', dropFrom: ['raid_yonggung'] },
  // 이계의 문 레이드 (2026-12-05, 레이드 기믹): its 이계의 핵 → 연's 용맹한 다크 임페리얼 검은날개 (803742, every class's 코디), now and then from the tower itself.
  { id: 'cr_cape_imperial', group: G_CAPE, kind: 'cape', legend: true, name: '다크 임페리얼 날개', look: '몰락자망토', base: each(803742), pow: 15, opt: 'boss', mats: { igyecore: 6, igye: 8, kalpa: 20, scroll: 2 }, gold: 32000, needs: 'raid_igye', dropFrom: ['raid_igye'] },
];
// 레이드 장비 재정렬 (2026-12-08, items.js RAID_LATE): a late raid's own 투구·방패·망토 climb with its level as its 진품 do
// (지옥 L27's 수라방패 14 → 15, 선계 L28's 비천투구 14 → 15.1), so the last raids' pieces are worn beside the late crafts.
for (const a of ARMORY) {
  if (![G_HELM, G_SHIELD, G_CAPE].includes(a.group)) continue;
  const r = RAIDS.find(x => x.id === a.needs);
  if (r && r.level > 16) a.pow = Math.round((a.pow + (r.level - 16) * 0.09) * 10) / 10;
}

// ---------------- 사신수 무신 방어구 (after the 신수's own raid, out of its 성물)
for (const [s, n] of Object.entries(MUSIN_SETS)) {
  ARMORY.push({ id: `cr_musin_armor_${s}`, group: G_MUSIN, kind: 'armor', set: s, legend: true, musin: true, noCoordi: true,
    name: `${n}무신의갑옷`, pic: 'name', picName: `${n}무신의갑옷(남)`, worn: Object.fromEntries(ALL.map(c => [c, `s_musin_armor_${s}`])),
    look: '황혼의갑주', pow: 14, opt: ARMOR_OPT[s], extra: ARMOR_EXTRA[s][0], proc: ARMOR_EXTRA[s][1], mats: { [`sinsu_${s}`]: 6, essence: 12, kalpa: 10, scroll: 2 }, gold: 25000, needs: SINSU_RAID[s] });
  // (전장 각인 외형 2026-12-16: 주작의 기운은 연 코디 검붉은 주작 날개(9988244: 검붉은 불꽃 큰 날개)로 — 원작 주작무신의기운의 붉은 실타래가
  //  흐릿해 주작 날개답지 않았다. 다른 장비가 쓰지 않는 그림, 아이콘도 그 연 그림. 연이 그 날개를 안 그린 무사·격투가 몸틀은 원래의 기운)
  const wing = s === 'jujak';
  ARMORY.push({ id: `cr_musin_cape_${s}`, group: G_MUSIN, kind: 'cape', set: s, legend: true, musin: true, noCoordi: !wing,
    name: wing ? '주작무신의날개' : `${n}무신의기운`, ...(wing ? { base: each(9988244), worn: { lancer: 's_musin_aura_jujak', monk: 's_musin_aura_jujak' } } : { pic: 'name', worn: Object.fromEntries(ALL.map(c => [c, `s_musin_aura_${s}`])) }),
    look: '몰락자망토', pow: 14, opt: CAPE_OPT[s], extra: CAPE_EXTRA[s][0], proc: CAPE_EXTRA[s][1], mats: { [`sinsu_${s}`]: 4, kalpa: 15, scroll: 1 }, gold: 20000, needs: SINSU_RAID[s] });
}

// ---------------- 전장 각인 투구 (warperks.js PERK_HELMS): 계열마다 하나, 모든 직업. 원작 스타일룸의 사신수 투구(item)를 연 영웅에
// (레이어 s_mp_pk_<계열>_helm, tools/perk_look_assets.py), 아이콘은 그 아이템 그림. 레이어가 없는 빌드는 연 원본 투구(코디 id, base).
// look: 모든 투구 줄에 이미 있는 이름이라 저장된 자리가 안 움직인다. 등급 14 (영웅), 성물 10개.
for (const [s, h] of Object.entries(PERK_HELMS)) {
  const C = PERK_HELM_COST;
  ARMORY.push({ id: `cr_wp_helm_${s}`, group: G_PERK, kind: 'helmet', set: null, perk: s, legend: true, name: h.name, base: each(h.coordi), look: '북방의남자투구',
    pic: 'name', gmIcon: true, noCoordi: true, picName: h.item, worn: Object.fromEntries(ALL.map(c => [c, `s_mp_pk_${s}_helm`])),
    pow: C.pow, opt: h.opt, extra: h.extra, proc: h.proc, mats: { [`sinsu_${s}`]: C.sinsu, kalpa: C.kalpa, scroll: C.scroll }, gold: C.gold, needs: SINSU_RAID[s] });
}
// ---------------- 전장 각인 무기 (warperks.js PERK_WEAPONS): 백호와 현무, 모든 직업이 같은 한 자루 (청룡신검·주작선장과 같은 공용 무기).
// 원작 스타일룸 무기를 직업마다 그 무기 동작에 (레이어 s_wp_<계열>_<직업>, tools/seorabeol_weapon_assets.py --set=wp). 그 레이어가 없는
// 빌드는 직업마다 이미 줄에 있는 무기 모양(WEAPON_LOOK). 등급 15.5 (현무불괴갑 15와 사신수 지존 15.9 사이), 성물 13개.
for (const [s, w] of Object.entries(PERK_WEAPONS)) {
  const C = PERK_WEAPON_COST;
  ARMORY.push({ id: `cr_wp_weapon_${s}`, group: G_PERK, kind: 'weapon', set: null, perk: s, legend: true, name: w.name, look: WEAPON_LOOK,
    pic: 'name', gmIcon: true, noCoordi: true, picName: w.item, worn: Object.fromEntries(ALL.map(c => [c, `s_wp_${s}_${c}`])),
    pow: C.pow, opt: w.opt, mats: { [`sinsu_${s}`]: C.sinsu, kalpa: C.kalpa, scroll: C.scroll }, gold: C.gold, needs: SINSU_RAID[s] });
}

// 명품의 한 벌 (myeongpum.js MP_SET, 'mp_<직업>'): 같은 직업의 의상 + 등(궁사는 + 안대, 투구 자리) — 무신 세트와 같은 길로 읽힌다.
Object.assign(MUSIN_SET, MP_SET, CHAMP_SET, ROUTE_SET);

// ---------------- 이름 한 벌 (체계 정렬 2026-12-18, 사용자 "장비류 추가 및 체계 정렬"): 원작의 한 벌(같은 이름의 투구·갑옷·방패·무기)을 나눠 넣고도
// 함께 입은 효과가 없던 줄들. 같은 줄 두 부위면 'nm_<줄>', 세 부위 이상이면 'nm3_<줄>' (musinSetOf, 무신·갈래·패자·명품의 한 벌이 없을 때).
// 줄의 글은 그 옵션 줄의 글 그대로(items.js OPT_TEXT, game.js가 줄로 센다). 낮은 줄은 버티기, 높은 줄일수록 화력 쪽.
const L = { power: '공격력 +15%', life: '체력 +40', speed: '이동 속도 +10%', haste: '기술 재사용 -8%', regen: '체력 회복 +0.5%/초', mana: '마력 회복 +30%',
  guard: '방어 +3', boss: '보스와 우두머리에게 피해 +25%', crit: '치명타 확률 +4%', critdmg: '치명타 피해 +25%', final: '최종 피해 +5%', vamp: '흡혈 0.5%' };
const NAMED = {
  //   줄 키      이름             부위 장비 id                                                                  두 부위 줄           세 부위에 더
  geomsin: ['검신의 한 벌', ['cr_hm_geomsin', 'cr_hm_a_geomsin', 'cr_hm_s_geomsin'], ['guard', 'life'], 'haste', '태염무신'],
  daemodal: ['대모달 한 벌', ['cr_hm_daemodal', 'cr_hm_a_daemodal'], ['guard', 'boss'], null, '바루나'],
  in: ['브리트라한 한 벌', ['cr_in_w1', 'cr_in_w2', 'cr_in_a1', 'cr_in_a2', 'cr_in_h1', 'cr_in_h2'], ['boss', 'haste'], 'final', '천축'],
  ct: ['이계 한 벌', ['cr_ct_armor1', 'cr_ct_armor2', 'cr_ct_armor3', 'cr_ct_helm1', 'cr_ct_helm2', 'cr_ct_helm3'], ['speed', 'crit'], null, '이계의 도시'],
  sr: ['신라 한 벌', ['cr_sr_w1', 'cr_sr_w2', 'cr_sr_a1', 'cr_sr_a2', 'cr_sr_h1', 'cr_sr_h2'], ['mana', 'haste'], 'final', '서라벌'],
  hwanung: ['환웅의 한 벌', ['cr_sh_helm1', 'cr_sh_helm2', 'cr_sh_armor1', 'cr_sh_armor2', 'cr_fshield_haetae'], ['life', 'regen'], 'guard', '사흉수'],
  maryeong: ['마령흑월 한 벌', ['cr_sh_helm3', 'cr_sh_armor3'], ['crit', 'critdmg'], null, '암흑왕'],
  maok: ['마옥 한 벌', ['cr_hm_maok', 'cr_hm_maokcheon', 'cr_hm_a_maok', 'cr_hm_a_maok2'], ['life', 'haste'], null, '신 용궁 탑, 이계의 문, 암흑왕'],
  dongguk: ['동국 수호의 한 벌', ['cr_hm_suhosin', 'cr_hm_a_paeja', 'cr_hm_a_myeong', 'cr_hm_s_brit'], ['life', 'final'], 'guard', '피의 제단'],
};
/** 이름 한 벌의 장비 id → 줄 키 (items.js가 craft.set을 'nm_<줄>'로 단다). */
export const NAMED_OF = {};
for (const [k, [name, ids, two, three, where]] of Object.entries(NAMED)) {
  for (const id of ids) NAMED_OF[id] = k;
  const t2 = two.map(o => L[o]).join(', ');
  MUSIN_SET['nm_' + k] = { name, lines: two, text: t2, when: `${where}의 같은 줄 두 부위 착용 시${three ? `, 세 부위면 ${L[three]} 더` : ''}` };
  if (three) MUSIN_SET['nm3_' + k] = { name: `${name} (세 부위)`, lines: [...two, three], text: `${t2}, ${L[three]}`, when: `같은 줄 세 부위 이상 착용 시` };
}

/** The 무신 set worn ({armorSp, capeSp}), or a 명품의 한 벌 (armorSp + capeSp or helmetSp): its MUSIN_SET entry, or null. */
export function musinSetOf(g) {
  const a = g && /^cr_musin_armor_(\w+)$/.exec(g.armorSp || ''), c = g && /^cr_musin_cape_(\w+)$/.exec(g.capeSp || '');
  if (a && c && a[1] === c[1]) return { id: a[1], ...MUSIN_SET[a[1]] };
  // (패자의 황금: 투구·신복·망토 가운데 두 부위면 'pj', 셋이면 'pj3')
  const pj = g ? ['helmetSp', 'armorSp', 'capeSp'].filter(k => /^cr_pj_/.test(g[k] || '')).length : 0;
  // (끝판 갈래 한 벌 2026-12-15, routes.js: 금강·천살·풍운, 무기·투구·갑옷·방패·망토 가운데 둘이면 'rt_', 셋이면 'rt3_', 넷 이상이면 'rt4_'.
  //  패자의 황금과 겹치면 부위가 많은 쪽)
  const rt = {};
  if (g) for (const k of ['weaponSp', 'helmetSp', 'armorSp', 'shieldSp', 'capeSp']) { const m = /^cr_rt_(\w+?)_/.exec(g[k] || ''); if (m) rt[m[1]] = (rt[m[1]] || 0) + 1; }
  const rtBest = Object.entries(rt).sort((a, b) => b[1] - a[1])[0];
  if (rtBest && rtBest[1] >= 2 && rtBest[1] > pj) { const k = (rtBest[1] >= 4 ? 'rt4_' : rtBest[1] >= 3 ? 'rt3_' : 'rt_') + rtBest[0]; if (MUSIN_SET[k]) return { id: k, ...MUSIN_SET[k] }; }
  if (pj >= 2) { const k = pj >= 3 ? 'pj3' : 'pj'; return { id: k, ...MUSIN_SET[k] }; }
  const m = g && /^cr_mp_(\w+)_armor$/.exec(g.armorSp || '');
  if (m && (g.capeSp === `cr_mp_${m[1]}_back` || g.helmetSp === `cr_mp_${m[1]}_back`)) {
    const k = (g.weaponSp === `cr_mp_${m[1]}_weapon` ? 'mp3_' : 'mp_') + m[1]; // (무기까지 세 부위: 한 줄 더)
    return { id: k, ...MUSIN_SET[k] };
  }
  // (이름 한 벌: 같은 줄 두 부위 'nm_', 세 부위 이상 'nm3_' — 다른 한 벌이 없을 때)
  const nm = {};
  if (g) for (const k of ['weaponSp', 'helmetSp', 'armorSp', 'shieldSp', 'capeSp']) { const f = NAMED_OF[g[k]]; if (f) nm[f] = (nm[f] || 0) + 1; }
  const nmBest = Object.entries(nm).sort((a, b) => b[1] - a[1])[0];
  if (nmBest && nmBest[1] >= 2) { const k = (nmBest[1] >= 3 && MUSIN_SET['nm3_' + nmBest[0]] ? 'nm3_' : 'nm_') + nmBest[0]; return { id: k, ...MUSIN_SET[k] }; }
  return null;
}
