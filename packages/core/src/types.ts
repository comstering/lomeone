// 격자·응답자 타입. API 응답(openapi.yaml)과 모양이 같지만 core는 api 패키지에 의존하지 않는다.

/** 날짜(또는 요일) 수 × 하루 슬롯 수. 날짜만 모드는 slotsPerDay = 1. */
export interface Grid {
  dayCount: number;
  slotsPerDay: number;
}

/** 격자 인덱스의 배열. `cell = dateIndex * slotsPerDay + slotIndex` */
export interface Availability {
  yes: readonly number[];
  /** 날짜만 모드의 "애매". */
  maybe?: readonly number[];
}

export interface Respondent {
  id: string;
  name: string;
  availability: Availability;
}
