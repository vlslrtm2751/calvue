import { defineConfig } from 'vitest/config'
import AutoImport from 'unplugin-auto-import/vite'

// 순수 로직 전용 node 환경 테스트 설정.
// vite.config.ts와 달리 vite-plugin-dts·unplugin-vue-components는 올리지 않는다(빌드 전용 관심사라 테스트엔 불필요).
// dts: false — 테스트 실행이 빌드용 auto-imports.d.ts를 다시 쓰지 않게 한다.
export default defineConfig({
  plugins: [
    AutoImport({
      imports: ['vue', '@vueuse/core', { dayjs: [['default', 'dayjs']] }],
      dts: false,
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // 로컬은 Asia/Seoul, CI는 UTC로 돌아 같은 스위트가 사실상 다른 두 실행이 된다 — 지금의
    // 픽스처는 TZ 안전하지만, 그 전제가 깨지기 전에 미리 고정해 둔다
    env: { TZ: 'UTC' },
  },
})
