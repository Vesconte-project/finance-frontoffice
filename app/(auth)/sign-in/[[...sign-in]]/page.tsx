import { SignIn } from '@clerk/nextjs'
import PreparedLink from '@/components/model-lab/PreparedLink'
import { authAppearance, authAppearanceWithoutSocial } from '@/lib/clerk-appearance'
import { releasedToEveryone } from '@/lib/surface-access'

export const metadata = { title: 'Sign in' }

/**
 * A prepared test opened with no session arrives here with its `#` part: the browser carries it
 * through the redirect. The released list is read only on the way to the composer.
 */
async function preparedTestMayArrive(back: string | string[] | undefined): Promise<boolean> {
  return typeof back === 'string' && back.includes('/lab/new') && (await releasedToEveryone())?.has('model_lab.prepared_tests') === true
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string | string[] }> }) {
  return (
    <>
      {(await preparedTestMayArrive((await searchParams).redirect_url)) ? <PreparedLink /> : null}
      <SignIn path="/sign-in" routing="path" signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard/watchlist" appearance={process.env.VERCEL_ENV === 'production' ? authAppearanceWithoutSocial : authAppearance} />
    </>
  )
}
