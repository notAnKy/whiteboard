import type { ShapeType } from './elements'

export type DrawingTool = ShapeType | 'line'
export type Tool = 'hand' | 'select' | DrawingTool

export function isDrawingTool(tool: Tool): tool is DrawingTool {
  return tool !== 'hand' && tool !== 'select'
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
  l: 'line',
  '5': 'line',
}
