import City from '../../next/cities'
import type { CityId } from '../../next/cities/city'
import Into from '../../next/joints/Into'
import Page from '../../next/pages/Page'
import Chart from '../../next/sources/Chart'
import { osm, REPORTS } from '../../next/sources/links'
import SourcesLink from '../../next/sources/SourcesLink'
import Close from '../../one/close/Close'
import Credit from '../../one/Credit'
import Day from './Day'
import day from './Day.module.css'
import Play from './Play'
import Ring from './Ring'
import ring from './Ring.module.css'
import Thesis from './Thesis'
import thesis from './Thesis.module.css'

/** What stands on the page after the first screen. Each part is whole without the others. */
export const PARTS = { ring: true, city: true, thesis: true, day: true }

/** Registered, so that the light on the ring can go from one share to another. */
const TURNS = `
@property --from { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@property --gone { syntax: '<percentage>'; inherits: false; initial-value: 0%; }
`

/**
 * The product written on the places themselves. A ring has shares, so it is a year of a company's sales; a railway has a
 * before and an after, so an idea goes round it through ten years; a mountain has a height, so it is how sure the model is
 * of each company today.
 */
export default function Front({ at, city, parts = PARTS }: { at: Date; city: CityId; parts?: typeof PARTS }) {
  const apple = (
    <Play className={ring.section} aria-labelledby="front-c-ring" start={0.62} lasts={3300}>
      <Ring id="front-c-ring" />
      <Credit short={<>Apple Park, from a laser survey. Data: USGS, {osm}. <a href={REPORTS.aapl}>Apple’s report</a>.</>}>
        Apple Park, Cupertino, from a laser survey. Data: U.S. Geological Survey, {osm}. Figures: Forms 10-K, 2007 to 2026, the last <a href={REPORTS.aapl}>at page 32</a>. <SourcesLink id="apple-park" of="Apple Park" />
      </Credit>
    </Play>
  )
  return (
    <Page>
      <style>{TURNS}</style>
      {parts.ring ? <Into>{apple}</Into> : null}
      {parts.city ? <City city={city} at={at} sky="sun" /> : null}
      {parts.thesis ? (
        <Play className={thesis.section} aria-labelledby="front-c-thesis" lasts={5600}>
          <Thesis id="front-c-thesis" />
          <Credit short={<>The Tehachapi Loop, from a laser survey. Data: USGS, {osm}. The results are invented.</>}>
            The Tehachapi Loop, California, from a laser survey, July 2022. Data: U.S. Geological Survey, {osm}. The results are an invented example. <SourcesLink id="tehachapi-loop" of="the Tehachapi Loop" />
          </Credit>
        </Play>
      ) : null}
      {parts.day ? (
        <Play className={day.section} aria-labelledby="front-c-day" start={0.62} lasts={3400}>
          <Day id="front-c-day" />
          <Credit short={<>Mount Rainier, from a survey of its ground. Data: USGS. The companies are invented.</>}>
            Mount Rainier, Washington, from a survey of its ground. Data: U.S. Geological Survey. The companies and their numbers are an invented example.
          </Credit>
        </Play>
      ) : null}
      <Close credit={<Chart />} />
    </Page>
  )
}
