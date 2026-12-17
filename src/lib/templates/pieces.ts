import type { BoardElement } from '../elements'
import { COLORS, group, line, shape, text } from './build'
import { entity } from './software'
import type { Template } from './types'
import { classBox, endNode, startNode } from './uml'

/** A sequence diagram participant: box, dashed lifeline and an activation bar, as one group. */
function lifeline() {
  return group<BoardElement>(
    shape('rectangle', 0, 0, 160, 50, 'Participant', { fillColor: COLORS.blue }),
    line([{ x: 80, y: 60 }, { x: 80, y: 400 }], { strokeColor: COLORS.grey, strokeStyle: 'dashed', strokeWidth: 1 }),
    shape('rectangle', 73, 100, 14, 220, '', { fillColor: COLORS.white, strokeWidth: 1.5 }),
  )
}

/** A labelled frame, e.g. the system boundary in a use case diagram. */
function boundary() {
  return group(shape('rectangle', 0, 0, 380, 300, '', { strokeColor: COLORS.grey }), text(16, 14, 'System', { fontSize: 18 }))
}

const piece = (id: string, name: string, description: string, build: Template['build']): Template => ({
  id: `piece-${id}`,
  name,
  description,
  category: 'Pieces',
  build,
})

export const PIECES: Template[] = [
  piece('class', 'Class', 'Name, attributes, methods', () => [
    classBox(0, 0, 'ClassName', '- attribute: Type\n- attribute: Type', '+ method(): Type'),
  ]),
  piece('interface', 'Interface', 'UML interface with methods', () => [
    classBox(0, 0, '«interface»\nName', '', '+ method(): Type'),
  ]),
  piece('actor', 'Actor', 'A user or outside system', () => [shape('actor', 0, 0, 60, 110, 'Actor')]),
  piece('use-case', 'Use case', 'Something an actor does', () => [shape('ellipse', 0, 0, 200, 70, 'Use case', { fillColor: COLORS.yellow })]),
  piece('lifeline', 'Lifeline', 'Sequence diagram participant', lifeline),
  piece('boundary', 'System boundary', 'A frame with a title', boundary),
  piece('start', 'Start node', 'Where an activity begins', () => [startNode(13, 13)]),
  piece('end', 'End node', 'Where an activity ends', () => endNode(15, 15)),
  piece('decision', 'Decision', 'A yes/no question', () => [shape('diamond', 0, 0, 160, 100, 'Condition?', { fillColor: COLORS.yellow })]),
  piece('bar', 'Fork / join bar', 'Split into or merge parallel steps', () => [
    shape('rectangle', 0, 0, 260, 8, '', { fillColor: COLORS.ink, strokeWidth: 1 }),
  ]),
  piece('process', 'Process step', 'A step in a flowchart', () => [shape('rectangle', 0, 0, 200, 60, 'Step', { fillColor: COLORS.blue })]),
  piece('io', 'Input / output', 'Data going in or out', () => [shape('parallelogram', 0, 0, 200, 60, 'Data', { fillColor: COLORS.blue })]),
  piece('entity', 'Entity', 'A database table', () => [entity(0, 0, 'Table', ['PK  id: int', 'column: type'])]),
  piece('database', 'Database', 'A data store', () => [shape('cylinder', 0, 0, 140, 100, 'Database', { fillColor: COLORS.yellow })]),
  piece('note', 'Note', 'A comment on a diagram', () => [shape('document', 0, 0, 180, 100, 'Note', { fillColor: COLORS.yellow, fontSize: 16 })]),
  piece('sticky', 'Sticky note', 'A quick idea', () => [shape('sticky', 0, 0, 200, 200, '', { fillColor: COLORS.yellow })]),
]
