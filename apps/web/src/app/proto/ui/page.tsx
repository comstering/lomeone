import type { Metadata } from "next";

import { UiDemo } from "./demo";

// 공통 UI 확인용 (W-9). 제품 화면이 아니므로 색인하지 않는다.
export const metadata: Metadata = {
  title: "공통 UI",
  robots: { index: false, follow: false },
};

export default function UiPage() {
  return <UiDemo />;
}
