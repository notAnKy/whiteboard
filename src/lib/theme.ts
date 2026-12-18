import { useEffect, useState } from 'react'
import { useSettingsStore } from '../store/settingsStore'

/** Color for selection boxes, handles and other editing controls drawn on the canvas. */
export const ACCENT = '#6366f1'

/** The board's background in each theme (the grid and the interface use the same). */
export const BOARD_BACKGROUND = { light: '#ffffff', dark: '#1c1c1f' }

const systemQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

/** Whether the app is dark right now: the setting, or (for "system") the computer's or phone's setting. */
export function useDarkMode(): boolean {
  const theme = useSettingsStore((s) => s.theme)
  const [systemDark, setSystemDark] = useState(() => systemQuery().matches)
  useEffect(() => {
    const query = systemQuery()
    const onChange = () => setSystemDark(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return theme === 'dark' || (theme === 'system' && systemDark)
}

/** Alt + Shift + D: switch between light and dark (from whatever is showing now). */
export function toggleTheme() {
  const { theme, setTheme } = useSettingsStore.getState()
  const darkNow = theme === 'dark' || (theme === 'system' && systemQuery().matches)
  setTheme(darkNow ? 'light' : 'dark')
}

type Rgba = { r: number; g: number; b: number; a: number }

function parseColor(color: string): Rgba | null {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 }
  }
  const rgb = color.trim().match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i)
  if (rgb) return { r: +rgb[1], g: +rgb[2], b: +rgb[3], a: rgb[4] === undefined ? 1 : +rgb[4] }
  return null
}

function toHsl({ r, g, b }: Rgba): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [h * 60, s, l]
}

function fromHsl(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)) as [number, number, number]
}

/** A color a little darker (same hue), so a bright sticky note doesn't glare on the dark board. */
export function dimColor(color: string, amount = 0.12): string {
  const rgba = parseColor(color)
  if (!rgba) return color
  const [h, s, l] = toHsl(rgba)
  const [r, g, b] = fromHsl(h, s, Math.max(0, l - amount))
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const cache = new Map<string, string>()

/**
 * How a drawing color is shown in dark mode: light and dark swap but the hue stays (black ink
 * becomes light grey, a pale blue fill becomes a deep blue, red stays red). Only the display
 * changes: the board keeps the colors you picked, and files, links and exports use those.
 */
export function displayColor(color: string, dark: boolean): string {
  if (!dark || color === 'transparent') return color
  const cached = cache.get(color)
  if (cached) return cached
  const rgba = parseColor(color)
  if (!rgba || rgba.a === 0) return color
  const [h, s, l] = toHsl(rgba)
  // Not a plain flip: very pale fills stay a little above the dark background, so they still show.
  const [r, g, b] = fromHsl(h, s, 0.12 + (1 - l) * 0.8)
  const out = rgba.a < 1 ? `rgba(${r}, ${g}, ${b}, ${rgba.a})` : `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
  cache.set(color, out)
  return out
}
