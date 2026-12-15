// 화질 4차 (2026-12-15): 창과 메뉴의 <img> 점 그림을 화면 px에 고르게.
//
// 메뉴의 그림(몬스터, 장비, 기술 아이콘, 돈, 대항전 카드 …)은 모두 `image-rendering: pixelated`(index.html `img`)인데,
// CSS 크기 x 기기 배율(휴대폰 1.85~3)이 그림 px의 정수배가 아니었다(잰 값: 1.48, 1.56, 2.35, 3.7 …). 최근접으로 키우면
// 어떤 px는 1칸, 어떤 px는 2칸이라 선 굵기가 들쭉날쭉하고, 줄이면(0.37 ~ 0.9: 레이드주화, 기술 아이콘 64 px, 대항전 카드)
// 최근접이 줄과 칸을 통째로 빠뜨린다. 크기(레이아웃)는 그대로 두고 그리는 법만 바꾼다:
//   - 정수배(3% 안): 그대로 최근접.
//   - 줄여 그림: 부드럽게(image-rendering auto).
//   - 정수가 아닌 배율로 키움: 그림을 정수배(m = 올림)로 최근접 확대한 사본을 만들어 src로 쓰고 부드럽게 줄여 그린다(캔버스의
//     crispPic과 같은 법): 모든 px가 같은 폭, 가장자리만 기기 px 하나 부드럽게. 사본 때문에 그림의 고유 크기가 m배가 되므로
//     그 순간의 CSS 크기를 style에 고정한다(레이아웃 그대로).
// 사본은 원본 주소와 m으로 나눠 갖고, 풀린 그림 크기로 셈한 예산(CRISP_IMG_BUDGET, 메모리가 모자라면 새로 만들지 않음) 안에서
// 가장 오래 안 쓴 것부터 놓는다. 화면 크기나 기기 배율이 바뀌면 다시 잰다. 데이터 꺼내기가 막힌 그림(다른 출처)은 그대로 둔다.

const CRISP_IMG_BUDGET = 24e6, M_MAX = 8;
const made = new Map(); // `${src}|${m}` → { url, bytes } | { wait: Promise }
let bytes = 0, lowMem = () => false;
const queue = new Set();
let queued = false;
const ORIG = Symbol('crispOrig'), LOCK = Symbol('crispLock'), MINE = Symbol('crispUrl');

function schedule(el) {
  queue.add(el);
  if (queued) return;
  queued = true;
  requestAnimationFrame(run);
}
function run() {
  queued = false;
  const els = [...queue];
  queue.clear();
  // (읽기 먼저, 쓰기 나중: 그림마다 레이아웃을 다시 셈하지 않게)
  const plans = els.map(plan);
  els.forEach((el, i) => plans[i] && apply(el, plans[i]));
}

/** 이 그림을 어떻게 그릴지: null(손대지 않음) | { mode: 'px' | 'soft' | 'blow', m }. */
function plan(el) {
  if (!el.isConnected || el.dataset.crisp === 'off') return null;
  const src = el[ORIG] && el.currentSrc === el[MINE] ? el[ORIG] : el.currentSrc || el.src;
  if (!src || !el.complete || !el.naturalWidth) return null;
  const cs = getComputedStyle(el);
  if (el[LOCK] === undefined && cs.imageRendering !== 'pixelated') return null; // (부드럽게 그리라고 정한 그림은 그대로)
  if (cs.display === 'none') return null;
  // 원본의 고유 크기: 사본이 걸려 있으면 m으로 나눔
  const blown = el[ORIG] && el.currentSrc === el[MINE];
  const k = blown ? el._crispM || 1 : 1, nw = el.naturalWidth / k, nh = el.naturalHeight / k;
  let w = parseFloat(cs.width), h = parseFloat(cs.height);
  if (cs.boxSizing === 'border-box') {
    w -= parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    h -= parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  }
  if (!(w > 0 && h > 0)) return { wait: true };
  // object-fit: contain이면 상자 안의 그림 크기
  let dw = w;
  if (cs.objectFit === 'contain' || cs.objectFit === 'scale-down') {
    const s = Math.min(w / nw, h / nh, cs.objectFit === 'scale-down' ? 1 : Infinity);
    dw = nw * s;
  }
  const q = dw * (window.devicePixelRatio || 1) / nw, r = Math.round(q);
  const out = { src, w, h, nw, nh };
  if (r >= 1 && Math.abs(q - r) < 0.03 && q > 0.995) return Object.assign(out, { mode: 'px' }); // (1배 아래는 최근접이 줄을 빠뜨린다)
  if (q < 1) return Object.assign(out, { mode: 'soft' });
  const m = Math.min(M_MAX, Math.ceil(q));
  return Object.assign(out, { mode: 'blow', m });
}

function restore(el) {
  if (el[ORIG] && el.currentSrc === el[MINE]) el.src = el[ORIG];
  if (el[LOCK]) { el.style.width = el[LOCK][0]; el.style.height = el[LOCK][1]; }
  el[LOCK] = undefined;
  el.style.imageRendering = '';
}

function apply(el, p) {
  if (p.wait) { pend.add(el); return; }
  if (p.mode === 'px') { if (el[ORIG] && el.currentSrc === el[MINE]) restore(el); else el.style.imageRendering = ''; return; }
  if (p.mode === 'soft') {
    if (el[ORIG] && el.currentSrc === el[MINE]) restore(el);
    el.style.imageRendering = 'auto';
    if (el[LOCK] === undefined) el[LOCK] = null; // (다시 잴 때 'pixelated'가 아니어도 내 것)
    return;
  }
  const key = p.src + '|' + p.m;
  const e = made.get(key);
  const put = url => {
    if (!el.isConnected || (el.currentSrc !== p.src && el.currentSrc !== el[MINE])) return; // (그새 다른 그림이 됨)
    if (!el[LOCK]) el[LOCK] = [el.style.width, el.style.height];
    el.style.width = p.w + 'px';
    el.style.height = p.h + 'px';
    el.style.imageRendering = 'auto';
    el[ORIG] = p.src;
    el[MINE] = url;
    el._crispM = p.m;
    if (el.src !== url) el.src = url;
  };
  if (e && e.url) { made.delete(key); made.set(key, e); put(e.url); return; }
  if (e && e.wait) { e.wait.then(u => u && put(u)); return; }
  if (lowMem()) { el.style.imageRendering = ''; return; }
  const w = Math.round(p.nw * p.m), h = Math.round(p.nh * p.m), b = w * h * 4;
  if (b > 16e6) return;
  const rec = { wait: null };
  rec.wait = blowUp(el, w, h).then(url => {
    if (!url) { made.delete(key); return null; }
    rec.url = url;
    rec.bytes = b;
    rec.wait = null;
    bytes += b;
    for (const [k2, o] of made) {
      if (bytes <= CRISP_IMG_BUDGET || o === rec) break;
      if (!o.url) continue;
      made.delete(k2);
      bytes -= o.bytes;
      URL.revokeObjectURL(o.url); // (이미 보이는 그림은 그대로 보인다: 새로 불러올 때만 다시 만든다)
    }
    return url;
  });
  made.set(key, rec);
  rec.wait.then(u => u && put(u));
}

function blowUp(el, w, h) {
  try {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(el, 0, 0, w, h);
    return new Promise(res => c.toBlob(bl => { c.width = c.height = 0; res(bl ? URL.createObjectURL(bl) : null); }, 'image/png'))
      .catch(() => null);
  } catch (e) {
    return Promise.resolve(null); // (다른 출처의 그림: 꺼낼 수 없음)
  }
}

// 아직 크기가 없던 그림(숨은 창 안): 창이 열릴 때(hidden이 풀리거나 누른 뒤) 다시 본다. 주기적으로 훑지 않음(사냥 중 비용 0)
const pend = new Set();
let sweepT = 0;
function sweep() {
  sweepT = 0;
  if (document.hidden || !pend.size) return;
  const list = [...pend];
  pend.clear();
  for (const el of list) if (el.isConnected) schedule(el);
}
function sweepSoon(ms = 150) {
  if (!sweepT && pend.size) sweepT = setTimeout(sweep, ms);
}

function watch(node) {
  if (node.nodeType !== 1) return;
  if (node.tagName === 'IMG') { hook(node); return; }
  if (node.firstElementChild) for (const im of node.getElementsByTagName('img')) hook(im);
}
function hook(el) {
  if (!el._crispHooked) {
    el._crispHooked = true;
    el.addEventListener('load', () => { if (el.currentSrc !== el[MINE]) schedule(el); });
  }
  if (el.complete && el.naturalWidth && el.currentSrc !== el[MINE]) schedule(el);
}

/** 창과 메뉴의 <img>를 지켜본다. opt.memLow: 메모리가 모자란 동안 true (새 사본을 만들지 않음). */
export function initCrispImg(opt = {}) {
  if (window.__noCrispImg || !window.MutationObserver || !window.URL || !URL.createObjectURL) return;
  if (opt.memLow) lowMem = opt.memLow;
  for (const im of document.images) hook(im);
  new MutationObserver(recs => {
    for (const r of recs) {
      if (r.type === 'attributes') {
        const t = r.target;
        if (t.tagName === 'IMG') { if (t[LOCK]) restoreLockOnly(t); }
        else if (!t.hidden) sweepSoon(0);
        continue;
      }
      for (const n of r.addedNodes) watch(n);
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'hidden'] });
  let rz = 0;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { for (const im of document.images) if (im[LOCK] !== undefined || im[ORIG]) { restore(im); hook(im); } else hook(im); }, 250);
  });
  addEventListener('pointerup', () => sweepSoon(), { capture: true, passive: true });
  addEventListener('keyup', () => sweepSoon(), { capture: true, passive: true });
  window.__crispImg = () => ({ made: made.size, mb: Math.round(bytes / 1e5) / 10, pend: pend.size });
}
/** 게임이 src를 새로 넣음: 내가 고정했던 크기를 풀고(새 그림의 크기로 다시 놓이게) load에서 다시 잰다. */
function restoreLockOnly(t) {
  if (t.src === t[MINE]) return;
  t.style.width = t[LOCK][0];
  t.style.height = t[LOCK][1];
  t[LOCK] = undefined;
  t[ORIG] = undefined;
  t[MINE] = undefined;
  t.style.imageRendering = '';
}
