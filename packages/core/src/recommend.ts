import { availabilityByCell } from "./heatmap";
import type { Grid, Respondent } from "./types";

export const MAX_RECOMMENDATIONS = 3;

export interface Candidate {
  dateIndex: number;
  /** 시작 슬롯 (포함) */
  startSlot: number;
  /** 끝 슬롯 (미포함) */
  endSlot: number;
  slotCount: number;
  /** 이 구간 내내 가능한 사람 수 */
  count: number;
  availableIds: string[];
  /** 이 구간에 안 되는 사람 ("민수 빠짐") */
  missingIds: string[];
  /** 인원 기준 공동 순위 (1·1·3) */
  rank: number;
}

export interface Recommendation {
  candidates: Candidate[];
  /** 최소 길이 필터로는 2명 이상 겹치는 구간이 없어 30분 단위로 낮춘 경우 (캡션 노출용) */
  fellBack: boolean;
}

function isSuperset(superset: ReadonlySet<number> | undefined, subset: ReadonlySet<number>): boolean {
  if (!superset) return false;
  for (const x of subset) if (!superset.has(x)) return false;
  return true;
}

/**
 * 같은 사람 집합이 유지되는 최대 연속 구간을 후보로 삼아
 * 인원 ↓ → 연속 길이 ↓ → 이른 날짜 → 이른 시작 순으로 정렬하고,
 * 같은 날 30분 칸을 하나라도 공유하는 후보는 순위 높은 쪽만 남긴 뒤(맞닿은 구간은 겹침 아님)
 * 최대 3개를 공동 순위(1·1·3)와 함께 돌려준다. (PRD R-04-2 v1.2, 시안 m.html candidates())
 *
 * 요일 모드는 dayCount = 선택한 요일 수로 같은 함수를 쓴다.
 */
export function recommend(grid: Grid, respondents: readonly Respondent[], minSlots: number): Candidate[] {
  if (!Number.isInteger(minSlots) || minSlots < 1) {
    throw new RangeError(`minSlots는 1 이상의 정수여야 해요: ${minSlots}`);
  }
  const { dayCount, slotsPerDay } = grid;
  const byCell = availabilityByCell(grid, respondents).map((members) => new Set(members));
  const cellAt = (day: number, slot: number) => byCell[day * slotsPerDay + slot];

  const found: Omit<Candidate, "rank">[] = [];
  for (let day = 0; day < dayCount; day++) {
    for (let start = 0; start < slotsPerDay; start++) {
      let people = new Set(respondents.keys());
      for (let end = start; end < slotsPerDay; end++) {
        const here = cellAt(day, end);
        people = new Set([...people].filter((p) => here?.has(p)));
        if (people.size === 0) break;
        const length = end - start + 1;
        const extendable =
          (start > 0 && isSuperset(cellAt(day, start - 1), people)) ||
          (end + 1 < slotsPerDay && isSuperset(cellAt(day, end + 1), people));
        if (length < minSlots || extendable) continue;
        const inside = [...people].sort((a, b) => a - b);
        found.push({
          dateIndex: day,
          startSlot: start,
          endSlot: end + 1,
          slotCount: length,
          count: inside.length,
          availableIds: inside.flatMap((i) => respondents[i]?.id ?? []),
          missingIds: respondents.flatMap((r, i) => (people.has(i) ? [] : [r.id])),
        });
      }
    }
  }

  found.sort(
    (a, b) => b.count - a.count || b.slotCount - a.slotCount || a.dateIndex - b.dateIndex || a.startSlot - b.startSlot,
  );

  const picked: Omit<Candidate, "rank">[] = [];
  for (const c of found) {
    if (picked.length >= MAX_RECOMMENDATIONS) break;
    const overlaps = picked.some(
      (p) => p.dateIndex === c.dateIndex && p.startSlot < c.endSlot && c.startSlot < p.endSlot,
    );
    if (!overlaps) picked.push(c);
  }
  return picked.map((c) => ({ ...c, rank: 1 + picked.filter((o) => o.count > c.count).length }));
}

/**
 * 최소 길이 필터를 적용하되, 1시간 이상 필터에서 2명 이상 겹치는 구간이 없으면
 * 30분 단위로 낮춰 다시 계산한다 (R-04-5). 응답자가 1명이면 낮추지 않는다.
 */
export function recommendWithFallback(
  grid: Grid,
  respondents: readonly Respondent[],
  minSlots: number,
): Recommendation {
  const first = recommend(grid, respondents, minSlots);
  if (respondents.length > 1 && minSlots > 1 && !first.some((c) => c.count >= 2)) {
    return { candidates: recommend(grid, respondents, 1), fellBack: true };
  }
  return { candidates: first, fellBack: false };
}
