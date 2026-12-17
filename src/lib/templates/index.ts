import { useCameraStore } from '../../store/cameraStore'
import { rerouteArrows } from '../arrows'
import { viewportCenter, zoomAtPoint } from '../camera'
import { pasteElements } from '../clipboard'
import { type BoardElement, getElementBounds, unionBoxes } from '../elements'
import { PIECES } from './pieces'
import { PLANNING_TEMPLATES } from './planning'
import { SOFTWARE_TEMPLATES } from './software'
import type { Template, TemplateCategory } from './types'
import { UML_TEMPLATES } from './uml'

export type { Template, TemplateCategory }

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: 'UML', label: 'UML' },
  { id: 'Software', label: 'Software' },
  { id: 'Planning', label: 'Planning' },
  { id: 'Pieces', label: 'Pieces' },
]

export const TEMPLATES: Template[] = [...UML_TEMPLATES, ...SOFTWARE_TEMPLATES, ...PLANNING_TEMPLATES, ...PIECES]

/** Built templates, made once (for the previews) and copied with fresh ids when inserted. */
const built = new Map<string, BoardElement[]>()

/** A template's elements, with attached arrows already aimed at their shapes. */
export function templateElements(template: Template): BoardElement[] {
  let elements = built.get(template.id)
  if (!elements) {
    elements = rerouteArrows(template.build())
    built.set(template.id, elements)
  }
  return elements
}

/** Room the style panel takes on the left (it opens because the inserted template is selected), in screen pixels. */
const PANEL_SPACE = 290
const MARGIN = 40

/**
 * Put a template on the board as new, editable elements, all selected (so it can be moved
 * straight away). It goes in the middle of the area right of the style panel, and the view
 * zooms out if it wouldn't fit there.
 */
export function insertTemplate(template: Template) {
  const box = unionBoxes(templateElements(template).map(getElementBounds))
  if (!box) return
  const { camera, setCamera } = useCameraStore.getState()
  const area = {
    left: PANEL_SPACE,
    top: 70, // below the toolbar
    right: window.innerWidth - MARGIN,
    bottom: window.innerHeight - 70, // above the zoom controls
  }
  const areaW = Math.max(100, area.right - area.left)
  const areaH = Math.max(100, area.bottom - area.top)
  const zoom = Math.min(camera.zoom, areaW / box.width, areaH / box.height)
  if (zoom < camera.zoom) setCamera(zoomAtPoint(camera, viewportCenter(), zoom))
  pasteElements({ elements: templateElements(template), files: {} }, { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 })
}
