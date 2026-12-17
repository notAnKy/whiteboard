import { useElementsStore } from '../store/elementsStore'
import { useToolStore } from '../store/toolStore'
import { isDrawingTool, type Tool } from './tools'

/** Pick a tool from the toolbar or keyboard. Picking a drawing tool drops the current selection. */
export function pickTool(tool: Tool) {
  useToolStore.getState().setTool(tool)
  if (isDrawingTool(tool)) useElementsStore.getState().clearSelection()
}
