// 신발 and 이동속도.
//
// Boots are their own slot, kept apart from the gear lines (avatar.js GEAR) and the bag: one pair
// worn, shared by every class (as the 괴력난신 cards are), saved as progress.boots = { have: [id],
// worn: id }. Each pair adds 이동속도; the hero's whole 이동속도 (boots, the 회피 성향, the
// specials' 이동 속도 option) opens 경공 at +10%, +20% and +30%, which make the boss's red tiles
// easier to step off. The names and icons are today's client's 신발 (Items bundle, Item_206xxx),
// pictures in GEAR_DIR/<name>.png like the legendary gear (tools/yeon_boots.py).
//
// Where they come from: the first four from hunting-ground bosses (the deeper the ground, the
// better the pair), the next three from the smith's 조합, two from the 레이드 상점 for 레이드주화,
// and the last made from the 열반의신발 at the smith.

// 등급 (2026-12-18, 사용자 "신발도 장비로 취급하고 외형은 필요없이 등급 체계 나눠서 추가"): 다른 장비와 같은 0~20등급과 그 등급대
// (items.js GRADE_BANDS: 일반, 고급, 희귀, 영웅, 전설, 신화)와 테두리. 한 등급에 한 켤레, 등급이 오를수록 이동속도가 오른다.
// 원래 열 켤레는 id와 이동속도 그대로 (옛 저장은 아무것도 잃지 않음: 극'열반의신발은 19등급 신화), 그 사이의 진' 켤레는 그 아래
// 켤레를 대장장이에서 다시 지은 것 (from: 그 켤레가 들어감), 20등급 선계의신발은 극'열반의신발에서. 진' 켤레의 그림은 바탕
// 켤레의 그림을 물들인 것 (pic: 그림의 이름, tint: index.html img[src$="#bt-…"]의 물들임). 몸에 그려지지는 않는다.
export const BOOTS = [
  { id: 'boot1', grade: 1, name: '수행의신발', pct: 4, drop: [0, 3] },
  { id: 'boot1j', grade: 2, name: "진'수행의신발", pic: '수행의신발', tint: 'jin', pct: 5, from: 'boot1', mats: { fur: 6 }, gold: 600 },
  { id: 'boot2', grade: 3, name: '선풍신발', pct: 6, drop: [4, 7] },
  { id: 'boot2j', grade: 4, name: "진'선풍신발", pic: '선풍신발', tint: 'jin', pct: 7, from: 'boot2', mats: { fur: 8, horn: 4 }, gold: 1000 },
  { id: 'boot3', grade: 5, name: '경원신발', pct: 8, drop: [8, 11] },
  { id: 'boot3j', grade: 6, name: "진'경원신발", pic: '경원신발', tint: 'jin', pct: 9, from: 'boot3', mats: { bone: 8, horn: 6 }, gold: 1500 },
  { id: 'boot4', grade: 7, name: '파천신발', pct: 10, drop: [12, 99] },
  { id: 'boot4j', grade: 8, name: "진'파천신발", pic: '파천신발', tint: 'jin', pct: 12, from: 'boot4', mats: { bone: 10, ember: 6 }, gold: 2500 },
  { id: 'boot5', grade: 9, name: '금강신발', pct: 13, needs: 'raid_sea', mats: { fur: 10, horn: 6 }, gold: 1500 },
  { id: 'boot5j', grade: 10, name: "진'금강신발", pic: '금강신발', tint: 'jin', pct: 15, from: 'boot5', needs: 'raid_wukong', mats: { ember: 10, jade: 6 }, gold: 3500 },
  { id: 'boot6', grade: 11, name: '바람제일식신발', pct: 16, needs: 'raid_musin', mats: { bone: 10, ember: 6 }, gold: 3000 },
  { id: 'boot6j', grade: 12, name: "진'바람제일식신발", pic: '바람제일식신발', tint: 'jin', pct: 18, from: 'boot6', needs: 'raid_varuna', mats: { jade: 10, scale: 8 }, gold: 5000 },
  { id: 'boot7', grade: 13, name: '바람태사신발', pct: 20, needs: 'raid_brit', mats: { jade: 10, scale: 8 }, gold: 5000 },
  { id: 'boot7j', grade: 14, name: "진'바람태사신발", pic: '바람태사신발', tint: 'jin', pct: 21, from: 'boot7', needs: 'raid_agni', mats: { scale: 10, pearl: 4, kalpa: 8 }, gold: 8000 },
  { id: 'boot8', grade: 15, name: '바람홍옥신발', pct: 23, coins: 600, needs: 'raid_yonggung' },
  { id: 'boot8j', grade: 16, name: "진'바람홍옥신발", pic: '바람홍옥신발', tint: 'jin', pct: 25, from: 'boot8', needs: 'raid_hell', mats: { kalpa: 12, essence: 6 }, gold: 12000 },
  { id: 'boot9', grade: 17, name: '열반의신발', pct: 26, coins: 1500, needs: 'raid_sahyung' },
  { id: 'boot9j', grade: 18, name: "진'열반의신발", pic: '열반의신발', tint: 'jin', pct: 28, from: 'boot9', needs: 'raid_amheuk', mats: { kalpa: 16, essence: 8, silver2: 6 }, gold: 16000 },
  { id: 'boot10', grade: 19, name: "극'열반의신발", pct: 30, from: 'boot9j', needs: 'raid_abyss', mats: { kalpa: 24, essence: 12, amgyeol: 6 }, gold: 24000 },
  { id: 'boot11', grade: 20, name: '선계의신발', pic: "극'열반의신발", tint: 'sun', pct: 33, from: 'boot10', needs: 'raid_choou', mats: { kalpa: 30, essence: 16, silver3: 4, seongi: 6, amgyeol: 10 }, gold: 40000 },
];
// (장비 획득 곡선·체계 정렬 2026-12-18, 사용자 "장비를 얻는 수준", "체계 정렬"): 조합 켤레에 문이 없고 레이드주화 켤레가 120·250개라, 멧돼지왕(L2)을
//  여섯 판 돌면 15등급, 열 판 남짓에 17등급을 신었다(같은 때 무기는 4~5등급). 이제 켤레마다 그 등급의 무기·투구가 나오는 레이드를 이긴 뒤에(needs:
//  needsMet, 대장장이에 「… 승리 뒤」): 9 해왕 L11 · 10 제천대성 · 11 태염무신 · 12 바루나 · 13 브리트라 · 14 아그니 · 15 신 용궁 탑 L22(주화 600)
//  · 16 지하국대적 · 17 사흉수탑 L30(주화 1500) · 18 암흑왕 · 19 피의 제단 L34 · 20 초우황 L39. 위 셋은 암흑의 결정도 든다.
//  극'열반의신발은 진'열반의신발(18)에서 (전엔 열반(17)에서라, 진'열반을 만들면 그 켤레를 바쳐 극'열반으로 갈 길이 끊겼다). 이미 가진 켤레는 그대로.
export const BOOT = Object.fromEntries(BOOTS.map(b => [b.id, b]));

// 경공: what each step of 이동속도 opens (shown in the equipment window).
export const KYEONGGONG = [
  { at: 10, name: '경공 1단계', text: '붉은 칸 위에서 바로 돌아서고 걸음 20% 빠르게' },
  { at: 20, name: '경공 2단계', text: '붉은 칸이 내게는 0.2초 늦게 떨어짐' },
  { at: 30, name: '경공 3단계', text: '붉은 칸 위에서 4초마다 한 번 두 칸을 한 걸음에 (질풍보)' },
];

// 이동속도 past the cap gets nothing more from boots (the specials' option and 회피 성향, as
// before, are not cut: a hunt that ran that fast still does).
// (이동속도 점검 2026-12-18, 사용자 "직업 차이인지, 장비로 채울 수 있는지"): the cap was one percent for every class, so a
// 전사 (66) at the cap walked 0.83 of a 도적 (80) at the cap: gear never closed any of the gap. Now a slower class's cap is
// higher by SPEED_CATCH a point of 걸음 under SPEED_REF (전사·도깨비 +77%, 주술사·도사·마도사 +74%, 무사 +72%, 천인 +70%,
// 차사 +67%, 궁사 +62%, 격투가·도적 +60%): at the cap a 전사 walks 0.91 of a 도적, so half the gap is gear's to close and
// the class's own feel stays. Below the cap nothing changes.
export const SPEED_CAP = 60;
export const SPEED_REF = 80, SPEED_CATCH = 1.2;
/** The cap (percent) for a class whose own 걸음 (CLASSES speed × 천성) is v. */
export function speedCapOf(v) {
  return SPEED_CAP + Math.max(0, Math.round((SPEED_REF - (v || SPEED_REF)) * SPEED_CATCH));
}

/** The boots kept (an old save has none). */
export function bootsState(progress) {
  const b = progress.boots = progress.boots && Array.isArray(progress.boots.have) ? progress.boots : { have: [], worn: null };
  if (b.worn && !BOOT[b.worn]) b.worn = null;
  b.have = b.have.filter(id => BOOT[id]);
  return b;
}

/** The worn pair's 이동속도, in percent (0 when barefoot). */
export function bootsPct(progress) {
  const b = bootsState(progress);
  return b.worn ? BOOT[b.worn].pct : 0;
}

/**
 * The hero's 이동속도: base (the gear's 이동 lines and 회피 성향; 2026-12-18 민첩 and the title no longer walk)
 * and the boots on top up to the cap (the class's: speedCapOf). k: the multiplier boots add; pct: the whole bonus shown;
 * lvl: the 경공 step (0-3).
 */
export function moveBonus(base, bootPct, cap = SPEED_CAP) {
  const room = Math.max(1, (1 + cap / 100) / base);
  const k = Math.min(1 + bootPct / 100, room);
  const pct = Math.round((base * k - 1) * 100);
  let lvl = 0;
  for (const s of KYEONGGONG) if (pct >= s.at) lvl++;
  return { k, pct, lvl };
}

/** The best pair kept (the highest 이동속도), or null. */
export function bestBoot(progress) {
  const st = bootsState(progress);
  return st.have.reduce((a, id) => (!a || BOOT[id].pct > BOOT[a].pct ? id : a), null);
}

/** The pair a hunting-ground boss of this rank leaves (null past the drop pairs). */
export function bootsForRank(rank) {
  return BOOTS.find(b => b.drop && rank >= b.drop[0] && rank <= b.drop[1]) || null;
}
