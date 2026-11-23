import type { ApiDateTime } from '../types/api'
import { parseKoreanDateTimeInput } from './reportDateTime'

const dateTimePattern = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/

export function toApiDateTime(value: string): ApiDateTime {
  const match = dateTimePattern.exec(value)
  if (!match || parseKoreanDateTimeInput(match[1]) === undefined) {
    throw new RangeError('날짜와 시간을 확인해 주세요.')
  }

  const [, minute, seconds = ':00', zone = '+09:00'] = match
  const zoned = `${minute}${seconds}${zone}`
  if (!Number.isFinite(Date.parse(zoned))) throw new RangeError('시간대 표기를 확인해 주세요.')
  return zoned
}
