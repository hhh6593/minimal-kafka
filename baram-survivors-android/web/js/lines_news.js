// 대사 은행: 마을 소식, 정사의 눈길, 가게 사람의 말 (2026-12-18 게임성 검토 "마을"). Read by lines.js as the other files are.
// 마을 사람은 지금까지 아무 레이드, 아무 이름을 섞어 소문을 냈다. 이 줄들은 주인공이 실제로 해낸 일(game.js townNewsScan:
// 마을에 다녀간 뒤 깬 레이드, 정복한 사냥터, 대항전과 쟁의 승패, 콜로세움 우승, 무한장 연승, 정사 선택, 승급, 신발)만 말한다.
// Keys:
//   'news.K'        지나가는 사람이 혼자 하는 소문 (주인공 이야기)        '@npc': 마을 사람 말투
//   'npair.K'       둘이 주고받는 소문 "A|B" ('pair.'로 시작하지 않아 아무 때나 뽑히지 않는다)
//   'react.news.K'  주인공을 보고 하는 말                                 '@npc': 마을 사람 말투
//   'folk.news.K'   가게 사람 (대장장이, 주모, 길잡이 …)이 주인공에게
//   'react.side.*'  정파, 사파, 낭인을 보고 ('…Away': 남의 본진 마을에서)   'guard.home|foe|lone': 성문 병사
//   'folk.<role>.*' 가게 사람이 주인공의 형편을 보고 (game.js folkLine)
// Slots: {hero} 주인공, {raid} {map} {war} {item} {side} {rank} {next} {left} {n} {class} {cos} {town}.

export const NEWS_LINES = {
  // ================================================================ 마을 소식: 혼잣말
  'news.raidFirst': `
{hero}님 {raid} 처음 깼대
{raid} 처음 뚫은 사람 나왔다던데 {hero}님이래
{hero}님 공대 {raid} 첫 클리어 소식 들음?
{raid} 드디어 누가 깼구나
`,
  'news.raidFirst@npc': `
{raid:을} 처음 끝낸 이가 이 마을에 있다더군.
{hero}라는 사람이 {raid:을} 뚫었다지 뭔가.
간밤에 {raid} 공대가 웃으며 돌아왔다네.
`,
  'news.raid': `
{hero}님 {raid} 또 돌았대
{raid} 공대 방금 돌아왔다던데
{hero}님 {raid} 숙제 끝냈나 보네
{raid} 보상 뭐 나왔으려나
`,
  'news.raid@npc': `
{raid}에 다녀온 공대가 또 있구먼.
{hero}라는 이가 {raid:을} 또 쓸고 왔다더군.
`,
  'news.stage': `
{map} 정복한 사람 나왔대
{hero}님 {map} 뚫었다던데
{map} 우두머리 누가 잡았대
`,
  'news.stage@npc': `
{map} 쪽 길이 이제 좀 조용해졌다더군.
{hero}라는 이가 {map} 우두머리를 쓰러뜨렸다네.
`,
  'news.warWin': `
{war} 이겼다며? 청운 잘하네
{hero}님 {war}에서 활약했다던데
{war} 승리 소식 들었음?
`,
  'news.warWin@npc': `
{war}에서 이겼다는 소식에 장터가 들썩이는구먼.
{hero}라는 이가 {war}에서 공을 세웠다지.
`,
  'news.warLose': `
{war} 졌다더라
{war} 아깝게 졌대
다음 {war}은 이기겠지
`,
  'news.warLose@npc': `
{war}에서 밀렸다는 얘기가 돌더군.
지는 날도 있는 법이지. {war} 말일세.
`,
  'news.colo': `
콜로세움 우승자 {hero}님이래
{hero}님 콜로세움 결승 이겼대 ㄷㄷ
새 전대 챔피언 나왔다던데
`,
  'news.colo@npc': `
콜로세움에서 새 챔피언이 났다더군. {hero}라던가.
`,
  'news.muhan': `
무한장 {n}연승 찍은 사람 있대
{hero}님 무한장 {n}연승이래
무한장에서 {n}명 연달아 눕혔다던데
`,
  'news.muhan@npc': `
무한장에서 {n}번을 내리 이긴 이가 있다더군.
`,
  'news.side': `
{hero}님 {side} 들어갔대
{side}에 새 얼굴 들어왔다던데
{hero}님 {side} 골랐구나
`,
  'news.side@npc': `
{hero}라는 이가 {side}에 몸을 맡겼다더군.
{side}에 새 사람이 들었다네.
`,
  'news.lone': `
{hero}님 정파도 사파도 아니래
{hero}님 낭인 길 갔대 ㄷㄷ
낭인 하나 늘었다던데
`,
  'news.lone@npc': `
정파도 사파도 마다하고 낭인으로 남은 이가 있다더군.
`,
  'news.promo': `
{hero}님 {n}차 승급했대
{n}차 승급자 또 나왔네
`,
  'news.promo@npc': `
{hero}라는 이가 {n}차 승급을 마쳤다지.
`,
  'news.boots': `
{hero}님 {item} 신었대
{item} 맞춘 사람 봤어?
`,
  'news.boots@npc': `
대장간에서 {item:을} 지어 간 사람이 있다더군.
`,

  'news.duelWin': `
방금 {hero}님이 {foe}님 이겼대
{foe}님 결투에서 졌대 ㅋㅋ
{hero}님 결투 봤어? 깔끔하던데
`,
  'news.duelWin@npc': `
도장에서 {hero}라는 이가 {foe:을} 꺾었다더군.
`,
  'news.duelLose': `
{hero}님 {foe}님한테 졌대
{foe}님 결투 세던데
`,
  'news.duelLose@npc': `
도장에서 {foe:이} 이겼다더군. 팽팽했다지.
`,
  // ================================================================ 마을 소식: 둘이 주고받기 (A|B)
  'npair.raidFirst': `
들었어요? {raid} 처음 깬 공대 나왔대요|{hero}님 공대죠? 대단하다
{raid} 뚫렸대|진짜? 그거 아무도 못 깼잖아
{hero}님이 {raid} 첫 클리어 했대|다음 공대 자리 좀 얻어 볼까
{raid} 공략 이제 나오겠네|{hero}님한테 물어보면 되겠다
`,
  'npair.raid': `
{hero}님 {raid} 또 다녀왔대|부지런하시네
{raid} 공대 방금 왔다던데|보상 좋았으려나
{raid} 또 돈 사람 있네|우린 언제 가냐
`,
  'npair.stage': `
{map} 뚫은 사람 있대|{hero}님? 요즘 빠르네
{map} 우두머리 잡혔대|나도 이제 가 볼까
{hero}님 {map} 정복했대|와 거기 어렵던데
`,
  'npair.warWin': `
{war} 이겼대!|청운 요즘 기세 좋다
{war} 봤어요? {hero}님 날아다니던데|다음 판도 나가려나
{war} 승리 축하 술 한잔 해야지|국밥에 막걸리 콜
`,
  'npair.warLose': `
{war} 졌다던데|한 판 진 걸로 뭘
{war} 아쉬웠대|다음엔 이기겠지
{war}에서 밀렸대|흑월 요즘 독하더라
`,
  'npair.colo': `
콜로세움 결승 봤어?|{hero}님 우승했지
새 챔피언 {hero}님이래|와 장터에서 봤는데
콜로세움 우승 상금 크대|나도 나가 볼까
`,
  'npair.muhan': `
무한장 {n}연승 봤음?|{hero}님 장난 아니던데
{hero}님 무한장 {n}연승이래|무한장 명예 순위 오르겠네
`,
  'npair.side': `
{hero}님 {side} 갔대|어울리네
{side}에 새로 든 사람 있대|요즘 그쪽 기세 좋더라
`,
  'npair.lone': `
{hero}님 낭인 됐대|간 크다
정파도 사파도 싫다던데|그것도 멋이지
`,
  'npair.promo': `
{hero}님 {n}차 찍었대|빠르다 진짜
{n}차 승급 축하할 일이네|우리도 사냥 가자
`,
  'npair.boots': `
{hero}님 {item} 신었대|발 빨라졌겠네
{item} 재료 많이 드는데|대장간 털렸겠다
`,

  'npair.duelWin': `
{hero}님이랑 {foe}님 결투 봤어?|{hero}님이 이겼지
{foe}님 결투 신청했다가 졌대|상대를 잘못 골랐네
`,
  'npair.duelLose': `
{hero}님 결투 졌대|{foe}님이 세긴 세지
{foe}님 결투 이겼대|다음엔 {hero}님이 이기겠지
`,
  // ================================================================ 마을 소식: 주인공에게
  'react.news.raidFirst': `
{raid} 첫 클리어 축하드려요!
{raid} 깨신 분 맞죠? 사인 좀
와 {raid} 뚫은 분이다
{raid} 공략 좀 알려 주세요 ㅠ
`,
  'react.news.raidFirst@npc': `
{raid:을} 처음 끝냈다는 게 그대인가!
`,
  'react.news.raid': `
{raid} 다녀오셨죠? 수고하셨어요
{raid} 보상 뭐 나왔어요?
다음 {raid} 때 저도 끼워 주세요
`,
  'react.news.raid@npc': `
{raid}에 다녀왔다면서? 몸은 괜찮은가.
`,
  'react.news.stage': `
{map} 뚫으셨다면서요
{map} 어때요? 저도 가 보려고요
`,
  'react.news.stage@npc': `
{map} 우두머리를 잡았다고? 장하네.
`,
  'react.news.warWin': `
{war} 이기셨다면서요! 축하요
{war} 활약 봤어요 ㄷㄷ
`,
  'react.news.warWin@npc': `
{war}에서 이겼다지? 장터 사람들이 다 그 얘기일세.
`,
  'react.news.warLose': `
{war} 아쉬웠어요. 다음엔 이길 거예요
{war} 졌다고 기죽지 마세요
`,
  'react.news.warLose@npc': `
{war}에서 졌다고? 다음 판이 있지 않은가.
`,
  'react.news.colo': `
콜로세움 챔피언님이다!
챔피언님 악수 한 번만요
우승 축하드려요 ㄷㄷ
`,
  'react.news.colo@npc': `
콜로세움 챔피언이 우리 장터를 다 걷는구먼.
`,
  'react.news.muhan': `
무한장 {n}연승 하신 분 맞죠?
{n}연승 비결 좀요
`,
  'react.news.muhan@npc': `
무한장에서 {n}번을 내리 이겼다며? 대단하구먼.
`,
  'react.news.side': `
{side} 들어가셨다면서요
{side} 어때요? 저도 고민 중
`,
  'react.news.side@npc': `
{side}에 들었다지? 이제 몸가짐도 달라야 하네.
`,
  'react.news.lone': `
낭인 되셨다면서요? 멋있다
`,
  'react.news.lone@npc': `
어디에도 들지 않았다지? 바람 같은 사람이로군.
`,
  'react.news.promo': `
{n}차 승급 축하해요!
{n}차 찍으셨네요 ㅊㅋ
`,
  'react.news.promo@npc': `
{n}차 승급을 마쳤다며? 눈빛이 달라졌구먼.
`,
  'react.news.boots': `
{item} 신으셨네? 발 빠르겠다
`,
  'react.news.boots@npc': `
{item}, 발걸음이 가볍겠어.
`,

  'react.news.duelWin': `
결투 봤어요! {foe}님 상대로 대단
방금 결투 이기신 분이다
`,
  'react.news.duelWin@npc': `
{foe:을} 꺾었다며? 구경꾼들이 아직도 떠드네.
`,
  'react.news.duelLose': `
결투 아쉬웠어요
{foe}님 세죠? 다음엔 이길 거예요
`,
  'react.news.duelLose@npc': `
한 번 졌다고 고개 숙이지 말게. 결투는 또 있네.
`,
  // ================================================================ 마을 소식: 가게 사람이
  'folk.news.raidFirst': `
{raid:을} 처음 끝냈다며? 오늘은 내가 한턱 내지.
{raid} 소식은 들었네. 장하구먼.
`,
  'folk.news.raid': `
{raid}에 다녀왔다면서? 수고했네.
{raid} 다녀온 얼굴이구먼. 쉬어 가게.
`,
  'folk.news.stage': `
{map} 우두머리를 잡았다고? 다음 길도 금방이겠어.
`,
  'folk.news.warWin': `
{war}에서 이겼다며? 장터가 온통 그 얘기야.
`,
  'folk.news.warLose': `
{war} 일은 들었네. 다음엔 이길 거야.
`,
  'folk.news.colo': `
콜로세움 챔피언께서 우리 가게에 다 오시고.
`,
  'folk.news.muhan': `
무한장 {n}연승이라니, 소문 들었네.
`,
  'folk.news.side': `
{side}에 들었다지? 앞으로 잘 부탁하네.
`,
  'folk.news.lone': `
정파도 사파도 아니라지? 우리 가게는 누구든 받네.
`,
  'folk.news.promo': `
{n}차 승급을 했다며? 축하하네.
`,
  'folk.news.boots': `
{item} 신어 보니 어떤가? 발이 날아갈 것 같지?
`,

  'folk.news.duelWin': `
도장에서 {foe:을} 꺾었다며? 장하네.
`,
  'folk.news.duelLose': `
결투는 졌어도 배운 게 있겠지. 다시 해 보게.
`,
  // ================================================================ 정사의 눈길
  'react.side.jung': `
정파 {rank}님이시다
{side} 분이네 반가워요
정파 분 오셨네
무림맹 사람이다
협객님 안녕하세요
정파는 역시 든든해
`,
  'react.side.jung@npc': `
무림맹 사람이구먼. 든든하네.
정파 {rank}께서 오셨군.
정도를 걷는 이는 눈빛부터 다르지.
`,
  'react.side.sa': `
사파다 ㄷㄷ
사도련 사람이네 눈 깔자
{rank}님 오셨다 조용히
사파 기운 느껴진다
흑도 형님 오셨네
`,
  'react.side.sa@npc': `
사도련 사람이로구먼. 괜히 시비 걸지 말아야지.
흑도 사람 눈빛은 늘 서늘하군.
{rank} 어른이시면 길 비켜 드려야지.
`,
  'react.side.jungAway': `
정파가 여기 왜 와 ㅋ
부여성에서 정파 티 내지 마셈
무림맹 사람이 사도련 코앞에 왔네
정파 형님 여기선 조심해요 ㅋㅋ
`,
  'react.side.jungAway@npc': `
무림맹 사람이 부여성 장에 다 오고. 별일이구먼.
여긴 사도련 코앞일세. 조심하시게.
`,
  'react.side.saAway': `
사파가 국내성엔 웬일
무림맹 코앞에서 사파라니 간 크네
사도련 사람이다 경비 부를까 ㅋ
여기 국내성인데요 사파님
`,
  'react.side.saAway@npc': `
사도련 사람이 국내성 한복판에. 경비들이 눈 부릅뜨겠구먼.
여긴 무림맹 앞마당일세. 소란은 피우지 마시게.
`,
  'react.side.lone': `
낭인이다
정파도 사파도 아닌 분이네
낭인 멋있다 혼자 다니는 거
어디에도 안 드셨어요?
`,
  'react.side.lone@npc': `
어디에도 매이지 않은 낭인이로군.
낭인은 바람처럼 왔다 바람처럼 간다지.
`,
  'guard.home': `
{rank}께서 오셨군. 지나가시오.
맹의 사람이라면 언제든 환영이오.
같은 편이니 마음 놓고 다니시오.
성안 일은 우리가 지키겠소.
`,
  'guard.foe': `
{side} 사람이 여기엔 무슨 일이오?
칼은 칼집에 넣어 두시오. 지켜보고 있소.
소란 피우면 바로 끌어내겠소.
수상한 짓 하면 성 밖으로 내쫓소.
`,
  'guard.lone': `
낭인이로군. 조용히 지나가시오.
어느 편도 아니라면 시비 걸 일도 없겠지.
`,

  // ---- 무림맹주 (국내성 무림맹)
  'folk.side_jung.mine': `
{rank}, 왔는가. 공적 {left}점만 더 쌓으면 {next} 자리를 내주겠네.
맹의 이름에 먹칠하지 않도록 하게. {rank}.
요즘 사도련 놈들이 고개를 든다더군. 그대만 믿네.
`,
  'folk.side_jung.top': `
{rank}께서 오셨군. 맹이 그대 덕에 든든하네.
이제 맹에 그대보다 높은 자리는 없네.
`,
  'folk.side_jung.foe': `
사도련 사람이 여기까지 오다니. 칼을 뽑지 않은 걸 다행으로 알게.
흑도의 {rank}. 그 이름으로는 이 문턱을 넘지 못하네.
`,
  'folk.side_jung.lone': `
낭인이라. 마음이 바뀌면 언제든 문은 열려 있네.
어디에도 매이지 않는 것도 한 길이지. 다만 외로운 길일세.
`,
  'folk.side_jung.due': `
때가 되었군. 정도를 걷겠다면 맹이 그대를 받아들이겠네.
`,
  'folk.side_jung.none': `
아직 갈 길을 정할 때가 아니네. {n}차 승급을 마치고 다시 오게.
`,
  // ---- 사도련주 (부여성 사도련)
  'folk.side_sa.mine': `
흐흐, {rank}. 공적 {left}점이면 {next} 자리를 내주마.
힘을 더 가져와라. 그럼 자리도 따라온다.
정파 늙은이들 콧대를 꺾어 놓고 와라.
`,
  'folk.side_sa.top': `
{rank}, 련의 칼끝은 이제 네 것이다.
네 위로는 아무도 없다. 마음껏 휘둘러라.
`,
  'folk.side_sa.foe': `
무림맹 개가 여기까지 기어 들어왔군. 살아 나가고 싶으면 조용히 해라.
{rank}? 우스운 이름이군.
`,
  'folk.side_sa.lone': `
낭인이라. 줄 서는 게 싫은 놈이군. 마음에 든다.
혼자 다니다 쓰러져도 아무도 안 거둔다. 알고는 있겠지.
`,
  'folk.side_sa.due': `
때가 됐군. 힘을 원하면 련으로 와라.
`,
  'folk.side_sa.none': `
아직 애송이로군. {n}차 승급은 마치고 와라.
`,

  // ================================================================ 가게 사람의 말 (형편을 보고)
  'folk.smith.newbie': `
{item:으로} 사냥을 다닌다고? 재료 모아 오면 쓸 만한 걸 지어 주지.
처음엔 다들 그렇게 시작하지. 강화는 천천히 해도 늦지 않네.
`,
  'folk.smith.top': `
그 {item}, 평생 망치 잡은 보람이 있는 물건이구먼.
그 {item}, 한 번만 만져 봐도 되겠나?
`,
  'folk.smith.boots': `
발이 무거워 보이는구먼. 신발도 내가 짓는다네. 재료 모아 오게.
걸음이 느리면 우두머리 앞에서 못 피하네. 신발부터 손보게.
`,
  'folk.smith.any': `
{item} 날이 좀 상했군. 강화 한번 해 보겠나?
오늘 화로가 잘 달아올랐네. 뭘 두드려 줄까?
`,
  'folk.merchant.newbie': `
갑옷 하나 없이 다니면 금방 다치오. 싼 것부터 보시오.
처음이면 가벼운 옷부터 입어 보시오.
`,
  'folk.merchant.any': `
{class:이면} 이 갑옷이 잘 맞을 거요.
투구 하나만 바꿔도 맞는 아픔이 줄어든다오.
`,
  'folk.inn.rested': `
푹 쉬고 왔구먼. 얼굴이 훤해. 오늘 사냥은 잘 풀릴 거야.
`,
  'folk.inn.any': `
국밥 한 그릇 하고 가. 빈속으로 싸우면 손이 떨려.
사냥 다녀온 사람들 얘기 들어 보니 요즘 바깥이 험하다더라.
`,
  'folk.guide.next': `
{map} 쪽이 요즘 그대에게 맞을 것 같소.
아직 {map:은} 안 가 봤지요? 거기 우두머리가 기다리오.
`,
  'folk.guide.done': `
더 모실 사냥터가 없구려. 이제 레이드나 대항전이 그대 몫이오.
`,
  'folk.coordi.cos': `
{cos}, 잘 어울려요. 다른 색도 한번 볼래요?
`,
  'folk.coordi.none': `
옷이 너무 수수하네요. 고운 걸로 하나 골라 봐요.
`,
  'folk.war.win': `
{war}에서 이겼다지? 그 기세로 다음 판도 부탁하네.
`,
  'folk.war.lose': `
{war} 일은 들었네. 한 번 진 것으로 꺾일 사람이 아니지.
`,
  'folk.war.none': `
문파끼리 겨루는 대항전이 열리네. 한번 나가 보겠는가?
`,

  // ================================================================ 신발, 콜로세움
  'react.boots': `
{item} 신으셨다 ㄷㄷ
발 진짜 빠르시네
{item:이면} 경공 다 찍었겠다
`,
  'react.boots@npc': `
걸음이 바람 같구먼. 신발이 좋은가 보네.
`,
  'react.bootsNone': `
신발 안 신고 다니세요? ㅋㅋ
맨발이시네 대장간 가 보세요
`,
  'react.colo': `
전대 챔피언님이다!
콜로세움 챔피언 실물 처음 봄
챔피언님 다음 대회도 나가세요?
`,
  'react.colo@npc': `
콜로세움 챔피언이 이 장터를 걷다니.
`,

  // ================================================================ 새 직업들을 보고 (react.hcls: 처음 다섯 직업만 있었다)
  'react.hcls.lancer': `
무사다 창 길이 봐
무사 돌진 멋있던데
무사님 앞줄 부탁해요
`,
  'react.hcls.monk': `
격투가다 주먹 무섭다
격투가는 맨손으로 다 패던데
격투가 연타 손맛 좋다던데
`,
  'react.hcls.magus': `
마도사님이다 구슬 쏘는 거 예쁘던데
마도사 딜 무섭다며
마도사님 마력 넉넉하세요?
`,
  'react.hcls.celestial': `
천인이다 하늘 기운 느껴짐
천인님 회복도 되죠?
천인 옷태 진짜 곱다
`,
  'react.hcls.dokkaebi': `
도깨비다 방망이 ㄷㄷ
도깨비님 금 나와라 해 주세요 ㅋㅋ
도깨비 맷집 좋다던데
`,
  'react.hcls.reaper': `
차사다 저승 기운 ㄷㄷ
차사님은 왜 이렇게 무섭게 생겼어요
차사 처결 한 방이면 끝이던데
`,
};
