import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

type Env = Readonly<Record<string, string | undefined>>

/** The homepage directions under review: with the state gallery, and on a branch's Vercel preview, which asks for a sign-in. Never on the public site. */
export function homeStudyShown(env: Env = process.env): boolean {
  return stateGalleryEnabled(env) || env.VERCEL_ENV === 'preview'
}
