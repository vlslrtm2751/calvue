import { test, expect } from 'vitest'
import dayjs from 'dayjs'
import { layoutDayGridRow, eventEndDay } from '../composables/use-daygrid-layout'
import { evt } from './fixtures'

// layoutDayGridRow·eventEndDay의 특성화(characterization) 테스트.
// "이 배치가 옳은가"를 판정하지 않고 현재 동작을 그대로 고정한다.
// 실패하면 구현이 아니라 기대값을 의심할 것 — 단, 가드 단언이 실패하면 픽스처가
// 의도한 분기에 닿지 않은 것이니 픽스처를 고칠 것.

test('멀티데이 일정은 한 세그먼트로 이어진다', () => {
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'].map((d) => dayjs(d))
  // 12-15~12-16 이틀(end는 배타적이라 12-17)
  const e = evt({ id: 'multi', start: '2026-12-15', end: '2026-12-17', allDay: true })

  // 가드: 배타적 end의 포함 마지막 날이 시작일보다 뒤여야 멀티데이다
  const startDay = e.start.startOf('day')
  const endDayIncl = e.end.subtract(1, 'millisecond').startOf('day')
  expect(endDayIncl.isAfter(startDay)).toBe(true)

  const { segments } = layoutDayGridRow(days, [e], 2)

  expect(segments.length).toBe(1) // 이틀이어도 세그먼트는 하나로 이어진다
  expect(segments[0].startCol).toBe(1) // 12-15 = days[1]
  expect(segments[0].endCol).toBe(2) // 12-16(포함 마지막 날) = days[2]
})

test('행보다 먼저 시작하는 일정은 행의 첫 컬럼에서 잘린다 (왼쪽 클립만 증명)', () => {
  const days = ['2026-12-15', '2026-12-16', '2026-12-17'].map((d) => dayjs(d))
  // 12-13~12-17(포함, 5일) — 행의 첫 날(12-15)보다 앞서 시작해 행 전체를 덮는다
  const e = evt({ id: 'overhang', start: '2026-12-13', end: '2026-12-18', allDay: true })

  // 가드: 일정의 시작이 행의 첫 날보다 앞서야 한다 — 왼쪽 클램프(segStart = first)를 증명한다
  expect(e.start.isBefore(days[0])).toBe(true)

  const { segments } = layoutDayGridRow(days, [e], 2)

  expect(segments.length).toBe(1)
  expect(segments[0].startCol).toBe(0) // 행 밖에서 시작했어도 행의 첫 컬럼으로 잘린다
  // 실제 종료일(12-17)이 행의 마지막 날(12-17)과 '같아서' 끝까지 채워진 것처럼 보일 뿐,
  // 오른쪽 클램프(segEnd = last)는 이 픽스처로는 타지 않는다 — 그 분기는 아래 테스트가 증명한다
  expect(segments[0].endCol).toBe(2)
})

test('행보다 뒤까지 이어지는 일정은 행의 마지막 컬럼에서 잘린다 (오른쪽 클립)', () => {
  const days = ['2026-12-15', '2026-12-16', '2026-12-17'].map((d) => dayjs(d))
  // 12-16 시작, end는 배타적 12-19 → 포함 마지막 날은 12-18이라 행의 마지막 날(12-17)을 실제로 넘는다
  const e = evt({ id: 'overhang-end', start: '2026-12-16', end: '2026-12-19', allDay: true })

  // 가드: 포함 마지막 날이 행의 마지막 날보다 뒤여야 오른쪽 클램프(segEnd = last)가 실제로 걸린다
  expect(eventEndDay(e).isAfter(days[days.length - 1])).toBe(true)

  const { segments } = layoutDayGridRow(days, [e], 2)

  expect(segments.length).toBe(1)
  expect(segments[0].startCol).toBe(1) // 12-16 = days[1] — 행 안에서 시작해 왼쪽 클램프는 안 걸린다
  expect(segments[0].endCol).toBe(2) // 실제 종료일(12-18)이 행 밖이라 행의 마지막 컬럼(12-17 = days[2])으로 잘린다
})

test('겹치면 다음 레인으로 내려간다', () => {
  const days = ['2026-12-15', '2026-12-16', '2026-12-17'].map((d) => dayjs(d))
  const first = evt({ id: 'first', start: '2026-12-16', allDay: true })
  const second = evt({ id: 'second', start: '2026-12-16', allDay: true })

  // 가드: 두 일정이 같은 날 하루짜리라 반드시 겹친다
  expect(first.start.isSame(second.start, 'day')).toBe(true)
  expect(first.allDay).toBe(true)
  expect(second.allDay).toBe(true)

  const { segments } = layoutDayGridRow(days, [first, second], 2)

  expect(segments.length).toBe(2)
  const firstSeg = segments.find((s) => s.event.rawId === 'first')
  const secondSeg = segments.find((s) => s.event.rawId === 'second')
  // 정렬이 동률이면 입력 순서가 유지되고(안정 정렬), 먼저 온 쪽이 레인 0을 먼저 차지한다
  expect(firstSeg?.lane).toBe(0)
  expect(secondSeg?.lane).toBe(1)
})

test('maxLanes를 넘는 세그먼트는 overflowByCol에 센다', () => {
  const days = ['2026-12-15', '2026-12-16', '2026-12-17'].map((d) => dayjs(d))
  const a = evt({ id: 'a', start: '2026-12-16', allDay: true })
  const b = evt({ id: 'b', start: '2026-12-16', allDay: true })
  const c = evt({ id: 'c', start: '2026-12-16', allDay: true })

  // 가드: 세 일정 전부 같은 날 하루짜리라, maxLanes=2보다 많은 레인이 필요해진다
  expect(a.start.isSame(b.start, 'day')).toBe(true)
  expect(a.start.isSame(c.start, 'day')).toBe(true)

  const { segments, overflowByCol, laneCount } = layoutDayGridRow(days, [a, b, c], 2)

  expect(segments.length).toBe(3)
  expect(laneCount).toBe(3) // 0,1,2 세 레인을 다 쓴다
  const overflowSeg = segments.find((s) => s.event.rawId === 'c')
  expect(overflowSeg?.lane).toBe(2) // maxLanes(2)를 넘는 세 번째 일정
  expect(overflowByCol).toEqual([0, 1, 0]) // 겹친 날(12-16 = col 1)만 1 — 나머지 컬럼엔 일정이 없다
})

test('eventEndDay는 배타적 종료를 포함 마지막 날로 바꾼다', () => {
  const e = evt({ id: 'span', start: '2026-12-14', end: '2026-12-16', allDay: true })

  // 가드: end가 실제로 12-16 자정(배타적 경계)이어야 한다
  expect(e.end.format('YYYY-MM-DD')).toBe('2026-12-16')
  expect(e.allDay).toBe(true)

  const result = eventEndDay(e)

  expect(result.format('YYYY-MM-DD')).toBe('2026-12-15')
})
