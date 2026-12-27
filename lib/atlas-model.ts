/**
 * The weekly relationship atlas as the backend serves it (`/v1/atlas*`), read
 * defensively: a malformed entry is dropped, never invented, and a payload that
 * is not an atlas at all reads as `null`.
 *
 * What a reader receives depends on their tier (backend rule 7, FV-31):
 * - signed out: the signed-in map, less detailed: each zone's true centre, its real
 *   outline (rings that set apart fewer than three companies dropped), its leaders by
 *   market value, and its real density as banded unnamed squares; no company has a
 *   position, and only tie counts join zones;
 * - free (signed in): the real map of the newest week;
 * - Pro: the same with history, movement, the total lens and the tools (`access.pro`;
 *   `atlas.pro` is not registered yet, so nobody is Pro in production).
 */

export type AtlasTier = 'signedOut' | 'free' | 'pro'
export type AtlasDenial = 'sign_in_required' | 'pro_required' | 'history_unavailable'

export type AtlasAccess = {
  tier: AtlasTier
  maxLevel: number
  historyWeeks: number
  lines: boolean
  bundleTies: boolean
  truePositions: boolean
  movement: boolean
  /** Pro: earlier weeks, movement, the total lens, influence and the tools. */
  pro: boolean
}

/** What a map is built on: moves beyond the market (default) or total co-movement (Pro). */
export type AtlasLens = 'residual' | 'total'

export type AtlasPoint = [number, number]
/** A zone's outline: closed rings drawn even-odd (a ring inside another is a hole, inside that an island). */
export type AtlasContour = { type: 'rings'; coverage: number; rings: AtlasPoint[][] }

export type AtlasZone = {
  zoneId: string
  label: string
  memberCount: number
  /**
   * Where the name sits, the same in every tier: the middle of the largest public ring (`publicRings`). A region
   * with no public ring (signed in only) is named at its own largest ring; null without an outline.
   */
  x: number | null
  y: number | null
  contour: AtlasContour | null
  /**
   * Which of `contour.rings` every tier receives, in order: the signed-out outline (backend `publicRings`, FV-31).
   * The map is laid out from these alone; the other rings, signed in only, are drawn on top and move nothing.
   * Signed out every ring is public, and so is every ring from a backend that does not send the field.
   */
  publicRings: number[]
  /** Pro only: the same outline with large companies counting more (region size by market value). */
  contourByValue: AtlasContour | null
  /** Its largest companies: signed in by symbol, signed out with their names (and never a place). */
  leaders: AtlasCompanyRef[]
  /** What the name comes from: a theme, a sector or an industry. */
  labelSource: AtlasLabelSource | null
  /** Signed in only: the share of its companies that carry the name, 0–1. */
  labelSupport: number | null
  /** Signed in only. */
  dominantSector: string | null
  totalMarketCap: number | null
  /** Signed in only: mean correlation among its companies (how tightly they move together). */
  cohesion: number | null
  /** Signed in only: mean map accuracy of its companies, 0–1. */
  fidelity: number | null
  /** Signed out only: where its companies are, as banded unnamed squares (none signed in: the balls say it). */
  density: AtlasDensity[]
}

/**
 * Signed out: a square of a power-of-two quadtree holding at least three of a zone's companies, counted
 * by band. Squares are nested or disjoint; a square counts its area less the smaller squares listed inside it.
 */
export type AtlasDensity = { x: number; y: number; side: number; countMin: number; countMax: number | null }

export type AtlasLabelSource = 'theme' | 'sector' | 'industry'
const LABEL_SOURCES: readonly AtlasLabelSource[] = ['theme', 'sector', 'industry']

export type AtlasNode = {
  symbol: string
  name: string | null
  zoneId: string
  x: number
  y: number
  level: number
  /** 0 (largest) to 3, in four steps of market value. */
  size: number
  /** Ball radius in the prototype's map units (0.06–0.28): continuous in market value, else from the step. */
  bulk: number
  /** Signed in only: how many companies move with it beyond the market (the "Most connected" order). */
  reach: number | null
  /** Signed in only: its reach against the strongest company in its region, 0–1; it sinks the ground. */
  well: number | null
  /** Signed in only: no tie clearly above the market's average, so it moves on its own. */
  loner: boolean
  /** Signed in only: its regions by share of its strongest ties, largest first; the ring of a ball between regions. */
  memberships: AtlasShare[]
  /** Signed in only: share of its 10 strongest ties among its 10 nearest on the map, 0–1. */
  fidelity: number | null
  /** Signed in only: theme ids from the thematic funds that hold it. */
  themes: string[]
  /** Signed in only: market value, when known. */
  marketCap: number | null
}

export type AtlasShare = { zoneId: string; share: number }

export type AtlasLine = { source: string; target: string; zoneId: string; correlation: number | null }
export type AtlasTie = { source: string; target: string; correlation: number | null }
export type AtlasBundle = { zoneA: string; zoneB: string; tieCount: number; structural: boolean; ties: AtlasTie[]; meanCorrelation: number | null }

export type AtlasComparison = 'higher' | 'lower' | 'usual'
/** Signed in only: the week's average correlation beyond the market, against the last year's weeks. */
export type AtlasMarketCorrelation = { value: number; comparedWithLastYear: AtlasComparison | null; weeksCompared: number }

export type AtlasOverview = {
  asOf: string
  companyCount: number
  zoneCount: number
  access: AtlasAccess
  level: number
  zones: AtlasZone[]
  nodes: AtlasNode[]
  lines: AtlasLine[]
  bundles: AtlasBundle[]
  marketCorrelation: AtlasMarketCorrelation | null
  lens: AtlasLens
  /** Signed in only: the week's largest reach over every company, for "Moves with others". */
  reachMax: number | null
}

export type AtlasCompanyRef = { symbol: string; name: string | null }
export type AtlasTrend = 'stronger' | 'weaker'
export type AtlasMove = { percent: number; day: string }
export type AtlasNeighbour = AtlasCompanyRef & {
  zoneId: string | null
  correlation: number
  /** Signed in only: the pair's correlation with the market left in. */
  total: number | null
  /** Pro only: the last six months against the six before, when the change is beyond the noise. */
  trend: AtlasTrend | null
  /** The related company's last daily move and the day it was made, served with the panel (ENG-272); null when either is absent. */
  move: AtlasMove | null
}
export type AtlasThemeRef = { themeId: string; label: string }
export type AtlasMembership = { zoneId: string; label: string | null; share: number }

export type AtlasCompanyPanel = {
  asOf: string
  access: AtlasAccess
  symbol: string
  name: string | null
  sector: string | null
  industry: string | null
  country: string | null
  zoneId: string
  zoneLabel: string | null
  /** Signed out: the zone's fixed leaders. Signed in: empty, the neighbours say more. */
  zoneLeaders: AtlasCompanyRef[]
  memberships: AtlasMembership[]
  /** Signed out: the five strongest ties, at two decimals. Signed in: every tie. */
  neighbours: AtlasNeighbour[]
  /** How many ties the company has, including those not sent to this reader. */
  neighbourCount: number
  marketCap: number | null
  /** Signed in only: themes the thematic funds give it. */
  themes: AtlasThemeRef[]
  /** Signed in only: its map accuracy, 0–1. */
  fidelity: number | null
  lens: AtlasLens
  /** Signed in only: no tie clearly above the market's average. */
  loner: boolean
  /** Signed in only: how many companies move with it beyond the market. */
  reach: number | null
  /** Signed in only: annualised 20-session volatility, as a fraction. */
  volatility20d: number | null
  /** Signed in only: its true place and level; a signed-out panel never carries a position (the keys are absent). */
  x?: number | null
  y?: number | null
  level?: number | null
}

export type AtlasZoneMember = AtlasCompanyRef & { share: number | null; marketCap: number | null; industry: string | null }
export type AtlasSubIndustry = { industry: string; count: number }
export type AtlasRelevant = AtlasCompanyRef & { zoneId: string | null; share: number }
export type AtlasZoneLink = { zoneId: string; tieCount: number; meanCorrelation: number | null }

export type AtlasZonePanel = {
  asOf: string
  access: AtlasAccess
  zoneId: string
  label: string
  memberCount: number
  leaders: AtlasCompanyRef[]
  /** Signed in only: the whole zone. */
  members: AtlasZoneMember[]
  labelSource: AtlasLabelSource | null
  labelSupport: number | null
  dominantSector: string | null
  totalMarketCap: number | null
  cohesion: number | null
  fidelity: number | null
  /** Signed in only: members whose strongest ties also reach another region. */
  sharedCount: number | null
  subIndustries: AtlasSubIndustry[]
  /** Signed in only: companies anywhere with weight here, by importance times that weight. */
  relevant: AtlasRelevant[]
  /** Signed in only: the regions it is tied to, most ties first. */
  links: AtlasZoneLink[]
}

export const SIZE_STEPS = 4
export const ATLAS_MAX_LEVEL = 3
const TIERS: readonly AtlasTier[] = ['signedOut', 'free', 'pro']
const DENIALS: readonly AtlasDenial[] = ['sign_in_required', 'pro_required', 'history_unavailable']

type Raw = Record<string, unknown>

function record(value: unknown): Raw | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : null
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** The markets of the world close on different days: a move without its day says too little to be shown. */
function moveOf(percent: unknown, day: unknown): AtlasMove | null {
  const value = finite(percent)
  return value !== null && typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? { percent: value, day } : null
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function positive(value: unknown): number | null {
  const number = finite(value)
  return number !== null && number > 0 ? number : null
}

function correlation(value: unknown): number | null {
  const number = finite(value)
  return number !== null && number >= -1 && number <= 1 ? number : null
}

function whole(value: unknown, fallback = 0): number {
  const number = finite(value)
  return number === null ? fallback : Math.max(0, Math.round(number))
}

export function atlasDenial(value: unknown): AtlasDenial | null {
  const detail = record(value)?.detail
  return DENIALS.includes(detail as AtlasDenial) ? (detail as AtlasDenial) : null
}

export function parseAccess(value: unknown): AtlasAccess | null {
  const raw = record(value)
  if (!raw || !TIERS.includes(raw.tier as AtlasTier)) return null
  return {
    tier: raw.tier as AtlasTier,
    maxLevel: Math.min(ATLAS_MAX_LEVEL, whole(raw.maxLevel, 1)),
    historyWeeks: whole(raw.historyWeeks),
    lines: raw.lines === true,
    bundleTies: raw.bundleTies === true,
    truePositions: raw.truePositions === true,
    movement: raw.movement === true,
    pro: raw.pro === true || raw.tier === 'pro',
  }
}

function parsePoint(value: unknown): AtlasPoint | null {
  if (!Array.isArray(value) || value.length !== 2) return null
  const [x, y] = value.map(finite)
  return x === null || y === null ? null : [x, y]
}

/**
 * A zone's outline: `{type: 'rings', coverage, rings}` as the feature store writes it, or one bare ring.
 * A ring needs three readable points; anything else (a circle included) is no outline at all.
 */
export function parseContour(value: unknown): AtlasContour | null {
  return readContour(value).contour
}

/** The outline, and for each ring kept the index it was sent at (a bare ring is ring 0). */
function readContour(value: unknown): { contour: AtlasContour | null; sentAt: number[] } {
  const ringOf = (ring: unknown) => {
    const points = list(ring).map(parsePoint)
    return points.length >= 3 && points.every((point) => point !== null) ? (points as AtlasPoint[]) : null
  }
  const none = { contour: null, sentAt: [] }
  if (Array.isArray(value)) {
    const ring = ringOf(value)
    return ring ? { contour: { type: 'rings', coverage: 0.8, rings: [ring] }, sentAt: [0] } : none
  }
  const raw = record(value)
  if (!raw || raw.type !== 'rings') return none
  const rings: AtlasPoint[][] = []
  const sentAt: number[] = []
  list(raw.rings).forEach((entry, index) => {
    const ring = ringOf(entry)
    if (ring) {
      rings.push(ring)
      sentAt.push(index)
    }
  })
  const coverage = unit(raw.coverage)
  return rings.length ? { contour: { type: 'rings', coverage: coverage !== null && coverage > 0 ? coverage : 0.8, rings }, sentAt } : none
}

/**
 * Which rings of the outline as read are public: those the backend lists by their sent index in `publicRings`.
 * Signed out, or with no list at all (an older backend), every ring is.
 */
function readPublicRings(value: unknown, sentAt: readonly number[], signedOut: boolean): number[] {
  const every = sentAt.map((_, index) => index)
  if (signedOut || !Array.isArray(value)) return every
  const listed = new Set(value.filter((entry): entry is number => Number.isInteger(entry)))
  return every.filter((index) => listed.has(sentAt[index]))
}

/** A region's public outline: its rings every tier receives (`publicRings`); null when it has none. */
export function publicContour(zone: Pick<AtlasZone, 'contour' | 'publicRings'>): AtlasContour | null {
  const { contour, publicRings } = zone
  if (!contour) return null
  const rings = publicRings.map((index) => contour.rings[index]).filter((ring): ring is AtlasPoint[] => ring !== undefined)
  return rings.length ? { ...contour, rings } : null
}

/** Signed area of a ring (shoelace); its absolute value ranks rings by size. */
export function ringArea(ring: AtlasPoint[]): number {
  let area = 0
  for (let i = 0; i < ring.length; i += 1) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[(i + 1) % ring.length]
    area += ax * by - bx * ay
  }
  return area / 2
}

/** Where a zone's name goes: the middle of its largest ring. */
export function contourAnchor(contour: AtlasContour | null): AtlasPoint | null {
  if (!contour) return null
  const ring = [...contour.rings].sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0]
  const sum = ring.reduce<AtlasPoint>((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0])
  return [sum[0] / ring.length, sum[1] / ring.length]
}

/** What a signed-in reader alone receives about a region: signed out it is never kept, whatever arrives. */
const SIGNED_IN_ZONE_FACTS = { contourByValue: null, labelSupport: null, dominantSector: null, totalMarketCap: null, cohesion: null, fidelity: null } as const

function parseZone(value: unknown, signedOut = false): AtlasZone | null {
  const raw = record(value)
  const zoneId = text(raw?.zoneId)
  if (!raw || !zoneId) return null
  const { contour, sentAt } = readContour(raw.contour)
  const publicRings = readPublicRings(raw.publicRings, sentAt, signedOut)
  // One anchor for every tier: the middle of the largest public ring, which signed-out and signed-in readers
  // both receive. A centre the backend sends is not used, so a name never moves between tiers (FV-31). A region
  // with no public ring is on the signed-in map only: it is named at its own largest ring, and moves nothing.
  const anchor = contourAnchor(publicContour({ contour, publicRings })) ?? contourAnchor(contour)
  return {
    zoneId,
    label: text(raw.label) ?? 'Unlabelled',
    memberCount: whole(raw.memberCount),
    x: anchor ? anchor[0] : null,
    y: anchor ? anchor[1] : null,
    contour,
    publicRings,
    contourByValue: parseContour(raw.contourByValue),
    leaders: leaderRefs(raw.leaders),
    ...zoneFacts(raw),
    density: parseDensity(raw.density),
    // defence in depth: a signed-out answer that carried signed-in facts is read as if it had not
    ...(signedOut ? SIGNED_IN_ZONE_FACTS : {}),
  }
}

/** A zone's leaders: symbols signed in, `{symbol, name}` signed out; four at most, each once. */
function leaderRefs(value: unknown): AtlasCompanyRef[] {
  const leaders: AtlasCompanyRef[] = []
  for (const entry of list(value)) {
    const ref = typeof entry === 'string' ? (text(entry) ? { symbol: text(entry) as string, name: null } : null) : parseRef(entry)
    if (ref && !leaders.some((leader) => leader.symbol === ref.symbol)) leaders.push(ref)
  }
  return leaders.slice(0, 4)
}

const DENSITY_MIN = 3

/** A zone's density squares; a square that is malformed, or counts fewer than three, is dropped. */
export function parseDensity(value: unknown): AtlasDensity[] {
  const squares: AtlasDensity[] = []
  for (const entry of list(value).map(record)) {
    const x = finite(entry?.x)
    const y = finite(entry?.y)
    const side = positive(entry?.side)
    const countMin = finite(entry?.countMin)
    // `countMax` is null for the open top band ("21+"); anything else must be a whole number.
    const open = entry?.countMax === null
    const countMax = open ? null : finite(entry?.countMax)
    if (x === null || y === null || side === null || countMin === null || !Number.isInteger(countMin) || countMin < DENSITY_MIN) continue
    if (!open && (countMax === null || !Number.isInteger(countMax) || countMax < countMin)) continue
    squares.push({ x, y, side, countMin, countMax })
  }
  return squares
}

/** A density square's band as the reader reads it: "6–10", or "21+" when it has no top. */
export function densityBand(square: Pick<AtlasDensity, 'countMin' | 'countMax'>): string {
  return square.countMax === null ? `${square.countMin}+` : `${square.countMin}–${square.countMax}`
}

function zoneFacts(raw: Raw) {
  return {
    labelSource: LABEL_SOURCES.includes(raw.labelSource as AtlasLabelSource) ? (raw.labelSource as AtlasLabelSource) : null,
    labelSupport: unit(raw.labelSupport),
    dominantSector: text(raw.dominantSector),
    totalMarketCap: positive(raw.totalMarketCap),
    cohesion: correlation(raw.cohesion),
    fidelity: unit(raw.fidelity),
  }
}

function unit(value: unknown): number | null {
  const number = finite(value)
  return number === null || number < 0 || number > 1 ? null : number
}

/** Market value at which a company moves up a size step, largest first. */
export const CAP_STEPS = [200e9, 50e9, 10e9] as const

/** A size step from a market value, so a company keeps its size whichever area it was loaded with. */
export function capStep(marketCap: number): number {
  const step = CAP_STEPS.findIndex((threshold) => marketCap >= threshold)
  return step === -1 ? SIZE_STEPS - 1 : step
}

/** Log market value at which a ball is largest; above it every ball is the same size. */
const CAP_TOP = Math.log1p(4e12 / 1e6)
/** Market value a size step stands for when only the step arrives (signed out, or no value). */
const STEP_CAPS = [...CAP_STEPS, 3e9]

/**
 * A ball's radius from its market value, as the approved prototype draws it: log value against the
 * largest, small companies all at the floor. A fixed top keeps a company's size whichever area loaded it.
 */
export function capBulk(marketCap: number): number {
  const norm = Math.min(1, Math.log1p(Math.max(0, marketCap) / 1e6) / CAP_TOP)
  return 0.06 + 0.22 * Math.pow(Math.max(0, Math.min(1, (norm - 0.35) / 0.65)), 1.4)
}

function parseShares(value: unknown): AtlasShare[] {
  const shares: AtlasShare[] = []
  for (const raw of list(value).map(record)) {
    const zoneId = text(raw?.zoneId)
    const share = finite(raw?.share)
    if (!zoneId || share === null || share <= 0 || share > 1 || shares.some((item) => item.zoneId === zoneId)) continue
    shares.push({ zoneId, share })
  }
  return shares.sort((a, b) => b.share - a.share)
}

/** Four size steps by rank, largest first: the same cut the backend uses signed out. */
export function sizeSteps(values: Map<string, number>): Map<string, number> {
  const ranked = [...values.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return new Map(ranked.map(([symbol], rank) => [symbol, Math.min(SIZE_STEPS - 1, Math.floor((rank * SIZE_STEPS) / Math.max(1, ranked.length)))]))
}

function share01(value: unknown): number | null {
  const number = finite(value)
  return number === null || number < 0 || number > 1 ? null : number
}

const THEME_ID = /^[A-Za-z0-9][A-Za-z0-9_.\-]{0,63}$/

function themeIds(value: unknown): string[] {
  const ids = list(value).map(text).filter((id): id is string => id !== null && THEME_ID.test(id))
  return [...new Set(ids)]
}

export function parseNodes(values: unknown[]): AtlasNode[] {
  type Valid = { raw: Raw; symbol: string; zoneId: string; x: number; y: number }
  const valid: Valid[] = []
  const seen = new Set<string>()
  for (const raw of values.map(record)) {
    const symbol = text(raw?.symbol)
    const zoneId = text(raw?.zoneId)
    const x = finite(raw?.x)
    const y = finite(raw?.y)
    if (!raw || !symbol || !zoneId || x === null || y === null || seen.has(symbol)) continue
    seen.add(symbol)
    valid.push({ raw, symbol, zoneId, x, y })
  }
  // Size is market value: signed out the backend sends the step itself; signed in it comes from the value,
  // and a company without one is ranked by importance among the others without one.
  const importance = new Map<string, number>()
  for (const { raw, symbol } of valid) {
    const value = finite(raw.importance)
    if (value !== null && finite(raw.size) === null && !positive(raw.marketCap)) importance.set(symbol, value)
  }
  const steps = sizeSteps(importance)
  return valid.map(({ raw, symbol, zoneId, x, y }) => {
    const size = finite(raw.size)
    const cap = positive(raw.marketCap)
    const well = finite(raw.well)
    const step = Math.min(SIZE_STEPS - 1, size !== null ? whole(size) : cap !== null ? capStep(cap) : steps.get(symbol) ?? SIZE_STEPS - 1)
    return {
      symbol,
      name: text(raw.name),
      zoneId,
      x,
      y,
      level: Math.min(ATLAS_MAX_LEVEL, whole(raw.level)),
      size: step,
      bulk: capBulk(cap !== null ? cap : STEP_CAPS[step]),
      reach: finite(raw.reach),
      well: well === null ? null : Math.max(0, Math.min(1, well)),
      loner: raw.loner === true,
      memberships: parseShares(raw.memberships),
      fidelity: share01(raw.fidelity),
      themes: themeIds(raw.themes),
      marketCap: cap,
    }
  })
}

export function parseLens(value: unknown): AtlasLens {
  return value === 'total' ? 'total' : 'residual'
}

function parseTie(value: unknown): AtlasTie | null {
  const raw = record(value)
  const source = text(raw?.source)
  const target = text(raw?.target)
  return source && target ? { source, target, correlation: correlation(raw?.correlation) } : null
}

const COMPARISONS: readonly AtlasComparison[] = ['higher', 'lower', 'usual']

export function parseMarketCorrelation(value: unknown): AtlasMarketCorrelation | null {
  const raw = record(value)
  const number = correlation(raw?.value)
  if (!raw || number === null) return null
  const compared = COMPARISONS.includes(raw.comparedWithLastYear as AtlasComparison) ? (raw.comparedWithLastYear as AtlasComparison) : null
  return { value: number, comparedWithLastYear: compared, weeksCompared: whole(raw.weeksCompared) }
}

export function parseOverview(value: unknown): AtlasOverview | null {
  const raw = record(value)
  const access = parseAccess(raw?.access)
  const asOf = text(raw?.asOf)
  if (!raw || !access || !asOf) return null
  const signedOut = access.tier === 'signedOut'
  const zones = list(raw.zones).map((zone) => parseZone(zone, signedOut)).filter((zone): zone is AtlasZone => zone !== null)
  const zoneIds = new Set(zones.map((zone) => zone.zoneId))
  // Signed out no company has a place (FV-31): whatever arrives as nodes is not drawn.
  const nodes = access.tier === 'signedOut' ? [] : parseNodes(list(raw.nodes)).filter((node) => zoneIds.has(node.zoneId))
  const symbols = new Set(nodes.map((node) => node.symbol))
  return {
    asOf,
    companyCount: whole(raw.companyCount),
    zoneCount: whole(raw.zoneCount, zones.length),
    access,
    level: Math.min(ATLAS_MAX_LEVEL, whole(raw.level)),
    zones,
    nodes,
    lines: list(raw.skeleton)
      .map((entry) => {
        const tie = parseTie(entry)
        const zoneId = text(record(entry)?.zoneId)
        return tie && zoneId && symbols.has(tie.source) && symbols.has(tie.target) ? { ...tie, zoneId } : null
      })
      .filter((line): line is AtlasLine => line !== null),
    bundles: list(raw.bundles)
      .map((entry) => {
        const bundle = record(entry)
        const zoneA = text(bundle?.zoneA)
        const zoneB = text(bundle?.zoneB)
        if (!bundle || !zoneA || !zoneB || !zoneIds.has(zoneA) || !zoneIds.has(zoneB)) return null
        return {
          zoneA,
          zoneB,
          tieCount: whole(bundle.tieCount),
          structural: bundle.structural === true,
          // signed out a bundle is its count alone
          ties: signedOut ? [] : list(bundle.ties).map(parseTie).filter((tie): tie is AtlasTie => tie !== null),
          meanCorrelation: signedOut ? null : correlation(bundle.meanCorrelation),
        }
      })
      .filter((bundle): bundle is AtlasBundle => bundle !== null && bundle.tieCount > 0),
    marketCorrelation: signedOut ? null : parseMarketCorrelation(raw.marketCorrelation),
    lens: parseLens(raw.lens),
    reachMax: signedOut ? null : positive(raw.reachMax),
  }
}

function parseRef(value: unknown): AtlasCompanyRef | null {
  const raw = record(value)
  const symbol = text(raw?.symbol)
  return symbol ? { symbol, name: text(raw?.name) } : null
}

function refs(value: unknown): AtlasCompanyRef[] {
  return list(value).map(parseRef).filter((ref): ref is AtlasCompanyRef => ref !== null)
}

export function parseCompanyPanel(value: unknown): AtlasCompanyPanel | null {
  const raw = record(value)
  const access = parseAccess(raw?.access)
  const symbol = text(raw?.symbol)
  const zoneId = text(raw?.zoneId)
  const asOf = text(raw?.asOf)
  if (!raw || !access || !symbol || !zoneId || !asOf) return null
  const signedOut = access.tier === 'signedOut'
  const neighbours = list(raw.neighbours)
    .map((entry) => {
      const ref = parseRef(entry)
      const item = record(entry)
      const value = finite(item?.correlation)
      const trend: AtlasTrend | null = item?.trend === 'stronger' || item?.trend === 'weaker' ? item.trend : null
      // signed out a tie is as served (its daily move too, ENG-272), less the total and the trend
      return ref && value !== null ? { ...ref, zoneId: text(item?.zoneId), correlation: value, total: signedOut ? null : correlation(item?.total), trend: signedOut ? null : trend, move: moveOf(item?.changePercent, item?.changeAsOf) } : null
    })
    .filter((item): item is AtlasNeighbour => item !== null)
  const count = finite(raw.neighbourCount)
  return {
    asOf,
    access,
    symbol,
    name: text(raw.name),
    sector: text(raw.sector),
    industry: text(raw.industry),
    country: text(raw.country),
    zoneId,
    zoneLabel: text(raw.zoneLabel),
    zoneLeaders: refs(raw.zoneLeaders),
    memberships: list(raw.memberships)
      .map((entry) => {
        const item = record(entry)
        const id = text(item?.zoneId)
        const share = finite(item?.share)
        return id && share !== null ? { zoneId: id, label: text(item?.label), share } : null
      })
      .filter((item): item is AtlasMembership => item !== null),
    neighbours,
    neighbourCount: count !== null && Number.isInteger(count) && count >= neighbours.length ? count : neighbours.length,
    // what only a signed-in reader receives is never kept signed out, whatever arrives
    marketCap: signedOut ? null : finite(raw.marketCap),
    themes: signedOut ? [] : parseThemeRefs(raw.themes),
    fidelity: signedOut ? null : share01(raw.fidelity),
    lens: parseLens(raw.lens),
    loner: raw.loner === true,
    reach: signedOut ? null : finite(raw.reach),
    volatility20d: signedOut ? null : positive(raw.volatility20d),
    // Signed out a panel never carries a place, not even as null: the keys are left out (ENG-232).
    ...(access.tier === 'signedOut' ? {} : {
      x: finite(raw.x),
      y: finite(raw.y),
      level: finite(raw.level) === null ? null : Math.min(ATLAS_MAX_LEVEL, whole(raw.level)),
    }),
  }
}

export function parseThemeRefs(value: unknown): AtlasThemeRef[] {
  const refs: AtlasThemeRef[] = []
  for (const entry of list(value)) {
    const item = record(entry)
    const themeId = text(item?.themeId)
    if (!themeId || !THEME_ID.test(themeId) || refs.some((ref) => ref.themeId === themeId)) continue
    refs.push({ themeId, label: text(item?.label) ?? themeId })
  }
  return refs
}

export function parseZonePanel(value: unknown): AtlasZonePanel | null {
  const raw = record(value)
  const access = parseAccess(raw?.access)
  const zoneId = text(raw?.zoneId)
  const asOf = text(raw?.asOf)
  if (!raw || !access || !zoneId || !asOf) return null
  return {
    asOf,
    access,
    zoneId,
    label: text(raw.label) ?? 'Unlabelled',
    memberCount: whole(raw.memberCount),
    leaders: refs(raw.leaders),
    members: list(raw.members)
      .map((entry) => {
        const ref = parseRef(entry)
        const item = record(entry)
        return ref ? { ...ref, share: finite(item?.share), marketCap: finite(item?.marketCap), industry: text(item?.industry) } : null
      })
      .filter((item): item is AtlasZoneMember => item !== null),
    ...zoneFacts(raw),
    sharedCount: finite(raw.sharedCount) === null ? null : whole(raw.sharedCount),
    subIndustries: list(raw.subIndustries)
      .map((entry) => {
        const item = record(entry)
        const industry = text(item?.industry)
        const count = finite(item?.count)
        return industry && count !== null && count > 0 ? { industry, count: Math.round(count) } : null
      })
      .filter((item): item is AtlasSubIndustry => item !== null),
    relevant: list(raw.relevant)
      .map((entry) => {
        const ref = parseRef(entry)
        const share = unit(record(entry)?.share)
        return ref && share !== null && share > 0 ? { ...ref, zoneId: text(record(entry)?.zoneId), share } : null
      })
      .filter((item): item is AtlasRelevant => item !== null),
    links: parseZoneLinks(zoneId, raw),
  }
}

/** A region's ties to other regions, from its bundles (or links already read), most ties first. */
function parseZoneLinks(zoneId: string, raw: Raw): AtlasZoneLink[] {
  const links: AtlasZoneLink[] = []
  for (const entry of list(raw.links)) {
    const item = record(entry)
    const other = text(item?.zoneId)
    const tieCount = finite(item?.tieCount)
    if (other && tieCount !== null && tieCount > 0) links.push({ zoneId: other, tieCount: Math.round(tieCount), meanCorrelation: correlation(item?.meanCorrelation) })
  }
  for (const entry of list(raw.bundles)) {
    const item = record(entry)
    const a = text(item?.zoneA)
    const b = text(item?.zoneB)
    const tieCount = finite(item?.tieCount)
    if (!a || !b || tieCount === null || tieCount <= 0 || (a !== zoneId && b !== zoneId)) continue
    const other = a === zoneId ? b : a
    if (other !== zoneId && !links.some((link) => link.zoneId === other)) links.push({ zoneId: other, tieCount: Math.round(tieCount), meanCorrelation: correlation(item?.meanCorrelation) })
  }
  return links.sort((x, y) => y.tieCount - x.tieCount || x.zoneId.localeCompare(y.zoneId))
}

export const ATLAS_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function atlasDate(value: string | null | undefined): string | null {
  const date = (value ?? '').trim()
  return ATLAS_DATE_PATTERN.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ? date : null
}

export type OverviewOptions = { asOf?: string | null; lens?: AtlasLens }

/**
 * The local route for an overview; signed-out readers never send a level above 1 or an area.
 * An earlier week (`asOf`) and the total lens are Pro; the residual lens is the default and is not sent.
 */
export function atlasOverviewPath(level: number, bbox?: [number, number, number, number] | null, options: OverviewOptions = {}): string {
  const params = new URLSearchParams({ level: String(Math.max(0, Math.min(ATLAS_MAX_LEVEL, Math.round(level)))) })
  if (bbox) params.set('bbox', bbox.map((value) => value.toFixed(3)).join(','))
  const asOf = atlasDate(options.asOf)
  if (asOf) params.set('asOf', asOf)
  if (options.lens === 'total') params.set('lens', 'total')
  return `/api/atlas?${params.toString()}`
}

export const ATLAS_SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9.\-^=]{0,23}$/

export function atlasSymbol(value: string | null | undefined): string | null {
  const symbol = (value ?? '').trim().toUpperCase()
  return ATLAS_SYMBOL_PATTERN.test(symbol) ? symbol : null
}

export const ATLAS_ZONE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:\-]{0,79}$/

export function atlasZoneId(value: string | null | undefined): string | null {
  const zone = (value ?? '').trim()
  return ATLAS_ZONE_PATTERN.test(zone) ? zone : null
}
