import { useElementsStore } from '../store/elementsStore'
import { type CurrentStyle, useStyleStore } from '../store/styleStore'
import { type BoardElement, type ElementPatch, hasLabel } from './elements'
import { tableLayout } from './tables'
import { measureText, minHeightForLabel } from './text'
import type { Tool } from './tools'

/** A setting in the style panel. 'arrowheads' covers startHead and endHead. */
export type StyleKey =
  | 'strokeColor'
  | 'fillColor'
  | 'fillStyle'
  | 'strokeWidth'
  | 'strokeStyle'
  | 'roughness'
  | 'fontSize'
  | 'arrowheads'
  | 'opacity'

/** A change made in the style panel. */
export type StylePatch = Partial<CurrentStyle & { startHead: boolean; endHead: boolean }>

export type ElementKind = BoardElement['type']

const OUTLINED: StyleKey[] = ['strokeColor', 'fillColor', 'fillStyle', 'strokeWidth', 'strokeStyle', 'roughness', 'fontSize', 'opacity']
const LINE: StyleKey[] = ['strokeColor', 'strokeWidth', 'strokeStyle', 'roughness', 'opacity']

/** The settings each kind of element has. */
const SETTINGS: Record<ElementKind, StyleKey[]> = {
  rectangle: OUTLINED,
  ellipse: OUTLINED,
  diamond: OUTLINED,
  sticky: ['strokeColor', 'fillColor', 'fontSize', 'opacity'],
  text: ['strokeColor', 'fontSize', 'opacity'],
  line: LINE,
  arrow: [...LINE, 'arrowheads'],
  freedraw: ['strokeColor', 'strokeWidth', 'opacity'],
  image: ['opacity'],
  table: ['strokeColor', 'fillColor', 'strokeWidth', 'fontSize', 'opacity'],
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
}

export function toolKind(tool: Tool): ElementKind | undefined {
  return TOOL_KINDS[tool]
}

/** Every setting that at least one of these kinds has. */
export function settingsFor(kinds: ElementKind[]): Set<StyleKey> {
  return new Set(kinds.flatMap((kind) => SETTINGS[kind]))
}

function settingOf(key: keyof StylePatch): StyleKey {
  return key === 'startHead' || key === 'endHead' ? 'arrowheads' : key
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

  const { startHead: _startHead, endHead: _endHead, ...defaults } = patch
  // A sticky note's paper color isn't a good background for the next rectangle, so it isn't remembered.
  if (targets.length > 0 && targets.every((el) => el.type === 'sticky')) delete defaults.fillColor
  if (Object.keys(defaults).length > 0) useStyleStore.getState().setStyle(defaults)
}
