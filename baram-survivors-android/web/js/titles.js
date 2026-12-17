// 칭호 (사용자 2026-12-01 "칭호는 어디에 써? 뭐 노출되는 것도 없던데", "모두 진행"): what a title looks like, what it does, and the
// titles the AI fighters of the 대항전·쟁·레이드 wear (docs/9cha_rules.md 칭호).
//  - The look (TITLE_LOOK): by how hard it is to come by. The early 의뢰 titles in plain letters; the conquest titles and the
//    middle 의뢰 on a dark plate with a blue edge; the 대항전·쟁·레이드 and the hardest 의뢰 in gold; the 옥새 상점's two in a
//    frame of their own (옥새의 주인 jade, 백호성의 패자 a double gold frame with studs). The AI's 초절정 titles in crimson:
//    (2026-12-14 사용자 "AI만 달고 플레이어는 못 얻는 칭호가 있다") every one of them now has a way for the player too (아래 「AI가 달던 칭호」).
//  - The effect (TITLE_FX): one title works at a time, the one worn (관원's 칭호 고르기; unchosen, the conquest title).
//    (2026-12-09 사용자 "칭호조정 진행": 효과를 두 배로, 사냥의 넷은 레이드에서도, 무한장 등급 칭호에 무한장 피해 +2~8%.)
//    The hunting grounds' and raids' +2~6% (경험치, 전, 재료가 하나 더 나올 확률, 이동속도), the 레이드·쟁's +4~6% 피해,
//    the fighting 의뢰' 6~10%, the 통합 대항전's (피해 +4~6%, 보물 다루기 +15%). Never gear: 장비 얻기는 일부러 어렵게 해 둔 것.

/** The looks. col: the letters; plate, edge: the plate behind them and its edge (none: letters only); edge2: a second frame;
 *  studs: small diamonds at the plate's ends. */
export const TITLE_LOOK = {
  plain: { name: '수수한 글씨', col: '#eadfc4' },
  fine: { name: '푸른 테', col: '#a6e4ff', plate: 'rgba(8,24,44,0.78)', edge: '#4f9fd6' },
  gold: { name: '금빛 테', col: '#ffd860', plate: 'rgba(38,22,4,0.84)', edge: '#c8962c' },
  seal: { name: '옥빛 테', col: '#c8ffe0', plate: 'rgba(6,46,34,0.86)', edge: '#e0b440', studs: '#7ff0b8' },
  tiger: { name: '백호 금테', col: '#fff6d0', plate: 'rgba(30,18,2,0.9)', edge: '#ffd040', edge2: '#8a5a10', studs: '#ffffff' },
  myth: { name: '진홍 테', col: '#ffd0e8', plate: 'rgba(56,6,22,0.86)', edge: '#ff6ab0', studs: '#ffd040' },
  // (4차, 옥새 상점의 셋째: 통합 대항전 네 문파의 빛, 푸른 테 둘에 금 징)
  sasin: { name: '사신 네 빛 테', col: '#f0f6ff', plate: 'rgba(10,12,34,0.9)', edge: '#6ab8ff', edge2: '#ff7a6a', studs: '#9ff08a' },
  // (2026-12-05 사용자 "색도 더 다양하게"): 테 색을 여덟 가지 더. 의뢰마다 그 일에 어울리는 빛.
  jade: { name: '풀빛 테', col: '#d2f7b8', plate: 'rgba(10,34,12,0.84)', edge: '#5fbf4a' },
  violet: { name: '보랏빛 테', col: '#ead2ff', plate: 'rgba(28,10,46,0.86)', edge: '#a66cff' },
  silver: { name: '은빛 테', col: '#f4f6fa', plate: 'rgba(28,32,40,0.86)', edge: '#b8c4d0' },
  ink: { name: '먹빛 테', col: '#f2e8d2', plate: 'rgba(12,10,8,0.9)', edge: '#8a7458' },
  rose: { name: '복숭아빛 테', col: '#ffe2ec', plate: 'rgba(52,14,30,0.86)', edge: '#ff8fb4' },
  frost: { name: '서리 테', col: '#e2fbff', plate: 'rgba(6,32,46,0.88)', edge: '#7fe8ff', studs: '#ffffff' },
  flame: { name: '불꽃 테', col: '#ffe6b8', plate: 'rgba(54,14,2,0.9)', edge: '#ff6a2a', edge2: '#ffc040' },
  blood: { name: '핏빛 테', col: '#ffd8d2', plate: 'rgba(62,4,6,0.92)', edge: '#e8322a', edge2: '#6a0a0a', studs: '#ffb040' },
};

// What each kind of effect is called and where it works (where: the mode it needs, titleMode below).
export const FX_KIND = {
  // (2026-12-09 칭호 조정: 사냥의 넷은 레이드에서도)
  exp: { text: '경험치', where: 'hunt+raid' },
  gold: { text: '얻는 전', where: 'hunt+raid' },
  drop: { text: '재료가 하나 더 나올 확률', where: 'hunt+raid' },
  move: { text: '이동속도', where: 'hunt+raid' },
  raid: { text: '레이드에서 주는 피해', where: 'raid' },
  jaeng: { text: '쟁에서 주는 피해', where: 'jaeng' },
  jaengBoss: { text: '쟁에서 보스에게 주는 피해', where: 'jaeng' },
  war: { text: '대항전에서 주는 피해', where: 'war' },
  grandDmg: { text: '통합 대항전에서 주는 피해', where: 'grand' },
  relic: { text: '통합 대항전에서 보물 줍기, 봉헌, 탈환 빠르기', where: 'grand' },
  // (2026-12-05 사용자 "데미지가 올라가는 옵션이 있는것도"): 어디서나(수련장 빼고) 피해, 사냥터 피해, 보스에게 주는 피해
  dmg: { text: '주는 피해', where: 'any' },
  huntDmg: { text: '사냥터에서 주는 피해', where: 'hunt' },
  bossDmg: { text: '보스에게 주는 피해', where: 'any' },
  // (2026-12-09: 무한장 명예 등급 칭호의 몫)
  muhan: { text: '무한장에서 주는 피해', where: 'muhan' },
};

/** Every title a player can wear: its look, where it comes from (from), its effect ({ kind: share }). The 의뢰 titles are
 *  game.js QUESTS', the conquest ones TITLES', the last two the 옥새 상점's. */
export const TITLE_FX = {
  // 정복 칭호 (game.js TITLES: one more every three grounds conquered)
  '초보 사냥꾼': { look: 'plain', from: '정복 칭호, 왕초보사냥터 의뢰', fx: { exp: 0.02 } },
  '사냥꾼': { look: 'fine', from: '정복 칭호 (사냥터 3곳)', fx: { exp: 0.04 } },
  '숙련된 사냥꾼': { look: 'fine', from: '정복 칭호 (사냥터 6곳)', fx: { gold: 0.04 } },
  '용사': { look: 'fine', from: '정복 칭호 (사냥터 9곳)', fx: { move: 0.04 } },
  '영웅': { look: 'fine', from: '정복 칭호 (사냥터 12곳)', fx: { exp: 0.06 } },
  '전설': { look: 'fine', from: '정복 칭호 (사냥터 15곳)', fx: { drop: 0.06 } },
  // 칭호 의뢰 (game.js QUESTS)
  '쥐잡이': { look: 'plain', from: '칭호 의뢰', fx: { gold: 0.04 } },
  '땅꾼': { look: 'jade', from: '칭호 의뢰', fx: { exp: 0.04 } },
  '사슴 사냥꾼': { look: 'jade', from: '칭호 의뢰', fx: { move: 0.04 } },
  '퇴마사': { look: 'ink', from: '칭호 의뢰', fx: { drop: 0.04 } },
  '도깨비 잡이': { look: 'violet', from: '칭호 의뢰', fx: { gold: 0.04 } },
  '승급자': { look: 'plain', from: '칭호 의뢰', fx: { exp: 0.04 } },
  '탈명의 경지': { look: 'violet', from: '칭호 의뢰', fx: { exp: 0.06 } },
  '현세의 고수': { look: 'silver', from: '칭호 의뢰', fx: { gold: 0.06 } },
  '천하의 지존': { look: 'gold', from: '칭호 의뢰', fx: { exp: 0.06, move: 0.04 } },
  '레이드 대원': { look: 'frost', from: '칭호 의뢰', fx: { raid: 0.04 } },
  '전설의 용사': { look: 'gold', from: '칭호 의뢰', fx: { raid: 0.06 } },
  '빛을 본 자': { look: 'silver', from: '칭호 의뢰', fx: { drop: 0.04 } },
  '수집가': { look: 'silver', from: '칭호 의뢰', fx: { drop: 0.06 } },
  '백전노장': { look: 'ink', from: '칭호 의뢰', fx: { exp: 0.04 } },
  '불굴': { look: 'ink', from: '칭호 의뢰', fx: { move: 0.04 } },
  '팔방미인': { look: 'rose', from: '칭호 의뢰', fx: { gold: 0.04 } },
  '만능의 협객': { look: 'gold', from: '칭호 의뢰', fx: { exp: 0.06 } },
  '장비 수집가': { look: 'silver', from: '칭호 의뢰', fx: { drop: 0.06 } },
  '숙련자': { look: 'jade', from: '칭호 의뢰', fx: { exp: 0.04 } },
  '사냥의 달인': { look: 'gold', from: '칭호 의뢰', fx: { drop: 0.06 } },
  '멋쟁이': { look: 'rose', from: '칭호 의뢰', fx: { move: 0.04 } },
  '장안의 멋쟁이': { look: 'rose', from: '칭호 의뢰', fx: { move: 0.06 } },
  '패왕': { look: 'gold', from: '칭호 의뢰 (쟁)', fx: { jaeng: 0.04 } },
  '막타 장인': { look: 'gold', from: '칭호 의뢰 (쟁)', fx: { jaengBoss: 0.06 } },
  '위험을 즐기는 자': { look: 'flame', from: '칭호 의뢰 (위험도)', fx: { gold: 0.06 } },
  '한계 너머': { look: 'flame', from: '칭호 의뢰 (위험도)', fx: { exp: 0.06 } },
  '절대 위험': { look: 'flame', from: '칭호 의뢰 (위험도)', fx: { exp: 0.04, drop: 0.04 } },
  // 피해 칭호 (2026-12-05, game.js QUESTS의 끝): 싸움으로 얻는 칭호는 피해를 올린다
  '백귀를 벤 칼': { look: 'ink', from: '칭호 의뢰 (몬스터 3만)', fx: { huntDmg: 0.06 } },
  '보스 사냥꾼': { look: 'flame', from: '칭호 의뢰 (보스 100번)', fx: { bossDmg: 0.08 } },
  '만마의 적': { look: 'blood', from: '칭호 의뢰 (몬스터 10만)', fx: { dmg: 0.06, huntDmg: 0.04 } },
  '천하무쌍': { look: 'blood', from: '칭호 의뢰 (레이드 30번)', fx: { dmg: 0.08, bossDmg: 0.04 } },
  '혈풍의 길': { look: 'blood', from: '칭호 의뢰 (위험도 X 20곳)', fx: { dmg: 0.1 } },
  // 지역 정복 (game.js REGION_QUESTS, 2026-12-11) 과 긴 의뢰
  '국내성의 수호자': { look: 'fine', from: '칭호 의뢰 (국내성 모두 정복)', fx: { exp: 0.04 } },
  '대륙을 누빈 자': { look: 'jade', from: '칭호 의뢰 (대륙 모두 정복)', fx: { gold: 0.05 } },
  '섬의 개척자': { look: 'jade', from: '칭호 의뢰 (환상의 섬 모두 정복)', fx: { drop: 0.05 } },
  '하늘 아래 길잡이': { look: 'silver', from: '칭호 의뢰 (하늘 아래 모두 정복)', fx: { move: 0.05 } },
  '지옥 순례자': { look: 'flame', from: '칭호 의뢰 (지옥 모두 정복)', fx: { huntDmg: 0.05 } },
  '천축 구법승': { look: 'gold', from: '칭호 의뢰 (천축 모두 정복)', fx: { exp: 0.05 } },
  '서라벌의 문지기': { look: 'gold', from: '칭호 의뢰 (서라벌 모두 정복)', fx: { bossDmg: 0.05 } },
  '이계 방랑자': { look: 'violet', from: '칭호 의뢰 (이계 모두 정복)', fx: { drop: 0.06 } },
  '심연을 본 자': { look: 'blood', from: '칭호 의뢰 (심연 모두 정복)', fx: { dmg: 0.05 } },
  '백귀 토벌대': { look: 'ink', from: '칭호 의뢰 (백귀의 땅 모두 정복)', fx: { dmg: 0.06, huntDmg: 0.04 } },
  '바람을 쫓는 자': { look: 'myth', from: '칭호 의뢰 (바람의 이야기 10장)', fx: { exp: 0.06, drop: 0.04 } },
  '삼재의 지존': { look: 'gold', from: '칭호 의뢰 (세 직업 9차)', fx: { dmg: 0.06 } },
  '바람을 읽는 자': { look: 'silver', from: '칭호 의뢰 (이번 주의 땅 상자 10번)', fx: { gold: 0.06 } },
  '사귐의 달인': { look: 'rose', from: '칭호 의뢰 (친구 8명)', fx: { exp: 0.04 } },
  // 정파·사파 계급 (game.js sideGain, data.js SIDES): 셋째 계급부터
  '협객': { look: 'silver', from: '정파 공적 60', fx: { exp: 0.04 } },
  '대협': { look: 'gold', from: '정파 공적 150', fx: { raid: 0.04 } },
  '무림맹 장로': { look: 'gold', from: '정파 공적 350', fx: { raid: 0.06 } },
  '무림맹주': { look: 'tiger', from: '정파 공적 800', fx: { raid: 0.06, move: 0.04 } },
  '흑도 무사': { look: 'ink', from: '사파 공적 60', fx: { gold: 0.04 } },
  '사도 고수': { look: 'flame', from: '사파 공적 150', fx: { jaeng: 0.04 } },
  '사도련 장로': { look: 'flame', from: '사파 공적 350', fx: { raid: 0.06 } },
  '사도련주': { look: 'myth', from: '사파 공적 800', fx: { jaeng: 0.06, gold: 0.04 } },
  // 요괴 도감 (codex.js CODEX_MILES)
  '요괴 사냥꾼': { look: 'violet', from: '요괴 도감 (별 60개)', fx: { exp: 0.04 } },
  '요괴 박사': { look: 'gold', from: '요괴 도감 (별 300개)', fx: { drop: 0.04 } },
  '백귀야행 기록자': { look: 'frost', from: '요괴 도감 (모든 별)', fx: { exp: 0.06, drop: 0.04 } },
  // 옥새 상점 (game.js, 통합 대항전)
  '옥새의 주인': { look: 'seal', from: '옥새 상점 (통합 대항전)', fx: { relic: 0.15 } },
  '백호성의 패자': { look: 'tiger', from: '옥새 상점 (통합 대항전 1위)', fx: { grandDmg: 0.06 } },
  '사신의 수호자': { look: 'sasin', from: '옥새 상점 (통합 대항전)', fx: { grandDmg: 0.04, relic: 0.075 } },
  // 성주 (warperks.js CASTLE): 통합 대항전 1위 문파, 다음 판까지만 (지면 내려놓음)
  '장안성주': { look: 'tiger', from: '통합 대항전 1위 (다음 판까지)', fx: { grandDmg: 0.04, gold: 0.04 } },
  // 무훈 상점 (game.js MARK_SHOP, 2026-12-10): 대항전, 쟁, 무한장의 무훈 증표로
  '무훈의 장수': { look: 'flame', from: '무훈 상점 (리그, 무한장)', fx: { war: 0.05, jaeng: 0.05 } },
  '천하명장': { look: 'myth', from: '무훈 상점 (리그 절정 이상)', fx: { war: 0.05, jaeng: 0.05, muhan: 0.04 } },
  // 무한장 명예 등급 (game.js MUHAN_TIERS, 연의 ArenaRewardTitle): 등급에 오르면 그 이름의 칭호, 2026-12-09부터 무한장 피해 +2~8%
  '도전자': { look: 'plain', from: '무한장 명예 등급', fx: { muhan: 0.02 } },
  '결투자': { look: 'fine', from: '무한장 명예 등급', fx: { muhan: 0.03 } },
  '승부사': { look: 'silver', from: '무한장 명예 등급', fx: { muhan: 0.04 } },
  '결투에 굶주린': { look: 'flame', from: '무한장 명예 등급', fx: { muhan: 0.05 } },
  '명예로운 승부사': { look: 'gold', from: '무한장 명예 등급', fx: { muhan: 0.06 } },
  '전투의 악귀': { look: 'blood', from: '무한장 명예 등급', fx: { muhan: 0.07 } },
  '무한장의 패자': { look: 'tiger', from: '무한장 명예 등급', fx: { muhan: 0.08 } },
  // 숨은 칭호 (HIDDEN_TITLES 아래): 이상한 짓을 오래 한 사람에게만
  '거지의 벗': { look: 'ink', from: '숨은 칭호', fx: { drop: 0.04 } },
  '주막 단골': { look: 'rose', from: '숨은 칭호', fx: { gold: 0.04 } },
  '황금을 쫓는 자': { look: 'gold', from: '숨은 칭호', fx: { gold: 0.06 } },
  '잠수의 달인': { look: 'plain', from: '숨은 칭호', fx: { exp: 0.02 } },
  '칠전팔기': { look: 'ink', from: '숨은 칭호', fx: { huntDmg: 0.04 } },
  '음매': { look: 'frost', from: '숨은 칭호', fx: { bossDmg: 0.04 } },
  // (2026-12-14: 이름이 지역 의뢰 「지옥 순례자」와 같아 그 효과를 덮었다 — 숨은 쪽 이름을 바꿈)
  '무간의 순례자': { look: 'blood', from: '숨은 칭호', fx: { dmg: 0.04 } },
  '천마': { look: 'myth', from: '숨은 칭호', fx: { bossDmg: 0.06 } },
  '구천의 주인': { look: 'myth', from: '숨은 칭호', fx: { bossDmg: 0.08 } },
  // AI가 달던 칭호 (2026-12-14 사용자 "칭호도 AI가 끼는 게 많은데 막상 플레이어가 얻을 수 있는 건 아닌 게 있어서"): 의뢰, 상점, 리그로
  '천하제일검': { look: 'myth', from: '칭호 의뢰 (무한장 1위, 콜로세움 챔피언, 주말 토너먼트 우승)', fx: { dmg: 0.06, muhan: 0.04 } },
  '패천신군': { look: 'myth', from: '칭호 의뢰 (사도련주, 쟁 문파 1위 30번)', fx: { jaeng: 0.08 } },
  '검성': { look: 'myth', from: '칭호 의뢰 (한 직업으로 무한장 1000명, 최고 30연승)', fx: { muhan: 0.06, dmg: 0.03 } },
  '절대고수': { look: 'myth', from: '칭호 의뢰 (모든 레이드 신화 승리)', fx: { raid: 0.08, bossDmg: 0.04 } },
  '혈풍의 군주': { look: 'myth', from: '칭호 의뢰 (위험도 X 40곳)', fx: { dmg: 0.1, huntDmg: 0.04 } },
  '불패의 무신': { look: 'myth', from: '칭호 의뢰 (무한장 100연승, 대항전 여섯 전장 모두 S)', fx: { muhan: 0.06, war: 0.04 } },
  '만인지상': { look: 'myth', from: '칭호 의뢰 (리그 현경)', fx: { war: 0.06, grandDmg: 0.04 } },
  '일대종사': { look: 'gold', from: '칭호 의뢰 (모든 직업 9차)', fx: { exp: 0.06, dmg: 0.04 } },
  '강호의 별': { look: 'gold', from: '무훈 상점 (리그 초절정 이상)', fx: { gold: 0.06, exp: 0.04 } },
  '무림의 기둥': { look: 'gold', from: '칭호 의뢰 (대항전 100판, 70승)', fx: { war: 0.06 } },
  '검귀': { look: 'gold', from: '칭호 의뢰 (무한장 3000명)', fx: { muhan: 0.05, dmg: 0.03 } },
  '창룡': { look: 'gold', from: '칭호 의뢰 (바닷속, 용궁, 해저동굴 숙련 ★3)', fx: { bossDmg: 0.05, move: 0.03 } },
  '철혈의 장수': { look: 'gold', from: '칭호 의뢰 (쟁 보스 막타 50번)', fx: { jaengBoss: 0.08 } },
  // 정복 칭호 뒷단 (2026-12-14: 정복 칭호가 사냥터 15곳에서 멈췄다. 30, 45, 60, 75곳)
  '강호의 사냥꾼': { look: 'jade', from: '정복 칭호 (사냥터 30곳)', fx: { exp: 0.05, gold: 0.02 } },
  '팔도의 사냥꾼': { look: 'silver', from: '정복 칭호 (사냥터 45곳)', fx: { exp: 0.05, drop: 0.03 } },
  '천하의 사냥꾼': { look: 'flame', from: '정복 칭호 (사냥터 60곳)', fx: { huntDmg: 0.06, exp: 0.03 } },
  '바람의 사냥꾼': { look: 'tiger', from: '정복 칭호 (사냥터 75곳)', fx: { huntDmg: 0.08, exp: 0.04 } },
};

// 숨은 칭호 (2026-12-10 사용자 "이스터에그적 요소도 게임성 확인할것"): 숨은 것이 끝없는 지옥 줄(맨 끝)에만 몰려 있어서, 처음부터 할 수 있는
// 엉뚱한 짓에도 작은 보상을. 칭호 창 「아직 없는 칭호」에 「???」와 옛 바람 말투의 귀띔(참인 것만)으로 보이고, 얻는 순간 띠와 외침.
// key: game.js eggCount가 세는 것. 효과는 다른 칭호처럼 작게(+2~6%).
export const HIDDEN_TITLES = [
  { title: '거지의 벗', key: 'alms', need: 20, hint: '"국내성 거지는 스무 번 적선한 이를 벗이라 부른다더군."' },
  { title: '주막 단골', key: 'meal', need: 30, hint: '"주막에서 서른 상을 비운 손님은 주모가 이름을 외운다오."' },
  { title: '황금을 쫓는 자', key: 'treasure', need: 30, hint: '"보물을 지고 달아나는 놈들, 서른을 잡으면 금빛이 몸에 밴다 하네."' },
  { title: '잠수의 달인', key: 'idle', need: 1, hint: '"마을 한가운데서 세 각(3분) 동안 꼼짝 않는 자가 있다던데… 무슨 수련인지."' },
  { title: '칠전팔기', key: 'death', need: 77, hint: '"일흔일곱 번 유령이 되고도 일어선 자, 그런 이는 쉬이 쓰러지지 않지."' },
  { title: '음매', key: 'cow', need: 10, hint: '"없다는 들판의 소 왕을 열 번 눕힌 자가 있다지. 음매."' },
  { title: '무간의 순례자', key: 'hell', need: 4, hint: '"끝없는 지옥 네 층을 모두 정복한 자만이 받는 이름이 있다네."' },
  { title: '천마', key: 'cheonma', need: 100, hint: '"기린산의 천마를 백 번 눕힌 자는 스스로 천마라 불린다지."' },
  { title: '구천의 주인', key: 'gucheon', need: 1, hint: '"끝없는 지옥과 사흉의 땅, 없다는 들판까지 다 밟은 자가 있다면 구천이 그를 섬기리라."' },
];

// 칭호 연마 (2026-12-17 사용자 "재화 활용 방안 다 진행해줘": 쌓이던 무한장 열쇠): 무한장에서 얻은 칭호(from에 「무한장」)의 효과를
// 단마다 모든 갈래 +step, max단까지. 값은 무한장 열쇠 cost[단]. 단은 progress.titleHone = { 칭호: 단 } (game.js가 setTitleHoneSrc로 읽게 함).
export const HONE = { max: 3, step: 0.01, cost: [300, 600, 1000] };
let honeSrc = () => null;
const honed = new Map();
/** Where the 연마 levels are read from (game.js: () => progress.titleHone). */
export function setTitleHoneSrc(f) { honeSrc = f; honed.clear(); }
/** A title's 연마 단 (0~HONE.max). */
export function titleHoneOf(t) {
  const m = honeSrc();
  return Math.max(0, Math.min(HONE.max, (m && m[t]) | 0));
}
/** Whether a title takes 연마: won in the 무한장 and with an effect. */
export function titleHoneable(t) {
  const d = TITLE_FX[t];
  return !!(d && /무한장/.test(d.from || '') && Object.keys(d.fx || {}).length);
}
/** A title's definition (one not in the table, as an AI's own: its look given, no effect); its 연마 added to every effect. */
export function titleDef(t) {
  const d = TITLE_FX[t];
  if (!d) return AI_TITLE_LOOK[t] && { look: AI_TITLE_LOOK[t], from: '', fx: {} } || { look: 'plain', from: '', fx: {} };
  const n = titleHoneable(t) ? titleHoneOf(t) : 0;
  if (!n) return d;
  const key = t + '|' + n; // (TITLE_FX의 fx는 모듈을 읽을 때만 바뀐다: muhanreward.js TIER_FX)
  let h = honed.get(key);
  if (!h) {
    h = { ...d, hone: n, fx: Object.fromEntries(Object.entries(d.fx).map(([k, v]) => [k, Math.round((v + HONE.step * n) * 1000) / 1000])) };
    honed.set(key, h);
  }
  return h;
}
export function titleLook(t) {
  return TITLE_LOOK[titleDef(t).look] || TITLE_LOOK.plain;
}
/** Its effect in words ("경험치 +2%, 이동속도 +2%"), or '' for none. */
export function titleFxText(t) {
  const fx = titleDef(t).fx || {};
  return Object.entries(fx).map(([k, v]) => `${FX_KIND[k].text} +${Math.round(v * 100)}%`).join(', ');
}
/** The share a kind of effect adds where it works: (title, kind, mode) → 1 + share, or 1. */
export function titleK(t, kind, mode) {
  if (!t) return 1;
  const v = (titleDef(t).fx || {})[kind];
  const w = FX_KIND[kind] && FX_KIND[kind].where;
  return v && mode && (w === 'any' || w.split('+').includes(mode)) ? 1 + v : 1;
}
/** The title as a line of HTML (「…」 in its look's colours), for the windows and the war's boards. */
export function titleHtml(t, small = false) {
  if (!t) return '';
  return `<span class="ttl ttl-${titleDef(t).look}${small ? ' ttl-s' : ''}">「${t}」</span>`;
}

// ------------------------------------------------ the AI's titles
// A fighter of the 대항전·쟁·레이드 wears a title by its 급 (war.js AI_TIERS): the 초절정 always, one of their own the players
// never get (crimson); the 절정 most often, the players' own gold ones; the lower 급 seldom, and plainer the lower.
// In 통합 대항전 the top fighter of a guild, when it is 초절정 or 절정, may wear the 옥새 상점's two, so the player sees them
// on others first. Drawn over the head only for the notable (war.js drawBody: an ace, a 초절정·절정, the wearer of an 옥새
// title); every title is on the boards.
// (2026-12-14: every AI title is now a player's too, its look in TITLE_FX; this is for any left out)
const AI_TITLE_LOOK = {};
// (2026-12-05 사용자 "AI도 전부 낄 것, 모두가 끼는 장비 개념": 모든 급이 칭호를 단다, p 1)
export const AI_TITLES = {
  peak: { p: 1, list: ['천하제일검', '무림맹주', '패천신군', '검성', '절대고수', '혈풍의 군주', '구천의 주인', '불패의 무신', '만인지상', '천마'] },
  server: { p: 1, list: ['천하의 지존', '전설의 용사', '패왕', '막타 장인', '절대 위험', '한계 너머', '만능의 협객', '천하무쌍', '만마의 적', '혈풍의 길', '일대종사', '강호의 별', '무림의 기둥', '검귀', '창룡', '철혈의 장수'] },
  high: { p: 1, list: ['탈명의 경지', '현세의 고수', '백전노장', '사냥의 달인', '레이드 대원', '위험을 즐기는 자', '영웅', '숙련자', '수집가', '백귀를 벤 칼', '보스 사냥꾼'] },
  upper: { p: 1, list: ['용사', '숙련된 사냥꾼', '퇴마사', '도깨비 잡이', '승급자', '불굴', '장안의 멋쟁이', '팔방미인'] },
  mid: { p: 1, list: ['사냥꾼', '쥐잡이', '땅꾼', '사슴 사냥꾼', '멋쟁이', '빛을 본 자'] },
  low: { p: 1, list: ['사냥꾼', '쥐잡이', '땅꾼', '멋쟁이'] },
  newbie: { p: 1, list: ['초보 사냥꾼'] },
};
/** In 통합 대항전: a guild's first fighter (초절정·절정) wears 백호성의 패자 so often (one on the field at most), else 옥새의 주인 so
 *  often; its second 옥새의 주인. (About one 백호성의 패자 a war in two, two or three 옥새의 주인 in four guilds.) */
export const AI_GRAND_TITLES = { first: { tiger: 0.25, seal: 0.4 }, second: { seal: 0.2 } };
