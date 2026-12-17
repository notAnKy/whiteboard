import { getStroke } from 'perfect-freehand'
import type { FreedrawElement } from './elements'

/** Width of a pen stroke for a given line width setting, in board pixels. */
export function penSize(strokeWidth: number): number {
  return strokeWidth * 2.5 + 1
}

/**
 * The outline of a pen stroke, as a flat [x1, y1, x2, y2, ...] polygon to fill.
 * perfect-freehand turns the drawn points into a smooth stroke that's thicker where the pen
 * pressed harder (or, with a mouse, where you drew slower), with tapered ends.
 */
export function freedrawOutline(element: Pick<FreedrawElement, 'points' | 'pressures' | 'strokeWidth'>): number[] {
  const input: number[][] = []
  for (let i = 0; i < element.points.length; i += 2) {
    input.push([element.points[i], element.points[i + 1], element.pressures?.[i / 2] ?? 0.5])
  }
  const outline = getStroke(input, {
    size: penSize(element.strokeWidth),
    thinning: 0.6,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: element.pressures === null,
    last: true,
  })
  return outline.flat()
}
