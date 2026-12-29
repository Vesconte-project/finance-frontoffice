import Link from 'next/link'
import VesconteMark from '@/components/brand/VesconteMark'
import FooterLegalLinks from '@/components/legal/FooterLegalLinks'
import FooterThemeControl from '@/components/theme/FooterThemeControl'
import { BRAND_NAME, FOOTER_LINKS } from '@/components/marketing/site-config'
import { legalPath, openLegalDocuments, type LegalLanguage } from '@/lib/legal'
import { COMPLAINTS_BOOK_URL } from '@/lib/legal/page-words'

/** Each link is at least 28px high, so a thumb hits the one it aims at. */
const LINK_ROW = '-my-1.5 flex flex-wrap gap-x-7 text-sm md:text-xs'
const LINK = 'py-1.5 transition hover:text-content-primary'

export default function SiteFooter() {
  const year = new Date().getFullYear()
  const legal = (language: LegalLanguage) => openLegalDocuments(process.env, language).map(({ slug, title }) => ({ label: title, href: legalPath(slug, language) }))
  const legalLinks = { en: legal('en'), pt: legal('pt') }
  const open = legalLinks.en.length > 0
  // Until the legal documents are published, "Disclosures" keeps pointing at the product's limits.
  const limits = { label: 'Disclosures', href: '/product#limits' }

  return (
    <footer
      data-analytics-surface="site_footer"
      className="site-footer print:hidden relative isolate z-[60] mt-auto border-t border-border bg-[var(--page-bg)] text-content-secondary"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-5 py-12 md:px-10">
        {/* On a phone the control shares the logo's line, so it adds no height to any page. */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 md:grid md:grid-cols-[minmax(0,1fr)_auto]">
          <Link prefetch={false} href="/" aria-label={BRAND_NAME} className="inline-block justify-self-start">
            <VesconteMark />
          </Link>
          <FooterThemeControl />
          <div className="basis-full md:col-start-1">
            <p className="max-w-sm text-sm leading-6 text-content-secondary">
              Company research and watchlists in one place.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-4 border-t border-border pt-6 text-xs md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4">
            <nav aria-label="Footer" className={LINK_ROW}>
              {(open ? FOOTER_LINKS : [...FOOTER_LINKS, limits]).map(({ label, href }) => <Link key={href} href={href} className={LINK}>{label}</Link>)}
            </nav>
            {open ? <FooterLegalLinks links={legalLinks} rowClassName={LINK_ROW} linkClassName={LINK} /> : null}
          </div>
          <div className="flex flex-col gap-4 md:items-end">
            {open ? (
              <a href={COMPLAINTS_BOOK_URL} lang="pt" className="self-start rounded-md border border-border px-3 py-2 text-sm font-medium text-content-primary transition hover:border-[var(--text-small)] md:self-end">
                Livro de Reclamações
              </a>
            ) : null}
            <span>© {year} {BRAND_NAME}. All rights reserved.</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
