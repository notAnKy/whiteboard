import { FolderOpen, Image, Keyboard, Menu, Save, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { clearBoard, openBoardPicker, saveBoardToFile } from '../lib/fileActions'
import { useUiStore } from '../store/uiStore'

function MenuItem({ icon, label, keys, onClick }: { icon: ReactNode; label: string; keys?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
    >
      <span className="text-neutral-500">{icon}</span>
      <span className="flex-1">{label}</span>
      {keys && <span className="text-xs text-neutral-400">{keys}</span>}
    </button>
  )
}

/** The ☰ menu in the top-right corner: open, save, export, clear, shortcuts. */
export function MainMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // Close when clicking anywhere else or pressing Esc.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !rootRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  /** Run a menu item and close the menu. */
  const pick = (action: () => void) => () => {
    setOpen(false)
    action()
  }
  const ui = useUiStore.getState()

  return (
    <div ref={rootRef} className="absolute top-4 right-4">
      <button
        type="button"
        title="Menu"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 shadow-sm ${
          open ? 'bg-indigo-100 text-indigo-700' : 'bg-white text-neutral-700 hover:bg-neutral-100'
        }`}
      >
        <Menu size={18} />
      </button>
      {open && (
        <div role="menu" className="absolute top-13 right-0 w-64 rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg">
          <MenuItem icon={<FolderOpen size={16} />} label="Open…" keys="Ctrl+O" onClick={pick(() => void openBoardPicker())} />
          <MenuItem icon={<Save size={16} />} label="Save to file…" keys="Ctrl+S" onClick={pick(() => void saveBoardToFile())} />
          <MenuItem icon={<Image size={16} />} label="Export image…" keys="Ctrl+Shift+E" onClick={pick(() => ui.setExportOpen(true))} />
          <div className="my-1 h-px bg-neutral-200" />
          <MenuItem icon={<Trash2 size={16} />} label="Clear board" onClick={pick(clearBoard)} />
          <MenuItem icon={<Keyboard size={16} />} label="Keyboard shortcuts" keys="?" onClick={pick(() => ui.setHelpOpen(true))} />
          <p className="px-2.5 pt-2 pb-1 text-xs leading-snug text-neutral-400">
            Your board is saved in this browser as you work. Save to file to keep a copy or move it to another computer.
          </p>
        </div>
      )}
    </div>
  )
}
