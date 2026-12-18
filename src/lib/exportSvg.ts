import { useElementsStore } from '../store/elementsStore'
import { useFilesStore } from '../store/filesStore'
import { arrowParts } from './arrowheads'
import {
  type BoardElement,
  type Box,
  type BoxElement,
  drawOrder,
  frameBox,
  frameTitleOffset,
  getElementBounds,
  isFrame,
  hasLabel,
  isLinear,
  type LinearElement,
  type ShapeElement,
  unionBoxes,
} from './elements'
import { freedrawOutline } from './freehand'
import { LABEL_SLOTS, labelBox as lineLabelBox } from './lineLabels'
import { isPathShape, shapePath } from './shapes'
import { CORNER_RADIUS, dashFor, type SketchPath, sketchArrowhead, sketchLine, sketchShape } from './sketch'
import { CELL_PADDING, cellBox, cellFontStyle, HEADER_FILL } from './tables'
import { actorFigureHeight, FONT_FAMILY, LINE_HEIGHT, labelBox, labelLayout, wrapLines } from './text'

/**
 * Export as SVG: the board written as vector shapes, from the same outlines, hand-drawn paths,
 * arrowheads and line breaks the canvas draws, so the picture matches the board and stays sharp
 * at any size. (PDF export turns this SVG into a PDF.)
 */

/** Space around the drawing, in board pixels. */
const PADDING = 24

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const n = (v: number) => Math.round(v * 100) / 100

/** SVG attributes from a list, leaving out the empty ones. */
function attrs(list: Record<string, string | number | undefined | null | false>): string {
  return Object.entries(list)
    .filter(([, v]) => v !== undefined && v !== null && v !== false && v !== '')
    .map(([k, v]) => `${k}="${typeof v === 'number' ? n(v) : esc(String(v))}"`)
    .join(' ')
}

/** Stroke settings shared by outlines and lines. */
function strokeAttrs(color: string, width: number, dash?: number[]) {
  return {
    stroke: color,
    'stroke-width': width,
    'stroke-dasharray': dash?.map(n).join(' '),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }
}

function pathsSvg(paths: SketchPath[], dash?: number[]): string {
  return paths
    .map((p) =>
      `<path ${attrs({
        d: p.d,
        fill: p.fill ?? 'none',
        ...(p.stroke ? strokeAttrs(p.stroke, p.strokeWidth, p.dashable ? dash : undefined) : {}),
      })}/>`,
    )
    .join('')
}

/**
 * Lines of text in a box: `align` left or center, `vertical` top, middle or bottom. Each line sits
 * where the canvas puts it (the canvas centers each line in its line-height band).
 */
function textSvg(
  lines: string[],
  box: { x: number; y: number; width: number; height: number },
  o: { fontSize: number; color: string; align?: 'left' | 'center'; vertical?: 'top' | 'middle' | 'bottom'; bold?: boolean },
): string {
  const lineH = o.fontSize * LINE_HEIGHT
  const total = lines.length * lineH
  const top =
    o.vertical === 'middle' ? box.y + (box.height - total) / 2 : o.vertical === 'bottom' ? box.y + box.height - total : box.y
  const center = o.align === 'center'
  const x = center ? box.x + box.width / 2 : box.x
  const spans = lines
    .map((line, i) => `<tspan ${attrs({ x, y: top + lineH * (i + 0.5) + o.fontSize * 0.35 })}>${esc(line) || ' '}</tspan>`)
    .join('')
  return `<text ${attrs({
    'font-family': FONT_FAMILY,
    'font-size': o.fontSize,
    'font-weight': o.bold ? 'bold' : undefined,
    fill: o.color,
    'text-anchor': center ? 'middle' : undefined,
    'xml:space': 'preserve',
  })}>${spans}</text>`
}

/** A box element's group: placed by its center and turned around it, like on the canvas. */
function boxGroup(el: BoxElement, inner: string): string {
  const { x, y, width: w, height: h, rotation } = el
  const transform = `translate(${n(x + w / 2)} ${n(y + h / 2)})${rotation ? ` rotate(${n(rotation)})` : ''} translate(${n(-w / 2)} ${n(-h / 2)})`
  return `<g ${attrs({ transform, opacity: el.opacity < 1 ? el.opacity : undefined })}>${inner}</g>`
}

/** A rectangle, ellipse, diamond or outline shape: clean (with line-pattern fills) or hand-drawn. */
function outlinedShape(el: ShapeElement): string {
  const { width: w, height: h } = el
  const filled = el.fillColor !== 'transparent'
  const hatched = filled && el.fillStyle !== 'solid'
  const figureHeight = hasLabel(el) && el.type === 'actor' ? actorFigureHeight(el) : h
  const dash = dashFor(el.strokeStyle, el.strokeWidth)
  if (el.roughness > 0) return pathsSvg(sketchShape(el, figureHeight), dash)

  const fillLines = hatched ? pathsSvg(sketchShape(el, figureHeight).filter((p) => !p.dashable)) : ''
  const look = { fill: filled && !hatched ? el.fillColor : 'none', ...strokeAttrs(el.strokeColor, el.strokeWidth, dash) }
  let outline = ''
  if (isPathShape(el.type)) outline = `<path ${attrs({ d: shapePath(el.type, w, h, figureHeight), ...look })}/>`
  else if (el.type === 'rectangle') {
    const r = Math.min(CORNER_RADIUS, w / 4, h / 4)
    outline = `<rect ${attrs({ width: w, height: h, rx: r, ...look })}/>`
  } else if (el.type === 'ellipse') outline = `<ellipse ${attrs({ cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2, ...look })}/>`
  else if (el.type === 'diamond') outline = `<polygon ${attrs({ points: `${n(w / 2)},0 ${n(w)},${n(h / 2)} ${n(w / 2)},${n(h)} 0,${n(h / 2)}`, ...look })}/>`
  return fillLines + outline
}

function linearSvg(el: LinearElement): string {
  const dash = dashFor(el.strokeStyle, el.strokeWidth)
  const { shaft, heads } = arrowParts(el)
  let body: string
  if (el.roughness > 0) {
    const paths = sketchLine(el, shaft)
    if (el.type === 'arrow') for (const head of heads) paths.push(...sketchArrowhead(el, head.d, head.filled))
    body = pathsSvg(paths, dash)
  } else {
    const points = []
    for (let i = 0; i < shaft.length; i += 2) points.push(`${n(shaft[i])},${n(shaft[i + 1])}`)
    body =
      `<polyline ${attrs({ points: points.join(' '), fill: 'none', ...strokeAttrs(el.strokeColor, el.strokeWidth, dash) })}/>` +
      heads
        .map((head) => `<path ${attrs({ d: head.d, fill: head.filled ? el.strokeColor : 'none', ...strokeAttrs(el.strokeColor, el.strokeWidth) })}/>`)
        .join('')
  }
  // Labels are placed on the board, so they go outside the line's own group.
  const labels = LABEL_SLOTS.filter((slot) => el.labels[slot])
    .map((slot) => textSvg(wrapLines(el.labels[slot], el.fontSize), lineLabelBox(el, slot), { fontSize: el.fontSize, color: el.strokeColor }))
    .join('')
  return `<g ${attrs({ opacity: el.opacity < 1 ? el.opacity : undefined })}><g transform="translate(${n(el.x)} ${n(el.y)})">${body}</g>${labels}</g>`
}

function elementSvg(el: BoardElement): string {
  if (el.type === 'freedraw') {
    const pts = freedrawOutline(el)
    const d = pts.length >= 4 ? `M ${pts.map(n).join(' ')} Z`.replace(/^M ([^ ]+ [^ ]+)/, 'M $1 L') : ''
    return `<g ${attrs({ transform: `translate(${n(el.x)} ${n(el.y)})`, opacity: el.opacity < 1 ? el.opacity : undefined })}><path ${attrs({ d, fill: el.strokeColor })}/></g>`
  }
  if (isLinear(el)) return linearSvg(el)

  if (el.type === 'image') {
    const file = useFilesStore.getState().files[el.fileId]
    const inner = file
      ? `<image ${attrs({ href: file.dataURL, width: el.width, height: el.height, preserveAspectRatio: 'none' })}/>`
      : `<rect ${attrs({ width: el.width, height: el.height, fill: '#f1f1f4', stroke: '#d4d4d8' })}/>`
    return boxGroup(el, inner)
  }

  if (el.type === 'table') {
    const { width: w, height: h, columns, rows } = el
    let inner = `<rect ${attrs({ width: w, height: h, fill: el.fillColor === 'transparent' ? 'none' : el.fillColor })}/>`
    if (el.headerRow) inner += `<rect ${attrs({ width: w, height: rows[0], fill: HEADER_FILL })}/>`
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < columns.length; col++) {
        const text = el.cells[row]?.[col]
        if (!text) continue
        const box = cellBox(el, { row, col })
        const inside = { x: box.x + CELL_PADDING, y: box.y + CELL_PADDING, width: Math.max(1, box.width - CELL_PADDING * 2), height: Math.max(1, box.height - CELL_PADDING * 2) }
        const bold = cellFontStyle(el, row) === 'bold'
        inner += textSvg(wrapLines(text, el.fontSize, inside.width, bold ? 'bold' : 'normal'), inside, { fontSize: el.fontSize, color: el.strokeColor, vertical: 'middle', bold })
      }
    }
    const line = strokeAttrs(el.strokeColor, el.strokeWidth)
    let x = 0
    for (const c of columns.slice(0, -1)) inner += `<line ${attrs({ x1: (x += c), y1: 0, x2: x, y2: h, ...line })}/>`
    let y = 0
    for (const r of rows.slice(0, -1)) inner += `<line ${attrs({ x1: 0, y1: (y += r), x2: w, y2: y, ...line })}/>`
    inner += `<rect ${attrs({ width: w, height: h, rx: 2, fill: 'none', ...line })}/>`
    return boxGroup(el, inner)
  }

  if (el.type === 'frame') {
    // The outline, and the name above it.
    const offset = frameTitleOffset(el)
    const outline = `<rect ${attrs({ width: el.width, height: el.height, rx: 4, fill: 'none', stroke: el.strokeColor, 'stroke-width': el.strokeWidth })}/>`
    const title = textSvg([el.text || 'Frame'], { x: 0, y: -offset, width: el.width, height: el.fontSize * LINE_HEIGHT }, { fontSize: el.fontSize, color: el.strokeColor })
    return boxGroup(el, outline + title)
  }

  // Shapes, sticky notes and text.
  let inner = ''
  if (el.type === 'sticky') {
    inner = `<rect ${attrs({ width: el.width, height: el.height, rx: 3, fill: el.fillColor, filter: 'url(#sticky-shadow)' })}/>`
  } else if (el.type !== 'text') {
    inner = outlinedShape(el)
  }
  if (el.type === 'text') {
    inner += textSvg(wrapLines(el.text, el.fontSize), { x: 0, y: 0, width: el.width, height: el.height }, { fontSize: el.fontSize, color: el.strokeColor })
  } else if (hasLabel(el) && el.text) {
    const box = labelBox(el)
    const layout = labelLayout(el.type)
    const lines = wrapLines(el.text, el.fontSize, layout.wrap ? box.width : undefined)
    inner += textSvg(lines, box, { fontSize: el.fontSize, color: el.strokeColor, align: layout.align, vertical: layout.verticalAlign })
  }
  return boxGroup(el, inner)
}

export type SvgOptions = {
  /** White background (otherwise see-through). */
  background: boolean
  /** Only the selected elements (otherwise everything). */
  onlySelected: boolean
  /** Just this frame: exactly its area, with what's in it (cut off at its edges), and without its outline and name. */
  frameId?: string | null
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/** The board (or the selection, or one frame) as an SVG document, cropped to the drawing. Null if there's nothing to export. */
export function boardToSvg({ background, onlySelected, frameId }: SvgOptions): { svg: string; width: number; height: number } | null {
  const { elements, selectedIds } = useElementsStore.getState()
  const frame = frameId ? elements.find((el) => el.id === frameId) : undefined

  let included: BoardElement[]
  let area: Box | null
  if (isFrame(frame)) {
    area = frameBox(frame)
    const inFrame = area
    included = elements.filter((el) => !isFrame(el) && overlaps(getElementBounds(el), inFrame))
  } else {
    included = onlySelected ? elements.filter((el) => selectedIds.includes(el.id)) : elements
    const drawing = unionBoxes(included.map(getElementBounds))
    area = drawing && { x: drawing.x - PADDING, y: drawing.y - PADDING, width: drawing.width + PADDING * 2, height: drawing.height + PADDING * 2 }
  }
  if (!area) return null

  const width = n(area.width)
  const height = n(area.height)
  const box = { x: n(area.x), y: n(area.y), width, height }
  const body = drawOrder(included).map(elementSvg).join('\n')
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" ${attrs({ width, height, viewBox: `${box.x} ${box.y} ${width} ${height}` })}>`,
    '<defs><filter id="sticky-shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000" flood-opacity="0.18"/></filter>',
    `<clipPath id="area"><rect ${attrs(box)}/></clipPath></defs>`,
    background ? `<rect ${attrs({ ...box, fill: '#ffffff' })}/>` : '',
    // Cut off at the edges (only matters for a frame, where things can stick out).
    `<g clip-path="url(#area)">`,
    body,
    '</g>',
    '</svg>',
  ].join('\n')
  return { svg, width, height }
}
