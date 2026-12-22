import type { TimeWindow } from './use-event-layout';

/** 분 단위 스냅의 기본값 */
const DEFAULT_SNAP = 15;

/** computeTimeDrop의 입력. 날짜 키는 DOM에서 못 읽었을 수 있어 null을 허용한다 */
export interface TimeDropInput {
  /** 드래그가 시작된 컬럼의 날짜. 못 읽었으면 null */
  grabDateKey: string | null;
  /** 잡은 순간 포인터가 가리킨 분(자정 기준, 잡은 컬럼 안에서) */
  grabPointerMin: number;
  /** 지금 포인터 아래 컬럼의 날짜. 못 읽었으면 null */
  dropDateKey: string | null;
  /** 지금 포인터가 가리키는 분(자정 기준, 그 컬럼 안에서) */
  dropPointerMin: number;
  /** 일정의 시작 분 — 일정 '자신의 시작일' 기준이다. 조각 드래그에서 시간창 밖일 수 있다 */
  origStartMin: number;
  win: TimeWindow;
  /** 분 단위 스냅. 기본 15 */
  snap?: number;
}

export interface TimeDrop {
  /** 일정의 시작일을 며칠 옮길지 */
  dayDelta: number;
  /** 놓일 시작 분(해당 컬럼의 하루 안) */
  startMin: number;
  /** startMin − origStartMin */
  deltaMin: number;
}

/**
 * 시간 그리드 드래그의 "놓기" 계산을 DOM에서 떼어낸 순수 함수.
 * 월 뷰가 이미 쓰는 Model A(이동량 = 놓은 날 − 잡은 날, use-calendar-dnd.ts의 startMonthDrag 참고)를
 * 시간 그리드로 옮긴 것 — "잡은 조각"이 아니라 일정의 시작일을 기준으로 이동량을 재던 기존 버그를 피한다.
 */
export function computeTimeDrop(input: TimeDropInput): TimeDrop {
  const { grabDateKey, grabPointerMin, dropDateKey, dropPointerMin, origStartMin, win, snap = DEFAULT_SNAP } = input;

  // 잡은 순간, 포인터가 일정의 시작 분보다 얼마나 아래였는지 — 드롭 때도 같은 간격을 유지한다
  const grabOffsetMin = grabPointerMin - origStartMin;
  const raw = dropPointerMin - grabOffsetMin;
  const startMin = clamp(Math.round(raw / snap) * snap, win.start, win.end - snap);

  // 둘 중 하나라도 못 읽었으면(null) 날짜는 옮기지 않는다 — 추측보다 안전하다
  const dayDelta = grabDateKey !== null && dropDateKey !== null ? dayDeltaBetween(grabDateKey, dropDateKey) : 0;

  return { dayDelta, startMin, deltaMin: startMin - origStartMin };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const MS_PER_DAY = 86400000;

/** 'YYYY-MM-DD' 두 개의 날짜 차이(일). UTC 에폭으로 계산해 DST 전환일에도 하루가 깎이지 않는다 */
export function dayDeltaBetween(fromKey: string, toKey: string): number {
  return (toUtcDayMs(toKey) - toUtcDayMs(fromKey)) / MS_PER_DAY;
}

function toUtcDayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
