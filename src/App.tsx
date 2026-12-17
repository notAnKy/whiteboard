import { useEffect } from 'react'
import { CircleHelp } from 'lucide-react'
import { Canvas } from './components/Canvas'
import { HistoryControls } from './components/HistoryControls'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { StylePanel } from './components/StylePanel'
import { Toolbar } from './components/Toolbar'
import { ZoomControls } from './components/ZoomControls'
import { useClipboard } from './hooks/useClipboard'
import { useEditShortcuts } from './hooks/useEditShortcuts'
import { useToolShortcuts } from './hooks/useToolShortcuts'
import { useElementsStore } from './store/elementsStore'
import { startHistory } from './store/historyStore'
import { useUiStore } from './store/uiStore'

export default function App() {
  useToolShortcuts()
  useEditShortcuts()
  useClipboard()
  useEffect(() => startHistory(), [])
  const isEmpty = useElementsStore((s) => s.elements.length === 0)

  return (
    <main className="relative h-full w-full">
      <Canvas />

      {/* Hint shown on the empty board. pointer-events-none lets clicks go through to the canvas. */}
      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-neutral-400">
          <p className="text-2xl font-medium">Your whiteboard</p>
          <p className="text-sm">Pick a shape from the toolbar and drag to draw · Double-click to write text</p>
          <p className="text-sm">Paste a screenshot with Ctrl+V or drop images here</p>
          <p className="text-sm">Scroll or Space + drag to move around · Ctrl + scroll to zoom</p>
        </div>
      )}

      <Toolbar />
      <StylePanel />
      <div className="absolute bottom-4 left-4 flex gap-2">
        <ZoomControls />
        <HistoryControls />
      </div>
      <button
        type="button"
        title="Keyboard shortcuts (?)"
        aria-label="Keyboard shortcuts"
        className="absolute right-4 bottom-4 flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 shadow-sm hover:bg-neutral-100"
        onClick={() => useUiStore.getState().setHelpOpen(true)}
      >
        <CircleHelp size={18} />
      </button>
      <ShortcutsDialog />
    </main>
  )
}
