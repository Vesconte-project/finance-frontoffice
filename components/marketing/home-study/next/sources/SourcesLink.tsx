import Link from 'next/link'

/** The page that says how each drawing was made and from what: a caption has room for what is seen and whose data it is. */
const PAGE = '/qa/home/next-sources'

/** The last word of a caption: the way to that drawing's sources. `of` is only heard, where a page has several. */
export default function SourcesLink({ id, of }: { id: string; of: string }) {
  return <Link href={`${PAGE}#${id}`} prefetch={false}>Sources<span className="sr-only">: {of}</span></Link>
}
