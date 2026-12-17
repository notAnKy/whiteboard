import { useEffect } from 'react'
import { isTypingTarget } from '../lib/dom'
import { TOOL_SHORTCUTS } from '../lib/tools'
import { useToolStore } from '../store/toolStore'

/** Letter and number keys pick tools; Q locks the tool; Escape goes back to Select. */
export function useToolShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTypingTarget(e.target)) return
      const { setTool, toggleLocked } = useToolStore.getState()
      const key = e.key.toLowerCase()

      if (key === 'escape') setTool('select')
      else if (key === 'q') toggleLocked()
      else if (key in TOOL_SHORTCUTS) setTool(TOOL_SHORTCUTS[key])
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
