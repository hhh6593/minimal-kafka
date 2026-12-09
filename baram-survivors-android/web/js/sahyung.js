// 사흉수 확장 (2026-11-28, docs/9cha_rules.md "사흉수 확장"): 사흉수의 땅·레이드에서 나오는 장비. 데이터만 — items.js가
// 다른 모든 조합 장비 뒤에 특수 장비('sp:' + id)로 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 무기는 원작(스타일룸 xoxd 카탈로그 tools/item_catalog.json)의 GM 무기 세 계열을 단계마다: 귀문류(진산 → 진혼), 환영류(은성 →
// 금성뇌), 천마류(천육 → 천사), 그 위에 용무기의 다음 단계 **불멸 용무기**(제십 위, 원작 불멸용X'5강, 핏빛·금빛 오러 — 2026-11-29 사용자
// "용무기 백 버전은 원본 게임에 있는 불멸 용무기로 변경"). 용무기 백(원작 GM 용X제구'백, 흰 오러)은 다시 특별한 아이템(스페셜 드랍: SAHYUNG_BAEK). 이름은 'GM'을 뗀 원작 이름, 그림은 원작
// 아이템 렌더(icons), 손에 든 모습은 원작 착용 렌더를 연 영웅 손에 옮긴 레이어(tools/sahyung_assets.py worn: "s_sh_<계열>_<직업>").
// 직업의 무기 종류가 그 계열에 없으면(원작 GM에 창·화도 등이 없음) 같은 계열의 비 GM·진' 이름, 그다음 비슷한 종류(창 → 월·장,
// 격투가 → 단봉·선, 도깨비 → 화도·곤 …: tools/sahyung_worn.json).
// 방어구는 원작 환웅 세트('6성 → '9성, 직업마다 그 직업의 옷·머리)와 마령흑월 세트, 그림은 원작 렌더(gmIcon), 입은 모습은
// 연의 비슷한 코디(base: 지옥흑골갑·흑룡의 정복·귀문진산갑 …).
//
// 등급(장비 티어, 무기 ★1 → ★5; starStep 0.25 — 원래 장비의 별 하나 0.5보다 작게):
//   1단 사냥터 보스(L27~30): 귀문진산·환영은성·천마천육 15 → 16 (악마 심판의낫 15.3·용무기 제십 17.2 아래; 무기 등급 재점검 2026-11-29: 공격력 옵션 없음)
//   2단 사흉수 레이드·아수라: 귀문진혼·환영금성뇌 16.2 → 17.2 (제십과 같은 끝)
//   3단 암흑왕: 천마천사 16.8 → 17.8, 불멸 용무기 18.2 (별 없음, 제십을 가진 직업만: fromDragon — 저장 아이디 cr_sh_dragon 그대로)
//   스페셜: 용무기 백 17.0 → ★5 17.4 (2026-12-06: 별 0.1씩, ★3에서 제십 17.2와 같고 ★5는 제십 동급, 불멸 18.2 아래.
//     암흑왕·피의 제단 레이드와 용암 대성당 보스가 제 천장(BAEK_DROP)으로 떨어뜨림, 조합 없음, 별은 재료나 다시 얻은 백으로)
// 이스터 에그: 현대 총 셋(TRG-21·SG-870.v2·M4A1.Aim, 원작 카탈로그에 있는 무기) — 사흉수의 땅·레이드 보스가 아주 드물게
// (egg: 그 자리의 스페셜 몫 중 이 확률로만 남김), 조합 없음, 13.5 별 없음(재미, 주력 아님).

const ALL = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper'];
const each = id => Object.fromEntries(ALL.map(c => [c, [id]]));
const byClass = f => Object.fromEntries(ALL.map(c => [c, f(c)]));
const noGM = n => n.replace(/^GM/, '').replace(/^\[[^\]]*\]/, '');

// 원작 이름 (tools/sahyung_worn.json과 같은 고름)
export const SAHYUNG_PIC = {
  gwimun1: { warrior: 'GM귀문진산검', rogue: 'GM귀문진산도', mage: 'GM귀문진산봉', poet: 'GM귀문진산장', archer: 'GM귀문진산궁', lancer: 'GM귀문진산월', monk: 'GM귀문진산단봉', magus: 'GM귀문진산단봉', celestial: '귀문진산구겸', dokkaebi: '귀문진산화도', reaper: '귀문진산명도' },
  gwimun2: { warrior: 'GM귀문진혼검', rogue: 'GM귀문진혼도', mage: 'GM귀문진혼봉', poet: 'GM귀문진혼장', archer: 'GM귀문진혼궁', lancer: 'GM귀문진혼월', monk: 'GM귀문진혼단봉', magus: 'GM귀문진혼단봉', celestial: '귀문진혼구겸', dokkaebi: '귀문진혼화도', reaper: 'GM귀문진혼명도' },
  hwan1: { warrior: 'GM환영은성검', rogue: 'GM환영은성도', mage: 'GM환영은성봉', poet: '진환영은성장', archer: 'GM환영은성궁', lancer: '진환영은성장', monk: 'GM환영은성선', magus: 'GM환영은성단봉', celestial: 'GM환영은성포', dokkaebi: '진환영은성화도', reaper: '진환영은성명도' },
  hwan2: { warrior: 'GM환영금성뇌검', rogue: 'GM환영금성뇌도', mage: 'GM환영금성뇌봉', poet: 'GM환영금성뇌장', archer: 'GM환영금성뇌궁', lancer: 'GM환영금성뇌장', monk: 'GM환영금성뇌선', magus: 'GM환영금성뇌단봉', celestial: 'GM환영금성뇌포', dokkaebi: '진환영금성뇌화도', reaper: 'GM환영금성뇌명도' },
  cheon1: { warrior: 'GM천마천육검', rogue: 'GM천마천육검', mage: 'GM천마천육봉', poet: '천마천육장', archer: 'GM천마천육궁', lancer: '천마천육장', monk: '천마천육단봉', magus: '천마천육단봉', celestial: '천마천육장', dokkaebi: '천마천육화도', reaper: '천마천육명도' },
  cheon2: { warrior: 'GM천마천사검', rogue: 'GM천마천사검', mage: 'GM천마천사봉', poet: 'GM천마천사장', archer: 'GM천마천사궁', lancer: 'GM천마천사장', monk: 'GM천마천사단봉', magus: 'GM천마천사단봉', celestial: 'GM천마천사장', dokkaebi: '천마천사화도', reaper: 'GM천마천사명도' },
  dragon: { warrior: "GM용마제구검'백", rogue: "GM용천제구검'백", mage: "GM용랑제구봉'백", poet: "GM용겸제구봉'백", archer: "GM용섬제구궁'백", lancer: "GM용신제구장'백", monk: "GM용화제구단봉'백", magus: "GM용화제구단봉'백", celestial: "GM용주제구도'백", dokkaebi: "GM용겸제구봉'백", reaper: "GM용라제구명도'백" },
};
// 불멸 용무기 (원작 스타일룸 '불멸용X…'1~5강' — 강마다 그림이 같아 '5강을 씀): 그 직업 용무기 줄의 머리(gyeok.js dragonGyeok)와 같은 것.
// 원작에 그 무기 종류의 불멸이 없는 셋(2026-12-05 사용자: 빌려 든 불멸용비겸·불멸용설도·불멸용겸봉은 모양이 엉뚱했음)은 그 직업 자신의 용무기 제십을
// 검게 칠한 것(tools/bulmyeol_assets.py: 붉은 곳 — 격투가는 갈퀴 발톱 — 을 명암 남긴 검정으로, 아이콘과 손에 든 레이어 s_sh_bulmyeol_<직업> 모두):
// 격투가 용비제십권갑 → 불멸용비권갑, 도깨비 용린제십퇴 → 불멸용린퇴, 무사 용무제십창 → 불멸용무창. 이 셋의 이름은 아이콘(gicon) 이름이기도 함.
export const BULMYEOL_PIC = { warrior: "불멸용마검'5강", rogue: "불멸용천검'5강", mage: "불멸용랑봉'5강", poet: "불멸용겸봉'5강", archer: "불멸용섬궁'5강",
  lancer: '불멸용무창', monk: '불멸용비권갑', magus: "불멸용화단봉'5강", celestial: "불멸용주도'5강", dokkaebi: '불멸용린퇴', reaper: "불멸용라명도'5강" };
// (원작에 없는 그림: 원작 렌더를 받지 않는 이름 — sahyungNames에서 빠짐)
const BULMYEOL_OWN = new Set(['불멸용무창', '불멸용비권갑', '불멸용린퇴']);
const BULMYEOL = byClass(c => BULMYEOL_PIC[c].replace(/'\d강$/, ''));
// 용무기 '백'의 이름: 그 직업 용무기 줄의 제구 이름 + '백 (원작 GM 백류의 이름 꼴)
const DRAGON_BAEK = { warrior: "용마제구검'백", rogue: "용천제구검'백", mage: "용랑제구봉'백", poet: "용겸제구봉'백", archer: "용섬제구궁'백", lancer: "용무제구창'백", monk: "용비제구권갑'백", magus: "용화제구단봉'백", celestial: "용주제구도'백", dokkaebi: "용린제구퇴'백", reaper: "용라제구명도'백" };

// 무기의 바탕 모양(그림이 없는 빌드에서): 선계 레이드 세트의 무기 — 모든 줄에 이미 있는 이름(새 자리를 안 만든다)
const LOOK = { warrior: '청룡의검', rogue: '진아광검', mage: '해룡의지팡이', poet: '백운장', archer: "극'흑일신궁", lancer: '천부연극', monk: '백운권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '바람홍옥명도' };

const G_W = '사흉수 무기 (사흉수의 땅과 레이드)';
const G_A = '사흉수 방어구 (환웅 6성, 9성, 마령흑월)';
// ---- 사흉수 장비 수치 (retune here) ----
export const SAHYUNG_TIER = { w1: 15, w2: 16.2, w3: 16.8, bulmyeol: 18.2, bulStep: 0.45, baek: 17.0, baekStep: 0.1, a1: 14.5, a2: 15.6, a3: 16.6, h1: 13.5, h2: 14.8, h3: 15.6, egg: 13.5, starStep: 0.25 };
const T = SAHYUNG_TIER;

const weapon = (fam, o) => ({
  id: 'cr_sh_' + fam, group: G_W, kind: 'weapon', legend: true, sahyung: fam, pic: 'name', noCoordi: true,
  name: byClass(c => noGM(SAHYUNG_PIC[fam][c])), picName: SAHYUNG_PIC[fam], worn: byClass(c => `s_sh_${fam}_${c}`),
  look: LOOK, starStep: T.starStep, ...o,
});

// 환웅 세트: 직업마다 원작의 그 직업 옷·머리 이름
const HW_ARMOR = { warrior: '갑주', rogue: '쾌자', mage: '신의', poet: '도포', archer: '궁포', lancer: '연갑', monk: '도복', magus: '신복', celestial: '천의', dokkaebi: '통옷', reaper: '흑의' };
const HW_HELM = { warrior: '투구', rogue: '두건', mage: '모자', poet: '머리띠', archer: '머릿깃', lancer: '투구', monk: '머리띠', magus: '마관', celestial: '천관', dokkaebi: '갓', reaper: '갓' };
const CASTER = new Set(['mage', 'poet', 'magus', 'celestial']);
const armor = (id, kind, pics, base, o) => ({
  id, group: G_A, kind, legend: true, sahyung: kind, pic: 'name', gmIcon: true, noCoordi: true,
  name: byClass(c => noGM(pics[c])), picName: pics, base, look: kind === 'armor' ? '황혼의갑주' : '북방의남자투구', starStep: T.starStep, ...o,
});

export const SAHYUNG = [
  // ---- 1단: 사흉수 사냥터 보스 (도올 → 귀문진산, 궁기 → 환영은성, 도철 → 천마천육; 혼돈의 명부도는 셋 다)
  weapon('gwimun1', { pow: T.w1, opt: 'life', needs: 'sh_rift', dropFrom: ['sh_rift', 'sh_afterlife', 'raid_sahyung'],
    mats: { hyeoljeong: 8, essence: 12, kalpa: 20, scroll: 2 }, gold: 32000 }),
  weapon('hwan1', { pow: T.w1, opt: 'haste', needs: 'sh_beach', dropFrom: ['sh_beach', 'sh_afterlife', 'raid_sahyung'],
    mats: { hyeoljeong: 8, essence: 12, kalpa: 20, scroll: 2 }, gold: 32000 }),
  weapon('cheon1', { pow: T.w1, opt: 'boss', needs: 'sh_grave', dropFrom: ['sh_grave', 'sh_afterlife', 'raid_sahyung'],
    mats: { hyeoljeong: 8, essence: 12, kalpa: 20, scroll: 2 }, gold: 32000 }),
  // ---- 2단: 사흉수 레이드(혼돈) → 귀문진혼, 각성한 아수라 → 환영금성뇌 (각각 1단 ★5에서 벼림)
  weapon('gwimun2', { pow: T.w2, opt: 'life', from: 'cr_sh_gwimun1', needs: 'raid_sahyung', dropFrom: ['raid_sahyung'],
    mats: { hyeoljeong: 15, essence: 15, kalpa: 25, scroll: 3 }, gold: 45000 }),
  weapon('hwan2', { pow: T.w2, opt: 'haste', from: 'cr_sh_hwan1', needs: 'raid_asura', dropFrom: ['raid_asura'],
    mats: { amgyeol: 6, hyeoljeong: 10, essence: 15, kalpa: 25, scroll: 3 }, gold: 45000 }),
  // ---- 3단: 암흑왕 → 천마천사 (천마천육 ★5에서), 불멸 용무기 (용무기 제십을 가진 직업, 별 없음, 핏빛·금빛 오러; 아이디는 옛 용무기 백의 것)
  weapon('cheon2', { pow: T.w3, opt: 'boss', from: 'cr_sh_cheon1', needs: 'raid_amheuk', dropFrom: ['raid_amheuk'],
    mats: { amgyeol: 12, hyeoljeong: 12, essence: 20, kalpa: 30, scroll: 3 }, gold: 60000 }),
  weapon('dragon', { pow: T.bulmyeol, opt: 'haste', stars: 5, starStep: T.bulStep, fromDragon: true, aura: 'bulmyeol', needs: 'raid_amheuk', name: BULMYEOL,
    picName: BULMYEOL_PIC, worn: byClass(c => `s_sh_bulmyeol_${c}`),
    mats: { amgyeol: 15, silver3: 3, pearl: 3, essence: 20 }, gold: 80000 }),
  // ---- 방어구: 환웅 '6성(1단 사냥터) → '9성(사흉수·아수라 레이드) → 마령흑월(암흑왕)
  armor('cr_sh_armor1', 'armor', byClass(c => `GM환웅의${HW_ARMOR[c]}'6성`), each(7100265), { pow: T.a1, opt: 'life', needs: 'sh_beach',
    dropFrom: ['sh_beach', 'sh_afterlife'], mats: { hyeoljeong: 6, essence: 10, kalpa: 15, scroll: 1 }, gold: 26000 }),
  armor('cr_sh_helm1', 'helmet', byClass(c => `GM환웅의${HW_HELM[c]}'6성`), each(9988143), { pow: T.h1, opt: 'haste', needs: 'sh_rift',
    dropFrom: ['sh_rift', 'sh_grave'], mats: { hyeoljeong: 5, essence: 8, kalpa: 12, scroll: 1 }, gold: 22000 }),
  armor('cr_sh_armor2', 'armor', byClass(c => `GM환웅의${HW_ARMOR[c]}'9성`), each(803375), { pow: T.a2, opt: 'guard', needs: 'raid_sahyung',
    dropFrom: ['raid_sahyung', 'raid_asura'], mats: { hyeoljeong: 10, essence: 12, kalpa: 20, scroll: 2 }, gold: 36000 }),
  armor('cr_sh_helm2', 'helmet', byClass(c => `GM환웅의${HW_HELM[c]}'9성`), each(2803049), { pow: T.h2, opt: 'boss', needs: 'raid_sahyung',
    dropFrom: ['raid_sahyung', 'raid_asura'], mats: { hyeoljeong: 8, essence: 10, kalpa: 15, scroll: 2 }, gold: 30000 }),
  armor('cr_sh_armor3', 'armor', byClass(c => CASTER.has(c) ? "GM마령흑월의'남" : "GM마령흑월갑'남"), byClass(c => [CASTER.has(c) ? 7100214 : 7100213]),
    { pow: T.a3, opt: 'life', needs: 'raid_amheuk', dropFrom: ['raid_amheuk'], mats: { amgyeol: 8, hyeoljeong: 8, essence: 15, kalpa: 20, scroll: 2 }, gold: 48000 }),
  armor('cr_sh_helm3', 'helmet', byClass(c => CASTER.has(c) ? "GM마령신관'남" : "GM마령투구'남"), byClass(c => [CASTER.has(c) ? 7100212 : 7100211]),
    { pow: T.h3, opt: 'power', needs: 'raid_amheuk', dropFrom: ['raid_amheuk'], mats: { amgyeol: 6, hyeoljeong: 6, essence: 12, kalpa: 15, scroll: 2 }, gold: 40000 }),
];
// 이스터 에그: 현대 총 (원작 카탈로그의 TRG-21·SG-870.v2·M4A1.Aim), 공용
const SH_GROUNDS = ['sh_rift', 'sh_beach', 'sh_grave', 'sh_afterlife', 'raid_sahyung', 'raid_asura', 'raid_amheuk'];
export const SAHYUNG_EGG = 0.1;
for (const [k, n, opt] of [['trg', 'TRG-21', 'boss'], ['sg', 'SG-870.v2', 'guard'], ['m4', 'M4A1.Aim', 'speed']]) {
  SAHYUNG.push({ id: 'cr_sh_gun_' + k, group: G_W, kind: 'weapon', legend: true, egg: SAHYUNG_EGG, pic: 'name', noCoordi: true,
    name: n, picName: n, worn: byClass(c => `s_sh_gun_${k}_${c}`), look: LOOK, pow: T.egg, stars: 1, opt, dropFrom: SH_GROUNDS,
    mats: {}, gold: 0 });
}

// 용무기 백 — 특별한 아이템 (2026-11-29, 사용자 "기존처럼 백은 특별한 아이템으로 두자 … 백은 원래도 용~9의 외형이고 스타일룸에 있어"):
// 원작 스타일룸의 GM 용X제구'백(용무기 제구 모양의 흰 무기) 그대로 — 그림·착용 레이어는 처음 사흉수 확장 때의 것(s_sh_dragon_<직업>).
// 조합 없음: 암흑왕·피의 제단 레이드와 용암 대성당(ab_cathedral) 보스가 떨어뜨림. 맨 끝에 넣어(items.js 망토 뒤) 저장된 자리는 하나도 안 움직임.
// 원작(본섭)에 없는 직업(무사·도깨비·마도사 — 사용자 "무사 도깨비 마도사도 용무기 9류가 연 데이터에 있어")과 GM 백이 제 무기(용비제N권갑)와 맞지 않는 격투가(원작 GM 백류에 용비·권갑이 없음)는 2026-11-29 사용자 "본섭에 없는 직업들은 용무기 백버전을
// 용무기 9류 하얗고 푸른빛이 돌게 염색해서": 그 직업 자신의 용무기 제구(용무제구창·용비제구권갑·용화제구단봉·용린제구퇴, 연 그림)를 진주빛 흰색에 푸른 빛으로
// 칠해 든다(items.js BAEK_OWN_DRESS pal 'pearlblue', game.js yGearVariants·pieceIcon·heroLookOf — sp.baek[직업]). 그림 파일 없이 그릴 때 칠함.
//
// 백 개편 (2026-12-06, 사용자 "스페셜은 등급 낮은애들이 나오면 항상 초기화되겠네. 확률에 비해 성능이 좀 떨어지는거 같아. 그리고 5성 강화를 하면
// 제십류 동급, 불멸 밑의 성능을 갖도록 해줘. 외형도 제십류에 하얀색 버전으로 5성 기준으로. 지금은 강화가 아예 막혀있던데"):
//   - 드랍: 스페셜 몫(rollSpecial)에서 빼고 제 천장(game.js rollBaek, BAEK_DROP): 세 곳 보스 처치마다 따로 굴리고, 못 받은 처치가
//     쌓일수록 확률이 오르며 BAEK_DROP.pity번째에는 반드시. 다른 스페셜이 나와도 이 셈은 그대로(progress.baekDry).
//   - 등급: ★1 17.0(16.8에서 올림: 사신수 ★5와 같고 조합으로 만드는 3단 천마천사 ★1 16.8 위 — 드문 대박이 조합품 ★1 밑이던 것을 고침),
//     별 하나 0.1, ★3 17.2 = 용무기 제십, ★5 17.4(제십 동급, 천마천사 ★5 17.8·불멸 18.2 아래). 격도 별마다 자람(gyeok.js baekGyeok).
//   - 강화: 대장장이 강화 탭(그리고 용무기 탭의 백 줄)에서 재료로 ★5까지(starMats 아래), 백을 다시 얻으면 별 하나(game.js pickGear).
//   - 외형: ★5에서 모든 직업이 그 직업 용무기 제십을 흰빛으로(items.js BAEK5_DRESS pal 'white', 제십의 어두운 선은 남김), 이름 그대로.
export const BAEK_OWN = ['lancer', 'monk', 'magus', 'dokkaebi'];
const GM_BAEK = c => !BAEK_OWN.includes(c);
// ---- 백의 별 값 (retune here): starMatsBase가 이것을 쓰고 CRAFT_COST.star(×1.5)·gold(×1.5)를 곱함.
// ★1→★5 합(×1.5 뒤): 암흑의 결정 42, 정수 54, 겁화의 파편 33, 여의주 8, 은나무 가지 5, 23만 2500전 — 불멸 용무기 조합(제십 위) 무게.
export const BAEK_STAR_MATS = [
  null,
  { mats: { amgyeol: 4, essence: 6, kalpa: 10 }, gold: 20000 }, // ★1 → ★2
  { mats: { amgyeol: 6, essence: 8, kalpa: 12, pearl: 1 }, gold: 30000 }, // ★2 → ★3
  { mats: { amgyeol: 8, essence: 10, pearl: 2, silver3: 1 }, gold: 45000 }, // ★3 → ★4
  { mats: { amgyeol: 10, essence: 12, pearl: 2, silver3: 2 }, gold: 60000 }, // ★4 → ★5
];
export const BAEK_TOP = 5; // 흰빛 제십 외형이 되는 별
export const SAHYUNG_BAEK = {
  id: 'cr_baek_special', group: '용무기 백', kind: 'weapon', legend: true, special: true, sahyung: 'baek', pic: 'name', noCoordi: true,
  name: DRAGON_BAEK, picName: Object.fromEntries(ALL.filter(GM_BAEK).map(c => [c, SAHYUNG_PIC.dragon[c]])),
  worn: Object.fromEntries(ALL.filter(GM_BAEK).map(c => [c, `s_sh_dragon_${c}`])), baekOwn: BAEK_OWN, look: LOOK, starStep: T.baekStep,
  pow: T.baek, opt: 'haste', stars: 5, starMats: BAEK_STAR_MATS, aura: 'white', dropFrom: ['raid_amheuk', 'raid_abyss', 'ab_cathedral'], mats: {}, gold: 0,
};

/** The auras of the top dragon weapons (craft.aura → items.js weaponVisual): 백 흰빛, 불멸 핏빛 + 금빛 알갱이. */
export const SAHYUNG_AURA = { white: { color: '255,255,255', mote: '235,245,255' }, bulmyeol: { color: '255,58,36', mote: '255,206,96' } };

/** Every picture these pieces show (tools/sahyung_assets.py icons). */
export function sahyungNames() {
  const out = new Set();
  for (const c of [...SAHYUNG, SAHYUNG_BAEK]) for (const v of Object.values(typeof c.picName === 'string' ? { x: c.picName } : c.picName)) if (!BULMYEOL_OWN.has(v)) out.add(v);
  return [...out];
}
