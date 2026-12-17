import { useEffect, useState } from 'react'
import { useFilesStore } from '../store/filesStore'

/** Loaded pictures by file id, shared by every image element that shows the same file. */
const cache = new Map<string, HTMLImageElement>()

function getImage(fileId: string, dataURL: string): HTMLImageElement {
  let image = cache.get(fileId)
  if (!image) {
    image = new Image()
    image.src = dataURL
    cache.set(fileId, image)
  }
  return image
}

/** The picture for a file, ready to draw, or null while it's still loading (or if it's missing or broken). */
export function useBoardImage(fileId: string): HTMLImageElement | null {
  const dataURL = useFilesStore((s) => s.files[fileId]?.dataURL)
  const image = dataURL ? getImage(fileId, dataURL) : null
  const [, setLoads] = useState(0)

  // Draw again once the picture has loaded.
  useEffect(() => {
    if (!image || image.complete) return
    const onLoad = () => setLoads((n) => n + 1)
    image.addEventListener('load', onLoad)
    image.addEventListener('error', onLoad)
    return () => {
      image.removeEventListener('load', onLoad)
      image.removeEventListener('error', onLoad)
    }
  }, [image])

  return image && image.complete && image.naturalWidth > 0 ? image : null
}
