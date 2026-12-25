export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

export function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const node = element('button', className, text)
  node.type = 'button'
  node.addEventListener('click', onClick)
  return node
}

export type Shape = [tag: string, attributes: Record<string, string | number>]

/** A drawing on a field of the given size, for the eye only. */
export function drawing(className: string, width: number, height: number, shapes: Shape[]): SVGElement {
  const make = ([tag, attributes]: Shape) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value))
    return node
  }
  const svg = make(['svg', { class: className, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' }]) as SVGElement
  svg.append(...shapes.map(make))
  return svg
}

export const icon = (d: string) => drawing('icon', 24, 24, [['path', { d }]])
export const DOWN = 'M6 9l6 6 6-6'
