/*
 * Every word the shared parts of the account page use (components/account/parts).
 * The rules are the site's: `docs/design/design-system.md`, "Copy". Titles name the
 * thing, buttons say what happens, a sentence stays only when removing it loses a fact.
 *
 * A plan's name and a row's state are worded in `plan-model.ts`, for every page that shows them.
 * The dialogs and blocks drawn with PromptPanel are worded in `lib/state-copy.ts` (`account.*`).
 */
import type { ConnectionHere } from '../assistant/connection'
import type { AccountSection, AiConnection } from './model'

export const ACCOUNT_COPY = {
  sections: {
    overview: 'Overview',
    security: 'Security',
    connections: 'AI',
    plan: 'Plan',
  } satisfies Record<AccountSection, string>,

  /** The one dated row, low on the page. */
  opened: 'Account opened',
  /** The part that holds the requests and what the reader keeps here. */
  data: 'Your data',
  watchlist: {
    title: 'Watchlist',
    open: 'Open watchlist',
    failed: 'Your watchlist didn’t load',
  },

  /** Said aloud when a block that did not load is read again and arrives. One that fails again says its own title. */
  loaded: { plan: 'Plan loaded', devices: 'Devices loaded', watchlist: 'Watchlist loaded', deletion: 'Delete account loaded', apps: 'AI apps loaded' },

  /** Under a form that did not go through. The reader's change is still in the form. */
  failed: 'It didn’t go through. Try again.',
  limited: 'Too many tries. Wait a little, then try again.',
  /** The answer was lost: it does not say that nothing changed. */
  unconfirmed: 'This couldn’t be confirmed. The list is being read again.',

  name: {
    edit: 'Edit name',
    title: 'Your name',
    first: 'First name',
    last: 'Last name',
    save: 'Save name',
    saving: 'Saving',
    saved: 'Name saved',
  },

  photo: {
    add: 'Add photo',
    change: 'Change photo',
    title: 'Your photo',
    choose: 'Choose photo',
    another: 'Choose another',
    save: 'Save photo',
    saving: 'Saving',
    remove: 'Remove photo',
    removing: 'Removing',
    help: 'PNG, JPEG, GIF or WebP, up to 10 MB',
    wrongType: 'Use a PNG, JPEG, GIF or WebP file.',
    tooLarge: 'Use a file of 10 MB or less.',
    empty: 'This file is empty. Choose another.',
    saved: 'Photo saved',
    removed: 'Photo removed',
  },

  email: {
    add: 'Add email',
    addTitle: 'Add an email',
    change: 'Change email',
    changeTitle: 'Change your email',
    address: 'Email address',
    addressHelp: 'A 6-digit code goes to this address.',
    noCode: 'Already verified. No code needed.',
    sendCode: 'Send code',
    sending: 'Sending',
    invalid: 'Write a full email address.',
    alreadyYours: 'This address is already on your account.',
    step: 'Step {step} of 2',
    codeTitle: 'Enter the code',
    verifyTitle: 'Verify this email',
    codeSent: 'Sent to',
    codeSending: 'Sending a code to',
    code: '6-digit code',
    incomplete: 'Enter all 6 digits.',
    verify: 'Verify',
    verifySubmit: 'Verify email',
    verifying: 'Checking',
    again: 'Send again',
    sentAgain: 'New code sent',
    notSent: 'The code wasn’t sent. Send it again.',
    verified: 'Email verified',
    makePrimary: 'Make primary',
    makingPrimary: 'Changing',
    madePrimary: 'Primary email changed',
    remove: 'Remove',
    removed: 'Email removed',
    primary: 'Primary',
    notVerified: 'Not verified',
    fromGoogle: 'From Google',
  },

  password: {
    set: 'Set password',
    change: 'Change password',
    label: 'New password',
    help: '8 to 72 characters',
    short: 'Use 8 characters or more.',
    long: 'Use 72 characters or fewer.',
    show: 'Show',
    hide: 'Hide',
    others: 'Sign out other devices',
    save: 'Save password',
    saving: 'Saving',
    saved: 'Password saved',
    /** The value of the row when there is one: the password itself is never drawn, not even as dots. */
    isSet: 'Set',
    notSet: 'Not set',
  },

  google: {
    link: 'Link Google',
    again: 'Link again',
    unlink: 'Unlink',
    unlinked: 'Google unlinked',
    notLinked: 'Not linked',
    notFinished: 'Link not finished',
  },

  devices: {
    current: 'This device',
    phone: 'Phone',
    computer: 'Computer',
    signOut: 'Sign out',
    signedOut: '{name} signed out',
    signOutOthers: 'Sign out everywhere else',
    signedOutOthers: '{count} signed out',
    /** `signOutOthers` failed: some of them may be closed already, so it does not say nothing changed. */
    stillOpen: 'Not every device signed out. Try again.',
  },

  signOut: 'Sign out',
  signedOut: 'Signed out',

  plan: {
    inForce: 'In force',
    notInForce: 'Not in force',
    /** In the plan's place beside the name, when it could not be read. */
    notLoaded: 'Plan not loaded',
    /** Beside "Manage billing" while a paid plan opens nothing. */
    closed: '{name} is closed until billing is confirmed.',
    closedUnnamed: 'Your paid plan is closed until billing is confirmed.',
    allYears: 'All years of company statements',
    years: '{count} of company statements',
    seePlans: 'See plans',
    /** Beside "See plans" on Free. It promises no date and no purchase. */
    notOnSale: 'Paid plans are not on sale yet.',
    billing: 'Billing',
    billingLine: 'Invoices, card and renewal are in the billing portal.',
    billingAdmin: 'An admin manages billing.',
    confirmed: 'Billing last confirmed {day}',
  },

  /** The end of the account: the row's verb, the one dialog that asks, and what stops it. */
  deletion: {
    open: 'Delete',
    /** Read after the verb. */
    about: 'account',
    /** Said aloud when it is read again and fails again. */
    notLoaded: 'Delete account didn’t load',
    title: 'Delete your account',
    line: 'It closes now. For 30 days you can sign in and keep it. After that your sign-in, watchlist and saved research are deleted.',
    /** The same for an account the Model Lab is open to. */
    lineLab: 'It closes now, and a model still running stops for good. For 30 days you can sign in and keep it. After that your sign-in and everything you saved or made here are deleted: watchlist, alerts, research and models.',
    /** Where this browser is connected to the reader's AI; what the key does at OpenRouter is said after it. */
    disconnects: 'This browser disconnects from OpenRouter now.',
    /** Folded under the question: what is not deleted with the account, and why. */
    keeps: 'What is not deleted',
    kept: [
      { key: 'usage', label: 'Usage', line: 'How much your runs used, by account number, so our totals add up.', lab: true },
      { key: 'models', label: 'Models', line: 'How many you kept, without your name, so our count stays right.', lab: true },
      { key: 'team', label: 'Our team', line: 'What it did on your account, by date and account number, as a record of its work.' },
      { key: 'request', label: 'This request', line: 'Its dates, your account number and the day you opened the account, as proof that it was done.' },
      { key: 'emails', label: 'Emails and logs', line: 'Emails between us and technical records of your visits, for a limited time.' },
      { key: 'backups', label: 'Backups', line: 'Most copies are replaced within about 12 months, and a few recovery copies stay longer. If an old backup is ever restored, your account is deleted again.' },
      { key: 'browser', label: 'This browser', line: 'Your theme, recent searches, the order you saved on Companies, and your Correlation groups and notes. Clear this site’s data in your browser to remove them.' },
    ] as ReadonlyArray<Readonly<{ key: string; label: string; line: string; lab?: true }>>,
    go: 'Delete account',
    /** The account closes now and is deleted later, so "Deleting" would be false. */
    going: 'Closing',
    stay: 'Cancel',
    /** In its place once a refusal leaves nothing to press again. */
    close: 'Close',
    /** The backend's reasons. Where the reader can do nothing alone, support can: the address is a link. */
    refusals: {
      team_member: 'Another administrator has to remove your access to our internal tools first.',
      organization: 'Some of your work belongs to an organization’s account, so write to {email} to delete yours.',
      billing_record: 'You have billing records with us, so write to {email} to have the account deleted.',
    },
    locked: 'Our team locked your account, so write to {email}.',
    tooOften: 'You asked five times today, so try again tomorrow.',
    /** Neither the answer nor the account could be read. Keeping the account says the same. */
    unknown: 'The answer didn’t arrive, so it may have gone through. Reload this page to see.',
  },

  /** The page of an account that is closed and waits to be deleted (`/account/closing`). */
  closing: {
    tab: 'Your account',
    waiting: { title: 'Your account is closed', after: 'It will be deleted after', due: 'It can be deleted at any moment.', still: 'Everything you saved is still here.' },
    keep: 'Keep my account',
    kept: { title: 'Your account is back', open: 'Open my account' },
    erasing: { title: 'Deleting your account', line: 'This can’t be stopped now.' },
    locked: { title: 'Your account is locked', line: 'Our team locked it. Write to {email}.' },
    loading: 'Loading your account',
  },

  /** The two AI blocks. Different things with different names: the reader's app reads Vesconte; the reader's key pays for answers inside it. */
  ai: {
    app: {
      title: 'Your AI app',
      /** The same sentence before the block exists and after. The signing in is done in the app. */
      line: 'Claude, ChatGPT or another AI app reads Vesconte for you once you sign in from that app. It only reads.',
      /** In its place while an app can also prepare a test: that saves and runs nothing, and is more than reading. */
      lineWithTests: 'Claude, ChatGPT or another AI app reads Vesconte for you once you sign in from that app. It can also prepare a Model Lab test. Only you can run it.',
      lastUsed: 'Last used',
      notUsed: 'Not used yet',
      status: { active: 'Active', blocked: 'Blocked', expired: 'Expired', unconfirmed: 'Not confirmed', gone: 'No longer connected' } satisfies Record<AiConnection['status'], string>,
      block: 'Block',
      blocked: '{name} blocked',
      allow: 'Allow again',
      allowed: '{name} allowed again',
      full: 'Too many apps are active. Block another one first.',
      goneLine: 'This app is no longer connected to your account.',
    },
    key: {
      /** Before either side is open. */
      title: 'Your API key',
      line: 'Your own API key from Anthropic (Claude), OpenAI (ChatGPT) or xAI (Grok) runs AI answers here. The provider bills you.',
      providers: ['Anthropic', 'OpenAI', 'xAI'],
      /** Once a side is open: the name the panel gives it, and the one provider there is. */
      open: 'Your own AI',
      provider: 'OpenRouter',
      lines: {
        'being-built': 'Your own OpenRouter key runs AI answers here. You pay OpenRouter for each question.',
        connect: 'Open Ask, in the corner of a company page, and connect OpenRouter. You pay OpenRouter for each question.',
        connected: 'Ask, on company pages, uses it. You pay OpenRouter for each question. The key stays in this browser.',
      },
      /** In this browser. */
      status: { none: 'Not connected', connected: 'Connected', ended: 'The connection ended' } satisfies Record<ConnectionHere['status'], string>,
      until: 'until {date}',
      /** Where the browser keeps nothing of it. */
      untilReload: 'until you reload this page',
      disconnect: 'Disconnect',
      disconnected: 'OpenRouter disconnected',
    },
  },
} as const

/** "A copy of my data", as an email to support: nothing downloads. The words of the email that asks for the end of the account are in `lib/state-copy.ts`. */
export const ACCOUNT_DATA_COPY = {
  title: 'A copy of my data',
  action: 'Request my data',
  line: 'Opens an email to {email}, answered within one month.',
  subject: 'Send me my Vesconte data ({id})',
  body: 'Account ID: {id}',
} as const

/** Puts the reader's own words where the braces are. A name left out throws: a brace never reaches the page. */
export function fillCopy(text: string, params: Readonly<Record<string, string | number>> = {}): string {
  return text.replace(/\{([a-z]+)\}/g, (_match, key: string) => {
    const value = params[key]
    if (value === undefined || value === '') throw new Error(`Account copy needs {${key}}`)
    return String(value)
  })
}
