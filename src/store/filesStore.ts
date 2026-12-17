import { create } from 'zustand'

/** A picture used by image elements, kept as a data URL so it can be saved with the board later. */
export type BoardFile = {
  id: string
  dataURL: string
  mimeType: string
}

type FilesStore = {
  /** Every picture on the board, by id. Kept even after its image is deleted, so undo can bring it back. */
  files: Record<string, BoardFile>
  addFiles: (files: BoardFile[]) => void
}

export const useFilesStore = create<FilesStore>()((set) => ({
  files: {},
  addFiles: (files) =>
    set((s) => ({ files: { ...s.files, ...Object.fromEntries(files.map((file) => [file.id, file])) } })),
}))
