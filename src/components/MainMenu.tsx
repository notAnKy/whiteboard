import {
  Download,
  FilePlus2,
  FolderOpen,
  Image,
  Keyboard,
  LayoutTemplate,
  Link2,
  LockOpen,
  Menu,
  Monitor,
  Moon,
  Save,
  Search,
  Sun,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { clearBoard, openBoardPicker, saveBoard, saveBoardAs } from '../lib/fileActions'
import { isLocked } from '../lib/elements'
import { installApp, useInstallStore } from '../lib/install'
import { unlockAll } from '../lib/lock'
import { useElementsStore } from '../store/elementsStore'
import { hasUnsavedChanges, useFileStore } from '../store/fileStore'
import { type ThemeSetting, useSettingsStore } from '../store/settingsStore'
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

const THEMES: { id: ThemeSetting; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
]

/** Light, dark, or follow the computer or phone (Alt + Shift + D switches light and dark). */
function ThemeSwitch() {
  const theme = useSettingsStore((s) => s.theme)
  const setTheme = useSettingsStore((s) => s.setTheme)
  return (
    <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 text-sm text-neutral-700">
      <span title="Alt + Shift + D switches light and dark">Theme</span>
      <div className="flex rounded-md bg-neutral-100 p-0.5" role="radiogroup" aria-label="Theme">
        {THEMES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={theme === id}
            title={id === 'system' ? 'Same as your computer or phone' : label}
            onClick={() => setTheme(id)}
            className={`flex h-7 items-center gap-1 rounded px-1.5 text-xs font-medium ${
              theme === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-neutral-600 hover:text-neutral-800'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Which file the board belongs to, and whether it has unsaved changes. */
function FileStatus() {
  const name = useFileStore((s) => s.name)
  const handle = useFileStore((s) => s.handle)
  const savedElements = useFileStore((s) => s.savedElements)
  const elements = useElementsStore((s) => s.elements)
  if (!name) return null
  const unsaved = hasUnsavedChanges(elements, savedElements)
  return (
    <div className="mb-1 rounded-md bg-neutral-50 px-2.5 py-2 text-xs leading-snug">
      <p className="truncate font-medium text-neutral-700" title={name}>
        {name}
      </p>
      <p className={unsaved ? 'text-amber-600' : 'text-neutral-400'}>
        {unsaved ? 'Unsaved changes · Ctrl+S to save' : 'All changes saved to this file'}
      </p>
      {!handle && (
        <p className="mt-1 text-neutral-400">This browser saves a new copy to your downloads each time.</p>
      )}
    </div>
  )
}

/** The ☰ menu in the top-right corner: open, save, export, clear, shortcuts. */
export function MainMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const fileName = useFileStore((s) => s.name)
  const canInstall = useInstallStore((s) => s.prompt !== null)
  const lockedCount = useElementsStore((s) => s.elements.filter(isLocked).length)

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
          <FileStatus />
          <MenuItem icon={<FolderOpen size={16} />} label="Open…" keys="Ctrl+O" onClick={pick(() => void openBoardPicker())} />
          <MenuItem
            icon={<Save size={16} />}
            label={fileName ? 'Save' : 'Save to file…'}
            keys="Ctrl+S"
            onClick={pick(() => void saveBoard())}
          />
          <MenuItem icon={<FilePlus2 size={16} />} label="Save as…" keys="Ctrl+Shift+S" onClick={pick(() => void saveBoardAs())} />
          <MenuItem icon={<Image size={16} />} label="Export (PNG, SVG, PDF)…" keys="Ctrl+Shift+E" onClick={pick(() => ui.setExportOpen(true))} />
          <MenuItem icon={<Search size={16} />} label="Find on board…" keys="Ctrl+F" onClick={pick(() => ui.setFindOpen(true))} />
          <MenuItem icon={<Link2 size={16} />} label="Share link…" onClick={pick(() => ui.setShareOpen(true))} />
          <div className="my-1 h-px bg-neutral-200" />
          <MenuItem icon={<LayoutTemplate size={16} />} label="Templates…" onClick={pick(() => ui.setTemplatesOpen(true))} />
          {lockedCount > 0 && (
            <MenuItem icon={<LockOpen size={16} />} label={`Unlock everything (${lockedCount})`} onClick={pick(unlockAll)} />
          )}
          <MenuItem icon={<Trash2 size={16} />} label="Clear board" onClick={pick(clearBoard)} />
          <MenuItem icon={<Keyboard size={16} />} label="Keyboard shortcuts" keys="?" onClick={pick(() => ui.setHelpOpen(true))} />
          <div className="my-1 h-px bg-neutral-200" />
          <ThemeSwitch />
          {canInstall && (
            <MenuItem icon={<Download size={16} />} label="Install app" onClick={pick(() => void installApp())} />
          )}
          <p className="px-2.5 pt-2 pb-1 text-xs leading-snug text-neutral-400">
            Your board is saved in this browser as you work. Save to file to keep a copy or move it to another computer.
          </p>
        </div>
      )}
    </div>
  )
}
