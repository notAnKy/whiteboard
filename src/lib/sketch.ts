import rough from 'roughjs'
import type { Drawable, Options } from 'roughjs/bin/core'
import type { ArrowElement, LineElement, ShapeElement, StrokeStyle } from './elements'
import { isPathShape, shapePath } from './shapes'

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

/**
 * The hand-drawn version of a rectangle, ellipse, diamond or outline shape, in its own frame
 * (top-left at 0, 0). `figureHeight` is how much of an actor's box its stick figure uses.
 */
export function sketchShape(
  el: Sketchable & Pick<ShapeElement, 'type' | 'width' | 'height'>,
  figureHeight = el.height,
): SketchPath[] {
  const o = optionsFor(el)
  const { width: w, height: h } = el
  if (isPathShape(el.type)) return toPaths(generator.path(shapePath(el.type, w, h, figureHeight), o))
  if (el.type === 'ellipse') return toPaths(generator.ellipse(w / 2, h / 2, w, h, o))
  if (el.type === 'diamond') {
    return toPaths(generator.polygon([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]], o))
  }
  return toPaths(generator.path(roundedRectPath(w, h), o))
}

/**
 * The hand-drawn version of a line or arrow's line (not its heads), through `points`
 * ([x1, y1, x2, y2, ...] in its own frame; the element's own points by default).
 */
export function sketchLine(el: LineElement | ArrowElement, points: number[] = el.points): SketchPath[] {
  const o = optionsFor({ ...el, fillColor: 'transparent' })
  const pts: [number, number][] = []
  for (let i = 0; i < points.length; i += 2) pts.push([points[i], points[i + 1]])
  return toPaths(generator.linearPath(pts, o))
}

/** The hand-drawn version of an arrowhead (SVG path data from arrowheadShape). Never dashed. */
export function sketchArrowhead(el: ArrowElement, d: string, filled: boolean): SketchPath[] {
  const o = {
    ...optionsFor({ ...el, fillColor: 'transparent' }),
    fill: filled ? el.strokeColor : undefined,
    fillStyle: 'solid',
    disableMultiStroke: true,
  }
  return toPaths(generator.path(d, o)).map((p) => ({ ...p, dashable: false }))
}
