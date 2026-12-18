import { useElementsStore } from '../store/elementsStore'
import { useFilesStore } from '../store/filesStore'
import { useUiStore } from '../store/uiStore'
import { parseBoard, serializeBoard } from './boardFile'
import { openSharedBoard } from './fileActions'

/**
 * Share by link, without accounts or a server: the whole board (pictures included) is compressed
 * and put in the link after "#board=". The part after # never leaves the browser (it isn't sent
 * to the server), so the board stays between the people who have the link.
 */
const MARK = '#board='

/** Links longer than this may be cut off by some chat apps and email programs. */
export const LONG_LINK = 8000
/** Links longer than this don't work in browsers at all (Chrome's limit is about 2 MB). */
export const MAX_LINK = 2_000_000

async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function inflate(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(stream).text()
}

/** Bytes as link-safe text (base64 with - and _ instead of + and /, and no padding). */
function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

export type ShareLink = {
  url: string
  /** Whether the board has pictures (they make links much longer). */
  hasImages: boolean
}

/** A link that opens a copy of the board as it is now. */
export async function createShareLink(): Promise<ShareLink> {
  const { elements } = useElementsStore.getState()
  const text = serializeBoard(elements, useFilesStore.getState().files)
  const data = toBase64Url(await deflate(text))
  const base = `${window.location.origin}${window.location.pathname}`
  return { url: `${base}${MARK}${data}`, hasImages: elements.some((el) => el.type === 'image') }
}

/**
 * If the page was opened with a board in its link, offer to open it (asking first if there's
 * unsaved work), then take it out of the address bar so a reload doesn't open it again.
 */
export async function openSharedLink() {
  const { hash } = window.location
  if (!hash.startsWith(MARK)) return
  // Out of the address bar first: whatever happens, reloading shouldn't ask again.
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  try {
    const data = parseBoard(await inflate(fromBase64Url(hash.slice(MARK.length))))
    await openSharedBoard(data)
  } catch {
    useUiStore.getState().showToast("This share link is broken or incomplete, so the board couldn't be opened.")
  }
}

/** Open shared links now and whenever a new one is pasted into this tab's address bar. Returns a function that stops listening. */
export function listenForSharedLinks(): () => void {
  void openSharedLink()
  const onHashChange = () => void openSharedLink()
  window.addEventListener('hashchange', onHashChange)
  return () => window.removeEventListener('hashchange', onHashChange)
}
