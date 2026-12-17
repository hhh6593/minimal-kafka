// 대항전 가이드 (2026-11-30, 사용자 "대항전 자체가 각 포지션별로 어떻게 플레이해야 하는지가 명확하지 않아"): a coach-mark walk
// through a war. The screen goes dark but for what the step is about (a HUD gauge, the minimap, a key, the objective on the
// field, the hero), a short box beside it; a tap goes on, 건너뛰기 ends it. The war waits while it is open (war.js War.hold).
//
// It is all tables: what each war is (GUIDE_MODES, by the war's id in war.js WARS), what each role does (GUIDE_ROLES, by
// war.js ROLES) and what a role does in that war (GUIDE_MODE_ROLE), and the steps every war shares (GUIDE_COMMON). war.js
// says where each target is on the screen (guideTargets): this file only draws and steps.
//
// A step: { t: title, x: text or (info) => text, at: target or [targets] or (info) => target, when: (info) => bool }.
// info: { id, mode, role, atk }; atk: our side attacks (현무전 공성, 주작전's first half), else defends.
// Targets (war.js guideTargets): 'hud:bars' 'hud:ours' 'hud:theirs' 'hud:timer' 'hud:line' 'hud:cmdbar' 'hud:minimap',
// a DOM key '#war-tac' …, '#a||#b' (the first shown now), 'hero', and the field's own { obj: 'flag' | 'cmd' | 'cart' | 'road' |
// 'gate' | 'postern' | 'scout' | 'shrine' | 'spawn' | 'ggate' | 'relicSpot' | 'carrier' | 'altar', i, team, near } (the camera
// is taken to it). No target: the box in the middle, no hole.
// Player-visible wording: Korean, in-world, no em dashes or middle dots.

/** The wars, by war.js WARS id: the goal, one HUD step, the key objective; each text a line or two.
 *  (2026-12-04, 사용자 "대항전 설명이 너무 김": 6~10 steps a war and the shared five each time cut to three, a role's one step, and the
 *  shared ones once only, the very first 대항전: GUIDE_BASIC.) */
export const GUIDE_MODES = {
  cheong: [
    { t: '청룡전: 거점 연결', x: '거점 일곱. 진영과 길로 이어진 거점만 온전히 점수를 내고, 많이 쥘수록 초당 점수가 크게 뛴다. 900점 먼저.' },
    { t: '점수', x: '왼쪽이 우리, 오른쪽이 적. 위 줄에 초당 점수.', at: 'hud:bars' },
    { t: '나무다리 거점', x: '한가운데 거점. 끊긴 적 거점은 더 빨리 넘어온다. 망루를 잡으면 더 빨리. 강둑의 설원 영수를 잡으면 다음 점령이 두 배.', at: { obj: 'flag', i: 4 } },
  ],
  baekho: [
    { t: '백호전: 대장 추적', x: '적 대장은 호위 넷과 은신처를 돈다. 찾아서 쓰러뜨리면 승리. 대장은 1초에 체력의 2.5%까지만 깎인다.' },
    { t: '대장과 처치', x: '양쪽 대장의 체력과 처치 점수.', at: 'hud:bars' },
    { t: '봉화대', x: '석상 단 봉화대에 4초 서 있으면 적 대장이 20초 드러난다. 2분 30초부터는 45초마다 8초씩.', at: { obj: 'beacon' } },
  ],
  nanjeon: [
    { t: '백호 난투', x: '10 대 10, 3분. 처치 70점을 먼저 따거나 적 대장을 쓰러뜨리면 승리. 상대 문파도 집중, 총공격, 후퇴를 쓴다.' },
    { t: '점수', x: '양쪽 대장 체력과 처치 점수.', at: 'hud:bars' },
    { t: '붉은 테', x: '30초부터 테 밖은 체력이 깎이고, 테는 갈수록 좁아진다.', at: { obj: 'ring' } },
  ],
  jujak: [
    { t: '주작전: 수레 호위', x: '수레를 주작성 문까지. 2분 30초씩 공수를 바꾸고 더 멀리, 같으면 더 빨리 민 쪽이 승리.' },
    { t: '민 거리', x: '두 문파가 민 거리.', at: 'hud:bars' },
    { t: '주작 불씨 수레', x: '원 안에 호위 쪽만 있으면 나아가고, 6초 비면 지난 관문까지 물러난다.', at: { obj: 'cart' } },
  ],
  hyeonmu: [
    { t: '현무전: 공성', when: i => i.atk, x: '외성 문 하나, 수호석 둘, 봉인석, 현무 석상 순. 석상을 부수면 바로 승리.' },
    { t: '현무전: 수성', when: i => !i.atk, x: '3분 버티면 공수 교대. 상대보다 덜 뚫리면 승리. 내성 쪽문은 우리만 지난다.' },
    { t: '형세', x: '두 문파가 뚫은 단계.', at: 'hud:bars' },
    { t: '지금 목표', x: i => (i.atk ? '막대가 목표의 체력. 북문은 단단하고 남문은 약하다.' : '공격이 몰린 곳을 막으세요.'), at: { obj: 'm2obj' } },
  ],
  jangan: [
    { t: '장안성 쟁탈전', x: '보급지를 잇고, 해자 다리의 봉인석을 깨고, 내궁 옥좌를 지킨다.' },
    { t: '지금 국면', x: '1국면 보급지, 2국면 다리, 3국면 옥좌. 이 줄에 지금 할 일.', at: '#grand-phase' },
    { t: '보급지', x: '원 안에 서면 점령. 진영과 이어져야 효과가 온전하고, 끊기면 고립.', at: { obj: 'relicSpot' } },
    { t: '명령과 책략', x: '명령은 보급지 점령과 다리 공성, 책략은 판에 두 번. 일기토는 적 문파장 곁에서.', at: '#jg-act' },
  ],
};

/** The very first 대항전 ever, once: what every war shares. */
export const GUIDE_BASIC = [
  { t: '지휘', x: i => (i.mode === 'grand' ? '오른쪽 명령 키로 보급지와 다리를 고르면 문파가 그리로 간다.' : '1분마다 위에 지휘 창이 뜹니다. 돌격, 수비, 우회, 집결 가운데 하나를 고르세요.'),
    at: i => (i.mode === 'grand' ? '#jg-act||#grand-phase' : undefined) },
  { t: '전술', x: '집중은 곁의 적 하나를 다 함께 (쉬던 아군도 달려온다), 총공격은 곁과 맵 어디든 싸우는 분대가 잠시 강하게, 후퇴는 곁과 밀리는 분대가 물러나 회복, 탈출은 기절과 빙결을 바로 푼다.', at: '#war-tac' },
  { t: '현황과 모여, 다시 보기', x: '현황은 문파원 상태, 모여는 내 분대와 가장 가까운 쉬는 분대를 어디서든 부릅니다. 안내는 메뉴에서 다시 볼 수 있습니다.', at: ['#war-sb-btn', '#war-call-btn'] },
];
// (kept for the 가이드 보기 key: every step of a war at once, GUIDE_BASIC with them)
export const GUIDE_COMMON = GUIDE_BASIC;

/** Each role, wherever it fights: one line (shown only with 가이드 보기; a war's start shows the role in that war). */
export const GUIDE_ROLES = {
  tank: [{ t: '역할: 방패', x: '체력과 방어가 높고 6초마다 곁의 적을 도발합니다. 앞줄에서 막으세요.', at: 'hero' }],
  healer: [{ t: '역할: 치유사', x: '가장 위태로운 아군을 살리고, 쓰러진 아군 위에 서면 일으킵니다.', at: 'hero' }],
  dps: [{ t: '역할: 공격수', x: '적 치유사와 책사부터. 집중으로 찍으면 주변 아군이 함께 칩니다.', at: 'hero' }],
  support: [{ t: '역할: 책사', x: '점령이 두 배 빠릅니다. 목표 위에 서 있는 시간이 기여입니다.', at: 'hero' }],
};

/** A role in a war: one short step, the first time that role fights that war. */
export const GUIDE_MODE_ROLE = {
  cheong: {
    tank: { t: '청룡전의 방패', x: '거점 원 안에서 쓰러지지 않고 버티세요.', at: { obj: 'flag', i: 4 } },
    healer: { t: '청룡전의 치유사', x: '원 안의 방패 뒤, 원 가장자리에 서세요.', at: { obj: 'flag', i: 4 } },
    dps: { t: '청룡전의 공격수', x: '원 안의 적부터 지우세요.', at: { obj: 'flag', i: 4 } },
    support: { t: '청룡전의 책사', x: '원 안의 책사는 둘 몫입니다. 끊긴 적 거점부터 노리세요.', at: { obj: 'flag', i: 4 } },
  },
  baekho: {
    tank: { t: '백호전의 방패', x: '드러난 적 대장에게 가는 길을 앞장서 여세요.', at: { obj: 'beacon' } },
    healer: { t: '백호전의 치유사', x: '처치 하나가 1점입니다. 덜 쓰러지게, 빨리 일으키세요.', at: 'hud:bars' },
    dps: { t: '백호전의 공격수', x: '호위 둘을 쓰러뜨리면 적 대장이 자리를 옮긴다. 옮길 때를 노리세요.', at: { obj: 'beacon' } },
    support: { t: '백호전의 책사', x: '봉화대를 먼저 잡아 적 대장을 드러내세요.', at: { obj: 'beacon' } },
  },
  nanjeon: {
    tank: { t: '난투의 방패', x: '신단의 계단 입구를 막고 버티세요.', at: { obj: 'shrine', i: 0 } },
    healer: { t: '난투의 치유사', x: '쓰러진 아군을 빨리 일으키는 것이 점수입니다.', at: 'hud:bars' },
    dps: { t: '난투의 공격수', x: '적 치유사를 먼저 끊으세요.', at: 'hud:bars' },
    support: { t: '난투의 책사', x: '신단 원 안에 서 있는 시간이 기여입니다.', at: { obj: 'shrine', i: 0 } },
  },
  jujak: {
    tank: { t: '주작전의 방패', x: '수레 원 안에서 쓰러지지 마세요.', at: { obj: 'cart' } },
    healer: { t: '주작전의 치유사', x: '원 안의 우리 수가 곧 수레의 속도입니다.', at: { obj: 'cart' } },
    dps: { t: '주작전의 공격수', x: '수레 원 안의 상대부터 지우세요.', at: { obj: 'cart' } },
    support: { t: '주작전의 책사', x: '보급을 수레까지 나르세요. 들어도 느려지지 않습니다.', at: { obj: 'cart' } },
  },
  hyeonmu: {
    tank: { t: '현무전의 방패', at: { obj: 'm2obj' }, x: i => (i.atk ? '목표 앞에서 나온 적을 붙잡으세요.' : '문 안에서 맨 앞에 서세요.') },
    healer: { t: '현무전의 치유사', at: { obj: 'm2obj' }, x: i => (i.atk ? '목표를 치는 아군 뒤에 서세요.' : '막는 아군 뒤에 서세요.') },
    dps: { t: '현무전의 공격수', at: { obj: 'm2obj' }, x: i => (i.atk ? '목표를 먼저 치고, 막는 적을 지우세요.' : '목표에 붙은 적부터 지우세요.') },
    support: { t: '현무전의 책사', at: { obj: 'm2obj' }, x: i => (i.atk ? '보급을 목표 앞까지 나르세요.' : '목표 곁에 서서 수를 채우세요.') },
  },
  jangan: {
    tank: { t: '장안성의 방패', x: '보급지 원 안에서 버티고, 옥좌에서는 맨 앞에.', at: { obj: 'relicSpot' } },
    healer: { t: '장안성의 치유사', x: '문파장과 여의주 든 사람 곁에서.', at: { obj: 'relicSpot' } },
    dps: { t: '장안성의 공격수', x: '봉인석과 적 책략 시전자를 먼저.', at: { obj: 'relicSpot' } },
    support: { t: '장안성의 책사', x: '원 안에 오래 서서 수를 채운다.', at: { obj: 'relicSpot' } },
  },
};

// ------------------------------------------------ choosing the steps

/** What was shown already (settings.warGuideSeen): 'm:<war>', 'mr:<war>:<role>', 'basic'. */
function seenOf(settings) { return settings.warGuideSeen || (settings.warGuideSeen = {}); }

/**
 * The steps for this war: all of them (the 가이드 key: the war's, the shared, its role's), or, on the war's start, only what this
 * hero has not seen: the war's own three the first time it fights that war, the role in that war the first time of the two
 * together, and the shared steps (GUIDE_BASIC) only on the very first 대항전 of all. Marks them seen when `mark`.
 */
export function guideSteps(info, settings, all, mark = true) {
  const mode = GUIDE_MODES[info.id], mr = (GUIDE_MODE_ROLE[info.id] || {})[info.role];
  if (!mode) return [];
  const seen = seenOf(settings), km = 'm:' + info.id, kmr = `mr:${info.id}:${info.role}`;
  const out = [];
  if (all || !seen[km]) out.push(...mode);
  if (mr && (all || !seen[kmr])) out.push(mr);
  if (all) out.push(...(GUIDE_ROLES[info.role] || []));
  if (all || !seen.basic) out.push(...GUIDE_BASIC);
  if (mark) { seen[km] = 1; seen[kmr] = 1; seen.basic = 1; }
  return out.filter(s => !s.when || s.when(info)).map(s => ({ ...s, x: typeof s.x === 'function' ? s.x(info) : s.x, at: typeof s.at === 'function' ? s.at(info) : s.at }));
}

// ------------------------------------------------ the overlay

let ui = null, run = null;
function makeUi() {
  if (ui) return ui;
  const st = document.createElement('style');
  st.textContent = `
  #war-guide { position: fixed; inset: 0; z-index: 70; touch-action: none; user-select: none; -webkit-user-select: none; }
  #war-guide[hidden] { display: none; }
  #war-guide canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
  #wg-box { position: absolute; box-sizing: border-box; width: min(340px, calc(100vw - 16px)); padding: 8px 10px 6px; background: rgba(28,18,8,0.97);
    border: 2px solid #c08a10; border-radius: 4px; color: #f4ead2; font: 13px/1.5 G11, sans-serif; box-shadow: 0 2px 10px rgba(0,0,0,0.6); }
  #wg-box b { display: block; color: #ffd27a; font: 700 14px G11, sans-serif; margin-bottom: 2px; }
  #wg-box p { margin: 0; word-break: keep-all; }
  #wg-box .wg-foot { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  #wg-box .wg-n { flex: 1; color: #b8a888; font: 11px G9, sans-serif; }
  #wg-box button { font: 700 12px G11, monospace; padding: 3px 10px; color: #f4e2c0; background: #2a1606; border: 2px solid #5a4630; }
  #wg-box button.go { border-color: #ffd040; color: #ffd040; }
  #wg-box .wg-tap { color: #8a7a60; font: 10px G9, sans-serif; text-align: right; margin-top: 2px; }
  @media (max-height: 420px) { #wg-box { font-size: 12px; line-height: 1.4; padding: 6px 8px 4px; } #wg-box b { font-size: 13px; } }
  `;
  document.head.append(st);
  const el = document.createElement('div');
  el.id = 'war-guide';
  el.hidden = true;
  el.innerHTML = '<canvas></canvas><div id="wg-box"><b></b><p></p><div class="wg-foot"><span class="wg-n"></span><button class="wg-skip">건너뛰기</button><button class="wg-prev">이전</button><button class="wg-next go">다음</button></div><div class="wg-tap">화면을 눌러도 다음으로 넘어갑니다</div></div>';
  document.body.append(el);
  const box = el.querySelector('#wg-box');
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
  el.addEventListener('click', e => { e.stopPropagation(); if (!box.contains(e.target)) go(1); });
  box.querySelector('.wg-next').onclick = e => { e.stopPropagation(); go(1); };
  box.querySelector('.wg-prev').onclick = e => { e.stopPropagation(); go(-1); };
  box.querySelector('.wg-skip').onclick = e => { e.stopPropagation(); close(); };
  addEventListener('keydown', e => {
    if (!run) return;
    if (['Enter', ' ', 'ArrowRight'].includes(e.key)) go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  ui = { el, cv: el.querySelector('canvas'), box, title: box.querySelector('b'), text: box.querySelector('p'), n: box.querySelector('.wg-n'), prev: box.querySelector('.wg-prev'), next: box.querySelector('.wg-next') };
  return ui;
}

/**
 * Opens the walk. host: { targets(step) -> { holes: [{x, y, w, h}] (CSS pixels), cam: [x, y] | null }, cam(point | null),
 * prep(step), onClose() }. The holes are asked for every frame (the camera, a turned phone, a key that moved).
 */
export function openGuide(steps, host, o = {}) {
  if (!steps.length) return false;
  makeUi();
  run = { steps, host, i: 0, key: '', last: o.last || '닫기' };
  ui.el.hidden = false;
  show();
  if (!raf) raf = requestAnimationFrame(frame); // (one loop: opened again while open, it was a second loop, then a third …)
  return true;
}
export function guideOpen() { return !!run; }
export function closeGuide() { close(); }

function go(d) {
  if (!run) return;
  const i = run.i + d;
  if (i < 0) return;
  if (i >= run.steps.length) return close();
  run.i = i;
  show();
}
function show() {
  const s = run.steps[run.i];
  ui.title.textContent = s.t;
  ui.text.textContent = s.x;
  ui.n.textContent = `${run.i + 1} / ${run.steps.length}`;
  ui.prev.disabled = run.i === 0;
  ui.next.textContent = run.i === run.steps.length - 1 ? run.last : '다음';
  run.key = '';
  if (run.host.prep) run.host.prep(s);
}
function close() {
  if (!run) return;
  const h = run.host;
  run = null;
  ui.el.hidden = true;
  if (h.onClose) h.onClose();
}

/** Every frame while open: the dark with its holes, and the box beside them. */
let raf = 0;
function frame() {
  raf = 0;
  if (!run) return;
  raf = requestAnimationFrame(frame);
  const s = run.steps[run.i], vw = innerWidth, vh = innerHeight, dpr = devicePixelRatio || 1;
  let holes = [];
  try { holes = (run.host.targets(s) || []).filter(r => r && r.w > 1 && r.h > 1); } catch (e) { holes = []; }
  // Kept on the screen, a little room round each.
  holes = holes.map(r => {
    const x0 = Math.max(2, r.x - 6), y0 = Math.max(2, r.y - 6), x1 = Math.min(vw - 2, r.x + r.w + 6), y1 = Math.min(vh - 2, r.y + r.h + 6);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }).filter(r => r.w > 4 && r.h > 4);
  const key = vw + 'x' + vh + '|' + holes.map(r => [r.x, r.y, r.w, r.h].map(Math.round).join(',')).join(';');
  if (key === run.key) return;
  run.key = key;
  const cv = ui.cv;
  if (cv.width !== Math.round(vw * dpr) || cv.height !== Math.round(vh * dpr)) { cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, vw, vh);
  g.fillStyle = 'rgba(0,0,0,0.74)';
  g.fillRect(0, 0, vw, vh);
  const rr = r => { g.beginPath(); if (g.roundRect) g.roundRect(r.x, r.y, r.w, r.h, 6); else g.rect(r.x, r.y, r.w, r.h); };
  g.globalCompositeOperation = 'destination-out';
  for (const r of holes) { rr(r); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#ffd040';
  g.lineWidth = 2;
  for (const r of holes) { rr(r); g.stroke(); }
  place(holes, vw, vh);
}
/**
 * The box: under the holes, else over, else right, else left (narrower there if it must, down to 210 px), in the middle
 * when nothing is lit; when nothing fits, over the edge of the screen farthest from the lit place.
 */
function place(holes, vw, vh) {
  const b = ui.box, m = 8, gap = 10, full = Math.min(340, vw - 16);
  const size = w => { b.style.width = w + 'px'; return [b.offsetWidth, b.offsetHeight]; };
  let [bw, bh] = size(full), x, y;
  if (!holes.length) { x = (vw - bw) / 2; y = (vh - bh) / 2; }
  else {
    const H = holes.reduce((a, r) => ({ x0: Math.min(a.x0, r.x), y0: Math.min(a.y0, r.y), x1: Math.max(a.x1, r.x + r.w), y1: Math.max(a.y1, r.y + r.h) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    const cx = (H.x0 + H.x1) / 2, cy = (H.y0 + H.y1) / 2;
    const midX = () => Math.min(Math.max(m, cx - bw / 2), vw - m - bw), midY = () => Math.min(Math.max(m, cy - bh / 2), vh - m - bh);
    const roomR = vw - m - H.x1 - gap, roomL = H.x0 - gap - m;
    if (H.y1 + gap + bh <= vh - m) { x = midX(); y = H.y1 + gap; }
    else if (H.y0 - gap - bh >= m) { x = midX(); y = H.y0 - gap - bh; }
    else if (Math.max(roomR, roomL) >= 210) {
      const right = roomR >= roomL;
      [bw, bh] = size(Math.min(full, Math.floor(right ? roomR : roomL)));
      x = right ? H.x1 + gap : H.x0 - gap - bw;
      y = midY();
    } else { x = midX(); y = H.y0 > vh - H.y1 ? m : vh - m - bh; }
  }
  b.style.left = Math.round(Math.max(m, x)) + 'px';
  b.style.top = Math.round(Math.max(m, y)) + 'px';
}
