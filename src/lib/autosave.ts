import { createStore, del, delMany, get, getMany, keys, set } from 'idb-keyval'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { type FileHandle, hasUnsavedChanges, useFileStore } from '../store/fileStore'
import { type BoardFile, useFilesStore } from '../store/filesStore'
import { type CurrentStyle, DEFAULT_ARROW_STYLE, useStyleStore } from '../store/styleStore'
import { useUiStore } from '../store/uiStore'
import { BOARD_TYPE, BOARD_VERSION, restoreElements, restoreFiles } from './boardFile'
import { type Camera, clampZoom } from './camera'
import { type BoardElement, DEFAULT_STYLE } from './elements'
import { DEFAULT_FONT_SIZE } from './text'

/**
 * The board is saved in this browser's IndexedDB (a database every site gets), so it's still
 * there after a reload. The board itself is one record; each picture is its own record, written
 * once, so big images aren't written again every time something moves.
 */
const db = createStore('whiteboard', 'board')
const BOARD_KEY = 'board'
const FILE_PREFIX = 'file:'
/** The .board file on the computer that Ctrl+S saves into (Chrome and Edge can keep this across visits). */
const FILE_HANDLE_KEY = 'fileHandle'
/** Wait this long after the last change before saving, so a drag isn't saved 60 times a second. */
const SAVE_DELAY = 400

type SavedBoard = {
  type: typeof BOARD_TYPE
  version: number
  elements: BoardElement[]
  camera: Camera
  style: CurrentStyle
  /** The .board file the board belongs to, and whether everything was saved to it. */
  file?: { name: string; saved: boolean } | null
}

/** Pictures already in the database. */
const savedFiles = new Set<string>()

function usedFileIds(elements: BoardElement[]): string[] {
  return [...new Set(elements.flatMap((el) => (el.type === 'image' ? [el.fileId] : [])))]
}

function restoreCamera(raw: unknown): Camera | null {
  const c = raw as Partial<Camera> | null
  if (!c || typeof c.x !== 'number' || typeof c.y !== 'number' || typeof c.zoom !== 'number') return null
  if (![c.x, c.y, c.zoom].every(Number.isFinite)) return null
  return { x: c.x, y: c.y, zoom: clampZoom(c.zoom) }
}

function restoreStyle(raw: unknown): CurrentStyle {
  const s = (raw ?? {}) as Partial<CurrentStyle>
  // Run the style through the element checks by restoring a stand-in element with it.
  const [probe] = restoreElements([{ id: 'style', type: 'rectangle', x: 0, y: 0, width: 1, height: 1, ...s }])
  const { strokeColor, fillColor, strokeWidth, strokeStyle, fillStyle, roughness, opacity } = probe ?? DEFAULT_STYLE
  const fontSize = typeof s.fontSize === 'number' && s.fontSize > 0 ? s.fontSize : DEFAULT_FONT_SIZE
  // The same goes for the arrow settings, through a stand-in arrow.
  const [arrow] = restoreElements([{ id: 'arrow', type: 'arrow', x: 0, y: 0, points: [0, 0, 1, 1], ...s }])
  const { startArrowhead, endArrowhead, elbow } = arrow?.type === 'arrow' ? arrow : DEFAULT_ARROW_STYLE
  return { strokeColor, fillColor, strokeWidth, strokeStyle, fillStyle, roughness, opacity, fontSize, startArrowhead, endArrowhead, elbow }
}

/** Put back the board saved in this browser, if there is one. Pictures no longer used are cleared out. */
export async function loadSavedBoard(): Promise<void> {
  const saved = (await get(BOARD_KEY, db)) as Partial<SavedBoard> | undefined
  if (!saved || saved.type !== BOARD_TYPE || !Array.isArray(saved.elements)) return

  const elements = restoreElements(saved.elements)
  const ids = usedFileIds(elements)
  const files = restoreFiles(await getMany(ids.map((id) => FILE_PREFIX + id), db))
  useFilesStore.getState().addFiles(Object.values(files))
  for (const id of Object.keys(files)) savedFiles.add(id)

  useElementsStore.setState({ elements, selectedIds: [], editingId: null, editingCell: null, editingLabel: null })
  const camera = restoreCamera(saved.camera)
  if (camera) useCameraStore.getState().setCamera(camera)
  useStyleStore.setState({ style: restoreStyle(saved.style) })

  // Which file the board belongs to. With the browser's link to the file, Ctrl+S still saves into it.
  if (saved.file && typeof saved.file.name === 'string') {
    const handle = ((await get(FILE_HANDLE_KEY, db).catch(() => undefined)) as FileHandle | undefined) ?? null
    useFileStore.getState().setFile({
      name: saved.file.name,
      handle: handle && handle.name === saved.file.name ? handle : null,
      // Unsaved changes stay unsaved after a reload.
      savedElements: saved.file.saved ? elements : null,
    })
  }

  // Pictures whose images were deleted aren't needed any more (undo history starts fresh on load).
  const unused = (await keys(db)).filter((key) => String(key).startsWith(FILE_PREFIX) && !files[String(key).slice(FILE_PREFIX.length)])
  if (unused.length > 0) await delMany(unused, db)
}

async function save() {
  const { elements } = useElementsStore.getState()
  const allFiles = useFilesStore.getState().files
  // New pictures first, so the board never points at a picture that isn't saved.
  for (const id of usedFileIds(elements)) {
    const file: BoardFile | undefined = allFiles[id]
    if (file && !savedFiles.has(id)) {
      await set(FILE_PREFIX + id, file, db)
      savedFiles.add(id)
    }
  }
  const file = useFileStore.getState()
  const board: SavedBoard = {
    type: BOARD_TYPE,
    version: BOARD_VERSION,
    elements,
    camera: useCameraStore.getState().camera,
    style: useStyleStore.getState().style,
    file: file.name ? { name: file.name, saved: !hasUnsavedChanges(elements, file.savedElements) } : null,
  }
  await set(BOARD_KEY, board, db)
}

/** Keep the link to the board's file (or forget it). Browsers that can't store it just skip this. */
async function saveFileHandle(handle: FileHandle | null) {
  try {
    if (handle) await set(FILE_HANDLE_KEY, handle, db)
    else await del(FILE_HANDLE_KEY, db)
  } catch {
    // Not storable here: Ctrl+S will ask where to save after a reload.
  }
}

/**
 * Save the board whenever it, the view or the current style changes (shortly after changes stop),
 * and right away when the tab is hidden or closed. Returns a function that stops saving.
 */
export function startAutosave(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let warned = false
  const saveNow = () => {
    clearTimeout(timer)
    save().catch(() => {
      // Say it once: e.g. the browser's storage is full or turned off (some private windows).
      if (!warned) useUiStore.getState().showToast("Couldn't save in this browser. Use Save to file to keep your work.")
      warned = true
    })
  }
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(saveNow, SAVE_DELAY)
  }
  const unsubscribers = [
    useElementsStore.subscribe((s, prev) => s.elements !== prev.elements && schedule()),
    useCameraStore.subscribe((s, prev) => s.camera !== prev.camera && schedule()),
    useStyleStore.subscribe((s, prev) => s.style !== prev.style && schedule()),
    useFileStore.subscribe((s, prev) => {
      if (s.handle !== prev.handle) void saveFileHandle(s.handle)
      if (s !== prev) schedule()
    }),
  ]
  const onHide = () => {
    if (document.visibilityState === 'hidden') saveNow()
  }
  document.addEventListener('visibilitychange', onHide)
  window.addEventListener('pagehide', saveNow)
  return () => {
    clearTimeout(timer)
    for (const unsubscribe of unsubscribers) unsubscribe()
    document.removeEventListener('visibilitychange', onHide)
    window.removeEventListener('pagehide', saveNow)
  }
}
