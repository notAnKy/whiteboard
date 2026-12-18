import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { type FileHandle, hasUnsavedChanges, useFileStore } from '../store/fileStore'
import { useFilesStore } from '../store/filesStore'
import { resetHistory } from '../store/historyStore'
import { askConfirm, useUiStore } from '../store/uiStore'
import { rerouteArrows } from './arrows'
import { BOARD_EXTENSION, type BoardData, parseBoard, serializeBoard } from './boardFile'
import { cameraToFit } from './camera'
import { getElementBounds, unionBoxes } from './elements'

// The browser's "save as" / "open" dialogs (Chrome and Edge). Other browsers download the file / use a file input.
type PickerOptions = { suggestedName?: string; types?: { description: string; accept: Record<string, string[]> }[] }
type PickerWindow = Window & {
  showSaveFilePicker?: (options: PickerOptions) => Promise<FileHandle>
  showOpenFilePicker?: (options: PickerOptions) => Promise<FileHandle[]>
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

/** The board as .board file text, plus the elements it holds (to know later whether anything changed). */
function boardText() {
  const { elements } = useElementsStore.getState()
  return { elements, text: serializeBoard(elements, useFilesStore.getState().files) }
}

/** Ask for permission to write to a file opened earlier (the browser asks the user once). */
async function canWrite(handle: FileHandle): Promise<boolean> {
  if (!handle.queryPermission || !handle.requestPermission) return true
  if ((await handle.queryPermission({ mode: 'readwrite' })) === 'granted') return true
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'
}

async function writeFile(handle: FileHandle, text: string) {
  const writable = await handle.createWritable()
  await writable.write(text)
  await writable.close()
}

/**
 * Ctrl+S: save into the file the board was last saved to or opened from. The first time (or in
 * browsers that can't write to files) this is the same as Save as.
 */
export async function saveBoard() {
  const { handle } = useFileStore.getState()
  if (handle) {
    const { elements, text } = boardText()
    try {
      if (await canWrite(handle)) {
        await writeFile(handle, text)
        useFileStore.getState().setFile({ name: handle.name, handle, savedElements: elements })
        toast(`Saved to ${handle.name}`)
        return
      }
      toast(`No permission to change ${handle.name}. Choose where to save instead.`)
    } catch (error) {
      if (isCancel(error)) return
      // The file was moved or deleted, or can't be written: ask where to save instead.
    }
  }
  await saveBoardAs()
}

/** Ctrl+Shift+S: choose a file to save the board into (from then on, Ctrl+S saves there). */
export async function saveBoardAs() {
  const { elements, text } = boardText()
  const suggested = useFileStore.getState().name ?? datedName(BOARD_EXTENSION)
  if (pickerWindow.showSaveFilePicker) {
    try {
      const handle = await pickerWindow.showSaveFilePicker({ suggestedName: suggested, types: BOARD_TYPES })
      await writeFile(handle, text)
      useFileStore.getState().setFile({ name: handle.name, handle, savedElements: elements })
      toast(`Saved ${handle.name}`)
      return
    } catch (error) {
      if (isCancel(error)) return
      // Not allowed here (e.g. inside a frame): fall back to a download.
    }
  }
  downloadBlob(new Blob([text], { type: 'application/json' }), suggested)
  // A download can't be written to again, so the next Ctrl+S downloads a fresh copy.
  useFileStore.getState().setFile({ name: suggested, handle: null, savedElements: elements })
  toast(`Saved ${suggested} to your downloads`)
}

/** Before replacing the board: if it has work not saved to a file, ask first. True to go ahead. */
async function okToReplace(newName: string): Promise<boolean> {
  const { elements } = useElementsStore.getState()
  const { name, savedElements } = useFileStore.getState()
  if (!hasUnsavedChanges(elements, savedElements)) return true
  const current = name ? `Your changes to ${name} aren't saved.` : "The current board isn't saved to a file."
  return askConfirm(`Open ${newName}? ${current} It will be replaced.`, `Open ${newName}`)
}

/** Replace the board with a loaded one and show all of it. Undo starts fresh: it can't go back across files. */
function showBoard(data: BoardData) {
  useFilesStore.getState().addFiles(Object.values(data.files))
  useElementsStore.setState({
    elements: rerouteArrows(data.elements),
    selectedIds: [],
    editingId: null,
    editingCell: null,
    editingLabel: null,
  })
  resetHistory()
  const box = unionBoxes(data.elements.map(getElementBounds))
  useCameraStore.getState().setCamera(box ? cameraToFit(box, 1) : { x: 0, y: 0, zoom: 1 })
}

/**
 * Open a .board file (from the file picker or dropped on the board). With `handle`, Ctrl+S
 * saves back into it.
 */
export async function openBoardFile(file: File, handle: FileHandle | null = null) {
  let data: BoardData
  try {
    data = parseBoard(await file.text())
  } catch (error) {
    toast(error instanceof Error ? `${file.name}: ${error.message}` : `Couldn't open ${file.name}`)
    return
  }
  if (!(await okToReplace(file.name))) return
  showBoard(data)
  useFileStore.getState().setFile({ name: file.name, handle, savedElements: useElementsStore.getState().elements })
  toast(`Opened ${file.name}`)
}

/**
 * Open a board that came in a share link. It isn't tied to any file (Ctrl+S asks where to save it).
 * Returns false if the user chose to keep their current board.
 */
export async function openSharedBoard(data: BoardData): Promise<boolean> {
  if (!(await okToReplace('the shared board'))) return false
  showBoard(data)
  useFileStore.getState().clearFile()
  toast('Opened a shared board · it\'s your own copy now (Ctrl+S to save it)')
  return true
}

/** Ctrl+O: choose a .board file to open. */
export async function openBoardPicker() {
  if (pickerWindow.showOpenFilePicker) {
    try {
      const [handle] = await pickerWindow.showOpenFilePicker({ types: BOARD_TYPES })
      if (handle) await openBoardFile(await handle.getFile(), handle)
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

/**
 * When the installed app is started by opening a .board file (double-click on the computer),
 * open that file. Only Chrome and Edge do this; elsewhere nothing happens.
 */
export function openLaunchedFiles() {
  type LaunchParams = { files: FileHandle[] }
  const launchQueue = (window as Window & { launchQueue?: { setConsumer: (fn: (p: LaunchParams) => void) => void } }).launchQueue
  launchQueue?.setConsumer(async ({ files }) => {
    const [handle] = files
    if (handle) await openBoardFile(await handle.getFile(), handle)
  })
}

export function isBoardFile(file: File | null): file is File {
  return !!file && file.name.toLowerCase().endsWith(BOARD_EXTENSION)
}

/**
 * Start over with an empty board. Ctrl+Z brings the drawing back. The board also lets go of its
 * file, so Ctrl+S can't save the empty board over it.
 */
export function clearBoard() {
  if (useElementsStore.getState().elements.length === 0) return
  useElementsStore.setState({ elements: [], selectedIds: [], editingId: null, editingCell: null, editingLabel: null })
  useFileStore.getState().clearFile()
  toast('Board cleared · Ctrl+Z to bring it back')
}
