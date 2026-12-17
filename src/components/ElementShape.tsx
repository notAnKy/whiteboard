import { memo } from 'react'
import { Ellipse, Line, Rect } from 'react-konva'
import type { BoardElement } from '../lib/elements'

/** Corner rounding for rectangles, in board pixels. */
const CORNER_RADIUS = 8

/**
 * Draws one element. Wrapped in memo so that while you draw or move one shape,
 * the others don't redraw.
 */
export const ElementShape = memo(function ElementShape({ element }: { element: BoardElement }) {
  const style = {
    stroke: element.strokeColor,
    strokeWidth: element.strokeWidth,
    fill: element.fillColor === 'transparent' ? undefined : element.fillColor,
    lineJoin: 'round' as const,
    lineCap: 'round' as const,
    // Faster drawing when a shape has both a fill and a stroke.
    perfectDrawEnabled: false,
  }

  switch (element.type) {
    case 'rectangle': {
      const { x, y, width, height } = element
      const radius = Math.min(CORNER_RADIUS, width / 4, height / 4)
      return <Rect x={x} y={y} width={width} height={height} cornerRadius={radius} {...style} />
    }
    case 'ellipse': {
      const { x, y, width, height } = element
      // Konva places ellipses by their center.
      return <Ellipse x={x + width / 2} y={y + height / 2} radiusX={width / 2} radiusY={height / 2} {...style} />
    }
    case 'diamond': {
      const { x, y, width: w, height: h } = element
      return <Line x={x} y={y} points={[w / 2, 0, w, h / 2, w / 2, h, 0, h / 2]} closed {...style} />
    }
    case 'line':
      return <Line x={element.x} y={element.y} points={element.points} {...style} />
  }
})
