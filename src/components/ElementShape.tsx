import { memo } from 'react'
import { Ellipse, Group, Line, Rect } from 'react-konva'
import type { BoardElement } from '../lib/elements'

/** Corner rounding for rectangles, in board pixels. */
const CORNER_RADIUS = 8

type Props = {
  element: BoardElement
  /** How wide the clickable band along the outline is, in board pixels. */
  hitStrokeWidth: number
}

/**
 * Draws one element. Each element is a Group named "element" with the element's id,
 * which is how clicks and the resize handles find it.
 *
 * Box shapes are placed by their center (offset = half the size), so rotating turns
 * them around the middle. Wrapped in memo so that while you change one shape, the
 * others don't redraw.
 */
export const ElementShape = memo(function ElementShape({ element, hitStrokeWidth }: Props) {
  const filled = element.fillColor !== 'transparent'
  const style = {
    stroke: element.strokeColor,
    strokeWidth: element.strokeWidth,
    fill: filled ? element.fillColor : undefined,
    // Konva counts the inside of a shape as clickable even with no fill color, unless fill is
    // switched off. Unfilled shapes are clickable only on their outline, like Excalidraw, so you
    // can start a selection box inside them.
    fillEnabled: filled,
    hitStrokeWidth: Math.max(element.strokeWidth, hitStrokeWidth),
    lineJoin: 'round' as const,
    lineCap: 'round' as const,
    // Faster drawing when a shape has both a fill and a stroke.
    perfectDrawEnabled: false,
  }

  if (element.type === 'line') {
    return (
      <Group id={element.id} name="element" x={element.x} y={element.y}>
        <Line points={element.points} {...style} />
      </Group>
    )
  }

  const { width: w, height: h } = element
  return (
    <Group
      id={element.id}
      name="element"
      x={element.x + w / 2}
      y={element.y + h / 2}
      offsetX={w / 2}
      offsetY={h / 2}
      rotation={element.rotation}
    >
      {element.type === 'rectangle' && (
        <Rect width={w} height={h} cornerRadius={Math.min(CORNER_RADIUS, w / 4, h / 4)} {...style} />
      )}
      {element.type === 'ellipse' && <Ellipse x={w / 2} y={h / 2} radiusX={w / 2} radiusY={h / 2} {...style} />}
      {element.type === 'diamond' && <Line points={[w / 2, 0, w, h / 2, w / 2, h, 0, h / 2]} closed {...style} />}
    </Group>
  )
})
