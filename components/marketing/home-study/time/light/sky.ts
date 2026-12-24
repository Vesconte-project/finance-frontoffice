/**
 * Where the sun and the moon stand over a place: low-precision formulas of the Astronomical Almanac, enough for a
 * drawing (the sun to 0.01 degrees, the moon to 0.3). Degrees; azimuth from north by east; altitude above the horizon.
 */
export type Place = { lat: number; lon: number; zone: string; city: string }
type Body = { azimuth: number; altitude: number; lit: number }

const RAD = Math.PI / 180
const sin = (degrees: number) => Math.sin(degrees * RAD)
const cos = (degrees: number) => Math.cos(degrees * RAD)
/** Days since noon of January 1, 2000, UTC. */
const days = (time: number) => (time - 946_728_000_000) / 86_400_000

function seen(ra: number, dec: number, n: number, { lat, lon }: Place) {
  const hour = 280.46062 + 360.98564737 * n + lon - ra
  const altitude = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(hour)) / RAD
  const azimuth = Math.atan2(-sin(hour) * cos(dec), sin(dec) * cos(lat) - cos(dec) * cos(hour) * sin(lat)) / RAD
  return { azimuth: (azimuth + 360) % 360, altitude }
}

const sunLongitude = (n: number) => {
  const g = 357.528 + 0.9856003 * n
  return 280.46 + 0.9856474 * n + 1.915 * sin(g) + 0.02 * sin(2 * g)
}

export function sun(time: number, place: Place): Body {
  const n = days(time)
  const l = sunLongitude(n)
  const e = 23.439 - 4e-7 * n
  const { azimuth, altitude } = seen(Math.atan2(cos(e) * sin(l), cos(l)) / RAD, Math.asin(sin(e) * sin(l)) / RAD, n, place)
  // The air lifts a low sun a little.
  return { azimuth, altitude: altitude > -1 ? altitude + 0.017 / Math.tan((altitude + 10.3 / (altitude + 5.11)) * RAD) : altitude, lit: 1 }
}

export function moon(time: number, place: Place): Body {
  const n = days(time)
  const t = n / 36525
  const s = (a: number, b: number) => sin(a + b * t)
  const c = (a: number, b: number) => cos(a + b * t)
  const l = 218.32 + 481267.881 * t + 6.29 * s(135, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03)
  const b = 5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21)
  const parallax = 0.9508 + 0.0518 * c(135, 477198.87) + 0.0095 * c(259.3, -413335.36) + 0.0078 * c(235.7, 890534.22) + 0.0028 * c(269.9, 954397.74)
  const e = 23.439 - 0.013 * t
  const y = cos(e) * cos(b) * sin(l) - sin(e) * sin(b)
  const z = sin(e) * cos(b) * sin(l) + cos(e) * sin(b)
  const { azimuth, altitude } = seen(Math.atan2(y, cos(b) * cos(l)) / RAD, Math.asin(z) / RAD, n, place)
  return { azimuth, altitude: altitude - parallax * cos(altitude), lit: (1 - cos(b) * cos(l - sunLongitude(n))) / 2 }
}

const MINUTE = 60_000
/** Below this a light only grazes the ground, and a shadow has no end. */
export const LOW = 2

export type Hour = { by: 'sun' | 'moon' | 'held'; time: number }

/**
 * What lights the place at a moment: the sun while it is up; at night the moon that is really there, if it is high and
 * full enough to throw a shadow; and when there is neither, the last light of the evening, held.
 */
export function hourAt(time: number, place: Place): Hour {
  const { altitude } = sun(time, place)
  if (altitude >= LOW) return { by: 'sun', time }
  const night = moon(time, place)
  if (altitude < -6 && night.altitude >= 5 && night.lit >= 0.25) return { by: 'moon', time }
  let last = time
  for (let tries = 0; tries < 1440 && sun(last, place).altitude < LOW; tries++) last -= MINUTE
  return { by: 'held', time: last }
}

/** The sunrise before a moment. */
export function sunrise(time: number, place: Place) {
  let at = time
  for (let tries = 0; tries < 1440 && sun(at, place).altitude < 0; tries++) at -= MINUTE
  for (let tries = 0; tries < 1440 && sun(at, place).altitude >= -1; tries++) at -= MINUTE
  return at
}

export function clock(time: number, { zone }: Place) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(time)
  const part = (type: string) => parts.find((one) => one.type === type)?.value ?? ''
  return `${part('hour')}:${part('minute')}\u00A0${part('dayPeriod').toLowerCase() === 'am' ? 'a.m.' : 'p.m.'}`
}
