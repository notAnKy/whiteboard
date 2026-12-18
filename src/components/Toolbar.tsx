import {
  Circle,
  Diamond,
  Eraser,
  Frame,
  Hand,
  ImagePlus,
  Laser,
  LayoutTemplate,
  Lock,
  LockOpen,
  type LucideIcon,
  MoveUpRight,
  Pencil,
  MousePointer2,
  Slash,
  Square,
  StickyNote,
  Table2,
  Type,
} from 'lucide-react'
import { pickTool } from '../lib/actions'
import { openImagePicker } from '../lib/images'
import { useUiStore } from '../store/uiStore'
import { MoreShapesMenu } from './MoreShapesMenu'
import type { Tool } from '../lib/tools'
import { useToolStore } from '../store/toolStore'

type ToolButton = {
  tool: Tool
  label: string
  /** Shortcut shown in the tooltip. */
  keys: string
  /** Small number shown in the corner of the button, if the tool has one. */
  number?: number
  Icon: LucideIcon
}

const TOOL_BUTTONS: ToolButton[] = [
  { tool: 'hand', label: 'Hand (move the board)', keys: 'H', Icon: Hand },
  { tool: 'select', label: 'Select', keys: 'V or 1', number: 1, Icon: MousePointer2 },
  { tool: 'rectangle', label: 'Rectangle', keys: 'R or 2', number: 2, Icon: Square },
  { tool: 'diamond', label: 'Diamond', keys: 'D or 3', number: 3, Icon: Diamond },
  { tool: 'ellipse', label: 'Ellipse', keys: 'O or 4', number: 4, Icon: Circle },
  { tool: 'arrow', label: 'Arrow', keys: 'A or 5', number: 5, Icon: MoveUpRight },
  { tool: 'line', label: 'Line', keys: 'L or 6', number: 6, Icon: Slash },
  { tool: 'text', label: 'Text', keys: 'T or 7', number: 7, Icon: Type },
  { tool: 'sticky', label: 'Sticky note', keys: 'S or 8', number: 8, Icon: StickyNote },
  { tool: 'table', label: 'Table', keys: 'B', Icon: Table2 },
  { tool: 'frame', label: 'Frame (a named area: slides, or several diagrams on one board)', keys: 'F', Icon: Frame },
  { tool: 'pen', label: 'Pen', keys: 'P or 9', number: 9, Icon: Pencil },
  { tool: 'eraser', label: 'Eraser', keys: 'E or 0', number: 0, Icon: Eraser },
  { tool: 'laser', label: 'Laser pointer (a fading red trail, for presenting)', keys: 'K', Icon: Laser },
]

const buttonBase = 'relative flex h-9 w-9 items-center justify-center rounded-md transition-colors'
const idle = 'text-neutral-700 hover:bg-neutral-100'
const active = 'bg-indigo-100 text-indigo-700'

/** The tool picker at the top of the screen. */
export function Toolbar() {
  const tool = useToolStore((s) => s.tool)
  const locked = useToolStore((s) => s.locked)
  const toggleLocked = useToolStore((s) => s.toggleLocked)

  return (
    // On narrow screens the buttons wrap onto more rows (scrolling would cut off the drop-down menus).
    <div className="absolute top-4 left-1/2 flex w-max max-w-[calc(100vw-6rem)] -translate-x-1/2 flex-wrap max-sm:left-4 max-sm:max-w-[calc(100vw-5.5rem)] max-sm:translate-x-0 items-center justify-center gap-1 rounded-lg border border-neutral-200 bg-white p-1 shadow-sm">
      <button
        type="button"
        className={`${buttonBase} ${locked ? active : idle}`}
        title={`${locked ? 'Unlock' : 'Lock'} tool: keep drawing without going back to Select (Q)`}
        aria-label="Keep selected tool active after drawing"
        aria-pressed={locked}
        onClick={toggleLocked}
      >
        {locked ? <Lock size={16} /> : <LockOpen size={16} />}
      </button>

      <div className="mx-1 h-6 w-px bg-neutral-200" />

      {TOOL_BUTTONS.map(({ tool: t, label, keys, number, Icon }) => [
        // The extra diagram shapes sit right after the basic shapes.
        t === 'arrow' && <MoreShapesMenu key="more-shapes" />,
        <button
          key={t}
          type="button"
          className={`${buttonBase} ${tool === t ? active : idle}`}
          title={`${label} (${keys})`}
          aria-label={label}
          aria-pressed={tool === t}
          onClick={() => pickTool(t)}
        >
          <Icon size={18} strokeWidth={1.75} />
          {number !== undefined && (
            <span className="absolute right-0.5 bottom-0 text-[9px] leading-none text-neutral-400">{number}</span>
          )}
        </button>,
      ])}

      <div className="mx-1 h-6 w-px bg-neutral-200" />

      <button
        type="button"
        className={`${buttonBase} ${idle}`}
        title="Add an image (I) · You can also paste (Ctrl+V) or drop images on the board"
        aria-label="Add an image"
        onClick={openImagePicker}
      >
        <ImagePlus size={18} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={`${buttonBase} ${idle}`}
        title="Templates: UML, flowcharts, planning boards and diagram pieces"
        aria-label="Templates"
        onClick={() => useUiStore.getState().setTemplatesOpen(true)}
      >
        <LayoutTemplate size={18} strokeWidth={1.75} />
      </button>
    </div>
  )
}
