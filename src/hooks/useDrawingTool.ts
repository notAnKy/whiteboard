import { nanoid } from 'nanoid'
import { type PointerEvent, useRef } from 'react'
import { findBindTarget } from '../lib/arrows'
import { type Point, screenToWorld } from '../lib/camera'
import { localPoint } from '../lib/dom'
import {
  type BoardElement,
  boxFromDrag,
  DEFAULT_STYLE,
  linePatchFromPoints,
  snapAngle,
  STICKY_COLOR,
  STICKY_SIZE,
} from '../lib/elements'
import { DEFAULT_FONT_SIZE } from '../lib/text'
import { type DrawingTool, isDrawingTool } from '../lib/tools'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import { useUiStore } from '../store/uiStore'

/** Shapes smaller than this many screen pixels are treated as a stray click and thrown away. */
const MIN_DRAW_SIZE = 3

type Drawing = {
  pointerId: number
  id: string
  tool: DrawingTool
  /** Where the press happened. */
  start: Point
  /** Where the pointer is now. */
  current: Point
  /** For arrows: the shape the start is attached to. */
  startBindId?: string
}

function pointerToWorld(e: PointerEvent<HTMLElement>): Point {
  return screenToWorld(useCameraStore.getState().camera, localPoint(e))
}

function makeElement(tool: DrawingTool, id: string, start: Point, startBindId?: string): BoardElement {
  const { x, y } = start
  if (tool === 'line') return { id, type: 'line', x, y, points: [0, 0, 0, 0], ...DEFAULT_STYLE }
  if (tool === 'arrow') {
    return {
      id,
      type: 'arrow',
      x,
      y,
      points: [0, 0, 0, 0],
      start: startBindId ? { elementId: startBindId } : null,
      end: null,
      startHead: false,
      endHead: true,
      ...DEFAULT_STYLE,
    }
  }
  return {
    id,
    type: tool,
    x,
    y,
    width: 0,
    height: 0,
    rotation: 0,
    text: '',
    fontSize: DEFAULT_FONT_SIZE,
    ...DEFAULT_STYLE,
    ...(tool === 'sticky' && { fillColor: STICKY_COLOR }),
  }
}

/**
 * Press, drag and release with a shape tool to draw it.
 * - Shift: square / circle, or snap a line or arrow to 15° steps
 * - Arrows starting or ending on a shape attach to it (the shape lights up); hold Ctrl to not attach
 * - Sticky notes can also be placed with a plain click, and open for typing straight away
 */
export function useDrawingTool() {
  const drawingRef = useRef<Drawing | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || drawingRef.current) return
    const { tool } = useToolStore.getState()
    if (!isDrawingTool(tool)) return

    const start = pointerToWorld(e)
    const store = useElementsStore.getState()
    const startBind =
      tool === 'arrow' && !e.ctrlKey
        ? findBindTarget(store.elements, start, [], useCameraStore.getState().camera.zoom)
        : undefined

    const id = nanoid()
    store.clearSelection()
    store.addElement(makeElement(tool, id, start, startBind?.id))
    // Keep getting move/up events even if the pointer leaves the window.
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = { pointerId: e.pointerId, id, tool, start, current: start, startBindId: startBind?.id }
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    const point = pointerToWorld(e)
    drawing.current = point
    const store = useElementsStore.getState()

    if (drawing.tool === 'arrow') {
      const target = e.ctrlKey
        ? undefined
        : findBindTarget(store.elements, point, [drawing.id, drawing.startBindId], useCameraStore.getState().camera.zoom)
      useUiStore.getState().setBindTarget(target?.id ?? null)
      const end = e.shiftKey && !target ? snapAngle(drawing.start, point) : point
      // The store moves attached ends onto the shapes' outlines.
      store.updateElement(drawing.id, {
        ...linePatchFromPoints([drawing.start, end]),
        end: target ? { elementId: target.id } : null,
      })
    } else if (drawing.tool === 'line') {
      const end = e.shiftKey ? snapAngle(drawing.start, point) : point
      store.updateElement(drawing.id, linePatchFromPoints([drawing.start, end]))
    } else {
      store.updateElement(drawing.id, boxFromDrag(drawing.start, point, e.shiftKey))
    }
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    drawingRef.current = null
    useUiStore.getState().setBindTarget(null)

    const { elements, removeElement, updateElement, setSelection, startEditing } = useElementsStore.getState()
    const element = elements.find((el) => el.id === drawing.id)
    const minSize = MIN_DRAW_SIZE / useCameraStore.getState().camera.zoom
    const dragged = Math.hypot(drawing.current.x - drawing.start.x, drawing.current.y - drawing.start.y)
    let tooSmall =
      !element ||
      (element.type === 'line' || element.type === 'arrow'
        ? dragged < minSize
        : element.width < minSize && element.height < minSize)

    if (tooSmall && drawing.tool === 'sticky') {
      // A click places a standard-size note centered where you clicked.
      const half = STICKY_SIZE / 2
      updateElement(drawing.id, {
        x: drawing.start.x - half,
        y: drawing.start.y - half,
        width: STICKY_SIZE,
        height: STICKY_SIZE,
      })
      tooSmall = false
    }
    if (tooSmall) removeElement(drawing.id)

    // Unless the tool is locked, go back to Select with the new shape selected, ready to adjust.
    const { locked, setTool } = useToolStore.getState()
    if (!locked) setTool('select')
    if (tooSmall) return

    if (drawing.tool === 'sticky' && e.type === 'pointerup') startEditing(drawing.id)
    else if (!locked) setSelection([drawing.id])
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
  }
}
