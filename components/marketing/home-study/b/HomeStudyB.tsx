import { AccountsReading } from './AccountsReading'
import FindCompany from './FindCompany'
import OneFiling from './OneFiling'
import OneWeek from './OneWeek'
import SheetPress from './SheetPress'
import TwentyYears from './TwentyYears'
import story from './Story.module.css'

/** The front page: one company over twenty years, one figure where it was filed, and ten companies over one week. */
export default function HomeStudyB() {
  return (
    <>
      <SheetPress />
      <AccountsReading>
        <div className={story.page}>
          <div className={story.sheet} data-b-sheet="">
            <TwentyYears />
            <div className={story.below}>
              <OneFiling />
              <OneWeek />
            </div>
          </div>
        </div>
      </AccountsReading>
      <FindCompany />
    </>
  )
}
