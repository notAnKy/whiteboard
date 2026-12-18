import { create } from 'zustand'
import type { FindMatch } from '../lib/find'
import type { Guide } from '../lib/smartGuides'
import type { Cell } from '../lib/tables'

/** Short-lived on-screen hints that aren't part of the board itself. */
type UiStore = {
  /** The shape an arrow end will attach to if you let go now; it gets highlighted. */
  bindTargetId: string | null
  setBindTarget: (id: string | null) => void
  /** The element under the pointer with the Select tool (quick connect shows its + buttons). */
  hoverId: string | null
  setHoverId: (id: string | null) => void
  /** Elements the eraser has touched in the current drag; they're deleted when it lets go. */
  erasingIds: string[]
  setErasing: (ids: string[]) => void
  /** The table cell last clicked or typed in: the table bar adds and removes rows and columns there. */
  tableCell: (Cell & { tableId: string }) | null
  setTableCell: (cell: (Cell & { tableId: string }) | null) => void
  /** Whether the keyboard shortcuts sheet is open. */
  helpOpen: boolean
  setHelpOpen: (open: boolean) => void
  /** Whether the templates gallery is open. */
  templatesOpen: boolean
  setTemplatesOpen: (open: boolean) => void
  /** Whether the share-link dialog is open. */
  shareOpen: boolean
  setShareOpen: (open: boolean) => void
  /** Guide lines shown while dragging, where the dragged things line up with others (see smartGuides). */
  guides: Guide[]
  setGuides: (guides: Guide[]) => void
  /** A locked element that was just clicked: a small "Unlock" button shows by it. */
  lockedHintId: string | null
  setLockedHint: (id: string | null) => void
  /** Whether the find bar (Ctrl + F) is open. */
  findOpen: boolean
  setFindOpen: (open: boolean) => void
  /** What the find bar found, highlighted on the board, and which one is shown now. */
  findMatches: FindMatch[]
  findIndex: number
  setFindResults: (matches: FindMatch[], index: number) => void
  /** The frame last jumped to (Page Up / Page Down go on from it). */
  currentFrameId: string | null
  setCurrentFrame: (id: string | null) => void
  /** A frame to export: the export dialog opens set to it. */
  exportFrameId: string | null
  /** Open the export dialog for just this frame. */
  exportFrame: (id: string) => void
  /** Whether the export-image dialog is open. */
  exportOpen: boolean
  setExportOpen: (open: boolean) => void
  /** A question waiting for an answer (see askConfirm). */
  confirm: { message: string; confirmLabel: string; resolve: (ok: boolean) => void } | null
  /** A short message shown at the bottom of the screen for a few seconds (e.g. "Board saved"). */
  toast: { id: number; message: string } | null
  showToast: (message: string) => void
  hideToast: () => void
}

export const useUiStore = create<UiStore>()((set) => ({
  bindTargetId: null,
  setBindTarget: (id) => set((s) => (s.bindTargetId === id ? s : { bindTargetId: id })),
  hoverId: null,
  setHoverId: (id) => set((s) => (s.hoverId === id ? s : { hoverId: id })),
  erasingIds: [],
  setErasing: (ids) => set({ erasingIds: ids }),
  tableCell: null,
  setTableCell: (cell) => set({ tableCell: cell }),
  helpOpen: false,
  setHelpOpen: (open) => set({ helpOpen: open }),
  confirm: null,
  templatesOpen: false,
  setTemplatesOpen: (open) => set({ templatesOpen: open }),
  shareOpen: false,
  setShareOpen: (open) => set({ shareOpen: open }),
  guides: [],
  setGuides: (guides) => set((s) => (guides.length === 0 && s.guides.length === 0 ? s : { guides })),
  lockedHintId: null,
  setLockedHint: (id) => set({ lockedHintId: id }),
  findOpen: false,
  setFindOpen: (open) => set(open ? { findOpen: true } : { findOpen: false, findMatches: [], findIndex: 0 }),
  findMatches: [],
  findIndex: 0,
  setFindResults: (matches, index) => set({ findMatches: matches, findIndex: index }),
  currentFrameId: null,
  setCurrentFrame: (id) => set({ currentFrameId: id }),
  exportFrameId: null,
  exportFrame: (id) => set({ exportFrameId: id, exportOpen: true }),
  exportOpen: false,
  setExportOpen: (open) => set({ exportOpen: open }),
  toast: null,
  showToast: (message) => set({ toast: { id: Date.now(), message } }),
  hideToast: () => set({ toast: null }),
}))

/** Ask the user to confirm something in a dialog. Resolves true for the confirm button, false for Cancel. */
export function askConfirm(message: string, confirmLabel: string): Promise<boolean> {
  return new Promise((resolve) => {
    // A question already showing is answered "no" first.
    useUiStore.getState().confirm?.resolve(false)
    useUiStore.setState({
      confirm: {
        message,
        confirmLabel,
        resolve: (ok) => {
          useUiStore.setState({ confirm: null })
          resolve(ok)
        },
      },
    })
  })
}
