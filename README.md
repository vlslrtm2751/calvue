# calvue

월 / 주 / 일 / 목록 뷰와 드래그 이동·리사이즈·범위 선택을 지원하는 경량 Vue 3 캘린더 컴포넌트 라이브러리입니다.

[![npm](https://img.shields.io/npm/v/calvue.svg)](https://www.npmjs.com/package/calvue)
[![CI](https://github.com/vlslrtm2751/calvue/actions/workflows/ci.yml/badge.svg)](https://github.com/vlslrtm2751/calvue/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

![calvue 월 뷰 — 미니 먼스 위젯과 함께](docs/assets/screenshot-month.png)

<details>
<summary>주(week) 뷰 스크린샷 보기</summary>

![calvue 주 뷰 — 종일 레인, 시간 그리드, 현재시각 라인](docs/assets/screenshot-week.png)

</details>

## 특징

- **뷰 4종** — 월 / 주 / 일 / 목록, `v-model:view`로 전환
- **이벤트 드래그 이동·리사이즈** — 전역 옵션과 이벤트별 `editable` 플래그로 제어
- **셀 드래그 범위 선택** — `select` 이벤트로 일정 생성 UI에 연결
- **호버 툴팁** — 표시 필드와 순서 지정(`tooltipFields`), `#tooltip` 슬롯으로 내용 전체 교체
- **'오늘' 버튼** — 오늘로 이동하면서 잠깐 강조한 뒤 자동으로 사라집니다(뷰별 스크롤 포함)
- **업무시간 음영 · 현재시각 라인 · 주말 숨김**
- **모바일 스와이프**로 이전/다음 기간 이동(터치 디바이스)
- **월뷰 `+N 더보기`** — 셀당 표시 개수 제한(`dayMaxEvents`)과 내장 팝오버
- **목록 뷰 작성자 표시** — `extendedProps.creator`가 제목 아래 캡션으로
- **미니 먼스**(`CalMiniMonth`) — 사이드바용 날짜 선택 위젯
- **CSS 변수 테마** — `primaryColor` 옵션 하나로 강조색 일괄 변경
- **내장 i18n** — `ko`·`en` 로케일 + `messages` 카탈로그 오버라이드, 12/24시간 표기 선택(`timeFormat`)
- **가벼운 의존성** — peer 3종(vue · dayjs · @vueuse/core)뿐, Vuetify/Pinia 무관

## 설치

```bash
yarn add calvue dayjs @vueuse/core
# 또는
npm install calvue dayjs @vueuse/core
```

`vue ^3.4` · `dayjs ^1.11` · `@vueuse/core ^11`은 peer dependency로 소비 앱에 설치되어 있어야 합니다. 스타일은 별도 파일이므로 앱 진입점에서 한 번 import 합니다.

## 빠른 시작

```vue
<template>
  <CalCalendar
    v-model:view="view"
    v-model:date="date"
    :events="events"
    :options="{ primaryColor: '#1976d2', firstDay: 0 }"
    @range-change="onRangeChange"
    @event-click="onEventClick"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { CalCalendar } from 'calvue';
import type { CalEvent, CalEventInput, CalRange, CalView } from 'calvue';
import 'calvue/style.css';

const view = ref<CalView>('month');
const date = ref(new Date().toISOString());

const events = ref<CalEventInput[]>([
  { id: '1', title: '팀 회의', start: '2026-07-06T10:00:00', end: '2026-07-06T11:30:00', color: '#1976d2', editable: true },
  // 종일 일정의 end는 배타적: 7/8~7/10 사흘짜리면 end는 7/11
  { id: '2', title: '워크숍', start: '2026-07-08', end: '2026-07-11', allDay: true, color: '#2e7d32' }
]);

function onRangeChange(range: CalRange) {
  // range.start ~ range.end (Dayjs) 구간의 일정을 서버에서 조회해 events에 반영
}

function onEventClick(ev: CalEvent) {
  console.log(ev.rawId, ev.title);
}
</script>
```

## CalCalendar

### Props

| Prop | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `events` | `CalEventInput[]` | `[]` | 표시할 이벤트 목록. 내부에서 `CalEvent`로 정규화됩니다 |
| `options` | `Partial<CalOptions>` | `{}` | 동작·표시 옵션 ([아래 표](#caloptions) 참조) |
| `loading` | `boolean` | `false` | 상단 로딩 바 표시 |

### v-model

| 이름 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `v-model:view` | `CalView` (`'month' \| 'week' \| 'day' \| 'list'`) | `'month'` | 현재 뷰 |
| `v-model:date` | `string` (ISO 8601) | 현재 시각 | 표시 기준 날짜. 툴바 이동·스와이프 시 갱신됩니다 |

### 이벤트

| 이벤트 | 페이로드 | 발생 시점 |
| --- | --- | --- |
| `range-change` | `CalRange` (`{ start: Dayjs; end: Dayjs }`) | 마운트 직후 1회 + 표시 범위가 바뀔 때. 이 범위로 서버에서 일정을 조회하세요 |
| `event-click` | `CalEvent` | 이벤트 클릭 시 (`interactive: false`인 이벤트 제외) |
| `select` | `{ start: Dayjs; end: Dayjs; allDay: boolean }` | 빈 셀/시간대 드래그 선택 완료 시 (`selectable` 옵션 필요) |
| `event-move` | `CalEventChange` (`{ ev: CalEvent; start: Dayjs; end: Dayjs }`) | 이벤트 드래그 이동 완료 시. `start`·`end`는 이동 후의 새 값입니다(배타적 종료). 저장 후 `events`를 갱신하세요 |
| `event-resize` | `CalEventChange` | 이벤트 리사이즈 완료 시. 페이로드 구성은 위와 동일 |

### 메서드 (템플릿 ref)

| 메서드 | 설명 |
| --- | --- |
| `prev()` / `next()` | 이전/다음 기간으로 이동 (뷰에 따라 일·주·월 단위) |
| `today()` | 오늘로 이동. 오늘 칸·행·컬럼을 약 2.5초간 강조한 뒤 자동으로 사라집니다. 목록·주·일 뷰는 오늘 위치로 스크롤하고(목록은 오늘 행을 맨 위로, 주·일은 현재 시각을 세로 중앙으로), 월 뷰는 오늘 칸이 화면 밖일 때만 스크롤합니다 |
| `setView(view: CalView)` | 뷰 전환 |
| `gotoDate(date: Dayjs)` | 특정 날짜로 이동 |

```vue
<CalCalendar ref="cal" />
```

```ts
const cal = ref<InstanceType<typeof CalCalendar> | null>(null);
cal.value?.next();
cal.value?.gotoDate(dayjs('2026-08-01'));
```

### 슬롯

| 슬롯 | slot prop | 설명 |
| --- | --- | --- |
| `#tooltip` | `{ event: CalEvent }` | 툴팁 내용 전체를 대체합니다. 제목까지 포함해 통째로 갈아끼우는 것이므로, 슬롯을 지정하지 않으면 `tooltipFields` 기반의 기존 툴팁이 그대로 렌더링됩니다 |

```vue
<CalCalendar :events="events">
  <template #tooltip="{ event }">
    <strong>{{ event.title }}</strong>
    <div>{{ event.start.format('MM-DD HH:mm') }}</div>
  </template>
</CalCalendar>
```

슬롯 안에서도 바꿀 수 없는 것이 두 가지 있습니다:

- 툴팁 컨테이너는 `pointer-events: none`입니다. 슬롯 안에 버튼 등 상호작용 요소를 넣어도 클릭을 받지 못합니다 — 호버 툴팁이라는 성격상 의도된 제약입니다.
- 툴팁 컨테이너는 `max-width: 320px`로 고정되어 있습니다.

### CalOptions

| 옵션 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `views` | `CalView[]` | `['day','week','month','list']` | 툴바에 노출할 뷰 필터 (표시 순서는 일·주·월·목록 고정) |
| `locale` | `string` | `'ko'` | UI 문자열·날짜 포맷 로케일. `'ko'`·`'en'` 내장, 그 외는 `messages`로 공급 ([로케일](#로케일-i18n) 참조) |
| `timeFormat` | `'auto' \| '12h' \| '24h'` | `'auto'` | 시각 표기. `'auto'`는 뷰별 관례(월=12시간, 주·일·목록=24시간). `messages`로 넘긴 포맷터가 이 옵션보다 우선합니다 |
| `messages` | `Partial<CalMessages>` | — | 선택한 로케일 카탈로그 위에 키 단위로 얕게 병합하는 오버라이드 |
| `primaryColor` | `string` | `'#1976d2'` | 강조색. `--cal-primary` CSS 변수로 주입됩니다 |
| `firstDay` | `number` | `0` | 주 시작 요일 (0=일요일) |
| `weekends` | `boolean` | `true` | 주말 표시. `false`면 평일만 5컬럼으로 표시 |
| `weekdayColors` | `Record<number, string>` | `{ 0: '#ef4444', 6: '#2563eb' }` | 요일(0=일~6=토)별 헤더·날짜 숫자 색 |
| `showTooltip` | `boolean` | `true` | 이벤트 호버 툴팁 |
| `tooltipFields` | `('creator' \| 'start' \| 'end' \| 'description')[]` | 전부 | **툴팁에** 표시할 필드와 순서. `creator`·`description`은 이벤트의 `extendedProps.creator`·`extendedProps.description`에서 읽습니다. 목록 뷰의 작성자 표시는 이 옵션의 영향을 받지 않습니다 ([`extendedProps`](#caleventinput) 참조) |
| `businessHours` | `{ daysOfWeek: number[]; startTime: string; endTime: string } \| null` | `{ daysOfWeek: [1,2,3,4,5], startTime: '00:00', endTime: '24:00' }` | 업무시간 영역 표시(주/일 뷰 음영). `null`이면 비활성 |
| `slotMinTime` | `string` (`'HH:mm'`) | `'00:00'` | 시간 그리드 표시 시작 시각. ⚠️ 정각(`'08:00'`, `'20:00'`)은 정상 렌더링; 비정각(`'08:30'`)은 그리드라인 정렬 미정의. ⚠️ 창을 좁히면 시작 시각이 창 밖인 일정은 드래그 시 시작 시각이 창 안으로 당겨집니다(이슈 #10) |
| `slotMaxTime` | `string` (`'HH:mm'`) | `'24:00'` | 시간 그리드 표시 종료 시각. ⚠️ 정각(`'08:00'`, `'20:00'`)은 정상 렌더링; 비정각(`'08:30'`)은 그리드라인 정렬 미정의. ⚠️ 창을 좁히면 시작 시각이 창 밖인 일정은 드래그 시 시작 시각이 창 안으로 당겨집니다(이슈 #10) |
| `slotDuration` | `string` (`'HH:mm'`) | `'01:00'` | 시간 그리드 격자 간격 (`'00:30'`이면 30분 격자) |
| `scrollTime` | `string` (`'HH:mm'`) | `'07:00'` | 주/일 뷰 진입 시 스크롤 시작 시각 |
| `nowIndicator` | `boolean` | `true` | 현재시각 라인 |
| `slotEventOverlap` | `boolean` | `true` | 겹치는 시간 일정 표시 — `true`=계단식 겹침, `false`=나란히(1/n 컬럼) |
| `selectable` | `boolean` | `true` | 셀 드래그 범위 선택 |
| `editable` | `boolean` | `true` | 일정 드래그 이동 허용(전역). 이벤트별 `editable: true`인 일정만 실제로 움직입니다 |
| `resizable` | `boolean` | `true` | 일정 리사이즈 허용. `editable: true`일 때만 동작 |
| `eventHeight` | `number` | `24` | 이벤트 바 높이(px) |
| `dayMaxEvents` | `number \| false` | `false` | 월뷰 셀당 최대 표시 일정 수. 초과분은 `+N 더보기`(내장 팝오버). `false`면 전부 표시 |
| `eventOrder` | `(a: CalEvent, b: CalEvent) => number` | 내장 정렬 | 같은 날 안에서의 정렬. 기본: 이른 시작일 먼저, 같은 날은 종일→멀티데이→당일, 시작시각순 |

### CalEventInput

`:events`로 넘기는 느슨한 입력 타입입니다. 내부에서 `CalEvent`로 정규화됩니다.

| 필드 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `id` | `string` | (필수) | 원본 이벤트 id. 콜백에서 `CalEvent.rawId`로 돌려받습니다 |
| `title` | `string` | (필수) | 제목 |
| `start` | `string \| Date \| Dayjs` | (필수) | 시작 |
| `end` | `string \| Date \| Dayjs` | 종일=익일, 시간=+1시간 | 종료(**배타적**). 종일 일정은 표시 마지막 날 + 1일로 지정합니다 |
| `allDay` | `boolean` | `false` | 종일 여부 |
| `calendarId` | `string` | `''` | 소속 캘린더 구분자 (그대로 전달). 렌더 키 생성에 사용됩니다 |
| `color` | `string` | `'#409eff'` | 이벤트 색. `#RRGGBB` hex 권장 — 7자 초과분은 잘립니다(`#RRGGBBAA`→`#RRGGBB`, `rgb()`·색상명은 깨짐) |
| `editable` | `boolean` | `false` | 드래그 이동·리사이즈 대상 여부 (옵션 `editable`도 `true`여야 동작) |
| `interactive` | `boolean` | `true` | `false`면 표시 전용 — 클릭·툴팁·드래그가 비활성화됩니다 |
| `source` | `string` | `'cal'` | 호출자가 정의하는 출처 문자열. 렌더 키 생성에 사용됩니다 |
| `extendedProps` | `Record<string, unknown>` | — | 임의 데이터. `creator`·`description`을 툴팁이, `creator`를 목록 뷰가 읽습니다 (아래 참조) |

**`extendedProps.creator`는 문자열로 넣으세요.** 두 곳에서 읽히는데 표시 조건이 다릅니다:

- **툴팁** — `tooltipFields`에 `'creator'`가 있을 때만 (기본값에는 있습니다)
- **목록 뷰** — 제목 아래 캡션으로 **항상**. `tooltipFields`·`showTooltip`과 무관하며 끄는 옵션이 없습니다

목록 뷰에는 툴팁이 없고 모바일에는 호버 자체가 없어, 작성자를 확인할 다른 경로가 없기 때문입니다. 값이 없는 일정은 그 행이 한 줄로 남습니다.

### CalEvent (콜백 수신 타입)

`event-click` 등으로 돌려받는 정규화된 이벤트입니다. 알아야 할 것:

- `start`·`end`는 **Dayjs 객체**입니다 (입력의 문자열이 아님).
- `end`는 **배타적**입니다 — 종일 일정의 `end`는 익일 00:00.
- `key`는 렌더용 고유키, `rawId`가 입력의 `id`입니다. `key`의 형식은 내부 구현이며 버전 간 바뀔 수 있습니다 — 저장하거나 파싱하지 마세요.
- `rawId`는 서버 레코드 id용입니다. 클라이언트에서 일정 하나를 식별해야 하면 `key`를 쓰거나 (`source`, `calendarId`, `rawId`, `start.valueOf()`) 조합을 쓰세요 — `rawId`만으로는 서로 다른 캘린더의 같은 UID가 겹칩니다.
- 나머지 필드(`calendarId`, `source`, `title`, `allDay`, `color`, `editable`, `interactive`, `extendedProps`)는 입력이 기본값과 병합된 값입니다.

## CalMiniMonth

사이드바용 미니 달력. 날짜를 클릭하면 `v-model`이 갱신됩니다. 이전/다음 달 이동은 표시 월만 바꾸고 선택은 유지합니다.

```vue
<template>
  <CalMiniMonth v-model="selected" :options="{ firstDay: 0 }" />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { CalMiniMonth } from 'calvue';
import 'calvue/style.css';

const selected = ref(new Date().toISOString());
</script>
```

| 이름 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `v-model` | `string` (ISO 8601) | 현재 시각 | 선택된 날짜 |
| `options.primaryColor` | `string` | `'#1976d2'` | 강조색 (`--cal-primary`) |
| `options.firstDay` | `number` | `0` | 주 시작 요일 (0=일요일) |
| `options.locale` | `string` | `'ko'` | `'ko'`·`'en'` 내장 로케일 |
| `options.messages` | `Partial<CalMessages>` | — | 카탈로그 키 단위 오버라이드 |
| `options.weekdays` | `string[]` | 카탈로그 `weekdaysShort` | 요일 라벨 직접 지정(일요일부터 7개). 지정 시 카탈로그보다 우선합니다 |

## 테마

강조색은 컴포넌트별 `options.primaryColor` 하나로 바꿉니다. 내부적으로 `--cal-primary` CSS 커스텀 프로퍼티에 주입되어 오늘 날짜, 선택 상태, 뷰 전환 pill 등에 일괄 적용됩니다. 이벤트 색은 테마와 무관하게 이벤트별 `color` 필드를 따릅니다.

```vue
<CalCalendar :options="{ primaryColor: '#6750a4' }" />
<CalMiniMonth :options="{ primaryColor: '#6750a4' }" />
```

### CSS 변수

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `--cal-tooltip-z` | `10000` | 호버 툴팁의 `z-index` |
| `--cal-popover-z` | `1500` | 월 `+N 더보기` 팝오버·터치 겹침 팝오버의 `z-index` |
| `--cal-today-focus-bg` | `color-mix(in srgb, var(--cal-primary) 18%, transparent)` | '오늘' 버튼 강조가 켜져 있는 동안 오늘 칸(월)·행(목록)·컬럼(주/일)에 칠해지는 배경 |
| `--cal-gutter` | `56px` (뷰포트 폭 600px 미만에서는 `42px`) | 주/일 뷰 시간 눈금 거터(왼쪽 시각 열) 폭. 내장 시계보다 넓게 렌더링되는 커스텀 `clockTime`을 쓸 때 조절하는 값 |

⚠️ 팝오버 2종과 툴팁은 모두 `<body>`로 teleport됩니다. 그래서 이 변수들은 캘린더를 감싸는 wrapper 엘리먼트가 아니라 **`:root`나 `body`에 지정해야** 합니다 — teleport된 뒤에는 wrapper가 더 이상 DOM 조상이 아니므로 wrapper에 지정한 값은 적용되지 않습니다.

`--cal-today-focus-bg`와 `--cal-gutter`는 이 제약을 받지 않습니다. 오늘 강조 오버레이와 시간 눈금 거터는 모두 teleport되지 않는 평범한 in-tree 엘리먼트이므로, `:root`·`body`뿐 아니라 캘린더를 감싸는 wrapper 등 어떤 상위 엘리먼트에 지정해도 그대로 적용됩니다. 거터를 넓혀도 `.tg-hour`는 `white-space: nowrap`이라 라벨이 여전히 넓으면 줄바꿈 대신 밖으로 삐져나옵니다 — 넘치면 거터를 더 넓혀야 한다는 신호입니다.

## 로케일 (i18n)

`ko`(기본)·`en` 카탈로그가 내장되어 있습니다. 버튼·라벨 같은 UI 문자열과 날짜·시간 포맷터가 전부 카탈로그에서 나오므로, 옵션 하나로 전체가 전환됩니다.

12/24시간 표기는 언어와 별개 축입니다. `timeFormat` 옵션으로 로케일과 무관하게 전환할 수 있습니다:

| `timeFormat` | 월 뷰 | 주/일 뷰 | 목록 뷰 | 툴팁 |
|---|---|---|---|---|
| `'auto'` (기본) | 12시간 | 24시간 | 24시간 | 24시간 |
| `'12h'` | 12시간 | 12시간 | 12시간 | 12시간 |
| `'24h'` | 24시간 | 24시간 | 24시간 | 24시간 |

`'auto'`가 뷰마다 다른 이유: 월 뷰는 단일 시각을 여백 속에 찍어 `오전 9시`가 자연스럽지만, 주/일 뷰에는 시간 눈금이라는 24시간 기준 축이 화면에 있어 그 옆 라벨이 12시간이면 대조되지 않습니다.

```vue
<CalCalendar :options="{ locale: 'en' }" />
```

특정 문구만 바꾸거나 다른 언어를 쓰려면 `messages`에 `Partial<CalMessages>`를 넘기세요. 선택한 로케일 카탈로그 위에 키 단위로 얕게 병합됩니다.

```ts
import type { CalMessages } from 'calvue';

const messages: Partial<CalMessages> = {
  today: 'TODAY',
  noEvents: '표시할 일정이 없어요.',
  monthTitle: (d) => d.format('YYYY.MM')
};
```

```vue
<CalCalendar :options="{ locale: 'ko', messages }" />
```

`CalMessages`에는 정적 문자열 외에 요일 배열(`weekdaysShort`)과 날짜·시간 포맷터 함수(`monthTitle`, `eventTime`, `clockTime`, `tooltipDateTime`, `popoverDate` 등)가 포함되어 있어, 전체를 채우면 완전한 커스텀 로케일을 공급할 수 있습니다. `CalMiniMonth`도 동일한 `locale`·`messages` 옵션을 받습니다.

완전한 커스텀 로케일을 채울 때는 `noEventsOnDay` 키를 빠뜨리지 마세요 — 목록 뷰에서 오늘 일정이 하나도 없을 때 오늘 행에 표시되는 문구입니다. `messages`는 `Partial<CalMessages>` 얕은 병합이라 이 키를 빠뜨려도 타입 에러 없이 한국어 기본값 `'일정 없음'`으로 조용히 폴백됩니다.

같은 이유로 `clockTime`(시:분 한 지점)과 `tooltipDateTime`(툴팁의 날짜+시각)도 빠뜨리지 마세요. 이 둘이 없으면 주/일 눈금·드래그 프리뷰·클러스터 팝오버·툴팁이 조용히 폴백합니다 — `timeFormat`이 `'auto'`나 `'24h'`면 `HH:mm`·`YYYY-MM-DD HH:mm` 형태(로케일 중립 숫자, v0.3.0과 동일)로, `'12h'`일 때만 한국어 기본값(`오전 9시` 형태)으로 폴백합니다. `clockTime`은 `Dayjs`가 아니라 `(hour, minute)`을 받습니다 — 드래그 프리뷰는 자정 기준 분만 들고 있어 `Dayjs`가 없기 때문입니다.

## 알아둘 점

- 기본 로케일은 **한국어**입니다. 영어 UI는 `options.locale: 'en'`, 미지원 locale 값은 한국어로 폴백됩니다.
- 날짜·시간 표기는 로케일 카탈로그의 포맷터가 직접 생성하므로 **dayjs 전역 로케일 설정과 무관**합니다.
- 컴포넌트를 사용하면 소비 앱의 dayjs 인스턴스에 플러그인 5종(`weekday`, `isoWeek`, `isBetween`, `isSameOrAfter`, `isSameOrBefore`)이 자동 등록됩니다. 기능 추가일 뿐 기존 동작은 바꾸지 않습니다.
- 이벤트의 `end`는 시작~종료 어디서나 **배타적**입니다. 종일 사흘짜리(7/8~7/10)의 `end`는 `'2026-07-11'`입니다.

## 개발

```bash
yarn            # 의존성 설치 (yarn 전용 — npm install 금지)
yarn play       # 데모 플레이그라운드 실행 (playground/ — 두 컴포넌트를 브라우저에서 확인)
yarn build      # dist/ 빌드 (ES 모듈 + 타입 선언 + style.css)
yarn dev        # watch 빌드
yarn test       # vitest (node 환경, 순수 로직)
yarn typecheck  # vue-tsc 타입 검사
```

## 라이선스

[MIT](LICENSE)
