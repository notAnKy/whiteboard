import type { Point } from '../camera'
import {
  type Arrowhead,
  type ArrowElement,
  type BoardElement,
  DEFAULT_STYLE,
  elementCenter,
  type BoxElement,
  type LineElement,
  type ShapeElement,
  type ShapeType,
  type TableElement,
} from '../elements'
import { type LineLabels, NO_LABELS } from '../lineLabels'
import { tableLayout } from '../tables'
import { measureText, minHeightForLabel } from '../text'

/**
 * Small helpers for writing templates as code: "a box here, an arrow from this to that".
 * Positions are in board pixels with the template's own origin; inserting a template moves it to
 * the middle of the view and gives every element a fresh id.
 */

let counter = 0
const nextId = () => `t${++counter}`

/** Template colors, from the style panel's palette. */
export const COLORS = {
  ink: '#1e1e1e',
  grey: '#6b7280',
  line: '#d4d4d8',
  panel: '#f4f4f5',
  white: '#ffffff',
  blue: '#d4e2ff',
  green: '#c9f0d4',
  red: '#ffd6d6',
  yellow: '#fff2a8',
  purple: '#ead9ff',
} as const

type Common = {
  strokeColor?: string
  fillColor?: string
  strokeWidth?: number
  strokeStyle?: 'solid' | 'dashed' | 'dotted'
  fillStyle?: 'hachure' | 'cross-hatch' | 'solid'
  fontSize?: number
}

/** The style every template element starts from: clean lines, dark ink, solid fills. */
function base(o: Common) {
  return {
    ...DEFAULT_STYLE,
    fillStyle: 'solid' as const,
    strokeColor: o.strokeColor ?? COLORS.ink,
    fillColor: o.fillColor ?? 'transparent',
    strokeWidth: o.strokeWidth ?? 2,
    strokeStyle: o.strokeStyle ?? 'solid',
    seed: counter + 1,
    groupIds: [] as string[],
  }
}

/** A shape with an optional label. It grows taller if the label needs more room. */
export function shape(
  type: Exclude<ShapeType, 'text'>,
  x: number,
  y: number,
  width: number,
  height: number,
  label = '',
  o: Common = {},
): ShapeElement {
  const el: ShapeElement = { ...base(o), id: nextId(), type, x, y, width, height, rotation: 0, text: label, fontSize: o.fontSize ?? 18 }
  if (label) el.height = Math.max(height, minHeightForLabel(el as ShapeElement & { type: Exclude<ShapeType, 'text' | 'frame'> }))
  return el
}

/** Plain text with its top-left corner at (x, y), or its top-center with `center`. */
export function text(x: number, y: number, content: string, o: Common & { center?: boolean } = {}): ShapeElement {
  const fontSize = o.fontSize ?? 16
  const size = measureText(content, fontSize)
  return {
    ...base(o),
    fillColor: 'transparent',
    id: nextId(),
    type: 'text',
    x: o.center ? x - size.width / 2 : x,
    y,
    ...size,
    rotation: 0,
    text: content,
    fontSize,
  }
}

type End = BoxElement | Point

function isElement(end: End): end is BoxElement {
  return 'id' in end
}

/** Labels for a line or arrow: `start` and `end` by its ends (like 1 and 0..*), `middle` beside its middle. */
type Labels = Partial<LineLabels>

/** Label size in templates: a bit smaller than shape text. */
const TEMPLATE_LABEL_SIZE = 14

/**
 * An arrow from `from` to `to`. Ends given as elements attach to them (and follow them when
 * they move); ends given as points stay where they are. No heads at all makes a plain connector.
 */
export function arrow(
  from: End,
  to: End,
  o: Common & { start?: Arrowhead | null; end?: Arrowhead | null; elbow?: boolean; labels?: Labels } = {},
): ArrowElement {
  const a = isElement(from) ? elementCenter(from) : from
  const b = isElement(to) ? elementCenter(to) : to
  return {
    ...base(o),
    id: nextId(),
    type: 'arrow',
    x: a.x,
    y: a.y,
    points: [0, 0, b.x - a.x, b.y - a.y],
    start: isElement(from) ? { elementId: from.id } : null,
    end: isElement(to) ? { elementId: to.id } : null,
    startArrowhead: o.start ?? null,
    endArrowhead: o.end === undefined ? 'arrow' : o.end,
    elbow: o.elbow ?? false,
    labels: { ...NO_LABELS, ...o.labels },
    fontSize: o.fontSize ?? TEMPLATE_LABEL_SIZE,
  }
}

/** A line through these points (not attached to anything). */
export function line(points: Point[], o: Common & { labels?: Labels } = {}): LineElement {
  const [first] = points
  return {
    ...base(o),
    id: nextId(),
    type: 'line',
    x: first.x,
    y: first.y,
    points: points.flatMap((p) => [p.x - first.x, p.y - first.y]),
    labels: { ...NO_LABELS, ...o.labels },
    fontSize: o.fontSize ?? TEMPLATE_LABEL_SIZE,
  }
}

/** A table with these column widths and cells (rows grow to fit their text). */
export function table(
  x: number,
  y: number,
  columns: number[],
  cells: string[][],
  o: Common & { headerRow?: boolean } = {},
): TableElement {
  const t: TableElement = {
    ...base(o),
    fillColor: o.fillColor ?? COLORS.white,
    id: nextId(),
    type: 'table',
    x,
    y,
    width: 0,
    height: 0,
    rotation: 0,
    columns,
    rows: cells.map(() => 0),
    cells,
    fontSize: o.fontSize ?? 15,
    headerRow: o.headerRow ?? true,
  }
  return { ...t, ...tableLayout(t) }
}

/** Put elements in one group, so they select and move together. */
export function group<T extends BoardElement>(...elements: T[]): T[] {
  const id = nextId()
  for (const el of elements) el.groupIds = [...el.groupIds, id]
  return elements
}

/** The middle of an element's box. */
export function mid(el: BoxElement): Point {
  return elementCenter(el)
}

/** The bottom edge of an element's box. */
export function bottom(el: BoxElement): number {
  return el.y + el.height
}
