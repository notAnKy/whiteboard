import { Redo2, Undo2 } from 'lucide-react'
import { redo, undo, useHistoryStore } from '../store/historyStore'

const buttonClass =
  'flex h-9 items-center justify-center px-2.5 text-neutral-700 hover:bg-neutral-100 disabled:text-neutral-300 disabled:hover:bg-transparent'

/** Undo and redo buttons, next to the zoom box. */
export function HistoryControls() {
  const canUndo = useHistoryStore((s) => s.past.length > 0)
  const canRedo = useHistoryStore((s) => s.future.length > 0)

  return (
    <div className="flex overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
      <button type="button" className={buttonClass} title="Undo (Ctrl + Z)" aria-label="Undo" disabled={!canUndo} onClick={undo}>
        <Undo2 size={16} />
      </button>
      <button
        type="button"
        className={buttonClass}
        title="Redo (Ctrl + Shift + Z or Ctrl + Y)"
        aria-label="Redo"
        disabled={!canRedo}
        onClick={redo}
      >
        <Redo2 size={16} />
      </button>
    </div>
  )
}
