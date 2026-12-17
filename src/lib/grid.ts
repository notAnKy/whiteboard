import { useSettingsStore } from '../store/settingsStore'
import type { Point } from './camera'

/** Distance between grid dots on the board (and the snap step), at 100% zoom. */
export const GRID_SIZE = 20

export function snapEnabled(): boolean {
  return useSettingsStore.getState().snapToGrid
}

/** The nearest grid line to `value` (unchanged when snapping is off, unless `force`). */
export function snapValue(value: number, force = false): number {
  return force || snapEnabled() ? Math.round(value / GRID_SIZE) * GRID_SIZE : value
}

/** The nearest grid point (unchanged when snapping is off). */
export function snapPoint(p: Point): Point {
  return snapEnabled() ? { x: snapValue(p.x), y: snapValue(p.y) } : p
}
