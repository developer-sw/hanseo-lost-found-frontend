import { useEffect, useState } from 'react'

type QueryResult<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown }

export function useReadQuery<T>(read: (signal: AbortSignal) => Promise<T>, enabled = true, scope?: object, revision = 0, keepPrevious = false) {
  const [attempt, setAttempt] = useState(0)
  const [completed, setCompleted] = useState<{ read: typeof read; attempt: number; scope?: object; revision: number; result: QueryResult<T> }>()
  useEffect(() => {
    if (!enabled) return
    const request = new AbortController()
    const finish = (result: QueryResult<T>) => {
      if (!request.signal.aborted) setCompleted({ read, attempt, scope, revision, result })
    }
    read(request.signal).then(
      data => finish({ status: 'ready', data }),
      error => finish({ status: 'error', error }),
    )
    return () => request.abort()
  }, [enabled, read, attempt, scope, revision])

  const result: QueryResult<T> = enabled && completed?.read === read && completed.attempt === attempt && completed.scope === scope
    && (completed.revision === revision || (keepPrevious && completed.result.status === 'ready'))
    ? completed.result : { status: 'loading' }
  return { result, retry: () => setAttempt(value => value + 1) }
}
