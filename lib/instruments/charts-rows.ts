/**
 * What the charts of rows and columns are drawn from: `DotRows` and `Columns`.
 * As in `view.ts`, every figure arrives; the charts only place it.
 */

/* ---------- DotRows ---------- */

export type DotLook = 'measureDot' | 'dot' | 'ring' | 'smallDot'

export type DotMark = {
  key: string
  /** What it is, in the legend's words: "First published". */
  label: string
  value: number
  look: DotLook
  /** What this value rests on, for the table, where it is not what the legend says: "24 months". */
  basis?: string
}

export type DotRow = {
  key: string
  label: string
  /** What the row rests on: "48 releases". */
  basis?: string
  href?: string
  /** Rows with the same group stand under its name. */
  group?: string
  marks: readonly DotMark[]
  /** A soft bar behind the marks: a usual range. */
  span?: { low: number; high: number; label: string }
  /** A fact at the end of the row, already written: "+0.2 pts". */
  end?: string
  /** Why the row has no marks, 1–3 words. */
  missing?: string
}

/* ---------- Columns ---------- */

/** A part's name; with a `kind`, the rest of a whole or what nobody knows. */
export type ColumnSeries = string | { key: string; name: string; kind?: 'rest' | 'unknown' }

export type ColumnItem = {
  key: string
  /** Under the column: "Mar", "2024", "3.25–3.50%". */
  label: string
  /** A second line under it, for what the value rests on: "6 periods". Every column has one, or none. */
  under?: string
  /** For the reading; `label` when absent. */
  name?: string
  /** One signed size per series, in their order; null when there is none. */
  values: readonly (number | null)[]
  /** Why a value is null, 1–3 words. Without it the reading leaves the part out. */
  missing?: string
  /** What the parts come to, as sent. */
  total?: number
  /** The value here of a line that runs over the columns. */
  line?: number | null
  /** Why the line has none here, 1–3 words. */
  lineMissing?: string
  /** The line is not of the same thing as before it here, in words, where the columns are: it alone stops at a dashed line. */
  lineApart?: string
  /** Still running, or an estimate: drawn hollow, with its word in the reading. */
  open?: string
  /** What has to be known of its value, in words, after its name in the reading: "with exchange rates from two sources". */
  said?: string
  /** A second value on the same scale, drawn as a line across the column. */
  tick?: number
  /** Drawn lighter: the other side of a comparison. */
  quiet?: boolean
  /** Not of the same thing as the ones before it, in words: a gap and a dashed line stand between them. */
  apart?: string
  /** What happened then, marked at the head of the plot and named in the reading: "Jobs". */
  event?: string
}

/* ---------- Histogram ---------- */

export type HistogramBin = {
  from: number
  to: number
  /** The last one, which has all the rest: `to` is only where its bar ends. */
  open?: true
  count: number
  /** How many of them stand past the chart's marker, on the coloured side: only for the bar the marker cuts. */
  past?: number
}
