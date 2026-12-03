import type { HandoverLocationFailure, HandoverLocationResult } from '../types/handover'

const geoFailures: Readonly<Partial<Record<number, HandoverLocationFailure['status']>>> = {
  1: 'permission-denied',
  2: 'position-unavailable',
  3: 'timeout',
}

export function validCoordinates(lat: number, lng: number) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
}

export function requestHandoverLocation(signal?: AbortSignal): Promise<HandoverLocationResult> {
  if (signal?.aborted) return Promise.resolve({ status: 'aborted' })
  if (typeof window === 'undefined') return Promise.resolve({ status: 'unsupported' })
  if (!window.isSecureContext) return Promise.resolve({ status: 'insecure-context' })
  if (!navigator.geolocation) return Promise.resolve({ status: 'unsupported' })

  return new Promise((resolve) => {
    let settled = false
    // Browsers may leave the permission prompt open beyond the acquisition timeout.
    const timeoutMs = 10_000
    const timer = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs)

    function finish(result: HandoverLocationResult) {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      resolve(result)
    }

    function abort() {
      finish({ status: 'aborted' })
    }

    signal?.addEventListener('abort', abort, { once: true })
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => finish(validCoordinates(coords.latitude, coords.longitude)
          ? { status: 'ready', input: { type: 'gps', latitude: coords.latitude, longitude: coords.longitude } }
          : { status: 'position-unavailable' }),
        ({ code }) => finish({ status: geoFailures[code] ?? 'position-unavailable' }),
        { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs },
      )
    } catch {
      finish({ status: 'position-unavailable' })
    }
  })
}
