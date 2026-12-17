import { create } from 'zustand'
import type { BoardElement, ElementPatch } from '../lib/elements'

type ElementsStore = {
  /** Every element on the board, in drawing order: later ones sit on top. */
  elements: BoardElement[]
  /** Ids of the selected elements. */
  selectedIds: string[]
  /** The element whose text is being typed into, if any. */
  editingId: string | null

  addElement: (element: BoardElement) => void
  updateElement: (id: string, patch: ElementPatch) => void
  /** Change several elements in one go (one re-render instead of many). */
  updateElements: (patches: Record<string, ElementPatch>) => void
  removeElement: (id: string) => void

  setSelection: (ids: string[]) => void
  clearSelection: () => void
  selectAll: () => void
  deleteSelected: () => void
  /** Move the selected elements by (dx, dy) board pixels. */
  moveSelected: (dx: number, dy: number) => void

  /** Open the text editor on an element. */
  startEditing: (id: string) => void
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

export const useElementsStore = create<ElementsStore>()((set) => ({
  elements: [],
  selectedIds: [],
  editingId: null,

  addElement: (element) => set((s) => ({ elements: [...s.elements, element] })),

  updateElement: (id, patch) => set((s) => ({ elements: applyPatches(s.elements, { [id]: patch }) })),

  updateElements: (patches) => set((s) => ({ elements: applyPatches(s.elements, patches) })),

  removeElement: (id) =>
    set((s) => ({
      elements: s.elements.filter((el) => el.id !== id),
      selectedIds: s.selectedIds.filter((sid) => sid !== id),
    })),

  setSelection: (ids) => set({ selectedIds: ids }),

  clearSelection: () => set((s) => (s.selectedIds.length === 0 ? s : { selectedIds: [] })),

  selectAll: () => set((s) => ({ selectedIds: s.elements.map((el) => el.id) })),

  deleteSelected: () =>
    set((s) => {
      const selected = new Set(s.selectedIds)
      return { elements: s.elements.filter((el) => !selected.has(el.id)), selectedIds: [] }
    }),

  moveSelected: (dx, dy) =>
    set((s) => {
      const patches: Record<string, ElementPatch> = {}
      for (const el of s.elements) {
        if (s.selectedIds.includes(el.id)) patches[el.id] = { x: el.x + dx, y: el.y + dy }
      }
      return { elements: applyPatches(s.elements, patches) }
    }),

  startEditing: (id) => set({ editingId: id, selectedIds: [] }),

  stopEditing: (select) =>
    set((s) => {
      if (!s.editingId) return s
      const element = s.elements.find((el) => el.id === s.editingId)
      const emptyText = element?.type === 'text' && element.text.trim() === ''
      return {
        editingId: null,
        elements: emptyText ? s.elements.filter((el) => el.id !== s.editingId) : s.elements,
        selectedIds: select && element && !emptyText ? [element.id] : s.selectedIds,
      }
    }),
}))
