import type { PathShapeType } from './elements'

/** Shapes drawn from an SVG outline, as listed in the toolbar's More shapes menu. */
export const PATH_SHAPES: { type: PathShapeType; label: string }[] = [
  { type: 'pill', label: 'Start / end (pill)' },
  { type: 'parallelogram', label: 'Input / output (parallelogram)' },
  { type: 'document', label: 'Document' },
  { type: 'cylinder', label: 'Database (cylinder)' },
  { type: 'hexagon', label: 'Hexagon' },
  { type: 'actor', label: 'Actor (stick figure)' },
]

export function isPathShape(type: string): type is PathShapeType {
  return PATH_SHAPES.some((s) => s.type === type)
}

/** Size of an actor placed with a click. */
export const ACTOR_SIZE = { width: 60, height: 110 }

/** How slanted a parallelogram is, and how deep a hexagon's points are: a share of the width, kept sensible. */
export function sideInset(w: number, h: number): number {
  return Math.min(w * 0.2, h * 0.6)
}

/** How tall the top and bottom ellipses of a cylinder are. */
export function cylinderCap(w: number, h: number): number {
  return Math.min(h * 0.15, w * 0.25)
}

/** How high the wave at the bottom of a document shape is. */
export function documentWave(h: number): number {
  return h * 0.12
}

const f = (n: number) => Math.round(n * 100) / 100

/**
 * The outline of a shape in a w × h box, as SVG path data. Used for the clean look (Konva Path)
 * and the hand-drawn look (rough.js), so both match. For an actor, `figureHeight` is the part of
 * the box the stick figure uses (the name goes below it).
 */
export function shapePath(type: PathShapeType, w: number, h: number, figureHeight = h): string {
  switch (type) {
    case 'pill': {
      const rx = Math.min(w, h) / 2
      const ry = h / 2
      return `M ${f(rx)} 0 L ${f(w - rx)} 0 A ${f(rx)} ${f(ry)} 0 0 1 ${f(w - rx)} ${f(h)} L ${f(rx)} ${f(h)} A ${f(rx)} ${f(ry)} 0 0 1 ${f(rx)} 0 Z`
    }
    case 'parallelogram': {
      const s = sideInset(w, h)
      return `M ${f(s)} 0 L ${f(w)} 0 L ${f(w - s)} ${f(h)} L 0 ${f(h)} Z`
    }
    case 'hexagon': {
      const s = sideInset(w, h)
      return `M ${f(s)} 0 L ${f(w - s)} 0 L ${f(w)} ${f(h / 2)} L ${f(w - s)} ${f(h)} L ${f(s)} ${f(h)} L 0 ${f(h / 2)} Z`
    }
    case 'document': {
      // A sheet whose bottom edge waves: down on the left, up on the right.
      const wave = documentWave(h)
      const base = h - wave
      return `M 0 0 L ${f(w)} 0 L ${f(w)} ${f(base)} C ${f(w * 0.75)} ${f(base - wave * 1.6)}, ${f(w * 0.3)} ${f(h + wave * 0.6)}, 0 ${f(base)} Z`
    }
    case 'cylinder': {
      // The outline (top arc over, sides, bottom arc under), then the front half of the top ellipse.
      const rx = w / 2
      const ry = cylinderCap(w, h)
      return (
        `M 0 ${f(ry)} A ${f(rx)} ${f(ry)} 0 0 1 ${f(w)} ${f(ry)} L ${f(w)} ${f(h - ry)} ` +
        `A ${f(rx)} ${f(ry)} 0 0 1 0 ${f(h - ry)} Z ` +
        `M 0 ${f(ry)} A ${f(rx)} ${f(ry)} 0 0 0 ${f(w)} ${f(ry)}`
      )
    }
    case 'actor': {
      // A stick figure: round head (the only part a background color fills), body, arms, legs.
      const fh = Math.max(1, figureHeight)
      const r = Math.max(1, Math.min(w * 0.22, fh * 0.13))
      const cx = w / 2
      const neck = r * 2
      const hip = fh * 0.62
      const shoulders = neck + (hip - neck) * 0.3
      return (
        `M ${f(cx - r)} ${f(r)} A ${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(r)} A ${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(r)} Z ` +
        `M ${f(cx)} ${f(neck)} L ${f(cx)} ${f(hip)} ` +
        `M ${f(w * 0.08)} ${f(shoulders)} L ${f(w * 0.92)} ${f(shoulders)} ` +
        `M ${f(cx)} ${f(hip)} L ${f(w * 0.12)} ${f(fh)} ` +
        `M ${f(cx)} ${f(hip)} L ${f(w * 0.88)} ${f(fh)}`
      )
    }
  }
}
