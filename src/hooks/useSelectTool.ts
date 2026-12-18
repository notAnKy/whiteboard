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
  isLocked,
  unionBoxes,
} from '../lib/elements'
import { localPoint } from '../lib/dom'
import { hitTest as hitTestStage } from '../lib/hitTest'
import { snapEnabled, snapValue } from '../lib/grid'
import { withFrameContents } from '../lib/frames'
import { expandToGroups } from '../lib/groups'
import { GUIDE_DISTANCE, guideTargets, snapToShapes } from '../lib/smartGuides'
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
  | {
      kind: 'move'
      pointerId: number
      start: Point
      origins: Map<string, Point>
      box: Box | null
      moved: boolean
      /** The boxes of everything not being moved, to line up with (see smartGuides). */
      targets: Box[]
    }
  /**
   * Dragging a selection box. `keep` is what stays selected (Shift adds to the selection).
   * `lockedId`: it started on a locked element, which offers to unlock if this turns out to be a click.
   */
  | { kind: 'marquee'; pointerId: number; start: Point; keep: string[]; lockedId?: string; dragged: boolean }

/**
 * The Select tool:
 * - Click a shape to select it (and the rest of its group); Shift + click adds or removes it;
 *   Ctrl + click picks one element inside a group
 * - Drag a selected shape (or inside the selection box) to move everything selected; with Alt, drag copies instead.
 *   It lines up with other shapes' edges and centers on the way, with guide lines (hold Ctrl to move freely)
 * - Drag on empty space to draw a selection box; shapes fully inside it get selected
 *
 * Resize and rotate handles are Konva controls (see SelectionOverlay); this hook leaves them alone.
 */
export function useSelectTool(stageRef: RefObject<Konva.Stage | null>) {
  const gestureRef = useRef<Gesture | null>(null)
  const [marquee, setMarquee] = useState<Box | null>(null)
  const [hoveringElement, setHoveringElement] = useState(false)

  const hitTest = (screen: Point) => hitTestStage(stageRef.current, screen)

  /** Start dragging `ids`, and what's inside any frame among them (already added when copying with Alt). */
  const startMove = (e: PointerEvent<HTMLElement>, start: Point, ids: string[], addFrameContents = true) => {
    const origins = new Map<string, Point>()
    const { elements } = useElementsStore.getState()
    const all = addFrameContents ? withFrameContents(elements, ids) : ids
    const moving = elements.filter((el) => all.includes(el.id))
    for (const el of moving) origins.set(el.id, { x: el.x, y: el.y })
    const box = unionBoxes(moving.map(getElementBounds))
    const targets = guideTargets(elements, new Set(all))
    e.currentTarget.setPointerCapture(e.pointerId)
    gestureRef.current = { kind: 'move', pointerId: e.pointerId, start, origins, box, moved: false, targets }
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || gestureRef.current || useToolStore.getState().tool !== 'select') return
    const screen = localPoint(e)
    const world = screenToWorld(useCameraStore.getState().camera, screen)
    const store = useElementsStore.getState()
    const rawHit = hitTest(screen)
    if (rawHit?.kind === 'control') return // a resize/rotate handle: Konva handles that drag
    useUiStore.getState().setLockedHint(null)
    // A locked element acts like empty board: dragging on it draws a selection box.
    const lockedId = rawHit && isLocked(store.elements.find((el) => el.id === rawHit.id)) ? rawHit.id : undefined
    const hit = lockedId ? null : rawHit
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
      // Alt copies, a frame with what's in it.
      if (e.altKey) startMove(e, world, duplicateInPlace(withFrameContents(store.elements, next)), false)
      else startMove(e, world, next)
      return
    }

    // Empty space inside the selection box (e.g. the middle of an unfilled shape) still drags it.
    const selectionBox = unionBoxes(store.elements.filter((el) => selected.includes(el.id)).map(getElementBounds))
    if (!e.shiftKey && selectionBox && boxContainsPoint(selectionBox, world)) {
      if (e.altKey) startMove(e, world, duplicateInPlace(withFrameContents(store.elements, selected)), false)
      else startMove(e, world, selected)
      return
    }

    if (!e.shiftKey) store.clearSelection()
    e.currentTarget.setPointerCapture(e.pointerId)
    gestureRef.current = { kind: 'marquee', pointerId: e.pointerId, start: world, keep: e.shiftKey ? selected : [], lockedId, dragged: false }
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current
    const screen = localPoint(e)

    if (!gesture) {
      // Just hovering: show the move cursor over shapes, and remember the shape for quick connect (not locked ones).
      let hit = useToolStore.getState().tool === 'select' && e.buttons === 0 ? hitTest(screen) : null
      if (hit?.kind === 'element') {
        const id = hit.id
        if (isLocked(useElementsStore.getState().elements.find((el) => el.id === id))) hit = null
      }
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
      } else if (gesture.box && !(e.ctrlKey || e.metaKey)) {
        // Line up with other shapes' edges and centers, and show guides (Ctrl: move freely).
        const moved = { ...gesture.box, x: gesture.box.x + dx, y: gesture.box.y + dy }
        const zoom = useCameraStore.getState().camera.zoom
        const snap = snapToShapes(moved, gesture.targets, GUIDE_DISTANCE / zoom)
        dx += snap.dx
        dy += snap.dy
        useUiStore.getState().setGuides(snap.guides)
      } else {
        useUiStore.getState().setGuides([])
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
      gesture.dragged ||= box.width * useCameraStore.getState().camera.zoom > 3 || box.height * useCameraStore.getState().camera.zoom > 3
      setMarquee(box)
      const inside = store.elements.filter((el) => boxContainsBox(box, getElementBounds(el))).map((el) => el.id)
      store.setSelection([...new Set([...gesture.keep, ...expandToGroups(store.elements, inside)])])
    }
  }

  const finish = (e: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current
    if (gesture?.pointerId !== e.pointerId) return
    // A click (not a drag) on a locked element: offer to unlock it.
    if (gesture.kind === 'marquee' && gesture.lockedId && !gesture.dragged && e.type === 'pointerup') {
      useUiStore.getState().setLockedHint(gesture.lockedId)
    }
    gestureRef.current = null
    setMarquee(null)
    useUiStore.getState().setGuides([])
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
