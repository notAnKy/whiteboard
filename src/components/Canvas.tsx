import type Konva from 'konva'
import { type PointerEvent, useRef } from 'react'
import { Layer, Stage } from 'react-konva'
import { useCameraControls } from '../hooks/useCameraControls'
import { useDrawingTool } from '../hooks/useDrawingTool'
import { useSelectTool } from '../hooks/useSelectTool'
import { useWindowSize } from '../hooks/useWindowSize'
import { isDrawingTool } from '../lib/tools'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import { ElementShape } from './ElementShape'
import { GridBackground } from './GridBackground'
import { SelectionOverlay } from './SelectionOverlay'

/** How wide the clickable band along a shape's outline is, in screen pixels. */
const HIT_WIDTH = 10

/**
 * The drawing surface: a Konva Stage that covers the whole window.
 * The camera moves and scales the Stage, so everything drawn inside the Layers
 * pans and zooms with the board.
 */
export function Canvas() {
  const { width, height } = useWindowSize()
  const camera = useCameraStore((s) => s.camera)
  const elements = useElementsStore((s) => s.elements)
  const tool = useToolStore((s) => s.tool)
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)

  const cameraControls = useCameraControls(containerRef)
  const drawingTool = useDrawingTool()
  const selectTool = useSelectTool(stageRef)

  const cursor =
    cameraControls.cursor ??
    (isDrawingTool(tool) ? 'crosshair' : tool === 'select' ? selectTool.cursor : null) ??
    'default'

  // Each tool checks for itself whether it's the active one.
  const pointerHandlers = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerDown(e)
      selectTool.onPointerDown(e)
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerMove(e)
      selectTool.onPointerMove(e)
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerUp(e)
      selectTool.onPointerUp(e)
    },
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerCancel(e)
      selectTool.onPointerCancel(e)
    },
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden bg-white"
      style={{ cursor }}
      {...cameraControls.handlers}
      {...pointerHandlers}
    >
      <GridBackground camera={camera} />
      <Stage
        ref={stageRef}
        className="relative"
        width={width}
        height={height}
        x={camera.x}
        y={camera.y}
        scaleX={camera.zoom}
        scaleY={camera.zoom}
      >
        <Layer>
          {elements.map((element) => (
            <ElementShape key={element.id} element={element} hitStrokeWidth={HIT_WIDTH / camera.zoom} />
          ))}
        </Layer>
        <SelectionOverlay zoom={camera.zoom} marquee={selectTool.marquee} />
      </Stage>
    </div>
  )
}
