"use client";

import { formatDate, daysFromCivil } from "@lomeone/core";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { MeetCreateForm, type CreateMeetBody } from "@/components/meet/MeetCreateForm";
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

export function NewMeet() {
  const data = useDataLayer();
  const router = useRouter();
  // 오늘 날짜는 기기마다 달라 정적 HTML에 박지 않는다
  const today = useSyncExternalStore(never, localToday, () => null);

  const create = async (body: CreateMeetBody) => {
    const { meet } = await data.createMeet(body);
    // 공유 시트는 모임 페이지가 연다. 총무 키는 저장소(없으면 메모리)에 있다
    router.push(`/m/${meet.id}?created=1`);
  };

  if (!today) return null;
  return <MeetCreateForm today={today} timezone={localZone()} source={sourceParam()} create={create} />;
}
