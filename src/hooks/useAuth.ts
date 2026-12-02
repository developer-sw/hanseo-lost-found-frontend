import { useSyncExternalStore } from 'react'
import { getSession, subscribeSession } from '../services/session'

export function useAuth() {
  return useSyncExternalStore(subscribeSession, getSession)
}
