import type { PanelRule } from './contract'

/** The market conditions a model's record is broken down by. */
export const CONDITION_LABELS: Readonly<Record<string, string>> = {
  calm: 'Calm',
  trend: 'Trending up',
  highvol: 'High volatility',
  falling: 'Falling market',
  choppy: 'Choppy',
}

export function conditionLabel(key: string): string {
  return CONDITION_LABELS[key] ?? key
}

/**
 * A hit rate at or above this on days like the condition counts as a record worth noting.
 * It is the frontoffice's reference, not a value the contract sends: every screen that uses it
 * draws it as a labelled tick ("55%"), so the reader sees the line, never a hidden verdict.
 */
export const SKILL_THRESHOLD = 0.55

/** The hit-rate window a skill track draws: values outside sit at its ends, their number still written. */
export const SKILL_SCALE = { min: 0.4, max: 0.7 } as const

/** Where a hit rate sits on a skill track, 0 to 1. */
export function skillPosition(value: number): number {
  return Math.max(0, Math.min(1, (value - SKILL_SCALE.min) / (SKILL_SCALE.max - SKILL_SCALE.min)))
}

/** The rule's name, as the segmented control and the cards say it. */
export const RULE_NAME: Readonly<Record<PanelRule, string>> = { agree: 'Agreement', spec: 'Specialists', blend: 'Blend' }

/** One line under the rule control on what the rule does. */
export const RULE_HINT: Readonly<Record<PanelRule, string>> = {
  agree: 'Flag a stock when enough of the models flag it.',
  spec: 'Follow the models with a good record in today’s conditions.',
  blend: 'Average every model’s score into one.',
}

export const RULE_TEXT = {
  agree: (needed: number, of: number) => `Flag a stock when ${needed} of ${of} models agree`,
  spec: () => 'Listen to the models that have a good record in today’s conditions',
  blend: () => 'Blend every model’s score into one',
} as const

const MINUS = '−'

/** A signed percent with a true minus sign: +12.3%, −4.0%, 0.0%. */
export function signedPercent(fraction: number, digits = 1): string {
  const text = Math.abs(fraction * 100).toFixed(digits)
  if (Number(text) === 0) return `${(0).toFixed(digits)}%`
  return `${fraction > 0 ? '+' : MINUS}${text}%`
}

/** A signed number with a true minus sign: +1.2, −0.4. */
export function signedNumber(value: number, digits = 1): string {
  const text = Math.abs(value).toFixed(digits)
  if (Number(text) === 0) return (0).toFixed(digits)
  return `${value > 0 ? '+' : MINUS}${text}`
}

/** A plain number that may be negative, with a true minus sign: 0.42, −0.10. */
export function plainNumber(value: number, digits = 2): string {
  const text = Math.abs(value).toFixed(digits)
  return value < 0 && Number(text) !== 0 ? `${MINUS}${text}` : text
}
