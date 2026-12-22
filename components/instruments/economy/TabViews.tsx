'use client'

import type { ComponentProps } from 'react'
import { usePathname } from 'next/navigation'
import ViewControls from '@/components/charts/ViewControls'

type Views = ComponentProps<typeof ViewControls>['views']

/**
 * The page-wide choices a tab answers to. A choice that changes nothing on a tab is not
 * offered there; its value stays in the address and is back on the tab that reads it.
 *
 * Usage: `<TabViews first={[beside, known]} tabs={{ releases: [known] }} />`
 */
export default function TabViews({ first, tabs }: { first: Views; tabs: Readonly<Record<string, Views | null>> }) {
  const key = usePathname()?.split('/').at(-1) ?? ''
  const views = Object.hasOwn(tabs, key) ? tabs[key] : first
  return views ? <ViewControls key={key} views={views} /> : null
}
