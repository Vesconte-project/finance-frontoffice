type Env = Readonly<Record<string, string | undefined>>

/**
 * The state gallery (`/qa/states`) draws every PromptPanel status on every
 * surface from the copy catalog, for design review and browser QA. It needs
 * `STATE_GALLERY=true` and never runs on Vercel Production, whatever the
 * variable says.
 */
export function stateGalleryEnabled(env: Env = process.env): boolean {
  return env.STATE_GALLERY === 'true' && env.VERCEL_ENV !== 'production'
}
