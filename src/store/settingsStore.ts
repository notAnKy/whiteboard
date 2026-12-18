import { create } from 'zustand'

/** Light, dark, or whatever the computer or phone is set to. */
export type ThemeSetting = 'light' | 'dark' | 'system'

/** Preferences kept in this browser between visits (not part of the board). */
type Settings = {
  /** Drawing, moving and resizing land on the dot grid. */
  snapToGrid: boolean
  theme: ThemeSetting
}

const KEY = 'whiteboard-settings'

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    const theme = saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system'
    return { snapToGrid: saved.snapToGrid === true, theme }
  } catch {
    return { snapToGrid: false, theme: 'system' }
  }
}

type SettingsStore = Settings & {
  toggleSnapToGrid: () => void
  setTheme: (theme: ThemeSetting) => void
}

export const useSettingsStore = create<SettingsStore>()((set, get) => {
  const save = () => {
    try {
      const { snapToGrid, theme } = get()
      localStorage.setItem(KEY, JSON.stringify({ snapToGrid, theme }))
    } catch {
      // Storage turned off: the setting just won't be remembered.
    }
  }
  return {
    ...load(),
    toggleSnapToGrid: () => {
      set({ snapToGrid: !get().snapToGrid })
      save()
    },
    setTheme: (theme) => {
      set({ theme })
      save()
    },
  }
})
