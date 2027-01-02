import type { AssistantPage, PagePlace } from '../../components/assistant/pages'
import { companyPage } from '../../components/assistant/pages/company'

/** Another kind of page than any of the site: a notebook with two parts, whose figures are no company's. */
const notebookPage: AssistantPage = {
  address: /^\/notebooks\/[a-z]+/,
  read(pathname) {
    const [, , id, part] = pathname.split('/')
    const name = `The ${id} notebook`
    const places: PagePlace[] = [
      { id: 'notes.summary', label: 'Summary', part: 'Notes', href: `/notebooks/${id}#summary` },
      { id: 'sources.list', label: 'Where it comes from', part: 'Sources', href: `/notebooks/${id}/sources#list` },
    ]
    const find = (text: string) => places.filter(({ label }) => label.toLowerCase().startsWith(text.toLowerCase()))
    return {
      context: { subject: `notebook:${id}`, noun: 'notebook', name, short: name, about: [{ label: 'Notebook', value: name }] },
      where: `${name} · ${part ? 'Sources' : 'Notes'}`,
      ask: { long: name, short: 'it' },
      places,
      find,
      named: (text) => find(text)[0] ?? null,
      offer: (at) => ({
        places: places.filter((place) => place.id !== at?.id).map((destination) => ({ name: destination.label, destination })),
        questions: ['What does it say first?'],
      }),
    }
  },
}

/** Stands in for the site's own list (`components/assistant/pages`) in `assistant-pages.spec.ts`. */
export const ASSISTANT_PAGES: readonly AssistantPage[] = [companyPage, notebookPage]
