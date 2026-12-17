import { useEffect } from 'react'
import { useElementsStore } from '../store/elementsStore'
import { hasUnsavedChanges, useFileStore } from '../store/fileStore'

const APP_NAME = 'Whiteboard'

/** The tab title shows the board's file, with a dot while it has unsaved changes: "• plan.board — Whiteboard". */
export function useDocumentTitle() {
  const name = useFileStore((s) => s.name)
  const savedElements = useFileStore((s) => s.savedElements)
  const unsaved = useElementsStore((s) => hasUnsavedChanges(s.elements, savedElements))

  useEffect(() => {
    document.title = name ? `${unsaved ? '• ' : ''}${name} — ${APP_NAME}` : APP_NAME
  }, [name, unsaved])
}
