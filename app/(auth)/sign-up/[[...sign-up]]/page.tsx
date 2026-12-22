import { SignUp } from '@clerk/nextjs'
import { authAppearance, authAppearanceWithoutSocial } from '@/lib/clerk-appearance'

export const metadata = { title: 'Sign up' }

export default function SignUpPage() {
  return <SignUp path="/sign-up" routing="path" signInUrl="/sign-in" fallbackRedirectUrl="/dashboard/watchlist" appearance={process.env.VERCEL_ENV === 'production' ? authAppearanceWithoutSocial : authAppearance} />
}
