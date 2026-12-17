import { nanoid } from 'nanoid'
import { type PointerEvent, useRef } from 'react'
import { type Point, screenToWorld } from '../lib/camera'
import { type BoardElement, boxFromDrag, DEFAULT_STYLE, snapAngle } from '../lib/elements'
import { type DrawingTool, isDrawingTool } from '../lib/tools'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'

/** Shapes smaller than this many screen pixels are treated as a stray click and thrown away. */
const MIN_DRAW_SIZE = 3

type Drawing = { pointerId: number; id: string; tool: DrawingTool; start: Point }

/** Board position under the pointer. */
function pointerToWorld(e: PointerEvent<HTMLElement>): Point {
  const rect = e.currentTarget.getBoundingClientRect()
  const { camera } = useCameraStore.getState()
  return screenToWorld(camera, { x: e.clientX - rect.left, y: e.clientY - rect.top })
}

/**
 * Press, drag and release with a shape tool to draw it.
 * Hold Shift for a square / circle, or to snap a line to 15° steps.
 */
export function useDrawingTool() {
  const drawingRef = useRef<Drawing | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || drawingRef.current) return
    const { tool } = useToolStore.getState()
    if (!isDrawingTool(tool)) return

    const start = pointerToWorld(e)
    const id = nanoid()
    const element: BoardElement =
      tool === 'line'
        ? { id, type: 'line', x: start.x, y: start.y, points: [0, 0, 0, 0], ...DEFAULT_STYLE }
        : { id, type: tool, x: start.x, y: start.y, width: 0, height: 0, rotation: 0, ...DEFAULT_STYLE }

    const store = useElementsStore.getState()
    store.clearSelection()
    store.addElement(element)
    // Keep getting move/up events even if the pointer leaves the window.
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = { pointerId: e.pointerId, id, tool, start }
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    const point = pointerToWorld(e)
    const { updateElement } = useElementsStore.getState()

    if (drawing.tool === 'line') {
      const end = e.shiftKey ? snapAngle(drawing.start, point) : point
      updateElement(drawing.id, { points: [0, 0, end.x - drawing.start.x, end.y - drawing.start.y] })
    } else {
      updateElement(drawing.id, boxFromDrag(drawing.start, point, e.shiftKey))
    }
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    drawingRef.current = null

    const { elements, removeElement, setSelection } = useElementsStore.getState()
    const element = elements.find((el) => el.id === drawing.id)
    const minSize = MIN_DRAW_SIZE / useCameraStore.getState().camera.zoom
    const tooSmall =
      !element ||
      (element.type === 'line'
        ? Math.hypot(element.points[2], element.points[3]) < minSize
        : element.width < minSize && element.height < minSize)
    if (tooSmall) removeElement(drawing.id)

    // Unless the tool is locked, go back to Select with the new shape selected, ready to adjust.
    const { locked, setTool } = useToolStore.getState()
    if (!locked) {
      setTool('select')
      if (!tooSmall) setSelection([drawing.id])
    }
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
  }
}
