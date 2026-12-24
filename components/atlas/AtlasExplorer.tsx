'use client'

import { browserRead } from '@/lib/read-client'
import AtlasHelp from './AtlasHelp'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ATLAS_PICK_TICKER } from '@/lib/atlas-ticker-pick'
import { CircleHelp, Info, Layers, Maximize2, Minus, Plus, Tags, X } from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import {
  ATLAS_MAX_LEVEL,
  atlasOverviewPath,
  parseCompanyPanel,
  parseOverview,
  parseZonePanel,
  type AtlasLens,
  type AtlasLine,
  type AtlasNode,
  type AtlasOverview,
  type AtlasPoint,
  type AtlasZone,
  atlasDenial,
} from '@/lib/atlas-model'
import {
  LEVEL_ZOOM,
  RELIEF_PITCH,
  atlasBounds,
  ballRadius,
  buildSheet,
  zoneWells,
  covers,
  fitCamera,
  groundAt,
  levelForZoom,
  mapExtent,
  mostConnected,
  nodeAt,
  padBounds,
  panBy,
  toScreen,
  toGround,
  toWorld,
  visibleBounds,
  zoneAt,
  zoneHues,
  zoomAt,
  type Bounds,
  type Camera,
  type Viewport,
} from '@/lib/atlas-view'
import {
  GROUPS_KEY,
  NOTEBOOK_KEY,
  alignWeek,
  basketCentre,
  browserStorage,
  farTies,
  frameAt,
  groupKey,
  influencePill,
  insidePolygon,
  loadList,
  meanAccuracy,
  noteTitle,
  parseGroups,
  parseNotes,
  pathOf,
  playWeek,
  saveList,
  selectionSummary,
  regionMovers,
  spanAgo,
  thenAndNow,
  timelineNote,
  trackedWeek,
  todayFrame,
  weekLabel,
  type AtlasGroup,
  type NotebookEntry,
  type NotebookView,
  type ProFeature,
  type WeekFrame,
} from '@/lib/atlas-pro'
import {
  atlasSetPath,
  parseCompare,
  parseInfluence,
  parseSetCohesion,
  parseMovement,
  parseTest,
  parseThemeDetail,
  parseThemes,
  parseWeeks,
  type AtlasMovement,
  type AtlasTheme,
} from '@/lib/atlas-pro-model'
import { STRIP_MEASURE_LABEL, cohesionDots, nameSourceLine, regionChanges, regionStrip, stripMeasures, topLinks, type StripMeasure } from '@/lib/atlas-panels'
import { DENSITY_INVITE_ZOOM, atlasAuthHref, densityAt, densityLabelAt, densityText, ghostStrands, readAtlasView, signedOutZonePanel, squaresInView, withoutAtlasView, type AtlasView } from '@/lib/atlas-signed-out'
import StatePrompt from '@/components/ui/StatePrompt'
import { useThemeInForce } from '@/components/theme/useThemeChoice'
import { buttonClass } from '@/components/ui/Button'
import { onThemeChange } from '@/lib/theme-store'
import { drawAtlas, edgeKey, parseColor, type InfluenceLine, type Overlay, type Palette, type PathLine } from './atlas-canvas'
import { formatDate } from './atlas-format'
import { InfluenceCard, ThemeCard } from './AtlasCards'
import AtlasGroups from './AtlasGroups'
import AtlasLayers from './AtlasLayers'
import AtlasNotebook from './AtlasNotebook'
import AtlasPanel, { type PanelAction, type PanelState } from './AtlasPanel'
import AtlasMapInfo from './AtlasMapInfo'
import AtlasThemeMenu from './AtlasThemeMenu'
import AtlasTimeBar from './AtlasTimeBar'
import AtlasToolRail, { toolIcon, type AtlasTool } from './AtlasToolRail'
import AtlasProDialog from './AtlasProDialog'
import SegmentedControl from '@/components/ui/SegmentedControl'
import AtlasRegionStrip from './AtlasRegionStrip'
import { MostConnected, StrongestLinks } from './AtlasWeek'
import { SYMBOL_TEXT, SymbolGlyph, type AtlasSymbol } from './atlas-symbols'
import { AtlasDock, AtlasTray, type DockKind, type DockSource, type TestState } from './AtlasWorkbench'
import { fetchAtlasJson, limitMinutes, useAtlasJson, type Remote } from './use-atlas-json'
import styles from './AtlasExplorer.module.css'
import pro$ from './AtlasPro.module.css'

type Selection = { kind: 'company'; symbol: string } | { kind: 'zone'; zoneId: string } | null

type Detail = { level: number; lens: AtlasLens; area: Bounds; nodes: AtlasNode[]; lines: AtlasLine[] }

const never = () => () => undefined
const PANEL_IDLE: PanelState = { status: 'idle' }
const PANEL_LOADING: PanelState = { status: 'loading' }

type Sheet = 'help' | 'tools' | 'layers' | 'themes' | 'info' | 'notebook' | 'groups' | null

type Dock = { kind: DockKind; a: string; b: string }

/** How many earlier weeks load at once while the time bar fills. */
const WEEK_REQUESTS = 4

/** Signed out, a searched region pulses this long, then stays lit. */
const HALO_PULSE_MS = 4200
/** Back from sign-up, the reveal: the patches condense into the real balls, then the ties draw out. */
const REVEAL_MS = 2000
/** A company's reveal waits for its ball to load at most this long, then plays with what is on screen. */
const REVEAL_WAIT_MS = 3000

function readPalette(element: Element): Palette {
  const style = getComputedStyle(element)
  const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  const bg = token('--bg', '#F2F3F5')
  const [red, green, blue] = parseColor(bg)
  const luminance = red * 0.3 + green * 0.59 + blue * 0.11
  return {
    bg,
    surface: token('--surface', '#FFFFFF'),
    text: token('--text', '#0B1220'),
    muted: token('--text-muted', '#566173'),
    accent: token('--accent', '#2557D6'),
    up: token('--up', '#0F7B55'),
    down: token('--down', '#C2362B'),
    dark: luminance < 110,
    mono: token('--font-mono', 'ui-monospace, monospace'),
  }
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function AtlasExplorer({ initial, legal }: { initial: AtlasOverview; legal?: ReactNode }) {
  const access = initial.access
  const signedIn = access.tier !== 'signedOut'
  const pro = access.pro
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const viewportRef = useRef<Viewport>({ width: 0, height: 0 })
  const fitRef = useRef<Camera | null>(null)
  const cameraRef = useRef<Camera | null>(null)
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  const dragRef = useRef<{ moved: boolean; startX: number; startY: number; pinch: number | null } | null>(null)
  const lassoRef = useRef<AtlasPoint[] | null>(null)
  const frameRequest = useRef<number | null>(null)
  const paletteRef = useRef<Palette | null>(null)
  // The region chips around the map are HTML coloured in the render, so they take the theme from React, not from the canvas palette.
  const dark = useThemeInForce() === 'dark'
  const sheetButtons = useRef(new Map<Exclude<Sheet, null>, HTMLButtonElement | null>())
  const upsellAnchor = useRef<HTMLElement | null>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const [zoom, setZoom] = useState(1)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loadingArea, setLoadingArea] = useState(false)
  const [areaError, setAreaError] = useState(false)
  const [selection, setSelection] = useState<Selection>(null)
  const [panelAnswer, setPanelAnswer] = useState<{ atlas: AtlasOverview; selection: Selection; path: string; attempt: number; panel: PanelState } | null>(null)
  const [panelAttempt, setPanelAttempt] = useState(0)
  const [hover, setHover] = useState<{ node: AtlasNode; x: number; y: number } | null>(null)
  const [hoverZone, setHoverZone] = useState<string | null>(null)
  const [zoneTip, setZoneTip] = useState<{ zoneId: string; x: number; y: number } | null>(null)
  // signed out: the density patch under the pointer (its band, said at the patch's centre), the searched company's region, and the invite
  const [densityTip, setDensityTip] = useState<{ zoneId: string; index: number; text: string; x: number; y: number } | null>(null)
  const [inView, setInView] = useState<{ zoneId: string | null; patches: boolean }>({ zoneId: null, patches: false })
  const [inviteHidden, setInviteHidden] = useState(false)
  const [halo, setHalo] = useState<{ zoneId: string; symbol: string; start: number } | null>(null)
  // back from sign-up with a view: the company or region to reveal, once; `start` is null until its ball is on screen
  const revealRef = useRef<{ symbol: string | null; start: number | null; asked: number } | null>(null)
  const [openSheet, setOpenSheet] = useState<Sheet>(null)
  const [showNames, setShowNames] = useState(true)
  const [showStrongLinks, setShowStrongLinks] = useState(false)
  const [upsell, setUpsell] = useState<ProFeature | null>(null)
  // Pro layers
  const [lens, setLens] = useState<AtlasLens>('residual')
  const [byValue, setByValue] = useState(false)
  // what the region strip's widths measure (Size by); the map's Region size layer sets it too
  const [stripBy, setStripBy] = useState<StripMeasure>('companies')
  const [showFidelity, setShowFidelity] = useState(false)
  const [showInfluence, setShowInfluence] = useState(false)
  // history
  const [week, setWeek] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [historyWanted, setHistoryWanted] = useState(false)
  const [weekFrames, setWeekFrames] = useState<ReadonlyArray<WeekFrame | undefined>>([])
  const historyRead = useRef(false)
  const [framesLoaded, setFramesLoaded] = useState(0)
  const [historyError, setHistoryError] = useState(false)
  const [movements, setMovements] = useState<Record<number, Remote<AtlasMovement>>>({})
  // themes
  const [themesWanted, setThemesWanted] = useState(false)
  const [theme, setTheme] = useState<AtlasTheme | null>(null)
  // tools
  const [tool, setTool] = useState<'explore' | 'select'>('explore')
  const [multi, setMulti] = useState<Set<string>>(() => new Set())
  const [forced, setForced] = useState<Map<string, AtlasNode>>(() => new Map())
  const [dock, setDock] = useState<Dock | null>(null)
  const [testsRun, setTestsRun] = useState(0)
  const [test, setTest] = useState<{ key: string; state: TestState }>({ key: '', state: { status: 'idle' } })
  // the reader's own lists, kept in this browser only; every access is guarded
  const [groups, setGroups] = useState<AtlasGroup[]>(() => parseGroups(loadList(browserStorage(), GROUPS_KEY)))
  const [notes, setNotes] = useState<NotebookEntry[]>(() => parseNotes(loadList(browserStorage(), NOTEBOOK_KEY)))
  const [stored, setStored] = useState(true)
  // On a wide screen the tools stand down the left edge, which a details panel opening on the right never moves.
  const [sideRail, setSideRail] = useState(false)
  useEffect(() => {
    const side = window.matchMedia('(min-width: 56rem)')
    const update = () => setSideRail(side.matches)
    update()
    side.addEventListener('change', update)
    return () => side.removeEventListener('change', update)
  }, [])

  // ------------------------------------------------------------ what the map is built on
  const [lensRemote, retryLens] = useAtlasJson(pro && lens === 'total' ? atlasOverviewPath(initial.level, null, { lens: 'total' }) : null, parseOverview)
  const atlas = lens === 'total' && lensRemote.status === 'ok' ? lensRemote.data : initial
  const residual = atlas.lens === 'residual'

  const hues = useMemo(() => zoneHues(initial.zones), [initial.zones])
  const measures = useMemo(() => stripMeasures(atlas.zones, { signedIn }), [atlas.zones, signedIn])
  const zonesById = useMemo(() => new Map(atlas.zones.map((zone) => [zone.zoneId, zone])), [atlas.zones])
  const labelOf = useCallback((zoneId: string, fallback: string | null = null) => zonesById.get(zoneId)?.label ?? fallback ?? zoneId, [zonesById])
  const bounds = useMemo(() => atlasBounds(atlas), [atlas])
  // The ground sinks under the regions, from their outlines and counts: the same in every tier, so every
  // reader sees one map, its outlines, names and strands in the same places (FV-31).
  const sheet = useMemo(() => buildSheet(zoneWells(atlas.zones), bounds), [atlas.zones, bounds])
  const pitch = RELIEF_PITCH
  const maxLevel = signedIn ? access.maxLevel : Math.min(access.maxLevel, initial.level)
  const level = levelForZoom(zoom, maxLevel)
  // Signed out, zooming loads nothing: the regions' density is already on the map, at every zoom.
  const hasDensity = useMemo(() => !signedIn && atlas.zones.some((zone) => zone.density.length > 0), [atlas.zones, signedIn])

  // ------------------------------------------------------------ panel
  // Signed out, a region's panel is all in the map already on the page: no call. The rest is read, by the effect below.
  const localPanel = useMemo<PanelState | null>(() => {
    if (!selection) return PANEL_IDLE
    if (signedIn || selection.kind !== 'zone') return null
    const data = signedOutZonePanel(atlas, selection.zoneId)
    return data ? { status: 'zone', data } : { status: 'error' }
  }, [atlas, selection, signedIn])
  const panelPath = selection && !localPanel
    ? `/api/atlas/${selection.kind === 'company' ? `companies/${encodeURIComponent(selection.symbol)}` : `zones/${encodeURIComponent(selection.zoneId)}`}${lens === 'total' && pro ? '?lens=total' : ''}`
    : null
  // An answer is shown only for what asked for it; until then the panel is loading.
  const answered = panelAnswer !== null && panelAnswer.atlas === atlas && panelAnswer.selection === selection
    && panelAnswer.path === panelPath && panelAnswer.attempt === panelAttempt
  const panel = localPanel ?? (answered ? panelAnswer.panel : PANEL_LOADING)

  // ------------------------------------------------------------ weeks
  const [weeksRemote] = useAtlasJson(pro ? '/api/atlas/weeks' : null, parseWeeks)
  const weeks = useMemo(() => (weeksRemote.status === 'ok' ? weeksRemote.data.weeks : []), [weeksRemote])
  const span = Math.min(52, Math.max(0, weeks.length - 1))
  const historyOn = pro && residual && span > 0
  const shownWeek = historyOn ? Math.min(week, span) : 0

  // Earlier weeks load once the reader reaches for them, at full detail, each laid onto today's map.
  useEffect(() => {
    if (!historyOn || !historyWanted || historyRead.current) return
    const controller = new AbortController()
    const signal = controller.signal
    const run = async () => {
      const today = await fetchAtlasJson(atlasOverviewPath(ATLAS_MAX_LEVEL), parseOverview, { signal })
      if (signal.aborted) return
      if (today.status !== 'ok') {
        setHistoryError(true)
        return
      }
      const frames: Array<WeekFrame | undefined> = new Array(span + 1)
      frames[0] = todayFrame(weeks[0], today.data.nodes, today.data.zones)
      setWeekFrames([...frames])
      setFramesLoaded(1)
      const reference = frames[0].positions
      const queue = Array.from({ length: span }, (_, index) => index + 1)
      let loaded = 1
      const worker = async () => {
        for (let k = queue.shift(); k !== undefined && !signal.aborted; k = queue.shift()) {
          const answer = await fetchAtlasJson(atlasOverviewPath(ATLAS_MAX_LEVEL, null, { asOf: weeks[k] }), parseOverview, { signal })
          if (signal.aborted) return
          if (answer.status === 'ok') frames[k] = alignWeek(weeks[k], answer.data.nodes, answer.data.zones, reference) ?? undefined
          loaded += 1
          setWeekFrames([...frames])
          setFramesLoaded(loaded)
        }
      }
      await Promise.all(Array.from({ length: WEEK_REQUESTS }, worker))
      if (!signal.aborted) historyRead.current = true
    }
    void run()
    return () => {
      controller.abort()
      // an interrupted load starts again from the beginning next time
      if (!historyRead.current) setWeekFrames([])
    }
  }, [historyOn, historyWanted, span, weeks])

  // Movement between an earlier week and today. The time bar asks for the week it shows, one read at a
  // time, so a drag or a play never queues a year of reads; the details panel reads six months.
  const weekIndex = Math.round(shownWeek)
  const movementSpans = useMemo(() => {
    if (!pro || !residual || !weeks.length) return []
    const wanted = new Set<number>()
    const reading = Object.values(movements).some((answer) => answer.status === 'loading')
    if (weekIndex > 0 && weekIndex < weeks.length && (!reading || movements[weekIndex])) wanted.add(weekIndex)
    if ((selection || stripBy === 'changed') && 26 < weeks.length) wanted.add(26)
    return [...wanted]
  }, [movements, pro, residual, selection, stripBy, weekIndex, weeks.length])

  // Each span is read once per visit; a failed read stays failed until the page is reloaded.
  const movementRequests = useRef(new Set<number>())
  useEffect(() => {
    for (const value of movementSpans) {
      if (movementRequests.current.has(value)) continue
      movementRequests.current.add(value)
      setMovements((current) => ({ ...current, [value]: { status: 'loading' } }))
      const params = new URLSearchParams({ from: weeks[value], to: weeks[0] })
      void fetchAtlasJson(`/api/atlas/movement?${params.toString()}`, parseMovement).then((answer) => {
        setMovements((current) => ({ ...current, [value]: answer }))
      })
    }
  }, [movementSpans, weeks])

  const movementFor = (value: number): AtlasMovement | null => {
    const answer = movements[value]
    return answer?.status === 'ok' ? answer.data : null
  }

  // The week whose movers the map marks: the week shown, or while its read lands the nearest week
  // already read, a few weeks either side, so the marks follow a drag without flickering.
  const markWeek = weekIndex > 0
    ? trackedWeek(weekIndex, Object.keys(movements).map(Number).filter((k) => movements[k]?.status === 'ok' && k <= span && Math.abs(k - weekIndex) <= 4))
    : null
  const markMovement = markWeek ? movementFor(markWeek) : null
  const markedExact = markWeek === weekIndex && markMovement !== null

  // ------------------------------------------------------------ themes and influence
  const [themesRemote] = useAtlasJson(signedIn && themesWanted ? `/api/atlas/themes?asOf=${encodeURIComponent(initial.asOf)}` : null, parseThemes)
  const [themeDetail] = useAtlasJson(signedIn && theme ? `/api/atlas/themes/${encodeURIComponent(theme.themeId)}?asOf=${encodeURIComponent(initial.asOf)}` : null, parseThemeDetail)
  const themeShown: AtlasTheme | null = theme ? (themeDetail.status === 'ok' ? themeDetail.data : theme) : null
  const themeMembers = useMemo(() => {
    if (!theme) return null
    const members = new Set<string>()
    for (const node of atlas.nodes) if (node.themes.includes(theme.themeId)) members.add(node.symbol)
    if (themeDetail.status === 'ok') for (const node of themeDetail.data.members) members.add(node.symbol)
    return members
  }, [atlas.nodes, theme, themeDetail])
  const [influenceRemote] = useAtlasJson(
    pro && residual && (showInfluence || openSheet === 'layers') ? `/api/atlas/influence?asOf=${encodeURIComponent(initial.asOf)}` : null,
    parseInfluence,
  )

  // ------------------------------------------------------------ companies on screen
  // The base map is the first answer; deeper levels arrive per area and replace only what they cover.
  const loadedNodes = useMemo(() => {
    const merged = new Map(atlas.nodes.map((node) => [node.symbol, node]))
    if (detail && detail.lens === atlas.lens) for (const node of detail.nodes) merged.set(node.symbol, node)
    return [...merged.values()]
  }, [atlas.nodes, atlas.lens, detail])
  const loadedBySymbol = useMemo(() => {
    const map = new Map(loadedNodes.map((node) => [node.symbol, node]))
    for (const [symbol, node] of forced) if (!map.has(symbol)) map.set(symbol, node)
    if (residual && themeDetail.status === 'ok') for (const node of themeDetail.data.members) if (!map.has(node.symbol)) map.set(node.symbol, node)
    return map
  }, [forced, loadedNodes, residual, themeDetail])
  // Movers show at every level while the time bar marks them: the movement is about them.
  const moverSymbols = useMemo(() => regionMovers(markMovement), [markMovement])

  // A theme's members and a selection show at every zoom level: the highlight is about them, wherever they are.
  const todayNodes = useMemo(() => [...loadedBySymbol.values()].filter((node) =>
    node.level <= level || multi.has(node.symbol) || (themeMembers?.has(node.symbol) ?? false) || forced.has(node.symbol) || moverSymbols.has(node.symbol)),
  [forced, level, loadedBySymbol, moverSymbols, multi, themeMembers])

  const focusedSymbol = selection?.kind === 'company' ? selection.symbol : null
  // Movers not loaded yet are fetched around the regions they moved to, once per week read, so every mark has its company.
  const moversRequested = useRef(new Set<number>())
  useEffect(() => {
    if (!markWeek || !markMovement || moversRequested.current.has(markWeek)) return
    const missing = markMovement.moves.filter((move) => move.flow && !loadedBySymbol.has(move.symbol))
    const places = missing.map((move) => zonesById.get(move.toZoneId)).filter((zone): zone is AtlasZone => zone !== undefined && zone.x !== null && zone.y !== null)
    if (!places.length) return
    moversRequested.current.add(markWeek)
    const pad = Math.max(bounds.x1 - bounds.x0, bounds.y1 - bounds.y0) * 0.12
    const xs = places.map((zone) => zone.x as number)
    const ys = places.map((zone) => zone.y as number)
    const area: [number, number, number, number] = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]
    const wanted = new Set(missing.map((move) => move.symbol))
    void fetchAtlasJson(atlasOverviewPath(ATLAS_MAX_LEVEL, area), parseOverview).then((result) => {
      if (result.status !== 'ok') return
      setForced((current) => {
        const next = new Map(current)
        for (const node of result.data.nodes) if (wanted.has(node.symbol)) next.set(node.symbol, node)
        return next
      })
    })
  }, [bounds, loadedBySymbol, markMovement, markWeek, zonesById])

  const past = useMemo(() => {
    return shownWeek > 0 ? frameAt(weekFrames, shownWeek) : null
  }, [shownWeek, weekFrames])
  const nodes = useMemo(() => (past
    ? past.nodes.filter((node) => node.level <= level || multi.has(node.symbol) || moverSymbols.has(node.symbol) || node.symbol === focusedSymbol)
    : todayNodes), [focusedSymbol, level, moverSymbols, multi, past, todayNodes])
  const zones = useMemo(() => {
    const source = past ? past.zones : atlas.zones
    return pro && byValue ? source.map((zone) => (zone.contourByValue ? { ...zone, contour: zone.contourByValue } : zone)) : source
  }, [atlas.zones, byValue, past, pro])

  const lines = useMemo(() => {
    if (!access.lines || past) return []
    const source = detail && detail.level === level && detail.lens === atlas.lens ? detail.lines : atlas.level === level ? atlas.lines : []
    const shown = new Set(nodes.map((node) => node.symbol))
    return source.filter((line) => shown.has(line.source) && shown.has(line.target))
  }, [access.lines, atlas.lens, atlas.level, atlas.lines, detail, level, nodes, past])

  // Ties of the company selected or under the pointer: its lines, its bundle ties, and, once loaded, its panel's.
  const focusSymbol = selection?.kind === 'company' ? selection.symbol : hover?.node.symbol ?? null
  const { related, relatedEdges } = useMemo(() => {
    const symbols = new Set<string>()
    const edges = new Set<string>()
    if (!focusSymbol || past) return { related: symbols, relatedEdges: edges }
    const add = (a: string, b: string) => {
      if (a !== focusSymbol && b !== focusSymbol) return
      symbols.add(a === focusSymbol ? b : a)
      edges.add(edgeKey(a, b))
    }
    for (const line of lines) add(line.source, line.target)
    for (const bundle of atlas.bundles) for (const tie of bundle.ties) add(tie.source, tie.target)
    if (panel.status === 'company' && panel.data.symbol === focusSymbol) {
      for (const neighbour of panel.data.neighbours.slice(0, 10)) {
        symbols.add(neighbour.symbol)
        edges.add(edgeKey(neighbour.symbol, focusSymbol))
      }
    }
    return { related: symbols, relatedEdges: edges }
  }, [focusSymbol, lines, atlas.bundles, panel, past])

  // ------------------------------------------------------------ overlay: movement, paths, influence, accuracy
  const selectedSymbol = selection?.kind === 'company' ? selection.symbol : null
  const selectedZone = selection?.kind === 'zone' ? selection.zoneId : null
  // the details panel compares with the week the time bar marks, else with six months ago
  const panelSpan = markWeek ?? 26
  const panelMove = useMemo(() => {
    const movement = selectedSymbol && pro && residual ? movements[panelSpan] : undefined
    if (!selectedSymbol || movement?.status !== 'ok') return null
    const move = movement.data.moves.find((item) => item.symbol === selectedSymbol)
    return move ? { move, noise: movement.data.noise } : null
  }, [movements, panelSpan, pro, residual, selectedSymbol])
  const then = useMemo(() => (panelMove ? thenAndNow(panelMove.move, panelMove.noise, panelSpan, (zoneId) => labelOf(zoneId)) : null), [labelOf, panelMove, panelSpan])

  const overlay = useMemo<Overlay>(() => {
    const positions = new Map(nodes.map((node) => [node.symbol, [node.x, node.y] as AtlasPoint]))
    const movers = new Set<string>()
    const result: Overlay = {
      past: past !== null,
      paths: [],
      flows: [],
      movers,
      ghost: null,
      influence: [],
      theme: themeMembers,
      multi,
      showFidelity: pro && showFidelity,
      farTies: [],
      lasso: null,
    }
    if (past) {
      // the companies that change region between the week shown and today, each with the way it goes
      for (const symbol of moverSymbols) movers.add(symbol)
      const paths: PathLine[] = []
      for (const symbol of movers) {
        if (symbol === selectedSymbol) continue
        const points = pathOf(symbol, weekFrames, shownWeek, positions.get(symbol) ?? null)
        if (points.length) paths.push({ points, selected: false })
      }
      if (selectedSymbol) {
        const points = pathOf(selectedSymbol, weekFrames, shownWeek, positions.get(selectedSymbol) ?? null)
        if (points.length) paths.push({ points, selected: true })
      }
      result.paths = paths
      return result
    }
    if (panelMove?.move.flow && panelMove.move.from) result.ghost = { at: panelMove.move.from, label: spanAgo(panelSpan) }
    const influence = influenceRemote.status === 'ok' ? influenceRemote.data : null
    if (pro && residual && showInfluence && influence?.tested && !selectedSymbol) {
      const lines: InfluenceLine[] = []
      const anchor = (zoneId: string | null): AtlasPoint | null => {
        const zone = zoneId ? zonesById.get(zoneId) : undefined
        return zone && zone.x !== null && zone.y !== null ? [zone.x, zone.y] : null
      }
      for (const arrow of influence.arrows) {
        const from = basketCentre(arrow.from.members, positions, anchor(arrow.from.zoneId))
        const to = basketCentre(arrow.to.members, positions, anchor(arrow.to.zoneId))
        if (from && to) lines.push({ from, to, sign: arrow.sign, t: arrow.t, label: influencePill(arrow) })
      }
      result.influence = lines
    }
    if (pro && selectedSymbol && panel.status === 'company' && panel.data.symbol === selectedSymbol) {
      result.farTies = farTies(selectedSymbol, panel.data.neighbours.map((neighbour) => neighbour.symbol), loadedNodes)
    }
    return result
    // movementFor reads `movements`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [influenceRemote, loadedNodes, moverSymbols, multi, nodes, panel, panelMove, panelSpan, past, pro, residual, selectedSymbol, selectedZone, showFidelity, showInfluence, shownWeek, span, themeMembers, weekFrames, zonesById])

  // Signed out: the selected company's ties as their split between regions, from its region's edge.
  const strands = useMemo(() => {
    if (signedIn || !selectedSymbol || panel.status !== 'company' || panel.data.symbol !== selectedSymbol) return []
    return ghostStrands(panel.data.zoneId, panel.data.memberships, zonesById)
  }, [panel, selectedSymbol, signedIn, zonesById])
  const shownHalo = halo && selectedSymbol === halo.symbol ? halo : null

  const landmarks = useMemo(() => mostConnected(atlas.nodes), [atlas.nodes])
  const maxReach = landmarks[0]?.reach ?? 1
  // Layers › Strongest links: the week's 15 region pairs with the most strong ties.
  const strongLinks = useMemo(() => (showStrongLinks ? topLinks(atlas.bundles) : []), [atlas.bundles, showStrongLinks])

  // ------------------------------------------------------------ drawing
  // The latest drawing; listeners hold `schedule`, so they are not re-registered on every hover.
  const drawRef = useRef<() => void>(null)
  const schedule = useCallback(() => {
    if (frameRequest.current !== null) return
    frameRequest.current = requestAnimationFrame(() => {
      frameRequest.current = null
      drawRef.current?.()
    })
  }, [])
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const camera = cameraRef.current
    const viewport = viewportRef.current
    const fit = fitRef.current
    if (!canvas || !camera || !fit || !viewport.width) return
    const palette = paletteRef.current ?? readPalette(canvas)
    paletteRef.current = palette
    const context = canvas.getContext('2d')
    if (!context) return
    // the searched region's pulse and the reveal run on the frame clock, then settle
    const now = performance.now()
    let animating = false
    let haloScene: { zoneId: string; text: string; pulse: number } | null = null
    if (shownHalo) {
      const elapsed = now - shownHalo.start
      const still = reducedMotion() || elapsed >= HALO_PULSE_MS
      if (!still) animating = true
      haloScene = {
        zoneId: shownHalo.zoneId,
        text: `${shownHalo.symbol} is in ${labelOf(shownHalo.zoneId).replace(/_/g, ' ').toUpperCase()}`,
        pulse: still ? 0.55 : 0.5 - 0.5 * Math.cos((elapsed / 1400) * Math.PI * 2),
      }
    }
    let reveal: { t: number } | null = null
    const pending = revealRef.current
    if (pending) {
      // until its ball is on screen the map holds the patches the reader saw signed out
      if (pending.start === null && now - pending.asked >= REVEAL_WAIT_MS) pending.start = now
      const t = pending.start === null ? 0 : (now - pending.start) / REVEAL_MS
      if (t >= 1) revealRef.current = null
      else {
        reveal = { t }
        animating = true
      }
    }
    // DOM tips over the canvas: names and tags give way to them, never draw under them
    const origin = canvas.getBoundingClientRect()
    const avoid = [...(frameRef.current?.querySelectorAll<HTMLElement>('[data-atlas-avoid]') ?? [])].map((element) => {
      const box = element.getBoundingClientRect()
      return { x0: box.left - origin.left - 4, y0: box.top - origin.top - 4, x1: box.right - origin.left + 4, y1: box.bottom - origin.top + 4 }
    })
    drawAtlas(context, {
      viewport,
      camera,
      avoid,
      zoom: camera.k / fit.k,
      extent: mapExtent(bounds, fit),
      palette,
      bounds,
      sheet,
      zones,
      hues,
      nodes,
      lines,
      bundles: past ? [] : atlas.bundles,
      strongLinks: past ? [] : strongLinks,
      signedIn,
      baseline: atlas.marketCorrelation?.value ?? 0,
      showNames,
      selectedZone,
      hoverZone,
      selectedSymbol,
      hoverSymbol: hover?.node.symbol ?? null,
      related,
      relatedEdges,
      overlay: { ...overlay, lasso: lassoRef.current },
      density: signedIn ? null : { hover: densityTip ? { zoneId: densityTip.zoneId, index: densityTip.index } : null },
      halo: haloScene,
      ghostStrands: strands,
      reveal,
    }, window.devicePixelRatio || 1)
    if (animating) schedule()
  }, [atlas.bundles, atlas.marketCorrelation, bounds, densityTip, hover, hoverZone, hues, labelOf, lines, nodes, overlay, past, related, relatedEdges, schedule, selectedSymbol, selectedZone, sheet, shownHalo, showNames, signedIn, strands, strongLinks, zones])

  // Before the resize below schedules the first frame, so that frame has something to draw.
  useLayoutEffect(() => {
    drawRef.current = draw
    schedule()
  }, [draw, schedule])

  // What the camera has in view, for a signed-out reader's invite and links. Only a change renders: a pan only draws.
  const readView = useCallback(() => {
    const camera = cameraRef.current
    if (signedIn || !camera) return
    const zoneId = zoneAt(atlas.zones, camera.cx, camera.cy)?.zoneId ?? null
    const patches = viewportRef.current.width > 0 && squaresInView(atlas.zones, visibleBounds(camera, viewportRef.current)) > 0
    setInView((current) => (current.zoneId === zoneId && current.patches === patches ? current : { zoneId, patches }))
  }, [atlas.zones, signedIn])

  // size, fit and theme
  const fittedAtlas = useRef<AtlasOverview | null>(null)
  useLayoutEffect(() => {
    const frame = frameRef.current
    const canvas = canvasRef.current
    if (!frame || !canvas) return
    const resize = () => {
      // the week's band along the foot: what floats over the map (actions, workbench) stands clear of it
      frame.style.setProperty('--atlas-band-height', `${frame.querySelector('[data-atlas-band]')?.getBoundingClientRect().height ?? 44}px`)
      const rect = frame.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      viewportRef.current = { width: rect.width, height: rect.height }
      canvas.width = Math.round(rect.width * ratio)
      canvas.height = Math.round(rect.height * ratio)
      const previousFit = fitRef.current
      // Fit the map between the top toolbars and the independent bottom controls.
      const edge = (selector: string) => [...frame.querySelectorAll<HTMLElement>(selector)].map((element) => element.getBoundingClientRect())
      const top = Math.max(72, ...edge('[data-atlas-controls]').map((box) => box.bottom - rect.top)) + 10
      frame.style.setProperty('--atlas-controls-bottom', `${top}px`)
      // The fit's floor is the strip's bar and the time bar, never the lines a tier adds over the strip (its key,
      // Most connected, Size by), so every tier fits the map the same and its regions land in the same place (FV-31).
      const bar = edge('[data-atlas-strip-bar]')[0]
      const time = edge('[data-atlas-bottom]')[0]
      const READING_LINE = 26
      const bottom = bar
        ? Math.max(44, rect.bottom - bar.top + READING_LINE + (time && time.bottom <= bar.top + 1 ? time.height + 8 : 0) + 8)
        : Math.max(44, ...edge('[data-atlas-bottom]').map((box) => rect.bottom - box.top + 8))
      // On short phones the floating controls may overlay the map; keep the map readable.
      const fitBottom = rect.width < 640 ? Math.min(bottom, Math.max(44, rect.height - top - 180)) : bottom
      const right = 16
      fitRef.current = fitCamera(bounds, viewportRef.current, pitch, { top, right, bottom: fitBottom, left: 16 })
      const wasFitted = previousFit && cameraRef.current && Math.abs(cameraRef.current.k / previousFit.k - 1) < 0.001
        && Math.abs(cameraRef.current.cx - previousFit.cx) < 0.001 && Math.abs(cameraRef.current.cy - previousFit.cy) < 0.001
      if (!cameraRef.current || !previousFit || fittedAtlas.current !== atlas || wasFitted) cameraRef.current = { ...fitRef.current }
      else cameraRef.current = { ...cameraRef.current, k: cameraRef.current.k * (fitRef.current.k / previousFit.k) }
      fittedAtlas.current = atlas
      const fit = fitRef.current
      if (fit && cameraRef.current) setZoom(cameraRef.current.k / fit.k)
      readView()
      schedule()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(frame)
    frame.querySelectorAll<HTMLElement>('[data-atlas-controls], [data-atlas-bottom], [data-atlas-band]').forEach((element) => observer.observe(element))
    const stopThemeWatch = onThemeChange(() => {
      paletteRef.current = null
      schedule()
    })
    return () => {
      observer.disconnect()
      stopThemeWatch()
    }
  }, [atlas, bounds, pitch, readView, schedule])

  useEffect(() => () => {
    if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current)
    // a cancelled frame is not on its way: mounted again, the map schedules a new one
    frameRequest.current = null
  }, [])

  const setCamera = useCallback((camera: Camera) => {
    cameraRef.current = camera
    const fit = fitRef.current
    if (fit) setZoom(camera.k / fit.k)
    readView()
    schedule()
  }, [readView, schedule])

  // deeper levels, per area, signed in only
  useEffect(() => {
    if (!signedIn || level <= atlas.level) return
    const camera = cameraRef.current
    if (!camera) return
    const view = visibleBounds(camera, viewportRef.current)
    if (detail && detail.lens === atlas.lens && detail.level >= level && covers(detail.area, view)) return
    const area = padBounds(view, 0.25)
    const controller = new AbortController()
    const areaLens = atlas.lens
    const timer = window.setTimeout(async () => {
      setLoadingArea(true)
      setAreaError(false)
      try {
        const response = await browserRead(atlasOverviewPath(level, [area.x0, area.y0, area.x1, area.y1], { lens: areaLens }), { signal: controller.signal })
        const parsed = response.ok ? parseOverview(await response.json()) : null
        if (!parsed) throw new Error('atlas area unavailable')
        setDetail({ level, lens: areaLens, area, nodes: parsed.nodes, lines: parsed.lines })
      } catch (error) {
        if (!controller.signal.aborted) setAreaError(true)
        void error
      } finally {
        if (!controller.signal.aborted) setLoadingArea(false)
      }
    }, 260)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [atlas.lens, atlas.level, detail, level, signedIn, zoom])

  const focusOn = useCallback((x: number, y: number, minimumZoom: number) => {
    const camera = cameraRef.current
    const fit = fitRef.current
    if (!camera || !fit) return
    const k = Math.max(camera.k, fit.k * minimumZoom)
    // On a small screen the details rise as a sheet over the lower map: show the place in the part left
    // open, about 30% down, instead of the middle the sheet covers.
    const lift = sideRail ? 0 : (0.2 * (viewportRef.current?.height ?? 0)) / (k * Math.cos(camera.pitch))
    setCamera({ ...camera, cx: x, cy: y - lift, k })
  }, [setCamera, sideRail])

  /** The zoom that shows a whole region with room around it: never further out than now, at most level 2's. */
  const regionZoom = useCallback((zone: AtlasZone) => {
    const fit = fitRef.current
    const points = zone.contour?.rings.flat() ?? []
    if (!fit || !points.length) return 1
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    const width = Math.max(1e-6, Math.max(...xs) - Math.min(...xs))
    const height = Math.max(1e-6, Math.max(...ys) - Math.min(...ys)) * Math.cos(fit.pitch)
    const { width: vw, height: vh } = viewportRef.current
    const k = 0.55 * Math.min(vw / width, (sideRail ? vh : vh * 0.6) / height)
    return Math.max(1, Math.min(LEVEL_ZOOM[2], k / fit.k))
  }, [sideRail])

  // A company opened from search before its area loaded: once its panel answers, go there, once. Signed in
  // the panel gives its place and level; signed out only its region, which is lit whole, never a point in it.
  const travelledTo = useRef<string | null>(null)
  const travelTo = useEffectEvent((data: Extract<PanelState, { status: 'company' }>['data']) => {
    if (travelledTo.current === data.symbol) return
    travelledTo.current = data.symbol
    if (loadedNodes.some((node) => node.symbol === data.symbol)) return
    if (signedIn) {
      if (typeof data.x === 'number' && typeof data.y === 'number') focusOn(data.x, data.y, LEVEL_ZOOM[Math.min(ATLAS_MAX_LEVEL, data.level ?? ATLAS_MAX_LEVEL)] + 0.2)
      return
    }
    // Signed out: fly to the whole region and light it. A region with no centre (too few companies to
    // draw) is not on the map: the panel answers alone.
    const zone = zonesById.get(data.zoneId)
    if (!zone || zone.x === null || zone.y === null) return
    focusOn(zone.x, zone.y, regionZoom(zone))
    setHalo({ zoneId: data.zoneId, symbol: data.symbol, start: performance.now() })
  })

  // The details panel's read.
  useEffect(() => {
    if (!selection) travelledTo.current = null
    if (!selection || panelPath === null) return
    const controller = new AbortController()
    const answer = (next: PanelState) => {
      if (controller.signal.aborted) return
      setPanelAnswer({ atlas, selection, path: panelPath, attempt: panelAttempt, panel: next })
      if (next.status === 'company') travelTo(next.data)
    }
    browserRead(panelPath, { signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null)
        if (response.status === 403) {
          const reason = atlasDenial(body)
          answer(reason ? { status: 'denied', reason } : { status: 'error' })
          return
        }
        if (response.status === 429) {
          answer({ status: 'limited', minutes: limitMinutes(response) })
          return
        }
        if (selection.kind === 'company') {
          const data = response.ok ? parseCompanyPanel(body) : null
          answer(data ? { status: 'company', data } : { status: 'error' })
        } else {
          const data = response.ok ? parseZonePanel(body) : null
          answer(data ? { status: 'zone', data } : { status: 'error' })
        }
      })
      .catch(() => answer({ status: 'error' }))
    return () => controller.abort()
  }, [atlas, panelAttempt, panelPath, selection])

  // Back from sign-up on a company: the reveal starts once its ball is on screen (its level's area loaded).
  useEffect(() => {
    const pending = revealRef.current
    if (!pending || pending.start !== null || !pending.symbol || !loadedBySymbol.has(pending.symbol)) return
    pending.start = performance.now()
    schedule()
  }, [loadedBySymbol, schedule])

  // ------------------------------------------------------------ play
  const playRef = useRef<number | null>(null)
  const stopPlay = useCallback(() => {
    if (playRef.current !== null) cancelAnimationFrame(playRef.current)
    playRef.current = null
    setPlaying(false)
  }, [])
  useEffect(() => () => {
    if (playRef.current !== null) cancelAnimationFrame(playRef.current)
  }, [])
  const togglePlay = () => {
    if (playing) {
      stopPlay()
      return
    }
    setHistoryWanted(true)
    // near today there is nothing left to play: start again from a year ago
    const from = shownWeek >= 2 ? shownWeek : span
    const started = performance.now()
    const reduced = reducedMotion()
    setPlaying(true)
    const step = (now: number) => {
      const next = playWeek(from, now - started, reduced)
      setWeek(next)
      if (next > 0) playRef.current = requestAnimationFrame(step)
      else {
        playRef.current = null
        setPlaying(false)
      }
    }
    playRef.current = requestAnimationFrame(step)
  }
  const onWeek = (value: number) => {
    stopPlay()
    setHistoryWanted(true)
    setWeek(Math.max(0, Math.min(span, value)))
  }

  // ------------------------------------------------------------ gates
  const gate = useCallback((feature: ProFeature, anchor: HTMLElement | null) => {
    upsellAnchor.current = anchor
    setUpsell(feature)
  }, [])
  const closeUpsell = useCallback(() => {
    setUpsell(null)
    upsellAnchor.current?.focus()
  }, [])

  // ------------------------------------------------------------ selection tools
  const ballZ = useCallback((node: AtlasNode) => {
    const camera = cameraRef.current
    const fit = fitRef.current
    if (!camera || !fit) return 0
    // the ball's centre sits one radius above the ground
    return groundAt(sheet, node.x, node.y) + ballRadius(node.bulk, camera.k / fit.k, mapExtent(bounds, fit)) / camera.k
  }, [bounds, sheet])

  const toggleMulti = useCallback((symbols: string[], add: boolean) => {
    setMulti((current) => {
      const next = new Set(current)
      for (const symbol of symbols) {
        if (add || !next.has(symbol)) next.add(symbol)
        else next.delete(symbol)
      }
      return next
    })
  }, [])

  const addZoneMembers = useCallback(async (zoneId: string) => {
    const answer = await fetchAtlasJson(`/api/atlas/zones/${encodeURIComponent(zoneId)}${atlas.lens === 'total' ? '?lens=total' : ''}`, parseZonePanel)
    const symbols = answer.status === 'ok' ? answer.data.members.map((member) => member.symbol) : loadedNodes.filter((node) => node.zoneId === zoneId).map((node) => node.symbol)
    toggleMulti(symbols, true)
  }, [atlas.lens, loadedNodes, toggleMulti])

  /** Every company inside the lasso, loaded or not: the selection is about the area, so its companies are fetched. */
  const selectArea = useCallback(async (polygon: AtlasPoint[]) => {
    const camera = cameraRef.current
    const viewport = viewportRef.current
    if (!camera) return
    const inside = (node: AtlasNode) => {
      const [sx, sy] = toScreen(camera, viewport, node.x, node.y, ballZ(node))
      return insidePolygon(polygon, sx, sy)
    }
    const local = nodes.filter(inside).map((node) => node.symbol)
    toggleMulti(local, true)
    const world = polygon.map(([x, y]) => toWorld(camera, viewport, x, y))
    const area = padBounds({
      x0: Math.min(...world.map(([x]) => x)), y0: Math.min(...world.map(([, y]) => y)),
      x1: Math.max(...world.map(([x]) => x)), y1: Math.max(...world.map(([, y]) => y)),
    }, 0.15)
    const answer = await fetchAtlasJson(atlasOverviewPath(ATLAS_MAX_LEVEL, [area.x0, area.y0, area.x1, area.y1], { lens: atlas.lens }), parseOverview)
    if (answer.status !== 'ok') return
    const found = answer.data.nodes.filter(inside)
    setForced((current) => {
      const next = new Map(current)
      for (const node of found) next.set(node.symbol, node)
      return next
    })
    toggleMulti(found.map((node) => node.symbol), true)
  }, [atlas.lens, ballZ, nodes, toggleMulti])

  // ------------------------------------------------------------ pointer
  /** The density patch at a map point, with its band placed at the patch's centre on screen (inside its region). */
  const densityTipAt = (wx: number, wy: number) => {
    const camera = cameraRef.current
    const hit = camera ? densityAt(zones, wx, wy) : null
    const zone = hit ? zonesById.get(hit.zoneId) : undefined
    if (!camera || !hit || !zone) return null
    const [lx, ly] = densityLabelAt(zone, hit.square)
    const [x, y] = toScreen(camera, viewportRef.current, lx, ly, groundAt(sheet, lx, ly))
    return { zoneId: hit.zoneId, index: hit.index, text: densityText(hit.square), x, y }
  }

  const pickNode = (x: number, y: number) => {
    const camera = cameraRef.current
    const fit = fitRef.current
    if (!camera || !fit) return null
    const scale = camera.k / fit.k
    const extent = mapExtent(bounds, fit)
    return nodeAt(nodes, camera, viewportRef.current, x, y, 10, { z: ballZ, radius: (node) => ballRadius(node.bulk, scale, extent) })
  }

  const pointFrom = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setOpenSheet((current) => (current === 'notebook' || current === 'groups' ? current : null))
    setDensityTip(null)
    const point = pointFrom(event)
    pointersRef.current.set(event.pointerId, point)
    if (pointersRef.current.size === 1 && tool === 'select' && pro) {
      lassoRef.current = [[point.x, point.y]]
      dragRef.current = null
      return
    }
    lassoRef.current = null
    const [first, second] = [...pointersRef.current.values()]
    dragRef.current = {
      moved: pointersRef.current.size > 1,
      startX: point.x,
      startY: point.y,
      pinch: second ? Math.hypot(first.x - second.x, first.y - second.y) : null,
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const point = pointFrom(event)
    const camera = cameraRef.current
    const fit = fitRef.current
    const previous = pointersRef.current.get(event.pointerId)
    if (!camera || !fit) return
    const lasso = lassoRef.current
    if (lasso && previous) {
      const last = lasso[lasso.length - 1]
      if (Math.hypot(point.x - last[0], point.y - last[1]) > 3) {
        lasso.push([point.x, point.y])
        schedule()
      }
      return
    }
    if (!previous) {
      const node = pickNode(point.x, point.y)
      setHover((current) => (node ? { node, x: point.x, y: point.y } : current === null ? current : null))
      const [wx, wy] = toGround(camera, viewportRef.current, sheet, point.x, point.y)
      // signed out, on a density patch: how many companies are there, as a band, said at the patch
      const patch = !signedIn && !node ? densityTipAt(wx, wy) : null
      setDensityTip((current) => (patch && current?.zoneId === patch.zoneId && current.index === patch.index ? current : patch))
      const zoneId = node ? null : zoneAt(zones, wx, wy)?.zoneId ?? null
      setHoverZone((current) => (current === zoneId ? current : zoneId))
      setZoneTip(zoneId && !patch ? { zoneId, x: point.x, y: point.y } : null)
      return
    }
    pointersRef.current.set(event.pointerId, point)
    const drag = dragRef.current
    if (!drag) return
    if (pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (drag.pinch) setCamera(zoomAt(camera, viewportRef.current, fit.k, distance / drag.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2))
      drag.pinch = distance
      drag.moved = true
      return
    }
    if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4) drag.moved = true
    if (drag.moved) setCamera(panBy(camera, point.x - previous.x, point.y - previous.y))
  }

  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const point = pointFrom(event)
    pointersRef.current.delete(event.pointerId)
    const lasso = lassoRef.current
    if (lasso) {
      lassoRef.current = null
      schedule()
      if (lasso.length >= 4) {
        void selectArea(lasso)
        return
      }
      // a short lasso is a click: it toggles the company, or adds the whole region
      const node = pickNode(point.x, point.y)
      if (node) toggleMulti([node.symbol], false)
      else {
        const camera = cameraRef.current
        if (!camera) return
        const [wx, wy] = toGround(camera, viewportRef.current, sheet, point.x, point.y)
        const zone = zoneAt(zones, wx, wy)
        if (zone) void addZoneMembers(zone.zoneId)
      }
      return
    }
    const drag = dragRef.current
    if (pointersRef.current.size === 0) dragRef.current = null
    const camera = cameraRef.current
    if (!drag || drag.moved || !camera) return
    const node = pickNode(point.x, point.y)
    if (node && event.shiftKey && pro) {
      toggleMulti([node.symbol], false)
      return
    }
    if (node) {
      setSelection({ kind: 'company', symbol: node.symbol })
      return
    }
    const [wx, wy] = toGround(camera, viewportRef.current, sheet, point.x, point.y)
    // a finger has no hover: a tap on a patch says its band as it opens the region
    if (event.pointerType === 'touch' && !signedIn) setDensityTip(densityTipAt(wx, wy))
    const zone = zoneAt(zones, wx, wy)
    setSelection(zone ? { kind: 'zone', zoneId: zone.zoneId } : null)
  }

  const onWheel = useCallback((event: WheelEvent) => {
    event.preventDefault()
    const camera = cameraRef.current
    const fit = fitRef.current
    const canvas = canvasRef.current
    if (!camera || !fit || !canvas) return
    const rect = canvas.getBoundingClientRect()
    setCamera(zoomAt(camera, viewportRef.current, fit.k, Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top))
  }, [setCamera])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [onWheel])

  const zoomBy = (factor: number) => {
    const camera = cameraRef.current
    const fit = fitRef.current
    if (!camera || !fit) return
    setCamera(zoomAt(camera, viewportRef.current, fit.k, factor, viewportRef.current.width / 2, viewportRef.current.height / 2))
  }

  const fitAll = () => {
    if (fitRef.current) setCamera({ ...fitRef.current })
  }

  const closeSheet = useCallback(() => {
    setOpenSheet((current) => {
      if (current) sheetButtons.current.get(current)?.focus()
      return null
    })
  }, [])

  // Tools, Layers, ETF themes and This map are popovers (bottom sheets on a small screen): a press
  // anywhere else puts them away (a dialog one of them opened keeps it).
  const dockRef = useRef<HTMLDivElement>(null)
  const cornerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (openSheet !== 'tools' && openSheet !== 'layers' && openSheet !== 'themes' && openSheet !== 'info') return
    const home = openSheet === 'info' ? cornerRef : dockRef
    const outside = (event: globalThis.PointerEvent) => {
      if (!(event.target instanceof Element) || home.current?.contains(event.target) || event.target.closest('[role="dialog"]')) return
      setOpenSheet(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [openSheet])

  const railButton = (name: AtlasTool) => frameRef.current?.querySelector<HTMLButtonElement>(`[data-tool="${name}"]`) ?? null

  const closeDock = useCallback(() => {
    setDock((current) => {
      if (current) frameRef.current?.querySelector<HTMLButtonElement>(`[data-tool="${current.kind}"]`)?.focus()
      return null
    })
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      // the innermost thing open closes first, and focus goes back to what opened it
      if (upsell) closeUpsell()
      else if (openSheet) closeSheet()
      else if (dock) closeDock()
      else if (selection) setSelection(null)
      else if (tool === 'select') setTool('explore')
      return
    }
    // Keys typed in the search field or a panel are theirs; the map answers only when it has focus itself.
    if (event.target !== event.currentTarget) return
    const camera = cameraRef.current
    if (!camera) return
    const step = 60
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (event.key in moves) {
      const [dx, dy] = moves[event.key]
      setCamera(panBy(camera, dx, dy))
    } else if (event.key === '+' || event.key === '=') zoomBy(1.4)
    else if (event.key === '-' || event.key === '_') zoomBy(1 / 1.4)
    else if (event.key === '0') fitAll()
    else return
    event.preventDefault()
  }

  const selectCompany = (node: AtlasNode) => {
    setSelection({ kind: 'company', symbol: node.symbol })
    focusOn(node.x, node.y, LEVEL_ZOOM[node.level] + 0.2)
  }

  const selectSymbol = (symbol: string) => {
    const node = loadedBySymbol.get(symbol)
    if (node) selectCompany(node)
    else setSelection({ kind: 'company', symbol })
  }

  const selectZone = (zone: AtlasZone) => {
    setSelection({ kind: 'zone', zoneId: zone.zoneId })
    if (zone.x !== null && zone.y !== null) focusOn(zone.x, zone.y, 1)
  }

  // Back from sign-up (or a shared link) with `?c=` or `?z=`: open the same company or region, once. Signed
  // in, the reveal plays: the patches the reader saw condense into the real balls, then its ties draw out. Reduced
  // motion shows the result. The view leaves the address, so a reload does not play it again.
  // The server does not read the view, so it is read here, after hydration: the selection while rendering, the
  // move once the map has its size.
  const searchParams = useSearchParams()
  const inBrowser = useSyncExternalStore(never, () => true, () => false)
  const [viewAsked, setViewAsked] = useState<ReturnType<typeof readAtlasView> | null>(null)
  if (inBrowser && viewAsked === null) {
    // the router's address: arriving by a link, the window's own is still the last page's during this render
    const view = readAtlasView(searchParams?.toString() ?? '')
    setViewAsked(view)
    if (view.company) setSelection({ kind: 'company', symbol: view.company })
    else if (view.zone && zonesById.has(view.zone)) setSelection({ kind: 'zone', zoneId: view.zone })
  }
  const goToView = useEffectEvent((view: ReturnType<typeof readAtlasView>) => {
    const node = view.company ? loadedBySymbol.get(view.company) : undefined
    const zone = !view.company && view.zone ? zonesById.get(view.zone) : undefined
    if (!view.company && !zone) return
    const now = performance.now()
    if (signedIn && !reducedMotion()) revealRef.current = { symbol: view.company, start: view.company ? null : now, asked: now }
    if (node) focusOn(node.x, node.y, LEVEL_ZOOM[node.level] + 0.2)
    else if (zone && zone.x !== null && zone.y !== null) focusOn(zone.x, zone.y, 1)
    schedule()
  })
  const viewRead = useRef(false)
  useEffect(() => {
    if (viewRead.current) return
    viewRead.current = true
    goToView(readAtlasView(window.location.search))
  }, [])
  useEffect(() => {
    if (!viewAsked?.company && !viewAsked?.zone) return
    const { search, pathname, hash } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${withoutAtlasView(search)}${hash}`)
  }, [viewAsked])

  // The site search picks a company here instead of opening its page (lib/atlas-ticker-pick).
  const pickSymbol = useEffectEvent(selectSymbol)
  useEffect(() => {
    const onPick = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'string') pickSymbol(event.detail)
    }
    window.addEventListener(ATLAS_PICK_TICKER, onPick)
    return () => window.removeEventListener(ATLAS_PICK_TICKER, onPick)
  }, [])

  const toggleSheet = (sheetName: Exclude<Sheet, null>) => {
    if (sheetName === 'themes') setThemesWanted(true)
    setOpenSheet((current) => (current === sheetName ? null : sheetName))
  }

  // ------------------------------------------------------------ layers
  const changeLens = (next: AtlasLens) => {
    if (next === lens) return
    // a new map: new positions, regions and ties; the selection and the history belong to the other one
    stopPlay()
    setSelection(null)
    setDetail(null)
    setWeek(0)
    setShowInfluence(false)
    setMulti(new Set())
    setForced(new Map())
    setLens(next)
  }

  // ------------------------------------------------------------ workbench
  const sources = useMemo<DockSource[]>(() => {
    const list: DockSource[] = []
    const push = (source: DockSource) => {
      if (!list.some((item) => item.key === source.key)) list.push(source)
    }
    if (multi.size) push({ key: groupKey(multi), label: `Selection · ${multi.size}`, count: multi.size })
    if (selectedSymbol) push({ key: selectedSymbol, label: selectedSymbol, count: 1 })
    for (const group of groups) push({ key: groupKey(group.members), label: `Group · ${group.name}`, count: group.members.length })
    for (const zone of atlas.zones) if (zone.memberCount >= 3) push({ key: `zone:${zone.zoneId}`, label: zone.label.replace(/_/g, ' '), count: zone.memberCount })
    return list
  }, [atlas.zones, groups, multi, selectedSymbol])

  const openDock = (kind: DockKind, aKey?: string) => {
    if (!sources.length) return
    const a = sources.find((source) => source.key === aKey) ?? sources[0]
    const own = loadedBySymbol.get(a.key)?.zoneId
    const b = sources.find((source) => source.key.startsWith('zone:') && source.key !== a.key && source.key !== `zone:${own}`) ?? sources[1] ?? a
    setOpenSheet((current) => (current === 'notebook' || current === 'groups' ? null : current))
    setDock({ kind, a: a.key, b: b.key })
  }

  const dockSources = dock ? sources : []
  const dockA = dock && dockSources.some((source) => source.key === dock.a) ? dock.a : dockSources[0]?.key ?? ''
  const dockB = dock && dockSources.some((source) => source.key === dock.b) ? dock.b : (dockSources[1] ?? dockSources[0])?.key ?? ''
  const compareParams = new URLSearchParams({ a: dockA, b: dockB, asOf: initial.asOf })
  const [compare] = useAtlasJson(pro && dock?.kind === 'compare' && dockA && dockB ? `/api/atlas/compare?${compareParams.toString()}` : null, parseCompare)
  const testKey = `${dockA}>${dockB}`
  const testState: TestState = test.key === testKey ? test.state : { status: 'idle' }

  const runTest = async () => {
    const run = testsRun + 1
    setTestsRun(run)
    setTest({ key: testKey, state: { status: 'loading' } })
    const params = new URLSearchParams({ from: dockA, to: dockB, testsRun: String(run), asOf: initial.asOf })
    const answer = await fetchAtlasJson(`/api/atlas/test?${params.toString()}`, parseTest)
    setTest({
      key: testKey,
      state: answer.status === 'ok' ? { status: 'done', result: answer.data, run } : answer.status === 'invalid' ? { status: 'invalid' } : { status: 'error' },
    })
  }

  const saveGroups = (next: AtlasGroup[]) => {
    setGroups(next)
    setStored(saveList(browserStorage(), GROUPS_KEY, next))
  }
  const saveNotes = (next: NotebookEntry[]) => {
    setNotes(next)
    setStored(saveList(browserStorage(), NOTEBOOK_KEY, next))
  }

  const viewState = (): NotebookView => {
    const camera = cameraRef.current
    return {
      week: Math.round(shownWeek),
      // movement now follows the time bar; the field stays for views saved before
      cmp: 0,
      theme: theme?.themeId ?? null,
      lens,
      node: selectedSymbol,
      zone: selectedZone,
      multi: [...multi],
      layers: { inf: showInfluence, fid: showFidelity, cap: byValue },
      cam: camera ? { cx: camera.cx, cy: camera.cy, k: camera.k } : null,
      dock: dock ? { kind: dock.kind, a: dockA, b: dockB } : null,
    }
  }

  const saveView = () => {
    const view = viewState()
    const entry: NotebookEntry = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      title: noteTitle(view, view.zone ? labelOf(view.zone) : null),
      savedAt: new Date().toISOString(),
      note: '',
      view,
    }
    saveNotes([entry, ...notes].slice(0, 100))
    setOpenSheet('notebook')
  }

  /** A saved view opens on the current week's data. */
  const openNote = (entry: NotebookEntry) => {
    const view = entry.view
    stopPlay()
    if (view.lens !== lens) changeLens(view.lens)
    const known = view.theme && themesRemote.status === 'ok' ? themesRemote.data.find((item) => item.themeId === view.theme) : undefined
    if (view.theme && !known) setThemesWanted(true)
    setTheme(known ?? (view.theme ? { themeId: view.theme, label: view.theme, memberCount: 0, cohesion: null, typicalCohesion: null, verdict: null, regions: [] } : null))
    setMulti(new Set(view.multi))
    setShowInfluence(view.layers.inf)
    setShowFidelity(view.layers.fid)
    setByValue(view.layers.cap)
    setSelection(view.node ? { kind: 'company', symbol: view.node } : view.zone ? { kind: 'zone', zoneId: view.zone } : null)
    // a view saved with movement against six months or a year opens on that week of the time bar
    const savedWeek = view.week || view.cmp
    if (savedWeek > 0) setHistoryWanted(true)
    setWeek(Math.min(savedWeek, span))
    const camera = cameraRef.current
    if (camera && view.cam && view.lens === lens) setCamera({ ...camera, ...view.cam })
    setDock(view.dock)
    setOpenSheet(null)
  }

  const onTool = (name: AtlasTool, anchor: HTMLElement) => {
    // picked from the Tools sheet on a small screen: the sheet makes way for what the tool opens
    setOpenSheet((current) => (current === 'tools' ? null : current))
    if (name === 'explore') setTool('explore')
    else if (name === 'select') setTool((current) => (current === 'select' ? 'explore' : 'select'))
    else if (name === 'compare' || name === 'test') {
      if (dock?.kind === name) closeDock()
      else openDock(name)
    } else if (name === 'notebook') {
      sheetButtons.current.set('notebook', anchor as HTMLButtonElement)
      toggleSheet('notebook')
    } else if (name === 'groups') {
      sheetButtons.current.set('groups', anchor as HTMLButtonElement)
      toggleSheet('groups')
    }
  }

  const onPanelAction = (action: PanelAction, feature: ProFeature, anchor: HTMLElement) => {
    if (!pro) {
      gate(feature, anchor)
      return
    }
    if (action === 'note') saveView()
    else if (action === 'add') {
      if (selectedSymbol) toggleMulti([selectedSymbol], true)
      else if (selectedZone) void addZoneMembers(selectedZone)
    } else openDock(action, selectedSymbol ?? (selectedZone ? `zone:${selectedZone}` : undefined))
  }

  const dots = useMemo(() => cohesionDots(atlas.zones), [atlas.zones])
  const changes = useMemo(() => {
    const answer = pro && residual ? movements[26] : undefined
    return answer?.status === 'ok' ? regionChanges(answer.data.moves) : null
  }, [movements, pro, residual])

  const accuracy = useMemo(() => meanAccuracy(atlas.nodes), [atlas.nodes])
  const selectedMove = markedExact && selectedSymbol ? markMovement?.moves.find((move) => move.symbol === selectedSymbol) ?? null : null
  const note = shownWeek > 0
    ? timelineNote(weekLabel(weeks, shownWeek), markedExact ? moverSymbols.size : null, selectedSymbol ? { symbol: selectedSymbol, changed: selectedMove ? selectedMove.flow : null } : null)
    : null
  const framesNeeded = span + 1
  const loadingWeeks = historyWanted && historyOn && framesLoaded < framesNeeded && !historyError
    ? `Loading earlier weeks · ${Math.max(0, framesLoaded - 1)} of ${span}`
    : historyError ? 'Earlier weeks could not load.' : null
  const influence = influenceRemote.status === 'ok' ? influenceRemote.data : null
  const summary = useMemo(() => selectionSummary(multi, loadedBySymbol), [loadedBySymbol, multi])
  // The selection's cohesion, read once the selection has settled; a newer selection cancels the older read.
  const [setCohesion, setSetCohesion] = useState<{ key: string; value: number | null } | null>(null)
  const setPath = pro ? atlasSetPath(multi, initial.asOf) : null
  useEffect(() => {
    if (!setPath) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void fetchAtlasJson(setPath, parseSetCohesion, { signal: controller.signal }).then((answer) => {
        if (controller.signal.aborted) return
        setSetCohesion({ key: setPath, value: answer.status === 'ok' && answer.data.available ? answer.data.meanCorrelation : null })
      })
    }, 350)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [setPath])
  const trayCorrelation = setPath && setCohesion?.key === setPath ? setCohesion.value : null
  const railActive = new Set<AtlasTool>([
    tool === 'select' ? 'select' : 'explore',
    ...(dock ? [dock.kind] : []),
    ...(openSheet === 'notebook' ? ['notebook' as const] : []),
    ...(openSheet === 'groups' ? ['groups' as const] : []),
  ])

  // The map's dock: the tools, then the view (layers, ETF theme). What they open sits beside it,
  // so the dock reads as one place to change the map. Down the left edge on a wide screen, a row on top otherwise.
  const sheetHead = (id: string, title: string) => (
    <div className={styles.sheetHead}>
      <h2 id={id}>{title}</h2>
      <button type="button" className={styles.sheetClose} onClick={closeSheet} aria-label={`Close ${title}`}><X size={16} aria-hidden="true" /></button>
    </div>
  )

  const mapDock = (
    <div ref={dockRef} className={styles.dock} data-side={sideRail ? 'true' : 'false'}>
      <div className={styles.dockBar} data-atlas-controls={sideRail ? undefined : ''}>
        {sideRail ? <AtlasToolRail pro={pro} active={railActive} onTool={onTool} onLocked={gate} /> : (
          <button
            type="button"
            ref={(element) => { sheetButtons.current.set('tools', element) }}
            className={styles.dockButton}
            aria-expanded={openSheet === 'tools'}
            aria-controls="atlas-tools"
            aria-label="Tools"
            onClick={() => toggleSheet('tools')}
          >
            {toolIcon(tool === 'select' ? 'select' : dock ? dock.kind : 'explore')}
          </button>
        )}
        <div className={styles.dockView} role="group" aria-label="View">
          <button
            type="button"
            ref={(element) => { sheetButtons.current.set('layers', element) }}
            className={styles.dockButton}
            data-tip="Layers"
            aria-expanded={openSheet === 'layers'}
            aria-controls="atlas-layers"
            aria-label="Layers"
            onClick={() => toggleSheet('layers')}
          >
            <Layers size={17} aria-hidden="true" />
          </button>
          {signedIn ? (
            <button
              type="button"
              ref={(element) => { sheetButtons.current.set('themes', element) }}
              className={styles.dockButton}
              data-tip={`ETF theme · ${themeShown ? themeShown.label : 'All companies'}`}
              data-active={themeShown ? '' : undefined}
              aria-expanded={openSheet === 'themes'}
              aria-controls="atlas-themes"
              aria-label={`ETF theme: ${themeShown ? `${themeShown.label} · ${themeShown.memberCount}` : 'All companies'}`}
              onClick={() => toggleSheet('themes')}
            >
              <Tags size={17} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      {openSheet === 'tools' && !sideRail ? (
        <section id="atlas-tools" className={styles.sheet} aria-labelledby="atlas-tools-title" data-lenis-prevent="">
          {sheetHead('atlas-tools-title', 'Tools')}
          <AtlasToolRail pro={pro} active={railActive} onTool={onTool} onLocked={(feature, anchor) => { setOpenSheet(null); gate(feature, anchor) }} list />
        </section>
      ) : null}

      {openSheet === 'layers' ? (
        <section id="atlas-layers" className={styles.sheet} aria-labelledby="atlas-layers-title" data-lenis-prevent="">
          {sheetHead('atlas-layers-title', 'Layers')}
          <AtlasLayers
            pro={pro}
            lens={lens}
            byValue={byValue}
            showFidelity={showFidelity}
            showInfluence={showInfluence}
            strongLinks={showStrongLinks}
            onStrongLinks={setShowStrongLinks}
            linksList={(
              <StrongestLinks bundles={atlas.bundles} zones={atlas.zones} hues={hues} dark={dark} limit={15} onZone={selectZone}
                onHoverZone={(zoneId) => setHoverZone((current) => (current === zoneId ? current : zoneId))} />
            )}
            influence={influenceRemote}
            onLens={changeLens}
            onByValue={(value) => {
              setByValue(value)
              setStripBy(value ? 'value' : 'companies')
            }}
            onFidelity={setShowFidelity}
            onInfluence={setShowInfluence}
            onLocked={gate}
          />
          {pro && lens === 'total' && lensRemote.status === 'loading' ? <p className={pro$.muted} role="status">Loading the total co-movement map…</p> : null}
          {pro && lens === 'total' && (lensRemote.status === 'error' || lensRemote.status === 'denied') ? (
            <p className={pro$.empty}>The total co-movement map could not load. <button type="button" className={pro$.chip} onClick={retryLens}>Retry</button></p>
          ) : null}
        </section>
      ) : null}

      {openSheet === 'themes' && signedIn ? (
        <section id="atlas-themes" className={`${styles.sheet} ${styles.themesSheet}`} aria-labelledby="atlas-themes-title" data-lenis-prevent="">
          {sheetHead('atlas-themes-title', 'ETF themes')}
          <p className={pro$.layerNote}>Pick a theme to light up its companies.</p>
          <AtlasThemeMenu
            themes={themesRemote}
            theme={themeShown}
            onPick={(next) => {
              setTheme(next)
              closeSheet()
            }}
          />
        </section>
      ) : null}

      {openSheet === 'notebook' && pro ? (
        <AtlasNotebook
          notes={notes}
          stored={stored}
          onSave={saveView}
          onOpen={openNote}
          onDelete={(entry) => saveNotes(notes.filter((item) => item.id !== entry.id))}
          onNote={(entry, text) => saveNotes(notes.map((item) => (item.id === entry.id ? { ...item, note: text } : item)))}
          onClose={() => {
            setOpenSheet(null)
            railButton('notebook')?.focus()
          }}
        />
      ) : null}

      {openSheet === 'groups' && pro ? (
        <AtlasGroups
          groups={groups}
          stored={stored}
          onSelect={(group) => setMulti(new Set(group.members))}
          onDelete={(group) => saveGroups(groups.filter((item) => item.id !== group.id))}
          onStartSelecting={() => {
            setOpenSheet(null)
            setTool('select')
            railButton('select')?.focus()
          }}
          onClose={() => {
            setOpenSheet(null)
            railButton('groups')?.focus()
          }}
        />
      ) : null}
    </div>
  )

  // The key of the layers drawn over the map, beside the strip that names its regions.
  const keyed: AtlasSymbol[] = []
  if (theme !== null) keyed.push('theme')
  if (shownWeek > 0) keyed.push('path')
  if (pro && showFidelity) keyed.push('ring')
  if (pro && showInfluence && residual) keyed.push('influence')
  if (strongLinks.length && shownWeek === 0) keyed.push('links')
  if (hasDensity) keyed.push('density')
  const legend = keyed.length ? (
    <ul id="atlas-legend" className={styles.legend} aria-label="Layers on the map">
      {keyed.map((symbol) => (
        <li key={symbol}><SymbolGlyph symbol={symbol} width={24} height={16} /><span><b>{SYMBOL_TEXT[symbol][0]}</b> · {SYMBOL_TEXT[symbol][1]}</span></li>
      ))}
    </ul>
  ) : null
  const strip = regionStrip(atlas.zones, stripBy === 'changed' && !pro ? 'companies' : stripBy, changes)
  // Size by: every measure the week carries for this reader; Pro's changes are locked for the others.
  const sizeBy = measures.length > 1 ? (
    <span ref={measureRef} style={{ display: 'contents' }}>
      <SegmentedControl
        options={measures}
        optionDetails={Object.fromEntries(measures.map((measure) => [measure, {
          label: measure === 'changed' && !pro ? `${STRIP_MEASURE_LABEL[measure]} · Pro` : STRIP_MEASURE_LABEL[measure],
          title: measure === 'cohesion' ? 'How tightly each region’s companies move together' : measure === 'changed' ? 'Companies that moved in or out over six months' : undefined,
        }]))}
        value={stripBy}
        onChange={(measure) => {
          if (measure === 'changed' && !pro) {
            gate('regionchange', measureRef.current?.querySelector<HTMLElement>('[data-analytics-value="changed"]') ?? null)
            return
          }
          setStripBy(measure)
        }}
        ariaLabel="Size regions by"
        analyticsId="atlas_strip_size"
      />
    </span>
  ) : null
  const stripBand = (
    <AtlasRegionStrip
      strip={strip}
      hues={hues}
      dark={dark}
      selectedZone={selectedZone}
      mapZone={hoverZone}
      onHover={(zoneId) => setHoverZone((current) => (current === zoneId ? current : zoneId))}
      onSelect={selectZone}
      legend={<>{legend}<MostConnected hubs={landmarks} onCompany={selectSymbol} /></>}
      control={sizeBy}
      changes={changes}
    />
  )
  // What a sign-up from here reopens: the company or region in focus, else the patch or region in view.
  const viewZone = densityTip?.zoneId ?? inView.zoneId
  const authView: AtlasView = selectedSymbol ? { company: selectedSymbol } : { zone: selectedZone ?? viewZone }
  // Signed out, zoomed in where a free account would show more companies, with density patches in view.
  const invite = hasDensity && zoom >= DENSITY_INVITE_ZOOM - 0.25 && inView.patches && !inviteHidden

  return (
    <div className={styles.shell} data-atlas-root="">
      <div className={styles.stage}>
        <div
          ref={frameRef}
          className={styles.frame}
          tabIndex={0}
          data-lenis-prevent=""
          role="application"
          data-atlas-balls={nodes.length}
          aria-roledescription="map"
          aria-label={`Relationship atlas, week of ${formatDate(initial.asOf)}: ${atlas.zoneCount} regions. Arrow keys move, plus and minus zoom, 0 shows the whole map, Escape closes a panel. The region strip at the foot of the map lists every region; the site search finds a company.`}
          onKeyDown={onKeyDown}
        >
          <canvas
            ref={canvasRef}
            className={tool === 'select' && pro ? `${styles.canvas} ${pro$.lassoCursor}` : styles.canvas}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={(event) => {
              pointersRef.current.delete(event.pointerId)
              dragRef.current = null
              lassoRef.current = null
            }}
            onPointerLeave={(event) => {
              setHover(null)
              setHoverZone(null)
              setZoneTip(null)
              if (event.pointerType !== 'touch') setDensityTip(null)
            }}
            aria-hidden="true"
          />

          {/* On a small screen the settings sheets are modal: the map dims behind them and a tap on it closes them. */}
          {!sideRail && (openSheet === 'tools' || openSheet === 'layers' || openSheet === 'themes' || openSheet === 'info' || openSheet === 'notebook') ? (
            <div className={styles.scrim} aria-hidden="true" onClick={() => setOpenSheet(null)} />
          ) : null}
          {/* Everything that changes or explains the map is in its dock: down the left edge, or a row on top. */}
          {sideRail ? mapDock : <div className={styles.chrome}>{mapDock}</div>}

          {pro && showInfluence && influence && residual && shownWeek === 0 ? (
            <div className={pro$.cardSlot}><InfluenceCard influence={influence} /></div>
          ) : themeShown ? (
            <div className={pro$.cardSlot}><ThemeCard theme={themeShown} labelOf={labelOf} /></div>
          ) : null}

          {hover ? (
            <span className={styles.tip} role="status" style={{ left: hover.x, top: hover.y }}>
              <b>{hover.node.symbol}</b>{hover.node.name ? ` ${hover.node.name}` : ''}{zonesById.get(hover.node.zoneId) ? ` · ${zonesById.get(hover.node.zoneId)?.label}` : ''}
            </span>
          ) : null}
          {!hover && zoneTip && zonesById.get(zoneTip.zoneId) ? (() => {
            const zone = zonesById.get(zoneTip.zoneId) as AtlasZone
            const source = nameSourceLine(zone.labelSource, zone.labelSupport)
            return (
              <span className={styles.tip} role="status" style={{ left: zoneTip.x, top: zoneTip.y }}>
                <span style={{ fontWeight: 600 }}>{zone.label.replace(/_/g, ' ')}</span> · {zone.memberCount} companies{source ? <><br /><small>{source}</small></> : null}
              </span>
            )
          })() : null}
          {densityTip && !hover ? (
            <span className={`${styles.tip} ${styles.patchTip}`} data-atlas-avoid="" role="status" style={{ left: densityTip.x, top: densityTip.y }}>{densityTip.text}</span>
          ) : null}
          {invite ? (
            <div className={styles.densityInvite} data-atlas-density-invite="">
              <StatePrompt
                id="atlas.density.signed-out"
                actions={(copy) => (
                  <>
                    <Link href={atlasAuthHref('sign-up', authView)} className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>
                    <Link href={atlasAuthHref('sign-in', authView)} className={buttonClass({ variant: 'ghost', size: 'sm' })}>{copy.secondary}</Link>
                  </>
                )}
              />
              <button
                type="button"
                className={styles.inviteHide}
                onClick={() => {
                  setInviteHidden(true)
                  // the invite goes; focus stays on the map it sat over
                  frameRef.current?.focus()
                }}
                aria-label="Hide the account invite"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ) : null}
          {loadingArea ? <span className={styles.loading} role="status">Loading companies in this area</span> : null}
          {areaError ? (
            <button type="button" className={styles.loading} onClick={() => { setAreaError(false); setDetail(null) }}>
              Companies in this area could not load. Retry
            </button>
          ) : null}


          {pro && (dock || multi.size) ? (
            <div className={pro$.workbench}>
              {dock ? (
                <AtlasDock
                  kind={dock.kind}
                  sources={dockSources}
                  a={dockA}
                  b={dockB}
                  onPick={(a, b) => setDock({ ...dock, a, b })}
                  onClose={closeDock}
                  compare={compare}
                  test={testState}
                  testsRun={testsRun}
                  onRun={() => void runTest()}
                  onNote={saveView}
                />
              ) : null}
              {multi.size ? (
                <AtlasTray
                  summary={summary}
                  meanCorrelation={trayCorrelation}
                  groupCount={groups.length}
                  onCompare={() => openDock('compare', groupKey(multi))}
                  onTest={() => openDock('test', groupKey(multi))}
                  onSave={(name) => saveGroups([...groups, { id: `${Date.now().toString(36)}${groups.length}`, name, members: [...multi] }])}
                  onNote={saveView}
                  onClear={() => setMulti(new Set())}
                />
              ) : null}
            </div>
          ) : null}

          {/* Zoom stacks up the right edge beside the map, so it does not raise the map's lower margin. */}
          <div ref={cornerRef} className={styles.mapActions}>
            <div className={styles.zoom} role="group" aria-label="Zoom and reading">
              <div className={styles.zoomStack}>
                <button type="button" onClick={() => zoomBy(1.4)} aria-label="Zoom in"><Plus size={16} aria-hidden="true" /></button>
                <button type="button" onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom out"><Minus size={16} aria-hidden="true" /></button>
                <button type="button" onClick={fitAll} aria-label="Show the whole map"><Maximize2 size={14} aria-hidden="true" /></button>
              </div>
              <button
                type="button"
                ref={(element) => { sheetButtons.current.set('info', element) }}
                className={styles.info}
                aria-expanded={openSheet === 'info'}
                aria-controls="atlas-info"
                aria-label="This map"
                title="This map: its week, coverage and accuracy"
                onClick={() => toggleSheet('info')}
              >
                <Info size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                ref={(element) => { sheetButtons.current.set('help', element); helpButtonRef.current = element }}
                className={styles.help}
                aria-expanded={openSheet === 'help'}
                aria-controls="atlas-help"
                aria-haspopup="dialog"
                aria-label="How to read"
                title="How to read the map"
                onClick={() => toggleSheet('help')}
              >
                <CircleHelp size={17} aria-hidden="true" />
              </button>
              <button type="button" className={styles.text} aria-pressed={showNames} onClick={() => setShowNames((value) => !value)} aria-label="Names on the map" title="Names on the map">Aa</button>
            </div>
            {openSheet === 'info' ? (
              <section id="atlas-info" className={styles.sheet} aria-labelledby="atlas-info-title" data-lenis-prevent="">
                {sheetHead('atlas-info-title', 'This map')}
                <AtlasMapInfo
                  asOf={initial.asOf}
                  companies={atlas.companyCount}
                  regions={atlas.zoneCount}
                  total={lens === 'total' && atlas.lens === 'total'}
                  correlation={atlas.marketCorrelation}
                  accuracy={accuracy}
                  signedIn={signedIn}
                  pro={pro}
                  weeks={weeksRemote}
                  lens={lens}
                  onLocked={gate}
                />
                {legal}
              </section>
            ) : null}

          </div>

          {/* The week's band along the foot of the map: its regions as one strip, then its time bar. */}
          <div className={styles.band} data-atlas-band="">
            <div className={styles.bandStrip}>{stripBand}</div>
            <AtlasTimeBar
              pro={pro}
              historyAvailable={residual || !pro}
              span={span}
              week={shownWeek}
              label={weekLabel(weeks, shownWeek)}
              playing={playing}
              note={note}
              loading={loadingWeeks}
              onWeek={onWeek}
              onPlay={togglePlay}
              onLocked={gate}
            />
          </div>
        </div>

        <AtlasProDialog feature={upsell} signedIn={signedIn} signInHref={atlasAuthHref('sign-in', authView)} onClose={closeUpsell} />

        {selection ? (
          <aside className={styles.panel} aria-live="polite" aria-label="Details" data-lenis-prevent="">
            <button type="button" className={styles.close} onClick={() => setSelection(null)} aria-label="Close details"><X size={16} aria-hidden="true" /></button>
            <AtlasPanel
              panel={panel}
              signedIn={signedIn}
              view={authView}
              zonesById={zonesById}
              onRetry={() => setPanelAttempt((count) => count + 1)}
              pro={pro}
              then={pro && residual ? then : null}
              farTies={overlay.farTies.length}
              onAction={onPanelAction}
              onCompany={selectSymbol}
              onZone={(zoneId) => {
                const zone = zonesById.get(zoneId)
                if (zone) selectZone(zone)
              }}
              hues={hues}
              dark={dark}
              maxReach={atlas.reachMax ?? maxReach}
              regionFacts={(zoneId) => ({ dots: dots.get(zoneId) ?? null, change: changes?.get(zoneId) ?? (changes ? { joined: 0, left: 0 } : null) })}
            />
          </aside>
        ) : null}
      </div>
      <AtlasHelp
        open={openSheet === 'help'}
        onClose={() => setOpenSheet(null)}
        returnFocusRef={helpButtonRef}
        signedIn={signedIn}
        pro={pro}
        lens={lens}
      />
    </div>
  )
}
