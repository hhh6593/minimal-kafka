// 대사 은행: 싸움 더 (대항전, 레이드, 사냥 동료의 말투와 직업 맛). Added to lines_fight.js's lists of the same key (lines.js).

export const RAID_LINES = {
  // ================================================================ 대항전 더
  'war.start': `
분대 따라가요
첫 거점부터 먹어요
치유사 옆에 붙어요
지휘 잘 들어요
`,
  'war.start@healer': `
다들 피 빠지면 말해요
제 근처에 계세요~
`,
  'war.start@brag': `
이번 판 내가 끝낸다
구경만 해도 돼
`,
  'war.start@grump': `
또 저 문파야?
렉만 안 걸리면 이김
`,
  'war.start@prank': `
누가 먼저 죽나 내기 ㅋㅋ
`,
  'war.charge': `
뚫어요!
흩어지지 말고!
지금 밀면 된다!
`,
  'war.charge@healer': `
뒤에서 힐 따라가요!
`,
  'war.charge@grump': `
아 가자 가
`,
  'war.charge@trader': `
이번 판 남는 장사요!
`,
  'war.retreat': `
진영까지 빠져요
피 채우고 다시
`,
  'war.retreat@newb': `
어디로 도망가요?!
`,
  'war.retreat@healer': `
제 쪽으로 빠지세요!
`,
  'war.retreat@quiet': `
빠져
`,
  'war.retreat@prank': `
튀어 ㅋㅋㅋ
`,
  'war.heal': `
도사님 힐 좀
누가 기원 좀요
`,
  'war.heal@brag': `
힐 좀, 내가 죽으면 끝이야
`,
  'war.heal@prank': `
나 죽는다 ㅋㅋ 힐 ㅋㅋ
`,
  'war.taunt': `
거기 서!
겁먹었냐
`,
  'war.taunt@vet': `
그 실력으로 왔어?
`,
  'war.taunt@grump': `
아 귀찮게 하네
`,
  'war.taunt#lancer': `
창끝 앞에 서 봐라
`,
  'war.taunt#dokkaebi': `
방망이 맞고 싶은 놈!
`,
  'war.taunt#reaper': `
명부에 이름 적었다
`,
  'war.capture': `
{point} 우리 깃발!
여기 지켜요!
`,
  'war.capture@brag': `
내가 먹었다 ㅋ
`,
  'war.capture@healer': `
다들 수고했어요, 지켜요!
`,
  'war.capture@prank': `
우리 거 됐다 ㅋㅋ
`,
  'war.lostPoint': `
거점 비었어요!
누가 {point} 좀!
`,
  'war.lostPoint@vet': `
괜찮아, 다시 먹으면 돼
`,
  'war.lostPoint@newb': `
어? 뺏긴 거예요?
`,
  'war.allyDown': `
한 명 빠졌다, 조심!
`,
  'war.allyDown@vet': `
누운 사람 일으켜
`,
  'war.allyDown@grump': `
아 또 누웠어
`,
  'war.comeback': `
점수 붙었다!
이제 해 볼 만해!
`,
  'war.comeback@brag': `
내가 왔으니 뒤집지
`,
  'war.comeback@newb': `
우리 이기고 있어요?
`,
  'war.win': `
이번 주 리그 올라간다
보상 받으러 가요
`,
  'war.win@vet': `
깔끔했다
`,
  'war.win@healer': `
아무도 안 다쳐서 다행이에요
`,
  'war.win@prank': `
상대 표정 보고 싶다 ㅋㅋ
`,
  'war.lose': `
지휘가 조금 아쉬웠네
`,
  'war.lose@newb': `
제가 너무 많이 죽었죠 ㅠ
`,
  'war.lose@brag': `
나 혼자는 못 이기지
`,
  'war.kill': `
잡았다!
`,
  'war.kill@newb': `
제가 잡았어요!
`,
  'war.kill@prank': `
ㅋㅋ 누웠다
`,
  'war.thanks': `
힐 최고예요
`,
  'war.thanks@newb': `
살려 주셔서 감사해요 ㅠ
`,
  'war.revive': `
일어나세요!
눈 떠요! 부활!
`,
  'war.mana': `
마나 채우는 중
`,
  'war.follow': `
넵 지휘 따라요
ㅇㅋ 갑니다!
`,
  'war.follow@newb': `
네! 따라갈게요!
`,
  'war.follow@grump': `
아 알았어
`,
  'war.help': `
둘이나 붙었어요!
쫓아와요, 살려 줘요!
`,
  // a healer caught by a foe: its call for the tanks
  'war.peel': `
치유사 물렸어요!
탱님 저 좀요!
뒤에 붙었어요!
저 좀 지켜 주세요!
치유사 쪽으로 와 줘요!
암살 붙었어요!
떼어 주세요 ㅠ
`,
  'war.peel@healer': `
저 쓰러지면 힐 없어요!
누가 저 좀 봐 주세요
`,
  'war.peel@grump': `
탱 뭐 해, 나 맞는다고
`,
  'war.peel@newb': `
저 왜 때려요 ㅠㅠ
`,
  'war.idle': `
적 대장 위치 봤어요?
신단 곧 열려요
`,
  'war.idle@vet': `
조급해하지 마
`,
  'war.idle@healer': `
기원 다시 걸게요
`,
  'war.idle#warrior': `
방패 든다, 뒤로
`,
  'war.idle#lancer': `
창 줄 맞춰요
`,
  'war.idle#monk': `
붙으면 내 차례
`,
  'war.idle#magus': `
광폭기 준비 됐어요
`,
  'war.idle#celestial': `
뛰어들 자리 보는 중
`,
  'war.idle#dokkaebi': `
방망이 돌린다
`,
  'war.idle#reaper': `
명부가 두꺼워지네
`,

  // ================================================================ 레이드 더
  'raid.pull': `
치유사 자리 잡았죠? 갑니다
다들 마비 아껴 둬요
보스 쪽 보지 말고 바닥 봐요
`,
  'raid.move': `
따라가요!
여기 서요!
`,
  'raid.move@vet': `
늘 서던 데로
`,
  'raid.move@prank': `
피했다 ㅋㅋ
`,
  'raid.low': `
피 바닥이에요!
힐 한 번만!
`,
  'raid.tankDown': `
탱 쓰러졌다! 도발 누가 해요!
`,
  'raid.groggy': `
그로기다! 다 넣어!
`,
  'raid.phase': `
쫄 나와요, 쫄부터!
이제부터 진짜예요
`,
  'raid.enrage': `
광폭 왔다! 버텨요!
`,
  'raid.floor': `
빨간 데 나와요!
장판 장판!
`,
  'raid.taskOk': `
그대로만 해요!
`,
  'raid.taskFail': `
누가 탑 비웠어요?
`,
  'raid.wipe': `
진형부터 다시 맞춰요
물약 채우고 다시
치유사 위치 바꿔 봐요
`,
  'raid.wipe@newb': `
제가 잘못한 거예요? ㅠ
`,
  'raid.wipe@prank': `
다 같이 누우니 편하다 ㅋㅋ
`,
  'raid.wipe@quiet': `
다시
`,
  'raid.clear': `
드디어!!
이번 주 숙제 끝
`,
  'raid.clear@vet': `
깔끔하게 잡았네
`,
  'raid.clear@healer': `
다들 끝까지 살아 줘서 고마워요
`,
  'raid.clear@grump': `
겨우 잡았네
`,
  'raid.clear@prank': `
보스 표정 봤어? ㅋㅋ
`,
  'raid.loot': `
누가 무기 먹었어요?
망토 나왔다!
`,
  'raid.loot@newb': `
이거 제 거예요?
`,
  'raid.loot@brag': `
역시 운도 실력
`,

  // ================================================================ 사냥 동료 더
  'hunt.start': `
천천히 가요
오늘은 어디까지 가요?
`,
  'hunt.start@healer': `
피는 제가 챙길게요
`,
  'hunt.start@grump': `
또 여기야?
`,
  'hunt.start@quiet': `
가자
`,
  'hunt.idle': `
뒤에서 와요!
저쪽 무리 커요
상자 나왔어요!
`,
  'hunt.idle@trader': `
재료 잘 나오네
이거 팔면 쏠쏠하겠소
`,
  'hunt.boss': `
보스다, 바닥 조심!
`,
  'hunt.boss@vet': `
패턴 보고 쳐
`,
  'hunt.boss@brag': `
보스는 내가 잡는다
`,
  'hunt.low': `
힐 한 번만요!
`,
  'hunt.low@newb': `
저 죽을 것 같아요 ㅠ
`,
  'hunt.down': `
먼저 눕습니다...
`,
  'hunt.lvup': `
레벨 업!
`,
  'hunt.clear': `
이 사냥터 끝!
`,
  'hunt.skill#warrior': `
백호참!
`,
  'hunt.skill#monk': `
붕권 간다!
`,
  'hunt.skill#reaper': `
업화로 거둔다!
`,
  'hunt.skill#lancer': `
꿰뚫는다!
`,
};
