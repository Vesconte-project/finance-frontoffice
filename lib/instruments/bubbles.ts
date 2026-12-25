/** Bubbles that keep near their own place without covering each other. */

export type Bubble = { key: string; x: number; y: number; r: number }

/**
 * Moves overlapping bubbles apart, a little at a time, each pulled back to where it belongs
 * and kept inside the box. The same input always gives the same picture.
 */
export function spreadBubbles(wanted: readonly Bubble[], width: number, height: number, gap = 2, rounds = 260): Bubble[] {
  const placed = wanted.map((bubble) => ({ ...bubble }))
  for (let round = 0; round < rounds; round += 1) {
    // The pull home fades and stops, so the last rounds only part what still touches.
    const pull = 0.06 * Math.max(0, 1 - round / (rounds * 0.6))
    placed.forEach((bubble, index) => {
      bubble.x += (wanted[index].x - bubble.x) * pull
      bubble.y += (wanted[index].y - bubble.y) * pull
    })
    for (let a = 0; a < placed.length; a += 1) {
      for (let b = a + 1; b < placed.length; b += 1) {
        const one = placed[a], two = placed[b], need = one.r + two.r + gap
        let dx = two.x - one.x, dy = two.y - one.y, apart = Math.hypot(dx, dy)
        if (apart >= need) continue
        if (apart < 0.01) { dx = 0.01 * (a % 2 ? 1 : -1); dy = 0.01; apart = Math.hypot(dx, dy) }
        const push = (need - apart) / apart, heavy = (one.r * one.r) / (one.r * one.r + two.r * two.r)
        one.x -= dx * push * (1 - heavy); one.y -= dy * push * (1 - heavy)
        two.x += dx * push * heavy; two.y += dy * push * heavy
      }
    }
    for (const bubble of placed) {
      bubble.x = Math.max(bubble.r + 1, Math.min(width - bubble.r - 1, bubble.x))
      bubble.y = Math.max(bubble.r + 1, Math.min(height - bubble.r - 1, bubble.y))
    }
  }
  return placed
}

/** How far from its middle a bubble is pressed: a small one from around it too, up to half of the way to the next. */
export function reachOf(bubble: Bubble, all: readonly Bubble[], reach = 22): number {
  const free = Math.min(...all.filter((other) => other.key !== bubble.key).map((other) => Math.hypot(other.x - bubble.x, other.y - bubble.y) - other.r - bubble.r))
  return Math.max(bubble.r, Math.min(reach, bubble.r + free / 2))
}
