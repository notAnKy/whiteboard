import { type DragEvent, type RefObject, useEffect, useRef, useState } from 'react'
import type { Point } from '../lib/camera'
import { isTypingTarget } from '../lib/dom'
import { insertImages, isImageFile, openImagePicker } from '../lib/images'

function hasFiles(e: DragEvent) {
  return e.dataTransfer.types.includes('Files')
}

/**
 * Ways to put pictures on the board:
 * - Ctrl+V pastes a copied picture or screenshot where the mouse is (or in the middle if the mouse isn't over the board)
 * - Dropping picture files on the board puts them where they're dropped
 * - The I key opens the file picker
 *
 * Returns handlers for the canvas div, and whether files are being dragged over it (to show a hint).
 */
export function useImageInput(containerRef: RefObject<HTMLDivElement | null>) {
  const [dragging, setDragging] = useState(false)
  /** Where the mouse last was over the board, in the board div's pixels. */
  const pointerRef = useRef<Point | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const toLocal = (e: { clientX: number; clientY: number }) => {
      const rect = container.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = toLocal(e)
    }
    const onPointerLeave = () => {
      pointerRef.current = null
    }

    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target) || !e.clipboardData) return
      const files = [...e.clipboardData.files].filter(isImageFile)
      if (files.length === 0) return
      e.preventDefault()
      void insertImages(files, pointerRef.current ?? undefined)
    }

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
    window.addEventListener('paste', onPaste)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('dragover', blockFileDrop)
    window.addEventListener('drop', blockFileDrop)
    return () => {
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('paste', onPaste)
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
      const rect = e.currentTarget.getBoundingClientRect()
      void insertImages([...e.dataTransfer.files], { x: e.clientX - rect.left, y: e.clientY - rect.top })
    },
  }

  return { dragging, handlers }
}
