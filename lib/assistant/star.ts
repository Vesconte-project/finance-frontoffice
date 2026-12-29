/*
 * The assistant's star and the network it sits in, as plain shapes: the page draws them in React
 * and the conversation's frame draws them on its own.
 */

/** Four points, on a 24 by 24 field. */
export const STAR = 'M12 2.6l2 5.9a2.4 2.4 0 0 0 1.5 1.5l5.9 2-5.9 2a2.4 2.4 0 0 0-1.5 1.5l-2 5.9-2-5.9A2.4 2.4 0 0 0 8.5 14l-5.9-2 5.9-2A2.4 2.4 0 0 0 10 8.5z'

/** The star of the closed button, with a small one beside it, on a 28 by 28 field; the large one stands at (-1, 2). */
export const SMALL_STAR = 'M22.5 1.5l.9 2.7a1 1 0 0 0 .6.6l2.7.9-2.7.9a1 1 0 0 0-.6.6l-.9 2.7-.9-2.7a1 1 0 0 0-.6-.6l-2.7-.9 2.7-.9a1 1 0 0 0 .6-.6z'

const NODES = [[26, 96], [70, 40], [118, 84], [168, 30], [206, 66], [262, 22], [300, 88], [344, 44], [392, 92], [150, 112], [238, 112], [54, 14], [372, 12]] as const
const LINKS = [[0, 1], [1, 2], [2, 4], [3, 4], [4, 5], [4, 6], [6, 7], [7, 8], [2, 9], [4, 10], [6, 10], [1, 11], [7, 12], [3, 1], [5, 7]] as const
/** The star's own node. */
const CENTRE = 4
const [X, Y] = NODES[CENTRE]
const SCALE = 1.2

/** A network around the star, on a 412 by 132 field: the attributes of each shape, in the order they are drawn. */
export const NETWORK = {
  width: 412,
  height: 132,
  /** `near` ones touch the star. */
  lines: LINKS.map(([from, to]) => ({
    x1: NODES[from][0], y1: NODES[from][1], x2: NODES[to][0], y2: NODES[to][1], near: ([from, to] as number[]).includes(CENTRE),
  })),
  dots: NODES.flatMap(([cx, cy], index) => (index === CENTRE ? [] : [{ cx, cy, r: 3 + (index % 3) }])),
  disc: { cx: X, cy: Y, r: 25 },
  star: { d: STAR, transform: `translate(${X - 12 * SCALE} ${Y - 12 * SCALE}) scale(${SCALE})` },
}
