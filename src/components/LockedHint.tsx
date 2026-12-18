import { Lock, LockOpen } from 'lucide-react'
import { useEffect } from 'react'
import { worldToScreen } from '../lib/camera'
import { getElementBounds, isLocked } from '../lib/elements'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/** After a click on a locked element: a small chip by its corner that says so, with a button to unlock it. */
export function LockedHint() {
  const id = useUiStore((s) => s.lockedHintId)
  const setHint = useUiStore((s) => s.setLockedHint)
  const element = useElementsStore((s) => s.elements.find((el) => el.id === id))
  const camera = useCameraStore((s) => s.camera)
  const showing = !!element && isLocked(element)

  useEffect(() => {
    if (!showing) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHint(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showing, setHint])

  if (!showing) return null
  // By the element's top-right corner, kept on screen.
  const box = getElementBounds(element)
  const corner = worldToScreen(camera, { x: box.x + box.width, y: box.y })
  const left = Math.min(Math.max(8, corner.x - 150), window.innerWidth - 200)
  const top = Math.min(Math.max(64, corner.y - 44), window.innerHeight - 60)

  return (
    <div
      role="status"
      className="absolute flex items-center gap-2 rounded-lg border border-neutral-200 bg-white py-1 pr-1 pl-2.5 text-sm text-neutral-600 shadow-md"
      style={{ left, top }}
    >
      <Lock size={14} className="text-neutral-400" />
      Locked
      <button
        type="button"
        className="flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
        onClick={() => {
          setHint(null)
          useElementsStore.getState().unlock([element.id])
        }}
      >
        <LockOpen size={13} /> Unlock
      </button>
    </div>
  )
}
