import type { Point } from './camera'
import {
  type ArrowElement,
  type BoardElement,
  elementCenter,
  getElementBounds,
  isBox,
  linePatchFromPoints,
  linePointsOnBoard,
  pointInElementBox,
  type BoxElement,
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
): BoxElement | undefined {
  const margin = BIND_DISTANCE / zoom
  const found = elements.findLast(
    (el) => isBox(el) && !exclude.includes(el.id) && pointInElementBox(el, point, margin),
  )
  return found && isBox(found) ? found : undefined
}

/**
 * Where a line from the shape's center toward `toward` crosses the shape's outline,
 * pushed out by `gap`. Works for rotated shapes and follows the real outline of
 * ellipses and diamonds, not just their box.
 */
export function outlinePoint(shape: BoxElement, toward: Point, gap = BIND_GAP): Point {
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
 * The path of an elbow arrow from `start` to `end`: straight horizontal and vertical pieces.
 * Ends attached to shapes use the shapes' boxes (upright, rotation aside); free ends are points.
 * - Side by side (overlapping up and down): out of the facing sides, across, and in (a Z shape)
 * - One above the other (overlapping across): out of the facing top/bottom, down, and in
 * - Diagonal from each other: an L, out of one side and into the other's top or bottom
 *   (going sideways first when they're further apart across than up and down)
 */
export function elbowRoute(start: Point, end: Point, from?: BoxElement, to?: BoxElement, gap = BIND_GAP): Point[] {
  const A = from ? getElementBounds(from) : { x: start.x, y: start.y, width: 0, height: 0 }
  const B = to ? getElementBounds(to) : { x: end.x, y: end.y, width: 0, height: 0 }
  const ac = { x: A.x + A.width / 2, y: A.y + A.height / 2 }
  const bc = { x: B.x + B.width / 2, y: B.y + B.height / 2 }
  const dx = bc.x - ac.x
  const dy = bc.y - ac.y
  const overlapX = A.x <= B.x + B.width && B.x <= A.x + A.width
  const overlapY = A.y <= B.y + B.height && B.y <= A.y + A.height

  // Where a line leaves/enters a box: the middle of its side (toward = +1/-1 for right/left)
  // or of its top/bottom (toward = +1/-1 for down/up). Free ends stay where they are.
  const side = (box: typeof A, c: Point, fixed: Point, attached: boolean, toward: number): Point =>
    attached ? { x: toward > 0 ? box.x + box.width + gap : box.x - gap, y: c.y } : fixed
  const cap = (box: typeof A, c: Point, fixed: Point, attached: boolean, toward: number): Point =>
    attached ? { x: c.x, y: toward > 0 ? box.y + box.height + gap : box.y - gap } : fixed

  let points: Point[]
  if (overlapX && !overlapY) {
    const s = cap(A, ac, start, !!from, dy)
    const e = cap(B, bc, end, !!to, -dy)
    const my = (s.y + e.y) / 2
    points = [s, { x: s.x, y: my }, { x: e.x, y: my }, e]
  } else if (overlapY || Math.abs(dx) < 1e-6) {
    const s = side(A, ac, start, !!from, dx)
    const e = side(B, bc, end, !!to, -dx)
    const mx = (s.x + e.x) / 2
    points = [s, { x: mx, y: s.y }, { x: mx, y: e.y }, e]
  } else if (Math.abs(dx) >= Math.abs(dy)) {
    const s = side(A, ac, start, !!from, dx)
    const e = cap(B, bc, end, !!to, -dy)
    points = [s, { x: e.x, y: s.y }, e]
  } else {
    const s = cap(A, ac, start, !!from, dy)
    const e = side(B, bc, end, !!to, -dx)
    points = [s, { x: s.x, y: e.y }, e]
  }
  // Drop repeated points (when the ends already line up, it's one straight piece).
  return points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.01)
}

/**
 * Where an arrow's points should be, given the shapes its ends are attached to.
 * Elbow arrows are routed with elbowRoute. Otherwise an attached end sits on its shape's outline, aimed at the shape's center from the next point
 * along the arrow (or, for a two-point arrow, from the other shape's center if that end is attached too).
 * Returns null if neither end is attached.
 */
export function routeArrow(
  arrow: ArrowElement,
  byId: Map<string, BoardElement>,
): Pick<ArrowElement, 'x' | 'y' | 'points'> | null {
  const startShape = arrow.start ? byId.get(arrow.start.elementId) : undefined
  const endShape = arrow.end ? byId.get(arrow.end.elementId) : undefined
  const from = startShape && isBox(startShape) ? startShape : undefined
  const to = endShape && isBox(endShape) ? endShape : undefined

  if (arrow.elbow) {
    // Elbow arrows are always re-routed from their two ends.
    const ends = linePointsOnBoard(arrow)
    const route = elbowRoute(ends[0], ends[ends.length - 1], from, to)
    return linePatchFromPoints(route.length > 1 ? route : [route[0], route[0]])
  }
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
  return (
    a.points.length === b.points.length && close(a.x, b.x) && close(a.y, b.y) && a.points.every((v, i) => close(v, b.points[i]))
  )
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
  const needsRoute = (el: BoardElement) => el.type === 'arrow' && (el.start || el.end || el.elbow)
  if (!elements.some(needsRoute)) return elements

  const byId = new Map(elements.map((el) => [el.id, el]))
  for (const el of overrides) byId.set(el.id, el)

  let changed = false
  const next = elements.map((el) => {
    if (el.type !== 'arrow' || !needsRoute(el) || skip.has(el.id)) return el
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
