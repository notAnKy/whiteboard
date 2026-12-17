import type Konva from 'konva'
import type { Point } from './camera'

/** What's under a point: an element (by id), an editing control such as a resize handle, or nothing. */
export type Hit = { kind: 'element'; id: string } | { kind: 'control' } | null

/**
 * Ask Konva which shape is drawn at `screen` (pixels inside the canvas), then walk up to the
 * Group named "element" (one board element) or a node named "control" (a handle).
 */
export function hitTest(stage: Konva.Stage | null, screen: Point): Hit {
  let node: Konva.Node | null = stage?.getIntersection(screen) ?? null
  while (node && node !== stage) {
    if (node.hasName('control')) return { kind: 'control' }
    if (node.hasName('element')) return { kind: 'element', id: node.id() }
    node = node.getParent()
  }
  return null
}
