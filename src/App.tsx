import { Canvas } from './components/Canvas'
import { StylePanel } from './components/StylePanel'
import { Toolbar } from './components/Toolbar'
import { ZoomControls } from './components/ZoomControls'
import { useEditShortcuts } from './hooks/useEditShortcuts'
import { useToolShortcuts } from './hooks/useToolShortcuts'
import { useElementsStore } from './store/elementsStore'

export default function App() {
  useToolShortcuts()
  useEditShortcuts()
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
      <ZoomControls />
    </main>
  )
}
