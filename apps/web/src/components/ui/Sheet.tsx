"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRef } from "react";

import { cx } from "./cx";
import "./ui.css";

// C-15: 모바일은 하단 시트, ≥768px는 가운데 모달 440px. 포커스 트랩·배경 비활성은 Radix (DEV-11)
export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  tall?: boolean;
  children?: React.ReactNode;
}

export function Sheet({ open, onOpenChange, title, description, tall, children }: SheetProps) {
  const content = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-scrim" />
        <Dialog.Content
          ref={content}
          className={cx("ui-sheet bg-surface-raised shadow-sheet", tall && "ui-sheet-tall")}
          {...(description ? {} : { "aria-describedby": undefined })}
          // 토스트를 누르는 것은 시트 바깥 클릭이 아니다. 판정 시점에는 토스트가 DOM에서 빠졌을 수 있어 .ui-toast도 본다
          onInteractOutside={(event) => {
            if ((event.target as Element).closest(".ui-toast, .ui-toast-region")) event.preventDefault();
          }}
          // 첫 버튼이 아니라 시트 자체에 포커스 (DESIGN-SPEC §7-1)
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            opener.current = document.activeElement as HTMLElement | null;
            content.current?.focus({ preventScroll: true });
          }}
          // Dialog.Trigger 없이 열기 때문에 열었던 요소로 직접 돌려보낸다
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus({ preventScroll: true });
          }}
        >
          <div aria-hidden="true" className="ui-handle bg-border-strong rounded-pill mx-auto mb-4 h-1 w-10 opacity-60" />
          <Dialog.Title className="text-h2">{title}</Dialog.Title>
          {description && <Dialog.Description className="text-body text-text-muted mt-2">{description}</Dialog.Description>}
          {children && <div className="mt-4 flex flex-col gap-3">{children}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
