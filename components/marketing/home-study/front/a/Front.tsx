import Close from '../../one/close/Close'
import Sheet from '../../next/atlas/Sheet'
import Page from '../../next/pages/Page'
import Chart from '../../next/sources/Chart'
import Apple from './apple/Apple'
import Manhattan from './day/Manhattan'
import Into from './into/Into'
import Loop from './loop/Loop'
import { PARTS } from './parts'
import Roof from './roof/Roof'
import Tanks from './tanks/Tanks'

/** Each thing a reader can do here at its own place, in a real window of the site, and places alone between them. */
export default function Front() {
  return (
    <Page>
      {PARTS.company ? <Into><Apple /></Into> : null}
      <Sheet place="bagdad-mine" />
      {PARTS.model ? <Tanks /> : null}
      {PARTS.test ? <Loop /> : null}
      {PARTS.test && PARTS.signals ? <Roof /> : null}
      {PARTS.signals ? <Manhattan /> : null}
      <Close credit={<Chart />} />
    </Page>
  )
}
