import { create } from 'zustand'
import type { Tool } from '../lib/tools'

type ToolStore = {
  tool: Tool
  /** When locked, a drawing tool stays picked after you draw; otherwise it goes back to Select. */
  locked: boolean
  setTool: (tool: Tool) => void
  toggleLocked: () => void
}

export const useToolStore = create<ToolStore>()((set) => ({
  tool: 'select',
  locked: false,
  setTool: (tool) => set({ tool }),
  toggleLocked: () => set((s) => ({ locked: !s.locked })),
}))
