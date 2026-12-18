import { Copy, Download, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { canvasToPng, renderToCanvas } from '../lib/exportImage'
import { svgToPdf } from '../lib/exportPdf'
import { framesInOrder } from '../lib/frames'
import { boardToSvg } from '../lib/exportSvg'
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
        primary ? 'bg-indigo-500 text-[white] hover:bg-indigo-600' : 'border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
      }`}
    >
      {children}
    </button>
  )
}

type Format = 'png' | 'svg' | 'pdf'

const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: 'png', label: 'PNG', hint: 'A picture, for chats, documents and slides' },
  { id: 'svg', label: 'SVG', hint: 'Sharp at any size; opens in browsers, Figma, Inkscape and Word' },
  { id: 'pdf', label: 'PDF', hint: 'A one-page document, sharp when zoomed or printed' },
]

/** The inside of the dialog; mounted only while open, so the preview is made fresh each time. */
function ExportContent() {
  const setOpen = useUiStore((s) => s.setExportOpen)
  const showToast = useUiStore((s) => s.showToast)
  // Subscribed so the preview is redrawn when the board changes.
  useElementsStore((s) => s.elements)
  const hasSelection = useElementsStore((s) => s.selectedIds.length > 0)
  const [format, setFormat] = useState<Format>('png')
  const [background, setBackground] = useState(true)
  const [onlySelected, setOnlySelected] = useState(hasSelection)
  // Frames can be exported on their own. Opened from a frame's Export button, it starts on that frame.
  const frames = framesInOrder(useElementsStore.getState().elements)
  const [frameId, setFrameId] = useState<string | null>(() => {
    const preset = useUiStore.getState().exportFrameId
    useUiStore.setState({ exportFrameId: null })
    return preset
  })
  const frame = frames.find((f) => f.id === frameId)
  /** A frame's file is named after it (characters files can't have are left out); otherwise the dated board name. */
  const fileName = (extension: string) => {
    const name = frame?.text.replace(/[\\/:*?"<>|]+/g, '').trim()
    return name ? `${name}${extension}` : datedName(extension)
  }
  const [scale, setScale] = useState(2)
  const [busy, setBusy] = useState(false)

  const options = { background, onlySelected: !frame && onlySelected && hasSelection, scale, frameId: frame?.id ?? null }
  // All three formats are made from this SVG, so the preview shows exactly what you get.
  const vector = boardToSvg(options)
  const preview = vector && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(vector.svg)}`

  const done = (message: string) => {
    setOpen(false)
    showToast(message)
  }

  const download = async () => {
    if (format === 'png') {
      const canvas = await renderToCanvas(options)
      if (!canvas) return
      downloadBlob(await canvasToPng(canvas), fileName('.png'))
      return done('Picture saved to your downloads')
    }
    if (!vector) return
    if (format === 'svg') {
      downloadBlob(new Blob([vector.svg], { type: 'image/svg+xml' }), fileName('.svg'))
      return done('SVG saved to your downloads')
    }
    setBusy(true)
    try {
      downloadBlob(await svgToPdf(vector.svg, vector.width, vector.height), fileName('.pdf'))
      done('PDF saved to your downloads')
    } catch {
      showToast("Couldn't make the PDF. Try SVG or PNG instead.")
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      if (format === 'svg') {
        if (!vector) return
        await navigator.clipboard.writeText(vector.svg)
        return done('SVG code copied: paste it into a design tool or an HTML page')
      }
      // The picture is handed over as a promise, so Safari still counts the copy as part of the click.
      const png = renderToCanvas(options).then((canvas) => {
        if (!canvas) throw new Error('Nothing to copy')
        return canvasToPng(canvas)
      })
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      done('Picture copied: paste it anywhere with Ctrl+V')
    } catch {
      showToast("Couldn't copy here. Use Download instead.")
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Export"
      className="flex w-full max-w-2xl flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 shadow-xl sm:flex-row"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Checkerboard behind the preview, so a see-through background shows as such. */}
      <div className="flex min-h-48 flex-1 items-center justify-center rounded-lg border border-neutral-200 bg-[repeating-conic-gradient(#f4f4f5_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-3">
        {preview ? (
          <img src={preview} alt="Preview of the export" className="max-h-72 max-w-full object-contain" />
        ) : (
          <p className="text-sm text-neutral-400">Nothing to export yet</p>
        )}
      </div>

      <div className="flex w-full flex-col gap-4 sm:w-60">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-800">Export</h2>
          <button type="button" aria-label="Close" className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <div>
          <div className="flex rounded-md bg-neutral-100 p-0.5" role="radiogroup" aria-label="Format">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={format === f.id}
                onClick={() => setFormat(f.id)}
                className={`h-7 flex-1 rounded text-xs font-semibold ${format === f.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-neutral-600 hover:text-neutral-800'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs leading-snug text-neutral-500">{FORMATS.find((f) => f.id === format)?.hint}</p>
        </div>
        <Toggle label="Background" checked={background} onChange={setBackground} />
        {frames.length > 0 && (
          <label className="flex items-center justify-between gap-3 text-sm text-neutral-700">
            Area
            <select
              aria-label="Area to export"
              value={frame?.id ?? ''}
              onChange={(e) => setFrameId(e.target.value || null)}
              className="h-8 max-w-36 min-w-0 flex-1 rounded-md border border-neutral-200 bg-white px-2 text-sm text-neutral-800"
            >
              <option value="">Whole board</option>
              {frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.text || 'Frame'}
                </option>
              ))}
            </select>
          </label>
        )}
        {hasSelection && !frame && <Toggle label="Only selected" checked={onlySelected} onChange={setOnlySelected} />}
        {format === 'png' && (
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
        )}
        <div className="mt-auto flex flex-col gap-2">
          <ActionButton primary onClick={download}>
            <Download size={16} /> {busy ? 'Making the PDF…' : `Download ${format.toUpperCase()}`}
          </ActionButton>
          {format !== 'pdf' && (
            <ActionButton onClick={copy}>
              <Copy size={16} /> {format === 'svg' ? 'Copy SVG code' : 'Copy to clipboard'}
            </ActionButton>
          )}
        </div>
      </div>
    </div>
  )
}

/** Save the board (or the selection) as PNG, SVG or PDF, or copy it. Opened from the menu or Ctrl+Shift+E. */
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
