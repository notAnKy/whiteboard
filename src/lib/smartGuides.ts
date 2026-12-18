import { type BoardElement, type Box, getElementBounds, hasPoints } from './elements'

/** How close (in screen pixels) an edge or center must come to another's to snap to it. */
export const GUIDE_DISTANCE = 6

/** A guide line to draw: up and down at `at` (axis 'x'), or across at `at` (axis 'y'), from `from` to `to`. */
export type Guide = { axis: 'x' | 'y'; at: number; from: number; to: number }

/** A box's left edge, center and right edge (axis 'x'), or top, middle and bottom (axis 'y'). */
function stops(box: Box, axis: 'x' | 'y'): number[] {
  const start = axis === 'x' ? box.x : box.y
  const size = axis === 'x' ? box.width : box.height
  return [start, start + size / 2, start + size]
}

/** The boxes things can line up with: every shape, text, picture, table and frame that isn't being moved. */
export function guideTargets(elements: BoardElement[], moving: Set<string>): Box[] {
  return elements.filter((el) => !moving.has(el.id) && !hasPoints(el)).map(getElementBounds)
}

/**
 * Where to nudge `box` (being dragged) so one of its edges or its center lines up with another
 * box's, if any is within `distance` (board pixels), separately across and up-and-down.
 * Returns the nudge, and the guide lines to show along everything that now lines up.
 */
export function snapToShapes(box: Box, targets: Box[], distance: number): { dx: number; dy: number; guides: Guide[] } {
  const nudge = (axis: 'x' | 'y') => {
    let best: number | null = null
    for (const target of targets) {
      for (const mine of stops(box, axis)) {
        for (const theirs of stops(target, axis)) {
          const d = theirs - mine
          if (Math.abs(d) <= distance && (best === null || Math.abs(d) < Math.abs(best))) best = d
        }
      }
    }
    return best ?? 0
  }

  const dx = nudge('x')
  const dy = nudge('y')
  const moved = { ...box, x: box.x + dx, y: box.y + dy }

  // A guide along every line the moved box now shares with others, running from the
  // farthest box at one end to the farthest at the other.
  const guides: Guide[] = []
  for (const axis of ['x', 'y'] as const) {
    for (const at of stops(moved, axis)) {
      const lined = targets.filter((t) => stops(t, axis).some((s) => Math.abs(s - at) < 0.5))
      if (!lined.length) continue
      const across = [moved, ...lined].flatMap((b) => (axis === 'x' ? [b.y, b.y + b.height] : [b.x, b.x + b.width]))
      guides.push({ axis, at, from: Math.min(...across), to: Math.max(...across) })
    }
  }
  return { dx, dy, guides }
}

/**
 * Line up a single point (a corner or edge being dragged while resizing or drawing) with other
 * boxes' edges and centers, if any is within `distance` (board pixels), separately across and
 * up-and-down. `axes` says which way the point may move (a side handle only moves one way).
 * Returns the point and a guide from each box it lines up with to the point.
 */
export function snapPointToShapes(
  point: { x: number; y: number },
  targets: Box[],
  distance: number,
  axes: { x: boolean; y: boolean } = { x: true, y: true },
): { x: number; y: number; guides: Guide[] } {
  const out = { ...point }
  const guides: Guide[] = []
  for (const axis of ['x', 'y'] as const) {
    if (!axes[axis]) continue
    const value = point[axis]
    let best: number | null = null
    for (const target of targets) {
      for (const s of stops(target, axis)) {
        if (Math.abs(s - value) <= distance && (best === null || Math.abs(s - value) < Math.abs(best - value))) best = s
      }
    }
    if (best === null) continue
    out[axis] = best
    const at = best
    const lined = targets.filter((t) => stops(t, axis).some((s) => Math.abs(s - at) < 0.5))
    const other = axis === 'x' ? point.y : point.x
    const across = [other, ...lined.flatMap((b) => (axis === 'x' ? [b.y, b.y + b.height] : [b.x, b.x + b.width]))]
    guides.push({ axis, at, from: Math.min(...across), to: Math.max(...across) })
  }
  return { ...out, guides }
}
