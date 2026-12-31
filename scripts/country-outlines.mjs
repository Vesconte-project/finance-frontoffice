/**
 * Makes the outlines of the places inside a country (`lib/instruments/outlines/`), one light file for each country, from
 * files that were downloaded by hand. It asks no address for anything.
 *
 *   node scripts/country-outlines.mjs <downloads> <places.json of finance-data-ops> <folder of mapshaper>
 *
 * Every source here allows commercial use in its own words; `lib/instruments/outlines.ts` has the credit each one asks for.
 * Eurostat's own outlines (GISCO) are left out: its terms forbid commercial use. A new country is one entry below, and
 * `tests/country-regions.test.ts` holds its codes to those of the register.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const [downloads, register, tool] = process.argv.slice(2)
if (!tool) throw new Error('Usage: node scripts/country-outlines.mjs <downloads> <places.json> <mapshaper>')
const OUT = new URL('../lib/instruments/outlines/', import.meta.url).pathname
/** The longer side of the drawing, and how close two corners of an outline can be. */
const BOX = 1000, CORNER = 2.2

/** Each office that defines places has a register of its own, beside that of Eurostat. */
const live = readdirSync(dirname(register)).filter((file) => /^places(_\w+)?\.json$/.test(file)).flatMap((file) => JSON.parse(readFileSync(join(dirname(register), file), 'utf8')).places).filter(({ last, replaced_by: gone }) => !last && !gone)
const plain = (name) => name.toLowerCase().replaceAll('ı', 'i').replaceAll('ø', 'o').normalize('NFD').replace(/[^a-z]/g, '')

/**
 * `from`: file, its projection where the file does not say it, and what is kept of it. `name`: what a shape is called in it, or its code.
 * `same`: names that the register writes in another way, by code. `split`: a shape of several places, by where each part of it stands.
 * `frames`: far parts, each with a box of its own: which places, where, and how wide. One with a `name` is not far but small: its places are drawn
 * where they are, and again in the box, larger. `levels`: those that it has, the smallest first; a `municipality` is a part of no larger one.
 */
const NE = (country, name = 'name') => ({ from: 'ne/ne_10m_admin_1_states_provinces.shp', keep: `adm0_a3=="${country}"`, name })
const COUNTRIES = {
  AT: { from: 'at/a.json', crs: 'EPSG:31287', name: 'g_id' },
  BE: { from: 'be/sh_statbel_statistical_sectors_31370_20240101.shp/sh_statbel_statistical_sectors_31370_20240101.shp', name: 'NUTS3_2021' },
  CH: { ...NE('CHE'), same: { CH055: 'Sankt Gallen', CH061: 'Lucerne', CH012: 'Valais', CH021: 'Bern', CH022: 'Fribourg', CH056: 'Graubünden' } },
  CZ: { ...NE('CZE'), same: { CZ010: 'Prague' } },
  DE: { from: 'de/nuts250/NUTS250_N3.shp', keep: 'GF==4', name: 'NUTS_CODE' },
  DK: { ...NE('DNK'), levels: ['nuts2'], same: { DK02: 'Sjaælland' } },
  EL: { ...NE('GRC'), levels: ['nuts2'], same: { EL51: 'Anatoliki Makedonia kai Thraki', EL62: 'Ionioi Nisoi', EL52: ['Kentriki Makedonia', 'Ayion Oros'] } },
  ES: {
    ...NE('ESP'), same: { ES111: 'La Coruña', ES113: 'Orense', ES211: 'Álava', ES512: 'Gerona', ES513: 'Lérida', ES521: 'Alicante', ES522: 'Castellón', ES523: 'Valencia' },
    split: { Baleares: [['ES531', 'x<2'], ['ES533', 'x>3.7'], ['ES532', 'true']], 'Las Palmas': [['ES705', 'x<-15'], ['ES704', 'y<28.77'], ['ES708', 'true']], 'Santa Cruz de Tenerife': [['ES703', 'x<-17.7&&y<28'], ['ES707', 'x<-17.6'], ['ES706', 'x<-17'], ['ES709', 'true']] },
    frames: [{ of: /^ES7/, x: 0, y: 800, width: 330 }],
  },
  FI: { from: 'fi/a.json', crs: 'EPSG:3067', name: 'nimi', same: { FI1B1: 'Uusimaa', FI200: 'Ahvenanmaa' } },
  FR: {
    ...NE('FRA'), same: { FR102: 'Seien-et-Marne', FRF12: 'Haute-Rhin', FRY30: 'Guyane française' },
    frames: ['FRY1', 'FRY2', 'FRY3', 'FRY4', 'FRY5'].map((code, at) => ({ of: new RegExp(`^${code}`), x: 60 + at * 190, y: 1040, width: 110, height: 130 })),
  },
  // The City of London and the Isles of Scilly have no rent of their own, and are not in the register.
  GB: { from: 'gb/lad.json', keep: '/^[EW]/.test(LAD26CD)&&!/^E(06000053|09000001)$/.test(LAD26CD)', name: 'LAD26CD', levels: ['municipality'], frames: [{ of: /^E09/, x: 624, y: 44, width: 300, name: 'London' }] },
  IE: {
    from: 'ie/a.json', crs: 'EPSG:2157', name: 'ENG_NAME_VALUE', words: / (city and |city & )?(county|city) council$|^county /gi,
    same: {
      IE041: ['Donegal', 'Sligo', 'Leitrim', 'Cavan', 'Monaghan'], IE042: ['Galway', 'Mayo', 'Roscommon'], IE051: ['Clare', 'Limerick', 'Tipperary'], IE052: ['Carlow', 'Kilkenny', 'Waterford', 'Wexford'],
      IE053: ['Cork', 'Kerry'], IE061: ['Dublin', 'Fingal', 'South Dublin', 'Dun Laoghaire-Rathdown'], IE062: ['Kildare', 'Meath', 'Wicklow', 'Louth'], IE063: ['Laois', 'Longford', 'Offaly', 'Westmeath'],
    },
  },
  IT: { from: 'it/Limiti01012024_g/ProvCM01012024_g/ProvCM01012024_g_WGS84.shp', name: 'DEN_UTS', same: { ITC20: 'Aosta', ITH10: 'Bolzano', ITF65: 'Reggio di Calabria' } },
  NL: { from: 'nl/a.json', crs: 'EPSG:28992', name: 'statnaam' },
  NO: {
    // The official outlines go out to sea. The coast is that of Natural Earth, which also has the two far islands.
    from: 'no/Basisdata_0000_Norge_4258_Fylker_GeoJSON.geojson', name: 'fylkesnavn', same: { NO020: 'Innlandet - Sisdajve', NO060: 'Trøndelag - Trööndelage', NO071: 'Nordland - Nordlánnda - Nordlánda - Nordlaante', NO072: 'Troms - Romsa - Tromssa', NO073: 'Finnmark - Finnmárku - Finmarkku' },
    coast: 'NOR', also: [['NO0B2', 'name=="Svalbard"'], ['NO0B1', 'name=="Nordland"&&x<0']],
    frames: [{ of: /^NO0B2/, x: 20, y: 40, width: 230 }, { of: /^NO0B1/, x: 60, y: 330, width: 70 }],
  },
  PT: { from: 'pt/nuts3.json', name: 'nuts3', also: [['PT200', 'adm0_a3=="PRT"&&name=="Azores"'], ['PT300', 'adm0_a3=="PRT"&&name=="Madeira"&&y>32']], frames: [{ of: /^PT2/, x: -340, y: 230, width: 330 }, { of: /^PT3/, x: -190, y: 620, width: 150 }] },
  SE: NE('SWE'),
  TR: { ...NE('TUR'), same: { TR632: 'K. Maras', TR711: 'Kinkkale', TR811: 'Zinguldak' } },
}

const work = mkdtempSync(join(tmpdir(), 'outlines-')), mapshaper = (...args) => execFileSync(process.execPath, ['--max-old-space-size=4096', join(tool, 'bin/mapshaper'), ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
const HERE = 'x=this.centroidX,y=this.centroidY'
const NATURAL_EARTH = join(downloads, NE('').from)

/** Which place each shape is of, as a table that mapshaper reads: name to code. */
function codesOf(code, { name, same = {}, split = {}, levels = ['nuts3'] }) {
  const country = code === 'EL' ? 'GR' : code, codes = {}
  for (const { place, name: own } of live.filter((one) => one.country === country && one.level === levels[0])) {
    if (levels[0] === 'municipality') { codes[place] = place; continue }
    const names = [same[place] ?? own.replace(/s? län$|^Kraj | kraj$/g, '')].flat()
    for (const one of [...names, place]) codes[plain(one) || one] = place
    if (/^(NUTS|g_id)/.test(name)) codes[place] = place
  }
  return { codes, split }
}

function shapesOf(code, about) {
  const { from, crs, keep, name, words, coast, also = [], levels = ['nuts3'] } = about, raw = join(work, 'raw.json'), { codes, split } = codesOf(code, about)
  mapshaper(join(downloads, from), 'encoding=utf8', '-filter', 'target=1', keep ?? 'true', '-filter-fields', name, ...(crs ? ['-proj', `init=${crs}`, 'crs=wgs84'] : ['-proj', 'wgs84']), ...(split && Object.keys(split).length ? ['-explode'] : []), '-each', HERE, '-o', raw, 'format=geojson')
  const read = json(raw), unknown = new Set()
  for (const { properties: own } of read.features) {
    const said = String(own[name]).replace(words ?? /$^/, ''), parts = split[said]
    own.id = parts ? parts.find(([, test]) => new Function('x', 'y', `return ${test}`)(own.x, own.y))[0] : codes[said] ?? codes[plain(said)]
    if (!own.id) unknown.add(said)
  }
  if (unknown.size) throw new Error(`${code}: no place for ${[...unknown].join(', ')}`)
  writeFileSync(raw, JSON.stringify(read))
  const named = join(work, 'named.json')
  if (coast) { const land = join(work, 'land.json'); mapshaper(NATURAL_EARTH, 'encoding=utf8', '-filter', `adm0_a3=="${coast}"`, '-dissolve', '-o', land, 'format=geojson'); mapshaper(raw, '-clip', land, '-o', raw, 'force', 'format=geojson') }
  mapshaper(raw, '-dissolve', 'id', '-o', named, 'format=geojson')
  const all = json(named)
  for (const [id, test] of also) {
    // What is asked of where a part stands is asked once the parts are apart.
    const one = join(work, 'one.json'), at = test.search(/&&[xy][<>]/), [whole, part] = at < 0 ? [test, 'true'] : [test.slice(0, at), test.slice(at + 2)]
    mapshaper(NATURAL_EARTH, 'encoding=utf8', '-filter', whole, '-explode', '-each', HERE, '-filter', part, '-each', `id="${id}"`, '-dissolve', 'id', '-o', one, 'format=geojson')
    all.features.push(...json(one).features)
  }
  const parents = new Map(live.map(({ place, parent }) => [place, parent]))
  for (const feature of all.features) feature.properties.parent = levels[0] === 'nuts3' ? parents.get(feature.properties.id) : feature.properties.id
  return all
}

const boundsOf = (features) => { const box = [Infinity, Infinity, -Infinity, -Infinity], walk = (item) => { if (typeof item[0] === 'number') { box[0] = Math.min(box[0], item[0]); box[1] = Math.min(box[1], item[1]); box[2] = Math.max(box[2], item[0]); box[3] = Math.max(box[3], item[1]) } else item.forEach(walk) }; features.forEach(({ geometry }) => walk(geometry.coordinates)); return box }
const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, y], at) => { const [a, b] = ring[(at + 1) % ring.length]; return sum + x * b - a * y }, 0)) / 2

/** One frame of a country, drawn in its own box: the paths of each level. */
function frame(features, { x, y, width, height }, levels) {
  const [west, south, east, north] = boundsOf(features), source = join(work, 'frame.json'), flat = join(work, 'flat.json'), out = join(work, 'out')
  writeFileSync(source, JSON.stringify({ type: 'FeatureCollection', features }))
  mapshaper(source, '-proj', `+proj=laea +lat_0=${(south + north) / 2} +lon_0=${(west + east) / 2} +datum=WGS84`, '-o', flat, 'format=geojson', 'gj2008')
  const box = boundsOf(json(flat).features), across = box[2] - box[0], down = box[3] - box[1], unit = Math.max(across / width, down / height)
  mapshaper(flat, 'name=nuts3', '-simplify', 'weighted', 'planar', 'keep-shapes', `interval=${unit * CORNER}`, '-clean', '-dissolve', 'parent', '+', 'name=nuts2', '-o', `${out}-3.json`, 'target=nuts3', 'format=geojson', '-o', `${out}-2.json`, 'target=nuts2', 'format=geojson')
  const place = ([a, b]) => [Math.round(x + (a - box[0]) / unit), Math.round(y + (box[3] - b) / unit)]
  const pathOf = ({ geometry: { type, coordinates } }) => {
    const rings = (type === 'Polygon' ? [coordinates] : coordinates).flat().map((ring) => ring.map(place).filter((point, at, all) => at === 0 || point[0] !== all[at - 1][0] || point[1] !== all[at - 1][1]))
    const sized = rings.map((ring) => ({ ring, area: areaOf(ring) })).sort((a, b) => b.area - a.area)
    return sized.filter(({ area }, at) => at === 0 || area >= 5).map(({ ring }) => {
      const [first, ...rest] = ring.slice(0, -1)
      let [a, b] = first
      return `M${first[0]} ${first[1]}l${rest.map(([c, d]) => { const step = `${c - a}${d - b < 0 ? '' : ' '}${d - b}`; a = c; b = d; return step }).join(' ').replaceAll(' -', '-')}z`
    }).join('')
  }
  const read = (end, key) => Object.fromEntries(json(`${out}-${end}.json`).features.map((feature) => [feature.properties[key], pathOf(feature)]))
  return { size: [Math.round(across / unit), Math.round(down / unit)], paths: { ...(levels.includes('nuts3') ? { nuts3: read(3, 'id') } : {}), [levels.at(-1)]: read(2, 'parent') } }
}

for (const [code, about] of Object.entries(COUNTRIES)) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(code)) continue
  const { features } = shapesOf(code, about), levels = about.levels ?? ['nuts3', 'nuts2'], frames = about.frames ?? [], far = (feature) => frames.find(({ of, name }) => !name && of.test(feature.properties.id))
  const main = frame(features.filter((feature) => !far(feature)), { x: 0, y: 0, width: BOX, height: BOX }, levels)
  const drawn = Object.fromEntries(levels.map((level) => [level, { ...main.paths[level] }])), insets = []
  let [left, top, right, bottom] = [0, 0, ...main.size]
  for (const { of, x, y, width, height = width, name } of frames) {
    const own = frame(features.filter(({ properties }) => of.test(properties.id)), { x, y, width, height }, levels)
    for (const level of levels) for (const [id, path] of Object.entries(own.paths[level])) drawn[level][id] = (drawn[level][id] ?? '') + path
    const pad = 14, head = name ? 26 : 0, inset = [x - pad, y - pad - head, own.size[0] + pad * 2, own.size[1] + pad * 2 + head]
    insets.push({ box: inset, ...(name ? { name } : {}), only: Object.fromEntries(levels.flatMap((level) => { const ids = Object.keys(own.paths[level]); return ids.length === 1 ? [[level, ids[0]]] : [] })) }); left = Math.min(left, inset[0]); top = Math.min(top, inset[1]); right = Math.max(right, inset[0] + inset[2]); bottom = Math.max(bottom, inset[1] + inset[3])
  }
  const sorted = (paths) => Object.fromEntries(Object.entries(paths).sort(([a], [b]) => (a < b ? -1 : 1)))
  const file = JSON.stringify({ box: [left - 4, top - 4, right - left + 8, bottom - top + 8], insets, ...Object.fromEntries(levels.map((level) => [level, sorted(drawn[level])])) })
  writeFileSync(join(OUT, `${code.toLowerCase()}.json`), `${file}\n`)
  console.log(code, levels.map((level) => `${level} ${Object.keys(drawn[level]).length}`).join(', '), `${(file.length / 1024).toFixed(0)} kB`)
}
rmSync(work, { recursive: true })
