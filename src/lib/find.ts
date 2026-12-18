import { type BoardElement, type Box, getElementBounds, isLinear } from './elements'
import { LABEL_SLOTS, labelBox } from './lineLabels'
import { cellBox } from './tables'

/** One place on the board where the searched text appears. */
export type FindMatch = {
  /** The element it's in (selected when you go to it). */
  id: string
  /** The area to show and highlight, on the board: the element, or just the table cell or line label. */
  box: Box
}

/** Lower case, without accents, so "eleve" finds "Élève". */
function simplify(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/**
 * Every place the text `query` appears on the board, in reading order (top to bottom, then left
 * to right). Looks in shapes, text, sticky notes, each table cell and each line label.
 */
export function findOnBoard(elements: BoardElement[], query: string): FindMatch[] {
  const wanted = simplify(query.trim())
  if (!wanted) return []
  const has = (text: string) => simplify(text).includes(wanted)
  const matches: FindMatch[] = []

  for (const el of elements) {
    if (el.type === 'table') {
      el.cells.forEach((row, r) =>
        row.forEach((text, c) => {
          if (!has(text)) return
          // A turned table: show the whole table (the cell's own box would be turned too).
          const cell = cellBox(el, { row: r, col: c })
          const box = el.rotation ? getElementBounds(el) : { ...cell, x: el.x + cell.x, y: el.y + cell.y }
          matches.push({ id: el.id, box })
        }),
      )
    } else if (isLinear(el)) {
      for (const slot of LABEL_SLOTS) {
        if (has(el.labels[slot])) matches.push({ id: el.id, box: labelBox(el, slot) })
      }
    } else if ('text' in el && has(el.text)) {
      matches.push({ id: el.id, box: getElementBounds(el) })
    }
  }

  // Reading order, so Enter walks down the board instead of jumping around.
  return matches.sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
}
