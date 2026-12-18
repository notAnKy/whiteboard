import { type BoardElement, boxContainsBox, frameBox, getElementBounds, isFrame, isLocked, type ShapeElement } from './elements'

/** The frames on the board, in reading order: top to bottom, and left to right along a row (like slides). */
export function framesInOrder(elements: BoardElement[]): (ShapeElement & { type: 'frame' })[] {
  const frames = elements.filter(isFrame)
  // Frames whose tops are within half a frame's height of each other count as one row.
  return frames.sort((a, b) => {
    const sameRow = Math.abs(a.y - b.y) < Math.min(a.height, b.height) / 2
    return sameRow ? a.x - b.x : a.y - b.y
  })
}

/**
 * `ids` plus everything sitting fully inside any frame among them (frames inside frames too),
 * so a frame moves with what's in it. Locked things stay where they are.
 */
export function withFrameContents(elements: BoardElement[], ids: string[]): string[] {
  const out = new Set(ids)
  const frames = elements.filter((el) => out.has(el.id) && isFrame(el))
  for (const frame of frames) {
    if (!isFrame(frame)) continue
    const area = frameBox(frame)
    for (const el of elements) {
      if (el.id !== frame.id && !isLocked(el) && boxContainsBox(area, getElementBounds(el))) out.add(el.id)
    }
  }
  return [...out]
}
