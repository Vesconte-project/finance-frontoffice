import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy } from '@/lib/state-copy'

/**
 * Compare with nothing to compare yet: the page says how to pick two runs of one job
 * (`lab.compare.*` in lib/state-copy.ts). It never offers a list of every run.
 */
export default function ComparePrompt({ id, href }: { id: 'lab.compare.pick' | 'lab.compare.no-job'; href: string }) {
  const copy = stateCopy(id)
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      section={copy.section}
      title={copy.title}
      description={copy.description}
      actions={<Link href={href} className={buttonClass()}>{copy.primary}</Link>}
    />
  )
}
