import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Layer, Stage } from 'react-konva'
import { getElementBounds, unionBoxes } from '../lib/elements'
import { insertTemplate, type Template, TEMPLATE_CATEGORIES, type TemplateCategory, TEMPLATES, templateElements } from '../lib/templates'
import { useDarkMode } from '../lib/theme'
import { useUiStore } from '../store/uiStore'
import { ElementShape } from './ElementShape'

const PREVIEW_W = 232
const PREVIEW_H = 132
const PREVIEW_PAD = 12

/** The template drawn small, with the same drawing code as the board, so it looks exactly like what you get. */
function TemplatePreview({ template }: { template: Template }) {
  const dark = useDarkMode()
  const elements = templateElements(template)
  const box = unionBoxes(elements.map(getElementBounds))
  if (!box) return null
  const scale = Math.min((PREVIEW_W - PREVIEW_PAD * 2) / box.width, (PREVIEW_H - PREVIEW_PAD * 2) / box.height, 1)
  return (
    <Stage
      width={PREVIEW_W}
      height={PREVIEW_H}
      scaleX={scale}
      scaleY={scale}
      x={(PREVIEW_W - box.width * scale) / 2 - box.x * scale}
      y={(PREVIEW_H - box.height * scale) / 2 - box.y * scale}
      listening={false}
    >
      <Layer listening={false}>
        {elements.map((el) => (
          <ElementShape key={el.id} element={el} hitStrokeWidth={0} editing={false} faded={false} dark={dark} />
        ))}
      </Layer>
    </Stage>
  )
}

function TemplateCard({ template, onPick }: { template: Template; onPick: (t: Template) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(template)}
      className="group flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white text-left transition hover:border-indigo-300 hover:shadow-md focus-visible:border-indigo-400 focus-visible:outline-none"
    >
      <div className="pointer-events-none flex items-center justify-center border-b border-neutral-100 bg-neutral-50">
        <TemplatePreview template={template} />
      </div>
      <div className="px-3 py-2">
        <p className="text-sm font-medium text-neutral-800 group-hover:text-indigo-700">{template.name}</p>
        <p className="text-xs leading-snug text-neutral-500">{template.description}</p>
      </div>
    </button>
  )
}

/** The inside of the gallery; mounted only while open. */
function TemplatesContent() {
  const setOpen = useUiStore((s) => s.setTemplatesOpen)
  const [category, setCategory] = useState<TemplateCategory>('UML')
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()

  // Esc closes, even from the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])
  const shown = search
    ? TEMPLATES.filter((t) => `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(search))
    : TEMPLATES.filter((t) => t.category === category)

  const pick = (template: Template) => {
    setOpen(false)
    insertTemplate(template)
  }

  return (
    <div
      role="dialog"
      aria-label="Templates"
      className="flex h-full max-h-[640px] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-4 border-b border-neutral-200 px-5 py-3">
        <h2 className="text-lg font-semibold text-neutral-800">Templates</h2>
        <label className="flex flex-1 items-center gap-2 rounded-md border border-neutral-200 px-2.5 py-1.5 text-sm focus-within:border-indigo-400">
          <Search size={15} className="text-neutral-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates and pieces"
            aria-label="Search templates"
            className="flex-1 bg-transparent outline-none"
          />
        </label>
        <button type="button" aria-label="Close" className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100" onClick={() => setOpen(false)}>
          <X size={18} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-40 shrink-0 flex-col gap-0.5 border-r border-neutral-200 p-2">
          {TEMPLATE_CATEGORIES.map(({ id, label }) => {
            const count = TEMPLATES.filter((t) => t.category === id).length
            const active = !search && category === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCategory(id)
                  setQuery('')
                }}
                className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm ${
                  active ? 'bg-indigo-100 font-medium text-indigo-700' : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {label}
                <span className="text-xs text-neutral-400">{count}</span>
              </button>
            )
          })}
          <p className="mt-auto px-2.5 text-xs leading-snug text-neutral-400">
            Everything you add is normal shapes and text: change anything you like.
          </p>
        </nav>
        <div className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(232px,1fr))] gap-3 overflow-y-auto p-4">
          {shown.map((t) => (
            <TemplateCard key={t.id} template={t} onPick={pick} />
          ))}
          {shown.length === 0 && <p className="text-sm text-neutral-400">No templates match “{query}”.</p>}
        </div>
      </div>
    </div>
  )
}

/** The templates gallery: ready-made diagrams and single pieces to add to the board. */
export function TemplatesDialog() {
  const open = useUiStore((s) => s.templatesOpen)
  const setOpen = useUiStore((s) => s.setTemplatesOpen)
  if (!open) return null
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 p-6" onClick={() => setOpen(false)}>
      <TemplatesContent />
    </div>
  )
}
