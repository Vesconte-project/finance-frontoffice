import { Fragment } from 'react'
import Link from 'next/link'
import styles from './Legal.module.css'

const INLINE = /(\[[^\]]+\]\([^)]+\)|`[^`]+`)/

/** Lets a long stored name such as `__client_uat` wrap after an underscore and never inside a word. */
const breakable = (name: string) => name.split(/(?<=[^_]_)/).map((piece, index) => <Fragment key={index}>{index > 0 ? <wbr /> : null}{piece}</Fragment>)

/** One line of a legal document: plain text, `[label](address)` links and `code` names. */
export default function LegalText({ text }: { text: string }) {
  return text.split(INLINE).map((part, index) => {
    if (part.startsWith('`')) return <code key={index} className={styles.code}>{breakable(part.slice(1, -1))}</code>
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (!link) return <Fragment key={index}>{part}</Fragment>
    const [, label, href] = link
    if (href.startsWith('/')) return <Link key={index} href={href} prefetch={false} className={styles.link}>{label}</Link>
    // Another site, an email address or a place on this page: a plain link in the same tab.
    return <a key={index} href={href} className={styles.link}>{label}</a>
  })
}
