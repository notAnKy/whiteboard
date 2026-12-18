import { create } from 'zustand'
import { type BoardElement, selectableIds } from '../lib/elements'
import { useElementsStore } from './elementsStore'
import { useUiStore } from './uiStore'

/** A saved state of the board: what's on it. */
type Snapshot = { elements: BoardElement[] }

/** How many steps back you can go. */
const LIMIT = 100
/** Changes made within this long of each other (and not during a drag) become one step, e.g. holding an arrow key. */
const MERGE_MS = 300

type HistoryStore = {
  /** Earlier states, oldest first. */
  past: Snapshot[]
  /** States you went back from, most recent last. */
  future: Snapshot[]
}

export const useHistoryStore = create<HistoryStore>()(() => ({ past: [], future: [] }))

/** The board as of the last step saved. Changes since then become the next step. */
let committed: Snapshot = { elements: [] }
let timer: ReturnType<typeof setTimeout> | undefined
/** True while undo/redo puts a saved state back, so that doesn't count as a new change. */
let restoring = false
/** True while a mouse button, pen or finger is down: a drag is one step, saved when it ends. */
let pointerDown = false

/**
 * Save the changes made since the last step as a new step. Nothing happens mid-drag or while
 * typing (that's saved when it ends), or if nothing changed.
 */
export function commitHistory() {
  clearTimeout(timer)
  const { elements, editingId } = useElementsStore.getState()
  if (pointerDown || editingId) return
  if (sameElements(elements, committed.elements)) return
  useHistoryStore.setState(({ past }) => ({ past: [...past, committed].slice(-LIMIT), future: [] }))
  committed = { elements }
}

/** Same elements in the same order (elements are never changed in place, so comparing objects is enough). */
function sameElements(a: BoardElement[], b: BoardElement[]): boolean {
  return a.length === b.length && a.every((el, i) => el === b[i])
}

function scheduleCommit() {
  clearTimeout(timer)
  timer = setTimeout(commitHistory, MERGE_MS)
}

/**
 * What to select after going from `from` to `to`: the elements that undo/redo just changed or
 * brought back, so you can see what happened (undoing a move keeps the moved shape selected;
 * undoing a delete selects what came back). Arrows that only followed a changed shape are left out.
 */
function changedIds(from: BoardElement[], to: BoardElement[]): string[] {
  const before = new Map(from.map((el) => [el.id, el]))
  const changed = to.filter((el) => before.get(el.id) !== el)
  const ids = new Set(changed.map((el) => el.id))
  return changed
    .filter((el) => {
      if (el.type !== 'arrow') return true
      const followed = (el.start && ids.has(el.start.elementId)) || (el.end && ids.has(el.end.elementId))
      return !followed || changed.every((c) => c.type === 'arrow')
    })
    .map((el) => el.id)
}

function restore(snapshot: Snapshot) {
  restoring = true
  useElementsStore.setState((s) => ({
    elements: snapshot.elements,
    selectedIds: selectableIds(snapshot.elements, changedIds(s.elements, snapshot.elements)),
    editingId: null,
    editingCell: null,
    editingLabel: null,
  }))
  useUiStore.setState({ bindTargetId: null, erasingIds: [] })
  restoring = false
  committed = snapshot
}

export function undo() {
  if (pointerDown || useElementsStore.getState().editingId) return
  commitHistory() // the latest change becomes a step first, so it's the one undone
  const { past, future } = useHistoryStore.getState()
  const previous = past.at(-1)
  if (!previous) return
  useHistoryStore.setState({ past: past.slice(0, -1), future: [...future, committed] })
  restore(previous)
}

export function redo() {
  if (pointerDown || useElementsStore.getState().editingId) return
  commitHistory() // a new change since the last undo ends the redo chain
  const { past, future } = useHistoryStore.getState()
  const next = future.at(-1)
  if (!next) return
  useHistoryStore.setState({ past: [...past, committed], future: future.slice(0, -1) })
  restore(next)
}

/** Start over with the board as it is now as the first state (used when a board is opened). */
export function resetHistory() {
  clearTimeout(timer)
  committed = { elements: useElementsStore.getState().elements }
  useHistoryStore.setState({ past: [], future: [] })
}

/**
 * Start recording steps. Every change to the elements is noticed here, so no tool has to remember
 * to save a step: a drag, resize or typing session becomes one step when it ends; other changes
 * (keys, style panel) become a step shortly after they stop. Returns a function that stops recording.
 */
export function startHistory(): () => void {
  resetHistory()
  const unsubscribe = useElementsStore.subscribe((state, prev) => {
    if (restoring) return
    // Elements changed, or typing just finished: save a step soon.
    if (state.elements !== prev.elements || (prev.editingId && !state.editingId)) scheduleCommit()
  })
  const onDown = () => {
    pointerDown = true
  }
  const onUp = () => {
    pointerDown = false
    // After the tools have handled the release.
    setTimeout(commitHistory, 0)
  }
  // A release outside the window never arrives here. Moving with no button pressed, or leaving the
  // window, means the press is over, so steps don't stay on hold.
  const onMove = (e: PointerEvent) => {
    if (pointerDown && e.buttons === 0) onUp()
  }
  const onBlur = () => {
    if (pointerDown) onUp()
  }
  window.addEventListener('pointerdown', onDown, true)
  window.addEventListener('pointerup', onUp, true)
  window.addEventListener('pointercancel', onUp, true)
  window.addEventListener('pointermove', onMove, true)
  window.addEventListener('blur', onBlur)
  return () => {
    unsubscribe()
    clearTimeout(timer)
    window.removeEventListener('pointerdown', onDown, true)
    window.removeEventListener('pointerup', onUp, true)
    window.removeEventListener('pointercancel', onUp, true)
    window.removeEventListener('pointermove', onMove, true)
    window.removeEventListener('blur', onBlur)
  }
}
