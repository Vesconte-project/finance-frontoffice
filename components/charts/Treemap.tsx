'use client'

import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import { Reading } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { TreemapGroup, TreemapMember } from '@/lib/instruments/charts'
import { changeTone, formatAxisValue, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { signedStep, squarify, tileLabel, type Rect } from '@/lib/instruments/parts'
import type { InstrumentDate } from '@/lib/instruments/view'
import shades from '@/components/charts/PartShades.module.css'
import { cn } from '@/lib/utils'
import styles from './Treemap.module.css'

const PERCENT = { kind: 'percent' } as const
const HEAD = 24
const weightText = (weight: number) => formatInstrumentValue(weight, PERCENT)
const changeText = (value: number) => formatInstrumentChange({ value, unit: 'percent' })

type Placed = { member: TreemapMember; group: TreemapGroup; box: Rect }

function layout(groups: readonly TreemapGroup[], width: number, height: number) {
  const boxes = squarify(groups.map((group) => group.weight), { x: 0, y: 0, width: width + 6, height: height + 6 })
  const heads: { group: TreemapGroup; box: Rect; named: boolean }[] = []
  const tiles: Placed[] = []
  groups.forEach((group, index) => {
    // The gap between groups is wider than the one between tiles: it is what parts them.
    const box = { ...boxes[index], width: Math.max(0, boxes[index].width - 6), height: Math.max(0, boxes[index].height - 6) }
    const named = group.members[0]?.kind !== 'unknown' && box.height > HEAD * 2 && box.width > group.name.length * 7 + 4
    heads.push({ group, box, named })
    const inner = named ? { ...box, y: box.y + HEAD, height: box.height - HEAD } : box
    squarify(group.members.map((member) => member.weight), inner).forEach((tile, order) => tiles.push({ member: group.members[order], group, box: tile }))
  })
  return { heads, tiles }
}

/**
 * Groups, then their members, area by weight. With `period` each tile is shaded by its
 * return in five steps and writes the figure, so the colour never speaks alone.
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
export default function Treemap({ groups, ariaLabel, date, period, tint = 'one', strong = 10, memberName = 'Company', height = 'clamp(22rem, 14rem + 18vw, 32rem)' }: {
  /** Largest first; the part not disclosed is a group of its own, with one member of `kind: 'unknown'`. */
  groups: readonly TreemapGroup[]
  ariaLabel: string
  /** The day the weights describe. */
  date: InstrumentDate
  /** What the returns cover, "in 1 year". Without it tiles carry no return. */
  period?: string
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
  const members = useMemo(() => groups.flatMap((group) => group.members.map((member) => ({ member, group }))), [groups])
  if (members.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const largest = Math.max(...groups.map((group) => group.weight))
  const step = (member: TreemapMember) =>
    !period || member.kind ? 'plain' : member.change === null || member.change === undefined ? 'missing' : String(signedStep(member.change, strong))
  const shadeOf = (group: TreemapGroup) => (tint === 'group' && !period ? String(groups.indexOf(group) % 10) : undefined)
  const spoken = ({ member, group }: { member: TreemapMember; group: TreemapGroup }) =>
    [member.name, group.name, weightText(member.weight), !period || member.kind ? null : typeof member.change === 'number' ? `${changeText(member.change)} ${period}` : 'return not known'].filter(Boolean).join(', ')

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
        <ul className={styles.key} aria-label={`Return ${period}`}>
          <li><i data-step="-2" aria-hidden="true" />{formatAxisValue(-strong, PERCENT)} or lower</li>
          <li><i data-step="-1" aria-hidden="true" />Down</li>
          <li><i data-step="1" aria-hidden="true" />Up</li>
          <li><i data-step="2" aria-hidden="true" />+{formatAxisValue(strong, PERCENT)} or higher</li>
          <li className={styles.period}>{period}</li>
        </ul>
      ) : null}

      <div className={styles.wide} style={{ height }} role="group" aria-label={ariaLabel} onKeyDown={onKeyDown} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}>
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const map = layout(groups, width, tall)
            const read = active === null ? null : map.tiles[active]
            return (
              <>
                {map.heads.map(({ group, box, named }) => (named ? (
                  <p key={group.key} className={styles.head} style={{ left: box.x, top: box.y, width: box.width }}>
                    <span>{group.name}</span>
                    {box.width > group.name.length * 7 + 60 ? <strong>{weightText(group.weight)}</strong> : null}
                  </p>
                ) : null))}
                {map.tiles.map(({ member, group, box }, index) => {
                  // With returns on the map, a tile that has none stays without a figure: a bare weight would read as one.
                  const figure = !period || member.kind === 'unknown' ? weightText(member.weight) : typeof member.change === 'number' && !member.kind ? changeText(member.change) : null
                  const label = tileLabel(member.name, member.code, box.width, box.height, figure?.length)
                  const shared = {
                    ref: (element: HTMLElement | null) => { tiles.current[index] = element },
                    className: cn(styles.tile, shades.shade),
                    'data-step': step(member),
                    'data-shade': shadeOf(group),
                    'data-kind': member.kind,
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
                      <span className={styles.name}>{label.text === 'name' ? member.name : member.code}</span>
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
                    title={read.member.name}
                    rows={[
                      { key: 'weight', label: read.group.name, value: weightText(read.member.weight) },
                      ...(period && !read.member.kind ? [{ key: 'return', label: `Return ${period}`, value: typeof read.member.change === 'number' ? changeText(read.member.change) : 'Not known' }] : []),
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
                  <i key={member.key} className={shades.shade} data-shade={shadeOf(group)} data-step={step(member)} data-kind={member.kind} style={{ flexGrow: member.weight }}><b>{member.code ?? (member.kind ? '' : member.name)}</b></i>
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
                        <span>{member.name}</span>
                        {period && !member.kind ? (typeof member.change === 'number'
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
              member.href ? <Link key="name" prefetch={false} href={member.href}>{member.name}</Link> : member.name,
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
