import { nanoid } from 'nanoid'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { type BoardFile, useFilesStore } from '../store/filesStore'
import { useToolStore } from '../store/toolStore'
import { type Point, screenToWorld, viewportCenter } from './camera'
import { newElementDefaults } from '../store/styleStore'
import type { ImageElement } from './elements'

/** Pictures bigger than this on either side (in pixels) are scaled down when added, to keep the board light. */
const MAX_IMAGE_SIDE = 2400
/** A new image covers at most this share of the window, so a big screenshot doesn't fill the screen. */
const MAX_SCREEN_SHARE = 0.6
/** Space between images added together, in screen pixels. */
const GAP = 20
/** Size used for an SVG that doesn't say how big it is. */
const FALLBACK_SIZE = 300

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/')
}

function readAsDataURL(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('This picture could not be opened'))
    image.src = src
  })
}

type PreparedImage = { file: BoardFile; width: number; height: number }

/** Read a picture file, scaling it down if it's very large. */
async function prepareImage(file: File): Promise<PreparedImage> {
  let dataURL = await readAsDataURL(file)
  const image = await loadImage(dataURL)
  let mimeType = file.type
  let width = image.naturalWidth || FALLBACK_SIZE
  let height = image.naturalHeight || FALLBACK_SIZE

  // SVGs stay sharp at any size, so only photos and screenshots get scaled down.
  const scale = MAX_IMAGE_SIDE / Math.max(width, height)
  if (scale < 1 && mimeType !== 'image/svg+xml') {
    width = Math.round(width * scale)
    height = Math.round(height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.drawImage(image, 0, 0, width, height)
    // Photos stay JPEG; everything else becomes PNG, which keeps see-through parts.
    mimeType = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png'
    dataURL = canvas.toDataURL(mimeType, 0.92)
  }
  return { file: { id: nanoid(), dataURL, mimeType }, width, height }
}

/**
 * Put picture files on the board, centered on `screenPoint` (a position in the window; the middle
 * of the window by default). Several pictures go side by side. Files that aren't pictures, or
 * can't be opened, are skipped. The new images end up selected.
 */
export async function insertImages(files: File[], screenPoint: Point = viewportCenter()) {
  const results = await Promise.allSettled(files.filter(isImageFile).map(prepareImage))
  const images = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  if (images.length === 0) return

  // Sizes are worked out on screen, then turned into board sizes, so a new image looks the same size at any zoom.
  const camera = useCameraStore.getState().camera
  const maxSide = Math.min(window.innerWidth, window.innerHeight) * MAX_SCREEN_SHARE
  const sizes = images.map(({ width, height }) => {
    const scale = Math.min(1, maxSide / Math.max(width, height)) / camera.zoom
    return { width: width * scale, height: height * scale }
  })
  const gap = GAP / camera.zoom
  const rowWidth = sizes.reduce((sum, s) => sum + s.width, 0) + gap * (sizes.length - 1)

  const center = screenToWorld(camera, screenPoint)
  let x = center.x - rowWidth / 2
  const elements: ImageElement[] = images.map(({ file }, i) => {
    const { width, height } = sizes[i]
    const element: ImageElement = {
      id: nanoid(),
      type: 'image',
      fileId: file.id,
      x,
      y: center.y - height / 2,
      width,
      height,
      rotation: 0,
      ...newElementDefaults(),
    }
    x += width + gap
    return element
  })

  useFilesStore.getState().addFiles(images.map((image) => image.file))
  const store = useElementsStore.getState()
  store.stopEditing(false)
  store.addElements(elements)
  store.setSelection(elements.map((el) => el.id))
  useToolStore.getState().setTool('select')
}

/** Open the system's file picker and put the chosen pictures in the middle of the window. */
export function openImagePicker() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.multiple = true
  input.addEventListener('change', () => {
    if (input.files) void insertImages([...input.files])
  })
  input.click()
}
