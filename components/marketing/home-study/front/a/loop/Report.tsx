'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import BrowserWindow from '../../../window/BrowserWindow'
import Play from '../Play'
import scene from '../Scene.module.css'
import styles from './Loop.module.css'
import { LEARNS, REPORT, SPY, type Learns } from './report'

export type Way = { cut: 'desk' | 'narrow'; box: string; d: string }

const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(1)}%`

/**
 * The railway is the past a model learns from, and it runs into the window as the line of its test: the days that come
 * after, which it never saw. The reader sets how far back it learns; that much of the track is lit, and the test is another.
 */
export default function Report({ id, head, plate, ways, credit }: { id: string; head: ReactNode; plate: ReactNode; ways: readonly Way[]; credit: ReactNode }) {
  const [days, learn] = useState<Learns>('504')
  const report = REPORT[days]
  const figures = [
    { name: 'Return after costs', own: signed(report.back), other: signed(SPY.back) },
    { name: 'Worst fall', own: signed(report.fall), other: signed(SPY.fall) },
    { name: 'Gaining days', own: `${report.gaining}%`, other: `${SPY.gaining}%` },
  ]
  // The two ends are written apart when the lines finish close together.
  const gap = report.back - SPY.back, apart = Math.max(0, (4.2 - Math.abs(gap)) / 2) * Math.sign(gap || 1)
  return (
    <Play className={`${scene.scene} ${styles.scene}`} aria-labelledby={id} start={0.62} lasts={3500} style={{ '--lit': Number(days) / 756 } as CSSProperties}>
      <div className={`${scene.stage} ${styles.stage}`}>
        {head}
        <div className={styles.place}>
          <div className={styles.plan}>
            {plate}
            {ways.map(({ cut, box, d }) => (
              <svg key={cut} className={`${styles.track} ${styles[cut]}`} viewBox={box} aria-hidden="true">
                <path className={styles.lit} pathLength={1} d={d} />
                <path className={styles.from} pathLength={1} d={d} />
              </svg>
            ))}
            <p className={styles.learned}>Learned <b>{days} days</b></p>
          </div>
          <i className={styles.start} data-start />
        </div>
        <div className={`${scene.window} ${styles.window}`}>
          <BrowserWindow address="/lab/theses/my-8-stocks" width={558} height={500} alt="The report of a test, an example" className={scene.browser}>
            <div className={styles.page}>
              <div className={styles.title}><h3>My 8 stocks against SPY</h3><span>Example</span></div>
              <dl className={styles.figures}>
                {figures.map(({ name, own, other }) => <div key={name}><dt>{name}</dt><dd><b>{own}</b> SPY {other}</dd></div>)}
              </dl>
              <div className={styles.set}>
                <span>Learns from</span>
                <SegmentedControl options={LEARNS} value={days} onChange={learn} ariaLabel="Trading days it learns from" />
                <span>days</span>
              </div>
              <div className={styles.chart} role="img" aria-label={`Return over time. This thesis, after costs: ${signed(report.back)}. SPY: ${signed(SPY.back)}.`}>
                {[20, 10, 0].map((at) => <i key={at} className={styles.grid} style={{ '--at': at } as CSSProperties}><span>{at ? `+${at}%` : '0%'}</span></i>)}
                <svg viewBox="0 -30 500 40" preserveAspectRatio="none">
                  <path className={styles.spy} d={SPY.line} />
                  <path className={styles.own} pathLength={1} d={report.line} />
                </svg>
                <b style={{ '--at': report.back + apart } as CSSProperties}>{signed(report.back)}</b>
                <span className={styles.other} style={{ '--at': SPY.back - apart } as CSSProperties}>{signed(SPY.back)}</span>
              </div>
              <p className={styles.time}><span>Day 1</span><span>Day 250</span><span>Day 500</span></p>
              <p className={styles.legend}><span><i /> This thesis, after costs</span><span><i data-dashed="" /> SPY</span></p>
            </div>
          </BrowserWindow>
          <i className={`${scene.line} ${styles.down}`} />
          <i className={`${scene.line} ${styles.into}`} />
        </div>
      </div>
      {credit}
    </Play>
  )
}
