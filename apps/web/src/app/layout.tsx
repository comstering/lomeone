import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "로미원 약속",
  description: "가능한 시간을 칠하면 모두 되는 시간을 알려줘요.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
