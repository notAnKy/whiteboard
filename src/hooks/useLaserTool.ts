import { type PointerEvent, useRef } from 'react'
import { screenToWorld } from '../lib/camera'
import { localPoint } from '../lib/dom'
import { laserDown, laserHide, laserMove, laserUp } from '../lib/laser'
import { useCameraStore } from '../store/cameraStore'
import { useToolStore } from '../store/toolStore'

const isLaser = () => useToolStore.getState().tool === 'laser'
const boardPoint = (e: PointerEvent<HTMLElement>) => screenToWorld(useCameraStore.getState().camera, localPoint(e))

/**
 * The Laser pointer: press and drag to draw a red trail that fades away after a moment, for
 * presenting or screen sharing. It never changes the board (nothing to undo or save).
 */
export function useLaserTool() {
  const pointerRef = useRef<number | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !isLaser() || pointerRef.current !== null) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointerRef.current = e.pointerId
    laserDown(boardPoint(e))
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!isLaser()) return
    // Only the pressed pointer draws; with none pressed, the dot follows the mouse.
    if (pointerRef.current !== null && pointerRef.current !== e.pointerId) return
    laserMove(boardPoint(e))
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    if (pointerRef.current !== e.pointerId) return
    pointerRef.current = null
    laserUp()
    // A finger or pen that lifts leaves no dot behind.
    if (e.pointerType !== 'mouse') laserHide()
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
    /** The pointer left the board: hide the dot. */
    onPointerLeave: () => {
      if (pointerRef.current === null) laserHide()
    },
  }
}
