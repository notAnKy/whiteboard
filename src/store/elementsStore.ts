import { create } from 'zustand'
import { rerouteArrows } from '../lib/arrows'
import { withFrameContents } from '../lib/frames'
import { type BoardElement, type ElementPatch, isLocked, selectableIds } from '../lib/elements'
import type { LabelSlot } from '../lib/lineLabels'
import type { Cell } from '../lib/tables'

type ElementsStore = {
  /** Every element on the board, in drawing order: later ones sit on top. */
  elements: BoardElement[]
  /** Ids of the selected elements. */
  selectedIds: string[]
  /** The element whose text is being typed into, if any. */
  editingId: string | null
  /** For a table being edited: the cell being typed into. */
  editingCell: Cell | null
  /** For a line or arrow being edited: the label being typed into. */
  editingLabel: LabelSlot | null

  addElement: (element: BoardElement) => void
  addElements: (elements: BoardElement[]) => void
  updateElement: (id: string, patch: ElementPatch) => void
  /** Change several elements in one go (one re-render instead of many). */
  updateElements: (patches: Record<string, ElementPatch>) => void
  removeElement: (id: string) => void
  removeElements: (ids: string[]) => void

  setSelection: (ids: string[]) => void
  clearSelection: () => void
  selectAll: () => void
  deleteSelected: () => void
  /** Lock the selected elements (they can't be selected or changed until unlocked); returns how many. */
  lockSelected: () => number
  /** Unlock these elements and select them. */
  unlock: (ids: string[]) => void
  /** Move the selected elements by (dx, dy) board pixels. */
  moveSelected: (dx: number, dy: number) => void
  /** Change where the selected elements sit in the stack: on top of everything, at the bottom, or one step. */
  reorderSelected: (to: 'front' | 'back' | 'forward' | 'backward') => void

  /**
   * Arrows among `ids` let go of shapes that aren't among `ids`. Called before moving or resizing
   * a selection: an arrow dragged on its own comes loose, but one moved together with its shapes stays attached.
   */
  detachArrows: (ids: string[]) => void
  /**
   * Re-aim attached arrows at temporary versions of some shapes, without saving those shapes.
   * Used while a resize/rotate is still being dragged, so arrows follow live. Arrows in `skip` are left alone.
   */
  previewArrows: (overrides: BoardElement[], skip: string[]) => void

  /** Open the text editor on an element. For a table, on `cell` (the first cell if not given). */
  startEditing: (id: string, cell?: Cell, label?: LabelSlot) => void
  /** Move the line label editor to another label (start, middle, end). */
  setEditingLabel: (label: LabelSlot) => void
  /** Move the table editor to another cell. */
  setEditingCell: (cell: Cell) => void
  /**
   * Close the text editor. Text elements left empty are deleted.
   * With `select`, the element ends up selected (Esc); without, the selection is left alone (clicking away).
   */
  stopEditing: (select: boolean) => void
}

function applyPatches(elements: BoardElement[], patches: Record<string, ElementPatch>): BoardElement[] {
  // Only changed elements get a new object, so the others don't re-render.
  return elements.map((el) => (el.id in patches ? ({ ...el, ...patches[el.id] } as BoardElement) : el))
}

/** Every change to the elements goes through here, so attached arrows always follow their shapes. */
function withArrows(elements: BoardElement[]): { elements: BoardElement[] } {
  return { elements: rerouteArrows(elements) }
}

function detachPatches(elements: BoardElement[], ids: string[]): Record<string, ElementPatch> {
  const moving = new Set(ids)
  const patches: Record<string, ElementPatch> = {}
  for (const el of elements) {
    if (el.type !== 'arrow' || !moving.has(el.id)) continue
    const start = el.start && !moving.has(el.start.elementId) ? null : el.start
    const end = el.end && !moving.has(el.end.elementId) ? null : el.end
    if (start !== el.start || end !== el.end) patches[el.id] = { start, end }
  }
  return patches
}

export const useElementsStore = create<ElementsStore>()((set) => ({
  elements: [],
  selectedIds: [],
  editingId: null,
  editingCell: null,
  editingLabel: null,

  addElement: (element) => set((s) => withArrows([...s.elements, element])),

  addElements: (elements) => set((s) => withArrows([...s.elements, ...elements])),

  updateElement: (id, patch) => set((s) => withArrows(applyPatches(s.elements, { [id]: patch }))),

  updateElements: (patches) => set((s) => withArrows(applyPatches(s.elements, patches))),

  removeElement: (id) =>
    set((s) => ({
      ...withArrows(s.elements.filter((el) => el.id !== id)),
      selectedIds: s.selectedIds.filter((sid) => sid !== id),
    })),

  removeElements: (ids) =>
    set((s) => {
      const gone = new Set(ids)
      return {
        ...withArrows(s.elements.filter((el) => !gone.has(el.id))),
        selectedIds: s.selectedIds.filter((sid) => !gone.has(sid)),
      }
    }),

  // Locked elements never get selected, so nothing that acts on the selection can change them.
  setSelection: (ids) => set((s) => ({ selectedIds: selectableIds(s.elements, ids) })),

  clearSelection: () => set((s) => (s.selectedIds.length === 0 ? s : { selectedIds: [] })),

  selectAll: () => set((s) => ({ selectedIds: s.elements.filter((el) => !isLocked(el)).map((el) => el.id) })),

  deleteSelected: () =>
    set((s) => {
      const selected = new Set(s.selectedIds)
      return { ...withArrows(s.elements.filter((el) => !selected.has(el.id))), selectedIds: [] }
    }),

  lockSelected: () => {
    let count = 0
    set((s) => {
      const selected = new Set(s.selectedIds)
      count = selected.size
      if (!count) return s
      return { elements: s.elements.map((el) => (selected.has(el.id) ? { ...el, locked: true } : el)), selectedIds: [] }
    })
    return count
  },

  unlock: (ids) =>
    set((s) => {
      const unlocking = new Set(ids)
      return {
        elements: s.elements.map((el) => (unlocking.has(el.id) && el.locked ? { ...el, locked: false } : el)),
        selectedIds: ids,
      }
    }),

  moveSelected: (dx, dy) =>
    set((s) => {
      // A frame takes what's in it along.
      const moving = withFrameContents(s.elements, s.selectedIds)
      const elements = applyPatches(s.elements, detachPatches(s.elements, moving))
      const patches: Record<string, ElementPatch> = {}
      for (const el of elements) {
        if (moving.includes(el.id)) patches[el.id] = { x: el.x + dx, y: el.y + dy }
      }
      return withArrows(applyPatches(elements, patches))
    }),

  reorderSelected: (to) =>
    set((s) => {
      const selected = new Set(s.selectedIds)
      const isSelected = (el: BoardElement) => selected.has(el.id)
      if (to === 'front') return { elements: [...s.elements.filter((el) => !isSelected(el)), ...s.elements.filter(isSelected)] }
      if (to === 'back') return { elements: [...s.elements.filter(isSelected), ...s.elements.filter((el) => !isSelected(el))] }
      // One step: each selected element swaps places with the unselected neighbor above (or below) it.
      const elements = [...s.elements]
      if (to === 'forward') {
        for (let i = elements.length - 2; i >= 0; i--) {
          if (isSelected(elements[i]) && !isSelected(elements[i + 1])) [elements[i], elements[i + 1]] = [elements[i + 1], elements[i]]
        }
      } else {
        for (let i = 1; i < elements.length; i++) {
          if (isSelected(elements[i]) && !isSelected(elements[i - 1])) [elements[i], elements[i - 1]] = [elements[i - 1], elements[i]]
        }
      }
      return { elements }
    }),

  detachArrows: (ids) => set((s) => ({ elements: applyPatches(s.elements, detachPatches(s.elements, ids)) })),

  previewArrows: (overrides, skip) => set((s) => ({ elements: rerouteArrows(s.elements, overrides, new Set(skip)) })),

  startEditing: (id, cell, label) =>
    set((s) => {
      const type = s.elements.find((el) => el.id === id)?.type
      return {
        editingId: id,
        editingCell: type === 'table' ? (cell ?? { row: 0, col: 0 }) : null,
        editingLabel: type === 'line' || type === 'arrow' ? (label ?? 'middle') : null,
        selectedIds: [],
      }
    }),

  setEditingLabel: (label) => set({ editingLabel: label }),

  setEditingCell: (cell) => set({ editingCell: cell }),

  stopEditing: (select) =>
    set((s) => {
      if (!s.editingId) return s
      const element = s.elements.find((el) => el.id === s.editingId)
      const emptyText = element?.type === 'text' && element.text.trim() === ''
      return {
        editingId: null,
        editingCell: null,
        editingLabel: null,
        ...withArrows(emptyText ? s.elements.filter((el) => el.id !== s.editingId) : s.elements),
        selectedIds: select && element && !emptyText ? [element.id] : s.selectedIds,
      }
    }),
}))
