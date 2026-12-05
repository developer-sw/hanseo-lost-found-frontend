import { useEffect, useId, useRef, useState } from 'react'
import { useNotifications } from '../hooks/useNotifications'
import { Icon } from './Icon'
import { NotificationList } from './NotificationList'

export function NotificationBell({ current }: { current: boolean }) {
  const { state } = useNotifications()
  const [open, setOpen] = useState(false)
  const id = useId()
  const disclosure = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const count = state.unread

  function dismiss(restoreFocus: boolean) {
    panel.current?.close()
    setOpen(false)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const dialog = panel.current
    if (!open || !dialog) return
    const narrow = window.matchMedia('(max-width: 767px)')

    function show() {
      if (!dialog) return
      if (dialog.open) dialog.close()
      if (narrow.matches) dialog.showModal()
      else dialog.show()
      closeButton.current?.focus({ preventScroll: true })
    }
    function outside(event: PointerEvent) {
      if (narrow.matches && event.target === dialog && dialog) {
        const rect = dialog.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss(true)
      } else if (!narrow.matches && event.target instanceof Node && !disclosure.current?.contains(event.target)) dismiss(true)
    }
    function focusOutside(event: FocusEvent) {
      if (!narrow.matches && event.target instanceof Node && !disclosure.current?.contains(event.target)) dismiss(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      dismiss(true)
    }

    show()
    narrow.addEventListener('change', show)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', focusOutside)
    // A successful retry removes the focused button from the non-modal desktop dialog.
    document.addEventListener('keydown', escape)
    return () => {
      narrow.removeEventListener('change', show)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', focusOutside)
      document.removeEventListener('keydown', escape)
      dialog.close()
    }
  }, [open])

  return (
    <div className="notification-disclosure" ref={disclosure}>
      <button type="button" ref={trigger} className="site-header__notifications" aria-label={count === undefined ? '알림' : `알림, 읽지 않은 알림 ${count}건`}
        aria-expanded={open} aria-controls={id} aria-haspopup="dialog" aria-current={current ? 'page' : undefined}
        onClick={() => open ? dismiss(true) : setOpen(true)}>
        <Icon name="bell" size={22} />
        {count !== undefined && count > 0 && <span className="notification-badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
      </button>
      <dialog className="notification-popover" id={id} ref={panel} aria-labelledby={id + '-title'} onCancel={event => { event.preventDefault(); dismiss(true) }}>
        {open && <>
          <header><h2 id={id + '-title'}>알림</h2><button ref={closeButton} type="button" className="notification-close" onClick={() => dismiss(true)} aria-label="알림 닫기"><Icon name="x" size={21} /></button></header>
          <NotificationList />
          {!current && <a className="notification-popover__all" href="/account?tab=notifications">전체 알림 보기 <Icon name="arrow-right" size={17} /></a>}
        </>}
      </dialog>
    </div>
  )
}
