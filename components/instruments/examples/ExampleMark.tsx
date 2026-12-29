import styles from './ExampleMark.module.css'

/** Says that the figures of a gallery page are invented. */
export default function ExampleMark() {
  return <strong className={styles.mark} data-example="">Example data</strong>
}
