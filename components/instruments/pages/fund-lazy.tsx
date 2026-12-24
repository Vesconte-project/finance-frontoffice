'use client'

import { lazy, type ComponentType } from 'react'

/**
 * The tabs of a fund, fetched only when one is drawn. A fund and a company share an address, so without
 * this every company page would load what draws a fund. Only a client file splits: a server one leaves the
 * parts in the route's first load. `lazy`, because Next 16.2 makes `next/dynamic` ask for a file here that
 * its build never writes. Usage: `./fund` names its tabs from here.
 */
function fetched<Props extends object>(pick: (tabs: typeof import('./fund-tabs')) => ComponentType<Props>) {
  const Tab = lazy(async () => ({ default: pick(await import('./fund-tabs')) })) as unknown as ComponentType<Props>
  // A server file cannot draw what `lazy` returns, only a component around it.
  return function FundTab(props: Props) { return <Tab {...props} /> }
}

export const Overview = fetched((tabs) => tabs.Overview)
export const Holdings = fetched((tabs) => tabs.Holdings)
export const Exposure = fetched((tabs) => tabs.Exposure)
export const Income = fetched((tabs) => tabs.Income)
