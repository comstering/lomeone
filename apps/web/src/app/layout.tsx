import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { MockGate } from "@/components/dev/MockGate";
import "./globals.css";

// Pretendard Variable 한글 서브셋(KS X 1001 2,350자 + 라틴·기호), wght 400–800, tnum 유지.
// 만드는 법과 출처는 fonts/README.md. 폴백 글자 폭 보정(CLS)은 next/font가 adjustFontFallback으로 처리한다.
const pretendard = localFont({
  src: "./fonts/PretendardVariable-subset.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-pretendard",
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  title: "로미원 약속",
  description: "가능한 시간을 칠하면 모두 되는 시간을 알려줘요.",
};

// DESIGN-SPEC §2-6: color-scheme light dark + theme-color 라이트/다크 (--bg 값)
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1514" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={pretendard.variable}>
      <body>
        <MockGate>{children}</MockGate>
      </body>
    </html>
  );
}
