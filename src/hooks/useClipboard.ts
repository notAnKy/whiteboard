import { useEffect } from 'react'
import { copySelection, parseClipboard, pasteElements, pasteText } from '../lib/clipboard'
import { isTypingTarget } from '../lib/dom'
import { insertImages, isImageFile } from '../lib/images'
import { getBoardPointer } from '../lib/pointer'
import { useElementsStore } from '../store/elementsStore'

/**
 * Ctrl+C / Ctrl+X copy or cut the selection (it can be pasted in another tab of the app too).
 * Ctrl+V pastes, where the mouse is (or in the middle if the mouse isn't over the board):
 * - pictures and screenshots become images
 * - elements copied from the app come back as copies
 * - other text becomes a text element
 * In a text box, all three keys work on the text as usual.
 */
export function useClipboard() {
  useEffect(() => {
    const onCopy = (e: ClipboardEvent, cut: boolean) => {
      if (isTypingTarget(e.target) || !e.clipboardData) return
      const text = copySelection()
      if (!text) return
      e.preventDefault()
      e.clipboardData.setData('text/plain', text)
      if (cut) useElementsStore.getState().deleteSelected()
    }
    const handleCopy = (e: ClipboardEvent) => onCopy(e, false)
    const handleCut = (e: ClipboardEvent) => onCopy(e, true)

    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target) || !e.clipboardData) return
      const at = getBoardPointer() ?? undefined
      const images = [...e.clipboardData.files].filter(isImageFile)
      if (images.length > 0) {
        e.preventDefault()
        void insertImages(images, at)
        return
      }
      const text = e.clipboardData.getData('text/plain')
      if (!text) return
      e.preventDefault()
      const data = parseClipboard(text)
      if (data) pasteElements(data, at)
      else pasteText(text, at)
    }

    window.addEventListener('copy', handleCopy)
    window.addEventListener('cut', handleCut)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('copy', handleCopy)
      window.removeEventListener('cut', handleCut)
      window.removeEventListener('paste', onPaste)
    }
  }, [])
}
