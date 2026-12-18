import { Download, Frame } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { goToFrame } from '../lib/frameNavigation'
import { framesInOrder } from '../lib/frames'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/**
 * The list of frames, by the zoom box (shown once the board has a frame): click one to jump to it,
 * or export it on its own. Page Down / Page Up go through them in order, like slides.
 */
export function FramesMenu() {
  const elements = useElementsStore((s) => s.elements)
  const currentId = useUiStore((s) => s.currentFrameId)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const frames = framesInOrder(elements)

  // Close when clicking anywhere else, or with Esc.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (frames.length === 0) return null

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        title="Frames (Page Down / Page Up: next / previous)"
        aria-label="Frames"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm shadow-sm ${
          open ? 'border-indigo-200 bg-indigo-100 text-indigo-700' : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100'
        }`}
      >
        <Frame size={16} />
        <span className="tabular-nums">{frames.length}</span>
      </button>
      {open && (
        <div role="menu" aria-label="Frames" className="absolute bottom-11 left-0 max-h-80 w-60 overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg">
          <p className="px-2 pt-1 pb-1.5 text-xs text-neutral-400">Frames · Page Down / Page Up to step through</p>
          {frames.map((frame, i) => (
            <div key={frame.id} className={`group flex items-center rounded-md ${frame.id === currentId ? 'bg-indigo-50' : 'hover:bg-neutral-100'}`}>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  goToFrame(frame.id)
                }}
                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm text-neutral-700"
              >
                <span className="w-4 shrink-0 text-right text-xs text-neutral-400 tabular-nums">{i + 1}</span>
                <span className="truncate">{frame.text || 'Frame'}</span>
              </button>
              <button
                type="button"
                title="Export this frame"
                aria-label={`Export ${frame.text || 'frame'}`}
                onClick={() => {
                  setOpen(false)
                  useUiStore.getState().exportFrame(frame.id)
                }}
                className="mr-1 rounded p-1 text-neutral-400 opacity-0 group-hover:opacity-100 hover:bg-neutral-200 hover:text-neutral-700 focus:opacity-100"
              >
                <Download size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
