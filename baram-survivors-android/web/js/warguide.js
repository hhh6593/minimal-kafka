// 대항전 가이드 (2026-11-30, 사용자 "대항전 자체가 각 포지션별로 어떻게 플레이해야 하는지가 명확하지 않아"): a coach-mark walk
// through a war. The screen goes dark but for what the step is about (a HUD gauge, the minimap, a key, the objective on the
// field, the hero), a short box beside it; a tap goes on, 건너뛰기 ends it. The war waits while it is open (war.js War.hold).
//
// It is all tables: what each war is (GUIDE_MODES, by the war's id in war.js WARS), what each role does (GUIDE_ROLES, by
// war.js ROLES) and what a role does in that war (GUIDE_MODE_ROLE), and the steps every war shares (GUIDE_COMMON). war.js
// says where each target is on the screen (guideTargets): this file only draws and steps.
//
// A step: { t: title, x: text or (info) => text, at: target or [targets] or (info) => target, when: (info) => bool }.
// info: { id, mode, role, atk } — atk: our side attacks (현무전 공성, 주작전's first half), else defends.
// Targets (war.js guideTargets): 'hud:bars' 'hud:ours' 'hud:theirs' 'hud:timer' 'hud:line' 'hud:cmdbar' 'hud:minimap',
// a DOM key '#war-tac' …, '#a||#b' (the first shown now), 'hero', and the field's own { obj: 'flag' | 'cmd' | 'cart' | 'road' |
// 'gate' | 'postern' | 'scout' | 'shrine' | 'spawn' | 'ggate' | 'relicSpot' | 'carrier' | 'altar', i, team, near } (the camera
// is taken to it). No target: the box in the middle, no hole.
// Player-visible wording: Korean, in-world, no em dashes or middle dots.

/** The wars, by war.js WARS id. */
export const GUIDE_MODES = {
  // 청룡전: 거점 점령 (war.js capture)
  cheong: [
    { t: '청룡전: 거점 점령', x: '길림 들판의 거점 셋(청, 중앙, 적)을 차지해 버티는 싸움입니다. 쥔 거점 하나당 1초에 1점. 먼저 450점에 닿거나, 5분이 끝났을 때 점수가 많은 문파가 이깁니다.' },
    { t: '점수와 남은 시간', x: '위쪽 막대가 두 문파의 점수입니다. 왼쪽 파랑이 우리, 오른쪽 빨강이 적, 가운데가 남은 시간.', at: 'hud:bars' },
    { t: '거점의 주인', x: '이 줄에 거점 셋의 주인이 보입니다. ●는 우리, ○는 적, ◌는 아직 주인이 없는 거점입니다.', at: 'hud:line' },
    { t: '중앙 거점', x: '처음엔 주인이 없고 두 문파가 가장 많이 부딪히는 곳입니다. 원 안에 우리만 서 있으면 깃발이 넘어오고, 적과 함께 서 있으면 둘 이상 많아야 넘어옵니다. 원 둘레의 띠가 점령 진행입니다.', at: { obj: 'flag', i: 1 } },
    { t: '우리 청 거점', x: '처음부터 우리 것이지만 비워 두면 적이 빼앗아 갑니다. 1분대가 주로 지키고, 보급 상자는 이곳(가까운 우리 거점)으로 가져오면 점수 15점입니다.', at: { obj: 'flag', i: 0 } },
    { t: '정찰 초소', x: '초소 원 안에 3초 서 있으면 30초 동안 적의 위치가 미니맵에 드러나고 우리 피해가 10% 오릅니다.', at: { obj: 'scout', i: 0 } },
    { t: '미니맵', x: '마름모가 거점입니다. 우리 색, 적 색으로 주인을 보여 주고, 노랗게 깜빡이면 다투는 중입니다. 누르면 크게 볼 수 있습니다.', at: 'hud:minimap' },
    { t: '진영대장', x: '아래 막대는 양쪽 진영대장의 체력입니다. 청룡전에서 적 진영대장을 쓰러뜨리면 우리 점수에 40점이 더해집니다.', at: 'hud:cmdbar' },
  ],
  // 백호전: 대장전 (war.js commander)
  baekho: [
    { t: '백호전: 대장전', x: '백호성 안뜰의 싸움입니다. 적 진영대장을 쓰러뜨리면 그 자리에서 이깁니다. 5분이 끝나면 처치 점수에 대장의 남은 체력(가득이면 30점)을 더해 가립니다.' },
    { t: '대장과 처치 점수', x: '위쪽 막대는 양쪽 진영대장의 체력과 처치 점수입니다. 적 문파원을 하나 쓰러뜨릴 때마다 1점이고, 우리가 하나 쓰러지면 적이 1점입니다.', at: 'hud:bars' },
    { t: '우리 진영대장', x: '우리 진영 뒤에 서 있습니다. 쓰러지면 바로 집니다. 보급 상자를 대장 곁으로 가져오면 대장 체력이 10% 차오릅니다.', at: { obj: 'cmd', team: 0 } },
    { t: '적 진영대장', x: '단단하고 세게 칩니다. 발밑이 붉게 깜빡이면 큰 일격이 오니 붉은 칸 밖으로 비키세요. 혼자 들어가지 말고 분대가 모였을 때 함께 칩니다.', at: { obj: 'cmd', team: 1 } },
    { t: '미니맵', x: '노란 점이 양쪽 진영대장, 초록 점이 우리 문파원입니다. 우리 분대가 어디로 가는지 선으로 보입니다.', at: 'hud:minimap' },
    { t: '아래 막대', x: '양쪽 진영대장의 체력이 화면 아래에도 늘 보입니다. 적 막대가 줄면 총공격의 때입니다.', at: 'hud:cmdbar' },
  ],
  // 백호 난투: 3분 10 대 10 (war.js commander, short)
  nanjeon: [
    { t: '백호 난투', x: '정전 마당에서 10 대 10으로 3분 동안 싸웁니다. 처치 점수 70점을 먼저 따거나 적 진영대장을 쓰러뜨리면 이깁니다.' },
    { t: '대장과 처치 점수', x: '위쪽 막대는 양쪽 진영대장의 체력과 처치 점수입니다. 쓰러뜨릴 때마다 1점, 쓰러질 때마다 적이 1점. 3분이 끝나면 점수와 대장의 남은 체력으로 가립니다.', at: 'hud:bars' },
    { t: '적 진영대장', x: '발밑이 붉게 깜빡이면 큰 일격이 옵니다. 붉은 칸을 비키고, 분대가 모였을 때 함께 칩니다.', at: { obj: 'cmd', team: 1 } },
    { t: '백호 석상의 단', x: '단 위와 정전 양쪽 곁방에 신단이 깨어납니다. 계단이 좁아 먼저 올라 버티는 쪽이 유리합니다.', at: { obj: 'shrine', i: 0 } },
    { t: '미니맵', x: '노란 점이 양쪽 진영대장, 초록 점이 우리 문파원입니다. 누르면 크게 볼 수 있습니다.', at: 'hud:minimap' },
  ],
  // 주작전: 호위 (war.js escort)
  jujak: [
    { t: '주작전: 호위', x: '남문에서 본당까지 주작 불씨 수레를 미는 싸움입니다. 2분씩 공수를 바꾸고, 더 멀리 민 문파가 이깁니다. 둘 다 본당에 닿으면 더 빨리 닿은 쪽이 이깁니다. 전반은 우리가 호위합니다.' },
    { t: '주작 불씨 수레', x: '수레 둘레의 원이 미는 자리입니다. 원 안에 호위 쪽만 서 있으면 앞으로 굴러가고, 수비가 함께 서 있으면 호위가 둘 이상 많아야 느리게 갑니다. 수레 위 막대가 지금까지 민 거리입니다.', at: { obj: 'cart' } },
    { t: '남은 길', x: '점선이 본당까지 남은 길입니다. 길 끝에 닿으면 그 반의 호위가 끝납니다. 적은 이 길목 어딘가에 숨어 기다리기도 합니다.', at: { obj: 'road' } },
    { t: '민 거리', x: '위쪽 막대는 두 문파가 민 거리입니다. 지금 호위하는 쪽에 "호위 중"이 붙습니다.', at: 'hud:bars' },
    { t: '전반과 후반', x: '전반인지 후반인지, 누가 호위하는지, 수레가 움직이면 ▶가 이 줄에 붙습니다.', at: 'hud:line' },
    { t: '보급과 대장', x: '보급 상자를 수레 곁으로 가져오면 호위 쪽은 수레가 빨라지고, 수비 쪽은 수레를 잠시 멈춥니다. 수비 쪽 진영대장을 쓰러뜨리면 수레가 15초 동안 빨라집니다.', at: 'hud:minimap' },
  ],
  // 현무전: 수성과 공성 (war.js siege)
  hyeonmu: [
    { t: '현무전: 공성', when: i => i.atk, x: '현무성 남문을 치는 쪽입니다. 5분 안에 성문을 부수고 성 안의 수성대장을 쓰러뜨려야 이깁니다. 성문이 서 있는 동안 수성대장은 맞지 않습니다.' },
    { t: '현무전: 수성', when: i => !i.atk, x: '현무성 남문을 지키는 쪽입니다. 5분 동안 수성대장이 살아 있으면 이깁니다. 성문이 무너져도 대장만 지키면 됩니다.' },
    { t: '현무 성문', x: i => (i.atk ? '성문 위 막대가 남은 체력입니다. 모두의 공격이 성문에 닿고, 보급 상자를 성문 앞까지 가져오면 공성 화약으로 7%가 깎입니다.' : '우리 성문입니다. 닫힌 성문은 우리도 지나가지 못합니다. 보급 상자를 성문 안쪽까지 가져오면 성문이 5% 수리됩니다.'), at: { obj: 'gate' } },
    { t: '쪽문', x: i => (i.atk ? '수성 쪽만 걸어서 드나드는 출입구입니다. 적은 여기로 나와 충차를 불태우고 옆을 칩니다.' : '우리만 걸어서 드나드는 출입구입니다. 돌진이나 순간이동으로는 지나가지 못합니다. 충차를 불태우러 나갈 때 씁니다.'), at: { obj: 'postern' } },
    { t: '충차', x: i => (i.atk ? '45초쯤부터 우리 진영에서 충차가 나옵니다. 충차 곁(2칸 반)에 적보다 많이 서면 성문으로 굴러가 성문을 칩니다. 곁을 지켜 주세요.' : '45초쯤부터 적 충차가 성문으로 굴러옵니다. 쪽문으로 나가 충차 곁에 서면 불탑니다. 곁에 선 사람이 많을수록 빨리 탑니다.') },
    { t: '공성 진행', x: '위쪽 막대는 공성과 수성의 형세입니다. 성문이 무너지면 공성 쪽 진영이 성문 앞으로 옮겨 옵니다.', at: 'hud:bars' },
    { t: '미니맵', x: '주황 띠가 성문입니다. 우리 분대가 가는 곳이 선으로 보입니다.', at: 'hud:minimap' },
  ],
  // 통합 대항전 (war.js GRAND, grandPlan, thinkGrand; docs 「통합 대항전」): four guilds, the gates, the 보물 carried, the 단상.
  // Its HUD: the four bars and the clock (hud:bars), the DOM panel #grand-hud (#grand-phase, #grand-gates, #grand-relic,
  // #grand-altar shown once the 단상 is held). Field objects: ggate (near: our camp's), relicSpot, carrier, altar.
  grand: [
    { t: '통합 대항전', x: '네 문파가 15명씩 6분 동안 백호성 정전을 두고 싸웁니다. 바깥뜰에서 수문을 부수고 정전 건물 안으로 들어가 보물(사신의 옥새)을 차지하고, 백호 석상 앞 단상에 바쳐 지킵니다. 단상을 60초 내리 지키면 바로 이기고, 아니면 6분 끝에 봉헌 점수가 가장 많은 문파가 이깁니다.' },
    { t: '봉헌 점수와 시간', x: '위쪽 막대 넷이 네 문파의 봉헌 점수입니다. ♛는 지금 단상의 주인, ◆는 보물을 나르는 문파. 가운데 시계는 마지막 1분에 붉어지고, 그때부터 점수가 두 배입니다.', at: 'hud:bars' },
    { t: '지금 단계', x: '1단계 수문, 2단계 난전, 3단계 운반, 4단계 단상. 이 줄이 지금 해야 할 일을 알려 줍니다.', at: '#grand-phase' },
    { t: '수문', x: '정전으로 드는 문은 서문과 동문 둘입니다(북문과 남문은 끝까지 닫힌 정문). 무너지기 전까지 모두에게 닫혀 있고, 돌진이나 순간이동으로도 넘지 못합니다. 어느 문파든 어느 문이든 칠 수 있습니다. 무너진 문의 금빛 칸을 밟으면 정전 안(남쪽 문)으로 들어가고, 정전 남쪽 문의 출구 칸으로 다시 나옵니다. 이 문이 우리 진영에서 가장 가깝습니다.', at: { obj: 'ggate', near: true } },
    { t: '문의 체력', x: '서문과 동문의 남은 체력입니다. 첫 문이 무너지고 20초 뒤 남은 문도 열립니다. 2분 30초까지 하나도 무너지지 않으면 가장 약한 문이 저절로 무너집니다.', at: '#grand-gates' },
    { t: '보물', x: '남은 문이 열릴 때(첫 문이 무너지고 20초 뒤) 정전 안 네 귀퉁이 가운데 한 곳에 보물이 나타납니다. 곁에 우리 문파만 1초 서 있으면 줍고, 두 문파가 함께 있으면 멈춥니다. 20초 동안 아무도 건드리지 않으면 다른 자리로 옮겨 갑니다.', at: { obj: 'relicSpot', i: 0 } },
    { t: '운반과 호위', x: '운반자는 걸음이 느리고 돌격 기술을 쓰지 못하며 진영에 숨지도 못합니다. 쓰러지면 보물이 그 자리에 떨어집니다. 우리 운반자는 둘러싸 지키고, 남의 운반자는 집중으로 찍어 다 함께 노리세요. 이 줄이 보물의 형편을 알려 줍니다.', at: [{ obj: 'carrier' }, '#grand-relic'] },
    { t: '중앙 단상', x: '보물을 든 채 이 원 안에서 다른 문파 없이 3초 버티면 봉헌됩니다. 봉헌한 문파는 보물이 단상에 있는 동안 1초에 1점을 얻습니다. 다른 문파가 원 안에 서 있으면 3초에 걸쳐 빼앗깁니다(우리 문파원이 원 안에 있으면 그만큼 느려질 뿐 막지는 못합니다), 빼앗은 쪽도 다시 3초 바쳐야 점수가 납니다.', at: { obj: 'altar' } },
    { t: '60초 수호', x: '단상을 60초 내리 지키면 그 자리에서 이깁니다(3분이 지난 뒤부터, 그 전에 60초를 채우면 3분이 되는 순간). 단상을 차지하면 보물 줄 아래에 수호 막대가 나타납니다. 원 안의 적을 몰아내야 지킬 수 있습니다. 시간이 끝날 때 봉헌이나 탈환 중이면 최대 20초 연장됩니다.', at: '#grand-altar||#grand-relic' },
    { t: '진영', x: '진영 3칸 안은 맞지도 때리지도 않습니다. 보물 운반자만은 예외라 진영에 숨을 수 없습니다.', at: { obj: 'spawn', team: 0 } },
    { t: '미니맵', x: '주황 띠가 서 있는 문, 흰 원이 단상(주인의 색), 금빛 ◆가 보물입니다. 누가 나르면 그 문파의 색 ◆에 금빛 고리가 붙습니다.', at: 'hud:minimap' },
  ],
};

/** What every war shares (after a war's own steps). */
export const GUIDE_COMMON = [
  // (통합 대항전 has its own four since 2026-11-30: war.js GRAND_COMMANDS; its line is #grand-cmd under the phase)
  { t: '지휘 선택', x: i => (i.mode === 'grand'
    ? '0:20부터 1분마다 화면 위에 지휘 선택 창이 뜹니다. 수문 집중(문이 서 있을 때, 우리 문에 전원), 보물(줍기, 호위, 운반자 추격), 단상(원 차지와 수비), 견제(앞선 문파나 남의 운반자 끊기) 가운데 하나를 고르면 문파의 분대들이 다음 1분 동안 그대로 움직입니다. 지금 지휘는 단계 줄 아래에 보입니다. 12초 안에 고르지 않으면 지휘관이 판단합니다.'
    : '0:20부터 1분마다 화면 위에 지휘 선택 창이 뜹니다. 돌격, 수비, 우회, 집결 가운데 하나를 고르면 문파의 분대들이 다음 1분 동안 그대로 움직입니다. 12초 안에 고르지 않으면 지휘관이 판단합니다.'),
  at: i => (i.mode === 'grand' ? '#grand-cmd||#grand-phase' : undefined) },
  { t: '전술', x: '집중: 곁의 적 하나(힐러, 약한 적, 대장 먼저)를 주변 아군이 8초 동안 함께 노립니다. 총공격: 12초 동안 공격이 오르고 덜 맞습니다. 후퇴: 8초 동안 물러나며 덜 맞고 체력을 되찾습니다. 싸움이 붙은 순간에 쓰세요.', at: '#war-tac' },
  { t: '전장 신단', when: i => i.mode !== 'grand', x: '1분쯤부터 옆자리에 신단이 깨어납니다(미니맵에 미리 표시). 원 안에 4초 동안 우리만 서 있으면 30초 동안 투신(공격), 금강(방어), 청풍(이동과 회복) 가운데 하나를 얻습니다.', at: 'hud:minimap' },
  { t: '현황과 모여', x: '현황은 두 문파원의 상태와 기여를, 모여는 주변 아군을 불러 나를 따르게 합니다.', at: ['#war-sb-btn', '#war-call-btn'] },
  { t: '가이드 다시 보기', x: '메뉴의 "대항전 가이드 보기"로 언제든 다시 볼 수 있습니다. 메뉴의 "대항전 가이드: 끔"으로 처음 안내를 끌 수 있습니다.', at: '#pause-btn' },
];

/** Each role (war.js ROLES), wherever it fights. */
export const GUIDE_ROLES = {
  tank: [
    { t: '역할: 탱커', x: '체력 +35%, 받는 피해 -20%. 6초마다 곁(3칸)의 적을 도발해 나를 치게 만듭니다. 받아 낸 피해와 도발이 기여도가 됩니다.', at: 'hero' },
    { t: '탱커의 자리', x: '분대의 맨 앞. 우리 힐러와 딜러보다 한두 칸 앞에서 적 무리에 먼저 닿으세요. 우리 힐러는 분대의 탱커를 따라붙습니다.', at: 'hero' },
    { t: '탱커가 먼저 막을 적', x: '우리 힐러와 서포터에게 달려드는 적 암살자를 먼저 붙잡으세요. 진영대장의 붉은 바닥은 비키고, 체력이 낮으면 한 걸음 물러나 치유를 받습니다.' },
  ],
  healer: [
    { t: '역할: 힐러', x: '회복 +60%. 가장 위태로운 아군을 살리는 것이 일입니다. 회복량과 부활이 기여도가 됩니다. 내 기원은 5칸 안의 아군에게 닿습니다.', at: 'hero' },
    { t: '힐러의 자리', x: '탱커나 우리 최강자, 보급을 든 아군의 바로 뒤 3~4칸. 앞줄보다 앞에 서지 마세요. 적 암살자는 힐러부터 노리니, 덮쳐 오면 탱커 쪽으로 물러나세요.', at: 'hero' },
    { t: '부활', x: '쓰러진 아군의 희미한 모습 위에 서 있으면 일으켜 세웁니다. 힐러는 두 배 빠릅니다. 한 명을 살리는 것이 적의 점수 하나를 지우는 일입니다.' },
  ],
  dps: [
    { t: '역할: 딜러', x: '주는 피해 +15%. 분대의 전담 힐러 한 명이 나를 따라다니며 치유합니다. 피해와 처치가 기여도가 됩니다.', at: 'hero' },
    { t: '딜러가 노릴 적', x: '적 힐러, 서포터, 기절이나 마비를 거는 적이 먼저입니다. 집중으로 하나를 찍으면 주변 아군이 함께 칩니다. 체력이 낮은 적을 마무리하세요.', at: '#war-tac' },
    { t: '딜러의 자리', x: '탱커의 바로 뒤나 옆. 원거리라면 사거리 끝에서 치고, 근접이라면 탱커가 붙은 뒤에 들어가세요. 혼자 앞서면 적 무리에 녹습니다.' },
  ],
  support: [
    { t: '역할: 서포터', x: '점령 속도 두 배, 보급을 들어도 느려지지 않습니다. 8초마다 곁의 아군을 보호하고 곁의 적에게 저주를 겁니다. 목표 기여가 기여도입니다.', at: 'hero' },
    { t: '서포터의 일', x: '거점, 정찰 초소, 보급 상자. 목표 위에 서 있는 시간이 곧 기여입니다. 아군 무리 한가운데 서면 보호가 여럿에게 닿습니다.' },
    { t: '서포터가 조심할 것', x: '적 암살자는 서포터도 노립니다. 멀리 떨어진 초소에 혼자 오래 서 있지 말고, 위험하면 탱커 쪽으로 물러나세요.' },
  ],
};

/** A role in a war: one step each, shown the first time that role fights that war. */
export const GUIDE_MODE_ROLE = {
  cheong: {
    tank: { t: '청룡전의 탱커', x: '거점 원 안에서 쓰러지지 않고 버티는 것이 일입니다. 원 안에 내가 살아 있으면 적은 그 거점을 쉽게 넘기지 못합니다.', at: { obj: 'flag', i: 1 } },
    healer: { t: '청룡전의 힐러', x: '거점 원 안에서 버티는 탱커의 뒤, 원 가장자리에 서세요. 원 안의 우리 수가 줄면 깃발이 넘어갑니다.', at: { obj: 'flag', i: 1 } },
    dps: { t: '청룡전의 딜러', x: '거점 원 안의 적부터 지우세요. 원 안 적의 수가 줄어야 깃발이 넘어옵니다.', at: { obj: 'flag', i: 1 } },
    support: { t: '청룡전의 서포터', x: '원 안의 서포터는 두 명 몫으로 셉니다. 비어 있는 거점과 정찰 초소를 먼저 돌리고, 다투는 거점에 들어가 저울을 기울이세요.', at: { obj: 'flag', i: 1 } },
  },
  baekho: {
    tank: { t: '백호전의 탱커', x: '적 진영대장에게 가는 길을 앞장서 여세요. 우리 대장 쪽으로 파고드는 적은 도발로 붙잡습니다.', at: { obj: 'cmd', team: 1 } },
    healer: { t: '백호전의 힐러', x: '처치 하나가 1점인 싸움입니다. 아군이 덜 쓰러지게, 쓰러지면 빨리 일으키세요. 그만큼 적의 점수가 줄어듭니다.', at: 'hud:bars' },
    dps: { t: '백호전의 딜러', x: '체력 낮은 적을 끝내 점수를 쌓고, 적 대장 곁이 비면 집중으로 대장을 찍으세요.', at: { obj: 'cmd', team: 1 } },
    support: { t: '백호전의 서포터', x: '보급 상자를 우리 대장 곁으로 가져오면 대장 체력 10%와 1점. 정찰 초소로 적의 위치를 드러내세요.', at: { obj: 'cmd', team: 0 } },
  },
  nanjeon: {
    tank: { t: '난투의 탱커', x: '좁은 마당이라 적이 한 번에 몰려옵니다. 신단의 계단 입구를 막고 버티세요.', at: { obj: 'shrine', i: 0 } },
    healer: { t: '난투의 힐러', x: '3분 동안 70점 싸움입니다. 쓰러진 아군을 빨리 일으키는 것이 곧 점수입니다.', at: 'hud:bars' },
    dps: { t: '난투의 딜러', x: '체력 낮은 적을 끝내 점수를 쌓으세요. 적 힐러를 먼저 끊으면 싸움이 빨리 기웁니다.', at: 'hud:bars' },
    support: { t: '난투의 서포터', x: '신단 원 안에 서 있는 시간이 곧 기여입니다. 아군 무리 곁에서 보호와 저주를 거세요.', at: { obj: 'shrine', i: 0 } },
  },
  jujak: {
    tank: { t: '주작전의 탱커', x: '호위일 땐 수레 앞쪽에서 길을 막는 적을 붙잡고, 수비일 땐 수레 원 안에 들어가 서 있기만 해도 수레가 느려집니다. 원 안에서 쓰러지지 마세요.', at: { obj: 'cart' } },
    healer: { t: '주작전의 힐러', x: '수레 원 안의 아군 뒤에 서세요. 원 안의 우리 수가 곧 수레의 속도입니다. 한 명이라도 덜 쓰러지게 하세요.', at: { obj: 'cart' } },
    dps: { t: '주작전의 딜러', x: '호위일 땐 수레 원 안의 적 수비를 먼저 지워 수레를 굴리고, 수비일 땐 원 안의 적 호위를 끊으세요.', at: { obj: 'cart' } },
    support: { t: '주작전의 서포터', x: '보급 상자를 수레까지 나르세요. 호위면 가속, 수비면 멈춤. 들고 가도 느려지지 않는 서포터의 몫입니다.', at: { obj: 'cart' } },
  },
  hyeonmu: {
    tank: { t: '현무전의 탱커', at: { obj: 'gate' }, x: i => (i.atk ? '성문 앞에서 쪽문으로 나온 적을 붙잡아 우리 딜러가 성문을 치게 하세요. 충차가 나오면 충차 곁에서 버팁니다.' : '쪽문으로 나가 충차 곁의 적을 붙잡고, 성문이 무너지면 수성대장 앞을 막으세요.') },
    healer: { t: '현무전의 힐러', at: { obj: 'gate' }, x: i => (i.atk ? '성문을 치는 무리의 뒤에 서세요. 충차 곁의 아군을 살려야 충차가 멈추지 않습니다.' : '성문 안쪽에서 쪽문으로 돌아오는 아군을 살리세요. 성문이 무너지면 수성대장 곁으로 갑니다.') },
    dps: { t: '현무전의 딜러', at: { obj: 'gate' }, x: i => (i.atk ? '성문을 치세요. 성문이 무너지면 곧장 수성대장을 집중합니다.' : '원거리라면 성문 안쪽에서 성문 앞의 충차와 적을 치고, 근접이라면 쪽문으로 나가 충차를 태우세요.') },
    support: { t: '현무전의 서포터', at: { obj: 'gate' }, x: i => (i.atk ? '보급 상자를 성문 앞까지 나르면 공성 화약으로 성문 7%. 충차 곁에 서서 우리 수를 늘리세요.' : '보급 상자를 성문 안쪽까지 나르면 성문 5% 수리. 충차가 오면 쪽문으로 나가 곁에 서세요.') },
  },
  grand: {
    tank: { t: '통합 대항전의 탱커', x: '수문 앞에선 문을 치는 우리 딜러 앞을 막고, 운반 중엔 우리 운반자 곁에서 그를 친 적을 도발로 붙잡으세요. 단상에선 원 안에 버티는 것이 곧 수비입니다.', at: { obj: 'altar' } },
    healer: { t: '통합 대항전의 힐러', x: '우리 운반자가 생기면 그 곁에 붙어 먼저 살리세요. 세 문파가 모두 운반자를 노립니다. 적 암살자는 운반자 곁의 힐러도 노리니 탱커 뒤에 서세요.', at: '#grand-relic' },
    dps: { t: '통합 대항전의 딜러', x: '수문 단계엔 문을 치세요. 문파원의 타격엔 상한이 있지만 내 타격엔 없습니다. 보물이 나오면 남의 운반자를 집중으로 찍어 떨어뜨리세요.', at: { obj: 'ggate', near: true } },
    support: { t: '통합 대항전의 서포터', x: '단상 원 안에 오래 서서 우리 수를 채우고, 운반자 곁에서 보호와 저주를 거세요. 원에 우리가 비면 4초 만에 빼앗깁니다.', at: { obj: 'altar' } },
  },
};

// ------------------------------------------------ choosing the steps

/** What was shown already (settings.warGuideSeen): 'm:<war>', 'r:<role>', 'mr:<war>:<role>'. */
function seenOf(settings) { return settings.warGuideSeen || (settings.warGuideSeen = {}); }

/**
 * The steps for this war: all of them (the 가이드 key), or, on the war's start, only what this hero has not seen (its war's
 * own steps the first time it fights that war, its role's the first time it plays that role, and the one about the role in
 * that war the first time of the two together). Marks them seen when `mark`.
 */
export function guideSteps(info, settings, all, mark = true) {
  const mode = GUIDE_MODES[info.id], roleS = GUIDE_ROLES[info.role] || [], mr = (GUIDE_MODE_ROLE[info.id] || {})[info.role];
  if (!mode) return [];
  const seen = seenOf(settings), km = 'm:' + info.id, kr = 'r:' + info.role, kmr = `mr:${info.id}:${info.role}`;
  const out = [];
  if (all || !seen[km]) out.push(...mode, ...GUIDE_COMMON.slice(0, -1));
  if (all || !seen[kr]) out.push(...roleS);
  if (mr && (all || !seen[kmr])) out.push(mr);
  if (out.length && (all || !seen[km])) out.push(GUIDE_COMMON[GUIDE_COMMON.length - 1]);
  if (mark) { seen[km] = 1; seen[kr] = 1; seen[kmr] = 1; }
  return out.filter(s => !s.when || s.when(info)).map(s => ({ ...s, x: typeof s.x === 'function' ? s.x(info) : s.x, at: typeof s.at === 'function' ? s.at(info) : s.at }));
}

// ------------------------------------------------ the overlay

let ui = null, run = null;
function makeUi() {
  if (ui) return ui;
  const st = document.createElement('style');
  st.textContent = `
  #war-guide { position: fixed; inset: 0; z-index: 70; touch-action: none; user-select: none; -webkit-user-select: none; }
  #war-guide[hidden] { display: none; }
  #war-guide canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
  #wg-box { position: absolute; box-sizing: border-box; width: min(340px, calc(100vw - 16px)); padding: 8px 10px 6px; background: rgba(28,18,8,0.97);
    border: 2px solid #c08a10; border-radius: 4px; color: #f4ead2; font: 13px/1.5 G11, sans-serif; box-shadow: 0 2px 10px rgba(0,0,0,0.6); }
  #wg-box b { display: block; color: #ffd27a; font: 700 14px G11, sans-serif; margin-bottom: 2px; }
  #wg-box p { margin: 0; word-break: keep-all; }
  #wg-box .wg-foot { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  #wg-box .wg-n { flex: 1; color: #b8a888; font: 11px G9, sans-serif; }
  #wg-box button { font: 700 12px G11, monospace; padding: 3px 10px; color: #f4e2c0; background: #2a1606; border: 2px solid #5a4630; }
  #wg-box button.go { border-color: #ffd040; color: #ffd040; }
  #wg-box .wg-tap { color: #8a7a60; font: 10px G9, sans-serif; text-align: right; margin-top: 2px; }
  @media (max-height: 420px) { #wg-box { font-size: 12px; line-height: 1.4; padding: 6px 8px 4px; } #wg-box b { font-size: 13px; } }
  `;
  document.head.append(st);
  const el = document.createElement('div');
  el.id = 'war-guide';
  el.hidden = true;
  el.innerHTML = '<canvas></canvas><div id="wg-box"><b></b><p></p><div class="wg-foot"><span class="wg-n"></span><button class="wg-skip">건너뛰기</button><button class="wg-prev">이전</button><button class="wg-next go">다음</button></div><div class="wg-tap">화면을 눌러도 다음으로 넘어갑니다</div></div>';
  document.body.append(el);
  const box = el.querySelector('#wg-box');
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
  el.addEventListener('click', e => { e.stopPropagation(); if (!box.contains(e.target)) go(1); });
  box.querySelector('.wg-next').onclick = e => { e.stopPropagation(); go(1); };
  box.querySelector('.wg-prev').onclick = e => { e.stopPropagation(); go(-1); };
  box.querySelector('.wg-skip').onclick = e => { e.stopPropagation(); close(); };
  addEventListener('keydown', e => {
    if (!run) return;
    if (['Enter', ' ', 'ArrowRight'].includes(e.key)) go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  ui = { el, cv: el.querySelector('canvas'), box, title: box.querySelector('b'), text: box.querySelector('p'), n: box.querySelector('.wg-n'), prev: box.querySelector('.wg-prev'), next: box.querySelector('.wg-next') };
  return ui;
}

/**
 * Opens the walk. host: { targets(step) -> { holes: [{x, y, w, h}] (CSS pixels), cam: [x, y] | null }, cam(point | null),
 * prep(step), onClose() }. The holes are asked for every frame (the camera, a turned phone, a key that moved).
 */
export function openGuide(steps, host, o = {}) {
  if (!steps.length) return false;
  makeUi();
  run = { steps, host, i: 0, key: '', last: o.last || '닫기' };
  ui.el.hidden = false;
  show();
  requestAnimationFrame(frame);
  return true;
}
export function guideOpen() { return !!run; }
export function closeGuide() { close(); }

function go(d) {
  if (!run) return;
  const i = run.i + d;
  if (i < 0) return;
  if (i >= run.steps.length) return close();
  run.i = i;
  show();
}
function show() {
  const s = run.steps[run.i];
  ui.title.textContent = s.t;
  ui.text.textContent = s.x;
  ui.n.textContent = `${run.i + 1} / ${run.steps.length}`;
  ui.prev.disabled = run.i === 0;
  ui.next.textContent = run.i === run.steps.length - 1 ? run.last : '다음';
  run.key = '';
  if (run.host.prep) run.host.prep(s);
}
function close() {
  if (!run) return;
  const h = run.host;
  run = null;
  ui.el.hidden = true;
  if (h.onClose) h.onClose();
}

/** Every frame while open: the dark with its holes, and the box beside them. */
function frame() {
  if (!run) return;
  requestAnimationFrame(frame);
  const s = run.steps[run.i], vw = innerWidth, vh = innerHeight, dpr = devicePixelRatio || 1;
  let holes = [];
  try { holes = (run.host.targets(s) || []).filter(r => r && r.w > 1 && r.h > 1); } catch (e) { holes = []; }
  // Kept on the screen, a little room round each.
  holes = holes.map(r => {
    const x0 = Math.max(2, r.x - 6), y0 = Math.max(2, r.y - 6), x1 = Math.min(vw - 2, r.x + r.w + 6), y1 = Math.min(vh - 2, r.y + r.h + 6);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }).filter(r => r.w > 4 && r.h > 4);
  const key = vw + 'x' + vh + '|' + holes.map(r => [r.x, r.y, r.w, r.h].map(Math.round).join(',')).join(';');
  if (key === run.key) return;
  run.key = key;
  const cv = ui.cv;
  if (cv.width !== Math.round(vw * dpr) || cv.height !== Math.round(vh * dpr)) { cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, vw, vh);
  g.fillStyle = 'rgba(0,0,0,0.74)';
  g.fillRect(0, 0, vw, vh);
  const rr = r => { g.beginPath(); if (g.roundRect) g.roundRect(r.x, r.y, r.w, r.h, 6); else g.rect(r.x, r.y, r.w, r.h); };
  g.globalCompositeOperation = 'destination-out';
  for (const r of holes) { rr(r); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#ffd040';
  g.lineWidth = 2;
  for (const r of holes) { rr(r); g.stroke(); }
  place(holes, vw, vh);
}
/**
 * The box: under the holes, else over, else right, else left (narrower there if it must, down to 210 px), in the middle
 * when nothing is lit; when nothing fits, over the edge of the screen farthest from the lit place.
 */
function place(holes, vw, vh) {
  const b = ui.box, m = 8, gap = 10, full = Math.min(340, vw - 16);
  const size = w => { b.style.width = w + 'px'; return [b.offsetWidth, b.offsetHeight]; };
  let [bw, bh] = size(full), x, y;
  if (!holes.length) { x = (vw - bw) / 2; y = (vh - bh) / 2; }
  else {
    const H = holes.reduce((a, r) => ({ x0: Math.min(a.x0, r.x), y0: Math.min(a.y0, r.y), x1: Math.max(a.x1, r.x + r.w), y1: Math.max(a.y1, r.y + r.h) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    const cx = (H.x0 + H.x1) / 2, cy = (H.y0 + H.y1) / 2;
    const midX = () => Math.min(Math.max(m, cx - bw / 2), vw - m - bw), midY = () => Math.min(Math.max(m, cy - bh / 2), vh - m - bh);
    const roomR = vw - m - H.x1 - gap, roomL = H.x0 - gap - m;
    if (H.y1 + gap + bh <= vh - m) { x = midX(); y = H.y1 + gap; }
    else if (H.y0 - gap - bh >= m) { x = midX(); y = H.y0 - gap - bh; }
    else if (Math.max(roomR, roomL) >= 210) {
      const right = roomR >= roomL;
      [bw, bh] = size(Math.min(full, Math.floor(right ? roomR : roomL)));
      x = right ? H.x1 + gap : H.x0 - gap - bw;
      y = midY();
    } else { x = midX(); y = H.y0 > vh - H.y1 ? m : vh - m - bh; }
  }
  b.style.left = Math.round(Math.max(m, x)) + 'px';
  b.style.top = Math.round(Math.max(m, y)) + 'px';
}
