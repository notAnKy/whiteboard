import type Konva from 'konva'
import { type PointerEvent, type RefObject, useRef, useState } from 'react'
import { type Point, screenToWorld } from '../lib/camera'
import {
  type Box,
  boxContainsBox,
  boxContainsPoint,
  boxFromDrag,
  type ElementPatch,
  getElementBounds,
  unionBoxes,
} from '../lib/elements'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'

type Gesture =
  /** Dragging the selected elements. `origins` is where each one started. */
  | { kind: 'move'; pointerId: number; start: Point; origins: Map<string, Point> }
  /** Dragging a selection box. `keep` is what stays selected (Shift adds to the selection). */
  | { kind: 'marquee'; pointerId: number; start: Point; keep: string[] }

type Hit = { kind: 'element'; id: string } | { kind: 'control' } | null

/** Pointer position inside the canvas, in screen pixels. */
function localPoint(e: PointerEvent<HTMLElement>): Point {
  const rect = e.currentTarget.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

/**
 * The Select tool:
 * - Click a shape to select it; Shift + click adds or removes it
 * - Drag a selected shape (or inside the selection box) to move everything selected
 * - Drag on empty space to draw a selection box; shapes fully inside it get selected
 *
 * Resize and rotate handles are Konva controls (see SelectionOverlay); this hook leaves them alone.
 */
export function useSelectTool(stageRef: RefObject<Konva.Stage | null>) {
  const gestureRef = useRef<Gesture | null>(null)
  const [marquee, setMarquee] = useState<Box | null>(null)
  const [hoveringElement, setHoveringElement] = useState(false)

  /** What's under the pointer: an element, an editing control (handle), or nothing. */
  const hitTest = (screen: Point): Hit => {
    const stage = stageRef.current
    let node: Konva.Node | null = stage?.getIntersection(screen) ?? null
    while (node && node !== stage) {
      if (node.hasName('control')) return { kind: 'control' }
      if (node.hasName('element')) return { kind: 'element', id: node.id() }
      node = node.getParent()
    }
    return null
  }

  const startMove = (e: PointerEvent<HTMLElement>, start: Point, ids: string[]) => {
    const origins = new Map<string, Point>()
    for (const el of useElementsStore.getState().elements) {
      if (ids.includes(el.id)) origins.set(el.id, { x: el.x, y: el.y })
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    gestureRef.current = { kind: 'move', pointerId: e.pointerId, start, origins }
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || gestureRef.current || useToolStore.getState().tool !== 'select') return
    const screen = localPoint(e)
    const world = screenToWorld(useCameraStore.getState().camera, screen)
    const hit = hitTest(screen)
    if (hit?.kind === 'control') return // a resize/rotate handle: Konva handles that drag

    const store = useElementsStore.getState()
    const selected = store.selectedIds

    if (hit) {
      let next = selected
      if (e.shiftKey) {
        if (selected.includes(hit.id)) {
          store.setSelection(selected.filter((id) => id !== hit.id))
          return
        }
        next = [...selected, hit.id]
      } else if (!selected.includes(hit.id)) {
        next = [hit.id]
      }
      store.setSelection(next)
      startMove(e, world, next)
      return
    }

    // Empty space inside the selection box (e.g. the middle of an unfilled shape) still drags it.
    const selectionBox = unionBoxes(store.elements.filter((el) => selected.includes(el.id)).map(getElementBounds))
    if (!e.shiftKey && selectionBox && boxContainsPoint(selectionBox, world)) {
      startMove(e, world, selected)
      return
    }

    if (!e.shiftKey) store.clearSelection()
    e.currentTarget.setPointerCapture(e.pointerId)
    gestureRef.current = { kind: 'marquee', pointerId: e.pointerId, start: world, keep: e.shiftKey ? selected : [] }
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current
    const screen = localPoint(e)

    if (!gesture) {
      // Just hovering: show the move cursor over shapes.
      const hovering = useToolStore.getState().tool === 'select' && e.buttons === 0 && hitTest(screen)?.kind === 'element'
      setHoveringElement(hovering)
      return
    }
    if (gesture.pointerId !== e.pointerId) return

    const world = screenToWorld(useCameraStore.getState().camera, screen)
    const store = useElementsStore.getState()

    if (gesture.kind === 'move') {
      const dx = world.x - gesture.start.x
      const dy = world.y - gesture.start.y
      const patches: Record<string, ElementPatch> = {}
      for (const [id, origin] of gesture.origins) patches[id] = { x: origin.x + dx, y: origin.y + dy }
      store.updateElements(patches)
    } else {
      const box = boxFromDrag(gesture.start, world, false)
      setMarquee(box)
      const inside = store.elements.filter((el) => boxContainsBox(box, getElementBounds(el))).map((el) => el.id)
      store.setSelection([...new Set([...gesture.keep, ...inside])])
    }
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    if (gestureRef.current?.pointerId !== e.pointerId) return
    gestureRef.current = null
    setMarquee(null)
  }

  return {
    /** The selection box being dragged, in board coordinates, or null. */
    marquee,
    cursor: hoveringElement ? 'move' : null,
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
  }
}
