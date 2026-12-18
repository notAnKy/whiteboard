import { nanoid } from 'nanoid'
import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import type { Point } from './camera'
import { currentFontSize, newElementDefaults } from '../store/styleStore'
import { type BoardElement, hasLabel, isLocked, isShape, pointInElementBox } from './elements'
import { slotAt } from './lineLabels'
import { cellAt } from './tables'
import { measureText } from './text'
import { isDrawingTool, type Tool } from './tools'

/** Pick a tool from the toolbar or keyboard. Picking a tool that makes things drops the current selection. */
export function pickTool(tool: Tool) {
  useToolStore.getState().setTool(tool)
  if (isDrawingTool(tool) || tool === 'text' || tool === 'eraser' || tool === 'laser') useElementsStore.getState().clearSelection()
}

/** Make an empty text element with its first line centered on `point`, and start typing into it. */
export function createTextAt(point: Point) {
  const id = nanoid()
  const fontSize = currentFontSize()
  const size = measureText('', fontSize)
  const store = useElementsStore.getState()
  store.addElement({
    id,
    type: 'text',
    x: point.x,
    y: point.y - size.height / 2,
    ...size,
    rotation: 0,
    text: '',
    fontSize,
    ...newElementDefaults(),
  })
  store.startEditing(id)
}

/**
 * The element whose text a click at `point` should edit: the one clicked on (`hitId`), or else
 * the topmost shape the point is inside of, so you can add a label by clicking in the middle of
 * an unfilled shape. Lines, arrows, pen strokes and images have no text; tables have text in each cell.
 */
export function textTargetAt(point: Point, hitId: string | null): BoardElement | undefined {
  const { elements } = useElementsStore.getState()
  // Locked elements can't be edited: writing on one makes new text on top of it instead.
  const hasText = (el: BoardElement) => !isLocked(el) && (isShape(el) || el.type === 'table')
  const hit = hitId ? elements.find((el) => el.id === hitId) : undefined
  if (hit && !isLocked(hit)) return hasText(hit) ? hit : undefined
  return elements.findLast((el) => !isLocked(el) && (hasLabel(el) || el.type === 'table') && pointInElementBox(el, point))
}

/**
 * Edit the text of whatever is at `point` (for a table, the cell there; for a line or arrow, the
 * label nearest that part of it), or make a new text element there.
 */
export function editOrCreateTextAt(point: Point, hitId: string | null) {
  const hit = hitId ? useElementsStore.getState().elements.find((el) => el.id === hitId) : undefined
  if (hit && !isLocked(hit) && (hit.type === 'line' || hit.type === 'arrow')) {
    useElementsStore.getState().startEditing(hit.id, undefined, slotAt(hit, point))
    return
  }
  const target = textTargetAt(point, hitId)
  if (!target) createTextAt(point)
  else if (target.type === 'table') useElementsStore.getState().startEditing(target.id, cellAt(target, point) ?? undefined)
  else useElementsStore.getState().startEditing(target.id)
}
