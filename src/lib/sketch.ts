import rough from 'roughjs'
import type { Drawable, Options } from 'roughjs/bin/core'
import type { ArrowElement, LineElement, ShapeElement, StrokeStyle } from './elements'

const generator = rough.generator()

/** Corner rounding for rectangles, in board pixels (also used for clean rectangles). */
export const CORNER_RADIUS = 8

/** One piece of a hand-drawn element, as SVG path data: an outline stroke, or part of the fill. */
export type SketchPath = {
  d: string
  /** Whether the element's dash pattern applies: outlines yes; fill lines and arrowheads no. */
  dashable: boolean
  stroke?: string
  fill?: string
  strokeWidth: number
}

/** Dash pattern for a stroke style, sized to the line width (undefined for solid). */
export function dashFor(style: StrokeStyle, strokeWidth: number): number[] | undefined {
  if (style === 'dashed') return [strokeWidth * 4 + 4, strokeWidth * 3 + 4]
  // With round line ends, near-zero dashes draw as dots.
  if (style === 'dotted') return [0.01, strokeWidth * 2 + 4]
  return undefined
}

type Sketchable = Pick<
  ShapeElement,
  'strokeColor' | 'fillColor' | 'strokeWidth' | 'strokeStyle' | 'fillStyle' | 'roughness' | 'seed'
>

function optionsFor(el: Sketchable): Options {
  return {
    seed: el.seed,
    roughness: el.roughness,
    bowing: 1,
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    fill: el.fillColor === 'transparent' ? undefined : el.fillColor,
    fillStyle: el.fillStyle,
    // Dashed and dotted lines look messy when each line is drawn twice.
    disableMultiStroke: el.strokeStyle !== 'solid',
    preserveVertices: true,
  }
}

function toPaths(drawable: Drawable): SketchPath[] {
  const o = drawable.options
  return drawable.sets.map((set) => {
    const d = generator.opsToPath(set, 2)
    if (set.type === 'path') return { d, dashable: true, stroke: o.stroke, strokeWidth: o.strokeWidth }
    if (set.type === 'fillPath') return { d, dashable: false, fill: o.fill, strokeWidth: 0 }
    // fillSketch: the hachure lines, drawn in the fill color.
    return { d, dashable: false, stroke: o.fill, strokeWidth: o.fillWeight < 0 ? o.strokeWidth / 2 : o.fillWeight }
  })
}

/** SVG path of a rectangle with rounded corners. */
function roundedRectPath(w: number, h: number): string {
  const r = Math.min(CORNER_RADIUS, w / 4, h / 4)
  return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`
}

/** The hand-drawn version of a rectangle, ellipse or diamond, in its own frame (top-left at 0, 0). */
export function sketchShape(el: Sketchable & Pick<ShapeElement, 'type' | 'width' | 'height'>): SketchPath[] {
  const o = optionsFor(el)
  const { width: w, height: h } = el
  if (el.type === 'ellipse') return toPaths(generator.ellipse(w / 2, h / 2, w, h, o))
  if (el.type === 'diamond') {
    return toPaths(generator.polygon([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]], o))
  }
  return toPaths(generator.path(roundedRectPath(w, h), o))
}

/** The three corners of an arrowhead at `tip`, pointing away from `from`. */
export function arrowheadPoints(tip: [number, number], from: [number, number], size: number): [number, number][] {
  const dx = tip[0] - from[0]
  const dy = tip[1] - from[1]
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const baseX = tip[0] - ux * size
  const baseY = tip[1] - uy * size
  const half = size / 2
  return [tip, [baseX - uy * half, baseY + ux * half], [baseX + uy * half, baseY - ux * half]]
}

/** Size of an arrow's heads, growing with its line width. */
export function arrowheadSize(strokeWidth: number): number {
  return 10 + strokeWidth * 2
}

/** The hand-drawn version of a line or arrow, in its own frame (points measured from its start). */
export function sketchLine(el: LineElement | ArrowElement): SketchPath[] {
  const o = optionsFor({ ...el, fillColor: 'transparent' })
  const pts: [number, number][] = []
  for (let i = 0; i < el.points.length; i += 2) pts.push([el.points[i], el.points[i + 1]])
  const paths = toPaths(generator.linearPath(pts, o))

  if (el.type === 'arrow' && pts.length >= 2) {
    // Heads are filled triangles in the line's color, with solid edges even on a dashed arrow.
    const head = { ...o, fill: el.strokeColor, fillStyle: 'solid', disableMultiStroke: true }
    const size = arrowheadSize(el.strokeWidth)
    const last = pts.length - 1
    if (el.endHead) paths.push(...toPaths(generator.polygon(arrowheadPoints(pts[last], pts[last - 1], size), head)).map(noDash))
    if (el.startHead) paths.push(...toPaths(generator.polygon(arrowheadPoints(pts[0], pts[1], size), head)).map(noDash))
  }
  return paths
}

function noDash(path: SketchPath): SketchPath {
  return { ...path, dashable: false }
}
