import type Konva from 'konva'
import { type PointerEvent, type RefObject, useRef } from 'react'
import { editOrCreateTextAt } from '../lib/actions'
import { screenToWorld } from '../lib/camera'
import { localPoint } from '../lib/dom'
import { hitTest } from '../lib/hitTest'
import { useCameraStore } from '../store/cameraStore'
import { useToolStore } from '../store/toolStore'

/**
 * The Text tool: click to type. Clicking a shape or text edits its text instead.
 * Acts on release, not press: the press's own focus change would otherwise close the new editor at once.
 */
export function useTextTool(stageRef: RefObject<Konva.Stage | null>) {
  const pressRef = useRef<number | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button === 0 && useToolStore.getState().tool === 'text') pressRef.current = e.pointerId
  }

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (pressRef.current !== e.pointerId) return
    pressRef.current = null
    const { tool, locked, setTool } = useToolStore.getState()
    if (tool !== 'text') return

    const screen = localPoint(e)
    const hit = hitTest(stageRef.current, screen)
    if (hit?.kind === 'control') return
    editOrCreateTextAt(screenToWorld(useCameraStore.getState().camera, screen), hit?.id ?? null)
    if (!locked) setTool('select')
  }

  return { onPointerDown, onPointerUp }
}
