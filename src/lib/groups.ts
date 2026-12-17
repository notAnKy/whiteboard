import { nanoid } from 'nanoid'
import { useElementsStore } from '../store/elementsStore'
import type { BoardElement, ElementPatch } from './elements'

/**
 * Each element lists its groups, innermost first. Grouping a selection adds one more (outermost)
 * group to all of it; ungrouping takes the outermost one off. Clicking an element selects its
 * whole outermost group, so a group moves, resizes and copies as one piece.
 */

/** These ids, plus every element in the same outermost group as any of them. */
export function expandToGroups(elements: BoardElement[], ids: string[]): string[] {
  const groups = new Set(
    elements.filter((el) => ids.includes(el.id) && el.groupIds.length > 0).map((el) => el.groupIds[el.groupIds.length - 1]),
  )
  if (groups.size === 0) return ids
  const out = new Set(ids)
  for (const el of elements) if (el.groupIds.some((g) => groups.has(g))) out.add(el.id)
  return [...out]
}

/** Ctrl+G: make the selection (two or more elements) one group. */
export function groupSelection() {
  const { elements, selectedIds, updateElements } = useElementsStore.getState()
  if (selectedIds.length < 2) return
  const groupId = nanoid()
  const patches: Record<string, ElementPatch> = {}
  for (const el of elements) if (selectedIds.includes(el.id)) patches[el.id] = { groupIds: [...el.groupIds, groupId] }
  updateElements(patches)
}

/** Ctrl+Shift+G: take the selected elements out of their outermost group (inner groups stay). */
export function ungroupSelection() {
  const { elements, selectedIds, updateElements } = useElementsStore.getState()
  const patches: Record<string, ElementPatch> = {}
  for (const el of elements) {
    if (selectedIds.includes(el.id) && el.groupIds.length > 0) patches[el.id] = { groupIds: el.groupIds.slice(0, -1) }
  }
  if (Object.keys(patches).length > 0) updateElements(patches)
}

/** Whether Ctrl+G would do something: at least two elements, not all already in exactly one group together. */
export function canGroup(selected: BoardElement[]): boolean {
  if (selected.length < 2) return false
  const outer = selected.map((el) => el.groupIds.at(-1))
  return !(outer[0] && outer.every((g) => g === outer[0]))
}

export function canUngroup(selected: BoardElement[]): boolean {
  return selected.some((el) => el.groupIds.length > 0)
}
