// C-31 SubmitBar: 모바일은 화면 아래 고정, ≥1024px에서는 흐름 안으로
export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-surface border-border fixed inset-x-0 bottom-0 z-30 border-t px-(--gutter) pt-[10px] pb-[calc(10px+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
      <div className="mx-auto flex max-w-[560px] flex-col gap-1">{children}</div>
    </div>
  );
}
