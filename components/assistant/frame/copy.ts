import type { StopReason } from './protocol'

/**
 * The words of the chat frame, held to the site's copy budgets like the words of the page
 * (`tests/site-copy-lint.test.ts`). `BUTTONS` holds every button of the frame that has words.
 */
export const BUTTONS = {
  connect: 'Connect OpenRouter',
  again: 'Try again',
  credits: 'Credits at OpenRouter',
  raise: 'Raise key limit',
  daily: 'Change daily limit',
  keys: 'Keys at OpenRouter',
  disconnect: 'Disconnect',
  openTest: 'Open in Model Lab',
} as const

/** Why there is no answer. */
export const PROBLEMS = {
  credit: 'No credit left on OpenRouter.',
  limit: 'OpenRouter refused this request. Check your key and its limit there.',
  model: 'OpenRouter could not use this model. Try another.',
  busy: 'OpenRouter is busy. Try again in a minute.',
  refused: 'OpenRouter refused this request.',
  cut: 'The answer was cut short.',
  failed: 'OpenRouter did not answer. Try again.',
  often: 'Many questions at once. Try again in a minute.',
  /** From what OpenRouter says of the key each time before the AI is asked. */
  day: 'Questions stop at {amount} a day. Ask again after 00:00\u00a0UTC.',
  spent: 'This key reached its limit. Raise it at OpenRouter.',
  unread: 'OpenRouter did not say what this key has spent, so the question stops here.',
} as const

export const ENDED: Record<Exclude<StopReason, 'page'>, string> = {
  reader: 'Stopped.',
  time: 'This took too long and was stopped.',
  subject: 'Ended when you changed {noun}.',
}

export const CONNECT = {
  title: 'Use your own AI',
  lead: 'Connect OpenRouter and ask anything about the {noun} on screen.',
  /** What the reader finds at OpenRouter, and has to look at there. */
  terms: [
    ['Up to ${dollars}', 'in all, {amount} a day to start'],
    ['{days} days', 'at most, in this browser'],
    ['Your account', 'check that it is yours'],
  ],
  note: 'You pay OpenRouter for each question. The key stays in this browser.',
  connecting: 'Connecting…',
  notConnected: 'Could not connect. Try again.',
  ended: 'The connection ended. Connect again.',
} as const

export const SETTINGS = {
  title: 'Settings',
  model: 'Model',
  automatic: 'Automatic',
  /** What the key may spend a day before questions stop here. */
  daily: 'Daily limit',
  /** What the key spent, by what OpenRouter says of it: today against the daily limit, and in all against its own limit there. */
  today: 'Today',
  inAll: 'In all',
  spentOf: '{spent} of {amount}',
  noLimit: 'No limit',
  /** For an amount that rounds to nothing. */
  little: 'under $0.01',
  connected: 'Connected',
  until: 'until {date}',
  untilReload: 'until you reload this page',
  linked: 'Provider keys you linked at OpenRouter count today, but not in all.',
  reading: 'Reading your key…',
  unread: 'OpenRouter did not answer.',
  note: 'Disconnecting clears this conversation.',
  worksUntil: 'At OpenRouter the key works until {date}.',
  works: 'At OpenRouter the key goes on working.',
} as const

/** The card of a prepared test: what it says besides the tool's own words. */
export const TEST = {
  current: 'Prepared test',
  earlier: 'Earlier test',
  stocks: 'Stocks',
  tests: 'Tests',
  price: 'Price',
  /** Opens what to know of the test where there is little room. */
  before: 'Before running',
} as const

export const ANSWER = {
  figures: 'Figures in this answer',
  working: 'Working…',
  calculated: 'Calculated',
  filing: 'Filing',
  openSource: 'Open the source',
  /** What was left out, before why. */
  part: 'Part of this answer',
  whole: 'This answer',
  /** Before the name of another subject, over what is asked about it. */
  nowOn: 'Now on',
  moved: 'Here it is on the page.',
  /** What had to go, after "it" or "it had". */
  numbers: 'numbers we cannot check',
  code: 'links or code',
  /** All that is said of a test just prepared, over its card. */
  ready: 'Your test is ready. Nothing has run yet.',
  readyMany: 'Your tests are ready. Nothing has run yet.',
  /** Before what one more test of the question has to change. */
  other: 'Another test was not prepared.',
  /** Over any other answer while the conversation has a test. It holds after the reader ran it too. */
  outside: 'This is not a test result. Tests run only in the Model Lab.',
  none: 'No answer to that. Try asking another way.',
  tooLong: 'The rest of this answer was left out: it was too long.',
} as const
