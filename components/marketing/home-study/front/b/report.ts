/**
 * An example of a report: the growth of 1 over ten years, month by month, for the run after its costs and for the fund it is
 * compared with. Made up for this page, and marked "Example" where it is shown. What the report says is counted from it.
 */
export const RUN: readonly number[] = [1, 1.007, 1.031, 1.076, 1.129, 1.121, 1.131, 1.143, 1.172, 1.174, 1.122, 1.16, 1.139, 1.144, 1.133, 1.184, 1.238, 1.282, 1.283, 1.347, 1.425, 1.378, 1.399, 1.364, 1.368, 1.44, 1.409, 1.35, 1.38, 1.386, 1.411, 1.462, 1.481, 1.486, 1.378, 1.412, 1.271, 1.277, 1.257, 1.291, 1.359, 1.381, 1.417, 1.427, 1.466, 1.594, 1.703, 1.687, 1.697, 1.699, 1.557, 1.36, 1.551, 1.657, 1.674, 1.804, 1.951, 1.858, 1.767, 2.007, 2.088, 2.111, 2.212, 2.218, 2.307, 2.347, 2.486, 2.555, 2.662, 2.61, 2.653, 2.657, 2.634, 2.483, 2.406, 2.51, 2.25, 2.267, 2.048, 2.254, 2.136, 1.966, 2.097, 2.245, 2.075, 2.217, 2.179, 2.281, 2.381, 2.507, 2.491, 2.585, 2.609, 2.731, 2.783, 2.657, 2.685, 2.873, 2.875, 2.945, 3.11, 3.012, 3.067, 3.05, 3.114, 3.292, 3.356, 3.337, 3.443, 3.414, 3.498, 3.654, 3.735, 3.77, 3.785, 4.046, 3.968, 4.135, 4.019, 4.018, 4.152]
export const SPY: readonly number[] = [1, 1.003, 1.031, 1.075, 1.142, 1.122, 1.12, 1.113, 1.121, 1.135, 1.117, 1.142, 1.12, 1.109, 1.099, 1.138, 1.206, 1.238, 1.234, 1.279, 1.333, 1.312, 1.357, 1.343, 1.363, 1.441, 1.387, 1.352, 1.358, 1.39, 1.398, 1.45, 1.498, 1.507, 1.403, 1.431, 1.302, 1.309, 1.312, 1.329, 1.384, 1.415, 1.454, 1.476, 1.544, 1.655, 1.766, 1.729, 1.708, 1.708, 1.565, 1.371, 1.547, 1.622, 1.654, 1.747, 1.873, 1.803, 1.754, 1.948, 2.022, 2.073, 2.18, 2.18, 2.248, 2.323, 2.448, 2.494, 2.641, 2.633, 2.657, 2.64, 2.602, 2.465, 2.391, 2.48, 2.264, 2.269, 2.081, 2.272, 2.179, 1.979, 2.14, 2.26, 2.129, 2.269, 2.246, 2.341, 2.384, 2.498, 2.469, 2.504, 2.592, 2.709, 2.727, 2.652, 2.687, 2.811, 2.851, 2.9, 3.095, 2.975, 3.098, 3.029, 3.097, 3.181, 3.23, 3.246, 3.355, 3.334, 3.399, 3.548, 3.613, 3.626, 3.641, 3.851, 3.8, 3.918, 3.873, 3.837, 3.949]

const yearly = (line: readonly number[]) => (line[line.length - 1] ** (12 / (line.length - 1)) - 1) * 100
const worst = (line: readonly number[]) => {
  let peak = 0
  return Math.min(...line.map((value) => {
    peak = Math.max(peak, value)
    return (value / peak - 1) * 100
  }))
}
const inYear = (line: readonly number[], year: number) => line[12 * year + 12] / line[12 * year]
const YEARS = (RUN.length - 1) / 12

const percent = (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`
export const REPORT = {
  ahead: (Number(yearly(RUN).toFixed(1)) - Number(yearly(SPY).toFixed(1))).toFixed(1),
  yearly: [percent(yearly(RUN)), percent(yearly(SPY))],
  worst: [percent(worst(RUN)), percent(worst(SPY))],
  years: Array.from({ length: YEARS }, (_, year) => inYear(RUN, year) > inYear(SPY, year)).filter(Boolean).length,
  of: YEARS,
  /** Each year, of the run and of the fund. */
  each: Array.from({ length: YEARS }, (_, year) => [RUN, SPY].map((line) => percent((inYear(line, year) - 1) * 100))),
}
