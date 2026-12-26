"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Chip, ToggleChip } from "@/components/ui/Chip";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";
import { ToastProvider, useToast } from "@/components/ui/Toast";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-h2 mb-3">{title}</h2>
      {children}
    </section>
  );
}

function Demo() {
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
  const [name, setName] = useState("민수");
  const [pressed, setPressed] = useState("1시간");

  return (
    <main className="mx-auto max-w-[560px] px-(--gutter) pt-8 pb-[120px]">
      <h1 className="text-h1">공통 UI</h1>

      <Section title="시트·토스트">
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setSheet(true)}>시트 열기</Button>
          <Button onClick={() => toast("링크를 복사했어요")}>토스트</Button>
          <Button onClick={() => toast("확정을 취소했어요", { action: { label: "알리기", onClick: () => {} } })}>
            액션 토스트
          </Button>
        </div>
      </Section>

      <Section title="버튼">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">주 버튼</Button>
          <Button>보조</Button>
          <Button variant="ghost">고스트</Button>
          <Button variant="danger">삭제</Button>
          <Button variant="kakao">카카오톡으로 보내기</Button>
          <Button variant="primary" disabled>
            비활성
          </Button>
          <Button variant="primary" loading>
            저장하는 중
          </Button>
        </div>
        <Button variant="primary" size="lg" block className="mt-3">
          큰 버튼 (52px)
        </Button>
      </Section>

      <Section title="입력">
        <div className="flex flex-col gap-4">
          <TextField
            label="모임 이름"
            optional
            placeholder="우리 모임"
            hint="비우면 ‘우리 모임’이 돼요"
            counter={{ count: 0, max: 40 }}
          />
          <TextField label="이름" value={name} onChange={(e) => setName(e.target.value)} error="이미 있는 이름이에요" />
          <TextField label="비활성" defaultValue="고칠 수 없어요" disabled />
        </div>
      </Section>

      <Section title="칩·배지">
        <div className="flex flex-wrap gap-2">
          {["30분", "1시간", "2시간"].map((label) => (
            <ToggleChip key={label} pressed={pressed === label} onClick={() => setPressed(label)}>
              {label}
            </ToggleChip>
          ))}
          <Chip>민수</Chip>
          <Chip>이름이 아주아주 긴 응답자입니다</Chip>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="progress">진행 중</Badge>
          <Badge tone="confirmed">확정</Badge>
          <Badge tone="expired">만료</Badge>
          <Badge tone="admin">총무</Badge>
        </div>
      </Section>

      <Section title="배너">
        <div className="flex flex-col gap-3">
          <Banner>응답 3명이 모였어요</Banner>
          <Banner tone="warning">응답 마감이 1시간 남았어요</Banner>
          <Banner tone="error" action={<Button size="sm">다시 시도</Button>}>
            저장하지 못했어요
          </Banner>
        </div>
      </Section>

      <Sheet open={sheet} onOpenChange={setSheet} title="모임을 삭제할까요?" description="응답도 모두 지워지고 되돌릴 수 없어요.">
        <Button size="lg" block onClick={() => toast("링크를 복사했어요", { action: { label: "알리기", onClick: () => {} } })}>
          시트 안에서 액션 토스트
        </Button>
        <Button variant="danger" size="lg" block onClick={() => setSheet(false)}>
          삭제하기
        </Button>
        <Button size="lg" block onClick={() => setSheet(false)}>
          취소
        </Button>
      </Sheet>
    </main>
  );
}

export function UiDemo() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  );
}
