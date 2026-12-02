import { useState } from 'react'
import { authErrorMessage, logout } from '../services/session'

export function LogoutButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await logout()
      window.location.replace('/account')
    } catch (cause) {
      setError(authErrorMessage(cause) + ' 로그아웃 완료를 확인할 수 없습니다.')
      setPending(false)
    }
  }

  return (
    <div>
      <button type="button" className="secondary-link" disabled={pending} onClick={handleLogout}>{pending ? '로그아웃 중…' : '로그아웃'}</button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
