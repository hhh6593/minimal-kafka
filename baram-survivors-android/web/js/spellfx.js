// 무기와 옷의 마법 모션, 공격 모션 (2026-12-08, tools/yeon_spellfx.py → assets/yspellfx/, assets/yatkfx/).
// (사용자 2026-12-08 "지금 모든 코디아이템이던 실제 장비던 마법 모션은 빠져있네 물론 원래 없는것도 있겠지만", 이어 공격
// 모션도 "그것도 작업하자")
// 연의 아이템 가운데 시전·공격 클립을 따로 가진 것(외형 무기 다수, 몇몇 장비, 망토·모자 몇)은 그 동작을 할 때 발밑 마법진,
// 휘감는 기운, 휘두름 자국 같은 효과(Spell, Spell_Back, Follow, FX 부품)를 함께 재생한다. 무기 그림을 뽑을 때 빛 부품으로
// 빠졌던 그 효과를 따로 뽑아 그 동작에 맞춰 보인다: 몸 뒤 부품은 몸 아래, 앞 부품은 몸 위. 시전 효과는 시전하는 동안
// 되풀이하고(연의 시전 클립은 두세 장면), 공격 효과는 휘두를 때마다 한 번. 목검처럼 원래 효과가 없는 것은 그대로.
// 한 몸에 그림 몇 장뿐이라 무한장의 많은 전투원에도 가볍다.

const DIRS = ['down', 'side', 'up'];
const KINDS = ['weapon', 'shield', 'cape', 'helmet', 'armor', 'face'];
const SFX_MIN_MS = 360;
// (the drawn pose's name → its effects; key: the body's field for its playing effect)
const SETS = {
  cast: { dir: 'yspellfx', key: 'spfx', pk: 'spfxPT', loop: true, idx: null, asked: false, list: new WeakMap() },
  atk: { dir: 'yatkfx', key: 'atfx', pk: 'atfxPT', loop: false, idx: null, asked: false, list: new WeakMap() },
};
// (pictures: one <img> per effect of the index, kept on its entry — as many as the index has, no more)

function boot(S) {
  if (S.asked) return S.p;
  S.asked = true;
  S.p = fetch(`assets/${S.dir}/index.json`).then(r => (r.ok ? r.json() : null)).then(j => { S.idx = j; }).catch(() => {});
  return S.p;
}

function picOf(S, fx) {
  let im = fx.im;
  if (!im) {
    im = fx.im = new Image();
    im.src = 'assets/' + S.dir + '/' + fx.file;
  }
  return im.complete && im.naturalWidth ? im : null;
}

/** The effects of one pose of what a body wears (its look's variants: {weapon, shield, cape, ...}): a list kept per look
 *  (the same list while the look stays), or null. */
function fxOf(S, clsId, want) {
  boot(S);
  if (!S.idx || !want) return null;
  if (S.list.has(want)) return S.list.get(want);
  const by = S.idx.by[clsId];
  let out = null;
  if (by) for (const k of KINDS) {
    const p = want[k] !== undefined && by[k] && by[k][want[k]], it = p && S.idx.items[p];
    if (it && !(out && out.includes(it))) (out = out || []).push(it);
  }
  S.list.set(want, out);
  return out;
}

function play(g, S, b, fxs, on, dir, mirror, x, y, side, alpha) {
  const now = performance.now(), key = S.key, pk = S.pk;
  if (side === 0) {
    const pt = on ? b.poseT || 0 : 0;
    // (a pose begun anew: poseT set back up)
    if (fxs && on && (!b[key] || pt > (b[pk] || 0) + 0.01)) {
      b[key] = { fxs, at: now, dir, mirror: dir === 'side' && mirror };
      if (window.__sfxLog) window.__sfxLog.push([key, b.cls && b.cls.id, fxs.map(f => f.file).join('+')]); // (검사용)
    }
    b[pk] = pt;
  }
  const s = b[key];
  if (!s) return;
  const el = now - s.at;
  let live = false;
  if (s.fxs === fxs) for (const fx of s.fxs) {
    const dn = fx.dirs[s.dir] ? s.dir : fx.dirs.down ? 'down' : null, d = dn && fx.dirs[dn];
    if (!d) continue;
    let i = Math.floor(el / d[1]);
    if (S.loop) {
      // 시전: 시전 동작 동안, 적어도 SFX_MIN_MS는 되풀이
      if (!on && el >= SFX_MIN_MS) continue;
      i %= d[0];
    } else if (i >= d[0]) continue; // 공격: 한 번
    live = true;
    if (!d[2 + side]) continue;
    const im = picOf(S, fx);
    if (!im) continue;
    const [w, h] = fx.cell, [fx0, fy0] = fx.foot, row = DIRS.indexOf(dn) * 2 + side;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(Math.round(x), Math.round(y));
    if (s.mirror && dn === 'side') g.scale(-1, 1);
    g.drawImage(im, i * w, row * h, w, h, -fx0, -fy0, w, h);
    g.restore();
  }
  if (!live) b[key] = null;
}

/**
 * A body's 마법 모션 and 공격 모션: side 0 (behind the body, called before the body is drawn) starts the pose's effect
 * when the pose begins (b.poseT set anew) and draws the effects' back parts; side 1 (after the body) their front parts.
 * They follow the body, facing the way it faced at the start. pose: the drawn pose's name ('cast', 'atk', ...).
 */
export function drawMotionFx(g, b, clsId, want, pose, dir, mirror, x, y, side, alpha = 1) {
  for (const n in SETS) {
    const S = SETS[n], on = pose === n;
    if (!on && !b[S.key]) continue;
    play(g, S, b, fxOf(S, clsId, want), on, dir, mirror, x, y, side, alpha);
  }
}

/** A run about to start (game.js startRun): both lists asked for and the hero's look's effect pictures decoded ahead. The
 *  first cast and the first swing had fetched the list, then drawn a picture not yet decoded (decoded there and then, in
 *  the frame: 사냥터 진입 초반 끊김 2026-12-17). Draws nothing. */
export function motionWarm(clsId, want) {
  if (!want) return;
  for (const n in SETS) {
    const S = SETS[n];
    Promise.resolve(boot(S)).then(() => {
      for (const fx of fxOf(S, clsId, want) || []) {
        if (!fx.im) { fx.im = new Image(); fx.im.src = 'assets/' + S.dir + '/' + fx.file; }
        if (fx.im.decode) fx.im.decode().catch(() => {});
      }
    });
  }
}

/** One frame of a pose's effects looped (the 코디 window's 「공격」 and 「마법」 figures): t in ms. */
export function drawMotionFxLoop(g, clsId, want, pose, dir, t, side) {
  const S = SETS[pose];
  if (!S) return;
  for (const fx of fxOf(S, clsId, want) || []) {
    const dn = fx.dirs[dir] ? dir : 'down', d = fx.dirs[dn];
    if (!d || !d[2 + side]) continue;
    const im = picOf(S, fx);
    if (!im) continue;
    const [w, h] = fx.cell, [fx0, fy0] = fx.foot, row = DIRS.indexOf(dn) * 2 + side;
    // (공격: 한 번 — the caller's t runs over the figure's swing and starts again with it)
    const i = S.loop ? Math.floor(t / d[1]) % d[0] : Math.floor(t / d[1]);
    if (i >= d[0]) continue;
    g.drawImage(im, i * w, row * h, w, h, -fx0, -fy0, w, h);
  }
}
