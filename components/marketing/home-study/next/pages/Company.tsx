import Apple from '../../one/apple/Apple'
import Close from '../../one/close/Close'
import Nvidia from '../../one/nvidia/Nvidia'
import City from '../cities'
import { cityOfTheHour } from '../cities/hour'
import Into from '../joints/Into'
import Signed from '../joints/Signed'
import { CHECKED } from './figures'
import Page from './Page'

/**
 * The page as it was approved (one/HomeOne.tsx), made better: a point of the network opens into Apple Park, the city is
 * the city of the hour, and the end is signed. What changes: the city during the day, and the companies' figures when a
 * new report is filed.
 */
export default function Company({ at }: { at: Date }) {
  return (
    <Page>
      <Into stays={{ symbol: 'AAPL', company: 'Apple' }}><Apple linked /></Into>
      <Nvidia />
      <City city={cityOfTheHour(at)} at={at} />
      <Close />
      <Signed day={CHECKED} />
    </Page>
  )
}
