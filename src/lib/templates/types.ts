import type { BoardElement } from '../elements'

export type TemplateCategory = 'UML' | 'Software' | 'Planning' | 'Pieces'

/** A ready-made diagram (or a single piece of one) that can be put on the board. */
export type Template = {
  id: string
  name: string
  description: string
  category: TemplateCategory
  /** Makes the template's elements (fresh ones each time). */
  build: () => BoardElement[]
}
