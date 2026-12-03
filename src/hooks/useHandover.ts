import { createContext, useContext, useSyncExternalStore } from 'react'
import { getHandoverPath } from '../app/handoverRoutes'
import { HandoverSession } from '../services/handoverSession'

const inactive = new HandoverSession()
export const HandoverContext = createContext(inactive)

export function useHandovers() {
  const session = useContext(HandoverContext)
  const view = useSyncExternalStore(session.subscribe, session.getSnapshot)
  const { activeIds } = view
  const activeHref = activeIds.length > 1 ? '#active-handovers' : activeIds.length === 1 ? getHandoverPath(activeIds[0]) : undefined
  return { view, session, activeHref }
}
