import Credit from '../../one/Credit'
import { ccbysa, osm } from '../sources/links'
import SourcesLink from '../sources/SourcesLink'
import { CITIES } from './all'
import type { CityId } from './city'

/** What is seen, and whose data it is. How it was made, and the rest that licences ask for, is on the page of sources. */
const SEEN: Readonly<Record<CityId, React.ReactNode>> = {
  tokyo: <>Tokyo. Data: MLIT PLATEAU, {osm}, Meta and WRI.</>,
  seoul: <>Seoul. Data: City of Seoul, {osm}, Overture Maps, Shi et al.</>,
  'hong-kong': <>Hong Kong. Data: ©&nbsp;Hong&nbsp;Kong SAR Government, Lands Department.</>,
  singapore: <>Singapore. Data: {osm}, Overture Maps, Google, Meta and WRI.</>,
  'abu-dhabi': <>Abu Dhabi. Data: {osm}, Overture Maps, 3D&#8209;GloBFP, Meta and WRI.</>,
  paris: <>Paris. Data: IGN, LiDAR HD 2025, BD TOPO 2026.</>,
  london: <>London. Data: {osm}, Overture Maps.</>,
  'sao-paulo': <>São Paulo. Data: Prefeitura de São Paulo, GeoSampa, {ccbysa}; Google.</>,
  'new-york': <>Manhattan. Data: City of New York, USGS, Census Bureau.</>,
}

export default function Sources({ city }: { city: CityId }) {
  return <Credit>{SEEN[city]} Figures: company reports. <SourcesLink id={city} of={CITIES[city].name} /></Credit>
}
