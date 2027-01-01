import type { ExamText } from "../kit.ts";
import type { Pair } from "./study.ts";

/**
 * 처음 보는 질문 — 준비한 스크립트에 없는 질문이 나왔을 때 답을 이어 가는 방법 열둘(순수 모듈).
 * 저마다: 어떤 때인지 · 어떻게 하는지 · 바꿔 끼워 쓰는 문장({가/나/다} 자리는 영어와 한국어가 짝) · 그 문장으로 시작한 답 한 편.
 * step이 있으면 스크립트 자료에서 하는 일이 같은 문장(study.json frames)도 아래에 붙는다.
 */
export type Rescue = { id: string; when: ExamText; how: ExamText; say: Pair; ask: string; answer: readonly Pair[]; step?: number };

export const RESCUES: readonly Rescue[] = [
  {
    id: "unheard",
    when: { ko: "질문을 못 알아들었을 때", en: "You didn't catch the question" },
    how: { ko: "질문을 한 번 더 듣고, 들린 낱말 하나를 잡아 답을 시작해요.", en: "Listen once more, then start from the one word you did catch." },
    say: { en: "I think you're asking about {recycling/my neighborhood/a trip I took}, so let me start there.", ko: "{재활용/우리 동네/다녀온 여행}에 대해 물으신 것 같으니 거기서부터 말할게요." },
    ask: "Recycling is done differently in every country. Tell me how the system works in yours and what people do with each kind of material.",
    answer: [
      { en: "I think you're asking about recycling, so let me start there.", ko: "재활용에 대해 물으신 것 같으니 거기서부터 말할게요." },
      { en: "In my building, we do it every Wednesday night.", ko: "우리 건물에서는 수요일 밤마다 해요." },
      { en: "Paper goes on the left, and plastic goes on the right.", ko: "종이는 왼쪽, 플라스틱은 오른쪽에 둬요." },
      { en: "I don't know how it works in other cities, but that's how we do it here.", ko: "다른 도시는 어떻게 하는지 모르지만, 여기서는 그렇게 해요." },
    ],
  },
  {
    id: "newtopic",
    when: { ko: "주제가 처음일 때", en: "The topic is new to you" },
    how: { ko: "모른다고 먼저 말하고, 가장 가까운 내 경험으로 옮겨요.", en: "Say so first, then move to the closest thing you have lived through." },
    say: { en: "I don't know much about {museums/camping/farming}, but something similar happened when {I visited an old palace/we slept at my uncle's farm/I grew tomatoes at home}.", ko: "{박물관/캠핑/농사}에 대해서는 잘 모르지만, {옛 궁궐에 갔을 때/삼촌네 농장에서 잤을 때/집에서 토마토를 키웠을 때} 비슷한 일이 있었어요." },
    ask: "Tell me about a memorable visit to a museum. What did you see, and why do you still remember it?",
    answer: [
      { en: "I don't know much about museums, but something similar happened when I visited an old palace.", ko: "박물관은 잘 모르지만, 옛 궁궐에 갔을 때 비슷한 일이 있었어요." },
      { en: "It was raining, so almost nobody was there.", ko: "비가 와서 사람이 거의 없었어요." },
      { en: "A guide saw me alone and showed me a small room with a painted ceiling.", ko: "안내하시는 분이 혼자 있는 저를 보고 천장에 그림이 그려진 작은 방을 보여 주셨어요." },
      { en: "I remember it because it felt like a secret.", ko: "비밀 같은 느낌이 들어서 아직도 기억나요." },
    ],
  },
  {
    id: "neverdone",
    when: { ko: "해 본 적이 없을 때", en: "You've never done it" },
    how: { ko: "가족이나 친구의 일로 바꿔서 말해요.", en: "Tell what happened to someone in your family or a friend." },
    say: { en: "I've never {done that/driven a car/had a pet} myself, but {my sister/my coworker/my best friend} has.", ko: "저는 {해 본/차를 몰아 본/반려동물을 키워 본} 적이 없지만 {언니는/동료는/제일 친한 친구는} 있어요." },
    ask: "Tell me about a problem you had while you were driving. What happened, and how did you deal with it?",
    answer: [
      { en: "I've never driven a car myself, but my sister has.", ko: "저는 차를 몰아 본 적이 없지만 언니는 있어요." },
      { en: "Last winter, her car stopped on a bridge, and I was sitting next to her.", ko: "작년 겨울에 언니 차가 다리 위에서 멈췄는데, 제가 옆에 타고 있었어요." },
      { en: "She turned on the lights, and I called for help.", ko: "언니는 비상등을 켜고 저는 도움을 청하는 전화를 했어요." },
      { en: "We waited for an hour and sang songs to stay warm.", ko: "한 시간을 기다리면서 춥지 않으려고 노래를 불렀어요." },
    ],
  },
  {
    id: "imagine",
    when: { ko: "주변에도 겪은 사람이 없을 때", en: "Nobody you know has either" },
    how: { ko: "그런 일이 생기면 어떻게 할지 가정해서 말해요.", en: "Say what you would do if it happened." },
    say: { en: "If I ever had to {do that/move abroad/speak to a big group}, I'd probably {ask a friend first/make a list/practice for a week}.", ko: "{그래야/외국으로 이사해야/많은 사람 앞에서 말해야} 한다면 아마 {친구에게 먼저 물어볼/목록을 만들/일주일 동안 연습할} 거예요." },
    ask: "Have you ever been stuck in an airport for a long time? Tell me what happened and how you spent the time.",
    answer: [
      { en: "That has never happened to me or to anyone I know.", ko: "저도 제 주변 사람도 그런 적은 없어요." },
      { en: "If I ever had to wait that long, I'd probably make friends with the person next to me.", ko: "그렇게 오래 기다려야 한다면 아마 옆 사람과 친해질 거예요." },
      { en: "I'd find a quiet corner, charge my phone, and look for something warm to eat.", ko: "조용한 구석을 찾아 휴대폰을 충전하고 따뜻한 걸 찾아 먹을 거예요." },
      { en: "And I'd call my mother, because she'd be more worried than me.", ko: "그리고 엄마에게 전화할 거예요. 저보다 더 걱정하실 테니까요." },
    ],
  },
  {
    id: "noopinion",
    when: { ko: "의견이 없을 때", en: "You have no opinion" },
    how: { ko: "두 쪽을 다 인정한 다음, 한쪽을 가볍게 골라요.", en: "Grant both sides, then lean lightly toward one." },
    say: { en: "I can see both sides, but if I had to choose, I'd say {the old way is better/it helps more than it hurts/it depends on the person}.", ko: "양쪽 다 이해되지만, 꼭 골라야 한다면 {옛날 방식이 낫다/해보다 득이 많다/사람에 따라 다르다}고 하겠어요." },
    ask: "Some people say social media has made us feel more alone. What do you think about this issue?",
    answer: [
      { en: "I can see both sides, but if I had to choose, I'd say it helps more than it hurts.", ko: "양쪽 다 이해되지만, 꼭 골라야 한다면 해보다 득이 많다고 하겠어요." },
      { en: "It's true that my friends and I call each other less than before.", ko: "친구들과 전화를 덜 하게 된 건 사실이에요." },
      { en: "But my grandmother sees pictures of my nephew every day, and she lives four hours away.", ko: "하지만 네 시간 거리에 사시는 할머니가 매일 조카 사진을 보세요." },
      { en: "For her, it's the opposite of being alone.", ko: "할머니께는 외로움의 정반대예요." },
    ],
  },
  {
    id: "toowide",
    when: { ko: "범위가 너무 넓을 때", en: "The question is too wide" },
    how: { ko: "하나만 골라서 좁히고, 그것만 자세히 말해요.", en: "Pick one piece and stay with it." },
    say: { en: "That's a big topic, so I'll just talk about {my own town/one person/last year}.", ko: "워낙 큰 주제라 {제가 사는 동네/한 사람/작년} 이야기만 할게요." },
    ask: "How have jobs and industries in your country changed over the years? Describe the changes and what caused them.",
    answer: [
      { en: "That's a big topic, so I'll just talk about my own town.", ko: "워낙 큰 주제라 제가 사는 동네 이야기만 할게요." },
      { en: "When I was a child, almost everyone worked at the shoe factory.", ko: "어렸을 때는 거의 모두 신발 공장에서 일했어요." },
      { en: "It closed about ten years ago, because the shoes were cheaper to make somewhere else.", ko: "다른 데서 만드는 게 더 싸서 10년쯤 전에 문을 닫았어요." },
      { en: "Now the same building is full of small software companies.", ko: "지금은 그 건물에 작은 소프트웨어 회사들이 가득해요." },
    ],
  },
  {
    id: "threeparts",
    when: { ko: "한꺼번에 여러 가지를 물을 때", en: "It asks several things at once" },
    how: { ko: "차례대로 답하겠다고 말하고, 하나에 두세 문장씩 답해요.", en: "Say you'll go in order, and give each part two or three sentences." },
    say: { en: "Let me take those one at a time. First, {the place/the person/the time}.", ko: "하나씩 차례로 말할게요. 먼저 {장소/사람/시간}부터요." },
    ask: "Describe a library near you. Where is it, what does it look like, and what do people do there?",
    answer: [
      { en: "Let me take those one at a time. First, the place.", ko: "하나씩 차례로 말할게요. 먼저 장소부터요." },
      { en: "It's behind the city hall, about ten minutes from my house on foot.", ko: "시청 뒤에 있고 집에서 걸어서 10분쯤 걸려요." },
      { en: "As for how it looks, it's an old brick building with very tall windows.", ko: "생김새는, 창문이 아주 높은 오래된 벽돌 건물이에요." },
      { en: "And the last part: most people study there, but I go for the comic books.", ko: "마지막으로, 대부분은 공부하러 가지만 저는 만화책을 보러 가요." },
    ],
  },
  {
    id: "noword",
    when: { ko: "낱말이 생각나지 않을 때", en: "You can't find the word" },
    how: { ko: "무엇에 쓰는지, 어떻게 생겼는지로 돌려 말해요.", en: "Say what it's for or what it looks like." },
    say: { en: "I can't think of the word, but it's {the thing you use to open bottles/a kind of small oven/the person who fixes pipes}.", ko: "낱말이 생각나지 않는데, {병을 딸 때 쓰는 것/작은 오븐 같은 것/배관을 고치는 사람}이에요." },
    ask: "Tell me about the things in your kitchen. What do you use most often, and what do you use it for?",
    answer: [
      { en: "The one I use most is, well, I can't think of the word, but it's a kind of small oven.", ko: "제일 많이 쓰는 건, 음, 낱말이 생각나지 않는데 작은 오븐 같은 거예요." },
      { en: "You put the food in a basket, and hot air goes around it.", ko: "바구니에 음식을 넣으면 뜨거운 바람이 돌아요." },
      { en: "I make potatoes in it almost every night.", ko: "거의 매일 밤 감자를 해 먹어요." },
      { en: "It's loud, but it's faster than a real oven.", ko: "시끄럽지만 진짜 오븐보다 빨라요." },
    ],
  },
  {
    id: "needtime",
    when: { ko: "생각할 시간이 필요할 때", en: "You need time to think" },
    how: { ko: "\"음\"을 길게 끄는 대신 짧은 문장으로 시간을 벌어요.", en: "Buy time with a short sentence instead of a long \"um.\"" },
    say: { en: "Give me a second. I want to pick {a good example/the right one/the funniest one}.", ko: "잠깐만요. {좋은 예/딱 맞는 것/제일 웃긴 것}을 고르고 싶어요." },
    step: 22,
    ask: "Tell me about the most memorable meal you have ever had. Who were you with, and what made it special?",
    answer: [
      { en: "Give me a second. I want to pick the right one.", ko: "잠깐만요. 딱 맞는 걸 고르고 싶어요." },
      { en: "Okay, it was my father's birthday, two years ago.", ko: "네, 2년 전 아버지 생신이었어요." },
      { en: "I burned the soup, so we ate cake for dinner.", ko: "제가 국을 태워서 저녁으로 케이크를 먹었어요." },
      { en: "He still says it was the best birthday he's had.", ko: "아버지는 아직도 최고의 생일이었다고 하세요." },
    ],
  },
  {
    id: "tangled",
    when: { ko: "말이 꼬였을 때", en: "Your sentence got tangled" },
    how: { ko: "멈추지 말고, 더 짧은 문장으로 다시 말해요.", en: "Don't stop. Say it again with a shorter sentence." },
    say: { en: "Sorry, let me put that another way. {I was late/It was broken/We didn't agree}.", ko: "죄송해요, 다르게 말해 볼게요. {제가 늦었어요/그게 고장 났어요/우리는 의견이 달랐어요}." },
    step: 23,
    ask: "Tell me about a time when plans with a friend went wrong. What happened, and what did you do?",
    answer: [
      { en: "My friend was waiting at the station that I, which I told him.", ko: "친구가 제가 말한, 그, 역에서 기다리고 있었는데." },
      { en: "Sorry, let me put that another way. I was at the wrong station.", ko: "죄송해요, 다르게 말해 볼게요. 제가 엉뚱한 역에 있었어요." },
      { en: "He waited for forty minutes, and it was very cold.", ko: "친구는 40분을 기다렸고 정말 추웠어요." },
      { en: "I said sorry many times, and I paid for dinner.", ko: "여러 번 사과하고 저녁을 샀어요." },
    ],
  },
  {
    id: "runout",
    when: { ko: "할 말이 떨어졌을 때", en: "You've run out of things to say" },
    how: { ko: "예전과 지금, 나와 다른 사람을 견주어 한 번 더 늘려요.", en: "Compare then with now, or yourself with someone else." },
    say: { en: "It wasn't always like that, though. Before, {I hated it/it was an empty lot/we did everything by hand}.", ko: "그런데 늘 그랬던 건 아니에요. 전에는 {정말 싫어했어요/빈터였어요/전부 손으로 했어요}." },
    ask: "Tell me about a park you often go to. What is it like, and what do you usually do there?",
    answer: [
      { en: "There's a small park behind my apartment, and I walk there after dinner.", ko: "아파트 뒤에 작은 공원이 있어서 저녁을 먹고 걸어요." },
      { en: "It has a pond and two benches.", ko: "연못 하나와 벤치 두 개가 있어요." },
      { en: "It wasn't always like that, though. Before, it was an empty lot.", ko: "그런데 늘 그랬던 건 아니에요. 전에는 빈터였어요." },
      { en: "People threw old chairs there, and at night I walked the long way home.", ko: "사람들이 헌 의자를 버렸고, 밤에는 먼 길로 돌아서 집에 갔어요." },
    ],
  },
  {
    id: "newscene",
    when: { ko: "역할극 상황이 낯설 때", en: "The role-play is unfamiliar" },
    how: { ko: "왜 연락했는지, 무엇이 문제인지, 무엇을 원하는지 차례로 말해요.", en: "Go in order: why you're calling, what's wrong, what you want." },
    say: { en: "I'm calling because {I ordered a desk/I have a booking for tonight/I left my bag there}. Here's the problem. {It came without legs/I can't come until ten/I need it by tomorrow}. What I'd like to do is {send it back/keep the room/pick it up after work}.", ko: "{책상을 주문했는데요/오늘 밤 예약이 있는데요/거기에 가방을 두고 왔는데요}. 문제는 이거예요. {다리 없이 왔어요/열 시까지 못 가요/내일까지 필요해요}. 제가 원하는 건 {반품하는/방을 그대로 두는/퇴근하고 찾으러 가는} 거예요." },
    ask: "I'm sorry, but there is a problem you need to deal with. The desk you ordered arrived this morning, but some parts are missing. Call the store, explain the situation, and suggest two or three ways to solve it.",
    answer: [
      { en: "Hello, I'm calling because I ordered a desk, and it arrived this morning.", ko: "안녕하세요, 책상을 주문했는데 오늘 아침에 왔어요." },
      { en: "Here's the problem. It came without legs.", ko: "문제는 이거예요. 다리 없이 왔어요." },
      { en: "What I'd like to do is pick up the legs today, if you have them in the store.", ko: "매장에 있으면 오늘 다리를 찾으러 가고 싶어요." },
      { en: "If you don't, please send a new desk and take this one back.", ko: "없으면 새 책상을 보내 주시고 이건 가져가 주세요." },
    ],
  },
];
