// 보스 무기 (레이드 개편 2차, 2026-12-19, 사용자 "명검의 주인이면 일본도 같은걸 나와서 휘두르고 그래야 하는거 아닌가"):
// 상위 레이드의 보스가 제 무기로 싸우는 모습. 세키로·원신·FF14·로아의 검 보스처럼 예비동작(칼을 뽑아 들어 올림) → 판정 0.5초 전 칼끝 번쩍임
// → 휘두름(잔상과 궤적) → 회복. 휘두름의 궤적 빛은 그 기믹이 실제로 때리는 칸 안에만 그린다(보이는 것 = 맞는 것: 칸을 하나씩 확인).
//
// 오타케마루: 연 원본의 세 명검(오타케마루 레이드의 날아다니는 명검 유닛 그림 y550225 무영도, y550226 멸화검, y550227 섬뢰)이 평소엔 몸 곁에
// 떠 있고, 시전하면 무영도가 손으로 날아와 쥐어진다(손 자리는 공격 줄의 세 장마다 잰 소매 끝: HANDS). 멸화검은 강타 대상에게 꽂히고,
// 섬뢰는 고리를 따라 돌고, 천검 난무는 칼비가 쐐기 칸에 내리꽂힌다. 그로기면 세 칼이 땅에 꽂힌다.
// 다른 상위 보스(피의 제단부터): 제 그림에 든 무기의 휘두름에 잔상과 원소 빛 궤적(맞는 칸 안), 시전 동안 원소 기운.
//
// 그림은 매 프레임 몇 장(칼 셋, 잔상 넷, 궤적 마디 열 남짓)뿐이고 칼 그림·빛 그림은 한 번 만들어 둔다. 화면 흔들림은 quake()로만.

let A = null;
const TAU = Math.PI * 2;
// 피의 제단 위의 레이드 (풍문의 레이드 구미호는 콜라보라 손대지 않음)
const UPPER = new Set(['raid_abyss', 'raid_otake', 'raid_choou', 'raid_vasuki', 'raid_jiju', 'raid_yongma', 'raid_suhwa', 'raid_cheongrin', 'raid_svarga', 'raid_amheuk', 'raid_asura', 'raid_sahyung']);

// 오타케마루 (y550224): 공격 줄(atk_down, 6) 세 장의 손 자리(칸 px). f0 선 자세(소매 끝), f1 두 팔을 벌림(손바닥), f2 두 팔을 머리 위로(주먹).
// [왼손(화면 왼쪽), 오른손]. tools: $S/raid2/c/hand_otake.png 5배 확대 격자에서 읽음.
const OTAKE = {
  row: 6,
  hands: [[[28, 110], [66, 110]], [[17, 89], [80, 89]], [[31, 47], [66, 47]]],
  // 칼 그림: 연 유닛 첫 장. grip = 손잡이 가운데, 칼날은 그림의 아래(+y)로
  swords: {
    katana: { id: 'y550225', grip: [12, 16], tip: 59, col: '200,170,255', el: 'wind' },
    fire: { id: 'y550226', grip: [16.5, 11], tip: 62, col: '255,120,40', el: 'fire' },
    bolt: { id: 'y550227', grip: [22, 16], tip: 58, col: '120,200,255', el: 'bolt' },
  },
  // 쉴 때 떠 있는 자리(칸 px, 발 기준이 아니라 칸 왼쪽 위 기준)와 기울기
  rest: { katana: [12, 104, 2.0], fire: [4, 62, 1.75], bolt: [93, 62, 1.39] },
};

const EL_FX = { fire: 'k_ab_fireburst', bolt: 'k_l_thunder', wind: 'h_ml_spark' };
const RAIN_FX = { fire: 'h_hit_fire', bolt: 'k_l_thunder', wind: 'h_ml_spark' };

function G() { return A.G(); }
function now() { return G().t; }
function st(b) {
  let s = b.bb;
  if (!s) s = b.bb = { ph: 'rest', t0: -9, castAt: 0, castT0: -9, sig: '', side: 1, a0: -Math.PI / 2, a1: 0, swT0: -9, swDur: 0.14, recTo: -9, held: -9, trail: [], fly: [], streaks: [], ghost: [], atkSeen: undefined, warnDone: 0 };
  return s;
}
const isOtake = b => b && b.m && b.m.id === 'y550224';
/** 이 보스에 무기 연출을 하는가: 상위 레이드의 보스(「쟁」의 월드 보스는 제 동작이 따로). */
function on(b) {
  if (window.__bbOff) return false; // (시험: 끄고 견주기)
  const g = G();
  return !!(b && b.kind === 'boss' && !b.wb && g && g.war && g.war.raid && g.stage && UPPER.has(g.stage.id));
}

// ---------------------------------------------------------------- 그림 (한 번 만들어 둠)
const pics = new Map();
/** 칼 그림: 연 유닛의 첫 장을 4배로 키운 것(점 그대로) + 빛(흐린 실루엣, 원소색) + 흰 실루엣(잔상).
 *  (2026-12-19 사용자 "끝날이 왜 다 잘려있지": 유닛 첫 장은 땅에 꽂힌 칼이라 칼끝이 평평하게 잘려 있다. 칼끝을 살린 그림(game.js
 *   wholeSwordPic, tools/boss_gear_assets.py whole_sword — 칸 크기와 손잡이 자리는 유닛 그대로)이 들어오면 그것으로 다시 만든다.) */
function swordPic(sw) {
  let p = pics.get(sw.id);
  const whole = A.wholeSwordPic && A.wholeSwordPic(sw.id);
  if (p && (p.whole || !whole)) return p;
  const r = A.unitPic(sw.id);
  if (!r) return null;
  const { u } = r, im = whole || r.im, [cw, ch] = u.cell, K = 4, pad = 6;
  const c = document.createElement('canvas');
  c.width = cw * K; c.height = ch * K;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(im, 0, 0, cw, ch, 0, 0, cw * K, ch * K);
  const glow = document.createElement('canvas');
  glow.width = (cw + pad * 2) * K / 2; glow.height = (ch + pad * 2) * K / 2;
  const gg = glow.getContext('2d');
  gg.filter = 'blur(3px)';
  gg.drawImage(c, pad * K / 2, pad * K / 2, cw * K / 2, ch * K / 2);
  gg.filter = 'none';
  gg.globalCompositeOperation = 'source-in';
  gg.fillStyle = `rgb(${sw.col})`;
  gg.fillRect(0, 0, glow.width, glow.height);
  const wh = document.createElement('canvas');
  wh.width = c.width; wh.height = c.height;
  const wg = wh.getContext('2d');
  wg.drawImage(c, 0, 0);
  wg.globalCompositeOperation = 'source-in';
  wg.fillStyle = '#fff';
  wg.fillRect(0, 0, wh.width, wh.height);
  const dkc = document.createElement('canvas');
  dkc.width = c.width; dkc.height = c.height;
  const dg = dkc.getContext('2d');
  dg.drawImage(c, 0, 0);
  dg.globalCompositeOperation = 'source-in';
  dg.fillStyle = 'rgb(40,24,70)';
  dg.fillRect(0, 0, dkc.width, dkc.height);
  p = { c, glow, wh, dk: dkc, K, cw, ch, pad, sw, whole: !!whole };
  pics.set(sw.id, p);
  return p;
}
/** 궤적 한 마디: 가운데가 희고 가장자리가 원소색으로 번지는, 양 끝이 가는 빛줄기(64×16). 색마다 한 장. */
function streakPic(col) {
  const k = 'st|' + col;
  let c = pics.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 64; c.height = 16;
  const g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 64, 0);
  lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.25, 'rgba(255,255,255,1)'); lg.addColorStop(0.75, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
  // 바깥 번짐(원소색), 안쪽 심(흰빛)
  g.fillStyle = `rgba(${col},0.55)`;
  g.beginPath(); g.ellipse(32, 8, 32, 7.5, 0, 0, TAU); g.fill();
  g.fillStyle = `rgba(${col},0.9)`;
  g.beginPath(); g.ellipse(32, 8, 30, 4.2, 0, 0, TAU); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(32, 8, 27, 1.8, 0, 0, TAU); g.fill();
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = lg;
  g.fillRect(0, 0, 64, 16);
  pics.set(k, c);
  return c;
}

// ---------------------------------------------------------------- 칼 그리기
/** 칼 하나: 손잡이(grip)를 (x, y)에, 칼날을 a 쪽(화면 각도: 0 오른쪽, π/2 아래)으로, k = 세상 px / 칸 px. */
function blade(ctx, p, x, y, a, k, alpha, o = {}) {
  if (!p || !(alpha > 0.01)) return;
  const sw = p.sw, gx = sw.grip[0], gy = sw.grip[1];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a - Math.PI / 2);
  ctx.imageSmoothingEnabled = true;
  if (o.glow > 0) {
    ctx.globalAlpha = alpha * Math.min(1, o.glow);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(p.glow, -(gx + p.pad) * k, -(gy + p.pad) * k, (p.cw + 2 * p.pad) * k, (p.ch + 2 * p.pad) * k);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = alpha * (o.ghost ? 0.5 : 1);
  if (o.ghost) ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(o.ghost || o.white ? p.wh : o.dark ? p.dk : p.c, -gx * k, -gy * k, p.cw * k, p.ch * k);
  if (o.flash > 0 && !o.ghost) {
    ctx.globalAlpha = alpha * Math.min(1, o.flash);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(p.wh, -gx * k, -gy * k, p.cw * k, p.ch * k);
  }
  ctx.restore();
}
/** 칼끝의 세상 자리. */
function tipOf(p, x, y, a, k) { const L = (p.sw.tip - p.sw.grip[1]) * k; return [x + Math.cos(a) * L, y + Math.sin(a) * L]; }

// ---------------------------------------------------------------- 몸의 줄 (오타케마루: 휘두르는 동안 공격 줄의 세 장을 제 박자로)
/** game.js yunitAnim: 이 보스의 줄과 장을 정할 때 [줄 이름, 장] 또는 null(평소대로). */
function pose(b) {
  if (!isOtake(b) || !on(b)) return null;
  const s = st(b), t = now();
  sync(b, s, t);
  const f = poseF(b, s, t);
  return f === null ? null : f;
}
function poseF(b, s, t) {
  if (downed(b, t)) return null;
  if (s.ph === 'raise') return 2;
  if (s.ph === 'swing') return t - s.swT0 < s.swDur * 0.35 ? 2 : 1;
  if (s.ph === 'recover') return t < s.recTo - 0.25 ? 1 : 0;
  return null;
}
const downed = (b, t) => (b.groggyT > t) || (b.rg && b.rg.until > t); // (그로기·무력화만: 공대의 짧은 기절기는 늘 걸려 있다)

// ---------------------------------------------------------------- 상태 (시간으로: 한 프레임에 여러 번 그려져도 같은 그림)
function sync(b, s, t) {
  // 평소의 칼질(공대원을 치는 것): atkAt이 바뀌면 짧은 휘두름
  if (b.atkAt !== s.atkSeen) {
    const was = s.atkSeen;
    s.atkSeen = b.atkAt;
    if (was !== undefined && b.atkAt !== undefined && t - b.atkAt < 0.1 && s.ph !== 'raise' && !(s.swT0 > t - 0.05)) {
      const tg = b.target || (G().aggro && G().aggro !== b ? G().aggro : null) || G().player;
      startSwing(b, s, t, tg ? Math.atan2(tg.y - 20 - (b.y - 60), tg.x - b.x) : Math.PI / 2, 0.16);
    }
  }
  if (s.ph === 'raise' && t >= s.castAt + 0.6 && !(s.swT0 > s.castT0)) s.ph = 'rest'; // (판정 없이 끝난 시전)
  if (s.ph === 'swing' && t >= s.swT0 + s.swDur) { s.ph = 'recover'; s.recTo = t + 0.5; }
  if (s.ph === 'recover' && t >= s.recTo) s.ph = s.castAt > t ? 'raise' : 'rest';
  if (s.ph === 'rest' && s.castAt > t) { s.ph = 'raise'; s.drawT0 = t; }
}
function startSwing(b, s, t, aim, dur = 0.14) {
  if (s.ph === 'rest') s.drawT0 = t; // (쉬던 칼이 손으로: 뽑기)
  const left = Math.cos(aim) < 0;
  s.side = left ? -1 : 1;
  s.ph = 'swing';
  s.swT0 = t;
  s.swDur = dur;
  s.held = t;
  s.a0 = left ? -Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35; // 머리 위에서
  let a1 = aim + s.side * 0.55; // 겨눈 쪽을 지나 조금 더
  if (left) { while (a1 > s.a0) a1 -= TAU; } else { while (a1 < s.a0) a1 += TAU; }
  s.a1 = a1;
  s.aim = aim;
}

// ---------------------------------------------------------------- raidmech가 부르는 것
/** 시전 시작: 칼을 뽑아 든다(오타케마루). 기믹 이름으로 어느 칼의 무엇인지. */
function onCast(b, def, m) {
  if (!on(b)) return;
  const s = st(b), t = now();
  s.castAt = m.at; s.castT0 = t; s.warnDone = 0;
  s.sig = def.name || '';
  s.kind = def.t;
  s.held = t;
  if (s.ph === 'rest') s.drawT0 = t;
  if (s.ph !== 'swing') s.ph = 'raise';
}
/** 기믹의 판정 순간(모든 기믹): 몸이 내려친다. 대상이 있는 기믹은 그 대상 쪽으로, 칼이 날아가는 기믹은 그 칼을. */
function onSwing(b, m) {
  if (!on(b)) return;
  const s = st(b), t = now(), name = (m.def && m.def.name) || '';
  let tg = m.tgt || (m.on && m.on[0]) || null;
  const aim = tg ? Math.atan2(tg.y - (b.y - 60), tg.x - b.x) : (m.spots && m.spots[0] ? Math.atan2((m.spots[0].y + 0.5) * A.TILE - (b.y - 60), (m.spots[0].x + 0.5) * A.TILE - b.x) : Math.PI / 2);
  if (m.kind !== 'zone') startSwing(b, s, t, aim, 0.16); // (장판은 strike에서 그 칸 쪽으로)
  if (!isOtake(b)) return;
  const P = OTAKE.swords;
  // 멸화검 내려베기: 불의 칼이 대상의 발밑으로 날아가 꽂힌다 (대상 = 맞는 몸)
  if (m.kind === 'buster' && tg && /멸화/.test(name)) launch(s, 'fire', b, tg.x, tg.y - 6, 0.2, 'plunge');
  // 삼명검 낙하(분담): 세 칼(과 무영도)이 금빛 원마다 내리꽂힌다
  if (m.kind === 'soak' && m.spots) m.spots.forEach((q, i) => launch(s, ['fire', 'bolt', 'katana', 'fire'][i % 4], b, (q.x + 0.5) * A.TILE, (q.y + 0.5) * A.TILE, 0.22 + i * 0.05, 'plunge'));
  // 뇌공신의 낙뢰(산개): 하늘로 든 칼끝에서 표식 받은 이에게 벼락 (맞는 몸 위에만)
  if (m.kind === 'spread' && m.on) for (const c of m.on) if (c && !c.dead && A.near(c.tx, c.ty)) A.addFx(EL_FX.bolt, c.x, c.y - 10, { scale: 1.6, must: true, mech: true });
  void P;
}
/** 장판이 떨어짐(raidmech strike): 그 칸 쪽으로 휘두르고, 궤적 빛은 그 칸 안에만. */
function onStrike(b, z) {
  if (!on(b) || !z || !z.tiles || !z.tiles.length) return;
  const s = st(b), t = now(), T = A.TILE;
  const geo = shapeOf(b, z);
  const aim = geo ? geo.aim : Math.PI / 2;
  startSwing(b, s, t, aim, geo && geo.line ? 0.12 : 0.15);
  if (!geo) return;
  const col = colOf(b);
  s.streaks.push({ t0: t, segs: geo.segs, col, life: 0.5 });
  if (s.streaks.length > 6) s.streaks.shift();
  if (!isOtake(b)) return;
  const name = s.sig;
  // 섬뢰: 번개의 칼이 고리를 따라 한 바퀴 (궤적 마디를 그대로 따라감)
  if (/섬뢰/.test(name) && geo.segs.length > 2 && liveKey(b, 'bolt')) s.fly.push({ k: liveKey(b, 'bolt'), path: geo.segs, t0: t, dur: 0.42, kind: 'path' });
  // 천검 난무: 쐐기 칸 몇 곳에 칼비 (떨어지는 자리는 모두 그 칸 안)
  if (/천검|난무/.test(name)) {
    const pick = z.tiles.filter((q, i) => i % Math.max(1, Math.floor(z.tiles.length / 5)) === 1).slice(0, 5);
    pick.forEach((q, i) => launch(s, ['katana', 'fire', 'bolt'][i % 3], b, (q[0] + 0.5) * T, (q[1] + 0.5) * T, 0.16 + i * 0.03, 'rain', true));
  }
  // 무영도 일섬: 돌진하는 몸의 잔상 (몸이 줄을 따라 뛴다: raidmech onFall → bossLeap)
  if (geo.line) s.ghost.push({ t0: t, x: b.x, y: b.y });
}

// 칼을 날림: from 보스(쉬던 자리) 또는 하늘 위, to (x, y). plunge: 꽂히고 원소 그림, rain: 하늘에서 수직으로
function launch(s, k, b, x, y, dur, kind, sky = false) {
  k = liveKey(b, k);
  if (!k) return;
  const P = swordPic(OTAKE.swords[k]);
  if (!P) return;
  s.fly.push({ k, x0: sky ? x - 30 : b.x + (k === 'bolt' ? 40 : -40), y0: sky ? y - 220 : b.y - 150, x1: x, y1: y, t0: now(), dur, kind, hit: false });
  if (s.fly.length > 12) s.fly.shift();
}

// ---------------------------------------------------------------- 맞는 칸의 꼴 → 궤적
/** 장판 칸을 보고 궤적 마디들을 정한다. 마디의 가운데는 모두 그 장판의 칸 위(z.set): 보이는 빛 = 맞는 칸. */
function shapeOf(b, z) {
  const T = A.TILE, tiles = z.tiles, n = tiles.length;
  if (z.dark || z.safe || n > 420) return null; // (일식·빛 하나: 휘두름이 아니라 어둠)
  let sx = 0, sy = 0;
  for (const q of tiles) { sx += q[0]; sy += q[1]; }
  const mx = sx / n, my = sy / n;
  let cxx = 0, cyy = 0, cxy = 0;
  for (const q of tiles) { const dx = q[0] - mx, dy = q[1] - my; cxx += dx * dx; cyy += dy * dy; cxy += dx * dy; }
  const tr = cxx + cyy, det = cxx * cyy - cxy * cxy, l1 = tr / 2 + Math.sqrt(Math.max(0, tr * tr / 4 - det)), l2 = tr - l1;
  const inZ = (x, y) => z.set.has(dk(Math.floor(x / T), Math.floor(y / T)));
  const segs = [];
  if (l1 > 6 * Math.max(0.5, l2)) {
    // 줄: 긴 축을 따라 한 줄기
    const ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy), c = Math.cos(ang), sn = Math.sin(ang);
    let lo = 1e9, hi = -1e9;
    for (const q of tiles) { const v = (q[0] - mx) * c + (q[1] - my) * sn; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const step = 1.1;
    for (let v = lo + 0.5; v <= hi - 0.5; v += step) {
      const x = (mx + c * v + 0.5) * T, y = (my + sn * v + 0.5) * T;
      if (inZ(x, y)) segs.push([x, y, ang, step * T * 1.25, v]);
    }
    const cx = (mx + 0.5) * T, cy = (my + 0.5) * T;
    return { line: true, segs, aim: Math.atan2(cy - b.y, cx - b.x) };
  }
  // 둥근 꼴(반쪽·쐐기·원·고리): 보스(또는 장판의 가운데) 둘레의 호
  const ox = z.cx !== undefined ? z.cx : b.tx, oy = z.cy !== undefined ? z.cy : b.ty;
  let dmin = 1e9, dmax = 0;
  const bins = new Uint8Array(36);
  for (const q of tiles) {
    const dx = q[0] - ox, dy = q[1] - oy, d = Math.hypot(dx, dy);
    dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
    if (d >= 0.8) bins[Math.floor(((Math.atan2(dy, dx) + TAU) % TAU) / TAU * 36) % 36] = 1;
  }
  let cnt = 0;
  for (const v of bins) cnt += v;
  if (!cnt) return null;
  const full = cnt >= 34;
  // 덮인 각의 가장 긴 이어짐 (둥글게)
  let best = 0, bs = 0;
  if (!full) for (let i = 0; i < 36; i++) { if (bins[i] && !bins[(i + 35) % 36]) { let L = 0; while (L < 36 && bins[(i + L) % 36]) L++; if (L > best) { best = L; bs = i; } } }
  const a0 = full ? Math.random() * TAU : (bs + 0.5) / 36 * TAU, span = full ? TAU * 0.92 : Math.max(0, (best - 1) / 36 * TAU);
  const R = dmin < 1.5 ? Math.max(1.5, dmax * 0.6) : (dmin + dmax) / 2;
  const segL = 1.0, N = Math.max(3, Math.ceil(span * R / segL));
  const sweepDir = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i <= N; i++) {
    const u = sweepDir > 0 ? i / N : 1 - i / N, a = a0 + span * u;
    const x = (ox + 0.5 + Math.cos(a) * R) * T, y = (oy + 0.5 + Math.sin(a) * R) * T;
    if (inZ(x, y)) segs.push([x, y, a + Math.PI / 2, span * R / N * T * 1.35, i / N]);
  }
  const am = a0 + span / 2;
  return { line: false, segs, aim: am };
}
const dk = (x, y) => (x + 1000) * 10000 + (y + 1000); // (raidmech·war.js dk와 같은 열쇠)
function colOf(b) {
  if (isOtake(b)) {
    const n = st(b).sig;
    return /멸화/.test(n) ? OTAKE.swords.fire.col : /섬뢰|뇌공/.test(n) ? OTAKE.swords.bolt.col : '230,200,255';
  }
  const m = G().mech;
  return (m && m.theme && m.theme.rgb) || '255,230,200';
}

// ---------------------------------------------------------------- 그리기: 몸과 함께 (game.js drawMonster의 연 유닛 갈래)
/**
 * back: 몸 뒤(쉬는 칼 둘, 뒤를 본 몸의 무영도), front: 몸 앞(쥔 칼, 잔상). x, y 발, s 몸의 실제 배율(crispHow 뒤), u 유닛, row·f 그린 장,
 * mirror 좌우 뒤집힘, alpha 몸의 알파(공대 위로 다시 그리는 흐린 몸이면 작다), tinted: 그림자 분신 같은 다른 빛깔의 몸(칼은 그리지 않음).
 */
const KEYS = ['katana', 'fire', 'bolt'];
/** 부서진 칼(에이전트 A '세 명검 부수기': b.swordsBroken[유닛 id])은 그 판 동안 보스 곁에도 없다. */
const broken = (b, k) => !!(b.swordsBroken && b.swordsBroken[OTAKE.swords[k].id]);
/** 손에 쥐는 칼: 소통련(무영도), 부서졌으면 켄묘렌, 대통련 순. 셋 다 부서지면 맨손(null). */
function heldKey(b) { for (const k of ['katana', 'bolt', 'fire']) if (!broken(b, k)) return k; return null; }
/** 날릴 칼: 그 칼이 부서졌으면 남은 칼로, 없으면 null. */
function liveKey(b, k) { if (b && !broken(b, k)) return k; for (const q of KEYS) if (b && !broken(b, q)) return q; return null; }
const facingUp = (u, row) => !!(u.anims && ((u.anims.idle_up && row === u.anims.idle_up.row) || (u.anims.walk_up && row === u.anims.walk_up.row)));
function drawBack(ctx, b, x, y, s, u, row, f, mirror, alpha, tinted) {
  if (tinted || alpha < 0.6 || !isOtake(b) || !on(b)) return; // (공대 위로 흐리게 다시 그리는 몸에는 칼을 다시 그리지 않음)
  const sd = st(b), t = now(), hk = heldKey(b), busy = row === OTAKE.row && !downed(b, t);
  sync(b, sd, t);
  for (const k of KEYS) if (k !== hk || (!busy && facingUp(u, row))) restSword(ctx, b, sd, k, x, y, s, u, alpha, t);
}
function drawFront(ctx, b, x, y, s, u, row, f, mirror, alpha, tinted) {
  if (alpha < 0.6 || !on(b)) return;
  const sd = st(b), t = now();
  if (!isOtake(b)) { if (!tinted) genericFront(ctx, b, sd, x, y, s, u, row, f, mirror, alpha, t); return; }
  sync(b, sd, t);
  const busy = row === OTAKE.row && !downed(b, t);
  const hk = heldKey(b);
  if (!hk) return;
  if (!busy) {
    if (tinted) return;
    if (!facingUp(u, row)) restSword(ctx, b, sd, hk, x, y, s, u, alpha, t);
    return;
  }
  // 쥔 칼(소통련): 그 장의 손에. 쥔 손은 휘두르는 쪽(머리 위면 두 손 가운데)
  const P = swordPic(OTAKE.swords[hk]);
  if (!P) return;
  const fx = u.foot[0], fy = u.foot[1], H = OTAKE.hands[Math.min(2, f)] || OTAKE.hands[0];
  const side = sd.side || 1, mi = mirror ? -1 : 1;
  let hx, hy;
  if (f === 2) { hx = (H[0][0] + H[1][0]) / 2; hy = (H[0][1] + H[1][1]) / 2; }
  else { const hh = H[(side * mi) < 0 ? 0 : 1]; hx = hh[0]; hy = hh[1]; }
  let wx = x + (hx - fx) * s * mi, wy = y + (hy - fy) * s;
  let ang = swordAngle(sd, t, f);
  const k = s;
  // 그림자 분신: 같은 자세의 검은 칼 (분신의 줄도 칼로 긋는다)
  if (tinted) { blade(ctx, P, wx, wy, ang, k, alpha * 0.9, { dark: true }); return; }
  // 뽑기: 몸 곁에 떠 있던 무영도가 0.16초에 손으로 날아와 쥐어지고, 쥐는 순간 흰빛
  const dEl = t - (sd.drawT0 ?? -9);
  if (dEl >= 0 && dEl < 0.16) {
    const [rx, ry, ra] = OTAKE.rest[hk], u2 = dEl / 0.16, e = u2 * u2 * (3 - 2 * u2);
    const sx0 = x + (rx - fx) * s, sy0 = y + (ry - fy) * s;
    wx = sx0 + (wx - sx0) * e; wy = sy0 + (wy - sy0) * e;
    let da = ang - ra; da = Math.atan2(Math.sin(da), Math.cos(da)); ang = ra + da * e;
  }
  const gleam = dEl >= 0.12 && dEl < 0.32 ? 1 - (dEl - 0.12) / 0.2 : 0;
  // 시전 중 기운: 원소 빛이 칼날에 차오르고, 판정 0.5초 전 번쩍
  const charging = sd.ph === 'raise' && sd.castAt > t;
  const left = sd.castAt - t, warn = charging && left < 0.5 ? 1 - left / 0.5 : 0;
  const glowK = charging ? 0.35 + 0.5 * Math.min(1, (t - sd.castT0) / Math.max(0.5, sd.castAt - sd.castT0)) + 0.25 * Math.sin(t * 18) : sd.ph === 'swing' ? 1 : 0;
  // 잔상: 휘두름의 지난 각 셋
  if (sd.ph === 'swing' || (sd.ph === 'recover' && t - sd.swT0 < sd.swDur + 0.12)) {
    for (let i = 1; i <= 4; i++) {
      const tt = Math.max(sd.swT0, t - i * 0.03), a = swordAngle(sd, tt, 1);
      blade(ctx, P, wx, wy, a, k, alpha * (0.5 - i * 0.1), { ghost: true });
    }
  }
  blade(ctx, P, wx, wy, ang, k, alpha, { glow: Math.max(glowK, gleam), flash: Math.max(gleam, warn > 0 ? warn : sd.ph === 'swing' ? 0.6 : 0) });
  // 칼끝 번쩍임(세키로의 발도 직전처럼): 판정 0.5초 전, 한 번
  if (warn > 0 && alpha > 0.5 && !A.calm()) {
    const [tx, ty] = tipOf(P, wx, wy, ang, k);
    A.drawFx('h_ml_spark', tx, ty, Math.min(0.5, 0.5 - left), 1.1, 0, 'mid', false, false, null);
  }
  // 섬뢰·뇌공신을 모으는 동안 칼끝에 번개
  if (charging && /섬뢰|뇌공|삼명검|결계/.test(sd.sig) && alpha > 0.5) {
    const [tx, ty] = tipOf(P, wx, wy, ang, k);
    A.drawFx('k_l_thunder', tx, ty, t - sd.castT0, 0.9, 0, 'mid', true, false, null);
  }
}
/** 휘두름의 각(시간으로). f: 지금의 장(머리 위면 위로). */
function swordAngle(sd, t, f) {
  if (sd.ph === 'raise') return -Math.PI / 2 + (sd.side || 1) * (0.25 + 0.06 * Math.sin(t * 5)); // 머리 위, 살짝 뒤로
  if (sd.ph === 'swing') {
    const u = Math.min(1, Math.max(0, (t - sd.swT0) / sd.swDur)), e = 1 - (1 - u) * (1 - u) * (1 - u);
    return sd.a0 + (sd.a1 - sd.a0) * e;
  }
  if (sd.ph === 'recover') {
    if (f === 0) return Math.PI / 2 + (sd.side || 1) * -0.35; // 내려 든 칼
    return sd.a1;
  }
  return f === 2 ? -Math.PI / 2 : Math.PI / 2;
}
/** 쉬는 칼: 몸 곁에 떠서 천천히 오르내림. 날아간 칼(fly)이면 그동안은 없음. 그로기면 땅에 꽂힘. */
function restSword(ctx, b, sd, k, x, y, s, u, alpha, t) {
  if (broken(b, k)) return;
  if (sd.fly.some(o => o.k === k && t < o.t0 + o.dur + 0.5)) return;
  // 권속으로 나온 칼(날아다니는 명검)이 살아 있으면 그 칼은 거기에
  if (addOut(OTAKE.swords[k].id)) return;
  const P = swordPic(OTAKE.swords[k]);
  if (!P) return;
  const [rx, ry, ra] = OTAKE.rest[k], fx = u.foot[0], fy = u.foot[1];
  let wx = x + (rx - fx) * s, wy = y + (ry - fy) * s, a = ra;
  if (downed(b, t)) {
    // 그로기: 칼이 땅에 꽂힘 (몸 둘레 발치, 칼날이 아래로 조금 기울어)
    // (발치 앞에 부채꼴로 셋: 칼끝이 발 높이에 닿게 손잡이를 위로)
    const i = k === 'fire' ? 0 : k === 'katana' ? 1 : 2, P0 = swordPic(OTAKE.swords[k]), L = P0 ? (P0.sw.tip - P0.sw.grip[1]) * s * 0.95 : 80;
    a = Math.PI / 2 + (i - 1) * 0.22;
    wx = x + (i - 1) * 26 * s - Math.cos(a) * L; wy = y + 10 - Math.sin(a) * L;
  } else {
    wy += Math.sin(t * 2.2 + rx) * 3;
    a += Math.sin(t * 1.6 + ry) * 0.08;
    if (sd.ph === 'raise' && /삼명검|천검|명검|결계|낙하/.test(sd.sig)) {
      // 세 칼을 부르는 시전: 몸 둘레를 돈다
      const i = k === 'fire' ? 0 : 1, oa = t * 4 + i * Math.PI, R = 44 * s * 0.6;
      wx = x + Math.cos(oa) * R; wy = y - 60 * s * 0.5 + Math.sin(oa) * R * 0.45; a = oa + Math.PI / 2;
    }
  }
  const glow = sd.ph === 'raise' ? 0.6 + 0.3 * Math.sin(t * 9 + rx) : 0; // (쉬는 동안은 빛 없이: 한 장이라도 덜)
  blade(ctx, P, wx, wy, a, s * 0.95, alpha, { glow });
}
// 날아다니는 명검(권속)이 지금 살아 있는가: 몇 프레임에 한 번 셈
let addMemo = { t: -9, ids: new Set() };
function addOut(id) {
  const t = now();
  if (t - addMemo.t > 0.5) {
    addMemo = { t, ids: new Set() };
    for (const e of G().enemies) if (e.hp > 0 && !e.dead && e.m && e.kind !== 'boss') addMemo.ids.add(e.m.id);
  }
  return addMemo.ids.has(id);
}

// 다른 상위 보스: 제 그림의 무기 휘두름에 잔상 셋(그 장의 흰 실루엣을 원소색 빛으로), 시전 동안 몸에 원소 기운이 차오름
function genericFront(ctx, b, sd, x, y, s, u, row, f, mirror, alpha, t) {
  sync(b, sd, t);
  if (alpha < 0.5) return;
  const swing = sd.ph === 'swing' || (sd.ph === 'recover' && t - sd.swT0 < 0.3);
  if (swing && A.ghostFrame) {
    const el = t - sd.swT0, k = Math.max(0, 1 - el / 0.3);
    // 잔상: 몸이 휘두른 쪽 반대로 조금씩 밀린 흰 실루엣 둘 (원소빛)
    for (let i = 1; i <= 2; i++) A.ghostFrame(b, x - Math.cos(sd.aim || 0) * 6 * i, y - Math.sin(sd.aim || 0) * 3 * i, s, row, f, mirror, 0.22 * k / i, colOf(b));
  }
}

// ---------------------------------------------------------------- 그리기: 몸 위 (궤적, 날아가는 칼, 잔상) — game.js가 RaidMech.drawOver 뒤에
function over(ctx) {
  const g = G();
  if (!g || !g.war || !g.war.raid) return;
  const b = g.enemies.find(e => e.kind === 'boss' && e.bb);
  if (!b || !on(b)) return;
  const s = b.bb, t = now(), calm = A.calm();
  // 궤적 빛: 마디마다 앞에서부터 차례로 켜지고 사라진다 (마디 가운데는 모두 맞는 칸)
  s.streaks = s.streaks.filter(o => t < o.t0 + o.life);
  for (const o of s.streaks) {
    const pic = streakPic(o.col), el = t - o.t0, n = o.segs.length;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < n; i++) {
      const [x, y, a, len] = o.segs[i], on0 = (i / Math.max(1, n)) * 0.12, e = el - on0;
      if (e < 0) continue;
      const fade = Math.max(0, 1 - e / (o.life - on0)), head = e < 0.05 ? 1.5 : 1;
      ctx.globalAlpha = fade * (calm ? 0.55 : 0.95);
      ctx.translate(x, y); ctx.rotate(a);
      const w = len, h = 22 * head * (0.6 + 0.4 * fade);
      ctx.drawImage(pic, -w / 2, -h / 2, w, h);
      ctx.rotate(-a); ctx.translate(-x, -y);
    }
    ctx.restore();
  }
  // 날아가는 칼
  s.fly = s.fly.filter(o => t < o.t0 + o.dur + 0.6);
  for (const o of s.fly) {
    const P = swordPic(OTAKE.swords[o.k]);
    if (!P) continue;
    const el = t - o.t0, u = Math.min(1, el / o.dur), k = b.scale || 1.8;
    if (o.kind === 'path') {
      // 고리를 따라 도는 칼: 궤적 마디를 따라감, 칼날은 도는 쪽으로
      const segs = o.path, i = Math.min(segs.length - 1, Math.floor(u * segs.length)), q = segs[i];
      if (u < 1) {
        for (let j = 1; j <= 3; j++) { const qq = segs[Math.max(0, i - j)]; blade(ctx, P, qq[0], qq[1], qq[2], k * 0.9, 0.4 - j * 0.1, { ghost: true }); }
        blade(ctx, P, q[0], q[1], q[2], k * 0.9, 1, { glow: 1 });
        if (!o.zap || t - o.zap > 0.08) { o.zap = t; if (A.near(Math.floor(q[0] / A.TILE), Math.floor(q[1] / A.TILE))) A.addFx(EL_FX.bolt, q[0], q[1], { scale: 0.8, mech: true }); }
      }
      continue;
    }
    const x = o.x0 + (o.x1 - o.x0) * u, yy = o.y0 + (o.y1 - o.y0) * u * u, a = o.kind === 'rain' ? Math.PI / 2 - 0.12 : Math.atan2(o.y1 - o.y0, o.x1 - o.x0);
    if (u < 1) {
      for (let j = 1; j <= 3; j++) { const uu = Math.max(0, u - j * 0.08); blade(ctx, P, o.x0 + (o.x1 - o.x0) * uu, o.y0 + (o.y1 - o.y0) * uu * uu, a, k * 0.95, 0.35 - j * 0.08, { ghost: true }); }
      // 칼끝이 닿는 자리 = 맞는 자리: 손잡이를 거꾸로 잡아 칼끝이 (x1, y1)에 오게
      const L = (P.sw.tip - P.sw.grip[1]) * k * 0.95;
      blade(ctx, P, x - Math.cos(a) * L, yy - Math.sin(a) * L, a, k * 0.95, 1, { glow: 0.9 });
    } else {
      if (!o.hit) {
        o.hit = true;
        const el2 = OTAKE.swords[o.k].el;
        if (EL_FX[el2] && A.near(Math.floor(o.x1 / A.TILE), Math.floor(o.y1 / A.TILE))) A.addFx(o.kind === 'rain' ? RAIN_FX[el2] : EL_FX[el2], o.x1, o.y1, { scale: o.kind === 'rain' ? 0.75 : 0.8, must: o.kind !== 'rain', mech: true }); // (칼비는 한 칸 크기: 그 칸이 맞는 칸)
      }
      // 꽂힌 칼: 칼날의 반이 땅에 묻힌 채 잠깐 (사라지며)
      const fade = Math.max(0, 1 - (el - o.dur) / 0.6), L = (P.sw.tip - P.sw.grip[1]) * k * 0.95 * 0.6;
      blade(ctx, P, o.x1 - Math.cos(a) * L, o.y1 - Math.sin(a) * L, a, k * 0.95, fade, { glow: fade * 0.5 });
    }
  }
  // 돌진의 잔상: 몸이 지나간 자리에 흐린 흰 몸 (0.35초)
  s.ghost = s.ghost.filter(o => t < o.t0 + 0.4);
  if (A.ghostFrame && !calm) for (const o of s.ghost) {
    const k = 1 - (t - o.t0) / 0.4, dx = b.x - o.x, dy = b.y - o.y;
    for (let i = 1; i <= 3; i++) A.ghostFrame(b, o.x + dx * (i / 4), o.y + dy * (i / 4), b.scale, null, null, false, 0.28 * k, '230,200,255');
  }
}

export function initBossBlade(api) {
  A = api;
  return { on, pose, onCast, onSwing, onStrike, drawBack, drawFront, over, UPPER, isOtake };
}
