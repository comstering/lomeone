import type { Metadata } from "next";
import { Suspense } from "react";
import { SlotGridDemo } from "./SlotGridDemo";

// W-7 SlotGrid 프로토타입·INP 측정용. 제품 화면이 아니라 색인하지 않고, 응답 화면(W-11)이 생기면 지운다.
export const metadata: Metadata = {
  title: "SlotGrid 프로토타입",
  robots: { index: false, follow: false },
};

export default function SlotGridPage() {
  return (
    <main className="mx-auto max-w-[600px] px-(--gutter) py-4">
      <h1 className="text-h1 mb-3">SlotGrid 프로토타입</h1>
      <Suspense>
        <SlotGridDemo />
      </Suspense>
    </main>
  );
}
