import HomeStudyShell from '../HomeStudyShell'
import HomeFooter from '../HomeFooter'
import EveryYear from './EveryYear'
import FirstScreen from './FirstScreen'
import MoneyChoice from './MoneyChoice'
import type { Choice } from './money-data'
import WayIn from './WayIn'
import WhatWasLeft from './WhatWasLeft'
import styles from './HomeMoney.module.css'

/** "What did I really make?": one finding in the visitor's own currency, then every year, then what was left. */
export default function HomeMoney({ initial }: { initial: Choice }) {
  return (
    <MoneyChoice initial={initial}>
      <HomeStudyShell hero={<FirstScreen />} footer={<div className={styles.footer}><HomeFooter /></div>}>
        <div className={styles.sections}>
          <EveryYear />
          <WhatWasLeft />
          <WayIn />
        </div>
      </HomeStudyShell>
    </MoneyChoice>
  )
}
