import type { Arrowhead, LinearElement } from './elements'

type Vec = [number, number]

/** What each arrowhead is called in the style panel. */
export const ARROWHEAD_LABELS: Record<Arrowhead, string> = {
  arrow: 'Arrow',
  open: 'Open arrow (dependency)',
  triangle: 'Hollow triangle (inheritance)',
  diamond: 'Filled diamond (composition)',
  'diamond-outline': 'Hollow diamond (aggregation)',
  circle: 'Dot',
  bar: 'Bar (ER: one)',
  crowfoot: "Crow's foot (ER: many)",
}

/** An arrowhead as SVG path data, whether it's filled in the line's color, and how far the line should stop short of the tip. */
export type HeadShape = { d: string; filled: boolean; retract: number }

/** Size of an arrow's heads, growing with its line width. */
export function arrowheadSize(strokeWidth: number): number {
  return 10 + strokeWidth * 2
}

const f = (n: number) => Math.round(n * 100) / 100

/**
 * The arrowhead of kind `kind` at `tip`, for a line arriving from `from`.
 * Closed heads (triangle, diamond, circle) make the line stop at their back, so hollow ones stay hollow.
 */
export function arrowheadShape(kind: Arrowhead, tip: Vec, from: Vec, strokeWidth: number): HeadShape {
  const L = arrowheadSize(strokeWidth)
  const dx = tip[0] - from[0]
  const dy = tip[1] - from[1]
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  /** The point `back` behind the tip along the line, then `side` to its left (negative: right). */
  const at = (back: number, side: number): string => `${f(tip[0] - ux * back - uy * side)} ${f(tip[1] - uy * back + ux * side)}`
  const T = at(0, 0)
  const half = strokeWidth / 2

  switch (kind) {
    case 'arrow':
      return { d: `M ${T} L ${at(L, L / 2)} L ${at(L, -L / 2)} Z`, filled: true, retract: L / 2 }
    case 'triangle':
      return { d: `M ${T} L ${at(L, L / 2)} L ${at(L, -L / 2)} Z`, filled: false, retract: L }
    case 'open':
      return { d: `M ${at(L, L / 2)} L ${T} L ${at(L, -L / 2)}`, filled: false, retract: half }
    case 'diamond':
    case 'diamond-outline': {
      const d = `M ${T} L ${at(L * 0.6, L * 0.4)} L ${at(L * 1.2, 0)} L ${at(L * 0.6, -L * 0.4)} Z`
      return { d, filled: kind === 'diamond', retract: L * 1.2 }
    }
    case 'circle': {
      const r = Math.max(4, L * 0.35)
      const c = [tip[0] - ux * r, tip[1] - uy * r]
      const d = `M ${f(c[0] - r)} ${f(c[1])} A ${f(r)} ${f(r)} 0 1 0 ${f(c[0] + r)} ${f(c[1])} A ${f(r)} ${f(r)} 0 1 0 ${f(c[0] - r)} ${f(c[1])} Z`
      return { d, filled: true, retract: r * 2 }
    }
    case 'bar':
      return { d: `M ${at(L * 0.45, L / 2)} L ${at(L * 0.45, -L / 2)}`, filled: false, retract: half }
    case 'crowfoot': {
      // Three prongs spreading toward the tip (the "many" side in ER diagrams).
      const root = at(L * 0.9, 0)
      return { d: `M ${root} L ${at(0, L / 2)} M ${root} L ${T} M ${root} L ${at(0, -L / 2)}`, filled: false, retract: half }
    }
  }
}

/**
 * The line's points with its ends pulled back by `startBack` and `endBack` (so they finish under
 * the arrowheads), never past the next point. Flat [x1, y1, x2, y2, ...] in, flat out.
 */
export function retractEnds(points: number[], startBack: number, endBack: number): number[] {
  const out = [...points]
  const pull = (i: number, j: number, amount: number) => {
    const dx = out[j] - out[i]
    const dy = out[j + 1] - out[i + 1]
    const length = Math.hypot(dx, dy)
    if (length === 0 || amount <= 0) return
    const t = Math.min(amount, length * 0.9) / length
    out[i] += dx * t
    out[i + 1] += dy * t
  }
  const last = out.length - 2
  if (last < 2) return out
  pull(0, 2, startBack)
  pull(last, last - 2, endBack)
  return out
}

/** The heads at both ends of an arrow (none for a line), and the line pulled back under them. */
export function arrowParts(element: LinearElement): { shaft: number[]; heads: HeadShape[] } {
  const pts = element.points
  const n = pts.length
  if (element.type !== 'arrow' || n < 4) return { shaft: pts, heads: [] }
  const heads: HeadShape[] = []
  let startBack = 0
  let endBack = 0
  if (element.endArrowhead) {
    const head = arrowheadShape(element.endArrowhead, [pts[n - 2], pts[n - 1]], [pts[n - 4], pts[n - 3]], element.strokeWidth)
    heads.push(head)
    endBack = head.retract
  }
  if (element.startArrowhead) {
    const head = arrowheadShape(element.startArrowhead, [pts[0], pts[1]], [pts[2], pts[3]], element.strokeWidth)
    heads.push(head)
    startBack = head.retract
  }
  return { shaft: retractEnds(pts, startBack, endBack), heads }
}
