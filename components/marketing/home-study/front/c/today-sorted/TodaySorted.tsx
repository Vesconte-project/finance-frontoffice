import Board from './Board'
import Still from './Still'

/** The daily answers and the model behind them (Board.tsx); without JavaScript its drawing is a still. */
export default function TodaySorted({ id }: { id: string }) {
  return <Board id={id} still={<noscript><Still /></noscript>} />
}
