import { test, expect } from 'vitest'
import type { TimeWindow } from '../composables/use-event-layout'
import { FULL_DAY_WINDOW } from '../composables/use-event-layout'
import { computeTimeDrop, dayDeltaBetween } from '../composables/use-time-drop'

// computeTimeDrop은 "드롭 계산"만 한다 — DOM에서 떼어낸 순수 함수다. 실제 핸들러 배선은 다음 태스크.
// 픽스처: 월 22:00 → 수 03:00 (2026-12-14 Mon ~ 2026-12-16 Wed), 따라서 origStartMin = 1320.
const MON = '2026-12-14'
const TUE = '2026-12-15'
const WED = '2026-12-16'
const ORIG_START_MIN = 22 * 60 // 1320
const FULL = FULL_DAY_WINDOW // 매직 넘버(0, 1440)를 다시 적지 않는다

type Row = [
  name: string,
  grabDateKey: string | null,
  grabPointerMin: number,
  dropDateKey: string | null,
  dropPointerMin: number,
  win: TimeWindow,
  expectedDayDelta: number,
  expectedDeltaMin: number
]

const rows: Row[] = [
  ['가운데 조각을 같은 컬럼에', TUE, 600, TUE, 600, FULL, 0, 0], // ← 이번 결함의 과녁
  ['시작일 조각을 다음 날로', MON, 1350, TUE, 1350, FULL, 1, 0],
  ['가운데 조각을 다음 날로', TUE, 600, WED, 600, FULL, 1, 0],
  ['마지막 조각을 이전 날로', WED, 120, TUE, 120, FULL, -1, 0],
  ['제자리에서 90분 아래로', TUE, 600, TUE, 690, FULL, 0, 90],
  // 포인터를 전혀 움직이지 않았는데도 뒤로 밀린다 — origStartMin(1320)이 이 좁은 창(0~1200) 밖에
  // 있어서 생기는 클램프다. 고쳐야 할 결함이 아니라 이슈 #10이 아직 남아 있다는 증거로 박아 둔다.
  ['좁은 창: 제자리인데 뒤로 밀림 (이슈 #10, 고치지 않음)', TUE, 720, TUE, 720, { start: 0, end: 1200 }, 0, -135],
  ['잡은 날을 못 읽으면 안 옮김', null, 600, WED, 600, FULL, 0, 0]
]

test.each(rows)(
  '%s',
  (_name, grabDateKey, grabPointerMin, dropDateKey, dropPointerMin, win, expectedDayDelta, expectedDeltaMin) => {
    const result = computeTimeDrop({
      grabDateKey,
      grabPointerMin,
      dropDateKey,
      dropPointerMin,
      origStartMin: ORIG_START_MIN,
      win
    })
    expect(result.dayDelta).toBe(expectedDayDelta)
    expect(result.deltaMin).toBe(expectedDeltaMin)
  }
)

test('DST 경계를 넘어도 하루는 하루다', () => {
  expect(dayDeltaBetween('2026-03-07', '2026-03-08')).toBe(1) // 미국 서머타임 전환일
  expect(dayDeltaBetween('2026-03-08', '2026-03-07')).toBe(-1)
})

test('창 끝이 스냅 격자 위가 아니어도 창 밖으로 나가지 않는다', () => {
  // win.end 1190은 15분 격자가 아니다. 결과는 win.end - snap(기본 15) 이하여야 한다.
  // 화요일(가운데) 조각을 같은 컬럼 안에서 창 끝 쪽으로 끌어본다.
  const r = computeTimeDrop({
    grabDateKey: TUE,
    grabPointerMin: 600,
    dropDateKey: TUE,
    dropPointerMin: 1180,
    origStartMin: ORIG_START_MIN,
    win: { start: 0, end: 1190 }
  })
  expect(r.startMin).toBeLessThanOrEqual(1175)
})
