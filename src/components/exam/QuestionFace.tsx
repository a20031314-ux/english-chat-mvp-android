import { LineIcon, type LineIconName } from "@/components/Controls";
import { apiUrl } from "@/lib/apiBase";
import { isChoice, isOrder, isWords, lineOf, questionOf, setOf, textsOf, type ExamItem, type ItemExam } from "@/lib/exam/items";

/**
 * 문제의 첫 화면 — 홈과 시험 탭의 카드 안(사용자 2027-01-01 "문제 n개 이렇게 보여주지말고 그냥 실제 문제 첫화면을 보여줘").
 * 카드 전체가 버튼 하나라 여기서는 누를 수 있는 것이 없다. 소리로만 나오는 물음과 보기는 보이지 않는다.
 */
export function ItemFace({ exam, item }: { exam: ItemExam; item: ExamItem }) {
  const set = setOf(exam, item);
  const text = isChoice(item) ? (item.hidden ? "" : item.text.replace("____", "______")) : isOrder(item) ? item.lead : (lineOf(exam, item) ?? "");
  const body = set?.body && isChoice(item) ? textsOf(exam, { ...set, lines: undefined }, 0)[0]?.replace(/\*+/g, "") : undefined;
  const question = isOrder(item) ? questionOf(item) : null;
  return (
    <span lang="en" dir="ltr" className="flex flex-col gap-4">
      {set?.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- 앱(정적 내보내기)에서 웹의 그림을 그대로 받는다
        <img src={apiUrl(`/exam/${exam}/${set.image}`)} alt="" className="h-44 w-full rounded-xl object-cover" />
      ) : null}
      {set?.audio ? <Play /> : null}
      {body ? <span className={`whitespace-pre-line text-chat leading-relaxed text-slate-300 ${text ? "line-clamp-3" : "line-clamp-5"}`}>{[set?.title, body].filter(Boolean).join("\n")}</span> : null}
      {text ? <span className={`text-title font-semibold leading-relaxed text-ink ${isWords(item) ? "line-clamp-6" : "line-clamp-5"}`}>{text}</span> : null}
      {isChoice(item) && !item.hidden ? (
        <span className="flex flex-col gap-2">
          {item.options.map((option) => <span key={option} className="flex min-h-11 items-center rounded-xl bg-white/5 px-4 py-2 text-chat font-semibold text-ink"><span className="line-clamp-1">{option}</span></span>)}
        </span>
      ) : null}
      {question?.kind === "order" ? (
        <span className="flex flex-wrap gap-2 border-t border-line pt-4">
          {question.tiles.map((at) => <span key={at} className="inline-flex min-h-11 items-center rounded-xl bg-white/5 px-4 text-chat font-semibold text-ink">{question.words[at]}</span>)}
        </span>
      ) : null}
    </span>
  );
}

/** 오픽의 첫 화면 — 문항 화면과 같은 마이크와 재생. 질문 글은 실제 시험처럼 보이지 않는다. */
export function OpicFace() {
  return (
    <span className="flex flex-col gap-4">
      <span className="grid h-40 place-items-center rounded-xl bg-white/5 text-ink"><LineIcon name="mic" className="size-16" /></span>
      <Play call />
    </span>
  );
}

/** 누르면 소리부터 나오는 문제의 표시. call = 이어서 마이크가 켜지는 문제. */
function Play({ call = false }: { call?: boolean }) {
  return (
    <span aria-hidden dir="ltr" className="flex items-center gap-3">
      <span className={`grid size-14 shrink-0 place-items-center rounded-full text-white ${call ? "bg-call" : "bg-white/15"}`}>
        <svg viewBox="0 0 24 24" className="size-7 fill-current"><path d="M8 4.500v15l12-7.500Z" /></svg>
      </span>
      <span className="h-1.5 flex-1 rounded-full bg-white/15" />
    </span>
  );
}

/** 카드 머리의 아이콘 — 듣는 문제 · 지문을 읽는 문제 · 한 문장 문제. */
export const faceIcon = (exam: ItemExam, item: ExamItem): LineIconName => (setOf(exam, item)?.audio ? "ear" : setOf(exam, item) ? "passage" : "blank");
