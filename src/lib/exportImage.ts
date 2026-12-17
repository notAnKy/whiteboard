import type Konva from 'konva'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { worldToScreen } from './camera'
import { getElementBounds, unionBoxes } from './elements'

/** The board's Konva stage, set by Canvas, so pictures can be made from it. */
let boardStage: Konva.Stage | null = null
export function setBoardStage(stage: Konva.Stage | null) {
  boardStage = stage
}

/** Space around the drawing in an exported picture, in board pixels. */
const PADDING = 24
/** Browsers can't make huge canvases; the picture is scaled down to stay within this many pixels a side. */
const MAX_SIDE = 8192

export type ExportOptions = {
  /** White background (otherwise see-through). */
  background: boolean
  /** Only the selected elements (otherwise everything). */
  onlySelected: boolean
  /** 1, 2 or 3 picture pixels per board pixel. */
  scale: number
}

/**
 * Draw the board (or the selection) into a canvas, cropped to the drawing, without the dot grid
 * or selection handles. Null if there's nothing to draw.
 */
export function renderToCanvas({ background, onlySelected, scale }: ExportOptions): HTMLCanvasElement | null {
  const layer = boardStage?.findOne<Konva.Layer>('.elements-layer')
  if (!layer) return null
  const { elements, selectedIds } = useElementsStore.getState()
  const included = onlySelected ? elements.filter((el) => selectedIds.includes(el.id)) : elements
  const box = unionBoxes(included.map(getElementBounds))
  if (!box) return null

  const camera = useCameraStore.getState().camera
  const width = box.width + PADDING * 2
  const height = box.height + PADDING * 2
  const pixels = Math.min(scale, MAX_SIDE / Math.max(width, height))
  const topLeft = worldToScreen(camera, { x: box.x - PADDING, y: box.y - PADDING })

  // Hide what's left out for a moment (the canvas on screen isn't redrawn in between).
  const keep = new Set(included.map((el) => el.id))
  const hidden = layer.find('.element').filter((node) => !keep.has(node.id()) && node.visible())
  for (const node of hidden) node.visible(false)
  let drawing: HTMLCanvasElement
  try {
    // The layer is drawn at the camera's zoom; pixelRatio turns that into `pixels` per board pixel.
    drawing = layer.toCanvas({
      x: topLeft.x,
      y: topLeft.y,
      width: width * camera.zoom,
      height: height * camera.zoom,
      pixelRatio: pixels / camera.zoom,
    })
  } finally {
    for (const node of hidden) node.visible(true)
  }

  if (!background) return drawing
  const out = document.createElement('canvas')
  out.width = drawing.width
  out.height = drawing.height
  const ctx = out.getContext('2d')
  if (!ctx) return drawing
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(drawing, 0, 0)
  return out
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the picture"))), 'image/png'),
  )
}
