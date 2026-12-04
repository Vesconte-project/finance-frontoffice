# Weekly market atlas

`/markets/network` draws the weekly relationship atlas served by the backend's
`/v1/atlas*` routes (finance-backend #56). Each week is one 2D map: regions are
companies whose prices move together once the whole market is taken out, and a
company's place reflects its ties.

## What each reader sees

The backend decides; the screen only draws what arrives and says what unlocks the rest.

| | Signed out | Free (signed in) | Pro |
|---|---|---|---|
| Regions | the same outline as signed in (k-anonymous public rings: islands and holes kept), drawn by the same renderer with the same tint, coastline, borders and tilt; a region with fewer than 3 placed companies has no centre or outline and only shows in the band and panels | real outline (line holding 80% of the region's weight) | same; Layers › Region size can weigh it by market value (`contourByValue`) |
| Companies | never a ball; the region's real density as unnamed soft patches (`density`: `{x, y, side, countMin, countMax}`, banded 3–5, 6–10, 11–20, 21+), only level 1, nothing deeper requested | every level, loaded by area as the reader zooms | same |
| Ties | only how many between regions | the strongest-ties tree in each region and the bundles between regions | same; the selected company's strong ties the map placed far away as dashed red lines |
| Panels | a region, from the overview (no `/zones` call): name, count, four largest companies, tie counts to other regions; a company (also one not on the map): "{ticker} is in {region}", how its ties split between regions, its five strongest ties at two decimals in an orbit, the rest as one hatched locked sector with only their count, and "See where {ticker} sits" | every member; a company's regions, strongest ties (beyond market · total), "Map accuracy here", its themes | same, plus tie trends (↑ stronger / ↓ weaker) and "Then and now" |
| Themes | — | menu, highlight, theme card | same |
| Weeks, time bar, movement (6 mo / 1 yr), paths | locked (upsell) | locked (upsell) | yes |
| Total co-movement lens, fidelity ring, influence, cohesion chart | locked (upsell) | locked, no data | yes |
| Tool rail (select, compare, test a link, notebook, groups) | locked (upsell) | locked (upsell) | yes |
| Browsing limit (429) | `atlas.limit.signed-out`: "Keep exploring with an account", with the wait | — | `atlas.limit.plan`: the wait and "See plans" (free and Pro alike) |

Locked UI follows prototype v27 §8: Pro tags on Layers sections, 55% opacity locked layers, an accent dot on gated buttons, and, when a locked control is pressed, the catalog's `atlas.pro-only` PromptPanel in the shared `Dialog` ("{feature} with Pro", "See plans" → `/pricing`; signed out also "Sign in"; `components/atlas/AtlasProDialog.tsx`). The founder's state rule of 2026-11-30 (every invite, locked, error and empty state is a PromptPanel, and a dialog follows a reader's action) supersedes v27's non-modal upsell card; Escape, the ✕ or the backdrop close it and focus returns to the control. Product decision ENG-232 wins over v27: free sees the newest week only (no six-month timeline or movement). Pro is `access.pro` from the backend; `atlas.pro` is not registered, so nobody is Pro in production yet.

### Signed out (FV-30, FV-31)

Signed out is the signed-in map with detail removed, never a sketch, a substitute or a wall, and what is locked is never requested nor sent to the browser (founder verdict FV-31, 04/12/2026: a lower tier removes detail and never invents it). There is no explanatory paragraph: every invite is a catalog PromptPanel (`lib/state-copy.ts`).

- **Same geometry:** the backend's signed-out overview (finance-backend b57a7e8) has no nodes and no positions. Its regions carry a true centre, the public outline (`contour`, k-anonymous rings; the parser also takes a bare ring or `null`) and `leaders` as `{symbol, name}` (signed in they are plain tickers; `lib/atlas-model.ts` takes both). They are drawn by the signed-in renderer: same tint, coastline, borders, islands, holes and tilt. A region with fewer than 3 placed companies has `x`/`y`/`contour` null: it draws nothing, has no label, halo or strand, and search opens its panel without flying.
- **Density:** each region's `density` squares (a quadtree of the real positions, at least 3 companies each) are drawn as soft gaussian splats in the region's hue, clipped to its rings, darker where more companies share less ground (`densityLevels`, normalised over the whole map). Pointing (or tapping) at one says "{band} companies here" over its middle (`densityAt`, `densityLabelAt`). The region panel lists the same as text ("Where its companies are": patches per band, `densityBands`) for keyboard and screen readers.
- **Invite:** zoomed to level 2's zoom (`DENSITY_INVITE_ZOOM`) with at least one patch in view (`squaresInView`), the `atlas.density.signed-out` PromptPanel ("Name every company here") sits clear of the zoom controls, with "Hide the account invite", which returns focus to the map. No level above 1, no area (`bbox`) and no `/zones` is ever read signed out.
- **Search always answers:** a ticker not on the map opens its anonymous company panel (`/api/atlas/companies/{symbol}`; `x`, `y` and `level` are dropped by the parser), flies to its region and lights the whole region with a halo (static under reduced motion); the pill "{ticker} is in {REGION}" takes the place of the region's name. The panel shows the split bars, five ties in the orbit, the hatched "+N locked" sector and "See where {ticker} sits".
- **Ghost strands:** for the selected company, one strand from its region's edge (`regionEdge`) to the middle of each other region its ties land in, as wide as that share and fading out (`ghostStrands`).
- **Dashes:** on the signed-out map a dash means one thing: ties that are real but not drawn in full here (ghost strands and the tie-count lines between regions, `WITHHELD_DASH` in `components/atlas/atlas-canvas.ts`). The empty-ball outline and the Pro layers keep their own dashes.
- **Sign-up carries the view:** every atlas Create account / Sign in link is `/sign-up?redirect_url=/markets/network?c={ticker}` (or `?z={region}`; `atlasAuthHref`). Back signed in, the atlas opens the same company or region, removes the view from the address and plays one reveal (2 s, once the company is loaded, at most 3 s later): the region's patches condense into its balls, then the company's ties draw out. With reduced motion it shows the result at once.
- **Browsing limit:** a 429 from the company panel keeps its `Retry-After` through the local route (`{detail: 'limited'}`) and shows `atlas.limit.signed-out` (create a free account; "More companies open in about 3 hours without an account.") or, signed in, `atlas.limit.plan` with the wait.

## On the map

After the approved prototype (version 18), from the backend's answer only:

- **Ground and wells:** signed in, the ground sinks under the 70 companies with the deepest wells (`well`², from the backend) and the view tilts 38° so the wells show. Signed out there are no wells, but the view tilts the same so the regions read alike.
- **Regions:** tinted areas, with borders in the paper's colour where two overlap and a coastline around the rest, signed out too (from its public rings). Signed out, density patches fill them (see Signed out).
- **Balls:** shaded and resting in their well with a shadow, sized as the prototype sizes them: continuous in log market value (up to $4T), against the map's size on screen and the square root of the zoom, never under 1.4 px. Signed out there are none. A company that moves on its own is hollow; one whose strongest ties are at least 15% outside its region wears a ring split by region (`memberships`, finance-backend #59) once the ball is larger than 3 px.
- **Bundles:** signed in, every real tie between two regions whose two companies are on the map is a strand, gathered through the middle (Holten 2006). A tie with a company not loaded yet is left out. Pointing at a region shows its three strongest bundles with their tie counts (five when selected). Signed out, a region in focus shows only the counts, as dashed lines from edge to edge.
- **Focus:** a company under the pointer or selected lights up its lines, its bundle ties and, once its panel loads, the ten companies it moves most with.
- **Controls:** the region strip, How to read, Layers (names, overlays and "Strongest links"), Find on the map (companies and regions on the map; signed in, a ticker not loaded yet opens its panel and the map goes to its region), the zoom stack, Aa (names) and This map. The internal zoom level is not shown.
- **Most connected:** signed in, the six companies with the largest `reach`, one line of tickers over the region strip in the band (four on a phone); each opens its details.
- **The week's line:** the date, the counts and, signed in, "Average correlation 0.07 · lower for this market over the last year" from `marketCorrelation` (finance-backend #59); before a full year only the value.

### Pro and history (pro-spec §1–§8)

- **Time bar:** Pro loads earlier weeks through `/api/atlas?asOf=` at full detail (once, four at a time, cached), aligns each onto today's map with a Procrustes fit (rotation, optional mirror, scale) and interpolates positions while playing (52 weeks in 9 s; whole weeks with reduced motion). On an earlier week ties, bundles and arrows are hidden; paths show the movers of the year's movement and the selected company, with the prototype's note under the bar. Not built: the prototype's ±4-week smoothing (positions are each week's own, aligned).
- **Movement (Off / 6 mo / 1 yr):** arrows for flows of at least two companies (`/v1/atlas/movement` `flows`), movers in the accent colour (fetched where they sit when not loaded), a ghost of a selected mover, and "Then and now" in the company panel (6 months unless the control says a year).
- **Layers:** Reading (names, key) and the Pro sections: What moves together (Beyond the market / Total co-movement, a second map from `lens=total`, no history or influence on it), Region size, Map accuracy ring, Influence between groups (arrows, list and empty states from `/v1/atlas/influence`).
- **Themes:** "Theme: All companies" menu (`/v1/atlas/themes`), members highlighted at every zoom (`/v1/atlas/themes/{id}`), theme card with the backend's verdict, and the company panel's theme sentence.
- **Region strip (replaces the Browse card, P6):** one solid bar in the band along the map's foot, beside the week's line, one segment per region in its zone colour. A segment is as wide as the region's share of the measure chosen with **Size by** (the shared `SegmentedControl` on the strip's line): Companies, Value (`totalMarketCap`), Moves together (`cohesion`) and Changed (Pro: companies in and out over six months; locked for free with the Pro dialog). Only measures the week carries are offered, so signed out there is no control (FV-29); Pro's Layers › Region size sets it too. Widths and order follow the choice, and the line above gives the value ("FIXTURE ALPHA · $4.3T", "· 0.42", "· +3 −1"). No segment is narrower than 24 px: a region keeps its own segment while its share of the bar is that wide, the rest merge into one "+N" segment ("28 more regions · 84 companies") that opens, by press or Enter, into those regions behind a "‹" way back (`stripWindow` in `lib/atlas-panels.ts`). Names sit inside every segment that holds them past a phone's width. Pointing, focusing or scrubbing lights the region on the map and names it above the strip ("FIXTURE ALPHA · 64"); releasing, a click or Enter selects it and opens the region panel. It is a toolbar with one tab stop; the arrow keys, Home and End move between regions. It is the keyboard and screen-reader path to every region. There is no list, sort, filter or inner scroll: the order is the map's own, and the site search finds regions and companies.
- **Strongest links (Layers):** a switch under Overlays draws the 15 region pairs with the most ties (`bundles`) on the map, each with `{count} ties · {avg}` half way (`meanCorrelation`; signed out only the count). The band keys it under the same name while it is on, and under the switch the same pairs are listed ranked, naming both regions, so a pair whose other end is off screen is still named. A region's own links stay in its panel as "Tied to other regions".
- **Groups:** the tool rail's Groups button opens its own sheet beside the rail, as the notebook does; with none saved it shows the catalog state "No groups yet" and a way to start selecting. For a free reader the button opens the Pro offer.
- **Market:** the mean map accuracy and, for Pro, the cohesion chart from `/v1/atlas/weeks` `cohesion`, in "This map".
- **Region panel (signed in, `/v1/atlas/zones/{id}`):** chips (`n companies`, `sharedCount` "shared with other regions", "map accuracy NN%" from `fidelity`), the naming note from `labelSource`/`labelSupport`, the 80% outline note (the contour's coverage), Sub-industries bars (`subIndustries`), "Tied to other regions" (the zone's bundles, `count · avg`, top 8), Market value here, Primary sector (`dominantSector`), "Moves together" (1–5 dots, the rank of the zone's `cohesion`), "Last 6 months" (Pro: `+in · −out` from the 26-week movement's flagged moves), "Most relevant here" (`relevant`, `NN% here` below 95%) and every member.
- **Company panel (signed in):** chips (industry, country, "Moves on its own" when `loner`, else "Between regions" when at least 15% of its ties are outside its main region), "On the map: **Region**, because its price moves with those companies." with the theme sentence, "Where it sits" bars (`memberships`), metrics Map accuracy here, Moves with others (`reach` against the week's `reachMax`; only when that is absent, against the largest reach on the base map), Market value and 20d volatility (`volatility20d`, hidden when null), then "Strongest relationships".
- **Region tooltip:** pointing at a region shows its name and `n companies`, with the v18 line "Named after the {source} most of them share (NN%)" when the source and share are served.
- **Tool rail:** Explore, Select (lasso or shift-click; the lasso fetches the area so unloaded companies inside it count), Compare (`/v1/atlas/compare`), Test a link (`/v1/atlas/test`, GET; the session's test count raises the bar), Notebook (`atlas_notebook_v1`) and Groups (`atlas_groups_v1`) in this browser's storage, every access guarded. The tray reads `{n} companies · {m} regions · avg corr {x.xx} · {value}`; the average comes from `/v1/atlas/set` through `/api/atlas/set` (at most 200 companies, read 350 ms after the selection settles, an older read cancelled) and is left out when the backend cannot measure it.

A map served without `memberships` draws no rings; a missing Pro field leaves its feature on its empty state.

### Phones (375–390 px)

The map keeps the screen: one row of controls (Tools, Layers, ETF theme), the zoom corner as a 2×2 square (Aa and fit over This map and How to read) above the band, and the band across the bottom: the week's line over a full-width region strip at least 44 px tall. On a phone the strip carries no names inside it; a finger scrubs along it and the region under the finger is named above the strip, and lifting selects it. No list and nothing scrolls inside the band. At 768 px the strip is full width with names inside every segment that holds them; from 960 px it shares one row with the week's line, taking about 60% of the band, with names inside every segment that holds them.

## Code

- `lib/atlas-model.ts`: types and a defensive reader for every response; a malformed entry is dropped, never invented.
- `lib/atlas-pro-model.ts`: defensive readers for weeks, movement, themes, influence, compare and the link test (each reads its own output again unchanged, since local routes pass parsed answers on).
- `lib/atlas-pro.ts`: pure Pro logic: upsell copy, Procrustes alignment and week frames, play timing, arrows, "Then and now", charts, the test table, the lasso, and the guarded storage of groups and notebook; unit-tested in `tests/atlas-pro.test.ts`.
- `components/atlas/Atlas*.tsx`: the explorer split into the time bar, tool rail, workbench (tray and dock), notebook, groups sheet (`AtlasGroups.tsx`), layers, region strip (`AtlasRegionStrip.tsx`), the ranked strongest links and most connected (`AtlasWeek.tsx`), theme menu, cards, panel and upsell.
- `lib/atlas-signed-out.ts`: the signed-out view carried through sign-up, the density (invite, band text, levels, hit test, panel bands), the region panel from the overview and the ghost strands; pure and unit-tested in `tests/atlas.test.ts`.
- `lib/atlas-view.ts`: the tilted camera, zoom-to-level rule, hit testing, zone colours, the ground's wells, bundle strands, search and "Most connected"; pure and unit-tested in `tests/atlas.test.ts`.
- `components/atlas/atlas-canvas.ts`: one Canvas 2D frame: ground, regions, density, the search halo, ghost strands, lines, bundles, balls, names and counts, and the sign-up reveal.
- `lib/atlas.ts`: server reads with the reader's session; refusals keep their reason.
- `app/api/atlas/*`: local routes the browser calls for areas and panels.
- `components/atlas/AtlasExplorer.tsx`: Canvas 2D map, pan/zoom by pointer, wheel, pinch and keyboard, the panel, and the band that holds the region strip, the keyboard and screen-reader path to every region.
- `components/atlas/CompanyAtlasPlace.tsx`: the Relationships tab of a ticker. `RelationshipOrbit.tsx` draws the company's ties as an orbit (geometry in `lib/relationship-orbit.ts`): its regions as tinted sectors in the atlas's colours (`zoneHues` over the week's zones), each tie a shaded ball in its region, closer to the centre the stronger. Signed out, the five strongest are drawn and the rest share one hatched, locked sector placed from their count alone; opening it shows the free-account prompt. The list under it shows the same ties and the rest in silhouette under one offer.

The calendar's company grouping uses each company's atlas region (signed in), and
"Related to" uses a company's strongest ties. The homepage section "Behind one name"
draws a ranked company's strongest ties.

## QA

`e2e/market-atlas.spec.ts` covers the signed-out map at 375 and 1440 px (painted
canvas, no horizontal overflow, no console errors), the keyboard list path and
panels, no ball signed out, density patches with their band, panel list and invite (readable CTAs, clear of the zoom controls at 320×568, Hide returning focus; no level above 1, area or `/zones` read), a searched company off the map (region line, orbit, locked count, view-carrying link), the limited invite (`FXLIMIT` answers 429 with `Retry-After: 10800`), and the local routes' refusals. `market-atlas-free.spec.ts` also opens `?c=FXA3` and `?z=` signed in, as after sign-up, with and without motion. The fixtures (`e2e/fixtures/atlas-geometry.mjs`) place 156 seeded members in three irregular regions (a bay and an island, a ring with a hole, two lobes and an island) and derive outlines, public rings and density as the backend does; free and Pro share those outlines. The fixture backend answers as a free
reader with `E2E_STUB_SIGNED_IN=1` (`e2e/market-atlas-free.spec.ts`: locked UI, the Pro dialog,
themes, accuracy) and as a Pro reader with `E2E_STUB_TIER=pro`
(`e2e/market-atlas-pro.spec.ts`, synthetic history in `e2e/fixtures/market-atlas-pro.mjs`:
time bar, movement, layers, themes, influence, tool rail). Each spec skips unless the stub
answers in its tier, so run the three modes separately. `E2E_STUB_REGIONS=40` (any tier) serves a week of 40 regions (`e2e/fixtures/atlas-many-regions.mjs`) for `e2e/market-atlas-strip.spec.ts`: 24 px segments, the "+N" and its way back by pointer and keyboard, names at 1440.
