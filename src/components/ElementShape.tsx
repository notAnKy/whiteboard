import { memo, useMemo } from 'react'
import { Ellipse, Group, Image as KonvaImage, Line, Path, Rect, Text } from 'react-konva'
import { useBoardImage } from '../hooks/useBoardImage'
import {
  type BoardElement,
  type BoxElement,
  type FreedrawElement,
  frameTitleOffset,
  hasLabel,
  type ImageElement,
  isLinear,
  type LinearElement,
  type ShapeElement,
  type TableElement,
} from '../lib/elements'
import { arrowParts } from '../lib/arrowheads'
import { CORNER_RADIUS, dashFor, type SketchPath, sketchArrowhead, sketchLine, sketchShape } from '../lib/sketch'
import { LABEL_SLOTS, labelBox as lineLabelBox, type LabelSlot } from '../lib/lineLabels'
import { isPathShape, shapePath } from '../lib/shapes'
import { dimColor, displayColor } from '../lib/theme'
import { type Cell, CELL_PADDING, cellBox, cellFontStyle, HEADER_FILL } from '../lib/tables'
import { freedrawOutline, penSize } from '../lib/freehand'
import { actorFigureHeight, FONT_FAMILY, LINE_HEIGHT, labelBox, labelLayout } from '../lib/text'

/** See-through, but still counts as filled for clicks (Konva's hit area ignores the fill's color). */
const CLEAR = 'rgba(0,0,0,0)'

type Props = {
  element: BoardElement
  /** How wide the clickable band along the outline is, in board pixels. */
  hitStrokeWidth: number
  /** True while this element's text is open in the text editor, which shows the text instead. */
  editing: boolean
  /** True while the eraser is over it: drawn see-through until the eraser lets go. */
  faded: boolean
  /** For a table being edited: the cell open in the text editor, whose text is hidden meanwhile. */
  editingCell?: Cell | null
  /** For a line or arrow being edited: the label open in the text editor, hidden meanwhile. */
  editingLabel?: LabelSlot | null
  /** Dark mode: draw in adjusted colors (pictures are left as they are). */
  dark?: boolean
}

/**
 * A copy of the element with its colors adjusted for dark mode (see displayColor). Pictures keep
 * theirs, and sticky notes stay paper-colored (a little dimmer) with their dark writing.
 */
function inDarkColors(element: BoardElement): BoardElement {
  if (element.type === 'image') return element
  if (element.type === 'sticky') return { ...element, fillColor: dimColor(element.fillColor) }
  return { ...element, strokeColor: displayColor(element.strokeColor, true), fillColor: displayColor(element.fillColor, true) }
}

/** The pieces of a hand-drawn element. They only show; clicks go to the plain shape underneath. */
function SketchPaths({ paths, dash }: { paths: SketchPath[]; dash?: number[] }) {
  return (
    <>
      {paths.map((p, i) => (
        <Path
          key={i}
          data={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill={p.fill}
          dash={p.dashable ? dash : undefined}
          lineCap="round"
          lineJoin="round"
          listening={false}
          perfectDrawEnabled={false}
        />
      ))}
    </>
  )
}

type OutlinedShapeElement = ShapeElement & { type: Exclude<ShapeElement['type'], 'sticky' | 'text' | 'frame'> }

/**
 * A rectangle, ellipse, diamond, or one of the outline shapes (cylinder, actor...). The plain Konva shape is always there as the click target
 * (inside included when there's a background). Clean: it's what you see, plus fill lines for a
 * line-pattern background. Hand-drawn: it's invisible, and the rough.js version is drawn instead.
 */
function OutlinedShape({ element, hitStrokeWidth }: { element: OutlinedShapeElement; hitStrokeWidth: number }) {
  const { width: w, height: h, roughness } = element
  const filled = element.fillColor !== 'transparent'
  const hatched = filled && element.fillStyle !== 'solid'
  const sketchy = roughness > 0
  const isActor = element.type === 'actor'
  // An actor's figure leaves room for its name below.
  const figureHeight = isActor ? actorFigureHeight(element) : h
  const outline = isPathShape(element.type) ? shapePath(element.type, w, h, figureHeight) : null
  const paths = useMemo(
    () =>
      sketchy
        ? sketchShape(element, figureHeight)
        : hatched
          ? sketchShape(element, figureHeight).filter((p) => !p.dashable)
          : [],
    [element, sketchy, hatched, figureHeight],
  )
  const dash = dashFor(element.strokeStyle, element.strokeWidth)

  const props = {
    stroke: element.strokeColor,
    strokeWidth: element.strokeWidth,
    fill: filled ? (hatched ? CLEAR : element.fillColor) : undefined,
    // Konva counts the inside of a shape as clickable even with no fill color, unless fill is
    // switched off. Unfilled shapes are clickable only on their outline, so you can start a
    // selection box inside them.
    fillEnabled: filled,
    hitStrokeWidth: Math.max(element.strokeWidth, hitStrokeWidth),
    dash,
    lineJoin: 'round' as const,
    lineCap: 'round' as const,
    opacity: sketchy ? 0 : 1,
    // Faster drawing when a shape has both a fill and a stroke.
    perfectDrawEnabled: false,
  }

  return (
    <>
      {/* A stick figure is mostly gaps: the whole box is clickable. */}
      {isActor && <Rect width={w} height={h} fill={CLEAR} perfectDrawEnabled={false} />}
      {!sketchy && <SketchPaths paths={paths} />}
      {outline && <Path data={outline} {...props} />}
      {element.type === 'rectangle' && (
        <Rect width={w} height={h} cornerRadius={Math.min(CORNER_RADIUS, w / 4, h / 4)} {...props} />
      )}
      {element.type === 'ellipse' && <Ellipse x={w / 2} y={h / 2} radiusX={w / 2} radiusY={h / 2} {...props} />}
      {element.type === 'diamond' && <Line points={[w / 2, 0, w, h / 2, w / 2, h, 0, h / 2]} closed {...props} />}
      {sketchy && <SketchPaths paths={paths} dash={dash} />}
    </>
  )
}

/**
 * A line or arrow. An invisible line along the whole length is the click target; on top go the
 * visible line (pulled back under closed arrowheads) and the heads. Clean, or hand-drawn with rough.js.
 */
/** A line's labels, beside it. Clicking one selects the line; double-clicking edits it. */
function LineLabelTexts({ element, editingLabel }: { element: LinearElement; editingLabel: LabelSlot | null }) {
  return (
    <>
      {LABEL_SLOTS.map((slot) => {
        const text = element.labels[slot]
        if (!text || slot === editingLabel) return null
        const box = lineLabelBox(element, slot)
        return (
          <Text
            key={slot}
            // Placed on the board; the line's group sits at (element.x, element.y).
            x={box.x - element.x}
            y={box.y - element.y}
            text={text}
            fontSize={element.fontSize}
            fontFamily={FONT_FAMILY}
            lineHeight={LINE_HEIGHT}
            fill={element.strokeColor}
            perfectDrawEnabled={false}
          />
        )
      })}
    </>
  )
}

function LinearShape({
  element,
  hitStrokeWidth,
  editingLabel,
}: {
  element: LinearElement
  hitStrokeWidth: number
  editingLabel: LabelSlot | null
}) {
  const sketchy = element.roughness > 0
  const { shaft, heads } = useMemo(() => arrowParts(element), [element])
  const sketch = useMemo(() => {
    if (!sketchy) return []
    const paths = sketchLine(element, shaft)
    if (element.type === 'arrow') for (const head of heads) paths.push(...sketchArrowhead(element, head.d, head.filled))
    return paths
  }, [element, sketchy, shaft, heads])
  const dash = dashFor(element.strokeStyle, element.strokeWidth)
  const line = {
    stroke: element.strokeColor,
    strokeWidth: element.strokeWidth,
    lineJoin: 'round' as const,
    lineCap: 'round' as const,
    perfectDrawEnabled: false,
  }

  return (
    <>
      <Line
        points={element.points}
        stroke="#000"
        strokeWidth={element.strokeWidth}
        hitStrokeWidth={Math.max(element.strokeWidth, hitStrokeWidth)}
        opacity={0}
        perfectDrawEnabled={false}
      />
      {sketchy ? (
        <SketchPaths paths={sketch} dash={dash} />
      ) : (
        <>
          <Line points={shaft} {...line} dash={dash} listening={false} />
          {heads.map((head, i) => (
            // Heads keep solid edges even on a dashed arrow.
            <Path key={i} data={head.d} {...line} fill={head.filled ? element.strokeColor : undefined} listening={false} />
          ))}
        </>
      )}
      <LineLabelTexts element={element} editingLabel={editingLabel} />
    </>
  )
}

/** A pen stroke: the smooth outline from perfect-freehand, filled. Separate so the outline is only recomputed when the stroke changes. */
function FreedrawShape({ element, hitStrokeWidth }: { element: FreedrawElement; hitStrokeWidth: number }) {
  const outline = useMemo(() => freedrawOutline(element), [element])
  return (
    <Line
      points={outline}
      closed
      fill={element.strokeColor}
      // Not drawn (no stroke color), but widens the clickable area around thin strokes.
      hitStrokeWidth={Math.max(penSize(element.strokeWidth), hitStrokeWidth)}
      perfectDrawEnabled={false}
    />
  )
}

/** A picture, or a gray box in its place until it has loaded. */
function ImageShape({ element }: { element: ImageElement }) {
  const image = useBoardImage(element.fileId)
  const { width, height } = element
  if (!image) return <Rect width={width} height={height} fill="#f1f1f4" stroke="#d4d4d8" strokeWidth={1} strokeScaleEnabled={false} />
  return <KonvaImage image={image} width={width} height={height} perfectDrawEnabled={false} />
}

/** A table: background, shaded header row, each cell's text, then the grid lines on top. */
function TableShape({ element, editingCell, dark }: { element: TableElement; editingCell: Cell | null; dark: boolean }) {
  const { width: w, height: h, columns, rows, strokeColor, strokeWidth } = element
  const filled = element.fillColor !== 'transparent'
  const line = { stroke: strokeColor, strokeWidth, listening: false, perfectDrawEnabled: false }

  const lines = []
  let x = 0
  for (let col = 0; col < columns.length - 1; col++) {
    x += columns[col]
    lines.push(<Line key={`c${col}`} points={[x, 0, x, h]} {...line} />)
  }
  let y = 0
  for (let row = 0; row < rows.length - 1; row++) {
    y += rows[row]
    lines.push(<Line key={`r${row}`} points={[0, y, w, y]} {...line} />)
  }

  const texts = []
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < columns.length; col++) {
      const text = element.cells[row]?.[col]
      if (!text || (editingCell?.row === row && editingCell.col === col)) continue
      const box = cellBox(element, { row, col })
      texts.push(
        <Text
          key={`${row}:${col}`}
          x={box.x + CELL_PADDING}
          y={box.y + CELL_PADDING}
          width={Math.max(1, box.width - CELL_PADDING * 2)}
          height={Math.max(1, box.height - CELL_PADDING * 2)}
          text={text}
          fontSize={element.fontSize}
          fontFamily={FONT_FAMILY}
          fontStyle={cellFontStyle(element, row)}
          lineHeight={LINE_HEIGHT}
          fill={strokeColor}
          verticalAlign="middle"
          wrap="word"
          listening={false}
          perfectDrawEnabled={false}
        />,
      )
    }
  }

  return (
    <>
      {/* The whole table is clickable, even with no background color. */}
      <Rect width={w} height={h} fill={filled ? element.fillColor : 'rgba(0,0,0,0)'} perfectDrawEnabled={false} />
      {element.headerRow && <Rect width={w} height={rows[0]} fill={displayColor(HEADER_FILL, dark)} listening={false} />}
      {texts}
      {lines}
      <Rect width={w} height={h} {...line} cornerRadius={2} />
    </>
  )
}

/** Placement for a box element's Group: by its center, so rotating turns it around the middle. */
function boxGroupProps(element: BoxElement) {
  const { width: w, height: h } = element
  return {
    id: element.id,
    name: 'element',
    x: element.x + w / 2,
    y: element.y + h / 2,
    offsetX: w / 2,
    offsetY: h / 2,
    rotation: element.rotation,
  }
}

/**
 * Draws one element. Each element is a Group named "element" with the element's id,
 * which is how clicks and the resize handles find it.
 *
 * Box shapes are placed by their center (offset = half the size), so rotating turns
 * them around the middle. Wrapped in memo so that while you change one shape, the
 * others don't redraw.
 */
/**
 * A frame: a thin outline, with its name above it. Only the outline and the name can be clicked,
 * so inside it you can draw, select and click through to the board as usual.
 * The name is a separate piece (also named "element", with the frame's id, so clicking it picks
 * the frame) so the resize handles fit the outline alone. Frames don't turn, so it needs no rotation.
 */
function FrameShape({ element, hitStrokeWidth, editing, opacity }: { element: ShapeElement; hitStrokeWidth: number; editing: boolean; opacity: number }) {
  const offset = frameTitleOffset(element)
  return (
    <>
      <Group {...boxGroupProps(element)} opacity={opacity}>
        <Rect
          width={element.width}
          height={element.height}
          stroke={element.strokeColor}
          strokeWidth={element.strokeWidth}
          cornerRadius={4}
          hitStrokeWidth={Math.max(hitStrokeWidth, 1)}
          fillEnabled={false}
          perfectDrawEnabled={false}
        />
      </Group>
      <Text
        name="element"
        id={element.id}
        x={element.x}
        y={element.y - offset}
        opacity={opacity}
        text={element.text || 'Frame'}
        fontSize={element.fontSize}
        fontFamily={FONT_FAMILY}
        lineHeight={LINE_HEIGHT}
        fontStyle="500"
        fill={element.strokeColor}
        wrap="none"
        visible={!editing}
        perfectDrawEnabled={false}
      />
    </>
  )
}

export const ElementShape = memo(function ElementShape({
  element: stored,
  hitStrokeWidth,
  editing,
  faded,
  editingCell = null,
  editingLabel = null,
  dark = false,
}: Props) {
  // In dark mode the element is drawn in adjusted colors; the stored colors don't change.
  const element = useMemo(() => (dark ? inDarkColors(stored) : stored), [stored, dark])
  // The element's own opacity, and much fainter while the eraser is over it.
  const opacity = element.opacity * (faded ? 0.25 : 1)

  if (element.type === 'freedraw') {
    return (
      <Group id={element.id} name="element" x={element.x} y={element.y} opacity={opacity}>
        <FreedrawShape element={element} hitStrokeWidth={hitStrokeWidth} />
      </Group>
    )
  }

  if (isLinear(element)) {
    return (
      <Group id={element.id} name="element" x={element.x} y={element.y} opacity={opacity}>
        <LinearShape element={element} hitStrokeWidth={hitStrokeWidth} editingLabel={editingLabel} />
      </Group>
    )
  }

  if (element.type === 'image') {
    return (
      <Group {...boxGroupProps(element)} opacity={opacity}>
        <ImageShape element={element} />
      </Group>
    )
  }

  if (element.type === 'table') {
    return (
      <Group {...boxGroupProps(element)} opacity={opacity}>
        <TableShape element={element} editingCell={editingCell} dark={dark} />
      </Group>
    )
  }

  if (element.type === 'frame') {
    return <FrameShape element={element} hitStrokeWidth={hitStrokeWidth} editing={editing} opacity={opacity} />
  }

  const { width: w, height: h } = element
  const textStyle = {
    text: element.text,
    fontSize: element.fontSize,
    fontFamily: FONT_FAMILY,
    lineHeight: LINE_HEIGHT,
    fill: element.strokeColor,
    visible: !editing,
    perfectDrawEnabled: false,
  }

  let label = null
  if (hasLabel(element) && element.text) {
    const box = labelBox(element)
    const { align, verticalAlign, wrap } = labelLayout(element.type)
    label = <Text {...box} {...textStyle} align={align} verticalAlign={verticalAlign} wrap={wrap ? 'word' : 'none'} />
  }

  return (
    <Group {...boxGroupProps(element)} opacity={opacity}>
      {(element.type === 'rectangle' || element.type === 'ellipse' || element.type === 'diamond') && (
        <OutlinedShape element={element as OutlinedShapeElement} hitStrokeWidth={hitStrokeWidth} />
      )}
      {isPathShape(element.type) && (
        <OutlinedShape element={element as OutlinedShapeElement} hitStrokeWidth={hitStrokeWidth} />
      )}
      {element.type === 'sticky' && (
        <Rect
          width={w}
          height={h}
          fill={element.fillColor}
          cornerRadius={3}
          shadowColor="#000000"
          shadowOpacity={0.18}
          shadowBlur={12}
          shadowOffsetY={4}
          perfectDrawEnabled={false}
        />
      )}
      {/* The whole box of a text element is clickable, not just the letters. */}
      {element.type === 'text' && <Text width={w} height={h} {...textStyle} wrap="none" />}
      {label}
    </Group>
  )
})
