import type { Point } from './camera'

export type ShapeType = 'rectangle' | 'diamond' | 'ellipse'

type BaseElement = {
  id: string
  /** Position on the board (not on screen). */
  x: number
  y: number
  strokeColor: string
  /** 'transparent' means no fill. */
  fillColor: string
  strokeWidth: number
}

/** A box-shaped element. (x, y) is the top-left corner of its box before rotation. */
export type ShapeElement = BaseElement & {
  type: ShapeType
  width: number
  height: number
  /** Degrees, clockwise, around the center of the box. */
  rotation: number
}

/** A line. (x, y) is where it starts; `points` is [x1, y1, x2, y2, ...] measured from (x, y). */
export type LineElement = BaseElement & {
  type: 'line'
  points: number[]
}

/** Anything that can sit on the board. More kinds (text, arrows, images...) join this list later. */
export type BoardElement = ShapeElement | LineElement

/** The fields of an element that can be changed after it's made. */
export type ElementPatch = Partial<Omit<ShapeElement, 'id' | 'type'>> | Partial<Omit<LineElement, 'id' | 'type'>>

export const DEFAULT_STYLE = {
  strokeColor: '#1e1e1e',
  fillColor: 'transparent',
  strokeWidth: 2,
} as const

export type Box = { x: number; y: number; width: number; height: number }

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

/** A line's points as positions on the board. */
export function linePointsOnBoard(line: LineElement): Point[] {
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

/** The smallest upright box that holds the whole element, rotation included. */
export function getElementBounds(element: BoardElement): Box {
  if (element.type === 'line') {
    const points = linePointsOnBoard(element)
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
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
  return { x: cx - halfW, y: cy - halfH, width: halfW * 2, height: halfH * 2 }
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
