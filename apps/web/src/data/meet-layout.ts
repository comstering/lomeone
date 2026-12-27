import type { Layout } from "@lomeone/core";

import type { Meet } from "./api";

export function layoutOf(meet: Meet): Layout {
  return {
    days: (meet.mode === "weekday" ? meet.weekdays : meet.dates) ?? [],
    time:
      meet.mode === "date_only" || !meet.timeStart || !meet.timeEnd
        ? null
        : { start: meet.timeStart, end: meet.timeEnd },
  };
}
