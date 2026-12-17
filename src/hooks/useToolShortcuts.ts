import { useEffect } from 'react'
import { pickTool } from '../lib/actions'
import { isTypingTarget } from '../lib/dom'
import { TOOL_SHORTCUTS } from '../lib/tools'
import { useToolStore } from '../store/toolStore'
import { useUiStore } from '../store/uiStore'

/** Letter and number keys pick tools; Q locks the tool; Escape goes back to Select. */
export function useToolShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTypingTarget(e.target)) return
      if (useUiStore.getState().confirm) return
      const key = e.key.toLowerCase()

      if (key === 'escape') pickTool('select')
      else if (key === 'q') useToolStore.getState().toggleLocked()
      else if (key in TOOL_SHORTCUTS) pickTool(TOOL_SHORTCUTS[key])
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
