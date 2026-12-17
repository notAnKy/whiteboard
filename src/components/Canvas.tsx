import { useRef } from 'react'
import { Layer, Stage } from 'react-konva'
import { useCameraControls } from '../hooks/useCameraControls'
import { useWindowSize } from '../hooks/useWindowSize'
import { useCameraStore } from '../store/cameraStore'
import { GridBackground } from './GridBackground'

/**
 * The drawing surface: a Konva Stage that covers the whole window.
 * The camera moves and scales the Stage, so everything drawn inside the Layer
 * pans and zooms with the board.
 */
export function Canvas() {
  const { width, height } = useWindowSize()
  const camera = useCameraStore((s) => s.camera)
  const containerRef = useRef<HTMLDivElement>(null)
  const { cursor, handlers } = useCameraControls(containerRef)

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden bg-white" style={{ cursor }} {...handlers}>
      <GridBackground camera={camera} />
      <Stage
        className="relative"
        width={width}
        height={height}
        x={camera.x}
        y={camera.y}
        scaleX={camera.zoom}
        scaleY={camera.zoom}
      >
        <Layer />
      </Stage>
    </div>
  )
}
