import Credit from '../../one/Credit'
import type { CityId } from './city'
import styles from './City.module.css'

const osm = <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
const ccby = <a href="https://creativecommons.org/licenses/by/4.0/">CC&nbsp;BY&nbsp;4.0</a>

/**
 * The caption of each city, and its shorter one for the narrow drawing. They change with the drawing, not where Credit's own two
 * do, because only one of Tokyo's is turned: 55 degrees clockwise, so that its top is at 305.
 */
const SOURCES: Readonly<Record<CityId, readonly [wide: React.ReactNode, narrow: React.ReactNode]>> = {
  'new-york': [
    <>Manhattan, measured from the air by laser, May 2017; New Jersey, 2014. Data: City of New York, U.S. Geological Survey, Census Bureau. Offices, sales and profits: annual reports as of December 24, 2026.</>,
    <>Manhattan, measured from the air by laser, May 2017; New Jersey, 2014. Data: City of New York, USGS, Census Bureau. Offices, sales and profits: annual reports as of Dec&nbsp;24,&nbsp;2026.</>,
  ],
  paris: [
    <>Paris, measured from the air by laser, March 2023. Data: IGN, LiDAR HD 2025, BD TOPO 2026, Licence Ouverte 2.0. Registered offices, sales and profits: LEI register, company notices, annual results, December 24, 2026.</>,
    <>Paris, measured from the air by laser, March 2023. Data: IGN, LiDAR HD 2025, BD TOPO 2026, Licence Ouverte 2.0. Registered offices, sales, profits: LEI register, annual results, Dec&nbsp;24,&nbsp;2026.</>,
  ],
  london: [
    <>London, drawn from the open map, not measured; many heights estimated. Buildings: {osm}, Overture Maps, 2026. Offices, sales and profits: company reports and registers, December 24, 2026.</>,
    <>London, drawn from the open map, not measured. Buildings: {osm}, Overture Maps, 2026. Offices, sales, profits: company reports, registers, Dec&nbsp;24,&nbsp;2026.</>,
  ],
  tokyo: [
    <>Tokyo, measured from the air, 2018 to 2023. Data: MLIT PLATEAU, {ccby}, changed. Trees: Meta, WRI. Ministries, partly estimated: {osm}. Offices, results: registers, reports, December 24, 2026.</>,
    <>Tokyo, northwest up, measured 2018 to 2023. Data: MLIT PLATEAU, {ccby}, changed; Meta, WRI; {osm}. Offices, results: registers, reports, Dec&nbsp;24,&nbsp;2026.</>,
  ],
}

export default function Sources({ city, className }: { city: CityId; className?: string }) {
  const [wide, narrow] = SOURCES[city]
  return <Credit className={className}><span className={styles.wide}>{wide}</span><span className={styles.few}>{narrow}</span></Credit>
}
