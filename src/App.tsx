import { useEffect, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { Canvas } from './components/Canvas'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ExportDialog } from './components/ExportDialog'
import { ShareDialog } from './components/ShareDialog'
import { HistoryControls, SnapToggle } from './components/HistoryControls'
import { FindBar } from './components/FindBar'
import { FramesMenu } from './components/FramesMenu'
import { LockedHint } from './components/LockedHint'
import { MainMenu } from './components/MainMenu'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { TemplatesDialog } from './components/TemplatesDialog'
import { Toast } from './components/Toast'
import { StylePanel } from './components/StylePanel'
import { Toolbar } from './components/Toolbar'
import { ZoomControls } from './components/ZoomControls'
import { useClipboard } from './hooks/useClipboard'
import { useDocumentTitle } from './hooks/useDocumentTitle'
import { useEditShortcuts } from './hooks/useEditShortcuts'
import { useToolShortcuts } from './hooks/useToolShortcuts'
import { loadSavedBoard, startAutosave } from './lib/autosave'
import { openLaunchedFiles } from './lib/fileActions'
import { listenForSharedLinks } from './lib/shareLink'
import { BOARD_BACKGROUND, useDarkMode } from './lib/theme'
import { useElementsStore } from './store/elementsStore'
import { startHistory } from './store/historyStore'
import { useUiStore } from './store/uiStore'

export default function App() {
  useToolShortcuts()
  useEditShortcuts()
  useClipboard()
  useDocumentTitle()
  const isEmpty = useElementsStore((s) => s.elements.length === 0)
  const [ready, setReady] = useState(false)
  const dark = useDarkMode()

  // Dark mode: the "dark" class switches the interface's colors (index.css), and the browser's own bars follow.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BOARD_BACKGROUND.dark : BOARD_BACKGROUND.light)
  }, [dark])

  // Put back the board saved in this browser, then start recording undo steps and saving changes.
  useEffect(() => {
    let cancelled = false
    let stop = () => {}
    loadSavedBoard()
      .catch(() => useUiStore.getState().showToast("Couldn't open the board saved in this browser."))
      .finally(() => {
        if (cancelled) return
        const stopHistory = startHistory()
        const stopAutosave = startAutosave()
        // A board shared in the link opens on top of the saved one (asking first if there's unsaved work).
        const stopSharedLinks = listenForSharedLinks()
        stop = () => {
          stopHistory()
          stopAutosave()
          stopSharedLinks()
        }
        setReady(true)
        // A .board file the installed app was opened with goes on top of the saved board (asking first if needed).
        openLaunchedFiles()
      })
    return () => {
      cancelled = true
      stop()
    }
  }, [])

  // Nothing to show until the saved board is back (a moment), so nothing drawn meanwhile gets replaced.
  if (!ready) return <main className="h-full w-full bg-white" />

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
          <button
            type="button"
            onClick={() => useUiStore.getState().setTemplatesOpen(true)}
            className="pointer-events-auto mt-3 rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 shadow-sm hover:border-indigo-300 hover:text-indigo-700"
          >
            Start from a template
          </button>
        </div>
      )}

      <Toolbar />
      <StylePanel />
      <div className="absolute bottom-4 left-4 flex gap-2">
        <ZoomControls />
        <HistoryControls />
        <SnapToggle />
        <FramesMenu />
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
      <LockedHint />
      <FindBar />
      <MainMenu />
      <ShortcutsDialog />
      <ExportDialog />
      <ShareDialog />
      <TemplatesDialog />
      <ConfirmDialog />
      <Toast />
    </main>
  )
}
