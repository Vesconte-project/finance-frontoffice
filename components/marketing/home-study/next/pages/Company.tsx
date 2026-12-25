import Apple from '../../one/apple/Apple'
import Close from '../../one/close/Close'
import Nvidia from '../../one/nvidia/Nvidia'
import City from '../cities'
import { cityOfTheHour } from '../cities/hour'
import Into from '../joints/Into'
import Chart from '../sources/Chart'
import Page from './Page'

/**
 * The page as it was approved (one/HomeOne.tsx), made better: a point of the network opens into Apple Park, and the city
 * is the city of the hour. What changes: the city during the day, and the companies' figures when a new report is filed.
 */
export default function Company({ at }: { at: Date }) {
  return (
    <Page>
      <Into stays={{ symbol: 'AAPL', company: 'Apple' }}><Apple linked /></Into>
      <Nvidia />
      <City city={cityOfTheHour(at)} at={at} row hour />
      <Close credit={<Chart />} />
    </Page>
  )
}
