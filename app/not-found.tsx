import AppLayout from '@/app/(app)/layout'
import PageNotFound from '@/app/(app)/not-found'

export { metadata } from '@/app/(app)/not-found'

/*
 * Every address with no page. It renders inside the root layout only, so it borrows the app
 * shell for the site header: a reader who followed a dead link keeps search and the menus.
 */
export default function NotFound() {
  return <AppLayout><PageNotFound /></AppLayout>
}
