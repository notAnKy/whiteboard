import type { ReactNode } from 'react'
import { worldToScreen } from '../lib/camera'
import { getElementBounds, type TableElement } from '../lib/elements'
import { type Cell, deleteColumn, deleteRow, insertColumn, insertRow, tableLayout } from '../lib/tables'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/** Height of the bar plus the gap above the table, in screen pixels. */
const BAR_OFFSET = 48
/** Keep the bar below the toolbar. */
const TOP_LIMIT = 64

/** The cell the buttons act on: the one last clicked or typed in, or the bottom-right one. */
function activeCell(table: TableElement): Cell {
  const cell = useUiStore.getState().tableCell
  if (cell?.tableId === table.id && cell.row < table.rows.length && cell.col < table.columns.length) {
    return { row: cell.row, col: cell.col }
  }
  return { row: table.rows.length - 1, col: table.columns.length - 1 }
}

type Action = 'addRow' | 'addColumn' | 'deleteRow' | 'deleteColumn' | 'toggleHeader'

function runAction(tableId: string, action: Action) {
  const store = useElementsStore.getState()
  const table = store.elements.find((el) => el.id === tableId)
  if (table?.type !== 'table') return
  const cell = activeCell(table)
  let next = cell
  let patch = null

  if (action === 'addRow') {
    patch = insertRow(table, cell.row + 1)
    next = { row: cell.row + 1, col: cell.col }
  } else if (action === 'addColumn') {
    patch = insertColumn(table, cell.col + 1, table.columns[cell.col])
    next = { row: cell.row, col: cell.col + 1 }
  } else if (action === 'deleteRow') {
    patch = deleteRow(table, cell.row)
    next = { row: Math.min(cell.row, table.rows.length - 2), col: cell.col }
  } else if (action === 'deleteColumn') {
    patch = deleteColumn(table, cell.col)
    next = { row: cell.row, col: Math.min(cell.col, table.columns.length - 2) }
  } else {
    patch = { headerRow: !table.headerRow, ...tableLayout(table, { headerRow: !table.headerRow }) }
  }
  if (!patch) return

  store.updateElement(table.id, patch)
  useUiStore.getState().setTableCell({ tableId: table.id, ...next })
  // While typing, the cell being typed in is the active cell. If its row or column was deleted, the
  // editor moves to the nearest cell left; added rows and columns go below/right of it, so it stays put.
  if (store.editingId === table.id && action.startsWith('delete')) store.setEditingCell(next)
}

function BarButton({ label, title, disabled, pressed, onClick }: {
  label: ReactNode
  title: string
  disabled?: boolean
  pressed?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      aria-pressed={pressed}
      // Keep the focus in the cell being typed in, so editing carries on.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`h-7 rounded px-2 text-xs font-medium transition-colors disabled:cursor-default disabled:text-neutral-300 disabled:hover:bg-transparent ${
        pressed ? 'bg-indigo-100 text-indigo-700' : 'text-neutral-700 hover:bg-neutral-100'
      }`}
    >
      {label}
    </button>
  )
}

/**
 * A small bar above a selected table (or one being typed in), to add and remove rows and columns
 * at the active cell and to switch the header row on or off.
 */
export function TableBar() {
  const table = useElementsStore((s) => {
    const id = s.editingId ?? (s.selectedIds.length === 1 ? s.selectedIds[0] : null)
    const el = id ? s.elements.find((e) => e.id === id) : undefined
    return el?.type === 'table' ? el : null
  })
  const camera = useCameraStore((s) => s.camera)
  if (!table) return null

  const bounds = getElementBounds(table)
  const topLeft = worldToScreen(camera, bounds)
  const centerX = topLeft.x + (bounds.width * camera.zoom) / 2
  // Above the table, or below it if there's no room above.
  const above = topLeft.y - BAR_OFFSET
  const top = above >= TOP_LIMIT ? above : topLeft.y + bounds.height * camera.zoom + 12

  const act = (action: Action) => runAction(table.id, action)
  const divider = <div className="mx-0.5 h-5 w-px bg-neutral-200" />

  return (
    <div
      className="absolute flex -translate-x-1/2 items-center gap-0.5 rounded-lg border border-neutral-200 bg-white p-1 shadow-sm"
      style={{ left: centerX, top }}
    >
      <BarButton label="+ Row" title="Add a row below the selected cell" onClick={() => act('addRow')} />
      <BarButton
        label="− Row"
        title="Delete the selected cell's row"
        disabled={table.rows.length <= 1}
        onClick={() => act('deleteRow')}
      />
      {divider}
      <BarButton label="+ Column" title="Add a column right of the selected cell" onClick={() => act('addColumn')} />
      <BarButton
        label="− Column"
        title="Delete the selected cell's column"
        disabled={table.columns.length <= 1}
        onClick={() => act('deleteColumn')}
      />
      {divider}
      <BarButton
        label="Header"
        title="Show the first row as a header"
        pressed={table.headerRow}
        onClick={() => act('toggleHeader')}
      />
    </div>
  )
}
