import Konva from 'konva'
import type { Box, LabelShapeType, ShapeElement } from './elements'
import { cylinderCap, documentWave, sideInset } from './shapes'

export const FONT_FAMILY = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
/** Line spacing as a multiple of the font size. The canvas and the text editor both use it. */
export const LINE_HEIGHT = 1.25
export const DEFAULT_FONT_SIZE = 20
export const MIN_FONT_SIZE = 4

type LabelLayout = {
  /** How much of the shape's width/height the label can use (less for round and pointy shapes). */
  ratio: number
  /** Space between the label and the usable area's edge, in board pixels. */
  padding: number
  align: 'left' | 'center'
  verticalAlign: 'top' | 'middle' | 'bottom'
  /** Whether long labels wrap onto more lines (an actor's name stays on one line under it). */
  wrap: boolean
}

const centered = (ratio: number, padding: number): LabelLayout => ({
  ratio,
  padding,
  align: 'center',
  verticalAlign: 'middle',
  wrap: true,
})

const LABEL_LAYOUTS: Record<LabelShapeType, LabelLayout> = {
  rectangle: centered(1, 10),
  // The biggest box that fits in an ellipse is about 70% of its width and height.
  ellipse: centered(Math.SQRT1_2, 6),
  // ...and in a diamond, half.
  diamond: centered(0.5, 4),
  sticky: { ratio: 1, padding: 14, align: 'left', verticalAlign: 'top', wrap: true },
  // The outline shapes below get their own label areas in labelBox.
  pill: centered(1, 10),
  parallelogram: centered(1, 8),
  hexagon: centered(1, 8),
  document: centered(1, 10),
  cylinder: centered(1, 8),
  actor: { ratio: 1, padding: 0, align: 'center', verticalAlign: 'bottom', wrap: false },
}

/** Space between an actor's feet and its name. */
const ACTOR_NAME_GAP = 6
/** The smallest stick figure an actor's name may squeeze it to. */
const ACTOR_MIN_FIGURE = 40

export function labelLayout(type: LabelShapeType): LabelLayout {
  return LABEL_LAYOUTS[type]
}

type LabelShape = Pick<ShapeElement, 'width' | 'height' | 'text' | 'fontSize'> & { type: LabelShapeType }

/** How tall an actor's name is (one line is kept free even before it has one). */
function actorNameHeight(shape: LabelShape): number {
  return measureText(shape.text, shape.fontSize).height
}

/** How much of an actor's box the stick figure uses; the name goes below it. */
export function actorFigureHeight(shape: LabelShape): number {
  return Math.max(1, shape.height - actorNameHeight(shape) - ACTOR_NAME_GAP)
}

/** The area a shape's label is laid out in, measured from the shape's top-left corner. */
export function labelBox(shape: LabelShape): Box {
  const { ratio, padding } = LABEL_LAYOUTS[shape.type]
  const { width: w, height: h } = shape
  const inner = (x: number, y: number, right: number, bottom: number): Box => ({
    x: x + padding,
    y: y + padding,
    width: Math.max(1, right - x - padding * 2),
    height: Math.max(1, bottom - y - padding * 2),
  })
  switch (shape.type) {
    case 'pill':
      return inner(Math.min(w, h) / 4, 0, w - Math.min(w, h) / 4, h)
    case 'parallelogram':
    case 'hexagon': {
      // Keep clear of the slanted sides.
      const s = sideInset(w, h) * 0.6
      return inner(s, 0, w - s, h)
    }
    case 'cylinder': {
      // Below the top ellipse, above the bottom curve.
      const cap = cylinderCap(w, h)
      return inner(0, cap * 2, w, h - cap)
    }
    case 'document':
      return inner(0, 0, w, h - documentWave(h) * 1.5)
    case 'actor':
      // Under the figure, and wider than it: names are usually wider than a stick figure.
      return { x: -w / 2, y: 0, width: w * 2, height: h }
    default: {
      const usableW = w * ratio
      const usableH = h * ratio
      return inner((w - usableW) / 2, (h - usableH) / 2, (w + usableW) / 2, (h + usableH) / 2)
    }
  }
}

/** How tall the shape must be for its whole label to fit. Shapes grow to this instead of cutting text off. */
export function minHeightForLabel(shape: LabelShape): number {
  if (!shape.text) return 0
  const { ratio, padding } = LABEL_LAYOUTS[shape.type]
  if (shape.type === 'actor') return actorNameHeight(shape) + ACTOR_NAME_GAP + ACTOR_MIN_FIGURE
  const textHeight = measureText(shape.text, shape.fontSize, labelBox(shape).width).height
  const needed = textHeight + padding * 2
  // The parts of the height the label can't use: a cylinder's caps (up to 45%), a document's wave (18%).
  if (shape.type === 'cylinder') return needed / 0.55
  if (shape.type === 'document') return needed / 0.82
  return needed / ratio
}

// One off-screen Konva Text, reused for measuring, so measurements match what's drawn exactly.
const measurer = new Konva.Text({ fontFamily: FONT_FAMILY, lineHeight: LINE_HEIGHT, padding: 0 })

/**
 * Size of `text` drawn at `fontSize`. With `maxWidth`, lines wrap at word breaks to fit it;
 * without, the text is as wide as its longest line. Empty text still measures one line tall.
 */
export function measureText(
  text: string,
  fontSize: number,
  maxWidth?: number,
  fontStyle: 'normal' | 'bold' = 'normal',
): { width: number; height: number } {
  measurer.setAttrs({
    text: text === '' ? ' ' : text,
    fontSize,
    fontStyle,
    width: maxWidth,
    wrap: maxWidth === undefined ? 'none' : 'word',
  })
  return { width: measurer.width(), height: measurer.height() }
}

/**
 * The lines `text` is drawn as: split at line breaks and, with `maxWidth`, wrapped at word breaks
 * exactly like the canvas does (used to write the same lines into an exported SVG).
 */
export function wrapLines(text: string, fontSize: number, maxWidth?: number, fontStyle: 'normal' | 'bold' = 'normal'): string[] {
  measureText(text, fontSize, maxWidth, fontStyle)
  return measurer.textArr.map((line) => line.text)
}
