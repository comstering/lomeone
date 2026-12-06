import type { Grid, Respondent } from "./types";

export const HEAT_LEVELS = 5;

export interface HeatCell {
  /** 가능한 사람 수 */
  count: number;
  /** 0(아무도 없음) ~ 5(전원 직전·전원). `ceil(count / total * 5)` */
  level: number;
  /** 응답자가 1명 이상이고 전원이 가능한 칸 (색 외 별도 표시) */
  all: boolean;
  /** 가능한 응답자 id (입력 순서) */
  availableIds: string[];
}

export interface Heatmap {
  total: number;
  /** 길이 = dayCount * slotsPerDay */
  cells: HeatCell[];
}

function cellCount(grid: Grid): number {
  return grid.dayCount * grid.slotsPerDay;
}

/** 칸마다 가능한 응답자의 인덱스(입력 배열 기준). 범위 밖 칸은 무시한다. */
export function availabilityByCell(grid: Grid, respondents: readonly Respondent[]): number[][] {
  const size = cellCount(grid);
  const byCell: number[][] = Array.from({ length: size }, () => []);
  respondents.forEach((r, idx) => {
    for (const cell of new Set(r.availability.yes)) {
      if (Number.isInteger(cell) && cell >= 0 && cell < size) byCell[cell]?.push(idx);
    }
  });
  return byCell;
}

export function buildHeatmap(grid: Grid, respondents: readonly Respondent[]): Heatmap {
  const total = respondents.length;
  const cells = availabilityByCell(grid, respondents).map((members): HeatCell => {
    const count = members.length;
    return {
      count,
      level: count === 0 || total === 0 ? 0 : Math.ceil((count / total) * HEAT_LEVELS),
      all: total > 0 && count === total,
      availableIds: members.flatMap((i) => {
        const r = respondents[i];
        return r ? [r.id] : [];
      }),
    };
  });
  return { total, cells };
}
