'use client'

import dynamic from 'next/dynamic'

/**
 * The tabs of a fund, fetched only when one is drawn. A fund and a company share an address, so without
 * this every company page would load what draws a fund. Only a client file splits: a server one leaves the
 * parts in the route's first load. `import()` is written inside `dynamic()`: only then is the page sent with the styles of
 * its tab, and not as a list of bare words until the script comes. Usage: `./fund` names its tabs from here.
 */
export const Overview = dynamic(() => import('./fund-tabs').then((tabs) => tabs.Overview))
export const Holdings = dynamic(() => import('./fund-tabs').then((tabs) => tabs.Holdings))
export const Exposure = dynamic(() => import('./fund-tabs').then((tabs) => tabs.Exposure))
export const Income = dynamic(() => import('./fund-tabs').then((tabs) => tabs.Income))
