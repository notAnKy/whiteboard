import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'
import { cameraToFit } from './camera'
import { getElementBounds } from './elements'
import { framesInOrder } from './frames'

/** Zoom and scroll so this frame fills the window (with its name showing). */
export function goToFrame(id: string) {
  const frame = useElementsStore.getState().elements.find((el) => el.id === id)
  if (!frame) return
  useCameraStore.getState().setCamera(cameraToFit(getElementBounds(frame), 2, 48))
  useUiStore.getState().setCurrentFrame(id)
}

/** Page Down / Page Up: the next or previous frame, in reading order, going round at the ends. */
export function stepFrame(by: 1 | -1) {
  const frames = framesInOrder(useElementsStore.getState().elements)
  if (!frames.length) return
  const current = frames.findIndex((f) => f.id === useUiStore.getState().currentFrameId)
  const next = current < 0 ? (by > 0 ? 0 : frames.length - 1) : (current + by + frames.length) % frames.length
  goToFrame(frames[next].id)
}
