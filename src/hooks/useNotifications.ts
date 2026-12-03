import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import { NotificationSession } from '../services/notificationSession'

const inactive = new NotificationSession()
export const NotificationContext = createContext(inactive)

export function useNotifications(showList = false) {
  const session = useContext(NotificationContext)
  const state = useSyncExternalStore(session.subscribe, session.snapshot)
  useEffect(() => showList ? session.observeList() : undefined, [session, showList])
  return { state, session }
}
