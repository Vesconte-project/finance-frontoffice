import Link from 'next/link'
import { LAB_TITLE, labHref } from '@/lib/model-lab/ia'

export type PathStep = Readonly<{ label: string; href?: string }>

/**
 * Where a Lab page sits, as one line of caption text above its title (round-3 boards,
 * HomeMap: no Lab-wide tab row, FV-32): `Model Lab / Recent winners / Dec 4 run`. The root is
 * always "Model Lab", the way back to the Lab home. A step with an address is a link; the page's
 * own step has none and carries `aria-current`. Steps are parted by "/", as on every board. Long
 * names end in an ellipsis on one line, the full name in `title`. A page with no place below the Lab (the home, Models) uses `LabEyebrow` instead.
 */
export default function LabPath({ steps, root = { label: LAB_TITLE, href: labHref.home() } }: { steps: readonly PathStep[]; root?: PathStep }) {
  const all = [root, ...steps]
  return (
    <nav aria-label="Path" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-caption text-content-muted">
        {all.map((step, i) => {
          const last = i === all.length - 1
          return (
            <li key={`${i}:${step.label}`} className={i === 0 ? 'flex shrink-0 items-center' : last ? 'flex min-w-0 items-center gap-1.5 text-content-secondary' : 'flex min-w-0 max-w-[16rem] items-center gap-1.5 sm:max-w-[28rem]'} title={step.label}>
              {i > 0 ? <span aria-hidden="true" className="shrink-0">/</span> : null}
              {step.href ? (
                <Link href={step.href} className="block min-h-6 min-w-0 truncate leading-6 underline decoration-[var(--line-strong)] underline-offset-[3px] hover:text-content-primary">{step.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="block min-w-0 truncate">{step.label}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * The "Model Lab" eyebrow above the title of a page that sits directly in the Lab (round-3
 * Home and Models boards): one line of caption text and no row of places. On the Lab home it
 * is plain text; on any other page it links back to the home (`href`), the way the breadcrumb
 * root does.
 */
export function LabEyebrow({ href }: { href?: string } = {}) {
  if (!href) return <p className="text-caption text-content-secondary" data-lab-eyebrow="">{LAB_TITLE}</p>
  return (
    <p className="text-caption text-content-secondary" data-lab-eyebrow="">
      <Link href={href} className="inline-flex min-h-6 items-center underline decoration-[var(--line-strong)] underline-offset-[3px] hover:text-content-primary">{LAB_TITLE}</Link>
    </p>
  )
}
