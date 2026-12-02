import type { FoundCategory, FoundItem } from './foundItem'
import type { toLostItemView, toMatchCandidateView } from '../utils/studentApiAdapters'

export interface MatchCandidate extends Omit<FoundItem, 'registeredAt'> {
  score: number
  reasons?: readonly string[]
}

export interface MatchReportSummary {
  itemName: string
  categoryId: FoundCategory
  lostAt: string
  buildingName: string
  locationDetail?: string
  status: 'OPEN' | 'CLOSED'
}

export interface MatchResultContent {
  report: MatchReportSummary | ReturnType<typeof toLostItemView>
  candidates: readonly (MatchCandidate | ReturnType<typeof toMatchCandidateView>)[]
}

type MatchFailure = { status: 'error' | 'not-found' | 'forbidden' | 'unavailable' }

export type MatchViewState =
  | { status: 'ready'; result: MatchResultContent }
  | { status: 'loading' }
  | MatchFailure
