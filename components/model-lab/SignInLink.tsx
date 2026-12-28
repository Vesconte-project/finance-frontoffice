'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import type { Ref } from 'react'

/** For a page whose session ended while it was open: the way to sign in, and back to this same page. */
export default function SignInLink({ label = 'Sign in', className = 'inline-flex min-h-6 items-center text-content-primary underline underline-offset-2', linkRef }: { label?: string; className?: string; linkRef?: Ref<HTMLAnchorElement> }) {
  const search = useSearchParams().toString()
  const here = `${usePathname()}${search ? `?${search}` : ''}`
  return (
    <Link ref={linkRef} prefetch={false} href={`/sign-in?redirect_url=${encodeURIComponent(here)}`} className={className} data-sign-in-again="">
      {label}
    </Link>
  )
}
