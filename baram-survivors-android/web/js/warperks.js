// 전장 각인 (대항전 개편 2026-12-16, S/warplan/design.md "보상과 장비"): 사신수 네 계열의 장비가 대항전 안에서만 켜는 효과,
// 그 세트, 판 결과의 보상(성물, 성주), 성물 바꾸기. 원작 근거: 공성장비 청룡신검, 주작선장, 백호환령부, 현무불괴갑은 공성 전장
// 안에서만 쓰였고, 무한쟁 잠재력은 그 전장에서만 켜졌다(research2.md). 평소 효과(옵션, 특수, 무신 세트)는 장비 쪽(armory.js, items.js) 그대로.
//
// 데이터와 계산만: 아무 모듈도 가져오지 않는다(war.js, game.js, armory.js 어디서 가져와도 순환이 없게).
//   warPerk(gear, key)       착용 장비와 세트에서 그 효과의 합 (0~1). war.js가 각 자리에서 읽는다.
//   warResult({ rank, … })   판 결과 한 번: 성물, 성주. war.js finish에서 한 줄.
// 보이는 수치와 실제 수치가 같도록 모든 글은 아래 표에서 만든다(perkText). 값은 모두 1% 단위.

/** 효과 열둘: 이름, 표시 부호(-: 줄어드는 쪽이 좋은 것). */
export const PERK_KEYS = {
  capSpeed: { name: '보급지 점령 속도', sign: '+' },
  capMove: { name: '점령 중 이동 속도', sign: '+' },
  isoDmg: { name: '고립 거점에 주는 피해', sign: '+' },
  leaderDmg: { name: '문파장과 장수에게 주는 피해', sign: '+' },
  duelMorale: { name: '일기토 승리 사기', sign: '+' },
  streak: { name: '연속 처치 보너스', sign: '+' },
  ployCd: { name: '책략 준비 시간', sign: '-' },
  ployBreak: { name: '적 책략 끊기 점수', sign: '+' },
  fireUp: { name: '화공 위력', sign: '+' },
  gateDmg: { name: '성문과 봉인석에 주는 피해', sign: '+' },
  throneDef: { name: '옥좌를 지킬 때 받는 피해', sign: '-' },
  respawnCut: { name: '부활 시간', sign: '-' },
};

// ---- 전장 각인 수치 (retune here) ----
// piece: 계열 장비 한 부위마다 (세 부위까지 셈). set2, set3: 같은 계열 두 부위, 세 부위째에 더하는 것.
// 세 부위를 다 갖추면: 청룡 점령 +52% 이속 +32% 고립 +50%, 백호 장수 +40% 연속 +30% 일기토 +60%,
// 주작 준비 -30% 화공 +50% 끊기 +70%, 현무 성문 +50% 부활 -35% 옥좌 -30%.
export const PERK_FAMILY = {
  cheong: { name: '청룡', role: '유격', set: '청룡의 질풍',
    piece: { capSpeed: 0.12, capMove: 0.06 }, set2: { capSpeed: 0.16, isoDmg: 0.25 }, set3: { capMove: 0.14, isoDmg: 0.25 } },
  baekho: { name: '백호', role: '결투', set: '백호의 일기',
    piece: { leaderDmg: 0.1, streak: 0.05 }, set2: { duelMorale: 0.3, leaderDmg: 0.1 }, set3: { streak: 0.15, duelMorale: 0.3 } },
  jujak: { name: '주작', role: '책략', set: '주작의 화계',
    piece: { ployCd: 0.08, fireUp: 0.08 }, set2: { ployBreak: 0.4, ployCd: 0.06 }, set3: { fireUp: 0.26, ployBreak: 0.3 } },
  hyeonmu: { name: '현무', role: '공성과 수성', set: '현무의 철벽',
    piece: { gateDmg: 0.12, respawnCut: 0.06 }, set2: { throneDef: 0.15, gateDmg: 0.14 }, set3: { throneDef: 0.15, respawnCut: 0.17 } },
};
export const PERK_FAMS = Object.keys(PERK_FAMILY);
/** 계열 장비 (장비 id → 계열). 옛 사신수 장비(신검, 선장, 환령부, 불괴갑, 무신 갑옷과 기운, 오방지신주작비상)도 그대로 이 체계로. */
export const PERK_PIECE = {
  cr_sinsu_cheong: 'cheong', cr_sinsu_jujak: 'jujak', cr_sinsu_baekho: 'baekho', cr_sinsu_hyeonmu: 'hyeonmu',
  cr_cape_x_jujak: 'jujak',
};
for (const f of PERK_FAMS) {
  PERK_PIECE[`cr_musin_armor_${f}`] = f;
  PERK_PIECE[`cr_musin_cape_${f}`] = f;
  PERK_PIECE[`cr_wp_helm_${f}`] = f;
}
// 계열 무기 (2026-12-16, 사용자 "무기는 없음?", "사신수 무기는 전 직업 공용이 맞다", "청룡은 검, 주작은 지팡이처럼 계열 고유의 특징"):
//   계열마다 한 자루를 모든 직업이 들고, 계열마다 무기 종류가 다르다 (S/warplan/look/cand_weapon_type.png에서 고름):
//   청룡 = 검 청룡신검(cr_sinsu_cheong, 이제 모든 직업: 푸른 물보라를 휘두름), 주작 = 지팡이 주작선장(cr_sinsu_jujak: 그림은 원작의
//   진'주작선장 — 붉은 새 구슬, 연의 주작선장보다 화려), 백호 = 창 백호무신의창(흰 범 넋), 현무 = 둔기 현무금봉(원작 현사금봉: 검은 뱀 금 몽둥이).
//   무기도 한 부위로 센다(위 SLOTS에 weapon, 세 부위까지): 부위 값은 다른 부위와 같은 PERK_FAMILY[f].piece.
// (2026-12-16 사용자 "백호 현무는 빼줘, 나중에 후보군 다시 찾자": 백호무신의창, 현무금봉 뺌. 그림 도구 표는 남겨 둠)
/** 새 무기 둘(armory.js가 대장장이 조합으로): 원작 스타일룸 무기(item) 한 자루를 직업마다 그 무기 동작에
 *  (tools/seorabeol_weapon_assets.py --set=wp, 레이어 s_wp_<계열>_<직업>). 연에는 모든 직업이 드는 사신수 무기가 주작선장뿐이다. */
export const PERK_WEAPONS = {};
const PERK_WEAPONS_LATER = {
  baekho: { name: '백호무신의창', item: '백호무신의창', opt: 'power' }, // 창: 흰 범 넋이 서린 창
  hyeonmu: { name: '현무금봉', item: '현사금봉', opt: 'guard' }, // 둔기: 검은 뱀(현사) 금 몽둥이, 묵직하게 내려침
};
// (대장간 등급 14 이상 ×1.6·×1.5 전: 실제 성물 13, 겁화 19, 고문서 3, 45000전 — 청룡신검, 주작선장과 같은 성물 8)
export const PERK_WEAPON_COST = { sinsu: 8, kalpa: 12, scroll: 2, gold: 30000, pow: 15.5 };
const PERK_CLASSES = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'];
/** 그림 만드는 도구(tools/seorabeol_weapon_assets.py --set=wp)가 읽는 표: 직업마다 [계열, 원작 무기, 레이어]. 청룡신검은 전사는 원래의
 *  s_cheong(tools/sinsu_worn.py) 그대로라 빼고 다른 열 직업만. */
const ART = { cheong: "청룡신검", jujak: "진'주작선장", ...Object.fromEntries(Object.entries(PERK_WEAPONS).map(([f, w]) => [f, w.item])) };
export const PERK_WEAPON_ART = {
  classes: PERK_CLASSES,
  list: c => Object.entries(ART).filter(([f]) => !(f === 'cheong' && c === 'warrior'))
    .map(([fam, item]) => ({ fam, item, name: item, icon: item, layer: `s_wp_${fam}_${c}` })),
};
/** 청룡신검·주작선장의 직업별 착용 레이어 (items.js cr_sinsu_cheong / cr_sinsu_jujak worn). */
export const CHEONG_WORN = Object.fromEntries(PERK_CLASSES.map(c => [c, c === 'warrior' ? 's_cheong' : `s_wp_cheong_${c}`]));
export const JUJAK_WORN = Object.fromEntries(PERK_CLASSES.map(c => [c, `s_wp_jujak_${c}`]));
/** 새 투구 넷 (armory.js가 대장장이 조합으로): 연 원본 투구 그림(코디 id). 다른 장비가 쓰지 않는 그림만. */
// (2026-12-16 사용자 "전장 각인 장비가 또 조잡해 보인다": 처음의 연 치장 투구(coordi)는 작고 평범해 14등급 곁에서 맨머리 같았다 — 이제 원작
//  스타일룸의 사신수 투구(item)를 연 영웅에 (tools/perk_look_assets.py, tools/perk_look.json: 레이어 s_mp_pk_<계열>_helm). 아이콘도 그 그림.
//  그 레이어가 없는 빌드는 처음의 연 투구(coordi) 그대로)
export const PERK_HELMS = {
  cheong: { name: '청룡비운투구', item: '바람청옥투구', coordi: 309263, opt: 'speed', extra: 'crit', proc: 'killheal' }, // 푸른 비늘에 금빛 뿔
  baekho: { name: '백호맹아투구', item: '백호모자', coordi: 309246, opt: 'life', extra: 'critdmg', proc: 'shock' }, // 흰 범 머리와 흰 갈기
  jujak: { name: '주작염익투구', item: '주작투구(남)', coordi: 309267, opt: 'haste', extra: 'mana', proc: 'killheal' }, // 불꽃 날개 깃 관
  hyeonmu: { name: '현무철벽투구', item: '흑선투구', coordi: 7101992, opt: 'guard', extra: 'floor', proc: 'shock' }, // 검은 쇠 뿔 투구
};
// (대장간은 등급 14 이상 조합 재료를 ×1.6, 전을 ×1.5로 올린다: items.js CRAFT_COST.top. 그래서 실제로 성물 10, 겁화 16, 고문서 2, 27000전)
export const PERK_HELM_COST = { sinsu: 6, kalpa: 10, scroll: 1, gold: 18000, pow: 14 };

const SLOTS = ['weapon', 'armor', 'shield', 'helmet', 'cape'];
/** 착용 장비에서 계열 장비 id들 (gear: G.player.gear, progress.gear[cls], war.js b.gear 모양 { weaponSp, armorSp, … }; 또는 id 배열). */
function perkIds(gear) {
  if (!gear) return [];
  if (Array.isArray(gear)) return gear.filter(id => PERK_PIECE[id]);
  if (typeof gear === 'string') return PERK_PIECE[gear] ? [gear] : [];
  const out = [];
  for (const k of SLOTS) { const id = gear[k + 'Sp']; if (id && PERK_PIECE[id]) out.push(id); }
  return out;
}
/** 계열마다 입은 부위 수: { cheong: 2, … }. */
export function perkCounts(gear) {
  const n = {};
  for (const id of perkIds(gear)) n[PERK_PIECE[id]] = (n[PERK_PIECE[id]] || 0) + 1;
  return n;
}
const add = (to, m, k = 1) => { for (const [key, v] of Object.entries(m)) to[key] = (to[key] || 0) + v * k; };
/** 착용 장비의 효과 전부 { key: 비율 }, 1% 단위로 맞춤, 0~1. */
export function warPerks(gear) {
  const out = {};
  for (const [f, n] of Object.entries(perkCounts(gear))) {
    const F = PERK_FAMILY[f];
    add(out, F.piece, Math.min(3, n));
    if (n >= 2) add(out, F.set2);
    if (n >= 3) add(out, F.set3);
  }
  for (const k of Object.keys(out)) out[k] = Math.max(0, Math.min(1, Math.round(out[k] * 100) / 100));
  return out;
}
/** 대항전 전용 효과 하나: 착용 장비와 세트에서 그 키의 합 (0~1). 0이면 효과 없음. */
export function warPerk(gear, key) {
  return warPerks(gear)[key] || 0;
}

// ------------------------------------------------ 글 (장비 설명, 툴팁, 대장간)
/** "보급지 점령 속도 +12%" */
export function perkLine(key, v) {
  const K = PERK_KEYS[key];
  return `${K.name} ${K.sign}${Math.round(v * 100)}%`;
}
export function perkText(m) {
  return Object.entries(m).map(([k, v]) => perkLine(k, v)).join(', ');
}
/** 장비 하나의 대항전 전용 줄, 계열 장비가 아니면 ''. */
export function perkPieceText(id) {
  const f = PERK_PIECE[id];
  return f ? perkText(PERK_FAMILY[f].piece) : '';
}
/** 장비 하나의 세트 줄 [2부위, 3부위]. */
export function perkSetText(id) {
  const f = PERK_PIECE[id], F = f && PERK_FAMILY[f];
  return F ? [`${F.set} 2부위: ${perkText(F.set2)}`, `3부위: ${perkText(F.set3)}`] : [];
}
/** 그 장비의 계열 { id, name, role, set } 또는 null. */
export function perkFamilyOf(id) {
  const f = PERK_PIECE[id];
  return f ? { id: f, ...PERK_FAMILY[f] } : null;
}
/** 착용 장비의 각인 요약 줄들 (장비창): 세트마다 하나, 그다음 효과 합. */
export function perkWornLines(gear) {
  const lines = [];
  for (const [f, n] of Object.entries(perkCounts(gear))) {
    const F = PERK_FAMILY[f];
    lines.push(`${F.set} ${Math.min(3, n)}부위${n >= 3 ? ' 완성' : ''}`);
  }
  const all = warPerks(gear);
  if (Object.keys(all).length) lines.push(`대항전 전용 합: ${perkText(all)}`);
  return lines;
}

// ------------------------------------------------ 판 결과 (war.js finish 한 줄)
// 성주: 장안성(통합 대항전) 1위 문파. 다음 대항전 결과까지 칭호 「장안성주」, 사냥 은전 +CASTLE.gold, 장안성 보물고(주간 한 번).
// 성물: 장안성 판에서만 (다른 전장은 finish가 이미 그 전장의 성물을 준다). 순위 기본 + 등급 덤 + 기여 덤. 1위 S면 10~12개:
// 투구 하나(성물 10), 무신 갑옷(6)이나 기운(4)이면 한 판. 4위 C도 3개.
// ---- 보상 수치 (retune here) ----
export const PERK_PAY = { rank: [0, 6, 4, 3, 2], tier: { S: 4, A: 3, B: 2, C: 1 }, contribK: 4, contribCap: 0.5 };
export const CASTLE = { title: '장안성주', gold: 0.1, chest: { sinsu: 4, kalpa: 10, seals: 10, gold: 30000 } };
export const PERK_SWAP = { give: 3, get: 2 }; // 성물 바꾸기: 많이 가진 성물 셋에 다른 성물 둘
/** 성물이 이 계열 레이드를 이긴 뒤에만 (items.js SINSU_GATE와 같은 표: 여기는 가져오지 않음). */
const GATE = { cheong: ['raid_varuna'], jujak: ['raid_agni', 'raid_fire'], baekho: ['raid_airavata'], hyeonmu: ['raid_varuna', 'raid_sea'] };
export const PERK_MAT = f => `sinsu_${f}`;
export function perkOpen(pr, f) {
  return (GATE[f] || []).some(r => ((pr && pr.raids) || {})[r]);
}
const CASTLE_MODES = new Set(['grand', 'jangan', 'castle']);
/** 장안성 판의 성물을 받을 계열: 고른 것, 아니면 열린 것 가운데 가장 적게 가진 것. */
export function perkFocus(pr) {
  const open = PERK_FAMS.filter(f => perkOpen(pr, f));
  if (pr && pr.perkFocus && open.includes(pr.perkFocus)) return pr.perkFocus;
  const m = (pr && pr.mats) || {};
  return open.sort((a, b) => (m[PERK_MAT(a)] || 0) - (m[PERK_MAT(b)] || 0))[0] || null;
}
const tierOfContrib = c => (c >= 0.25 ? 'S' : c >= 0.15 ? 'A' : c >= 0.08 ? 'B' : 'C');
/** 주의 열쇠 (월요일에 바뀜). */
export function perkWeek(now = Date.now()) {
  return Math.floor((now / 86400000 + 3) / 7);
}
/** 지금 성주인가. */
export function isLord(pr) {
  return !!(pr && pr.castle && pr.castle.lord);
}
/** 사냥 은전 배율: 성주면 1 + CASTLE.gold. */
export function castleGoldK(pr) {
  return isLord(pr) ? 1 + CASTLE.gold : 1;
}
/** 보물고 상자를 이번 주에 열 수 있나. */
export function chestReady(pr, now = Date.now()) {
  return isLord(pr) && pr.castle.chestWeek !== perkWeek(now);
}
/** 보물고 상자 열기: 받은 것의 글, 못 열면 null. */
export function openChest(pr, now = Date.now()) {
  if (!chestReady(pr, now)) return null;
  const C = CASTLE.chest, f = perkFocus(pr), m = pr.mats = pr.mats || {};
  pr.castle.chestWeek = perkWeek(now);
  const got = [];
  if (f) { m[PERK_MAT(f)] = (m[PERK_MAT(f)] || 0) + C.sinsu; got.push([PERK_MAT(f), C.sinsu]); }
  m.kalpa = (m.kalpa || 0) + C.kalpa; got.push(['kalpa', C.kalpa]);
  pr.seals = (pr.seals || 0) + C.seals;
  pr.gold = (pr.gold || 0) + C.gold;
  return { mats: got, seals: C.seals, gold: C.gold };
}
/** 성물 바꾸기: 목표 계열 to의 성물 PERK_SWAP.get개를, to 아닌 것 가운데 가장 많이 가진 성물 PERK_SWAP.give개로. 소스 계열 또는 null. */
export function swapFrom(pr, to) {
  const m = (pr && pr.mats) || {};
  const src = PERK_FAMS.filter(f => f !== to && (m[PERK_MAT(f)] || 0) >= PERK_SWAP.give).sort((a, b) => (m[PERK_MAT(b)] || 0) - (m[PERK_MAT(a)] || 0))[0];
  return src || null;
}
export function swapDo(pr, to) {
  const src = swapFrom(pr, to);
  if (!src || !perkOpen(pr, to)) return null;
  const m = pr.mats = pr.mats || {};
  m[PERK_MAT(src)] -= PERK_SWAP.give;
  m[PERK_MAT(to)] = (m[PERK_MAT(to)] || 0) + PERK_SWAP.get;
  return src;
}

/**
 * 판 하나의 결과. war.js finish에서 한 번:
 *   rank 우리 문파 순위 (1~4, 두 문파 전장은 이기면 1), score 내 점수, contrib 문파 안 내 몫 (0~1; 1 넘으면 백분율로 봄),
 *   mode 전장 id (W.def.id), tier 내 등급 (S, A, B, C; 없으면 contrib로), pr 저장(progress), say 알림 함수(없어도 됨).
 * 장안성 판(grand)에서만 주고 바꾼다. 돌려줌: { sinsu, matId, castle: 'gain' | 'keep' | 'lost' | null, lines }.
 */
export function warResult({ rank = 0, score = 0, contrib = 0, mode = '', tier = null, pr = null, say = null } = {}) {
  const out = { sinsu: 0, matId: null, castle: null, lines: [] };
  if (!pr || !CASTLE_MODES.has(mode)) return out;
  let c = Number(contrib) || 0;
  if (c > 1) c /= 100;
  c = Math.max(0, Math.min(1, c));
  const t = PERK_PAY.tier[tier] ? tier : tierOfContrib(c);
  const r = Math.max(1, Math.min(PERK_PAY.rank.length - 1, rank | 0 || PERK_PAY.rank.length - 1));
  const n = PERK_PAY.rank[r] + PERK_PAY.tier[t] + Math.round(Math.min(c, PERK_PAY.contribCap) * PERK_PAY.contribK);
  const f = perkFocus(pr), m = pr.mats = pr.mats || {};
  const matId = f ? PERK_MAT(f) : 'kalpa'; // (어느 사신수 레이드도 이기기 전에는 겁화의 파편, 다른 전장과 같이)
  m[matId] = (m[matId] || 0) + n;
  out.sinsu = n;
  out.matId = matId;
  const SN = { sinsu_cheong: '청룡의 비늘', sinsu_baekho: '백호광안', sinsu_jujak: '주작혈안', sinsu_hyeonmu: '현무의 등딱지', kalpa: '겁화의 파편' };
  out.lines.push(`전장 각인 보상: ${SN[matId]} ${n}개 (${r}위 ${PERK_PAY.rank[r]}, 등급 ${t} ${PERK_PAY.tier[t]}, 기여 ${Math.round(Math.min(c, PERK_PAY.contribCap) * PERK_PAY.contribK)})`);
  // 성주: 1위면 다음 장안성 판까지, 아니면 내려놓음.
  const t2 = pr.titles2 = pr.titles2 || [];
  const was = isLord(pr);
  if (r === 1) {
    pr.castle = { ...(pr.castle || {}), lord: true, since: Date.now(), wins: ((pr.castle && pr.castle.wins) || 0) + 1, score };
    if (!t2.includes(CASTLE.title)) t2.push(CASTLE.title);
    out.castle = was ? 'keep' : 'gain';
    out.lines.push(was ? `성주 자리를 지켰습니다. 사냥 은전 +${Math.round(CASTLE.gold * 100)}%, 보물고는 주마다 한 번` : `장안성의 성주가 되었습니다. 칭호 「${CASTLE.title}」, 사냥 은전 +${Math.round(CASTLE.gold * 100)}%, 장안성 보물고`);
  } else if (was) {
    pr.castle.lord = false;
    const i = t2.indexOf(CASTLE.title);
    if (i >= 0) t2.splice(i, 1);
    if (pr.title === CASTLE.title) pr.title = null;
    out.castle = 'lost';
    out.lines.push('성주 자리를 내주었습니다');
  }
  if (say) for (const l of out.lines) try { say(l, 'sys'); } catch (e) { /* 알림이 없어도 보상은 그대로 */ }
  return out;
}
