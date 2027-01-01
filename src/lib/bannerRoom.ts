/**
 * 문제 풀이 화면의 아래 배너를 둘 자리가 있는지(사용자 2027-01-01 "빈 화면이 있다면 하단 배너같은걸 붙여줘").
 * 화면을 넘기지 않고 다 보이고, 마지막 글이나 버튼과 배너 사이가 넉넉히 비었을 때만 — 누르려다 광고를 누르지 않게
 * (AdMob 잘못 누름 정책). 한 문제 안에서 모자라진 뒤에는 다시 나타나지 않는다(답하면 설명과 [다음]이 생겨 자리가 준다).
 */
export const BANNER_GAP = 80;

export type Room = { /** 지금 문제. */ key: string; on: boolean; /** 이 문제에서 이미 자리가 모자랐다. */ shut: boolean };

export function bannerRoom(before: Room | null, key: string, room: { /** 마지막 내용의 아래부터 화면 끝까지. */ free: number; scrolls: boolean }, height: number): Room {
  const fits = !room.scrolls && room.free >= height + BANNER_GAP;
  const shut = (before?.key === key && before.shut) || !fits;
  return { key, on: !shut, shut };
}
