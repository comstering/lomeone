import type { Respondent } from "./types";
import { MAX_RECOMMENDATIONS } from "./recommend";

export interface DateScore {
  dateIndex: number;
  yes: number;
  maybe: number;
  /** 돼요 1 + 애매 0.5 */
  score: number;
  yesIds: string[];
  maybeIds: string[];
  /** "안 돼요"(응답 안 한 칸 포함) */
  noIds: string[];
}

export interface DateRecommendation extends DateScore {
  /** 점수 기준 공동 순위 */
  rank: number;
}

/** 날짜만 모드: 격자 인덱스 = 날짜 인덱스(slotsPerDay = 1). 날짜마다 돼요/애매/안돼요를 센다. */
export function scoreDates(dayCount: number, respondents: readonly Respondent[]): DateScore[] {
  return Array.from({ length: dayCount }, (_, dateIndex): DateScore => {
    const yesIds: string[] = [];
    const maybeIds: string[] = [];
    const noIds: string[] = [];
    for (const r of respondents) {
      if (r.availability.yes.includes(dateIndex)) yesIds.push(r.id);
      else if (r.availability.maybe?.includes(dateIndex)) maybeIds.push(r.id);
      else noIds.push(r.id);
    }
    return {
      dateIndex,
      yes: yesIds.length,
      maybe: maybeIds.length,
      score: yesIds.length + maybeIds.length * 0.5,
      yesIds,
      maybeIds,
      noIds,
    };
  });
}

/**
 * 점수 ↓ → 돼요 수 ↓ → 이른 날짜 순으로 최대 3개 (R-04-8).
 * 점수 0인 날(아무도 안 되는 날)은 추천하지 않는다.
 */
export function recommendDateOnly(dayCount: number, respondents: readonly Respondent[]): DateRecommendation[] {
  const picked = scoreDates(dayCount, respondents)
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score || b.yes - a.yes || a.dateIndex - b.dateIndex)
    .slice(0, MAX_RECOMMENDATIONS);
  return picked.map((d) => ({ ...d, rank: 1 + picked.filter((o) => o.score > d.score).length }));
}
