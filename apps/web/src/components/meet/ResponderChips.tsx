// C-11 RespondentChips + C-34 응답한 사람 목록 시트 (총무의 삭제는 W-13)
import { useState } from "react";

import { Chip, ToggleChip } from "@/components/ui/Chip";
import { Sheet } from "@/components/ui/Sheet";
import type { MeetResponse } from "@/data/api";

import { answeredAt } from "./result-format";

const SHOWN = 6;

export function ResponderChips({
  list,
  selected,
  onSelect,
}: {
  list: readonly MeetResponse[];
  selected?: string;
  /** 없으면 누를 수 없는 이름표 (날짜만 모드) */
  onSelect?: (id: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  // 목록 시트에서 고른 사람은 앞 여섯 명 밖에 있어도 칩으로 보인다
  const shown = list.slice(0, SHOWN);
  const picked = list.find((r) => r.id === selected);
  if (picked && !shown.includes(picked)) shown.push(picked);
  return (
    <section aria-label="응답한 사람" className="flex flex-wrap items-center gap-2">
      <h2 className="mr-1 text-[14px] font-bold">{list.length}명 응답</h2>
      {shown.map((r) =>
        onSelect ? (
          <ToggleChip key={r.id} pressed={r.id === selected} onClick={() => onSelect(r.id === selected ? undefined : r.id)}>
            {r.name}
          </ToggleChip>
        ) : (
          <Chip key={r.id}>{r.name}</Chip>
        ),
      )}
      {list.length > shown.length && (
        <ToggleChip pressed={false} aria-pressed={undefined} onClick={() => setOpen(true)}>
          외 {list.length - shown.length}명
        </ToggleChip>
      )}
      <Sheet open={open} onOpenChange={setOpen} title={`응답한 사람 ${list.length}명`} tall>
        <ul className="flex flex-col">
          {list.map((r) => {
            const body = (
              <>
                <b className="text-[16px] break-words">{r.name}</b>
                <small className="text-text-subtle text-[12px]">{answeredAt(r.updatedAt)}</small>
              </>
            );
            return (
              <li key={r.id} className="border-border border-b">
                {onSelect ? (
                  <button
                    type="button"
                    className="flex min-h-[52px] w-full cursor-pointer flex-col justify-center text-left"
                    onClick={() => {
                      onSelect(r.id);
                      setOpen(false);
                    }}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex min-h-[52px] flex-col justify-center">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </Sheet>
    </section>
  );
}
