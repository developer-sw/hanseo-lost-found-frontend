export type ApiId = number
export type ApiDateTime = string
export type ApiRole = 'STUDENT' | 'ADMIN'

export interface ApiPage<T> {
  items: T[]
  page: number
  size: number
  totalCount: number
}

export type ApiEnvelope<T> =
  | { success: true; data: T }
  | { success: false; code: string; message: string }
