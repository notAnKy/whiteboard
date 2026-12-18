import type { Camera } from '../lib/camera'
import { GRID_SIZE } from '../lib/grid'
import { useDarkMode } from '../lib/theme'
import { useSettingsStore } from '../store/settingsStore'
/** Dots closer than this on screen get thinned out, so zooming out doesn't turn the grid into noise. */
const MIN_SCREEN_GAP = 12

/**
 * A dot grid that moves and scales with the board. The dots are a little darker while snapping to the grid.
 * Drawn with CSS instead of on the canvas, so it costs almost nothing however far you zoom out.
 */
export function GridBackground({ camera }: { camera: Camera }) {
  const snapping = useSettingsStore((s) => s.snapToGrid)
  const dark = useDarkMode()
  const dot = dark ? (snapping ? '#62626b' : '#3a3a41') : snapping ? '#a1a1aa' : '#d4d4d8'
  let worldGap = GRID_SIZE
  while (worldGap * camera.zoom < MIN_SCREEN_GAP) worldGap *= 2
  const gap = worldGap * camera.zoom

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: `radial-gradient(circle, ${dot} 1px, transparent 1.5px)`,
        backgroundSize: `${gap}px ${gap}px`,
        // Each dot is drawn in the middle of its tile; shift by half a tile so dots sit on whole grid positions.
        backgroundPosition: `${camera.x - gap / 2}px ${camera.y - gap / 2}px`,
      }}
    />
  )
}
