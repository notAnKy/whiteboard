import { useEffect } from 'react'
import { pickTool } from '../lib/actions'
import { isTypingTarget } from '../lib/dom'
import { useElementsStore } from '../store/elementsStore'

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/**
 * Editing keys:
 * - Delete / Backspace: delete the selection
 * - Ctrl + A: select everything
 * - Arrow keys: nudge the selection 1px (Shift: 10px)
 * - Esc: drop the selection
 */
export function useEditShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return
      const store = useElementsStore.getState()
      const hasSelection = store.selectedIds.length > 0

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault() // stop the browser selecting the page's text
        pickTool('select')
        store.selectAll()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (hasSelection) {
          e.preventDefault()
          store.deleteSelected()
        }
      } else if (e.key === 'Escape') {
        store.clearSelection()
      } else if (e.key in ARROWS && hasSelection) {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        const [dx, dy] = ARROWS[e.key]
        store.moveSelected(dx * step, dy * step)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
