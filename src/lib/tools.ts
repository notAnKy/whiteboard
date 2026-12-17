/** Tools that make an element by dragging out its size. */
export type DrawingTool = 'rectangle' | 'diamond' | 'ellipse' | 'sticky' | 'line'
export type Tool = 'hand' | 'select' | 'text' | DrawingTool

export function isDrawingTool(tool: Tool): tool is DrawingTool {
  return tool !== 'hand' && tool !== 'select' && tool !== 'text'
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
  t: 'text',
  '6': 'text',
  s: 'sticky',
  '7': 'sticky',
}
