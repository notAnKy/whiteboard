import { X } from 'lucide-react'
import { useUiStore } from '../store/uiStore'

type Shortcut = [keys: string, what: string]

const SECTIONS: { title: string; items: Shortcut[] }[] = [
  {
    title: 'Tools',
    items: [
      ['V or 1', 'Select'],
      ['H', 'Hand (move the board)'],
      ['R or 2', 'Rectangle'],
      ['D or 3', 'Diamond'],
      ['O or 4', 'Ellipse'],
      ['A or 5', 'Arrow'],
      ['L or 6', 'Line'],
      ['T or 7', 'Text'],
      ['S or 8', 'Sticky note'],
      ['B', 'Table'],
      ['P or 9', 'Pen'],
      ['E or 0', 'Eraser'],
      ['K', 'Laser pointer: a fading red trail, for presenting'],
      ['I', 'Add an image'],
      ['Q', 'Keep the tool after drawing'],
      ['Esc', 'Back to Select'],
    ],
  },
  {
    title: 'Editing',
    items: [
      ['Ctrl + Z', 'Undo'],
      ['Ctrl + Shift + Z, Ctrl + Y', 'Redo'],
      ['Ctrl + C / X / V', 'Copy / cut / paste'],
      ['Ctrl + D', 'Duplicate'],
      ['Ctrl + G', 'Group'],
      ['Ctrl + Shift + G', 'Ungroup'],
      ['Ctrl + click', 'Pick one element in a group'],
      ['Ctrl + Shift + arrows', 'Align left / right / top / bottom'],
      ['Ctrl + arrows', 'Add a connected shape on that side'],
      ['Alt + drag', 'Drag a copy'],
      ['Delete', 'Delete'],
      ['Ctrl + A', 'Select everything'],
      ['Arrow keys', 'Nudge (Shift: 10px)'],
      ['Ctrl + ] / [', 'Bring forward / send backward'],
      ['Ctrl + Shift + ] / [', 'Bring to front / send to back'],
    ],
  },
  {
    title: 'Drawing',
    items: [
      ['Shift', 'Square, circle or straight angle'],
      ['Ctrl', "Arrow end that doesn't attach"],
      ['Shift + resize', 'Keep the shape (images: stretch)'],
      ["Ctrl + '", 'Snap to grid on/off'],
      ['Ctrl while dragging', 'Move freely, without lining up with other shapes'],
    ],
  },
  {
    title: 'Text and tables',
    items: [
      ['Double-click', 'Edit text, or add text'],
      ['Double-click a line', 'Label its start, middle or end'],
      ['Enter', 'Edit the selected shape or cell'],
      ['Esc or Ctrl + Enter', 'Finish typing'],
      ['Tab / Shift + Tab', 'Next / previous table cell or line label'],
    ],
  },
  {
    title: 'Files',
    items: [
      ['Ctrl + S', 'Save (into the same file)'],
      ['Ctrl + Shift + S', 'Save as a new file'],
      ['Ctrl + O', 'Open a .board file'],
      ['F', 'Frame tool: a named area, like a slide (click for slide size, or drag)'],
      ['Page Down / Page Up', 'Go to the next / previous frame'],
      ['Ctrl + Shift + L', 'Lock the selection (click a locked thing to unlock it)'],
      ['Ctrl + F', 'Find text on the board (Enter: next, Shift + Enter: previous)'],
      ['Ctrl + Shift + E', 'Export as PNG, SVG or PDF'],
    ],
  },
  {
    title: 'View',
    items: [
      ['Scroll, Space + drag', 'Move around'],
      ['Ctrl + scroll', 'Zoom'],
      ['Ctrl + = / - / 0', 'Zoom in / out / 100%'],
      ['Shift + 1', 'Zoom to fit everything'],
      ['Shift + 2', 'Zoom to the selection'],
      ['Alt + Shift + D', 'Dark mode on / off'],
      ['?', 'Show this list'],
    ],
  },
]

/** The keyboard shortcuts sheet, opened with ? or the help button. */
export function ShortcutsDialog() {
  const open = useUiStore((s) => s.helpOpen)
  const setOpen = useUiStore((s) => s.setHelpOpen)
  if (!open) return null

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 p-6" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-label="Keyboard shortcuts"
        className="max-h-full w-full max-w-3xl overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-800">Keyboard shortcuts</h2>
          <button
            type="button"
            aria-label="Close"
            className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100"
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="columns-1 gap-8 sm:columns-2">
          {SECTIONS.map(({ title, items }) => (
            <section key={title} className="mb-5 break-inside-avoid">
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">{title}</h3>
              <dl className="flex flex-col gap-1.5 text-sm">
                {items.map(([keys, what]) => (
                  <div key={keys} className="flex items-baseline justify-between gap-4">
                    <dt className="text-neutral-700">{what}</dt>
                    <dd className="shrink-0 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-mono text-xs text-neutral-600">
                      {keys}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
