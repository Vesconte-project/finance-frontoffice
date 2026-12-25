import Credit from '../../../one/Credit'
import { osm, REPORTS } from '../../../next/sources/links'
import SourcesLink from '../../../next/sources/SourcesLink'
import Head from '../Head'
import Plate from '../Plate'
import styles from './Apple.module.css'
import Dollar from './Dollar'

/** A company's page, at the company's own place. */
export default function Apple() {
  return (
    <Dollar
      id="front-a-company"
      head={<div className={styles.head}><Head id="front-a-company" title="Open a company" text="Sales, profit and dividends, from annual reports." href="/stocks/AAPL" button="Open Apple" /></div>}
      drawn={<Plate file="front-a-apple-lines" type="svg" wide={[1920, 856]} narrow={[640, 502]} />}
      seen={<Plate file="front-a-apple" wide={[1920, 856]} narrow={[640, 502]} alt="Apple Park from above: a round building with a garden inside" />}
      credit={<Credit>Apple Park, Cupertino. Data: USGS, {osm}. Figures: <a href={REPORTS.aapl}>Form&nbsp;10-K, page&nbsp;32</a>. <SourcesLink id="apple-park" of="Apple Park" /></Credit>}
    />
  )
}
