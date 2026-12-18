import { useEffect, useRef } from 'react'
import { useUiStore } from '../store/uiStore'

/** A yes/no question (see askConfirm). Esc or clicking outside means Cancel; Enter confirms. */
export function ConfirmDialog() {
  const confirm = useUiStore((s) => s.confirm)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!confirm) return
    confirmRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        confirm.resolve(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [confirm])

  if (!confirm) return null
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/20 p-6" onClick={() => confirm.resolve(false)}>
      <div
        role="alertdialog"
        aria-label={confirm.message}
        className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm leading-relaxed text-neutral-700">{confirm.message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => confirm.resolve(false)}
            className="h-9 rounded-md border border-neutral-200 px-4 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => confirm.resolve(true)}
            className="h-9 rounded-md bg-indigo-500 px-4 text-sm font-medium text-[white] hover:bg-indigo-600"
          >
            {confirm.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
