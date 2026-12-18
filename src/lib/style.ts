import { useElementsStore } from '../store/elementsStore'
import { type CurrentStyle, useStyleStore } from '../store/styleStore'
import { type BoardElement, type ElementPatch, hasLabel, isLinear, linePointsOnBoard } from './elements'
import type { LabelSlot } from './lineLabels'
import { tableLayout } from './tables'
import { measureText, minHeightForLabel } from './text'
import type { Tool } from './tools'

/** A setting in the style panel. 'arrowheads' covers both ends; 'arrowType' is straight or elbow. */
export type StyleKey =
  | 'strokeColor'
  | 'fillColor'
  | 'fillStyle'
  | 'strokeWidth'
  | 'strokeStyle'
  | 'roughness'
  | 'fontSize'
  | 'arrowheads'
  | 'arrowType'
  | 'labels'
  | 'opacity'

/** A change made in the style panel. */
export type StylePatch = Partial<CurrentStyle>

export type ElementKind = BoardElement['type']

const OUTLINED: StyleKey[] = ['strokeColor', 'fillColor', 'fillStyle', 'strokeWidth', 'strokeStyle', 'roughness', 'fontSize', 'opacity']
const LINE: StyleKey[] = ['strokeColor', 'strokeWidth', 'strokeStyle', 'roughness', 'fontSize', 'labels', 'opacity']

/** The settings each kind of element has. */
const SETTINGS: Record<ElementKind, StyleKey[]> = {
  rectangle: OUTLINED,
  ellipse: OUTLINED,
  diamond: OUTLINED,
  sticky: ['strokeColor', 'fillColor', 'fontSize', 'opacity'],
  text: ['strokeColor', 'fontSize', 'opacity'],
  line: LINE,
  arrow: [...LINE, 'arrowheads', 'arrowType'],
  freedraw: ['strokeColor', 'strokeWidth', 'opacity'],
  image: ['opacity'],
  table: ['strokeColor', 'fillColor', 'strokeWidth', 'fontSize', 'opacity'],
  pill: OUTLINED,
  parallelogram: OUTLINED,
  document: OUTLINED,
  cylinder: OUTLINED,
  hexagon: OUTLINED,
  actor: OUTLINED,
  // A frame is just a named area: nothing to style.
  frame: [],
}

/** What each tool makes, so the panel can show its settings before anything is drawn. */
const TOOL_KINDS: Partial<Record<Tool, ElementKind>> = {
  rectangle: 'rectangle',
  diamond: 'diamond',
  ellipse: 'ellipse',
  sticky: 'sticky',
  table: 'table',
  arrow: 'arrow',
  line: 'line',
  pen: 'freedraw',
  text: 'text',
  pill: 'pill',
  parallelogram: 'parallelogram',
  document: 'document',
  cylinder: 'cylinder',
  hexagon: 'hexagon',
  actor: 'actor',
  frame: 'frame',
}

export function toolKind(tool: Tool): ElementKind | undefined {
  return TOOL_KINDS[tool]
}

/** Every setting that at least one of these kinds has. */
export function settingsFor(kinds: ElementKind[]): Set<StyleKey> {
  return new Set(kinds.flatMap((kind) => SETTINGS[kind]))
}

/** The panel setting a style value belongs to. */
export function settingOf(key: keyof StylePatch): StyleKey {
  if (key === 'startArrowhead' || key === 'endArrowhead') return 'arrowheads'
  if (key === 'elbow') return 'arrowType'
  return key
}

/** The part of a style change that applies to this element (resizing it to fit a new font size), or null. */
export function stylePatchFor(element: BoardElement, patch: StylePatch): ElementPatch | null {
  const settings = SETTINGS[element.type]
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch)) {
    if (settings.includes(settingOf(key as keyof StylePatch))) out[key] = value
  }
  // A sticky note always has paper.
  if (element.type === 'sticky' && out.fillColor === 'transparent') delete out.fillColor
  if (Object.keys(out).length === 0) return null

  // A straight arrow keeps just its two ends (an elbow arrow's corners are worked out from them).
  if (out.elbow === false && element.type === 'arrow' && element.elbow) {
    const points = linePointsOnBoard(element)
    const last = points[points.length - 1]
    out.points = [0, 0, last.x - points[0].x, last.y - points[0].y]
    out.bend = null
  }

  const fontSize = out.fontSize as number | undefined
  if (fontSize !== undefined) {
    if (element.type === 'text') {
      Object.assign(out, measureText(element.text, fontSize))
    } else if (element.type === 'table') {
      // Rows start again from the smallest height that fits the new size.
      Object.assign(out, tableLayout({ ...element, fontSize }, { rows: element.rows.map(() => 0) }))
    } else if (hasLabel(element)) {
      // Shapes get taller if the bigger label no longer fits.
      out.height = Math.max(element.height, minHeightForLabel({ ...element, fontSize }))
    }
  }
  return out as ElementPatch
}

/** The elements the style panel changes: the one being typed in, or else the selection. */
export function styleTargets(): BoardElement[] {
  const { elements, selectedIds, editingId } = useElementsStore.getState()
  const ids = editingId ? [editingId] : selectedIds
  return elements.filter((el) => ids.includes(el.id))
}

/**
 * Apply a change from the style panel to the selected elements (or the one being typed in).
 * It also becomes the style for new elements, like picking a pen color.
 */
export function applyStyle(patch: StylePatch) {
  const targets = styleTargets()
  const patches: Record<string, ElementPatch> = {}
  for (const el of targets) {
    const p = stylePatchFor(el, patch)
    if (p) patches[el.id] = p
  }
  if (Object.keys(patches).length > 0) useElementsStore.getState().updateElements(patches)

  const defaults = { ...patch }
  // A sticky note's paper color isn't a good background for the next rectangle, so it isn't remembered.
  if (targets.length > 0 && targets.every((el) => el.type === 'sticky')) delete defaults.fillColor
  if (Object.keys(defaults).length > 0) useStyleStore.getState().setStyle(defaults)
}

/** Put `text` in one label spot of the selected lines and arrows (a quick multiplicity like 1 or 0..*). */
export function setLineLabel(slot: LabelSlot, text: string) {
  const patches: Record<string, ElementPatch> = {}
  for (const el of styleTargets()) {
    if (isLinear(el)) patches[el.id] = { labels: { ...el.labels, [slot]: text } }
  }
  if (Object.keys(patches).length > 0) useElementsStore.getState().updateElements(patches)
}
