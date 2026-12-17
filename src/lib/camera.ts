export type Point = { x: number; y: number }

/**
 * Where the board sits in the window.
 * A point p on the board shows on screen at (p.x * zoom + x, p.y * zoom + y).
 */
export type Camera = { x: number; y: number; zoom: number }

export const MIN_ZOOM = 0.1 // 10%
export const MAX_ZOOM = 30 // 3000%
/** How much one click of the zoom buttons (or Ctrl + / Ctrl -) zooms. */
export const ZOOM_STEP = 1.25

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

/** Zoom to `nextZoom` while keeping `screenPoint` (e.g. the mouse) fixed in place. */
export function zoomAtPoint(camera: Camera, screenPoint: Point, nextZoom: number): Camera {
  const zoom = clampZoom(nextZoom)
  const ratio = zoom / camera.zoom
  return {
    zoom,
    x: screenPoint.x - (screenPoint.x - camera.x) * ratio,
    y: screenPoint.y - (screenPoint.y - camera.y) * ratio,
  }
}

/** Convert a position in the window to a position on the board. */
export function screenToWorld(camera: Camera, point: Point): Point {
  return { x: (point.x - camera.x) / camera.zoom, y: (point.y - camera.y) / camera.zoom }
}

/** Convert a position on the board to a position in the window. */
export function worldToScreen(camera: Camera, point: Point): Point {
  return { x: point.x * camera.zoom + camera.x, y: point.y * camera.zoom + camera.y }
}

/**
 * The camera that shows the whole board box `box` in the middle of the window, with `padding`
 * screen pixels around it, zoomed in no further than `maxZoom`.
 */
export function cameraToFit(
  box: { x: number; y: number; width: number; height: number },
  maxZoom: number,
  padding = 80,
): Camera {
  const availW = Math.max(1, window.innerWidth - padding * 2)
  const availH = Math.max(1, window.innerHeight - padding * 2)
  const zoom = clampZoom(Math.min(maxZoom, availW / Math.max(box.width, 1), availH / Math.max(box.height, 1)))
  const center = viewportCenter()
  return {
    zoom,
    x: center.x - (box.x + box.width / 2) * zoom,
    y: center.y - (box.y + box.height / 2) * zoom,
  }
}

export function viewportCenter(): Point {
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}
