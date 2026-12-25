/** Invented instruments that the search list names and no read has figures of, one for each kind of page. */
export const instrumentListedRows = () => /** @type {const} */ ([
  { kind: 'central-bank', slug: 'qa-land', name: 'Qa Land Central Bank' },
  { kind: 'yields', slug: 'qa-area', name: 'Qa area government bonds' },
  { kind: 'currency', slug: 'qa-crown', name: 'Qa crown' },
  { kind: 'commodity', slug: 'qa-ore', name: 'Qa ore' },
  { kind: 'index', slug: 'qa-all', name: 'Qa All Share' },
  { kind: 'crypto', slug: 'qa-coin', name: 'Qa coin' },
  { kind: 'credit', slug: 'qa-area', name: 'Qa area corporate bonds' },
  { kind: 'country', slug: 'qa-land', name: 'Qa Land' },
]).map((row) => ({ ...row, id: `${row.kind}:${row.slug}`, code: null, aliases: [] }))
