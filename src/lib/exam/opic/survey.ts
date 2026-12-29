import type { UICopy } from "../../copy.ts";
import { WORK_TOPIC } from "./mock.ts";

/**
 * 배경 설문 — 실제 시험처럼 네 쪽(하는 일 · 학생 여부 · 사는 곳 · 여가와 취미, 운동, 여행). 마지막 쪽은 모두 합해 12개 이상.
 * 고른 것은 다음 모의고사에 그대로 채워 둔다. 주제 id는 질문 표(bank.ts)와 같다.
 */

type Option = { id: string; name: keyof UICopy };
export type SurveyGroup = { title: keyof UICopy; options: readonly Option[]; /** 여러 개 고르는 칸이면 최소 개수, 없으면 하나만. */ least?: number };

export const PICKS_NEEDED = 12;

export const SURVEY: readonly (readonly SurveyGroup[])[] = [
  [{ title: "opicJob", options: [{ id: "job-company", name: "opicJobCompany" }, { id: "job-home", name: "opicJobHome" }, { id: "job-teach", name: "opicJobTeach" }, { id: "job-none", name: "opicJobNone" }] }],
  [{ title: "opicStudent", options: [{ id: "student-yes", name: "opicStudentYes" }, { id: "student-no", name: "opicStudentNo" }] }],
  [{ title: "opicLive", options: [{ id: "live-alone", name: "opicLiveAlone" }, { id: "live-friends", name: "opicLiveFriends" }, { id: "live-family", name: "opicLiveFamily" }, { id: "live-dorm", name: "opicLiveDorm" }] }],
  [
    {
      title: "opicLeisure",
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
      ],
    },
    { title: "opicHobby", least: 1, options: [{ id: "music", name: "opicPickMusic" }, { id: "instrument", name: "opicPickInstrument" }, { id: "cooking", name: "opicPickCooking" }, { id: "reading", name: "opicPickReading" }] },
    {
      title: "opicExercise",
      least: 1,
      options: [
        { id: "walking", name: "opicPickWalking" },
        { id: "swimming", name: "opicPickSwimming" },
        { id: "hiking", name: "opicPickHiking" },
        { id: "fitness", name: "opicPickFitness" },
        { id: "cycling", name: "opicPickCycling" },
        { id: "no-exercise", name: "opicPickNone" },
      ],
    },
    { title: "opicTrips", least: 1, options: [{ id: "domestic", name: "opicPickDomestic" }, { id: "abroad", name: "opicPickAbroad" }, { id: "staycation", name: "opicPickStaycation" }] },
  ],
];

const pickedIn = (group: SurveyGroup, picks: readonly string[]) => group.options.filter((option) => picks.includes(option.id)).length;

export function pickedOn(page: number, picks: readonly string[]): number {
  return SURVEY[page]!.reduce((sum, group) => sum + pickedIn(group, picks), 0);
}

export function pageDone(page: number, picks: readonly string[]): boolean {
  const groups = SURVEY[page]!;
  return groups.every((group) => pickedIn(group, picks) >= (group.least ?? 1)) && (groups.every((group) => !group.least) || pickedOn(page, picks) >= PICKS_NEEDED);
}

/** 하나만 고르는 칸은 바꾸고, 여럿 고르는 칸은 더하거나 뺀다. "운동을 하지 않음"과 다른 운동은 같이 고르지 않는다. */
export function toggled(group: SurveyGroup, id: string, picks: readonly string[]): string[] {
  if (!group.least) return [...picks.filter((pick) => !group.options.some((option) => option.id === pick)), id];
  if (picks.includes(id)) return picks.filter((pick) => pick !== id);
  const clash = group.options.some((option) => option.id === "no-exercise") ? (id === "no-exercise" ? group.options.map((option) => option.id) : ["no-exercise"]) : [];
  return [...picks.filter((pick) => !clash.includes(pick)), id];
}

/** 설문에서 묶음 질문이 나올 수 있는 주제 — 사는 집은 늘, 직장은 일할 때만. */
export function surveyTopics(picks: readonly string[]): string[] {
  const works = picks.some((pick) => pick.startsWith("job-") && pick !== "job-none");
  return ["home", ...(works ? [WORK_TOPIC] : []), ...picks];
}

/** 주제의 화면 이름 — 설문에서 고르는 것은 설문의 이름 그대로. */
export const TOPIC_NAME: Readonly<Record<string, keyof UICopy>> = {
  ...Object.fromEntries(SURVEY[3]!.flatMap((group) => group.options.map((option) => [option.id, option.name]))),
  home: "opicTopicHome",
  workplace: "opicTopicWorkplace",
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
};
