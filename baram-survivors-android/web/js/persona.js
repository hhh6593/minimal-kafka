// 인간군상 (2026-12-19, 사용자 "npc들이 너무 정직하기만해 gta같은 게임만봐도 욕설을 하는 npc도 있고 착한애도 있고 다양한 인간군상").
// Every named AI player and townsperson has a 성격 (archetype) and four 성향 (patience, greed, courage, mouth 0..9), fixed by its
// name: the same name always talks the same way, in town, in a hunt, in a war. lines.js draws the archetype's own rows
// (lines_pers.js) for a situation half the time; its 말버릇 (a tic before or after) colours the rest. Relations: what the hero did
// to a name (beat it, killed it in war, helped it, outbid it; it beat the hero, it helped the hero) is kept (progress.rel), and its
// words to the hero turn by it (원한, 존경, 두려움, 고마움, 비웃음). The 거친 말 setting (settings.rough: 0 순하게, 1 보통, 2 거칠게)
// softens the rude words or lets the rude ones talk more.
// Cheap: a hash of a name when one first speaks (cached on the object), a regex or two when a line is said, never a frame.
// (장터 market.js 쪽에서 쓸 수 있게: archOf, traitsOf, relNote(name, 'outbid'), relMood, persTone, soften, roughLevel 내보냄)

import { hashStr } from './util.js'; // (이름의 해시: FNV-1a)

// fb: the old lines.js persona whose rows it shares when it has none of its own · rude: 2 swears, 1 needles · t: patience, greed, courage, mouth
export const ARCH = {
  rude: { n: '성격 나쁜 놈', w: 6, fb: 'grump', rude: 2, t: [1, 5, 6, 9] },
  brag: { n: '허세꾼', w: 6, fb: 'brag', t: [5, 5, 7, 8] },
  troll: { n: '깐족이', w: 5, fb: 'prank', rude: 1, t: [6, 3, 4, 9] },
  coward: { n: '겁쟁이', w: 4, fb: 'newb', t: [5, 3, 0, 3] },
  rustic: { n: '순박한 촌놈', w: 4, fb: 'newb', t: [8, 2, 5, 4] },
  kind: { n: '착한 오지랖', w: 6, fb: 'healer', t: [8, 1, 5, 6] },
  cold: { n: '냉정한 고수', w: 4, fb: 'quiet', t: [9, 3, 8, 1] },
  grump: { n: '투덜이', w: 6, fb: 'grump', t: [2, 5, 4, 6] },
  miser: { n: '장사치', w: 5, fb: 'trader', t: [6, 9, 3, 6] },
  swind: { n: '사기꾼', w: 3, fb: 'trader', t: [6, 9, 2, 8] },
  drunk: { n: '술꾼', w: 4, fb: 'prank', rude: 1, t: [5, 4, 7, 8] },
  loyal: { n: '의리파', w: 5, fb: 'vet', t: [6, 2, 8, 5] },
  jealous: { n: '질투쟁이', w: 4, fb: 'grump', t: [3, 6, 4, 6] },
  flatter: { n: '아첨꾼', w: 3, fb: 'healer', t: [7, 7, 2, 7] },
  jeong: { n: '광신 정파', w: 3, fb: 'vet', t: [4, 2, 8, 6] },
  sapa: { n: '막가는 사파', w: 4, fb: 'grump', rude: 2, t: [2, 7, 8, 8] },
  newb: { n: '초보 뉴비', w: 7, fb: 'newb', t: [6, 4, 4, 5] },
  coach: { n: '고인물 훈수꾼', w: 6, fb: 'vet', t: [3, 4, 6, 9] },
};
export const ARCH_KEYS = Object.keys(ARCH);
// the town's own people (주모, 순라꾼, 떠돌이 검객 …) are of these: no 뉴비, 훈수꾼, 정사 광신자 among them
const FOLK_MAP = { newb: 'rustic', coach: 'grump', jeong: 'loyal', sapa: 'rude', jealous: 'grump' };
const WSUM = ARCH_KEYS.reduce((s, k) => s + ARCH[k].w, 0);
/** 이름에서 앞의 [칭호]를 뗀 것 (같은 사람이면 칭호가 바뀌어도 같은 성격, 같은 관계). */
const bareName = n => String(n).replace(/^\[[^\]]*\]\s*/, '');

/** A name's archetype (the same name, the same one). who: { name, arch?, pz? }; a townsperson (pz 'npc') one of FOLK's. */
export function archOf(who) {
  if (!who) return null;
  if (who.arch && (who.archN === undefined || who.archN === who.name)) return who.arch;
  const nm = bareName(who.name || '');
  if (!nm) return null;
  let r = hashStr(nm) % WSUM, k = ARCH_KEYS[0];
  for (const x of ARCH_KEYS) { if ((r -= ARCH[x].w) < 0) { k = x; break; } }
  if (who.pz === 'npc' && FOLK_MAP[k]) k = FOLK_MAP[k];
  try { who.arch = k; who.archN = who.name; } catch (e) { /* frozen */ }
  return k;
}
/** Its four 성향 (0..9): the archetype's, give or take two by the name. */
export function traitsOf(who) {
  const k = archOf(who);
  if (!k) return null;
  const h = hashStr('t' + (who.name || '')), b = ARCH[k].t, j = i => (((h >>> (i * 4)) & 15) % 5) - 2;
  const c = v => Math.max(0, Math.min(9, v));
  return { patience: c(b[0] + j(0)), greed: c(b[1] + j(1)), courage: c(b[2] + j(2)), mouth: c(b[3] + j(3)) };
}
export const archName = k => (ARCH[k] ? ARCH[k].n : '');
export const isRude = who => { const k = archOf(who); return !!(k && ARCH[k].rude); };
/** A name of the given archetype (aiName tried until one is; null if none came). */
export function nameOfArch(k, gen, tries = 80) {
  for (let i = 0; i < tries; i++) { const n = gen(); if (archOf({ name: n }) === k) return n; }
  return null;
}

// ---------------------------------------------------------------- 거친 말 (settings.rough)
let ROUGH = 1;
export function setRough(v) { ROUGH = v === 0 || v === 2 ? v : 1; }
export const roughLevel = () => ROUGH;
export const ROUGH_NAMES = ['순하게', '보통', '거칠게'];
// 순하게: the swears out, the insults made plain (a rude one still grumbles, it no longer curses)
const SOFT = [
  [/(이 )?(시X|ㅅㅂ|씨X|ㅆㅂ|ㅈㄹ|ㅈㄴ|존X|개X|\*\*+)(,? ?)/g, ''],
  [/에이 씨,? ?/g, '에이, '], [/에이 염병/g, '에잇'], [/ (젠장|염병|우라질|시X|ㅅㅂ)$/g, ''], [/개뼈다귀 같은 (실력|소리)/g, (m, x) => x === '소리' ? '말도 안 되는 소리' : '형편없는 실력'], [/염병(할)?/g, '에잇'], [/우라질/g, '에잇'], [/빌어먹을/g, '이런'], [/젠장(할)?/g, '이런'], [/제기랄/g, '이런'],
  [/개뼈다귀 같은 소리/g, '말도 안 되는 소리'], [/버러지 같은 (놈|것)/g, '못난 사람'], [/버러지/g, '못난이'],
  [/썩 꺼져라/g, '저리 가시오'], [/꺼져라/g, '저리 가라'], [/꺼져/g, '저리 가'], [/닥쳐라/g, '그만해라'], [/닥쳐/g, '그만해'], [/주둥이/g, '입'],
  [/(머저리|얼간이|등신|멍청이|모지리) 같은 (놈|것|게)/g, '못난 사람'], [/(머저리|얼간이|등신|멍청이|모지리)야/g, '이 사람아'],
  [/머저리|얼간이|등신|멍청이|모지리|덜떨어진 놈/g, '못난이'], [/애송이/g, '젊은이'], [/이놈아/g, '이보게'], [/이 녀석아/g, '이보게'],
  [/도둑놈/g, '도둑'], [/(이|저|그) ?놈/g, '$1 녀석'], [/놈/g, '녀석'],
  [/ㅗ+/g, ''], [/ㅡㅡ/g, ''], [/ +([,.!?])/g, '$1'], [/  +/g, ' '], [/^[ ,]+|[ ,]+$/g, ''],
];
/** The 순하게 form of a line (보통·거칠게: as it is). */
export function soften(t) {
  if (ROUGH !== 0 || !t || typeof t !== 'string') return t;
  let s = t;
  for (const [a, b] of SOFT) s = s.replace(a, b);
  return s || t;
}

// ---------------------------------------------------------------- 말버릇
// before / after a line (one in five lines or so; the 냉정한 고수 drops its ! and ㅋ instead)
const TIC = {
  rude: [['쳇, ', '아 ', '에이 씨, ', '뭘 봐, '], [' 젠장', ' ㅡㅡ', ' 쳇']],
  troll: [['', 'ㅋ '], [' ㅋㅋ', ' ㅋㅋㅋ', ' ㅎ', ' 메롱']],
  coward: [['저, 저기 ', '히익, ', '어, 어 '], [' 무서워', '']],
  rustic: [['아이고, ', '어이쿠, ', '허허, '], [' 허허', ' 그려']],
  kind: [['', '저기요, '], [' ^^', ' 조심하고요']],
  grump: [['에휴, ', '하아, ', '아 진짜, '], [' 에휴', ' 짜증 나네']],
  miser: [['흐흐, ', ''], [' 흐흐', '']],
  swind: [['쉿, ', '이보게, '], [' 흐흐', ' 쉿']],
  drunk: [['끅, ', '어이~ ', '히끅, '], [' 끅', ' 히끅', '~ 끅']],
  loyal: [['좋아, ', ''], [' 의리!', '']],
  jealous: [['흥, ', '칫, '], [' 흥', ' 칫']],
  flatter: [['아이고 ', '어이쿠 '], [' 헤헤', ' 굽신']],
  jeong: [['', ''], [' 정의는 이긴다', '']],
  sapa: [['크크, ', '캬, '], [' 크크', ' 크흐흐']],
  newb: [['헐 ', '어 '], [' ㅠ', ' ㅎㅎ']],
  coach: [['아니 ', '에휴 ', '그게 아니라 '], [' 기본이지', ' ㅉㅉ']],
  brag: [['훗, ', '하하, '], [' 하하!', ' 훗']],
};
// (말버릇이 붙는 몫: 거친 성격은 보통 0.6, 거칠게 0.85, 순하게 0.2 (2026-12-19 보통의 거친 말 12~15%로), 다른 성격은 0.2)
const TIC_P = [0.2, 0.6, 0.85], TIC_SOUR = [0.2, 0.35, 0.55], SOUR_T = new Set(['grump', 'jealous', 'coach']);
const LEAD = /^(흥|쳇|칫|아|헐|어|어이|크크|크윽|캬|끅|히끅|에휴|하아|허허|아이고|어이쿠|흐흐|쉿|이보게|헤헤|훗|하하|좋아|저|ㅋ+|우와|와|오|히익|에이|젠장|염병|우라질|시X|ㅅㅂ)[ ,!~]/;
const URGENT = /마비|도와|살려|빨리|피해요|피하|조심|위험|힐|물약|부활/;
/** A line in the speaker's own way: its tic now and then, the rude words softened under 순하게. who: a fighter, a passer-by, a folk. */
export function persTone(who, text) {
  if (!who || who.hero || who.unit || who.kind === 'unit' || who.kind === 'critter' || !text || typeof text !== 'string') return soften(text);
  const k = archOf(who);
  let t = text;
  if (k === 'cold') t = t.replace(/[!~]+$/, '').replace(/ ?[ㅋㅎ]+$/, '') || text;
  else if (k && TIC[k] && t.length <= (ROUGH ? 28 : 20) && Math.random() < (ARCH[k].rude ? TIC_P[ROUGH] : SOUR_T.has(k) ? TIC_SOUR[ROUGH] : 0.2) && !URGENT.test(t) && !/ㅠ/.test(t)) {
    const [pre, suf] = TIC[k], h = Math.random();
    // (once: a line already with one of its tics — said through two layers, voiced then lifeSay — gets no second)
    const had = pre.some(p => p && t.startsWith(p.trim().replace(/,$/, ''))) || suf.some(x => x && t.endsWith(x.trim()));
    if (had) { /* as it is */ }
    else if (h < 0.5 && LEAD.test(t)) { /* it opens with its own 흥, 쳇, 아이고: no second */ }
    else if (h < 0.5) { const p = pre[(Math.random() * pre.length) | 0]; if (p) t = p + t; }
    else { const x = suf[(Math.random() * suf.length) | 0]; if (x) t = t.replace(/[.]+$/, '') + x; }
  }
  return soften(t);
}

// ---------------------------------------------------------------- 관계 (progress.rel)
// rel[name] = { b: the hero beat it (결투, 무한장), k: the hero took it down in a war, l: it beat the hero / took it down,
//               h: the hero helped it (살려 줌, 동냥), s: it helped the hero, o: the hero outbid it (장터), t: last day }
let PA = null;
export const REL = { cap: 160 };
export function persInit(api) { PA = api; }
function relStore() { if (!PA) return null; const p = PA.progress(); return p ? (p.rel || (p.rel = {})) : null; }
const REL_KEY = { beat: 'b', kill: 'k', lost: 'l', help: 'h', saved: 's', outbid: 'o' };
/** Something between the hero and `name`: kind beat · kill · lost · help · saved · outbid. */
export function relNote(name, kind) {
  const R = relStore(), f = REL_KEY[kind];
  if (!R || !name || !f) return;
  const n = bareName(name);
  const r = R[n] || (R[n] = {});
  r[f] = Math.min(99, (r[f] || 0) + 1);
  r.t = Math.floor(Date.now() / 864e5);
  const ks = Object.keys(R);
  if (ks.length > REL.cap) { ks.sort((a, b) => (R[a].t || 0) - (R[b].t || 0)); for (const x of ks.slice(0, ks.length - REL.cap)) delete R[x]; }
}
export function relOf(name) { const R = relStore(); return R && name ? R[bareName(name)] || null : null; }
/** How `who` feels toward the hero by what passed between them, by its archetype: grudge · respect · fear · thanks · smug · null. */
export function relMood(who) {
  const r = who && relOf(who.name);
  if (!r) return null;
  const k = archOf(who), hurt = (r.b || 0) + (r.k || 0) + (r.o || 0), good = (r.h || 0), won = (r.l || 0);
  if (good > 0 && good >= hurt) return 'thanks';
  if (hurt > 0 && hurt >= won) {
    if (k === 'coward' || (k === 'newb' && hurt >= 2) || (k === 'flatter')) return 'fear';
    if (k === 'cold' || k === 'loyal' || k === 'rustic' || k === 'kind' || k === 'newb' || (hurt >= 4 && k !== 'rude' && k !== 'sapa' && k !== 'jealous')) return 'respect';
    return 'grudge';
  }
  if (won > 0) return k === 'kind' || k === 'cold' || k === 'loyal' ? 'respect' : 'smug';
  return null;
}
/** A name the hero has a history with (for the town's crowd now and then), or null. */
export function relName() {
  const R = relStore();
  if (!R) return null;
  const ks = Object.keys(R).filter(n => !/\s/.test(n));
  if (!ks.length) return null;
  ks.sort((a, b) => (R[b].t || 0) - (R[a].t || 0));
  return ks[(Math.random() * Math.min(12, ks.length)) | 0];
}
/** Test: the relations kept. */
export function relAll() { return relStore() || {}; }
