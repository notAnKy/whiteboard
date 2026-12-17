import { useRef } from 'react'
import { Layer, Stage } from 'react-konva'
import { useCameraControls } from '../hooks/useCameraControls'
import { useDrawingTool } from '../hooks/useDrawingTool'
import { useWindowSize } from '../hooks/useWindowSize'
import { isDrawingTool } from '../lib/tools'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import { ElementShape } from './ElementShape'
import { GridBackground } from './GridBackground'

/**
 * The drawing surface: a Konva Stage that covers the whole window.
 * The camera moves and scales the Stage, so everything drawn inside the Layer
 * pans and zooms with the board.
 */
export function Canvas() {
  const { width, height } = useWindowSize()
  const camera = useCameraStore((s) => s.camera)
  const elements = useElementsStore((s) => s.elements)
  const tool = useToolStore((s) => s.tool)
  const containerRef = useRef<HTMLDivElement>(null)
  const cameraControls = useCameraControls(containerRef)
  const drawingHandlers = useDrawingTool()

  const cursor = cameraControls.cursor ?? (isDrawingTool(tool) ? 'crosshair' : 'default')

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden bg-white"
      style={{ cursor }}
      {...cameraControls.handlers}
      {...drawingHandlers}
    >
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
        {/* listening={false}: shapes don't need mouse events yet. Selecting them comes in Phase 4. */}
        <Layer listening={false}>
          {elements.map((element) => (
            <ElementShape key={element.id} element={element} />
          ))}
        </Layer>
      </Stage>
    </div>
  )
}
