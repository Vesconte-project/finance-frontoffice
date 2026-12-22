import { SignIn } from '@clerk/nextjs'
import { authAppearance, authAppearanceWithoutSocial } from '@/lib/clerk-appearance'

export const metadata = { title: 'Sign in' }

export default function SignInPage() {
  return <SignIn path="/sign-in" routing="path" signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard/watchlist" appearance={process.env.VERCEL_ENV === 'production' ? authAppearanceWithoutSocial : authAppearance} />
}
