import { Copy, Download, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { canvasToPng, renderToCanvas } from '../lib/exportImage'
import { datedName, downloadBlob } from '../lib/fileActions'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

const SCALES = [1, 2, 3]

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-neutral-700">
      {label}
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-indigo-500" />
    </label>
  )
}

function ActionButton({ primary, onClick, children }: { primary?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors ${
        primary ? 'bg-indigo-500 text-white hover:bg-indigo-600' : 'border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
      }`}
    >
      {children}
    </button>
  )
}

/** The inside of the dialog; mounted only while open, so the preview is made fresh each time. */
function ExportContent() {
  const setOpen = useUiStore((s) => s.setExportOpen)
  const showToast = useUiStore((s) => s.showToast)
  // Subscribed so the preview is redrawn when the board changes.
  useElementsStore((s) => s.elements)
  const hasSelection = useElementsStore((s) => s.selectedIds.length > 0)
  const [background, setBackground] = useState(true)
  const [onlySelected, setOnlySelected] = useState(hasSelection)
  const [scale, setScale] = useState(2)

  const options = { background, onlySelected: onlySelected && hasSelection, scale }
  // A small picture for the preview (this only re-renders when an option or the board changes).
  const preview = renderToCanvas({ ...options, scale: 1 })?.toDataURL() ?? null

  const download = async () => {
    const canvas = renderToCanvas(options)
    if (!canvas) return
    downloadBlob(await canvasToPng(canvas), datedName('.png'))
    setOpen(false)
    showToast('Picture saved to your downloads')
  }

  const copy = async () => {
    const canvas = renderToCanvas(options)
    if (!canvas) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': canvasToPng(canvas) })])
      setOpen(false)
      showToast('Picture copied: paste it anywhere with Ctrl+V')
    } catch {
      showToast("Couldn't copy the picture here. Use Download instead.")
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Export image"
      className="flex w-full max-w-2xl flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 shadow-xl sm:flex-row"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Checkerboard behind the preview, so a see-through background shows as such. */}
      <div className="flex min-h-48 flex-1 items-center justify-center rounded-lg border border-neutral-200 bg-[repeating-conic-gradient(#f4f4f5_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-3">
        {preview ? (
          <img src={preview} alt="Preview of the exported picture" className="max-h-72 max-w-full object-contain" />
        ) : (
          <p className="text-sm text-neutral-400">Nothing to export yet</p>
        )}
      </div>

      <div className="flex w-full flex-col gap-4 sm:w-56">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-800">Export image</h2>
          <button type="button" aria-label="Close" className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <Toggle label="Background" checked={background} onChange={setBackground} />
        {hasSelection && <Toggle label="Only selected" checked={onlySelected} onChange={setOnlySelected} />}
        <div className="flex items-center justify-between text-sm text-neutral-700">
          Size
          <div className="flex gap-1">
            {SCALES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scale === s}
                onClick={() => setScale(s)}
                className={`h-7 w-9 rounded-md text-xs font-medium ${scale === s ? 'bg-indigo-100 text-indigo-700' : 'text-neutral-600 hover:bg-neutral-100'}`}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-2">
          <ActionButton primary onClick={download}>
            <Download size={16} /> Download PNG
          </ActionButton>
          <ActionButton onClick={copy}>
            <Copy size={16} /> Copy to clipboard
          </ActionButton>
        </div>
      </div>
    </div>
  )
}

/** Save the board (or the selection) as a PNG picture, or copy it. Opened from the menu or Ctrl+Shift+E. */
export function ExportDialog() {
  const open = useUiStore((s) => s.exportOpen)
  const setOpen = useUiStore((s) => s.setExportOpen)
  if (!open) return null
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 p-6" onClick={() => setOpen(false)}>
      <ExportContent />
    </div>
  )
}
