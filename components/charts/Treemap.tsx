'use client'

import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import { Reading } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { TreemapGroup, TreemapMember } from '@/lib/instruments/charts'
import { changeTone, formatAxisValue, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { fallOf, restLast, signedStep, squarify, tileLabel, wrappedLines, type Rect } from '@/lib/instruments/parts'
import type { InstrumentDate } from '@/lib/instruments/view'
import shades from '@/components/charts/PartShades.module.css'
import { cn } from '@/lib/utils'
import styles from './Treemap.module.css'

const PERCENT = { kind: 'percent' } as const
const HEAD = 24, LINE = 16
const weightText = (weight: number) => formatInstrumentValue(weight, PERCENT)
const changeText = (value: number) => formatInstrumentChange({ value, unit: 'percent' })

/** "1,043 others", so that the tile says how much it gathers. */
const nameOf = (member: TreemapMember) => (member.kind === 'rest' && member.count ? `${member.count.toLocaleString('en-US')} others` : member.name)
/** Characters of 12 px Plex Mono, with the space between two figures. */
const figures = (texts: readonly string[]) => texts.reduce((sum, text) => sum + text.length * 7.3 + 8, 0)

type Placed = { member: TreemapMember; group: TreemapGroup; box: Rect }

/**
 * A group's heading: its name, weight and return on one line, without the weight where that
 * is too long, and on lines of their own where the group is narrow. Null when it has no room.
 */
function headOf(group: TreemapGroup, period: string | undefined, box: Rect): { figures: string[]; change: string | null; high: number } | null {
  if (group.members[0]?.kind === 'unknown') return null
  const weight = weightText(group.weight), change = period && typeof group.change === 'number' ? changeText(group.change) : null
  const both = change ? [weight, change] : [weight], room = box.width - group.name.length * 7 - 12
  const short = [both, ...(change ? [[change]] : [])].find((texts) => figures(texts) < room)
  if (short) return box.height > HEAD * 2 ? { figures: short, change, high: HEAD } : null
  const under = [both, ...(change ? [[change]] : [])].find((texts) => figures(texts) < box.width)
  const longest = Math.max(...group.name.split(' ').map((word) => word.length))
  const high = (wrappedLines(group.name, box.width / 7.2) + 1) * LINE + 6
  return under && longest * 7.2 < box.width && box.height > high * 2 ? { figures: under, change, high } : null
}

function layout(groups: readonly TreemapGroup[], period: string | undefined, width: number, height: number) {
  const boxes = squarify(groups.map((group) => group.weight), { x: 0, y: 0, width: width + 6, height: height + 6 })
  const heads: { group: TreemapGroup; box: Rect; head: ReturnType<typeof headOf> }[] = []
  const tiles: Placed[] = []
  groups.forEach((group, index) => {
    // The gap between groups is wider than the one between tiles: it is what parts them.
    const box = { ...boxes[index], width: Math.max(0, boxes[index].width - 6), height: Math.max(0, boxes[index].height - 6) }
    const head = headOf(group, period, box)
    heads.push({ group, box, head })
    const inner = head ? { ...box, y: box.y + head.high, height: box.height - head.high } : box
    squarify(group.members.map((member) => member.weight), inner).forEach((tile, order) => tiles.push({ member: group.members[order], group, box: tile }))
  })
  return { heads, tiles }
}

/**
 * Groups, then their members, area by weight. With `period` each tile is shaded by its
 * return in five steps and writes the figure, so the colour never speaks alone; a group's
 * heading writes the return of all of it. A full fall is the one that undoes a full gain.
 *
 * The members too small to name are one tile, last in the group: its true area, the shade of
 * their return together, and how many they are.
 *
 * Hover reads a tile; the arrow keys walk them from the largest group on, Enter opens the
 * page. On a touch screen the first tap reads and the second opens. A tile that cannot hold
 * its name shows its code, then nothing: a name is never cut.
 *
 * Phone: one bar per group on a common scale, cut by member with codes inside, that opens
 * into the members' list. Tiles 350 px wide would leave most companies without a name.
 *
 * Usage: `<Treemap ariaLabel="Fund by sector" groups={groups} date="2026-12-18" period="in 1 year" />`
 */
export default function Treemap({ groups: given, ariaLabel, date, period, periodInTitle = false, tint = 'one', strong = 10, memberName = 'Company', height = 'clamp(22rem, 14rem + 18vw, 32rem)' }: {
  /** Largest first; the part not disclosed is a group of its own, with one member of `kind: 'unknown'`. */
  groups: readonly TreemapGroup[]
  ariaLabel: string
  /** The day the weights describe. */
  date: InstrumentDate
  /** What the returns cover, "in 1 year". Without it tiles carry no return. */
  period?: string
  /** The panel's heading says the period, so the key leaves it out and keeps to one line on a phone. */
  periodInTitle?: boolean
  /** Without `period`: one colour for every tile, or a shade for each group. */
  tint?: 'one' | 'group'
  /** From this return on, up or down, a tile takes the full shade. In percent. */
  strong?: number
  /** Column name of a member in the table. */
  memberName?: string
  height?: string
}) {
  const [active, setActive] = useState<number | null>(null)
  const [stop, setStop] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const tiles = useRef<(HTMLElement | null)[]>([])
  const touched = useRef<number | null>(null)
  const groups = useMemo(() => given.map((group): TreemapGroup => ({ ...group, members: restLast(group.members) })), [given])
  const members = useMemo(() => groups.flatMap((group) => group.members.map((member) => ({ member, group }))), [groups])
  if (members.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const largest = Math.max(...groups.map((group) => group.weight))
  const step = (member: TreemapMember) =>
    !period || member.kind === 'unknown' ? 'plain' : member.change === null || member.change === undefined ? 'missing' : String(signedStep(member.change, strong))
  const shadeOf = (group: TreemapGroup) => (tint === 'group' && !period ? String(groups.indexOf(group) % 10) : undefined)
  const spoken = ({ member, group }: { member: TreemapMember; group: TreemapGroup }) =>
    [nameOf(member), group.name, weightText(member.weight), !period || member.kind === 'unknown' ? null : typeof member.change === 'number' ? `${changeText(member.change)} ${period}` : 'return not known'].filter(Boolean).join(', ')

  const onKeyDown = (event: KeyboardEvent) => {
    const last = members.length - 1
    const next = { ArrowRight: stop + 1, ArrowDown: stop + 1, ArrowLeft: stop - 1, ArrowUp: stop - 1, Home: 0, End: last }[event.key]
    if (event.key === 'Escape') setActive(null)
    if (next === undefined) return
    event.preventDefault()
    tiles.current[Math.max(0, Math.min(last, next))]?.focus()
  }
  const press = (event: PointerEvent, index: number) => {
    touched.current = event.pointerType === 'touch' && active !== index ? index : null
  }
  const follow = (event: MouseEvent, index: number) => {
    // The first tap reads the tile; the next one opens its page.
    if (touched.current === index) event.preventDefault()
    touched.current = null
    setActive(index)
  }

  return (
    <div className={styles.root} data-treemap={period ? 'return' : 'weight'}>
      {period ? (
        <ul className={styles.key} data-short={periodInTitle ? '' : undefined} aria-label={`Return ${period}`}>
          <li><i data-step="-2" aria-hidden="true" />{formatAxisValue(-fallOf(strong), PERCENT)}<span> or lower</span></li>
          <li><i data-step="-1" aria-hidden="true" />Down</li>
          <li><i data-step="1" aria-hidden="true" />Up</li>
          <li><i data-step="2" aria-hidden="true" />+{formatAxisValue(strong, PERCENT)}<span> or higher</span></li>
          {periodInTitle ? null : <li className={styles.period}>{period}</li>}
        </ul>
      ) : null}

      <div className={styles.wide} style={{ height }} role="group" aria-label={ariaLabel} onKeyDown={onKeyDown} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}>
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const map = layout(groups, period, width, tall)
            const read = active === null ? null : map.tiles[active]
            return (
              <>
                {map.heads.map(({ group, box, head }) => (head ? (
                  <p key={group.key} className={styles.head} data-tall={head.high > HEAD ? 'true' : undefined} style={{ left: box.x, top: box.y, width: box.width, height: head.high }}>
                    <span>{group.name}</span>
                    <span>{head.figures.map((text) => (text === head.change ? <em key="change" data-tone={changeTone(group.change!, 'price')}>{text}</em> : <strong key="weight">{text}</strong>))}</span>
                  </p>
                ) : null))}
                {map.tiles.map(({ member, group, box }, index) => {
                  // With returns on the map, a tile that has none stays without a figure: a bare weight would read as one.
                  const name = nameOf(member), change = period && typeof member.change === 'number' ? changeText(member.change) : null
                  // The rest writes its weight too: on one line, on two, or its return alone.
                  const both = member.kind === 'rest' && change ? [weightText(member.weight), change] : null
                  const oneLine = both && box.width - 16 > both.join(' · ').length * 7.3
                  const code = member.kind === 'rest' && member.count ? `+${member.count.toLocaleString('en-US')}` : member.code
                  const label = tileLabel(name, code, box.width, box.height, (oneLine ? both.join(' · ') : change ?? weightText(member.weight)).length)
                  const twoLines = both && !oneLine && box.height - 10 >= (label.lines + 2) * 17
                  const figure = !period || member.kind === 'unknown' ? weightText(member.weight) : oneLine ? both.join(' · ') : change
                  const shared = {
                    ref: (element: HTMLElement | null) => { tiles.current[index] = element },
                    className: cn(styles.tile, shades.shade),
                    'data-step': step(member),
                    'data-shade': shadeOf(group),
                    'data-kind': member.kind,
                    'data-bare': label.text ? undefined : 'true',
                    'data-active': active === index ? 'true' : undefined,
                    style: { left: box.x, top: box.y, width: Math.max(1, box.width - 2), height: Math.max(1, box.height - 2) },
                    tabIndex: index === stop ? 0 : -1,
                    'aria-label': spoken({ member, group }),
                    onPointerEnter: (event: PointerEvent) => { if (event.pointerType === 'mouse') setActive(index) },
                    onPointerDown: (event: PointerEvent) => press(event, index),
                    onClick: (event: MouseEvent) => follow(event, index),
                    onFocus: () => { setStop(index); if (touched.current === null) setActive(index) },
                  }
                  const body = label.text ? (
                    <>
                      <span className={styles.name}>{label.text === 'name' ? name : code}</span>
                      {label.figure && twoLines ? <span className={styles.figure}>{both[0]}</span> : null}
                      {label.figure && figure ? <span className={styles.figure}>{figure}</span> : null}
                    </>
                  ) : null
                  return member.href
                    ? <Link key={member.key} prefetch={false} href={member.href} {...shared}>{body}</Link>
                    : <div key={member.key} role="img" {...shared}>{body}</div>
                })}
                {read ? (
                  <Reading
                    at={{ x: read.box.x + read.box.width / 2, y: read.box.y + read.box.height / 2 }}
                    bounds={{ width, height: tall }}
                    title={nameOf(read.member)}
                    rows={[
                      { key: 'weight', label: read.group.name, value: weightText(read.member.weight) },
                      ...(period && read.member.kind !== 'unknown' ? [{ key: 'return', label: `Return ${period}`, value: typeof read.member.change === 'number' ? changeText(read.member.change) : 'Not known' }] : []),
                      { key: 'date', label: 'Weights', value: formatInstrumentDate(date) },
                    ]}
                  />
                ) : null}
              </>
            )
          }}
        </ChartContainer>
      </div>

      <ul className={styles.phone} aria-label={ariaLabel}>
        {groups.map((group) => {
          const shown = open === group.key
          const single = group.members.length === 1 && group.members[0].kind === 'unknown'
          const head = (
            <>
              <span className={styles.rowHead}>
                <span className={single ? undefined : styles.opens}>{group.name}</span>
                {period && typeof group.change === 'number' ? <em data-tone={changeTone(group.change, 'price')}>{changeText(group.change)}</em> : null}
                <strong>{weightText(group.weight)}</strong>
              </span>
              <span className={styles.stack} style={{ width: `${(group.weight / largest) * 100}%` }} aria-hidden="true">
                {group.members.map((member) => (
                  <i key={member.key} className={shades.shade} data-shade={shadeOf(group)} data-step={step(member)} data-kind={member.kind} style={{ flexGrow: member.weight }}><b>{member.code ?? (member.kind === 'rest' ? (member.count ? `+${member.count.toLocaleString('en-US')}` : '') : member.kind ? '' : member.name)}</b></i>
                ))}
              </span>
            </>
          )
          return (
            <li key={group.key} className={styles.group}>
              {single ? <div className={styles.row}>{head}</div> : (
                <button type="button" className={styles.row} aria-expanded={shown} onClick={() => setOpen(shown ? null : group.key)}>{head}</button>
              )}
              {shown ? (
                <ul className={styles.members}>
                  {group.members.map((member) => {
                    const words = (
                      <>
                        <span>{nameOf(member)}</span>
                        {period && member.kind !== 'unknown' ? (typeof member.change === 'number'
                          ? <em data-tone={changeTone(member.change, 'price')}>{changeText(member.change)}</em>
                          : <MissingValue variant="label" reason="Not known" />) : null}
                        <strong>{weightText(member.weight)}</strong>
                      </>
                    )
                    return <li key={member.key}>{member.href ? <Link prefetch={false} href={member.href}>{words}</Link> : <span>{words}</span>}</li>
                  })}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ul>

      <div className={styles.table}>
        <ChartTable
          caption={`${ariaLabel}, ${formatInstrumentDate(date)}`}
          head={[memberName, 'Group', 'Weight', ...(period ? [`Return ${period}`] : [])]}
          rows={() => members.map(({ member, group }) => ({
            key: member.key,
            cells: [
              member.href ? <Link key="name" prefetch={false} href={member.href}>{member.name}</Link> : nameOf(member),
              group.name,
              weightText(member.weight),
              ...(period ? [typeof member.change === 'number' ? changeText(member.change) : <MissingValue key="change" subject="Return" reason="Not known" />] : []),
            ],
          }))}
        />
      </div>
    </div>
  )
}
