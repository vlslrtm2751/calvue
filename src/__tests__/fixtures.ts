import { normalizeEvent } from '../normalize'
import type { CalEvent, CalEventInput } from '../types'

/**
 * 테스트용 CalEvent 픽스처 헬퍼.
 * title은 기본값으로 id를 쓰고, 나머지 필드는 전부 normalizeEvent의 기본값을 그대로 따른다
 * (테스트가 라이브러리 기본값을 다시 정의하지 않게 하려는 것).
 */
export function evt(input: Partial<CalEventInput> & Pick<CalEventInput, 'id' | 'start'>): CalEvent {
  return normalizeEvent({ title: input.id, ...input })
}
