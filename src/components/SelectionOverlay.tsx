import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useRef } from 'react'
import { Circle, Layer, Rect, Transformer } from 'react-konva'
import {
  type BoardElement,
  type Box,
  type ElementPatch,
  hasLabel,
  type LineElement,
  linePatchFromPoints,
  linePointsOnBoard,
  snapAngle,
} from '../lib/elements'
import { measureText, MIN_FONT_SIZE, minHeightForLabel } from '../lib/text'
import { ACCENT } from '../lib/theme'
import { useElementsStore } from '../store/elementsStore'

/** Shapes can't be resized smaller than this, in board pixels. */
const MIN_SIZE = 4
const ROTATION_SNAPS = [0, 45, 90, 135, 180, 225, 270, 315]
const CORNER_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
const ALL_ANCHORS = [...CORNER_ANCHORS, 'top-center', 'bottom-center', 'middle-left', 'middle-right']

/**
 * After the resize handles change a node, Konva has stretched it with scale/rotation.
 * Turn that into real sizes and positions in the store, and reset the node's scale.
 */
function bakeTransform(node: Konva.Node, element: BoardElement): ElementPatch {
  if (element.type === 'line') {
    // Run each point through the node's transform to get where it ended up on the board.
    const transform = node.getTransform()
    const points = []
    for (let i = 0; i < element.points.length; i += 2) {
      points.push(transform.point({ x: element.points[i], y: element.points[i + 1] }))
    }
    node.setAttrs({ rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 })
    return linePatchFromPoints(points)
  }

  // The node is placed by its center, so its position is the new center.
  const center = node.position()
  const scaleX = Math.abs(node.scaleX())
  const scaleY = Math.abs(node.scaleY())
  node.setAttrs({ scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 })
  const rotation = node.rotation()

  if (element.type === 'text') {
    // Resizing text makes the letters bigger or smaller; the box then fits the text again.
    const fontSize = Math.max(MIN_FONT_SIZE, element.fontSize * scaleY)
    const size = measureText(element.text, fontSize)
    return { x: center.x - size.width / 2, y: center.y - size.height / 2, ...size, fontSize, rotation }
  }

  const width = Math.max(MIN_SIZE, element.width * scaleX)
  let height = Math.max(MIN_SIZE, element.height * scaleY)
  // Never squash a shape smaller than its label.
  if (hasLabel(element)) height = Math.max(height, minHeightForLabel({ ...element, width, height }))
  return { x: center.x - width / 2, y: center.y - height / 2, width, height, rotation }
}

/** Set the cursor on the Konva canvas (it wins over the outer div's cursor while set). */
function setCanvasCursor(e: KonvaEventObject<MouseEvent>, cursor: string) {
  const content = e.target.getStage()?.content
  if (content) content.style.cursor = cursor
}

type Props = {
  zoom: number
  /** The selection box being dragged, in board coordinates. */
  marquee: Box | null
}

/**
 * Editing controls drawn on top of the board:
 * - Resize and rotate handles around the selection (Konva's Transformer)
 * - For a single selected line: a handle on each end to drag it
 * - The selection box while you drag one out
 *
 * Every control is named "control" so the Select tool knows to leave its drags to Konva.
 */
export function SelectionOverlay({ zoom, marquee }: Props) {
  const elements = useElementsStore((s) => s.elements)
  const selectedIds = useElementsStore((s) => s.selectedIds)
  const transformerRef = useRef<Konva.Transformer>(null)

  const selected = elements.filter((el) => selectedIds.includes(el.id))
  const singleLine: LineElement | null = selected.length === 1 && selected[0].type === 'line' ? selected[0] : null
  const singleText = selected.length === 1 && selected[0].type === 'text'
  // A single line gets end handles instead of a resize box.
  const transformKey = singleLine ? '' : selectedIds.join(',')

  // Attach the resize handles to the selected elements' nodes.
  useEffect(() => {
    const transformer = transformerRef.current
    const stage = transformer?.getStage()
    if (!transformer || !stage) return
    const ids = transformKey ? transformKey.split(',') : []
    const nodes = ids
      .map((id) => stage.findOne((node: Konva.Node) => node.hasName('element') && node.id() === id))
      .filter((node): node is Konva.Node => node !== undefined)
    transformer.nodes(nodes)
  }, [transformKey])

  // Elements moved or changed size: redraw the handles around them.
  useEffect(() => {
    transformerRef.current?.forceUpdate()
  }, [elements])

  const onTransformEnd = () => {
    const transformer = transformerRef.current
    if (!transformer) return
    const byId = new Map(elements.map((el) => [el.id, el]))
    const patches: Record<string, ElementPatch> = {}
    for (const node of transformer.nodes()) {
      const element = byId.get(node.id())
      if (element) patches[element.id] = bakeTransform(node, element)
    }
    useElementsStore.getState().updateElements(patches)
  }

  const moveLineEnd = (line: LineElement, index: number, e: KonvaEventObject<DragEvent>) => {
    const points = linePointsOnBoard(line)
    let p = e.target.position()
    // Shift: snap a two-point line to 15° steps around its other end.
    if (e.evt.shiftKey && points.length === 2) {
      p = snapAngle(points[1 - index], p)
      e.target.position(p)
    }
    points[index] = p
    useElementsStore.getState().updateElement(line.id, linePatchFromPoints(points))
  }

  return (
    <Layer>
      <Transformer
        ref={transformerRef}
        name="control"
        flipEnabled={false}
        // One shape: free resize, Shift keeps the shape. Several: always keep the shape, so rotated ones don't
        // skew. Text: always, from the corners only, since resizing it changes the font size.
        keepRatio={selectedIds.length > 1 || singleText}
        enabledAnchors={singleText ? CORNER_ANCHORS : ALL_ANCHORS}
        ignoreStroke
        padding={4}
        anchorSize={9}
        anchorCornerRadius={2}
        anchorStroke={ACCENT}
        anchorFill="#ffffff"
        borderStroke={ACCENT}
        rotateAnchorOffset={24}
        rotationSnaps={ROTATION_SNAPS}
        rotationSnapTolerance={4}
        boundBoxFunc={(oldBox, newBox) =>
          Math.abs(newBox.width) < MIN_SIZE || Math.abs(newBox.height) < MIN_SIZE ? oldBox : newBox
        }
        onTransformEnd={onTransformEnd}
      />

      {singleLine &&
        linePointsOnBoard(singleLine).map((p, i) => (
          <Circle
            key={i}
            name="control"
            x={p.x}
            y={p.y}
            // Divide by zoom so the handles stay the same size on screen.
            radius={6 / zoom}
            strokeWidth={1.5 / zoom}
            stroke={ACCENT}
            fill="#ffffff"
            draggable
            onDragMove={(e) => moveLineEnd(singleLine, i, e)}
            onMouseEnter={(e) => setCanvasCursor(e, 'move')}
            onMouseLeave={(e) => setCanvasCursor(e, '')}
          />
        ))}

      {marquee && (
        <Rect
          {...marquee}
          fill="rgba(99, 102, 241, 0.08)"
          stroke={ACCENT}
          strokeWidth={1 / zoom}
          listening={false}
        />
      )}
    </Layer>
  )
}
