import { create } from 'zustand'
import { type Arrowhead, DEFAULT_STYLE, type ElementStyle, randomSeed } from '../lib/elements'
import { DEFAULT_FONT_SIZE } from '../lib/text'

/** How new arrows look: their ends, and whether they go in right angles. */
export type ArrowStyle = { startArrowhead: Arrowhead | null; endArrowhead: Arrowhead | null; elbow: boolean }

export const DEFAULT_ARROW_STYLE: ArrowStyle = { startArrowhead: null, endArrowhead: 'arrow', elbow: false }

/** The style new elements get: whatever was last picked in the style panel. */
export type CurrentStyle = ElementStyle & ArrowStyle & { fontSize: number }

type StyleStore = {
  style: CurrentStyle
  setStyle: (patch: Partial<CurrentStyle>) => void
}

export const useStyleStore = create<StyleStore>()((set) => ({
  style: { ...DEFAULT_STYLE, ...DEFAULT_ARROW_STYLE, fontSize: DEFAULT_FONT_SIZE },
  setStyle: (patch) => set((s) => ({ style: { ...s.style, ...patch } })),
}))

/**
 * The fields every new element starts with: the current style, its own random seed for the
 * hand-drawn look, and no groups.
 */
export function newElementDefaults(): ElementStyle & { seed: number; groupIds: string[] } {
  const { strokeColor, fillColor, strokeWidth, strokeStyle, fillStyle, roughness, opacity } = useStyleStore.getState().style
  return { strokeColor, fillColor, strokeWidth, strokeStyle, fillStyle, roughness, opacity, seed: randomSeed(), groupIds: [] }
}

/** The arrowheads and arrow type for a new arrow. */
export function currentArrowStyle(): ArrowStyle {
  const { startArrowhead, endArrowhead, elbow } = useStyleStore.getState().style
  return { startArrowhead, endArrowhead, elbow }
}

/** The font size for new text, shapes and sticky notes. */
export function currentFontSize(): number {
  return useStyleStore.getState().style.fontSize
}
