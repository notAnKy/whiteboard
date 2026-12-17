import type { Point } from './camera'
import {
  type ArrowElement,
  type BoardElement,
  elementCenter,
  isShape,
  linePatchFromPoints,
  linePointsOnBoard,
  pointInElementBox,
  type ShapeElement,
} from './elements'

/** Space left between an attached arrow's end and the shape's outline, in board pixels. */
export const BIND_GAP = 6
/** How close to a shape (in screen pixels) an arrow end must come to attach to it. */
export const BIND_DISTANCE = 12

/**
 * The shape an arrow end at `point` should attach to: the topmost shape the point is inside of,
 * or within BIND_DISTANCE of. Elements in `exclude` are skipped (the arrow itself, and the shape
 * its other end is attached to).
 */
export function findBindTarget(
  elements: BoardElement[],
  point: Point,
  exclude: (string | undefined)[],
  zoom: number,
): ShapeElement | undefined {
  const margin = BIND_DISTANCE / zoom
  const found = elements.findLast(
    (el) => isShape(el) && !exclude.includes(el.id) && pointInElementBox(el, point, margin),
  )
  return found && isShape(found) ? found : undefined
}

/**
 * Where a line from the shape's center toward `toward` crosses the shape's outline,
 * pushed out by `gap`. Works for rotated shapes and follows the real outline of
 * ellipses and diamonds, not just their box.
 */
export function outlinePoint(shape: ShapeElement, toward: Point, gap = BIND_GAP): Point {
  const center = elementCenter(shape)
  let dx = toward.x - center.x
  let dy = toward.y - center.y
  if (dx === 0 && dy === 0) dx = 1

  // Work in the shape's own (unrotated) frame.
  const angle = (shape.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const lx = dx * cos + dy * sin
  const ly = -dx * sin + dy * cos
  const length = Math.hypot(lx, ly)
  const ux = lx / length
  const uy = ly / length
  const hw = Math.max(shape.width / 2, 0.5)
  const hh = Math.max(shape.height / 2, 0.5)

  // Distance from the center to the outline along (ux, uy).
  let distance: number
  if (shape.type === 'ellipse') {
    distance = 1 / Math.hypot(ux / hw, uy / hh)
  } else if (shape.type === 'diamond') {
    distance = 1 / (Math.abs(ux) / hw + Math.abs(uy) / hh)
  } else {
    distance = Math.min(ux === 0 ? Infinity : hw / Math.abs(ux), uy === 0 ? Infinity : hh / Math.abs(uy))
  }
  distance += gap

  // Back to the board's frame.
  const px = ux * distance
  const py = uy * distance
  return { x: center.x + px * cos - py * sin, y: center.y + px * sin + py * cos }
}

/**
 * Where an arrow's points should be, given the shapes its ends are attached to.
 * An attached end sits on its shape's outline, aimed at the shape's center from the next point
 * along the arrow (or, for a two-point arrow, from the other shape's center if that end is attached too).
 * Returns null if neither end is attached.
 */
export function routeArrow(
  arrow: ArrowElement,
  byId: Map<string, BoardElement>,
): Pick<ArrowElement, 'x' | 'y' | 'points'> | null {
  const startShape = arrow.start ? byId.get(arrow.start.elementId) : undefined
  const endShape = arrow.end ? byId.get(arrow.end.elementId) : undefined
  const from = startShape && isShape(startShape) ? startShape : undefined
  const to = endShape && isShape(endShape) ? endShape : undefined
  if (!from && !to) return null

  const points = linePointsOnBoard(arrow)
  const last = points.length - 1
  const startAim = last > 1 ? points[1] : to ? elementCenter(to) : points[last]
  const endAim = last > 1 ? points[last - 1] : from ? elementCenter(from) : points[0]
  if (from) points[0] = outlinePoint(from, startAim)
  if (to) points[last] = outlinePoint(to, endAim)
  return linePatchFromPoints(points)
}

function samePoints(a: Pick<ArrowElement, 'x' | 'y' | 'points'>, b: Pick<ArrowElement, 'x' | 'y' | 'points'>) {
  const close = (m: number, n: number) => Math.abs(m - n) < 1e-6
  return close(a.x, b.x) && close(a.y, b.y) && a.points.every((v, i) => close(v, b.points[i]))
}

/**
 * Re-aim every attached arrow at its shapes' current positions. Ends attached to a shape that no
 * longer exists come loose and stay where they were.
 *
 * `overrides` are temporary versions of shapes to aim at instead (used while a resize is still
 * being dragged); arrows in `skip` are left alone. Unchanged arrows keep their object, so they don't redraw.
 */
export function rerouteArrows(
  elements: BoardElement[],
  overrides: BoardElement[] = [],
  skip: Set<string> = new Set(),
): BoardElement[] {
  if (!elements.some((el) => el.type === 'arrow' && (el.start || el.end))) return elements

  const byId = new Map(elements.map((el) => [el.id, el]))
  for (const el of overrides) byId.set(el.id, el)

  let changed = false
  const next = elements.map((el) => {
    if (el.type !== 'arrow' || (!el.start && !el.end) || skip.has(el.id)) return el
    let arrow = el
    if (arrow.start && !byId.has(arrow.start.elementId)) arrow = { ...arrow, start: null }
    if (arrow.end && !byId.has(arrow.end.elementId)) arrow = { ...arrow, end: null }
    const route = routeArrow(arrow, byId)
    if (route && !samePoints(arrow, route)) arrow = { ...arrow, ...route }
    if (arrow !== el) changed = true
    return arrow
  })
  return changed ? next : elements
}
