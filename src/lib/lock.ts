import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'
import { isLocked } from './elements'

/** Lock what's selected (Ctrl + Shift + L), and say how to get it back. */
export function lockSelection() {
  const count = useElementsStore.getState().lockSelected()
  if (count) useUiStore.getState().showToast(`${count === 1 ? 'Locked' : `${count} things locked`}. Click ${count === 1 ? 'it' : 'one'} to unlock.`)
}

/** Unlock everything on the board (from the menu), and select it all. */
export function unlockAll() {
  const ids = useElementsStore.getState().elements.filter(isLocked).map((el) => el.id)
  if (!ids.length) return
  useElementsStore.getState().unlock(ids)
  useUiStore.getState().showToast(`${ids.length === 1 ? '1 thing' : `${ids.length} things`} unlocked`)
}
