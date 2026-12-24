/**
 * Sales as filed, in millions, by financial year.
 *
 * Union Pacific: total operating revenues, Forms 10-K, from the SEC's XBRL company facts (CIK 0000100885). 2025 is on
 * page 46 of the report filed February 6, 2026 (0000100885-26-000037).
 * Freeport-McMoRan: revenues as first reported, Forms 10-K (CIK 0000831259). 2025 is on page 127 of the report filed
 * February 13, 2026 (0000831259-26-000012).
 * The Swatch Group: net sales in Swiss francs, group reports. 2025 is on page 39 of the Annual Report 2025.
 * BP: sales and other operating revenues, Forms 20-F (CIK 0000313807). 2019 and 2020 as restated in the report filed
 * March 18, 2022; 2025 from the one filed March 6, 2026 (0000313807-26-000006).
 */
type Sales = readonly (readonly [year: number, millions: number])[]

export const UNION_PACIFIC: Sales = [
  [2008, 17970], [2009, 14143], [2010, 16965], [2011, 19557], [2012, 20926], [2013, 21963], [2014, 23988], [2015, 21813], [2016, 19941],
  [2017, 21240], [2018, 22832], [2019, 21708], [2020, 19533], [2021, 21804], [2022, 24875], [2023, 24119], [2024, 24250], [2025, 24510],
]

export const FREEPORT: Sales = [
  [2010, 18982], [2011, 20880], [2012, 18010], [2013, 20921], [2014, 21438], [2015, 15877], [2016, 14830], [2017, 16403],
  [2018, 18628], [2019, 14402], [2020, 14198], [2021, 22845], [2022, 22780], [2023, 22855], [2024, 25455], [2025, 25915],
]

export const SWATCH: Sales = [
  [2008, 5677], [2009, 5142], [2010, 6108], [2011, 6764], [2012, 7796], [2013, 8456], [2014, 8709], [2015, 8451], [2016, 7553],
  [2017, 7960], [2018, 8475], [2019, 8243], [2020, 5595], [2021, 7313], [2022, 7499], [2023, 7888], [2024, 6735], [2025, 6280],
]

export const BP: Sales = [[2019, 159307], [2020, 105944], [2021, 157739], [2022, 241392], [2023, 210130], [2024, 189185], [2025, 189335]]

/** Millions as billions, half up, counted in whole numbers so that 24,250 is 24.3. */
export function billions(millions: number, digits: 0 | 1 | 2): string {
  const unit = 10 ** (3 - digits)
  return (Math.floor((millions + unit / 2) / unit) / 10 ** digits).toFixed(digits)
}
