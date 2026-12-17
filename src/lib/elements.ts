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

/** A box-shaped element. (x, y) is the top-left corner of its box. */
export type ShapeElement = BaseElement & {
  type: ShapeType
  width: number
  height: number
}

/** A line. (x, y) is where it starts; `points` is [x1, y1, x2, y2, ...] measured from (x, y). */
export type LineElement = BaseElement & {
  type: 'line'
  points: number[]
}

/** Anything that can sit on the board. More kinds (text, arrows, images...) join this list later. */
export type BoardElement = ShapeElement | LineElement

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
