import type { ReactNode } from 'react'
import PromptPanel, { type PromptMeasure } from '@/components/ui/PromptPanel'
import { stateCopy, type ActionStateId, type ResolvedStateCopy, type StateParams } from '@/lib/state-copy'

type StatePromptProps = {
  /** The catalog entry: it decides the status, the surface and every word. */
  id: ActionStateId
  params?: StateParams
  /** The behaviour behind the catalog's buttons; the words come in `copy`. */
  actions: (copy: ResolvedStateCopy) => ReactNode
  /** Named beside the glyph on the dialog and page surfaces. */
  ticker?: string
  /** An error's reference (a digest), in small print. */
  reference?: string
  titleId?: string
  descriptionId?: string
  /** A page state under the route's own `h1` (a ranking's header) steps down to `h2`. */
  headingLevel?: 'h1' | 'h2' | 'h3'
  /**
   * An `overlay` entry's made-up picture of the locked block, built in the browser
   * (`components/picks/RankingPreview.tsx`); never the gated data.
   */
  preview?: ReactNode
  /** `inline` only: the one-line compact band (a warning beside a table that still renders). */
  compact?: boolean
  /** `overlay` only: what the locked result weighs, drawn as the panel's constellation. */
  measures?: readonly PromptMeasure[]
  /** Where the entry's `offer` row goes. The row shows only when the entry could fill its words. */
  offerLink?: { href: string; analyticsId?: string }
}

/**
 * A PromptPanel drawn from one `lib/state-copy.ts` entry, so a caller adds
 * behaviour (links, retry) and never words (`docs/design/design-system.md`, "States").
 */
export default function StatePrompt({ id, params, actions, offerLink, ...rest }: StatePromptProps) {
  const copy = stateCopy(id, params)
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      section={copy.section}
      note={copy.note}
      short={copy.short}
      offer={copy.offer && offerLink ? { ...copy.offer, ...offerLink } : undefined}
      {...rest}
      actions={actions(copy)}
    />
  )
}
