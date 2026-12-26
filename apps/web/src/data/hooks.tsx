"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import useSWR, { useSWRConfig } from "swr";

import type { ApiError, Meet, ResponseList } from "./api";
import { createDataLayer, meetKey, responsesKey, type DataLayer } from "./data-layer";
import { overlayMeet, overlayResponses } from "./overlay";
import { slotKey, type WriteState } from "./write-queue";

const POLL_MS = 7000;

const Context = createContext<DataLayer | null>(null);

/** 모임 화면을 감싼다. SWR은 탭이 숨으면 폴링을 멈춘다 (DEV-3) */
export function DataProvider({ children, layer }: { children: React.ReactNode; layer?: DataLayer }) {
  const [data] = useState(
    () => layer ?? createDataLayer({ baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || "/v1" }),
  );
  const { mutate } = useSWRConfig();

  useEffect(() => {
    data.connect({
      setMeet: (meet) =>
        void mutate((key) => Array.isArray(key) && key[0] === "meet" && key[1] === meet.id, meet, {
          revalidate: false,
        }),
      updateResponses: (meetId, update) =>
        void mutate<ResponseList>(responsesKey(meetId), (list) => list && update(list), { revalidate: false }),
    });
  }, [data, mutate]);

  useEffect(() => {
    data.restore();
    const retry = () => data.queue.retry();
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [data]);

  return <Context.Provider value={data}>{children}</Context.Provider>;
}

export function useDataLayer(): DataLayer {
  const data = useContext(Context);
  if (!data) throw new Error("DataProvider가 필요해요");
  return data;
}

function usePolled<T>(key: readonly unknown[], fetcher: () => Promise<T>) {
  const [stopped, setStopped] = useState(false);
  const result = useSWR<T, ApiError>(key, fetcher, {
    refreshInterval: stopped ? 0 : POLL_MS,
    shouldRetryOnError: (error: ApiError) => error.retryable,
  });
  // 만료·삭제·없음은 다시 물어도 같으니 폴링을 멈춘다
  const permanent = result.error ? !result.error.retryable : false;
  if (permanent !== stopped) setStopped(permanent);
  return result;
}

export interface MeetData {
  /** 처음 불러오기 전에는 없다. 항상 meet.layoutRev === responses.layoutRev 인 쌍이다 */
  meet?: Meet;
  responses?: ResponseList;
  error?: ApiError;
  /** 내 응답·확정의 전송 상태 */
  saving: { response?: WriteState; confirmation?: WriteState };
}

export function useMeetData(id: string): MeetData {
  const data = useDataLayer();
  const adminKey = data.storage.adminKey(id);
  const meet = usePolled(meetKey(id, adminKey), () => data.api.getMeet(id, adminKey));
  const list = usePolled(responsesKey(id), () => data.api.listResponses(id));
  const writes = useSyncExternalStore(data.queue.subscribe, data.queue.snapshot, data.queue.snapshot);

  // 레이아웃이 다른 두 값을 섞지 않는다 (openapi layoutRev 규칙): 맞는 쌍이 올 때까지 직전 쌍을 보여 준다
  const [pair, setPair] = useState<{ meet: Meet; list: ResponseList }>();
  const meetRev = meet.data?.layoutRev;
  const listRev = list.data?.layoutRev;
  if (meet.data && list.data && meetRev === listRev && (pair?.meet !== meet.data || pair.list !== list.data)) {
    setPair({ meet: meet.data, list: list.data });
  }

  const reloadMeet = meet.mutate;
  const reloadList = list.mutate;
  useEffect(() => {
    if (meetRev === undefined || listRev === undefined || meetRev === listRev) return;
    void (meetRev < listRev ? reloadMeet() : reloadList());
  }, [meetRev, listRev, reloadMeet, reloadList]);

  const saving = {
    response: writes.get(slotKey(id, "response")),
    confirmation: writes.get(slotKey(id, "confirmation")),
  };
  const current = pair?.meet.id === id ? pair : undefined;
  return {
    meet: current && overlayMeet(current.meet, saving.confirmation),
    responses: current && overlayResponses(current.meet, current.list, saving.response),
    error: meet.error ?? list.error,
    saving,
  };
}
