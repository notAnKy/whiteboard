import { nanoid } from 'nanoid'
import { type PointerEvent, useRef } from 'react'
import { findBindTarget } from '../lib/arrows'
import { type Point, screenToWorld } from '../lib/camera'
import { localPoint } from '../lib/dom'
import { snapEnabled, snapPoint } from '../lib/grid'
import { GUIDE_DISTANCE, guideTargets, snapPointToShapes } from '../lib/smartGuides'
import {
  type BoardElement,
  type Box,
  boxFromDrag,
  FRAME_COLOR,
  FRAME_FONT_SIZE,
  FRAME_SIZE,
  isFrame,
  isShape,
  linePatchFromPoints,
  snapAngle,
  STICKY_COLOR,
  STICKY_SIZE,
} from '../lib/elements'
import { LABEL_FONT_SIZE, NO_LABELS } from '../lib/lineLabels'
import { ACTOR_SIZE } from '../lib/shapes'
import {
  evenSizes,
  makeTable,
  MIN_COLUMN_WIDTH,
  NEW_TABLE_COLUMNS,
  NEW_TABLE_ROWS,
  tableLayout,
} from '../lib/tables'
import { type DrawingTool, isDrawingTool } from '../lib/tools'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { currentArrowStyle, currentFontSize, newElementDefaults } from '../store/styleStore'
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
  /** For the pen: the points so far, measured from `start`, and pen pressures (null for mouse/touch). */
  points: number[]
  pressures: number[] | null
  /** The boxes of what was already on the board, to line the new shape's corners up with (see smartGuides). */
  targets: Box[]
}

/**
 * Where a corner of a shape being drawn goes: the pointer, on the grid when snapping to the grid,
 * or else lined up with other shapes' edges and centers (with guides). Not for lines, arrows and
 * the pen, and not while Ctrl is held.
 */
function cornerPoint(e: PointerEvent<HTMLElement>, tool: DrawingTool, targets: Box[]): Point {
  const p = drawPoint(e, tool)
  const lines = tool === 'pen' || tool === 'line' || tool === 'arrow'
  if (lines || snapEnabled() || e.ctrlKey || e.metaKey) {
    useUiStore.getState().setGuides([])
    return p
  }
  const snapped = snapPointToShapes(p, targets, GUIDE_DISTANCE / useCameraStore.getState().camera.zoom)
  useUiStore.getState().setGuides(snapped.guides)
  return { x: snapped.x, y: snapped.y }
}

function pointerToWorld(e: PointerEvent<HTMLElement>): Point {
  return screenToWorld(useCameraStore.getState().camera, localPoint(e))
}

/** Where the pointer is on the board, on the nearest grid point when snapping (but never for the pen). */
function drawPoint(e: PointerEvent<HTMLElement>, tool: DrawingTool): Point {
  const p = pointerToWorld(e)
  return tool === 'pen' ? p : snapPoint(p)
}

function makeElement(
  tool: DrawingTool,
  id: string,
  start: Point,
  startBindId: string | undefined,
  pressures: number[] | null,
): BoardElement {
  const { x, y } = start
  const style = newElementDefaults()
  if (tool === 'pen') return { id, type: 'freedraw', x, y, points: [0, 0], pressures, ...style }
  const labels = { labels: NO_LABELS, fontSize: LABEL_FONT_SIZE }
  if (tool === 'line') return { id, type: 'line', x, y, points: [0, 0, 0, 0], ...labels, ...style }
  if (tool === 'table') return makeTable(id, x, y, style)
  if (tool === 'frame') {
    // Named "Frame 1", "Frame 2"... after the frames already on the board.
    const count = useElementsStore.getState().elements.filter(isFrame).length
    return {
      id,
      type: 'frame',
      x,
      y,
      width: 0,
      height: 0,
      rotation: 0,
      text: `Frame ${count + 1}`,
      fontSize: FRAME_FONT_SIZE,
      ...style,
      strokeColor: FRAME_COLOR,
      fillColor: 'transparent',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 1,
    }
  }
  if (tool === 'arrow') {
    return {
      id,
      type: 'arrow',
      x,
      y,
      points: [0, 0, 0, 0],
      start: startBindId ? { elementId: startBindId } : null,
      end: null,
      ...currentArrowStyle(),
      ...labels,
      ...style,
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
    fontSize: currentFontSize(),
    ...style,
    ...(tool === 'sticky' && { fillColor: STICKY_COLOR }),
  }
}

/**
 * Press, drag and release with a shape tool to draw it.
 * - Shift: square / circle, or snap a line or arrow to 15° steps
 * - Arrows starting or ending on a shape attach to it (the shape lights up); hold Ctrl to not attach
 * - Sticky notes and tables can also be placed with a plain click, and open for typing straight away;
 *   so can actors (stick figures), ready for their name
 * - Tables: the drag sets the size of a 3 × 3 table (rows grow if too short for a line of text)
 * - The pen follows the pointer freely, and uses pen pressure on a tablet; it stays picked after each stroke
 */
export function useDrawingTool() {
  const drawingRef = useRef<Drawing | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || drawingRef.current) return
    const { tool } = useToolStore.getState()
    if (!isDrawingTool(tool)) return

    const store = useElementsStore.getState()
    const targets = guideTargets(store.elements, new Set())
    const start = cornerPoint(e, tool, targets)
    const startBind =
      tool === 'arrow' && !e.ctrlKey
        ? findBindTarget(store.elements, start, [], useCameraStore.getState().camera.zoom)
        : undefined

    const id = nanoid()
    // Only a real pen reports useful pressure; a mouse always says 0.5.
    const pressures = tool === 'pen' && e.pointerType === 'pen' ? [e.pressure] : null
    store.clearSelection()
    store.addElement(makeElement(tool, id, start, startBind?.id, pressures))
    // Keep getting move/up events even if the pointer leaves the window.
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = {
      pointerId: e.pointerId,
      id,
      tool,
      start,
      current: start,
      startBindId: startBind?.id,
      points: [0, 0],
      pressures,
      targets,
    }
  }

  /** Add the pointer's latest positions to a pen stroke. */
  const extendPenStroke = (drawing: Drawing, e: PointerEvent<HTMLElement>) => {
    const { camera } = useCameraStore.getState()
    const rect = e.currentTarget.getBoundingClientRect()
    // The browser can bundle several moves into one event; use them all for a smoother line.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of events.length > 0 ? events : [e.nativeEvent]) {
      const p = screenToWorld(camera, { x: ev.clientX - rect.left, y: ev.clientY - rect.top })
      drawing.points.push(p.x - drawing.start.x, p.y - drawing.start.y)
      drawing.pressures?.push(ev.pressure)
    }
    useElementsStore.getState().updateElement(drawing.id, {
      points: [...drawing.points],
      pressures: drawing.pressures && [...drawing.pressures],
    })
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    const point = cornerPoint(e, drawing.tool, drawing.targets)
    drawing.current = point
    const store = useElementsStore.getState()

    if (drawing.tool === 'pen') {
      extendPenStroke(drawing, e)
    } else if (drawing.tool === 'arrow') {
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
    } else if (drawing.tool === 'table') {
      const table = store.elements.find((el) => el.id === drawing.id)
      if (table?.type !== 'table') return
      const box = boxFromDrag(drawing.start, point, e.shiftKey)
      store.updateElement(drawing.id, {
        x: box.x,
        y: box.y,
        ...tableLayout(table, {
          columns: evenSizes(box.width, NEW_TABLE_COLUMNS, MIN_COLUMN_WIDTH),
          rows: evenSizes(box.height, NEW_TABLE_ROWS),
        }),
      })
    } else if (drawing.tool === 'line') {
      const end = e.shiftKey ? snapAngle(drawing.start, point) : point
      store.updateElement(drawing.id, linePatchFromPoints([drawing.start, end]))
    } else {
      store.updateElement(drawing.id, boxFromDrag(drawing.start, point, e.shiftKey))
    }
  }

  /**
   * The drawing was interrupted (a second finger started a pinch, or the browser took over the
   * touch): take away what was being drawn.
   */
  const abort = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    drawingRef.current = null
    useUiStore.getState().setBindTarget(null)
    useUiStore.getState().setGuides([])
    useElementsStore.getState().removeElement(drawing.id)
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    const drawing = drawingRef.current
    if (!drawing || drawing.pointerId !== e.pointerId) return
    drawingRef.current = null
    useUiStore.getState().setBindTarget(null)
    useUiStore.getState().setGuides([])
    // Pen strokes are kept even if tiny (a click makes a dot), and the pen stays picked for the next stroke.
    if (drawing.tool === 'pen') return

    const { elements, removeElement, updateElement, setSelection, startEditing } = useElementsStore.getState()
    const element = elements.find((el) => el.id === drawing.id)
    const minSize = MIN_DRAW_SIZE / useCameraStore.getState().camera.zoom
    const dragged = Math.hypot(drawing.current.x - drawing.start.x, drawing.current.y - drawing.start.y)
    let tooSmall =
      !element || (isShape(element) ? element.width < minSize && element.height < minSize : dragged < minSize)

    // A plain click (no drag) places some things at a standard size.
    const clicked = tooSmall
    if (tooSmall && drawing.tool === 'actor') {
      // A click places a standard-size actor centered where you clicked.
      updateElement(drawing.id, {
        x: drawing.start.x - ACTOR_SIZE.width / 2,
        y: drawing.start.y - ACTOR_SIZE.height / 2,
        ...ACTOR_SIZE,
      })
      tooSmall = false
    }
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
    if (tooSmall && drawing.tool === 'frame') {
      // A click places a slide-sized frame centered where you clicked.
      updateElement(drawing.id, {
        x: drawing.start.x - FRAME_SIZE.width / 2,
        y: drawing.start.y - FRAME_SIZE.height / 2,
        ...FRAME_SIZE,
      })
      tooSmall = false
    }
    if (tooSmall && drawing.tool === 'table') {
      // A click places a standard-size table centered where you clicked.
      const { columns, rows, cells, width, height } = makeTable(drawing.id, 0, 0, newElementDefaults())
      updateElement(drawing.id, {
        columns,
        rows,
        cells,
        width,
        height,
        x: drawing.start.x - width / 2,
        y: drawing.start.y - height / 2,
      })
      tooSmall = false
    }
    if (tooSmall) removeElement(drawing.id)

    // Unless the tool is locked, go back to Select with the new shape selected, ready to adjust.
    const { locked, setTool } = useToolStore.getState()
    if (!locked) setTool('select')
    if (tooSmall) return

    const typeNow = drawing.tool === 'sticky' || drawing.tool === 'table' || (drawing.tool === 'actor' && clicked)
    if (typeNow && e.type === 'pointerup') startEditing(drawing.id)
    else if (!locked) setSelection([drawing.id])
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: abort,
  }
}
