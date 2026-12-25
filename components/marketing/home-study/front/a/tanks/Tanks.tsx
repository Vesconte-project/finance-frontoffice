import Credit from '../../../one/Credit'
import SourcesLink from '../../../next/sources/SourcesLink'
import Head from '../Head'
import Plate from '../Plate'
import styles from './Tanks.module.css'
import Thesis from './Thesis'

/** Making a model, at seven tanks on one pipe. */
export default function Tanks() {
  return (
    <Thesis
      id="front-a-model"
      head={<div className={styles.head}><Head id="front-a-model" title="Make a model" text="Choose each phrase, then test it." href="/lab/new" button="Start a model" /></div>}
      plate={<Plate file="front-a-tanks" wide={[1440, 832]} narrow={[960, 630]} alt="Oil tanks in the port of Rotterdam from above, seven of them on one pipe" />}
      credit={<Credit>Refinery tanks, Rotterdam. Data: AHN, Kadaster. <SourcesLink id="rotterdam-refinery" of="Rotterdam refinery" /></Credit>}
    />
  )
}
