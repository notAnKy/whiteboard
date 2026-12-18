import type Konva from 'konva'
import { type MouseEvent, type PointerEvent, useRef } from 'react'
import { Stage } from 'react-konva'
import { useCameraControls } from '../hooks/useCameraControls'
import { useDrawingTool } from '../hooks/useDrawingTool'
import { useEraserTool } from '../hooks/useEraserTool'
import { useImageInput } from '../hooks/useImageInput'
import { useLaserTool } from '../hooks/useLaserTool'
import { useSelectTool } from '../hooks/useSelectTool'
import { useTextTool } from '../hooks/useTextTool'
import { useWindowSize } from '../hooks/useWindowSize'
import { editOrCreateTextAt } from '../lib/actions'
import { screenToWorld } from '../lib/camera'
import { localPoint } from '../lib/dom'
import { hitTest } from '../lib/hitTest'
import { isDrawingTool } from '../lib/tools'
import { useCameraStore } from '../store/cameraStore'
import { useToolStore } from '../store/toolStore'
import { ElementsLayer } from './ElementsLayer'
import { GridBackground } from './GridBackground'
import { LaserOverlay } from './LaserOverlay'
import { SelectionOverlay } from './SelectionOverlay'
import { TableBar } from './TableBar'
import { TextEditor } from './TextEditor'

/** A small circle, centered on the pointer, for the eraser. */
const ERASER_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6" fill="white" stroke="black" stroke-width="1.5"/></svg>',
)}") 8 8, auto`

/**
 * The drawing surface: a Konva Stage that covers the whole window.
 * The camera moves and scales the Stage, so everything drawn inside the Layers
 * pans and zooms with the board.
 */
export function Canvas() {
  const { width, height } = useWindowSize()
  const camera = useCameraStore((s) => s.camera)
  const tool = useToolStore((s) => s.tool)
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)

  const cameraControls = useCameraControls(containerRef)
  const drawingTool = useDrawingTool()
  const selectTool = useSelectTool(stageRef)
  const textTool = useTextTool(stageRef)
  const eraserTool = useEraserTool(stageRef)
  const imageInput = useImageInput(containerRef)
  const laserTool = useLaserTool()

  const toolCursor = isDrawingTool(tool)
    ? 'crosshair'
    : tool === 'text'
      ? 'text'
      : tool === 'eraser'
        ? ERASER_CURSOR
        : tool === 'laser'
          ? 'none' // the laser draws its own red dot
        : tool === 'select'
          ? selectTool.cursor
          : null
  const cursor = cameraControls.cursor ?? toolCursor ?? 'default'

  // Each tool checks for itself whether it's the active one.
  const pointerHandlers = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerDown(e)
      selectTool.onPointerDown(e)
      textTool.onPointerDown(e)
      eraserTool.onPointerDown(e)
      laserTool.onPointerDown(e)
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerMove(e)
      selectTool.onPointerMove(e)
      eraserTool.onPointerMove(e)
      laserTool.onPointerMove(e)
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerUp(e)
      selectTool.onPointerUp(e)
      textTool.onPointerUp(e)
      eraserTool.onPointerUp(e)
      laserTool.onPointerUp(e)
    },
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => {
      drawingTool.onPointerCancel(e)
      selectTool.onPointerCancel(e)
      eraserTool.onPointerCancel(e)
      laserTool.onPointerCancel(e)
    },
    onPointerLeave: () => laserTool.onPointerLeave(),
  }

  // Double-click with Select: edit the text of what's there, or start a new text.
  const onDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (useToolStore.getState().tool !== 'select') return
    const screen = localPoint(e)
    const hit = hitTest(stageRef.current, screen)
    if (hit?.kind === 'control') return
    editOrCreateTextAt(screenToWorld(useCameraStore.getState().camera, screen), hit?.id ?? null)
  }

  return (
    <>
      <div
        ref={containerRef}
        className="absolute inset-0 overflow-hidden bg-white"
        style={{ cursor }}
        {...cameraControls.handlers}
        {...pointerHandlers}
        {...imageInput.handlers}
        onDoubleClick={onDoubleClick}
        // No browser menu on right-click or a long press on touch screens.
        onContextMenu={(e) => e.preventDefault()}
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
          <ElementsLayer zoom={camera.zoom} />
          <SelectionOverlay zoom={camera.zoom} marquee={selectTool.marquee} />
        </Stage>
        <LaserOverlay />
        {imageInput.dragging && (
          <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/40">
            <p className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-indigo-700 shadow-sm">
              Drop images to add them, or a .board file to open it
            </p>
          </div>
        )}
      </div>
      {/* Outside the canvas div, so clicks and drags inside the text box don't reach the tools. */}
      <TextEditor />
      <TableBar />
    </>
  )
}
