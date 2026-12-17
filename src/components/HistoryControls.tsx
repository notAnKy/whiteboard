import { Magnet, Redo2, Undo2 } from 'lucide-react'
import { redo, undo, useHistoryStore } from '../store/historyStore'
import { useSettingsStore } from '../store/settingsStore'

const buttonClass =
  'flex h-9 items-center justify-center px-2.5 text-neutral-700 hover:bg-neutral-100 disabled:text-neutral-300 disabled:hover:bg-transparent'

/** Snap-to-grid switch, next to undo/redo. */
export function SnapToggle() {
  const on = useSettingsStore((s) => s.snapToGrid)
  const toggle = useSettingsStore((s) => s.toggleSnapToGrid)
  return (
    <button
      type="button"
      title={`Snap to grid: ${on ? 'on' : 'off'} (Ctrl + ')`}
      aria-label="Snap to grid"
      aria-pressed={on}
      onClick={toggle}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border shadow-sm ${
        on ? 'border-indigo-200 bg-indigo-100 text-indigo-700' : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100'
      }`}
    >
      <Magnet size={16} />
    </button>
  )
}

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
