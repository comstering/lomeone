"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";

// C-12 (SCR-04). 카카오 공유와 미리보기 썸네일은 W-16
const never = () => () => {};
const canShare = () => typeof navigator.share === "function";

export function ShareSheet({
  open,
  onOpenChange,
  summary,
  title,
  url,
  adminUrl,
  persistent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: React.ReactNode;
  title: string;
  url: string;
  adminUrl: string;
  /** 총무 키가 이 기기에 저장됐는지 */
  persistent: boolean;
}) {
  const toast = useToast();
  const share = useSyncExternalStore(never, canShare, () => false);
  const [copied, setCopied] = useState<"link" | "admin">();
  /** 복사가 안 되는 환경에서 직접 고를 수 있게 보여 준다 */
  const [manual, setManual] = useState<string>();
  const manualBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    manualBox.current?.scrollIntoView?.({ block: "nearest" });
  }, [manual]);

  const copy = async (kind: "link" | "admin", text: string, message: string) => {
    if (!(await copyText(text))) {
      // 토스트 대신 주소칸을 보여 준다
      setManual(text);
      return;
    }
    setManual(undefined);
    setCopied(kind);
    toast(message);
    setTimeout(() => setCopied((c) => (c === kind ? undefined : c)), 2000);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="링크가 만들어졌어요" description={summary} tall>
      <Button variant="primary" size="lg" block onClick={() => void copy("link", url, "링크를 복사했어요")}>
        {copied === "link" ? "복사됨 ✓" : "링크 복사"}
      </Button>
      {share && (
        <Button
          block
          // 사용자가 공유 창을 닫으면 거절된다. 알릴 것은 없다
          onClick={() => void navigator.share({ title: `로미원 약속 · ${title}`, url }).catch(() => {})}
        >
          다른 앱
        </Button>
      )}

      <div className="border-border-strong bg-bg-subtle rounded-md flex flex-col gap-2 border border-dashed p-3">
        <h3 className="text-label">🔑 총무 링크도 챙겨 두세요</h3>
        <p className="text-caption text-text-muted">다른 폰·PC에서도 확정하고 관리할 수 있는 링크예요</p>
        {!persistent && <Banner tone="warning">이 브라우저에는 저장할 수 없어요. 총무 링크를 꼭 복사해 두세요</Banner>}
        <Button block onClick={() => void copy("admin", adminUrl, "총무 링크를 복사했어요")}>
          {copied === "admin" ? "복사됨 ✓" : "총무 링크 복사"}
        </Button>
        <p className="text-caption text-warning">이 링크는 단톡방에 올리지 마세요</p>
      </div>

      {manual && (
        <div ref={manualBox} className="flex flex-col gap-2">
          <p role="alert" className="text-caption text-danger font-medium">
            복사하지 못했어요. 주소를 길게 눌러 복사해 주세요
          </p>
          <input
            readOnly
            aria-label="복사할 주소"
            value={manual}
            onFocus={(e) => e.target.select()}
            className="bg-surface border-border-strong rounded-md min-h-[48px] w-full border px-4 text-[16px]"
          />
        </div>
      )}
      <Button variant="ghost" block onClick={() => onOpenChange(false)}>
        닫기
      </Button>
    </Sheet>
  );
}
