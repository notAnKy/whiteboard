import type { Point } from './camera'
import type { Box, ElementStyle, TableElement } from './elements'
import { measureText } from './text'

/** Space between a cell's lines and its text, in board pixels. */
export const CELL_PADDING = 8
export const TABLE_FONT_SIZE = 16
/** Width of each column of a table placed with a click, and of new columns. */
export const DEFAULT_COLUMN_WIDTH = 140
export const MIN_COLUMN_WIDTH = 24
/** Rows and columns in a new table. */
export const NEW_TABLE_ROWS = 3
export const NEW_TABLE_COLUMNS = 3
/** Shading over the header row: a light tint that works on any background color. */
export const HEADER_FILL = 'rgba(0, 0, 0, 0.06)'

/** A cell's position: row and column, counted from 0. */
export type Cell = { row: number; col: number }

type TableLayout = Pick<TableElement, 'columns' | 'rows' | 'cells' | 'width' | 'height'>

function sum(values: number[]): number {
  return values.reduce((total, v) => total + v, 0)
}

export function cellFontStyle(table: Pick<TableElement, 'headerRow'>, row: number): 'normal' | 'bold' {
  return table.headerRow && row === 0 ? 'bold' : 'normal'
}

/** How tall a cell's text is when wrapped to its column. */
export function cellTextHeight(table: TableElement, cell: Cell): number {
  const width = Math.max(1, table.columns[cell.col] - CELL_PADDING * 2)
  const text = table.cells[cell.row]?.[cell.col] ?? ''
  return measureText(text, table.fontSize, width, cellFontStyle(table, cell.row)).height
}

/** How tall a row must be for the text of all its cells to fit. */
export function rowMinHeight(table: TableElement, row: number): number {
  let tallest = 0
  for (let col = 0; col < table.columns.length; col++) tallest = Math.max(tallest, cellTextHeight(table, { row, col }))
  return tallest + CELL_PADDING * 2
}

/**
 * The table after changing its columns, rows or cells: rows too short for their text grow to fit,
 * and width/height are updated. Returns the fields to patch.
 */
export function tableLayout(
  table: TableElement,
  changes: Partial<Pick<TableElement, 'columns' | 'rows' | 'cells' | 'headerRow'>> = {},
): TableLayout {
  const next = { ...table, ...changes }
  const rows = next.rows.map((height, row) => Math.max(height, rowMinHeight(next, row)))
  return { columns: next.columns, rows, cells: next.cells, width: sum(next.columns), height: sum(rows) }
}

/** `count` equal parts of `total`, each at least `min`. */
export function evenSizes(total: number, count: number, min = 0): number[] {
  return Array.from({ length: count }, () => Math.max(min, total / count))
}

/** A new, empty table with its top-left corner at (x, y). Row heights start at the smallest that fits a line. */
export function makeTable(
  id: string,
  x: number,
  y: number,
  style: ElementStyle & { seed: number; groupIds: string[] },
): TableElement {
  const table: TableElement = {
    id,
    type: 'table',
    x,
    y,
    width: 0,
    height: 0,
    rotation: 0,
    columns: evenSizes(DEFAULT_COLUMN_WIDTH * NEW_TABLE_COLUMNS, NEW_TABLE_COLUMNS),
    rows: evenSizes(0, NEW_TABLE_ROWS),
    cells: Array.from({ length: NEW_TABLE_ROWS }, () => Array<string>(NEW_TABLE_COLUMNS).fill('')),
    fontSize: TABLE_FONT_SIZE,
    headerRow: true,
    ...style,
    // Tables get a white background unless a background color is picked, so their text stays readable.
    fillColor: style.fillColor === 'transparent' ? '#ffffff' : style.fillColor,
  }
  return { ...table, ...tableLayout(table) }
}

/** Where a cell is inside the table, measured from the table's top-left corner. */
export function cellBox(table: TableElement, cell: Cell): Box {
  return {
    x: sum(table.columns.slice(0, cell.col)),
    y: sum(table.rows.slice(0, cell.row)),
    width: table.columns[cell.col],
    height: table.rows[cell.row],
  }
}

/** A board point in the table's own frame: measured from its top-left corner, with its rotation taken off. */
export function toTableFrame(table: TableElement, p: Point): Point {
  const cx = table.x + table.width / 2
  const cy = table.y + table.height / 2
  const angle = (-table.rotation * Math.PI) / 180
  const dx = p.x - cx
  const dy = p.y - cy
  return {
    x: dx * Math.cos(angle) - dy * Math.sin(angle) + table.width / 2,
    y: dx * Math.sin(angle) + dy * Math.cos(angle) + table.height / 2,
  }
}

/** The cell under a board point, or null if the point is outside the table. */
export function cellAt(table: TableElement, p: Point): Cell | null {
  const local = toTableFrame(table, p)
  if (local.x < 0 || local.y < 0 || local.x > table.width || local.y > table.height) return null
  const find = (sizes: number[], value: number) => {
    let edge = 0
    for (let i = 0; i < sizes.length; i++) {
      edge += sizes[i]
      if (value <= edge) return i
    }
    return sizes.length - 1
  }
  return { row: find(table.rows, local.y), col: find(table.columns, local.x) }
}

/** The cell after this one, reading left to right then down; null after the last cell. */
export function nextCell(table: TableElement, cell: Cell): Cell | null {
  if (cell.col < table.columns.length - 1) return { row: cell.row, col: cell.col + 1 }
  if (cell.row < table.rows.length - 1) return { row: cell.row + 1, col: 0 }
  return null
}

/** The cell before this one; null before the first cell. */
export function previousCell(table: TableElement, cell: Cell): Cell | null {
  if (cell.col > 0) return { row: cell.row, col: cell.col - 1 }
  if (cell.row > 0) return { row: cell.row - 1, col: table.columns.length - 1 }
  return null
}

/** Change one cell's text. */
export function setCellText(table: TableElement, cell: Cell, text: string): TableLayout {
  const cells = table.cells.map((row, r) => (r === cell.row ? row.map((t, c) => (c === cell.col ? text : t)) : row))
  return tableLayout(table, { cells })
}

/** Add an empty row at `index` (0 = at the top). */
export function insertRow(table: TableElement, index: number): TableLayout {
  const rows = [...table.rows]
  rows.splice(index, 0, 0) // grows to one line's height in tableLayout
  const cells = [...table.cells]
  cells.splice(index, 0, Array<string>(table.columns.length).fill(''))
  return tableLayout(table, { rows, cells })
}

/** Add an empty column at `index` (0 = at the left), as wide as `width`. */
export function insertColumn(table: TableElement, index: number, width = DEFAULT_COLUMN_WIDTH): TableLayout {
  const columns = [...table.columns]
  columns.splice(index, 0, width)
  const cells = table.cells.map((row) => {
    const next = [...row]
    next.splice(index, 0, '')
    return next
  })
  return tableLayout(table, { columns, cells })
}

/** Remove a row. A table always keeps at least one. */
export function deleteRow(table: TableElement, index: number): TableLayout | null {
  if (table.rows.length <= 1) return null
  return tableLayout(table, {
    rows: table.rows.filter((_, i) => i !== index),
    cells: table.cells.filter((_, i) => i !== index),
  })
}

/** Remove a column. A table always keeps at least one. */
export function deleteColumn(table: TableElement, index: number): TableLayout | null {
  if (table.columns.length <= 1) return null
  return tableLayout(table, {
    columns: table.columns.filter((_, i) => i !== index),
    cells: table.cells.map((row) => row.filter((_, i) => i !== index)),
  })
}

/** Stretch a whole table (resize handles): every column and row scales, and rows still fit their text. */
export function scaleTable(table: TableElement, scaleX: number, scaleY: number): TableLayout {
  return tableLayout(table, {
    columns: table.columns.map((w) => Math.max(MIN_COLUMN_WIDTH, w * scaleX)),
    rows: table.rows.map((h) => h * scaleY),
  })
}
