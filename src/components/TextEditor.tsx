import { type KeyboardEvent, useEffect, useRef } from 'react'
import { worldToScreen } from '../lib/camera'
import { type Box, hasLabel, isShape } from '../lib/elements'
import {
  CELL_PADDING,
  cellBox,
  cellFontStyle,
  cellTextHeight,
  insertRow,
  nextCell,
  previousCell,
  setCellText,
} from '../lib/tables'
import { FONT_FAMILY, LINE_HEIGHT, labelBox, labelLayout, measureText, minHeightForLabel } from '../lib/text'
import { useCameraStore } from '../store/cameraStore'
import { useElementsStore } from '../store/elementsStore'
import { useUiStore } from '../store/uiStore'

/** What the editor shows, and where, for the element being edited. */
type EditorSpec = {
  text: string
  /** Where the textarea sits inside the element's box, in board pixels. */
  area: Box
  align: 'left' | 'center'
  bold: boolean
  /** Plain text doesn't wrap; labels and cells wrap to their box. */
  wrap: boolean
  onChange: (text: string) => void
  /** Tab / Shift + Tab, for tables. */
  onTab?: (back: boolean) => void
}

/**
 * A real <textarea> laid exactly over the element being edited, so typing, the caret,
 * selecting, copy/paste and spell-check all work like a normal text box. The canvas
 * hides its own copy of the text meanwhile.
 *
 * Esc or Ctrl + Enter finishes; clicking anywhere else finishes too. Enter adds a new line.
 * In a table, Tab goes to the next cell (adding a row after the last one) and Shift + Tab goes back.
 */
export function TextEditor() {
  const editingId = useElementsStore((s) => s.editingId)
  const editingCell = useElementsStore((s) => s.editingCell)
  const element = useElementsStore((s) => s.elements.find((el) => el.id === s.editingId))
  const camera = useCameraStore((s) => s.camera)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const cellRow = editingCell?.row
  const cellCol = editingCell?.col

  // Focus as soon as the editor opens (or moves to another cell), with the caret at the end. The editor is
  // only ever opened after a mouse press is over (on release, double-click or Enter), so nothing steals focus back.
  useEffect(() => {
    const textarea = textareaRef.current
    if (!editingId || !textarea) return
    textarea.focus()
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
  }, [editingId, cellRow, cellCol])

  // The cell being typed in is the one the table bar's row/column buttons act on.
  useEffect(() => {
    if (editingId && cellRow !== undefined && cellCol !== undefined) {
      useUiStore.getState().setTableCell({ tableId: editingId, row: cellRow, col: cellCol })
    }
  }, [editingId, cellRow, cellCol])

  if (!element) return null
  const { updateElement, stopEditing, setEditingCell } = useElementsStore.getState()

  let spec: EditorSpec
  if (element.type === 'table') {
    const table = element
    const cell = editingCell ?? { row: 0, col: 0 }
    const box = cellBox(table, cell)
    if (!box.width) return null // the cell was just removed
    const textHeight = cellTextHeight(table, cell)
    spec = {
      text: table.cells[cell.row][cell.col],
      // Text sits in the middle of the cell, like on the canvas.
      area: {
        x: box.x + CELL_PADDING,
        y: box.y + (box.height - textHeight) / 2,
        width: Math.max(1, box.width - CELL_PADDING * 2),
        height: textHeight,
      },
      align: 'left',
      bold: cellFontStyle(table, cell.row) === 'bold',
      wrap: true,
      onChange: (text) => updateElement(table.id, setCellText(table, cell, text)),
      onTab: (back) => {
        let next = back ? previousCell(table, cell) : nextCell(table, cell)
        if (!next && !back) {
          // Tab in the last cell starts a new row.
          updateElement(table.id, insertRow(table, table.rows.length))
          next = { row: table.rows.length, col: 0 }
        }
        if (next) setEditingCell(next)
      },
    }
  } else if (isShape(element)) {
    let area = { x: 0, y: 0, width: element.width + element.fontSize, height: element.height }
    let align: 'left' | 'center' = 'left'
    let wrapLabel = true
    if (hasLabel(element)) {
      const box = labelBox(element)
      const layout = labelLayout(element.type)
      const textHeight = measureText(element.text, element.fontSize, layout.wrap ? box.width : undefined).height
      const y =
        layout.verticalAlign === 'middle'
          ? box.y + (box.height - textHeight) / 2
          : layout.verticalAlign === 'bottom'
            ? box.y + box.height - textHeight
            : box.y
      area = { x: box.x, y, width: box.width, height: textHeight }
      align = layout.align
      wrapLabel = layout.wrap
    }
    spec = {
      text: element.text,
      area,
      align,
      bold: false,
      wrap: element.type !== 'text' && wrapLabel,
      onChange: (text) => {
        if (element.type === 'text') {
          // Plain text grows to fit what you type.
          updateElement(element.id, { text, ...measureText(text, element.fontSize) })
        } else if (hasLabel(element)) {
          // Shapes get taller when the label no longer fits.
          const height = Math.max(element.height, minHeightForLabel({ ...element, text }))
          updateElement(element.id, { text, height })
        }
      },
    }
  } else {
    return null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault()
      stopEditing(true)
    } else if (e.key === 'Tab' && spec.onTab) {
      e.preventDefault()
      spec.onTab(e.shiftKey)
    }
  }

  const zoom = camera.zoom
  const topLeft = worldToScreen(camera, element)
  const { area } = spec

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
        value={spec.text}
        onChange={(e) => spec.onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => stopEditing(false)}
        wrap={spec.wrap ? 'soft' : 'off'}
        spellCheck={false}
        className="pointer-events-auto absolute m-0 resize-none overflow-hidden border-0 bg-transparent p-0 outline-none"
        style={{
          left: area.x * zoom,
          top: area.y * zoom,
          width: area.width * zoom,
          height: area.height * zoom,
          fontSize: element.fontSize * zoom,
          fontWeight: spec.bold ? 700 : 400,
          lineHeight: LINE_HEIGHT,
          fontFamily: FONT_FAMILY,
          color: element.strokeColor,
          textAlign: spec.align,
          whiteSpace: spec.wrap ? 'pre-wrap' : 'pre',
          overflowWrap: 'break-word',
          caretColor: element.strokeColor,
        }}
      />
    </div>
  )
}
