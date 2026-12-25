import Close from '../../one/close/Close'
import Page from '../../next/pages/Page'
import Chart from '../../next/sources/Chart'
import Day from './Day'
import Journey from './Journey'
import Mine from './Mine'
import Run from './Run'
import Thesis from './Thesis'

/** What the way goes past, in order. A part that is `false` is not there, and the others close up. */
const SHOWN = { company: true, thesis: true, run: true, day: true }

/** The first screen, one window that goes past four places, and the search over the chart. */
export default function Front() {
  const way = (['company', 'thesis', 'run', 'day'] as const).filter((part) => SHOWN[part])
  const at = { company: way.indexOf('company'), thesis: way.indexOf('thesis'), run: way.indexOf('run'), day: way.indexOf('day') }
  const after = (index: number) => (index + 1 < way.length ? index + 1 : undefined)
  // From the thesis to its test the window stays open: it is one act.
  const joined = at.run > 0 && way[at.run - 1] === 'thesis' ? [at.run] : []
  return (
    <Page>
      <Journey count={way.length} joined={joined}>
        {at.company < 0 ? null : <Mine at={at.company} />}
        {at.thesis < 0 ? null : <Thesis at={at.thesis} next={after(at.thesis)} />}
        {at.run < 0 ? null : <Run at={at.run} next={after(at.run)} />}
        {at.day < 0 ? null : <Day at={at.day} />}
      </Journey>
      <Close credit={<Chart />} />
    </Page>
  )
}
