import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { clampZoom, type Point, viewportCenter, ZOOM_STEP } from '../lib/camera'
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
 * - Touch screens: two fingers pan and pinch-zoom (one finger uses the current tool)
 * - Ctrl + = / Ctrl + - / Ctrl + 0: zoom in, zoom out, back to 100%
 */

/** A two-finger pinch: how far apart the fingers started, the zoom then, and the board point between them. */
type Pinch = { startDistance: number; startZoom: number; anchor: Point }

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function middle(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
export function useCameraControls(target: RefObject<HTMLElement | null>) {
  const handTool = useToolStore((s) => s.tool === 'hand')
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [isPanning, setIsPanning] = useState(false)
  // Refs are read inside event handlers, where state could be out of date.
  const spaceHeldRef = useRef(false)
  const panRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  /** Fingers on the screen, by pointer id, in the board div's pixels. */
  const touchesRef = useRef(new Map<number, Point>())
  const pinchRef = useRef<Pinch | null>(null)
  /** After a pinch, touches are ignored until every finger is lifted, so the last one doesn't start drawing. */
  const touchBlockedRef = useRef(false)
  /** True while we send the tools a cancel for the first finger (so we don't handle it ourselves). */
  const cancellingRef = useRef(false)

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

  const toLocal = (e: PointerEvent<HTMLElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  /** Two fingers: zoom by how far apart they are, and keep the board point between them under them. */
  const updatePinch = () => {
    const pinch = pinchRef.current
    const [a, b] = [...touchesRef.current.values()]
    if (!pinch || !a || !b) return
    const zoom = clampZoom((pinch.startZoom * distance(a, b)) / Math.max(1, pinch.startDistance))
    const center = middle(a, b)
    useCameraStore.getState().setCamera({ zoom, x: center.x - pinch.anchor.x * zoom, y: center.y - pinch.anchor.y * zoom })
  }

  /** Handles touch input for pinching. Returns true when the event is used up (the tools shouldn't see it). */
  const handleTouch = (e: PointerEvent<HTMLElement>, phase: 'down' | 'move' | 'up'): boolean => {
    if (e.pointerType !== 'touch' || cancellingRef.current) return false
    const touches = touchesRef.current
    if (phase === 'up') {
      touches.delete(e.pointerId)
      const blocked = touchBlockedRef.current
      if (touches.size < 2) pinchRef.current = null
      if (touches.size === 0) touchBlockedRef.current = false
      return blocked
    }
    if (phase === 'move') {
      if (!touches.has(e.pointerId)) return touchBlockedRef.current
      touches.set(e.pointerId, toLocal(e))
      if (pinchRef.current) updatePinch()
      return touchBlockedRef.current
    }

    touches.set(e.pointerId, toLocal(e))
    if (touchBlockedRef.current) return true
    if (touches.size < 2) return false

    // A second finger: whatever the first one started (drawing, moving...) is called off, and a pinch begins.
    const [firstId] = touches.keys()
    cancellingRef.current = true
    e.currentTarget.dispatchEvent(new window.PointerEvent('pointercancel', { pointerId: firstId, pointerType: 'touch', bubbles: true }))
    cancellingRef.current = false
    panRef.current = null
    setIsPanning(false)

    const [a, b] = [...touches.values()]
    const { camera } = useCameraStore.getState()
    const center = middle(a, b)
    pinchRef.current = {
      startDistance: distance(a, b),
      startZoom: camera.zoom,
      anchor: { x: (center.x - camera.x) / camera.zoom, y: (center.y - camera.y) / camera.zoom },
    }
    touchBlockedRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    return true
  }

  // Dragging to pan. These run in the capture phase, before the drawing tools' handlers,
  // so a pan drag is never also seen as drawing.
  const onPointerDownCapture = (e: PointerEvent<HTMLElement>) => {
    if (handleTouch(e, 'down')) {
      e.stopPropagation()
      return
    }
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
    if (handleTouch(e, 'move')) {
      e.stopPropagation()
      return
    }
    const pan = panRef.current
    if (!pan || pan.pointerId !== e.pointerId) return
    useCameraStore.getState().panBy(e.clientX - pan.x, e.clientY - pan.y)
    pan.x = e.clientX
    pan.y = e.clientY
  }

  const endPan = (e: PointerEvent<HTMLElement>) => {
    if (handleTouch(e, 'up')) {
      e.stopPropagation()
      return
    }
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
