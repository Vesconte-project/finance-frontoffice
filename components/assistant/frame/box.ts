/*
 * The reader's key at rest, in two parts: a closed box, which the page keeps, and the secret that
 * opens it, in a cookie of this address. The daily limit the reader chose is in that cookie too, and
 * goes with it.
 */
const COOKIE = '__Host-vesconte-chat'
const DAY = 86_400_000
/** How long a browser stays connected at most, whatever date the key has. */
export const MAX_DAYS = 30
/** What the key may spend in OpenRouter's day, in dollars, before questions stop here: the reader's choices, and what each connection starts with. */
export const DAILY_LIMIT = { choices: [0.5, 1, 2, 5, 10], first: 1 } as const
type DailyLimit = (typeof DAILY_LIMIT.choices)[number]
/** One of the choices, as written. Any other text is the first amount. */
const dailyLimitOf = (text?: string): DailyLimit => DAILY_LIMIT.choices.find((amount) => String(amount) === text) ?? DAILY_LIMIT.first
const FORM = 'v1'

export type Held = {
  key: string
  /** When this browser stops using it. */
  until: number
  /** When it ends at OpenRouter; null when it has no date there. */
  worksUntil: number | null
}

/** The key as it is held from now on: to its own end or for `MAX_DAYS`, whichever comes first. */
export const hold = (key: string, worksUntil: number | null): Held => ({ key, worksUntil, until: Math.min(Date.now() + MAX_DAYS * DAY, worksUntil ?? Infinity) })

type Secret = { id: string; value: string; daily: DailyLimit }
const write64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const read64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (sign) => sign.charCodeAt(0))
const random = (length: number) => crypto.getRandomValues(new Uint8Array(length))

/** The secrets forgotten while this frame is open. */
const gone = new Set<string>()

/** The daily limit as last read or chosen: it holds while this frame is open, whether or not the browser keeps the secret. */
let lastDaily: DailyLimit = DAILY_LIMIT.first

function secretKept(): Secret | null {
  const [, id, value, daily] = document.cookie.match(/(?:^|; )__Host-vesconte-chat=([\w-]{11})\.([\w-]{43})(?:\.([^;]*))?(?:;|$)/) ?? []
  if (!id || gone.has(id)) return null
  return { id, value, daily: (lastDaily = dailyLimitOf(daily)) }
}

/** Writes the secret, for another `MAX_DAYS`, and says whether the browser took it. */
function keep({ id, value, daily }: Secret): boolean {
  document.cookie = `${COOKIE}=${id}.${value}.${daily}; Path=/; Secure; SameSite=Strict; Max-Age=${MAX_DAYS * DAY / 1000}`
  const now = secretKept()
  return now?.value === value && now.daily === daily
}

/** Runs `work` in one frame of this browser at a time; `signal` ends the wait for a turn. */
export const alone = <T>(name: 'box' | 'question', work: () => T | Promise<T>, signal?: AbortSignal): Promise<T> =>
  navigator.locks.request(`vesconte-chat-${name}`, { signal }, work) as Promise<T>

/** The secret this browser had when the page came without a box: it opens nothing any more. */
let old: string | null = null
export const noBox = () => { old = secretKept()?.id ?? null }

/** The daily limit now, whichever tab chose it. */
export const dailyLimit = (): DailyLimit => secretKept()?.daily ?? lastDaily
export const chooseDailyLimit = (text: string): Promise<void> => alone('box', () => {
  const daily = dailyLimitOf(text)
  const mine = secretKept()
  if (!mine || !keep({ ...mine, daily })) lastDaily = daily
})

/** The browser's secret for a key that comes, with the first daily limit, or null when the browser keeps none. It is made now, unless another tab made one meanwhile. */
function secret(): Secret | null {
  const now = secretKept()
  const { id, value } = now && now.id !== old ? now : { id: write64(random(8)), value: write64(random(32)) }
  lastDaily = DAILY_LIMIT.first
  const mine = { id, value, daily: lastDaily }
  return keep(mine) ? mine : null
}

const cipher = async ({ value }: Secret) => crypto.subtle.importKey('raw', read64(value), 'AES-GCM', false, ['encrypt', 'decrypt'])
const about = (id: string) => new TextEncoder().encode(`${FORM}.${id}`)

/** The key in a closed box, or null when this browser does not keep the secret: the key then lasts as long as the page. */
export const close = (held: Held): Promise<string | null> => alone('box', async () => {
  const mine = secret()
  if (!mine) return null
  const iv = random(12)
  const closed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: about(mine.id) }, await cipher(mine), new TextEncoder().encode(JSON.stringify(held)))
  return [FORM, mine.id, write64(iv), write64(new Uint8Array(closed))].join('.')
})

/** What a box holds, or null when it does not open here. The secret is kept for longer each time, with the daily limit. */
export const open = (box: string): Promise<Held | null> => alone('box', async () => {
  const [form, id, iv, closed] = box.split('.')
  const mine = secretKept()
  if (form !== FORM || !mine || mine.id !== id) return null
  try {
    const opened = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: read64(iv), additionalData: about(id) }, await cipher(mine), read64(closed))
    const held = JSON.parse(new TextDecoder().decode(opened)) as Held
    keep(mine)
    return held
  } catch {
    return null
  }
})

/** Forgets the secret, or the one with this name if it is the one kept, and gives its name: no box made with it opens again. */
export const forgetSecret = (name?: string): Promise<string | null> => alone('box', () => {
  const id = secretKept()?.id ?? null
  if (id && (name === undefined || name === id)) document.cookie = `${COOKIE}=; Path=/; Secure; SameSite=Strict; Max-Age=0`
  const forgotten = name ?? id
  if (forgotten) gone.add(forgotten)
  return forgotten
})
