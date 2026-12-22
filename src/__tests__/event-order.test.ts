import { test, expect } from 'vitest'
import { defaultEventOrder } from '../composables/use-event-order'
import { evt } from './fixtures'

// defaultEventOrder의 특성화(characterization) 테스트.
// "이 순서가 옳은가"를 판정하지 않고 현재 동작(비교자가 반환하는 부호)을 그대로 고정한다.
// 실패하면 구현이 아니라 기대값을 의심할 것 — 단, 고치기 전에 픽스처가 의도한 분기에
// 실제로 닿는지부터 확인한다.

test('earlier start day sorts first', () => {
  // 넘어온 일정이 각 날의 윗줄을 지키도록, 먼저 시작한 날의 일정이 앞선다.
  const earlier = evt({ id: 'earlier', start: '2026-12-14T09:00:00' })
  const later = evt({ id: 'later', start: '2026-12-15T09:00:00' })

  expect(defaultEventOrder(earlier, later)).toBeLessThan(0)
})

test('all-day sorts before timed on the same day', () => {
  const allDay = evt({ id: 'allday', start: '2026-12-12', allDay: true })
  const timed = evt({ id: 'timed', start: '2026-12-12T09:00:00' })

  expect(defaultEventOrder(allDay, timed)).toBeLessThan(0)
})

test('longer all-day sorts first', () => {
  // 3일짜리(12-10~12-12, end는 배타적이라 12-13) vs 1일짜리(end 기본값 = 익일).
  const threeDay = evt({ id: 'three-day', start: '2026-12-10', allDay: true, end: '2026-12-13' })
  const oneDay = evt({ id: 'one-day', start: '2026-12-10', allDay: true })

  expect(defaultEventOrder(threeDay, oneDay)).toBeLessThan(0)
})

test('timed multi-day sorts before same-day timed', () => {
  // 자정을 넘기는 timed 일정(멀티데이) vs 같은 시작일의 당일 timed 일정.
  const multiDay = evt({ id: 'multi-day', start: '2026-12-10T22:00:00', end: '2026-12-11T02:00:00' })
  const sameDay = evt({ id: 'same-day', start: '2026-12-10T09:00:00' })

  expect(defaultEventOrder(multiDay, sameDay)).toBeLessThan(0)
})

test('same-day timed ties break by start time', () => {
  const earlier = evt({ id: 'earlier', start: '2026-12-10T09:00:00' })
  const later = evt({ id: 'later', start: '2026-12-10T14:00:00' })

  expect(defaultEventOrder(earlier, later)).toBeLessThan(0)
})
