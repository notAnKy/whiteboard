import { type DragEvent, type RefObject, useEffect, useState } from 'react'
import { isTypingTarget } from '../lib/dom'
import { isBoardFile, openBoardFile } from '../lib/fileActions'
import type { FileHandle } from '../store/fileStore'
import { insertImages, openImagePicker } from '../lib/images'
import { setBoardPointer } from '../lib/pointer'

function hasFiles(e: DragEvent) {
  return e.dataTransfer.types.includes('Files')
}

/**
 * Ways to put pictures on the board (pasting is in useClipboard):
 * - Dropping picture files on the board puts them where they're dropped (dropping a .board file opens it)
 * - The I key opens the file picker
 *
 * Also keeps track of where the mouse is over the board, which is where pasted things go.
 *
 * Returns handlers for the canvas div, and whether files are being dragged over it (to show a hint).
 */
export function useImageInput(containerRef: RefObject<HTMLDivElement | null>) {
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const toLocal = (e: { clientX: number; clientY: number }) => {
      const rect = container.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    const onPointerMove = (e: PointerEvent) => setBoardPointer(toLocal(e))
    const onPointerLeave = () => setBoardPointer(null)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTypingTarget(e.target)) return
      if (e.key.toLowerCase() === 'i') openImagePicker()
    }

    // A file dropped next to the board (on the toolbar, say) would make the browser open it in
    // this tab, leaving the board. Ignore those drops instead.
    const blockFileDrop = (e: globalThis.DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      if (!container.contains(e.target as Node)) e.dataTransfer.dropEffect = 'none'
    }

    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('dragover', blockFileDrop)
    window.addEventListener('drop', blockFileDrop)
    return () => {
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('dragover', blockFileDrop)
      window.removeEventListener('drop', blockFileDrop)
    }
  }, [containerRef])

  const handlers = {
    onDragOver: (e: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(e)) return
      // Needed for the browser to allow dropping here (instead of opening the file in the tab).
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      setDragging(true)
    },
    onDragLeave: (e: DragEvent<HTMLDivElement>) => {
      // Moving onto a child element fires a leave too; only count leaving the board itself.
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
    },
    onDrop: (e: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      setDragging(false)
      const boardItem = [...e.dataTransfer.items].find((item) => item.kind === 'file' && isBoardFile(item.getAsFile()))
      if (boardItem) {
        const file = boardItem.getAsFile() as File
        // Chrome and Edge can hand over the file itself, so Ctrl+S can save back into it. It has to
        // be asked for now, during the drop.
        const getHandle = (boardItem as DataTransferItem & { getAsFileSystemHandle?: () => Promise<unknown> })
          .getAsFileSystemHandle
        const handlePromise = getHandle ? getHandle.call(boardItem).catch(() => null) : Promise.resolve(null)
        void handlePromise.then((handle) => {
          const fileHandle = handle && (handle as { kind?: string }).kind === 'file' ? (handle as FileHandle) : null
          return openBoardFile(file, fileHandle)
        })
        return
      }
      const rect = e.currentTarget.getBoundingClientRect()
      void insertImages([...e.dataTransfer.files], { x: e.clientX - rect.left, y: e.clientY - rect.top })
    },
  }

  return { dragging, handlers }
}
