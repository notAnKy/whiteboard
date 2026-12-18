import { boardToSvg } from './exportSvg'

/** Browsers can't make huge canvases; the picture is scaled down to stay within this many pixels a side. */
const MAX_SIDE = 8192

export type ExportOptions = {
  /** White background (otherwise see-through). */
  background: boolean
  /** Only the selected elements (otherwise everything). */
  onlySelected: boolean
  /** 1, 2 or 3 picture pixels per board pixel. */
  scale: number
  /** Just this frame (see boardToSvg). */
  frameId?: string | null
}

/**
 * Draw the board (or the selection) into a canvas, cropped to the drawing. Made from the same SVG
 * as SVG and PDF export, so all three match and always use the board's own colors (in dark mode too).
 * Null if there's nothing to draw.
 */
export async function renderToCanvas({ background, onlySelected, scale, frameId }: ExportOptions): Promise<HTMLCanvasElement | null> {
  const vector = boardToSvg({ background, onlySelected, frameId })
  if (!vector) return null
  const pixels = Math.min(scale, MAX_SIDE / Math.max(vector.width, vector.height))

  const url = URL.createObjectURL(new Blob([vector.svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(vector.width * pixels))
    canvas.height = Math.max(1, Math.round(vector.height * pixels))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the picture"))), 'image/png'),
  )
}
