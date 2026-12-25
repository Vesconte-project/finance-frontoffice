import type { ReactNode } from 'react'
import { CITIES } from '../../../next/cities/all'
import type { CityId } from '../../../next/cities/city'
import { ccbysa, osm } from '../../../next/sources/links'
import Caption, { osmShort } from '../Caption'

/** Whose data each city was drawn from, and on a phone the first of them. The page of sources names all, with the reports of the companies. */
const DATA: Readonly<Record<CityId, readonly [data: ReactNode, short: ReactNode]>> = {
  tokyo: [<>MLIT PLATEAU, {osm}, Meta and WRI</>, <>Tokyo. Data: PLATEAU, {osmShort}, others</>],
  seoul: [<>City of Seoul, {osm}, Overture Maps, Shi et al</>, <>Seoul. Data: City of Seoul, {osmShort}, others</>],
  'hong-kong': [<>©&nbsp;Hong&nbsp;Kong SAR Government, Lands Department</>, <>Data: ©&nbsp;Hong&nbsp;Kong SAR Government</>],
  singapore: [<>{osm}, Overture Maps, Google, Meta and WRI</>, <>Singapore. Data: {osmShort}, Google, others</>],
  'abu-dhabi': [<>{osm}, Overture Maps, 3D&#8209;GloBFP, Meta and WRI</>, <>Abu Dhabi. Data: {osmShort}, others</>],
  paris: [<>IGN, LiDAR HD 2025, BD TOPO 2026</>, <>Paris. Data: IGN, LiDAR HD, BD TOPO</>],
  london: [<>{osm}, Overture Maps</>, <>London. Data: {osmShort}, Overture Maps</>],
  'sao-paulo': [<>Prefeitura de São Paulo, GeoSampa, {ccbysa}; Google</>, <>São Paulo. Data: GeoSampa, {ccbysa}; Google</>],
  'new-york': [<>City of New York, USGS, Census Bureau</>, <>Manhattan. Data: City of New York, USGS</>],
}

export const captionOf = (city: CityId) => {
  const [data, short] = DATA[city], name = CITIES[city].name
  return <Caption place={city === 'new-york' ? 'Manhattan' : name} figures="company reports" data={data} short={short} id={city} of={name} />
}
