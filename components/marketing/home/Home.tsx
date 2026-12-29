import City from './city'
import type { CityId } from './city/city'
import Page from './page/Page'
import { osm, REPORTS } from './sources/links'
import Caption, { osmShort } from './Caption'
import { captionOf } from './city/caption'
import Later from './city/Later'
import { plain } from './city/ways'
import Close from './close/Close'
import Idea from './idea/Idea'
import Into from './joints/Into'
import LabButton from './LabButton'
import Play from './Play'
import Ring from './ring/Ring'
import ring from './ring/Ring.module.css'
import Board from './day/Board'

/** Registered, so that the light on the ring can go from one share to another. */
const TURNS = `
@property --from { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@property --gone { syntax: '<percentage>'; inherits: false; initial-value: 0%; }
`

/**
 * The product, a piece at a time. A ring has shares, so it is where a company's dollar goes; a city is a sector's companies
 * at their real addresses; a railway goes once round a hill, so it is the test of an idea, ten years one after the other;
 * a model parts the past in two, so it is the day's In and Out; and an old chart full of names is the search.
 */
export default function Home({ at, city, assistant }: { at: Date; city: CityId; assistant: boolean }) {
  const apple = (
    <Play className={ring.section} aria-labelledby="home-ring" start={0.62} lasts={3300}>
      <Ring id="home-ring" assistant={assistant} />
      <Caption place="Apple Park, Cupertino" figures={<a href={REPORTS.aapl}>2026 Form&nbsp;10-K, page&nbsp;32</a>} data={<>USGS, {osm}</>} short={<>Figures: <a href={REPORTS.aapl}>Form&nbsp;10-K</a>. Data: USGS, {osmShort}</>} id="apple-park" of="Apple Park" />
    </Play>
  )
  return (
    <Page>
      <style>{TURNS}</style>
      <Into>{apple}</Into>
      <Later />
      <City city={city} at={at} caption={captionOf} as={plain} walks />
      <Idea id="home-idea" action={<LabButton to="write" variant="secondary">Write yours</LabButton>} />
      <Board id="home-day" action={<LabButton to="models">See models</LabButton>} />
      <Close />
    </Page>
  )
}
