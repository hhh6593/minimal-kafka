import { hypot, josa, particle } from './util.js'; // 거리: Math.hypot보다 빠름 (util.js)
// 코디 (외형): 바람의나라 연's own costume items (tools/yeon_costume.py) worn over the hero's gear —
// outfits, hats, back and face pieces, weapon and shield looks — and 연's pets (tools/yeon_pets.py),
// one walking at the hero's heel. A costume only changes the look: the slot's piece keeps its
// stats, and the equip window still shows the real gear with its stars and 용무기 step. Each class
// keeps its own choice (progress.costume.wear[cls]); what is owned is shared by all classes, and
// owning many gives small lasting bonuses, as 연's 코디 수집 (capped as before).
//
// 헤어·얼굴: 연's own hair styles and faces (its 미용실 and 성형외과, tools/yeon_costume.py hair head),
// free and always owned, as the old 미용실 was. The hero's head is then drawn in parts: the face
// (head "c<id>", or "nohair": the class's own face without its hair), the hair over it (hair
// "c<id>", or "own": the class's own hair) and what of it hangs behind the body (back "c<id>").
//
// Some 1400 looks and 360 pets: their list (assets/ycostume/index.json, prepare_assets.py) is read
// after the title shows, and each sheet only when it is worn or tried on. The layers join the
// classes' own (manifest yhero2[cls].layers[kind]["c<id>"]), each with its own cell and foot.

import { drawMotionFxLoop } from './spellfx.js'; // 무기와 옷의 마법·공격 모션 (2026-12-08)
import { MP_LOOKS } from './myeongpum.js';
import { CRAFTS } from './items.js';
import { EGG_LOOKS } from './egg.js'; // 콜라보 숨은 코디
import { HAT_WHOLE, HAT_KEEP, HAT_FILE } from './hathair.js'; // 모자 밑 머리카락 (tools/hat_hair.py)
// 얻은 장비의 모습 (장비 다양성 2026-12-10, 사용자 "멋 세팅별 다양성"): every made piece drawn with a layer of its own (worn:
// 스타일룸 망토, 사흉 무기, 무신, 서라벌 …) is a look too once owned, by the 명품의 rule (mpOwned: that piece in any class's bag
// once) — the flashiest pictures were only seen while wearing the piece, so the look went with the grade.
const GEAR_LOOKS = CRAFTS.filter(c => c.worn && typeof c.worn === 'object' && !c.myeongpum && !c.only && !c.mpLook).map(c => ({
  id: 'gl_' + c.id.replace(/^cr_/, ''), kind: c.kind, gear: c.id, cls: '', worn: c.worn,
  name: typeof c.name === 'string' ? c.name : typeof c.picName === 'string' ? c.picName : Object.values(c.name || {})[0] || c.id,
  // (2026-12-13 무기 모션 검수: 직업마다 이름이 다른 장비(심연 고대마령의적혈 검·선·궁 …)의 모습을 격투가 코디에서 '…적혈검10성'이라 불렀다 —
  // 보는 직업의 이름으로: lookName)
  names: c.name && typeof c.name === 'object' ? c.name : null,
}));
/** A look's name as the class looking at it calls it (a piece named per class: its own name). */
function lookName(it) {
  const c = it.names && A && A.cls && A.cls();
  return (c && it.names[c.id]) || it.baseName;
}
const CLS_NAME = { warrior: '전사', rogue: '도적', mage: '주술사', poet: '도사', archer: '궁사', lancer: '무사', monk: '격투가', magus: '마도사', celestial: '천인', dokkaebi: '도깨비', reaper: '차사' };

export const KINDS = [['armor', '의상'], ['hair', '헤어'], ['head', '얼굴'], ['helmet', '모자'], ['cape', '등'], ['face', '장식'], ['weapon', '무기'], ['shield', '방패'], ['pet', '환수']];
// Kinds every class has for free: not bought, not dropped, not counted in 코디 수집.
const FREE = new Set(['hair', 'head']);
const isFree = it => !!it && FREE.has(it.kind) && !it.musin && !it.egg;
// 명품의 (MP_LOOKS): 가진 장비로 열리는 코디 — 상점·뽑기·드랍·수집 밖
// (한 번 가지면 그 코디는 늘 열림: progress.costume.mp[id] — 장비를 벼림 재료로 쓰거나 팔아도 코디는 남는다)
const mpOwned = it => {
  if (!it || !it.mp) return false;
  const s = state();
  if (s.mp && s.mp[it.id]) return true;
  // (무한장 열쇠교환상에서 열쇠로 바꾼 코디: progress.costume.mpKey[id], 장비는 주지 않고 모습만)
  if (s.mpKey && s.mpKey[it.id]) return true;
  // (계정 공용: 어느 직업이든 그 장비를 한 번 가지면 모든 직업의 코디로 열림)
  const inv = A.progress().inv || {};
  if (!Object.values(inv).some(b => Array.isArray(b) && b.includes('sp:' + it.mp.gear))) return false;
  s.mp = s.mp && typeof s.mp === 'object' ? s.mp : {};
  s.mp[it.id] = 1;
  version++; // (newly open: what is worn may change — petOf's memo, game.js's look keyed on costumeVersion)
  A.save();
  return true;
};
// 연's grades (the items' MinGrade). 일반·고급 can be bought at any time; 희귀·영웅 when the shop
// has them in its stock (it turns over every six hours); 전설 only from 뽑기 and the best rewards.
export const GRADES = [
  { name: '일반', gold: 3000, color: '#4a6a20' },
  { name: '고급', gold: 8000, color: '#1a4a9a' },
  { name: '희귀', coins: 40, color: '#8a1a9a' },
  { name: '영웅', coins: 100, color: '#b05a00' },
  { name: '전설', color: '#c01818' },
];
// 코디 뽑기 (전 only): the chance of each grade, in hundredths.
export const PULL = { gold: 6000, ten: 54000, rate: [46, 32, 15, 6, 1] };
const SHOP_N = 8, SHOP_MS = 6 * 3600 * 1000, REROLL = 2000;
// 코디 수집: what is owned (looks and pets) -> lasting bonuses (each step adds; in all 체력 +100,
// 방어 +2, 피해 +10%, as when there were 165 looks).
export const COLLECT = [
  [10, { hp: 20 }], [30, { armor: 1 }], [60, { dmg: 0.02 }], [120, { hp: 30 }], [200, { dmg: 0.02 }],
  [320, { armor: 1 }], [480, { dmg: 0.03 }], [700, { hp: 50 }], [1000, { dmg: 0.03 }],
];
// 투명 모자 · 투명 망토 · 투명 방패: worn in the 모자, 등 and 방패 slots, they hide what the hero has
// there (the gear's piece, a special one too; its stats stay), showing the hair (or the 헤어 picked)
// under a hidden hat. Free and always owned, like 코디 없음, and listed right after it.
export const HIDE = 'hide';
const HIDE_NAME = { helmet: '투명 모자', cape: '투명 망토', shield: '투명 방패' };
const HIDE_WHAT = { helmet: '투구/모자', cape: '망토', shield: '방패' };
// The layers a slot's piece is drawn in (a shield look's far part is its own layer, sback).
const SLOT_LAYERS = { helmet: ['helmet'], cape: ['cape'], shield: ['shield', 'sback'] };
// 아바타 프리셋: each class keeps this many whole looks (progress.costume.presets[cls]).
const PRESETS = 5;
// 사신수 무신의 헤어: the original's own hairs (its dress room's renders laid on 연's hairless head,
// tools/sinsu_worn.py hair: layers hair and back "c<id>", picture yhero2/sinsu/<id>_icon.png). Looks
// only, 전설, never sold, pulled or dropped: each 신수's pair (남·여, worn by any class) comes with its
// 성물's raid won (items.js SINSU_GATE: 청룡 바루나, 주작 아그니, 백호 아이라바타; 현무 해왕 and
// 바루나 both), shared by every class.
export const MUSIN_HAIR = [];
for (const [s, name, raids, gate] of [['cheong', '청룡', ['raid_varuna'], '바루나 레이드'], ['baekho', '백호', ['raid_airavata'], '아이라바타 레이드'],
  ['jujak', '주작', ['raid_agni'], '아그니 레이드'], ['hyeonmu', '현무', ['raid_varuna', 'raid_sea'], '바루나 레이드와 해왕 레이드']]) {
  for (const [g, gn] of [['m', '남'], ['f', '여']]) MUSIN_HAIR.push({ id: `musin_${s}_${g}`, name: `${name}무신의헤어(${gn})`, raids, gate });
}
const MUSIN_ORDER = Object.fromEntries(MUSIN_HAIR.map((h, i) => [h.id, i]));
// 위험도 전용 코디 (2026-11-28, 최고 장비 뒤의 반복 동기): two of 연's own 전설 sets — 흑룡의 (and its pet 여의주 흑룡) and
// 환영두로의 — never sold, pulled or dropped by anything else: only a hunting ground conquered at 위험도 `from` and up
// (game.js PERIL: the first conquest of a ground at IX / X gives one for sure, every conquest at VII+ a chance).
export const PERIL_SETS = [{ set: '흑룡의', from: 7, pets: ['p4006001'] }, { set: '환영두로의', from: 10, pets: [] }];
const ROMAN_C = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

// 염색약 (hair dye): the original's 염색약 colours. Each is bought once (전, the rarest with
// 레이드주화) and then owned for good (progress.costume.dyes, shared by every class): the hero's hair
// is dyed to it, or back to its own colour, at any time. What is chosen is kept per class
// (wear.dye, with the 헤어) and goes into the 아바타 프리셋. Only the hair is recoloured, as below.
export const DYES = [
  { id: 'black', name: '검정', hex: '#2c2c36', gold: 1500 },
  { id: 'brown', name: '갈색', hex: '#7c4a24', gold: 1500 },
  { id: 'blond', name: '금발', hex: '#e6c24c', gold: 3000 },
  { id: 'silver', name: '은발', hex: '#b4b9c6', gold: 3000 },
  { id: 'white', name: '백발', hex: '#efeff4', gold: 3000 },
  { id: 'red', name: '적발', hex: '#b8281c', gold: 3000 },
  { id: 'orange', name: '주황', hex: '#e8801c', gold: 3000 },
  { id: 'pink', name: '분홍', hex: '#f07aa8', gold: 3000 },
  { id: 'lime', name: '연두', hex: '#7cc83c', gold: 5000 },
  { id: 'teal', name: '청록', hex: '#1cb0a0', gold: 5000 },
  { id: 'sky', name: '하늘', hex: '#4aa8e8', gold: 5000 },
  { id: 'navy', name: '남색', hex: '#26368e', gold: 5000 },
  { id: 'purple', name: '보라', hex: '#8a3cc8', gold: 5000 },
  { id: 'magenta', name: '자홍', hex: '#d0208c', coins: 30 },
  { id: 'azure', name: '청옥', hex: '#2a72f0', coins: 30 },
  { id: 'gold', name: '황금', hex: '#f2b800', coins: 30 },
];
const DYE_BY = Object.fromEntries(DYES.map(d => [d.id, d]));
export function ownsDye(id) { return !!DYE_BY[id] && !!(state().dyes && state().dyes[id]); }
function giveDye(id) {
  const s = state();
  s.dyes = s.dyes && typeof s.dyes === 'object' ? s.dyes : {};
  if (!DYE_BY[id] || s.dyes[id]) return false;
  s.dyes[id] = 1;
  version++;
  A.save();
  return true;
}
const dyeCost = d => (d.gold ? A.won(d.gold) : `주화 ${d.coins}`);

function hexHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  }
  return [h / 6, s, l];
}
const hue2 = (p, q, t) => {
  t = ((t % 1) + 1) % 1;
  return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
};

// A dyed hair sheet: the hair's own shading kept (each pixel's brightness against the sheet's mean
// hair brightness), laid around the dye's colour: its hue and saturation, its lightness plus that
// difference. The darkest pixels (the outline) stay dark. Alpha untouched. Made once a sheet and dye
// (hair sheets are small), the last few kept.
const dyed = new Map();
export function dyeImage(im, meta) {
  const dye = meta && meta.dye && DYE_BY[meta.dye];
  if (!dye || !im || !im.width) return im;
  const key = meta.file + '|' + dye.id;
  let c = dyed.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  try {
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, n = p.length;
    let sum = 0, cnt = 0;
    for (let i = 0; i < n; i += 4) {
      if (p[i + 3] < 128) continue;
      const y = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
      if (y > 0.2) { sum += y; cnt++; }
    }
    const ym = cnt ? sum / cnt : 0.5, [h, s, lt] = hexHsl(dye.hex), gain = Math.max(0.6, Math.min(1, 0.55 + lt));
    for (let i = 0; i < n; i += 4) {
      if (!p[i + 3]) continue;
      const y = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
      let l = lt + (y - ym) * gain;
      // The outline and the deepest shade: kept as dark as they were.
      const k = Math.max(0, Math.min(1, (y - 0.1) / 0.2));
      l = Math.max(0, Math.min(1, y * 0.85 * (1 - k) + l * k));
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, pp = 2 * l - q;
      p[i] = Math.round(hue2(pp, q, h + 1 / 3) * 255);
      p[i + 1] = Math.round(hue2(pp, q, h) * 255);
      p[i + 2] = Math.round(hue2(pp, q, h - 1 / 3) * 255);
    }
    g.putImageData(d, 0, 0);
  } catch (e) { return im; }
  if (dyed.size >= 12) dyed.delete(dyed.keys().next().value);
  dyed.set(key, c);
  return c;
}
/** A sheet let go (game.js layerDrop): its dyed copies with it (each as big as the sheet). */
export function dropDyed(file) {
  for (const k of dyed.keys()) if (k.startsWith(file + '|')) dyed.delete(k);
}
/** A screen left (game.js leaveScreen): the dress room's trial sheets and every dyed copy let go. */
export function releaseCostume() {
  // (not the sheet drawn this last moment: the pet at the hero's heel)
  const now = performance.now();
  if (!$('#coordi') || $('#coordi').hidden) for (const [k, e] of [...sheetCache]) if (now - e.used > 1500) sheetDrop(k);
  dyed.clear();
}

/** 콜라보 숨은 코디 (egg.js EGG_LOOKS) l: its looks given (once); true when any was new. Before the list is loaded, false. */
export function giveEggLook(l) {
  if (!A || !D) return false;
  let any = false;
  for (const id of l.ids) if (giveCostume(id) || state().own[id]) any = true;
  return any;
}

/** Gives the 사신수 무신의 헤어 whose raids are all won (progress.raids); their names. */
export function unlockMusinHair(from) {
  if (!A || !D) return [];
  const won = A.progress().raids || {}, items = costumeItems(), got = [];
  for (const h of MUSIN_HAIR) {
    if (items[h.id] && h.raids.every(r => won[r]) && giveCostume(h.id)) got.push(h.name);
  }
  if (got.length && from) A.say(`${from}: 코디 헤어 [${got.join('], [')}]${particle(got[got.length - 1], '을')} 얻었습니다! (마을 코디 → 헤어에서 착용)`, 'sys');
  return got;
}

// Given at the first visit: something to wear before the first purchase.
const STARTER = ['76017', '202093', '804206'];

let A = null;
let version = 0;
let D = null; // the loaded list: {items: {id: item}, pets: {id: pet}}
let loading = null;

export function initCostume(api) { A = api; }
export function costumeVersion() { return version; }

// (말 다듬기 2026-12-05, 사용자 "응 바꾸자"): 연의 '파워레인저' 코디는 이 세상의 이름 '오색 무사'로 보인다. 그림과 id는 그대로.
const LOOK_RENAME = {
  2803041: '오색 무사 붉은 투구', 2803042: '오색 무사 초록 투구', 2803043: '오색 무사 검은 투구',
  2803044: '오색 무사 노란 투구', 2803045: '오색 무사 파란 투구', 2803046: '오색 무사 분홍 투구',
  2803323: '오색 무사 붉은 갑옷', 2803324: '오색 무사 초록 갑옷', 2803325: '오색 무사 검은 갑옷',
  2803326: '오색 무사 노란 갑옷', 2803327: '오색 무사 파란 갑옷', 2803328: '오색 무사 분홍 갑옷', 2803329: '오색 무사 붉은 용 갑옷',
  801317: '오색 무사 용격검', 801318: '오색 무사 용피리검', 801319: '오색 무사 검은 도끼', 801320: '오색 무사 범 단검 왼손',
  801322: '오색 무사 분홍 활', 803994: '오색 무사 봉 하나', 803995: '오색 무사 수주검', 803996: '오색 무사 봉 둘', 803997: '오색 무사 범 단검 오른손',
  // (2026-12-15 사용자 "코디 헤어 선택 폭을 더 늘리고 싶어": 연의 여자 머리 모양(Hair_1xxx)도 헤어로. 남자 머리와 이름이 겹치거나
  //  (여)가 붙은 것만 고쳐 부름)
  587: '밤의 인도자 머리 2', 939: '금화도사 묶은 머리', 951: '은익섬광 장식 머리', 901: '말괄량이 긴 머리',
};
const SET_RENAME = {
  '파워레인저': '오색 무사', '파워레인저 레인저': '오색 무사 봉', '파워레인저 모스': '오색 무사 검은', '파워레인저 사벨': '오색 무사 범', '파워레인저 프테라': '오색 무사 분홍',
  '파워레인저 티라노 레인저': '오색 무사 붉은', '파워레인저 드래곤 레인저': '오색 무사 초록', '파워레인저 맘모스 레인저': '오색 무사 검은',
  '파워레인저 타이거 레인저': '오색 무사 노란', '파워레인저 트리케라 레인저': '오색 무사 파란', '파워레인저 프테라 레인저': '오색 무사 분홍',
  '파워레인저 티라노 레인저 드래곤': '오색 무사 붉은 용',
};
/** A look's set name as shown. */
const lookSet = set => (set && SET_RENAME[set]) || (set && set.startsWith('파워레인저') ? '오색 무사' : set);

/** 다른 몸틀의 줄 배치로 그린 무기 레이어를 그 직업의 같은 이름 동작 줄로 읽게 (meta.remap, layerCell; 2026-12-13 무기 모션 검수).
 *  격투가는 시전 줄과 공격 줄이 전사와 뒤바뀌고 공격·시전이 네 칸, 궁사는 공격이 네 칸이다. 전사 몸틀 그림을 그대로 받은 레이어
 *  (콜라보 무기의 이전 빌드: tools/collab_restyle.py rig_layout 전)는 격투가의 공격에 칼집 찬 칼, 시전에 휘두르기, 넷째 칸에 빈 칸이 나왔다.
 *  레이어의 side 줄 길이(칸 수)가 그 직업의 동작 칸 수와 다르면, 칸 수가 맞는 다른 직업의 몸틀로 그린 것으로 보고 옮겨 읽는다.
 *  불러올 때 한 번만 (그리는 동안은 layerCell의 표 찾기 하나). */
// 사흉수 무기의 원작 렌더가 몸틀에 안 맞는 직업 (2026-12-13 무기 모션 검수): 격투가는 원작 조·권갑 렌더가 허리에 덩어리로 붙어 주먹을
// 내밀어도 따라오지 않았고(귀문진산·귀문진혼·환영은성·환영금성뇌·천마천육·천마천사), 도깨비는 서기 칸에 무기가 아예 안 보였다.
// 무사도 같은 여섯 갈래가 몸 둘레에 큰 덩어리로 박혀 찌르기 칸 내내 그대로였고 옆모습에선 거의 사라졌다 (연 창은 칸마다 따로 그려짐).
// 그 직업이 끼거나 코디로 볼 때 연의 그 직업 무기 가운데 등급이 비슷한 용무기 줄로 (1단 제칠, 2단 제팔, 3단 제구; 손 그림 아님, 연 원본 레이어).
const SH_TIER = { gwimun1: 0, hwan1: 0, cheon1: 0, gwimun2: 1, hwan2: 1, cheon2: 2 };
const SH_YEON = { monk: ['60078', '60081', '60083'], dokkaebi: ['280086', '280089', '280091'], lancer: ['240084', '240087', '240089'] };

/** 사흉수 무기 레이어(s_sh_<갈래>_<직업>)를 SH_YEON의 연 무기 레이어로 바꿔 둔다 (끼는 장비·코디 모두 같은 이름을 읽음). */
function yeonShWeapons(H2) {
  for (const [cls, ids] of Object.entries(SH_YEON)) {
    const H = H2[cls], W = H && H.layers && H.layers.weapon;
    if (!W) continue;
    for (const [fam, t] of Object.entries(SH_TIER)) {
      const v = `s_sh_${fam}_${cls}`, y = ids[t];
      if (!W[v] || !W[y] || W[v].yeonFor) continue;
      W[v] = { ...W[y], yeonFor: y };
      const B = H.layers.wback;
      if (B && B[y]) B[v] = B[y];
      else if (B) delete B[v];
    }
  }
}

export function fitRigs(H2) {
  yeonShWeapons(H2);
  const fits = (H, side) => Object.values(H.anims || {}).every(a => !side[a.row] || !side[a.row].length || side[a.row].length === a.n);
  for (const H of Object.values(H2)) {
    for (const kind of ['weapon', 'wback', 'shield', 'sback']) {
      const L = H.layers && H.layers[kind];
      if (!L) continue;
      for (const [k, m] of Object.entries(L)) {
        if (!m || m.remap || !Array.isArray(m.side) || !m.side.length || fits(H, m.side)) continue;
        const R = Object.values(H2).find(r => r !== H && r.anims && fits(r, m.side));
        if (!R) continue;
        const remap = {};
        for (const [n, a] of Object.entries(H.anims)) {
          const src = R.anims[n.replace(/^cast_/, 'idle_')] || R.anims[n];
          if (src) remap[a.row] = [src.row, src.n];
        }
        L[k] = { ...m, remap };
      }
    }
  }
}

/** Reads the list of looks and pets (once); the layers join the classes' own. */
export function loadCostumes() {
  const m = A && A.M() && A.M().ycostume;
  if (loading || !m || !m.index) return loading || Promise.resolve(null);
  loading = fetch('assets/' + m.index).then(r => r.json()).then(j => {
    // (여덟째 칸 hd: 화질 높음 장 {file, cols, cell, foot, n} — 매니페스트 레이어의 hd와 같은 꼴, tools/weapon_motion.py가 다시 쥐인 빌림 무기)
    const metas = j.files.map(([file, cols, cw, ch, fx, fy, side, hd]) => ({ file, cols, cell: [cw, ch], foot: [fx, fy], side, ...(hd ? { hd } : {}) }));
    const items = {};
    for (const [id, [kind, name, grade, set, whole, icon]] of Object.entries(j.items)) {
      if (/\[사용안함\]|사용안함/.test(name)) continue; // 연's retired entries ("[사용안함]용마제일검")
      items[id] = { id, kind, name: LOOK_RENAME[id] || name, grade: Math.max(0, Math.min(4, grade)), set: lookSet(set), whole: !!whole, icon: icon ? `ycostume/i/${id}.png` : null, classes: [] };
      // A hair style of no hair (대머리) has no picture: every class can wear it.
      if (kind === 'hair' && whole) items[id].classes = Object.keys(A.M().yhero2 || {});
    }
    const H2 = A.M().yhero2 || {};
    for (const [cls, kinds] of Object.entries(j.layers)) {
      const H = H2[cls];
      if (!H) continue;
      for (const [kind, vs] of Object.entries(kinds)) {
        const L = H.layers[kind] = H.layers[kind] || {};
        for (const [v, fi] of Object.entries(vs)) {
          L[v] = metas[fi];
          const it = items[v.slice(1)];
          if (it && kind !== 'wback' && kind !== 'sback' && kind !== 'aback' && kind !== 'back' && !it.classes.includes(cls)) it.classes.push(cls);
        }
      }
    }
    // 심판의낫 치장용 낫 (공용 무기, 사용자 2026-11-24): the classes on a rig of their own — 격투가·궁사·무사 — hold the
    // warrior's drawn scythe, laid by its foot on theirs, as the warrior holds it.
    // (공용 무기 2026-11-28: 연의 무기표에서 직업 칸이 없는 공용 무기의 치장용 85종 — 심판의낫·주작선장 포함 — 은
    // tools/yeon_costume.py COSTUME_ALL_CLASSES=1로 전사 몸틀 8직업에, tools/yeon_costume_lend.py로 격투가·궁사·무사에
    // 자세 이름별로 옮겨 뽑아 GEAR_DIR/ycostume_add에 둔다. 그 그림이 있으면 아래 빌려 쓰기는 건너뛴다 — 이전 빌드용으로만 남김.)
    const WJ = H2.warrior && H2.warrior.layers.weapon;
    for (const id of ['c7100334', 'c7100335', 'c7100336', 'c7100443']) {
      if (!WJ || !WJ[id]) continue;
      for (const cls of ['monk', 'archer', 'lancer']) {
        const H = H2[cls];
        if (!H || !H.layers.weapon || H.layers.weapon[id]) continue;
        H.layers.weapon[id] = WJ[id];
        if (H2.warrior.layers.wback && H2.warrior.layers.wback[id]) (H.layers.wback = H.layers.wback || {})[id] = H2.warrior.layers.wback[id];
        const it = items[id.slice(1)];
        if (it && !it.classes.includes(cls)) it.classes.push(cls);
      }
    }
    // (연's pets run 일반 to 신화, a grade more than the looks: their 일반 and 고급 are 일반 here, their 신화 전설.)
    for (const [id, [name, grade, file, cols, cw, ch, fx, fy, anims, icon]] of Object.entries(j.pets || {})) {
      const an = {};
      for (const [k, [row, n, ms]] of Object.entries(anims)) an[k] = { row, n, ms };
      items['p' + id] = { id: 'p' + id, kind: 'pet', name, grade: Math.max(0, Math.min(4, grade - 1)), set: '', icon: icon ? `ycostume/i/p${id}.png` : null,
        classes: Object.keys(H2), pet: { file, cols, cell: [cw, ch], foot: [fx, fy], anims: an } };
    }
    // 사신수 무신의 헤어: their layers came with the heroes' own (the manifest, prepare_assets.py).
    for (const h of MUSIN_HAIR) {
      const classes = Object.keys(H2).filter(c => H2[c].layers.hair && H2[c].layers.hair['c' + h.id]);
      if (classes.length) items[h.id] = { id: h.id, kind: 'hair', name: h.name, grade: 4, set: '사신수 무신', whole: false, musin: h, icon: `yhero2/sinsu/${h.id}_icon.png`, classes };
    }
    fitRigs(H2);
    // 명품의 (myeongpum.js MP_LOOKS): 그 직업의 명품의 장비 레이어(s_mp_*)를 코디 레이어로도("c" + id) — 그 장비를 가진 직업이 다른 장비 위에 입는다.
    // 사거나 뽑거나 떨어지지 않고, 코디 수집에도 세지 않는다(장비를 가지면 그대로 열림: ownsCostume).
    for (const lk of MP_LOOKS) {
      // (2026-12-05 사용자 "명품의 코디는 통합으로 가능하게": 그림이 있는 모든 직업이 입는다 — 장비 수치는 그 직업만, myeongpum.js only)
      const classes = Object.keys(H2).filter(c => H2[c].layers[lk.kind] && H2[c].layers[lk.kind][lk.layer]);
      if (!classes.length) continue;
      // (2026-12-06 사용자 "명품의 코디 버그": 무기 레이어만 옮겨 동명성왕신검을 코디로 입으면 등 칼집(wback)이 없었다 —
      // 그 장비의 둘째 레이어(무기의 칼집·뒤쪽, 의상의 날개, 방패의 뒤쪽)도 같은 이름으로, 장비로 낄 때와 똑같이)
      const part = { weapon: 'wback', armor: 'aback', shield: 'sback' }[lk.kind];
      for (const c of classes) {
        const L = H2[c].layers;
        L[lk.kind]['c' + lk.id] = L[lk.kind][lk.layer];
        if (part && L[part] && L[part][lk.layer]) L[part]['c' + lk.id] = L[part][lk.layer];
      }
      const gi = A.M().gicon && A.M().gicon[lk.pic];
      items[lk.id] = { id: lk.id, kind: lk.kind, name: lk.name, grade: 4, set: '명품의', whole: false, mp: lk, icon: gi ? `gicon/${gi}` : null, classes };
    }
    for (const lk of GEAR_LOOKS) {
      const part = { weapon: 'wback', armor: 'aback', shield: 'sback' }[lk.kind];
      const classes = Object.keys(H2).filter(c => lk.worn[c] && H2[c].layers[lk.kind] && H2[c].layers[lk.kind][lk.worn[c]]);
      if (!classes.length || items[lk.id]) continue;
      for (const c of classes) {
        const L = H2[c].layers;
        L[lk.kind]['c' + lk.id] = L[lk.kind][lk.worn[c]];
        if (part && L[part] && L[part][lk.worn[c]]) L[part]['c' + lk.id] = L[part][lk.worn[c]];
        // (쌍칼 장비의 왼손 칼: 방패 칸에 같은 이름 — costumeVariants가 무기 코디와 함께 입힌다)
        if (lk.kind === 'weapon' && L.shield && L.shield[lk.worn[c]]) L.shield['c' + lk.id] = L.shield[lk.worn[c]];
      }
      const pic = CRAFTS.find(c => c.id === lk.gear), gi = pic && typeof pic.picName === 'string' && A.M().gicon && A.M().gicon[pic.picName];
      items[lk.id] = { id: lk.id, kind: lk.kind, name: lk.name, grade: 4, set: '얻은 장비', whole: false, mp: lk, gearLook: true, icon: gi ? `gicon/${gi}` : null, classes };
      if (lk.names) {
        Object.assign(items[lk.id], { baseName: lk.name, names: lk.names });
        Object.defineProperty(items[lk.id], 'name', { get() { return lookName(this); }, enumerable: true });
      }
    }
    for (const id of Object.keys(items)) if (!items[id].classes.length) delete items[id];
    // 콜라보 숨은 코디 (egg.js EGG_LOOKS): 숨은 조건으로만 — 상점·뽑기·드랍·AI 밖
    for (const l of EGG_LOOKS) for (const id of l.ids) if (items[id]) items[id].egg = l;
    for (const ps of PERIL_SETS) for (const it of Object.values(items)) if ((it.set === ps.set && it.kind !== 'pet') || ps.pets.includes(it.id)) it.peril = ps.from;
    D = { items };
    // (2026-12-15) 동명성왕신갑이 의상에서 등(망토) 코디로: 의상 칸에 입혀 둔 저장은 등 칸으로 옮긴다(등 칸이 비었으면), 의상 칸은 비움
    for (const w of Object.values(state().wear)) {
      if (!w || w.armor !== 'mp_dm_singap') continue;
      delete w.armor;
      if (!w.cape) w.cape = 'mp_dm_singap';
      A.save();
    }
    // A save whose raids were won before these hairs came gets them now.
    unlockMusinHair('사신수 레이드 승리');
    version++;
    if (A.changed) A.changed();
    return D;
  }).catch(e => { console.warn('코디 목록', e); return null; });
  return loading;
}

/** Every look and pet the build has: {id: {kind, name, grade, set, whole, icon, classes, pet?}}. */
export function costumeItems() { return (D && D.items) || {}; }

function state() {
  // (the record set right once and then kept: it was copied anew on every call, many a frame)
  const p = A.progress();
  let c = p.costume;
  if (!c || typeof c !== 'object') c = p.costume = {};
  if (!c.own || typeof c.own !== 'object') c.own = {};
  if (!c.wear || typeof c.wear !== 'object') c.wear = {};
  if (!c.started) {
    for (const id of STARTER) c.own[id] = 1;
    c.started = 1;
  }
  return c;
}

export function ownsCostume(id) {
  const it = costumeItems()[id];
  // (명품의: 그 장비를 그 직업 가방에 가졌을 때 — progress.inv[직업]의 'sp:<장비 id>')
  if (it && it.mp) return mpOwned(it);
  return id === HIDE || isFree(it) || !!state().own[id];
}
/** 명품의 코디가 열린 길: 'gear'(그 장비를 가졌던 적이 있음), 'key'(무한장 열쇠로 교환), '' (아직). */
export function mpLookHow(id) {
  const it = costumeItems()[id];
  if (!it || !it.mp) return '';
  const s = state();
  if (s.mpKey && s.mpKey[id]) return 'key';
  return mpOwned(it) ? 'gear' : '';
}
/** 무한장 열쇠교환상: 명품의 코디 하나를 모습만 연다(장비와 수치는 주지 않음). 이미 열렸으면 false. */
export function mpLookUnlock(id) {
  const it = costumeItems()[id];
  if (!it || !it.mp || mpOwned(it)) return false;
  const s = state();
  s.mpKey = s.mpKey && typeof s.mpKey === 'object' ? s.mpKey : {};
  s.mpKey[id] = 1;
  version++;
  A.save();
  return true;
}
/** How many are owned (the list need not be read yet: 코디 수집 counts from the save). */
export function ownedCount() { return Object.keys(state().own).length; }

/** What a class wears: {kind: id} of owned looks its figure has (and its pet). */
export function wornCostume(clsId) {
  if (!A || !D) return null;
  const w = state().wear[clsId] || {}, items = costumeItems(), out = {};
  for (const [kind, id] of Object.entries(w)) {
    if (kind === 'dye') {
      if (ownsDye(id)) out.dye = id;
      continue;
    }
    if (id === HIDE) {
      if (HIDE_NAME[kind]) out[kind] = id;
      continue;
    }
    const it = items[id];
    if (it && it.kind === kind && ownsCostume(id) && it.classes.includes(clsId)) out[kind] = id;
  }
  return Object.keys(out).length ? out : null;
}

/** Whether a class can wear id in that slot (an owned look its figure has, or 투명). */
function wearable(clsId, kind, id) {
  if (kind === 'dye') return ownsDye(id);
  if (id === HIDE) return !!HIDE_NAME[kind];
  const it = costumeItems()[id];
  return !!it && it.kind === kind && ownsCostume(id) && it.classes.includes(clsId);
}

export function setCostume(clsId, kind, id) {
  const s = state();
  const w = s.wear[clsId] = Object.assign({}, s.wear[clsId]);
  if (id) w[kind] = id;
  else delete w[kind];
  version++;
  A.save();
}

/** Gives a look or pet (a drop, a purchase, a pull); false when it was owned already. */
export function giveCostume(id) {
  const s = state();
  if (s.own[id] || !costumeItems()[id] || isFree(costumeItems()[id]) || costumeItems()[id].mp) return false;
  s.own[id] = 2; // 2: new, not yet looked at
  version++;
  A.save();
  return true;
}

// (2026-12-06 사용자 "뽑기 내직업 확률올리고"): 뽑기는 지금 직업이 입을 수 있는 코디(그 직업 그림이 있는 것, 환수 포함)를
// 다른 직업 전용 코디보다 이 배수만큼 더 자주 뽑는다. 등급 확률은 그대로, 같은 등급 안에서만 기울인다. 다른 직업 코디도 나온다.
export const PULL_OWN_WEIGHT = 4;

/** Not owned yet, at random, of the grades given; null when none is left. With clsId, a look that
 *  class can wear weighs PULL_OWN_WEIGHT to another class's 1. */
export function randomCostume(grades = [0, 1, 2, 3], clsId = null) {
  const items = costumeItems(), own = state().own;
  const left = Object.keys(items).filter(id => !own[id] && !isFree(items[id]) && !items[id].mp && !items[id].musin && !items[id].peril && !items[id].egg && grades.includes(items[id].grade));
  if (!left.length) return null;
  if (!clsId) return left[Math.floor(Math.random() * left.length)];
  const w = left.map(id => (items[id].classes.includes(clsId) ? PULL_OWN_WEIGHT : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < left.length; i++) if ((r -= w[i]) < 0) return left[i];
  return left[left.length - 1];
}

/** A drop from a raid, a war or a boss: tiers 0 (일반·고급), 1 (희귀), 2 (영웅, now and then 전설). */
export function dropCostume(tiers, from) {
  if (!D) return null;
  const grades = [];
  for (const t of tiers) grades.push(...(t === 0 ? [0, 1] : t === 1 ? [2] : Math.random() < 0.15 ? [3, 4] : [3]));
  const id = randomCostume(grades) || randomCostume([0, 1, 2]);
  if (!id || !giveCostume(id)) return null;
  const it = costumeItems()[id];
  A.say(`${from}: ${it.kind === 'pet' ? '환수' : '코디'} [${it.name}]${particle(it.name, '을')} 얻었습니다! (마을 코디에서 착용)`, 'sys');
  return it.name;
}

/** 위험도 전용 코디: one not owned yet of the sets open at 위험도 t (the highest set's first when `top`), given;
 *  its name, or null when none is left. */
export function perilCostume(t, from, top = false) {
  if (!D) return null;
  const items = costumeItems(), own = state().own;
  let left = Object.keys(items).filter(id => items[id].peril && items[id].peril <= t && !own[id]);
  if (top && left.length) { const hi = Math.max(...left.map(id => items[id].peril)); left = left.filter(id => items[id].peril === hi); }
  if (!left.length) return null;
  const id = left[Math.floor(Math.random() * left.length)];
  if (!giveCostume(id)) return null;
  const it = items[id];
  A.say(`${from}: 위험도 전용 ${it.kind === 'pet' ? '환수' : '코디'} [${it.name}]${particle(it.name, '을')} 얻었습니다! (마을 코디에서 착용)`, 'sys');
  return it.name;
}
/** 위험도 전용 코디: how many of each set are owned, of how many ({set, from, own, all}). */
export function perilCostumes() {
  const items = costumeItems(), own = state().own;
  return PERIL_SETS.map(ps => {
    const ids = Object.keys(items).filter(id => items[id].peril === ps.from && (items[id].set === ps.set || ps.pets.includes(id)));
    return { set: ps.set, from: ps.from, all: ids.length, own: ids.filter(id => own[id]).length };
  });
}

// An AI fighter's 코디 (war.js aiLook): 연's own pieces worn in the field, more and finer the higher
// its step (0-3): a hair and a face most of the time, an outfit, a hat, a cape or a weapon look
// now and then, of grades that rise with the step. Lists by class and kind made once.
const aiLists = new Map();
// The pieces an AI may wear by kind (all but the 위험도 and 이스터 에그 ones), sorted out of the whole list once: each class's lists
// were each a pass over every piece there is (160 ms of a 통합 대항전's setup at a phone's speed).
let aiKindsOf = null, aiKinds = null;
function aiOfKind(items, kind) {
  if (aiKindsOf !== items) {
    aiKindsOf = items;
    aiKinds = new Map();
    for (const id of Object.keys(items)) { const it = items[id]; if (it.peril || it.egg) continue; if (!aiKinds.has(it.kind)) aiKinds.set(it.kind, []); aiKinds.get(it.kind).push(id); }
  }
  return aiKinds.get(kind) || [];
}
const AI_WEAR = { // chance by step, and the grades drawn from at each step
  armor: [[0.12, 0.3, 0.5, 0.7], [[0, 1], [1, 2], [1, 2, 3], [2, 3, 4]]],
  helmet: [[0.06, 0.15, 0.25, 0.35], [[0, 1], [1], [1, 2], [2, 3, 4]]],
  cape: [[0, 0.12, 0.25, 0.4], [[0, 1], [1], [1, 2], [2, 3, 4]]],
  weapon: [[0, 0.08, 0.18, 0.3], [[0, 1], [1], [1, 2], [2, 3, 4]]],
};
export function aiCostume(clsId, step) {
  if (!D) return null;
  const items = costumeItems();
  const list = (kind, grades) => {
    const key = clsId + kind + grades.join();
    if (!aiLists.has(key)) aiLists.set(key, aiOfKind(items, kind).filter(id => grades.includes(items[id].grade) && items[id].classes.includes(clsId)));
    return aiLists.get(key);
  };
  const any = ids => (ids.length ? ids[Math.floor(Math.random() * ids.length)] : null);
  const out = {};
  if (Math.random() < 0.8) out.hair = any(list('hair', [0]));
  if (Math.random() < 0.55) out.head = any(list('head', [0]));
  for (const [kind, [chance, grades]] of Object.entries(AI_WEAR)) {
    const i = Math.max(0, Math.min(3, step));
    if (Math.random() < chance[i]) out[kind] = any(list(kind, grades[i]));
  }
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return Object.keys(out).length ? out : null;
}

/** The 코디 수집 bonuses of what is owned. */
export function costumeBonus() {
  const n = A ? ownedCount() : 0, b = { hp: 0, armor: 0, dmg: 0, n };
  for (const [at, add] of COLLECT) if (n >= at) for (const [k, v] of Object.entries(add)) b[k] += v;
  b.next = COLLECT.find(([at]) => n < at);
  return b;
}

/** The variants a costume puts on a hero (applied over the gear's in game.js yGearVariants). */
export function costumeVariants(H, cos, out) {
  // (2026-12-15 사용자 "코디 투구가 머리 삐져나오는 현상": 코디 없이 낀 장비 투구도 모자 밑 머리카락 규칙을 따른다, hatHair)
  if (!cos) return headParts(H, {}, out, hatHair(H, out.helmet));
  for (const [kind, id] of Object.entries(cos)) {
    // 투명 모자 / 망토: the worn helmet or cape not drawn (its stats stay).
    if (id === HIDE) {
      if (HIDE_NAME[kind]) for (const k of SLOT_LAYERS[kind]) delete out[k];
      continue;
    }
    const v = 'c' + id;
    if (kind === 'pet' || FREE.has(kind) || !H.layers[kind] || !H.layers[kind][v]) continue;
    const was = out[kind];
    out[kind] = v;
    // A weapon look brings its own second part (behind the body, the off hand), or none.
    if (kind === 'weapon') {
      if (H.layers.wback && H.layers.wback[v]) out.wback = v;
      else delete out.wback;
      // (2026-12-13 무기 모션 검수: 쌍칼 장비(입체기동·이노스케, 왼손 칼은 방패 칸 — game.js yGearVariants) 위에 다른 무기 코디를 입으면
      // 왼손에 장비의 칼이 남았고, 쌍칼 코디는 왼손 칼 없이 한 자루만 보였다 — 무기 코디의 왼손 칼도 그 코디의 것으로)
      if (H.layers.shield && H.layers.shield[v] && !(cos.shield && cos.shield !== HIDE)) out.shield = v;
      else if (was && out.shield === was) delete out.shield;
    }
    // An outfit's parts off the body (wings, a cape, a tail: its prefab's Sprite_b), or none.
    if (kind === 'armor') {
      if (H.layers.aback && H.layers.aback[v]) out.aback = v;
      else delete out.aback;
    }
    // A shield look's far part (a sheath's strap, the half behind the body), or none.
    if (kind === 'shield') {
      if (H.layers.sback && H.layers.sback[v]) out.sback = v;
      else delete out.sback;
    }
  }
  return dyeParts(H, cos, headParts(H, cos, out, hatHair(H, out.helmet)));
}

/** 모자 밑 머리카락 (2026-12-15, 사용자 "코디 투구가 머리 삐져나오는 현상"): what the helmet drawn (layer v) does to the hair, as
 *  연 does it (tools/hat_hair.py, hathair.js): 'whole' the hat holds the hair (WHOLE_HAT: the face alone), 'keep' the hair as it is
 *  (NOT_CHANGE_HAIR_EQUIP: a band, a mask, ears), 'flat' the hair pressed flat under it (연's B sheet, layers "c<id>_h" and "own_h").
 *  The game drew the full hair under every hat but the whole ones: spikes, tails and crowns stuck out of caps and helmets, the
 *  class's own hair under the gear's helmets too. A picture not 연's (the style room's, a collab's) goes by its sheet, measured:
 *  over little of the head a keep, else flat. null: no helmet drawn (none, or 투명 모자). */
function hatHair(H, v) {
  const m = v && H.layers.helmet && H.layers.helmet[v];
  if (!m) return null;
  if (HAT_FILE[m.file]) return HAT_FILE[m.file];
  const id = v[0] === 'c' ? v.slice(1) : v, it = costumeItems()[id];
  if ((it && it.whole) || HAT_WHOLE.has(id)) return 'whole';
  return HAT_KEEP.has(id) ? 'keep' : 'flat';
}

/** 염색: the hair worn (and what hangs behind it) as a dyed variant "<v>~<dye>": the same layer with
 *  the dye in its meta, so the looks' keys differ and the sheet is recoloured where it is drawn
 *  (dyeImage). Without a hair layer of its own (the class's own hair is in its head) nothing. */
function dyeParts(H, cos, out) {
  // (A dye not owned is only tried on: what is worn is held to the owned by wornCostume.)
  // (the class's own hair is dyed only with a face picked, as before: under a hat it is a layer of its own, own_h)
  if (!cos.dye || !DYE_BY[cos.dye] || !(cos.hair || cos.head)) return out;
  for (const kind of ['hair', 'back']) {
    const v = out[kind], L = H.layers[kind];
    if (!v || !L || !L[v]) continue;
    const dv = v + '~' + cos.dye;
    if (!L[dv]) L[dv] = Object.assign({}, L[v], { dye: cos.dye });
    out[kind] = dv;
  }
  return out;
}

/** 헤어·얼굴: the head in parts (a face, a hair over it, what hangs behind), as the hat worn has it (hatHair): a whole
 *  hat leaves the face alone, a flat one the hair pressed flat (연's B sheet "_h"; the class's own hair too, own_h). Without
 *  hair or face picked and no hat that changes the hair, the class's own head stays whole. */
function headParts(H, cos, out, hat) {
  const L = H.layers, hair = cos.hair, face = cos.head;
  // (flat only where the build has 연's B sheets: an older one keeps the hair as it was)
  const flat = hat === 'flat' && !!(L.hair && L.hair.own_h);
  if (!hair && !face && hat !== 'whole' && !flat) return out;
  const fv = face && L.head && L.head['c' + face] ? 'c' + face : 'nohair';
  if (!L.head || !L.head[fv]) return out;
  if (hat === 'whole') {
    out.head = fv;
    return out;
  }
  const it = hair && costumeItems()[hair], v = 'c' + hair;
  if (it && it.whole) out.head = fv; // 대머리: the face alone
  else if (hair && L.hair && L.hair[v]) {
    out.head = fv;
    // 사신수 무신의 헤어 under a hat (its cut at the top of the skull, the crown and ornament not through the hat; what hangs
    // behind stays), 연's hairs pressed flat with what hangs of them (B: often none, a tail under the hat).
    // (cut above the hat where it is drawn, drawUnderHat)
    const under = (Lk, k) => (Lk[k + '^hat'] = Lk[k + '^hat'] || Object.assign({}, Lk[k], { hatClip: 1 }), k + '^hat');
    if (hat && hat !== 'keep' && L.hair[v + '_h']) {
      // 사신수 무신: its cut, and its mane (wider than the cut skull) cut above the hat; 연's: the B sheet as it is
      out.hair = it && it.musin ? under(L.hair, v + '_h') : v + '_h';
      const b = it && it.musin ? v : v + '_h';
      if (L.back && L.back[b]) out.back = under(L.back, b);
    } else if (flat && !(it && it.musin)) {
      // a hair with no B sheet (연's 변발 and 날개 머리, the collab hairs): all of it under the hat cut above it
      out.hair = under(L.hair, v);
      if (L.back && L.back[v]) out.back = under(L.back, v);
    } else {
      out.hair = v;
      if (L.back && L.back[v]) out.back = v;
    }
  } else if (flat) {
    out.head = fv;
    out.hair = 'own_h';
  } else if (fv !== 'nohair' && L.hair && L.hair.own) {
    out.head = fv;
    out.hair = 'own';
  }
  return out;
}

// ---------------------------------------------------------------- drawing the layers

/** The frame box of a set of layers: the class's cell, grown to hold any costume's own cell. */
export function frameBox(H, metas) {
  const [cw, ch] = H.cell, [fx, fy] = H.foot;
  let x0 = -fx, y0 = -fy, x1 = cw - fx, y1 = ch - fy;
  for (const m of metas) {
    if (!m || !m.cell) continue;
    x0 = Math.min(x0, -m.foot[0]);
    y0 = Math.min(y0, -m.foot[1]);
    x1 = Math.max(x1, m.cell[0] - m.foot[0]);
    y1 = Math.max(y1, m.cell[1] - m.foot[1]);
  }
  return { cw: x1 - x0, ch: y1 - y0, fx: -x0, fy: -y0 };
}

/** The layers of frame f of anim a, back to front (a face decoration just over the head; a
 *  weapon look's second part behind the body on a class whose own weapons have none). */
export function layerOrder(a, f, kinds) {
  const z = ((a.z && a.z[f]) || ['body', 'armor', 'head', 'helmet', 'shield', 'weapon']).slice();
  const own = new Set(z); // 연이 그 칸에 제 순서를 둔 레이어
  if (kinds.face && !z.includes('face')) {
    const i = z.indexOf('head');
    if (i >= 0) z.splice(i + 1, 0, 'face');
  }
  // A hair of its own goes over the face, under a face decoration and the hat.
  if (kinds.hair && !z.includes('hair')) {
    const i = z.indexOf('head');
    if (i >= 0) z.splice(i + 1, 0, 'hair');
  }
  // 사신수 무신의 헤어 (MUSIN_HAIR): what of it hangs is behind the body in every frame, as the
  // original draws it (its part over the body is in its hair layer); 연's own long hairs come over
  // the body striking aside.
  if (kinds.back && kinds.back.meta && /^sinsu\//.test(kinds.back.meta.file || '')) {
    const i = z.indexOf('back');
    if (i >= 0) z.splice(i, 1);
    if (z.indexOf('body') >= 0) z.splice(z.indexOf('body'), 0, 'back');
  }
  if (kinds.wback && !z.includes('wback')) z.splice(Math.max(0, z.indexOf('body')), 0, 'wback');
  if (kinds.sback && !z.includes('sback')) z.splice(Math.max(0, z.indexOf('body')), 0, 'sback');
  if (kinds.aback && !z.includes('aback')) z.splice(Math.max(0, z.indexOf('body')), 0, 'aback');
  // A weapon or shield look's two layers each know, per frame, the side of the body 연 draws them
  // on (its sorting): where the class's own piece is on the other side, the layer moves across
  // (청룡 심판의낫's shaft behind the body, its blade in front; a sheath or a quiver carried on the
  // back behind the body from the front, over it from behind).
  for (const kind of ['weapon', 'wback', 'shield', 'sback', 'aback']) {
    const side = sideOf(kinds[kind], a, f);
    if (!side || z.indexOf('body') < 0) continue;
    // A frame the class's own piece is not drawn in (its shield facing up, its hands in a cast)
    // still shows the look where 연 draws it.
    if (!z.includes(kind)) z.splice(z.indexOf('body'), 0, kind);
    // 't': 모든 레이어 위 (등에 멘 풍마수리검을 뒤에서 본 칸: 머리·머리카락에 날 하나가 가려졌다, 2026-12-10 사용자)
    if (side === 't') { z.splice(z.indexOf(kind), 1); z.push(kind); continue; }
    const i = z.indexOf(kind), b = z.indexOf('body');
    if ((side === 'f') === (i > b)) continue;
    z.splice(i, 1);
    if (side === 'f') z.splice(Math.max(z.indexOf('body'), z.indexOf('armor')) + 1, 0, kind);
    else z.splice(z.indexOf('body'), 0, kind);
  }
  // (사용자 2026-12-06: 환영두로의 영기·흑룡의 망토 같은 등 코디를 입으면 동명성왕신검의 등 칼집이 뒤에서 가려졌다)
  // 등에 멘 것(무기 룩의 칼집 wback, 방패 룩의 칼집·화살통 sback)은 망토 위에 멘다. 앞·옆에서는 망토가 몸 뒤 맨 아래라
  // 이미 그 위이고, 뒤에서(망토가 몸 위에 오는 칸) 몸 위로 그리는 칸('f')이면 망토 바로 위로 — 연이 차사의 등 명도를
  // 뒤에서 망토 위에 그리듯. 머리·모자는 그대로 그 위. 연이 그 칸에 순서를 정해 둔 직업 제 레이어는 건드리지 않는다.
  if (kinds.cape && z.indexOf('body') >= 0 && z.indexOf('cape') > z.indexOf('body')) {
    // (2026-12-06 사용자 "옷날개도": 옷의 날개(aback)도 같다 — 연의 정렬값으로 뒤에서 본 칸의 날개는 망토 위다:
    // 용화파천의 Sprite_b 21, 용린파천갑 6 대 Cape 4~6, 머리 8. 앞·옆에서는 날개(-16, -9)가 몸 뒤라 그대로.)
    for (const kind of ['wback', 'sback', 'aback']) {
      const i = z.indexOf(kind);
      if (own.has(kind) || i < 0 || i > z.indexOf('cape') || sideOf(kinds[kind], a, f) !== 'f') continue;
      z.splice(i, 1);
      z.splice(z.indexOf('cape') + 1, 0, kind);
    }
  }
  return z;
}

/** 'f' (in front of the body), 'b' (behind) or null: a weapon look's layer in frame f of anim a. */
function sideOf(sh, a, f) {
  const [row, fr] = layerCell(sh && sh.meta, a, f);
  const s = sh && sh.meta && sh.meta.side, r = s && s[row];
  const c = r && r[fr];
  return c === 'f' || c === 'b' || c === 't' ? c : null;
}

/** The row and frame of a layer's sheet for frame f of anim a: its own, or — a layer borrowed from another class's rig
 *  (청련지옥·악마 심판의낫: game.js boot) — the rig's anim of the same name (meta.remap: this class's row → [row, frames]).
 *  (QA 2026-11-28: 격투가의 공격 줄(9~11)은 전사의 시전 줄, 궁사의 넷째 공격 칸은 빈 칸이라 낫이 사라졌다.) */
function layerCell(m, a, f) {
  const r = m && m.remap && m.remap[a.row];
  return r ? [r[0], f % r[1]] : [a.row, f];
}

/** Draws frame f of anim a from sheets {kind: {im, meta}} onto g, the feet at box.fx, box.fy. */
export function drawLayers(g, H, sheets, a, f, box) {
  const [cw, ch] = H.cell, [fx, fy] = H.foot;
  for (const kind of layerOrder(a, f, sheets)) {
    const sh = sheets[kind];
    if (!sh) continue;
    const m = sh.meta, cols = m.cols || 1e9, w = m.cell ? m.cell[0] : cw, h = m.cell ? m.cell[1] : ch;
    const mx = m.foot ? m.foot[0] : fx, my = m.foot ? m.foot[1] : fy;
    const [row, fr] = layerCell(m, a, f);
    // (화질 2차 2026-12-15: m.hd — a sheet with m.hd sheet pixels a game pixel, tools/myeongpum_assets.py --hd; drawn into a frame
    //  of fewer pixels than its own it is smoothed, as a picture shrunk — box.R, the frame's canvas pixels a game pixel.
    //  The 1x meta itself carries the manifest's hd entry, an object {file, cols, cell, foot, n}: only game.js heroLookParts' hdMeta
    //  has the number — the object read as a number drew the 1x sheet at NaN, nothing: 화질 보통, others, cards lost the piece)
    const q = typeof m.hd === 'number' ? m.hd : 1, R = box.R || 1, sm = (q > R || R % q !== 0) && g.imageSmoothingEnabled === false;
    if (sm) g.imageSmoothingEnabled = true;
    if (m.hatClip && sheets.helmet && kind !== 'helmet') drawUnderHat(g, sh, sheets.helmet, H, a, f, box);
    else g.drawImage(sh.im, (fr % cols) * w * q, (row + Math.floor(fr / cols)) * h * q, w * q, h * q, box.fx - mx, box.fy - my, w, h);
    if (sm) g.imageSmoothingEnabled = false;
  }
}

/** Where a layer's frame is: its sheet rectangle (sx, sy, w, h in game pixels, q sheet pixels a game pixel) and its top left in
 *  the frame (dx, dy). */
function cellAt(H, m, a, f, box) {
  const cols = m.cols || 1e9, w = m.cell ? m.cell[0] : H.cell[0], h = m.cell ? m.cell[1] : H.cell[1];
  const mx = m.foot ? m.foot[0] : H.foot[0], my = m.foot ? m.foot[1] : H.foot[1], q = typeof m.hd === 'number' ? m.hd : 1;
  const [row, fr] = layerCell(m, a, f);
  return { sx: (fr % cols) * w * q, sy: (row + Math.floor(fr / cols)) * h * q, w, h, q, dx: box.fx - mx, dy: box.fy - my };
}
let hatCv = null, hatMask = null;
/** 모자 밑 머리 (meta.hatClip, headParts): a hair layer drawn under a hat that presses the hair, less all of it above the hat
 *  (its columns and a few pixels either side, up from its lowest pixel there): what hangs behind the body, and 사신수 무신의
 *  헤어's mane, rose round helmets. */
function drawUnderHat(g, sh, hel, H, a, f, box) {
  const p = cellAt(H, sh.meta, a, f, box), ph = cellAt(H, hel.meta, a, f, box), q = p.q, W = p.w * q, Hh = p.h * q;
  if (!hatCv) { hatCv = document.createElement('canvas'); hatMask = document.createElement('canvas'); }
  hatCv.width = hatMask.width = W;
  hatCv.height = hatMask.height = Hh;
  const cg = hatCv.getContext('2d'), kg = hatMask.getContext('2d');
  cg.imageSmoothingEnabled = kg.imageSmoothingEnabled = false;
  cg.drawImage(sh.im, p.sx, p.sy, W, Hh, 0, 0, W, Hh);
  kg.drawImage(hel.im, ph.sx, ph.sy, ph.w * ph.q, ph.h * ph.q, (ph.dx - p.dx) * q, (ph.dy - p.dy) * q, ph.w * q, ph.h * q);
  for (const s of [1, 2, 4]) { kg.drawImage(hatMask, s * q, 0); kg.drawImage(hatMask, -s * q, 0); }
  for (let s = 1; s < Hh; s *= 2) kg.drawImage(hatMask, 0, -s);
  cg.globalCompositeOperation = 'destination-out';
  cg.drawImage(hatMask, 0, 0);
  g.drawImage(hatCv, 0, 0, W, Hh, p.dx, p.dy, p.w, p.h);
}

// ---------------------------------------------------------------- the pet at the hero's heel

/** The pet a class has out (its item), or null. */
export function petOf(clsId) {
  // (asked every frame by updateCosPet: worked out again when the looks change — version — or the record is a new one, and
  //  at least every second, for a 명품의 look opened by gear just come into the bag)
  const st = A && A.progress().costume, now = performance.now();
  let m = petMemo.get(clsId);
  if (m && m.v === version && m.st === st && m.D === D && now - m.at < 1000) return m.it;
  const w = wornCostume(clsId);
  const it0 = w && w.pet && costumeItems()[w.pet], it = it0 && it0.pet ? it0 : null;
  if (!m) petMemo.set(clsId, (m = {}));
  m.v = version; m.st = A && A.progress().costume; m.D = D; m.at = now; m.it = it;
  return it;
}
const petMemo = new Map();

/** Moves the pet of `holder` (holder.cpet) after `hero` ({x, y, fdx, fdy, face}): it walks to a
 *  spot a little behind and beside the hero, and waits there. One pet, the hero's only. */
export function updateCosPet(holder, hero, clsId, dt, speed = 160) {
  const it = petOf(clsId);
  if (!it) { holder.cpet = null; return; }
  let p = holder.cpet;
  if (!p || p.id !== it.id) p = holder.cpet = { cpet: true, id: it.id, it, x: hero.x - 26, y: hero.y + 6, fdx: -1, fdy: 0, moving: false, t: 0 };
  p.t += dt;
  const fx = hero.fdx || 0, fy = hero.fdy === undefined ? 1 : hero.fdy;
  const n = hypot(fx, fy) || 1;
  const tx = hero.x - fx / n * 26 + (fy ? 14 : 0), ty = hero.y - fy / n * 18 + (fx ? 8 : 0);
  const dx = tx - p.x, dy = ty - p.y, d = hypot(dx, dy);
  if (d > 260) { p.x = tx; p.y = ty; p.moving = false; return; }
  // Walks past 10px off its spot, stops under 3 (no flicker at one distance), and turns only on a
  // clear heading: a side row while it goes mostly sideways, front or back only when clearly up or
  // down — it flipped between front and side each step as the hero's tile steps pulled it.
  p.moving = p.moving ? d > 3 : d > 10;
  if (p.moving) {
    const v = Math.min(d, Math.max(speed * 0.6, Math.min(speed * 1.6, d * 5)) * dt);
    p.x += dx / d * v;
    p.y += dy / d * v;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ay > ax * 2) { p.fdy = Math.sign(dy); p.fdx = 0; }
    else if (ax > ay * 1.2 && ax > 4) { p.fdx = Math.sign(dx); p.fdy = 0; }
    if (!p.fdy && !p.fdx) p.fdy = 1;
  }
  p.y0 = p.y;
}

/** Draws a pet as 연 does: its walk or idle row of the way it faces (the side one faces left). */
export function drawCosPet(g, p, alpha = 1) {
  const pe = p.it.pet, im = sheet(pe.file);
  if (!im) return;
  const side = p.fdx && !(Math.abs(p.fdy) > 0), dir = side ? 'side' : p.fdy < 0 ? 'up' : 'down';
  const a = pe.anims[`${p.moving ? 'walk' : 'idle'}_${dir}`] || pe.anims.idle_down;
  if (!a) return;
  const f = Math.floor(p.t * 1000 / Math.max(60, a.ms)) % a.n, [cw, ch] = pe.cell, [fx, fy] = pe.foot, cols = pe.cols || 1e9;
  g.save();
  g.globalAlpha = 0.25 * alpha;
  g.fillStyle = '#000';
  g.beginPath();
  g.ellipse(Math.round(p.x), Math.round(p.y - 1), Math.max(6, Math.min(16, cw * 0.3)), 3, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = alpha;
  g.translate(Math.round(p.x), Math.round(p.y));
  if (side && p.fdx > 0) g.scale(-1, 1);
  g.drawImage(im, (f % cols) * cw, (a.row + Math.floor(f / cols)) * ch, cw, ch, -fx, -fy, cw, ch);
  g.restore();
}

// ---------------------------------------------------------------- shop and 뽑기

function shop() {
  const s = state(), items = costumeItems(), slot = Math.floor(Date.now() / SHOP_MS);
  if (!s.shop || s.shop.slot !== slot || !s.shop.ids.every(id => items[id])) {
    // Mostly 희귀 and 영웅 (the grades not for sale at all times), some of the others.
    const pool = Object.keys(items).filter(id => items[id].grade < 4 && !s.own[id] && !isFree(items[id]) && !items[id].mp && !items[id].musin && !items[id].peril && !items[id].egg);
    const ids = [];
    for (let i = 0; i < SHOP_N * 6 && ids.length < SHOP_N && pool.length; i++) {
      const id = pool[Math.floor(Math.random() * pool.length)], g = items[id].grade;
      if (!ids.includes(id) && Math.random() < (g >= 2 ? 1 : 0.35)) ids.push(id);
    }
    s.shop = { slot, ids };
    A.save();
  }
  return s.shop;
}

/** One pull: a grade by PULL.rate, then a look or pet of it not owned yet (a lower grade when all of
 *  it is owned); null when everything is owned. */
function pullOne(min = 0, clsId = null) {
  let r = Math.random() * 100, g = 0;
  for (; g < 4 && r >= PULL.rate[g]; g++) r -= PULL.rate[g];
  g = Math.max(g, min);
  // (2026-12-06 사용자 "10번인데 10개가 안 나올 때도"): 뽑힌 등급을 다 모았으면 아래 등급, 그것도 다 모았으면 위 등급에서
  // (일반, 고급은 전으로 사서 먼저 다 모이기 쉬워 그 칸이 뽑히면 빈손이었다). 보장 몫(min)은 그 아래로 내려가지 않음.
  const order = [];
  for (let k = g; k >= min; k--) order.push(k);
  for (let k = g + 1; k <= 4; k++) order.push(k);
  for (const k of order) {
    const id = randomCostume([k], clsId);
    if (id) { giveCostume(id); return id; }
  }
  return min > 0 ? pullOne(0, clsId) : null;
}

function pull(n) {
  const p = A.progress(), cost = n === 10 ? PULL.ten : PULL.gold;
  if ((p.gold || 0) < cost) return null;
  p.gold -= cost;
  const got = [], cls = A.cls() && A.cls().id;
  for (let i = 0; i < n; i++) {
    // Ten at once: the last is 희귀 or better if none of the nine was.
    const id = pullOne(n === 10 && i === 9 && !got.some(x => costumeItems()[x].grade >= 2) ? 2 : 0, cls);
    if (id) got.push(id);
  }
  // Everything owned already: the 전 of the pulls not made back.
  if (got.length < n) p.gold += Math.round(cost * (n - got.length) / n);
  A.save();
  return got;
}

// ---------------------------------------------------------------- the 코디 window

let tab = 'armor', pick = null, trial = {}, previewTimer = 0, pose = 'walk';
const F = { q: '', grade: -1, own: 'all', sets: false };
let lastPulls = [];
const $ = s => document.querySelector(s);

/** Opens the 코디 window (on the tab `at`, e.g. 'hair' from the equip window). */
export function openCoordi(at) {
  const cls = A.cls();
  if (!cls || !A.M().yhero2 || !A.M().yhero2[cls.id] || !A.M().ycostume || !A.M().ycostume.index) {
    A.say('이 직업은 아직 코디를 착용할 수 없습니다.', 'warn');
    return;
  }
  state();
  if (at && KINDS.some(([k]) => k === at)) { tab = at; vscroll.top = 0; }
  $('#coordi').hidden = false;
  const go = () => {
    trial = ownedTrial(cls);
    pick = null;
    buildCoordi();
    clearInterval(previewTimer);
    previewTimer = setInterval(drawPreview, 90);
  };
  if (D) go();
  else {
    $('#coordi-list').innerHTML = '<div class="coordi-note">코디 목록을 펼치는 중</div>';
    loadCostumes().then(() => { if (!$('#coordi').hidden) go(); });
  }
}

function closeCoordi() {
  $('#coordi').hidden = true;
  clearInterval(previewTimer);
  // The trial sheets are let go with the window (the looks tried on are 4 to 10 MB a sheet).
  const now = performance.now();
  for (const [k, e] of [...sheetCache]) if (now - e.used > 1500 || !k.startsWith('p/')) sheetDrop(k);
  dyed.clear();
  // Looked at: what was new is not new any more.
  const own = state().own;
  for (const id of seen) if (own[id] === 2) own[id] = 1;
  seen.clear();
  A.save();
}
const seen = new Set();

/** What the class wears now, as the trial look starts from. */
function ownedTrial(cls) {
  const t = Object.assign({}, state().wear[cls.id] || {});
  for (const [k, id] of Object.entries(t)) if (k === 'dye' ? !ownsDye(id) : !ownsCostume(id)) delete t[k];
  return t;
}

function canWear(cls, it) { return it.classes.includes(cls.id); }
function tabCount(cls, kind) {
  const items = costumeItems(), own = state().own;
  let n = 0, fresh = 0;
  for (const id in items) {
    const it = items[id];
    if (it.kind !== kind || !(own[id] || isFree(it) || mpOwned(it)) || !canWear(cls, it)) continue;
    n++;
    if (own[id] === 2) fresh++;
  }
  return { n, fresh };
}

function buildCoordi() {
  const cls = A.cls(), items = costumeItems(), p = A.progress();
  $('#coordi-title').textContent = `${cls.name}의 코디`;
  const total = Object.values(items).filter(it => !isFree(it) && !it.mp).length;
  $('#coordi-gold').innerHTML = (A.walletHTML ? A.walletHTML(p.gold, p.coins) : `${A.won(p.gold || 0)}, 레이드주화 ${p.coins || 0}`) + `<span class="wcollect">수집 ${ownedCount()}/${total}</span>`;
  const tb = $('#coordi-tabs');
  tb.innerHTML = '';
  const kinds = KINDS.filter(([k]) => k === 'pet' || Object.values(items).some(it => it.kind === k && canWear(cls, it)));
  if (!kinds.some(([k]) => k === tab) && !['shop', 'pull', 'collect'].includes(tab)) tab = 'armor';
  for (const [k, label] of [...kinds, ['shop', '상점'], ['pull', '뽑기'], ['collect', '수집']]) {
    const bt = document.createElement('button');
    bt.className = 'btn' + (k === tab ? ' on' : '');
    const c = KINDS.some(([x]) => x === k) ? tabCount(cls, k) : { n: 0, fresh: 0 };
    bt.innerHTML = label + (c.fresh ? ` <i style="background:#c02010">+${c.fresh}</i>` : c.n ? ` <i>${c.n}</i>` : '');
    bt.onclick = () => { tab = k; pick = null; vscroll.top = 0; buildCoordi(); };
    tb.append(bt);
  }
  const filt = $('#coordi-filter');
  filt.hidden = !KINDS.some(([k]) => k === tab);
  const detail = $('#coordi-detail');
  if (tab === 'collect') return buildCollect(detail);
  if (tab === 'shop') return buildShop(detail, cls);
  if (tab === 'pull') return buildPull(detail);
  renderList(cls);
  buildDetail(detail, cls);
}

// The list: only the rows in sight are made (a slot holds hundreds); icons load as they show.
const vscroll = { rows: [], top: 0 };
const ROW_H = 62, HEAD_H = 18;

function listIds(cls) {
  const items = costumeItems(), own = state().own, q = F.q.trim().toLowerCase();
  const ids = Object.keys(items).filter(id => {
    const it = items[id];
    if (it.kind !== tab || !canWear(cls, it)) return false;
    if (F.grade >= 0 && it.grade !== F.grade) return false;
    if (F.own === 'own' && !own[id] && !isFree(it) && !mpOwned(it)) return false;
    if (F.own === 'not' && (own[id] || isFree(it) || mpOwned(it))) return false;
    if (F.own === 'new' && own[id] !== 2) return false;
    return !q || it.name.toLowerCase().includes(q) || (it.set && it.set.toLowerCase().includes(q));
  });
  // (헤어·얼굴 in 연's own order, its ids: the plain ones first.)
  // (사신수 무신의 헤어 first.)
  if (FREE.has(tab)) ids.sort((x, y) => (items[y].musin ? 1 : 0) - (items[x].musin ? 1 : 0) || (items[x].musin ? MUSIN_ORDER[x] - MUSIN_ORDER[y] : +x - +y));
  else ids.sort((x, y) => ((own[y] ? 1 : 0) - (own[x] ? 1 : 0)) || items[y].grade - items[x].grade || items[x].name.localeCompare(items[y].name, 'ko'));
  return ids;
}

function renderList(cls) {
  const list = $('#coordi-list'), items = costumeItems();
  const ids = listIds(cls);
  $('#coordi-count').textContent = `${ids.length}개`;
  const cols = Math.max(1, Math.floor((list.clientWidth || 300) / 92));
  // Rows: the 벗기 cell first; with 세트, items of a set (two or more of this slot, as 연 names
  // its sets) under the set's name, the rest after (the 벗기 cell then on a row of its own).
  const cells = [];
  // The 투명 cell right after 코디 없음 (투명 방패 only for a class that carries a shield).
  const H2 = (A.M().yhero2 || {})[cls.id];
  const lead = HIDE_NAME[tab] && (tab !== 'shield' || (H2 && H2.layers.shield)) ? [{ none: true }, { hide: true }] : [{ none: true }];
  const rows = [{ cells: lead }];
  if (F.sets) {
    const by = new Map();
    for (const id of ids) {
      const s = items[id].set;
      if (s) by.set(s, (by.get(s) || []).concat(id));
    }
    const solo = ids.filter(id => !items[id].set || by.get(items[id].set).length < 2);
    const groups = [...by.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => a[0].localeCompare(b[0], 'ko'));
    for (const [name, v] of groups) {
      rows.push({ head: `${name} (${v.length})` });
      for (let i = 0; i < v.length; i += cols) rows.push({ cells: v.slice(i, i + cols).map(id => ({ id })) });
    }
    if (solo.length) rows.push({ head: '단품' });
    cells.push(...solo.map(id => ({ id })));
  } else {
    // The 벗기 cell leads the first row.
    rows.length = 0;
    cells.push(...lead);
    cells.push(...ids.map(id => ({ id })));
  }
  for (let i = 0; i < cells.length; i += cols) rows.push({ cells: cells.slice(i, i + cols) });
  let y = 0;
  for (const r of rows) {
    r.y = y;
    y += r.head ? HEAD_H : ROW_H + 4;
  }
  vscroll.rows = rows;
  vscroll.cols = cols;
  vscroll.h = y;
  vscroll.cls = cls;
  list.innerHTML = '';
  const spacer = document.createElement('div');
  spacer.style.height = y + 'px';
  list.append(spacer);
  vscroll.made = new Map();
  list.onscroll = () => { vscroll.top = list.scrollTop; paintRows(); };
  list.scrollTop = vscroll.top;
  paintRows();
}

function paintRows() {
  const list = $('#coordi-list'), items = costumeItems(), own = state().own, cls = vscroll.cls;
  const top = list.scrollTop, bottom = top + (list.clientHeight || 300);
  const want = new Set();
  for (let i = 0; i < vscroll.rows.length; i++) {
    const r = vscroll.rows[i];
    if (r.y + ROW_H < top - ROW_H * 2 || r.y > bottom + ROW_H * 2) continue;
    want.add(i);
    if (vscroll.made.has(i)) continue;
    let el;
    if (r.head) {
      el = document.createElement('div');
      el.className = 'vhead';
      el.textContent = r.head;
    } else {
      el = document.createElement('div');
      el.className = 'vrow';
      el.style.gridTemplateColumns = `repeat(${vscroll.cols}, minmax(0, 1fr))`;
      for (const c of r.cells) {
        const d = document.createElement('div');
        if (c.none) {
          d.className = 'forge-item' + (!trial[tab] ? ' on' : '');
          d.innerHTML = '<div class="noimg"></div><b>' + ({ pet: '환수 해제', hair: '직업 기본 머리', head: '직업 기본 얼굴' }[tab] || '장비 그대로')
            + '</b><small>' + (FREE.has(tab) ? '처음 모습' : '코디 없음') + '</small>';
          d.onclick = () => { delete trial[tab]; pick = null; repaint(cls); };
        } else if (c.hide) {
          d.className = 'forge-item ready' + (trial[tab] === HIDE ? ' on' : '');
          d.innerHTML = `<div class="noimg hide">숨김</div><b>${HIDE_NAME[tab]}</b><small>${HIDE_WHAT[tab]} 숨기기 (무료)</small>`;
          d.onclick = () => { trial[tab] = HIDE; pick = null; repaint(cls); };
        } else {
          const it = items[c.id], free = isFree(it), o = free || own[c.id] || mpOwned(it), g = GRADES[it.grade];
          d.className = 'forge-item' + (trial[tab] === c.id ? ' on' : '') + (o ? ' ready' : ' done');
          d.innerHTML = (it.icon ? `<img loading="lazy" decoding="async" src="assets/${it.icon}" alt="">` : '<div class="noimg"></div>')
            + `<b>${it.name}</b>` + (free ? '<small>무료</small>' : `<small style="color:${g.color}">${g.name}${o ? ' (보유)' : ''}</small>`) + (o === 2 ? '<em>NEW</em>' : '');
          if (o === 2) seen.add(c.id);
          d.onclick = () => { trial[tab] = c.id; pick = c.id; repaint(cls); };
        }
        el.append(d);
      }
    }
    el.style.top = r.y + 'px';
    list.append(el);
    vscroll.made.set(i, el);
  }
  for (const [i, el] of vscroll.made) if (!want.has(i)) { el.remove(); vscroll.made.delete(i); }
}

/** After a pick: the list's marks and the detail, the list staying where it is. */
function repaint(cls) {
  for (const el of vscroll.made.values()) el.remove();
  vscroll.made.clear();
  paintRows();
  buildDetail($('#coordi-detail'), cls);
}

function howToGet(it, inShop) {
  const g = GRADES[it.grade];
  if (it.musin) return `${it.musin.gate} 승리 시 획득(남녀, 모든 직업 공용)`;
  if (it.egg) return `상점에도 뽑기에도 나오지 않는 옷, 모든 직업이 함께 입는다. ${it.egg.hint}`;
  if (it.gearLook) return '같은 이름의 장비를 어느 직업이든 한 번 가지면 그 모습을 코디로 늘 입을 수 있음 (장비를 팔거나 재료로 써도 남음)';
  if (it.mp && it.mp.keyGear) return '무한장 로비의 열쇠교환상에서 무한장 열쇠로 모습만 바꾸거나, 같은 이름의 망토 장비(열쇠교환상 성장 갈래, 모든 직업 공용)를 한 번 가지면 모든 직업이 코디로 입을 수 있음. 코디 상점과 뽑기에는 없음';
  if (it.mp && it.mp.lookOnly) return '장비 없이 모습만 있는 명품의 코디. 무한장 로비의 열쇠교환상에서 무한장 열쇠로 바꾸면 모든 직업이 입을 수 있음. 코디 상점과 뽑기에는 없음';
  if (it.mp) return `같은 이름의 명품의 장비(${CLS_NAME[it.mp.cls] || ''} 장비, 대장장이 조합이나 드물게 보스)를 어느 직업이든 한 번 가지면 모든 직업이 코디로 늘 입을 수 있음. 무한장 로비의 열쇠교환상에서 무한장 열쇠로 모습만 바꿀 수도 있음(장비 능력치는 없음). 코디 상점과 뽑기에는 없음`;
  if (it.peril) return `위험도 ${ROMAN_C[it.peril]} 이상으로 사냥터를 정복할 때만 획득(그 위험도의 첫 정복은 확정). 상점과 뽑기에는 없음`;
  if (it.grade <= 1) return `${A.won(g.gold)}에 구매`;
  if (it.grade <= 3) return inShop ? `상점 진열 중: 레이드주화 ${g.coins}개` : '상점 진열(6시간마다 바뀜), 뽑기, 레이드, 대항전, 보스에서 얻습니다';
  return '뽑기, 레이드와 대항전 승리, 보스의 보물에서만 획득';
}

function buyButton(id, after) {
  const items = costumeItems(), it = items[id], g = GRADES[it.grade], p = A.progress();
  const inShop = shop().ids.includes(id);
  if (ownsCostume(id) || !(g.gold || (g.coins && inShop))) return null;
  const buy = document.createElement('button');
  buy.className = 'btn';
  buy.disabled = g.gold ? (p.gold || 0) < g.gold : (p.coins || 0) < g.coins;
  buy.textContent = g.gold ? `구매 ${A.won(g.gold)}` : `구매 주화 ${g.coins}`;
  buy.onclick = () => {
    if (g.gold) p.gold -= g.gold;
    else p.coins -= g.coins;
    giveCostume(id);
    state().own[id] = 1;
    A.say(`${it.kind === 'pet' ? '환수' : '코디'} [${it.name}]${particle(it.name, '을')} 샀습니다.`, 'sys');
    after();
  };
  return buy;
}

function buildDetail(detail, cls) {
  const items = costumeItems(), id = pick || trial[tab], it = id && items[id];
  detail.innerHTML = '<canvas id="coordi-preview" width="400" height="136"></canvas>';
  const poses = document.createElement('div');
  poses.className = 'coordi-poses';
  for (const [k, label] of [['walk', '걷기'], ['idle', '서기'], ['attack', '공격'], ['cast', '마법']]) {
    const b = document.createElement('button');
    b.className = 'btn' + (pose === k ? ' on' : '');
    b.textContent = label;
    b.onclick = () => { pose = k; buildDetail(detail, cls); };
    poses.append(b);
  }
  detail.append(poses);
  const info = document.createElement('div');
  info.className = 'coordi-info';
  if (id === HIDE && HIDE_NAME[tab]) {
    info.innerHTML = `<b>${HIDE_NAME[tab]}</b> <span>무료</span><br><small>착용 중인 ${HIDE_WHAT[tab]}를 숨깁니다. 능력치는 장비 그대로`
      + `${tab === 'helmet' ? ', 머리(고른 헤어)가 보입니다' : ''}.</small>`;
  } else if (it) {
    const g = GRADES[it.grade], own = ownsCostume(id);
    const note = it.kind === 'weapon' || it.kind === 'shield' ? '<br>모습만 바뀝니다. 장비 창에는 실제 무기, 별, 용무기 단계가 그대로 보입니다'
      : it.kind === 'pet' ? '<br>사냥터, 마을, 레이드, 대항전에서 뒤를 따라다닙니다'
        : isFree(it) ? '<br>언제든 무료로 바꿀 수 있습니다 (머리 전체를 덮는 모자를 쓰면 머리카락이 가려집니다)' : '<br>능력치는 장비 그대로입니다';
    info.innerHTML = isFree(it) ? `<b>${it.name}</b> <span>${it.kind === 'hair' ? '헤어' : '얼굴'}</span><br><small>연의 ${it.kind === 'hair' ? '미용실' : '성형외과'}${note}</small>`
      : `<b>${it.name}</b> <span style="color:${g.color}">${g.name}</span>${it.set ? ` <small>(${it.set})</small>` : ''}<br>`
      + `<small>${own ? '보유' : howToGet(it, shop().ids.includes(id))}${it.whole ? '<br>머리 전체를 덮는 장식' : ''}${note}</small>`;
    const b = buyButton(id, () => buildCoordi());
    if (b) info.append(document.createElement('br'), b);
  } else info.innerHTML = '<small>선택한 코디를 미리 입어 봅니다. 보유한 코디만 저장됩니다.</small>';
  detail.append(info);
  const row = document.createElement('div');
  row.className = 'coordi-actions';
  const save = document.createElement('button');
  save.className = 'btn fd-go';
  save.textContent = '이대로 적용';
  save.onclick = () => {
    for (const [kind] of KINDS) {
      const v = trial[kind];
      setCostume(cls.id, kind, v && ownsCostume(v) ? v : null);
    }
    setCostume(cls.id, 'dye', trial.dye && ownsDye(trial.dye) ? trial.dye : null);
    A.changed();
    A.say('코디를 바꿨습니다.', 'sys');
    buildCoordi();
  };
  const strip = document.createElement('button');
  strip.className = 'btn';
  strip.textContent = '모두 해제';
  strip.onclick = () => { trial = {}; pick = null; buildCoordi(); };
  // 되돌리기: the preview back to what the hero wears now (a trial not yet saved is dropped).
  const undo = document.createElement('button');
  undo.className = 'btn';
  undo.textContent = '되돌리기';
  undo.title = '미리 보기를 취소하고 현재 모습으로 되돌립니다';
  undo.onclick = () => {
    trial = ownedTrial(cls);
    pick = null;
    buildCoordi();
  };
  // 원래 모습: every costume off at once and saved — the class's own look, as before any 코디
  // (what was worn stays owned, and a 아바타 프리셋 can bring it back).
  const orig = document.createElement('button');
  orig.className = 'btn';
  orig.textContent = '원래 모습으로';
  orig.title = '코디를 모두 해제하고 직업 기본 모습으로 저장합니다. 보유한 코디는 그대로 남습니다.';
  orig.onclick = () => {
    for (const [kind] of KINDS) setCostume(cls.id, kind, null);
    setCostume(cls.id, 'dye', null);
    trial = {};
    pick = null;
    A.changed();
    A.say('코디를 모두 벗고 원래 모습으로 돌아왔습니다.', 'sys');
    buildCoordi();
  };
  row.append(undo, strip, orig, save);
  detail.append(...(tab === 'hair' ? [dyeRow(cls, detail)] : []), presetRow(cls), row);
  drawPreview();
}

/** 염색 (헤어 tab): a swatch for each dye (owned ones marked), 염색 해제 (the hair's own colour);
 *  a dye not owned yet is tried on and bought here. */
function dyeRow(cls, detail) {
  const row = document.createElement('div');
  row.className = 'coordi-dye';
  const lab = document.createElement('small');
  lab.textContent = '염색';
  lab.title = '염색약을 구매하면 언제든 그 색으로 염색할 수 있습니다(모든 직업 공용). 원래 색으로도 되돌릴 수 있습니다.';
  row.append(lab);
  const off = document.createElement('button');
  off.className = 'btn' + (!trial.dye ? ' on' : '');
  off.textContent = '원래 색';
  off.title = '염색 해제: 머리카락 본래의 색';
  off.onclick = () => { delete trial.dye; buildDetail(detail, cls); };
  row.append(off);
  for (const d of DYES) {
    const b = document.createElement('button');
    const o = ownsDye(d.id);
    b.className = 'dyesw' + (trial.dye === d.id ? ' on' : '') + (o ? ' own' : '');
    b.style.background = d.hex;
    b.title = `${d.name} 염색약${o ? ', 보유' : ', ' + dyeCost(d)}`;
    b.onclick = () => { trial.dye = d.id; buildDetail(detail, cls); };
    row.append(b);
  }
  const d = DYE_BY[trial.dye], note = document.createElement('small');
  note.className = 'dyenote';
  if (d && !ownsDye(d.id)) {
    const p = A.progress();
    note.textContent = `${d.name} 염색약 ${dyeCost(d)} `;
    const buy = document.createElement('button');
    buy.className = 'btn';
    buy.textContent = '구매';
    buy.disabled = d.gold ? (p.gold || 0) < d.gold : (p.coins || 0) < d.coins;
    buy.onclick = () => {
      if (d.gold) p.gold -= d.gold;
      else p.coins -= d.coins;
      giveDye(d.id);
      A.say(`염색약 [${d.name}]${particle(d.name, '을')} 구매했습니다. 이제 언제든 그 색으로 염색할 수 있습니다.`, 'sys');
      buildCoordi();
    };
    note.append(buy);
  } else if (d) note.textContent = '';
  if (d && (!trial.hair || (costumeItems()[trial.hair] || {}).whole)) note.textContent += ' (헤어를 고르면 적용됩니다)';
  if (note.textContent) row.append(note);
  return row;
}

// ---------------------------------------------------------------- 아바타 프리셋

/** A class's preset slots: [{name?, wear: {kind: id}} | null] (old saves have none). */
function presets(clsId) {
  const s = state();
  if (!s.presets || typeof s.presets !== 'object') s.presets = {};
  const p = Array.isArray(s.presets[clsId]) ? s.presets[clsId] : [];
  while (p.length < PRESETS) p.push(null);
  return (s.presets[clsId] = p.slice(0, PRESETS));
}

/** The preset's look as this class can wear it now (what it no longer owns or fits left off). */
function presetWear(clsId, pr) {
  const out = {};
  for (const [kind, id] of Object.entries((pr && pr.wear) || {})) if ((kind === 'dye' || KINDS.some(([k]) => k === kind)) && wearable(clsId, kind, id)) out[kind] = id;
  return out;
}

/** Saves the look tried on (what is owned of it) in slot i. */
export function savePreset(clsId, i, look, name) {
  const p = presets(clsId), wear = presetWear(clsId, { wear: look });
  p[i] = { name: name || (p[i] && p[i].name) || `차림 ${i + 1}`, wear };
  state().presets[clsId] = p;
  A.save();
  return p[i];
}

/** Wears slot i at once; false when it is empty. */
export function applyPreset(clsId, i) {
  const pr = presets(clsId)[i];
  if (!pr) return false;
  const wear = presetWear(clsId, pr);
  for (const [kind] of KINDS) setCostume(clsId, kind, wear[kind] || null);
  setCostume(clsId, 'dye', wear.dye || null);
  if (A.changed) A.changed();
  return wear;
}

let presetSave = false;

const sameLook = (a, b) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => a[k] === b[k]);
};

/** 프리셋 [1]..[5] [저장]: a tap wears a slot (the one worn now is marked); 저장 (a name if wanted)
 *  then a slot keeps the look tried on. */
function presetRow(cls) {
  const row = document.createElement('div');
  row.className = 'coordi-presets';
  const lab = document.createElement('small');
  lab.textContent = presetSave ? '저장할 칸' : '차림';
  row.append(lab);
  let name = null;
  if (presetSave) {
    name = document.createElement('input');
    name.type = 'text';
    name.maxLength = 12;
    name.placeholder = '이름(선택)';
    row.append(name);
  }
  const worn = presetWear(cls.id, { wear: state().wear[cls.id] || {} });
  presets(cls.id).forEach((pr, i) => {
    const b = document.createElement('button');
    const now = pr && !presetSave && sameLook(presetWear(cls.id, pr), worn);
    b.className = 'btn' + (pr ? ' full' : '') + (presetSave ? ' pick' : '') + (now ? ' on' : '');
    b.textContent = pr && !presetSave ? (pr.name.length > 5 ? String(i + 1) : pr.name.replace(/^(프리셋|차림) /, '')) : String(i + 1);
    b.title = pr ? `${pr.name}, ${Object.keys(pr.wear).length}칸` : '빈 칸';
    b.onclick = () => {
      if (presetSave) {
        presetSave = false;
        const p = savePreset(cls.id, i, trial, name && name.value.trim().slice(0, 12));
        A.say(`지금 모습을 ${p.name}에 저장했습니다.`, 'sys');
      } else if (!pr) {
        A.say(`차림 ${i + 1}은 비어 있습니다. 저장을 누르고 칸을 고르면 현재 모습이 저장됩니다.`, 'warn');
        return;
      } else {
        trial = applyPreset(cls.id, i);
        pick = null;
        A.say(`${josa(pr.name, '을')} 입었습니다.`, 'sys');
      }
      buildCoordi();
    };
    row.append(b);
  });
  const sv = document.createElement('button');
  sv.className = 'btn' + (presetSave ? ' on' : '');
  sv.textContent = presetSave ? '취소' : '저장';
  sv.onclick = () => { presetSave = !presetSave; buildDetail($('#coordi-detail'), cls); };
  row.append(sv);
  return row;
}

function itemCell(id, extra) {
  const it = costumeItems()[id], g = GRADES[it.grade], d = document.createElement('div');
  d.className = 'forge-item' + (ownsCostume(id) ? ' ready' : '');
  d.innerHTML = (it.icon ? `<img loading="lazy" src="assets/${it.icon}" alt="">` : '<div class="noimg"></div>')
    + `<b>${it.name}</b><small style="color:${g.color}">${g.name}, ${KINDS.find(([k]) => k === it.kind)[1]}${extra || ''}</small>`;
  return d;
}

function staticList(cells) {
  const list = $('#coordi-list');
  list.onscroll = null;
  list.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'vrow';
  box.style.position = 'static';
  box.style.gridTemplateColumns = `repeat(${Math.max(1, Math.floor((list.clientWidth || 300) / 92))}, minmax(0, 1fr))`;
  box.append(...cells);
  list.append(box);
}

function buildShop(detail, cls) {
  const s = shop(), items = costumeItems(), p = A.progress();
  let sel = pick && s.ids.includes(pick) ? pick : null;
  staticList(s.ids.map(id => {
    const it = items[id], g = GRADES[it.grade];
    const d = itemCell(id, `, ${g.gold ? A.won(g.gold) : '주화 ' + g.coins}`);
    if (sel === id) d.classList.add('on');
    d.onclick = () => {
      pick = id;
      if (it.kind !== 'pet' && !canWear(cls, it)) { buildShop(detail, cls); return; }
      trial[it.kind] = id;
      buildShop(detail, cls);
    };
    return d;
  }));
  const left = SHOP_MS - (Date.now() % SHOP_MS);
  detail.innerHTML = '<canvas id="coordi-preview" width="400" height="136"></canvas>';
  const info = document.createElement('div');
  info.className = 'coordi-info';
  info.innerHTML = `<b>코디 상점</b><br><small>희귀와 영웅 등급의 코디와 환수는 진열됐을 때만 레이드주화로 구매할 수 있습니다. ${Math.ceil(left / 60000)}분 뒤 진열이 바뀝니다. 일반과 고급은 각 칸에서 언제든 전으로 구매합니다.</small>`;
  if (sel) {
    const it = items[sel];
    info.innerHTML += `<br><b>${it.name}</b> <span style="color:${GRADES[it.grade].color}">${GRADES[it.grade].name}</span>`
      + (it.kind !== 'pet' && !canWear(cls, it) ? '<br><small>다른 직업 전용이라 착용할 수 없습니다.</small>' : '');
    const b = buyButton(sel, () => buildCoordi());
    if (b) info.append(document.createElement('br'), b);
  }
  const re = document.createElement('button');
  re.className = 'btn';
  re.textContent = `진열 갱신 ${A.won(REROLL)}`;
  re.disabled = (p.gold || 0) < REROLL;
  re.onclick = () => { p.gold -= REROLL; state().shop = null; pick = null; buildCoordi(); };
  info.append(document.createElement('br'), re);
  detail.append(info);
  drawPreview();
}

function buildPull(detail) {
  const items = costumeItems(), p = A.progress();
  staticList(lastPulls.map(id => itemCell(id)));
  if (!lastPulls.length) $('#coordi-list').innerHTML = '<div class="coordi-note" style="position:static">뽑은 코디가 여기에 표시됩니다.</div>';
  detail.innerHTML = '';
  const info = document.createElement('div');
  info.className = 'coordi-info';
  const rate = PULL.rate.map((r, g) => `${GRADES[g].name} ${r}%`).join(', ');
  info.innerHTML = `<b>코디 뽑기</b><br><small>없는 코디나 환수 하나를 뽑습니다(중복 없음). ${rate}. 10회는 마지막 한 번이 희귀 이상을 보장합니다. 같은 등급 안에서는 지금 직업이 입을 수 있는 코디가 ${PULL_OWN_WEIGHT}배 더 잘 나옵니다. 능력치는 없고, 수집 수만큼 코디 수집 효과가 오릅니다.</small>`;
  const row = document.createElement('div');
  row.className = 'coordi-actions';
  row.style.marginTop = '6px';
  for (const n of [1, 10]) {
    const b = document.createElement('button');
    b.className = 'btn fd-go';
    const cost = n === 10 ? PULL.ten : PULL.gold;
    b.textContent = `${n}회 ${A.won(cost)}`;
    b.disabled = (p.gold || 0) < cost;
    b.onclick = () => {
      const got = pull(n);
      if (!got) return;
      lastPulls = got;
      if (!got.length) A.say('더 뽑을 코디가 없습니다.', 'sys');
      else {
        const best = got.reduce((a, b) => (items[b].grade > items[a].grade ? b : a));
        A.say(`코디 뽑기: ${got.length}개 (최고 등급 [${items[best].name}] ${GRADES[items[best].grade].name})`
          + (got.length < n ? `, 남은 코디가 ${got.length}개뿐이라 ${A.won(Math.round((n === 10 ? PULL.ten : PULL.gold) * (n - got.length) / n))}을 돌려받았습니다` : ''), 'sys');
      }
      buildCoordi();
    };
    row.append(b);
  }
  info.append(row);
  detail.append(info);
}

function buildCollect(detail) {
  const b = costumeBonus();
  staticList(COLLECT.map(([at, add]) => {
    const el = document.createElement('div');
    el.className = 'forge-item' + (b.n >= at ? ' ready' : ' done');
    const txt = Object.entries(add).map(([k, v]) => (k === 'hp' ? `체력 +${v}` : k === 'armor' ? `방어 +${v}` : `피해 +${Math.round(v * 100)}%`)).join(', ');
    el.innerHTML = `<b>${at}개 수집</b><small>${txt}</small>`;
    return el;
  }));
  detail.innerHTML = `<div class="coordi-info"><b>코디 수집 ${b.n}개</b> <small>(코디와 환수 모두)</small><br><small>모든 직업 공용: 체력 +${b.hp}, 방어 +${b.armor}, 피해 +${Math.round(b.dmg * 100)}%`
    + `${b.next ? `, 다음 ${b.next[0]}개` : ', 모두 해금'}</small><br><small>일반과 고급 코디는 언제든 전으로, 희귀와 영웅은 상점 진열 때 레이드주화로 구매합니다. 뽑기(전), 레이드와 대항전 승리, 사냥터 보스의 보물에서도 획득합니다. 전설은 뽑기와 보상에서만 나옵니다.</small></div>`;
}

// The dress room's sheets (a trial look's layers, a pet's), each decoded into a bitmap of its own
// and closed when it is let go: the trial look's own and a few more are kept (a look is five to nine
// sheets of 4 to 10 MB decoded; kept as <img>, sixty at a time, a long browse held hundreds of MB,
// and each drawn left a second decoded copy in the browser's cache).
const sheetCache = new Map(), SHEET_KEEP = 14;
function sheetDrop(k) {
  const e = sheetCache.get(k);
  if (!e) return;
  sheetCache.delete(k);
  if (e.bm && e.bm.close) e.bm.close();
  dropDyed(k);
}
function sheet(path) {
  let e = sheetCache.get(path);
  if (!e) {
    e = { bm: null, used: 0 };
    const url = 'assets/' + (path.startsWith('p/') ? 'ycostume/' : 'yhero2/') + path;
    const got = bm => { if (sheetCache.get(path) === e) e.bm = bm; else if (bm && bm.close) bm.close(); };
    if (window.createImageBitmap && window.fetch) fetch(url).then(r => (r.ok ? r.blob() : null)).then(bl => (bl ? createImageBitmap(bl) : null)).then(got).catch(() => {});
    else { const im = new Image(); im.onload = () => got(im); im.src = url; }
  } else sheetCache.delete(path); // (the least lately drawn goes first)
  sheetCache.set(path, e);
  e.used = performance.now();
  while (sheetCache.size > SHEET_KEEP) sheetDrop(sheetCache.keys().next().value);
  return e.bm && e.bm.width ? e.bm : null;
}

/** The hero in the trial look, in the four directions, walking (or the pose picked); its pet beside. */
function drawPreview() {
  const cv = document.getElementById('coordi-preview');
  if (!cv || $('#coordi').hidden) return;
  const cls = A.cls(), H = A.M().yhero2[cls.id];
  const gear = Object.assign({}, A.savedGear(cls));
  Object.defineProperty(gear, 'cos', { value: trial, enumerable: false });
  const want = A.yGearVariants(cls, gear);
  // (화질 4차 2026-12-15, 사용자 "코디 미리보기 화면도 같이 고쳐줘": the canvas was 400×136 blown up by the page about 2 times,
  //  pixelated at an uneven ratio, the figure itself at ×1.25 nearest: pixels one and two wide. Now the scene is drawn in the old
  //  400×136 units on a canvas of its own where a picture pixel is a whole number m of its pixels (nearest, every pixel as wide
  //  as the next), and that is drawn smoothly down onto the page's canvas, which has the screen's own pixels. Same sizes.)
  const r = cv.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
  const BW = 400, BH = 136, k = Math.min(1.25, (BH - 8) / 100);
  const pw = Math.max(BW, Math.round((r.width || BW) * dpr)), ph = Math.round(pw * BH / BW);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; cv.style.imageRendering = 'auto'; }
  const S = pw / BW, m = Math.max(1, Math.ceil(k * S - 0.02)), Sx = m / k;
  const O = drawPreview.o || (drawPreview.o = document.createElement('canvas'));
  const ow = Math.round(BW * Sx), oh = Math.round(BH * Sx);
  if (O.width !== ow || O.height !== oh) { O.width = ow; O.height = oh; }
  const g = O.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, ow, oh);
  g.setTransform(Sx, 0, 0, Sx, 0, 0);
  const sheets = {};
  for (const [kind, v] of Object.entries(want)) {
    const meta = H.layers[kind] && H.layers[kind][v];
    const im = meta && sheet(meta.file);
    if (im) sheets[kind] = { im: dyeImage(im, meta), meta };
  }
  const box = frameBox(H, Object.values(sheets).map(s => s.meta));
  const t = performance.now();
  const name = { walk: 'walk', idle: 'idle', attack: 'atk', cast: 'cast' }[pose];
  const dirs = [['down', false, 0, 1], ['side', true, 1, 0], ['up', false, 0, -1], ['side', false, -1, 0]];
  const pet = trial.pet && costumeItems()[trial.pet];
  const step = BW / 4;
  dirs.forEach(([dir, mirror, fdx, fdy], i) => {
    const a = H.anims[`${name}_${dir}`] || H.anims[`idle_${dir}`];
    const f = Math.floor(t / (pose === 'walk' ? a.ms : pose === 'idle' ? 500 : 160)) % a.n;
    const cx = Math.round((step * i + step / 2 + (pet ? 10 : 0)) * Sx) / Sx;
    if (pet && pet.pet) drawCosPet(g, { it: pet, x: cx - 30 * k, y: BH - 10, fdx, fdy, moving: pose === 'walk', t: t / 1000 });
    g.save();
    g.translate(cx, Math.round((BH - 6) * Sx) / Sx);
    g.scale(mirror ? -k : k, k);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.ellipse(0, -1, 10, 3.5, 0, 0, Math.PI * 2);
    g.fill();
    // 「공격」, 「마법」: 무기와 옷의 공격·마법 모션 (spellfx.js), 몸 뒤 부품과 앞 부품
    const ft = name === 'atk' ? t % (a.n * 160) : t;
    drawMotionFxLoop(g, cls.id, want, name, dir, ft, 0);
    g.translate(-box.fx, -box.fy);
    drawLayers(g, H, sheets, a, f, box);
    g.translate(box.fx, box.fy);
    drawMotionFxLoop(g, cls.id, want, name, dir, ft, 1);
    g.restore();
  });
  const pg = cv.getContext('2d');
  pg.setTransform(1, 0, 0, 1, 0, 0);
  pg.clearRect(0, 0, pw, ph);
  pg.imageSmoothingEnabled = true;
  pg.imageSmoothingQuality = 'high';
  pg.drawImage(O, 0, 0, pw, ph);
}

/** The 장비 window's figure (game.js buildDoll): the hero as worn (its gear and 코디), standing and facing down, breathing
 *  slowly; drawn again a few times a second while the window is open (the sheets come in late). */
let figTimer = 0, figCv = null, figCls = null, figOff = null, figBox = null;
export function drawFigure(cv, cls) {
  figCv = cv; figCls = cls;
  figDraw();
  if (!figTimer) figTimer = setInterval(figDraw, 250);
}
function figDraw() {
  const cv = figCv;
  if (!cv || !cv.isConnected || cv.closest('[hidden]')) return stopFigure(false);
  const H = A.M().yhero2 && A.M().yhero2[figCls.id];
  const r = cv.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, w, h);
  if (!H) return;
  const gear = Object.assign({}, A.savedGear(figCls));
  Object.defineProperty(gear, 'cos', { value: wornCostume(figCls.id), enumerable: false });
  const want = A.yGearVariants(figCls, gear) || {};
  // (용무기 백, 2026-12-06: the doll's weapon in its paint as play draws it — ★5 the white 제십, a class with no GM 백 its pearl 제구)
  const bdz = A.baekDress ? A.baekDress(figCls, gear) : null;
  const sheets = {};
  for (const [kind, v] of Object.entries(want)) {
    const meta = H.layers[kind] && H.layers[kind][v];
    const im = meta && sheet(meta.file);
    const dress = bdz && (kind === 'weapon' || kind === 'wback') && !(gear.cos && gear.cos.weapon && v === 'c' + gear.cos.weapon);
    if (im) sheets[kind] = { im: dress ? A.dressedSheet(im, 'fig|' + meta.file, bdz.tint, bdz.pal) : dyeImage(im, meta), meta };
  }
  const box = frameBox(H, Object.values(sheets).map(s => s.meta));
  const a = H.anims.idle_down || Object.values(H.anims)[0];
  if (!a) return;
  const f = Math.floor(performance.now() / 500) % a.n;
  // Drawn once at its own size, then its drawn part (not the cell's empty edges) fitted to the canvas: at a whole
  // step where it is twice or more, its feet on the canvas's floor.
  const oc = figOff || (figOff = document.createElement('canvas'));
  if (oc.width !== box.cw || oc.height !== box.ch) { oc.width = box.cw; oc.height = box.ch; }
  const og = oc.getContext('2d', { willReadFrequently: true }); // (매번 읽어 그린 자리를 잰다)
  og.imageSmoothingEnabled = false;
  og.clearRect(0, 0, box.cw, box.ch);
  drawLayers(og, H, sheets, a, f, box);
  const px = og.getImageData(0, 0, box.cw, box.ch).data;
  let x0 = box.cw, y0 = box.ch, x1 = -1, y1 = -1;
  for (let y = 0; y < box.ch; y++) for (let x = 0; x < box.cw; x++) if (px[(y * box.cw + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return;
  // (the frames' boxes joined while the look is the same, so the figure does not jump between its breaths)
  const key = figCls.id + JSON.stringify(want) + Object.keys(sheets).length;
  if (figBox && figBox.key === key) { x0 = Math.min(x0, figBox.x0); y0 = Math.min(y0, figBox.y0); x1 = Math.max(x1, figBox.x1); y1 = Math.max(y1, figBox.y1); }
  figBox = { key, x0, y0, x1, y1 };
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const fit = Math.min((w - 8 * dpr) / bw, (h - 14 * dpr) / bh);
  const k = fit >= 2 ? Math.floor(fit) : Math.max(0.5, Math.floor(fit * 4) / 4);
  const dw = Math.round(bw * k), dh = Math.round(bh * k), dx = Math.round((w - dw) / 2), dy = h - 6 * dpr - dh;
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  g.ellipse(w / 2, h - 7 * dpr, Math.min(w / 2 - 4, 16 * k), 5 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.drawImage(oc, x0, y0, bw, bh, dx, dy, dw, dh);
}
/** The window closed: the timer stops and the sheets drawn for it may go (as the 코디 window lets its own go). */
export function stopFigure(drop = true) {
  clearInterval(figTimer);
  figTimer = 0;
  if (!drop || !$('#coordi') || !$('#coordi').hidden) return;
  const now = performance.now();
  for (const [k, e] of [...sheetCache]) if (now - e.used > 1500 || !k.startsWith('p/')) sheetDrop(k);
  dyed.clear();
}

export function bindCoordi() {
  $('#coordi-close').onclick = closeCoordi;
  const gs = $('#coordi-grade');
  gs.innerHTML = '<option value="-1">모든 등급</option>' + GRADES.map((g, i) => `<option value="${i}">${g.name}</option>`).join('');
  let qt = 0;
  $('#coordi-q').oninput = e => {
    clearTimeout(qt);
    qt = setTimeout(() => { F.q = e.target.value; vscroll.top = 0; buildCoordi(); }, 150);
  };
  gs.onchange = e => { F.grade = +e.target.value; vscroll.top = 0; buildCoordi(); };
  $('#coordi-own').onchange = e => { F.own = e.target.value; vscroll.top = 0; buildCoordi(); };
  $('#coordi-sets').onclick = e => { F.sets = !F.sets; e.target.classList.toggle('on', F.sets); vscroll.top = 0; buildCoordi(); };
  // Test: give and wear costumes, open the window (the verify scripts).
  window.__costume = { give: giveCostume, wear: setCostume, items: costumeItems, open: openCoordi, worn: wornCostume, bonus: costumeBonus,
    sheet: testSheet, load: loadCostumes, pull, shop, filter: F, state, savePreset, applyPreset, presets, HIDE };
}

/** Test: every frame of every anim of a class in a look, as the game composes them (a data URL;
 *  null while a sheet is still loading). Rows: anims; the side rows twice (left, then right). */
function testSheet(cos, cls = A.cls()) {
  const H = A.M().yhero2[cls.id];
  const gear = Object.assign({}, A.savedGear(cls));
  Object.defineProperty(gear, 'cos', { value: cos, enumerable: false });
  const want = A.yGearVariants(cls, gear), sheets = {};
  for (const [kind, v] of Object.entries(want)) {
    const meta = H.layers[kind] && H.layers[kind][v];
    if (!meta) continue;
    const im = sheet(meta.file);
    if (!im) return null;
    sheets[kind] = { im: dyeImage(im, meta), meta };
  }
  const box = frameBox(H, Object.values(sheets).map(s => s.meta));
  const rows = [];
  for (const [name, a] of Object.entries(H.anims)) {
    rows.push([name, a, false]);
    if (name.endsWith('_side')) rows.push([name + '_r', a, true]);
  }
  const n = Math.max(...rows.map(r => r[1].n));
  const c = document.createElement('canvas');
  c.width = box.cw * n;
  c.height = box.ch * rows.length;
  const g = c.getContext('2d');
  g.fillStyle = '#3e5a3a';
  g.fillRect(0, 0, c.width, c.height);
  rows.forEach(([, a, mirror], r) => {
    for (let f = 0; f < a.n; f++) {
      g.save();
      g.translate(f * box.cw + (mirror ? box.cw : 0), r * box.ch);
      if (mirror) g.scale(-1, 1);
      drawLayers(g, H, sheets, a, f, box);
      g.restore();
    }
  });
  return c.toDataURL();
}
