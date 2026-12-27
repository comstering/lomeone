import type { Metadata } from "next";
import { Suspense } from "react";

import { MeetLoading, MeetRoute } from "@/components/meet/MeetPage";

// 링크를 아는 사람만 보는 페이지라 검색에 올리지 않는다. 모임별 제목·OG는 W-16
export const metadata: Metadata = {
  title: "모임 — 로미원",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<MeetLoading />}>
      <MeetRoute />
    </Suspense>
  );
}
