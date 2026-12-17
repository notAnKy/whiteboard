import type { Point } from '../camera'
import type { BoardElement } from '../elements'
import { arrow, COLORS, line, mid, shape, text } from './build'
import type { Template } from './types'

function mindMap() {
  const center = shape('ellipse', 300, 200, 220, 100, 'Main idea', { fillColor: COLORS.yellow, fontSize: 22 })
  const branches: [number, number, string, string, string[]][] = [
    [40, 60, 'Goals', COLORS.green, ['Goal one', 'Goal two']],
    [620, 60, 'Ideas', COLORS.blue, ['Idea one', 'Idea two']],
    [40, 380, 'Risks', COLORS.red, ['Risk one', 'Risk two']],
    [620, 380, 'Resources', COLORS.purple, ['People', 'Budget']],
  ]
  const els: BoardElement[] = [center]
  for (const [x, y, label, fill, items] of branches) {
    const branch = shape('rectangle', x, y, 160, 56, label, { fillColor: fill })
    els.push(branch, arrow(center, branch, { end: null }))
    // Sub-points stack beside the branch, on the outer side.
    const leafX = x < 300 ? x - 200 : x + 220
    items.forEach((item, i) => {
      const leaf = shape('pill', leafX, y - 30 + i * 70, 140, 42, item, { fontSize: 15 })
      els.push(leaf, arrow(branch, leaf, { end: null, strokeWidth: 1.5 }))
    })
  }
  return els
}

/** A board column: a title and a light panel behind sticky notes. */
function column(x: number, title: string, notes: string[], noteColor: string) {
  const els: BoardElement[] = [
    shape('rectangle', x, 0, 240, 480, '', { fillColor: COLORS.panel, strokeColor: COLORS.line, strokeWidth: 1 }),
    text(x + 20, 16, title, { fontSize: 20 }),
  ]
  notes.forEach((note, i) => els.push(shape('sticky', x + 20, 60 + i * 135, 200, 115, note, { fillColor: noteColor, fontSize: 16 })))
  return els
}

function kanban() {
  return [
    ...column(0, 'To do', ['Write the spec', 'Design the screens', 'Plan the release'], COLORS.yellow),
    ...column(260, 'Doing', ['Build the API', 'Set up the database'], COLORS.blue),
    ...column(520, 'Done', ['Pick the stack'], COLORS.green),
  ]
}

function retrospective() {
  return [
    ...column(0, 'Went well', ['Shipped on time', 'Great teamwork'], COLORS.green),
    ...column(260, 'To improve', ['Too many meetings', 'Unclear tickets'], COLORS.red),
    ...column(520, 'Action items', ['Shorter stand-ups', 'Ticket template'], COLORS.yellow),
  ]
}

function swot() {
  const box = (x: number, y: number, title: string, fill: string) =>
    shape('sticky', x, y, 300, 220, `${title}\n\n• \n• \n• `, { fillColor: fill, fontSize: 18 })
  return [
    box(0, 0, 'Strengths', COLORS.green),
    box(320, 0, 'Weaknesses', COLORS.red),
    box(0, 240, 'Opportunities', COLORS.blue),
    box(320, 240, 'Threats', COLORS.yellow),
  ]
}

function roadmap() {
  const y = 120
  const els: BoardElement[] = [arrow({ x: 0, y }, { x: 980, y }, { strokeWidth: 3 })]
  const steps: [string, string, string][] = [
    ['Q1', 'Research', 'Interviews, goals'],
    ['Q2', 'Design', 'Wireframes, tests'],
    ['Q3', 'Build', 'First version'],
    ['Q4', 'Launch', 'Release, feedback'],
  ]
  steps.forEach(([quarter, title, detail], i) => {
    const x = 120 + i * 240
    els.push(
      shape('ellipse', x - 11, y - 11, 22, 22, '', { fillColor: COLORS.ink, strokeWidth: 1 }),
      shape('rectangle', x - 90, 0, 180, 70, `${title}\n${detail}`, { fillColor: [COLORS.blue, COLORS.purple, COLORS.green, COLORS.yellow][i], fontSize: 16 }),
      text(x, y + 24, quarter, { fontSize: 18, center: true }),
    )
  })
  return els
}

function orgChart() {
  const box = (x: number, y: number, label: string, fill: string) => shape('rectangle', x, y, 170, 64, label, { fillColor: fill, fontSize: 16 })
  const ceo = box(270, 0, 'CEO\nName', COLORS.purple)
  const heads = [box(30, 140, 'CTO\nName', COLORS.blue), box(270, 140, 'CFO\nName', COLORS.green), box(510, 140, 'COO\nName', COLORS.yellow)]
  const teams = [box(-90, 290, 'Engineering', COLORS.blue), box(110, 290, 'Product', COLORS.blue)]
  // Connectors: down from the parent, along a bus, down into each child.
  const tree = (parent: typeof ceo, children: (typeof ceo)[]) => {
    const p = mid(parent)
    const busY = parent.y + parent.height + 30
    const xs = children.map((c) => mid(c).x)
    const lines = [line([{ x: p.x, y: parent.y + parent.height }, { x: p.x, y: busY }], { strokeWidth: 1.5 })]
    lines.push(line([{ x: Math.min(...xs, p.x), y: busY }, { x: Math.max(...xs, p.x), y: busY }] as Point[], { strokeWidth: 1.5 }))
    for (const c of children) lines.push(line([{ x: mid(c).x, y: busY }, { x: mid(c).x, y: c.y }], { strokeWidth: 1.5 }))
    return lines
  }
  return [ceo, ...heads, ...teams, ...tree(ceo, heads), ...tree(heads[0], teams)]
}

export const PLANNING_TEMPLATES: Template[] = [
  { id: 'mind-map', name: 'Mind map', description: 'A central idea with branches and sub-points', category: 'Planning', build: mindMap },
  { id: 'kanban', name: 'Kanban board', description: 'To do, doing and done columns with sticky notes', category: 'Planning', build: kanban },
  { id: 'swot', name: 'SWOT analysis', description: 'Strengths, weaknesses, opportunities, threats', category: 'Planning', build: swot },
  { id: 'roadmap', name: 'Roadmap', description: 'A timeline with four milestones', category: 'Planning', build: roadmap },
  { id: 'org-chart', name: 'Org chart', description: 'Who reports to whom, in a tree', category: 'Planning', build: orgChart },
  { id: 'retro', name: 'Retrospective', description: 'Went well, to improve, action items', category: 'Planning', build: retrospective },
]
