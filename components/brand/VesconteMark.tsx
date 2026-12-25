// The home link supplies the accessible name. CSS selects the original artwork
// for the current theme and the space available inside the link. `symbol` asks
// for the symbol alone, as large as the place it is in.
export default function VesconteMark({ className, symbol }: { className?: string; symbol?: boolean }) {
  return <span aria-hidden="true" className={className} data-vesconte-mark={symbol ? 'symbol' : ''} />
}
