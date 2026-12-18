import type { Point } from './camera'

/** How long a bit of the laser trail stays before it has faded away, in milliseconds. */
export const TRAIL_MS = 1000

type LaserPoint = Point & { t: number }

/**
 * The laser pointer's trail: where the pointer has been recently (board positions, so the trail
 * stays put when the board scrolls), in separate strokes, and where it is now (for the red dot).
 * It's only drawn on screen and never becomes part of the board. LaserOverlay draws it.
 */
export const laser = {
  strokes: [] as LaserPoint[][],
  /** A stroke is being drawn (the pointer is pressed). */
  drawing: false,
  /** Where the pointer is, while the laser is picked and the pointer is over the board. */
  pointer: null as Point | null,
}

const listeners = new Set<() => void>()

/** Be told when the trail changes, so it can be drawn. Returns the way to stop. */
export function onLaserChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const changed = () => listeners.forEach((listener) => listener())

/** Pressed: a new stroke starts here. */
export function laserDown(p: Point) {
  laser.drawing = true
  laser.pointer = p
  laser.strokes.push([{ ...p, t: performance.now() }])
  changed()
}

/** Moved: the dot follows, and the trail grows while pressed. */
export function laserMove(p: Point) {
  laser.pointer = p
  if (laser.drawing) laser.strokes[laser.strokes.length - 1]?.push({ ...p, t: performance.now() })
  changed()
}

/** Let go: the stroke fades out on its own. */
export function laserUp() {
  laser.drawing = false
  changed()
}

/** The pointer left the board, or another tool was picked: no dot. */
export function laserHide() {
  laser.drawing = false
  laser.pointer = null
  changed()
}

/** Forget the parts of the trail that have faded out. Returns whether anything is left to draw. */
export function pruneLaser(now: number): boolean {
  for (const stroke of laser.strokes) {
    // Keep the newest point of the stroke being drawn, so a pointer held still keeps its glow.
    const keepLast = laser.drawing && stroke === laser.strokes[laser.strokes.length - 1]
    while (stroke.length > (keepLast ? 1 : 0) && now - stroke[0].t > TRAIL_MS) stroke.shift()
  }
  laser.strokes = laser.strokes.filter((stroke) => stroke.length > 0)
  return laser.strokes.length > 0
}
