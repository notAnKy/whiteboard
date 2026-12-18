import { useEffect } from 'react'
import { pickTool } from '../lib/actions'
import { cameraToFit } from '../lib/camera'
import { duplicateSelection } from '../lib/clipboard'
import { isTypingTarget } from '../lib/dom'
import { GRID_SIZE, snapEnabled } from '../lib/grid'
import { type Alignment, alignSelection } from '../lib/align'
import { openBoardPicker, saveBoard, saveBoardAs } from '../lib/fileActions'
import { groupSelection, ungroupSelection } from '../lib/groups'
import { type Direction, quickCreate } from '../lib/quickConnect'
import { type BoardElement, getElementBounds, isShape, unionBoxes } from '../lib/elements'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useSettingsStore } from '../store/settingsStore'
import { redo, undo } from '../store/historyStore'
import { useUiStore } from '../store/uiStore'
import { toggleTheme } from '../lib/theme'
import { lockSelection } from '../lib/lock'
import { stepFrame } from '../lib/frameNavigation'

/** Ctrl + Shift + arrow key: line up the selection on that side. */
const ALIGN_KEYS: Record<string, Alignment> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'top',
  ArrowDown: 'bottom',
}

/** Ctrl + arrow key: add a connected shape on that side (quick connect). */
const CONNECT_KEYS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** Zoom and scroll so these elements fill the window (zooming in no further than `maxZoom`). */
function zoomToElements(elements: BoardElement[], maxZoom: number) {
  const box = unionBoxes(elements.map(getElementBounds))
  if (box) useCameraStore.getState().setCamera(cameraToFit(box, maxZoom))
}

/**
 * Editing keys (copy, cut and paste are in useClipboard):
 * - Ctrl + Z: undo. Ctrl + Shift + Z or Ctrl + Y: redo
 * - Delete / Backspace: delete the selection
 * - Ctrl + A: select everything. Ctrl + D: duplicate the selection
 * - Ctrl + G: group the selection. Ctrl + Shift + G: ungroup
 * - Ctrl + Shift + arrow key: align the selection left, right, top or bottom
 * - Ctrl + arrow key: add a connected shape on that side of the selected shape (quick connect)
 * - Ctrl + ': snap to the grid on/off
 * - Alt + Shift + D: dark mode on/off
 * - Ctrl + ] / Ctrl + [: bring forward / send backward (with Shift: to the front / back)
 * - Shift + 1: zoom to fit everything. Shift + 2: zoom to the selection
 * - Arrow keys: nudge the selection 1px (Shift: 10px; one grid step when snapping to the grid)
 * - Enter: type into the selected shape or text (for a table, into the cell last clicked; for a line, its middle label)
 * - Esc: drop the selection. ?: show all shortcuts
 * - Ctrl + S: save into the board's file (even while typing). Ctrl + Shift + S: save as a new file
 * - Ctrl + F: find text on the board
 * - Page Down / Page Up: go to the next / previous frame
 * - Ctrl + Shift + L: lock the selection (click a locked element to unlock it)
 * - Ctrl + O: open a file. Ctrl + Shift + E: export an image
 */
export function useEditShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // A question is showing: its buttons get the keys.
      if (useUiStore.getState().confirm) return
      const ctrl = e.ctrlKey || e.metaKey
      // Saving works from anywhere, so the browser's own "save page" never shows up.
      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void (e.shiftKey ? saveBoardAs() : saveBoard())
        return
      }
      // Find works from anywhere too (instead of the browser's own find, which can't see the board).
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        const input = document.querySelector<HTMLInputElement>('[aria-label="Find on board"]')
        if (input) input.select()
        else useUiStore.getState().setFindOpen(true)
        return
      }
      if (isTypingTarget(e.target)) return
      const store = useElementsStore.getState()
      const hasSelection = store.selectedIds.length > 0

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase()
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault()
          undo()
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault()
          redo()
        } else if (key === 'a') {
          e.preventDefault() // stop the browser selecting the page's text
          pickTool('select')
          store.selectAll()
        } else if (key === 'o') {
          e.preventDefault()
          void openBoardPicker()
        } else if (key === 'e' && e.shiftKey) {
          e.preventDefault()
          useUiStore.getState().setExportOpen(true)
        } else if (e.shiftKey && e.key in ALIGN_KEYS) {
          e.preventDefault()
          alignSelection(ALIGN_KEYS[e.key])
        } else if (e.key in CONNECT_KEYS && store.selectedIds.length === 1) {
          e.preventDefault()
          quickCreate(store.selectedIds[0], CONNECT_KEYS[e.key])
        } else if (e.key === "'") {
          e.preventDefault()
          useSettingsStore.getState().toggleSnapToGrid()
        } else if (key === 'l' && e.shiftKey) {
          e.preventDefault()
          lockSelection()
        } else if (key === 'g') {
          e.preventDefault()
          if (e.shiftKey) ungroupSelection()
          else groupSelection()
        } else if (key === 'd') {
          e.preventDefault() // stop the browser's bookmark dialog
          duplicateSelection()
        } else if ((e.code === 'BracketRight' || e.code === 'BracketLeft') && hasSelection) {
          e.preventDefault()
          const up = e.code === 'BracketRight'
          store.reorderSelected(e.shiftKey ? (up ? 'front' : 'back') : up ? 'forward' : 'backward')
        }
        return
      }
      // Frames, like slides.
      if (e.key === 'PageDown' || e.key === 'PageUp') {
        e.preventDefault()
        stepFrame(e.key === 'PageDown' ? 1 : -1)
        return
      }
      if (e.altKey && e.shiftKey && e.code === 'KeyD') {
        e.preventDefault()
        toggleTheme()
        return
      }
      if (e.altKey) return

      // Shift + 1 / Shift + 2, by key position so it works on any keyboard layout.
      if (e.shiftKey && e.code === 'Digit1') {
        e.preventDefault()
        zoomToElements(store.elements, 1)
        return
      }
      if (e.shiftKey && e.code === 'Digit2') {
        e.preventDefault()
        zoomToElements(store.elements.filter((el) => store.selectedIds.includes(el.id)), 2)
        return
      }
      if (e.key === '?') {
        useUiStore.getState().setHelpOpen(!useUiStore.getState().helpOpen)
        return
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (hasSelection) {
          e.preventDefault()
          store.deleteSelected()
        }
      } else if (e.key === 'Escape') {
        store.clearSelection()
        useUiStore.getState().setHelpOpen(false)
        useUiStore.getState().setExportOpen(false)
      } else if (e.key === 'Enter' && store.selectedIds.length === 1) {
        const selected = store.elements.find((el) => el.id === store.selectedIds[0])
        if (selected && isShape(selected)) {
          e.preventDefault() // don't type the Enter into the editor that's about to open
          store.startEditing(selected.id)
        } else if (selected?.type === 'line' || selected?.type === 'arrow') {
          e.preventDefault()
          store.startEditing(selected.id, undefined, 'middle')
        } else if (selected?.type === 'table') {
          e.preventDefault()
          const active = useUiStore.getState().tableCell
          const inRange = active?.tableId === selected.id && active.row < selected.rows.length && active.col < selected.columns.length
          store.startEditing(selected.id, inRange ? { row: active.row, col: active.col } : undefined)
        }
      } else if (e.key in ARROWS && hasSelection) {
        e.preventDefault()
        const step = snapEnabled() ? GRID_SIZE : e.shiftKey ? 10 : 1
        const [dx, dy] = ARROWS[e.key]
        store.moveSelected(dx * step, dy * step)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
