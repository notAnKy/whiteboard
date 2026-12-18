import { nanoid } from 'nanoid'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { currentArrowStyle, newElementDefaults } from '../store/styleStore'
import { useToolStore } from '../store/toolStore'
import type { Point } from './camera'
import { type ArrowElement, type BoardElement, type Box, getElementBounds, type ShapeElement, type TableElement } from './elements'
import { LABEL_FONT_SIZE, NO_LABELS } from './lineLabels'
import { tableLayout } from './tables'

/**
 * Quick connect: + buttons around a shape that add a connected copy of it in one go (or, dragged,
 * draw an arrow to another shape). Builds flowcharts and diagrams without switching tools.
 */

export type Direction = 'up' | 'down' | 'left' | 'right'
export const DIRECTIONS: Direction[] = ['up', 'right', 'down', 'left']

/** Space between a shape and the one quick connect adds, in board pixels. */
const GAP = 80
/** How far outside the shape the + buttons sit, in screen pixels (clear of the resize and rotate handles). */
const HANDLE_OFFSET = 40

const STEP: Record<Direction, Point> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }

export type Connectable = (ShapeElement & { type: Exclude<ShapeElement['type'], 'text'> }) | TableElement

/** Shapes, sticky notes and tables get + buttons; text, lines, pen strokes and images don't. */
export function isConnectable(el: BoardElement | undefined): el is Connectable {
  return !!el && ((el.type !== 'text' && el.type !== 'frame' && 'text' in el) || el.type === 'table')
}

/** Where the four + buttons go: the middle of each side of the shape's box, a little outside it. */
export function handlePositions(el: Connectable, zoom: number): { dir: Direction; x: number; y: number }[] {
  const b = getElementBounds(el)
  const off = HANDLE_OFFSET / zoom
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  return [
    { dir: 'up', x: cx, y: b.y - off },
    { dir: 'right', x: b.x + b.width + off, y: cy },
    { dir: 'down', x: cx, y: b.y + b.height + off },
    { dir: 'left', x: b.x - off, y: cy },
  ]
}

function overlaps(a: Box, b: Box, margin: number) {
  return a.x < b.x + b.width + margin && b.x < a.x + a.width + margin && a.y < b.y + b.height + margin && b.y < a.y + a.height + margin
}

/**
 * Where a new shape of size w x h goes on the `dir` side of `source`: GAP away, lined up with it.
 * If something is already there, it moves along that side (down/right first, then up/left) to a free spot.
 */
function freeSpot(source: Connectable, dir: Direction, w: number, h: number, elements: BoardElement[]): Point {
  const b = getElementBounds(source)
  const step = STEP[dir]
  const base = {
    x: step.x > 0 ? b.x + b.width + GAP : step.x < 0 ? b.x - GAP - w : b.x + b.width / 2 - w / 2,
    y: step.y > 0 ? b.y + b.height + GAP : step.y < 0 ? b.y - GAP - h : b.y + b.height / 2 - h / 2,
  }
  // Sliding goes across the direction: up/down for left/right, sideways for up/down.
  const slide = step.x !== 0 ? { x: 0, y: h + GAP / 2 } : { x: w + GAP / 2, y: 0 }
  const others = elements.filter((el) => el.id !== source.id && el.type !== 'arrow').map(getElementBounds)
  for (const k of [0, 1, -1, 2, -2, 3, -3]) {
    const spot = { x: base.x + slide.x * k, y: base.y + slide.y * k }
    if (!others.some((o) => overlaps(o, { ...spot, width: w, height: h }, 10))) return spot
  }
  return base
}

/** An empty copy of a shape (same kind, size and style) with its top-left corner at `at`. */
function emptyCopy(source: Connectable, at: Point): Connectable {
  const { seed, groupIds } = newElementDefaults()
  const copy = { ...source, id: nanoid(), x: at.x, y: at.y, rotation: 0, seed, groupIds }
  if (copy.type === 'table') {
    const table = { ...copy, cells: copy.cells.map((row) => row.map(() => '')), rows: copy.rows.map(() => 0) }
    return { ...table, ...tableLayout(table) }
  }
  return { ...copy, text: '' } as Connectable
}

/** A new arrow (in the current arrow style) attached at its start to `from`, ending at `to` (a shape or a point). */
export function newConnector(from: Connectable, to: Point | Connectable): ArrowElement {
  const a = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  const b = 'id' in to ? { x: to.x + to.width / 2, y: to.y + to.height / 2 } : to
  return {
    ...newElementDefaults(),
    ...currentArrowStyle(),
    id: nanoid(),
    type: 'arrow',
    x: a.x,
    y: a.y,
    points: [0, 0, b.x - a.x, b.y - a.y],
    start: { elementId: from.id },
    end: 'id' in to ? { elementId: to.id } : null,
    // Quick connect always points from the shape to the new one.
    endArrowhead: currentArrowStyle().endArrowhead ?? 'arrow',
    labels: NO_LABELS,
    fontSize: LABEL_FONT_SIZE,
  }
}

/** Add a new shape (and the arrow to it), then open its label (or first table cell) for typing. */
function addAndType(shape: Connectable, arrow: ArrowElement | null) {
  const store = useElementsStore.getState()
  store.stopEditing(false)
  store.addElements(arrow ? [shape, arrow] : [shape])
  useToolStore.getState().setTool('select')
  store.startEditing(shape.id)
}

/**
 * Click on a + button (or Ctrl + arrow key): add an empty copy of the shape on that side, joined
 * to it by an arrow, ready to type into.
 */
export function quickCreate(sourceId: string, dir: Direction) {
  const { elements } = useElementsStore.getState()
  const source = elements.find((el) => el.id === sourceId)
  if (!isConnectable(source)) return
  const b = getElementBounds(source)
  const shape = emptyCopy(source, freeSpot(source, dir, b.width, b.height, elements))
  addAndType(shape, newConnector(source, shape))
}

/** Dragging from a + button ended on empty space: a new shape there, centered on the drop point. */
export function createAtPoint(sourceId: string, arrowId: string, point: Point) {
  const store = useElementsStore.getState()
  const source = store.elements.find((el) => el.id === sourceId)
  if (!isConnectable(source)) return
  const shape = emptyCopy(source, { x: point.x - source.width / 2, y: point.y - source.height / 2 })
  store.stopEditing(false)
  store.addElements([shape])
  store.updateElement(arrowId, { end: { elementId: shape.id } })
  useToolStore.getState().setTool('select')
  store.startEditing(shape.id)
}

/** The + buttons' size on screen, used for drawing them and telling a click from a drag. */
export const HANDLE_RADIUS = 10

/** Board position of the pointer, from a window pointer event. */
export function eventToBoard(e: PointerEvent, stageRect: DOMRect): Point {
  const { camera } = useCameraStore.getState()
  return { x: (e.clientX - stageRect.left - camera.x) / camera.zoom, y: (e.clientY - stageRect.top - camera.y) / camera.zoom }
}
