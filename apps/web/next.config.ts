import type { NextConfig } from "next";

// CSP. 정적 생성을 유지하려고 논스 대신 헤더 하나로 고정한다.
// Next가 HTML에 넣는 인라인 스크립트(RSC 페이로드)는 해시로 허용할 수 없어 script-src에 'unsafe-inline'이 필요하다.
// 대신 데이터가 밖으로 나갈 수 있는 경로(connect-src·img-src·form-action·frame-ancestors)는 좁게 묶는다.
// 백엔드 origin(NEXT_PUBLIC_API_BASE_URL)은 connect-src에 추가한다. 카카오 SDK·분석 도메인은 붙일 때 추가한다.
const isDev = process.env.NODE_ENV === "development";
const apiOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_API_BASE_URL ? new URL(process.env.NEXT_PUBLIC_API_BASE_URL).origin : "";
  } catch {
    return "";
  }
})();
const csp = [
  "default-src 'self'",
  // 개발 모드의 React는 디버깅 정보에 eval을 쓴다
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // 워크스페이스 패키지는 TS 원본으로 배포되므로 Next가 직접 트랜스파일한다
  transpilePackages: ["@lomeone/core", "@lomeone/mocks"],
  cacheComponents: true,
  // 값을 정하지 않아도 빌드에 박혀야 꺼진 빌드에서 목 코드가 빠진다
  env: { NEXT_PUBLIC_API_MOCKING: process.env.NEXT_PUBLIC_API_MOCKING ?? "" },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
