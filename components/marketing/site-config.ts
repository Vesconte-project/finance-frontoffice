export const BRAND_NAME = 'Vesconte'

export const BRAND_DESCRIPTION =
  'Company research, rankings and watchlists in one place.'

// Where "ask us anything" messages are sent. Change this to your real inbox.
export const CONTACT_EMAIL = 'support@vesconte.com'

export const MARKETING_NAV_ITEMS = [
  { label: 'Product', href: '/product' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'FAQ', href: '/faq' },
] as const

export const FOOTER_LINKS = [
  ...MARKETING_NAV_ITEMS,
  { label: 'Contact', href: '/faq#contact' },
] as const
