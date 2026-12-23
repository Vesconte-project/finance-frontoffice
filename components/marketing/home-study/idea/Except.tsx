import Drawn from './Drawn'
import { NET } from './net'
import styles from './Except.module.css'

/** The honest exception: 650 companies as one net, and the 18 it does not hold. */
export default function Except() {
  return (
    <section className={styles.section} aria-labelledby="except-18">
      <div className={styles.words}>
        <h2 id="except-18" data-field-obstacle>Except 18 companies.</h2>
        <p data-field-obstacle>
          Take away the market’s general rise and fall, and 18 of 650 companies have no clear match.
          Apple is one. Most of the others are small biotech companies.
        </p>
      </div>

      <Drawn className={styles.drawing} data-field-obstacle style={{ aspectRatio: `${NET.width} / ${NET.height}` }}>
        <svg aria-hidden="true" viewBox={`0 0 ${NET.width} ${NET.height}`} className={styles.net}>
          <path className={styles.sheet} d={NET.edge} />
          <path className={styles.strands} d={NET.strands} />
          {NET.alone.map(({ x, y, strands }) => strands.map(([fromX, fromY]) => (
            <path
              key={`${x}-${y}-${fromX}-${fromY}`}
              className={styles.loose}
              d={`M${fromX} ${fromY}L${x} ${y}`}
              style={{ transformOrigin: `${fromX}px ${fromY}px` }}
            />
          )))}
          <path className={styles.knots} d={NET.knots} />
          <path className={styles.alone} d={NET.alone.map(({ x, y }) => `M${x} ${y}h0`).join('')} />
        </svg>
        <ul className={styles.names}>
          {NET.alone.map(({ name, x, y }) => name && (
            <li key={name} style={{ left: `${(x / NET.width) * 100}%`, top: `${(y / NET.height) * 100}%` }}>{name}</li>
          ))}
        </ul>
      </Drawn>

      <p className={styles.note} data-field-obstacle>
        <span><i aria-hidden="true" className={styles.key} /> No clear match</span>
        <span>Each dot is one company. Where it sits and the threads around it are drawn, not measured.</span>
        <span>Measured by Vesconte in weekly snapshots, Aug&nbsp;3 to Sep&nbsp;23,&nbsp;2026, each over 252 trading days.</span>
      </p>
    </section>
  )
}
