"use client";

import { ToastProvider } from "@/components/ui/Toast";
import { DataProvider } from "@/data/hooks";

// 데이터를 쓰는 화면(/meet/new, 이후 /m/[id])의 공통 틀. 화면을 옮겨도 내려가지 않아야
// 전송 대기열이 유지된다. 랜딩 번들에 데이터 계층이 들어가지 않게 루트 레이아웃에는 두지 않는다
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <ToastProvider>{children}</ToastProvider>
    </DataProvider>
  );
}
