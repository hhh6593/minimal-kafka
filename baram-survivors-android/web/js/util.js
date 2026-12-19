// 공통 작은 도구 (2026-12-11 리팩토링): 여러 모듈에 따로 베껴 쓰던 것을 한 곳에.
// 따로 쓰던 것들이 조금씩 어긋나 있었음 — 조사(받침 ㄹ 뒤 '로', 숫자), 하루·한 주의 경계(UTC와 현지 시각), 섞기(치우친 sort).

/** 두 점 사이 거리: Math.hypot 대신 (V8에서 네 배쯤 빠름; 값은 같음, 넘침 걱정이 없는 작은 수만 씀). */
export const hypot = (x, y) => Math.sqrt(x * x + y * y);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

/** [a, b) 사이 실수. */
export const rand = (a, b) => a + Math.random() * (b - a);
/** [a, b] 사이 정수. */
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (arr, rng = Math.random) => arr[Math.floor(rng() * arr.length)];
/** 제자리에서 고르게 섞음 (Fisher-Yates; sort(() => Math.random() - 0.5)는 치우침). 돌려줌: arr. */
export function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
/** 섞은 사본. */
export const shuffled = (arr, rng) => shuffle(arr.slice(), rng);

/** 씨앗 난수 (muhanrank.js의 mulberry와 같은 식: 같은 씨앗이면 같은 수열). */
export function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 문자열의 32비트 해시 (FNV-1a). */
export function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
/** 문자열의 32비트 해시 (h·31 + c, 씨앗 7): 이름마다 늘 같은 갈래를 고를 때 (war.js, lines.js가 따로 쓰던 것). */
export function hash31(s) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return h;
}

/** 배열에서 keep이 참인 것만 남김 (제자리, 새 배열을 만들지 않음 — 매 프레임 filter 대신). */
export function compact(arr, keep) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) { const v = arr[i]; if (keep(v)) arr[j++] = v; }
  arr.length = j;
  return arr;
}

// ------------------------------------------------ 조사
/** 낱말 끝 받침: '' 없음, 'l' ㄹ, 'y' 그 밖. 숫자는 한국어로 읽은 소리로 (1·7·8 ㄹ, 0·3·6 받침). */
export function batchim(word) {
  word = String(word);
  const ch = word.charCodeAt(word.length - 1);
  if (ch >= 0xac00 && ch <= 0xd7a3) { const f = (ch - 0xac00) % 28; return f ? (f === 8 ? 'l' : 'y') : ''; }
  const d = word[word.length - 1];
  if (d >= '0' && d <= '9') return '178'.includes(d) ? 'l' : '036'.includes(d) ? 'y' : '';
  return '';
}
const JOSA_PAIRS = { 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 은: ['은', '는'], 는: ['은', '는'], 과: ['과', '와'], 와: ['과', '와'], 아: ['아', '야'], 야: ['아', '야'], 이다: ['이다', '다'], 이라: ['이라', '라'], 이나: ['이나', '나'], 이여: ['이여', '여'] };
/** 낱말 뒤에 붙을 조사 (form: '이', '을', '은', '과', '으로' 등 어느 쪽 꼴로 적어도 됨). */
export function particle(word, form) {
  const b = batchim(word);
  if (form === '으로' || form === '로') return b === 'y' ? '으로' : '로';
  const p = JOSA_PAIRS[form];
  return p ? (b ? p[0] : p[1]) : form;
}
/** The hero as shown to all: the name the player gave it, or its class with 「(나)」 (game.js sets __heroNick). */
export const meName = cls => (globalThis.__heroNick && globalThis.__heroNick()) || cls + '(나)';
/** 낱말에 조사를 붙임: josa('서생원', '이') -> '서생원이', josa('어검술', '으로') -> '어검술로'. */
export const josa = (word, form) => word + particle(word, form);

// ------------------------------------------------ 하루·한 주 (현지 시각 자정 기준 하나로)
const pad2 = n => String(n).padStart(2, '0');
/** 'YYYY-MM-DD' (현지 시각). */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
/** 그 주 월요일의 dayKey (현지 시각). */
export function weekKey(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return dayKey(x);
}

// ------------------------------------------------ 글
/** m:ss */
export const mmss = s => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${pad2(s % 60)}`; };
/** 만 단위: 123456 -> '12.3만', 9500 -> '9,500'. fixed: 소수 한 자리를 늘 붙임. */
export function fmtMan(n, fixed = false) {
  n = Math.round(n);
  if (Math.abs(n) < 1e4) return n.toLocaleString('en-US');
  const v = Math.round(n / 1e3) / 10;
  return (fixed ? v.toFixed(1) : String(v)) + '만';
}
/** 「{낱말}」 자리를 c의 값으로 (없으면 빈칸): fillWords('{who}님', { who: '갑' }) -> '갑님'. */
export const fillWords = (s, c) => s.replace(/\{(\w+)\}/g, (_, k) => (c && c[k] !== undefined ? c[k] : ''));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escHtml = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
