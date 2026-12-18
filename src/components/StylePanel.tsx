import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  BringToFront,
  ChevronDown,
  Palette,
  PanelLeftClose,
  ChevronUp,
  Download,
  Group,
  Lock,
  SendToBack,
  Ungroup,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { FillStyle, Roughness, StrokeStyle } from '../lib/elements'
import { alignSelection, canAlign, canDistribute, distributeSelection } from '../lib/align'
import { canGroup, canUngroup, groupSelection, ungroupSelection } from '../lib/groups'
import { lockSelection } from '../lib/lock'
import { MULTIPLICITIES } from '../lib/lineLabels'
import { displayColor, useDarkMode } from '../lib/theme'
import { applyStyle, type ElementKind, setLineLabel, settingOf, settingsFor, type StyleKey, type StylePatch, toolKind } from '../lib/style'
import { ArrowheadPicker } from './ArrowheadPicker'
import { useElementsStore } from '../store/elementsStore'
import { type CurrentStyle, useStyleStore } from '../store/styleStore'
import { useUiStore } from '../store/uiStore'
import { useToolStore } from '../store/toolStore'

const STROKE_COLORS = ['#1e1e1e', '#e5484d', '#30a46c', '#3e63dd', '#f76b15', '#8e4ec6']
const FILL_COLORS = ['transparent', '#ffd6d6', '#c9f0d4', '#d4e2ff', '#fff2a8', '#ead9ff']
const STROKE_WIDTHS = [
  { value: 1, label: 'Thin' },
  { value: 2, label: 'Bold' },
  { value: 4, label: 'Extra bold' },
]
const FONT_SIZES = [
  { value: 16, label: 'S', title: 'Small' },
  { value: 20, label: 'M', title: 'Medium' },
  { value: 28, label: 'L', title: 'Large' },
  { value: 36, label: 'XL', title: 'Extra large' },
]

/** The one value all `items` share, or undefined if they differ (or there are none). */
function shared<T>(items: T[]): T | undefined {
  return items.length > 0 && items.every((v) => v === items[0]) ? items[0] : undefined
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[11px] font-medium text-neutral-500">{title}</p>
      <div className="flex flex-wrap items-center gap-1">{children}</div>
    </div>
  )
}

/** Panel buttons don't take the focus: typing in a text box carries on, and Space still pans the board. */
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault()

function OptionButton({ active, title, onClick, children }: {
  active: boolean
  title: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md px-1 text-xs font-medium transition-colors ${
        active ? 'bg-indigo-100 text-indigo-700' : 'text-neutral-700 hover:bg-neutral-100'
      }`}
    >
      {children}
    </button>
  )
}

const RAINBOW = 'conic-gradient(#e5484d, #f76b15, #ffd60a, #30a46c, #3e63dd, #8e4ec6, #e5484d)'
const NO_COLOR = 'linear-gradient(to top right, #fff calc(50% - 1px), #e5484d, #fff calc(50% + 1px))'

function Swatch({ color, active, onClick }: { color: string; active: boolean; onClick: () => void }) {
  // In dark mode a swatch shows the color as it looks on the board.
  const dark = useDarkMode()
  const title = color === 'transparent' ? 'None' : color
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`h-6 w-6 rounded-md border border-neutral-300 ${active ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
      style={{ background: color === 'transparent' ? NO_COLOR : displayColor(color, dark) }}
    />
  )
}

/** Palette swatches plus a color picker for any other color. */
function ColorRow({ colors, value, onPick }: { colors: string[]; value: string | undefined; onPick: (c: string) => void }) {
  const dark = useDarkMode()
  const custom = value !== undefined && !colors.includes(value)
  return (
    <>
      {colors.map((c) => (
        <Swatch key={c} color={c} active={value === c} onClick={() => onPick(c)} />
      ))}
      {/* A rainbow box that opens the system color picker; it shows the color once a custom one is in use. */}
      <label
        title="Pick any color"
        className={`relative h-6 w-6 cursor-pointer rounded-md border border-neutral-300 ${custom ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
        style={{ background: custom && value ? displayColor(value, dark) : RAINBOW }}
      >
        <input
          type="color"
          aria-label="Pick any color"
          value={value && value.startsWith('#') && value.length === 7 ? value : '#000000'}
          onChange={(e) => onPick(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </>
  )
}

/** Little pictures for the line and fill options. */
const icon = (children: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeLinecap="round">
    {children}
  </svg>
)
const WIDTH_ICONS: Record<number, ReactNode> = {
  1: icon(<line x1="3" y1="10" x2="17" y2="10" strokeWidth="1" />),
  2: icon(<line x1="3" y1="10" x2="17" y2="10" strokeWidth="2.5" />),
  4: icon(<line x1="3" y1="10" x2="17" y2="10" strokeWidth="4.5" />),
}
const STROKE_STYLE_ICONS: Record<StrokeStyle, ReactNode> = {
  solid: icon(<line x1="3" y1="10" x2="17" y2="10" strokeWidth="2" />),
  dashed: icon(<line x1="3" y1="10" x2="17" y2="10" strokeWidth="2" strokeDasharray="4 3" />),
  dotted: icon(<line x1="3" y1="10" x2="17" y2="10" strokeWidth="2.2" strokeDasharray="0.1 4" />),
}
const ROUGHNESS_ICONS: Record<Roughness, ReactNode> = {
  0: icon(<path d="M3 13 L17 7" strokeWidth="1.6" />),
  1: icon(<path d="M3 13 C7 7, 10 13, 17 7" strokeWidth="1.6" />),
  2: icon(<path d="M3 14 C5 4, 8 16, 10 9 S 15 4, 17 9" strokeWidth="1.6" />),
}
const FILL_STYLE_ICONS: Record<FillStyle, ReactNode> = {
  hachure: icon(
    <>
      <rect x="3" y="3" width="14" height="14" rx="2" strokeWidth="1.4" />
      <path d="M3 9 L9 3 M3 15 L15 3 M8 17 L17 8" strokeWidth="1.2" />
    </>,
  ),
  'cross-hatch': icon(
    <>
      <rect x="3" y="3" width="14" height="14" rx="2" strokeWidth="1.4" />
      <path d="M3 9 L9 3 M3 15 L15 3 M8 17 L17 8 M11 3 L17 9 M5 3 L17 15 M3 8 L12 17" strokeWidth="1.1" />
    </>,
  ),
  solid: icon(<rect x="3" y="3" width="14" height="14" rx="2" strokeWidth="1.4" fill="currentColor" />),
}

/**
 * The style panel on the left. It shows the settings that fit what's selected (or being typed in),
 * and changes them all at once. With nothing selected and a drawing tool picked, it sets the style
 * of what you draw next. Whatever you pick also becomes the style for new elements.
 */
export function StylePanel() {
  const tool = useToolStore((s) => s.tool)
  const elements = useElementsStore((s) => s.elements)
  const selectedIds = useElementsStore((s) => s.selectedIds)
  const editingId = useElementsStore((s) => s.editingId)
  const style = useStyleStore((s) => s.style)
  const reorderSelected = useElementsStore((s) => s.reorderSelected)
  // Hidden to start with on phone-sized screens, where it would cover most of the board.
  const [hidden, setHidden] = useState(() => window.innerWidth < 640)

  const ids = editingId ? [editingId] : selectedIds
  const targets = elements.filter((el) => ids.includes(el.id))
  const toolKindNow = toolKind(tool)
  const kinds: ElementKind[] =
    targets.length > 0 ? [...new Set(targets.map((el) => el.type))] : toolKindNow ? [toolKindNow] : []
  if (kinds.length === 0) return null

  const settings = settingsFor(kinds)
  /** The value shown for a setting: shared by every target that has it, or the current style when drawing. */
  const valueOf = <K extends keyof CurrentStyle>(key: K, setting: StyleKey = settingOf(key)): CurrentStyle[K] | undefined => {
    if (targets.length === 0) return style[key]
    const having = targets.filter((el) => settingsFor([el.type]).has(setting))
    return shared(having.map((el) => (el as unknown as Record<string, CurrentStyle[K]>)[key]))
  }

  const set = (patch: StylePatch) => applyStyle(patch)
  const textOnly = kinds.every((k) => k === 'text' || k === 'sticky')
  const hasSticky = kinds.includes('sticky')
  const fillColor = valueOf('fillColor')
  // Fill style only matters once there's a background.
  const showFillStyle =
    settings.has('fillStyle') &&
    (targets.length === 0
      ? style.fillColor !== 'transparent'
      : targets.some((el) => settingsFor([el.type]).has('fillStyle') && el.fillColor !== 'transparent'))
  const opacity = valueOf('opacity')

  if (hidden) {
    return (
      <button
        type="button"
        title="Show the style panel"
        aria-label="Show the style panel"
        onMouseDown={keepFocus}
        onClick={() => setHidden(false)}
        className="absolute top-[4.5rem] left-4 flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 shadow-sm hover:bg-neutral-100 max-sm:top-auto max-sm:bottom-16"
      >
        <Palette size={18} />
      </button>
    )
  }

  return (
    <div className="absolute top-[4.5rem] left-4 flex max-h-[calc(100%-10rem)] w-[15.5rem] flex-col gap-3 overflow-y-auto rounded-lg border border-neutral-200 bg-white p-3 shadow-sm max-sm:top-auto max-sm:bottom-16 max-sm:max-h-[50vh]">
      <button
        type="button"
        title="Hide the style panel"
        aria-label="Hide the style panel"
        onMouseDown={keepFocus}
        onClick={() => setHidden(true)}
        className="absolute top-2 right-2 rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
      >
        <PanelLeftClose size={15} />
      </button>
      {settings.has('strokeColor') && (
        <Section title={textOnly ? 'Text color' : 'Stroke'}>
          <ColorRow colors={STROKE_COLORS} value={valueOf('strokeColor')} onPick={(c) => set({ strokeColor: c })} />
        </Section>
      )}

      {settings.has('fillColor') && (
        <Section title={hasSticky && kinds.length === 1 ? 'Paper' : 'Background'}>
          <ColorRow
            colors={hasSticky ? FILL_COLORS.filter((c) => c !== 'transparent') : FILL_COLORS}
            value={fillColor}
            onPick={(c) => set({ fillColor: c })}
          />
        </Section>
      )}

      {showFillStyle && (
        <Section title="Fill">
          {(['hachure', 'cross-hatch', 'solid'] as FillStyle[]).map((f) => (
            <OptionButton
              key={f}
              title={f === 'hachure' ? 'Lines' : f === 'cross-hatch' ? 'Crossed lines' : 'Solid'}
              active={valueOf('fillStyle') === f}
              onClick={() => set({ fillStyle: f })}
            >
              {FILL_STYLE_ICONS[f]}
            </OptionButton>
          ))}
        </Section>
      )}

      {settings.has('strokeWidth') && (
        <Section title="Stroke width">
          {STROKE_WIDTHS.map(({ value, label }) => (
            <OptionButton key={value} title={label} active={valueOf('strokeWidth') === value} onClick={() => set({ strokeWidth: value })}>
              {WIDTH_ICONS[value]}
            </OptionButton>
          ))}
        </Section>
      )}

      {settings.has('strokeStyle') && (
        <Section title="Stroke style">
          {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((v) => (
            <OptionButton key={v} title={v[0].toUpperCase() + v.slice(1)} active={valueOf('strokeStyle') === v} onClick={() => set({ strokeStyle: v })}>
              {STROKE_STYLE_ICONS[v]}
            </OptionButton>
          ))}
        </Section>
      )}

      {settings.has('roughness') && (
        <Section title="Look">
          {([0, 1, 2] as Roughness[]).map((v) => (
            <OptionButton
              key={v}
              title={v === 0 ? 'Clean' : v === 1 ? 'Hand-drawn' : 'Very hand-drawn'}
              active={valueOf('roughness') === v}
              onClick={() => set({ roughness: v })}
            >
              {ROUGHNESS_ICONS[v]}
            </OptionButton>
          ))}
        </Section>
      )}

      {settings.has('fontSize') && (
        <Section title="Font size">
          {FONT_SIZES.map(({ value, label, title }) => (
            <OptionButton key={value} title={title} active={valueOf('fontSize') === value} onClick={() => set({ fontSize: value })}>
              {label}
            </OptionButton>
          ))}
        </Section>
      )}

      {settings.has('arrowType') && (
        <Section title="Arrow type">
          <OptionButton title="Straight" active={valueOf('elbow') === false} onClick={() => set({ elbow: false })}>
            {icon(<path d="M3 16 L17 4" strokeWidth="1.6" />)}
          </OptionButton>
          <OptionButton title="Elbow (right angles)" active={valueOf('elbow') === true} onClick={() => set({ elbow: true })}>
            {icon(<path d="M3 15 H10 V5 H17" strokeWidth="1.6" strokeLinejoin="round" />)}
          </OptionButton>
        </Section>
      )}

      {settings.has('arrowheads') && (
        <Section title="Arrowheads">
          <ArrowheadPicker side="start" value={valueOf('startArrowhead')} onPick={(k) => set({ startArrowhead: k })} />
          <ArrowheadPicker side="end" value={valueOf('endArrowhead')} onPick={(k) => set({ endArrowhead: k })} />
        </Section>
      )}

      {settings.has('labels') && targets.some((el) => el.type === 'line' || el.type === 'arrow') && (
        <Section title="Line labels">
          {(['start', 'end'] as const).map((slot) => {
            const lines = targets.filter((el) => el.type === 'line' || el.type === 'arrow')
            const current = shared(lines.map((el) => el.labels[slot]))
            return (
              <div key={slot} className="flex w-full flex-wrap items-center gap-1">
                <span className="w-full text-[11px] text-neutral-500">{slot === 'start' ? 'Start' : 'End'}</span>
                {MULTIPLICITIES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    title={current === m ? `Remove "${m}"` : `Put "${m}" at the ${slot}`}
                    aria-label={`${slot} label ${m}`}
                    aria-pressed={current === m}
                    onMouseDown={keepFocus}
                    // Clicking the one that's there takes it away.
                    onClick={() => setLineLabel(slot, current === m ? '' : m)}
                    className={`h-7 min-w-7 rounded-md px-1 font-mono text-xs transition-colors ${
                      current === m ? 'bg-indigo-100 text-indigo-700' : 'text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )
          })}
          <p className="text-[11px] leading-snug text-neutral-400">
            Double-click near the start, middle or end of a line to type any label.
          </p>
        </Section>
      )}

      {settings.has('opacity') && (
        <Section title={`Opacity · ${opacity === undefined ? '—' : `${Math.round(opacity * 100)}%`}`}>
          <input
            type="range"
            min={10}
            max={100}
            step={10}
            value={Math.round((opacity ?? 1) * 100)}
            onChange={(e) => set({ opacity: Number(e.target.value) / 100 })}
            aria-label="Opacity"
            className="w-full accent-indigo-500"
          />
        </Section>
      )}

      {targets.length > 0 && !editingId && (
        <Section title="Layers">
          <OptionButton title="Send to back" active={false} onClick={() => reorderSelected('back')}>
            <SendToBack size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Send backward" active={false} onClick={() => reorderSelected('backward')}>
            <ChevronDown size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Bring forward" active={false} onClick={() => reorderSelected('forward')}>
            <ChevronUp size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Bring to front" active={false} onClick={() => reorderSelected('front')}>
            <BringToFront size={16} strokeWidth={1.75} />
          </OptionButton>
        </Section>
      )}

      {targets.length > 1 && !editingId && canAlign() && (
        <Section title="Align">
          <OptionButton title="Align left (Ctrl + Shift + ←)" active={false} onClick={() => alignSelection('left')}>
            <AlignStartVertical size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Align centers left to right" active={false} onClick={() => alignSelection('centerX')}>
            <AlignCenterVertical size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Align right (Ctrl + Shift + →)" active={false} onClick={() => alignSelection('right')}>
            <AlignEndVertical size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Align top (Ctrl + Shift + ↑)" active={false} onClick={() => alignSelection('top')}>
            <AlignStartHorizontal size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Align middles top to bottom" active={false} onClick={() => alignSelection('middle')}>
            <AlignCenterHorizontal size={16} strokeWidth={1.75} />
          </OptionButton>
          <OptionButton title="Align bottom (Ctrl + Shift + ↓)" active={false} onClick={() => alignSelection('bottom')}>
            <AlignEndHorizontal size={16} strokeWidth={1.75} />
          </OptionButton>
          {canDistribute() && (
            <>
              <OptionButton title="Space evenly left to right" active={false} onClick={() => distributeSelection('x')}>
                <AlignHorizontalDistributeCenter size={16} strokeWidth={1.75} />
              </OptionButton>
              <OptionButton title="Space evenly top to bottom" active={false} onClick={() => distributeSelection('y')}>
                <AlignVerticalDistributeCenter size={16} strokeWidth={1.75} />
              </OptionButton>
            </>
          )}
        </Section>
      )}

      {targets.length === 1 && targets[0].type === 'frame' && !editingId && (
        <Section title="Frame">
          <button
            type="button"
            title="Save just this frame as PNG, SVG or PDF"
            onMouseDown={keepFocus}
            onClick={() => useUiStore.getState().exportFrame(targets[0].id)}
            className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
          >
            <Download size={15} strokeWidth={1.75} /> Export this frame
          </button>
          <p className="text-xs leading-snug text-neutral-500">Double-click its name to rename it. What's inside moves with it.</p>
        </Section>
      )}

      {targets.length > 0 && !editingId && (
        <Section title="Lock">
          <button
            type="button"
            title="Lock (Ctrl + Shift + L): it can't be moved, resized, deleted or edited until you unlock it"
            onMouseDown={keepFocus}
            onClick={lockSelection}
            className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
          >
            <Lock size={15} strokeWidth={1.75} /> Lock {targets.length > 1 ? 'these' : 'this'}
          </button>
        </Section>
      )}

      {targets.length > 0 && !editingId && (canGroup(targets) || canUngroup(targets)) && (
        <Section title="Group">
          {canGroup(targets) && (
            <OptionButton title="Group (Ctrl + G)" active={false} onClick={groupSelection}>
              <Group size={16} strokeWidth={1.75} />
            </OptionButton>
          )}
          {canUngroup(targets) && (
            <OptionButton title="Ungroup (Ctrl + Shift + G)" active={false} onClick={ungroupSelection}>
              <Ungroup size={16} strokeWidth={1.75} />
            </OptionButton>
          )}
        </Section>
      )}
    </div>
  )
}
