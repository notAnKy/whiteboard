import { type KeyboardEvent, useEffect, useRef } from 'react'
import { worldToScreen } from '../lib/camera'
import { hasLabel, isShape } from '../lib/elements'
import { FONT_FAMILY, LINE_HEIGHT, labelBox, labelLayout, measureText, minHeightForLabel } from '../lib/text'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'

/**
 * A real <textarea> laid exactly over the element being edited, so typing, the caret,
 * selecting, copy/paste and spell-check all work like a normal text box. The canvas
 * hides its own copy of the text meanwhile.
 *
 * Esc or Ctrl + Enter finishes; clicking anywhere else finishes too. Enter adds a new line.
 */
export function TextEditor() {
  const editingId = useElementsStore((s) => s.editingId)
  const element = useElementsStore((s) => s.elements.find((el) => el.id === s.editingId))
  const camera = useCameraStore((s) => s.camera)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Focus as soon as the editor opens, with the caret at the end. The editor is only ever opened
  // after a mouse press is over (on release, double-click or Enter), so nothing steals focus back.
  useEffect(() => {
    const textarea = textareaRef.current
    if (!editingId || !textarea) return
    textarea.focus()
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
  }, [editingId])

  if (!element || !isShape(element)) return null

  const { updateElement, stopEditing } = useElementsStore.getState()
  const zoom = camera.zoom
  const topLeft = worldToScreen(camera, element)
  const isText = element.type === 'text'

  const onChange = (text: string) => {
    if (element.type === 'text') {
      // Plain text grows to fit what you type.
      updateElement(element.id, { text, ...measureText(text, element.fontSize) })
    } else if (hasLabel(element)) {
      // Shapes get taller when the label no longer fits.
      const height = Math.max(element.height, minHeightForLabel({ ...element, text }))
      updateElement(element.id, { text, height })
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault()
      stopEditing(true)
    }
  }

  // Where the textarea sits inside the element's box, in board pixels.
  let area = { x: 0, y: 0, width: element.width + element.fontSize, height: element.height }
  let align: 'left' | 'center' = 'left'
  if (hasLabel(element)) {
    const box = labelBox(element)
    const layout = labelLayout(element.type)
    const textHeight = measureText(element.text, element.fontSize, box.width).height
    const y = layout.verticalAlign === 'middle' ? box.y + (box.height - textHeight) / 2 : box.y
    area = { x: box.x, y, width: box.width, height: textHeight }
    align = layout.align
  }

  return (
    // A box the size of the element, turned like the element, holding the textarea.
    <div
      className="pointer-events-none absolute"
      style={{
        left: topLeft.x,
        top: topLeft.y,
        width: element.width * zoom,
        height: element.height * zoom,
        transform: `rotate(${element.rotation}deg)`,
      }}
    >
      <textarea
        ref={textareaRef}
        value={element.text}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => stopEditing(false)}
        wrap={isText ? 'off' : 'soft'}
        spellCheck={false}
        className="pointer-events-auto absolute m-0 resize-none overflow-hidden border-0 bg-transparent p-0 outline-none"
        style={{
          left: area.x * zoom,
          top: area.y * zoom,
          width: area.width * zoom,
          height: area.height * zoom,
          fontSize: element.fontSize * zoom,
          lineHeight: LINE_HEIGHT,
          fontFamily: FONT_FAMILY,
          color: element.strokeColor,
          textAlign: align,
          whiteSpace: isText ? 'pre' : 'pre-wrap',
          overflowWrap: 'break-word',
          caretColor: element.strokeColor,
        }}
      />
    </div>
  )
}
