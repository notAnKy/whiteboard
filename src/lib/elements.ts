import type { Point } from './camera'
import { labelBoxes, type LineLabels } from './lineLabels'

/** Extra diagram shapes, drawn from an SVG outline (see lib/shapes.ts). */
export type PathShapeType = 'parallelogram' | 'cylinder' | 'document' | 'hexagon' | 'pill' | 'actor'
/**
 * Box-shaped element kinds. Text is a box too: it just has no outline. A frame is a named area
 * (its name is its `text`, shown above it) that carries what's inside it when moved.
 */
export type ShapeType = 'rectangle' | 'diamond' | 'ellipse' | 'sticky' | 'text' | 'frame' | PathShapeType
/** Shapes that show their text as a label inside them (everything boxy except plain text and frames). */
export type LabelShapeType = Exclude<ShapeType, 'text' | 'frame'>

export type StrokeStyle = 'solid' | 'dashed' | 'dotted'
/** How a sketchy shape's background is filled: lines, crossed lines, or solid color. */
export type FillStyle = 'hachure' | 'cross-hatch' | 'solid'
/** 0: clean lines. 1: hand-drawn. 2: very hand-drawn. */
export type Roughness = 0 | 1 | 2

type BaseElement = {
  id: string
  /** Position on the board (not on screen). */
  x: number
  y: number
  strokeColor: string
  /** 'transparent' means no fill. */
  fillColor: string
  strokeWidth: number
  strokeStyle: StrokeStyle
  fillStyle: FillStyle
  roughness: Roughness
  /** 0 (invisible) to 1 (solid). */
  opacity: number
  /** Fixes the random wobble of a hand-drawn element, so it looks the same every time it's drawn. */
  seed: number
  /**
   * The groups the element is in, innermost first (Ctrl+G). Clicking any element of a group selects
   * the whole outermost group.
   */
  groupIds: string[]
  /**
   * Locked (Ctrl + Shift + L): can't be selected, moved, resized, deleted or edited until it's
   * unlocked again. Clicking it offers to unlock it. Missing means unlocked.
   */
  locked?: boolean
}

/** The look of an element, as set in the style panel. */
export type ElementStyle = Pick<
  BaseElement,
  'strokeColor' | 'fillColor' | 'strokeWidth' | 'strokeStyle' | 'fillStyle' | 'roughness' | 'opacity'
>

/**
 * A box-shaped element. (x, y) is the top-left corner of its box before rotation.
 * For a text element, width/height are measured from the text; for the others, `text` is the label inside.
 * Text is drawn in the element's strokeColor.
 */
export type ShapeElement = BaseElement & {
  type: ShapeType
  width: number
  height: number
  /** Degrees, clockwise, around the center of the box. */
  rotation: number
  text: string
  fontSize: number
}

/** A line. (x, y) is where it starts; `points` is [x1, y1, x2, y2, ...] measured from (x, y). */
export type LineElement = BaseElement & {
  type: 'line'
  points: number[]
  /** Text by the start, in the middle and by the end (multiplicities, names...). */
  labels: LineLabels
  /** Size of the labels. */
  fontSize: number
}

/** An arrow end attached to a shape. The end sits on the shape's outline, aimed at its center. */
export type Binding = { elementId: string }

/**
 * Arrow end styles, including the ones UML and ER diagrams use:
 * - arrow: filled triangle. open: two lines (dependency, navigable association)
 * - triangle: hollow triangle (inheritance). diamond / diamond-outline: composition / aggregation
 * - circle: filled dot. bar: a line across (ER "one"). crowfoot: three prongs (ER "many")
 */
export type Arrowhead = 'arrow' | 'open' | 'triangle' | 'diamond' | 'diamond-outline' | 'circle' | 'bar' | 'crowfoot'
export const ARROWHEADS: Arrowhead[] = ['arrow', 'open', 'triangle', 'diamond', 'diamond-outline', 'circle', 'bar', 'crowfoot']

/**
 * Where you moved an elbow arrow's middle piece. axis 'x': it runs up and down, out of the shapes'
 * sides, at `t` of the way across from the start to the end (0.5 = halfway). axis 'y': it runs
 * sideways, out of their tops and bottoms, at `t` of the way down. Kept as a share of the distance,
 * so the bend stays in proportion when the shapes move.
 */
export type ElbowBend = { axis: 'x' | 'y'; t: number }

/**
 * A line with arrowheads whose ends can be attached to shapes, so it follows them when they move.
 * An elbow arrow goes in straight horizontal and vertical pieces; its middle points are worked out
 * from its ends (see elbowRoute), and from `bend` if you moved its middle piece.
 */
export type ArrowElement = BaseElement & {
  type: 'arrow'
  points: number[]
  start: Binding | null
  end: Binding | null
  startArrowhead: Arrowhead | null
  endArrowhead: Arrowhead | null
  elbow: boolean
  /** An elbow arrow's moved middle piece; none (or null) for the automatic route. */
  bend?: ElbowBend | null
  /** Text by the start, in the middle and by the end (multiplicities, names...). */
  labels: LineLabels
  /** Size of the labels. */
  fontSize: number
}

/** Straight-segment elements whose ends can be dragged: lines and arrows. */
export type LinearElement = LineElement | ArrowElement

/**
 * A freehand pen stroke. (x, y) is where it starts; `points` is [x1, y1, x2, y2, ...] from there.
 * `pressures` holds one pen pressure (0 to 1) per point, or null for mouse/touch, where the
 * stroke's thickness is made up from drawing speed instead.
 */
export type FreedrawElement = BaseElement & {
  type: 'freedraw'
  points: number[]
  pressures: number[] | null
}

/** Elements made of points rather than a box. */
export type PointsElement = LinearElement | FreedrawElement

/**
 * A picture (pasted, dropped or picked from a file). The picture itself lives in the files store
 * under `fileId`, so copies of the same picture share it. (x, y) is the top-left corner before rotation.
 */
export type ImageElement = BaseElement & {
  type: 'image'
  fileId: string
  width: number
  height: number
  /** Degrees, clockwise, around the center of the box. */
  rotation: number
}

/**
 * A table. `columns` are the column widths and `rows` the row heights, in board pixels; `cells[row][col]`
 * is each cell's text. Rows grow to fit their text. width and height always equal the sums of
 * columns and rows (kept for the code that treats every box element alike).
 * Lines and text use strokeColor; fillColor is the cells' background.
 */
export type TableElement = BaseElement & {
  type: 'table'
  width: number
  height: number
  rotation: number
  columns: number[]
  rows: number[]
  cells: string[][]
  fontSize: number
  /** Whether the first row is a header: bold, on a shaded background. */
  headerRow: boolean
}

/** Elements with a (possibly rotated) box: shapes, text, images and tables. */
export type BoxElement = ShapeElement | ImageElement | TableElement

/** Anything that can sit on the board. */
export type BoardElement = BoxElement | PointsElement

/** The fields of an element that can be changed after it's made. */
export type ElementPatch =
  | Partial<Omit<ShapeElement, 'id' | 'type'>>
  | Partial<Omit<ImageElement, 'id' | 'type'>>
  | Partial<Omit<TableElement, 'id' | 'type'>>
  | Partial<Omit<LineElement, 'id' | 'type'>>
  | Partial<Omit<ArrowElement, 'id' | 'type'>>
  | Partial<Omit<FreedrawElement, 'id' | 'type'>>

export const DEFAULT_STYLE: ElementStyle = {
  strokeColor: '#1e1e1e',
  fillColor: 'transparent',
  strokeWidth: 2,
  strokeStyle: 'solid',
  fillStyle: 'hachure',
  roughness: 0,
  opacity: 1,
}

/** A random seed for a new element's hand-drawn wobble. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/** Sticky notes: default paper color, and their size when placed with a click. */
export const STICKY_COLOR = '#fff2a8'
export const STICKY_SIZE = 200

export type Box = { x: number; y: number; width: number; height: number }

export function isLinear(element: BoardElement): element is LinearElement {
  return element.type === 'line' || element.type === 'arrow'
}

export function hasPoints(element: BoardElement): element is PointsElement {
  return isLinear(element) || element.type === 'freedraw'
}

/** Elements with a box: the ones arrows can attach to. */
export function isBox(element: BoardElement): element is BoxElement {
  return !hasPoints(element)
}

/** Shapes and text: the box elements that have text. */
export function isShape(element: BoardElement): element is ShapeElement {
  return isBox(element) && element.type !== 'image' && element.type !== 'table'
}

export function hasLabel(element: BoardElement): element is ShapeElement & { type: LabelShapeType } {
  return isShape(element) && element.type !== 'text' && element.type !== 'frame'
}

/** A frame: a named area of the board (see ShapeType). */
export function isFrame(element: BoardElement | undefined): element is ShapeElement & { type: 'frame' } {
  return element?.type === 'frame'
}

/** Frames' outline color, name size, and the size a click with the frame tool makes (16:9, like a slide). */
export const FRAME_COLOR = '#9ca3af'
export const FRAME_FONT_SIZE = 14
export const FRAME_SIZE = { width: 800, height: 450 }

/** How far above a frame its name sits: one line of text (line height 1.25, as in lib/text) and a small gap. */
export function frameTitleOffset(frame: { fontSize: number }): number {
  return frame.fontSize * 1.25 + 6
}

/** A frame's own area (without its name above it). */
export function frameBox(frame: ShapeElement): Box {
  return { x: frame.x, y: frame.y, width: frame.width, height: frame.height }
}

/** Elements in the order they're drawn: frames at the back (under everything), then the rest in their own order. */
export function drawOrder(elements: BoardElement[]): BoardElement[] {
  if (!elements.some(isFrame)) return elements
  return [...elements.filter(isFrame), ...elements.filter((el) => !isFrame(el))]
}

/** Whether the element is locked against changes (see BaseElement.locked). */
export function isLocked(element: BoardElement | undefined): boolean {
  return element?.locked === true
}

/** The ids among `ids` that can be selected: locked elements can't. */
export function selectableIds(elements: BoardElement[], ids: string[]): string[] {
  const locked = new Set(elements.filter(isLocked).map((el) => el.id))
  return locked.size ? ids.filter((id) => !locked.has(id)) : ids
}

/**
 * The box you get by dragging from `start` to `end`, in any direction.
 * With `square`, width and height are made equal (Shift while drawing).
 */
export function boxFromDrag(start: Point, end: Point, square: boolean): Box {
  let w = end.x - start.x
  let h = end.y - start.y
  if (square) {
    const size = Math.max(Math.abs(w), Math.abs(h))
    w = (w < 0 ? -1 : 1) * size
    h = (h < 0 ? -1 : 1) * size
  }
  return {
    x: Math.min(start.x, start.x + w),
    y: Math.min(start.y, start.y + h),
    width: Math.abs(w),
    height: Math.abs(h),
  }
}

/** Moves `end` so the line from `start` points at the nearest multiple of `stepDegrees` (Shift while drawing). */
export function snapAngle(start: Point, end: Point, stepDegrees = 15): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  const step = (stepDegrees * Math.PI) / 180
  const angle = Math.round(Math.atan2(dy, dx) / step) * step
  return { x: start.x + Math.cos(angle) * length, y: start.y + Math.sin(angle) * length }
}

/** A line's (or arrow's, or pen stroke's) points as positions on the board. */
export function linePointsOnBoard(line: PointsElement): Point[] {
  const out: Point[] = []
  for (let i = 0; i < line.points.length; i += 2) {
    out.push({ x: line.x + line.points[i], y: line.y + line.points[i + 1] })
  }
  return out
}

/** The patch that turns a line into one through these board positions (the first one becomes its start). */
export function linePatchFromPoints(points: Point[]): Pick<LineElement, 'x' | 'y' | 'points'> {
  const [first] = points
  return { x: first.x, y: first.y, points: points.flatMap((p) => [p.x - first.x, p.y - first.y]) }
}

/** The smallest upright box that holds the whole element, rotation (and a line's labels) included. */
export function getElementBounds(element: BoardElement): Box {
  if (hasPoints(element)) {
    const points = linePointsOnBoard(element)
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    const line = { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
    return isLinear(element) ? (unionBoxes([line, ...labelBoxes(element)]) as Box) : line
  }

  const { x, y, width, height, rotation } = element
  const angle = (rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  // Half the size of the rotated box, measured along the x and y axes.
  const halfW = (width / 2) * cos + (height / 2) * sin
  const halfH = (width / 2) * sin + (height / 2) * cos
  const cx = x + width / 2
  const cy = y + height / 2
  // A frame's name sits above it, and counts as part of it.
  const title = element.type === 'frame' ? frameTitleOffset(element) : 0
  return { x: cx - halfW, y: cy - halfH - title, width: halfW * 2, height: halfH * 2 + title }
}

/** The box around all the given boxes, or null if there are none. */
export function unionBoxes(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  const right = Math.max(...boxes.map((b) => b.x + b.width))
  const bottom = Math.max(...boxes.map((b) => b.y + b.height))
  return { x, y, width: right - x, height: bottom - y }
}

export function boxContainsBox(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

export function boxContainsPoint(box: Box, p: Point): boolean {
  return p.x >= box.x && p.y >= box.y && p.x <= box.x + box.width && p.y <= box.y + box.height
}

export function elementCenter(element: BoxElement): Point {
  return { x: element.x + element.width / 2, y: element.y + element.height / 2 }
}

/**
 * Whether a board point falls inside the element's (possibly rotated) box, grown by `margin`
 * on every side. Lines, arrows and pen strokes have no inside.
 */
export function pointInElementBox(element: BoardElement, p: Point, margin = 0): boolean {
  if (hasPoints(element)) return false
  const cx = element.x + element.width / 2
  const cy = element.y + element.height / 2
  // Turn the point backwards by the element's rotation, then check against the upright box.
  const angle = (-element.rotation * Math.PI) / 180
  const dx = p.x - cx
  const dy = p.y - cy
  const lx = dx * Math.cos(angle) - dy * Math.sin(angle)
  const ly = dx * Math.sin(angle) + dy * Math.cos(angle)
  return Math.abs(lx) <= element.width / 2 + margin && Math.abs(ly) <= element.height / 2 + margin
}
