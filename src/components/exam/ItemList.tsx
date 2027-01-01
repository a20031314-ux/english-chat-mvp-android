"use client";

import { ACT_BUTTON, BottomBar, GoRow } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { EXAMS } from "@/lib/exams";
import { isChoice, isOrder, ITEM_GROUPS, itemsOf, pickItem, readSolved, setOf, textsOf, type ExamItem, type ItemExam } from "@/lib/exam/items";
import { typeName, type ExamScreen } from "@/lib/exam/kit";
import { studiedDay } from "@/lib/studied";
import { useStudied } from "@/lib/useStudied";

/** 그 문제의 한 줄 — 답은 보이지 않고, 소리로만 나오는 문제는 빈 글. */
function lineFor(exam: ItemExam, item: ExamItem): string {
  if (isOrder(item)) return item.lead;
  if (!isChoice(item)) return item.text;
  const set = setOf(exam, item);
  if (item.hidden) return "";
  return item.text.replace("____", "______") || set?.title || (set?.body && !set.audio ? textsOf(exam, { ...set, lines: undefined }, 0)[0]!.replace(/\*+/g, "") : "");
}

/** 유형 하나의 문제 목록 — 한 번 푼 문제에 체크와 날짜. 줄을 누르면 그 문제, 아래 버튼은 안 푼 문제부터. */
export function ItemList({ exam, ui, locale, typeId, onPick, onClose }: ExamScreen & { exam: ItemExam; typeId: string; /** 없으면 안 푼 문제부터. */ onPick: (itemId?: string) => void }) {
  const studied = useStudied();
  const items = itemsOf(exam).filter((item) => item.type === typeId);
  const type = typeName(ITEM_GROUPS[exam], typeId, locale);
  return (
    <FullScreenLayer>
      <Plain title={`${ui[EXAMS.find((one) => one.id === exam)!.name] as string} ${type}`} back={ui.guideClose} inner onBack={onClose}>
        <div data-exam-list={typeId}>
          {items.map((item, at) => {
            const done = studied("item", `${exam}:${item.id}`);
            const line = lineFor(exam, item);
            return <GoRow key={item.id} data-exam-item={item.id} learned={done ? ui.learnedMark : undefined} day={done ? studiedDay(done.last, locale) : undefined} label={line ? <span lang="en" dir="ltr" className="line-clamp-1">{line}</span> : `${type} ${at + 1}`} onClick={() => onPick(item.id)} />;
          })}
        </div>
        <BottomBar>
          <button type="button" data-exam-list-start onClick={() => onPick(pickItem(itemsOf(exam), readSolved(exam), typeId)?.id)} className={ACT_BUTTON}>{ui.lessonToQuiz}</button>
        </BottomBar>
      </Plain>
    </FullScreenLayer>
  );
}
