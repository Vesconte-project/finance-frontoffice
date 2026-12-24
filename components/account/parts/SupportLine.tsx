import { CONTACT_EMAIL } from '@/components/marketing/site-config'
import styles from './Parts.module.css'

/** A sentence with our address in it: the address is the way to write, so it is a link. */
export default function SupportLine({ children, href = `mailto:${CONTACT_EMAIL}` }: Readonly<{ children: string; href?: string }>) {
  const at = children.indexOf(CONTACT_EMAIL)
  if (at < 0) return children
  return (
    <>
      {children.slice(0, at)}
      <a href={href} className={styles.supportLink}>{CONTACT_EMAIL}</a>
      {children.slice(at + CONTACT_EMAIL.length)}
    </>
  )
}
