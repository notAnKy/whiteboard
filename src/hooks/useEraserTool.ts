import type Konva from 'konva'
import { type PointerEvent, type RefObject, useRef } from 'react'
import type { Point } from '../lib/camera'
import { localPoint } from '../lib/dom'
import { hitTest } from '../lib/hitTest'
import { isLocked } from '../lib/elements'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import { useUiStore } from '../store/uiStore'

/** How far around the pointer the eraser reaches, in screen pixels. */
const ERASER_RADIUS = 6
/** Check along the drag every this many screen pixels, so fast swipes don't skip over thin lines. */
const SAMPLE_STEP = 4

/** Points on and around the pointer that the eraser checks. */
const PROBES: Point[] = [
  { x: 0, y: 0 },
  { x: ERASER_RADIUS, y: 0 },
  { x: -ERASER_RADIUS, y: 0 },
  { x: 0, y: ERASER_RADIUS },
  { x: 0, y: -ERASER_RADIUS },
]

/**
 * The Eraser: click or drag across things to delete them. While you drag, touched elements fade;
 * they're deleted when you let go.
 */
export function useEraserTool(stageRef: RefObject<Konva.Stage | null>) {
  const dragRef = useRef<{ pointerId: number; last: Point; touched: Set<string> } | null>(null)

  const touchAt = (screen: Point) => {
    const drag = dragRef.current
    if (!drag) return
    const before = drag.touched.size
    for (const probe of PROBES) {
      const hit = hitTest(stageRef.current, { x: screen.x + probe.x, y: screen.y + probe.y })
      // Locked elements can't be erased.
      if (hit?.kind === 'element' && !isLocked(useElementsStore.getState().elements.find((el) => el.id === hit.id))) {
        drag.touched.add(hit.id)
      }
    }
    if (drag.touched.size !== before) useUiStore.getState().setErasing([...drag.touched])
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || dragRef.current || useToolStore.getState().tool !== 'eraser') return
    e.currentTarget.setPointerCapture(e.pointerId)
    const screen = localPoint(e)
    dragRef.current = { pointerId: e.pointerId, last: screen, touched: new Set() }
    touchAt(screen)
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const screen = localPoint(e)
    // Check evenly spaced points between the last position and this one.
    const steps = Math.max(1, Math.ceil(Math.hypot(screen.x - drag.last.x, screen.y - drag.last.y) / SAMPLE_STEP))
    for (let i = 1; i <= steps; i++) {
      touchAt({
        x: drag.last.x + ((screen.x - drag.last.x) * i) / steps,
        y: drag.last.y + ((screen.y - drag.last.y) * i) / steps,
      })
    }
    drag.last = screen
  }

  const finish = (e: PointerEvent<HTMLElement>, erase: boolean) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    if (erase && drag.touched.size > 0) useElementsStore.getState().removeElements([...drag.touched])
    useUiStore.getState().setErasing([])
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: PointerEvent<HTMLElement>) => finish(e, true),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => finish(e, false),
  }
}
