import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { pickTool } from '../lib/actions'
import type { PathShapeType } from '../lib/elements'
import { isPathShape, PATH_SHAPES, shapePath } from '../lib/shapes'
import { useToolStore } from '../store/toolStore'

/** A small picture of a shape, drawn from the same outline as the shape itself. */
export function ShapeIcon({ type, size = 18 }: { type: PathShapeType; size?: number }) {
  // Actors are tall; the others are wide.
  const [w, h] = type === 'actor' ? [11, 17] : [17, 12]
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
      <path d={shapePath(type, w, h)} transform={`translate(${(20 - w) / 2} ${(20 - h) / 2})`} />
    </svg>
  )
}

const buttonBase = 'relative flex h-9 items-center justify-center rounded-md transition-colors'
const idle = 'text-neutral-700 hover:bg-neutral-100'
const active = 'bg-indigo-100 text-indigo-700'

/**
 * Toolbar button for the extra diagram shapes (pill, parallelogram, document, cylinder, hexagon,
 * actor). It shows the last one picked; the arrow next to it opens the list.
 */
export function MoreShapesMenu() {
  const tool = useToolStore((s) => s.tool)
  const [open, setOpen] = useState(false)
  const [last, setLast] = useState<PathShapeType>('pill')
  const rootRef = useRef<HTMLDivElement>(null)
  const current = isPathShape(tool) ? tool : last
  const currentLabel = PATH_SHAPES.find((s) => s.type === current)?.label ?? ''

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !rootRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const choose = (type: PathShapeType) => {
    setLast(type)
    setOpen(false)
    pickTool(type)
  }

  return (
    <div ref={rootRef} className="relative flex">
      <button
        type="button"
        className={`${buttonBase} w-9 ${isPathShape(tool) ? active : idle}`}
        title={currentLabel}
        aria-label={currentLabel}
        aria-pressed={isPathShape(tool)}
        onClick={() => choose(current)}
      >
        <ShapeIcon type={current} />
      </button>
      <button
        type="button"
        className={`${buttonBase} w-4 ${open ? active : idle}`}
        title="More shapes"
        aria-label="More shapes"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ChevronDown size={12} />
      </button>
      {open && (
        <div role="menu" className="absolute top-11 left-0 z-10 w-64 rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg">
          {PATH_SHAPES.map(({ type, label }) => (
            <button
              key={type}
              type="button"
              role="menuitem"
              onClick={() => choose(type)}
              className={`flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm ${
                tool === type ? 'bg-indigo-50 text-indigo-700' : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <ShapeIcon type={type} size={20} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
