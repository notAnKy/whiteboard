import type { BoardFile } from '../store/filesStore'
import { ARROWHEADS, type Arrowhead, DEFAULT_STYLE, type BoardElement, type ElbowBend, randomSeed } from './elements'
import { LABEL_FONT_SIZE, LABEL_SLOTS } from './lineLabels'
import { DEFAULT_FONT_SIZE } from './text'
import { TABLE_FONT_SIZE } from './tables'

/** Marks a .board file (and the saved board in the browser) as this app's. */
export const BOARD_TYPE = 'whiteboard/board'
export const BOARD_VERSION = 1
export const BOARD_EXTENSION = '.board'

/** What a .board file holds: the elements and the pictures they use. */
export type BoardData = {
  type: typeof BOARD_TYPE
  version: number
  elements: BoardElement[]
  files: Record<string, BoardFile>
}

/** The .board file text for these elements (only the pictures they use are included). */
export function serializeBoard(elements: BoardElement[], allFiles: Record<string, BoardFile>): string {
  const files: Record<string, BoardFile> = {}
  for (const el of elements) if (el.type === 'image' && allFiles[el.fileId]) files[el.fileId] = allFiles[el.fileId]
  const data: BoardData = { type: BOARD_TYPE, version: BOARD_VERSION, elements, files }
  return JSON.stringify(data)
}

/** Read a .board file. Throws an Error with a readable message if it isn't one. */
export function parseBoard(text: string): BoardData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error("This file isn't a board")
  }
  const data = raw as Partial<BoardData> | null
  if (!data || data.type !== BOARD_TYPE || !Array.isArray(data.elements)) throw new Error("This file isn't a board")
  return {
    type: BOARD_TYPE,
    version: typeof data.version === 'number' ? data.version : BOARD_VERSION,
    elements: restoreElements(data.elements),
    files: restoreFiles(data.files),
  }
}

type Raw = Record<string, unknown>

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const isNumberArray = (v: unknown): v is number[] => Array.isArray(v) && v.every(isNumber)
const isBinding = (v: unknown) => !!v && typeof v === 'object' && isString((v as Raw).elementId)

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

const BOX_TYPES = [
  'rectangle',
  'diamond',
  'ellipse',
  'sticky',
  'text',
  'image',
  'table',
  'parallelogram',
  'cylinder',
  'document',
  'hexagon',
  'pill',
  'actor',
  'frame',
]

/**
 * An arrow end's style. Boards from before arrowhead styles had a yes/no (startHead/endHead),
 * which becomes a plain arrow or nothing.
 */
function restoreArrowhead(value: unknown, oldFlag: unknown, oldDefault: boolean): Arrowhead | null {
  if (value === null) return null
  if (ARROWHEADS.includes(value as Arrowhead)) return value as Arrowhead
  const had = typeof oldFlag === 'boolean' ? oldFlag : oldDefault
  return had ? 'arrow' : null
}


/** A moved elbow bend, if it's a sensible one. */
function restoreBend(raw: unknown): ElbowBend | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { axis, t } = raw as Record<string, unknown>
  if ((axis !== 'x' && axis !== 'y') || typeof t !== 'number' || !Number.isFinite(t)) return null
  return { axis, t: Math.min(1, Math.max(0, t)) }
}

/**
 * Turn elements read from a file or the browser back into board elements. Anything broken is left
 * out, and settings added in later versions of the app get their defaults, so older boards still open.
 */
export function restoreElements(items: unknown[]): BoardElement[] {
  const out: BoardElement[] = []
  const ids = new Set<string>()
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const raw = item as Raw
    if (!isString(raw.id) || ids.has(raw.id) || !isString(raw.type) || !isNumber(raw.x) || !isNumber(raw.y)) continue

    // Style settings: anything missing or not understood falls back to the default.
    const base = {
      ...raw,
      strokeColor: isString(raw.strokeColor) ? raw.strokeColor : DEFAULT_STYLE.strokeColor,
      fillColor: isString(raw.fillColor) ? raw.fillColor : DEFAULT_STYLE.fillColor,
      strokeWidth: isNumber(raw.strokeWidth) && raw.strokeWidth > 0 ? raw.strokeWidth : DEFAULT_STYLE.strokeWidth,
      strokeStyle: oneOf(raw.strokeStyle, ['solid', 'dashed', 'dotted'], DEFAULT_STYLE.strokeStyle),
      fillStyle: oneOf(raw.fillStyle, ['hachure', 'cross-hatch', 'solid'], DEFAULT_STYLE.fillStyle),
      roughness: oneOf(raw.roughness, [0, 1, 2], DEFAULT_STYLE.roughness),
      opacity: isNumber(raw.opacity) ? Math.min(1, Math.max(0, raw.opacity)) : 1,
      seed: isNumber(raw.seed) ? raw.seed : randomSeed(),
      groupIds: Array.isArray(raw.groupIds) ? raw.groupIds.filter(isString) : [],
      locked: raw.locked === true,
    } as Raw

    let element: Raw | null = null
    if (BOX_TYPES.includes(raw.type)) {
      if (!isNumber(raw.width) || !isNumber(raw.height)) continue
      element = { ...base, rotation: isNumber(raw.rotation) ? raw.rotation : 0 }
      if (raw.type === 'image') {
        if (!isString(raw.fileId)) continue
      } else if (raw.type === 'table') {
        const { columns, rows, cells } = raw
        if (!isNumberArray(columns) || !isNumberArray(rows) || !Array.isArray(cells)) continue
        if (columns.length === 0 || rows.length === 0) continue
        // Every row gets exactly one text per column.
        const fixedCells = rows.map((_, r) =>
          columns.map((_, c) => {
            const row = cells[r]
            const text = Array.isArray(row) ? row[c] : ''
            return isString(text) ? text : ''
          }),
        )
        element = {
          ...element,
          width: columns.reduce((a, b) => a + b, 0),
          height: rows.reduce((a, b) => a + b, 0),
          cells: fixedCells,
          headerRow: raw.headerRow !== false,
          fontSize: isNumber(raw.fontSize) ? raw.fontSize : TABLE_FONT_SIZE,
        }
      } else {
        element = {
          ...element,
          text: isString(raw.text) ? raw.text : '',
          fontSize: isNumber(raw.fontSize) ? raw.fontSize : DEFAULT_FONT_SIZE,
        }
      }
    } else if (raw.type === 'line' || raw.type === 'arrow' || raw.type === 'freedraw') {
      if (!isNumberArray(raw.points) || raw.points.length < 2 || raw.points.length % 2 !== 0) continue
      element = base
      if (raw.type !== 'freedraw') {
        // Line labels: boards from before labels existed get empty ones.
        const labels = (raw.labels ?? {}) as Raw
        element = {
          ...element,
          labels: Object.fromEntries(LABEL_SLOTS.map((slot) => [slot, isString(labels[slot]) ? labels[slot] : ''])),
          fontSize: isNumber(raw.fontSize) && raw.fontSize > 0 ? raw.fontSize : LABEL_FONT_SIZE,
        }
      }
      if (raw.type === 'arrow') {
        element = {
          ...element,
          start: isBinding(raw.start) ? raw.start : null,
          end: isBinding(raw.end) ? raw.end : null,
          startArrowhead: restoreArrowhead(raw.startArrowhead, raw.startHead, false),
          endArrowhead: restoreArrowhead(raw.endArrowhead, raw.endHead, true),
          elbow: raw.elbow === true,
          bend: restoreBend(raw.bend),
        }
        delete element.startHead
        delete element.endHead
      } else if (raw.type === 'freedraw') {
        element = { ...element, pressures: isNumberArray(raw.pressures) ? raw.pressures : null }
      }
    }
    if (!element) continue // a kind of element this version doesn't know
    ids.add(raw.id)
    out.push(element as unknown as BoardElement)
  }
  return out
}

/** Pictures read from a file: only well-formed image data is kept. */
export function restoreFiles(raw: unknown): Record<string, BoardFile> {
  const files: Record<string, BoardFile> = {}
  if (!raw || typeof raw !== 'object') return files
  for (const value of Object.values(raw as Record<string, unknown>)) {
    const file = value as Partial<BoardFile> | null
    if (file && isString(file.id) && isString(file.dataURL) && file.dataURL.startsWith('data:image/')) {
      files[file.id] = { id: file.id, dataURL: file.dataURL, mimeType: isString(file.mimeType) ? file.mimeType : 'image/png' }
    }
  }
  return files
}
