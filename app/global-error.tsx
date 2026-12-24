'use client'

import ThemeSync from '@/components/theme/ThemeSync'
import RouteFailed from '@/components/ui/RouteFailed'
import './globals.css'

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background text-foreground">
        {/* This page replaces <html>, and with it the reader's theme. */}
        <ThemeSync />
        <RouteFailed error={error} unstable_retry={unstable_retry} />
      </body>
    </html>
  )
}
