import { create } from 'zustand'
import type { BoardElement } from '../lib/elements'

/**
 * A file on the user's computer that the app may write to again (Chrome and Edge only).
 * Only the parts of the browser's FileSystemFileHandle the app uses.
 */
export type FileHandle = {
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<{ write: (data: Blob | string) => Promise<void>; close: () => Promise<void> }>
  queryPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>
}

type FileStore = {
  /** The .board file the board was last saved to or opened from, or null for a board never saved. */
  name: string | null
  /** Lets Ctrl+S write straight back into that file. Null in browsers that can't, or after a download. */
  handle: FileHandle | null
  /** The elements as they were when last saved to (or opened from) the file. Different now = unsaved changes. */
  savedElements: BoardElement[] | null
  setFile: (file: { name: string; handle: FileHandle | null; savedElements: BoardElement[] | null }) => void
  /** Forget the file (a new, empty board). */
  clearFile: () => void
}

export const useFileStore = create<FileStore>()((set) => ({
  name: null,
  handle: null,
  savedElements: null,
  setFile: ({ name, handle, savedElements }) => set({ name, handle, savedElements }),
  clearFile: () => set({ name: null, handle: null, savedElements: null }),
}))

/** Whether the board has changes not saved to its file (or, with no file, whether there's anything on it). */
export function hasUnsavedChanges(elements: BoardElement[], savedElements: BoardElement[] | null): boolean {
  return savedElements ? elements !== savedElements : elements.length > 0
}
