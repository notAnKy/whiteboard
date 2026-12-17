import { useElementsStore } from '../store/elementsStore'
import { type BoardElement, type Box, type ElementPatch, getElementBounds, unionBoxes } from './elements'

export type Alignment = 'left' | 'centerX' | 'right' | 'top' | 'middle' | 'bottom'

/** Something that moves as one when aligning: a single element, or a whole group. */
type Unit = { ids: string[]; box: Box }

/**
 * The selection split into units. A group counts as one (so it stays together), and arrows
 * attached to a shape are left out: they follow their shapes anyway.
 */
function selectionUnits(): Unit[] {
  const { elements, selectedIds } = useElementsStore.getState()
  const byKey = new Map<string, BoardElement[]>()
  for (const el of elements) {
    if (!selectedIds.includes(el.id)) continue
    if (el.type === 'arrow' && (el.start || el.end)) continue
    const key = el.groupIds.at(-1) ?? el.id
    byKey.set(key, [...(byKey.get(key) ?? []), el])
  }
  return [...byKey.values()].map((els) => ({
    ids: els.map((el) => el.id),
    box: unionBoxes(els.map(getElementBounds)) as Box,
  }))
}

/** Move each unit by its own (dx, dy). */
function moveUnits(moves: { unit: Unit; dx: number; dy: number }[]) {
  const store = useElementsStore.getState()
  const patches: Record<string, ElementPatch> = {}
  const byId = new Map(store.elements.map((el) => [el.id, el]))
  for (const { unit, dx, dy } of moves) {
    if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) continue
    for (const id of unit.ids) {
      const el = byId.get(id)
      if (el) patches[id] = { x: el.x + dx, y: el.y + dy }
    }
  }
  // Attached arrows weren't moved themselves: they stay attached and follow their shapes.
  if (Object.keys(patches).length > 0) store.updateElements(patches)
}

export function canAlign(): boolean {
  return selectionUnits().length >= 2
}

export function canDistribute(): boolean {
  return selectionUnits().length >= 3
}

/** Line up the selected items' edges or centers with the outermost one (the selection's box). */
export function alignSelection(how: Alignment) {
  const units = selectionUnits()
  if (units.length < 2) return
  const all = unionBoxes(units.map((u) => u.box)) as Box
  moveUnits(
    units.map((unit) => {
      const b = unit.box
      switch (how) {
        case 'left':
          return { unit, dx: all.x - b.x, dy: 0 }
        case 'right':
          return { unit, dx: all.x + all.width - (b.x + b.width), dy: 0 }
        case 'centerX':
          return { unit, dx: all.x + all.width / 2 - (b.x + b.width / 2), dy: 0 }
        case 'top':
          return { unit, dx: 0, dy: all.y - b.y }
        case 'bottom':
          return { unit, dx: 0, dy: all.y + all.height - (b.y + b.height) }
        case 'middle':
          return { unit, dx: 0, dy: all.y + all.height / 2 - (b.y + b.height / 2) }
      }
    }),
  )
}

/**
 * Space the selected items evenly, left to right ('x') or top to bottom ('y'): the outermost two
 * stay put and the gaps between neighbors become equal.
 */
export function distributeSelection(axis: 'x' | 'y') {
  const units = selectionUnits()
  if (units.length < 3) return
  const start = (b: Box) => (axis === 'x' ? b.x : b.y)
  const size = (b: Box) => (axis === 'x' ? b.width : b.height)
  const sorted = [...units].sort((a, b) => start(a.box) + size(a.box) / 2 - (start(b.box) + size(b.box) / 2))
  const first = sorted[0].box
  const last = sorted[sorted.length - 1].box
  const span = start(last) + size(last) - start(first)
  const gap = (span - sorted.reduce((sum, u) => sum + size(u.box), 0)) / (sorted.length - 1)
  let at = start(first)
  moveUnits(
    sorted.map((unit) => {
      const delta = at - start(unit.box)
      at += size(unit.box) + gap
      return axis === 'x' ? { unit, dx: delta, dy: 0 } : { unit, dx: 0, dy: delta }
    }),
  )
}
