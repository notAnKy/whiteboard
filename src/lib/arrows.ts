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
  type ElbowBend,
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
    // Not frames: an arrow drawn inside a frame shouldn't attach to the frame itself.
    (el) => isBox(el) && el.type !== 'frame' && !exclude.includes(el.id) && pointInElementBox(el, point, margin),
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

/** The shortest first and last piece of an elbow arrow, in board pixels, so its arrowheads keep their direction. */
const MIN_STUB = 16

type Bounds = { x: number; y: number; width: number; height: number }

/** The boxes an elbow arrow runs between: its shapes' boxes, or just the point for a free end. */
function elbowBoxes(start: Point, end: Point, from?: BoxElement, to?: BoxElement) {
  const A: Bounds = from ? getElementBounds(from) : { x: start.x, y: start.y, width: 0, height: 0 }
  const B: Bounds = to ? getElementBounds(to) : { x: end.x, y: end.y, width: 0, height: 0 }
  const ac = { x: A.x + A.width / 2, y: A.y + A.height / 2 }
  const bc = { x: B.x + B.width / 2, y: B.y + B.height / 2 }
  return { A, B, ac, bc }
}

/**
 * Where an elbow arrow leaves and enters its shapes for a middle piece along `axis`:
 * 'x' = out of the facing sides, 'y' = out of the facing top and bottom. Free ends stay where they are.
 * Null when that can't work (the shapes overlap that way, so the facing sides cross over).
 */
function elbowEnds(start: Point, end: Point, from: BoxElement | undefined, to: BoxElement | undefined, axis: 'x' | 'y', gap: number) {
  const { A, B, ac, bc } = elbowBoxes(start, end, from, to)
  if (axis === 'x') {
    const toward = Math.sign(bc.x - ac.x)
    const s = from ? { x: toward > 0 ? A.x + A.width + gap : A.x - gap, y: ac.y } : start
    const e = to ? { x: toward > 0 ? B.x - gap : B.x + B.width + gap, y: bc.y } : end
    return toward !== 0 && (e.x - s.x) * toward > 1 ? { s, e } : null
  }
  const toward = Math.sign(bc.y - ac.y)
  const s = from ? { x: ac.x, y: toward > 0 ? A.y + A.height + gap : A.y - gap } : start
  const e = to ? { x: bc.x, y: toward > 0 ? B.y - gap : B.y + B.height + gap } : end
  return toward !== 0 && (e.y - s.y) * toward > 1 ? { s, e } : null
}

/** The Z-shaped route with its middle piece along `axis`, `t` of the way from the start to the end. */
function zRoute(s: Point, e: Point, axis: 'x' | 'y', t: number): Point[] {
  const a = axis === 'x' ? s.x : s.y
  const b = axis === 'x' ? e.x : e.y
  // Keep the first and last pieces long enough to show which way the arrow leaves and arrives.
  const stub = Math.min(MIN_STUB, Math.abs(b - a) / 2) * Math.sign(b - a)
  const lo = Math.min(a + stub, b - stub)
  const hi = Math.max(a + stub, b - stub)
  const m = Math.min(hi, Math.max(lo, a + (b - a) * t))
  return axis === 'x'
    ? [s, { x: m, y: s.y }, { x: m, y: e.y }, e]
    : [s, { x: s.x, y: m }, { x: e.x, y: m }, e]
}

/**
 * The path of an elbow arrow from `start` to `end`: straight horizontal and vertical pieces.
 * Ends attached to shapes use the shapes' boxes (upright, rotation aside); free ends are points.
 * - A moved middle piece (`bend`) is kept, as long as the shapes still allow it
 * - Side by side (overlapping up and down): out of the facing sides, across, and in (a Z shape)
 * - One above the other (overlapping across): out of the facing top/bottom, down, and in
 * - Diagonal from each other: an L, out of one side and into the other's top or bottom
 *   (going sideways first when they're further apart across than up and down)
 */
export function elbowRoute(
  start: Point,
  end: Point,
  from?: BoxElement,
  to?: BoxElement,
  bend?: ElbowBend | null,
  gap = BIND_GAP,
): Point[] {
  const { A, B, ac, bc } = elbowBoxes(start, end, from, to)
  const dx = bc.x - ac.x
  const dy = bc.y - ac.y
  const overlapX = A.x <= B.x + B.width && B.x <= A.x + A.width
  const overlapY = A.y <= B.y + B.height && B.y <= A.y + A.height

  // Where a line leaves/enters a box: the middle of its side (toward = +1/-1 for right/left)
  // or of its top/bottom (toward = +1/-1 for down/up). Free ends stay where they are.
  const side = (box: Bounds, c: Point, fixed: Point, attached: boolean, toward: number): Point =>
    attached ? { x: toward > 0 ? box.x + box.width + gap : box.x - gap, y: c.y } : fixed
  const cap = (box: Bounds, c: Point, fixed: Point, attached: boolean, toward: number): Point =>
    attached ? { x: c.x, y: toward > 0 ? box.y + box.height + gap : box.y - gap } : fixed

  const moved = bend && elbowEnds(start, end, from, to, bend.axis, gap)
  let points: Point[]
  if (bend && moved) {
    points = zRoute(moved.s, moved.e, bend.axis, bend.t)
  } else if (overlapX && !overlapY) {
    const s = cap(A, ac, start, !!from, dy)
    const e = cap(B, bc, end, !!to, -dy)
    points = zRoute(s, e, 'y', 0.5)
  } else if (overlapY || Math.abs(dx) < 1e-6) {
    const s = side(A, ac, start, !!from, dx)
    const e = side(B, bc, end, !!to, -dx)
    points = zRoute(s, e, 'x', 0.5)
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

/** The shapes an arrow's ends are attached to (boxes only). */
export function arrowShapes(arrow: ArrowElement, byId: Map<string, BoardElement>) {
  const startShape = arrow.start ? byId.get(arrow.start.elementId) : undefined
  const endShape = arrow.end ? byId.get(arrow.end.elementId) : undefined
  return {
    from: startShape && isBox(startShape) ? startShape : undefined,
    to: endShape && isBox(endShape) ? endShape : undefined,
  }
}

/**
 * The bend that puts an elbow arrow's middle piece along `axis` through `point` (where it's dragged to),
 * or null if the arrow's shapes don't allow a middle piece that way.
 */
export function bendThrough(arrow: ArrowElement, byId: Map<string, BoardElement>, axis: 'x' | 'y', point: Point): ElbowBend | null {
  const { from, to } = arrowShapes(arrow, byId)
  const ends = linePointsOnBoard(arrow)
  const found = elbowEnds(ends[0], ends[ends.length - 1], from, to, axis, BIND_GAP)
  if (!found) return null
  const a = axis === 'x' ? found.s.x : found.s.y
  const b = axis === 'x' ? found.e.x : found.e.y
  const t = ((axis === 'x' ? point.x : point.y) - a) / (b - a)
  return { axis, t: Math.min(1, Math.max(0, t)) }
}

/**
 * The pieces of an elbow arrow you can drag to move them, with the way each one moves:
 * a Z's middle piece, or either piece of an L (which turns it into a Z). A piece is only offered
 * when the shapes leave room for it.
 */
export function draggableSegments(arrow: ArrowElement, byId: Map<string, BoardElement>): { index: number; axis: 'x' | 'y'; mid: Point }[] {
  if (!arrow.elbow) return []
  const points = linePointsOnBoard(arrow)
  const indexes = points.length === 4 ? [1] : points.length === 3 ? [0, 1] : []
  const { from, to } = arrowShapes(arrow, byId)
  const ends = [points[0], points[points.length - 1]]
  return indexes.flatMap((index) => {
    const p = points[index]
    const q = points[index + 1]
    // An up-and-down piece moves sideways (its axis is x), a sideways piece moves up and down.
    const axis: 'x' | 'y' = Math.abs(p.x - q.x) < Math.abs(p.y - q.y) ? 'x' : 'y'
    if (!elbowEnds(ends[0], ends[1], from, to, axis, BIND_GAP)) return []
    return [{ index, axis, mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } }]
  })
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
  const { from, to } = arrowShapes(arrow, byId)

  if (arrow.elbow) {
    // Elbow arrows are always re-routed from their two ends (and a moved middle piece).
    const ends = linePointsOnBoard(arrow)
    const route = elbowRoute(ends[0], ends[ends.length - 1], from, to, arrow.bend)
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
