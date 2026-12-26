// 아직 서버가 확인하지 않은 쓰기를 서버 값 위에 덧칠한다. 폴링 결과를 막지 않아도 화면이 되돌아가지 않는다.
import { remapCells } from "@lomeone/core";

import type { Meet, ResponseList } from "./api";
import { layoutOf } from "./meet-layout";
import type { WriteState } from "./write-queue";

const applied = (state: WriteState | undefined) => (state && state.status !== "failed" ? state.item : null);

export function overlayMeet(meet: Meet, state: WriteState | undefined): Meet {
  const item = applied(state);
  if (item?.kind === "unconfirm") {
    const closed = meet.deadline && Date.parse(meet.deadline) <= Date.parse(item.savedAt);
    return { ...meet, status: closed ? "closed" : "open", confirmation: null };
  }
  if (item?.kind !== "confirm") return meet;
  const { startTime = null, endTime = null } = item.body;
  const cells =
    item.body.layoutRev === meet.layoutRev
      ? item.body.cells
      : remapCells(item.layout, layoutOf(meet), item.body.cells).cells;
  const previous = meet.confirmation ? { cells: meet.confirmation.cells } : null;
  return { ...meet, status: "confirmed", confirmation: { cells, startTime, endTime, previous } };
}

export function overlayResponses(meet: Meet, list: ResponseList, state: WriteState | undefined): ResponseList {
  const item = applied(state);
  if (item?.kind !== "response") return list;
  const move = (cells: number[]) =>
    item.body.layoutRev === list.layoutRev ? cells : remapCells(item.layout, layoutOf(meet), cells).cells;
  const { yes, maybe } = item.body.availability;
  const before = list.responses.find((r) => r.id === item.responderId);
  const mine = {
    id: item.responderId,
    name: item.body.name,
    availability: { yes: move(yes), ...(maybe && { maybe: move(maybe) }) },
    createdAt: before?.createdAt ?? item.savedAt,
    updatedAt: item.savedAt,
  };
  return {
    ...list,
    responses: before
      ? list.responses.map((r) => (r.id === mine.id ? mine : r))
      : [...list.responses, mine],
  };
}
