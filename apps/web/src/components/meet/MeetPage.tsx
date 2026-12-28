"use client";

// /m/[id] (PRD §5.3). 응답 흐름(SCR-05·06·06b)과 결과(SCR-07). 확정과 총무 관리(W-13) 자리는 안내만 둔다.
import { nameKey, resolveView, toCells, toKeys } from "@lomeone/core";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { useToast } from "@/components/ui/Toast";
import type { ApiError, Meet } from "@/data/api";
import { useDataLayer, useMeetData } from "@/data/hooks";
import { layoutOf } from "@/data/meet-layout";
import { copyText } from "@/lib/clipboard";

import { BottomBar } from "./BottomBar";
import { dateSummary, shareRange } from "./meet-format";
import { NameStep } from "./NameStep";
import { PickStep, type Draft } from "./PickStep";
import { ResultView } from "./ResultView";
import { ShareSheet } from "./ShareSheet";

export const MAX_RESPONSES = 100;

const GONE = {
  not_found: { title: "모임을 찾을 수 없어요", body: "링크 주소가 맞는지 확인해 주세요" },
  expired: { title: "끝난 모임이에요", body: "모임 날짜가 지나 90일 뒤 자동으로 지워졌어요" },
  deleted: { title: "총무가 지운 모임이에요", body: "" },
};

const goneKind = (error?: ApiError) => (error && error.kind in GONE ? (error.kind as keyof typeof GONE) : null);

const EMPTY: Draft = { name: "", yes: new Set(), maybe: new Set() };

export function MeetRoute() {
  const { id } = useParams<{ id: string }>();
  return <MeetPage key={id} id={id} />;
}

export function MeetPage({ id }: { id: string }) {
  const data = useDataLayer();
  const toast = useToast();
  const { meet, responses, error, saving, refresh } = useMeetData(id);

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [step, setStep] = useState<"name" | "pick">("name");
  const [editing, setEditing] = useState(false);
  const [listOnly, setListOnly] = useState(false);
  const [seenError, setSeenError] = useState<ApiError>();

  const write = saving.response;
  const failed = write?.status === "failed" ? write : undefined;
  const failure = failed?.error;

  // 서버가 거절하면 입력하던 화면으로 되돌린다. 입력은 그대로 남긴다 (새로고침 뒤면 보낸 내용에서 되살린다)
  if (failure && failure !== seenError && failed?.item.kind === "response") {
    setSeenError(failure);
    const { body, layout } = failed.item;
    if (!draft.name) {
      setDraft({
        name: body.name,
        yes: new Set(toKeys(layout, body.availability.yes)),
        maybe: new Set(toKeys(layout, body.availability.maybe ?? [])),
      });
    }
    setEditing(true);
    setStep(failure.kind === "name_taken" || failure.kind === "meet_full" ? "name" : "pick");
  }
  // 단계를 옮겼거나 서버가 되돌렸으면 새 제목으로 포커스를 옮긴다 (처음 열 때는 그대로 둔다)
  const focusPending = useRef(false);
  const moveFocus = () => {
    focusPending.current = true;
  };
  const identity = data.storage.identity(id);
  const mine = responses?.responses.find((r) => r.id === identity?.responderId);
  const others = responses?.responses.filter((r) => r.id !== identity?.responderId) ?? [];
  const state = meet?.status === "confirmed" ? "confirmed" : meet?.status === "closed" ? "closed" : "open";
  const view = meet && resolveView({ viewer: meet.viewer, state, hasMyResponse: Boolean(mine) }).view;
  // 거절(meet_full) 뒤에도 다시 읽은 목록만 믿는다: 자리가 나면 바로 다시 보낼 수 있어야 한다
  const full = !mine && (responses?.responses.length ?? 0) >= MAX_RESPONSES;
  const form = state === "open" && (view === "join" || editing);

  // 100명이 차거나 자리가 나면 입력 화면이 통째로 바뀐다. 포커스가 사라졌을 때만 새 제목으로 옮긴다
  const blocked = meet && responses ? form && full : undefined;
  const wasBlocked = useRef<boolean>(undefined);
  useEffect(() => {
    if (blocked === undefined) return;
    if (wasBlocked.current !== undefined && wasBlocked.current !== blocked && document.activeElement === document.body) {
      focusPending.current = true;
    }
    wasBlocked.current = blocked;
  }, [blocked]);
  // 확정·마감·삭제 같은 서버 상태를 바로 읽는다
  useEffect(() => {
    if (!failure) return;
    focusPending.current = true;
    refresh();
  }, [failure, refresh]);
  useEffect(() => {
    const title = focusPending.current && document.querySelector<HTMLElement>("main [data-focus]");
    if (!title) return;
    focusPending.current = false;
    title.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  });

  // 전송이 끝났을 때만 알린다 (낙관적 화면은 이미 바뀌어 있다)
  const sending = useRef(false);
  useEffect(() => {
    if (sending.current && !write) toast("응답을 보냈어요");
    sending.current = write !== undefined && write.status !== "failed";
  }, [write, toast]);

  const gone = goneKind(error) ?? goneKind(failure);
  if (gone) return <Gone {...GONE[gone]} />;
  if (!meet || !responses) {
    if (!error) return <MeetLoading />;
    return (
      <Frame>
        <Banner tone="error" action={<Button size="sm" onClick={refresh}>다시 시도</Button>}>
          모임을 불러오지 못했어요. 연결을 확인해 주세요
        </Banner>
      </Frame>
    );
  }

  const startEdit = () => {
    const layout = layoutOf(meet);
    // 저장에 실패한 것이 있으면 고치던 내용을 덮지 않는다
    if (mine && !failed) {
      setDraft({
        name: mine.name,
        yes: new Set(toKeys(layout, mine.availability.yes)),
        maybe: new Set(toKeys(layout, mine.availability.maybe ?? [])),
      });
    }
    setStep(mine && failure?.kind !== "name_taken" ? "pick" : "name");
    setEditing(true);
    moveFocus();
  };

  const leave = () => {
    if (mine) setEditing(false);
    else setStep("name");
    moveFocus();
  };

  const submit = () => {
    const layout = layoutOf(meet);
    data.submitResponse(meet, {
      name: draft.name,
      yes: toCells(layout, draft.yes),
      maybe: toCells(layout, draft.maybe),
    });
    setEditing(false);
    moveFocus();
  };

  if (form && step === "pick" && !full) {
    return (
      <PickStep
        meet={meet}
        draft={draft}
        onDraft={setDraft}
        others={others}
        editing={Boolean(mine)}
        failure={failure}
        onBack={leave}
        onRename={() => {
          setStep("name");
          moveFocus();
        }}
        onSubmit={submit}
        coach={data.storage}
      />
    );
  }

  if (form && !(full && listOnly)) {
    return (
      <Frame>
        <MeetSummary meet={meet} count={responses.responses.length} />
        <NameStep
          value={draft.name}
          onChange={(name) => setDraft({ ...draft, name })}
          others={others}
          rejected={failed?.item.kind === "response" && failure?.kind === "name_taken" ? nameKey(failed.item.body.name) : undefined}
          full={full}
          notice={failure?.kind === "meet_full" && !full ? "방금은 자리가 없었어요. 다시 보내 주세요" : undefined}
          onShowList={() => setListOnly(true)}
          onNext={() => {
            setStep("pick");
            moveFocus();
          }}
        />
      </Frame>
    );
  }

  const notices = (
    <>
      <MeetSummary meet={meet} count={responses.responses.length} focusable />
      {write && write.status === "retrying" && (
        <Banner tone="error" action={<Button size="sm" onClick={() => data.queue.retry()}>다시 보내기</Button>}>
          연결이 불안정해요. 입력한 내용은 그대로 있어요.
        </Banner>
      )}
      {failed && state === "open" && mine && (
        <Banner tone="error" action={<Button size="sm" onClick={startEdit}>이어서 고치기</Button>}>
          고친 응답을 저장하지 못했어요
        </Banner>
      )}
      {state === "closed" && <Banner tone="warning">응답이 마감됐어요</Banner>}
    </>
  );

  if (state === "confirmed") {
    return (
      <Frame>
        {notices}
        <Section title="시간이 확정된 모임이에요">
          <p className="text-text-muted">응답 수정은 총무에게 요청하세요</p>
        </Section>
      </Frame>
    );
  }

  const share = async () => {
    const url = `${window.location.origin}/m/${meet.id}`;
    if (typeof navigator.share === "function") {
      // 사용자가 공유 창을 닫으면 거절된다. 알릴 것은 없다
      await navigator.share({ title: `로미원 약속 · ${meet.title}`, url }).catch(() => {});
      return;
    }
    toast((await copyText(url)) ? "링크를 복사했어요" : "복사하지 못했어요. 주소창의 주소를 복사해 주세요");
  };

  return (
    <Frame
      wide
      right={
        view !== "admin" && (
          <button type="button" onClick={() => void share()} className="hover:bg-bg-subtle rounded-pill min-h-11 min-w-11 cursor-pointer px-3 text-[14px] font-semibold">
            공유
          </button>
        )
      }
    >
      <ResultView
        meet={meet}
        responses={responses.responses}
        summary={notices}
        actions={view === "admin" && <AdminShare meet={meet} />}
        showCreate={Boolean(mine)}
        onShare={() => void share()}
        footer={
          full && listOnly ? (
            <BottomBar>
              <Button size="lg" block onClick={() => setListOnly(false)}>
                돌아가기
              </Button>
            </BottomBar>
          ) : (
            state === "open" && (
              <BottomBar>
                <Button size="lg" block onClick={startEdit}>
                  {mine ? "내 응답 수정" : view === "admin" ? "나도 응답하기" : "내 응답 남기기"}
                </Button>
              </BottomBar>
            )
          )
        }
      />
    </Frame>
  );
}

/** 이름 입력·결과 자리의 공통 틀 (SCR-05의 축소 헤더) */
function Frame({ children, right, wide }: { children: React.ReactNode; right?: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <header className="bg-bg border-border sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)]">
        <div className={cx("mx-auto flex h-14 items-center justify-between px-(--gutter)", wide ? "max-w-[600px] lg:max-w-[1100px]" : "max-w-[600px]")}>
          <Link href="/" className="inline-flex min-h-11 min-w-11 items-center text-[16px] font-bold">
            로미원
          </Link>
          {right}
        </div>
      </header>
      <main className={cx("mx-auto flex flex-col gap-5 px-(--gutter) pt-6 pb-[calc(var(--bar-h)+56px)] lg:pb-16", wide ? "max-w-[600px] lg:max-w-[1100px]" : "max-w-[600px]")}>
        {children}
      </main>
    </>
  );
}

/** `focusable`: 이 화면의 첫 제목이면 단계를 옮길 때 포커스를 받는다 */
function MeetSummary({ meet, count, focusable }: { meet: Meet; count: number; focusable?: boolean }) {
  return (
    <div>
      <h1 data-focus={focusable || undefined} tabIndex={-1} className="text-h1 mb-1 break-words outline-none">{meet.title}</h1>
      <p className="text-text-muted flex flex-wrap gap-x-3 gap-y-1 text-[14px]">
        <span>{dateSummary(meet)}</span>
        {meet.timeStart && meet.timeEnd && (
          <span>
            {meet.timeStart} ~ {meet.timeEnd}
          </span>
        )}
        <span>{count}명 응답</span>
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-h2">{title}</h2>
      {children}
    </section>
  );
}

/** 만든 직후에는 공유 시트를 바로 연다 (SCR-04) */
function AdminShare({ meet }: { meet: Meet }) {
  const data = useDataLayer();
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).has("created"));
  const button = useRef<HTMLButtonElement>(null);
  // 저절로 연 시트는 돌아갈 곳이 없어, 닫으면 다시 여는 버튼에 포커스를 준다
  const autoOpened = useRef(open);
  useEffect(() => {
    if (open || !autoOpened.current) return;
    autoOpened.current = false;
    button.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    // 새로고침할 때 다시 열리지 않게 표시를 지운다
    if (window.location.search.includes("created")) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const url = `${window.location.origin}/m/${meet.id}`;
  const adminKey = data.storage.adminKey(meet.id);
  return (
    <>
      <Button ref={button} variant="primary" size="lg" block onClick={() => setOpen(true)}>
        공유하기
      </Button>
      <ShareSheet
        open={open}
        onOpenChange={setOpen}
        title={meet.title}
        summary={
          // 이름만 말줄임, 날짜 요약은 줄이지 않는다 (DESIGN-SPEC §3-3)
          <span className="flex min-w-0 gap-1 text-[14px] leading-[20px]">
            <b className="truncate">{meet.title}</b>
            <span className="flex-none">· {shareRange(meet)}</span>
          </span>
        }
        url={url}
        adminUrl={`${url}?k=${adminKey}`}
        persistent={data.storage.persistent}
      />
    </>
  );
}

function Gone({ title, body }: { title: string; body: string }) {
  return (
    <Frame>
      <Section title={title}>{body && <p className="text-text-muted">{body}</p>}</Section>
      <Link href="/meet/new" className="bg-accent text-accent-fg rounded-lg grid min-h-[52px] place-items-center font-semibold">
        새 약속 만들기
      </Link>
    </Frame>
  );
}

export function MeetLoading() {
  return (
    <Frame>
      <p className="sr-only" role="status">
        모임을 불러오는 중이에요
      </p>
      <div aria-hidden="true" className="flex animate-pulse flex-col gap-3 motion-reduce:animate-none">
        <div className="bg-bg-subtle rounded-md h-8 w-1/2" />
        <div className="bg-bg-subtle rounded-md h-5 w-3/4" />
        <div className="bg-bg-subtle rounded-lg h-40" />
      </div>
    </Frame>
  );
}
