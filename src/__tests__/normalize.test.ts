import { test, expect } from 'vitest'
import { evt } from './fixtures'

// normalizeEvent의 렌더 key 생성 테스트.
// key는 DOM 재사용의 단위라 같은 key를 가진 두 일정은 Vue가 같은 노드로 취급한다 — 서로 다른
// 캘린더가 같은 iCalendar UID를 쓸 수 있으므로 calendarId까지 key에 포함되어야 한다.

test('서로 다른 캘린더의 같은 id는 다른 key가 된다', () => {
  const a = evt({ id: 'same-id', start: '2026-12-15T09:00:00', calendarId: 'a' })
  const b = evt({ id: 'same-id', start: '2026-12-15T09:00:00', calendarId: 'b' })

  expect(a.key).not.toBe(b.key)
})

test('source만 달라도 다른 key가 된다', () => {
  // source는 calendarId와 무관하게 호출자가 독립적으로 주는 값이다 — calendarId·id·시작 시각이
  // 같아도 source가 다르면 별개의 일정으로 취급되어야 한다(types.ts:86의 보장 문장이 요구하는 바).
  const a = evt({ id: 'same-id', start: '2026-12-15T09:00:00', calendarId: 'x' })
  const b = evt({ id: 'same-id', start: '2026-12-15T09:00:00', calendarId: 'x', source: 'import' })

  expect(a.key).not.toBe(b.key)
})

test('콜론이 든 조각끼리 충돌하지 않는다', () => {
  // 인코딩 없이 그냥 ':'로 이어 붙이면 {calendarId:'b:c', id:'d'}와 {calendarId:'b', id:'c:d'}가
  // 둘 다 '...b:c:d...'로 합쳐져 조각 경계가 사라진다 — 각 조각을 인코딩해야 막을 수 있다.
  const a = evt({ id: 'd', start: '2026-12-15T09:00:00', calendarId: 'b:c' })
  const b = evt({ id: 'c:d', start: '2026-12-15T09:00:00', calendarId: 'b' })

  expect(a.key).not.toBe(b.key)
})

test('calendarId가 없으면 빈 조각으로 들어간다', () => {
  const withoutCalendarId = evt({ id: 'same-id', start: '2026-12-15T09:00:00' })
  const withCalendarId = evt({ id: 'same-id', start: '2026-12-15T09:00:00', calendarId: 'x' })

  expect(withoutCalendarId.key).not.toBe(withCalendarId.key)
})

test('같은 캘린더·같은 id·같은 시작 시각은 같은 key다', () => {
  // 라이브러리가 구분하지 않는다고 선언한 경우 — 이게 보장의 경계다
  const a = evt({ id: 'dup', start: '2026-12-15T09:00:00', calendarId: 'x' })
  const b = evt({ id: 'dup', start: '2026-12-15T09:00:00', calendarId: 'x' })

  expect(a.key).toBe(b.key)
})
