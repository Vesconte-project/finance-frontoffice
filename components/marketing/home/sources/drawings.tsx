import type { ReactNode } from 'react'
import { CITIES } from '../city/all'
import type { CityId } from '../city/city'
import { DAY } from '../city/hour'
import { CHECKED } from '../page/figures'
import { ccby, ccbysa, osm, REPORTS } from './links'

const odbl = <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License 1.0</a>
const overture = <a href="https://docs.overturemaps.org/attribution/">Overture Maps Foundation, overturemaps.org</a>
const trees = (
  <>
    Trees, changed: High Resolution Canopy Height Maps by WRI and Meta was accessed on December 24, 2026 from <a href="https://registry.opendata.aws/dataforgood-fb-forests/">https://registry.opendata.aws/dataforgood-fb-forests</a>.
    {' '}Meta and World Resources Institute (WRI) - 2024. High Resolution Canopy Height Maps (CHM). Source imagery for CHM ©&nbsp;2016 Maxar (now Vantor). {ccby}.
  </>
)
const openMap = <>Buildings, shore, roads and port lanes: {osm}, {odbl}, as released by the {overture}, December 16, 2026.</>
const surveyed = <a href="https://www.usgs.gov/3d-elevation-program">Data available from U.S. Geological Survey, National Geospatial Program</a>

/** The two places: what is seen, from what it was drawn, and the report. */
const OF_PLACES: Readonly<Record<'apple-park' | 'tehachapi-loop', readonly ReactNode[]>> = {
  'apple-park': [
    <>Apple Park, Cupertino, California, drawn from a laser survey of April 14, 2020. {surveyed}. It is a drawing from measured heights, not a photograph; the light and the colours are ours.</>,
    <>Streets: {osm}, {odbl}.</>,
    <>Sales, costs and net income: annual reports, fiscal 2007 to 2026; 2007 to 2009 as restated in 2010. Report: <a href={REPORTS.aapl}>Form&nbsp;10-K, page&nbsp;32</a>, filed November 3, 2026.</>,
  ],
  'tehachapi-loop': [
    <>The Tehachapi Loop, California, drawn from a laser survey of July 2022. {surveyed}.</>,
    <>The railway is Union&nbsp;Pacific’s, shared with BNSF. Its course and its tunnels: {osm}, {odbl}.</>,
  ],
}

/** The nine cities: how the ground was made, whose data it is, and where the offices and the amounts were read. */
const OF_CITIES: Readonly<Record<CityId, readonly ReactNode[]>> = {
  tokyo: [
    <>Tokyo, measured from the air, 2018 to 2023. North is up; on a phone, northwest.</>,
    <>Buildings and water: <a href="https://www.mlit.go.jp/plateau/">Project PLATEAU</a>, 2025 (Tokyo Metropolitan Government, MLIT), {ccby}, changed.</>,
    <>Government quarter and newer buildings, partly estimated: {osm}, {odbl}, through Overture Maps.</>,
    <>Trees, changed: <a href="https://registry.opendata.aws/dataforgood-fb-forestsv2/">Version 2 High Resolution Canopy Height Maps</a>, Meta and World Resources Institute, 2026, {ccby}, source imagery ©&nbsp;2016 Vantor.</>,
    <>Ward boundaries: National Land Numerical Information, MLIT, {ccby}, changed.</>,
    <>Offices: LEI register and SEC records. Sales and profits: company results.</>,
  ],
  seoul: [
    <>Seoul, drawn from open maps, not measured; many heights estimated.</>,
    <>Buildings and ground: City of Seoul, <a href="https://data.seoul.go.kr/dataList/OA-15944/S/1/datasetView.do">list of buildings</a> and <a href="https://data.seoul.go.kr/dataList/OA-22241/F/1/datasetView.do">contours</a>.</>,
    <>Buildings, water and parks: {osm}, {odbl}, as released by the {overture}, December 16, 2026.</>,
    <>Outlines of buildings: <a href="https://doi.org/10.5281/zenodo.8174931">Shi et al., doi 10.5281/zenodo.8174931</a>, {ccby}, changed.</>,
    <>Offices: LEI register. Sales and profits: company results and annual reports of 2025.</>,
  ],
  'hong-kong': [
    <>Hong Kong, from the official map, not a laser survey.</>,
    <>Data: ©&nbsp;Hong&nbsp;Kong SAR Government, Lands Department, <a href="https://portal.csdi.gov.hk/">CSDI Portal</a>, <a href="https://data.gov.hk/en/terms-and-conditions">DATA.GOV.HK</a>.</>,
    <>Offices, sales and profits: annual reports, SEC records and LEI register.</>,
  ],
  singapore: [
    <>Singapore, drawn from the open map, not measured; many heights estimated.</>,
    openMap,
    <>Heights where the open map gives none, June 30, 2023, changed: <a href="https://sites.research.google/gr/open-buildings/temporal/">Google Open Buildings 2.5D Temporal</a>. Contains Copernicus Sentinel data (2016-2023) processed by the European Space Agency. {ccby}.</>,
    trees,
    <>Offices: LEI register, company results and SEC records. Sales and profits: company results.</>,
  ],
  'abu-dhabi': [
    <>Abu Dhabi, drawn from the open map, not measured; most heights estimated. Up is a little east of north; on a phone, northwest.</>,
    openMap,
    <>Heights where the open map gives none, changed: <a href="https://doi.org/10.5281/zenodo.11397015">3D&#8209;GloBFP, doi 10.5281/zenodo.11397015</a>, {ccby}.</>,
    trees,
    <>Offices: company reports and LEI register. Sales and profits: company results of 2025.</>,
  ],
  paris: [
    <>Paris, measured from the air by laser, March 2023. Data: <a href="https://geoservices.ign.fr/">IGN</a>, LiDAR HD 2025, BD TOPO 2026, <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/">Licence Ouverte 2.0</a>.</>,
    <>Registered offices, sales and profits: LEI register, company notices, annual results.</>,
  ],
  london: [
    <>London, drawn from the open map, not measured; many heights estimated.</>,
    <>Buildings, trees and shore: {osm}, {odbl}, as released by the {overture}, December 16, 2026.</>,
    <>Offices, sales and profits: company reports, SEC records and LEI register.</>,
  ],
  'sao-paulo': [
    <>São Paulo, east up, measured by laser, 2017; beyond the city, estimated.</>,
    <>Relief and lines: laser survey of 2017, water and register of lots, Prefeitura de São Paulo (GeoSampa), {ccbysa}. Changed: turned, shaded, and drawn in our colours.</>,
    <>Beyond the city: <a href="https://sites.research.google/gr/open-buildings/temporal/">Google Open Buildings 2.5D Temporal</a>, {ccby}, changed.</>,
    <>Prefeitura Municipal de São Paulo (PMSP) LiDAR Point Cloud was accessed on December 24, 2026 from <a href="https://registry.opendata.aws/pmsp-lidar">https://registry.opendata.aws/pmsp-lidar</a>.</>,
    <>The relief and line files of this map (city-sao-paulo) are offered under {ccbysa}.</>,
    <>Offices: the regulator’s register (CVM) and SEC records. Sales and profits: yearly accounts of 2025.</>,
  ],
  'new-york': [
    <>Manhattan, measured from the air by laser, May 2017; New Jersey, 2014. Data: City of New York, U.S. Geological Survey, Census Bureau.</>,
    <>Offices, sales and profits: annual reports.</>,
  ],
}

/** Companies of a city that a reader would look for among its largest profits, and why they are not there. */
const NOT_ON_THE_MAP: Partial<Record<CityId, string>> = {
  seoul: 'Not on the map: SK\u00A0Square, whose profit comes from its shares in other companies. Samsung\u00A0C&T is not either: its office is east of the picture.',
}

type Drawing = { id: string; title: string; lines: readonly ReactNode[] }

/** Every drawing of the homepage, in the order it shows them. Its caption leads to its `id` here (SourcesLink.tsx). */
export const DRAWINGS: readonly Drawing[] = [
  { id: 'apple-park', title: 'Apple Park', lines: OF_PLACES['apple-park'] },
  ...DAY.map((id) => {
    const { name, rule = 'companies with sales above $5\u00A0billion' } = CITIES[id]
    const left = NOT_ON_THE_MAP[id]
    return { id, title: name, lines: [...OF_CITIES[id], <>On the map: {rule}. Figures read on {CHECKED}.</>, ...(left ? [left] : [])] }
  }),
  { id: 'tehachapi-loop', title: 'The Tehachapi Loop', lines: OF_PLACES['tehachapi-loop'] },
  {
    id: 'chart',
    title: 'The chart of about 1535',
    lines: [
      <>Spain, Portugal and the western Mediterranean, redrawn from a portolan atlas. It was made in Venice about 1535, two centuries after our namesake, Pietro Vesconte.</>,
      <>University of Pennsylvania, <a href="https://openn.library.upenn.edu/Data/0001/html/ljs28.html">LJS&nbsp;28</a>, <a href="https://creativecommons.org/publicdomain/mark/1.0/">Public Domain Mark 1.0</a>.</>,
    ],
  },
]
