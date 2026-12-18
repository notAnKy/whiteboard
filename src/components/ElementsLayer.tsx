import { Layer } from 'react-konva'
import { useElementsStore } from '../store/elementsStore'
import { drawOrder } from '../lib/elements'
import { useDarkMode } from '../lib/theme'
import { useUiStore } from '../store/uiStore'
import { ElementShape } from './ElementShape'

/** How wide the clickable band along a shape's outline is, in screen pixels. */
const HIT_WIDTH = 10

/**
 * Every element on the board. It reads the stores itself (rather than getting the elements from
 * Canvas) so it updates in the same pass as the SelectionOverlay next to it: an element that is
 * added and selected at once (like a pasted image) is already drawn when the resize handles look for it.
 */
export function ElementsLayer({ zoom }: { zoom: number }) {
  const elements = useElementsStore((s) => s.elements)
  const editingId = useElementsStore((s) => s.editingId)
  const editingCell = useElementsStore((s) => s.editingCell)
  const editingLabel = useElementsStore((s) => s.editingLabel)
  const dark = useDarkMode()
  const erasingIds = useUiStore((s) => s.erasingIds)

  return (
    <Layer name="elements-layer">
      {drawOrder(elements).map((element) => (
        <ElementShape
          key={element.id}
          element={element}
          hitStrokeWidth={HIT_WIDTH / zoom}
          editing={element.id === editingId}
          editingCell={element.id === editingId ? editingCell : null}
          editingLabel={element.id === editingId ? editingLabel : null}
          dark={dark}
          faded={erasingIds.includes(element.id)}
        />
      ))}
    </Layer>
  )
}
