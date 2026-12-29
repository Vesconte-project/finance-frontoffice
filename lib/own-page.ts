/**
 * Only the site's own pages may change something through its API: every route that changes
 * something asks this first. A browser too old to say where a request comes from is let through.
 */
export const fromElsewhere = ({ method, headers }: Pick<Request, 'method' | 'headers'>) =>
  method !== 'GET' && !['same-origin', null].includes(headers.get('sec-fetch-site'))
