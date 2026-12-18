import type { PathShapeType } from './elements'

/** Tools that make an element by dragging. */
export type DrawingTool = 'rectangle' | 'diamond' | 'ellipse' | 'sticky' | 'table' | 'arrow' | 'line' | 'pen' | 'frame' | PathShapeType
export type Tool = 'hand' | 'select' | 'text' | 'eraser' | 'laser' | DrawingTool

export function isDrawingTool(tool: Tool): tool is DrawingTool {
  return tool !== 'hand' && tool !== 'select' && tool !== 'text' && tool !== 'eraser' && tool !== 'laser'
}

/** Single-key shortcuts that pick a tool (lowercase keys). */
export const TOOL_SHORTCUTS: Record<string, Tool> = {
  h: 'hand',
  v: 'select',
  '1': 'select',
  r: 'rectangle',
  '2': 'rectangle',
  d: 'diamond',
  '3': 'diamond',
  o: 'ellipse',
  '4': 'ellipse',
  a: 'arrow',
  '5': 'arrow',
  l: 'line',
  '6': 'line',
  t: 'text',
  '7': 'text',
  s: 'sticky',
  '8': 'sticky',
  b: 'table',
  f: 'frame',
  p: 'pen',
  '9': 'pen',
  e: 'eraser',
  k: 'laser',
  '0': 'eraser',
}
