// 콜라보 무기 전용 기술의 그림 (2026-12-10, 사용자 "전용스킬 이펙트도 마찬가지고": 원작 기술 모양대로).
// 연의 이펙트를 물들여 쓰지 않고 캔버스 선과 면으로 직접 그림. 하나에 선 수십 개 남짓, 동시에 12개까지 (렉 없게).
//  water     물의 호흡 일의 형: 앞을 가로로 쓸고 가는 푸른 물결 띠, 바깥 가장자리에 흰 물보라 말림, 물방울
//  thunder   벽력일섬: 돌진한 길을 따라 꺾이며 번쩍이는 노란 벼락과 곧은 잔상
//  beast     짐승의 호흡: 맞은 적 위로 엇갈려 긋는 톱니 모양 두 줄
//  windscar  바람의 상처: 땅을 찢으며 앞으로 뻗는 금빛 바람 줄기 다섯
//  getsuga   월아천충: 앞으로 날아가며 커지는 푸르스름한 흰 초승달
//  blackflash 흑섬: 맞은 자리에서 사방으로 터지는 검은 번개, 붉은 테
//  fuuma     풍마수리검: 날개 넷 수리검이 돌며 날아갔다 돌아옴
const TILE = 48;
const LIFE = { water: 0.5, thunder: 0.45, beast: 0.4, windscar: 0.6, getsuga: 0.55, blackflash: 0.45, fuuma: 0.7 };
const rnd = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function sigFxAdd(G, kind, o) {
  if (!LIFE[kind]) return false;
  const L = G.sigFx || (G.sigFx = []);
  if (L.length >= 12) L.shift();
  L.push({ kind, t0: G.t, life: LIFE[kind], seed: Math.random() * 1000, ...o });
  return true;
}

export function sigFxDraw(ctx, G) {
  const L = G.sigFx;
  if (!L || !L.length) return;
  G.sigFx = L.filter(f => G.t - f.t0 < f.life);
  ctx.save();
  for (const f of G.sigFx) {
    const age = G.t - f.t0, u = age / f.life;
    if (f.on && f.on.hp > 0) { f.x = f.on.x; f.y = f.on.y; }
    DRAW[f.kind](ctx, f, age, u);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// 두 겹 선 (바깥 색 굵게, 안 흰 심 가늘게)
function stroke2(ctx, pts, w, col, core, a) {
  for (const [lw, c, al] of [[w, col, 0.7 * a], [w * 0.4, core, a]]) {
    ctx.globalAlpha = al; ctx.strokeStyle = rgb(c); ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
}
// 꺾인 번개 한 줄 (a→b, n마디, 흔들림 amp)
function bolt(x0, y0, x1, y1, n, amp, s) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, pts = [[x0, y0]];
  for (let j = 1; j < n; j++) { const f = j / n, o = (rnd(s, j) - 0.5) * 2 * amp; pts.push([x0 + dx * f + nx * o, y0 + dy * f + ny * o]); }
  pts.push([x1, y1]);
  return pts;
}

const DRAW = {
  water(ctx, f, age, u) {
    // 물결 띠: 머리가 한쪽에서 반대쪽으로 쓸고 가고, 꼬리는 가늘게 따라옴
    const R = f.r * TILE * 0.75, cx = f.x, cy = f.y - 18, sweep = 1.25, head = f.ang - sweep + 2 * sweep * Math.min(1, u / 0.6);
    const tail = Math.max(f.ang - sweep, head - 1.7), fade = Math.min(1, (1 - u) / 0.35);
    ctx.globalCompositeOperation = 'source-over';
    const seg = 16;
    for (let j = 0; j < seg; j++) {
      const a0 = tail + ((head - tail) * j) / seg, a1 = tail + ((head - tail) * (j + 1)) / seg, k = (j + 1) / seg;
      const w = (5 + 19 * k) * fade;
      ctx.globalAlpha = 0.85 * fade;
      ctx.strokeStyle = rgb([28, 86, 196]); ctx.lineWidth = w;
      ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.7, 0, a0, a1 + 0.02); ctx.stroke();
      ctx.strokeStyle = rgb([96, 176, 255]); ctx.lineWidth = w * 0.45;
      ctx.beginPath(); ctx.ellipse(cx, cy, R + w * 0.18, (R + w * 0.18) * 0.7, 0, a0, a1 + 0.02); ctx.stroke();
    }
    // 바깥 가장자리 흰 물보라 말림 (작은 갈고리 꼴)
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    for (let j = 0; j < 7; j++) {
      const a = tail + ((head - tail) * (j + 0.5)) / 7, rr = R + 9 * fade, px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.7;
      ctx.globalAlpha = 0.9 * fade;
      ctx.beginPath(); ctx.arc(px, py, 3.5, a + 0.4, a + 0.4 + Math.PI * 1.4); ctx.stroke();
    }
    // 물방울
    ctx.fillStyle = rgb([200, 230, 255]);
    for (let j = 0; j < 10; j++) {
      const a = tail + (head - tail) * rnd(f.seed, j), rr = R + (8 + 26 * u) * rnd(f.seed, j + 20);
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillRect(cx + Math.cos(a) * rr - 1.5, cy + Math.sin(a) * rr * 0.7 - 1.5 + 20 * u * u, 3, 3);
    }
  },
  thunder(ctx, f, age, u) {
    // 돌진한 길: 곧은 잔상 + 0.05초마다 바뀌는 꺾인 벼락 둘, 가지
    const fade = Math.min(1, (1 - u) / 0.5), tick = Math.floor(age / 0.05), y0 = f.y0 - 20, y1 = f.y1 - 20;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = rgb([255, 214, 40]); ctx.lineWidth = 10 * fade;
    ctx.beginPath(); ctx.moveTo(f.x0, y0); ctx.lineTo(f.x1, y1); ctx.stroke();
    ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = rgb([255, 250, 220]); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(f.x0, y0); ctx.lineTo(f.x1, y1); ctx.stroke();
    const d = Math.hypot(f.x1 - f.x0, y1 - y0), n = Math.max(4, Math.round(d / 16));
    for (let b = 0; b < 2; b++) {
      const pts = bolt(f.x0, y0, f.x1, y1, n, 14, tick * 3 + b + f.seed);
      stroke2(ctx, pts, 6, [255, 200, 30], [255, 255, 235], fade);
      for (let j = 1; j < pts.length - 1; j += 2) {
        if (rnd(tick + j, b + 7) < 0.5) continue;
        const [px, py] = pts[j], a = rnd(tick, j + b) * Math.PI * 2, l = 10 + 14 * rnd(j, tick);
        stroke2(ctx, bolt(px, py, px + Math.cos(a) * l, py + Math.sin(a) * l, 3, 4, tick + j), 3, [255, 200, 30], [255, 255, 235], fade * 0.9);
      }
    }
  },
  beast(ctx, f, age, u) {
    // 엇갈린 톱니 두 줄: 하나씩 그어지고 (0.12초), 남았다가 사라짐
    ctx.globalCompositeOperation = 'source-over';
    const cx = f.x, cy = f.y - 20, len = 58;
    for (let s = 0; s < 2; s++) {
      const st = (age - s * 0.08) / 0.12;
      if (st <= 0) continue;
      const g = Math.min(1, st), fade = Math.min(1, (1 - u) / 0.4), a = f.ang + (s ? 0.55 : -0.55) + Math.PI / 2;
      const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, pts = [];
      const n = 10;
      for (let j = 0; j <= n * g; j++) {
        const t = j / n - 0.5, o = (j % 2 ? 6 : -3);
        pts.push([cx + ux * len * t + nx * o, cy + uy * len * t + ny * o]);
      }
      if (pts.length < 2) continue;
      stroke2(ctx, pts, 9, [60, 72, 110], [230, 236, 255], fade);
    }
  },
  windscar(ctx, f, age, u) {
    // 바람 줄기 다섯: 발밑에서 앞으로 뻗고 (0.25초), 물결치며 흐려짐
    ctx.globalCompositeOperation = 'lighter';
    const ux = Math.cos(f.ang), uy = Math.sin(f.ang), nx = -uy, ny = ux, reach = f.len * TILE * Math.min(1, age / 0.25);
    const fade = Math.min(1, (1 - u) / 0.4);
    for (let s = 0; s < 5; s++) {
      const off = (s - 2) * f.w * TILE * 0.22, pts = [];
      for (let d = 0; d <= reach; d += 10) {
        const wob = Math.sin(d * 0.05 + s * 1.7 + age * 18) * (5 + d * 0.03) + off * (0.3 + 0.7 * d / (f.len * TILE));
        pts.push([f.x + ux * d + nx * wob, f.y - 8 + uy * d + ny * wob]);
      }
      if (pts.length > 1) stroke2(ctx, pts, s === 2 ? 9 : 6, [255, 196, 40], [255, 252, 220], fade * (s === 2 ? 1 : 0.85));
    }
  },
  getsuga(ctx, f, age, u) {
    // 초승달이 앞으로 날아가며 커짐, 뒤로 옅은 잔상 둘
    ctx.globalCompositeOperation = 'source-over';
    const fly = f.len * TILE * Math.min(1, u / 0.85), fade = Math.min(1, (1 - u) / 0.25, age / 0.05);
    for (let g = 2; g >= 0; g--) {
      const d = Math.max(0, fly - g * 22), R = (40 + 40 * (d / (f.len * TILE))), x = f.x + Math.cos(f.ang) * d, y = f.y - 20 + Math.sin(f.ang) * d;
      const al = fade * (g ? 0.3 / g : 1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.ang);
      // 바깥 원에서 안쪽으로 밀린 원을 뺀 꼴 (앞으로 볼록)
      for (const [col, k, a2] of [[[40, 110, 230], 1.15, 0.6], [[150, 205, 255], 1, 0.9], [[255, 255, 255], 0.8, 1]]) {
        ctx.globalAlpha = al * a2; ctx.fillStyle = rgb(col);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.42 * k, R * k, 0, -Math.PI / 2, Math.PI / 2);
        ctx.ellipse(-R * 0.12, 0, R * 0.3 * k, R * 0.9 * k, 0, Math.PI / 2, -Math.PI / 2, true);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  blackflash(ctx, f, age, u) {
    // 검은 번개 여섯 갈래가 맞은 자리에서 터짐: 붉은 테(밝게 더하기) 위에 검은 심(덮어 그리기)
    const fade = Math.min(1, (1 - u) / 0.45), tick = Math.floor(age / 0.06), cx = f.x, cy = f.y - 20;
    const reach = (22 + 40 * Math.min(1, age / 0.12));
    const all = [];
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2 + rnd(f.seed, b) * 0.8;
      all.push(bolt(cx, cy, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.8, 5, 7, tick * 5 + b + f.seed));
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const pts of all) { ctx.globalAlpha = 0.8 * fade; ctx.strokeStyle = rgb([230, 20, 40]); ctx.lineWidth = 8; ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    for (const pts of all) { ctx.globalAlpha = fade; ctx.strokeStyle = rgb([10, 4, 8]); ctx.lineWidth = 3.5; ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    // 한가운데 검은 번쩍임
    ctx.globalAlpha = fade * Math.max(0, 1 - age / 0.2); ctx.fillStyle = rgb([10, 0, 6]);
    ctx.beginPath(); ctx.arc(cx, cy, 10 + 10 * Math.min(1, age / 0.1), 0, Math.PI * 2); ctx.fill();
  },
  fuuma(ctx, f, age, u) {
    // 날아갔다 돌아오는 수리검 (반원을 그리며), 빠르게 돎
    const R = f.r * TILE, ph = u * Math.PI * 2, sx = f.on0 ? f.on0.x : f.x, sy = (f.on0 ? f.on0.y : f.y) - 20;
    const out = Math.sin(u * Math.PI) * R, side = Math.sin(ph) * R * 0.35;
    const x = sx + Math.cos(f.ang) * out - Math.sin(f.ang) * side, y = sy + Math.sin(f.ang) * out + Math.cos(f.ang) * side;
    const spin = age * 28, r = 21;
    ctx.globalCompositeOperation = 'source-over';
    // 바람 잔상 고리
    ctx.globalAlpha = 0.35; ctx.strokeStyle = rgb([220, 228, 245]); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 3, spin, spin + 4); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    for (let b = 0; b < 4; b++) {
      ctx.rotate(Math.PI / 2);
      ctx.globalAlpha = 1; ctx.fillStyle = rgb([24, 22, 30]);
      ctx.beginPath(); ctx.moveTo(-3, -3); ctx.quadraticCurveTo(r * 0.4, -r * 0.55, r + 1, -r * 0.2); ctx.lineTo(r * 0.3, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgb([196, 204, 222]);
      ctx.beginPath(); ctx.moveTo(-1, -2); ctx.quadraticCurveTo(r * 0.4, -r * 0.45, r - 1, -r * 0.18); ctx.lineTo(r * 0.3, 1.5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = rgb([24, 22, 30]); ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgb([120, 90, 50]); ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
};
