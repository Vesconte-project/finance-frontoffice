import type { Explore } from '@/lib/model-lab/question/types'

/** One measure of one thing, with the questions that begin from it. */
export type MeasurePageProps = Readonly<{ explore: Explore }>

export default function MeasurePage(props: MeasurePageProps) {
  void props
  return null
}
