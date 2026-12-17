import { create } from 'zustand'

/** Short-lived on-screen hints that aren't part of the board itself. */
type UiStore = {
  /** The shape an arrow end will attach to if you let go now; it gets highlighted. */
  bindTargetId: string | null
  setBindTarget: (id: string | null) => void
  /** Elements the eraser has touched in the current drag; they're deleted when it lets go. */
  erasingIds: string[]
  setErasing: (ids: string[]) => void
}

export const useUiStore = create<UiStore>()((set) => ({
  bindTargetId: null,
  setBindTarget: (id) => set((s) => (s.bindTargetId === id ? s : { bindTargetId: id })),
  erasingIds: [],
  setErasing: (ids) => set({ erasingIds: ids }),
}))
