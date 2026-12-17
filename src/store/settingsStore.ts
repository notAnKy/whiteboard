import { create } from 'zustand'

/** Preferences kept in this browser between visits (not part of the board). */
type Settings = {
  /** Drawing, moving and resizing land on the dot grid. */
  snapToGrid: boolean
}

const KEY = 'whiteboard-settings'

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    return { snapToGrid: saved.snapToGrid === true }
  } catch {
    return { snapToGrid: false }
  }
}

type SettingsStore = Settings & { toggleSnapToGrid: () => void }

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  ...load(),
  toggleSnapToGrid: () => {
    set({ snapToGrid: !get().snapToGrid })
    try {
      localStorage.setItem(KEY, JSON.stringify({ snapToGrid: get().snapToGrid }))
    } catch {
      // Storage turned off: the setting just won't be remembered.
    }
  },
}))
