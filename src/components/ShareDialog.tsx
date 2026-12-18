import { Check, Copy, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createShareLink, LONG_LINK, MAX_LINK, type ShareLink } from '../lib/shareLink'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/** The inside of the dialog; mounted only while open, so the link is made fresh each time. */
function ShareContent() {
  const setOpen = useUiStore((s) => s.setShareOpen)
  const empty = useElementsStore((s) => s.elements.length === 0)
  const [link, setLink] = useState<ShareLink | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    void createShareLink().then((made) => !cancelled && setLink(made))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      cancelled = true
      window.removeEventListener('keydown', onKey)
    }
  }, [setOpen])

  const tooBig = !!link && link.url.length > MAX_LINK
  const long = !!link && link.url.length > LONG_LINK

  const copy = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      useUiStore.getState().showToast("Couldn't copy here. Select the link and press Ctrl+C.")
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Share link"
      className="w-full max-w-lg rounded-xl border border-neutral-200 bg-white p-6 shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-neutral-800">Share a link</h2>
        <button type="button" aria-label="Close" className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100" onClick={() => setOpen(false)}>
          <X size={18} />
        </button>
      </div>
      <p className="text-sm leading-relaxed text-neutral-600">
        Anyone with this link opens <strong>their own copy</strong> of the board as it is now. Changes made after you copy it
        aren&apos;t shared: make a new link for those. The board is inside the link itself, so it isn&apos;t stored on any server.
      </p>

      {empty ? (
        <p className="mt-4 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-500">The board is empty: draw something first.</p>
      ) : !link ? (
        <p className="mt-4 text-sm text-neutral-400">Making the link…</p>
      ) : tooBig ? (
        <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          This board is too big for a link (pictures take the most space). Share it as a file instead: ☰ menu → Save to
          file, then send the .board file.
        </p>
      ) : (
        <>
          <div className="mt-4 flex gap-2">
            <input
              readOnly
              value={link.url}
              aria-label="Share link"
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-2 font-mono text-xs text-neutral-600 outline-none focus:border-indigo-400"
            />
            <button
              type="button"
              onClick={copy}
              className="flex shrink-0 items-center gap-1.5 rounded-md bg-indigo-500 px-3 text-sm font-medium text-[white] hover:bg-indigo-600"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="mt-2 text-xs text-neutral-400">{link.url.length.toLocaleString()} characters</p>
          {long && (
            <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              This link is long{link.hasImages ? ' because of the pictures' : ''}. Some chat apps and email programs cut long
              links off. If it doesn&apos;t open for them, send the .board file instead (☰ menu → Save to file).
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** Share the board as a link (☰ menu → Share link). */
export function ShareDialog() {
  const open = useUiStore((s) => s.shareOpen)
  const setOpen = useUiStore((s) => s.setShareOpen)
  if (!open) return null
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 p-6" onClick={() => setOpen(false)}>
      <ShareContent />
    </div>
  )
}
