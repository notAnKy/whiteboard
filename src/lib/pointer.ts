import type { Point } from './camera'

/** Where the mouse last was over the board (in the board's screen pixels), or null when it's elsewhere. Pasted things go here. */
let boardPointer: Point | null = null

export function setBoardPointer(point: Point | null) {
  boardPointer = point
}

export function getBoardPointer(): Point | null {
  return boardPointer
}
