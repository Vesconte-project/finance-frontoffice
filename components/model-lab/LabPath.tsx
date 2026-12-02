import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'

export type PathStep = Readonly<{ label: string; href?: string }>

/**
 * Where an object sits, as one line of caption text: `Theses / Recent strong
 * performers… / Run`. It replaces the back links (IA 2.2); the last step is the page
 * itself and is not a link. Long names are cut to one line, the full name in `title`.
 */
export default function LabPath({ steps, root = { label: LAB_NAV.theses, href: labHref.home() } }: { steps: readonly PathStep[]; root?: PathStep }) {
  const all = [root, ...steps]
  // With no steps of its own, the root is the way back, so it stays a link.
  const linkLast = steps.length === 0
  return (
    <nav aria-label="Path" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-caption text-content-muted">
        {all.map((step, i) => {
          const last = i === all.length - 1
          return (
            <li key={`${i}:${step.label}`} className={last ? 'shrink-0 text-content-secondary' : i === 0 ? 'shrink-0' : 'min-w-0 max-w-[16rem] truncate sm:max-w-[28rem]'} title={step.label}>
              <span className="inline-flex min-w-0 items-center gap-1">
                {i > 0 ? <ChevronRight aria-hidden="true" className="h-3 w-3 shrink-0" /> : null}
                {step.href && (!last || linkLast) ? (
                  <Link href={step.href} className="inline-flex min-h-6 min-w-0 items-center truncate underline-offset-2 hover:text-content-primary hover:underline">{step.label}</Link>
                ) : (
                  <span aria-current={last ? 'page' : undefined} className="truncate">{step.label}</span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
