import { Canvas } from './components/Canvas'

export default function App() {
  return (
    <main className="relative h-full w-full">
      <Canvas />

      {/* Hint shown on the empty board. pointer-events-none lets clicks go through to the canvas. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-neutral-400">
        <p className="text-2xl font-medium">Your whiteboard</p>
        <p className="text-sm">Drawing tools are coming next.</p>
      </div>
    </main>
  )
}
