import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { viewportCenter, ZOOM_STEP } from '../lib/camera'
import { isTypingTarget } from '../lib/dom'
import { useCameraStore } from '../store/cameraStore'
import { useToolStore } from '../store/toolStore'

/** How much one wheel "tick" zooms. Smaller is gentler. */
const WHEEL_ZOOM_SPEED = 0.01
/** Caps one wheel event so a mouse wheel doesn't zoom too far in one tick. */
const MAX_WHEEL_ZOOM_DELTA = 10

/**
 * Moving around the board:
 * - Scroll wheel / two-finger swipe: pan (Shift + wheel pans sideways)
 * - Ctrl + wheel / trackpad pinch: zoom toward the mouse
 * - Space + drag, middle-mouse drag, or drag with the Hand tool: pan
 * - Ctrl + = / Ctrl + - / Ctrl + 0: zoom in, zoom out, back to 100%
 */
export function useCameraControls(target: RefObject<HTMLElement | null>) {
  const handTool = useToolStore((s) => s.tool === 'hand')
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [isPanning, setIsPanning] = useState(false)
  // Refs are read inside event handlers, where state could be out of date.
  const spaceHeldRef = useRef(false)
  const panRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)

  // Keyboard: Space to pan, Ctrl +/-/0 to zoom.
  useEffect(() => {
    const setSpace = (held: boolean) => {
      spaceHeldRef.current = held
      setSpaceHeld(held)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return

      if (e.code === 'Space') {
        e.preventDefault() // stop the page from scrolling or a focused button from clicking
        if (!e.repeat) setSpace(true)
        return
      }

      if (!(e.ctrlKey || e.metaKey)) return
      const { zoomBy, zoomTo } = useCameraStore.getState()
      if (e.key === '=' || e.key === '+') {
        e.preventDefault() // stop the browser's own page zoom
        zoomBy(viewportCenter(), ZOOM_STEP)
      } else if (e.key === '-') {
        e.preventDefault()
        zoomBy(viewportCenter(), 1 / ZOOM_STEP)
      } else if (e.key === '0') {
        e.preventDefault()
        zoomTo(viewportCenter(), 1)
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpace(false)
    }
    // If the window loses focus while Space is down, we never get the keyup.
    const onBlur = () => setSpace(false)

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  // Wheel: pan, or zoom with Ctrl. Added by hand because React's onWheel can't preventDefault.
  useEffect(() => {
    const el = target.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault() // stop page scroll and the browser's Ctrl+wheel page zoom

      // Some browsers report the wheel in lines or pages instead of pixels.
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1
      const dx = e.deltaX * unit
      const dy = e.deltaY * unit
      const { panBy, zoomBy } = useCameraStore.getState()

      if (e.ctrlKey || e.metaKey) {
        // Trackpad pinch also arrives here, as a wheel event with ctrlKey set.
        const rect = el.getBoundingClientRect()
        const delta = Math.max(-MAX_WHEEL_ZOOM_DELTA, Math.min(MAX_WHEEL_ZOOM_DELTA, dy))
        zoomBy({ x: e.clientX - rect.left, y: e.clientY - rect.top }, Math.exp(-delta * WHEEL_ZOOM_SPEED))
      } else if (e.shiftKey && dx === 0) {
        panBy(-dy, 0)
      } else {
        panBy(-dx, -dy)
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [target])

  // Dragging to pan. These run in the capture phase, before the drawing tools' handlers,
  // so a pan drag is never also seen as drawing.
  const onPointerDownCapture = (e: PointerEvent<HTMLElement>) => {
    const leftPan = spaceHeldRef.current || useToolStore.getState().tool === 'hand'
    const wantsPan = e.button === 1 || (e.button === 0 && leftPan)
    if (!wantsPan) return
    e.preventDefault() // stops Windows' middle-click auto-scroll
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    panRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
    setIsPanning(true)
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const pan = panRef.current
    if (!pan || pan.pointerId !== e.pointerId) return
    useCameraStore.getState().panBy(e.clientX - pan.x, e.clientY - pan.y)
    pan.x = e.clientX
    pan.y = e.clientY
  }

  const endPan = (e: PointerEvent<HTMLElement>) => {
    if (panRef.current?.pointerId !== e.pointerId) return
    panRef.current = null
    setIsPanning(false)
  }

  /** The cursor to show for panning, or null to let the current tool decide. */
  const cursor = isPanning ? 'grabbing' : spaceHeld || handTool ? 'grab' : null

  return {
    cursor,
    isPanning,
    handlers: {
      onPointerDownCapture,
      onPointerMoveCapture: onPointerMove,
      onPointerUpCapture: endPan,
      onPointerCancelCapture: endPan,
    },
  }
}
