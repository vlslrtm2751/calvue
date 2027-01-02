import { createApp, ref } from 'vue'
import dayjs from 'dayjs'
import { CalCalendar, CalMiniMonth } from '../src/index'
import type { CalEventInput, CalEventChange } from '../src/index'

// 항상 "이번 달" 기준으로 데모가 채워져 보이도록 상대 날짜 사용
const M = dayjs().format('YYYY-MM')
// 시간 있는 멀티데이 픽스처(id 11)용 — 이번 주 월요일 22:00 → 수요일 03:00.
// dayjs의 기본 week 시작은 일요일(0)이라 월=+1일, 수=+3일. 사흘을 한 주 안에 두는 이유는 달마다
// 주 경계가 달라, 월 첫 주/마지막 주에는 가운데 조각이 화면 밖으로 밀려나는 때가 있어서다.
const WEEK_START = dayjs().startOf('week')

const App = {
  components: { CalCalendar, CalMiniMonth },
  setup() {
    const view = ref((new URLSearchParams(location.search).get('view') as 'month' | 'week' | 'day' | 'list') || 'month')
    const q = new URLSearchParams(location.search)
    // 로케일·시각표기를 쿼리로 바꿀 수 있어야 한다 — 이게 없어서 en 경로가 개발 중 한 번도 안 돌았다
    const calOptions = {
      locale: q.get('locale') || 'ko',
      timeFormat: (q.get('timeFormat') as 'auto' | '12h' | '24h') || 'auto'
    }
    const selectedDate = ref(new Date().toISOString())
    const events = ref<CalEventInput[]>([
      // extendedProps.creator를 일부에만 넣는다 — 툴팁·목록 뷰 작성자 표시를 확인하려면
      // 있는 행과 없는 행이 섞여 있어야 한다(그게 실제 사용 형태다)
      { id: '1', title: '스프린트 계획', start: `${M}-03T09:00:00`, end: `${M}-03T10:30:00`, color: '#1976d2', editable: true, extendedProps: { creator: '김강현' } },
      { id: '2', title: '디자인 리뷰', start: `${M}-04`, allDay: true, color: '#7c3aed' },
      // editable: true 필수 — 없으면 normalizeEvent가 기본값 false를 넣어 startMonthDrag이
      // !ev.editable에서 바로 빠져나간다. allDay 멀티데이라 Model A(그랩 날짜 기준 이동) 회귀를
      // 눈으로 확인할 유일한 픽스처다(다른 editable 픽스처는 전부 시간 있는 단일일이라 시작일과
      // 그랩일이 항상 같아 Model A·B 차이가 드러나지 않는다).
      { id: '3', title: '워크숍', start: `${M}-05`, end: `${M}-08`, allDay: true, color: '#16a34a', editable: true },
      { id: '4', title: '팀 회의', start: `${M}-06T14:00:00`, end: `${M}-06T15:00:00`, color: '#1976d2', editable: true, extendedProps: { creator: '이수민' } },
      { id: '5', title: '1:1 미팅', start: `${M}-10T10:00:00`, end: `${M}-10T11:00:00`, color: '#f59e0b' },
      { id: '6', title: '릴리스 v0.1', start: `${M}-14`, allDay: true, color: '#e11d48' },
      { id: '7', title: '해커톤', start: `${M}-18T13:00:00`, end: `${M}-18T18:00:00`, color: '#0ea5e9' },
      { id: '8', title: '휴가', start: `${M}-20`, end: `${M}-22`, allDay: true, color: '#64748b', interactive: false, extendedProps: { creator: '박지훈' } },
      { id: '9', title: '고객 데모', start: `${M}-25T11:00:00`, end: `${M}-25T12:00:00`, color: '#16a34a', editable: true, extendedProps: { creator: '최유나', description: '2분기 로드맵 시연' } },
      { id: '10', title: '월간 회고', start: `${M}-28T09:30:00`, end: `${M}-28T10:30:00`, color: '#7c3aed' },
      // 시간이 있는 멀티데이 — dayLabel의 부분일 분기(시작만/끝만 걸침)를 타는 유일한 형태다.
      // 이게 없으면 12/24시간 혼용 결함이 화면에 나타나지 않는다.
      // editable: true 필수 — 없으면 startTimeDrag이 !ev.editable에서 먼저 빠져나가 드래그 자체가 안 된다.
      {
        id: '11',
        title: '출장 (시간 멀티데이)',
        start: WEEK_START.add(1, 'day').hour(22),
        end: WEEK_START.add(3, 'day').hour(3),
        color: '#db2777',
        editable: true
      }
    ])
    // CalCalendar는 controlled 컴포넌트다 — eventMove/eventResize를 그냥 re-emit만 하고
    // props.events를 직접 바꾸지 않는다(cal-calendar.vue). 이 핸들러가 없으면 드래그 중 미리보기는
    // 맞게 따라다녀도 드롭 후에는 항상 원위치로 보인다 — 수정이 맞아도 틀려도 "안 움직였다"로 보여
    // 눈으로 하는 드래그 확인 자체가 무의미해진다. id로 찾아 start/end만 갱신하는 최소 구현.
    function onEventChange(change: CalEventChange) {
      // rawId만으로는 서로 다른 캘린더의 같은 id가 겹칠 수 있어 calendarId도 함께 비교한다
      const idx = events.value.findIndex(
        (e) => e.id === change.ev.rawId && (e.calendarId ?? '') === change.ev.calendarId
      )
      if (idx !== -1) events.value[idx] = { ...events.value[idx], start: change.start, end: change.end }
    }
    return { view, selectedDate, events, calOptions, onEventChange }
  },
  template: `
    <div style="display:flex; gap:16px; height:100vh; padding:16px; box-sizing:border-box; font-family:sans-serif; background:#fff;">
      <div style="width:280px;">
        <CalMiniMonth v-model="selectedDate" />
      </div>
      <div style="flex:1; min-width:0;">
        <CalCalendar v-model:view="view" :events="events" :options="calOptions" @event-move="onEventChange" @event-resize="onEventChange" />
      </div>
    </div>
  `
}

createApp(App).mount('#app')
