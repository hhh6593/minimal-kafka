// 무기와 옷의 마법 모션 (2026-12-08, tools/yeon_spellfx.py → assets/yspellfx/).
// (사용자 2026-12-08 "지금 모든 코디아이템이던 실제 장비던 마법 모션은 빠져있네 물론 원래 없는것도 있겠지만")
// 연의 무기 가운데 시전 클립을 따로 가진 것(외형 무기 다수, 몇몇 장비)은 마법을 쓸 때 발밑 마법진, 휘감는 기운 같은
// 효과(Spell, Spell_Back, FX 부품)를 함께 재생한다. 무기 그림을 뽑을 때 빛 부품으로 빠졌던 그 효과를 따로 뽑아,
// 시전 동작 동안 되풀이해 보인다: 몸 뒤 부품은 몸 아래, 앞 부품은 몸 위. 목검처럼 원래 효과가 없는 무기는 그대로.
// 무기만이 아니다: 방패, 망토(아란 망토 …), 모자(정관장 활기력 삿갓)도 제 효과를 두고, 여럿을 입으면 함께 재생한다.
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

const KINDS = ['weapon', 'shield', 'cape', 'helmet', 'armor', 'face'];
const listOf = new WeakMap();
/** The 마법 모션s of what a body wears (its look's variants: {weapon, shield, cape, ...}): a list kept per look (the same
 *  list while the look stays), or null. */
export function spellFxOf(clsId, want) {
  boot();
  if (!idx || !want) return null;
  if (listOf.has(want)) return listOf.get(want);
  const by = idx.by[clsId];
  let out = null;
  if (by) for (const k of KINDS) {
    const p = want[k] !== undefined && by[k] && by[k][want[k]], it = p && idx.items[p];
    if (it && !(out && out.includes(it))) (out = out || []).push(it);
  }
  listOf.set(want, out);
  return out;
}

/**
 * Plays a body's 마법 모션: side 0 (behind the body, called before the body is drawn) starts it when a cast pose begins
 * (b.poseT set anew) and draws its back part; side 1 (after the body) its front part. Its clip loops while the body casts
 * (SFX_MIN_MS at least), following the body, facing the way it faced at the start.
 */
export function drawSpellFx(g, b, fxs, cast, dir, mirror, x, y, side, alpha = 1) {
  const now = performance.now();
  if (side === 0) {
    const pt = cast ? b.poseT || 0 : 0;
    if (fxs && cast && (!b.spfx || pt > (b.spfxPT || 0) + 0.01)) {
      b.spfx = { fxs, at: now, dir, mirror: dir === 'side' && mirror };
      if (window.__sfxLog) window.__sfxLog.push([b.cls && b.cls.id, fxs.map(f => f.file).join('+')]); // (검사용)
    }
    b.spfxPT = pt;
  }
  const s = b.spfx;
  if (!s) return;
  // 연의 시전 클립은 두세 장면(0.2초 남짓)을 시전하는 동안 되풀이한다: 시전 동작 동안, 적어도 SFX_MIN_MS는.
  const el = now - s.at;
  if ((!cast && el >= SFX_MIN_MS) || s.fxs !== fxs) { if (side === 0) b.spfx = null; return; }
  for (const fx of s.fxs) {
    const dn = fx.dirs[s.dir] ? s.dir : fx.dirs.down ? 'down' : null, d = dn && fx.dirs[dn];
    if (!d || !d[2 + side]) continue;
    const im = picOf(fx.file);
    if (!im) continue;
    const [w, h] = fx.cell, [fx0, fy0] = fx.foot, row = DIRS.indexOf(dn) * 2 + side, i = Math.floor(el / d[1]) % d[0];
    g.save();
    g.globalAlpha *= alpha;
    g.translate(Math.round(x), Math.round(y));
    if (s.mirror && dn === 'side') g.scale(-1, 1);
    g.drawImage(im, i * w, row * h, w, h, -fx0, -fy0, w, h);
    g.restore();
  }
}

/** One frame of a body's 마법 모션s looped (the 코디 window's 「마법」 figure): t in ms. */
export function drawSpellFxLoop(g, fxs, dir, t, side) {
  for (const fx of fxs || []) {
    const dn = fx.dirs[dir] ? dir : 'down', d = fx.dirs[dn];
    if (!d || !d[2 + side]) continue;
    const im = picOf(fx.file);
    if (!im) continue;
    const [w, h] = fx.cell, [fx0, fy0] = fx.foot, row = DIRS.indexOf(dn) * 2 + side, i = Math.floor(t / d[1]) % d[0];
    g.drawImage(im, i * w, row * h, w, h, -fx0, -fy0, w, h);
  }
}
