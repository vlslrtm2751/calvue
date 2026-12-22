import { test, expect } from 'vitest'
import dayjs from 'dayjs'
import { layoutDay } from '../composables/use-event-layout'
import { evt } from './fixtures'

// layoutDay의 특성화(characterization) 테스트.
// "이 배치가 옳은가"를 판정하지 않고 현재 동작(퍼센트 수치)을 그대로 고정한다.
// 실패하면 구현이 아니라 기대값을 의심할 것 — 단, 가드 단언이 실패하면 픽스처가
// 의도한 분기에 닿지 않은 것이니 픽스처를 고칠 것.

test('전날 시작한 timed 일정은 그 날 컬럼에도 상자로 나온다', () => {
  const dayStart = dayjs('2026-12-15')
  const e = evt({ id: 'overnight', start: '2026-12-14T22:00:00', end: '2026-12-15T02:00:00' })

  // 가드: 전날 22시에 시작해 당일 02시로 넘어오는 timed 일정이어야 한다
  expect(e.start.isBefore(dayStart)).toBe(true)
  expect(e.end.isAfter(dayStart)).toBe(true)
  expect(e.allDay).toBe(false)

  const boxes = layoutDay([e], dayStart)

  expect(boxes.length).toBe(1)
  expect(boxes[0].topPct).toBe(0) // 자정 이전 구간은 창 시작(0)으로 클램프된다
  // 자정~02:00인 120분이 하루 전체 창(1440분)에서 차지하는 비율
  expect(boxes[0].heightPct).toBeCloseTo(8.3333, 4)
})

test('시간창 밖의 일정은 그리지 않는다', () => {
  const dayStart = dayjs('2026-12-15')
  const win = { start: 540, end: 1080 } // 09:00~18:00
  const e = evt({ id: 'before-window', start: '2026-12-15T08:00:00', end: '2026-12-15T09:00:00' })

  // 가드: 일정의 끝(09:00)이 창 시작(09:00)보다 뒤가 아니어야 한다 — 창과 완전히 안 겹침
  const toMin = e.end.diff(dayStart, 'minute')
  expect(toMin).toBeLessThanOrEqual(win.start)
  expect(e.allDay).toBe(false)

  const boxes = layoutDay([e], dayStart, true, win)

  expect(boxes).toEqual([])
})

test('겹치는 둘은 계단식으로 배치된다', () => {
  const dayStart = dayjs('2026-12-15')
  const a = evt({ id: 'a', start: '2026-12-15T09:00:00', end: '2026-12-15T10:00:00' })
  const b = evt({ id: 'b', start: '2026-12-15T09:30:00', end: '2026-12-15T10:30:00' })

  // 가드: 두 일정의 시간대가 실제로 겹쳐야 한다
  expect(a.start.isBefore(b.end)).toBe(true)
  expect(b.start.isBefore(a.end)).toBe(true)

  const boxes = layoutDay([a, b], dayStart, true)

  expect(boxes.length).toBe(2)
  // cascade(overlap): 뒤 컬럼이 앞 컬럼 위에 쌓인다 — zIndex가 컬럼 순서대로 증가
  expect(boxes[0].zIndex).toBe(1)
  expect(boxes[1].zIndex).toBe(2)
  // COLUMN_USABLE_PCT(98) * 2 / (컬럼수 2 + 1) = 196/3. 각 상자가 폭의 절반만큼 오른쪽으로 밀린다
  expect(boxes[0].leftPct).toBe(0)
  expect(boxes[1].leftPct).toBeCloseTo(32.6667, 4)
  expect(boxes[0].widthPct).toBeCloseTo(65.3333, 4)
  expect(boxes[1].widthPct).toBeCloseTo(65.3333, 4)
})

test('overlap=false면 1/n 컬럼으로 나란히', () => {
  const dayStart = dayjs('2026-12-15')
  const a = evt({ id: 'a', start: '2026-12-15T09:00:00', end: '2026-12-15T10:00:00' })
  const b = evt({ id: 'b', start: '2026-12-15T09:30:00', end: '2026-12-15T10:30:00' })

  // 가드: 두 일정이 실제로 겹쳐야 컬럼이 2개로 갈린다
  expect(a.start.isBefore(b.end)).toBe(true)
  expect(b.start.isBefore(a.end)).toBe(true)

  const boxes = layoutDay([a, b], dayStart, false)

  expect(boxes.length).toBe(2)
  // overlap=false → 쌓지 않고 균등 분할: COLUMN_USABLE_PCT(98) / 컬럼수(2) = 49
  expect(boxes[0].widthPct).toBe(49)
  expect(boxes[1].widthPct).toBe(49)
  // 나란히 배치에는 쌓는 순서가 없어 zIndex를 매기지 않는다
  expect(boxes[0].zIndex).toBeUndefined()
  expect(boxes[1].zIndex).toBeUndefined()
})

test('15분보다 짧은 일정도 최소 높이를 갖는다', () => {
  const dayStart = dayjs('2026-12-15')
  const e = evt({ id: 'short', start: '2026-12-15T09:00:00', end: '2026-12-15T09:05:00' })

  // 가드: 실제 길이가 15분 미만이어야 최소 높이 바닥(floor) 분기를 탄다
  expect(e.end.diff(e.start, 'minute')).toBeLessThan(15)

  const boxes = layoutDay([e], dayStart)

  expect(boxes.length).toBe(1)
  // 15분 바닥 적용: (15분/1440분)*100 ≈ 1.0417. 바닥이 없었다면 5분짜리는 ≈0.347이어야 한다
  expect(boxes[0].heightPct).toBeCloseTo(1.0417, 4)
})
