import { nanoid } from 'nanoid'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { type BoardFile, useFilesStore } from '../store/filesStore'
import { newElementDefaults, currentFontSize } from '../store/styleStore'
import { useToolStore } from '../store/toolStore'
import { type Point, screenToWorld, viewportCenter } from './camera'
import { type BoardElement, getElementBounds, unionBoxes } from './elements'
import { measureText } from './text'

/** Marks clipboard text as elements copied from this app. */
const CLIPBOARD_TYPE = 'whiteboard/elements'

type ClipboardData = {
  type: typeof CLIPBOARD_TYPE
  elements: BoardElement[]
  /** The pictures the copied images use, so they can be pasted in another tab. */
  files: Record<string, BoardFile>
}

/** How far a duplicate (Ctrl+D) sits from the original, in screen pixels. */
const DUPLICATE_OFFSET = 20

/** The selected elements, in drawing order. */
function selectedElements(): BoardElement[] {
  const { elements, selectedIds } = useElementsStore.getState()
  return elements.filter((el) => selectedIds.includes(el.id))
}

/** The selected elements as clipboard text, or null if nothing is selected. */
export function copySelection(): string | null {
  const elements = selectedElements()
  if (elements.length === 0) return null
  const all = useFilesStore.getState().files
  const files: Record<string, BoardFile> = {}
  for (const el of elements) if (el.type === 'image' && all[el.fileId]) files[el.fileId] = all[el.fileId]
  const data: ClipboardData = { type: CLIPBOARD_TYPE, elements, files }
  return JSON.stringify(data)
}

/** Read clipboard text copied from this app, or null if it's something else. */
export function parseClipboard(text: string): ClipboardData | null {
  if (!text.includes(CLIPBOARD_TYPE)) return null
  try {
    const data = JSON.parse(text) as Partial<ClipboardData>
    if (data.type !== CLIPBOARD_TYPE || !Array.isArray(data.elements)) return null
    return { type: CLIPBOARD_TYPE, elements: data.elements, files: data.files ?? {} }
  } catch {
    return null
  }
}

/**
 * Copies of elements with new ids, moved by (dx, dy). An arrow end attached to a shape that's
 * copied too attaches to that shape's copy; one attached to anything else comes loose.
 */
export function cloneElements(elements: BoardElement[], dx: number, dy: number): BoardElement[] {
  const newIds = new Map(elements.map((el) => [el.id, nanoid()]))
  // Copies form their own groups, separate from the originals' groups.
  const newGroups = new Map<string, string>()
  const regroup = (id: string) => {
    if (!newGroups.has(id)) newGroups.set(id, nanoid())
    return newGroups.get(id) as string
  }
  const rebind = (binding: { elementId: string } | null) => {
    const id = binding && newIds.get(binding.elementId)
    return id ? { elementId: id } : null
  }
  return elements.map((el) => {
    const copy = { ...el, id: newIds.get(el.id) as string, x: el.x + dx, y: el.y + dy, groupIds: el.groupIds.map(regroup) }
    if (copy.type === 'arrow' && el.type === 'arrow') {
      copy.start = rebind(el.start)
      copy.end = rebind(el.end)
    }
    return copy
  })
}

/** Add elements on top of everything, select them, and switch to Select. */
function addAndSelect(elements: BoardElement[]) {
  const store = useElementsStore.getState()
  store.stopEditing(false)
  store.addElements(elements)
  store.setSelection(elements.map((el) => el.id))
  useToolStore.getState().setTool('select')
}

/** Paste elements so they're centered on `screenPoint` (by default, the middle of the window). */
export function pasteElements(
  data: Pick<ClipboardData, 'elements' | 'files'>,
  screenPoint: Point = viewportCenter(),
) {
  if (data.elements.length === 0) return
  useFilesStore.getState().addFiles(Object.values(data.files))
  const box = unionBoxes(data.elements.map(getElementBounds))
  if (!box) return
  const target = screenToWorld(useCameraStore.getState().camera, screenPoint)
  const dx = target.x - (box.x + box.width / 2)
  const dy = target.y - (box.y + box.height / 2)
  addAndSelect(cloneElements(data.elements, dx, dy))
}

/** Ctrl+D: copies of the selection, a little down and to the right. */
export function duplicateSelection() {
  const elements = selectedElements()
  if (elements.length === 0) return
  const offset = DUPLICATE_OFFSET / useCameraStore.getState().camera.zoom
  addAndSelect(cloneElements(elements, offset, offset))
}

/**
 * Alt + drag: copies of these elements in the same place, added on top and selected, so the drag
 * moves the copies and leaves the originals behind. Returns the copies' ids.
 */
export function duplicateInPlace(ids: string[]): string[] {
  const { elements, addElements, setSelection } = useElementsStore.getState()
  const copies = cloneElements(
    elements.filter((el) => ids.includes(el.id)),
    0,
    0,
  )
  addElements(copies)
  const copyIds = copies.map((el) => el.id)
  setSelection(copyIds)
  return copyIds
}

/** Paste plain text from another app as a text element centered on `screenPoint`. */
export function pasteText(text: string, screenPoint: Point = viewportCenter()) {
  const clean = text.replace(/\r\n/g, '\n').trim()
  if (!clean) return
  const fontSize = currentFontSize()
  const size = measureText(clean, fontSize)
  const center = screenToWorld(useCameraStore.getState().camera, screenPoint)
  addAndSelect([
    {
      id: nanoid(),
      type: 'text',
      x: center.x - size.width / 2,
      y: center.y - size.height / 2,
      ...size,
      rotation: 0,
      text: clean,
      fontSize,
      ...newElementDefaults(),
    },
  ])
}
