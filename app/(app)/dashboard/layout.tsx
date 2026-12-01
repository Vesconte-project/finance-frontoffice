/** The reader's own pages: the watchlist and saved research. Each page draws its own heading. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="container-md">{children}</div>
}
