// 구바람 무기 (2026-12-18, 사용자 "이스터에그 콜라보가 아니더라도 구바람 무기같은 컨텐츠"): 옛 바람의나라(고구려, 부여 시절) 무기의
// 이름과 옛 아이템 그림. 직업마다 한 자루, 그 직업만. 숨은 순례로만 얻는다 (조합, 상점, 드랍 없음).
//
// 그림: 아이콘은 옛 바람 itemImage 그대로 (assets/item/<번호>.png, tools/prepare_assets.py ITEMS의 ob_* 줄이 APK에 넣음).
//   옛 그림에는 손에 든 모습이 없어, 입은 모습은 그 직업의 가장 닮은 연 무기 레이어(base)를 옛 그림의 빛깔로 물들임(tint, game.js dressedSheet).
//   손에 든 자리와 휘두름은 그 연 무기 그대로라 어긋나지 않는다. 몸 둘레에는 옛 종이빛 은은한 빛 (items.js weaponVisual oldb).
// 얻는 법 (구바람 순례): 9차 승급한 직업으로 옛 일곱 굴(쥐굴, 뱀굴, 사슴굴, 돼지굴, 곰과 호랑이굴, 여우굴, 흉가)의 우두머리를 하나씩
//   쓰러뜨리면, 일곱째에서 그 직업의 구바람 무기가 발밑에 떨어진다 (옛 종이빛 빛기둥). 셈은 직업마다 (progress.oldb[직업]).
//   9차 전의 처치는 세지 않는다: 초반에 15등급 무기가 손에 들어오지 않게.
// 값: 15.2등급(★1)에서 별마다 0.25, ★5 16.2. 사신수 지존(15.9)과 콜라보 숨은 무기(16.8) 아래, 9차 무렵의 전설 조합(13~15) 조금 위.
//   (장비 사다리 수치는 G1 담당: 이 줄의 자리는 EGG_TIER.tuna 15.0과 collab 16.8 사이)

import { CLS_IDS, byClass } from './itemdefs.js';

export const OLDB_TIER = { pow: 15.2, starStep: 0.25, promo: 9 };
/** 옛 일곱 굴: 국내성 둘레의 첫 사냥터들 (data.js STAGES id). */
export const OLDB_DENS = ['rat', 'snake', 'deer', 'pig', 'bear', 'fox', 'haunt'];
/** 옛 종이빛: 빛기둥, 몸 둘레 빛 */
export const OLDB_COLOR = { beam: '#e8c88a', glow: '236,206,150', mote: '255,238,196' };

// 직업: [이름, 옛 아이콘 번호, 입은 모습의 연 무기 레이어 id, 가방 자리로 쓰는 그 직업 일반 무기 이름(레이드 이름은 바뀔 수 있어 일반 줄만), 물들일 색, 옵션]
const LINE = {
  warrior: ['현철중검', 649, '1108', '칠지도', '#5a6676', 'power'],          // 검은 무쇠의 넓은 큰칼
  rogue: ['비화검', 2000, '1008', '철도', '#e488b2', 'haste'],                // 꽃잎빛 휜 칼
  mage: ['백골장', 1473, '1372', '해룡의지팡이', '#e6d4a8', 'power'],               // 뼈마디 지팡이
  poet: ['칠성선', 211, '1926', '흑단부채', '#6a58b0', 'life'],               // 밤하늘에 일곱 별
  archer: ['단궁', 49, '220003', '녹각궁', '#b8783e', 'haste'],               // 박달나무 활
  lancer: ['장팔사모', 628, '240015', '진아광창', '#c43a2c', 'power'],        // 붉은 술 단 긴 창
  monk: ['금룡권갑', 4006, '60006', '비조권갑', '#e6b848', 'power'],          // 금빛 손갑
  magus: ['여의봉', 2004, '330007', '진아광단봉', '#f0c448', 'boss'],             // 금테 두른 봉
  celestial: ['신선호리병', 52, '260006', '금호리병', '#64aa52', 'life'],     // 푸른 박 호리병
  dokkaebi: ['박달방망이', 913, '280001', '금방망이', '#9c6a3a', 'power'], // 박달나무 방망이
  reaper: ['용천검', 629, '310009', '흑해백도', '#4474d8', 'boss'],           // 푸른 날, 붉은 용 코등이
};

const one = (cls, [name, icon, layer, look, tint, opt]) => ({
  id: 'cr_ob_' + cls, oldb: true, group: '구바람 무기', kind: 'weapon', special: true, noCoordi: true, only: [cls],
  name, picName: name, oldIcon: icon, look: { [cls]: look }, base: { [cls]: [layer] }, tint: { [cls]: tint },
  pow: OLDB_TIER.pow, opt, mats: {}, gold: 0, starStep: OLDB_TIER.starStep, aura: null,
});
export const OLDB = CLS_IDS.filter(c => LINE[c]).map(c => one(c, LINE[c]));
export const OLDB_OF = byClass(c => 'cr_ob_' + c);
/** 옛 아이콘 번호 (tools/prepare_assets.py ITEMS에 ob_<번호>로). */
export const OLDB_ICONS = OLDB.map(c => c.oldIcon);

/** 순례 셈 (progress.oldb[직업] = 쓰러뜨린 굴 id 목록): 9차 넘은 직업이 옛 굴의 우두머리를 쓰러뜨림. 새로 센 굴이면 [했던 수, 모두],
 *  이미 센 굴이거나 셈 밖이면 null. */
export function oldbCount(progress, cls, stage, promo) {
  if (promo < OLDB_TIER.promo || !OLDB_DENS.includes(stage)) return null;
  const o = (progress.oldb = progress.oldb || {}), l = (o[cls] = o[cls] || []);
  if (l.includes(stage)) return null;
  l.push(stage);
  return [l.length, OLDB_DENS.length];
}

/** 도감의 귀띔 (옛 바람 말투, 참인 것만). */
export const OLDB_HINT = '"아홉 번 거듭난 자가 옛 일곱 굴의 우두머리를 하나씩 다시 베면, 그 굴들에 묻혀 있던 옛 무기가 손에 돌아온다 하오. 쥐굴에서 흉가까지, 처음 칼을 쥐던 그 길이라네."';
