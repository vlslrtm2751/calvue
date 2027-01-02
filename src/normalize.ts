import type { CalEvent, CalEventInput } from './types';

export function normalizeEvent(input: CalEventInput): CalEvent {
  const start = dayjs(input.start as never);
  const allDay = input.allDay ?? false;
  const end = input.end ? dayjs(input.end as never) : allDay ? start.add(1, 'day') : start.add(1, 'hour');
  return {
    // 시작 시각으로 반복 인스턴스까지 구분된다. 배열 위치를 쓰면 앞쪽 소스(공휴일 등)의 개수가 달라질
    // 때마다 뒤쪽 일정의 key가 통째로 밀려 멀쩡한 DOM 노드가 파괴·재생성된다
    // (호버 중이던 바의 mouseleave가 안 불려 툴팁이 화면에 남는 원인).
    // calendarId도 조각에 넣는다 — 서로 다른 캘린더가 같은 iCalendar UID를 id로 쓸 수 있어 source·id·
    // startMs만으로는 부족하다. 각 조각은 encodeURIComponent로 인코딩한 뒤 ':'로 잇는다 —
    // encodeURIComponent(':')가 '%3A'라서 조각 내부의 raw ':'가 전부 사라지므로, 인코딩된 조각을
    // 다시 ':'로 이어도 조각 경계가 모호해지지 않는다(예: calendarId 'b:c'+id 'd'와 calendarId 'b'+id
    // 'c:d'가 인코딩 없이는 둘 다 '...b:c:d...'로 뭉개지지만, 인코딩하면 'b%3Ac:d'와 'b:c%3Ad'로 갈린다).
    key: `${encodeURIComponent(input.source ?? 'cal')}:${encodeURIComponent(input.calendarId ?? '')}:${encodeURIComponent(input.id)}:${start.valueOf()}`,
    rawId: input.id,
    calendarId: input.calendarId ?? '',
    source: input.source ?? 'cal',
    title: input.title,
    start,
    end,
    allDay,
    color: (input.color ?? '#409eff').slice(0, 7),
    editable: input.editable ?? false,
    interactive: input.interactive,
    extendedProps: input.extendedProps
  };
}
