// 영웅 몸짓 → 연 애니메이션 칸 (2026-12-11 리팩토링): game.js drawYhero2·drawYhero, war.js drawFighter가
// 같은 표를 따로 들고 있었고 어긋나 있었음 (war.js에 'magic'이 없어 시전이 서기로 보일 뻔, drawYhero에 'dead' 없음).
// 매 프레임 몸마다 표 객체와 `${name}_${dir}` 글을 새로 만들던 것도 여기서 한 번만.

/** 몸짓 → 연 클립 이름. 'magic'(주문, 기원, 술사의 평타)은 연의 시전 클립. */
export const POSE_ANIM = { walk: 'walk', attack: 'atk', cast: 'cast', magic: 'cast', idle: 'idle', dead: 'dead' };
const DIRS = ['side', 'up', 'down'];
const KEY = {};
for (const n of ['walk', 'atk', 'cast', 'idle', 'dead']) { KEY[n] = {}; for (const d of DIRS) KEY[n][d] = `${n}_${d}`; }
/** 클립이 끝까지 가는 몸짓 시간 (b.poseT가 이만큼에서 0까지). */
export const POSE_DUR = { atk: 0.22, cast: 0.3 };

const out = { a: null, f: 0, name: 'idle', dir: 'down', mirror: false };
/**
 * 몸 b의 몸짓(pose)에 맞는 연 애니메이션과 그 칸. 돌려주는 객체는 다시 쓰는 하나 — 받자마자 읽을 것.
 * anims: { walk_down: {row, n, ms}, ... , dead? }. deadWhole: 쓰러짐을 방향 없는 anims.dead 하나로 (연의 유령).
 */
export function heroAnim(anims, pose, b, deadWhole = false) {
  const fdx = b.fdx || 0, fdy = b.fdy === undefined ? 1 : b.fdy;
  const dir = fdx ? 'side' : fdy < 0 ? 'up' : 'down';
  const name = POSE_ANIM[pose] || 'idle';
  const a = (name === 'dead' && deadWhole && anims.dead) || anims[KEY[name][dir]] || anims[KEY.idle[dir]] || anims.walk_down;
  let f = 0;
  if (name === 'walk') f = Math.floor((b.walkT || 0) / a.ms) % a.n;
  // (몸짓 흐름 2026-12-17: the hero's pose its own length, b.poseD; its standing the 연 clip's breathing frames by b.idleMs)
  else if (name === 'atk' || name === 'cast') f = Math.min(a.n - 1, Math.floor((1 - Math.max(0, b.poseT) / (b.poseD || POSE_DUR[name])) * a.n));
  else if (name === 'idle' && b.idleMs !== undefined && a.n > 1) f = Math.floor(b.idleMs / a.ms) % a.n;
  out.a = a; out.f = f; out.name = name; out.dir = dir; out.mirror = dir === 'side' && fdx > 0;
  return out;
}
