import { create } from 'zustand'
import { type Camera, type Point, zoomAtPoint } from '../lib/camera'

type CameraStore = {
  camera: Camera
  setCamera: (camera: Camera) => void
  /** Move the board by (dx, dy) screen pixels. */
  panBy: (dx: number, dy: number) => void
  /** Set the zoom level, keeping `screenPoint` fixed. */
  zoomTo: (screenPoint: Point, zoom: number) => void
  /** Multiply the zoom level by `factor`, keeping `screenPoint` fixed. */
  zoomBy: (screenPoint: Point, factor: number) => void
}

export const useCameraStore = create<CameraStore>()((set) => ({
  camera: { x: 0, y: 0, zoom: 1 },

  setCamera: (camera) => set({ camera }),

  panBy: (dx, dy) =>
    set(({ camera }) => ({ camera: { ...camera, x: camera.x + dx, y: camera.y + dy } })),

  zoomTo: (screenPoint, zoom) =>
    set(({ camera }) => ({ camera: zoomAtPoint(camera, screenPoint, zoom) })),

  zoomBy: (screenPoint, factor) =>
    set(({ camera }) => ({ camera: zoomAtPoint(camera, screenPoint, camera.zoom * factor) })),
}))
