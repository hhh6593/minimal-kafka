// 명품의 (2026-12-05, 사용자 "명품의를 사용해서 각 직업별 의류나 장비를 추가해줘. 각 직업 특색과 일치하는 컨셉을 가진 명품의를 활용할 것",
// docs/9cha_rules.md 「명품의」): 원작 스타일룸(넥슨 아바타 서버)의 명품의 1~21기 가운데 직업마다 그 직업 특색에 맞는 한 벌 — 의상(갑옷 자리)과
// 그 한 벌의 등 장식(망토 자리; 궁사는 하트안대를 투구 자리). 그림은 원작 착용 렌더를 그 직업 연 영웅에 옮긴 레이어(tools/myeongpum_assets.py worn,
// "s_mp_<key>"), 아이콘은 원작 아이템 렌더(gicon, 이름으로). 이름은 원작 카탈로그 이름 그대로(tools/item_catalog.json).
// 데이터만: items.js가 모든 장비 뒤(용무기 백 뒤)에 특수 장비('sp:' + id)로 넣는다(저장된 자리는 하나도 안 움직인다).
//
// 원작의 명품의는 전투 수치가 거의 없는 외형(코디) 상자 아이템이다. 여기서는 실제 장비로 두되 수치는 무신 방어구와 같은 줄(갑옷 14, 등·투구 13.5)에서
// 멈춘다 — 사흉수 방어구(14.5~)와 사신수 지존(15~) 아래. 같은 직업의 의상 + 등(궁사는 + 안대)을 함께 입으면 한 벌 효과(MP_SET, 무신 세트보다 한 줄 적음).
// 얻는 곳: 대장장이 조합(9차 승급의 땅 타계 마령굴을 정복한 뒤, 사흉수의 혈정을 함께 — 그 무렵 장비보다 재료가 무겁다), 그리고 드물게
// 혼돈의 명부도·지하국대적·선계 레이드의 보스가 그 직업의 것을 떨어뜨린다(game.js rollSpecial의 스페셜 몫).
// 입은 모습은 코디에도 나온다(costume.js MP_LOOKS: 가진 명품의는 코디 목록의 의상·등·모자에서 다른 장비 위에 입을 수 있음).

import { byClass } from './itemdefs.js';

const G_MP = '명품의 (직업마다 한 벌, 같은 직업의 두 부위를 함께 입으면 한 벌 효과)';
// (2026-12-05 사용자 "명품의 장비 밸류 등급 좀 더 높게"): 갑옷 14 → 15.5, 등 13.5 → 15, 무기 14.8 → 16.8 (용무기 제구 16.4와 제십 17.2 사이, 사용자 "무기는 제구와 제십 사이로").
// 방어구는 사흉수(14.5~)와 사신수 지존(15~) 위로.
export const MP_TIER = { armor: 15.5, back: 15, starStep: 0.25 };
const MATS_ARMOR = { hyeoljeong: 6, essence: 12, kalpa: 12, scroll: 2 };
const MATS_BACK = { hyeoljeong: 4, essence: 8, kalpa: 10, scroll: 1 };
const DROP = ['sh_afterlife', 'raid_hell', 'raid_heaven'];

// 직업마다: 기수와 컨셉, 의상·등 원작 이름, 옵션(첫 줄, 둘째 줄, 특수), 한 벌 효과
export const MP_CLASSES = {
  // 전사: 19기 동명성왕 — 왕의 신물 갑주와 신왕의 기운(머리 뒤 붉은 해). 앞에서 버티는 왕.
  warrior: { gen: '명품의19기 동명성왕', armor: '동명성왕신물갑주(남)', back: '동명성왕신왕의기운', a: ['life', 'final', 'barrier'], b: ['boss', 'critdmg', 'swift'],
    set: { name: '신왕의 위엄', lines: ['guard', 'boss'], text: '방어 +3, 보스와 우두머리에게 피해 +25%' } },
  // 도적: 15기 목멱선화 — 검은 무늬 나포와 흑월의 날개. 밤의 그림자.
  rogue: { gen: '명품의15기 목멱선화', armor: '목멱선화흑문나포(남)', back: '목멱선화흑월비익', a: ['speed', 'crit', 'killheal'], b: ['haste', 'critdmg', 'swift'],
    set: { name: '흑월의 그림자', lines: ['crit', 'speed'], text: '치명타 확률 +4%, 이동 속도 +10%' } },
  // 주술사: 18기 염운적호 — 불꽃 구름 붉은 여우의 신관복과 흰 구름 꼬리. 불을 부리는 술사.
  mage: { gen: '명품의18기 염운적호', armor: '염운적호신관복', back: '염운적호백운미', a: ['mana', 'final', 'killheal'], b: ['haste', 'final', 'swift'],
    set: { name: '여우불', lines: ['final', 'mana'], text: '최종 피해 +5%, 마력 회복 +30%' } },
  // 도사: 14기 풍운신령 — 바람과 구름의 신령 옷, 발밑의 백운. 하늘의 기운을 다루는 도사.
  poet: { gen: '명품의14기 풍운신령', armor: '풍운신령의상(남)', back: '풍운신령백운만리', a: ['regen', 'life', 'barrier'], b: ['mana', 'regen', 'swift'],
    set: { name: '풍운의 가호', lines: ['regen', 'haste'], text: '체력 회복 +0.5%/초, 기술 재사용 -8%' } },
  // 궁사: 9기 잔혹천사 — 장미활의 천사 옷과 하트안대. 한 점을 노리는 눈.
  archer: { gen: '명품의9기 잔혹천사', armor: '잔혹천사의상(남)', back: '잔혹천사하트안대', backKind: 'helmet', a: ['speed', 'crit', 'killheal'], b: ['boss', 'critdmg', 'killheal'],
    set: { name: '잔혹한 조준', lines: ['critdmg', 'crit'], text: '치명타 피해 +25%, 치명타 확률 +4%' } },
  // 무사: 20기 호령창귀 — 범의 혼을 부리는 저고리와 맹호의 꼬리. 창 끝의 범.
  lancer: { gen: '명품의20기 호령창귀', armor: '호령창귀저고리', back: '호령창귀맹호꼬리', a: ['guard', 'vamp', 'barrier'], b: ['power', 'critdmg', 'swift'],
    set: { name: '맹호의 혼', lines: ['guard', 'critdmg'], text: '방어 +3, 치명타 피해 +25%' } },
  // 격투가: 21기 쌍사포효 — 사자춤 무복과 백야의 청풍. 맨손의 포효.
  monk: { gen: '명품의21기 쌍사포효', armor: '쌍사포효무복(남)', back: '쌍사포효백야청풍', a: ['life', 'vamp', 'killheal'], b: ['speed', 'crit', 'swift'],
    set: { name: '사자의 포효', lines: ['vamp', 'speed'], text: '흡혈 0.5%, 이동 속도 +10%' } },
  // 마도사: 6기 시간여행자 — 시간과 차원을 건너는 옷과 망토. 공간을 접는 마도사.
  magus: { gen: '명품의6기 시간여행자', armor: '시간여행자의상(남)', back: '시간여행자망토(남)', a: ['mana', 'final', 'barrier'], b: ['haste', 'final', 'swift'],
    set: { name: '시간의 틈', lines: ['haste', 'final'], text: '기술 재사용 -8%, 최종 피해 +5%' } },
  // 천인: 13기 오방지신 — 다섯 방위 신의 옷과 청룡강림(등의 푸른 용), 무기는 백호첨익(백호의 날개). 하늘 사람.
  celestial: { gen: '명품의13기 오방지신', armor: '오방지신의상(남)', back: '오방지신청룡강림', a: ['life', 'crit', 'killheal'], b: ['speed', 'critdmg', 'swift'],
    set: { name: '오방의 수호', lines: ['life', 'crit'], text: '체력 +40, 치명타 확률 +4%' } },
  // 도깨비: 7기 월야산신 — 달밤 산신의 옷과 도깨비불. 산의 요괴.
  dokkaebi: { gen: '명품의7기 월야산신', armor: '월야산신의상(남)', back: '월야산신도깨비불', a: ['regen', 'vamp', 'killheal'], b: ['boss', 'final', 'swift'],
    set: { name: '산신의 밤', lines: ['life', 'final'], text: '체력 +40, 최종 피해 +5%' } },
  // 차사: 4기 악마사냥꾼 — 낫을 든 사냥꾼의 옷과 복수자의 망토. 저승의 사냥꾼.
  reaper: { gen: '명품의4기 악마사냥꾼', armor: '악마사냥꾼의상(남)', back: '복수자의망토', a: ['speed', 'vamp', 'killheal'], b: ['boss', 'critdmg', 'swift'],
    set: { name: '악마 사냥', lines: ['boss', 'vamp'], text: '보스와 우두머리에게 피해 +25%, 흡혈 0.5%' } },
};
// tools/myeongpum_worn.json의 키 (레이어 s_mp_<key>)
const KEY = { warrior: 'w', rogue: 'r', mage: 'm', poet: 'p', archer: 'a', lancer: 'l', monk: 'mk', magus: 'md', celestial: 'cl', dokkaebi: 'dk', reaper: 'rp' };

const piece = (cls, part) => {
  const c = MP_CLASSES[cls], armor = part === 'armor', item = armor ? c.armor : c.back, [opt, extra, proc] = armor ? c.a : c.b;
  const kind = armor ? 'armor' : c.backKind || 'cape';
  return {
    id: `cr_mp_${cls}_${part}`, group: G_MP, kind, only: [cls], legend: true, myeongpum: cls, set: 'mp_' + cls, pic: 'name', noCoordi: true,
    name: item.replace(/\((남|여)\)$/, ''), picName: item, worn: { [cls]: `s_mp_${KEY[cls]}_${part === 'armor' ? 'armor' : 'back'}` },
    look: armor ? '황혼의갑주' : kind === 'helmet' ? '북방의남자투구' : '몰락자망토', starStep: MP_TIER.starStep,
    pow: armor ? MP_TIER.armor : MP_TIER.back, opt, extra, proc, needs: 'tagye', dropFrom: DROP,
    mats: armor ? MATS_ARMOR : MATS_BACK, gold: armor ? 26000 : 20000, gen: c.gen,
  };
};

// 무기 (2026-12-05 2차, 사용자 "명품의 무기는 왜 빠져 있지? 그리고 장비랑 치장 둘 다 가능하게"): 그 한 벌의 원작 무기. 착용 렌더의 손에 든 모습을
// 그대로 연 영웅의 무기 자리에(tools/myeongpum_assets.py, kind weapon: 원작이 그 동작에서 든 자리와 휘두르는 궤적까지). 등급 14.8(★1) — 심연 고유 14.5와
// 사흉 1단 15 사이(용무기 제칠과 같은 줄), 별 하나 0.25. 격 없음(명품의는 외형 상자의 옷이라 격 대신 세 벌 효과).
// 세 부위(의상 + 등 + 무기)를 다 입으면 한 벌 효과에 한 줄 더(MP_SET3).
export const MP_WEAPON = {
  warrior: ['동명성왕신검', 'boss', '청룡의검'], rogue: ['목멱선화흑령염주', 'haste', '진아광검'], mage: ['염운적호혈혼도', 'haste', '해룡의지팡이'],
  poet: ['풍운신령백록신목', 'life', '백운장'], archer: ['잔혹천사장미활', 'boss', "극'흑일신궁"], lancer: ['호령창귀영조', 'boss', '천부연극'],
  monk: ['쌍사포효벽사의궤적', 'haste', '백운권갑'], magus: ['시간여행자차원봉', 'haste', '금홍비단봉'], celestial: ['오방지신백호첨익', 'life', '금홍비포'],
  dokkaebi: ['월야산신부채(양)', 'boss', '금홍퇴'], reaper: ['악마사냥꾼의낫', 'boss', '바람홍옥명도'],
};
MP_TIER.weapon = 16.8;
// (그림이 없는 빌드의 바탕 모양: 사흉수 무기와 같은 이름 — 모든 직업 줄에 이미 있는 이름)
const LOOK_W = Object.fromEntries(Object.entries(MP_WEAPON).map(([c, w]) => [c, w[2]]));
const MATS_WEAPON = { hyeoljeong: 8, essence: 12, kalpa: 15, scroll: 2 };
const weapon = cls => {
  const [item, opt] = MP_WEAPON[cls];
  return {
    id: `cr_mp_${cls}_weapon`, group: G_MP, kind: 'weapon', only: [cls], legend: true, myeongpum: cls, set: 'mp_' + cls, pic: 'name', noCoordi: true,
    name: item.replace(/\((양|음)\)$/, ''), picName: item, worn: { [cls]: `s_mp_${KEY[cls]}_weapon` }, look: LOOK_W, starStep: MP_TIER.starStep,
    pow: MP_TIER.weapon, opt, needs: 'tagye', dropFrom: DROP, mats: MATS_WEAPON, gold: 32000, gen: MP_CLASSES[cls].gen,
  };
};

export const MYEONGPUM = Object.keys(MP_CLASSES).flatMap(cls => [piece(cls, 'armor'), piece(cls, 'back')]).concat(Object.keys(MP_CLASSES).map(weapon));

/** 한 벌 효과 (armory.js musinSetOf가 무신 세트와 함께 읽는다): 'mp_<직업>' → {name, lines, text, when}; 세 부위면 'mp3_<직업>'(한 줄 더). */
export const MP_SET = Object.fromEntries(Object.entries(MP_CLASSES).flatMap(([cls, c]) => {
  const more = c.set.lines.includes('final') ? ['critdmg', '치명타 피해 +25%'] : ['final', '최종 피해 +5%'];
  return [['mp_' + cls, { ...c.set, when: `${c.gen}의 두 부위 착용 시, 무기까지 세 부위면 ${more[1]} 더` }],
    ['mp3_' + cls, { name: c.set.name + ' (세 부위)', lines: [...c.set.lines, more[0]], text: `${c.set.text}, ${more[1]}`, when: `${c.gen}의 세 부위 착용 시` }]];
}));

/** 코디의 명품의 (costume.js): [id, kind, name, layer, 장비 id] — 장비 수치는 그 직업만이지만, 코디는 모든 직업 공용(레이어 s_mp_<key>가 11직업 몸에 있음,
 *  tools/myeongpum_assets.py worn). 어느 직업이든 그 장비를 한 번 가지면 모든 직업의 코디로 늘 열린다. */
export const MP_LOOKS = MYEONGPUM.map(c => ({ id: c.id.replace(/^cr_/, ''), cls: c.only[0], kind: c.kind, name: c.name, layer: c.worn[c.only[0]], gear: c.id, pic: c.picName }));
// 동명성왕신갑 (2026-12-15, 사용자 "후보 1번은 코디로"): 19기 동명성왕의 등 망토(스타일룸 등 칸), 무한장 열쇠교환상에서 열쇠로(전사의 한 벌 줄).
// 원작 착용 렌더를 모든 직업 연 영웅에 (tools/champ_assets.py, champ_gear.json dm_singap → 레이어 s_mp_dm_singap).
// (2026-12-15 2차, 사용자 "동명성왕신갑은 장비로도 만들어주고 상의가 아니라 망토여야"): 의상 자리에 입혀 연 갑옷이 빠지고 원작 렌더의 맨몸에
// 걸친 망토만 남았다 — 원작에서도 등 아이템이라 망토 레이어로(앞·옆은 몸 뒤, 뒤에서는 몸 위: 연 갑옷은 그대로). 코디는 등 칸, 그리고
// 같은 그림의 망토 장비(DM_SINGAP)도. 장비를 한 번 가지면 코디도 열린다(costume.js mpOwned, gear).
MP_LOOKS.push({ id: 'mp_dm_singap', cls: 'warrior', kind: 'cape', name: '동명성왕신갑', layer: 's_mp_dm_singap', gear: 'cr_dm_singap', pic: '동명성왕신갑', keyGear: true });

// 동명성왕신갑 망토 장비: 무한장 열쇠교환상(성장 갈래)에서 무한장 열쇠로 한 번, 모든 직업 가방에 하나씩(대회 챔피언 장비와 같은 길).
// 등급 17 (★1, 별 하나 0.25 → ★5 18): 전설의 첫 줄. 화려한 망토의 꼭대기 백룡의기운 16.8 위, 패자의 황금빛망또·가릉빈가의날개 19 아래.
// 무한장은 13만대 고수와 겨루는 곳이지만 열쇠는 시간이 쌓으면 누구나 모으므로 대회 우승(19)보다 한 줄 아래. 별은 대장장이 강화(전설 장비 길).
// 옵션은 앞에서 버티는 왕: 방어 +3, 체력 +40, 특수 회생. 한 벌 효과는 없다(19기 전사 한 벌의 등은 동명성왕신왕의기운).
export const DM_SINGAP_PRICE = 1500;
export const DM_SINGAP = {
  id: 'cr_dm_singap', group: '무한장 (열쇠교환상)', kind: 'cape', legend: true, special: true, muhan: true, mpLook: 'mp_dm_singap', pic: 'name', noCoordi: true,
  name: '동명성왕신갑', picName: '동명성왕신갑', worn: byClass(() => 's_mp_dm_singap'), look: '몰락자망토', starStep: MP_TIER.starStep,
  pow: 17, opt: 'guard', extra: 'life', proc: 'mend', mats: {}, gold: 0, gen: '명품의19기 동명성왕',
  how: `무한장 열쇠교환상(성장): 무한장 열쇠 ${DM_SINGAP_PRICE}개, 모든 직업 가방에 하나씩. 별은 대장장이 강화`,
};

/** Every picture these pieces show (tools/myeongpum_assets.py icons). */
export function myeongpumNames() {
  return MYEONGPUM.map(c => c.picName);
}
