'use client'

import Link from 'next/link'
import { useId, useRef, useState } from 'react'
import Dialog from '@/components/ui/Dialog'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { PRO_COPY, type ProFeature } from '@/lib/atlas-pro'
import { PLANS_HREF, SIGN_IN_HREF } from './atlas-format'

/**
 * A Pro tool pressed without Pro: the catalog's `atlas.pro-only` dialog, named
 * after the tool. "See plans" takes focus; Escape, the ✕ or the backdrop close
 * it and the explorer gives focus back to the control that opened it.
 */
export default function AtlasProDialog({ feature, signedIn, signInHref = SIGN_IN_HREF, onClose }: {
  feature: ProFeature | null
  signedIn: boolean
  /** Signed out: sign in, then back to the same view of the atlas. */
  signInHref?: string
  onClose: () => void
}) {
  const titleId = useId()
  const plans = useRef<HTMLAnchorElement>(null)
  // Keeps the last tool's name while the dialog animates out.
  const [shown, setShown] = useState<ProFeature>(feature ?? 'select')
  if (feature && feature !== shown) setShown(feature)

  return (
    <Dialog open={feature !== null} onClose={onClose} labelledBy={titleId} initialFocusRef={plans}>
      <StatePrompt
        id="atlas.pro-only"
        params={{ name: PRO_COPY[shown][0] }}
        titleId={titleId}
        actions={(copy) => (
          <>
            <Link ref={plans} href={PLANS_HREF} className={buttonClass({ variant: 'primary' })}>
              {copy.primary}
            </Link>
            {signedIn ? null : (
              <Link href={signInHref} className={buttonClass({ variant: 'ghost' })}>
                {copy.secondary}
              </Link>
            )}
          </>
        )}
      />
    </Dialog>
  )
}
