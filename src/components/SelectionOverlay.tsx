import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useRef, useState } from 'react'
import { Circle, Group, Layer, Line, Rect, Transformer } from 'react-konva'
import { bendThrough, draggableSegments, findBindTarget } from '../lib/arrows'
import { GUIDE_DISTANCE, guideTargets, snapPointToShapes } from '../lib/smartGuides'
import {
  type ArrowElement,
  type BoardElement,
  type Box,
  type ElementPatch,
  hasLabel,
  hasPoints,
  isBox,
  isLinear,
  type LinearElement,
  linePatchFromPoints,
  linePointsOnBoard,
  snapAngle,
  type TableElement,
} from '../lib/elements'
import { GRID_SIZE, snapEnabled, snapPoint, snapValue } from '../lib/grid'
import {
  createAtPoint,
  type Direction,
  eventToBoard,
  HANDLE_RADIUS,
  handlePositions,
  isConnectable,
  newConnector,
  quickCreate,
} from '../lib/quickConnect'
import { cellBox, MIN_COLUMN_WIDTH, rowMinHeight, scaleTable, tableLayout } from '../lib/tables'
import { useCameraStore } from '../store/cameraStore'
import { useSettingsStore } from '../store/settingsStore'
import { useToolStore } from '../store/toolStore'
import { measureText, MIN_FONT_SIZE, minHeightForLabel } from '../lib/text'
import { ACCENT } from '../lib/theme'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/** Guide lines' color: stands out from the indigo selection, on light and dark boards. */
const GUIDE_COLOR = '#f43f5e'
/** Shapes can't be resized smaller than this, in board pixels. */
const MIN_SIZE = 4
const ROTATION_SNAPS = [0, 45, 90, 135, 180, 225, 270, 315]
const CORNER_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
const ALL_ANCHORS = [...CORNER_ANCHORS, 'top-center', 'bottom-center', 'middle-left', 'middle-right']

/**
 * While the resize handles are dragged, Konva stretches the node with scale/rotation.
 * Work out the real sizes and positions that stretch stands for.
 */
function readTransform(node: Konva.Node, element: BoardElement): ElementPatch {
  if (hasPoints(element)) {
    // Run each point through the node's transform to get where it ended up on the board.
    const transform = node.getTransform()
    const points = []
    for (let i = 0; i < element.points.length; i += 2) {
      points.push(transform.point({ x: element.points[i], y: element.points[i + 1] }))
    }
    return linePatchFromPoints(points)
  }

  // The node is placed by its center, so its position is the new center.
  const center = node.position()
  const scaleX = Math.abs(node.scaleX())
  const scaleY = Math.abs(node.scaleY())
  const rotation = node.rotation()

  if (element.type === 'table') {
    // Every column and row stretches; rows never get too short for their text.
    const layout = scaleTable(element, scaleX, scaleY)
    return { x: center.x - layout.width / 2, y: center.y - layout.height / 2, ...layout, rotation }
  }

  if (element.type === 'text') {
    // Resizing text makes the letters bigger or smaller; the box then fits the text again.
    const fontSize = Math.max(MIN_FONT_SIZE, element.fontSize * scaleY)
    const size = measureText(element.text, fontSize)
    return { x: center.x - size.width / 2, y: center.y - size.height / 2, ...size, fontSize, rotation }
  }

  let width = Math.max(MIN_SIZE, element.width * scaleX)
  let height = Math.max(MIN_SIZE, element.height * scaleY)
  let x = center.x - width / 2
  let y = center.y - height / 2
  // Snapping to the grid: an upright shape's edges land exactly on grid lines.
  if (snapEnabled() && Math.abs(rotation % 360) < 0.01) {
    const left = snapValue(x)
    const top = snapValue(y)
    width = Math.max(GRID_SIZE, snapValue(x + width) - left)
    height = Math.max(GRID_SIZE, snapValue(y + height) - top)
    x = left
    y = top
  }
  // Never squash a shape smaller than its label.
  if (hasLabel(element)) height = Math.max(height, minHeightForLabel({ ...element, width, height }))
  return { x, y, width, height, rotation }
}

/** After a resize: read the real sizes, then take the stretch off the node (they're in the store now). */
function bakeTransform(node: Konva.Node, element: BoardElement): ElementPatch {
  const patch = readTransform(node, element)
  node.setAttrs({ scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, ...(hasPoints(element) && { rotation: 0 }) })
  return patch
}

/** Set the cursor on the Konva canvas (it wins over the outer div's cursor while set). */
function setCanvasCursor(e: KonvaEventObject<MouseEvent>, cursor: string) {
  const content = e.target.getStage()?.content
  if (content) content.style.cursor = cursor
}

/** Positions of the lines between consecutive sizes: [a, a+b, ...], without the last edge. */
/**
 * Handles on an elbow arrow's pieces: drag one to move it (an L becomes a Z), double-click to go
 * back to the automatic route. Keyed by the way they move, so the handle being dragged stays the
 * same when the route changes shape under it.
 */
function ElbowHandles({ arrow, zoom }: { arrow: ArrowElement; zoom: number }) {
  const elements = useElementsStore((s) => s.elements)
  const byId = new Map(elements.map((el) => [el.id, el]))
  const segments = draggableSegments(arrow, byId)

  const drag = (axis: 'x' | 'y', e: KonvaEventObject<DragEvent>) => {
    const { elements: current, updateElement } = useElementsStore.getState()
    const latest = current.find((el) => el.id === arrow.id)
    if (latest?.type !== 'arrow') return
    let p = e.target.position()
    if (snapEnabled()) p = snapPoint(p)
    const bend = bendThrough(latest, new Map(current.map((el) => [el.id, el])), axis, p)
    if (bend) updateElement(arrow.id, { bend })
  }

  // A small bar along the piece, the same size on screen at any zoom.
  const long = 18 / zoom
  const short = 6 / zoom
  return segments.map(({ axis, mid }) => {
    const width = axis === 'x' ? short : long
    const height = axis === 'x' ? long : short
    return (
      <Rect
        key={axis}
        name="control"
        x={mid.x}
        y={mid.y}
        width={width}
        height={height}
        offsetX={width / 2}
        offsetY={height / 2}
        cornerRadius={short / 2}
        stroke={ACCENT}
        strokeWidth={1.5 / zoom}
        fill="#ffffff"
        hitStrokeWidth={10 / zoom}
        draggable
        onDragMove={(e) => drag(axis, e)}
        onDblClick={() => useElementsStore.getState().updateElement(arrow.id, { bend: null })}
        onMouseEnter={(e) => setCanvasCursor(e, axis === 'x' ? 'ew-resize' : 'ns-resize')}
        onMouseLeave={(e) => setCanvasCursor(e, '')}
      />
    )
  })
}

/** While dragging: thin lines where the dragged things line up with other shapes. */
function GuideLines({ zoom }: { zoom: number }) {
  const guides = useUiStore((s) => s.guides)
  return guides.map((g, i) => (
    <Line
      key={i}
      points={g.axis === 'x' ? [g.at, g.from, g.at, g.to] : [g.from, g.at, g.to, g.at]}
      stroke={GUIDE_COLOR}
      strokeWidth={1 / zoom}
      listening={false}
    />
  ))
}

/** Every match of the find bar, softly highlighted; the one shown now gets an outline. */
function FindHighlights({ zoom }: { zoom: number }) {
  const matches = useUiStore((s) => s.findMatches)
  const index = useUiStore((s) => s.findIndex)
  const pad = 4 / zoom
  return matches.map((m, i) => (
    <Rect
      key={i}
      x={m.box.x - pad}
      y={m.box.y - pad}
      width={m.box.width + pad * 2}
      height={m.box.height + pad * 2}
      cornerRadius={4 / zoom}
      fill={i === index ? 'rgba(250, 204, 21, 0.35)' : 'rgba(250, 204, 21, 0.2)'}
      stroke={i === index ? '#f59e0b' : undefined}
      strokeWidth={2 / zoom}
      listening={false}
    />
  ))
}

function innerLines(sizes: number[]): number[] {
  const lines: number[] = []
  let edge = 0
  for (const size of sizes.slice(0, -1)) {
    edge += size
    lines.push(edge)
  }
  return lines
}

/**
 * Drag handles on the lines between a table's columns and rows, plus a highlight on the cell the
 * table bar acts on. Drawn in the table's own frame (turned with it).
 */
function TableControls({ table, zoom }: { table: TableElement; zoom: number }) {
  const tableCell = useUiStore((s) => s.tableCell)
  const half = 4 / zoom // handles are 8 screen pixels wide
  const active =
    tableCell?.tableId === table.id && tableCell.row < table.rows.length && tableCell.col < table.columns.length
      ? cellBox(table, tableCell)
      : null

  /** Dragging the line after column (or row) `index`: that column gets wider or narrower; the table grows or shrinks with it. */
  const resize = (kind: 'col' | 'row', index: number, e: KonvaEventObject<DragEvent>) => {
    const current = useElementsStore.getState().elements.find((el) => el.id === table.id)
    if (current?.type !== 'table') return
    const sizes = kind === 'col' ? [...current.columns] : [...current.rows]
    const start = sizes.slice(0, index).reduce((a, b) => a + b, 0)
    const pos = (kind === 'col' ? e.target.x() : e.target.y()) + half
    const min = kind === 'col' ? MIN_COLUMN_WIDTH : rowMinHeight(current, index)
    sizes[index] = Math.max(min, pos - start)
    // Keep the handle on the line, which may have stopped at its smallest size.
    e.target.position(kind === 'col' ? { x: start + sizes[index] - half, y: 0 } : { x: 0, y: start + sizes[index] - half })
    useElementsStore.getState().updateElement(table.id, tableLayout(current, kind === 'col' ? { columns: sizes } : { rows: sizes }))
  }

  // Where the lines between columns and between rows are (not the outer edges).
  const columnLines = innerLines(table.columns)
  const rowLines = innerLines(table.rows)
  const handles = [
    ...columnLines.map((x, col) => (
      <Rect
        key={`c${col}`}
        name="control"
        x={x - half}
        y={0}
        width={half * 2}
        height={table.height}
        fill="rgba(0,0,0,0)"
        draggable
        onDragMove={(e) => resize('col', col, e)}
        onMouseEnter={(e) => setCanvasCursor(e, 'col-resize')}
        onMouseLeave={(e) => setCanvasCursor(e, '')}
      />
    )),
    ...rowLines.map((y, row) => (
      <Rect
        key={`r${row}`}
        name="control"
        x={0}
        y={y - half}
        width={table.width}
        height={half * 2}
        fill="rgba(0,0,0,0)"
        draggable
        onDragMove={(e) => resize('row', row, e)}
        onMouseEnter={(e) => setCanvasCursor(e, 'row-resize')}
        onMouseLeave={(e) => setCanvasCursor(e, '')}
      />
    )),
  ]

  return (
    <Group
      x={table.x + table.width / 2}
      y={table.y + table.height / 2}
      offsetX={table.width / 2}
      offsetY={table.height / 2}
      rotation={table.rotation}
    >
      {active && (
        <Rect {...active} stroke={ACCENT} strokeWidth={2 / zoom} fill="rgba(99, 102, 241, 0.06)" listening={false} />
      )}
      {handles}
    </Group>
  )
}

/**
 * Quick connect: + buttons around the hovered (or the one selected) shape. Click one to add a
 * connected copy of the shape on that side; drag one to draw an arrow to another shape (or to
 * empty space, where a new shape appears).
 */
function QuickConnect({ zoom }: { zoom: number }) {
  const hoverId = useUiStore((s) => s.hoverId)
  const selectedIds = useElementsStore((s) => s.selectedIds)
  const editingId = useElementsStore((s) => s.editingId)
  const elements = useElementsStore((s) => s.elements)
  const tool = useToolStore((s) => s.tool)
  /** The shape a + button is being dragged from (its buttons stay; the others hide). */
  const [dragFrom, setDragFrom] = useState<string | null>(null)

  if (tool !== 'select' || editingId) return null
  const ids = dragFrom ? [dragFrom] : [...new Set([hoverId, selectedIds.length === 1 ? selectedIds[0] : null])]
  const shapes = ids.map((id) => elements.find((el) => el.id === id)).filter(isConnectable)
  if (shapes.length === 0) return null

  const start = (sourceId: string, dir: Direction, e: KonvaEventObject<PointerEvent>) => {
    e.cancelBubble = true
    const stage = e.target.getStage()
    if (!stage) return
    const rect = stage.container().getBoundingClientRect()
    const from = { x: e.evt.clientX, y: e.evt.clientY }
    let arrowId: string | null = null
    let target: string | null = null
    setDragFrom(sourceId)

    const onMove = (ev: PointerEvent) => {
      const store = useElementsStore.getState()
      const source = store.elements.find((el) => el.id === sourceId)
      if (!isConnectable(source)) return
      const p = eventToBoard(ev, rect)
      if (!arrowId) {
        // Not a drag until the pointer really moves (otherwise it's a click).
        if (Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < HANDLE_RADIUS / 2) return
        const arrow = newConnector(source, p)
        store.addElement(arrow)
        arrowId = arrow.id
      }
      const arrow = useElementsStore.getState().elements.find((el) => el.id === arrowId)
      if (arrow?.type !== 'arrow') return
      target = findBindTarget(store.elements, p, [arrowId, sourceId], useCameraStore.getState().camera.zoom)?.id ?? null
      useUiStore.getState().setBindTarget(target)
      store.updateElement(arrowId, {
        ...linePatchFromPoints([linePointsOnBoard(arrow)[0], p]),
        end: target ? { elementId: target } : null,
      })
    }
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      useUiStore.getState().setBindTarget(null)
      setDragFrom(null)
      if (!arrowId) quickCreate(sourceId, dir)
      else if (!target) createAtPoint(sourceId, arrowId, eventToBoard(ev, rect))
      // Connected to a shape: the new arrow ends up selected, ready for a label (Enter).
      else useElementsStore.getState().setSelection([arrowId])
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const r = HANDLE_RADIUS / zoom
  return (
    <>
      {shapes.flatMap((shape) =>
        handlePositions(shape, zoom).map(({ dir, x, y }) => (
          <Group
            key={`${shape.id}-${dir}`}
            name="control"
            x={x}
            y={y}
            opacity={0.85}
            onPointerDown={(e) => start(shape.id, dir, e)}
            onMouseEnter={(e) => setCanvasCursor(e, 'pointer')}
            onMouseLeave={(e) => setCanvasCursor(e, '')}
          >
            <Circle radius={r} fill="#ffffff" stroke={ACCENT} strokeWidth={1.5 / zoom} />
            <Line points={[-r * 0.5, 0, r * 0.5, 0]} stroke={ACCENT} strokeWidth={1.8 / zoom} lineCap="round" listening={false} />
            <Line points={[0, -r * 0.5, 0, r * 0.5]} stroke={ACCENT} strokeWidth={1.8 / zoom} lineCap="round" listening={false} />
          </Group>
        )),
      )}
    </>
  )
}

type Props = {
  zoom: number
  /** The selection box being dragged, in board coordinates. */
  marquee: Box | null
}

/**
 * Editing controls drawn on top of the board:
 * - Resize and rotate handles around the selection (Konva's Transformer)
 * - For a single selected line or arrow: a handle on each end to drag it. Dragging an arrow's
 *   end onto a shape attaches it (hold Ctrl to not attach)
 * - A highlight around the shape an arrow end is about to attach to
 * - The selection box while you drag one out
 *
 * Every control is named "control" so the Select tool knows to leave its drags to Konva.
 */
export function SelectionOverlay({ zoom, marquee }: Props) {
  const elements = useElementsStore((s) => s.elements)
  const selectedIds = useElementsStore((s) => s.selectedIds)
  const bindTargetId = useUiStore((s) => s.bindTargetId)
  const snapping = useSettingsStore((s) => s.snapToGrid)
  const transformerRef = useRef<Konva.Transformer>(null)
  /** True while a resize/rotate drag is in progress. */
  const transformingRef = useRef(false)
  /** While resizing: the boxes of everything else, to line edges up with (worked out once per resize). */
  const resizeTargetsRef = useRef<Box[] | null>(null)

  const selected = elements.filter((el) => selectedIds.includes(el.id))
  const singleLinear: LinearElement | null = selected.length === 1 && isLinear(selected[0]) ? selected[0] : null
  const singleText = selected.length === 1 && selected[0].type === 'text'
  const singleImage = selected.length === 1 && selected[0].type === 'image'
  const singleTable: TableElement | null = selected.length === 1 && selected[0].type === 'table' ? selected[0] : null
  const bindTarget = elements.find((el) => el.id === bindTargetId)
  // A single line or arrow gets end handles instead of a resize box.
  const transformKey = singleLinear ? '' : selectedIds.join(',')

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

  // Elements moved or changed size: redraw the handles around them. Not mid-resize, when only
  // arrows change and Konva is already moving the handles itself.
  useEffect(() => {
    if (!transformingRef.current) transformerRef.current?.forceUpdate()
  }, [elements])

  // While resizing/rotating, aim attached arrows at the shapes' in-between sizes, so they follow live.
  const onTransform = () => {
    const transformer = transformerRef.current
    if (!transformer) return
    if (!transformingRef.current) {
      // First change: arrows in the selection let go of shapes left out of it (as when moving; see detachArrows).
      transformingRef.current = true
      useElementsStore.getState().detachArrows(selectedIds)
    }
    const byId = new Map(elements.map((el) => [el.id, el]))
    const overrides: BoardElement[] = []
    for (const node of transformer.nodes()) {
      const element = byId.get(node.id())
      if (element) overrides.push({ ...element, ...readTransform(node, element) } as BoardElement)
    }
    useElementsStore.getState().previewArrows(overrides, selectedIds)
  }

  const onTransformEnd = () => {
    transformingRef.current = false
    resizeTargetsRef.current = null
    useUiStore.getState().setGuides([])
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

  const moveLineEnd = (line: LinearElement, index: number, e: KonvaEventObject<DragEvent>) => {
    const { elements: current, updateElement } = useElementsStore.getState()
    const points = linePointsOnBoard(line)
    const isEnd = index === points.length - 1
    let p = e.target.position()

    // An arrow's first or last point attaches to a shape it's dropped on.
    let target: BoardElement | undefined
    const ownEnd = line.type === 'arrow' && (index === 0 || isEnd)
    if (line.type === 'arrow' && ownEnd && !e.evt.ctrlKey) {
      const otherEnd = isEnd ? line.start : line.end
      target = findBindTarget(current, p, [line.id, otherEnd?.elementId], zoom)
    }
    useUiStore.getState().setBindTarget(target?.id ?? null)

    // Shift: snap a two-point line to 15° steps around its other end. Otherwise, the grid (when on).
    if (!target && e.evt.shiftKey && points.length === 2) {
      p = snapAngle(points[1 - index], p)
      e.target.position(p)
    } else if (!target && snapEnabled()) {
      p = snapPoint(p)
      e.target.position(p)
    }
    points[index] = p
    const binding = target ? { elementId: target.id } : null
    updateElement(line.id, {
      ...linePatchFromPoints(points),
      ...(ownEnd && (isEnd ? { end: binding } : { start: binding })),
    })
  }

  return (
    <Layer>
      <Transformer
        ref={transformerRef}
        name="control"
        flipEnabled={false}
        // One shape: free resize, Shift keeps the shape. Several: always keep the shape, so rotated ones don't
        // skew. Text: always, from the corners only, since resizing it changes the font size.
        // One image: keeps its shape so the picture isn't stretched, and Shift lets it stretch.
        keepRatio={selectedIds.length > 1 || singleText || singleImage}
        shiftBehavior={singleImage ? 'inverted' : 'default'}
        enabledAnchors={singleText ? CORNER_ANCHORS : ALL_ANCHORS}
        // Frames don't turn.
        rotateEnabled={!selected.some((el) => el.type === 'frame')}
        ignoreStroke
        // Handles sit just outside the shape, or right on its edges while snapping (so the edges land on the grid).
        padding={snapping ? 0 : 4}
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
        // When snapping, a dragged resize handle lands on the grid (positions here are on screen).
        // Otherwise the edge it moves lines up with other shapes' edges and centers, with guides (Ctrl: freely).
        anchorDragBoundFunc={(_old, pos, evt) => {
          const { camera } = useCameraStore.getState()
          if (snapEnabled()) {
            const snap = (screen: number, offset: number) => snapValue((screen - offset) / camera.zoom) * camera.zoom + offset
            return { x: snap(pos.x, camera.x), y: snap(pos.y, camera.y) }
          }
          const anchor = transformerRef.current?.getActiveAnchor() ?? ''
          // Turned shapes' edges aren't upright, so they don't line up this way.
          const turned = selected.some((el) => isBox(el) && el.rotation % 360 !== 0)
          if (anchor === 'rotater' || evt?.ctrlKey || evt?.metaKey || turned) {
            useUiStore.getState().setGuides([])
            return pos
          }
          // A handle's position is right on the edge it moves (its padding only shifts how it's drawn).
          // Side handles move one way only.
          const movesX = anchor.includes('left') || anchor.includes('right')
          const movesY = anchor.startsWith('top') || anchor.startsWith('bottom')
          const edge = { x: (pos.x - camera.x) / camera.zoom, y: (pos.y - camera.y) / camera.zoom }
          resizeTargetsRef.current ??= guideTargets(elements, new Set(selectedIds))
          const snapped = snapPointToShapes(edge, resizeTargetsRef.current, GUIDE_DISTANCE / camera.zoom, { x: movesX, y: movesY })
          useUiStore.getState().setGuides(snapped.guides)
          return { x: snapped.x * camera.zoom + camera.x, y: snapped.y * camera.zoom + camera.y }
        }}
        onTransform={onTransform}
        onTransformEnd={onTransformEnd}
      />

      {bindTarget && isBox(bindTarget) && (
        // Outline just outside the shape, turned with it.
        <Rect
          x={bindTarget.x + bindTarget.width / 2}
          y={bindTarget.y + bindTarget.height / 2}
          width={bindTarget.width + 12 / zoom}
          height={bindTarget.height + 12 / zoom}
          offsetX={(bindTarget.width + 12 / zoom) / 2}
          offsetY={(bindTarget.height + 12 / zoom) / 2}
          rotation={bindTarget.rotation}
          cornerRadius={8 / zoom}
          stroke={ACCENT}
          strokeWidth={3 / zoom}
          opacity={0.5}
          listening={false}
        />
      )}

      <FindHighlights zoom={zoom} />
      <GuideLines zoom={zoom} />

      {singleTable && <TableControls table={singleTable} zoom={zoom} />}

      <QuickConnect zoom={zoom} />

      {singleLinear &&
        linePointsOnBoard(singleLinear).map((p, i, all) => {
          // An elbow arrow's corners follow its ends, so only the ends get handles.
          const isElbowCorner = singleLinear.type === 'arrow' && singleLinear.elbow && i > 0 && i < all.length - 1
          return isElbowCorner ? null : (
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
            onDragMove={(e) => moveLineEnd(singleLinear, i, e)}
            onDragEnd={() => useUiStore.getState().setBindTarget(null)}
            onMouseEnter={(e) => setCanvasCursor(e, 'move')}
            onMouseLeave={(e) => setCanvasCursor(e, '')}
          />
          )
        })}

      {singleLinear?.type === 'arrow' && singleLinear.elbow && <ElbowHandles arrow={singleLinear} zoom={zoom} />}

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
