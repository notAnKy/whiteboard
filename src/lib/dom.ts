/** True when the user is typing in a text field, so keyboard shortcuts should be left alone. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/** Where a mouse/pointer event happened inside the element it's attached to, in screen pixels. */
export function localPoint(e: { clientX: number; clientY: number; currentTarget: Element }): { x: number; y: number } {
  const rect = e.currentTarget.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}
