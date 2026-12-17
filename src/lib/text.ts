import Konva from 'konva'
import type { Box, LabelShapeType, ShapeElement } from './elements'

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
  verticalAlign: 'top' | 'middle'
}

const LABEL_LAYOUTS: Record<LabelShapeType, LabelLayout> = {
  rectangle: { ratio: 1, padding: 10, align: 'center', verticalAlign: 'middle' },
  // The biggest box that fits in an ellipse is about 70% of its width and height.
  ellipse: { ratio: Math.SQRT1_2, padding: 6, align: 'center', verticalAlign: 'middle' },
  // ...and in a diamond, half.
  diamond: { ratio: 0.5, padding: 4, align: 'center', verticalAlign: 'middle' },
  sticky: { ratio: 1, padding: 14, align: 'left', verticalAlign: 'top' },
}

export function labelLayout(type: LabelShapeType): LabelLayout {
  return LABEL_LAYOUTS[type]
}

type LabelShape = Pick<ShapeElement, 'width' | 'height' | 'text' | 'fontSize'> & { type: LabelShapeType }

/** The area a shape's label is laid out in, measured from the shape's top-left corner. */
export function labelBox(shape: LabelShape): Box {
  const { ratio, padding } = LABEL_LAYOUTS[shape.type]
  const usableW = shape.width * ratio
  const usableH = shape.height * ratio
  return {
    x: (shape.width - usableW) / 2 + padding,
    y: (shape.height - usableH) / 2 + padding,
    width: Math.max(1, usableW - padding * 2),
    height: Math.max(1, usableH - padding * 2),
  }
}

/** How tall the shape must be for its whole label to fit. Shapes grow to this instead of cutting text off. */
export function minHeightForLabel(shape: LabelShape): number {
  if (!shape.text) return 0
  const { ratio, padding } = LABEL_LAYOUTS[shape.type]
  const textHeight = measureText(shape.text, shape.fontSize, labelBox(shape).width).height
  return (textHeight + padding * 2) / ratio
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
