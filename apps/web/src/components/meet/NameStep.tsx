"use client";

// SCR-05 이름 입력
import { cleanName, nameKey } from "@lomeone/core";

import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import type { MeetResponse } from "@/data/api";

import { BottomBar } from "./BottomBar";

const MAX_NAME = 20;
const TAKEN = "이미 있는 이름이에요. 이름 뒤에 글자를 붙이거나 별명을 써 주세요";

export function NameStep({
  value,
  onChange,
  others,
  rejected,
  full,
  notice,
  onShowList,
  onNext,
}: {
  value: string;
  onChange: (name: string) => void;
  others: MeetResponse[];
  /** 서버가 name_taken으로 거절한 이름의 비교 키 */
  rejected?: string;
  full: boolean;
  /** 방금 보내기가 거절된 이유 */
  notice?: string;
  onShowList: () => void;
  onNext: () => void;
}) {
  const toast = useToast();
  const key = nameKey(value);
  const length = [...cleanName(value)].length;
  const taken = key !== "" && (key === rejected || others.some((r) => nameKey(r.name) === key));
  const problem = taken ? TAKEN : length > MAX_NAME ? `${MAX_NAME}자까지 쓸 수 있어요` : undefined;
  const ready = key !== "" && !problem;

  if (full) {
    return (
      <>
        <h2 data-focus tabIndex={-1} className="text-h2 outline-none">가능한 시간을 알려주세요</h2>
        <Banner role="status">응답 인원(100명)이 다 찼어요</Banner>
        <TextField label="이름" value="" disabled readOnly hint="총무가 응답을 지우면 자리가 다시 생겨요" />
        <BottomBar>
          <Button variant="primary" size="lg" block onClick={onShowList}>
            결과 보기
          </Button>
        </BottomBar>
      </>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onNext();
        else toast(problem ? (taken ? "이미 있는 이름이에요" : problem) : "이름을 입력해 주세요");
      }}
    >
      <div>
        <h2 data-focus tabIndex={-1} className="text-h2 outline-none">가능한 시간을 알려주세요</h2>
        <p className="text-text-muted mt-1">이름만 쓰면 바로 시작해요</p>
      </div>
      {notice && <Banner tone="error">{notice}</Banner>}
      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-text-subtle">이미 응답한 사람</span>
          {others.slice(0, 3).map((r) => (
            <Chip key={r.id}>{r.name}</Chip>
          ))}
          {others.length > 3 && <span className="text-caption text-text-subtle">외 {others.length - 3}명</span>}
        </div>
      )}
      <TextField
        label="이름"
        name="nickname"
        placeholder="예: 지원"
        autoComplete="nickname"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        hint="별명도 괜찮아요"
        error={problem}
        counter={length >= 15 ? { count: length, max: MAX_NAME } : undefined}
      />
      <BottomBar>
        <Button type="submit" variant="primary" size="lg" block inactive={!ready}>
          시간 고르기
        </Button>
        <p className="text-caption text-text-subtle text-center">로그인 없이 · 30초면 끝</p>
      </BottomBar>
    </form>
  );
}
