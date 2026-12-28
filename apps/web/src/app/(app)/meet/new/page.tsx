import type { Metadata } from "next";
import Link from "next/link";

import { NewMeet } from "./NewMeet";

export const metadata: Metadata = {
  title: "약속 만들기 — 로미원",
};

export default function NewMeetPage() {
  return (
    <>
      <header className="bg-bg border-border sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-[560px] items-center gap-3 px-2">
          <Link href="/" aria-label="뒤로" className="hover:bg-bg-subtle rounded-pill grid size-11 place-items-center text-[22px]">
            ←
          </Link>
          <h1 className="text-[16px] font-bold">약속 만들기</h1>
        </div>
      </header>
      <main className="mx-auto max-w-[560px] px-(--gutter) pt-2 lg:pt-6 pb-[calc(var(--bar-h)+40px)] lg:pb-16">
        <NewMeet />
      </main>
    </>
  );
}
