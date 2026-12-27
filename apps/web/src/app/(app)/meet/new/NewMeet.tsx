"use client";

import { formatDate, daysFromCivil } from "@lomeone/core";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { MeetCreateForm, type CreateMeetBody } from "@/components/meet/MeetCreateForm";
import { ShareSheet } from "@/components/meet/ShareSheet";
import { Button } from "@/components/ui/Button";
import { useDataLayer } from "@/data/hooks";

const never = () => () => {};
/** 기기 시간대의 오늘. toISOString은 UTC라 쓰지 않는다 */
const localToday = () => {
  const now = new Date();
  return formatDate(daysFromCivil(now.getFullYear(), now.getMonth() + 1, now.getDate()));
};
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul";
const sourceParam = (): CreateMeetBody["source"] => {
  const value = new URLSearchParams(window.location.search).get("source");
  return value === "respondent" || value === "search" ? value : "direct";
};

interface Created {
  title: string;
  summary: string;
  url: string;
  adminUrl: string;
  persistent: boolean;
}

export function NewMeet() {
  const data = useDataLayer();
  // 오늘 날짜는 기기마다 달라 정적 HTML에 박지 않는다
  const today = useSyncExternalStore(never, localToday, () => null);
  const [created, setCreated] = useState<Created>();
  const [sheet, setSheet] = useState(false);
  const reopen = useRef<HTMLButtonElement>(null);

  // 시트를 닫으면 만들기 버튼이 이미 없어 여기로 포커스를 옮긴다
  useEffect(() => {
    if (created && !sheet) reopen.current?.focus({ preventScroll: true });
  }, [created, sheet]);

  const create = async (body: CreateMeetBody) => {
    const { meet, adminKey } = await data.createMeet(body);
    const url = `${window.location.origin}/m/${meet.id}`;
    const count = body.dates ? `${body.dates.length}일 선택` : `요일 ${body.weekdays!.length}개 선택`;
    setCreated({
      title: meet.title,
      summary: `${meet.title} · ${count}`,
      url,
      adminUrl: `${url}?k=${adminKey}`,
      persistent: data.storage.persistent,
    });
    setSheet(true);
  };

  if (!today) return null;
  if (!created) return <MeetCreateForm today={today} timezone={localZone()} source={sourceParam()} create={create} />;

  return (
    <>
      {/* 모임 페이지(/m/[id])는 W-11에서 만든다. 그때 여기 대신 그 화면으로 옮긴다 */}
      <section className="flex flex-col gap-3">
        <h2 className="text-h2">링크가 만들어졌어요</h2>
        <p className="text-text-muted">{created.summary}</p>
        <Button ref={reopen} variant="primary" size="lg" block onClick={() => setSheet(true)}>
          공유하기
        </Button>
        <Button size="lg" block onClick={() => setCreated(undefined)}>
          새 약속 만들기
        </Button>
      </section>
      <ShareSheet
        open={sheet}
        onOpenChange={setSheet}
        title={created.title}
        summary={created.summary}
        url={created.url}
        adminUrl={created.adminUrl}
        persistent={created.persistent}
      />
    </>
  );
}
