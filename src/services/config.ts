export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''
export const liveAuth = import.meta.env.VITE_DATA_MODE === 'api'

export const handoverLocationMode = import.meta.env.VITE_HANDOVER_LOCATION_MODE === 'building' ? 'building' : 'gps'

export function getApiOrigin() {
  if (!apiBaseUrl) return ''

  const url = new URL(apiBaseUrl)
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash) {
    throw new TypeError('VITE_API_BASE_URL에는 HTTP 또는 HTTPS 출처만 지정해 주세요.')
  }
  return url.origin
}

export function resolveApiImageUrl(imageUrl: string | null) {
  if (!imageUrl?.startsWith('/uploads/') || imageUrl.includes('\\')) return ''

  const url = new URL(imageUrl, 'http://localhost')
  if (!url.pathname.startsWith('/uploads/')) return ''
  return `${getApiOrigin()}${url.pathname}${url.search}`
}
