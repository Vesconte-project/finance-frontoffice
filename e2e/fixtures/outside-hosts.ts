/**
 * Where a visitor's browser may go outside the site: for each company in the table of the Privacy
 * text, by the name it has there, the hosts it answers at. A host covers the ones under it.
 * tests/legal-content.test.ts holds the names to that table; e2e/contacted-hosts.spec.ts holds the
 * pages to these hosts. A new host belongs to a company that the Privacy text already names.
 */
export const OUTSIDE_HOSTS: Readonly<Record<string, readonly string[]>> = {
  // Its address on our domain, and its pictures. Tests and previews use a development instance: it
  // answers under accounts.dev, sign-in page included, and also reports its use to Clerk.
  'Clerk, Inc.': ['clerk.vesconte.com', 'img.clerk.com', 'accounts.dev', 'clerk-telemetry.com'],
  // Serves the site itself, at the site's own address.
  'Vercel Inc.': [],
  // The check that a person is opening the account.
  'Cloudflare, Inc.': ['challenges.cloudflare.com'],
  // Holds the mailbox. No page contacts it.
  'Google Ireland Limited': [],
}

/** The company that answers at a host, or null for a host the Privacy text says nothing about. */
export function companyAt(host: string): string | null {
  const covers = (known: string) => host === known || host.endsWith(`.${known}`)
  return Object.entries(OUTSIDE_HOSTS).find(([, hosts]) => hosts.some(covers))?.[0] ?? null
}
