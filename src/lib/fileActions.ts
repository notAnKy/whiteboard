import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useFilesStore } from '../store/filesStore'
import { useUiStore } from '../store/uiStore'
import { rerouteArrows } from './arrows'
import { BOARD_EXTENSION, type BoardData, parseBoard, serializeBoard } from './boardFile'
import { cameraToFit } from './camera'
import { getElementBounds, unionBoxes } from './elements'

// The browser's "save as" / "open" dialogs (Chrome and Edge). Other browsers download the file / use a file input.
type FileHandle = { name: string; createWritable: () => Promise<{ write: (data: Blob | string) => Promise<void>; close: () => Promise<void> }> }
type OpenHandle = { getFile: () => Promise<File> }
type PickerOptions = { suggestedName?: string; types?: { description: string; accept: Record<string, string[]> }[] }
type PickerWindow = Window & {
  showSaveFilePicker?: (options: PickerOptions) => Promise<FileHandle>
  showOpenFilePicker?: (options: PickerOptions) => Promise<OpenHandle[]>
}
const pickerWindow = window as PickerWindow

const BOARD_TYPES = [{ description: 'Whiteboard', accept: { 'application/json': [BOARD_EXTENSION] } }]

function toast(message: string) {
  useUiStore.getState().showToast(message)
}

/** True when the user closed the save/open dialog without choosing a file. */
function isCancel(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/** Save `blob` to the Downloads folder as `name`. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** A file name with today's date, like "board-2026-12-17.board". */
export function datedName(extension: string): string {
  return `board-${new Date().toISOString().slice(0, 10)}${extension}`
}

/** Ctrl+S: save the whole board (pictures included) as a .board file. */
export async function saveBoardToFile() {
  const { elements } = useElementsStore.getState()
  const text = serializeBoard(elements, useFilesStore.getState().files)
  const name = datedName(BOARD_EXTENSION)
  if (pickerWindow.showSaveFilePicker) {
    try {
      const handle = await pickerWindow.showSaveFilePicker({ suggestedName: name, types: BOARD_TYPES })
      const writable = await handle.createWritable()
      await writable.write(text)
      await writable.close()
      toast(`Saved ${handle.name}`)
      return
    } catch (error) {
      if (isCancel(error)) return
      // Not allowed here (e.g. inside a frame): fall back to a download.
    }
  }
  downloadBlob(new Blob([text], { type: 'application/json' }), name)
  toast(`Saved ${name} to your downloads`)
}

/** Replace the board with a loaded one, and show all of it. Ctrl+Z brings the previous board back. */
function showBoard(data: BoardData, name: string) {
  const hadContent = useElementsStore.getState().elements.length > 0
  useFilesStore.getState().addFiles(Object.values(data.files))
  useElementsStore.setState({
    elements: rerouteArrows(data.elements),
    selectedIds: [],
    editingId: null,
    editingCell: null,
  })
  const box = unionBoxes(data.elements.map(getElementBounds))
  useCameraStore.getState().setCamera(box ? cameraToFit(box, 1) : { x: 0, y: 0, zoom: 1 })
  toast(hadContent ? `Opened ${name} · Ctrl+Z to go back to your previous board` : `Opened ${name}`)
}

/** Open a .board file (from the file picker or dropped on the board). */
export async function openBoardFile(file: File) {
  try {
    showBoard(parseBoard(await file.text()), file.name)
  } catch (error) {
    toast(error instanceof Error ? `${file.name}: ${error.message}` : `Couldn't open ${file.name}`)
  }
}

/** Ctrl+O: choose a .board file to open. */
export async function openBoardPicker() {
  if (pickerWindow.showOpenFilePicker) {
    try {
      const [handle] = await pickerWindow.showOpenFilePicker({ types: BOARD_TYPES })
      if (handle) await openBoardFile(await handle.getFile())
      return
    } catch (error) {
      if (isCancel(error)) return
    }
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = `${BOARD_EXTENSION},application/json`
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (file) void openBoardFile(file)
  })
  input.click()
}

export function isBoardFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(BOARD_EXTENSION)
}

/** Start over with an empty board. Ctrl+Z brings it back. */
export function clearBoard() {
  if (useElementsStore.getState().elements.length === 0) return
  useElementsStore.setState({ elements: [], selectedIds: [], editingId: null, editingCell: null })
  toast('Board cleared · Ctrl+Z to bring it back')
}
