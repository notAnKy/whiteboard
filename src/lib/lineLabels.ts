import { arrowheadSize } from './arrowheads'
import type { Arrowhead } from './elements'
import { measureText } from './text'

/** Where a label sits on a line: by its start, in the middle, or by its end. */
export type LabelSlot = 'start' | 'middle' | 'end'
export const LABEL_SLOTS: LabelSlot[] = ['start', 'middle', 'end']

/** A line's labels: multiplicities or roles at the ends (1, 0..*), a name in the middle ("places", "yes"). */
export type LineLabels = Record<LabelSlot, string>
export const NO_LABELS: LineLabels = { start: '', middle: '', end: '' }

/** Label size for new lines and arrows (the style panel's font size changes it). */
export const LABEL_FONT_SIZE = 16

/** Common UML/ER multiplicities, offered as one-click buttons for the line ends. */
export const MULTIPLICITIES = ['1', '0..1', '*', '1..*', '0..*', 'n']

/** Space between a label and its line (and between an end label and the end), in board pixels. */
const GAP = 6

/** What label placement needs to know about a line or arrow. */
export type LabeledLine = {
  x: number
  y: number
  points: number[]
  strokeWidth: number
  fontSize: number
  labels: LineLabels
  startArrowhead?: Arrowhead | null
  endArrowhead?: Arrowhead | null
}

type Pt = { x: number; y: number }
type Box = { x: number; y: number; width: number; height: number }

function boardPoints(line: LabeledLine): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < line.points.length; i += 2) out.push({ x: line.x + line.points[i], y: line.y + line.points[i + 1] })
  return out
}

function unit(a: Pt, b: Pt): Pt {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy)
  return length < 1e-9 ? { x: 1, y: 0 } : { x: dx / length, y: dy / length }
}

/**
 * Which side of the line labels go on: above a line that runs mostly sideways, to the right of
 * one that runs mostly up and down. The same rule for every label, so they never swap sides.
 */
function sideOf(u: Pt): Pt {
  let n = { x: -u.y, y: u.x }
  const sideways = Math.abs(u.x) >= Math.abs(u.y)
  if (sideways ? n.y > 0 : n.x < 0) n = { x: -n.x, y: -n.y }
  return n
}

/** Half the size of a w x h box measured along direction d. */
function extent(d: Pt, w: number, h: number) {
  return (Math.abs(d.x) * w) / 2 + (Math.abs(d.y) * h) / 2
}

/** The point halfway along the line (by length), and the direction of the piece it's on. */
function halfway(pts: Pt[]): { p: Pt; u: Pt } {
  const lengths = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y))
  let left = lengths.reduce((a, b) => a + b, 0) / 2
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] === 0 ? 0 : Math.min(1, left / lengths[i])
      const a = pts[i]
      const b = pts[i + 1]
      return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, u: unit(a, b) }
    }
    left -= lengths[i]
  }
  return { p: pts[0], u: { x: 1, y: 0 } }
}

/**
 * Where a label goes, on the board: beside the line, near its start or end (clear of any
 * arrowhead) or at its middle. `text` defaults to the label's own text; an empty label still gets
 * a one-character box, which is where typing starts.
 */
export function labelBox(line: LabeledLine, slot: LabelSlot, text = line.labels[slot]): Box {
  const pts = boardPoints(line)
  const { width: w, height: h } = measureText(text, line.fontSize)
  let anchor: Pt
  let u: Pt
  if (slot === 'middle' || pts.length < 2) {
    const mid = halfway(pts)
    anchor = mid.p
    u = mid.u
  } else {
    const [a, b] = slot === 'start' ? [pts[0], pts[1]] : [pts[pts.length - 1], pts[pts.length - 2]]
    u = unit(a, b)
    const head = slot === 'start' ? line.startArrowhead : line.endArrowhead
    // Start a little way in from the end, past the arrowhead if there is one.
    const along = GAP + (head ? arrowheadSize(line.strokeWidth) : 0) + extent(u, w, h)
    anchor = { x: a.x + u.x * along, y: a.y + u.y * along }
  }
  const besideLine = (n: Pt): Box => {
    const out = GAP + line.strokeWidth / 2 + extent(n, w, h)
    const cx = anchor.x + n.x * out
    const cy = anchor.y + n.y * out
    return { x: cx - w / 2, y: cy - h / 2, width: w, height: h }
  }
  const n = sideOf(u)
  const box = besideLine(n)
  if (slot !== 'middle') return box
  // On a short line the name would run into the end labels: it goes on the other side instead.
  const ends = (['start', 'end'] as const).filter((s) => line.labels[s]).map((s) => labelBox(line, s))
  return ends.some((b) => overlaps(b, box)) ? besideLine({ x: -n.x, y: -n.y }) : box
}

/** Whether two boxes overlap or come closer than GAP (labels that nearly touch read as one). */
function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width + GAP && b.x < a.x + a.width + GAP && a.y < b.y + b.height + GAP && b.y < a.y + a.height + GAP
}

/** The boxes of the labels that have text (for selection boxes and picture export). */
export function labelBoxes(line: LabeledLine): Box[] {
  return LABEL_SLOTS.filter((slot) => line.labels[slot]).map((slot) => labelBox(line, slot))
}

/** Which label a click at `p` is about: the start or end when it's near that end of the line, else the middle. */
export function slotAt(line: LabeledLine, p: Pt): LabelSlot {
  // A click on a label itself means that label.
  for (const slot of LABEL_SLOTS) {
    if (!line.labels[slot]) continue
    const b = labelBox(line, slot)
    if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return slot
  }
  // Otherwise, how far along the line the nearest point is.
  const pts = boardPoints(line)
  let best = Infinity
  let bestAt = 0
  let travelled = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)))
    const d = Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t))
    if (d < best) {
      best = d
      bestAt = travelled + t * length
    }
    travelled += length
  }
  if (travelled < 1) return 'middle'
  const share = bestAt / travelled
  return share < 0.3 ? 'start' : share > 0.7 ? 'end' : 'middle'
}

/** The next label spot (Tab) or the previous one (Shift + Tab), going round. */
export function nextSlot(slot: LabelSlot, back: boolean): LabelSlot {
  const i = LABEL_SLOTS.indexOf(slot)
  return LABEL_SLOTS[(i + (back ? 2 : 1)) % 3]
}
