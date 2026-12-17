import { Minus, Plus } from 'lucide-react'
import { MAX_ZOOM, MIN_ZOOM, viewportCenter, ZOOM_STEP } from '../lib/camera'
import { useCameraStore } from '../store/cameraStore'

const buttonClass =
  'flex h-9 items-center justify-center px-2.5 text-neutral-700 hover:bg-neutral-100 disabled:text-neutral-300 disabled:hover:bg-transparent'

/** The −, 100%, + box in the bottom-left corner. Clicking the percentage goes back to 100%. */
export function ZoomControls() {
  const zoom = useCameraStore((s) => s.camera.zoom)
  const zoomBy = useCameraStore((s) => s.zoomBy)
  const zoomTo = useCameraStore((s) => s.zoomTo)

  return (
    <div className="absolute bottom-4 left-4 flex overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
      <button
        type="button"
        className={buttonClass}
        title="Zoom out (Ctrl + -)"
        aria-label="Zoom out"
        disabled={zoom <= MIN_ZOOM}
        onClick={() => zoomBy(viewportCenter(), 1 / ZOOM_STEP)}
      >
        <Minus size={16} />
      </button>
      <button
        type="button"
        className={`${buttonClass} min-w-16 text-sm tabular-nums`}
        title="Reset zoom (Ctrl + 0)"
        aria-label="Reset zoom to 100%"
        onClick={() => zoomTo(viewportCenter(), 1)}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        className={buttonClass}
        title="Zoom in (Ctrl + =)"
        aria-label="Zoom in"
        disabled={zoom >= MAX_ZOOM}
        onClick={() => zoomBy(viewportCenter(), ZOOM_STEP)}
      >
        <Plus size={16} />
      </button>
    </div>
  )
}
