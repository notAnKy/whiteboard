import { Canvas } from './components/Canvas'
import { ZoomControls } from './components/ZoomControls'

export default function App() {
  return (
    <main className="relative h-full w-full">
      <Canvas />

      {/* Hint shown on the empty board. pointer-events-none lets clicks go through to the canvas. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-neutral-400">
        <p className="text-2xl font-medium">Your whiteboard</p>
        <p className="text-sm">Scroll or Space + drag to move around · Ctrl + scroll to zoom</p>
      </div>

      <ZoomControls />
    </main>
  )
}
