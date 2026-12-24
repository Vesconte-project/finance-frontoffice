/**
 * Reads the living network without touching its code. The field draws every point in the same order at every frame, so
 * while someone listens the calls of its own pen say where each point and each link is, in the pixels of the window.
 * When a frame is finished the listener is told, and may draw over it with the same pen. Nothing stays: the next frame
 * is drawn from the beginning, and when nobody listens the pen is the browser's again.
 */
export type Dot = { x: number; y: number; r: number; alpha: number; colour: string; name: string | null; said: number; font: string }
/** The light of a fund along a link: its colours from one point to the other, in the field's own order. */
export type Light = { x: number; y: number; stops: [number, string][]; width: number; strength: number }
/** From one point to another, as far as it is drawn: the link itself, or else the light that lies over it. */
export type Link = { ax: number; ay: number; bx: number; by: number; alpha: number; light: Light | null }
export type Frame = { dots: readonly Dot[]; links: readonly Link[]; pen: CanvasRenderingContext2D }

const alphaOf = (style: string) => {
  const parts = style.match(/[\d.]+/g)
  return style.startsWith('rgba') && parts ? Number(parts[3]) : 1
}

export function listen(canvas: HTMLCanvasElement, told: (frame: Frame) => void) {
  const pen = canvas.getContext('2d')
  if (!pen) return () => {}
  const real = CanvasRenderingContext2D.prototype
  const dots: Dot[] = []
  const links: Link[] = []
  let count = 0
  let from = { x: 0, y: 0 }
  // Links of about one strength share a stroke, so its style is read once.
  let stroke: { alpha: number; light: Light | null } | null = null
  const lights = new WeakMap<CanvasGradient, Light>()
  let whole = false
  let telling = false
  let silent = false

  const tell = () => {
    telling = false
    if (silent || !whole || !count) return
    dots.length = count
    pen.save()
    // What is drawn from here on is not the field's.
    silent = true
    told({ dots, links, pen })
    silent = false
    pen.restore()
  }

  pen.clearRect = function (...box) {
    if (!silent) {
      count = 0
      links.length = 0
      whole = true
      // After the field's own frame, and before the browser paints it.
      if (!telling) { telling = true; queueMicrotask(tell) }
    }
    real.clearRect.apply(this, box)
  }
  pen.createLinearGradient = function (x0, y0, x1, y1) {
    const gradient = real.createLinearGradient.call(this, x0, y0, x1, y1)
    if (silent) return gradient
    const light: Light = { x: x0, y: y0, stops: [], width: 1, strength: 0 }
    lights.set(gradient, light)
    gradient.addColorStop = (at, colour) => {
      light.stops.push([at, colour])
      light.strength = Math.max(light.strength, alphaOf(colour))
      CanvasGradient.prototype.addColorStop.call(gradient, at, colour)
    }
    return gradient
  }
  pen.beginPath = function () {
    stroke = null
    real.beginPath.call(this)
  }
  pen.moveTo = function (x, y) {
    from = { x, y }
    real.moveTo.call(this, x, y)
  }
  pen.lineTo = function (x, y) {
    if (!silent) {
      if (!stroke) {
        const style = this.strokeStyle
        const light = typeof style === 'string' ? null : lights.get(style as CanvasGradient) ?? null
        if (light) light.width = this.lineWidth
        stroke = { alpha: typeof style === 'string' ? alphaOf(style) : 0, light }
      }
      links.push({ ax: from.x, ay: from.y, bx: x, by: y, ...stroke })
    }
    real.lineTo.call(this, x, y)
  }
  pen.arc = function (x, y, r, start, end, back) {
    if (!silent) {
      const dot = dots[count] ??= { x, y, r, alpha: 1, colour: '', name: null, said: 0, font: '' }
      dot.x = x
      dot.y = y
      dot.r = r
      dot.alpha = this.globalAlpha
      dot.name = null
      count++
    }
    real.arc.call(this, x, y, r, start, end, back)
  }
  pen.fill = function (...how: unknown[]) {
    if (!silent && count) dots[count - 1].colour = String(this.fillStyle)
    ;(real.fill as (...a: unknown[]) => void).apply(this, how)
  }
  pen.fillText = function (text, x, y, width) {
    if (!silent && count) {
      dots[count - 1].name = text
      dots[count - 1].said = this.globalAlpha
      dots[count - 1].font = this.font
    }
    if (width === undefined) real.fillText.call(this, text, x, y)
    else real.fillText.call(this, text, x, y, width)
  }

  return () => {
    silent = true
    for (const name of ['clearRect', 'createLinearGradient', 'beginPath', 'moveTo', 'lineTo', 'arc', 'fill', 'fillText'] as const) delete (pen as Partial<CanvasRenderingContext2D>)[name]
  }
}
