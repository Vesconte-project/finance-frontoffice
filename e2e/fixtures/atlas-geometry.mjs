/**
 * Region geometry for the synthetic atlas, used ONLY by the Playwright backend stub.
 *
 * Fixture regions are built the way the real ones are (FV-31: a contact sheet never
 * shows shapes production would not): outlines are the line holding 80% of a zone's
 * weight in a Gaussian density of its companies (ported from finance-feature-store
 * `zone_contours`), so they come out irregular, with bays, islands and holes; the
 * signed-out projection keeps the rings that set apart at least three companies and
 * counts companies in power-of-two squares (ported from finance-backend
 * `k_anonymous_rings`, `density_cells`, `density_band`). Deterministic run to run.
 */

/** A small seeded generator (mulberry32), so the fixture is the same on every run. */
export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A normal draw from a uniform generator (Box–Muller). */
export function normal(random) {
  const u = Math.max(1e-9, random())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
}

const round3 = (value) => Number(value.toFixed(3))

function medianNearestGap(points) {
  if (points.length < 2) return 1
  const nearest = points.map(([x, y], i) => {
    let best = Infinity
    points.forEach(([u, v], j) => {
      if (i !== j) best = Math.min(best, Math.hypot(x - u, y - v))
    })
    return best
  }).sort((a, b) => a - b)
  return nearest[Math.floor(nearest.length / 2)] || 1
}

/** Highest level whose cells at or above it still hold `coverage` of the total weight. */
function coverageThreshold(values, coverage) {
  const sorted = [...values].sort((a, b) => b - a)
  const total = sorted.reduce((sum, value) => sum + value, 0)
  if (total <= 0) return Infinity
  let held = 0
  for (const value of sorted) {
    held += value
    if (held >= coverage * total) return value
  }
  return sorted[sorted.length - 1]
}

/** Closed rings where `field` (rows × cols, row-major) crosses zero, in grid units (marching squares). */
function rings(field, rows, cols) {
  const at = (y, x) => field[y * cols + x]
  const point = new Map()
  const crossing = (kind, y, x) => {
    const key = `${kind},${y},${x}`
    if (!point.has(key)) {
      if (kind === 0) {
        const a = at(y, x)
        const b = at(y, x + 1)
        point.set(key, [x + a / (a - b), y])
      } else {
        const a = at(y, x)
        const b = at(y + 1, x)
        point.set(key, [x, y + a / (a - b)])
      }
    }
    return key
  }
  const table = {
    1: [['l', 'b']], 2: [['b', 'r']], 3: [['l', 'r']], 4: [['t', 'r']],
    5: [['l', 't'], ['b', 'r']], 6: [['t', 'b']], 7: [['l', 't']], 8: [['l', 't']],
    9: [['t', 'b']], 10: [['l', 'b'], ['t', 'r']], 11: [['t', 'r']], 12: [['l', 'r']],
    13: [['b', 'r']], 14: [['l', 'b']],
  }
  const links = new Map()
  const link = (p, q) => {
    if (!links.has(p)) links.set(p, [])
    links.get(p).push(q)
  }
  for (let y = 0; y < rows - 1; y += 1) {
    for (let x = 0; x < cols - 1; x += 1) {
      const a = at(y, x) > 0
      const b = at(y, x + 1) > 0
      const c = at(y + 1, x + 1) > 0
      const d = at(y + 1, x) > 0
      const kase = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0)
      if (kase === 0 || kase === 15) continue
      const edge = { t: [0, y, x], r: [1, y, x + 1], b: [0, y + 1, x], l: [1, y, x] }
      for (const [p, q] of table[kase]) {
        const pk = crossing(...edge[p])
        const qk = crossing(...edge[q])
        link(pk, qk)
        link(qk, pk)
      }
    }
  }
  const out = []
  const seen = new Set()
  for (const start of links.keys()) {
    if (seen.has(start)) continue
    const ring = [start]
    seen.add(start)
    let previous = null
    let current = start
    for (;;) {
      const following = links.get(current).find((k) => k !== previous && (!seen.has(k) || k === start))
      if (following === undefined || following === start) break
      ring.push(following)
      seen.add(following)
      previous = current
      current = following
    }
    if (ring.length >= 3) out.push(ring.map((key) => point.get(key)))
  }
  return out
}

/**
 * Each zone's outline as the feature store writes it: `{type: 'rings', coverage, rings}`, the line
 * holding `coverage` of the zone's weight in a Gaussian density of its companies (1.6 gaps wide).
 */
export function zoneContours(members, { columns = 160, coverage = 0.8 } = {}) {
  const layout = members.map((member) => [member.x, member.y])
  const gap = medianNearestGap(layout)
  const sigma = 1.6 * gap
  const pad = (2.4 / 0.55) * gap
  const x0 = Math.min(...layout.map(([x]) => x)) - pad
  const y0 = Math.min(...layout.map(([, y]) => y)) - pad
  const x1 = Math.max(...layout.map(([x]) => x)) + pad
  const y1 = Math.max(...layout.map(([, y]) => y)) + pad
  const cell = (x1 - x0) / columns
  const rows = Math.max(2, Math.round((y1 - y0) / cell))
  const reach = Math.ceil((3 * sigma) / cell)
  const out = {}
  for (const zoneId of [...new Set(members.map((member) => member.zoneId))].sort()) {
    const field = new Float64Array(rows * columns)
    for (const member of members) {
      if (member.zoneId !== zoneId) continue
      const gx = (member.x - x0) / cell - 0.5
      const gy = (member.y - y0) / cell - 0.5
      for (let y = Math.max(0, Math.trunc(gy) - reach); y < Math.min(rows, Math.trunc(gy) + reach + 2); y += 1) {
        for (let x = Math.max(0, Math.trunc(gx) - reach); x < Math.min(columns, Math.trunc(gx) + reach + 2); x += 1) {
          const d2 = ((x - gx) ** 2 + (y - gy) ** 2) * cell * cell
          field[y * columns + x] += Math.exp(-d2 / (2 * sigma * sigma))
        }
      }
    }
    const level = coverageThreshold(field, coverage)
    if (!Number.isFinite(level)) {
      out[zoneId] = null
      continue
    }
    // padded with a negative border, so every ring closes inside the grid
    const prows = rows + 2
    const pcols = columns + 2
    const padded = new Float64Array(prows * pcols).fill(-level)
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) padded[(y + 1) * pcols + x + 1] = field[y * columns + x] - level * (1 - 1e-9)
    }
    const found = rings(padded, prows, pcols).map((ring) => ring.map(([px, py]) => [round3(x0 + (px - 0.5) * cell), round3(y0 + (py - 0.5) * cell)]))
    out[zoneId] = found.length ? { type: 'rings', coverage, rings: found } : null
  }
  return out
}

// ------------------------------------------------------------ the signed-out projection

const PUBLIC_MIN = 3
const PUBLIC_BANDS = [[3, 5], [6, 10], [11, 20], [21, null]]
const PUBLIC_DENSITY_FINE = 0.5
const PUBLIC_DENSITY_DEPTH = 4

export function insideRing([x, y], ring) {
  let inside = false
  for (let i = 0; i < ring.length; i += 1) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[(i + 1) % ring.length]
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) inside = !inside
  }
  return inside
}

const ringArea = (ring) => ring.reduce((sum, [ax, ay], i) => {
  const [bx, by] = ring[(i + 1) % ring.length]
  return sum + ax * by - bx * ay
}, 0) / 2

/** The indices of the rings a signed-out reader may see: none sets apart fewer than three companies. */
export function kAnonymousRings(allRings, points) {
  const areas = allRings.map((ring) => Math.abs(ringArea(ring)))
  const around = allRings.map((ring, i) => allRings.map((_, j) => j).filter((j) => j !== i && insideRing(ring[0], allRings[j])))
  const holders = points.map((point) => allRings.map((_, j) => j).filter((j) => insideRing(point, allRings[j])))
  const alive = new Set(allRings.map((_, i) => i))
  const innermost = (candidates) => candidates.sort((a, b) => areas[a] - areas[b] || a - b)[0]
  for (;;) {
    const depth = new Map([...alive].map((i) => [i, around[i].filter((j) => alive.has(j)).length]))
    const face = new Map([...alive].map((i) => [i, 0]))
    for (const held of holders) {
      const home = innermost(held.filter((j) => alive.has(j)))
      if (home !== undefined) face.set(home, face.get(home) + 1)
    }
    const offenders = [...alive].filter((i) => (depth.get(i) % 2 === 0 ? face.get(i) < PUBLIC_MIN : face.get(i) > 0 && face.get(i) < PUBLIC_MIN))
    if (!offenders.length) return [...alive].sort((a, b) => a - b)
    const worst = offenders.sort((a, b) => depth.get(b) - depth.get(a) || areas[a] - areas[b] || b - a)[0]
    const inner = [...alive].filter((i) => innermost(around[i].filter((j) => alive.has(j))) === worst)
    alive.delete(worst)
    for (const i of inner) alive.delete(i)
  }
}

/** A zone's outline signed out: the stored rings less those `kAnonymousRings` drops; null when none is left. */
export function publicContour(stored, points) {
  if (!stored) return null
  const kept = kAnonymousRings(stored.rings, points).map((i) => stored.rings[i])
  return kept.length ? { type: stored.type, coverage: stored.coverage, rings: kept } : null
}

function densityStep(spread) {
  const value = spread > 0 && Number.isFinite(spread) ? spread : 1
  return 2 ** Math.floor(Math.log2(PUBLIC_DENSITY_FINE * value))
}

/** Where a zone's companies are, as power-of-two squares counting at least three each (backend `density_cells`). */
export function densityCells(points, spread) {
  const fine = densityStep(spread)
  const top = 2 ** PUBLIC_DENSITY_DEPTH
  const tops = new Map()
  for (const [x, y] of points) {
    const i = Math.floor(x / fine)
    const j = Math.floor(y / fine)
    const key = `${Math.floor(i / top)},${Math.floor(j / top)}`
    if (!tops.has(key)) tops.set(key, [])
    tops.get(key).push([i, j])
  }
  const out = []
  const lexMin = (cells) => cells.reduce((best, cell) => (cell[0] < best[0] || (cell[0] === best[0] && cell[1] < best[1]) ? cell : best))
  const split = (i0, j0, size, members) => {
    if (size === 1) {
      out.push([size, i0, j0, members.length])
      return
    }
    const half = size / 2
    const quarters = new Map()
    for (const [i, j] of members) {
      const key = `${Math.floor((i - i0) / half)},${Math.floor((j - j0) / half)}`
      if (!quarters.has(key)) quarters.set(key, [])
      quarters.get(key).push([i, j])
    }
    const full = [...quarters.values()].filter((quarter) => quarter.length >= PUBLIC_MIN)
      .sort((a, b) => a.length - b.length || lexMin(a)[0] - lexMin(b)[0] || lexMin(a)[1] - lexMin(b)[1])
    let left = members.length - full.reduce((sum, quarter) => sum + quarter.length, 0)
    if (left > 0 && left < PUBLIC_MIN) left += full.shift().length
    for (const quarter of full) {
      const [qi, qj] = lexMin(quarter)
      split(i0 + Math.floor((qi - i0) / half) * half, j0 + Math.floor((qj - j0) / half) * half, half, quarter)
    }
    if (left) out.push([size, i0, j0, left])
  }
  for (const [key, members] of tops) {
    const [ti, tj] = key.split(',').map(Number)
    if (members.length >= PUBLIC_MIN) split(ti * top, tj * top, top, members)
  }
  return out
    .sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2])
    .map(([size, i, j, count]) => ({ x: (i + size / 2) * fine, y: (j + size / 2) * fine, side: size * fine, count }))
}

/** A density square's count as its band: 3–5, 6–10, 11–20 or 21 and more (`countMax` null). */
export function densityBand(count) {
  const [countMin, countMax] = PUBLIC_BANDS.find(([low, high]) => count >= low && (high === null || count <= high))
  return { countMin, countMax }
}

/** What the signed-out map is built from, per zone: its companies' centre, spread and points. */
export function publicPlace(points) {
  const cx = points.reduce((sum, [x]) => sum + x, 0) / points.length
  const cy = points.reduce((sum, [, y]) => sum + y, 0) / points.length
  const distances = points.map(([x, y]) => Math.hypot(x - cx, y - cy)).sort((a, b) => a - b)
  const mid = distances.length / 2
  const spread = distances.length % 2 ? distances[Math.floor(mid)] : (distances[mid - 1] + distances[mid]) / 2
  return { centre: [cx, cy], spread, points }
}
