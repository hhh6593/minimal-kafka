// 무기의 마법 모션 (2026-12-08, tools/yeon_spellfx.py → assets/yspellfx/).
// (사용자 2026-12-08 "지금 모든 코디아이템이던 실제 장비던 마법 모션은 빠져있네 물론 원래 없는것도 있겠지만")
// 연의 무기 가운데 시전 클립을 따로 가진 것(외형 무기 다수, 몇몇 장비)은 마법을 쓸 때 발밑 마법진, 휘감는 기운 같은
// 효과(Spell, Spell_Back, FX 부품)를 함께 재생한다. 무기 그림을 뽑을 때 빛 부품으로 빠졌던 그 효과를 따로 뽑아,
// 시전 동작 동안 되풀이해 보인다: 몸 뒤 부품은 몸 아래, 앞 부품은 몸 위. 목검처럼 원래 효과가 없는 무기는 그대로.
// 한 몸에 그림 두 장(뒤, 앞)뿐이라 무한장의 많은 전투원에도 가볍다.

const DIRS = ['down', 'side', 'up'];
const SFX_MIN_MS = 360;
let idx = null, asked = false;
const pics = new Map();

function boot() {
  if (asked) return;
  asked = true;
  fetch('assets/yspellfx/index.json').then(r => (r.ok ? r.json() : null)).then(j => { idx = j; }).catch(() => {});
}

function picOf(file) {
  let im = pics.get(file);
  if (!im) {
    im = new Image();
    im.src = 'assets/yspellfx/' + file;
    pics.set(file, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}

/** The 마법 모션 of what a body wears (its look's variants: {weapon, shield, ...}), or null. */
export function spellFxOf(clsId, want) {
  boot();
  if (!idx || !want) return null;
  const by = idx.by[clsId];
  if (!by) return null;
  const p = (want.weapon !== undefined && by[want.weapon]) || (want.shield !== undefined && by[want.shield]);
  return p ? idx.items[p] || null : null;
}

/**
 * Plays a body's 마법 모션: side 0 (behind the body, called before the body is drawn) starts it when a cast pose begins
 * (b.poseT set anew) and draws its back part; side 1 (after the body) its front part. Its clip loops while the body casts
 * (SFX_MIN_MS at least), following the body, facing the way it faced at the start.
 */
export function drawSpellFx(g, b, fx, cast, dir, mirror, x, y, side, alpha = 1) {
  const now = performance.now();
  if (side === 0) {
    const pt = cast ? b.poseT || 0 : 0;
    if (fx && cast && (!b.spfx || pt > (b.spfxPT || 0) + 0.01)) {
      const d = fx.dirs[dir] ? dir : fx.dirs.down ? 'down' : Object.keys(fx.dirs)[0];
      if (d) b.spfx = { fx, at: now, dir: d, mirror: d === 'side' && mirror };
      if (window.__sfxLog) window.__sfxLog.push([b.cls && b.cls.id, fx.file]); // (검사용)
    }
    b.spfxPT = pt;
  }
  const s = b.spfx;
  if (!s) return;
  // 연의 시전 클립은 두세 장면(0.2초 남짓)을 시전하는 동안 되풀이한다: 시전 동작 동안, 적어도 SFX_MIN_MS는.
  const d = s.fx.dirs[s.dir], el = now - s.at, i = Math.floor(el / d[1]) % d[0];
  if ((!cast && el >= Math.max(SFX_MIN_MS, d[0] * d[1])) || s.fx !== fx) { if (side === 0) b.spfx = null; return; }
  if (!d[2 + side]) return;
  const im = picOf(s.fx.file);
  if (!im) return;
  const [w, h] = s.fx.cell, [fx0, fy0] = s.fx.foot, row = DIRS.indexOf(s.dir) * 2 + side;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(Math.round(x), Math.round(y));
  if (s.mirror) g.scale(-1, 1);
  g.drawImage(im, i * w, row * h, w, h, -fx0, -fy0, w, h);
  g.restore();
}

/** One frame of a 마법 모션 looped (the 코디 window's 「마법」 figure): t in ms. */
export function drawSpellFxLoop(g, fx, dir, t, side) {
  const d = fx && (fx.dirs[dir] || fx.dirs.down);
  if (!d || !d[2 + side]) return;
  const im = picOf(fx.file);
  if (!im) return;
  const [w, h] = fx.cell, [fx0, fy0] = fx.foot, row = DIRS.indexOf(fx.dirs[dir] ? dir : 'down') * 2 + side;
  const i = Math.floor(t / d[1]) % d[0];
  g.drawImage(im, i * w, row * h, w, h, -fx0, -fy0, w, h);
}
