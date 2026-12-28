"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { cx } from "./cx";
import "./ui.css";

// C-14 (시안 `.toast`). 3초, 액션이 있으면 6초 (DESIGN-SPEC §8-19). 한 번에 하나만 보인다
export interface ToastOptions {
  action?: { label: string; onClick: () => void };
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
}

const Context = createContext<((message: string, options?: ToastOptions) => void) | null>(null);

export function useToast() {
  const show = useContext(Context);
  if (!show) throw new Error("ToastProvider가 필요해요");
  return show;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  // 액션에 포커스·마우스가 올라가 있는 동안은 사라지지 않는다. 한쪽이 빠져도 다른 쪽이 남으면 유지
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;

  const show = useCallback((message: string, options?: ToastOptions) => {
    setHovered(false);
    setFocused(false);
    setToast((prev) => ({ ...options, message, id: (prev?.id ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => setToast(null), toast.action ? 6000 : 3000);
    return () => clearTimeout(timer);
  }, [toast, held]);

  const action = toast?.action;

  return (
    <Context.Provider value={show}>
      {children}
      {/* 라이브 리전은 항상 있어야 스크린리더가 새 문구를 읽는다 */}
      {/* aria-live 속성이 있어야 시트가 열려 있어도 Radix가 이 영역을 aria-hidden 하지 않는다 */}
      <div role="status" aria-live="polite" className="ui-toast-region">
        {toast && (
          <div
            key={toast.id}
            className={cx(
              "ui-toast bg-text text-bg rounded-pill shadow-sheet text-[14px] leading-[20px] font-semibold",
              action ? "pointer-events-auto flex w-max items-center gap-3 p-[6px] pl-[18px] text-left" : "px-[18px] py-3 text-center",
            )}
            onPointerEnter={action && (() => setHovered(true))}
            onPointerLeave={action && (() => setHovered(false))}
            onFocus={action && (() => setFocused(true))}
            onBlur={action && (() => setFocused(false))}
          >
            <span>{toast.message}</span>
            {action && (
              <button
                type="button"
                className="bg-toast-act-bg text-toast-act-fg text-caption rounded-pill min-h-11 min-w-11 cursor-pointer px-[14px] font-bold whitespace-nowrap"
                onClick={() => {
                  setToast(null);
                  action.onClick();
                }}
              >
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
