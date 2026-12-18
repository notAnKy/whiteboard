import { useEffect, useRef } from 'react'
import { useWindowSize } from '../hooks/useWindowSize'
import { worldToScreen } from '../lib/camera'
import { laser, laserHide, onLaserChange, pruneLaser, TRAIL_MS } from '../lib/laser'
import { useCameraStore } from '../store/cameraStore'
import { useToolStore } from '../store/toolStore'

const RED = '#ff2d2d'
/** The trail's width where it's newest, in screen pixels (it thins as it fades). */
const WIDTH = 5

/**
 * Draws the laser pointer (see lib/laser): a glowing red trail that fades out, and a red dot
 * where the pointer is. A see-through canvas over the board that clicks pass through; it only
 * redraws while there's something to show.
 */
export function LaserOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useWindowSize()
  const tool = useToolStore((s) => s.tool)

  // Picking another tool takes the dot away.
  useEffect(() => {
    if (tool !== 'laser') laserHide()
  }, [tool])

  useEffect(() => {
    let frame = 0
    const draw = () => {
      frame = 0
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      const now = performance.now()
      const trail = pruneLaser(now)
      const ratio = window.devicePixelRatio || 1
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const { camera } = useCameraStore.getState()

      ctx.lineCap = 'round'
      ctx.shadowColor = RED
      ctx.shadowBlur = 10
      for (const stroke of laser.strokes) {
        for (let i = 1; i < stroke.length; i++) {
          // Older bits are fainter and thinner.
          const fade = Math.max(0, 1 - (now - stroke[i].t) / TRAIL_MS)
          const a = worldToScreen(camera, stroke[i - 1])
          const b = worldToScreen(camera, stroke[i])
          ctx.strokeStyle = `rgba(255, 45, 45, ${fade})`
          ctx.lineWidth = 1 + (WIDTH - 1) * fade
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }
      if (laser.pointer) {
        const p = worldToScreen(camera, laser.pointer)
        ctx.fillStyle = RED
        ctx.beginPath()
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.shadowBlur = 0
      // Keep going while the trail is fading.
      if (trail) frame = requestAnimationFrame(draw)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const stop = onLaserChange(schedule)
    // Redraw when the board scrolls or zooms, so the trail and dot stay in place.
    const unsubscribe = useCameraStore.subscribe(schedule)
    return () => {
      stop()
      unsubscribe()
      cancelAnimationFrame(frame)
    }
  }, [])

  const ratio = window.devicePixelRatio || 1
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0"
      width={Math.round(width * ratio)}
      height={Math.round(height * ratio)}
      style={{ width, height }}
    />
  )
}
