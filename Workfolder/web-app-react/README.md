# Road Movement Route Card Maker

The browser app plans routes using OpenStreetMap data and produces an editable
route card, print preview, JSON and GPX. One planner provides both civilian
and advanced/military card modes, with vehicle dimensions and an advisory
restriction check in both.

**Safety:** this is a planning aid, not an approved operational tool. OSM
data, router results and restriction checks can be incomplete or incorrect.
Independently verify the route, grid references, vehicle limits, road
conditions and access before travelling; a clear result is not clearance.

## Plan a route

1. Click the map or search for a place to add waypoints. Drag markers to adjust
   them; rename, reorder or remove them in the Waypoints panel. Add
   intermediate waypoints for planned stops, and enter stop or halt details in
   the card. The planner does not schedule stop durations.
2. Select a routing engine, serial mode, location format and units, then enter
   vehicle height, width, length, weight, axle load and hazmat status as
   appropriate. Valhalla and OpenRouteService offer truck-aware routing;
   OpenRouteService requires an API key. OSRM uses a **car** profile and ignores
   vehicle dimensions.
3. Select **Plan route**, inspect the map and edit the instructions and route
   details. You can add manual serials, merge, split or remove rows. Planning
   again or rebuilding edited serials can replace edits and asks for
   confirmation.
4. Select **Check HGV restrictions** to query OSM through Overpass. Matches
   appear on the map and in Important notes (Critical Points in military mode),
   but can include nearby features that are not on the road and do not
   guarantee coverage.
5. Use **Print / PDF** and inspect the browser print preview, especially page
   breaks on long cards. Use **Export JSON** to save an editable copy. The
   [PowerShell Excel tools](../powershell/README.md) can create a workbook from
   that JSON.

Routes with waypoints must be replanned after restoring or importing a card:
live route geometry is not saved. Changes to waypoints, vehicle or routing
provider also make the route stale. Replan before checking restrictions or
exporting GPX; the print preview warns when its route is stale.

## Card modes and drafts

New cards start in **Civilian** mode. Enter driver, vehicle, date, route
description, start, destination, average speed, stops and important notes.
Start and destination location summaries follow the first and last route-table
endpoints; select a grid-reference location format if required. Stop notes do
not add map waypoints. Review the start and destination names when replanning.
Changing distance units does not convert manually entered distance values.
**Advanced / military** shows the full instruction
set, including convoy fields and the separately editable release point.
Both modes use the same map, vehicle settings, route table and GPX export.

Switching modes retains hidden values. Print/PDF shows only the selected
mode, but **JSON backups retain both modes' values**. Excel workbooks also
retain hidden values on supporting sheets. Neither is a privacy filter.
Older planner cards without a mode open in the military layout. The previous
separate basic editor is no longer offered; its browser storage is not deleted.

The planner autosaves in the current browser when local storage is available.
This draft is not a backup and can be removed by browser settings. Save JSON
copies elsewhere. Storage problems are shown in the app; an unreadable draft
is preserved until you explicitly discard it. If another tab changes the
planner draft, autosave pauses until you resolve the conflict.

## GPX for ATAK

Select **Export GPX for ATAK**, review the warnings and choose **Download
.gpx**. The GPX 1.1 file contains an ordered route with optional named
checkpoints. Validation and GPX creation happen in the browser. The route
name, optional description, checkpoint names and optionally serial route
text are exported; driver, vehicle, date and contact details are not.

Manual From/To cells must contain a decimal `latitude, longitude` or an OS
grid reference with its two-letter square (for example `ST 668 664`). Grid
references are converted to the centre of their square, so low-precision
references can be substantially displaced. At least two distinct points and
connected legs are required; errors block export rather than silently
skipping points.

ATAK connects points with straight lines, not automatically along roads.
**Junctions & bends (for ATAK GPX)** adds intermediate road geometry and named
junction checkpoints; still check the result against the route card, map and
on the ground. Editing endpoints can remove the associated bend points.
This export is based on ATAK-CIV source-code review and automated GPX tests;
it has **not been verified on an ATAK device**. Import and verify the points,
order and checkpoints on your target device before relying on it.

## Privacy and external services

Map tiles, place searches, routing and restriction checks use third-party
services. They receive relevant locations and, for routing, vehicle details.
Public services may log requests; use fictional or non-sensitive data and
observe their terms and usage limits. Public Overpass servers can be busy or
unavailable. The app supports custom routing and Overpass server URLs.
OpenRouteService keys are stored in browser local storage; do not put keys or
credentials in server URLs, which are saved with cards and JSON exports.
Local GPX generation does not send card data to a service.

## Run, test and deploy

Requires Node.js and npm:

```powershell
npm ci
npm start
npm test -- --watchAll=false
npm run build
```

The development server runs at `http://localhost:3000`; production output is
in `build`. The GitHub Actions workflow builds and publishes the app to GitHub
Pages. See the [root README](../../README.md#github-pages) for setup, the
configured URL and project-subpath considerations. Routing, search, map tiles
and restriction checks need access to their configured services.
