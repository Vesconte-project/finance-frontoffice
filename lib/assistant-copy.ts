/**
 * The words of the page's assistant, apart from its states, which are in
 * `lib/state-copy.ts`. Only the assistant's own code reads them.
 */
export const ASSISTANT_COPY = {
  open: { find: 'Go to a section', ask: 'Go to a section or ask' },
  title: { find: 'Find', ask: 'Ask' },
  goTo: 'Go to',
  ask: 'Ask',
  field: { find: 'Find a section', first: 'Ask about {subject}', next: 'Ask a follow-up' },
  noMatch: 'No section has that name.',
  tooLong: 'Too long. Use up to 1,000 characters.',
  /** Under the field: what it can do, and what is needed for the rest. */
  findLine: 'Finds the sections of this page.',
  signInLine: 'Sign in to ask with your own AI.',
  connectLine: 'Questions need your own AI.',
  endedLine: 'The connection ended.',
  yourAi: 'Your AI. Not advice.',
  settings: 'Settings',
  connect: 'Connect',
  again: 'Try again',
  connecting: 'Opening…',
  /** The conversation did not open: what the reader can do about it. */
  connectFailed: { frame: 'AI did not open. Try again.', code: 'AI did not open. Reload the page.', version: 'Vesconte was updated. Reload to ask.' },
  reload: 'Reload',
  /** On connecting, where the browser keeps nothing of it. */
  shortLived: 'This browser forgets the connection when you reload the page.',
  /** After the reader disconnected their AI, here or in another tab. */
  left: 'Disconnected in this browser.',
  signIn: 'Sign in',
  /** What a signed-out reader gets for a question. */
  signInStep: { title: 'Sign in to ask', line: 'Then use your own AI on the {noun} on screen.' },
  askThis: 'Ask your AI',
  working: 'Working…',
  stop: 'Stop',
  back: 'Back',
  /** Leaves the connect step or the settings. */
  leaveStep: 'Back to the panel',
  close: 'Close',
  send: 'Send',
  /** Before the name of a place, on the way and there; after it, what is missing. */
  opening: 'Opening',
  showing: 'Showing',
  notYet: 'Not on Vesconte yet',
  notHere: 'Not on this page',
  notLoaded: 'Not loaded',
  /** A place that did not open, said above the field with the reader's words back in it. */
  notOpened: '{place} did not open. Try again.',
  /** For a screen reader, once the page moved. */
  moved: 'Moved to {place}',
  returned: 'Back where you were',
  /** In the bar, how a question asked before it stands. */
  answering: 'Answering…',
  outcome: { answered: 'Answer ready', stopped: 'Stopped', failed: 'No answer', again: 'No answer' },
  keyInField: 'Keep keys out of questions.',
} as const
