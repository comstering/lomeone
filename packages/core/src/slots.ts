// 슬롯 격자 좌표 (openapi.yaml 상단 설명과 같은 규칙).
// cell = dateIndex * slotsPerDay + slotIndex

export const SLOT_MINUTES = 30;

/** "HH:mm" → 자정 기준 분. "24:00"은 1440. */
export function parseTime(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) {
    throw new RangeError(`잘못된 시각: ${hhmm}`);
  }
  return h * 60 + m;
}

/** 하루의 슬롯 수. 날짜만 모드는 1. */
export function slotsPerDay(timeStart: string, timeEnd: string): number {
  const span = parseTime(timeEnd) - parseTime(timeStart);
  if (span <= 0 || span % SLOT_MINUTES !== 0) {
    throw new RangeError(`시간 범위가 30분 단위의 양수가 아니에요: ${timeStart}~${timeEnd}`);
  }
  return span / SLOT_MINUTES;
}

export function toCell(dateIndex: number, slotIndex: number, perDay: number): number {
  return dateIndex * perDay + slotIndex;
}

export function fromCell(cell: number, perDay: number): { dateIndex: number; slotIndex: number } {
  return { dateIndex: Math.floor(cell / perDay), slotIndex: cell % perDay };
}

/** 정렬·중복 제거한 전송용 배열 (API의 availability.yes/maybe). */
export function encodeCells(cells: Iterable<number>): number[] {
  return [...new Set(cells)].sort((a, b) => a - b);
}
