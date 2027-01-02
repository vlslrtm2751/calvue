# Tier A — 드래그 이동량·렌더 key Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 시간 그리드에서 멀티데이 timed 일정의 조각을 드래그할 때 이동량이 잡은 조각 기준이 되게 하고, 렌더 key가 캘린더 간 id 충돌을 구분하게 하며, 그 둘을 node 테스트로 고정한다.

**Architecture:** 드롭 계산을 DOM에서 떼어내 순수 함수 `computeTimeDrop`으로 만들고, `startTimeDrag`은 `dataset.calDate` 두 번 읽어 그 함수에 넘기는 얇은 껍데기가 된다. 이동량 모델은 월 뷰가 이미 쓰는 Model A(`놓은 날 − 잡은 날`)로 통일한다. key는 조각을 인코딩해 이어 붙여 단사성을 보장한다.

**Tech Stack:** Vue 3.4, dayjs, TypeScript 5.4, Vite 5, vitest(node 환경), yarn 1.22

**Spec:** `docs/superpowers/specs/2026-12-21-tier-a-drag-delta-and-render-key-design.md`

## Global Constraints

- **Vite 5 고정**(`vite@^5`). vitest는 이와 함께 쓰이는 것이 검증된 `^2` 계열을 쓴다. 설치 후 `yarn test`가 실제로 도는지 Task 1에서 확인한다.
- **브라우저 바이너리를 받는 패키지는 설치하지 않는다** — `@vitest/browser`, `playwright`, `puppeteer` 금지. `jsdom`/`happy-dom`은 허용되나 이 플랜에서는 쓰지 않는다.
- **`unplugin-auto-import`가 `ref`/`computed`/`dayjs`를 전역으로 공급한다.** 테스트 실행 설정도 같은 플러그인을 로드해야 하며, `vite-plugin-dts`는 로드하지 않는다.
- **테스트는 `src/__tests__/*.test.ts`에 둔다.** 픽스처 헬퍼는 `src/__tests__/fixtures.ts`.
- **CI(`.github/workflows/ci.yml`)에 테스트 스텝이 들어가야 한다.** 들어가지 않으면 테스트는 장식이다.
- **릴리스 기준(`docs/RELEASING.md`)**: 순수 버그 수정 = patch, 동작 변화가 있는 수정 = minor. `npm publish`와 `gh release`는 **사람이 하는 단계**다 — 에이전트는 실행하지 않는다.
- 주석과 커밋 메시지는 이 저장소의 기존 언어 관례를 따른다(코드 주석 한국어, 커밋 제목 영어 conventional commits).

## Review Focus

사양이 함축하지만 어느 태스크의 테스트도 건드리지 않는 입력들. 각 줄의 테스트를 담당 태스크에 넣었다.

1. **DST 경계를 넘는 날짜 차이** — `dayjs(a).diff(b, 'day')`는 23시간을 0일로 깎는다. 서머타임을 쓰는 지역의 전환일에 날짜 이동이 통째로 사라진다. → Task 2, 행 8 — 단, 이게 덮는 것은 **`dayDeltaBetween` 신설 헬퍼뿐이다.** 같은 `dayjs(...).diff(..., 'day')` 패턴이 `use-calendar-dnd.ts`의 `startMonthDrag`(월 드래그, 두 곳)과 `use-daygrid-layout.ts`의 행 컬럼 인덱스 계산(두 곳)에 그대로 남아 있고, 이 플랜은 그 네 곳을 고치지 않는다. 별도로 추적한다.
2. **잡은 컬럼의 날짜를 못 읽는 경우** — `startCol`이 없거나 `dataset.calDate`가 없으면 기준점이 없다. 추측해서 옮기는 것보다 날짜를 안 옮기는 쪽이 안전하다. → Task 2, 행 7.
3. **비정각 시간창에서 스냅 격자와 창 경계가 어긋남** — `win.end - snap`이 스냅 격자 위가 아닐 수 있다(이슈 #11 인접). 고치지 않고 현재 동작을 고정한다. → Task 2, 행 6과 9.
4. **key 조각이 비었거나 구분자를 포함** — `calendarId`는 기본값이 `''`이고 iCalendar UID에는 콜론이 흔하다. → Task 6.
5. **드롭 컬럼 밖으로 포인터가 나간 경우** — `onMove`가 일찍 빠져나가 직전 값이 유지된다. 기존 동작이며 바꾸지 않는다. **node 테스트로는 볼 수 없는 유일한 항목**이다(핸들러의 포인터 상태라 DOM 없이는 재현되지 않는다) — Task 3의 수동 확인 단계가 유일한 게이트다. → Task 3 Step 6, 관찰 5.

---

### Task 1: 테스트 러너와 첫 특성화 테스트

**Files:**
- Create: `vitest.config.ts`
- Create: `src/__tests__/fixtures.ts`
- Create: `src/__tests__/event-order.test.ts`
- Modify: `package.json` (devDependencies, scripts)
- Modify: `.github/workflows/ci.yml`
- Modify: `README.md` (개발 절), `docs/RELEASING.md` (2단계 검증)

**Interfaces:**
- Consumes: 없음
- Produces: `evt(input: Partial<CalEventInput> & Pick<CalEventInput, 'id' | 'start'>): CalEvent` — `src/__tests__/fixtures.ts`. `title`은 기본 `input.id`, 나머지는 `normalizeEvent`의 기본값을 따른다. 이후 모든 테스트가 이걸로 `CalEvent`를 만든다.

- [ ] **Step 1: `vitest@^2`를 devDependency로 설치**

Run: `yarn add -D vitest@^2`
Expected: `package.json`의 `devDependencies`에 `vitest`가 추가되고 `yarn.lock`이 갱신된다. 설치가 Vite 5와 충돌하면 거기서 멈추고 보고한다(버전 계열 재선택이 필요하다는 뜻).

- [ ] **Step 2: `vitest.config.ts` 작성**

`unplugin-auto-import/vite`를 `imports: ['vue', '@vueuse/core', { dayjs: [['default', 'dayjs']] }]`로 로드하되 **`dts: false`**(테스트 실행이 `auto-imports.d.ts`를 다시 쓰지 않게 한다). `test.environment`는 `'node'`, `test.include`는 `['src/**/*.test.ts']`. `vite-plugin-dts`와 `unplugin-vue-components`는 넣지 않는다.

- [ ] **Step 3: `package.json`에 스크립트 추가**

`"test": "vitest run --config vitest.config.ts"`, `"test:watch": "vitest --config vitest.config.ts"`.

- [ ] **Step 4: 픽스처 헬퍼 작성**

`src/__tests__/fixtures.ts`에 위 Interfaces의 `evt`를 만든다. 구현은 `normalizeEvent({ title: input.id, ...input })` 한 줄이다 — 기본값을 테스트가 다시 정의하지 않고 라이브러리 것을 그대로 쓰게 하려는 것이다.

- [ ] **Step 5: `defaultEventOrder` 특성화 테스트 작성**

`src/__tests__/event-order.test.ts`. 현재 동작을 판단하지 않고 그대로 고정한다.

```ts
// 1) 먼저 시작한 날이 앞선다 — 넘어온 일정이 각 날의 윗줄을 지킨다
test('earlier start day sorts first', ...)        // 12-14 시작 vs 12-15 시작 → 음수
// 2) 같은 날이면 종일이 먼저
test('all-day sorts before timed on the same day', ...)
// 3) 종일끼리는 긴 것이 먼저
test('longer all-day sorts first', ...)           // 3일짜리 vs 1일짜리
// 4) 같은 날 timed끼리는 멀티데이가 먼저, 그다음 시작 시각순
test('timed multi-day sorts before same-day timed', ...)
test('same-day timed ties break by start time', ...)
```

- [ ] **Step 6: 테스트 실행**

Run: `yarn test`
Expected: 5개 PASS. 하나라도 실패하면 **구현이 아니라 테스트의 기대값이 틀린 것**이다(특성화 테스트이므로 현재 동작이 정답이다). 실패 내용을 보고 기대값을 고친다.

- [ ] **Step 7: CI에 테스트 스텝 추가**

`.github/workflows/ci.yml`의 `yarn typecheck` **앞에** `- run: yarn test`를 넣는다(가장 빠른 게이트가 먼저 돈다).

- [ ] **Step 8: 문서 갱신**

`README.md`의 개발 절에 `yarn test # vitest (node 환경, 순수 로직)` 한 줄, `docs/RELEASING.md`의 "2. 빌드 + 검증"에 `yarn test`를 `yarn typecheck` 앞에 추가.

- [ ] **Step 9: 커밋**

```bash
git add vitest.config.ts package.json yarn.lock src/__tests__ .github/workflows/ci.yml README.md docs/RELEASING.md
git commit -m "test: add a node-only vitest harness and pin defaultEventOrder"
```

---

### Task 2: `computeTimeDrop` — 드롭 계산 순수 함수

**Files:**
- Create: `src/composables/use-time-drop.ts`
- Create: `src/__tests__/time-drop.test.ts`

**Interfaces:**
- Consumes: `TimeWindow`, `FULL_DAY_WINDOW` (`src/composables/use-event-layout.ts`)
- Produces:
  ```ts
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
  export function computeTimeDrop(input: TimeDropInput): TimeDrop;
  /** 'YYYY-MM-DD' 두 개의 날짜 차이(일). UTC 에폭으로 계산해 DST에 영향받지 않는다 */
  export function dayDeltaBetween(fromKey: string, toKey: string): number;
  ```

- [ ] **Step 1: 실패하는 테스트 표 작성**

`src/__tests__/time-drop.test.ts`. 픽스처는 **월 22:00 → 수 03:00**(2026-12-14 Mon ~ 2026-12-16 Wed), 따라서 `origStartMin = 1320`. 모든 행이 `test.each` 한 표에 들어간다.

```ts
const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16';
const FULL = FULL_DAY_WINDOW;   // 매직 넘버를 다시 적지 않는다
// [이름, grabDateKey, grabPointerMin, dropDateKey, dropPointerMin, win, 기대 dayDelta, 기대 deltaMin]
[
  ['가운데 조각을 같은 컬럼에',   TUE, 600,  TUE, 600,  FULL,            0, 0],     // ← 이번 결함의 과녁
  ['시작일 조각을 다음 날로',     MON, 1350, TUE, 1350, FULL,           +1, 0],
  ['가운데 조각을 다음 날로',     TUE, 600,  WED, 600,  FULL,           +1, 0],
  ['마지막 조각을 이전 날로',     WED, 120,  TUE, 120,  FULL,           -1, 0],
  ['제자리에서 90분 아래로',      TUE, 600,  TUE, 690,  FULL,            0, +90],
  ['좁은 창: 제자리인데 뒤로',    TUE, 720,  TUE, 720,  { start: 0, end: 1200 }, 0, -135],
  ['잡은 날을 못 읽으면 안 옮김', null, 600, WED, 600,  FULL,            0, 0],
]
```

6번 행은 **고쳐야 할 것이 아니라 이슈 #10이 남아 있다는 증거**다. 테스트 이름에 그렇게 적는다.

추가로 두 개:

```ts
test('DST 경계를 넘어도 하루는 하루다', () => {
  expect(dayDeltaBetween('2026-03-07', '2026-03-08')).toBe(1);   // 미국 서머타임 전환일
  expect(dayDeltaBetween('2026-03-08', '2026-03-07')).toBe(-1);
});
test('창 끝이 스냅 격자 위가 아니어도 창 밖으로 나가지 않는다', () => {
  // win.end 1190은 15분 격자가 아니다. 결과는 win.end - snap 이하여야 한다
  const r = computeTimeDrop({ ..., win: { start: 0, end: 1190 }, dropPointerMin: 1180 });
  expect(r.startMin).toBeLessThanOrEqual(1175);
});
```

- [ ] **Step 2: 테스트 실행해 실패 확인**

Run: `yarn test src/__tests__/time-drop.test.ts`
Expected: FAIL — `use-time-drop.ts`가 없어 import 해결 실패.

- [ ] **Step 3: `computeTimeDrop`과 `dayDeltaBetween` 구현**

`src/composables/use-time-drop.ts`. 계산 순서는 기존 핸들러를 그대로 옮긴 것이다:

```
grabOffsetMin = grabPointerMin − origStartMin
raw           = dropPointerMin − grabOffsetMin
startMin      = clamp(round(raw / snap) * snap, win.start, win.end − snap)
dayDelta      = (두 키가 다 있으면) dayDeltaBetween(grabDateKey, dropDateKey), 아니면 0
```

`dayDeltaBetween`은 `'YYYY-MM-DD'`를 `Date.UTC(y, m−1, d)`로 바꿔 차이를 86400000으로 나눈다 — `dayjs(...).diff(..., 'day')`를 쓰면 DST 전환일에 하루가 0으로 깎인다(Review Focus 1).

- [ ] **Step 4: 테스트 실행해 통과 확인**

Run: `yarn test src/__tests__/time-drop.test.ts`
Expected: 9개 PASS

- [ ] **Step 5: 타입 검사**

Run: `yarn typecheck`
Expected: 에러 없음

- [ ] **Step 6: 커밋**

```bash
git add src/composables/use-time-drop.ts src/__tests__/time-drop.test.ts
git commit -m "feat(dnd): extract the time-grid drop computation as a pure function"
```

---

### Task 3: `startTimeDrag` 배선 — 실제 수정

**Files:**
- Modify: `src/composables/use-calendar-dnd.ts:135-212` (`startTimeDrag`)
- Modify: `playground/main.ts:35` (픽스처 11)

**Interfaces:**
- Consumes: `computeTimeDrop`, `TimeDropInput` (Task 2)
- Produces: 외부 인터페이스 변화 없음. `onDrop(ev, dropDays, deltaMinutes)` 계약은 그대로다.

- [ ] **Step 1: 플레이그라운드 픽스처를 이번 주 기준으로 바꾸고 드래그를 연다**

`playground/main.ts`의 id `'11'` 항목을 바꾼다. 날짜는 `dayjs().startOf('week')`에서 **월요일 22:00 → 수요일 03:00**(오프셋 +1일/+3일)로 계산하고, **`editable: true`를 넣는다.** 지금은 `editable`이 없어 `startTimeDrag`이 `!ev.editable`에서 먼저 빠져나가므로 이 결함을 손으로도 볼 수 없다. 사흘을 한 주 안에 두는 이유는 달마다 주 경계가 달라 가운데 조각이 한 화면에 안 보이는 때가 있기 때문이다(2026-12가 그렇다).

- [ ] **Step 2: 잡은 컬럼의 날짜를 들고 있게 한다**

`startTimeDrag`의 `startCol` 블록(`:157-161`)에서 `grabDateKey = startCol.dataset.calDate ?? null`을 함께 읽어 둔다. `grabOffsetMin` 계산은 지우고 **`grabPointerMin`**(= `win.start + ((downY - r.top) / r.height) * span`)을 보관한다 — 오프셋 계산은 이제 `computeTimeDrop`이 한다.

- [ ] **Step 3: `onMove`가 `computeTimeDrop`을 쓰게 한다**

`:176-186`을 교체한다. `dropPointerMin`은 같은 식으로 드롭 컬럼에서 구하고, 결과의 `dayDelta`·`startMin`을 기존 `dropDays`·`dropStartMin` 자리에 넣는다.
**고스트는 건드리지 않는다** — `timePreview.dateKey`는 호버 컬럼 그대로다(설계 결정: 계산된 시작일에 그리면 그 날이 화면 밖일 때 미리보기가 통째로 사라진다). `timePreview.startMin`은 새 `startMin`을 받는다.
`if (!col) return`으로 빠져나갈 때 직전 값이 유지되는 것도 기존 동작이며 바꾸지 않는다 — 그 이유를 주석 한 줄로 남긴다(Review Focus 5).

- [ ] **Step 4: 타입 검사와 빌드**

Run: `yarn typecheck && yarn build`
Expected: 둘 다 에러 없음

- [ ] **Step 5: 기존 테스트가 그대로 통과하는지 확인**

Run: `yarn test`
Expected: Task 1·2의 테스트 전부 PASS (이 태스크는 순수 함수를 바꾸지 않았다)

- [ ] **Step 6: 플레이그라운드에서 손으로 확인 — 이 단계를 건너뛰면 이 태스크는 검증되지 않은 것이다**

Run: `yarn play --port 5199 --strictPort` 후 `http://localhost:5199/?view=week`

표는 `dataset.calDate`를 읽는 두 줄이 틀려도 초록이다. 결함의 실체가 "grab 자리에 무엇을 넣었나"였으므로, 그 배선은 눈으로만 확인된다. 관찰할 것:

1. **'출장 (시간 멀티데이)'의 가운데 조각(수요일 아님, 가운데 날)을 잡아 같은 컬럼에 놓는다 → 일정이 움직이지 않는다.** (고치기 전에는 하루 밀렸다.)
2. 같은 조각을 오른쪽 컬럼에 놓는다 → **정확히 하루** 이동한다(이틀이 아니다).
3. 드래그하는 동안 **미리보기 상자가 계속 보인다**(포인터를 따라다닌다).
4. **월 뷰(`?view=month`)에서 '워크숍'(종일 멀티데이)을 드래그해 옮긴다 → 전과 같이 동작한다.** 같은 파일의 `startMonthDrag`과 리사이즈를 건드리지 않았음을 확인하는 단계다 — 설계의 anti-goal이 명시적으로 꼽은 퇴행이다.
5. 드래그 중 포인터를 격자 **밖으로** 끌고 나간다 → 미리보기가 직전 자리에 머문다(사라지거나 튀지 않는다). 기존 동작이며, node 테스트로는 볼 수 없는 유일한 항목이다.

하나라도 어긋나면 Step 2·3의 배선을 먼저 의심한다.

- [ ] **Step 7: 커밋**

```bash
git add src/composables/use-calendar-dnd.ts playground/main.ts
git commit -m "fix(dnd): move timed events by the grabbed segment, not the event's start day"
```

---

### Task 4: 남은 순수 로직 특성화 테스트

**Files:**
- Create: `src/__tests__/event-layout.test.ts`
- Create: `src/__tests__/daygrid-layout.test.ts`

**Interfaces:**
- Consumes: `evt` (Task 1), `layoutDay` (`use-event-layout.ts`), `layoutDayGridRow`·`eventEndDay` (`use-daygrid-layout.ts`)
- Produces: 없음 (테스트 전용)

- [ ] **Step 1: `layoutDay` 특성화 테스트**

각 테스트는 **자기 픽스처가 대상 분기에 해당함을 먼저 단언한다**(가드 단언). 예: 멀티데이 조각 경로를 덮는 테스트는 `expect(e.start.isBefore(dayStart)).toBe(true)`를 먼저 쓴다 — 픽스처가 분기에 닿지 않은 채 통과하는 것이 과거에 실제로 있었던 실패다.

```ts
test('전날 시작한 timed 일정은 그 날 컬럼에도 상자로 나온다', ...)
  // 가드: start < dayStart && end > dayStart. 기대: boxes.length === 1, topPct === 0
test('시간창 밖의 일정은 그리지 않는다', ...)         // win {540,1080}, 일정 08:00–09:00 → []
test('겹치는 둘은 계단식으로 배치된다', ...)           // overlap=true → zIndex 1,2 / leftPct 증가
test('overlap=false면 1/n 컬럼으로 나란히', ...)       // widthPct === 49
test('15분보다 짧은 일정도 최소 높이를 갖는다', ...)   // 5분짜리 → heightPct > 0
```

- [ ] **Step 2: `layoutDayGridRow` 특성화 테스트**

```ts
test('멀티데이 일정은 한 세그먼트로 이어진다', ...)     // startCol/endCol
test('행 밖으로 나가는 일정은 행 경계에서 잘린다', ...)  // 가드: start < days[0]
test('겹치면 다음 레인으로 내려간다', ...)              // lane 0,1
test('maxLanes를 넘는 세그먼트는 overflowByCol에 센다', ...)
test('eventEndDay는 배타적 종료를 포함 마지막 날로 바꾼다', ...) // 종일 12-14~12-16 → 12-15
```

- [ ] **Step 3: 테스트 실행**

Run: `yarn test`
Expected: 전부 PASS. 실패하면 기대값이 틀린 것이다(특성화) — 현재 동작을 확인해 기대값을 고친다. **단, 가드 단언이 실패하면 픽스처가 틀린 것이니 픽스처를 고친다.**

- [ ] **Step 4: 커밋**

```bash
git add src/__tests__/event-layout.test.ts src/__tests__/daygrid-layout.test.ts
git commit -m "test: pin the current behavior of layoutDay and layoutDayGridRow"
```

---

### Task 5: v0.4.1 릴리스

**Files:**
- Modify: `package.json` (version)

- [ ] **Step 1: 브랜치를 main에 머지**

`tier-a/drag-delta`를 PR로 올려 CI를 통과시키고 머지한다(`main` 직접 push 금지).

- [ ] **Step 2: `release/v0.4.1` 브랜치에서 버전 범프**

`package.json`의 `version`을 `0.4.1`로. 순수 버그 수정이므로 patch다(`docs/RELEASING.md` 기준).

- [ ] **Step 3: 릴리스 노트 작성 — "알려진 제약"에 다음을 반드시 넣는다**

> **Fixed** — 주/일 뷰에서 여러 날에 걸친 시간 일정의 조각을 드래그할 때, 이동량이 잡은 조각이 아니라 일정의 시작일을 기준으로 계산되던 문제. 같은 컬럼에 다시 놓기만 해도 하루가 밀렸습니다.
>
> **알려진 제약** — 이 수정은 **기본 시간창(00:00–24:00)에서 유효합니다.** `slotMinTime`/`slotMaxTime`으로 창을 좁혔고 일정의 시작 시각이 그 창 밖이면(예: 창 00:00–20:00, 일정이 22:00 시작) 조각을 제자리에 놓아도 일정이 창 안으로 당겨집니다. 이슈 #10으로 추적합니다.

- [ ] **Step 4: 배포 — 사람이 하는 단계**

`docs/RELEASING.md`의 2~6단계(`yarn test && yarn typecheck && yarn build` → `npm pack --dry-run` → `npm publish` → 태그 → `gh release`). **에이전트는 `npm publish`를 실행하지 않는다.**

---

### Task 6: A-2 — 렌더 key에 `calendarId`

**Files:**
- Modify: `src/normalize.ts:11`
- Modify: `src/types.ts:86`
- Create: `src/__tests__/normalize.test.ts`

**Interfaces:**
- Consumes: `evt` (Task 1)
- Produces: key 형식이 `encodeURIComponent(source):encodeURIComponent(calendarId):encodeURIComponent(id):startMs`가 된다. 소비자가 `key`를 저장해 두고 비교했다면 깨진다 — 릴리스 노트의 동작 변화 항목.

- [ ] **Step 0: main에서 새 브랜치를 딴다**

`git checkout main && git pull && git checkout -b tier-a/render-key`

- [ ] **Step 1: 실패하는 테스트 작성**

`src/__tests__/normalize.test.ts`:

```ts
test('서로 다른 캘린더의 같은 id는 다른 key가 된다', ...)
  // calendarId 'a'와 'b', 같은 id·시작 시각 → 두 key가 다르다
test('콜론이 든 조각끼리 충돌하지 않는다', ...)
  // {calendarId:'b:c', id:'d'} 와 {calendarId:'b', id:'c:d'} → 두 key가 다르다
test('calendarId가 없으면 빈 조각으로 들어간다', ...)
  // calendarId 미지정 → key가 생성되고, calendarId 'x'인 같은 일정과는 다르다
test('같은 캘린더·같은 id·같은 시작 시각은 같은 key다', ...)
  // 라이브러리가 구분하지 않는다고 선언한 경우 — 이게 보장의 경계다
```

- [ ] **Step 2: 테스트 실행해 실패 확인**

Run: `yarn test src/__tests__/normalize.test.ts`
Expected: 1·3번 FAIL (현재 key `${source}:${id}:${startMs}`에 `calendarId`가 아예 없어 같은 key가 나온다), 2·4번 PASS.
(정정: 최초 예상은 2번도 FAIL이었으나 틀렸다. 2번은 지금 실패할 수 없다 — 현재 key에 `calendarId`가
없으니 두 픽스처는 `id` 자체가 `'d'`/`'c:d'`로 이미 달라 인코딩과 무관하게 key가 갈린다. 그래도
테스트는 남겨 둔다 — Step 3에서 `calendarId`를 넣되 인코딩을 빼먹는 중간 구현
(`${source}:${calendarId}:${id}:${startMs}`)이 들어오면 그 순간 2번만 FAIL로 잡아주는 가드이기
때문이다.)

- [ ] **Step 3: `normalizeEvent`의 key 생성 교체**

`src/normalize.ts`. 각 문자열 조각을 `encodeURIComponent`로 감싸 `':'`로 잇는다 — `encodeURIComponent(':')`가 `%3A`라서 단사성이 보장된다. 주석은 **왜** 그런지를 남긴다(캘린더가 달라도 같은 iCalendar UID가 올 수 있다).

- [ ] **Step 4: 테스트 실행해 통과 확인**

Run: `yarn test`
Expected: 전부 PASS (Task 1·2·4의 테스트 포함 — layout 테스트는 key를 쓰지 않으므로 영향이 없어야 한다)

- [ ] **Step 5: `types.ts:86`의 경고 문구 교체**

지우지 말고 **보장을 적는 문장**으로 바꾼다. 지금은 소비자에게 전가하는 문장이다:

```ts
  // 같은 calendarId 안에서 id와 시작 시각이 모두 같은 두 일정은 같은 것으로 취급됩니다
  // (렌더 key가 source·calendarId·id·시작시각으로 만들어지며, 각 조각은 인코딩되어 충돌하지 않습니다)
```

- [ ] **Step 6: 타입 검사와 빌드**

Run: `yarn typecheck && yarn build`
Expected: 둘 다 에러 없음

- [ ] **Step 7: 커밋**

```bash
git add src/normalize.ts src/types.ts src/__tests__/normalize.test.ts
git commit -m "fix(normalize): include calendarId in the render key and encode its parts"
```

---

### Task 7: v0.5.0 릴리스

**Files:**
- Modify: `package.json` (version)

- [ ] **Step 1: 머지 후 `release/v0.5.0`에서 버전을 `0.5.0`으로**

코드를 안 고쳐도 key가 달라지므로 `docs/RELEASING.md` 기준상 **minor**다(순수 버그 수정이 아니다).

- [ ] **Step 2: 릴리스 노트 — "동작 변화"에 다음을 반드시 넣는다**

> **동작 변화** — 렌더 key 형식이 `source:id:시작시각`에서 `source:calendarId:id:시작시각`(각 조각 인코딩)으로 바뀌었습니다. 코드를 바꾸지 않아도 모든 일정의 `key`가 달라집니다. `key`를 저장해 두고 비교하거나 외부에 보관했다면 영향을 받습니다 — CRUD에는 `rawId`를 쓰세요. 서로 다른 캘린더가 같은 id를 쓰더라도 이제 구분됩니다.

- [ ] **Step 3: 배포 — 사람이 하는 단계**

Task 5 Step 4와 같다.
