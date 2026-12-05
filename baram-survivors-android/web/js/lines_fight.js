// 대사 은행: 싸움 (대항전·쟁, 레이드, 사냥 동료). Same rows and keys as lines_town.js (docs/9cha_rules.md "대사 은행").
// The war's bubbles show 18 letters, the rest only in the chat: these are kept short.

export const FIGHT_LINES = {
  // ================================================================ 대항전 (문파전, 쟁)
  'war.start': `
자 시작합니다!
다들 집중!
이번 판 이겨 봅시다
물약 챙겼죠?
{guild} 상대네, 할 만해
오늘은 꼭 이긴다
`,
  'war.start@vet': `
늘 하던 대로
긴장 풀어
`,
  'war.start@newb': `
대항전 처음이에요 ㅠ
어디로 가면 돼요?
`,
  'war.charge': `
돌격!!
들어가요!
앞으로!
밀어붙여!
지금이야 가자!
다 같이 들어가!
가즈아!
쳐라!
한 번에 밀어요!
붙어요 붙어!
`,
  'war.charge@vet': `
지금 각이다
들어간다, 따라와
`,
  'war.charge@brag': `
내가 길 연다!
나만 따라와!
`,
  'war.charge@newb': `
저도 가요!
따라갈게요!
`,
  'war.charge@quiet': `
간다
`,
  'war.charge@prank': `
돌격 ㅋㅋㅋ
가즈아아
`,
  'war.charge#warrior': `
방패 들고 간다!
백호참 들어간다!
`,
  'war.charge#rogue': `
뒤로 돌아 들어감
투명 켜고 갑니다
`,
  'war.charge#mage': `
불 깔고 들어가요!
마비 먼저 걸게요
`,
  'war.charge#poet': `
힐 따라갑니다!
기원 걸고 가요!
`,
  'war.charge#archer': `
뒤에서 쏴 줄게요
화살 비 간다!
`,
  'war.charge#lancer': `
창 앞세워 돌진!
줄 꿰뚫는다!
`,
  'war.charge#monk': `
주먹 간다!
파고든다!
`,
  'war.charge#magus': `
광폭기 깔게요!
구슬 날린다
`,
  'war.charge#celestial': `
뛰어든다!
번개 떨군다!
`,
  'war.charge#dokkaebi': `
뚝딱 간다!
방망이 맛 봐라
`,
  'war.charge#reaper': `
명부에 올린다
돌진 들어감!
`,
  'war.retreat': `
밀려요! 뒤로 빠져요!
한 번 빠졌다가 다시!
많아요 빠져요!
빠져요 빠져!
무리하지 마요, 후퇴!
진영으로 모여요
일단 살고 봐요
`,
  'war.retreat@vet': `
여기선 빠지는 게 맞아
정비하고 다시
`,
  'war.retreat@grump': `
아 왜 다 도망가
이럴 줄 알았어
`,
  'war.heal': `
힐 좀요!!
피 없어요!
저 죽어요!
치유사님!!
피 반 남았어요
물약 다 썼어요 ㅠ
살려 줘요!
`,
  'war.heal@newb': `
힐 어떻게 받아요 ㅠㅠ
저 피 없어요 ㅠㅠ
`,
  'war.heal@grump': `
힐 안 해 줘?
치유사 뭐 해
`,
  'war.heal@quiet': `
힐
피
`,
  'war.taunt': `
이리 와 봐!
그게 다냐?
겁나냐?
덤벼!
한 대만 더 맞아 봐
도망가지 마라!
`,
  'war.taunt@brag': `
상대가 안 되네 ㅋ
나 몰라? ㅋㅋ
`,
  'war.taunt@prank': `
메롱 ㅋㅋ
여기 여기 ㅋㅋ
`,
  'war.taunt#warrior': `
치유사 건드리지 마라!
내가 막는다!
`,
  'war.capture': `
{point} 먹었다!
거점 우리 거!
나이스! 점령!
깃발 꽂았다!
지켜요 지켜!
좋아 하나 더!
`,
  'war.capture@vet': `
깔끔하네
이제 지키기만 하면 돼
`,
  'war.capture@newb': `
우리가 먹은 거죠?
와 신난다!
`,
  'war.lostPoint': `
{point} 뺏겼어요!
거점 넘어갔다!
다시 먹어요!
아 거점 날아감
{point} 다시 가요!
`,
  'war.lostPoint@grump': `
아 지키라니까
누가 비웠어
`,
  'war.allyDown': `
{name} 누웠다!
하나 잃었어요!
부활 좀!
아 {name}님...
조심해요, 하나 죽었어요
`,
  'war.allyDown@healer': `
{name}님 일으킬게요!
부활 갑니다, 버텨요!
`,
  'war.allyDown@prank': `
{name} 또 누움 ㅋㅋ
`,
  'war.comeback': `
뒤집는다!
따라잡았다!
아직 안 끝났어!
이제 우리 흐름!
역전 간다!
`,
  'war.comeback@vet': `
거봐, 된다 했지
`,
  'war.win': `
이겼다!!
수고하셨습니다!
나이스 게임!
역시 우리 문파
다들 고생했어요
오늘 술은 문주님이
`,
  'war.win@brag': `
당연한 결과지
내 덕인 거 알지?
`,
  'war.win@newb': `
와 이겼어요!!
첫 승이에요 ㅠㅠ
`,
  'war.win@quiet': `
수고
`,
  'war.lose': `
아쉽다...
다음엔 이긴다
수고하셨어요
졌지만 잘했어요
상대가 강했네
`,
  'war.lose@grump': `
아 이게 지냐
누가 트롤했어
`,
  'war.lose@healer': `
다들 고생 많았어요
다음엔 더 잘 살릴게요
`,
  'war.lose@vet': `
이런 날도 있지
`,
  'war.kill': `
하나 잡았다!
처치!
ㅋㅋ 잡음
나이스!
{foe} 눕혔다
하나 줄었다
`,
  'war.kill@brag': `
너무 쉽네
또 내 막타 ㅋ
`,
  'war.kill@quiet': `
하나
`,
  'war.died': `
또 눕다니 ㅋㅋ
혼자 들어갔다가 ㅠ
부활 좀요 ㅋㅋ
억울하다
`,
  'war.died@grump': `
힐 없었잖아
`,
  'war.thanks': `
감사합니다!
힐 감사요!
살았다 ㄳ
고마워요!!
덕분에 살았어요
`,
  'war.thanks@quiet': `
ㄳ
`,
  'war.revive': `
부활 갑니다!
일어나요!
부활!
아직 안 끝났어요!
`,
  'war.mana': `
마나 없어요 ㅠ
엠 없어요 잠깐만요
마나가 바닥...
공증 좀 할게요
마력약 다 썼어요
`,
  'war.follow': `
ㅇㅋ
갑니다!
넵 따라감
가요 가요
ㄱㄱ
알겠어요!
넵
`,
  'war.follow@quiet': `
ㅇ
`,
  'war.hide': `
잠깐 숨을게요
피 없어서 숨어요
쪽수 밀려서 빠짐
저 숨어 있을게요
`,
  'war.help': `
살려줘요!!
저 쫓기고 있어요 ㅠㅠ
도와줘요!!
누가 저 좀요!
`,
  'war.back': `
지금 들어갈게요!
이제 갑니다
나도 갈게요 ㅋ
복귀!
`,
  'war.rally': `
뒤로 빠져서 모여요!
빠져요! 모였다가 다시!
재집결!
다들 진영으로!
`,
  'war.rallied': `
다 모였어요! 다시 갑니다!
정비 끝! 들어가요!
재집결 완료, 갑시다!
`,
  // a fighter's own words now and then (by persona, by class; the troll plays below)
  // 쉼 없는 싸움 (2026-12-05): 방해 떼, 저주, 탱, 치유의 말 (war.js warRoles)
  'war.pin': `
지존 묶어!
{name} 묶어요!!
다 붙어! 묶어!
지금 묶어 지금!
{name} 발 묶어요
둘러싸!
기절 넣어요!
`,
  'war.swarm': `
다 같이 붙자
{name} 간다 따라와
떼로 가요 떼로
우르르 가자!
{name} 잡으러 가요
`,
  'war.sneak': `
뒤로 돌아가자
옆길로 가요
몰래 돌아서 쳐요
{name} 뒤 잡자
조용히 돌아가요
`,
  'war.jzDown': `
지존 잡았다!!
{name} 눕혔다!
잡았다 ㅋㅋ
떼로 이겼다!
`,
  'war.again': `
또 간다
다시 붙자!
금방 가요
한 번 더!
죽어도 또 감
`,
  'war.hex': `
{name} 저주 걸어요
저주 들어감
둔화 걸었어요
{name} 약해졌어요 쳐요!
디버프 넣었어요
`,
  'war.peelJz': `
{name} 지켜요!
지존한테 붙은 거 떼요
내가 막는다!
떼 붙었어요 떼어내요
`,
  'war.rezGo': `
부활 갑니다
{name} 일으킬게요
부활 들어가요
버텨요 살려줄게
`,
  'war.needRez': `
부활 좀!
누가 일으켜줘요
부활 부탁해요 ㅠ
`,
  'war.needHeal': `
힐 좀
힐 주세요!!
피 없어요 힐!
치유사 어디요
`,
  'war.idle': `
광역 들어가요
집중 공격!
스킬 쿨 돌았다
좋아 밀어요
지금 흐름 좋다
적 치유사 어디 있지
뒤 조심해요
`,
  'war.idle@vet': `
뒤로 빠져요, 제가 잡음
쫄지 말고 들어와요
이 정도야 뭐
제 대상 같이 쳐요
치유사 지켜요
`,
  'war.idle@newb': `
이거 어떻게 해요?
스킬 뭐 눌러요?
처음 와봤어요 ㅎㅎ
저 죽으면 살려주세요 ㅠ
와 다들 세다...
저 따라가면 돼요?
`,
  'war.idle@brag': `
딜 미터기 보세요 ㅋ
장비빨 ㅋㅋ
딜 1등 가즈아
막타는 내꺼
내 딜 어때?
`,
  'war.idle@healer': `
힐 걱정 마세요
피 빠지면 말해요
제 근처로 오세요!
힐 들어갑니다~
`,
  'war.idle@trader': `
끝나고 재료 사요
이 판 보상 쏠쏠하오
`,
  'war.idle@grump': `
아 렉 걸려
왜 나만 때려
매칭 진짜
`,
  'war.idle@quiet': `
...
ㅇㅇ
`,
  'war.idle@prank': `
ㅋㅋㅋㅋ
적 쪽 한 명 춤추는데 ㅋㅋ
방금 미끄러짐 ㅋㅋ
`,
  'war.idle#warrior': `
어그로 제가 끕니다
내 뒤로!
`,
  'war.idle#poet': `
기원 다시 걸어요
힐 쿨 돌았어요
`,
  'war.idle#mage': `
마비 쿨 됐어요
`,
  'war.idle#archer': `
멀리서 지원 중
`,
  'war.idle#rogue': `
뒤 잡으러 감
`,
  'war.play.afk': `
ㅈㅅ 잠수였음
아 밥 먹고 옴
어 벌써 시작함?
잠깐 자리 비움
택배 왔었음 ㅈㅅ
`,
  'war.play.wander': `
어 보스 어딨음?
이쪽 아님?
이거 맞나?
여기 몹 많은데요
길 잃었어요
`,
  'war.play.suicide': `
나만 믿어!!
혼자 쓸어버림
돌격!!!
아 또 죽었네 ㅋㅋ
`,
  'war.play.late': `
늦었습니다!
지금 갑니다 ㅈㅅ
어디로 가요?
`,
  'war.play.chatter': `
ㅋㅋㅋㅋㅋ
끝나고 뭐 먹지
길마님 저 옷 샀어요
다들 레벨 몇?
이번 주 이벤트 뭐임?
아 졸리다
이따 사냥 갈 사람?
ㅎㅇㅎㅇ
방금 렉 걸림 ㅋㅋ
`,

  // ================================================================ 레이드
  'raid.pull': `
탱 먼저 어그로 잡고 딜 시작!
방패 앞으로! 치유사는 뒤에서!
자 들어갑니다!
쫄 먼저 정리, 보스 곧 나와요
셋 세면 들어가요
{boss} 갑니다! 다들 집중!
버프 다 받았죠? 시작!
`,
  'raid.move': `
갑니다!
자리 잡아요
피해요!
들어가요!
빠질게요!
확인!
옮겨요!
안전 칸!
`,
  'raid.move@newb': `
어디 서요?!
이쪽 맞아요?
`,
  'raid.move@quiet': `
ㅇ
`,
  'raid.low': `
피 없어요 빠질게요!
힐 좀요!!
잠깐 빠짐
저 죽어요!
`,
  'raid.tankDown': `
탱 누웠어요! 다른 탱 어그로!
메인탱 사망! 서브탱 도발!
탱 없어요! 누가 잡아요!
`,
  'raid.groggy': `
무력화! 지금 다 쏟아요!!
보스 그로기! 딜 몰아요!
무력화 떴다 딜딜딜!
지금이야! 전부 딜!
`,
  'raid.phase': `
다음 페이즈! 쫄 나옵니다!
치유사 정신 차려요!
패턴 바뀝니다, 집중!
`,
  'raid.enrage': `
광폭화!! 딜 몰아요!
일 분 안에 못 잡으면 전멸!
마지막이다, 다 쏟아!
`,
  'raid.floor': `
바닥 빨간 칸 보이면 바로 빠져요!
장판 피하세요!
빨간 바닥 밟지 마요!
발밑 조심!
`,
  'raid.taskOk': `
나이스!! 그거죠!
좋아요 잘 막았어요!
굿굿 그대로 가요!
완벽해요!
`,
  'raid.taskFail': `
아 그거 놓쳤다
다음엔 챙겨요!
괜찮아요 다시!
한 번은 괜찮아요
`,
  'raid.wipe': `
전멸이네요...
다시 갑시다
패턴 다시 봐요
아 아까웠다
보스 피 얼마 안 남았는데
누가 바닥 밟았어 ㅋㅋ
`,
  'raid.wipe@grump': `
아 힐 뭐 했어
이 공대 안 되겠다
`,
  'raid.wipe@healer': `
죄송해요 힐이 늦었어요
다음엔 꼭 살릴게요
`,
  'raid.wipe@vet': `
처음엔 다 그래
한 번만 더
`,
  'raid.clear': `
잡았다!!
클리어!!
다들 수고 많았어요!
나이스 공대!
{boss} 잡았다!
공대 최고예요
`,
  'raid.clear@newb': `
와 처음 잡았어요!!
진짜 잡은 거예요?
`,
  'raid.clear@brag': `
내 딜 봤지?
역시 내가 있어야 돼
`,
  'raid.clear@quiet': `
수고
`,
  'raid.loot': `
뭐 나왔어요?
무기 나왔다!
또 재료네 ㅋㅋ
주화 챙기세요
상자 열어 봐요
`,
  'raid.loot@grump': `
또 꽝
`,
  'raid.loot@trader': `
재료 남으면 파시오
`,

  // ================================================================ 사냥 동료
  'hunt.start': `
가 볼까요?
오늘도 잘 부탁해요
물약 챙겼어요
{map}, 오랜만이네
빨리 돌고 쉬자
뒤는 제가 볼게요
`,
  'hunt.start@vet': `
여기 눈 감고도 돌지
따라와
`,
  'hunt.start@newb': `
여기 몹 세요?
저 따라가도 되죠?
`,
  'hunt.idle': `
몹 많다
이쪽도 있어요
좋아요 잘 쓸려요
경험치 쭉쭉
잠깐 숨 좀 돌려요
여기 좋네요
다음 무리 갑니다
`,
  'hunt.idle@vet': `
여긴 저쪽부터 도는 거야
몰아서 한 번에
`,
  'hunt.idle@newb': `
와 진짜 잘하시네요
저 레벨 올랐어요!
`,
  'hunt.idle@brag': `
내가 다 잡는 중 ㅋ
너무 쉬운데?
`,
  'hunt.idle@healer': `
피 괜찮으세요?
힐 필요하면 말해요
`,
  'hunt.idle@grump': `
몹이 왜 이렇게 질겨
아 또 꽝
`,
  'hunt.idle@prank': `
몹이랑 술래잡기 ㅋㅋ
누가 더 많이 잡나 내기 ㅋㅋ
`,
  'hunt.idle@quiet': `
계속 가자
`,
  'hunt.boss': `
보스 나왔다!
{boss:다}! 모여요!
조심해요, 세요
붉은 칸 피하면서!
다 같이 쳐요!
`,
  'hunt.boss@newb': `
으악 크다!
저거 잡을 수 있어요?
`,
  'hunt.low': `
힐 좀요!!
피 없어요!
저 죽어요!
잠깐 빠질게요
`,
  'hunt.down': `
으윽...
아 누웠다
조금만 버텨요...
`,
  'hunt.up': `
다시 간다!
돌아왔어요!
아직 멀쩡해
`,
  'hunt.revive': `
일으켜 드릴게요!
일어나요, 아직 안 끝났어요!
부활! 정신 차려요
`,
  'hunt.heal': `
다들 피 채워요!
광역 힐 갑니다~
힐 들어가요
`,
  'hunt.mana': `
공증 드려요!
마력 채워 드릴게요
`,
  'hunt.guard': `
보무 갑니다~
보호 무장 걸어요!
`,
  'hunt.para': `
마비 걸었어요! 광역 끊김!
마비! 지금 몰아쳐요!
`,
  'hunt.taunt': `
탱 잡았어요, 뒤로 빠져요!
어그로 끌게요!
`,
  'hunt.lvup': `
레벨 올랐다!
오 더 세졌네요
한 단계 더!
`,
  'hunt.thanks': `
고마워!
살려 줘서 고마워요
감사해요!
`,
  'hunt.clear': `
수고했어요!
깔끔하네
다음 사냥터 가요
오늘 잘 돌았다
`,
  // a companion's own cry with its strong skill, by class
  'hunt.skill#warrior': `
베어 버린다!
한 번에 끝낸다!
`,
  'hunt.skill#lancer': `
창끝을 받아라!
보스 앞은 제가 막죠!
`,
  'hunt.skill#monk': `
급소를 찌른다!
주먹 맛 좀 봐라!
`,
  'hunt.skill#magus': `
금기의 화살이다!
보스에 집중!
`,
  'hunt.skill#celestial': `
파고든다!
뒤를 잡았어요!
`,
  'hunt.skill#dokkaebi': `
방망이 맛 좀 봐라!
뚝딱!
`,
  'hunt.skill#reaper': `
저승길로 모신다!
명부에 이름이 올랐다!
`,
  'hunt.skill#archer': `
급소 조준!
보스 집중 사격!
`,
  'hunt.skill#rogue': `
뒤 잡았다!
필살 들어갑니다
`,
};
