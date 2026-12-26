import type { Metadata } from "next";

// 토큰 확인용 샘플 페이지 (W-6). 라이트/다크는 OS 설정을 바꿔서 본다. 제품 화면이 아니므로 색인하지 않는다.
export const metadata: Metadata = {
  title: "디자인 토큰",
  robots: { index: false, follow: false },
};

const surfaces = ["bg", "bg-subtle", "surface", "surface-raised"] as const;
const texts = ["text", "text-muted", "text-subtle"] as const;
const borders = ["border", "border-strong"] as const;
const states = [
  ["accent", "accent-fg"],
  ["accent-hover", "accent-fg"],
  ["accent-subtle", "accent-ink"],
  ["positive", "bg"],
  ["positive-subtle", "positive"],
  ["warning", "bg"],
  ["warning-subtle", "warning"],
  ["danger", "danger-fg"],
  ["danger-subtle", "danger"],
  ["kakao-bg", "kakao-fg"],
] as const;
const heat = ["heat-0", "heat-1", "heat-2", "heat-3", "heat-4", "heat-5", "heat-all"] as const;

// Tailwind는 클래스 이름을 소스에서 정적으로 찾으므로 조합하지 않고 전부 적는다
const bgClass: Record<string, string> = {
  bg: "bg-bg",
  "bg-subtle": "bg-bg-subtle",
  surface: "bg-surface",
  "surface-raised": "bg-surface-raised",
  accent: "bg-accent",
  "accent-hover": "bg-accent-hover",
  "accent-subtle": "bg-accent-subtle",
  positive: "bg-positive",
  "positive-subtle": "bg-positive-subtle",
  warning: "bg-warning",
  "warning-subtle": "bg-warning-subtle",
  danger: "bg-danger",
  "danger-subtle": "bg-danger-subtle",
  "kakao-bg": "bg-kakao-bg",
  "heat-0": "bg-heat-0",
  "heat-1": "bg-heat-1",
  "heat-2": "bg-heat-2",
  "heat-3": "bg-heat-3",
  "heat-4": "bg-heat-4",
  "heat-5": "bg-heat-5",
  "heat-all": "bg-heat-all",
};
const textClass: Record<string, string> = {
  text: "text-text",
  "text-muted": "text-text-muted",
  "text-subtle": "text-text-subtle",
  bg: "text-bg",
  "accent-fg": "text-accent-fg",
  "accent-ink": "text-accent-ink",
  positive: "text-positive",
  warning: "text-warning",
  danger: "text-danger",
  "danger-fg": "text-danger-fg",
  "kakao-fg": "text-kakao-fg",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-h2 mb-4">{title}</h2>
      {children}
    </section>
  );
}

export default function TokensPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-(--gutter) py-8">
      <h1 className="text-display">디자인 토큰</h1>
      <p className="text-caption text-text-subtle mt-2">
        DESIGN-SPEC §2 · OS 설정을 라이트/다크로 바꿔서 비교하세요. 숫자 폭 확인: 0123456789 10:30 – 12:00
      </p>

      <Section title="색: 표면·글자·선">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {surfaces.map((s) => (
            <div key={s} className={`${bgClass[s]} border-border rounded-md border p-3`}>
              <span className="text-caption text-text">--{s}</span>
            </div>
          ))}
        </div>
        <div className="bg-surface border-border mt-3 rounded-lg border p-4 shadow-card">
          {texts.map((t) => (
            <p key={t} className={`text-body ${textClass[t]}`}>
              --{t} 본문 글자 예시예요
            </p>
          ))}
          {borders.map((b) => (
            <p key={b} className={`text-caption mt-2 border-t pt-2 ${b === "border" ? "border-border" : "border-border-strong"}`}>
              --{b}
            </p>
          ))}
        </div>
        <div className="bg-surface-raised mt-3 rounded-lg p-4 shadow-sheet">
          <span className="text-label">--surface-raised + --shadow-2 (시트·토스트)</span>
        </div>
      </Section>

      <Section title="색: 강조·상태·카카오">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {states.map(([bgName, fgName]) => (
            <div key={bgName} className={`${bgClass[bgName]} ${textClass[fgName]} rounded-md p-3`}>
              <span className="text-label">{bgName}</span>
              <span className="text-caption block">글자 {fgName}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="bg-accent hover:bg-accent-hover text-accent-fg text-label rounded-md px-4 py-3 transition-colors duration-120">
            주 버튼
          </button>
          <button className="bg-danger text-danger-fg text-label rounded-md px-4 py-3">삭제</button>
          <button className="bg-kakao-bg text-kakao-fg text-label rounded-md px-4 py-3">카카오로 공유</button>
          <a href="#focus" className="border-border-strong text-label rounded-md border px-4 py-3">
            Tab으로 포커스 링 확인
          </a>
        </div>
        <div className="bg-bg-subtle mt-4 rounded-md p-4">
          <span className="text-label">--scrim</span>
          <div className="bg-scrim mt-2 h-8 rounded-sm" />
        </div>
      </Section>

      <Section title="스위치 손잡이·토스트 액션">
        <div className="flex flex-wrap items-center gap-4">
          {/* 토큰 확인용 정적 견본. 실제 Switch·Toast 컴포넌트는 W-9 */}
          <div className="bg-border-strong rounded-pill flex h-8 w-[52px] items-center p-[3px]">
            <div className="bg-switch-knob rounded-pill size-[26px] shadow-card" />
          </div>
          <div className="bg-accent rounded-pill flex h-8 w-[52px] items-center justify-end p-[3px]">
            <div className="bg-switch-knob rounded-pill size-[26px] shadow-card" />
          </div>
          <div className="bg-text text-bg rounded-pill flex items-center gap-3 py-3 pr-2 pl-[18px] shadow-sheet">
            <span className="text-[14px] font-semibold">확정했어요</span>
            <button type="button" className="bg-toast-act-bg text-toast-act-fg text-caption rounded-pill min-h-8 px-[14px] font-bold">
              되돌리기
            </button>
          </div>
        </div>
        <p className="text-caption text-text-subtle mt-2">
          switch-knob(꺼짐 border-strong · 켜짐 accent) / toast-act-bg · toast-act-fg
        </p>
      </Section>

      <Section title="히트맵·칠하기">
        <div className="flex gap-1">
          {heat.map((h) => (
            <div key={h} className={`${bgClass[h]} border-grid-half-line h-12 flex-1 rounded-sm border`}>
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1">
          {heat.map((h) => (
            <span key={h} className="text-grid text-text-subtle flex-1 text-center">
              {h.replace("heat-", "")}
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-3">
          <div className="bg-paint-on h-12 flex-1 rounded-sm" />
          <div className="bg-paint-preview border-grid-hour-line h-12 flex-1 rounded-sm border-t-2" />
          <div className="bg-paint-erase-preview border-grid-half-line h-12 flex-1 rounded-sm border-t" />
          <div className="bg-heat-all outline-heat-all-ring h-12 flex-1 rounded-sm outline-2 -outline-offset-4" />
        </div>
        <p className="text-caption text-text-subtle mt-2">
          paint-on / paint-preview(정시 선) / paint-erase-preview(30분 선) / heat-all + heat-all-ring
        </p>
      </Section>

      <Section title="타이포 (≥1024px에서 데스크톱 값)">
        <div className="space-y-2">
          <p className="text-display">display 28/36 → 44/52</p>
          <p className="text-confirm-xl">confirm-xl 32/40 → 40/48</p>
          <p className="text-h1">h1 22/30 → 28/36</p>
          <p className="text-h2">h2 18/26 → 20/28</p>
          <p className="text-body">body 16/24 가능한 시간을 칠하면 모두 되는 시간을 알려줘요.</p>
          <p className="text-label">label 15/22 · 600</p>
          <p className="text-grid">grid 12/16 → 13/18 · 500</p>
          <p className="text-caption text-text-subtle">caption 13/18 · 400</p>
          <p className="text-body font-extrabold">굵기 800 — 로고 워드마크·순위 숫자 전용 (한글 가나다라)</p>
        </div>
      </Section>

      <Section title="간격·반경">
        <div className="flex items-end gap-2">
          {[1, 2, 3, 4, 6, 8, 12, 16].map((n) => (
            <div key={n} className="text-center">
              <div className="bg-accent mx-auto w-4" style={{ height: `calc(var(--s-${n}))` }} />
              <span className="text-caption text-text-subtle">s-{n}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="bg-accent-subtle text-accent-ink text-caption rounded-sm p-4">sm 8</div>
          <div className="bg-accent-subtle text-accent-ink text-caption rounded-md p-4">md 12</div>
          <div className="bg-accent-subtle text-accent-ink text-caption rounded-lg p-4">lg 16</div>
          <div className="bg-accent-subtle text-accent-ink text-caption rounded-xl p-4">xl 24</div>
          <div className="bg-accent-subtle text-accent-ink text-caption rounded-pill px-6 py-4">pill</div>
        </div>
      </Section>
    </main>
  );
}
