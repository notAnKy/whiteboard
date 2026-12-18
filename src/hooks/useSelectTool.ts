import type Konva from 'konva'
import { type PointerEvent, type RefObject, useRef, useState } from 'react'
import { type Point, screenToWorld } from '../lib/camera'
import { duplicateInPlace } from '../lib/clipboard'
import {
  type Box,
  boxContainsBox,
  boxContainsPoint,
  boxFromDrag,
  type ElementPatch,
  getElementBounds,
  unionBoxes,
} from '../lib/elements'
import { localPoint } from '../lib/dom'
import { hitTest as hitTestStage } from '../lib/hitTest'
import { snapEnabled, snapValue } from '../lib/grid'
import { expandToGroups } from '../lib/groups'
import { cellAt } from '../lib/tables'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import { useUiStore } from '../store/uiStore'

type Gesture =
  /**
   * Dragging the selected elements. `origins` is where each one started; `box` is the box around
   * them all at the start (its corner is what lands on the grid when snapping).
   */
  | { kind: 'move'; pointerId: number; start: Point; origins: Map<string, Point>; box: Box | null; moved: boolean }
  /** Dragging a selection box. `keep` is what stays selected (Shift adds to the selection). */
  | { kind: 'marquee'; pointerId: number; start: Point; keep: string[] }

/**
 * The Select tool:
 * - Click a shape to select it (and the rest of its group); Shift + click adds or removes it;
 *   Ctrl + click picks one element inside a group
 * - Drag a selected shape (or inside the selection box) to move everything selected; with Alt, drag copies instead
 * - Drag on empty space to draw a selection box; shapes fully inside it get selected
 *
 * Resize and rotate handles are Konva controls (see SelectionOverlay); this hook leaves them alone.
 */
export function useSelectTool(stageRef: RefObject<Konva.Stage | null>) {
  const gestureRef = useRef<Gesture | null>(null)
  const [marquee, setMarquee] = useState<Box | null>(null)
  const [hoveringElement, setHoveringElement] = useState(false)

  const hitTest = (screen: Point) => hitTestStage(stageRef.current, screen)

  const startMove = (e: PointerEvent<HTMLElement>, start: Point, ids: string[]) => {
    const origins = new Map<string, Point>()
    const moving = useElementsStore.getState().elements.filter((el) => ids.includes(el.id))
    for (const el of moving) origins.set(el.id, { x: el.x, y: el.y })
    const box = unionBoxes(moving.map(getElementBounds))
    e.currentTarget.setPointerCapture(e.pointerId)
    gestureRef.current = { kind: 'move', pointerId: e.pointerId, start, origins, box, moved: false }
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
      // Clicking in a table picks the cell the table bar's row/column buttons act on.
      const hitElement = store.elements.find((el) => el.id === hit.id)
      if (hitElement?.type === 'table') {
        const cell = cellAt(hitElement, world)
        if (cell) useUiStore.getState().setTableCell({ tableId: hitElement.id, ...cell })
      }

      // The element and the rest of its group (Ctrl: just the element).
      const picked = e.ctrlKey || e.metaKey ? [hit.id] : expandToGroups(store.elements, [hit.id])
      let next = selected
      if (e.shiftKey) {
        if (selected.includes(hit.id)) {
          store.setSelection(selected.filter((id) => !picked.includes(id)))
          return
        }
        next = [...new Set([...selected, ...picked])]
      } else if (!selected.includes(hit.id) || e.ctrlKey || e.metaKey) {
        next = picked
      }
      store.setSelection(next)
      startMove(e, world, e.altKey ? duplicateInPlace(next) : next)
      return
    }

    // Empty space inside the selection box (e.g. the middle of an unfilled shape) still drags it.
    const selectionBox = unionBoxes(store.elements.filter((el) => selected.includes(el.id)).map(getElementBounds))
    if (!e.shiftKey && selectionBox && boxContainsPoint(selectionBox, world)) {
      startMove(e, world, e.altKey ? duplicateInPlace(selected) : selected)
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
      // Just hovering: show the move cursor over shapes, and remember the shape for quick connect.
      const hit = useToolStore.getState().tool === 'select' && e.buttons === 0 ? hitTest(screen) : null
      setHoveringElement(hit?.kind === 'element')
      // Over a control (like a quick-connect + button), the shape stays "hovered" so its buttons stay up.
      if (hit?.kind !== 'control') useUiStore.getState().setHoverId(hit?.kind === 'element' ? hit.id : null)
      return
    }
    if (gesture.pointerId !== e.pointerId) return

    const world = screenToWorld(useCameraStore.getState().camera, screen)
    const store = useElementsStore.getState()

    if (gesture.kind === 'move') {
      let dx = world.x - gesture.start.x
      let dy = world.y - gesture.start.y
      if (gesture.box && snapEnabled()) {
        // The selection's top-left corner lands on the grid.
        dx = snapValue(gesture.box.x + dx) - gesture.box.x
        dy = snapValue(gesture.box.y + dy) - gesture.box.y
      }
      if (!gesture.moved && (dx !== 0 || dy !== 0)) {
        // An arrow dragged without its shapes comes loose from them (a plain click leaves it attached).
        gesture.moved = true
        store.detachArrows([...gesture.origins.keys()])
      }
      const patches: Record<string, ElementPatch> = {}
      for (const [id, origin] of gesture.origins) patches[id] = { x: origin.x + dx, y: origin.y + dy }
      store.updateElements(patches)
    } else {
      const box = boxFromDrag(gesture.start, world, false)
      setMarquee(box)
      const inside = store.elements.filter((el) => boxContainsBox(box, getElementBounds(el))).map((el) => el.id)
      store.setSelection([...new Set([...gesture.keep, ...expandToGroups(store.elements, inside)])])
    }
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    if (gestureRef.current?.pointerId !== e.pointerId) return
    gestureRef.current = null
    setMarquee(null)
  }

  /** The drag was interrupted (e.g. a second finger started a pinch): put moved elements back. */
  const cancel = (e: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current
    if (gesture?.kind === 'move' && gesture.pointerId === e.pointerId && gesture.moved) {
      const patches: Record<string, ElementPatch> = {}
      for (const [id, origin] of gesture.origins) patches[id] = { x: origin.x, y: origin.y }
      useElementsStore.getState().updateElements(patches)
    }
    finish(e)
  }

  return {
    /** The selection box being dragged, in board coordinates, or null. */
    marquee,
    cursor: hoveringElement ? 'move' : null,
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: cancel,
  }
}
