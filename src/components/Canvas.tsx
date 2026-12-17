import { Layer, Stage } from 'react-konva'
import { useWindowSize } from '../hooks/useWindowSize'

/**
 * The drawing surface. A Konva Stage is a <canvas> that covers the whole window.
 * Shapes will live inside the Layer; pan and zoom come in Phase 2.
 */
export function Canvas() {
  const { width, height } = useWindowSize()

  return (
    <Stage width={width} height={height} className="absolute inset-0 bg-white">
      <Layer />
    </Stage>
  )
}
