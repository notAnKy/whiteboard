import { useEffect, useState } from 'react'

export type Size = { width: number; height: number }

function readSize(): Size {
  return { width: window.innerWidth, height: window.innerHeight }
}

/** The browser window's size, updated whenever the window is resized. */
export function useWindowSize(): Size {
  const [size, setSize] = useState<Size>(readSize)

  useEffect(() => {
    const onResize = () => setSize(readSize())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return size
}
