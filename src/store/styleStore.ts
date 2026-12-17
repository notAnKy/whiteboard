import { create } from 'zustand'
import { DEFAULT_STYLE, type ElementStyle, randomSeed } from '../lib/elements'
import { DEFAULT_FONT_SIZE } from '../lib/text'

/** The style new elements get: whatever was last picked in the style panel. */
export type CurrentStyle = ElementStyle & { fontSize: number }

type StyleStore = {
  style: CurrentStyle
  setStyle: (patch: Partial<CurrentStyle>) => void
}

export const useStyleStore = create<StyleStore>()((set) => ({
  style: { ...DEFAULT_STYLE, fontSize: DEFAULT_FONT_SIZE },
  setStyle: (patch) => set((s) => ({ style: { ...s.style, ...patch } })),
}))

/** The style fields for a new element: the current style, plus its own random seed. */
export function newElementStyle(): ElementStyle & { seed: number } {
  const { fontSize: _fontSize, ...style } = useStyleStore.getState().style
  return { ...style, seed: randomSeed() }
}

/** The font size for new text, shapes and sticky notes. */
export function currentFontSize(): number {
  return useStyleStore.getState().style.fontSize
}
