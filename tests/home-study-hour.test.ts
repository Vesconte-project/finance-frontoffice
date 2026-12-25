import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CITIES } from '../components/marketing/home-study/next/cities/all'
import { DAY, HOURS, citiesFrom, cityOfTheHour } from '../components/marketing/home-study/next/cities/hour'
import { greatOf } from '../components/marketing/home-study/next/cities/words'
const at = (moment: string) => new Date(`${moment}Z`)
const handOvers = (day: string) => {
  const seen: string[] = []
  for (let minute = 0; minute < 24 * 60; minute += 1) {
    const moment = new Date(at(`${day}T00:00`).getTime() + minute * 60_000), city = cityOfTheHour(moment)
    if (!seen.at(-1)?.endsWith(city)) seen.push(`${moment.toISOString().slice(11, 16)} ${city}`)
  }
  return seen
}
test('the nine cities stand in the order in which the day reaches them, and every one comes round within six days', () => {
  assert.deepEqual(DAY, ['tokyo', 'seoul', 'hong-kong', 'singapore', 'abu-dhabi', 'paris', 'london', 'sao-paulo', 'new-york'])
  for (const first of ['2026-12-14', '2027-06-30']) {
    const seen = new Set<string>()
    for (let day = 0; day < 6; day += 1) for (const city of citiesFrom(new Date(at(`${first}T10:00`).getTime() + day * 86_400_000))) seen.add(city)
    assert.equal(seen.size, 9)
  }
})
test('a day has one city of each stretch, and the page begins with the city of the hour', () => {
  assert.deepEqual(citiesFrom(at('2026-12-14T00:30')), ['tokyo', 'hong-kong', 'paris', 'sao-paulo'])
  assert.deepEqual(citiesFrom(at('2026-12-15T09:00')), ['london', 'new-york', 'seoul', 'singapore'])
  assert.deepEqual(citiesFrom(at('2026-12-16T07:00')), ['abu-dhabi', 'paris', 'sao-paulo', 'tokyo'])
  for (let hour = 0; hour < 24 * 14; hour += 1) {
    const moment = new Date(at('2026-12-24T00:20').getTime() + hour * 3_600_000)
    assert.equal(citiesFrom(moment)[0], cityOfTheHour(moment))
    assert.equal(new Set(citiesFrom(moment)).size, 4)
  }
})
test('a city keeps the page until its own noon, and then the last to have begun has it', () => {
  assert.deepEqual(handOvers('2026-12-24'), ['00:00 tokyo', '03:00 singapore', '08:00 paris', '13:00 sao-paulo', '21:00 seoul'])
  assert.deepEqual(handOvers('2026-12-25'), ['00:00 seoul', '06:00 abu-dhabi', '08:00 london', '14:30 new-york', '21:00 tokyo'])
  // In summer Paris begins an hour before it is noon in Abu Dhabi, and waits for it.
  assert.equal(cityOfTheHour(at('2027-07-02T07:59')), 'abu-dhabi')
  assert.equal(cityOfTheHour(at('2027-07-02T08:00')), 'paris')
})
test('a Saturday goes like any other day', () => {
  assert.deepEqual(handOvers('2026-12-26'), ['00:00 tokyo', '03:00 hong-kong', '08:00 paris', '13:00 sao-paulo', '21:00 seoul'])
})
test('late in the evening the page goes to the next day and its four', () => {
  assert.deepEqual(citiesFrom(at('2026-12-24T20:59')), ['sao-paulo', 'tokyo', 'singapore', 'paris'])
  assert.deepEqual(citiesFrom(at('2026-12-24T21:00')), ['seoul', 'abu-dhabi', 'london', 'new-york'])
})
test('the hours follow the clocks of each city when they change', () => {
  const of = (day: string, city: string) => handOvers(day).find((one) => one.endsWith(city))?.slice(0, 5)
  // New York, one of the four every other day: March 14 and November 7, 2027.
  assert.deepEqual(['2027-03-13', '2027-03-15', '2027-11-06', '2027-11-08'].map((day) => of(day, 'new-york')), ['14:30', '13:30', '13:30', '14:30'])
  // London, on the same days: March 28 and October 31, 2027.
  assert.deepEqual(['2027-03-27', '2027-03-29', '2027-10-29', '2027-10-31'].map((day) => of(day, 'london')), ['08:00', '07:00', '07:00', '08:00'])
})
test('the words under a city say how many of its largest profits are in gold, and nothing when none or all are', () => {
  assert.equal(greatOf(CITIES.paris), 'the nine largest profits.')
  assert.equal(greatOf(CITIES['new-york']), 'the twelve largest profits.')
  const [first, second] = CITIES.paris.desk
  assert.equal(greatOf({ ...CITIES.paris, desk: [{ ...first, great: true }, { ...second, great: undefined }] }), 'the largest profit.')
  assert.equal(greatOf({ ...CITIES.paris, desk: [{ ...first, great: undefined }] }), '')
  assert.equal(greatOf({ ...CITIES.paris, desk: [{ ...first, great: true }] }), '')
})
test('the large amount under a city is that of one of its largest profits, whose names are in the same colour', () => {
  for (const id of DAY) assert.equal(CITIES[id].desk.find(({ symbol }) => symbol === CITIES[id].number.symbol)?.great, true, id)
})
test('every city is whole: its clock, its amount and its largest profits stand in both drawings', () => {
  for (const id of DAY) {
    const { zone, desk, phone, number } = CITIES[id], has = (cut: typeof desk) => new Set(cut.map(({ symbol }) => symbol))
    assert.equal(CITIES[id].id, id)
    assert.equal(zone, HOURS[id].zone)
    for (const cut of [desk, phone]) {
      assert.equal(has(cut).size, cut.length)
      assert.ok(has(cut).has(number.symbol))
    }
    assert.deepEqual(phone.filter(({ great }) => great).map(({ symbol }) => symbol).sort(), desk.filter(({ great }) => great).map(({ symbol }) => symbol).sort(), id)
    for (const { symbol, waits, says } of phone) {
      const wide = desk.find((company) => company.symbol === symbol)
      assert.equal(waits, wide?.waits, symbol)
      assert.equal(says, wide?.says, symbol)
    }
  }
})
