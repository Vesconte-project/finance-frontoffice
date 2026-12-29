/**
 * Where the sun stands over a place: the low-precision formula of the Astronomical Almanac, to 0.01 degrees. Degrees; azimuth from north by east; altitude above the horizon.
 */
type Place = { lat: number; lon: number }
type Body = { azimuth: number; altitude: number;  }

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
  return { azimuth, altitude: altitude > -1 ? altitude + 0.017 / Math.tan((altitude + 10.3 / (altitude + 5.11)) * RAD) : altitude }
}
