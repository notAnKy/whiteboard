import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ARROWHEAD_LABELS, arrowheadShape, retractEnds } from '../lib/arrowheads'
import { ARROWHEADS, type Arrowhead } from '../lib/elements'

/** A short line with the arrowhead at its left (start) or right (end) end, drawn like the real thing. */
export function ArrowheadIcon({ kind, side }: { kind: Arrowhead | null; side: 'start' | 'end' }) {
  const [tipX, tailX] = side === 'end' ? [29, 3] : [3, 29]
  const head = kind ? arrowheadShape(kind, [tipX, 10], [tailX, 10], 1) : null
  const [x1, , x2] = retractEnds([tailX, 10, tipX, 10], 0, head?.retract ?? 0)
  return (
    <svg width="32" height="20" viewBox="0 0 32 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <line x1={x1} y1="10" x2={x2} y2="10" />
      {head && <path d={head.d} fill={head.filled ? 'currentColor' : 'none'} />}
    </svg>
  )
}

/** Pick the style of one end of the selected arrows (none, arrow, triangle, diamond...). */
export function ArrowheadPicker({ side, value, onPick }: {
  side: 'start' | 'end'
  /** undefined when the selected arrows differ. */
  value: Arrowhead | null | undefined
  onPick: (kind: Arrowhead | null) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const name = side === 'start' ? 'Start' : 'End'

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !rootRef.current?.contains(e.target)) setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open])

  const options: (Arrowhead | null)[] = [null, ...ARROWHEADS]
  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        title={`${name}: ${value === undefined ? 'mixed' : value ? ARROWHEAD_LABELS[value] : 'none'}`}
        aria-label={`${name} arrowhead`}
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen(!open)}
        className={`flex h-8 items-center gap-1 rounded-md px-1.5 text-xs text-neutral-600 ${open ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-neutral-100'}`}
      >
        <span className="w-8 text-left">{name}</span>
        {value === undefined ? <span className="w-8 text-center">—</span> : <ArrowheadIcon kind={value} side={side} />}
        <ChevronDown size={12} />
      </button>
      {open && (
        <div role="menu" className="absolute top-9 left-0 z-10 grid w-48 grid-cols-3 gap-1 rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg">
          {options.map((kind) => (
            <button
              key={kind ?? 'none'}
              type="button"
              role="menuitem"
              title={kind ? ARROWHEAD_LABELS[kind] : 'None'}
              aria-label={kind ? ARROWHEAD_LABELS[kind] : 'None'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(kind)
                setOpen(false)
              }}
              className={`flex h-9 items-center justify-center rounded-md ${value === kind ? 'bg-indigo-100 text-indigo-700' : 'text-neutral-700 hover:bg-neutral-100'}`}
            >
              <ArrowheadIcon kind={kind} side={side} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
