// The home link supplies the accessible name. CSS selects the original artwork
// for the current theme and the space available inside the link.
export default function VesconteMark({ className }: { className?: string }) {
  return <span aria-hidden="true" className={className} data-vesconte-mark="" />
}
