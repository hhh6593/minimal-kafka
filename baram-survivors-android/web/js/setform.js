// 세트옷 몬스터 (2026-12-05, 사용자 "스타일룸 세트옷을 보면 여러가지 몬스터 형상이랑 좌우앞뒤 공격 마법 모션 정보를 다 가져올 수 있네 …
// 어색한 움직임을 가진 데이터를 활용하던것들 빼고 개선하고, 암흑왕은 강철의탐으로"): 원작 스타일룸 세트옷의 변신 모습(넥슨 아바타 서버의
// 착용 렌더, 4방향 × 서기·걷기·공격·마법 — tools/setform_assets.py → GEAR_DIR/ysetform_add, repack_from_apk.py ysetform_add)을
// 정면 그림 하나를 좌우로 뒤집어 쓰던 보스, 공격 동작 없이 서서 치던 보스, 걷기 4장·치기 2장의 괴수의상 보스에 입힌다.
//
// 보스의 자리(data.js)는 그대로 두고, 빌드에 그 시트가 있을 때만(매니페스트 yunit) 갈아입힌다(applySetForms: game.js가 매니페스트를 읽은 뒤):
// boss.id = 새 유닛, boss.was = 옛 그림(체력은 옛 그림의 크기 그대로 — game.js namedMonster), boss.scale = 화면 키(px)에 맞춘 배율.
// 맞는 몸은 새 그림의 서 있는 몸(매니페스트 monsters w·h × scale: game.js bodyTiles) — 보이는 것 = 맞는 것.
// 괴수의상 보스(바루나·아그니·아이라바타·괴력난신)는 drawBeast(걷기 4·치기 2)를 떠나 연 유닛 꼴로 그린다: beast는 card로 남김(괴력난신 카드 열쇠).
//
// tall: 화면에서 서 있는 몸의 키(게임 px) — 옛 그림의 키 × 배율에 가깝게, 레이드 보스는 공대 사이에서 보이게.

export const SETFORM = [
  // [어디(레이드·사냥터 id), 층 이름(없으면 그 자리의 boss), 새 유닛, 키 px]
  ['raid_amheuk', null, 'sf_amheuk', 168],     // 암흑왕: 강철의탐 (정면뿐인 돌 거인 그림 → 4방향 검은 갑주 마왕, 마법 = 어둠 폭발)
  ['raid_asura', null, 'sf_asura', 176],       // 각성한 아수라: [탐험]아수라 (정면뿐 → 4방향, 여러 팔의 휘두름·마법)
  ['sh_beach', null, 'sf_gungi', 118],         // 사흉수 궁기: [탐험]맹독의궁기 (정면뿐 → 4방향 날개 짐승)
  ['raid_sahyung', '2층 붉은 해변', 'sf_gungi', 118],
  ['raid_varuna', null, 'sf_varuna', 132],     // 괴수의상: 같은 옷, 서기·걷기 전부·공격 전부·마법
  ['raid_agni', null, 'sf_agni', 132],
  ['raid_airavata', null, 'sf_airavata', 112],
];
// 괴력난신 (이번 주의 괴수, data.js GWOE_BEASTS): 괴수 열쇠 → 유닛
export const SETFORM_GWOE = { saryeong: 'sf_saryeong', josajang: 'sf_josajang', bihyeong: 'sf_bihyeong', heukhwa: 'sf_heukhwa',
  ogutai: 'sf_ogutai', kurakan: 'sf_kurakan', garuda: 'sf_garuda', ganesha: 'sf_ganesha', dohwa: 'sf_dohwa', sadaham: 'sf_sadaham', jinmyo: 'sf_jinmyo' };
const GWOE_TALL = 120;

function dress(boss, uid, tall, M) {
  const u = M.yunit && M.yunit[uid], m = M.monsters.find(x => x.id === uid);
  if (!u || !m || !boss || boss.sf) return false;
  boss.sf = { id: boss.id, was: boss.was, scale: boss.scale, beast: boss.beast }; // (전의 모습: 되돌리기·검사)
  boss.was = boss.was || boss.id;
  boss.id = uid;
  boss.scale = Math.round((tall / m.h) * 100) / 100;
  if (boss.beast) { boss.card = boss.beast; delete boss.beast; }
  return true;
}

/** The set forms on the bosses whose sheets the build has (once, after the manifest is read). */
export function applySetForms(M, STAGES, RAIDS) {
  const all = [...STAGES, ...RAIDS], out = [];
  for (const [where, floor, uid, tall] of SETFORM) {
    const st = all.find(s => s.id === where);
    if (!st) continue;
    const boss = floor ? ((st.floors || []).find(f => f.name === floor) || {}).boss : st.boss;
    if (dress(boss, uid, tall, M)) out.push(`${where}${floor ? '/' + floor : ''}→${uid}`);
  }
  const gw = RAIDS.find(r => r.gwoe);
  if (gw && gw.boss && SETFORM_GWOE[gw.boss.beast] && dress(gw.boss, SETFORM_GWOE[gw.boss.beast], GWOE_TALL, M)) out.push(`raid_gwoe→${gw.boss.id}`);
  return out;
}

// ---- 그리기: 시트의 줄 고르기 (game.js yunitAnim이 부른다)
/** Whether the boss is casting (a mechanic's cast, a pattern's warning, a bolt or blast gathering): the magic motion's row. */
export function castingOf(b, t) {
  const to = Math.max(b.castTo || 0, b.windup || 0, b.markTo || 0); // (markTo: a boss's red still to fall, game.js raidMark)
  if (!(to > t)) return null;
  // (its start: when this cast was first seen — one running on, its end put later each frame by raidmech's hold, keeps its start)
  if (b.sfTo !== to) {
    if (!(b.sfTo > t)) b.sfFrom = t;
    b.sfTo = to;
  }
  return t - b.sfFrom;
}
/** The frame of a cast row `a` (n frames, ms each) `el` seconds in: once through, then its second half again while the cast holds. */
export function castFrame(a, el) {
  const f = Math.floor(el * 1000 / a.ms);
  if (f < a.n) return f;
  const h = Math.floor(a.n / 2), k = a.n - h;
  return h + ((f - a.n) % k);
}
