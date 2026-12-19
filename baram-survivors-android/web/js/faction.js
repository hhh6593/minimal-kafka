// 정사 진영 무공의 연출과 수법 (2026-12-19 사용자 "정사구분된 스킬이 매력적이지도 않고 초라해보이고 스타일도 재미가없음").
//
// 파생 기술(SIDE_DERIVE), 9차 문파 절기(SECT9), 진영 무공(x_*, cls 'all' side)은 바탕 그림을 진영 빛으로 물들이고 발밑에 작은 고리나 핏기둥
// 하나를 더한 것이 전부라, 같은 기술의 색만 다른 판으로 보였다. 무협 게임을 본보기로 진영마다 수법(손맛)과 큰 표식을 따로 둔다
// ($S/classes/scale/refs.md: 검은사막 매화의 붉은 검기 3단 축적 뒤 기술이 바뀌는 것, 연운의 다섯 겹 출혈이 터지는 것, 무협의 정파 절제와 사파 변칙):
//
//   정파 「정기(正氣)」: 진영 기술을 쓸 때마다 발밑에 금빛 정기진이 펼쳐지고 정기가 한 단 쌓인다. 셋이 차면 몸에서 금빛 기가 타오르고,
//     넷째 진영 기술에 그동안 모인 정기(진영 기술이 넣은 피해의 일부)가 하늘에서 천강검(天罡劍)으로 몬스터가 가장 몰린 곳에 내리꽂혀 다섯 칸 네모를 가르고 묶으며, 몸에 금빛 호신강기가 돈다.
//     차곡차곡 쌓아 크게 한 번: 장중하고 바르다.
//   사파 「혈흔(血痕)」: 진영 기술에 맞은 몬스터마다 피의 표식이 새겨진다(한 번의 기술에 한 겹). 다섯 겹이 되면 그 몸이 터져(혈폭) 둘레 한 칸을
//     치고 곁의 몬스터에게 한 겹씩 옮기며, 영웅은 터질 때마다 피를 빨아들인다. 표식을 지닌 채 쓰러진 몬스터도 터진다. 몰린 떼에서는 연쇄로
//     번진다: 빠르고 잔혹하다.
//
// 그림: PVFX Foundry (nerijs, CC0 1.0) 에서 tools/faction_fx.py 로 만든 fz_* (assets/fx/, docs/ext_assets.md). 소리: 100 CC0 SFX (rubberduck,
// CC0) 를 섞어 만든 ext_fz_* (assets/audio/sfx/). 둘 다 매니페스트 밖이라 facInit 이 제 자리를 적는다.
// 보이는 것 = 맞는 것: 천강검의 균열은 맞는 다섯 칸 네모 너비, 혈폭은 맞는 세 칸 네모 너비.

export const FZ = {
  fz_cheongang: { w: 184, h: 210, n: 11, ms: 60, cols: 8, add: false },
  fz_cheongblade: { w: 75, h: 300, n: 1, ms: 60, cols: 1, add: false },
  fz_cheongglow: { w: 75, h: 300, n: 1, ms: 60, cols: 1, add: true, src: 'fz_cheongblade' },
  fz_jungring: { w: 220, h: 174, n: 20, ms: 60, cols: 8, add: false },
  fz_jungnova: { w: 208, h: 194, n: 25, ms: 70, cols: 8, add: false },
  fz_jungaura: { w: 102, h: 112, n: 14, ms: 70, cols: 8, add: false },
  fz_hyeolpok: { w: 148, h: 150, n: 16, ms: 70, cols: 8 },
  fz_saslash: { w: 118, h: 126, n: 15, ms: 65, cols: 8 },
  fz_saaura: { w: 88, h: 110, n: 16, ms: 70, cols: 8 },
};
const FZ_SND = ['ext_fz_jung', 'ext_fz_cheongang', 'ext_fz_sa', 'ext_fz_hyeolpok'];

/** 수치. 큰 한 방의 피해는 그 진영 기술이 실제로 넣은 피해에서 나온다 (기술 피해를 따로 키우지 않음: 전과 비슷한 DPS).
 *  정파: jungMax 단이 차면 다음 진영 기술에 천강검. 그 사이 진영 기술이 넣은 피해의 cheongK 를 반경 cheongR 안에 나눠 (cheongMinN 마리 몫 이상으로
 *  나눔: 적을 때 한 마리에 몰리지 않게), 기절 cheongStun 초, 호신 cheongShield 초.
 *  사파: 한 몬스터에 saMax 겹이 쌓이면 혈폭. 그 몬스터에 쌓인 피해의 pokK 를 반경 pokR 안에 나눠 (pokMinN 마리 몫 이상), 곁에 pokSpread 겹,
 *  영웅 체력 pokHeal. 표식 killMin 겹 이상 지닌 채 쓰러져도 터짐. pokCap: 1초에 터지는 혈폭 수. */
export const FAC = { jungMax: 3, cheongK: 0.14, cheongMinN: 4, cheongR: 2, cheongStun: 0.8, cheongShield: 1.5, saMax: 5, pokK: 0.22, pokMinN: 3, pokR: 1, pokSpread: 1, pokHeal: 0.005, killMin: 2, pokCap: 3 };

let A = null;
/** 게임이 한 번 넘겨준다 (game.js): G, M, audio, SH, SKILLS, TILE 과 그림, 피해 도구. */
export function facInit(api) {
  A = api;
  const M = api.M;
  for (const [id, f] of Object.entries(FZ)) if (!M.fx[id]) M.fx[id] = { w: f.w, h: f.h, n: f.n, durs: Array(f.n).fill(f.ms), add: !!f.add, cls: 'fz', k: 1, cols: f.cols, ...(f.src ? { src: f.src } : {}) };
  const au = api.audio;
  if (au && au.files) for (const k of FZ_SND) if (!au.files[k]) au.files[k] = `audio/sfx/${k}.ogg`;
}

/** 진영 기술이면 그 진영 ('jung' | 'sa'), 아니면 null. 파생과 절기는 derive, 진영 무공은 side. */
export function facSide(d) {
  return (d && (d.derive || (d.cls === 'all' && d.side))) || null;
}

/** 진영 기술 하나를 쓴 뒤 (영웅만, castNow 다음). st: 그 기술의 이번 값. */
export function facCast(id, def, st) {
  const k = facSide(def);
  if (!A || !k || A.SH()) return;
  const G = A.G(), p = G.player, calm = A.calm();
  // 그 진영 그림을 처음 쓸 때 미리 불러 둔다 (첫 천강검, 첫 혈폭이 빈 그림으로 지나가지 않게)
  if (G.facWarm !== k) { G.facWarm = k; A.warm(Object.keys(FZ).filter(id => (k === 'jung') === /jung|cheong/.test(id))); }
  if (k === 'jung') {
    G.facJ = (G.facJ || 0) + 1;
    if (!(G.facLookT > G.t)) {
      G.facLookT = G.t + 0.6;
      // 발밑에 금빛 정기진 (몸 둘레 세 칸, 바닥에 깔림)
      A.floorAt('fz_jungring', p, 3, calm ? 0.45 : 0.8);
      A.pose('jung', A.nearest(6)); // (기를 모아 내지르는 찌르기)
      A.audio().play('ext_fz_jung', 'buff', 1, 1);
    }
    if (G.facJ === FAC.jungMax) {
      A.floatText(p.x, p.y - A.heroHeight() - 20, '정기 충만', '#ffe07a');
      G.facAura = A.heroLoop('fz_jungaura', 1.7, 30, calm ? 0.5 : 0.9);
    } else if (G.facJ > FAC.jungMax) {
      G.facJ = 0;
      if (G.facAura) { G.facAura.life = G.facAura.t; G.facAura = null; }
      const pool = (G.facJD || 0) * FAC.cheongK;
      G.facJD = 0;
      A.later(0.25, () => cheongang(pool));
    }
  } else {
    if (!(G.facLookT > G.t)) {
      G.facLookT = G.t + 0.6;
      // 몸을 감싸는 붉은 마기. (발밑에 깔던 핏빛 안개 fz_crimson 은 뺐다: 사용자 2026-12-19 "저 빨간색 바닥에 깔리는거 뭐야 거슬리는데".
      // 256x56 그림을 3.4칸으로 늘려 0.6초마다 깔아, 밑변이 잘린 검붉은 네모 띠가 몸 옆에 늘 붙어 보였고 치는 것도 없는 장식이었다)
      A.heroLoop('fz_saaura', 1.6, 0.9, calm ? 0.35 : 0.6); // (옅게: 자동 시전이면 거의 늘 떠 발밑까지 붉게 덮었다)
      A.pose('sa', A.nearest(6)); // (잔상을 끌며 파고듦)
      A.audio().play('ext_fz_sa', 'strike', 1, 0.95 + Math.random() * 0.1);
    }
  }
}

/** 천강검: 몬스터가 가장 몰린 곳(보스 우선)에 하늘의 금빛 거검. */
function cheongang(pool) {
  const G = A.G();
  if (!G || G.dead || G.over) return;
  const e = A.densest(7, FAC.cheongR) || A.nearest(7);
  const p = G.player, tx = e ? e.tx : p.tx, ty = e ? e.ty : p.ty, w = FAC.cheongR * 2 + 1, T = A.TILE;
  const DROP = 0.2;
  A.pose('jung', e, 1.4); // (하늘을 가리키듯 크게 내지름)
  A.floatText(tx * T + T / 2, ty * T - 6 * T, '천강검', '#ffd040');
  // 하늘에서 거검 한 자루 (여섯 칸 높이, 금빛 빛 한 겹과 잔상): 한눈에 보이게. 맞는 곳은 박힌 자리의 다섯 칸 네모, 균열과 빛 고리가 그 너비
  A.blade('fz_cheongblade', 'fz_cheongglow', tx, ty, 6, DROP, 1.1);
  A.audio().play('ext_fz_cheongang', 'ult', 1, 1);
  A.later(DROP, () => {
    if (A.G() !== G) return;
    A.bigMoment(tx * T + T / 2 + 2 * T, ty * T - 2 * T, 0.6); // (숫자는 칼 옆에: 칼을 덮지 않게)
    A.fallAt('fz_cheongang', tx, ty, w);
    A.squareAt('fz_jungnova', tx, ty, w);
    A.quake('heroBig');
    A.hitStop(0.07);
    const hit = A.around(tx, ty, FAC.cheongR), dmg = pool / Math.max(FAC.cheongMinN, hit.length);
    for (const o of hit) {
      A.proc(() => A.hurt(o, dmg));
      if (o.hp > 0) A.status(o, 'stun', FAC.cheongStun);
    }
    // 금빛 호신강기: 받는 피해 반 (정파 수호기와 같은 방패)
    G.buffs.shield = Math.max(G.buffs.shield || 0, G.t + FAC.cheongShield);
    G.facCheongN = (G.facCheongN || 0) + 1; // (시험: 몇 번 내렸나)
  });
}

/** 영웅의 한 방이 몬스터에 들어간 뒤 (hurtEnemy, 진영 여파가 아닌 것). 사파 진영 기술이면 혈흔을 새긴다. */
export function facHit(e, src, dmg) {
  if (!A || !e || e.kind === 'prop') return;
  const side = facSide(A.SKILLS[src]);
  if (!side) return;
  const G = A.G();
  if (side === 'jung') { G.facJD = (G.facJD || 0) + (dmg > 0 ? Math.min(dmg, e.maxHp || dmg) : 0); return; } // 정기: 진영 기술이 넣은 피해가 천강검에 모인다
  e.facD = (e.facD || 0) + (dmg > 0 ? Math.min(dmg, e.maxHp || dmg) : 0);
  // (한 번의 기술에 한 겹: 같은 기술의 연타는 0.3초 안에 한 번)
  if (e.facT > G.t && e.facSrc === src) return;
  e.facT = G.t + 0.3;
  e.facSrc = src;
  e.facB = (e.facB || 0) + 1;
  if (e.hp <= 0) { if (e.facB >= FAC.killMin) pok(e); return; }
  if (A.budget('facMark', 3)) A.onBody('fz_saslash', e, 1.3, Math.random() < 0.5);
  if (e.facB >= FAC.saMax) pok(e);
}

/** 혈폭: 그 몸이 터져 둘레를 치고 곁에 혈흔을 옮긴다. */
function pok(e) {
  const G = A.G();
  G.facPokW = (G.facPokW || []).filter(t => G.t - t < 1);
  if (G.facPokW.length >= FAC.pokCap) return;
  G.facPokW.push(G.t);
  G.facPokN = (G.facPokN || 0) + 1; // (시험)
  const tx = e.tx, ty = e.ty, pool = (e.facD || 0) * FAC.pokK, w = FAC.pokR * 2 + 1;
  e.facB = 0;
  e.facD = 0;
  A.squareAt('fz_hyeolpok', tx, ty, w);
  if (A.budget('facPokS', 1)) A.audio().play('ext_fz_hyeolpok', 'strike', 1, 0.9 + Math.random() * 0.2);
  const p = G.player;
  if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * FAC.pokHeal * A.healK());
  A.later(0.12, () => {
    if (A.G() !== G) return;
    // (터지는 순간의 숫자는 하나로: 둘레 여러 마리의 작은 숫자가 핏덩이를 덮지 않게. 천강검의 숫자가 떠 있으면 그대로 둠)
    if (!(G.bigNumT > G.t)) A.bigMoment(tx * A.TILE + A.TILE / 2 + A.TILE * 1.5, ty * A.TILE - A.TILE, 0.15);
    const hit = A.around(tx, ty, FAC.pokR), dmg = pool / Math.max(FAC.pokMinN, hit.length + (hit.includes(e) ? 0 : 1));
    for (const o of hit) {
      if (o === e) continue;
      A.proc(() => A.hurt(o, dmg));
      // 곁으로 번지는 혈흔 (다섯 겹을 넘으면 다음 사파 기술의 한 방에 터진다)
      o.facB = Math.min(FAC.saMax - 1, (o.facB || 0) + FAC.pokSpread);
      if (o.hp <= 0 && o.facB >= FAC.killMin) A.later(0.15, () => { if (A.G() === G) pok(o); });
    }
    if (e.hp > 0) A.proc(() => A.hurt(e, dmg));
  });
}
