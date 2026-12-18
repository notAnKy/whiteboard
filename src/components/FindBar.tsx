import { ChevronDown, ChevronUp, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cameraToFit } from '../lib/camera'
import { findOnBoard } from '../lib/find'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/** The inside of the find bar; mounted only while open, so it starts empty each time. */
function FindContent() {
  const setOpen = useUiStore((s) => s.setFindOpen)
  const setFindResults = useUiStore((s) => s.setFindResults)
  const elements = useElementsStore((s) => s.elements)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  /** Whether the current match has been shown yet (the first Enter shows it, the next ones move on). */
  const [shown, setShown] = useState(false)

  // Found again whenever the board changes, so the count stays right while you edit.
  const matches = useMemo(() => findOnBoard(elements, query), [elements, query])
  const current = matches.length ? Math.min(index, matches.length - 1) : -1

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Highlight them all on the board, the current one strongest.
  useEffect(() => {
    setFindResults(matches, Math.max(current, 0))
  }, [matches, current, setFindResults])

  /** Select the match and bring it into view, zooming out if it doesn't fit and in if the text would be too small to read. */
  const goTo = (i: number) => {
    const match = matches[i]
    if (!match) return
    setIndex(i)
    setShown(true)
    useElementsStore.getState().setSelection([match.id])
    const { camera, setCamera } = useCameraStore.getState()
    setCamera(cameraToFit(match.box, Math.max(camera.zoom, 1), 120))
  }

  const step = (by: number) => {
    if (!matches.length) return
    goTo(shown ? (current + by + matches.length) % matches.length : by < 0 ? matches.length - 1 : 0)
  }

  return (
    <div
      role="search"
      className="absolute top-[4.5rem] right-4 flex items-center gap-1 rounded-lg border border-neutral-200 bg-white p-1 pl-2.5 shadow-md max-sm:left-4"
    >
      <Search size={15} className="shrink-0 text-neutral-400" />
      <input
        ref={inputRef}
        value={query}
        placeholder="Find on board"
        aria-label="Find on board"
        className="h-7 w-44 min-w-0 flex-1 bg-transparent text-sm text-neutral-800 outline-none placeholder:text-neutral-400"
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
          setShown(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            // The first Enter goes to the first match; after that, Enter goes on (Shift + Enter goes back).
            step(e.shiftKey ? -1 : 1)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            setOpen(false)
          }
        }}
      />
      <span className="min-w-14 text-center text-xs text-neutral-500 tabular-nums" aria-live="polite">
        {query.trim() ? (matches.length ? `${current + 1} of ${matches.length}` : 'No results') : ''}
      </span>
      <button type="button" title="Previous (Shift + Enter)" aria-label="Previous match" disabled={!matches.length} className="rounded-md p-1 text-neutral-600 hover:bg-neutral-100 disabled:opacity-40" onClick={() => step(-1)}>
        <ChevronUp size={16} />
      </button>
      <button type="button" title="Next (Enter)" aria-label="Next match" disabled={!matches.length} className="rounded-md p-1 text-neutral-600 hover:bg-neutral-100 disabled:opacity-40" onClick={() => step(1)}>
        <ChevronDown size={16} />
      </button>
      <button type="button" title="Close (Esc)" aria-label="Close find" className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100" onClick={() => setOpen(false)}>
        <X size={16} />
      </button>
    </div>
  )
}

/** Find text anywhere on the board (Ctrl + F): highlights every match and walks through them. */
export function FindBar() {
  const open = useUiStore((s) => s.findOpen)
  return open ? <FindContent /> : null
}
