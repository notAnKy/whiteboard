import { create } from 'zustand'
import type { BoardElement, LineElement, ShapeElement } from '../lib/elements'

type ElementPatch = Partial<Omit<ShapeElement, 'id' | 'type'>> | Partial<Omit<LineElement, 'id' | 'type'>>

type ElementsStore = {
  /** Every element on the board, in drawing order: later ones sit on top. */
  elements: BoardElement[]
  addElement: (element: BoardElement) => void
  updateElement: (id: string, patch: ElementPatch) => void
  removeElement: (id: string) => void
}

export const useElementsStore = create<ElementsStore>()((set) => ({
  elements: [],

  addElement: (element) => set((s) => ({ elements: [...s.elements, element] })),

  updateElement: (id, patch) =>
    set((s) => ({
      // Only the changed element gets a new object, so the others don't re-render.
      elements: s.elements.map((el) => (el.id === id ? ({ ...el, ...patch } as BoardElement) : el)),
    })),

  removeElement: (id) => set((s) => ({ elements: s.elements.filter((el) => el.id !== id) })),
}))
