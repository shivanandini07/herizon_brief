// Counters belong to one component. Only elements inside its own root are ever selected, so another
// element on the page with the same attribute is never touched.
export function counterElements(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return []
  return Array.from(root.querySelectorAll('[data-count]'))
}
