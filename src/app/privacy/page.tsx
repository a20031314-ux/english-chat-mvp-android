import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | 영어공부",
  description: "Privacy Policy for the 영어공부 language learning app.",
};

/**
 * The policy, in English and in Korean.
 *
 * Written against what the app actually does as of the date below, and worth
 * re-reading whenever that changes: the previous version described the realtime
 * call ("streamed… not recorded") for weeks after the call tab stopped being
 * one, and said nothing about the lines the character writes being kept. Each
 * claim here names a behaviour in the code — if the code moves, this moves.
 *
 * The section "Conversation Content We Keep" is what allows learner speech to
 * be kept. Two retentions, because they are two kinds of thing: the words
 * themselves for twelve months, and measurements about a turn that carry no
 * words (learnerMetrics.ts) for fourteen, so a month can be compared with the
 * same month a year before. The words are written only when
 * LEARNER_TEXT_STORE is on, and it is off.
 */

const LAST_UPDATED_EN = "January 1, 2027";
const LAST_UPDATED_KO = "2027년 1월 1일";

type Section = { title: string; body: string[] };

const en: Section[] = [
  {
    title: "Introduction",
    body: [
      "영어공부 (formerly languagebank; “we,” “us,” or “our”) helps people learn languages through chat practice with corrections, spoken practice calls with an AI character, and learning from videos.",
      "This Privacy Policy explains what information we process when you use 영어공부 on Google Play, the App Store or the web, why, how long we keep it, and the choices you have.",
      "영어공부 does not ask you to create an account, and does not ask for your name, email address or phone number to use its features.",
    ],
  },
  {
    title: "Information We Process",
    body: [
      "• Chat messages and photos you send in the chat tab, and sentences you write to have them fixed, so the app can reply, correct your sentences and explain them.",
      "• Practice calls. When you start a call and allow microphone access, the app records each of your turns as a short audio clip on your device and sends it to our server, which has it transcribed into text. The transcript, together with the recent conversation, is used to write the character's reply, which is then turned into speech. We do not store the audio clips: each one is discarded once it has been transcribed. The microphone is used only while a call is open.",
      "• Speaking test practice (OPIc). When you start a test and allow microphone access, the app records each answer on your device and sends it to our server, which has it transcribed into text by an AI provider. The text of your answers and the questions are then sent to an AI provider to estimate a level range and write corrections. We do not store the recordings on our servers; your most recent recordings are kept only on your device. The text of your answers and your results are kept on your device and, only if you sign in, also in your account (see “Test records and scripts”). You can delete each result.",
      "• Video learning. Links or video IDs you open, and the video's captions or audio, so the app can prepare subtitles, translations and explanations. Video audio may be transcribed on your device or by our AI provider.",
      "• Searches you make when looking for videos or channels, which are sent to search providers to return results.",
      "• Sentences or words you ask to have analysed, translated or looked up, and questions you type about them.",
      "• Your notebook: when the tutor corrects a line you wrote or said in chat, sentence fixing or a practice call, that line, the corrected version, a one-line explanation, where and when it happened, and which notebook section it fits are kept on our servers for Review in My (lines where only a typo was fixed are deleted after 7 days). Kept lines follow you to other devices, along with sections you add, names you change and notes you write. The line is sent to our AI provider once to choose the section. When a correction appears, the app takes a small picture of that chat or call screen and keeps it only on your device for 7 days; it is uploaded only if you choose \"With screen\" when adding that line, and is deleted with the line. When you tap \"Find in My\" on part of a sentence, that part, the sentence (not for messages, group chats or rooms, where only the part is kept), a one-line explanation and the section it fits are sent to our AI provider once; if you then choose \"Add this moment\", they are kept in your notebook in the same way, with a small picture of the AI chat, call or video screen if you keep \"With screen\" on (never for messages, group chats or rooms). Only these lines are kept, per learning language; you can delete any of them, and all of it is deleted with your account or app identifier. It is never shown to other members.",
      "• Quiz examples from conversations: your AI chat and practice-call history stays on your device, and quizzes in My may show a few of its lines again as questions (on your device only). Unless you turn it off, a few sentences a day written by the tutor (the AI) are sent to our servers: the app first checks that they use only common words, then our AI provider checks once more and drops anything that could identify a person, anything sensitive, and anything that only makes sense with the earlier conversation. Sentences that pass are kept as quiz examples for all learners. Sentences you wrote or said are never sent, and who a sentence came from is not kept. You can turn this off in the AI chat ⋮ menu or the tutor profile.",
      "• Study maps. The goal you write and the level you choose are sent to our AI provider to draw a study map; the map, the goal and which topics you mark as started or done are kept on our server, linked to the anonymous app identifier, so the map is there when you come back.",
      "• Reports you send about AI-generated content, including any note you add.",
      "• An anonymous app identifier, created by our billing provider for your installation, and usage counts tied to it — for example how many chat messages you sent today, how many points or call minutes you have used, and which app version you are on. These are used for free limits, points and premium access.",
      "• An account, only if you choose to sign in (signing in is optional). With a username and password, we keep the username and a one-way hash of the password, never the password itself. With Google sign-in we receive your Google account ID, email address and name from Google; with Kakao sign-in, your Kakao member number, nickname and, if you agree to share it, email address from Kakao; with Sign in with Apple, your Apple user ID, name and email address (or the private relay address you choose) from Apple, and a token we use only to disconnect Apple when you delete your account; with email sign-in, your email address, to which we send a one-time code. You may add a nickname, a profile photo and a short self-introduction. Once you sign in, the records above that were linked to this installation's anonymous app identifier are linked to your account instead, so they follow you to another device.",
      "• Test records and scripts, only if you sign in: the test questions you solved and whether you were right, how well you have learned each part and word of a target score, your speaking test results (the questions, the text of your answers, the level estimate and corrections, and the topics you chose), the scripts you write for speaking practice, the conversation videos you watched, the texts you read and where you stopped, the words you save (with the sentence of the text you were reading), your AI call records (the latest 20: the text of what was said and the tutor's corrections), the settings of the tutors you make (including what you write about them), and a list of what you have studied (questions, videos, texts, scripts, call situations, words, expressions and grammar) with the first and last date you studied each are kept on our servers with your account, so they follow you to another device. Records made on your device before you sign in are added to the account when you sign in. Recordings are not included. Deleting a result, script, saved word, call record or tutor in the app also deletes it from your account. The list of what you studied and its dates are kept until you delete your account.",
      "• Messages between members (test feature, signed-in users only): when you send a message to another member, its text, the time and who sent it are kept on our servers so the other person can read it, together with a short record of calls between you (the words each of you said, as captions). They are kept for 30 days after the last message in that conversation and then deleted. Deleting a conversation from your list hides it only for you (the other person keeps theirs); the server copy is deleted on the same schedule. Deleting a message you sent (including a photo or a call record) removes it for everyone and deletes it from the server at once. Group chats (up to 20 members who joined by invitation) work the same way: the members' messages, who is in the group and who was invited are kept for 30 days after the last message. If either of you blocks the other, no new messages can be sent and neither can invite the other to a group. A group can be made a team, and two members can become study mates (a team of two). For a team, its messages, members, the phrases members asked about in it, the captions of its calls and what members share in its workspace, together with the days the team was active, are kept while the team exists — up to one year after its last activity — instead of 30 days. When you leave a team, or are removed, what you added to its workspace (including your lines in its call records) is deleted. A signed-in member's nickname, photo, self-introduction, when they last used the app, and their app and learning languages are shown to other members in the “People” list (last 2 weeks) so they can find partners; you can hide yourself in the profile editor. The last-used time and languages are kept for 60 days. If you share an invite link, anyone who opens it sees your nickname, photo, self-introduction and languages; we keep your invite code and, when someone joins through it, a record that you invited them (until your account is deleted). When the app is installed from an invite link, it reads the invite code from Google Play’s install referrer once, on first launch. Invite rewards: if someone who joined through your link signs in within 48 hours of creating their account and uses the app on two different days within seven days, both of you receive points (and inviters can unlock time-limited plans at 3 and 10 friends). To decide this we keep, for each invited account, who invited it, when, and the days it used the app; we keep the number of friends and points each inviter received. These are deleted with the account. Reports you make about a member (the reason and up to five of their recent lines) are kept for 90 days for review. Profile details and contribution: you can add to your profile your nationality, native language, other languages you speak, interests, what you do and how you like to talk (chosen from fixed lists); these are shown to other members with your profile and are kept until you change them or delete your account. If you allow it, your interests and what you do are also given to the AI tutor as conversation topics (you can turn this off). When someone thanks you for answering their question (only the person who asked can), and when feedback you sent is adopted, we keep counts and the times of the last 30 days; we keep the days you chatted or called with the tutor (last 60 days); and, to stop repeat thanks, whom you thanked and when. Counts of thanks, adopted feedback and study days are shown on your profile unless you hide them, and recent contribution can move your profile and new board posts higher in lists. Your mistakes, weak points, levels and sentences are never shown to other members. These are deleted with the account.",
      "• Notices & reports board: a report you choose to post on the board (signed-in members only) is shown to everyone who opens the app, without your name or profile. Before it is posted, the text is checked automatically by OpenAI’s moderation model. It stays until you or the operator deletes it, or you delete your account. The picture attached to a report, and any report sent only to the team, is seen only by the operator and deleted after 90 days. If you report or block a post, we keep that so it stays hidden from you.",
      "• Board posts (signed-in members only): posts and comments you write on the board in the People tab, with the time and the language you were learning, are shown to other signed-in members and kept until you delete them. Only the writer can edit or delete a post or comment, and the writer of a post can also delete comments on it. When you delete your account, your posts and comments are deleted with it. Posts from members who blocked you, or whom you blocked, are not shown. Likes: when you like a post we keep that you liked it and the post's like count; other members see the count. Your recent posts are also shown on your profile, which you can turn off. When you delete your account, your likes are removed.",
      "• Icons and stickers made by members (signed-in members, 7 days after signing up): you can create icon packs and upload images (still or animated: PNG, JPEG, WebP or GIF). When you create a pack you choose a license — CC BY 4.0 (others may use and change it if they credit you) or CC0 (no conditions) — and agree that you made the images or have the right to share them. Icons are public as soon as they are uploaded: anyone can see and use them, with your nickname shown as the creator. Before storing, our server resizes each image and checks several frames with OpenAI’s moderation model; refused images are not kept. We keep the pack (name, license, icon sizes and an optional short phrase), how often it is used (counting each person once a day), who added it to their list and how many icons you uploaded today. Anyone can report a pack, including for copyright; reports go to our review inbox and we can take a pack down. Images are kept in our file storage (Vercel Blob) until you delete them or the pack; deleting your account deletes every pack you made. Copies already received by others under the license you chose cannot be withdrawn. You may instead put a pack up for sale for points (2 to 30 points, set by the creator; an “app-only” license, so only people who bought it in this app may use it); a pack for sale is listed only after our review. For packs for sale we keep the price, the review status, who bought it and how many points were paid and passed on (70% to the creator, as points — never cash); if a pack for sale is taken down or deleted, buyers get their points back and the creator’s share is taken back from what is left.",
      "• Photos in messages, group chats and board posts (signed-in members only): when you attach a photo, the app shrinks it on your device and sends it to our server. Before it is stored, it is checked automatically by OpenAI’s moderation model, and a photo that looks sexual, violent or hateful is refused and not kept. Stored photos are kept privately in our file storage (Vercel Blob) and are shown only through our server: photos in a 1:1 message or group chat only to the people in that conversation, board photos to other members. Photos in messages and group chats (including teams) are deleted 30 days after they were sent; a photo you picked but did not send is deleted after one day; board photos are deleted when you delete the post or comment. When you delete your account, every photo you uploaded is deleted. We count how many photos you upload each day (10 a day on the free plan, 50 on paid plans).",
      "• Purchase and subscription status, handled through Google Play Billing or Apple In-App Purchase, and RevenueCat. We never receive your full payment card details.",
      "• Basic technical information needed to run the service securely, such as IP address, device and platform type, and request times, recorded in server logs.",
    ],
  },
  {
    title: "Conversation Content We Keep",
    body: [
      "To improve the quality of corrections, conversations, translations and voice, we may keep text records of conversations:",
      "• What the AI character or assistant said.",
      "• What you said or typed — as text only. For calls this is the transcript of your speech, never the audio recording.",
      "• Information about the conversation that helps us understand it, without the words themselves: the language, which line you were answering, how long you took to answer, how long your sentence was, how confident speech recognition was, how many tries a step took, whether your sentence needed correcting, and when it happened.",
      "These records are linked only to the anonymous app identifier, not to your name or contact details. We use them to measure and improve how the app teaches — for example, to find corrections that were wrong, replies that did not fit what you said, or sentences worth adding to the app's prepared lines. They may be reviewed by us, and may be processed by our AI provider for this purpose.",
      "Please avoid sharing sensitive personal information (such as contact details, ID numbers, health or financial information) in chats and calls.",
      "We keep the text of what was said for up to 12 months. We keep the information about the conversation that does not contain your words for up to 14 months, so that the same season can be compared from one year to the next. After that, both are deleted. You can ask us to delete them or to stop keeping them at any time (see “Your Choices and Rights”).",
    ],
  },
  {
    title: "Information Stored on Your Device",
    body: [
      "Some information is kept only on your device and is not sent to us for storage: your chat history, recordings of your speaking test answers (the most recent ones), saved videos and study sessions, your vocabulary, and your language and app settings. If you are not signed in, your test records, speaking test results, scripts and call records (up to 20) are also kept only on your device.",
      "You can remove it by deleting conversations in the app, clearing the app's data, or uninstalling the app. When you sign out, your test records, speaking test results, recordings, scripts and call records are removed from the device; the copy in your account stays.",
    ],
  },
  {
    title: "How We Use Information",
    body: [
      "• To provide chat, corrections, practice calls, translations, video learning and other features.",
      "• To apply free limits, count points and call time, and unlock premium features.",
      "• To keep the service secure, prevent abuse and fix problems.",
      "• To measure and improve the quality of the app, as described in “Conversation Content We Keep”.",
      "• To respond to your requests.",
      "We do not sell personal information. If you use the app without a subscription, it shows ads through Google AdMob (see “Advertising” below). On the website, people without a subscription may see ads between list items through Google AdSense. Subscribers see no ads. We do not use your conversations, your learning records or your account details for advertising.",
    ],
  },
  {
    title: "AI and Other Service Providers",
    body: [
      "We use the following providers to run 영어공부. They process information only to provide their service to us:",
      "• OpenAI (United States) — generating replies, corrections and explanations; transcribing speech; generating speech; translation.",
      "• Anthropic (United States) — generating replies, corrections, explanations, translations and learning materials from the text you send.",
      "• ElevenLabs (United States) — transcribing speech: your recorded turns in calls, your recorded test answers, voice-room captions, and the audio of videos without captions.",
      "• Cloudflare (United States) — relaying voice and video calls between members when a direct connection is not possible. The call passes through encrypted and is not stored.",
      "• Mistral AI (France) — generating speech: the text to be read aloud (the tutor's lines and any sentence you tap to hear).",
      "• Vercel (United States) — hosting the app's web pages and server, including server logs.",
      "• Upstash (via Vercel) — storing usage counts, points and the conversation records described above.",
      "• RevenueCat (United States) — subscription and purchase status (and your account ID, if you sign in, so a subscription follows your account).",
      "• Resend (United States) — sending the one-time sign-in code to your email address.",
      "• Apple (United States) — In-App Purchase for purchases in the iOS app; Sign in with Apple, if you choose it.",
      "• Kakao (Republic of Korea) — Kakao sign-in, if you choose it.",
      "• Google — Google Play Billing for purchases; YouTube and Google APIs for playing videos, reading captions and searching videos and channels.",
      "• Brave Search — web search when finding learning content.",
      "• Google AdMob (United States) — showing ads in the app to people without a subscription (see “Advertising”).",
      "• Google AdSense (United States) — showing ads on the website to people without a subscription (see “Advertising”).",
      "Under their API terms, OpenAI and Anthropic do not use data sent through their APIs to train their models by default, and may keep it for a limited period to monitor for abuse.",
    ],
  },
  {
    title: "Advertising",
    body: [
      "The Android app, and iOS versions that include ads, show ads to people without a subscription: a full-screen ad at the natural end of an activity (for example when a call or a mission ends) or when you open the app, a banner at the bottom of some screens, an ad shaped like a card in some lists and at the end of some screens, and an optional ad you can choose to watch for more chats. Subscribers see no ads, and on iOS we ask only for non-personalized ads.",
      "Ads are provided by Google AdMob. To show and measure ads, the Google Mobile Ads SDK on your device may collect your device's advertising ID, IP address, device and app information, and how you interact with ads, under Google's policies (https://policies.google.com/technologies/ads). We do not send AdMob your conversations, learning records, email or account details.",
      "When you watch an ad for more chats, AdMob tells our server that the ad was completed, together with a code our server issued for your app so the chats go to the right person. We keep only a count of those rewards per day.",
      "On the website, ads between list items are provided by Google AdSense. Google may use cookies and similar technologies, your IP address and browser information to show and measure ads, under Google's policies (https://policies.google.com/technologies/partner-sites). The website has no full-screen ads and no ads for more chats. We do not send AdSense your conversations, learning records, email or account details.",
      "Where the law requires consent (for example in the European Economic Area and the United Kingdom), the app asks before personalised ads are shown. You can reset or turn off your advertising ID in your device settings (Settings → Google → Ads, or Settings → Privacy → Ads).",
    ],
  },
  {
    title: "How Long We Keep Information",
    body: [
      "• Audio from practice calls and speaking test answers: not stored on our servers; discarded after transcription.",
      "• Chat messages, photos and other content sent for processing: not stored after the reply is produced, except as described in “Conversation Content We Keep”.",
      "• Text of conversations described in “Conversation Content We Keep”: up to 12 months.",
      "• Study maps (goal, map and progress): while you use them, and deleted about 13 months after the map was last opened or changed. A new goal replaces the map; the one it replaced is kept once so it can be restored.",
      "• Information about conversations that does not contain your words (such as response time, length and recognition confidence): up to 14 months.",
      "• Daily and monthly usage counts: up to about 70 days. Free trial usage and purchased points: for as long as they are needed to provide what you were given or bought.",
      "• Server logs: for a limited period set by our hosting provider.",
      "• Account (username and password hash, email address, Google, Kakao or Apple user ID, nickname, photo and self-introduction): until you delete the account. When you delete it in the app (Profile → Edit → Delete account), the account and profile are deleted at once, the connection with Kakao or Apple is ended, and the learning records linked to it within 30 days.",
      "• Test records, speaking test results, scripts, AI call records, video conversation records and words saved to your account: until you delete them in the app or delete your account, when they are deleted at once. For speaking tests, the latest 20 mock tests and 50 practice results are kept; for call records, the latest 20.",
      "• Information on your device: until you delete it.",
    ],
  },
  {
    title: "Your Choices and Rights",
    body: [
      "You can ask us to access, correct or delete information about you, or to stop keeping conversation records, by emailing us. If you have not signed in, we may ask for details that help us find your records, such as a purchase receipt or when you used the app. If you have signed in, you can also delete your account and its records yourself in the app.",
      "You can stop using the microphone at any time by ending the call or turning off microphone permission in your device settings.",
      "Depending on where you live, you may have further rights under local law, including the right to object to processing and to complain to a data protection authority.",
    ],
  },
  {
    title: "Data Security",
    body: [
      "Data between the app and our servers is sent over HTTPS. We limit access to stored information and keep it only as long as described above.",
      "No method of transmission or storage is completely secure, but we work to protect your information against unauthorized access.",
    ],
  },
  {
    title: "Children",
    body: [
      "영어공부 is not directed to children under 14. We do not knowingly collect personal information from children under 14. If you believe a child has used the app, contact us and we will delete their information.",
    ],
  },
  {
    title: "Changes to this Policy",
    body: [
      "We may update this policy when the app changes. We will update the date at the top of this page, and tell you in the app when a change is significant.",
    ],
  },
  {
    title: "Example Sentences and Word Lists From Others",
    body: [
      "The videos in Scenes are public videos from VOA Learning English (Voice of America) and are played directly from VOA's server, which receives your IP address as with any web video.",
      "The texts in Reading are excerpts of books whose copyright has ended and of books and papers published under the Creative Commons Attribution license (CC BY). Each text shows its author, title, license and a link to the original. The Korean translations and notes are ours.",
      "Some example sentences in the word dictionary and quizzes come from Tatoeba (tatoeba.org) and are used under the Creative Commons Attribution 2.0 France license (CC BY 2.0 FR). Each sentence keeps its Tatoeba number and author; the full list is at https://www.languagebank.net/credits/example-sentences.txt. The Korean translations of those sentences are ours.",
      "Some Korean example sentences come from the Basic Korean Dictionary (krdict.korean.go.kr) by the National Institute of Korean Language, used under the Creative Commons Attribution-ShareAlike 2.0 Korea license (CC BY-SA 2.0 KR), and some sentences in other languages come from Wiktionary (wiktionary.org) under CC BY-SA 4.0. Their English translations are ours, and those sentences together with our translations are shared under the same licenses; they are marked in the list above.",
      "The word lists of the dictionary and quizzes are based on FrequencyWords by Hermit Dave (made from OpenSubtitles) and, for Hindi and Japanese, on wordfreq by Robyn Speer, both used under CC BY-SA 4.0. We grouped word forms, removed names and noise, and added parts of speech and topics; the changed lists are shared under the same license. Details are at https://www.languagebank.net/credits/word-lists.txt.",
    ],
  },
  {
    title: "Contact",
    body: ["For privacy questions or requests: a20031314@gmail.com"],
  },
];

const ko: Section[] = [
  {
    title: "개요",
    body: [
      "영어공부(이전 이름 languagebank, 이하 “서비스”)는 교정이 포함된 채팅 연습, AI 캐릭터와의 말하기 통화 연습, 영상 학습을 통해 언어 학습을 돕는 앱입니다.",
      "이 개인정보처리방침은 Google Play, App Store 및 웹에서 서비스를 이용할 때 어떤 정보를 왜 처리하고, 얼마나 보관하며, 이용자가 어떤 선택을 할 수 있는지 설명합니다.",
      "서비스는 회원가입을 요구하지 않으며, 기능 이용을 위해 이름·이메일·전화번호를 받지 않습니다.",
    ],
  },
  {
    title: "처리하는 정보",
    body: [
      "• 채팅 탭에서 보내는 메시지와 사진, 문장 고치기에 쓴 문장: 답변, 문장 교정, 설명을 제공하기 위해 처리합니다.",
      "• 말하기 통화: 통화를 시작하고 마이크 권한을 허용하면, 앱이 이용자의 발화를 턴마다 짧은 음성으로 기기에서 녹음해 서버로 보내고, 서버가 이를 글자로 변환합니다. 변환된 글자와 최근 대화는 캐릭터의 답변을 만드는 데 쓰이고, 답변은 음성으로 합성됩니다. 녹음된 음성은 저장하지 않으며 글자 변환 후 즉시 폐기합니다. 마이크는 통화가 열려 있는 동안에만 사용됩니다.",
      "• 말하기 시험 연습(OPIc): 시험을 시작하고 마이크 권한을 허용하면, 앱이 문항마다 답변을 기기에서 녹음해 서버로 보내고, 서버가 AI 제공자를 통해 글자로 변환합니다. 변환된 답변 글과 질문은 예상 등급 범위와 교정을 만들기 위해 AI 제공자에게 전송합니다. 녹음은 서버에 저장하지 않으며 최근 녹음은 이용자의 기기에만 저장됩니다. 답변 글과 결과는 이용자의 기기에 저장되고, 로그인한 경우에만 계정에도 저장됩니다(“시험 기록과 스크립트” 참고). 결과마다 지울 수 있습니다.",
      "• 영상 학습: 이용자가 연 영상 링크나 영상 ID, 영상의 자막 또는 음성. 자막·번역·설명을 만들기 위해 처리하며, 영상 음성은 기기에서 또는 AI 제공자를 통해 글자로 변환될 수 있습니다.",
      "• 영상이나 채널을 찾을 때 입력한 검색어: 결과를 받기 위해 검색 제공자에게 전송됩니다.",
      "• 분석·번역·뜻 찾기를 요청한 문장이나 단어, 그리고 그에 대해 입력한 질문.",
      "• 복습(노트): 채팅·문장 고치기·말하기 통화에서 튜터가 내가 쓰거나 말한 줄을 고치면, 그 줄과 고친 문장, 한 줄 설명, 어디서·언제였는지, 어느 칸에 맞는지를 My의 복습에 쓰도록 서버에 보관합니다(오타만 고친 줄은 7일 뒤 삭제). 보관한 줄은 다른 기기에서도 볼 수 있도록 내가 만든 칸, 바꾼 칸 이름, 쓴 메모와 함께 보관합니다. 칸을 고르기 위해 그 줄을 AI 제공자에게 한 번 전송합니다. 교정이 붙을 때 앱은 그 채팅·통화 화면을 작게 찍어 이 기기에만 7일 보관하고, 그 줄을 넣으면서 \"화면 함께\"를 고른 경우에만 서버에 올리며, 줄을 지우면 함께 삭제합니다. 문장의 일부를 고르고 \"My에서 찾기\"를 누르면 그 부분과 문장(메시지·단체방·Room에서는 고른 부분만), 맞는 칸과 한 줄 설명을 위해 AI 제공자에게 한 번 전송하고, \"이 장면 넣기\"를 고르면 같은 방식으로 노트에 보관합니다. \"화면 함께\"를 켜 두면 AI 채팅·통화·영상 화면을 작게 찍은 그림도 함께 올립니다(메시지·단체방·Room 화면은 찍지 않습니다). 이 줄들만, 학습 언어별로 보관하며, 하나씩 지울 수 있고, 계정이나 앱 식별자를 지우면 모두 삭제합니다. 다른 회원에게는 보이지 않습니다.",
      "• 퀴즈 예문(대화에서 온 문장): AI 채팅·말하기 통화의 기록은 이 기기에 있고, My의 퀴즈가 그 대화의 몇 줄을 문제로 다시 보여 줍니다(이 기기 안에서만). 설정을 끄지 않았다면 그중 튜터(AI)가 쓴 문장 일부를 하루 몇 개까지 서버로 보내, 흔한 단어만으로 된 문장인지 앱이 먼저 확인하고 AI 제공자가 한 번 더 판정해 특정인을 알아볼 수 있는 정보·민감한 내용·앞 대화가 있어야 뜻이 통하는 문장을 버린 뒤, 통과한 문장만 모든 학습자의 퀴즈 예문으로 보관합니다. 내가 쓰거나 말한 문장은 보내지 않고, 누가 보낸 문장인지는 남기지 않습니다. AI 대화 ⋮이나 튜터 프로필에서 끌 수 있습니다.",
      "• 학습 지도: 이용자가 적은 학습 목표와 고른 수준은 학습 지도를 만들기 위해 AI 제공자에게 전송됩니다. 만들어진 지도, 목표, 시작하거나 완료로 표시한 주제는 다시 열었을 때 이어서 볼 수 있도록 익명 앱 식별자에 연결해 서버에 보관합니다.",
      "• AI 생성 내용에 대한 신고와, 신고 시 함께 적은 메모.",
      "• 익명 앱 식별자(결제 제공자가 설치마다 만드는 식별값)와 이에 연결된 이용 횟수: 예를 들어 오늘 보낸 채팅 수, 사용한 포인트와 통화 시간, 앱 버전. 무료 이용 한도, 포인트, 프리미엄 이용에 사용합니다.",
      "• 계정(로그인을 선택한 경우에만, 로그인은 선택 사항): 아이디·비밀번호 로그인은 아이디와 비밀번호를 되돌릴 수 없게 변환한 값(해시)만 보관하며 비밀번호 원문은 보관하지 않습니다. Google 로그인은 Google로부터 Google 계정 ID, 이메일 주소, 이름을 받습니다. 카카오 로그인은 카카오로부터 회원번호, 닉네임, 이용자가 동의한 경우 이메일 주소를 받습니다. Apple 로그인은 Apple로부터 Apple 사용자 ID, 이름, 이메일 주소(이용자가 고른 경우 가림 주소)와 계정을 삭제할 때 Apple 연결을 끊는 데에만 쓰는 토큰을 받습니다. 이메일 로그인은 일회용 코드를 보낼 이메일 주소를 받습니다. 이용자가 닉네임, 프로필 사진, 자기소개를 추가할 수 있습니다. 로그인하면 이 설치의 익명 앱 식별자에 연결돼 있던 위 기록이 계정에 연결되어 다른 기기에서도 이어집니다.",
      "• 시험 기록과 스크립트(로그인한 경우에만): 푼 시험 문제와 맞고 틀림, 목표 범위에서 익힌 정도와 단어, 말하기 시험 결과(질문, 답변 글, 예상 등급과 교정, 고른 주제), 말하기 연습을 위해 직접 쓴 스크립트, 영상 학습에서 본 영상, 읽기에서 읽은 글과 읽던 자리, 저장한 단어(저장할 때 읽던 글의 문장 포함), AI 통화 기록(최근 20통, 주고받은 말의 글자와 튜터가 고쳐 준 말), 직접 만든 튜터의 설정(튜터에 대해 적은 글 포함), 한 번 학습한 것의 목록(문제·영상·글·스크립트·통화 상황·단어·표현·문법)과 처음·마지막으로 학습한 날짜를 다른 기기에서도 이어 쓸 수 있도록 계정과 함께 서버에 보관합니다. 로그인하기 전에 기기에 남긴 기록은 로그인할 때 계정에 더해집니다. 녹음은 포함하지 않습니다. 앱에서 결과, 스크립트, 저장한 단어, 통화 기록, 튜터를 지우면 계정에서도 지워집니다. 학습한 것의 목록과 날짜는 계정을 삭제할 때까지 보관합니다.",
      "• 회원 사이의 메시지(시험 기능, 로그인한 경우에만): 다른 회원에게 메시지를 보내면 상대가 읽을 수 있도록 메시지 글자·보낸 시각·보낸 사람을 서버에 보관하고, 두 사람 사이 통화의 짧은 기록(각자 말한 내용의 자막)도 함께 보관합니다. 그 대화의 마지막 메시지로부터 30일 동안 보관한 뒤 삭제합니다. 대화를 내 목록에서 지우면 나에게만 안 보이고(상대의 대화는 그대로), 서버의 기록은 위 기간에 따라 삭제됩니다. 보낸 메시지(사진·통화 기록 포함)를 지우면 그 줄은 모두에게서 사라지고 서버에서도 바로 삭제됩니다. 단체방(초대로 들어온 최대 20명)도 같아서, 참여한 사람들의 메시지·참여자·초대받은 사람을 마지막 메시지로부터 30일 보관합니다. 한쪽이 차단하면 새 메시지를 보낼 수 없고 서로 단체방에 초대할 수도 없습니다. 단체방은 팀으로 만들 수 있고, 두 회원은 러닝메이트(둘만의 팀)가 될 수 있습니다. 팀의 메시지·참여자, 팀에서 물어본 표현, 팀 통화의 자막, 워크스페이스에 공유한 것과 함께 활동한 날짜는 30일이 아니라 팀이 있는 동안(마지막 활동 뒤 최대 1년) 보관합니다. 팀에서 나가거나 내보내지면 내가 워크스페이스에 남긴 것(통화 기록 속 내 말 포함)은 삭제합니다. 로그인한 회원의 닉네임·사진·자기소개, 마지막으로 앱을 쓴 시각, 앱 언어와 학습 언어는 다른 회원이 친구를 찾을 수 있도록 “사람” 목록에 보이며(최근 2주), 프로필 편집에서 숨길 수 있습니다. 마지막 사용 시각과 언어는 60일 보관합니다. 초대 링크를 보내면 링크를 연 사람은 내 닉네임·사진·자기소개·언어를 볼 수 있고, 내 초대 코드와 그 링크로 들어온 사람을 내가 초대했다는 기록을 보관합니다(내 계정을 지울 때까지). 초대 링크로 앱을 설치하면 첫 실행 때 한 번 Google Play의 설치 경로에서 초대 코드를 읽습니다. 초대 보상: 내 링크로 들어온 사람이 가입 후 48시간 안에 로그인하고 7일 안에 서로 다른 이틀 앱을 쓰면 두 사람 모두 포인트를 받습니다(초대한 사람은 3명·10명에서 기간제 요금이 열림). 이를 위해 초대받은 계정마다 누가 언제 초대했는지와 앱을 쓴 날짜를, 초대한 사람마다 데려온 친구 수와 받은 포인트를 보관하며, 계정을 지우면 함께 삭제합니다. 회원을 신고하면 신고 이유와 그 회원의 최근 줄(최대 5개)을 검토를 위해 90일 보관합니다. 프로필 사실과 기여: 프로필에 국적, 모국어, 할 수 있는 언어, 관심사, 하는 일, 대화 방식(정해진 목록에서 고름)을 더할 수 있고, 이는 프로필과 함께 다른 회원에게 보이며 바꾸거나 계정을 지울 때까지 보관합니다. 허용하면 관심사와 하는 일을 AI 튜터에게 대화 소재로도 전달합니다(끌 수 있음). 내 답에 질문한 사람이 \"도움됐어요\"를 누르거나(질문한 사람만 누를 수 있음) 내가 보낸 의견이 반영되면 그 수와 최근 30일의 시각을, 튜터와 채팅·통화한 날짜(최근 60일)를, 같은 사람에게 거듭 누르지 못하게 누구에게 언제 눌렀는지를 보관합니다. 도움됐어요·반영된 의견·공부한 날 수는 숨기지 않으면 프로필에 보이고, 최근 기여는 목록에서 내 프로필과 새 게시글을 위쪽에 보이게 할 수 있습니다. 실수·약점·수준·문장은 다른 회원에게 보이지 않습니다. 계정을 지우면 함께 삭제합니다.",
      "• 공지·제보 게시판: 로그인한 회원이 게시판에 올리기로 고른 제보 글은 이름과 프로필 없이 앱을 여는 모든 사람에게 보입니다. 올리기 전에 OpenAI의 검사 모델로 글을 자동 검사합니다. 글은 직접 지우거나 운영자가 지우거나 계정을 삭제할 때까지 보관합니다. 제보에 붙인 사진과 운영자에게만 보낸 제보는 운영자만 보고 90일 뒤 삭제합니다. 글을 신고하거나 차단하면 나에게 계속 보이지 않도록 그 사실을 보관합니다.",
      "• 게시판 글(로그인한 회원만): “사람” 탭 게시판에 쓴 글과 댓글은 쓴 시각·그때의 학습 언어와 함께 로그인한 다른 회원에게 보이며, 직접 지울 때까지 보관합니다. 글과 댓글은 쓴 사람만 고치거나 지울 수 있고, 글쓴이는 자기 글의 댓글도 지울 수 있습니다. 계정을 삭제하면 그 사람의 글과 댓글도 함께 삭제합니다. 나를 차단했거나 내가 차단한 회원의 글은 보이지 않습니다. 좋아요: 글에 좋아요를 누르면 누른 사실과 그 글의 좋아요 수를 보관하고, 다른 회원에게는 수가 보입니다. 내가 올린 최근 글은 내 프로필에도 보이며 끌 수 있습니다. 계정을 지우면 내가 누른 좋아요는 취소됩니다.",
      "• 회원이 만든 아이콘·짤(로그인한 회원, 가입 7일 뒤부터): 아이콘 묶음을 만들고 그림(정지·움직이는 그림: PNG·JPEG·WebP·GIF)을 올릴 수 있습니다. 묶음을 만들 때 라이선스 — CC BY 4.0(출처를 밝히면 누구나 쓰고 고칠 수 있음) 또는 CC0(조건 없음) — 를 고르고, 직접 만들었거나 공유할 권리가 있는 그림이라는 데 동의합니다. 아이콘은 올리자마자 공개되어 누구나 보고 쓸 수 있고, 만든 사람으로 내 닉네임이 보입니다. 저장하기 전에 서버가 그림을 줄이고 여러 프레임을 OpenAI의 검사 모델로 확인하며, 거절된 그림은 보관하지 않습니다. 묶음(이름·라이선스·아이콘 크기·붙인 짧은 한 마디), 쓰인 수(한 사람은 하루 한 번만 셈), 내 목록에 받아 둔 사람, 오늘 올린 아이콘 수를 보관합니다. 누구나 묶음을 신고할 수 있고(저작권 포함) 신고는 검토함으로 가며 묶음을 내릴 수 있습니다. 그림은 지우거나 묶음을 지울 때까지 파일 저장소(Vercel Blob)에 두고, 계정을 지우면 만든 묶음을 모두 삭제합니다. 고른 라이선스로 이미 다른 사람이 받아 간 사본은 되돌릴 수 없습니다. 묶음을 포인트로 팔 수도 있습니다(만든 사람이 정하는 2~30포인트, ‘이 앱에서 산 사람만 사용’ 라이선스). 판매 묶음은 검토한 뒤에 목록에 오르며, 가격·검토 상태·산 사람·낸 포인트와 만든 사람에게 간 몫(70%, 포인트로만 — 현금 아님)을 보관합니다. 판매 묶음이 내려지거나 지워지면 산 사람에게 포인트를 돌려주고, 만든 사람 몫은 남은 포인트에서 거둡니다.",
      "• 메시지·단체방·게시판의 사진(로그인한 회원만): 사진을 붙이면 앱이 기기에서 줄여 서버로 보냅니다. 저장하기 전에 OpenAI의 검사 모델로 자동 검사하고, 성적·폭력적·혐오 사진으로 보이면 거절하고 보관하지 않습니다. 저장한 사진은 비공개 파일 저장소(Vercel Blob)에 두고 우리 서버를 거쳐서만 보여 줍니다: 1:1 메시지·단체방 사진은 그 대화의 사람에게만, 게시판 사진은 다른 회원에게. 메시지·단체방(팀 포함)의 사진은 보낸 지 30일 뒤, 골랐지만 보내지 않은 사진은 하루 뒤, 게시판 사진은 그 글·댓글을 지울 때 삭제합니다. 계정을 삭제하면 올린 사진 전부를 삭제합니다. 하루에 올린 사진 수를 셉니다(무료 하루 10장, 유료 50장).",
      "• 구독·구매 상태: Google Play 또는 Apple 앱 내 결제와 RevenueCat을 통해 처리되며, 카드 번호 등 결제 정보 전체는 받지 않습니다.",
      "• 서비스를 안전하게 운영하는 데 필요한 기본 기술 정보: IP 주소, 기기·플랫폼 종류, 요청 시각 등이 서버 로그에 기록됩니다.",
    ],
  },
  {
    title: "보관하는 대화 내용",
    body: [
      "교정·대화·번역·음성의 품질을 개선하기 위해 대화를 글자 형태로 보관할 수 있습니다.",
      "• AI 캐릭터 또는 도우미가 한 말",
      "• 이용자가 말하거나 입력한 내용(글자만 보관합니다. 통화의 경우 음성을 변환한 글자이며, 녹음 음성은 보관하지 않습니다)",
      "• 대화를 이해하는 데 필요한 정보(발화 내용 자체는 포함하지 않음): 언어, 이용자가 답한 대사, 답하기까지 걸린 시간, 발화의 길이, 음성 인식의 신뢰도, 한 단계에서 시도한 횟수, 교정이 필요했는지 여부, 일시 등",
      "이 기록은 익명 앱 식별자에만 연결되며 이름이나 연락처와 연결되지 않습니다. 잘못된 교정, 이용자의 말과 맞지 않는 답변을 찾거나, 앱에 미리 준비해 둘 문장을 고르는 등 서비스가 가르치는 방식을 측정하고 개선하는 데 사용합니다. 이 목적을 위해 운영자가 열람하거나 AI 제공자가 처리할 수 있습니다.",
      "채팅과 통화에서 연락처, 주민등록번호 등 식별번호, 건강·금융 정보 같은 민감한 개인정보는 말하지 않도록 주의해 주세요.",
      "발화 내용(글자)은 최대 12개월, 발화 내용이 포함되지 않은 대화 정보는 전년 같은 시기와 비교할 수 있도록 최대 14개월 보관한 뒤 삭제합니다. 언제든지 삭제나 보관 중단을 요청할 수 있습니다(“이용자의 선택과 권리” 참고).",
    ],
  },
  {
    title: "기기에만 저장되는 정보",
    body: [
      "채팅 기록, 말하기 시험의 최근 녹음, 저장한 영상과 학습 기록, 언어·앱 설정은 이용자의 기기에만 저장되며 서버에 보관하지 않습니다. 로그인하지 않은 경우 시험 기록, 말하기 시험 결과, 스크립트, 영상 학습에서 본 영상, 저장한 단어, 통화 기록(최대 20개), 만든 튜터, 학습한 것의 목록과 날짜도 기기에만 저장됩니다.",
      "앱에서 대화를 삭제하거나, 앱 데이터를 지우거나, 앱을 삭제하면 지워집니다. 로그아웃하면 시험 기록, 말하기 시험 결과와 녹음, 스크립트, 영상 학습 기록, 저장한 단어, 통화 기록, 만든 튜터, 학습한 것의 목록과 날짜가 기기에서 지워지고 계정에 저장된 것은 남습니다.",
    ],
  },
  {
    title: "이용 목적",
    body: [
      "• 채팅, 교정, 말하기 통화, 번역, 영상 학습 등 기능 제공",
      "• 무료 이용 한도 적용, 포인트와 통화 시간 계산, 프리미엄 기능 제공",
      "• 서비스 보안 유지, 부정 이용 방지, 오류 수정",
      "• “보관하는 대화 내용”에 적은 서비스 품질 측정과 개선",
      "• 이용자 문의 대응",
      "개인정보를 판매하지 않습니다. 구독하지 않고 앱을 쓰면 Google AdMob을 통해 광고가 표시됩니다(아래 “광고” 참고). 웹 사이트에서는 구독하지 않은 이용자에게 Google AdSense를 통해 목록 사이에 광고가 표시될 수 있습니다. 구독자에게는 광고가 표시되지 않습니다. 대화 내용, 학습 기록, 계정 정보는 광고에 사용하지 않습니다.",
    ],
  },
  {
    title: "처리 위탁 및 국외 이전",
    body: [
      "서비스 운영을 위해 아래 업체에 정보 처리를 맡기며, 이 과정에서 정보가 국외로 이전됩니다. 이전은 이용자가 해당 기능을 사용할 때 네트워크를 통해 이루어집니다.",
      "• OpenAI (미국): 채팅·통화·영상 내용, 통화 음성(글자 변환용), 분석 요청 문장 / 답변·교정·설명 생성, 음성 인식, 음성 합성, 번역 / 처리 후 OpenAI 정책에 따라 남용 감시를 위해 제한된 기간 보관",
      "• Anthropic (미국): 채팅·통화·영상 내용, 분석 요청 문장 / 답변·교정·설명·번역·학습 자료 생성 / Anthropic 정책에 따라 남용 감시를 위해 제한된 기간 보관",
      "• ElevenLabs (미국): 통화의 녹음된 발화, 말하기 시험의 녹음된 답변, 말하는 방 음성, 자막 없는 영상의 소리 / 음성 인식(글자 변환) / 각 서비스 정책에 따름",
      "• Cloudflare (미국): 회원 사이 음성·영상 통화 / 직접 연결이 안 될 때 통화 중계(암호화된 채 지나가며 보관하지 않음) / 보관하지 않음",
      "• Mistral AI (프랑스): 소리로 읽을 글(튜터의 말, 듣기를 누른 문장) / 음성 합성 / 각 서비스 정책에 따름",
      "• Vercel (미국): 요청 내용과 서버 로그 / 앱 웹페이지와 서버 호스팅 / 호스팅 제공자가 정한 기간",
      "• Upstash (Vercel을 통해 이용): 익명 앱 식별자, 이용 횟수, 포인트, “보관하는 대화 내용”의 기록과 대화 정보 / 데이터 저장 / 이 방침의 보관 기간",
      "• RevenueCat (미국): 익명 앱 식별자(로그인한 경우 계정 ID), 구독·구매 상태 / 결제 상태 확인, 구독을 계정에 연결 / 구독 관리에 필요한 기간",
      "• Resend (미국): 이메일 주소 / 로그인 일회용 코드 메일 발송 / 발송에 필요한 기간",
      "• Apple (미국): 구매 정보, Apple 로그인을 고른 경우 로그인 요청 / iOS 앱의 앱 내 결제, 로그인 / Apple 정책에 따름",
      "• Google (미국): 구매 정보, 영상 ID, 검색어 / Google Play 결제, YouTube 영상 재생·자막·검색 / 각 서비스 정책에 따름",
      "• Brave Search (미국): 검색어 / 학습 콘텐츠 검색 / 각 서비스 정책에 따름",
      "• Google AdMob (미국): 광고 ID, IP 주소, 기기·앱 정보, 광고 반응 / 구독하지 않은 이용자에게 앱 광고 표시·측정 / Google 정책에 따름",
      "• Google AdSense (미국): 쿠키 등 브라우저 식별 정보, IP 주소, 브라우저 정보, 광고 반응 / 구독하지 않은 이용자에게 웹 광고 표시·측정 / Google 정책에 따름",
      "OpenAI와 Anthropic은 API 약관에 따라 API로 전송된 데이터를 기본적으로 모델 학습에 사용하지 않습니다.",
      "국외 이전을 원하지 않으면 해당 기능을 사용하지 않거나 서비스 이용을 중단할 수 있습니다. 다만 이 경우 채팅·통화·영상 학습 등 핵심 기능을 이용할 수 없습니다.",
    ],
  },
  {
    title: "광고",
    body: [
      "안드로이드 앱과 광고가 들어간 iOS 버전은 구독하지 않은 이용자에게 광고를 표시합니다. 활동이 자연스럽게 끝나는 때(예: 통화나 미션이 끝났을 때)나 앱을 열 때 전체 화면 광고가 나올 수 있고, 일부 화면 아래쪽에 배너와 일부 목록 사이나 화면 끝에 카드 모양 광고가 있으며, 채팅을 더 쓰고 싶을 때 직접 골라 보는 광고가 있습니다. 구독자에게는 광고가 없고, iOS에서는 개인 맞춤이 아닌 광고만 요청합니다. 웹 사이트에는 목록 사이 광고만 있습니다.",
      "광고는 Google AdMob이 제공합니다. 광고 표시와 측정을 위해 기기의 Google 모바일 광고 SDK가 Google 정책(https://policies.google.com/technologies/ads)에 따라 광고 ID, IP 주소, 기기·앱 정보, 광고 반응을 수집할 수 있습니다. 대화 내용, 학습 기록, 이메일, 계정 정보는 AdMob에 보내지 않습니다.",
      "광고를 보고 채팅을 더 받으면, AdMob이 광고를 끝까지 봤다는 사실과 우리 서버가 앱에 발급한 확인 코드를 서버로 보내 올바른 사람에게 채팅이 늘어나게 합니다. 서버는 하루 보상 횟수만 남깁니다.",
      "웹 사이트의 목록 사이 광고는 Google AdSense가 제공합니다. Google은 광고 표시와 측정을 위해 Google 정책(https://policies.google.com/technologies/partner-sites)에 따라 쿠키 등 유사 기술, IP 주소, 브라우저 정보를 쓸 수 있습니다. 웹에는 전체 화면 광고와 채팅을 더 받는 광고가 없습니다. 대화 내용, 학습 기록, 이메일, 계정 정보는 AdSense에 보내지 않습니다.",
      "법이 동의를 요구하는 지역(예: 유럽경제지역, 영국)에서는 맞춤 광고 전에 동의를 묻습니다. 광고 ID는 기기 설정(설정 → Google → 광고, 또는 설정 → 개인정보 보호 → 광고)에서 재설정하거나 끌 수 있습니다.",
    ],
  },
  {
    title: "보관 기간",
    body: [
      "• 통화와 말하기 시험의 녹음 음성: 서버에 저장하지 않으며 글자 변환 후 폐기",
      "• 처리를 위해 보낸 채팅 메시지·사진 등: 답변을 만든 뒤 보관하지 않음(단, “보관하는 대화 내용”에 해당하는 기록은 제외)",
      "• “보관하는 대화 내용”의 발화 내용(글자): 최대 12개월",
      "• 학습 지도(목표, 지도, 진행 상황): 이용하는 동안 보관하며, 마지막으로 열거나 바꾼 때로부터 약 13개월 뒤 삭제. 새 목표를 만들면 지도가 바뀌고, 바뀌기 전 지도는 되돌릴 수 있도록 한 개만 보관",
      "• 발화 내용이 포함되지 않은 대화 정보(답하기까지 걸린 시간, 발화 길이, 인식 신뢰도 등): 최대 14개월",
      "• 일별·월별 이용 횟수: 약 70일 이내. 무료 체험 사용량과 구매한 포인트: 제공하거나 구매한 내용을 이행하는 데 필요한 기간",
      "• 서버 로그: 호스팅 제공자가 정한 제한된 기간",
      "• 계정(아이디·비밀번호 해시, 이메일 주소, Google·카카오·Apple 사용자 ID, 닉네임, 사진, 자기소개): 계정을 삭제할 때까지. 앱에서 삭제하면(프로필 → 편집 → 계정 삭제) 계정과 프로필은 바로 삭제하고 카카오·Apple과의 연결도 끊으며, 계정에 연결된 학습 기록은 30일 안에 삭제",
      "• 계정에 저장한 시험 기록, 말하기 시험 결과, 스크립트, 영상 학습 기록, 저장한 단어, 통화 기록, 만든 튜터: 앱에서 지우거나 계정을 삭제할 때까지(계정을 삭제하면 바로 삭제). 말하기 시험은 최근 모의고사 20회와 연습 50회까지, 통화 기록은 최근 20통까지 보관",
      "• 기기에 저장된 정보: 이용자가 삭제할 때까지",
    ],
  },
  {
    title: "이용자의 선택과 권리",
    body: [
      "이메일로 자신의 정보에 대한 열람, 정정, 삭제, 처리 정지(대화 기록 보관 중단 포함)를 요청할 수 있습니다. 로그인하지 않은 경우 기록을 찾기 위해 구매 영수증이나 이용 시점 같은 정보를 요청할 수 있습니다. 로그인한 경우 앱에서 직접 계정과 기록을 삭제할 수도 있습니다.",
      "통화를 끝내거나 기기 설정에서 마이크 권한을 끄면 언제든지 마이크 사용을 멈출 수 있습니다.",
      "개인정보 침해에 관한 상담이나 신고는 개인정보침해신고센터(privacy.kisa.or.kr, 국번없이 118) 등에 할 수 있습니다.",
    ],
  },
  {
    title: "안전성 확보 조치",
    body: [
      "앱과 서버 사이의 데이터는 HTTPS로 암호화해 전송합니다. 보관하는 정보에 대한 접근을 제한하고, 위에 적은 기간 동안만 보관합니다.",
    ],
  },
  {
    title: "아동",
    body: [
      "서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 만 14세 미만 아동의 개인정보를 알면서 수집하지 않습니다. 아동이 서비스를 이용한 사실을 알게 되면 연락해 주세요. 해당 정보를 삭제하겠습니다.",
    ],
  },
  {
    title: "방침의 변경",
    body: [
      "앱이 바뀌면 이 방침을 고칠 수 있습니다. 이 페이지 상단의 날짜를 갱신하고, 중요한 변경은 앱 안에서 알립니다.",
    ],
  },
  {
    title: "다른 곳에서 가져온 예문과 단어 목록",
    body: [
      "영상 학습의 영상은 VOA Learning English(미국의 소리)의 공개 영상이며, 볼 때 VOA 서버에서 바로 받습니다. 이때 다른 웹 영상처럼 IP 주소가 그 서버에 전달됩니다.",
      "단어 사전과 퀴즈의 예문 일부는 Tatoeba(tatoeba.org)에서 가져와 크리에이티브 커먼즈 저작자표시 2.0 프랑스 라이선스(CC BY 2.0 FR)로 씁니다. 문장마다 Tatoeba 번호와 작성자를 함께 두며, 전체 목록은 https://www.languagebank.net/credits/example-sentences.txt 에 있습니다. 그 문장의 한국어 번역은 저희가 했습니다.",
      "한국어 예문 일부는 국립국어원 한국어기초사전(krdict.korean.go.kr)에서 크리에이티브 커먼즈 저작자표시-동일조건변경허락 2.0 대한민국 라이선스(CC BY-SA 2.0 KR)로, 다른 언어 예문 일부는 위키단어사전(wiktionary.org)에서 CC BY-SA 4.0으로 가져와 씁니다. 그 문장의 영어 번역은 저희가 했고, 그 문장과 번역은 같은 라이선스로 공유합니다. 위 목록에 함께 표시합니다.",
      "사전과 퀴즈의 단어 목록은 Hermit Dave의 FrequencyWords(OpenSubtitles로 만든 것)를, 힌디어와 일본어는 Robyn Speer의 wordfreq를 바탕으로 하며 둘 다 CC BY-SA 4.0으로 씁니다. 저희가 활용형을 묶고 이름과 잡음을 빼고 품사와 주제를 붙였으며, 바꾼 목록은 같은 라이선스로 공유합니다. 자세한 내용은 https://www.languagebank.net/credits/word-lists.txt 에 있습니다.",
    ],
  },
  {
    title: "개인정보 보호책임자 및 문의",
    body: ["개인정보 관련 문의·요청: a20031314@gmail.com"],
  },
];

function Policy({ id, lang, heading, updated, sections }: {
  id: string;
  lang: string;
  heading: string;
  updated: string;
  sections: Section[];
}) {
  return (
    <section id={id} lang={lang} className="scroll-mt-6">
      <header className="mb-8 border-b border-white/10 pb-6">
        <p className="text-sm font-medium text-slate-500">영어공부</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{heading}</h1>
        <p className="mt-3 text-sm text-slate-300">{updated}</p>
      </header>
      <div className="space-y-8">
        {sections.map((section) => (
          <section key={section.title} className="rounded-2xl border border-white/10 bg-[#121212] p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-100 sm:text-xl">{section.title}</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-200 sm:text-[15px]">
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-white/5 text-slate-100">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <nav className="mb-8 flex gap-4 text-sm text-slate-300">
          <a href="#en" className="underline underline-offset-2 hover:text-slate-100">English</a>
          <a href="#ko" className="underline underline-offset-2 hover:text-slate-100">한국어</a>
        </nav>

        <Policy id="en" lang="en" heading="Privacy Policy" updated={`Last updated: ${LAST_UPDATED_EN}`} sections={en} />

        <div className="my-14 border-t border-white/10" />

        <Policy id="ko" lang="ko" heading="개인정보처리방침" updated={`최종 수정일: ${LAST_UPDATED_KO}`} sections={ko} />

        <footer className="mt-10 border-t border-white/10 pt-6 text-sm text-slate-300">
          <p className="font-medium text-slate-100">Developer: languagebank</p>
          <p className="mt-1">
            Email:{" "}
            <a
              href="mailto:a20031314@gmail.com"
              className="text-slate-100 underline underline-offset-2 hover:text-slate-200"
            >
              a20031314@gmail.com
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
