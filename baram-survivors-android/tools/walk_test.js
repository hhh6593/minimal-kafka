// node tools/walk_test.js PORT OUT.json [ids...] (docs/9cha_rules.md "걷는 칸 점검"; TILES=0: the free walk): drive the hero through every hunting ground's open tiles (yhunt maps) and record where
// it is stuck. Two drivers per target: 'path' (the 4-way next tile of the shortest way, as an auto bot) and 'stick' (a slanted
// stick aimed at the way's tile 3 ahead, as a thumb on a diagonal road). Field emptied, hero kept alive, ?speed=6.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.argv[2] || 8891, OUT = process.argv[3] || 'walktest.json';
const ONLY = process.argv.slice(4);
const MODE = process.env.TILES === '0' ? false : true;
(async () => {
  const b = await chromium.launch({ args: ['--disable-gpu-vsync'] });
  const p = await b.newPage({ viewport: { width: 915, height: 412 } });
  const errs = [];
  p.on('pageerror', e => errs.push('ERR ' + e.message));
  await p.goto(`http://localhost:${PORT}/?all&speed=6`);
  await p.waitForSelector('#title:not([hidden])');
  await p.evaluate(m => localStorage.setItem('bs_settings', JSON.stringify({ autoPick: true, bgm: false, sfx: false, tiles: m })), MODE);
  await p.reload();
  await p.waitForSelector('#title:not([hidden])');
  await p.click('#start-btn');
  await p.click('.card >> nth=4');
  await p.waitForTimeout(500);
  const ids = await p.evaluate(async () => { const D = await import('/js/data.js'); const M = await (await fetch('/assets/manifest.json')).json(); return D.STAGES.filter(s => M.yhunt[s.id]).map(s => s.id); });
  const res = {};
  for (const id of ids) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    await p.evaluate(id => (async () => { const D = await import('/js/data.js'); window.__dbgHunt = {}; __start(4, D.STAGES.findIndex(s => s.id === id));
      clearInterval(window.__keep); window.__keep = setInterval(() => { const g = __game(); if (!g || g.over) return; g.player.hp = g.player.maxHp; g.player.inv = 5; g.dead = false; if (g.enemies.length) { __emptyField(); } g.bossDue = false; delete g.bossT; g.cleared = false; }, 30); })(), id);
    await p.waitForTimeout(2500);
    const r = await p.evaluate(async ({ id, nT }) => {
      const G = __game(), R = G.arena;
      if (!R) return { id, arena: false };
      const m = R.map, C = m.cols, W = R.walk, T = 48;
      // the seeded random targets: reachable tiles far apart
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const bfs = (sx, sy) => { const d = new Int32Array(C * m.rows).fill(-1), q = [sy * C + sx]; d[q[0]] = 0; for (let h = 0; h < q.length; h++) { const c = q[h], x = c % C, y = (c - x) / C; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * C + nx; if (nx >= 0 && ny >= 0 && nx < C && ny < m.rows && W[n] && d[n] < 0) { d[n] = d[c] + 1; q.push(n); } } } return d; };
      G.dummy = true; { __emptyField(); delete G.bossT; G.cleared = false; }
      const out = { id, tiles: 0, targets: 0, reached: 0, stuck: [] };
      const run = (mode, tx, ty, limit) => new Promise(done => {
        const d = bfs(tx, ty);
        let last = -1, lastT = G.t, t0 = G.t, r0 = performance.now();
        const guard = setInterval(() => { if (performance.now() - r0 > 60000 || G.over) { clearInterval(guard); window.__botInput = null; done({ at: [G.player.tx, G.player.ty], d: -2, over: G.over }); } }, 500);
        window.__botInput = () => {
          const pl = G.player; pl.hp = pl.maxHp; pl.inv = 1;
          if (G.enemies.length) { __emptyField(); delete G.bossT; G.cleared = false; }
          const here = pl.ty * C + pl.tx;
          if (here !== last) { last = here; lastT = G.t; out.tiles++; }
          if (pl.tx === tx && pl.ty === ty) { window.__botInput = null; clearInterval(guard); done('ok'); return [0, 0]; }
          if (G.t - lastT > 1.5 || G.t - t0 > limit) { window.__botInput = null; clearInterval(guard); done({ at: [pl.tx, pl.ty], d: d[here], px: [Math.round(pl.x), Math.round(pl.y)] }); return [0, 0]; }
          // the way: from here, each step to a neighbour one nearer
          let cx = pl.tx, cy = pl.ty, way = [];
          for (let k = 0; k < 3; k++) {
            const c = cy * C + cx; let best = null;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (cy + dy) * C + cx + dx; if (d[n] >= 0 && d[n] < d[c] && (!best || d[n] < best[2])) best = [cx + dx, cy + dy, d[n]]; }
            if (!best) break; cx = best[0]; cy = best[1]; way.push([cx, cy]);
          }
          if (!way.length) return [0, 0];
          if (mode === 'path') return [way[0][0] - pl.tx, way[0][1] - pl.ty];
          const [ax, ay] = way[way.length - 1];
          return [(ax * T + T / 2 - pl.x), (ay * T + T - 6 - pl.y)];
        };
      });
      const open = []; for (let i = 0; i < W.length; i++) if (W[i]) open.push(i);
      const d0 = bfs(G.player.tx, G.player.ty);
      for (let k = 0; k < nT && !G.over; k++) {
        const c = open[Math.floor(rnd() * open.length)]; if (d0[c] < 0) continue;
        const tx = c % C, ty = (c - tx) / C;
        for (const mode of ['stick', 'path']) {
          out.targets++;
          const from = [G.player.tx, G.player.ty];
          const r = await run(mode, tx, ty, 90);
          if (r === 'ok') out.reached++;
          else out.stuck.push({ mode, from, to: [tx, ty], ...r });
          if (r !== 'ok') { // put the hero at the target to go on
            G.player.x = tx * T + T / 2; G.player.y = ty * T + T - 6; G.player.stepping = false; G.player.tx = tx; G.player.ty = ty;
          }
        }
      }
      return out;
    }, { id, nT: 8 });
    res[id] = r;
    console.log(id, r.arena === false ? 'no arena' : `targets ${r.targets} reached ${r.reached} stuck ${r.stuck.length} ${JSON.stringify(r.stuck.slice(0, 4))}`);
    await p.evaluate(() => { const G = __game(); G.over = true; });
    await p.goto(`http://localhost:${PORT}/?all&speed=6`);
    await p.waitForSelector('#title:not([hidden])');
    await p.click('#start-btn');
    await p.click('.card >> nth=4');
    await p.waitForTimeout(300);
  }
  require('fs').writeFileSync(OUT, JSON.stringify(res, null, 1));
  console.log(errs.slice(0, 10).join('\n') || 'no errors');
  await b.close();
})();
