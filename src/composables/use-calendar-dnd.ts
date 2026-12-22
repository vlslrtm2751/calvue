import type { CalEvent } from '../types';
import type { TimeWindow } from './use-event-layout';
import { FULL_DAY_WINDOW } from './use-event-layout';
import { isTouch } from './use-cal-device';
import { computeTimeDrop } from './use-time-drop';
import type { Dayjs } from 'dayjs';
import { reactive } from 'vue';

interface DragGhostState {
  active: boolean;
  event: CalEvent | null;
  x: number;
  y: number;
  width: number;
}
const ghost = reactive<DragGhostState>({ active: false, event: null, x: 0, y: 0, width: 160 });
export function useDragGhost() {
  return ghost;
}

interface DragTimePreview {
  active: boolean;
  dateKey: string | null;
  startMin: number;
  durationMin: number;
  event: CalEvent | null;
}
const timePreview = reactive<DragTimePreview>({
  active: false,
  dateKey: null,
  startMin: 0,
  durationMin: 60,
  event: null
});
export function useDragPreview() {
  return timePreview;
}

export function useCalendarDnd(
  onDrop: (ev: CalEvent, deltaDays: number, deltaMinutes: number) => void,
  isEnabled: () => boolean = () => true,
  onResize?: (ev: CalEvent, start: Dayjs, end: Dayjs) => void,
  /** 시간 그리드가 그리는 시간대(자정 기준 분) — 포인터 위치를 시각으로 바꿀 때 쓴다 */
  timeWindow: () => TimeWindow = () => FULL_DAY_WINDOW
) {
  const draggingKey = ref<string | null>(null);
  const resizingKey = ref<string | null>(null);
  const hoverDate = ref<string | null>(null);
  // inclusive day range (ms) the dragged event would occupy at the current drop position
  const dropPreview = ref<{ startMs: number; endMs: number } | null>(null);
  const didDrag = ref<boolean>(false);

  function startMonthDrag(ev: CalEvent, e: PointerEvent): void {
    if (!isEnabled()) return;
    if (!ev.editable) return;
    if (isTouch()) return; // mobile: defer to swipe-nav; edit via tap
    const el = e.currentTarget as HTMLElement | null;
    try {
      el?.setPointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }
    const rect = el?.getBoundingClientRect();
    const grabDx = rect ? e.clientX - rect.left : 0;
    const grabDy = rect ? e.clientY - rect.top : 0;
    const ghostW = rect?.width ?? 160;

    const downX = e.clientX;
    const downY = e.clientY;
    // Model A (grab-aware): anchor the shift on the day under the pointer at grab time,
    // so the grabbed day lands on the drop target (duration preserved). Falls back to the
    // event's start day if the grab point isn't over a day cell.
    const grabCell = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((el) => el.closest<HTMLElement>('[data-cal-date]'))
      .find((c): c is HTMLElement => !!c);
    const grabDate = grabCell?.dataset.calDate ? dayjs(grabCell.dataset.calDate) : ev.start;
    let started = false;

    const onMove = (me: PointerEvent): void => {
      if (!started) {
        if (Math.hypot(me.clientX - downX, me.clientY - downY) < 8) return;
        started = true;
        draggingKey.value = ev.key;
        ghost.active = true;
        ghost.event = ev;
        ghost.width = ghostW;
      }
      ghost.x = me.clientX - grabDx;
      ghost.y = me.clientY - grabDy;
      const targetEl = document.elementFromPoint(me.clientX, me.clientY) as HTMLElement | null;
      const cell = targetEl?.closest<HTMLElement>('[data-cal-date]');
      hoverDate.value = cell?.dataset.calDate ?? null;
      if (hoverDate.value) {
        // shift the event's whole span by (drop − grab); highlight those cells (model A)
        const delta = dayjs(hoverDate.value).startOf('day').diff(grabDate.startOf('day'), 'day');
        dropPreview.value = {
          startMs: ev.start.startOf('day').add(delta, 'day').valueOf(),
          endMs: ev.end.subtract(1, 'millisecond').startOf('day').add(delta, 'day').valueOf()
        };
      } else {
        dropPreview.value = null;
      }
    };
    const ac = new AbortController();
    const reset = (): void => {
      draggingKey.value = null;
      hoverDate.value = null;
      dropPreview.value = null;
      ghost.active = false;
      ghost.event = null;
    };
    const onUp = (): void => {
      ac.abort();
      if (started) {
        didDrag.value = true;
        if (hoverDate.value) {
          const target = dayjs(hoverDate.value).startOf('day');
          const delta = target.diff(grabDate.startOf('day'), 'day');
          if (delta !== 0) {
            onDrop(ev, delta, 0);
          }
        }
      }
      reset();
    };
    const onCancel = (): void => {
      ac.abort();
      reset();
    };
    document.addEventListener('pointermove', onMove, { signal: ac.signal });
    document.addEventListener('pointerup', onUp, { signal: ac.signal });
    document.addEventListener('pointercancel', onCancel, { signal: ac.signal });
  }

  function startTimeDrag(ev: CalEvent, e: PointerEvent): void {
    if (!isEnabled()) return;
    if (!ev.editable || ev.allDay) return; // timed events only
    if (isTouch()) return; // mobile: defer to swipe-nav; edit via tap
    const originEl = e.currentTarget as HTMLElement | null;
    try {
      originEl?.setPointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }

    const downX = e.clientX;
    const downY = e.clientY;
    let started = false;
    const origStartMin = ev.start.diff(ev.start.startOf('day'), 'minute');
    const durationMin = Math.max(15, ev.end.diff(ev.start, 'minute'));

    const win = timeWindow();
    const span = Math.max(1, win.end - win.start);
    // 잡은 컬럼의 날짜와, 그 컬럼 안에서 포인터가 가리킨 분(자정 기준) — 이동량은 "일정의 시작일"이
    // 아니라 이 "잡은 조각" 기준으로 computeTimeDrop이 계산한다(결함의 원인이 바로 그 기준 착오였다).
    // 못 읽으면 grabDateKey는 null로 둬 추측 이동을 막고(computeTimeDrop이 dayDelta=0으로 처리),
    // grabPointerMin은 origStartMin으로 둬 오프셋 0(그랩 지점 = 일정 시작점)과 같은 뜻이 되게 한다.
    let grabDateKey: string | null = null;
    let grabPointerMin = origStartMin;
    const startCol = originEl?.closest<HTMLElement>('[data-cal-col]');
    if (startCol) {
      const r = startCol.getBoundingClientRect();
      grabDateKey = startCol.dataset.calDate ?? null;
      grabPointerMin = win.start + ((downY - r.top) / r.height) * span;
    }

    let dropDays = 0;
    let dropStartMin = origStartMin;
    let dropDeltaMin = 0;

    const onMove = (me: PointerEvent): void => {
      if (!started) {
        if (Math.hypot(me.clientX - downX, me.clientY - downY) < 8) return;
        started = true;
        draggingKey.value = ev.key;
      }
      const el = document.elementFromPoint(me.clientX, me.clientY) as HTMLElement | null;
      const col = el?.closest<HTMLElement>('[data-cal-col]');
      // 포인터가 그리드 밖으로 나가면 여기서 빠져나가고 dropDays·dropStartMin·timePreview는 직전 값을
      // 그대로 유지한다 — 미리보기가 사라지거나 튀지 않는 기존 동작이라 바꾸지 않는다. 포인터 상태에
      // 의존하는 분기라 node 테스트로는 닿지 않고, 수동 브라우저 확인으로만 검증된다.
      if (!col) return;
      const r = col.getBoundingClientRect();
      const dropDateKey = col.dataset.calDate ?? null;
      const dropPointerMin = win.start + ((me.clientY - r.top) / r.height) * span;
      const drop = computeTimeDrop({
        grabDateKey,
        grabPointerMin,
        dropDateKey,
        dropPointerMin,
        origStartMin,
        win
      });
      dropDays = drop.dayDelta;
      dropStartMin = drop.startMin;
      dropDeltaMin = drop.deltaMin;
      hoverDate.value = dropDateKey;
      timePreview.active = true;
      timePreview.event = ev;
      timePreview.durationMin = durationMin;
      // 미리보기 상자는 호버 컬럼에 그대로 둔다(계산된 시작일이 아니라) — 조각 드래그에서는 그
      // 시작일이 화면 밖인 경우가 흔해(일 뷰에서는 사실상 항상) 그 날짜에 그리면 미리보기가 통째로 사라진다.
      timePreview.dateKey = dropDateKey;
      timePreview.startMin = dropStartMin;
    };
    const ac = new AbortController();
    const reset = (): void => {
      draggingKey.value = null;
      hoverDate.value = null;
      timePreview.active = false;
      timePreview.event = null;
    };
    const onUp = (): void => {
      ac.abort();
      if (started) {
        didDrag.value = true;
        // deltaMin은 computeTimeDrop이 돌려준 값을 그대로 쓴다 — 여기서 dropStartMin으로 다시
        // 빼면, 분 이동량의 계산 방식이 나중에 바뀌어도(이슈 #10) 이 핸들러만 옛 의미에 머문다
        if (dropDays !== 0 || dropDeltaMin !== 0) {
          onDrop(ev, dropDays, dropDeltaMin);
        }
      }
      reset();
    };
    const onCancel = (): void => {
      ac.abort();
      reset();
    };
    document.addEventListener('pointermove', onMove, { signal: ac.signal });
    document.addEventListener('pointerup', onUp, { signal: ac.signal });
    document.addEventListener('pointercancel', onCancel, { signal: ac.signal });
  }

  /**
   * Horizontal (date) resize of a bar's END edge: the grabbed handle follows the day under the
   * pointer; start stays put. All-day → exclusive midnight after the new last day; timed multi-day
   * → keeps the end's time-of-day. Min 1 day. Reuses dropPreview to highlight the resulting span.
   */
  function startResizeEnd(ev: CalEvent, e: PointerEvent): void {
    if (!isEnabled()) return;
    if (!ev.editable) return;
    if (isTouch()) return; // mobile: edit via tap, no hover handle
    const el = e.currentTarget as HTMLElement | null;
    try {
      el?.setPointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }
    const startDay = ev.start.startOf('day');
    const endTimeMin = ev.end.diff(ev.end.startOf('day'), 'minute'); // end's time-of-day (timed)
    const downX = e.clientX;
    const downY = e.clientY;
    let started = false;
    let newEnd: Dayjs | null = null;

    const onMove = (me: PointerEvent): void => {
      if (!started) {
        if (Math.hypot(me.clientX - downX, me.clientY - downY) < 6) return;
        started = true;
        resizingKey.value = ev.key;
      }
      const targetEl = document.elementFromPoint(me.clientX, me.clientY) as HTMLElement | null;
      const cell = targetEl?.closest<HTMLElement>('[data-cal-date]');
      if (!cell?.dataset.calDate) return;
      let endDay = dayjs(cell.dataset.calDate).startOf('day');
      if (endDay.isBefore(startDay)) endDay = startDay; // min 1 day
      newEnd = ev.allDay ? endDay.add(1, 'day') : endDay.add(endTimeMin, 'minute');
      dropPreview.value = { startMs: startDay.valueOf(), endMs: endDay.valueOf() };
    };
    const ac = new AbortController();
    const reset = (): void => {
      resizingKey.value = null;
      dropPreview.value = null;
    };
    const onUp = (): void => {
      ac.abort();
      if (started) {
        didDrag.value = true;
        if (newEnd && newEnd.valueOf() !== ev.end.valueOf() && newEnd.isAfter(ev.start)) {
          onResize?.(ev, ev.start, newEnd);
        }
      }
      reset();
    };
    const onCancel = (): void => {
      ac.abort();
      reset();
    };
    document.addEventListener('pointermove', onMove, { signal: ac.signal });
    document.addEventListener('pointerup', onUp, { signal: ac.signal });
    document.addEventListener('pointercancel', onCancel, { signal: ac.signal });
  }

  /**
   * Vertical (time) resize of a same-day timed event's END edge: the bottom handle follows the
   * pointer's Y within the event's own column → new end minute (15-min snap, min 15-min duration,
   * clamped to the same day). Reuses timePreview to show the resulting box live.
   */
  function startTimeResize(ev: CalEvent, e: PointerEvent): void {
    if (!isEnabled()) return;
    if (!ev.editable || ev.allDay) return; // timed only
    if (isTouch()) return;
    const originEl = e.currentTarget as HTMLElement | null;
    const originCol = originEl?.closest<HTMLElement>('[data-cal-col]');
    try {
      originEl?.setPointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }
    const SNAP = 15;
    const dayStart = ev.start.startOf('day');
    const startMin = ev.start.diff(dayStart, 'minute');
    const downX = e.clientX;
    const downY = e.clientY;
    let started = false;
    let endMin = ev.end.diff(dayStart, 'minute');

    const onMove = (me: PointerEvent): void => {
      if (!started) {
        if (Math.hypot(me.clientX - downX, me.clientY - downY) < 6) return;
        started = true;
        resizingKey.value = ev.key;
      }
      if (!originCol) return;
      const win = timeWindow();
      const span = Math.max(1, win.end - win.start);
      const r = originCol.getBoundingClientRect();
      let min = win.start + ((me.clientY - r.top) / r.height) * span;
      min = Math.round(min / SNAP) * SNAP;
      endMin = Math.max(startMin + SNAP, Math.min(win.end, min)); // min 15-min duration, same day
      timePreview.active = true;
      timePreview.event = ev;
      timePreview.dateKey = ev.start.format('YYYY-MM-DD');
      timePreview.startMin = startMin;
      timePreview.durationMin = endMin - startMin;
    };
    const ac = new AbortController();
    const reset = (): void => {
      resizingKey.value = null;
      timePreview.active = false;
      timePreview.event = null;
    };
    const onUp = (): void => {
      ac.abort();
      if (started) {
        didDrag.value = true;
        const newEnd = dayStart.add(endMin, 'minute');
        if (newEnd.valueOf() !== ev.end.valueOf() && newEnd.isAfter(ev.start)) {
          onResize?.(ev, ev.start, newEnd);
        }
      }
      reset();
    };
    const onCancel = (): void => {
      ac.abort();
      reset();
    };
    document.addEventListener('pointermove', onMove, { signal: ac.signal });
    document.addEventListener('pointerup', onUp, { signal: ac.signal });
    document.addEventListener('pointercancel', onCancel, { signal: ac.signal });
  }

  /** Returns true once if a drag just completed — callers use it to suppress the trailing click. */
  function consumeDrag(): boolean {
    if (didDrag.value) {
      didDrag.value = false;
      return true;
    }
    return false;
  }

  function inDropPreview(day: Dayjs): boolean {
    const p = dropPreview.value;
    if (!p) return false;
    const ms = day.startOf('day').valueOf();
    return ms >= p.startMs && ms <= p.endMs;
  }

  return {
    draggingKey,
    resizingKey,
    hoverDate,
    inDropPreview,
    startMonthDrag,
    startTimeDrag,
    startResizeEnd,
    startTimeResize,
    consumeDrag
  };
}
