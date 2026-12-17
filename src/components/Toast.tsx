import { useEffect } from 'react'
import { useUiStore } from '../store/uiStore'

/** How long a message stays up, in milliseconds. */
const DURATION = 3500

/** A short message at the bottom of the screen, like "Board saved". */
export function Toast() {
  const toast = useUiStore((s) => s.toast)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => useUiStore.getState().hideToast(), DURATION)
    return () => clearTimeout(timer)
  }, [toast])

  if (!toast) return null
  return (
    <div
      role="status"
      className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 rounded-lg bg-neutral-800 px-4 py-2 text-sm text-white shadow-lg"
    >
      {toast.message}
    </div>
  )
}
