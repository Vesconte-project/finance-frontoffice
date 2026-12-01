'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Loader2, RotateCw } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

/**
 * Reads the page again. `RetryButton` adds its own centred status line under the
 * button; inside a PromptPanel the panel already says what happened, so this
 * keeps to the button and its pending state.
 */
export default function ReloadButton({ children }: { children: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      className={cn(buttonClass(), 'gap-2')}
      aria-busy={pending}
      disabled={pending}
      onClick={() => start(() => router.refresh())}
    >
      {pending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <RotateCw aria-hidden="true" className="h-4 w-4" />}
      {children}
    </button>
  )
}
