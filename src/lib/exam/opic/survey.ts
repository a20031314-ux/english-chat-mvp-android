import type { UICopy } from "../../copy.ts";
import { WORK_TOPIC } from "./mock.ts";

/**
 * 배경 설문 — 실제 시험처럼 네 쪽(종사 분야와 이어지는 질문 · 학생 여부와 강의 · 거주지 · 여가와 취미, 운동, 휴가). 말투도 시험 문항처럼("현재 귀하는 …십니까?").
 * 여가·취미·운동 칸에는 우리 질문이 있는 주제만 둔다 — 골랐는데 안 나오는 주제가 없게. 마지막 쪽은 모두 합해 12개 이상.
 * 고른 것은 다음 모의고사에 그대로 채워 둔다. 주제 id는 질문 표(bank.ts)와 같다.
 */

type Option = { id: string; name: keyof UICopy };
export type SurveyGroup = {
  id: string;
  title: keyof UICopy;
  options: readonly Option[];
  /** 여러 개 고르는 칸이면 최소 개수, 없으면 하나만. */
  least?: number;
  /** 앞에서 이 중 하나를 골랐을 때만 나오는 이어지는 질문. */
  after?: readonly string[];
};

export const PICKS_NEEDED = 12;

export const SURVEY: readonly (readonly SurveyGroup[])[] = [
  [
    {
      id: "job",
      title: "opicJob",
      options: [
        { id: "job-company", name: "opicJobCompany" },
        { id: "job-home", name: "opicJobHome" },
        { id: "job-teach", name: "opicJobTeach" },
        { id: "job-military", name: "opicJobMilitary" },
        { id: "job-none", name: "opicJobNone" },
      ],
    },
    { id: "work", title: "opicWork", after: ["job-company", "job-home"], options: [{ id: "work-yes", name: "opicYes" }, { id: "work-no", name: "opicNo" }] },
    { id: "tenure", title: "opicTenure", after: ["work-yes"], options: [{ id: "tenure-new", name: "opicTenureNew" }, { id: "tenure-first", name: "opicTenureFirst" }, { id: "tenure-many", name: "opicTenureMany" }] },
    { id: "teach", title: "opicTeach", after: ["job-teach"], options: [{ id: "teach-college", name: "opicTeachCollege" }, { id: "teach-school", name: "opicTeachSchool" }, { id: "teach-lifelong", name: "opicTeachLifelong" }] },
    { id: "taught", title: "opicTenure", after: ["teach-college", "teach-school", "teach-lifelong"], options: [{ id: "taught-new", name: "opicTeachNew" }, { id: "taught-switch", name: "opicTeachSwitch" }, { id: "taught-long", name: "opicTeachLong" }] },
    { id: "manage", title: "opicManage", after: ["tenure-first", "tenure-many"], options: [{ id: "manage-yes", name: "opicYes" }, { id: "manage-no", name: "opicNo" }] },
  ],
  [
    { id: "student", title: "opicStudent", options: [{ id: "student-yes", name: "opicYes" }, { id: "student-no", name: "opicNo" }] },
    { id: "class", title: "opicClassNow", after: ["student-yes"], options: [{ id: "class-degree", name: "opicClassDegree" }, { id: "class-skill", name: "opicClassSkill" }, { id: "class-language", name: "opicClassLanguage" }] },
    {
      id: "lastclass",
      title: "opicClassLast",
      after: ["student-no"],
      options: [
        { id: "lastclass-degree", name: "opicClassDegree" },
        { id: "lastclass-skill", name: "opicClassSkill" },
        { id: "lastclass-language", name: "opicClassLanguage" },
        { id: "lastclass-old", name: "opicClassOld" },
      ],
    },
  ],
  [
    {
      id: "live",
      title: "opicLive",
      options: [
        { id: "live-alone", name: "opicLiveAlone" },
        { id: "live-friends", name: "opicLiveFriends" },
        { id: "live-family", name: "opicLiveFamily" },
        { id: "live-dorm", name: "opicLiveDorm" },
        { id: "live-barracks", name: "opicLiveBarracks" },
      ],
    },
  ],
  [
    {
      id: "leisure", title: "opicLeisure",
      least: 2,
      options: [
        { id: "movies", name: "opicPickMovies" },
        { id: "shows", name: "opicPickShows" },
        { id: "parks", name: "opicPickParks" },
        { id: "beach", name: "opicPickBeach" },
        { id: "cafes", name: "opicPickCafes" },
        { id: "shopping", name: "opicPickShopping" },
        { id: "tv", name: "opicPickTv" },
        { id: "games", name: "opicPickGames" },
        { id: "sportsgames", name: "opicPickSportsgames" },
        { id: "museum", name: "opicPickMuseum" },
        { id: "bars", name: "opicPickBars" },
        { id: "camping", name: "opicPickCamping" },
        { id: "volunteer", name: "opicPickVolunteer" },
      ],
    },
    { id: "hobby", title: "opicHobby", least: 1, options: [{ id: "music", name: "opicPickMusic" }, { id: "instrument", name: "opicPickInstrument" }, { id: "cooking", name: "opicPickCooking" }, { id: "reading", name: "opicPickReading" }, { id: "pets", name: "opicPickPets" }] },
    {
      id: "exercise", title: "opicExercise",
      least: 1,
      options: [
        { id: "walking", name: "opicPickWalking" },
        { id: "swimming", name: "opicPickSwimming" },
        { id: "hiking", name: "opicPickHiking" },
        { id: "fitness", name: "opicPickFitness" },
        { id: "cycling", name: "opicPickCycling" },
        { id: "sportplay", name: "opicPickSportplay" },
        { id: "no-exercise", name: "opicPickNone" },
      ],
    },
    { id: "trips", title: "opicTrips", least: 1, options: [{ id: "domestic", name: "opicPickDomestic" }, { id: "abroad", name: "opicPickAbroad" }, { id: "staycation", name: "opicPickStaycation" }, { id: "biztrip", name: "opicPickBiztrip" }] },
  ],
];

const pickedIn = (group: SurveyGroup, picks: readonly string[]) => group.options.filter((option) => picks.includes(option.id)).length;

/** 지금 보일 질문 — 이어지는 질문은 앞의 답을 골랐을 때만. */
export function groupsOn(page: number, picks: readonly string[]): SurveyGroup[] {
  return SURVEY[page]!.filter((group) => !group.after || group.after.some((id) => picks.includes(id)));
}

export function pickedOn(page: number, picks: readonly string[]): number {
  return groupsOn(page, picks).reduce((sum, group) => sum + pickedIn(group, picks), 0);
}

export function pageDone(page: number, picks: readonly string[]): boolean {
  const groups = groupsOn(page, picks);
  return groups.every((group) => pickedIn(group, picks) >= (group.least ?? 1)) && (groups.every((group) => !group.least) || pickedOn(page, picks) >= PICKS_NEEDED);
}

/** 앞의 답을 바꿔서 이제 안 나오는 질문의 답은 뺀다. 뒤 질문이 앞 질문에 기대므로 차례대로. */
function settled(picks: readonly string[]): string[] {
  let kept = [...picks];
  for (const group of SURVEY.flat()) {
    if (group.after && !group.after.some((id) => kept.includes(id))) kept = kept.filter((pick) => !group.options.some((option) => option.id === pick));
  }
  return kept;
}

/** 하나만 고르는 칸은 바꾸고, 여럿 고르는 칸은 더하거나 뺀다. "운동을 하지 않음"과 다른 운동은 같이 고르지 않는다. */
export function toggled(group: SurveyGroup, id: string, picks: readonly string[]): string[] {
  if (!group.least) return settled([...picks.filter((pick) => !group.options.some((option) => option.id === pick)), id]);
  if (picks.includes(id)) return picks.filter((pick) => pick !== id);
  const clash = group.options.some((option) => option.id === "no-exercise") ? (id === "no-exercise" ? group.options.map((option) => option.id) : ["no-exercise"]) : [];
  return [...picks.filter((pick) => !clash.includes(pick)), id];
}

/** 설문에서 묶음 질문이 나올 수 있는 주제 — 사는 집은 늘, 직장은 일할 때만, 학교는 학생일 때만. */
export function surveyTopics(picks: readonly string[]): string[] {
  const works = picks.some((pick) => ["job-company", "job-home", "job-teach"].includes(pick)) && !picks.includes("work-no");
  return ["home", ...(works ? [WORK_TOPIC] : []), ...(picks.includes("student-yes") ? ["school"] : []), ...picks];
}

/** 주제의 화면 이름 — 설문에서 고르는 것은 설문의 이름 그대로. */
export const TOPIC_NAME: Readonly<Record<string, keyof UICopy>> = {
  ...Object.fromEntries(SURVEY[3]!.flatMap((group) => group.options.map((option) => [option.id, option.name]))),
  home: "opicTopicHome",
  workplace: "opicTopicWorkplace",
  school: "opicTopicSchool",
  family: "opicTopicFamily",
  food: "opicTopicFood",
  recycling: "opicTopicRecycling",
  nature: "opicTopicNature",
  weather: "opicTopicWeather",
  internet: "opicTopicInternet",
  transport: "opicTopicTransport",
  banks: "opicTopicBanks",
  hotels: "opicTopicHotels",
  plans: "opicTopicPlans",
  health: "opicTopicHealth",
  restaurants: "opicTopicRestaurants",
  gatherings: "opicTopicGatherings",
  clothes: "opicTopicClothes",
  jobs: "opicTopicJobs",
  furniture: "opicTopicFurniture",
  phones: "opicTopicPhones",
  chores: "opicTopicChores",
  holidays: "opicTopicHolidays",
  library: "opicTopicLibrary",
  hair: "opicTopicHair",
  festivals: "opicTopicFestivals",
  neighborhood: "opicTopicNeighborhood",
  freetime: "opicTopicFreetime",
  calls: "opicTopicCalls",
  citycountry: "opicTopicCitycountry",
  environment: "opicTopicEnvironment",
  hospital: "opicTopicHospital",
  driving: "opicTopicDriving",
  learning: "opicTopicLearning",
  sns: "opicTopicSns",
  neighborcountry: "opicTopicNeighborcountry",
};
